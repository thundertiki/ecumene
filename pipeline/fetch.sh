#!/usr/bin/env bash
# Download raw border datasets into pipeline/raw (git-ignored). Safe to re-run; skips files already present.
set -euo pipefail
RAW="$(dirname "$0")/raw"
mkdir -p "$RAW/hb"

get() { [ -s "$2" ] || { echo "fetch $1"; curl -sfL -o "$2" "$1"; }; }

# historical-basemaps (GPL-3.0): slices up to 1880 for the dates before 1886; 1900+ slices only supply period names for tier B
HB=https://raw.githubusercontent.com/aourednik/historical-basemaps/master/geojson
for f in bc123000 bc10000 bc8000 bc5000 bc4000 bc3000 bc2000 bc1500 bc1000 bc700 bc500 bc400 bc323 bc300 bc200 bc100 bc1 \
         100 200 300 400 500 600 700 800 900 1000 1100 1200 1279 1300 1400 1492 1500 1530 \
         1600 1650 1700 1715 1783 1800 1815 1878 1880 \
         1900 1914 1920 1930 1938 1945 1960 1994 2000 2010; do
  get "$HB/world_$f.geojson" "$RAW/hb/world_$f.geojson"
done

# States before 1886: Cliopatria v0.2.2 (CC BY 4.0). A 300 MB zip with a zip inside; only the shapes (177 MB) are kept.
CLIO="$RAW/cliopatria"
if [ ! -s "$CLIO/cliopatria.geojson" ]; then
  mkdir -p "$CLIO"
  get https://zenodo.org/api/records/24518977/files/Seshat-Global-History-Databank/cliopatria-v0.2.2.zip/content "$CLIO/all.zip"
  unzip -p "$CLIO/all.zip" '*/cliopatria.geojson.zip' > "$CLIO/shapes.zip"
  unzip -oq "$CLIO/shapes.zip" cliopatria.geojson -d "$CLIO"
  rm "$CLIO/all.zip" "$CLIO/shapes.zip"
fi

# Tier B: CShapes 2.0 (CC BY-NC-SA 4.0), Gleditsch-Ward variant, via the CRAN package mirror
get https://raw.githubusercontent.com/cran/cshapes/master/inst/extdata/cshapes_2_gw.topojson.xz "$RAW/cshapes_gw.topojson.xz"
[ -s "$RAW/cshapes_gw.topojson" ] || xz -dk "$RAW/cshapes_gw.topojson.xz"

# Tier C: Natural Earth admin-0 50m (public domain)
get https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_50m_admin_0_countries.geojson "$RAW/ne_50m_admin0.geojson"

# Today's cities, for the quiz's pins (quiz.mjs): Natural Earth (public domain)
get https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_50m_populated_places_simple.geojson "$RAW/ne_50m_places.geojson"

# Rivers, lakes, sea-floor depths and hill shading: Natural Earth (public domain), for physical.mjs, bathymetry.mjs and relief.py
mkdir -p "$RAW/ne"
for f in ne_10m_rivers_lake_centerlines ne_10m_rivers_europe ne_50m_lakes \
         ne_10m_bathymetry_K_200 ne_10m_bathymetry_J_1000 ne_10m_bathymetry_H_3000 ne_10m_bathymetry_F_5000; do
  get "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/$f.geojson" "$RAW/ne/$f.geojson"
done
get https://naciscdn.org/naturalearth/50m/raster/SR_50M.zip "$RAW/ne/SR_50M.zip"
[ -s "$RAW/ne/SR_50M.tif" ] || unzip -qo "$RAW/ne/SR_50M.zip" -d "$RAW/ne"
echo done
