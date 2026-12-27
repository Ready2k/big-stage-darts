"""Pick the best moments of a finished match, for the big screen to show again.

Works from the darts the engines list in `game.throws` (corrections.py), so it
knows every mode and follows corrections. frontend/src/cinematic/show.js plays
what this picks.
"""

import re

from ai import get_target_coord
from throws import short_label

MOST = 5            # moments in one reel, the winning visit included
EDGE_MM = 200       # a dart further out than this would be off the picture

# In these modes the last dart of a leg wins it. The others end with a round,
# so whoever threw last may well have lost.
_WON_BY_A_DART = ("Cricket", "Around the Clock", "Killer", "Gotcha")
_CRICKET = (20, 19, 18, 17, 16, 15, 25)


def _shanghai(mode, v):
    """Single, double and treble of the round's number: an instant win."""
    return mode == "Shanghai" and v["made"] > 0 and v["made"] == 6 * v["darts"][-1]["hit"].segment \
        and len({d["hit"].segment for d in v["darts"]}) == 1


def _visits(game):
    """Every visit as {p, set, leg, score, darts, made, won}. `made` is what it
    added to the thrower's points, `won` whether it won the leg."""
    darts = [d for d in game.throws[:game.dart_seq] if not d.get("bull")]     # those settle a leg, not a visit
    visits = []
    for i, d in enumerate(darts):
        said = d["said"] if i + 1 < len(darts) else game.message
        if not visits or visits[-1]["visit"] != d["visit"]:
            visits.append({**{k: d[k] for k in ("p", "set", "leg", "visit", "score", "made")}, "darts": []})
        visits[-1]["darts"].append({"hit": d["hit"], "position": d["position"], "said": said or ""})
    after = [p.total_points for p in game.players]
    for v in reversed(visits):
        before, v["made"] = v["made"], after[v["p"]] - v["made"]
        after[v["p"]] = before
    mode = getattr(game, "mode", "X01")
    for v, later in zip(visits, visits[1:] + [None]):
        ends = (v["set"], v["leg"]) != (later["set"], later["leg"]) if later else game.over
        # A leg of X01 can also end in a draw.
        v["won"] = ends and (v["made"] == v["score"] if mode == "X01" else mode in _WON_BY_A_DART or _shanghai(mode, v))
    return visits


def _s(n, word):
    return f"{n} {word}{'' if n == 1 else 's'}"


def _x01(v, start, thrown):
    """`start` is what the player began this leg on (None in a match with a handicap,
    where nine darts are no perfect leg), `thrown` the darts used in it so far."""
    if v["won"]:
        if start == 501 and thrown == 9:
            return 500, "nine", "Nine darter"
        if v["score"] >= 41:
            return 100 + v["score"], "finish", f"{v['score']} checkout"
        return 100 + v["score"], "finish", f"{v['darts'][-1]['hit'].label} to finish"
    if v["made"] == 180:
        return 300, "max", "180"
    return v["made"], "big" if v["made"] >= 100 else "best", str(v["made"])


def _other(mode, v):
    """(worth, kind, title) of a visit in any other mode."""
    said, made = [d["said"] for d in v["darts"]], v["made"]
    if _shanghai(mode, v):
        return 500, "event", "Shanghai!"
    if mode == "Killer":
        out = [m[1] for s in said if (m := re.search(r"KNOCKS OUT (.+) \(\d+\)!", s))]
        lives = sum(int(m[1]) for s in said if (m := re.search(r" takes (\d) off ", s)))
        if out or v["won"]:
            return 100 + lives, "event", f"{' and '.join(out)} out!" if out else "Last one standing"
        return lives, "best", f"{_s(lives, 'life').replace('lifes', 'lives')} taken"
    if mode == "Gotcha":
        caught = [m[1] for s in said if (m := re.search(r"catches (.+) — back to zero", s))]
        if caught:
            return 400, "event", f"Gotcha, {' and '.join(caught)}!"
        if any("BUST!" in s for s in said):
            made = 0
        return made, "big" if made >= 100 else "best", str(made)
    if mode == "Cricket":
        marks = sum({"SINGLE": 1, "DOUBLE": 2, "TRIPLE": 3, "OUTER_BULL": 1, "INNER_BULL": 2}.get(d["hit"].ring, 0)
                    for d in v["darts"] if d["hit"].segment in _CRICKET and "no points" not in d["said"])
        return marks, "big" if marks >= 7 else "best", _s(marks, "mark")
    if mode == "Around the Clock":
        n = sum(" → now on " in s for s in said) + v["won"]     # the last one says who won
        return n, "big" if n == 3 else "best", f"{n} in a row" if n == len(said) else _s(n, "number")
    if mode == "Baseball":
        return made, "big" if made >= 6 else "best", _s(made, "run")
    return made, "big" if made >= 100 else "best", _s(made, "point")


# The least a visit must be worth to be shown: as somebody's best, and besides.
_FLOOR = {"X01": (45, 100), "Gotcha": (45, 100), "Count Up": (45, 100), "Cricket": (3, 6), "Killer": (2, 3),
          "Around the Clock": (2, 3), "Baseball": (2, 5)}
_ANY = (1, 60)


def _note(game, v, mode, match):
    """The line under the player's name."""
    where = [f"Set {v['set']}"] if game.sets_to_win > 1 else []
    if game.legs_to_win > 1:
        where.append(f"leg {v['leg']}")
    line = ", ".join(where)
    line = line[:1].upper() + line[1:]
    if match:
        what = "To win the match"
    elif v["won"]:
        what = "To win the leg"
    elif mode == "X01" and v["made"]:
        what = f"From {v['score']} down to {v['score'] - v['made']}"
    else:
        what = ""
    return ". ".join(x for x in (line, what) if x)


def _dart(d):
    label, position = short_label(d["hit"]), d["position"]
    if not position and label != "Miss":
        position = get_target_coord(label)
    if position:
        x, y = (float(c) for c in position)
        far = max(1, (x * x + y * y) ** 0.5 / EDGE_MM)
        position = [round(x / far, 1), round(y / far, 1)]
    return {"label": d["hit"].label, "points": d["hit"].points, "pos": position}


def pick(game):
    """The moments worth seeing again, in the order they happened, or [] when
    there is no more to show than the winning dart. Each is {player, kind, title,
    note, total, win, darts}: `player` is an index, `total` the visit's score in
    X01 (None elsewhere), `win` whether it won the match."""
    if game is None or not game.over:
        return []
    mode = getattr(game, "mode", "X01")
    visits, start, thrown = _visits(game), {}, {}
    for v in visits:
        key = (v["p"], v["set"], v["leg"])
        start.setdefault(key, None if getattr(game, "handicap", False) else v["score"])
        thrown[key] = thrown.get(key, 0) + len(v["darts"])
        v["worth"], v["kind"], v["title"] = _x01(v, start[key], thrown[key]) if mode == "X01" else _other(mode, v)

    if visits and visits[-1]["won"] and visits[-1]["kind"] == "best":     # "1 mark" is no way to win a match
        visits[-1]["title"] = "The winning dart"
    last = visits[-1] if visits and visits[-1]["won"] else None
    low, high = _FLOOR.get(mode, _ANY)
    rest = [v for v in visits if v is not last and v["worth"] >= low]
    best = {}
    for v in rest:
        if v["p"] not in best or v["worth"] > best[v["p"]]["worth"]:
            best[v["p"]] = v
    # Everybody's best visit first, so nobody is left out, then the biggest others.
    rest = [v for v in rest if v is best[v["p"]] or v["worth"] >= high or v["won"]]
    rest.sort(key=lambda v: (v is not best[v["p"]], -v["worth"]))
    # The same score again is dull, unless it is a maximum or won a leg.
    shown, chosen = set(), []
    for v in rest:
        if v is best[v["p"]] or v["won"] or v["kind"] in ("max", "event") or v["title"] not in shown:
            shown.add(v["title"])
            chosen.append(v)
    chosen = chosen[:MOST - (last is not None)]
    if not chosen:
        return []
    return [{
        "player": v["p"], "kind": v["kind"], "title": v["title"], "win": v is last,
        "note": _note(game, v, mode, v is last),
        "total": v["made"] if mode == "X01" else None,
        "darts": [_dart(d) for d in v["darts"]],
    } for v in visits if v is last or any(v is c for c in chosen)]
