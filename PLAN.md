# Touchline

An analyst chooses a shot, rewinds to the build-up and studies the movement of both teams before the ball arrives. The open tracking route in the Pitch Replay brief lets us review a complete recorded match locally. The input is already tracked. We do not infer identities from video.

1. Read Metrica Sports Sample Game 2 tracking and events. Validate alignment and units. Save compact positions and an event index. Document provenance, missing values and tests in DATA.md, prepare.py and test_prepare.py.
2. Implement one frame clock. web/model.mjs handles positions, events, score, possession estimates, pass counts, distance and speed. model.test.mjs checks observed anchors and missing data.
3. Use web/pitch.mjs to draw a scaled pitch with numbered players, trails, ball, team shape, nearest-player regions and time-on-pitch heatmaps. Share the renderer with 1080p clip export in web/clip.mjs.
4. web/index.html, style.css, app.js and mark.svg implement a match replay, shot navigation, player selection, a player table, scrubbing and clip preview. Include data notes. Keep controls accessible and local.
5. Verify source events and tracking, both halves, goals, seeking, analytics, phone and desktop UI, playback and export. Save screenshots and a local archive. No publication.
6. Support direct local saving of a verified recording in server.py for browsers whose download manager cannot save blob links. Limit file size, accept same-origin video only and keep clips outside the served directory.

## Architecture

```mermaid
flowchart LR
  CSV[Metrica CSVs] --> P[Python validation]
  P --> B[Packed frame positions]
  P --> J[Event timeline]
  F[Shared frame clock] --> M[Analysis]
  B --> M
  J --> M
  M --> C[Canvas renderer]
  M --> R[Player and match views]
  C --> V[Recorded clip]
  V --> S[Browser preview and download]
  V --> H[Optional loopback save endpoint]
  H --> L[Local exports directory]
```

## Contract

web/data/match.json contains fps, first, last, half2 (all frame identifiers except fps), players [{id,team}] with numeric Metrica player id and team 0 Home or 1 Away, and events [{start,end,team,type,sub,from,to}] with source frame numbers, integer team, uppercase original type and subtype, numeric player ids or null. The roster uses the same order as web/data/frames.bin. Each frame from first to last inclusive stores little endian int16 pairs x,y in centimetres from the top left. Players first, ball last. Missing pairs use -32768 in both entries. Keep original 25 Hz observations. Document any upstream anomalies.

web/clip.mjs exports openClip({draw,start,end,fps,name}), start/end are inclusive integer frame numbers for a short excerpt. draw(canvas,frame) paints a full 1920 by 1080 canvas including score and time. Export uses the same draw logic as the pitch. The method shows its own accessible dialog with progress, cancel, playable preview and download. Prefer MP4 with a clearly identified browser fallback if necessary.

## Local verification

On 23 December 2026 UTC, nine Python tests and eight JavaScript tests passed with the original CSV cache present. These include full match reproduction, halftime handling, substitutions, all goal boundaries, the four-pass sequence before the winner, spatial partition coverage and invalid inputs. The local file handler tests use a container header and a temporary folder. They check byte preservation, distinct paths and rejection of malformed requests.

The earlier in-app browser session showed both halves, the 2–2 to 3–2 transition, shot filters, individual players, heatmap, shape, space, trails and playback speed controls. Checks included 320, 390, 1280 and 1440 pixel widths. An exported MP4 played in the preview at 1920 × 1080 for approximately 16 seconds. A second MP4 preview loaded with the pass map. Cancellation returned to the replay.

The browser download did not return a verified file. The subsequent Save locally button still needs a browser check. Select the winning goal, turn on Pass map, export, save locally and compare the file in exports with the preview. The revised Space overlay also needs a browser check at frame 4766. No real video file is included.

## Studio pass

Use the movement of the match clock to connect a selected shot to its build-up on the filmstrip. Give the field, scoreboard and active event a clear broadcast hierarchy. Keep decorative transitions outside recorded video. Check the final goal and pass-map toggle.
