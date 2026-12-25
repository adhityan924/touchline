# Touchline

Explore passing sequences, player positioning and team shape from match tracking data.

## Before you start

Run `python3 prepare.py` before the tests and replay. It downloads Sample Game 2 from Metrica Sports. Keep the original attribution on any outputs. Raw and processed match records stay local.

Explore the build-up to shots in an anonymous match from [Metrica Sports](https://github.com/metrica-sports/sample-data). The input is Sample Game 2. See the [architecture](PLAN.md#architecture), [design](DESIGN.md) and [verification record](PLAN.md#local-verification).

Touchline with both teams and the ball at 49 minutes

## Watch the winning move

1. Select **80:41 Home #12** under Key moments. The clock moves 12 seconds before the shot. Turn on **Pass map** and press Play.
2. Watch Home 6 recover the ball. The passes go through 5, 3 and 13 to 12. The final shot takes the score from 2–2 to 3–2. Pause and use the arrow keys on the timeline to advance one frame at a time.
3. Select the goal again. Compare team shape with nearest-player regions. Pick a player on the pitch or from Player stats for a heatmap. The panels always follow the selected time.
4. Select the goal again and choose Export clip to record the attack, including the selected overlays. The preview runs at normal speed for up to 16 seconds. Keep this tab visible. Choose Save locally or the browser download. MP4 is preferred with WebM as a fallback. Encoding happens in real time, so busy devices may drop frames.

The opening view starts during a pass to Home 8 before a headed goal. From the timeline, Home and End go to the first and last frames. For smaller screens see the phone layout. These captures predate the handling of coincident players in Space. Some also predate the pass map and local save controls. The 1080p preview played in the browser. Download and Save locally still need end-to-end checks.

## Engineering

The project follows the open tracking route of [Pitch Replay](https://github.com/Sujar-Henry/pitch-replay). The application uses existing player and ball tracks. It does not run computer vision on footage.

Python checks the raw files, reconciles the team clocks and packs coordinates into fixed-size frames. JavaScript reads any frame directly using its byte offset. A single renderer draws both the interactive board and exported clips. The replay covers 141,156 frames, 1,935 events and 26 player tracks, including substitutes. The [data notes](DATA.md) explain observation gaps, estimates and accuracy limits. Geist is included under its [font license](web/geist.LICENSE.txt).

## Run

From the touchline directory use `python3 server.py` and open [Touchline](http://127.0.0.1:3038/). Stop with Control-C. Use Python 3.9 or newer. The prepared data runs locally with no install. Save locally stores the current export in the exports folder. It uses the loopback server on port 3038 and writes only on request. Keep this server local.

## Data and checks

Use `python3 prepare.py` to retrieve the original CSVs and prepare the local data. Run `python3 -m unittest -v` and `node --test model.test.mjs` here. Verify replay, shot selection, overlay controls, player view and clip playback in the in-app browser. No external services during replay.

The repository omits the raw cache and generated frames. The test that compares every processed frame with the source skips until you run the preparation command. All other tests use packaged files or isolated temporary storage.
