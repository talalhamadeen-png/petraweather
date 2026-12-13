#!/usr/bin/env python3
"""Build same-origin static forecast JSON for Petra Weather maps.
The browser reads these files from GitHub Pages, avoiding cross-origin API calls on mobile.
"""
import json
import os
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "data" / "weather"
SOUTH, NORTH, WEST, EAST = 23.0, 39.0, 27.0, 45.0
NY, NX = 10, 14
POINTS = [
    {"lat": SOUTH + (NORTH-SOUTH)*y/(NY-1), "lon": WEST + (EAST-WEST)*x/(NX-1)}
    for y in range(NY) for x in range(NX)
]
COMMON = [
    "precipitation", "precipitation_probability", "snowfall", "temperature_2m",
    "wind_speed_10m", "wind_direction_10m", "wind_gusts_10m", "cloud_cover",
    "cloud_cover_low", "cloud_cover_mid", "cloud_cover_high", "dew_point_2m",
    "pressure_msl"
]
MODELS = {
    "gfs": {"url": "https://api.open-meteo.com/v1/gfs", "days": 16, "fields": COMMON + ["relative_humidity_2m", "cape", "visibility"]},
    "gem": {"url": "https://api.open-meteo.com/v1/gem", "days": 10, "fields": COMMON + ["relative_humidity_2m", "cape"]},
    "ukmo": {"url": "https://api.open-meteo.com/v1/forecast", "days": 7, "model": "ukmo_global_deterministic_10km", "fields": [v for v in COMMON if v != "precipitation_probability"] + ["relative_humidity_2m"]},
    "hres": {"url": "https://api.open-meteo.com/v1/ecmwf", "days": 15, "fields": [v for v in COMMON if v != "precipitation_probability"]},
    "ifs025": {"url": "https://api.open-meteo.com/v1/forecast", "days": 15, "model": "ecmwf_ifs025", "fields": [v for v in COMMON if v not in ("relative_humidity_2m", "precipitation_probability")]},
}

def fetch_batch(cfg, points):
    params = {
        "latitude": ",".join(f'{p["lat"]:.3f}' for p in points),
        "longitude": ",".join(f'{p["lon"]:.3f}' for p in points),
        "hourly": ",".join(cfg["fields"]),
        "forecast_days": str(cfg["days"]),
        "cell_selection": "nearest",
        "timezone": "Asia/Amman",
    }
    if cfg.get("model"):
        params["models"] = cfg["model"]
    url = cfg["url"] + "?" + urllib.parse.urlencode(params)
    req = urllib.request.Request(url, headers={"Accept": "application/json", "User-Agent": "PetraWeather/1.0"})
    last = None
    for attempt in range(4):
        try:
            with urllib.request.urlopen(req, timeout=45) as response:
                payload = json.loads(response.read().decode("utf-8"))
            if isinstance(payload, dict) and payload.get("error"):
                raise RuntimeError(payload.get("reason", "Open-Meteo returned an error"))
            rows = payload if isinstance(payload, list) else [payload]
            if len(rows) != len(points) or not rows or not rows[0].get("hourly", {}).get("time"):
                raise RuntimeError(f"Unexpected response shape: expected {len(points)} locations, got {len(rows)}")
            return rows
        except urllib.error.HTTPError as exc:
            body = exc.read(1000).decode('utf-8', errors='replace')
            if exc.code not in (429, 500, 502, 503, 504):
                raise RuntimeError(f'HTTP {exc.code}: {body}')
            last = RuntimeError(f'HTTP {exc.code}: {body}')
            if attempt < 3:
                time.sleep(5 * (2 ** attempt))
        except Exception as exc:
            last = exc
            if attempt < 3:
                time.sleep(3 * (2 ** attempt))
    raise RuntimeError(str(last))

def main():
    OUT.mkdir(parents=True, exist_ok=True)
    generated = datetime.now(timezone.utc).isoformat()
    failures = []
    for name, cfg in MODELS.items():
        try:
            rows = []
            for start in range(0, len(POINTS), 50):
                rows.extend(fetch_batch(cfg, POINTS[start:start+50]))
                time.sleep(1)
            if len(rows) != len(POINTS):
                raise RuntimeError(f"Expected {len(POINTS)} points, received {len(rows)}")
            payload = {"model": name, "generated_at": generated, "points": rows}
            target = OUT / f"{name}.json"
            tmp = target.with_suffix(".json.tmp")
            tmp.write_text(json.dumps(payload, separators=(",", ":"), ensure_ascii=False), encoding="utf-8")
            tmp.replace(target)
            print(f"OK {name}: {len(rows)} grid points")
        except Exception as exc:
            failures.append(f"{name}: {exc}")
            print(f"ERROR {name}: {exc}")
    if failures and len(failures) == len(MODELS):
        raise SystemExit("All model downloads failed: " + "; ".join(failures))
    if failures:
        print("Partial model failures: " + "; ".join(failures))

if __name__ == "__main__":
    main()
