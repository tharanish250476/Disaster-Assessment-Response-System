# Project File Manifest

Updated after each phase. Existing working functionality is never removed when adding a new phase.

## Phase 0 — Architecture, Regional Data Plan & Technical Feasibility
- [config/region.yaml](config/region.yaml) — C1/C4 region configuration for Adyar River Basin, Chennai (`EPSG:32644`, 10 km x 10 km, all 16 required sections, Tamil & English labels, `TO VERIFY` markers, outside-boundary references).
- [docs/PHASE0_ARCHITECTURE.md](docs/PHASE0_ARCHITECTURE.md) — System architecture, regional data plan, feasibility analysis, STRIDE diagram, and OWASP / MITRE ATLAS mapping.
- [pyproject.toml](pyproject.toml) & [requirements.txt](requirements.txt) — Minimal project metadata and dependencies.
- [src/__init__.py](src/__init__.py), [src/core/__init__.py](src/core/__init__.py), [src/core/models.py](src/core/models.py), [src/core/region_geometry.py](src/core/region_geometry.py), [src/core/config_loader.py](src/core/config_loader.py) — Core C1/C4 models, WGS84 <-> `EPSG:32644` math, and fail-closed YAML validator.
- [scripts/verify_phase0.py](scripts/verify_phase0.py) — Phase 0 CLI verifier.
- [tests/test_phase0_config.py](tests/test_phase0_config.py) — Phase 0 unit tests.

## Phase 1 — Regional Data Ingestion, Offline Dataset Prep & Computer Vision
- [scripts/prepare_regional_data.py](scripts/prepare_regional_data.py) — Reproducible offline GIS/DEM/NetworkX/population dataset prep clipped to `EPSG:32644`.
- [src/cv/__init__.py](src/cv/__init__.py), [src/cv/flood_detector.py](src/cv/flood_detector.py) — Magic-byte validated RGB/morphological floodwater segmentation & severity classifier.
- [tests/test_phase1_data_and_cv.py](tests/test_phase1_data_and_cv.py) — Phase 1 unit tests.

## Phase 2 — NavIC Adapter, Localisation, Georeferencing & Accuracy Evaluation
- [src/navic/__init__.py](src/navic/__init__.py), [src/navic/nmea_parser.py](src/navic/nmea_parser.py) — NavIC-only (`GI`) NMEA 0183 v4.11 parser (`GGA`, `GLL`, `GSA`, `GSV`, `RMC`, `VTG`, `ZDA`), rejecting `GP/GL/GA/GB/GN`, with L5/S-band capability reporting.
- [src/navic/time_handler.py](src/navic/time_handler.py) — NMEA UTC vs raw NavIC system time (epoch, 1024-week rollover, leap seconds).
- [src/navic/integrity.py](src/navic/integrity.py) — Position quality gate + all 8 integrity checks distinguishing `SUSPECTED_ANOMALY` from `CONFIRMED_INTERFERENCE`.
- [src/navic/georeferencing.py](src/navic/georeferencing.py) — Degraded visual-inertial/GCP fallback, DEM ray intersection, and `<= 10 m` accuracy evaluator.
- [tests/test_phase2_navic.py](tests/test_phase2_navic.py) — Phase 2 unit tests.

## Phase 3 — Gemini Integration, Specialised Agents & Emergency Reasoning
- [src/agents/__init__.py](src/agents/__init__.py), [src/agents/security.py](src/agents/security.py) — Prompt-injection sanitization, per-agent tool allow-lists, bounded turns/tokens, schema validation.
- [src/agents/gemini_client.py](src/agents/gemini_client.py) — Env-only `GEMINI_API_KEY` client with deterministic offline fallback.
- [src/agents/orchestrator.py](src/agents/orchestrator.py) — Multi-agent emergency triage, `NetworkX` flood-safe routing, remote-area fairness check, and HITL approval gate.
- [tests/test_phase3_agents.py](tests/test_phase3_agents.py) — Phase 3 unit & red-team tests.

## Phase 4 — Offline GIS Map, Accessible Dashboard & Response Planning
- [src/web/__init__.py](src/web/__init__.py), [src/web/map_assets.py](src/web/map_assets.py), [src/web/app.py](src/web/app.py) — Offline Flask server with strict CSP, RBAC-protected upload, SHA-256 asset hashing, and zero external URL checks.
- [src/web/templates/dashboard.html](src/web/templates/dashboard.html), [src/web/static/css/dashboard.css](src/web/static/css/dashboard.css), [src/web/static/js/offline_map.js](src/web/static/js/offline_map.js) — WCAG 2.1 AA accessible UI + self-hosted offline GIS canvas renderer + ODbL attribution.
- [tests/test_phase4_offline_map.py](tests/test_phase4_offline_map.py) — Automated offline, CSP, accessibility, and upload tests.

## Phase 5 — Edge Optimisation, Security, Exports & Testing
- [src/security/__init__.py](src/security/__init__.py), [src/security/auth.py](src/security/auth.py), [src/security/crypto_audit.py](src/security/crypto_audit.py), [src/security/validation.py](src/security/validation.py) — Fail-closed JWT/RBAC, TLS 1.3/mTLS helper, model SHA-256 check, hash-chained audit log, path-traversal/zip-bomb/SSRF guards, atomic writes, formula-injection escaping.
- [src/edge/__init__.py](src/edge/__init__.py), [src/edge/optimizer.py](src/edge/optimizer.py) — Edge latency/INT8-sim benchmarking.
- [src/exports/__init__.py](src/exports/__init__.py), [src/exports/exporter.py](src/exports/exporter.py) — Formula-safe GeoJSON & CSV exporters.
- [tests/test_phase5_security_exports.py](tests/test_phase5_security_exports.py) — Phase 5 security & export tests.

## Phase 6 — Complete Integration & End-to-End Chennai Flood Demonstration
- [scripts/run_e2e_demo.py](scripts/run_e2e_demo.py) — Full end-to-end Adyar River Basin flood demonstration script.
- [scripts/run_dashboard.py](scripts/run_dashboard.py) — Offline Flask web dashboard launcher (`http://127.0.0.1:5000`).
- [README.md](README.md) — Project overview and quick-start commands.
- [.gitignore](.gitignore) — Excludes Python caches and reproducible generated `data/` artifacts.
- [tests/test_phase6_e2e.py](tests/test_phase6_e2e.py) — Full end-to-end integration test.
- [MANIFEST.md](MANIFEST.md) — This complete project file manifest.
