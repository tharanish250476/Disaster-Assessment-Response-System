"""Offline-first Flask web server with interactive GIS dashboard, CSP, RBAC, and triage APIs."""

from __future__ import annotations

import os
import secrets
from pathlib import Path
from typing import Any

from flask import Flask, Response, jsonify, render_template, request, send_from_directory

from scripts.prepare_regional_data import prepare_regional_datasets
from src.core.config_loader import load_and_validate_region_config
from src.core.models import DataOrigin
from src.cv.flood_detector import FloodVisionDetector
from src.exports.exporter import export_assessments_csv, export_assessments_geojson
from src.security.auth import AuthError, Role, issue_jwt, require_role, verify_jwt
from src.security.validation import safe_resolve_under
from src.web.map_assets import compute_asset_hashes, verify_no_external_urls

WEB_DIR = Path(__file__).resolve().parent
REPO_ROOT = WEB_DIR.parents[1]

STRICT_CSP = (
    "default-src 'self'; "
    "script-src 'self'; "
    "style-src 'self'; "
    "img-src 'self' data: blob:; "
    "connect-src 'self'; "
    "font-src 'self'; "
    "frame-ancestors 'none'; "
    "base-uri 'self'"
)


def create_app(
    data_dir: Path | None = None,
    config_path: Path | None = None,
    jwt_secret: bytes | None = None,
) -> Flask:
    """Create and configure the offline Adyar flood assessment Flask app."""
    resolved_data_dir = data_dir or (REPO_ROOT / "data" / "processed")
    resolved_cfg_path = config_path or (REPO_ROOT / "config" / "region.yaml")

    if not (resolved_data_dir / "road_graph.json").exists():
        prepare_regional_datasets(config_path=resolved_cfg_path, out_dir=resolved_data_dir, mode="sim")

    # Ephemeral per-process secret for local interactive session if not provided via env/arg
    env_secret = os.environ.get("ADYAR_JWT_SECRET", "").strip()
    active_secret = (
        jwt_secret
        if jwt_secret is not None
        else (env_secret.encode("utf-8") if len(env_secret) >= 16 else secrets.token_bytes(32))
    )

    # Verify zero external URLs in templates and static assets at startup
    template_html = (WEB_DIR / "templates" / "dashboard.html").read_text(encoding="utf-8")
    verify_no_external_urls(template_html, "dashboard.html")
    for asset in (WEB_DIR / "static").rglob("*"):
        if asset.is_file():
            verify_no_external_urls(asset.read_text(encoding="utf-8"), asset.name)

    app = Flask(
        __name__,
        template_folder=str(WEB_DIR / "templates"),
        static_folder=str(WEB_DIR / "static"),
    )
    detector = FloodVisionDetector()
    asset_hashes = compute_asset_hashes(WEB_DIR / "static")

    @app.after_request
    def _apply_security_headers(resp: Response) -> Response:
        resp.headers["Content-Security-Policy"] = STRICT_CSP
        resp.headers["X-Content-Type-Options"] = "nosniff"
        resp.headers["X-Frame-Options"] = "DENY"
        resp.headers["Referrer-Policy"] = "no-referrer"
        return resp

    @app.get("/")
    def index() -> str:
        # Provide a short-lived local operator token for the local offline dashboard session
        local_token = issue_jwt("local-dashboard-operator", Role.FIELD_OPERATOR, ttl_seconds=3600, secret=active_secret)
        return render_template("dashboard.html", local_token=local_token)

    @app.get("/api/health")
    def health() -> Any:
        return jsonify({"status": "ok", "offline_mode": True, "asset_sha256": asset_hashes})

    @app.get("/api/region")
    def region_summary() -> Any:
        _, report = load_and_validate_region_config(resolved_cfg_path)
        features = [
            {
                "name": f.name,
                "tamil_name": f.tamil_name,
                "category": f.category,
                "lat": f.lat,
                "lon": f.lon,
                "inside_study_area": f.inside_study_area,
                "distance_outside_m": f.distance_outside_m,
                "verification_status": f.verification_status.value,
                "origin": f.origin.value,
            }
            for f in report.feature_classifications
        ]
        return jsonify(
            {
                "region_name": report.region_name,
                "epsg": report.epsg,
                "area_km2": report.utm_bbox.area_km2,
                "section_count": report.section_count,
                "features": features,
            }
        )

    @app.get("/api/layers/<path:layer_name>")
    def get_layer(layer_name: str) -> Any:
        try:
            safe_path = safe_resolve_under(resolved_data_dir, layer_name)
        except ValueError:
            return jsonify({"error": "Invalid layer path"}), 400
        if not safe_path.exists() or safe_path.suffix.lower() not in (".geojson", ".json"):
            return jsonify({"error": "Layer not found"}), 404
        return send_from_directory(str(resolved_data_dir), safe_path.name, mimetype="application/geo+json")

    @app.post("/api/assess")
    def assess_image() -> Any:
        auth_header = request.headers.get("Authorization", "")
        if not auth_header.startswith("Bearer "):
            return jsonify({"error": "Missing Bearer token"}), 401
        try:
            ctx = verify_jwt(auth_header[7:].strip(), secret=active_secret)
            require_role(ctx, Role.FIELD_OPERATOR)
        except AuthError as exc:
            return jsonify({"error": str(exc)}), 403

        file_obj = request.files.get("image")
        if file_obj is None:
            return jsonify({"error": "Missing 'image' upload"}), 400
        try:
            result = detector.analyze_bytes(
                file_obj.read(),
                image_name=file_obj.filename or "upload.png",
                origin=DataOrigin.ESTIMATED,
            )
        except ValueError as exc:
            return jsonify({"error": str(exc)}), 400
        return jsonify(result.to_dict()), 200

    @app.post("/api/demo-triage")
    def run_demo_triage() -> Any:
        """Run the full offline Adyar flood simulation & return structured results."""
        from scripts.run_e2e_demo import run_end_to_end_demo

        summary = run_end_to_end_demo(work_dir=resolved_data_dir.parent)
        return jsonify(summary), 200

    @app.get("/api/export/<fmt>")
    def download_export(fmt: str) -> Any:
        """Serve formula-safe GeoJSON or CSV export from the latest run."""
        export_dir = resolved_data_dir.parent / "exports"
        export_dir.mkdir(parents=True, exist_ok=True)
        if fmt == "geojson":
            target = export_dir / "adyar_e2e.geojson"
            if not target.exists():
                export_assessments_geojson([], target)
            return Response(target.read_text(encoding="utf-8"), mimetype="application/geo+json")
        if fmt == "csv":
            target = export_dir / "adyar_e2e.csv"
            if not target.exists():
                export_assessments_csv([], target)
            return Response(target.read_text(encoding="utf-8"), mimetype="text/csv")
        return jsonify({"error": "Unsupported export format"}), 400

    return app
