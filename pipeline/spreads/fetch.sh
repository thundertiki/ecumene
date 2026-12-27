#!/usr/bin/env bash
# Download the lists behind the farming subject into pipeline/raw/farming (git-ignored). Safe to re-run; skips files already there.
set -euo pipefail
OUT="$(dirname "$0")/../raw/farming"
mkdir -p "$OUT/rice" "$OUT/p3k" "$OUT/regions"
cd "$OUT"
get() { [ -s "$2" ] || { echo "fetch $2"; curl -sfL --retry 3 -o "$2" "$1"; }; }

PLOS='https://journals.plos.org/plosone/article/file?type=supplementary&id=10.1371/journal.pone.'
get 'https://journals.plos.org/plosbiology/article/file?type=supplementary&id=10.1371/journal.pbio.0030410.st001' pinhasi.xls
get "${PLOS}0095714.s002" gangal.pdf
get "${PLOS}0137024.s001" rice.zip
get "${PLOS}0087854.s006" bantu.docx
get https://raw.githubusercontent.com/ercrema/yayoi_rice_dispersal/main/data/R14CDB.csv japan.csv
get https://zenodo.org/api/records/16394072/files/people3k/p3k14c-2025.07.zip/content p3k.zip
for c in intcal20 shcal20; do get "https://intcal.org/curves/$c.14c" "$c.14c"; done
# Harvard Dataverse holds these two (doi:10.7910/DVN/CNCANQ, CQWUBI); the project's own repository has the same files.
GLOBE=https://raw.githubusercontent.com/benmarwick/ArchaeoGLOBE/c724f08a07ecc49fa7797455f9c35d497f4fef88/analysis/data/raw-data
get "$GLOBE/ARCHAEOGLOBE_CONSENSUS_ASSESSMENT.tab" ARCHAEOGLOBE_CONSENSUS_ASSESSMENT.tab
for e in dbf prj shp shx; do get "$GLOBE/ArchaeoGLOBE_Simplified_Regions/ArchaeoGLOBE_Simplified_Regions.$e" "regions/r.$e"; done

# HYDE 3.3, cropland alone (448 MB): the copy on Zenodo of https://doi.org/10.24416/UU01-94FNH0
get https://zenodo.org/api/records/23208896/files/cropland.nc/content hyde-cropland.nc
echo '0ed2c2b25fb48776be30bd98a3addc23  hyde-cropland.nc' | md5sum -c --quiet

[ -s 'rice/Rice Archaeological Database.kml' ] || unzip -qo rice.zip -d rice
[ -s p3k/dates.csv ] || unzip -p p3k.zip '*/inst/p3k14c_scrubbed_fuzzed.csv' > p3k/dates.csv
[ -s gangal.txt ] || pdftotext -layout gangal.pdf gangal.txt
echo done
