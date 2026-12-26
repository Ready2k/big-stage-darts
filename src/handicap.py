"""Head starts that give everyone about the same chance in 301, 501 and 701.

The best player starts on the full score and the others on less, worked out from
how long each of them takes to win a leg. For a beginner most of that time goes
into finding a double: against a big gap a lower start alone would leave them on
40 or so, which is no game. So past a point they may finish on any dart instead,
and start higher.

How good a player is comes from their own darts: the points they score a visit
while they are still far from a finish. A three-dart average won't do. It
depends on where they start and on who ends the leg, so a head start would
change the very number it was worked out from.
"""

import ai
import player_stats
import throws

# For players who miss by so many mm, as ai.py does: points a visit, then how
# many visits come on top of start / points: to finish on a double, to finish on
# anything, to get in on a double, and to get in on a double or treble. They are
# medians, worked out from where such darts land, for starts from 101 to 701.
# tests/test_handicap.py plays matches with them.
TIMES = [
    (4, 141.8, 0.19, 0.06, 0.19, 0.07),
    (5, 129.2, 0.27, 0.08, 0.27, 0.11),
    (6, 118.9, 0.34, 0.09, 0.36, 0.17),
    (7, 110.0, 0.41, 0.11, 0.43, 0.23),
    (8, 102.1, 0.48, 0.12, 0.42, 0.25),
    (9, 95.1, 0.55, 0.13, 0.54, 0.35),
    (10, 88.6, 0.62, 0.14, 0.59, 0.41),
    (12, 77.5, 0.79, 0.16, 0.73, 0.58),
    (14, 68.5, 1.00, 0.20, 0.88, 0.74),
    (16, 61.6, 1.26, 0.25, 1.06, 0.94),
    (18, 56.0, 1.58, 0.31, 1.26, 1.14),
    (20, 51.8, 1.98, 0.38, 1.47, 1.33),
    (23, 47.3, 2.70, 0.51, 1.82, 1.64),
    (26, 44.1, 3.59, 0.65, 2.19, 1.88),
    (30, 41.1, 5.04, 0.85, 2.70, 2.14),
    (35, 38.5, 7.28, 1.12, 3.30, 2.32),
    (40, 36.6, 10.03, 1.40, 3.89, 2.39),
    (50, 33.6, 16.41, 2.02, 4.90, 2.46),
    (65, 29.6, 28.17, 3.04, 6.27, 2.71),
    (85, 25.5, 46.32, 4.69, 7.91, 2.99),
]

# What to go by for someone without enough darts, in points a visit. The setup
# screens ask (HOW_GOOD in config/games.js).
GUESSES = {"new": 37, "casual": 47, "regular": 60, "strong": 80}
DEFAULT_GUESS = "casual"

ENOUGH_VISITS = 20      # before a player's own darts say more than a guess
FORM_VISITS = 100       # how far back to look
LOWEST = 60             # the lowest start: three darts at least, for most
ANY_FINISH_BELOW = 0.4  # of the full score: a start this low earns any finish


def scoring(name, records):
    """Points a visit while far from a finish, over the latest visits, or None
    if there are too few."""
    for above in (180, 100):    # the second for people who start low themselves
        points = []
        for r in reversed(records):
            if r["mode"] != "X01":
                continue
            points += [v["points"] for v in reversed(player_stats.visits_of(r, name))
                       if v["opened"] and v["start"] > above and len(v["darts"]) == 3]
            if len(points) >= FORM_VISITS:
                break
        if len(points) >= ENOUGH_VISITS:
            points = points[:FORM_VISITS]
            return sum(points) / len(points)
    return None


def _times(column, value):
    """The row of TIMES where `column` (0 or 1) has this value, between two rows
    if need be."""
    ends = sorted((TIMES[0][column], TIMES[-1][column]))
    value = min(max(value, ends[0]), ends[1])
    for a, b in zip(TIMES, TIMES[1:]):
        if min(a[column], b[column]) <= value <= max(a[column], b[column]):
            part = (value - a[column]) / (b[column] - a[column])
            return [x + (y - x) * part for x, y in zip(a, b)]


def head_starts(players, start_score, double_out=True, check_in="straight", records=None):
    """What each of `players` ({name, is_ai, ai_level, plays}) starts on, in the
    same order: [{name, start, double_out, known}]. `known` is False when `plays`,
    one of GUESSES, was used for want of darts."""
    records = throws.load_all() if records is None else records
    rows, known = [], []
    for p in players:
        if p.get("is_ai"):
            rows.append(_times(0, ai.spread_for(ai.level_of(p["name"], p.get("ai_level")))))
            known.append(True)
            continue
        points = scoring(p["name"], records)
        known.append(points is not None)
        rows.append(_times(1, points or GUESSES.get(p.get("plays"), GUESSES[DEFAULT_GUESS])))

    def visits(row, on_double):
        """How many a leg takes, besides start / points."""
        return (row[2] if on_double else row[3]) + {"double": row[4], "master": row[5]}.get(check_in, 0)

    target = min(start_score / r[1] + visits(r, double_out) for r in rows)
    out = []
    for p, row, sure in zip(players, rows, known):
        on_double = double_out
        fair = row[1] * (target - visits(row, on_double))
        if on_double and fair < ANY_FINISH_BELOW * start_score:
            on_double = False
            fair = row[1] * (target - visits(row, on_double))
        start = min(start_score, max(LOWEST, 10 * round(fair / 10)))
        if fair > start_score - 5:       # rounding 301 to tens must not cost a point
            start = start_score
        out.append({"name": p["name"], "start": start, "double_out": on_double, "known": sure})
    return out
