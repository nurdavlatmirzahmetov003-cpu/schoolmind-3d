"""Coordinate a local serving queue using anonymous camera tracks."""

from __future__ import annotations

import math
import threading
import time
from dataclasses import dataclass

TURN_SECONDS = 60
TRACK_GAP = 2.5
STALE_AFTER = 5
DIRECTIONS = {"left": (0, 1), "right": (0, -1), "top": (1, 1), "bottom": (1, -1)}


@dataclass
class Track:
    box: tuple[int, int, int, int]
    last_seen: float
    order_key: tuple[float, float]
    served: bool = False
    face_box: tuple[int, int, int, int] | None = None


def center(box):
    x1, y1, x2, y2 = box
    return ((x1 + x2) / 2, (y1 + y2) / 2)


def match_distance(old, new):
    a, b = center(old), center(new)
    scale = max(25, old[3] - old[1], new[3] - new[1])
    return math.dist(a, b) / scale


class CafeteriaQueue:
    def __init__(self, clock=time.monotonic):
        self._clock = clock
        self._lock = threading.Lock()
        self._generation = 0
        self._turn = 0
        self._running = False
        self._direction = "left"
        self._tracks: dict[int, Track] = {}
        self._next_track = 1
        self._active = None
        self._deadline = 0.0
        self._last_frame = None
        self._crowd_ready = False
        self._auto_advanced_turn = None

    def start(self, direction):
        if direction not in DIRECTIONS:
            raise ValueError("Кезектің басы кадрдың қай жағында екенін таңдаңыз.")
        with self._lock:
            self._generation += 1
            self._running = True
            self._direction = direction
            self._tracks.clear()
            self._next_track = 1
            self._active = None
            self._deadline = 0.0
            self._last_frame = None
            self._crowd_ready = False
            self._auto_advanced_turn = None
            return self._snapshot(self._clock())

    def stop(self, generation):
        with self._lock:
            if generation != self._generation:
                return False, self._snapshot(self._clock())
            self._running = False
            self._tracks.clear()
            self._active = None
            self._deadline = 0.0
            self._last_frame = None
            return True, self._snapshot(self._clock())

    def snapshot(self):
        with self._lock:
            return self._snapshot(self._clock())

    def _waiting(self, now):
        return sorted(
            (tag for tag, t in self._tracks.items() if tag != self._active and not t.served
             and now - t.last_seen <= TRACK_GAP),
            key=lambda tag: (self._tracks[tag].order_key, tag),
        )

    def _select(self, now):
        waiting = self._waiting(now)
        if self._active is None and waiting:
            self._active = waiting[0]
            self._deadline = now + TURN_SECONDS
            self._turn += 1

    def _finish(self, now):
        self._tracks[self._active].served = True
        self._active = None
        self._deadline = 0.0
        self._select(now)

    def _snapshot(self, now):
        fresh = self._last_frame is not None and now - self._last_frame <= STALE_AFTER
        waiting = self._waiting(now) if fresh else []
        remaining = max(0, math.ceil(self._deadline - now)) if self._active is not None else None
        active_visible = fresh and self._active is not None and now - self._tracks[self._active].last_seen <= TRACK_GAP
        queue_people = len(waiting) + int(active_visible)
        visible = sum(t.last_seen == self._last_frame for t in self._tracks.values()) if fresh else 0
        return {
            "running": self._running, "generation": self._generation, "direction": self._direction,
            "fresh": fresh, "turn": self._turn, "serving": self._active is not None, "turn_seconds": TURN_SECONDS,
            "remaining_seconds": remaining, "expired": remaining == 0,
            "crowd_ready": self._crowd_ready, "auto_advanced_turn": self._auto_advanced_turn,
            "waiting": len(waiting), "ordinals": list(range(2, len(waiting) + 2)),
            "visible": visible,
            "queue_people": queue_people,
            "school_notice": (
                f"Асханада кезекте {queue_people} адам. Әрқайсысына {TURN_SECONDS // 60} минуттан."
                if queue_people else None
            ),
        }

    def observe(self, generation, detections):
        with self._lock:
            now = self._clock()
            if not self._running or self._generation != generation:
                return None, []
            self._last_frame = now
            people = [d for d in detections if d["kind"] == "person"]
            for tag in list(self._tracks):
                if tag != self._active and now - self._tracks[tag].last_seen > TRACK_GAP:
                    del self._tracks[tag]

            # Match geometry across nearby frames. Track numbers are transient and contain no identity.
            candidates = []
            for tag, track in self._tracks.items():
                if now - track.last_seen <= TRACK_GAP:
                    for idx, person in enumerate(people):
                        body_cost = match_distance(track.box, person["box"])
                        face_box = person.get("face_box")
                        if track.face_box and face_box:
                            face_cost = match_distance(track.face_box, face_box)
                            cost = min(face_cost, body_cost + 0.12)
                        elif bool(track.face_box) != bool(face_box) and (
                            track.box == track.face_box or tuple(person["box"]) == tuple(face_box or ())
                        ):
                            # A body crop and a head crop have different centers.
                            # Compare the small box against the upper part of the body.
                            head, body = (track.box, person["box"]) if track.box == track.face_box else (person["box"], track.box)
                            x1, y1, x2, y2 = body
                            cost = match_distance(head, (x1, y1, x2, y1 + (y2 - y1) * .45))
                        else:
                            cost = body_cost
                        if cost <= 0.48:
                            candidates.append((cost, tag, idx))
            matches, matched = {}, set()
            for _, tag, idx in sorted(candidates):
                if idx not in matches and tag not in matched:
                    matches[idx] = tag
                    matched.add(tag)

            axis, order = DIRECTIONS[self._direction]
            for idx, person in enumerate(people):
                box = tuple(person["box"])
                face_box = tuple(person["face_box"]) if person.get("face_box") else None
                tag = matches.get(idx)
                if tag is None:
                    tag = self._next_track
                    self._next_track += 1
                    self._tracks[tag] = Track(box, now, (now, center(box)[axis] * order), face_box=face_box)
                    matches[idx] = tag
                else:
                    track = self._tracks[tag]
                    track.box = box
                    track.face_box = face_box
                    track.last_seen = now

            if self._active is not None and (
                now >= self._deadline or now - self._tracks[self._active].last_seen > TRACK_GAP
            ):
                self._finish(now)
                self._auto_advanced_turn = self._turn
            else:
                self._select(now)
            ranks = {tag: rank for rank, tag in enumerate(self._waiting(now), start=2)}
            visible_ranks = sum(tag in ranks or tag == self._active for tag in matches.values())
            if visible_ranks >= 2:
                self._crowd_ready = True
            overlays = []
            for idx, person in enumerate(people):
                tag = matches[idx]
                label, color = "Адам анықталуда", "#94a3b8"
                if tag == self._active:
                    label, color = "1-кезек", "#22c55e"
                elif tag in ranks:
                    label, color = f"{ranks[tag]}-кезек", "#38bdf8"
                elif self._tracks[tag].served:
                    label, color = "Қызмет көрсетілді", "#94a3b8"
                overlays.append({**person, "box": person.get("face_box") or person["box"], "label": label, "color": color})
            return self._snapshot(now), overlays

    def advance(self, generation, turn):
        with self._lock:
            now = self._clock()
            state = self._snapshot(now)
            if (not self._running or generation != self._generation or turn != self._turn
                    or self._active is None or not state["fresh"]):
                return False, state
            self._finish(now)
            self._auto_advanced_turn = None
            return True, self._snapshot(now)
