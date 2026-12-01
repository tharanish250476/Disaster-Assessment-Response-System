/* Self-hosted Offline GIS Map Renderer & Dashboard Controller (Zero External CDNs) */
(function () {
  "use strict";

  const BBOX = {
    minLat: 12.961324,
    maxLat: 13.052016,
    minLon: 80.183746,
    maxLon: 80.276235
  };

  let zoom = 1.0;
  let panX = 0;
  let panY = 0;
  let dragging = false;
  let lastX = 0;
  let lastY = 0;

  const layers = {
    river: null,
    roads: null,
    buildings: null,
    facilities: [],
    hist2015: null,
    hist2023: null
  };
  const visible = {
    river: true,
    roads: true,
    buildings: true,
    facilities: true,
    hist2015: false,
    hist2023: false
  };

  function project(lon, lat, width, height) {
    const nx = (lon - BBOX.minLon) / (BBOX.maxLon - BBOX.minLon);
    const ny = 1.0 - (lat - BBOX.minLat) / (BBOX.maxLat - BBOX.minLat);
    return [
      (nx - 0.5) * width * zoom + width * 0.5 + panX,
      (ny - 0.5) * height * zoom + height * 0.5 + panY
    ];
  }

  function drawLineString(ctx, coords, w, h, color, lineWidth) {
    if (!coords || coords.length < 2) return;
    ctx.beginPath();
    ctx.strokeStyle = color;
    ctx.lineWidth = lineWidth;
    coords.forEach((pt, idx) => {
      const [x, y] = project(pt[0], pt[1], w, h);
      if (idx === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();
  }

  function drawPolygon(ctx, rings, w, h, fill, stroke) {
    if (!rings || !rings.length) return;
    ctx.beginPath();
    rings[0].forEach((pt, idx) => {
      const [x, y] = project(pt[0], pt[1], w, h);
      if (idx === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  function render() {
    const canvas = document.getElementById("adyar-map-canvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    ctx.strokeStyle = "#334155";
    ctx.strokeRect(4, 4, w - 8, h - 8);

    if (visible.hist2015 && layers.hist2015) {
      layers.hist2015.features.forEach((f) =>
        drawPolygon(ctx, f.geometry.coordinates, w, h, "rgba(239,68,68,0.28)", "#ef4444")
      );
    }
    if (visible.hist2023 && layers.hist2023) {
      layers.hist2023.features.forEach((f) =>
        drawPolygon(ctx, f.geometry.coordinates, w, h, "rgba(249,115,22,0.28)", "#f97316")
      );
    }
    if (visible.roads && layers.roads) {
      layers.roads.features.forEach((f) =>
        drawLineString(ctx, f.geometry.coordinates, w, h, "#94a3b8", 2)
      );
    }
    if (visible.buildings && layers.buildings) {
      layers.buildings.features.forEach((f) =>
        drawPolygon(ctx, f.geometry.coordinates, w, h, "rgba(250,204,21,0.4)", "#facc15")
      );
    }
    if (visible.river && layers.river) {
      layers.river.features.forEach((f) =>
        drawLineString(ctx, f.geometry.coordinates, w, h, "#38bdf8", 5)
      );
    }
    if (visible.facilities && layers.facilities.length) {
      ctx.font = "11px system-ui, sans-serif";
      layers.facilities.forEach((fac) => {
        if (!fac.inside_study_area) return;
        const [x, y] = project(fac.lon, fac.lat, w, h);
        ctx.fillStyle = fac.category === "place_labels" ? "#a7f3d0" : "#f472b6";
        ctx.beginPath();
        ctx.arc(x, y, fac.category === "place_labels" ? 3 : 4.5, 0, Math.PI * 2);
        ctx.fill();
        if (fac.category === "place_labels" || fac.category === "hospitals") {
          ctx.fillStyle = "#e2e8f0";
          ctx.fillText(fac.name.replace(" (TO VERIFY)", ""), x + 6, y + 3);
        }
      });
    }
  }

  function announce(msg) {
    const live = document.getElementById("map-live-status");
    if (live) live.textContent = msg;
  }

  async function loadLayers() {
    const mapEndpoints = {
      river: "/api/layers/adyar_river_corridor.geojson",
      roads: "/api/layers/roads_32644.geojson",
      buildings: "/api/layers/buildings_32644.geojson",
      hist2015: "/api/layers/historical_flood_2015.geojson",
      hist2023: "/api/layers/historical_flood_2023_michaung.geojson"
    };
    for (const [key, url] of Object.entries(mapEndpoints)) {
      const resp = await fetch(url);
      if (resp.ok) layers[key] = await resp.json();
    }
    const regResp = await fetch("/api/region");
    if (regResp.ok) {
      const reg = await regResp.json();
      layers.facilities = reg.features || [];
    }
    render();
    announce("Offline Adyar River Basin GIS layers loaded.");
  }

  function badgeClass(level) {
    if (level === "CRITICAL") return "badge badge-critical";
    if (level === "HIGH") return "badge badge-high";
    if (level === "MODERATE") return "badge badge-moderate";
    return "badge badge-low";
  }

  document.addEventListener("DOMContentLoaded", () => {
    loadLayers().catch(() => announce("Failed to load local GIS layers."));

    const canvas = document.getElementById("adyar-map-canvas");
    if (canvas) {
      canvas.addEventListener("mousedown", (e) => {
        dragging = true;
        lastX = e.clientX;
        lastY = e.clientY;
      });
      window.addEventListener("mouseup", () => { dragging = false; });
      window.addEventListener("mousemove", (e) => {
        if (!dragging) return;
        panX += e.clientX - lastX;
        panY += e.clientY - lastY;
        lastX = e.clientX;
        lastY = e.clientY;
        render();
      });
    }

    document.getElementById("zoom-in-btn")?.addEventListener("click", () => {
      zoom = Math.min(4.0, zoom * 1.25);
      render();
      announce("Map zoomed in.");
    });
    document.getElementById("zoom-out-btn")?.addEventListener("click", () => {
      zoom = Math.max(0.5, zoom / 1.25);
      render();
      announce("Map zoomed out.");
    });
    document.getElementById("reset-view-btn")?.addEventListener("click", () => {
      zoom = 1.0;
      panX = 0;
      panY = 0;
      render();
      announce("Map view reset to 10 km x 10 km EPSG:32644 boundary.");
    });
    document.querySelectorAll("[data-layer-toggle]").forEach((cb) => {
      cb.addEventListener("change", (ev) => {
        const key = ev.target.getAttribute("data-layer-toggle");
        visible[key] = ev.target.checked;
        render();
        announce(`Layer ${key} ${ev.target.checked ? "shown" : "hidden"}.`);
      });
    });

    document.getElementById("run-sim-btn")?.addEventListener("click", async () => {
      const out = document.getElementById("assessment-output");
      const navicOut = document.getElementById("navic-output");
      if (out) out.textContent = "Running offline Adyar River Basin simulation...";
      const resp = await fetch("/api/demo-triage", { method: "POST" });
      if (!resp.ok) {
        if (out) out.textContent = "Simulation failed.";
        return;
      }
      const data = await resp.json();
      if (out) {
        out.innerHTML =
          `<p><span class="${badgeClass(data.cv_severity)}">${data.cv_severity}</span> ` +
          `<strong>Route:</strong> ${data.recommended_route.join(" → ")}</p>` +
          `<p><strong>HITL Approved:</strong> ${data.hitl_approved} | <strong>Fairness:</strong> ${data.fairness_passed}</p>` +
          `<p><strong>Edge Bench:</strong> ${data.edge_benchmark.fp32_mean_ms} ms FP32 / ${data.edge_benchmark.int8_quantized_sim_ms} ms INT8 (${data.edge_benchmark.origin})</p>`;
      }
      if (navicOut) {
        const acc = data.georef_accuracy;
        navicOut.innerHTML =
          `<p><strong>NavIC Integrity:</strong> ${data.navic_integrity_status} (Rejected non-GI: ${data.navic_rejected_non_gi})</p>` +
          `<p><strong>Baseline Mean Err:</strong> ${acc.navic_baseline_mean_m} m → <strong>Refined:</strong> ${acc.refined_mean_m} m (≤10 m: ${acc.target_10m_achieved}, ${acc.origin})</p>`;
      }
      announce("Adyar flood simulation completed.");
    });

    document.getElementById("upload-form")?.addEventListener("submit", async (ev) => {
      ev.preventDefault();
      const input = document.getElementById("image-input");
      const out = document.getElementById("assessment-output");
      if (!input?.files?.length) {
        if (out) out.textContent = "Please select a PNG, JPEG, or TIFF image first.";
        return;
      }
      const token = document.body.getAttribute("data-local-token") || "";
      const formData = new FormData();
      formData.append("image", input.files[0]);
      const resp = await fetch("/api/assess", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: formData
      });
      const res = await resp.json();
      if (!resp.ok) {
        if (out) out.textContent = `Error: ${res.error || "Upload failed"}`;
        return;
      }
      if (out) {
        out.innerHTML =
          `<p><span class="${badgeClass(res.severity_level)}">${res.severity_badge}</span> ` +
          `Water: ${(res.water_fraction * 100).toFixed(1)}% | Conf: ${res.confidence} (${res.origin})</p>` +
          `<p>Road blockage suspected: <strong>${res.road_blockage_suspected}</strong></p>`;
      }
    });

    document.addEventListener("keydown", (ev) => {
      if (ev.key === "Escape") {
        zoom = 1.0;
        panX = 0;
        panY = 0;
        render();
        announce("Map view reset via Escape.");
      }
    });
  });
})();
