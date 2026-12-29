# CREST rises before Mobile/Pensacola area flood reports

**Result.** A rapid rise often preceded a documented report. Requiring three consecutive rises produced almost the same held-out impact score as unit streamflow alone. No tested rise feature reliably improved the Brier score for reported impact severity. This analysis does not establish an operational threshold.

## What preceded the reports?

The sample comprises 319 complete CREST windows in 65 time blocks. We used a 3 km circle and the three hours strictly before the recorded LSR. The baseline and all endpoints must fall within the lookback. We calculated the change in CREST maximum unit streamflow (USF) every ten minutes at each fixed pixel. For a run of two or three increases, its strength is the smallest increase. Each report contributes its strongest run over all qualifying times and pixels. Ties use the first occurrence. No positive run contributes zero strength and no time.

| Consecutive rises | Median strength | Middle 50% | Each step ≥50 | Also ended ≥200 at same pixel | Median minutes before LSR |
|---|---:|---:|---:|---:|---:|
| One | 137.20 | 54.93–228.66 | 249 | 230 | 60 |
| Two | 91.46 | 32.02–146.40 | 217 | 215 | 55 |
| Three | 64.04 | 18.22–109.78 | 177 | 177 | 50 |

Strength uses cfs/smi per 10 minutes. The two count columns measure whether any run reached the illustrative benchmarks during the lookback. The last column is the median time from the end of the strongest positive run to the LSR. The signal may have appeared after flooding began. Delayed reports, repeated observations and window truncation can all affect timing.

**Location sensitivity.** Report points were intersected with [2020 Census urban area boundaries](https://www.census.gov/programs-surveys/geography/guidance/geo-areas/urban-rural.html) at 1:500,000 scale. Rounded coordinates near boundaries can be misclassified. A point does not specify the contributing basin, its impervious area or drainage system.

| Location | Reports | Time blocks | Median single rise | Middle 50% | Median of block medians |
|---|---:|---:|---:|---:|---:|
| Mobile urban area | 41 | 19 | 146.31 | 109.78–228.66 | 169.22 |
| Pensacola urban area | 41 | 15 | 228.66 | 128.09–320.13 | 219.46 |
| Other urban areas | 70 | 33 | 173.77 | 66.32–256.17 | 155.51 |
| Outside urban boundaries | 167 | 42 | 100.66 | 36.62–187.48 | 107.50 |

The ordering of Pensacola, Mobile and outside-urban medians persists when each time block is weighted equally within its area. Blocks may span multiple areas. Differences in sampled rainfall, storm mix and reporting opportunity remain plausible explanations. These are descriptive comparisons. Within the same three-hour window, the median single rise changes from 82.35 to 137.20 to 173.73 when the radius increases from 1 to 3 to 5 km. A larger search finds more opportunities for an extreme.

## Does rise information help separate reported impacts?

We froze the original provisional remark labels and excluded 16 unclear reports. Of 303 remaining reports in 61 time blocks, 38 were classified as building impacts, damage or life safety (levels 3–4). The comparison group was inundation or road hazard (levels 1–2). The exercise is conditional on having an LSR.

At the last native grid at least 30 minutes before the LSR, use only that grid and the preceding three grids. All candidate models share the same cells with valid values on those four grids. Use the spatial maximum level and the spatial maximum of the positive part of each run strength ending at that instant. These two maxima can be in different cells. The joint indicator specifically requires one cell with both USF ≥200 cfs/smi and a 10-minute increase ≥50 cfs/smi. This fixed-time test excludes hindsight selection of a window peak.

| Model | Brier score | Gain over level only | 95% block interval for gain |
|---|---:|---:|---:|
| Level only | 0.111746 | — | — |
| Level + one rise | 0.112359 | −0.000613 | −0.001779 to 0.000435 |
| Level + two rises | 0.111986 | −0.000240 | −0.001443 to 0.000828 |
| Level + three rises | 0.111706 | 0.000040 | −0.001268 to 0.001243 |
| Level + one rise + joint indicator | 0.112977 | −0.001231 | −0.002817 to 0.000034 |

Each model is ridge logistic regression with penalty 1, training-only standardization and an inverse hyperbolic sine transform of continuous features divided by 100. Leave one calendar year out and remove its entire time blocks from training. Reports separated by gaps over 24 hours start new blocks. Intervals use 5,000 paired resamples of blocks of fixed out-of-fold losses with seed 780. They describe sampling uncertainty in held-out losses and omit model refitting uncertainty. Lower Brier score is better. Every gain interval includes zero. These exploratory comparisons share the same sample.

For a case review, compare the first joint observation with the peak and the LSR time, check remark timing and verify onset independently. Review of labels and independent onset evidence should precede any operational interpretation. Estimating detection skill and false alarms would require an independent comparison sample. No such sample was included.

[Case measurements](rises.csv) · [Replay ranges](replay-ranges.csv) · [Analysis code](../rise_study.py) · [Reproduction instructions](../README.md)
