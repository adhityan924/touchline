# Match source and verification

Tracking and events are from **Metrica Sports**, [Sample Game 2](https://github.com/metrica-sports/sample-data/tree/master/data/Sample_Game_2). The [source notes](https://github.com/metrica-sports/sample-data#about-the-data) describe synchronized, anonymous data on a 105 m by 68 m field. Home and Away are the original team labels. The numbers are source player identifiers. No original broadcast, team names or competition details are provided.

Metrica Sports requests attribution for public use. Keep attribution visible in replay and exported clips. These files are for local analysis.

## Check an attack

Use the final Home goal. At frame 120762 Home 6 recovers the ball. The four recorded passes connect 6, 5, 3, 13 and 12. Frame 121027 starts the shot. The ball is at 82.41 m across and 39.34 m down the pitch. Frame 121055 ends the goal event beyond the right goal line at 106.05 m across and 36.72 m down. This puts Home ahead 3 to 2.

| Team | Pass events | Shots | Goals | Goal end frames |
|---|---:|---:|---:|---|
| Home | 543 | 13 | 3 | 12212, 73995, 121055 |
| Away | 421 | 11 | 2 | 53075, 115024 |

Pass counts use the PASS rows. They do not measure attempts that the source labels BALL LOST. A goal is a SHOT whose subtype ends in `-GOAL`, including the header by Home 9. Use the event end for the score change. The ball observation is missing at frame 53075, so a goal-line test alone would miss that goal.

## Interpreting the overlays

- Possession estimates the split of attributed time. A pass, recovery or set piece assigns at most eight seconds to its team. A new action, loss, ball out or halftime ends attribution early. Shot time ends at the recorded end or next action. Unknown time is excluded. This measure can differ from official possession.
- The pass map draws straight arrows between measured start and end locations for completed PASS events within the last 12 seconds. Passes missing either ball coordinate have no arrow. Trails follow observed positions over shorter windows.
- Speed uses displacement over the previous ten frames. Distance sums ten-frame intervals from the start of the match. We exclude missing endpoints, intervals crossing halftime and apparent speeds above 12 m/s. Direction changes inside an interval can reduce measured distance. Tracking jitter can inflate it.
- Team shape is the convex hull of each side's outfield players, excluding keepers 11 and 25. Space uses Voronoi cells clipped to the pitch. The 141,156 packed frames include 5,697 frames with players at identical coordinates. Of those, 2,816 include opposing teams at one location. Draw one region per distinct location. Use neutral shading for a mixed-team tie. Tests check that the regions total 7,140 square metres on mixed-team frame 4766 and same-team frame 11956. Distance alone takes no account of acceleration, facing direction or ball travel time.
- Heatmaps sample the selected player once per second up to the current clock. Positions are grouped into half-metre cells, smoothed with a Gaussian kernel and scaled relative to the busiest cell for that player. The teams switch ends at halftime. Colors cannot be compared as absolute durations between players.

## Reproduction

Run `python3 prepare.py` from this directory. The first run fetches the [events](https://github.com/metrica-sports/sample-data/blob/master/data/Sample_Game_2/Sample_Game_2_RawEventsData.csv), [Home tracking](https://github.com/metrica-sports/sample-data/blob/master/data/Sample_Game_2/Sample_Game_2_RawTrackingData_Home_Team.csv) and [Away tracking](https://github.com/metrica-sports/sample-data/blob/master/data/Sample_Game_2/Sample_Game_2_RawTrackingData_Away_Team.csv). The script compares the bytes with the three recorded SHA-256 checksums before processing. This detects an upstream change, cached corruption or a truncated download. Subsequent runs reuse verified files under `.cache/`, outside the served directory.

The two feeds must have identical clocks and ball values. Each frame advances by 0.04 seconds. Original frame numbers are 1 through 141156 inclusive. Source time in seconds is the frame number divided by 25. The second half starts at frame 67942. The source clock runs through stoppage time and has no halftime interval. The teams change ends at this boundary. Never include the swap in distance or speed estimates.

The event list preserves 1,935 source rows in order, including multiple events at the same frame. Both `Player26` and the source spelling `Player 26` resolve to numeric id 26. The detailed event list and roster are in `web/data/match.json`.

## Reading the positions

The packed file `web/data/frames.bin` is 15,244,848 bytes. Each frame contains 26 player slots in roster order and one ball slot. Each slot contains two little-endian signed 16-bit integers. The byte offset for a zero-based slot is `(frame - 1) * 108 + slot * 4`.

Multiply source x by 10,500 and y by 6,800 and round to the nearest centimetre. The origin is the top left. Keep coordinates outside the touchlines. Centimetres describe storage precision, not tracking accuracy. A pair of -32768 values marks a missing observation. No missing position is interpolated during preparation.

The ball is absent on 57,884 frames, including dead-ball periods. Absence alone does not establish the referee's decision. Player positions can also jump abruptly. Individual movement metrics are estimates. Four substitution frames show outgoing and incoming players together. Preserve both observations.

| Frame | Team | Outgoing id | Incoming id |
|---:|---|---:|---:|
| 87985 | Away | 22 | 26 |
| 95703 | Home | 4 | 12 |
| 106111 | Home | 8 | 13 |
| 125738 | Home | 10 | 14 |

Run `python3 -m unittest -v` to check layout, sampled positions, substitutions, missing data and event totals. With the CSV cache present, the suite also regenerates both outputs in memory, checks the complete contents and verifies that a truncated feed fails. With only the packaged files this last test is skipped.
