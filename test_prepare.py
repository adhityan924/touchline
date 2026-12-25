import csv
import json
import struct
import unittest
from collections import Counter
from itertools import islice

import prepare


class MatchTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.match = json.loads((prepare.OUTPUT / "match.json").read_text())
        cls.frames = (prepare.OUTPUT / "frames.bin").read_bytes()

    def position(self, frame, slot):
        return struct.unpack_from("<hh", self.frames, (frame-1)*108 + slot*4)

    def test_full_game_layout(self):
        self.assertEqual([self.match[k] for k in ("fps", "first", "half2", "last")],
                         [25, 1, 67942, 141156])
        self.assertEqual(len(self.frames), 141156*108)
        players = self.match["players"]
        self.assertEqual([p["id"] for p in players],
                         [11, *range(1, 11), 12, 13, 14, 25, *range(15, 25), 26])
        self.assertEqual([p["team"] for p in players], [0]*14 + [1]*12)

    def test_source_frame_anchors_in_centimetres(self):
        self.assertEqual(self.position(1, 0), (9899, 3428))
        self.assertEqual(self.position(1, 14), (128, 3520))
        self.assertEqual(self.position(51, 26), (5273, 3426))
        self.assertEqual(self.position(67941, 0), (8544, 4972))
        self.assertEqual(self.position(67942, 0), (934, 3302))
        self.assertEqual(self.position(121027, 26), (8241, 3934))
        self.assertEqual(self.position(121055, 26), (10605, 3672))
        self.assertEqual(self.position(141156, 0), (660, 3485))

    def test_missing_data_and_substitution_overlap(self):
        missing = (-32768, -32768)
        self.assertEqual(sum(self.position(i, 26) == missing for i in range(1, 141157)), 57884)
        self.assertEqual(self.position(53075, 26), missing)
        self.assertEqual(self.position(95702, 11), missing)
        self.assertNotEqual(self.position(95703, 11), missing)
        self.assertNotEqual(self.position(95703, 4), missing)
        self.assertEqual(self.position(95704, 4), missing)

    def test_event_totals_and_goal_times(self):
        events = self.match["events"]
        self.assertEqual(len(events), 1935)
        self.assertTrue(all(1 <= e["start"] <= e["end"] <= 141156 for e in events))
        for kind, expected in [("PASS", [543, 421]), ("SHOT", [13, 11])]:
            counts = Counter(e["team"] for e in events if e["type"] == kind)
            self.assertEqual([counts[0], counts[1]], expected)
        goals = [(e["end"], e["team"], e["from"]) for e in events
                 if e["type"] == "SHOT" and e["sub"].endswith("-GOAL")]
        self.assertEqual(goals, [(12212, 0, 10), (53075, 1, 24), (73995, 0, 9),
                                 (115024, 1, 20), (121055, 0, 12)])
        self.assertEqual(next(e for e in events if e["start"] == 136060 and e["type"] == "SHOT")["from"], 26)

    def test_missing_or_incomplete_coordinates(self):
        self.assertEqual(list(prepare.coordinates(["NaN", "NaN"])), [-32768, -32768])
        with self.assertRaises(ValueError):
            list(prepare.coordinates(["0.50216", "NaN"]))
        with self.assertRaises(ValueError):
            list(prepare.coordinates(["0.50216"]))

    @unittest.skipUnless(prepare.CACHE.is_dir(), "Run python3 prepare.py to check original CSVs")
    def test_source_reproduction_and_truncated_feed(self):
        with prepare.source("TrackingData_Home_Team").open() as home, prepare.source("TrackingData_Away_Team").open() as away:
            match, frames = prepare.tracking(csv.reader(home), csv.reader(away))
            home.seek(0)
            away.seek(0)
            with self.assertRaisesRegex(ValueError, "disagree at frame 2"):
                prepare.tracking(csv.reader(home), islice(csv.reader(away), 4))
        with prepare.source("EventsData").open() as events:
            match["events"] = prepare.events(csv.reader(events), match)
        self.assertEqual(match, self.match)
        self.assertEqual(frames, self.frames)
