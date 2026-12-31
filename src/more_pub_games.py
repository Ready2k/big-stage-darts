"""Four more party games: Hot Potato, Splat the Rat, Tug of War and Shove a Pint.
They are built like the ones in pub_games.py, whose docstring explains the parts;
only that file imports this one."""

import math
import random

from pub_games import EDGE, SEGMENTS, PubGame, _listed, bay, bed


def arc(middle, wide):
    """`wide` numbers in a row, with place `middle` (or just before it) in the middle."""
    return [bay(middle - wide // 2 + i) for i in range(wide)]


def best_aim(spots, worth, spread, throws=24):
    """The one of `spots` where darts that miss by `spread` mm do best."""
    def mean(q):
        return sum(worth(random.gauss(q[0], spread), random.gauss(q[1], spread)) for _ in range(throws))
    return max(spots, key=mean)


def number_at(x, y):
    """The number a place belongs to, 25 for the bull, or 0 off the board."""
    r = math.hypot(x, y)
    return 0 if r > EDGE else 25 if r < 15.9 else bay(round(math.degrees(math.atan2(x, y)) / 18))


# ── Hot Potato ───────────────────────────────────────────────────────────────

BURNS = (2, 3, 5)       # lives
FUSE = (6, 16)          # darts a potato lasts, drawn for each one
WIDE, NARROW = 7, 3     # numbers that are lit for a fresh potato, and at least


class PotatoGame(PubGame):
    """Whoever holds the potato has to hit a lit number to pass it on. Nobody knows
    when it goes off, and that costs a life. The last one with a life wins."""

    mode = "Hot Potato"
    fewest = 2
    _undo_also = PubGame._undo_also + ("warm", "fuse", "passes", "lit", "gone")

    def __init__(self, player_names, burns=3, **kw):
        self.burns = burns if burns in BURNS else 3
        super().__init__(player_names, **kw)

    def rules(self):
        return {"burns": self.burns}

    def _init_players(self):
        self.gone = False
        for p in self.players:
            p.score, p.state = self.burns, {"out": False, "burns": 0}

    def _deal(self):
        self._fresh()

    def _fresh(self):
        self.warm, self.passes = 0, 0
        self.fuse = self._chance("fuse").randint(*FUSE)     # a secret: never in the table
        self._light()

    def _light(self):
        self.lit = arc(self._chance("lit").randrange(20), max(NARROW, WIDE - self.passes))

    def _alive(self):
        return [i for i, p in enumerate(self.players) if not p.state["out"]]

    def _next(self):
        n = len(self.players)
        return next(i % n for i in range(self.current + 1, self.current + 1 + n) if not self.players[i % n].state["out"])

    def _apply(self, p, hit):
        n, me = hit.segment, self.current
        self.gone = False
        self.moment = {"who": me, "n": n, "held": self.warm}
        self.warm += 1 if n else 2
        if n == 25:
            self.warm = max(0, self.warm - 4)
        if self.warm >= self.fuse:
            return self._bang(p)
        if n == 25 or n in self.lit:
            others = [i for i in self._alive() if i != me]
            to = self._next()
            if hit.multiplier > 1 and n != 25:      # thrown hard, at whoever is doing best
                most = max(self.players[i].score for i in others)
                to = next(i % len(self.players) for i in range(me + 1, me + 1 + len(self.players))
                          if i % len(self.players) in others and self.players[i % len(self.players)].score == most)
            self.passes += 1
            self._light()
            self.gone = True
            self.to = to
            end = "cooled" if n == 25 else "lobbed" if hit.multiplier > 1 else "passed"
            self.moment.update(end=end, to=to)
            name = self.players[to].name
            return 0, {"cooled": f"Bull! {p.name} blows on it and hands it to {name}.",
                       "lobbed": f"{hit.label}! {p.name} hurls it straight at {name}.",
                       "passed": f"{n}, and it’s gone! {name} has the potato."}[end]
        self.moment["end"] = "held" if n else "dropped"
        return 0, (f"{n} isn’t lit. {p.name} is still holding it!" if n
                   else f"Butterfingers! {p.name} drops it, and it gets hotter.")

    def _bang(self, p):
        p.score -= 1
        p.state = {"out": p.score <= 0, "burns": p.state["burns"] + 1}
        self.moment.update(end="bang", out=p.state["out"])
        self.gone = True
        alive = self._alive()
        words = f"BANG! {p.name} is covered in mash" + (", and out of the game!" if p.state["out"] else ".")
        if len(alive) == 1:
            self.winner = self.players[alive[0]]
            return 0, words
        self.to = self._next()
        self._fresh()
        return 0, words + f" {self.players[self.to].name} gets a fresh one."

    def _visit_should_end(self, p):
        return self.gone

    def _advance_player(self):
        self._close_visit()
        if self.gone:
            self.current, self.gone = self.to, False
            self.round_no += 1

    def _table(self):
        # How hot it looks says how long it has been going, not how long it has left.
        return {"lit": self.lit, "warm": min(3, self.warm // 4), "burns": self.burns, "from": FUSE[0], "held": self.warm}

    def aim_at(self, spread):
        middle = bed(self.lit[len(self.lit) // 2])
        return best_aim([middle, bed(self.lit[len(self.lit) // 2], 95), (0.0, 0.0)],
                        lambda x, y: number_at(x, y) in (*self.lit, 25), spread)


# ── Splat the Rat ────────────────────────────────────────────────────────────

RATS = ["fat"] * 3 + ["thin"] * 2 + ["cat"]
PRIZE = {"fat": 1, "thin": 3, "king": 5, "cat": -3}
STEPS = {"fat": 1, "thin": 2, "cat": 1, "king": 0}      # numbers they run after every dart
OUTER = 99                  # a thin rat keeps to the outside, from the treble ring on
HAT_TRICK = 3
KING = 0.3                  # how often the king looks out of the bull for a visit


class RatGame(PubGame):
    """Rats run round the board, and every dart sends them on. Splat them where
    they are; mind the cat."""

    mode = "Splat the Rat"
    _undo_also = PubGame._undo_also + ("rats", "next_id", "rounds", "streak")

    def __init__(self, player_names, rounds=8, **kw):
        self.rounds = self.asked = rounds or 8
        super().__init__(player_names, **kw)

    def rules(self):
        return {"rounds": self.asked}

    def _init_players(self):
        self.rats, self.next_id, self.streak = [], 0, 0
        for p in self.players:
            p.state = {"splats": 0, "best": 0}

    def _deal(self):
        for kind in RATS:
            self._out_comes(kind)

    def _out_comes(self, kind):
        r = self._chance(f"rat{self.next_id}")
        taken = {q["at"] for q in self.rats}
        free = [k for k in range(20) if k not in taken]
        self.rats = self.rats + [{"id": self.next_id, "kind": kind, "at": -1 if kind == "king" else r.choice(free),
                                  "way": r.choice((1, -1))}]
        self.next_id += 1

    @staticmethod
    def _under(rats, x, y):
        """Which of them a dart there lands on."""
        n, r = number_at(x, y), math.hypot(x, y)
        return [q for q in rats if n and (n == 25 if q["kind"] == "king" else n == bay(q["at"]) and (q["kind"] != "thin" or r >= OUTER))]

    def _apply(self, p, hit):
        got = self._under(self.rats, *self._landed) if self._landed else []
        cat = any(q["kind"] == "cat" for q in got)
        splat = [q for q in got if q["kind"] != "cat"]
        points = sum(PRIZE[q["kind"]] for q in splat) * (2 if hit.multiplier > 1 else 1) + (PRIZE["cat"] if cat else 0)
        self.streak = self.streak + 1 if splat else 0
        trick = self.streak == 3
        points = max(-p.score, points + (HAT_TRICK if trick else 0))
        p.score += points
        p.state = {"splats": p.state["splats"] + len(splat), "best": max(p.state["best"], points)}
        end = "king" if any(q["kind"] == "king" for q in splat) else "cat" if cat else "splat" if splat else "gone" if hit.segment else "miss"
        self.moment = {"who": self.current, "n": hit.segment, "end": end, "points": points, "trick": trick,
                       "hits": [{k: q[k] for k in ("id", "kind", "at")} for q in got]}
        gone = {q["id"] for q in splat}
        self.rats = [{**q, "at": (q["at"] + q["way"] * STEPS[q["kind"]]) % 20 if q["at"] >= 0 else -1} for q in self.rats if q["id"] not in gone]
        for q in splat:
            if q["kind"] != "king":
                self._out_comes(q["kind"])
        what = {"king": "The king rat!", "cat": "MIAOW! That was the cat.", "gone": f"Nothing on {hit.segment} but droppings.",
                "miss": "Off the board. The rats are laughing.",
                "splat": "SPLAT! " + (f"{len(splat)} rats with one dart!" if len(splat) > 1 else "A thin one!" if splat and splat[0]["kind"] == "thin" else "A fat one.")}[end]
        return points, what + (" Three in a row!" if trick else "") + (f" {points:+d} for {p.name}." if points else "")

    def _begin_visit(self):
        self.streak = 0
        self.rats = [q for q in self.rats if q["kind"] != "king"]
        if self._chance("king").random() < KING:
            self._out_comes("king")

    def _on_round_end(self):
        if self.round_no <= self.rounds:
            return
        top = max(p.score for p in self.players)
        best = [p for p in self.players if p.score == top]
        if len(best) > 1:
            self.rounds += 1
            self.message += " All square, so one more round."
        else:
            self.winner = best[0]

    def _table(self):
        return {"rats": [{**q, "n": 25 if q["at"] < 0 else bay(q["at"]), "to": None if q["at"] < 0 else bay(q["at"] + q["way"] * STEPS[q["kind"]])} for q in self.rats],
                "rounds": self.rounds, "prize": PRIZE}

    def aim_at(self, spread):
        def worth(x, y):
            twice = 2 if any(a < math.hypot(x, y) < b for a, b in ((99, 107), (162, 170))) else 1
            return sum(PRIZE[q["kind"]] * (1 if q["kind"] == "cat" else twice) for q in self._under(self.rats, x, y))
        spots = [bed(bay(q["at"]), r) for q in self.rats if q["at"] >= 0 and q["kind"] != "cat" for r in ((120, 103) if spread < 20 else (125,))]
        return best_aim(spots + [(0.0, 0.0)], worth, spread)


# ── Tug of War ───────────────────────────────────────────────────────────────

ROPES = {"short": 7, "normal": 10, "long": 15}      # steps to pull the other team into the mud
AHEAD = 3               # steps the Blues start with: pulling first won the Reds 70% of simulated games, this evens it
TEAMS = ("Reds", "Blues")
GRIP = 6                                            # lit numbers with the rope in the middle
TIRED = 4                                           # after this many rounds the mud comes closer


class TugGame(PubGame):
    """Two teams, one rope. A lit number pulls it a step, a double two and a treble
    three. The team that is winning has fewer numbers to hold on to."""

    mode = "Tug of War"
    fewest = 2
    _undo_also = PubGame._undo_also + ("rope", "goal", "lit", "outcome", "turns_of", "held")

    def __init__(self, player_names, rope="normal", **kw):
        self.long = rope if rope in ROPES else "normal"
        super().__init__(player_names, **kw)

    def rules(self):
        return {"rope": self.long}

    def _init_players(self):
        self.rope, self.goal, self.outcome, self.held = AHEAD, ROPES[self.long], None, 0     # the Reds pull to minus
        self.turns_of = (0, 0)      # visits each team has had
        for i, p in enumerate(self.players):
            p.state = {"team": i % 2}

    def _deal(self):
        self._light()

    @property
    def over(self):
        return self.outcome is not None

    def _finish_leg(self):
        """A team wins, not a player."""

    def _side(self, i=None):
        return (-1, 1)[(self.current if i is None else i) % 2]

    def _light(self):
        lead = self.rope * self._side() / self.goal
        self.lit = arc(self._chance("lit").randrange(20), max(3, min(10, round(GRIP - 4 * lead))))

    def _apply(self, p, hit):
        n, side = hit.segment, self._side()
        pull = (4 if hit.ring == "INNER_BULL" else 2) if n == 25 else hit.multiplier if n in self.lit else 0 if n else -1
        self.held = self.held + 1 if pull > 0 else 0
        heave = self.held == 3
        pull += 2 if heave else 0
        self.rope = max(-self.goal, min(self.goal, self.rope + pull * side))
        if pull > 0:
            p.score += pull
        self.moment = {"who": self.current, "n": n, "pull": pull, "heave": heave,
                       "end": "heave" if heave or n == 25 else "pull" if pull > 0 else "slip" if pull < 0 else "burn"}
        team, steps = TEAMS[self.current % 2], f"{pull} {'step' if pull == 1 else 'steps'}"
        words = (f"HEAVE! All three, and the {team} pull {steps}!" if heave else f"Bull! The {team} dig in and pull {steps}." if n == 25
                 else f"{hit.label}: the {team} pull {steps}." if pull > 0 else f"{p.name} slips in the mud! One step back." if pull < 0
                 else f"{n} isn’t lit. Nothing but rope burn.")
        if abs(self.rope) >= self.goal:
            self.outcome = 0 if self.rope < 0 else 1
            words += f" SPLASH! The {TEAMS[1 - self.outcome]} are in the mud!"
        return max(0, pull), words

    def _advance_player(self):
        """The teams take turns, and the players of a team too, however uneven they are."""
        self._close_visit()
        self.held = 0
        team, n = self.current % 2, len(self.players)
        self.turns_of = tuple(t + (k == team) for k, t in enumerate(self.turns_of))
        other = [i for i in range(n) if i % 2 != team]
        self.current = other[self.turns_of[1 - team] % len(other)]
        if team == 1:
            self.round_no += 1
            if self.round_no > TIRED and self.goal > max(3, abs(self.rope) + 1):
                self.goal -= 1
                self.message += " The mud is creeping closer."
        self._light()

    def _table(self):
        return {"rope": self.rope, "goal": self.goal, "lit": self.lit, "team": self.current % 2, "teams": TEAMS, "won_by": self.outcome}

    def aim_at(self, spread):
        def worth(x, y):
            n, r = number_at(x, y), math.hypot(x, y)
            return (3 if r < 15.9 else 3 if 99 < r < 107 else 2 if r > 162 else 1) if n == 25 or n in self.lit else 0 if n else -1
        middle = self.lit[len(self.lit) // 2]
        return best_aim([bed(middle), bed(middle, 103), bed(middle, 90), (0.0, 0.0)], worth, spread)


# ── Shove a Pint ─────────────────────────────────────────────────────────────

MATS = {"tray": (26, 54, 82), "mat": (20, 43, 68), "coaster": (14, 31, 52)}     # radius of each ring
RINGS = (5, 3, 1)       # and what a pint standing on it is worth
SHOVE = 34              # a pint nearer than this to a new one is shoved away
TOUCH = 26              # two pints side by side
BAR_TOP = 158           # beyond this a pint falls off


class PintGame(PubGame):
    """Every dart slides a pint along the bar, and shoves aside what is in the way.
    When everybody has thrown, pints on the mat score."""

    mode = "Shove a Pint"
    _undo_also = PubGame._undo_also + ("pints", "mat_at", "rounds", "thrown", "next_id")

    def __init__(self, player_names, rounds=5, mat="mat", **kw):
        self.rounds = self.asked = rounds or 5
        self.mat = mat if mat in MATS else "mat"
        super().__init__(player_names, **kw)

    def rules(self):
        return {"rounds": self.asked, "mat": self.mat}

    def _init_players(self):
        self.pints, self.thrown, self.next_id = [], 0, 0
        for p in self.players:
            p.state = {"now": 0, "best": 0}

    def _deal(self):
        self._new_mat()

    def _new_mat(self):
        r = self._chance("mat")
        a, d = r.uniform(0, 2 * math.pi), math.sqrt(r.random()) * 85
        self.mat_at = (round(d * math.cos(a)), round(d * math.sin(a)))

    def _worth(self, x, y):
        d = math.dist((x, y), self.mat_at)
        return next((v for r, v in zip(MATS[self.mat], RINGS) if d <= r), 0)

    def _tally(self, pints):
        return [sum(self._worth(q["x"], q["y"]) for q in pints if q["who"] == i) for i in range(len(self.players))]

    @staticmethod
    def slide(pints, new):
        """The bar with one more pint on it: (pints, ids of those that were moved,
        ids of those that fell off)."""
        after, moved = [dict(q) for q in pints], set()

        def shove(q, by, near, far):
            d = math.dist((q["x"], q["y"]), (by["x"], by["y"]))
            if d >= near:
                return
            dx, dy = ((q["x"] - by["x"]) / d, (q["y"] - by["y"]) / d) if d > 0.1 else (0.0, 1.0)
            k = far(d)
            q["x"], q["y"] = round(by["x"] + dx * k, 1), round(by["y"] + dy * k, 1)
            moved.add(q["id"])
        first = sorted(after, key=lambda q: math.dist((q["x"], q["y"]), (new["x"], new["y"])))
        for q in first:
            shove(q, new, SHOVE, lambda d: SHOVE + (SHOVE - d))
        for q in [q for q in first if q["id"] in moved]:        # and those bump into others
            for o in after:
                if o is not q and o["id"] not in moved:
                    shove(o, q, TOUCH, lambda d: TOUCH + 12)
        off = {q["id"] for q in after if math.hypot(q["x"], q["y"]) > BAR_TOP}
        return [q for q in after if q["id"] not in off] + [new], moved - off, off

    def _apply(self, p, hit):
        self.moment = {"who": self.current, "end": "miss", "before": self.pints}
        if self._landed is None:
            words = f"CRASH! {p.name}’s pint never even reached the bar."
        else:
            x, y = (round(v, 1) for v in self._landed)
            new = {"id": self.next_id, "who": self.current, "x": x, "y": y}
            self.next_id += 1
            was = {q["id"]: q for q in self.pints}
            self.pints, moved, off = self.slide(self.pints, new)
            here = self._worth(x, y)
            theirs = sorted({self.players[was[i]["who"]].name for i in off if was[i]["who"] != self.current})
            self.moment.update(end="crash" if off else "shoved" if moved else "bang-on" if here == 5 else "on" if here else "wide",
                               at=[x, y], worth=here, off=sorted(off), moved=sorted(moved))
            words = (f"Straight in the middle! {p.name} has a pint worth 5." if here == 5 else f"On the mat, worth {here}." if here else "Off the mat, but it’s in the way.")
            if off:
                words = f"CRASH! {_listed(theirs) + ('’s pint goes' if len(theirs) == 1 else ' lose pints') if theirs else 'Your own pint goes'} over the edge! " + words
            elif moved:
                words = f"Clonk! {len(moved)} {'pint is' if len(moved) == 1 else 'pints are'} shoved aside. " + words
        for i, now in enumerate(self._tally(self.pints)):
            self.players[i].state = {**self.players[i].state, "now": now}
        return 0, words

    def _advance_player(self):
        self._close_visit()
        self.thrown += 1
        n = len(self.players)
        if self.thrown < n:
            self.current = (self.current + 1) % n
            return
        tally = self._tally(self.pints)
        for p, points in zip(self.players, tally):
            p.score += points
            p.total_points += points
            p.state = {"now": 0, "best": max(p.state["best"], points)}
        self.moment = {**self.moment, "tally": tally, "pints": self.pints, "mat": self.mat_at}
        most = max(tally)
        best = [self.players[i].name for i, t in enumerate(tally) if t == most]
        self.message += f" Time! {_listed(best)} {'takes' if len(best) == 1 else 'take'} {most} from this one." if most else " Time! Nobody has a pint on the mat."
        self.round_no += 1
        self.current = self.leg_starter = (self.leg_starter + 1) % n
        self.pints, self.thrown = [], 0
        self._new_mat()
        if self.round_no > self.rounds:
            top = max(p.score for p in self.players)
            first = [p for p in self.players if p.score == top]
            if len(first) == 1:
                self.winner = first[0]
            else:
                self.rounds += 1
                self.message += " All square, so one more."

    def _table(self):
        return {"pints": self.pints, "mat": self.mat_at, "rings": MATS[self.mat], "worth": RINGS, "rounds": self.rounds}

    def aim_at(self, spread):
        me = self.current

        def worth(x, y):
            if math.hypot(x, y) > EDGE:
                return -1
            t = self._tally(self.slide(self.pints, {"id": -1, "who": me, "x": x, "y": y})[0])
            return t[me] - max([v for i, v in enumerate(t) if i != me], default=0) * 0.7
        mx, my = self.mat_at
        spots = [(mx, my)] + [(mx + 24 * math.cos(a), my + 24 * math.sin(a)) for a in (0.5, 2.6, 4.7)]
        return best_aim(spots + [(q["x"], q["y"]) for q in self.pints if q["who"] != me and self._worth(q["x"], q["y"])], worth, spread)
