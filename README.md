# Adyar River Basin Flood Assessment & Response System (Chennai)

Offline-first, NavIC-exclusive (`GI` NMEA 0183 v4.11) flood assessment and emergency response system tailored to a **10 km × 10 km** planning area in the **Adyar River Basin, Chennai** (`EPSG:32644`).

## Key Capabilities
- **Region Specialisation (C1)**: `config/region.yaml` covering all 16 required sections, bilingual English/Tamil labels, explicit `TO VERIFY` tags, and upstream outside-boundary references (Mudichur, Tambaram, Manapakkam, Chembarambakkam Reservoir).
- **NavIC-Only Positioning (C2)**: Strict `GI` talker ID parser (`GGA`, `GLL`, `GSA`, `GSV`, `RMC`, `VTG`, `ZDA`), rejecting `GP/GL/GA/GB/GN`, 8-point integrity monitoring, degraded visual-inertial fallback, and `<= 10 m` DEM+GCP georeferencing refinement.
- **Offline GIS Map & Accessible Dashboard (C3 / WCAG 2.1 AA)**: Self-hosted Flask + HTML5 `<canvas>` GeoJSON renderer with restrictive CSP (`default-src 'self'`), zero external CDNs, ARIA live regions, and non-colour-only severity badges.
- **Agentic Emergency Reasoning & Security**: Bounded multi-agent triage (`NetworkX` flood-safe routing, remote-area fairness, commander HITL approval), fail-closed JWT/RBAC, SHA-256 hash-chained audit logs, and formula-safe CSV/GeoJSON exports.

## Quick Start

```powershell
# 1. Verify Phase 0 region config & EPSG:32644 bounds
python scripts/verify_phase0.py

# 2. Prepare offline regional datasets (SIMULATED mode)
python scripts/prepare_regional_data.py --mode sim

# 3. Run all 27 unit & integration tests
python -m unittest discover -s tests -v

# 4. Run end-to-end Chennai flood demonstration
python scripts/run_e2e_demo.py

# 5. Launch the offline web dashboard (http://127.0.0.1:5000/)
python scripts/run_dashboard.py --host 127.0.0.1 --port 5000
```
