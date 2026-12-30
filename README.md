# MOB Flood Lab

Retrospective research for the Mobile/Pensacola forecast area. [Open the explorer](https://red112482.github.io/MOB_FF_Research/) or extract the full repository and open index.html in a modern browser with DecompressionStream. Keep all sibling files and directories together. The optional Streets layer needs internet access. GitHub Pages uses the repository root on main.

## Warning / Advisory metrics

Select a product row to compare historical coverage with the first sampled CREST Δ10 and Computed P hits. Default settings use any FFW, a 3 km radius, three hours and exploratory thresholds of 50 cfs/smi per 10 minutes and 1,000 P. Each LSR counts once per applicable row. The same warning and storm can contribute many reports. Counts are impact weighted and cannot estimate independent warning-level skill.

The archived [IEM polygon interval service](https://mesonet.agron.iastate.edu/api/1/openapi.json) supplies MOB FA.Y and FF.W geometry revisions. The build requests updates with only_new=false and uses UTC polygon validity intervals, capped at event expiration. Point-on-edge matches count. The case map links to archived NWS text for each matching revision. FF.W tags use the matching VTEC segment in NEW and follow-up texts. CONSIDERABLE is distinct from CATASTROPHIC or an explicit flash flood emergency. Untagged warnings, including legacy products, are grouped with Base. An untagged EXP carries the previous tier. The classification describes the product, not the observed severity.

Coverage is evaluated at LSR valid time, including starts and excluding ends. The earliest start of continuous point coverage within an active event determines the lead. Tier changes reset the exact tier clock. For example, a Base warning at 13Z and Considerable update at 14Z covering a 14:20Z report yield 80 minutes for Any FFW and 20 minutes for Considerable. Ended coverage is history only. An advisory preceding a warning is a spatial and temporal association, not proof of a formal upgrade. The list search and secondary filters narrow the export without changing the top-level summary.

Signal difference in minutes equals coverage start minus first sampled threshold hit. Positive values mean earlier. A first-grid hit is left-censored. Partial windows, first-grid hits, absent MRMS, no hits and unmatched reports do not supply timed pairs. The two signals can have different denominators. Delayed reports, unavailable delivery times, uncertain coordinates and legacy tagging limit interpretation. Neither earlier grid times nor retrospective report counts establish attainable warning lead time, detection skill or false alarms.

Rebuild with Python 3, Shapely and curl using `python warning_build.py`, then run `node check-warnings.cjs`. Source responses are cached in cache/alerts. Clear that directory for a fresh retrieval. The archive years cover the 2016–2026 catalog. Review the date bounds before adding years.

## Impact map

Select an exact impact level and one product. The map starts at L3 and CREST unit flow with a 3 km radius and a three-hour lookback. UTC year and month filters use the recorded LSR time. The map uses saved edits, then auto-filled labels, then provisional labels. Reviewed only excludes auto-filled and provisional rows.

Each square shows the median of individual report peaks. The report radius controls the MRMS sample. The approximate map cell size only groups report locations, using the Explorer grid origin and scale. Click a square to review its reports. Repeated reports from a storm may dominate a cell. A blank cell gives no evidence about local susceptibility. Report-only samples cannot establish the minimum needed for an impact or the probability of flooding.

## Computed P and signed Δ10

[Viewer implementation](https://github.com/RED112482/mrms-cusf-viewer/blob/81e865a8617ca7dc033523981d09192a84ab816e/app.py#L7910). Use native CREST cells ten minutes apart before taking spatial statistics. Missing pairs stay missing. The Viewer resamples for display, so individual pixels may differ. For P only, multiply each raw field by 91.8 and clip to [0,2000]. Let C be the current clipped value, d its change, and f = min(C/200, 1).

    low = 1500 expm1(0.001 d) / expm1(0.25)
    high = 5000 expm1(0.007 d) / expm1(1.75)
    P = clip((1-f) low + f high, 0, 5000)

P is a score. Ordinary Δ10 uses the uncapped difference in cfs/smi. After refreshing crest-frames run `node build-p.cjs` with Node 22+. Rebuild the study with crest_study.py, then run `node check-p.cjs`. The study CSV now has separate unit and peak columns. The held-out Brier arrays follow this order — level, level + Δ10, level + Δ30, Δ10, P, level + P, level + Δ10 + P. Gains compare each subsequent entry with level alone.

## Click a report to review its radar history

Click a report point on the Explorer or study-area map, or select a report in the list. The selected location is highlighted. The popup lists all 14 metrics together. The report menu and Previous/Next stay within the active selection, with reports at identical coordinates grouped together. Close the dialog to return to the map. Pre-archive reports still open with their text and label.

The default **3 hours** covers the 180 minutes through the recorded LSR time, including both endpoints. Choose **2 hours**, **1 hour**, **30 min** or **LSR time** for the original single scheduled sample. Select a product row to see the first sampled maximum or a trend bar to inspect a specific grid. The slider follows the selected product. **At LSR** is the latest scheduled grid at or before the reference time, even if a shorter lookback excludes that grid. Blank values represent missing samples. The CSV in the popup exports every scheduled time for the selected window and radius. Extended replay opens the longer Explorer timeline.

Cases by impact, study-area distributions, severity comparisons and their exports use the selected window. The primary statistic is the largest grid-cell value inside the selected circle across sampled times. The P90 option takes the highest spatial 90th percentile across the same times, independently. Times can differ between products and between the two statistics. Tied peaks use the earliest valid sample. Flat series have no distinct peak. A missing grid is skipped, not replaced by zero. The summaries use reports with at least one valid sample for that product. Review usable versus expected counts for gaps.

This is a sampled maximum. Sampling follows the existing 10-minute UTC replay clock plus the latest product grid at the LSR, deduplicated by native time. Products updated every two minutes can peak between samples. The 3 h and 6 h radar QPE products use hourly timestamps and may contribute only one observation. Their accumulation periods can extend before the analysis window. No grid valid after the LSR is used. Grid valid time is not the time it reached the forecast office.

A three-hour lookback is exploratory. It does not estimate a report delay. Compare the peak with the LSR-time value, verify onset independently where possible and consider longer delays in the extended replay. Retrospective maxima involve multiple opportunities to find extreme values. This selection does not prove causation or establish warning lead time. The CREST threshold and sustained-rise comparisons allow 1, 2, 3 or 6 hours. The dedicated full-window study and fixed model landmarks are unchanged.

At two or three hours the popup shows independent hourly maxima. Click a value to load its first peak grid. Hour 1 includes ages 0–60 minutes, hour 2 covers >60–120 and hour 3 covers >120–180. Each timestamp belongs to one interval. The CSV summaries include each full selected hour’s maximum, age, usable count and scheduled count. Cases by impact compares the selected peak statistic against the final hour using reports with all scheduled grids usable. A tie in the final hour does not count as an increase.

The Three-hour MRMS backfill workflow uses extend_hours.py to reuse existing samples and retrieve missing older frames. For a local incremental rebuild run extend_hours.py, extend_hours.py --merge, then verify_hour.py with system Python. Verify that all chunks are present before publishing. To rebuild the three-hour data from scratch, keep the existing crest-frames directory and case-data.js. Run the following from the repository root. Allow disk space for regional NOAA caches. Repeat the first command for transient failures.

```sh
/usr/bin/python3 hour_build.py --download --workers 4
/usr/bin/python3 hour_pack.py
/usr/bin/python3 verify_hour.py
```

## Draw a study area

In **Cases by impact**, expand **Draw a study area**. Use the city menu, drag and zoom to orient the map. Click **Draw polygon**, click three or more corners and choose **Finish area** or click the first point. Undo fixes a vertex. The **Pensacola example** uses a demonstration rectangle, not a municipal boundary. Saving an area stores its outline in this browser. Export GeoJSON to preserve the geometry separately.

Finishing or opening an area searches all records, keeping the radius but resetting the year, county, label and coverage filters. Apply those filters afterward. **All records in area** removes those filters without changing the boundary. **Clear area** removes just the boundary. The area summary, case list, comparisons and exports follow the same selection. **Summary CSV** includes product-specific usable counts, distinct dates and quartiles. **Cases CSV** includes each selected report and field.

Point-in-polygon includes boundary points and uses the displayed Web Mercator segments. The full report circle is sampled even when it crosses the outline. The area panel summarizes selected-window circle maxima or peak spatial P90 values across available reports. Repeated reports contribute separately. Counts can reflect reporting practices and storm clustering. Recorded points have limited precision, and polygons are not drainage basins.

The Explorer density map opens with extra regional context. Drag and wheel zoom are enabled on both the density and replay maps. The replay **Recenter** button resets its view. Zooming out shows boundary context outside the archived cutout without extrapolating MRMS data.

## Cases by impact

Open **Cases by impact**, choose a year and county, then use **Previous** and **Next**. Choose 1, 3 or 5 km to update the case and group summaries together. Use **View case metrics** from the Explorer, or **View case** from Report Classifier Training. **Review label** opens the same report for manual correction. Saved changes affect live comparisons. These labels describe documented impacts, not official hazard categories.

The case table opens the radar popup at the selected product. Lookback windows use archived samples stored alongside the application. Online access is required only for additional unbundled fields and times in the extended replay and optional street tiles. CREST unit streamflow uses cfs/smi.

**Compare MRMS values by impact** computes medians, interquartile ranges and maxima across reports for the selected spatial statistic. Use **All products by severity** for a matrix of medians with sample sizes. The filters apply to all results and exports. Choose **Reviewed** to exclude automatic and provisional labels. The county is from the original LSR. The urban area is from the existing 2020 Census point classification for complete CREST study cases only. Neither delineates a drainage basin. Unclassified locations remain separate. Repeated reports, unequal storm samples, window age, incomplete coverage and reporting delay limit comparisons. There are no non-event controls or estimated warning thresholds.

The case and selection CSVs contain one row per LSR and product at the selected radius. Null measurements remain blank. **Coverage** is the CREST window inventory. For each product, check the valid cell count separately. The snapshots do not include remark classifications from other users. Saved labels come from this browser.

To regenerate from the repository root with GDAL and NumPy installed, run

```sh
/usr/bin/python3 case_metrics.py --download --workers 4
/usr/bin/python3 verify_cases.py
```

The extractor deduplicates product and native UTC grid pairs across reports, checks metadata via grids.py and caches regional arrays. A second download pass retries unavailable files. Verification compares timestamps, units, spatial statistics, archived April snapshot values and compatible CREST series.

## Select a report

Choose **LSR date** from all 141 UTC report dates or use **Through** for a date range. Select a report from the list or map. The 333 archive-backed reports support CREST plus on-demand soil saturation, precipitation rate, radar QPE, QPE/FFG and QPE/ARI. The latter three have 1, 3 and 6 hour fields. The 342 older reports are available for mapping and labeling. Their MRMS grids are outside the connected archive.

Selecting a field marked ↓ loads its time series from the [NOAA MRMS archive](https://noaa-mrms-pds.s3.amazonaws.com/) starting near the cursor. **Load all products** queues all missing fields. A full window can require hundreds of MB. Stop and retry missing grids as needed. Keep the case open while loading. Up to six reports stay in memory until reload. Offline use is limited to packaged fields. A missing timestamp or failed request remains a gap. Ranges and maxima describe loaded samples only. Check usable counts before exporting.

The worker in archive.js verifies native CONUS grid geometry, reference time and PNG packing before converting each 32 × 24 cutout. It handles GRIB2 template 5.41 with no bitmap, regular north-to-south 0.01° spacing and the existing product schedules. Changes in packing or missing historical products can prevent loading. The 25 preloaded cases retain their original multi-product views. Choose **Full CREST window** there for the on-demand workflow.

## Report density

Explore 675 LSRs. Heat and contours use the reported coordinates at source precision. Switch between reports and distinct UTC days. Zoom, pan, select a location to list the reports in that grid cell, or select an LSR to open its replay. Heat, contours, points, counts, primary highways and optional online streets have independent controls. Use **Fit region** to zoom out and **Clear cell** to restore the filtered list.

Heat radius is Gaussian standard deviation in km with a cutoff at three standard deviations. Daily mode keeps the largest weight per day at each location. The logarithmic scale uses the peak at report points for the current filters. Contours trace 20, 40, 60 and 80 percent of log-scaled intensity. Zooming preserves the reference, changing filters recomputes it. The optional square grid uses approximate regional distances and raw counts. Reporting density depends on observation opportunity, event clustering and duplicated incidents. It cannot measure flood probability.

## Replay ranges

- **Replay ranges** follows the current filters and cell. Sort by the highest CREST unit streamflow or 10/30-minute change, choose 1, 3 or 5 km, and select a row to locate the first maximum. [Download all ranges](crest/replay-ranges.csv). Minimum and maximum refer to the series of circle maxima. The individual replay can also show the range of spatial P90.
- **All available CREST** includes 319 complete windows and 14 partial windows. Another 342 LSRs predate this archive and stay on the map. Native 0.01° tiles are 32 × 24 pixels. Each replay targets ten-minute grids from six hours before through one hour after the recorded LSR, with the latest prior grid at an off-cycle LSR. No gap filling. Usable grid counts exclude repeated cursor references. For partial windows, the stable spatial mask covers available frames only. Missing operands invalidate a change. Lagged changes use earlier source grids when available.
- **Preloaded products** retains the two detailed cases. Select **Full CREST window** on those reports for the longer CREST view. Use the switched product’s grid timestamps when interpreting different update frequencies. CSV exports distinguish grid and cursor times.
- **CREST study → Sustained rises** links each case to the strongest pre-report rise for the selected lookback, radius and run length. **Same-cell level and rise** in a CREST replay shows the number of cells meeting either or both illustrative criteria at the cursor and jumps to the first joint occurrence observed anywhere before the LSR in that replay. The first observed hit may already be in progress. [Measurements](crest/rises.csv) · [Results and limitations](crest/rise-analysis.md).

### Rebuild the new layers

Run after the complete historical cohort below. Requires GDAL with GEOS, NumPy, curl and Node 20+ for the decoder tests. The partial fetch logs expected HTTP 404s for missing archive grids. Verify the published grid counts before releasing regenerated data. The map uses locally bundled Leaflet, d3-array and d3-contour with licenses in vendor. Street tiles are provided by [OpenStreetMap contributors](https://www.openstreetmap.org/copyright).

```sh
/usr/bin/python3 partial.py
/usr/bin/python3 pack_crest.py
/usr/bin/python3 ranges.py
curl -fsSL https://www2.census.gov/geo/tiger/GENZ2020/shp/cb_2020_us_ua20_500k.zip -o urban.zip
/usr/bin/python3 rise_study.py
/usr/bin/python3 -m unittest test_rises
node verify_replays.cjs
curl -fsSLO https://www2.census.gov/geo/tiger/GENZ2023/shp/cb_2023_us_county_500k.zip
curl -fsSLO https://www2.census.gov/geo/tiger/TIGER2023/PRIMARYROADS/tl_2023_us_primaryroads.zip
/usr/bin/python3 basemap.py
```

## CREST study and post-event review

The opening chart compares first observed threshold hits using complete CREST records. Defaults are flash flood reports, 3 km and three hours through LSR valid time. The illustrative settings are 200 cfs/smi, a 50 cfs/smi increase over ten minutes and Computed P of 1,000. Change each threshold to explore sensitivity. The chart uses all matching reports, including misses and first-grid hits.

For each comparison, subtract the first signal hit time from the first CREST level hit time. Positive differences mean earlier signals. Exclude pairs with either hit on the first grid from the median because the crossing may predate the window. A signal-only case has no measurable time difference. The comparison uses separate spatial maxima and allows different winning cells. A 10-minute difference can use a prior grid just outside the lookback.

The sample includes reported events only. Repeated reports may share a storm. These comparisons cannot determine warning performance without independent onset, warning issuance, data availability times and non-event controls. The sustained-rise section retains its fixed same-cell criteria.

Open **CREST study** for all reports with complete archive listings. Peak timing retains the two multi-product dates. Open grid replay transfers the study cursor and radius to the Explorer. Keep the full project directory together for offline use.

- [Findings and limitations](crest/analysis.md) · [Per-report peak data](crest/paired-peaks.csv) · [Group statistics and held-out impact scores](crest/results.json)
- Choose a date, report and radius. Click the aligned traces, use the slider or jump to a peak. The chart shows operational CREST maximum unit streamflow, both fixed-cell changes and Computed P. A table tracks which grid cell supplies the maximum at each time. Export the series as CSV or print the selected case. The area is centered on the LSR. Directional offsets in a text location do not change its supplied coordinates.
- The radius also updates the pre-report impact table. The signal and group selectors affect only paired timing. The report selector retains all cases. The exploratory impact test is fixed at 3 km and uses the committed provisional labels, independent of browser edits.

### Add a post-event case privately

From a checkout with Python, NumPy, curl and GDAL as below, run this example. Specify a UTC reference time, latitude and negative longitude inside the regional grid. Local processing downloads regional analysis grids from NOAA. It does not upload the place name or report text.

```sh
/usr/bin/python3 event_case.py --utc 2025-04-07T03:51 --lat 31.03 --lon -87.49 --place Atmore --out atmore.json
```

Use **Open a new local event** in the CREST study tab. Select the generated file. The case stays in memory and does not enter cohort statistics. For an independent onset analysis, supply a verified impact time in place of LSR valid time. Do not interpret an estimated report time as confirmed onset. Only use files you generated or trust.

### Reproduce the historical cohort

```sh
/usr/bin/python3 backfill.py --plan
/usr/bin/python3 backfill.py --workers 4
/usr/bin/python3 crest_study.py
/usr/bin/python3 -m unittest test_crest_study test_playback test_engine test_impacts test_predictors
```

The backfill uses the complete rows in coverage.csv. It fetches the full replay plus three earlier frames to compute both changes from the first target. Allow about 4.3 GB for 4,438 cached regional arrays plus temporary files. Run the same command to retry missing frames. The published study requires a complete cache. Use --partial --out pilot only for explicitly incomplete exploratory runs. To extend the cohort beyond the supplied extract, regenerate the source catalog, coverage and impact labels together and verify stable IDs. No non-report control samples are included.

## Synchronized MRMS replay

Select April 7, 2025 for 11 reports with up to six hours before and one hour after each LSR. Select June 19, 2023 for 14 reports with the shorter shared 1800–2030 UTC case window. All 25 have 12 MRMS fields plus the 30-minute change in CREST unit streamflow.

1. Select a product above the map or select a trend row. The map, legend, color-scaled line, cursor and table share a clock. Switch between the neighborhood maximum and P90, and between 1, 3 and 5 km. **Mark radius max** outlines one maximum cell even if P90 is selected.
2. Drag the slider, click the main chart, step one frame at a time or play at 0.5–4×. Start returns to the first frame. LSR time returns to the report. The orange dashed line marks the LSR. The cyan line marks the selected time. Each small trend has its own vertical range.
3. Select a **Prior peak** button to move to the highest sampled value of that product strictly before the LSR. Ties select the earliest sampled frame. The displayed offset is the difference between native grid valid time and LSR time. An hourly product valid before the start of the window can appear on the first frame. Do not interpret a peak as flood onset, causation, product delivery time or warning lead. The first sample can already be on the falling limb.
4. Use **Export trends CSV** for all fields and times at the active radius. Rows retain target UTC, native UTC, offset, unit, both statistics and cell counts. For independent frame counts deduplicate repeated native times within each product and report.

Frames are sampled at 10-minute targets plus the exact report minute. Each uses the latest scheduled product time at or before the target. The two-minute products are subsampled. Short-lived maxima between samples can be missed. Hourly 3 h and 6 h QPE are held until the next hourly grid. Playback advances by frame, so the extra LSR frame can be less than ten minutes from a neighbor. Connecting lines guide the eye. Missing values leave gaps. Only the largest positive or least negative fixed-cell change is selected in Max mode.

### Rebuilding playback

Use the Python/GDAL environment described below. The bundle builder reads the embedded reports, uses the regional grid cache and writes one JavaScript data file per report. It does not change the original CSVs. Run the plan before downloading. The two included cases use 940 distinct product grids including earlier CREST frames for fixed-cell changes.

```sh
/usr/bin/python3 playback.py --plan
/usr/bin/python3 playback.py --download --workers 3
/usr/bin/python3 -m unittest test_engine test_predictors test_playback
```

Use --date YYYY-MM-DD to rebuild one report date. Without --download the script only uses local arrays. By default an absent grid stops the rebuild. Use --allow-gaps only for exploratory partial cases. The tests validate the complete published cases, including time alignment and recalculation of spatial statistics from decompressed map cells.

Poppins Latin regular and semibold are embedded from Fontsource under the [SIL Open Font License](Poppins-OFL.txt).

The heat map includes 675 WFO MOB Local Storm Reports on 141 UTC dates from the supplied 2016–2026 extract. Toggle between reports and dates, select a cell and export matching rows. Keyword cues require human review. Counts depend on exposure and reporting practices.

## June 19, 2023 replay

Select June 19, 2023 to inspect 14 reports and 16 NOAA MRMS FLASH CREST maximum unit streamflow grids from 1800–2030 UTC. Change the radius or switch between the maximum and spatial 90th percentile. The dashed line marks the report valid time. The 30-minute difference ends at the last grid time at or before the cursor. Grid availability can lag valid time. Peaks may occur after the report.

Values use cfs/smi (cubic feet per second per square mile). Multiply native m³/s/km² by 1.609344² / 0.3048³ before rounding. CSV columns include UTC and units. Empty fields mean no replay data.

Run python refresh.py from the repo root with Python 3, NumPy, curl and GDAL with GRIB support to rebuild the pilot from [NOAA MRMS](https://noaa-mrms-pds.s3.amazonaws.com/?list-type=2&prefix=CONUS/FLASH_CREST_MAXUNITSTREAMFLOW_00.00/20230619/). The script reuses embedded report locations and [county boundaries](https://raw.githubusercontent.com/plotly/datasets/master/geojson-counties-fips.json). Check the 1855 UTC Theodore report at 3 km. The 1800 UTC maximum should be about 439 cfs/smi.

Research only. No trained probabilities or validated warning thresholds. See the study design below the map for sampling and evaluation plans.

## Historical extraction engine

The April 7, 2025 replay contains 11 reports. Select **Preloaded products** to include the 14 original June cases. Browser CSV exports use one row per report and grid time for the selected radius and statistic. April-2025.csv includes all radii, both statistics, change fields, quality flags and the NOAA source URL for each sample.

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

## Multi-product extraction

Choose an LSR date and select an archive-backed report. The table below the map shows the latest scheduled grid at or before the LSR for each field. Switch between 1, 3 and 5 km. Export snapshots for the filtered reports at that radius. The original CREST time series and export remain separate.

[April snapshots](April-predictors.csv) include all three radii and source URLs. The archived fields used here follow the [NSSL operational GRIB table](https://www.nssl.noaa.gov/projects/mrms/operational/tables.php).

| Field keys | Product | Grid interval | Display units |
|---|---|---:|---|
| usf | FLASH CREST maximum unit streamflow | 10 min | cfs/smi |
| soil | FLASH CREST maximum soil saturation | 10 min | % |
| rate | Precipitation rate | 2 min | in/h |
| qpe1 | Radar-only 1 h QPE | 2 min | in |
| qpe3, qpe6 | Radar-only 3 and 6 h QPE | 60 min | in |
| ffg1, ffg3, ffg6 | FLASH QPE/FFG, 1, 3 and 6 h | 2 min | % |
| ari1, ari3, ari6 | FLASH rainfall recurrence interval, 1, 3 and 6 h | 2 min | years |

Use the same Python and GDAL environment as the CREST engine. Run from the repository root.

```sh
/usr/bin/python3 -m unittest test_engine test_predictors
/usr/bin/python3 predictors.py --date 2025-04-07 --embed --output April-predictors.csv
/usr/bin/python3 predictors.py --date 2025-04-07 --history --plan
/usr/bin/python3 predictors.py --date 2025-04-07 --history --fields qpe3 qpe6 --output hourly.csv
```

- Snapshots use the report minute. History uses the same 10-minute target times as extract.py, within six hours before through one hour after each report. Each target is rounded down to the product schedule. Hourly values repeat across targets. Group by field and grid_utc to count distinct frames. Zero age does not establish operational availability.
- Use --date repeatedly or --all. Apply --fields to restrict the run. Check --plan first. Product coverage varies by date. The CREST inventory does not establish coverage for other products. The history mode writes CSV only. --embed updates successfully decoded snapshots and retains any older snapshot on a failed download. Missing downloads cause exit code 2 after writing the CSV. Inspect status before use.
- Source precipitation in mm and mm/h is divided by 25.4. QPE/FFG is stored on a percentage scale in the April grids (100 = guidance). Preserve the native scale and verify it when extending to other product versions. Maximum soil saturation is a modeled maximum, not an independent pre-storm observation. ARI describes rainfall, not the probability of a flood. Zero ARI is retained as coded. Maxima across fields may occur at different cells.
- Missing cells are excluded and counted. A blank sample is not zero. Grid timestamps and age in minutes are retained separately from report time. These are retrospective report-conditioned samples. No negative cases or delivery-time simulation are included.

[April hourly QPE history](April-hourly.csv) contains the 3 h and 6 h fields at all 467 report-relative target times across the 11 reports, using 22 distinct product grids.

## Spatial inspector

Select a density cell with an extracted report, open a replay or choose a report from the list. The product selector and clickable snapshot rows switch the report-centered grid. Use +/− for 1× to 8× zoom, toggle Values for grid labels at 4× or higher, and hover or tap for cell-center coordinates and the numeric value. The white dot marks the LSR. The dashed ring follows the sampling radius. Yellow lines are approximate county outlines. Gray hatching denotes missing cells.

The multi-product map uses 64 × 48 native 0.01° cells, north up, centered on each report. Values are rounded to hundredths after unit conversion. Grid tiles require a browser supporting DecompressionStream. The playback directory contains the complete time series for both cases. The change layer uses the difference at the same cell 30 minutes earlier when both frames are cached. It can differ from the time series change in a neighborhood maximum. The selected grid is timestamped separately from the cursor. No spatial interpolation between reports is used.

CREST, QPE, rain rate and CREST change use the [Toolkit color stops](https://github.com/RED112482/mrms-cusf-viewer/blob/81e865a8617ca7dc033523981d09192a84ab816e/app.py). Saturation, QPE/FFG and ARI use separate exploratory scales. Values beyond the legend use endpoint colors. The numeric probe retains the original range.

Run /usr/bin/python3 spatial.py after embedding reports to regenerate the spatial layers from the regional cache. Missing snapshot grids are downloaded. Cache earlier CREST frames with extract.py to include changes. Rebuild spatial.py snapshots and playback.py bundles after refreshing data.

## Window maxima

**Window max** finds the highest sampled cell in the active 1, 3 or 5 km report circle across the whole displayed replay, including the period after the LSR. It stays independent of the cursor and P90 selection. Select the button above the prior peak or any product's Window max value to pause, jump to the earliest tied grid and highlight a maximum cell. The hollow teal circle appears on the Max chart. Prior peak follows the active statistic and uses only grids valid before the report.

[Window maxima CSV](window-maxima.csv) includes all 25 reports, 13 fields and three radii. Regenerate with `python windowmax.py` after rebuilding playback. Offsets are grid time minus LSR time. Negative indicates before the report. Repeated hourly grids count once, including a held grid valid before the first cursor time. Ties use the earliest native time and first maximum cell in row-major order at stored precision. All maxima are from sampled frames only. They are retrospective summaries and should be excluded from predictive inputs when they include future information.

## Report Classifier Training and peak timing

**Report Classifier Training** covers all 675 reports. Select **Start learning session** to prioritize pending disagreements and flagged wording. Select **Hide suggestions** for independent annotation. **Apply suggested levels to all unassigned** snapshots the current model or fallback suggestion for every unassigned ID across all filters. It enables training with these provisional labels. **Auto-filled** lists editable defaults. Save & next promotes one to a human review. **Remove auto-filled labels** preserves saved reviews. Uncheck **Train with auto-filled labels** to compare human-only suggestions without erasing defaults. Agreement with auto-filled labels cannot establish accuracy. Backups and CSVs distinguish the two sources. Human reviews take priority over defaults during import. The original rule suggestion is a fallback. Accepting a suggestion still requires Save. A saved label or a revert updates the model immediately. Back up training JSON under **How the assistant learns**. Import merges missing IDs only, using the same report catalog. The CSV includes rule labels, reviewed levels, model suggestions and supporting IDs.

The learner uses single words and adjacent word pairs weighted by log term frequency and smoothed inverse document frequency across the remark corpus. The current ID is excluded. Up to five reviewed neighbors with cosine similarity ≥0.12 vote with squared similarity weights. Suggestions require two represented training classes, two matching neighbors, top similarity ≥0.20 and a leading vote over 1.2 times the runner-up. These are experimental defaults. Similarity is not a confidence probability. Repeated reports can inflate similarity. Accuracy has not been established. Run `node test-learning.cjs` to check update and abstention behavior.

**Report Classifier Training** hides the MRMS plots. Use the expandable evidence panel to inspect the matched text, enter notes and save. Browser storage is local to a site and browser profile. Export reviews before switching devices or clearing site data. Independent reviewers should use separate profiles, compare exports by ID and resolve disagreements. The Explorer and Peak timing tabs use saved overrides. Committed CSVs always use the provisional rules.

[Report labels](impact-labels.csv) retain original text, matched wording and flags. The ordinal categories represent the highest cue detected. Level 0 means insufficient detail, not an absence of flooding. Level 1 indicates inundation. Level 2 covers deep water on roads, loss of access, vehicle impacts and evacuations. Level 3 covers damage or water entering buildings. Level 4 covers explicit rescue or entrapment cues. These are exploratory rule matches. Depth, negation, agency names, corrections and ambiguous mPING responses merit manual review. A lower label does not certify a minor hazard.

[Peak timing](peak-timing.csv) and [grouped results](timing-summary.csv) use the full-window maximum within each radius. Each report enters once per product and radius. Count unique native grids, including held hourly fields. With the default 10-minute tolerance, before means earlier than −10 minutes and after means later than +10 minutes. Both endpoints count as near. Tied maxima in different bins are ambiguous. Constant or absent series have no timing. The edge flag overlaps other bins and indicates a maximum on the first or last native grid. In the viewer adjust the tolerance or exclude edge peaks to check sensitivity. The comparison export covers all products under the current filters.

Only the two replay dates contribute timing data. Reports can describe the same storm or incident, and the time windows differ. Counts are descriptive. No independent non-flood cases, confirmed onset times, or operational data latency are incorporated. Avoid inferring detection skill or causal relationships from these counts. Full-window maxima and post-report offsets must not be used as predictors for advance guidance.

Run `python3 impacts.py` after changing playback files or labels to regenerate the research data, then run `python3 -m unittest test_impacts`.
