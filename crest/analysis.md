# Does rising CREST unit streamflow provide an earlier signal?

**WFO Mobile/Pensacola • Retrospective report study • 2021–2026**

The 10-minute rise reached its first maximum earlier than the CREST level in **263 of 315 paired reports** within 3 km. The median separation was **20 minutes**. The 30-minute rise had a smaller median separation of **10 minutes**. Neither change improved the held-out Brier score for more serious documented impacts at the tested time. These findings support inspecting the rise in post-event review. They do not justify a warning threshold.

## What was measured

For each UTC grid time and each cell inside the selected circle, let U be MRMS FLASH CREST maximum unit streamflow in cfs/smi. Subtract the same cell's value 10 or 30 minutes earlier. Take the largest such difference inside the circle. Separately take the maximum U inside the same circle. The maximizing cells may differ.

- U(t) = max over cells of U(cell, t)
- Δ10(t) = max over cells of [U(cell, t) − U(cell, t − 10 minutes)]
- Δ30(t) uses the same definition over 30 minutes.

The values are cumulative changes in cfs/smi over each stated interval. Divide by interval length for a per-minute slope. Taking the difference between two spatial maxima answers a different question. The definitions follow the [Toolkit](https://github.com/RED112482/mrms-cusf-viewer/blob/81e865a8617ca7dc033523981d09192a84ab816e/app.py) using exact 10-minute archive timestamps. The [NOAA product table](https://www.nssl.noaa.gov/projects/mrms/operational/tables.php) gives native units and cadence.

## Cohort and quality checks

The original extract contained 675 reports. The 319 complete NOAA archive windows covered 80 distinct UTC dates, with 309 Flash Flood and 10 Flood reports. Another 342 reports predated the archive and 14 had partial listings. No unreported periods were sampled. The study used 4,438 unique native grids including 30 minutes of additional history to form lagged changes. The 319 reports include both original replays where eligible. This is an expanded exploratory sample, not an independent replication of the pilot.

The target window is six hours before through one hour after LSR valid time. Native time steps inside those limits are used without rounding the reference time. Grid cells must remain valid for the full window and lag history. At 3 km, 101 circles lost at least one cell, but all retained valid coverage. At 1 km report 525 lacked a consistently valid cell. The study can differ from replay statistics that admit different valid cells by frame. A comparison requires a varying level and change with a positive peak change. Reports 347, 433, 627 and 655 failed those criteria at 3 km. Their raw data remain available.

## Timing results

The signed separation is the time of the first maximum level minus the time of the first maximum rise. Positive minutes indicate the rise peaked first. The reference for the last two columns is the LSR valid time. Exact coincidences are not counted as preceding it.

| 3 km comparison | Rise first | Same time | Level first | Median separation (95% interval) | Rise before LSR | Level before LSR |
|---|---:|---:|---:|---:|---:|---:|
| Δ10 | 263 (83.5%) | 31 | 21 | 20 min (20–30) | 279 (88.6%) | 222 (70.5%) |
| Δ30 | 227 (72.1%) | 76 | 12 | 10 min (10–20) | 272 (86.3%) | 222 (70.5%) |

For Δ10 there were 64 cases where only the rise peaked before the LSR and seven where only the level did. The paired difference was **18.1 percentage points** (95% interval 12.9–23.9). For Δ30 there were 51 versus one, a **15.9 point** difference (11.6–20.7).

These quantities describe the timing of hindsight-selected maxima. They are not additional warning lead time. A rising hydrograph often has its largest derivative before its maximum by construction. The six-hour lookback also offers more opportunities to select a peak before the LSR than the one-hour follow-up offers afterward.

### Sensitivity checks

- **Ties.** Peaks are compared at 0.01 cfs/smi precision. At least one series had repeated maxima in 300 Δ10 pairs and 302 Δ30 pairs. Requiring even the last tied rise maximum to precede the first level maximum still gave 249/315 (79.0%) and 215/315 (68.3%) respectively.
- **Boundaries and uncertain timing.** Excluding pairs touching either time boundary and reports with timing flags gave 213/244 for Δ10 and 177/243 for Δ30. Median separations stayed at 20 and 10 minutes. Flags are text heuristics.
- **Spatial sensitivity.** Δ10 peaked first in 265/313 at 1 km and 267/317 at 5 km. Δ30 peaked first in 213/313 and 221/317. The 3 km result was selected as the main comparison because it was the original viewer default.
- **Clustering.** Uncertainty intervals use 2,000 seeded percentile bootstrap draws of entire temporal groups. A new group starts after a gap of more than 24 hours between eligible reports. There were 65 paired groups at 3 km. Groups approximate storm dependence. They are not independently verified storms, and repeated incidents and reporting biases can persist. The estimand weights reports equally, so prolific dates contribute more. The median of the group medians was 20 minutes for Δ10 and 15 for Δ30.

## Do changes add information about documented impacts?

A secondary test used only the last native grid at least 30 minutes before each LSR (30–39 minutes before), at 3 km. The outcome was provisional damage or life-safety wording (levels 3–4) versus other classified impacts (1–2). There were 38 higher-impact labels among 303 classifiable reports. Unknowns were omitted. This sample includes flat signals since a future maximum is not needed for this comparison.

We fitted ridge logistic models with an unpenalized intercept, unit penalty on standardized coefficients and an inverse hyperbolic sine transform of each value divided by 100. Scaling used the training fold only. Predictions for each year used other years, withholding any temporal group crossing into that year. This is a retrospective year-held-out comparison, not a forward deployment test.

| Inputs | Held-out Brier score | Gain over level only | 95% interval for gain |
|---|---:|---:|---:|
| CREST level | 0.11175 | — | — |
| Level + Δ10 | 0.11236 | −0.00061 | −0.00172 to +0.00044 |
| Level + Δ30 | 0.11179 | −0.00004 | −0.00108 to +0.00117 |

Lower scores are better. Both intervals include zero. Intervals resample 61 temporal groups of fixed held-out losses and do not capture model refitting or labeling uncertainty. Labels are rule-based and were developed using this catalog. One test year had no higher-impact labels. The reference time itself would be unknown in real time. Failure to show improved scores here does not rule out value at another time or for a different outcome.

## Post-event use

1. Review the report, source and timing uncertainty. Seek earlier independent evidence such as a timestamped road closure, camera image or dispatch log.
2. Inspect both rises and the level. Check whether the maximizing cells are near the impact, on the same drainage, or shift across the circle. Compare 1, 3 and 5 km. A radius is not a watershed.
3. Report first and last tied times, boundary flags and valid coverage. Compare with an independently verified onset if available. Use the local case importer to change the reference time.
4. Preserve the exported CSV and document retrieval or display latency separately. Neither detection probability, false alarms, causal attribution nor an operational trigger can be determined from reported cases alone.

[Peak data](paired-peaks.csv) · [Full results including yearly folds](results.json) · [Reproduction instructions](../README.md)
