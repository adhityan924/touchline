"""Prepare Metrica Sports Sample Game 2 for local playback."""

import csv
import json
import struct
from hashlib import sha256
from itertools import zip_longest
from pathlib import Path
from urllib.request import urlopen

ROOT = Path(__file__).resolve().parent
CACHE = ROOT / ".cache"
OUTPUT = ROOT / "web/data"
SOURCE = "https://raw.githubusercontent.com/metrica-sports/sample-data/master/data/Sample_Game_2/"
FPS = 25
MISSING = -32768
TEAMS = ["Home", "Away"]
CHECKSUMS = {
    "EventsData": "edf31a18599265b77a8baf150f2ce6d89456fb0324b62ea7a391229657a619ba",
    "TrackingData_Home_Team": "3f9990ac204b07133e4202441d6fcbb386897c7c7f81e1bc3ce4d35bc8644694",
    "TrackingData_Away_Team": "aa639f40762eade46c389020fe4458266b5ba14027b1e96e22e75db62803718b",
}


def source(kind):
    path = CACHE / f"Sample_Game_2_Raw{kind}.csv"
    if path.exists():
        data = path.read_bytes()
    else:
        CACHE.mkdir(exist_ok=True)
        print("Fetching", path.name, flush=True)
        with urlopen(SOURCE + path.name, timeout=90) as response:
            data = response.read()
    if sha256(data).hexdigest() != CHECKSUMS[kind]:
        raise ValueError(f"File differs from the verified Sample Game 2 source: {path.name}")
    if not path.exists():
        temp = path.with_suffix(".part")
        temp.write_bytes(data)
        temp.replace(path)
    return path


def player_id(name):
    return int(name.removeprefix("Player")) if name else None


def roster(rows, team):
    teams, numbers, names = next(rows), next(rows), next(rows)
    players = []
    for i in range(3, len(names)-2, 2):
        number = int(numbers[i])
        if teams[i] != TEAMS[team] or player_id(names[i]) != number:
            raise ValueError("Inconsistent roster header")
        players.append({"id": number, "team": team})
    return players


def coordinates(values):
    if len(values) % 2:
        raise ValueError("Unpaired coordinate")
    for x, y in zip(values[::2], values[1::2]):
        if x == y == "NaN":
            yield MISSING
            yield MISSING
        else:
            yield round(float(x)*10500)
            yield round(float(y)*6800)


def tracking(home, away):
    players = roster(home, 0) + roster(away, 1)
    frame = struct.Struct("<" + "hh" * (len(players)+1))
    positions = bytearray()
    half2 = None
    for index, (a, b) in enumerate(zip_longest(home, away), 1):
        if not a or not b or a[:3] != b[:3] or a[-2:] != b[-2:]:
            raise ValueError(f"Team feeds disagree at frame {index}")
        if int(a[1]) != index or float(a[2]) != index/FPS:
            raise ValueError(f"Unexpected clock at frame {index}")
        if a[0] == "2" and half2 is None:
            half2 = index
        if a[0] != ("2" if half2 else "1"):
            raise ValueError(f"Unexpected period at frame {index}")
        positions.extend(frame.pack(*coordinates(a[3:-2] + b[3:])))
    if not half2:
        raise ValueError("Second half missing")
    match = dict(fps=FPS, first=1, last=len(positions)//frame.size, half2=half2, players=players)
    return match, positions


def events(rows, match):
    teams = {p["id"]: p["team"] for p in match["players"]}
    result = []
    next(rows)
    for row in rows:
        team = TEAMS.index(row[0])
        start, end = int(row[4]), int(row[6])
        if not match["first"] <= start <= end <= match["last"] or (result and start < result[-1]["start"]):
            raise ValueError(f"Invalid event interval at frame {start}")
        period = 2 if start >= match["half2"] else 1
        if float(row[5]) != start/FPS or float(row[7]) != end/FPS or int(row[3]) != period:
            raise ValueError(f"Event clock mismatch at frame {start}")
        actor, recipient = player_id(row[8]), player_id(row[9])
        if any(pid is not None and teams.get(pid) != team for pid in (actor, recipient)):
            raise ValueError(f"Unknown player at frame {start}")
        result.append({"start": start, "end": end, "team": team, "type": row[1],
                       "sub": row[2], "from": actor, "to": recipient})
    return result


def prepare():
    with source("TrackingData_Home_Team").open() as home, source("TrackingData_Away_Team").open() as away:
        match, frames = tracking(csv.reader(home), csv.reader(away))
    with source("EventsData").open() as data:
        match["events"] = events(csv.reader(data), match)
    OUTPUT.mkdir(parents=True, exist_ok=True)
    for name, payload in [("frames.bin", frames), ("match.json", (json.dumps(match, separators=(",", ":"))+"\n").encode())]:
        temp = OUTPUT / (name+".part")
        temp.write_bytes(payload)
        temp.replace(OUTPUT / name)
    print(f"{match['last']} frames, {len(match['events'])} events, {len(match['players'])} players")


if __name__ == "__main__":
    prepare()
