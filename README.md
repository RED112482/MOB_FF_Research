# MOB Flood Lab

Retrospective flood research for the Mobile/Pensacola forecast area. Download the raw index.html and open it locally. All data are embedded. For GitHub Pages, use main and the repository root.

The heat map includes 675 WFO MOB Local Storm Reports on 141 UTC dates from the supplied 2016–2026 extract. Toggle between reports and dates, select a cell and export matching rows. Keyword cues require human review. Counts depend on exposure and reporting practices.

## June 19, 2023 replay

Select Replay to inspect 14 reports and 16 NOAA MRMS FLASH CREST maximum unit streamflow grids from 1800–2030 UTC. Change the radius or switch between the maximum and spatial 90th percentile. The dashed line marks the report valid time. The 30-minute difference ends at the last grid time at or before the report. Grid availability can lag valid time. Peaks may occur after the report.

Values use cfs/smi (cubic feet per second per square mile). Multiply native m³/s/km² by 1.609344² / 0.3048³ before rounding. CSV columns include UTC and units. Empty fields mean no replay data.

Run python refresh.py from the repo root with Python 3, NumPy, curl and GDAL with GRIB support to rebuild the pilot from [NOAA MRMS](https://noaa-mrms-pds.s3.amazonaws.com/?list-type=2&prefix=CONUS/FLASH_CREST_MAXUNITSTREAMFLOW_00.00/20230619/). The script reuses embedded report locations and [county boundaries](https://raw.githubusercontent.com/plotly/datasets/master/geojson-counties-fips.json). Check the 1855 UTC Theodore report at 3 km. The 1800 UTC maximum should be about 439 cfs/smi.

Research only. No trained probabilities or validated warning thresholds. See the study design below the map for sampling and evaluation plans.
