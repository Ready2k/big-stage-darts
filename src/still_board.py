"""Wait until the board is still, then look once: our own cameras' way to score.

A dart in flight, a hand and a swinging flight all blur what the cameras see, so
nothing is measured while anything moves. Once all is still, dart_fit.py compares
the board with how it was before, so a dart next to another is still found.

`step()` takes every camera's newest colour picture and returns what happened:
  ("dart", Dart)      a new dart
  ("clear", None)     the darts are out
  ("unsure", pixels)  something is there that isn't a dart it can place: a hand,
                      or a dart hidden from too many cameras. Never guessed at.
"""

from concurrent.futures import ThreadPoolExecutor

import cv2
import numpy as np

import dart_fit

STILL = 0.30        # seconds without movement before looking
AGAIN = 0.6         # and between looks while something unexplained is there
MOVED = 12          # levels a shrunken pixel must change
MEAN = 10           # pictures averaged for a look: a single one flickers
SPOTS = 10          # and how many of them
LEFT = 900          # unexplained pixels that make it unsure (a dart shows 3000 or more)
HAND = 2700         # so many that nothing is counted until they are gone
NEAR = 15           # mm between two barrels: any closer, and it may be one that was nudged
GONE = 0.45         # a dart shows less than this once it is out (0 to 1)
THICK = 4.5         # mm between the middles of two barrels, at the least (they are 6 or more)
SAME = 6            # mm: a dart found this close to one that seemed gone is that one
GROWN = 0.08        # how much more is covered when a dart is added; one that is nudged covers no more
CROWD = 50          # mm between darts whose flights may overlap
HEAL = 0.05         # how fast the empty board follows the light


class StillBoard:
    def __init__(self, line_ups, empty, threaded=False):
        """`threaded`: work out the darts beside the watching, so that one thrown
        meanwhile gets a look of its own. What happened then comes a little later."""
        self.line_ups = line_ups
        self.worker = ThreadPoolExecutor(1) if threaded else None
        self.jobs = []
        # A camera may look past the board into the room, where people move
        self.board = {c: cv2.resize(dart_fit.Eye(line_ups[c], p.shape).board(), None, fx=.25, fy=.25,
                                    interpolation=cv2.INTER_AREA) > .5 for c, p in empty.items()}
        self.set_empty(empty)

    def set_empty(self, empty):
        """`empty`: a colour picture of the empty board from each camera."""
        self.empty = {c: p.astype(np.float32) for c, p in empty.items()}
        self.bare = self._round(self.empty)
        self.forget()

    def forget(self):
        """Take the board to be empty and look afresh."""
        for job in self.jobs:                # what was still being worked out is of no use now
            job.cancel()
            if not job.cancelled():
                job.exception()
        self.jobs = []
        self.darts = []
        self.before = self.bare          # the board when last looked at
        self.anchor = self.looked = None     # small pictures: last movement, last look
        self.since = self.next_look = 0.0
        self.told = False
        self.sums, self.last = {}, {}        # the pictures since the last movement

    def _add(self, frames):
        for c, f in frames.items():
            if f is self.last.get(c):
                continue                     # the same picture again
            self.last[c] = f
            total, n = self.sums.get(c) or (np.zeros(f.shape, np.float32), 0)
            if n < MEAN:
                self.sums[c] = cv2.accumulate(f, total), n + 1

    def _mean(self):
        return {c: np.round(total / n).astype(np.uint8) for c, (total, n) in self.sums.items()}

    @staticmethod
    def _round(pictures):
        return {c: np.round(p).astype(np.uint8) for c, p in pictures.items()}

    @staticmethod
    def _small(frames):
        return {c: cv2.GaussianBlur(cv2.resize(f, None, fx=.25, fy=.25, interpolation=cv2.INTER_AREA), (3, 3), 0)
                for c, f in frames.items()}

    def _differs(self, a, b):
        return b is None or any(
            c not in b or np.count_nonzero((cv2.absdiff(p, b[c]).max(2) > MOVED) & self.board[c]) >= SPOTS
            for c, p in a.items())

    def step(self, frames, now):
        done = [j for j in self.jobs if j.done()]
        self.jobs = [j for j in self.jobs if j not in done]
        out = [event for j in done for event in j.result()]
        return out + self._watch(frames, now)

    def _watch(self, frames, now):
        frames = {c: f for c, f in frames.items() if c in self.empty}
        if len(frames) < 2:
            return []
        small = self._small(frames)
        if self._differs(small, self.anchor):
            self.anchor, self.since, self.sums = small, now, {}
            return []
        self._add(frames)
        if now - self.since < STILL or now < self.next_look:
            return []
        if not self._differs(small, self.looked):
            if not self.darts and not self.told and not self.jobs:
                self._heal(frames)
            return []
        mean = {c: f for c, f in self._mean().items() if c in frames}
        if len(mean) < len(frames):          # a camera has sent nothing new yet
            return []
        # Unless _unsure() has it look again
        self.looked, self.next_look = small, 0.0
        if self.worker is None:
            return self._look(mean, now)
        self.jobs.append(self.worker.submit(self._look, mean, now))
        return []

    def _heal(self, frames):
        for c, f in frames.items():
            cv2.accumulateWeighted(f, self.empty[c], HEAL)
        self.bare = self._round(self.empty)
        self.before = {**self.before, **self.bare}

    def _look(self, frames, now):
        empty, out = self.bare, []
        dart_fit.prepare(self.line_ups, (frames, self.before), (frames, empty))
        there = [d for d in self.darts if self._there(d, frames, empty)]
        lost = len(there) < len(self.darts)
        if lost:            # taken out, fallen out, or behind a hand
            new, left = dart_fit.find(frames, empty, self.line_ups)
            if left > LEFT:
                return self._unsure(left, now)
        else:
            new, left = dart_fit.find(frames, self.before, self.line_ups, most=3, known=self.darts)
            if left > HAND:
                return self._unsure(left, now)
        darts, fresh, sure = list(there), [], []
        gone = [d for d in self.darts if not any(d is t for t in there)]
        for d in new:
            # One that seemed gone, because a neighbour hides it, is no new dart
            again = min(gone, key=lambda g: self._gap(g, d), default=None)
            if again is not None and self._gap(again, d) < min([SAME, *(self._gap(t, d) for t in there)]):
                gone = [g for g in gone if g is not again]
                darts.append(d)
                continue
            old = min(range(len(darts)), key=lambda i: self._gap(darts[i], d), default=None)
            alone = not any(self._gap(darts[i], d) < CROWD for i in fresh)
            if not lost and alone and old is not None and self._gap(darts[old], d) < NEAR and \
                    dart_fit.grown(d, darts[old], frames, self.before, empty, self.line_ups) > GROWN:
                sure.append(len(darts))         # far more is covered than before: one more dart
            elif old is not None and self._gap(darts[old], d) < NEAR:
                moved = self._moved(darts, old, d, frames, empty)
                if moved is not None:           # seen before, or nudged by its neighbour
                    darts[old] = moved
                    continue
            fresh.append(len(darts))
            darts.append(d)
        if lost and len(gone) == len(self.darts):
            out.append(("clear", None))
        if new:
            dart_fit.polish(darts, range(len(darts)), frames, empty, self.line_ups)
        # Two barrels can't be in one place: slivers of a dart that is known already
        twice = [i for i in fresh if i not in sure and any(self._gap(darts[i], d) < THICK for d in darts[:i])]
        fresh = [darts[i] for i in fresh if i not in twice]
        darts = [d for i, d in enumerate(darts) if i not in twice]
        self.darts = darts
        out += [("dart", d) for d in fresh]
        if left > LEFT:
            # Without a new dart keep comparing with the board as it was, or what
            # is there now would never be looked at again
            if new:
                self.before = dict(frames)
            return out + self._unsure(left, now)
        self.before = dict(frames) if darts else empty
        self.told = False
        return out

    def _there(self, dart, frames, empty):
        return dart_fit.showing(dart, frames, empty, self.line_ups) > GONE

    def _moved(self, darts, old, d, frames, empty):
        """Is `d` only the dart `old`, moved a little? Then where that is now, else
        None. Two darts must explain the pictures clearly better than one does:
        a few slivers beside a nudged dart easily look like another."""
        rest, was = darts[:old] + darts[old + 1:], darts[old]
        n, best = len(rest), None
        # The old dart stayed where it was, or gave way a little
        stayed = dart_fit.polish(rest + [was, d], [n + 1], frames, empty, self.line_ups)
        gave = dart_fit.polish(list(stayed), [n, n + 1], frames, empty, self.line_ups)
        around = [was, d, *stayed[n + 1:], *gave[n:]]
        fits = lambda some: dart_fit.misfit(some, around, frames, empty, self.line_ups)
        for start in (was, d):
            one = dart_fit.polish(rest + [start], [n], frames, empty, self.line_ups)
            best = min(best or (9, None), (fits(one), one[n]), key=lambda x: x[0])
        if any(self._gap(two[n], two[n + 1]) > THICK and fits(two) < .8 * best[0]
               for two in (stayed, gave)):
            return None
        return best[1]

    @staticmethod
    def _gap(a, b):
        """How close two darts' barrels come, in mm."""
        z = np.linspace(8, 55, 10)[:, None]
        return float(np.linalg.norm(a.tip + a.lean * z - b.tip - b.lean * z, axis=1).min())

    def _unsure(self, left, now):
        self.looked, self.next_look, self.sums = None, now + AGAIN, {}
        if self.told:
            return []
        self.told = True
        return [("unsure", left)]
