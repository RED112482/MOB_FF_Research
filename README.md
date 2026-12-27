# MOB Flood Lab

Retrospective flood research for the Mobile/Pensacola forecast area. Download the raw index.html and open it locally. All data are embedded. For GitHub Pages, use main and the repository root.

The heat map includes 675 WFO MOB Local Storm Reports on 141 UTC dates from the supplied 2016–2026 extract. Toggle between reports and dates, select a cell and export matching rows. Keyword cues require human review. Counts depend on exposure and reporting practices.

## June 19, 2023 replay

Select Replay to inspect 14 reports and 16 NOAA MRMS FLASH CREST maximum unit streamflow grids from 1800–2030 UTC. Change the radius or switch between the maximum and spatial 90th percentile. The dashed line marks the report valid time. The 30-minute difference ends at the last grid time at or before the report. Grid availability can lag valid time. Peaks may occur after the report.

Values use cfs/smi (cubic feet per second per square mile). Multiply native m³/s/km² by 1.609344² / 0.3048³ before rounding. CSV columns include UTC and units. Empty fields mean no replay data.

Run python refresh.py from the repo root with Python 3, NumPy, curl and GDAL with GRIB support to rebuild the pilot from [NOAA MRMS](https://noaa-mrms-pds.s3.amazonaws.com/?list-type=2&prefix=CONUS/FLASH_CREST_MAXUNITSTREAMFLOW_00.00/20230619/). The script reuses embedded report locations and [county boundaries](https://raw.githubusercontent.com/plotly/datasets/master/geojson-counties-fips.json). Check the 1855 UTC Theodore report at 3 km. The 1800 UTC maximum should be about 439 cfs/smi.

Research only. No trained probabilities or validated warning thresholds. See the study design below the map for sampling and evaluation plans.

## Historical extraction engine

The April 7, 2025 replay contains 11 reports. Select **All extracted reports** to include the 14 original June cases. Browser CSV exports use one row per report and grid time for the selected radius and statistic. April-2025.csv includes all radii, both statistics, change fields, quality flags and the NOAA source URL for each sample.

Install Python 3.10+, NumPy, curl and GDAL Python bindings with GRIB support. On Ubuntu install python3-gdal, python3-numpy and curl. From the repo root run

```sh
/usr/bin/python3 test_engine.py
/usr/bin/python3 extract.py --all --plan
/usr/bin/python3 extract.py --date 2025-04-07 --embed
```

- Repeat --date to combine UTC dates. Use --all for the full backfill. Plan first. The supplied catalog requires 4,332 candidate downloads after the archive starts and about 4.2 GB of cached arrays. Use --workers 1 on memory-limited machines. Each worker decodes a CONUS grid.
- Each run replaces samples.csv. Save it under an event name before the next run. Cached 400 × 300 regional arrays in cache/ are reused. Delete a cached frame to refresh it. Failed frames are retried on rerun. Avoid concurrent writers.
- --embed writes complete time series into index.html, preserving prior series when a new window is incomplete. A complete time series requires at least one usable cell per frame and radius. Inspect partial_cells before modeling. The April sample has 294 of 1,401 radius/time rows with some missing cells. Compare only consistent spatial support where possible.
- Run /usr/bin/python3 inventory.py to refresh coverage.csv and report badges. The initial NOAA prefix listing begins 2020-10-14 21:10 UTC. Recheck FIRST in inventory.py if the archive expands. Complete listings for 319 reports, partial for 14 and 342 before this source began. Object names alone do not verify usable grids.
- Windows include every 10-minute grid inside [LSR − 6 h, LSR + 1 h], 42 or 43 frames. Changes are differences of spatial maxima over 10, 30 and 60 minutes, in cfs/smi. Missing endpoints stay blank. The maximizing pixel may change. Use offset_min and actual product latency to exclude unavailable information. Post-report samples are for diagnosis only.
- This stage samples CREST at report locations. Unreported wet periods, other products and independent verification remain future work.
