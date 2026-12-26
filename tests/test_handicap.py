"""Head starts in 301, 501 and 701: are they fair, and does the engine keep to them?

Plays made-up legs, so it takes some seconds. Run: python3 tests/test_handicap.py
"""
import os
import pathlib
import random
import sys
import tempfile
import time

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent.parent / "src"))
os.chdir(tempfile.mkdtemp())        # history and the log are written where we are

import ai
import dartboard
import detect
import games
import handicap
import history
import player_stats
import throws
from autodarts_adapter import notation_to_hit as H
from game import X01Game

passed = failed = 0


def check(name, got, want=True):
    global passed, failed
    ok = got == want
    passed, failed = passed + ok, failed + (not ok)
    print(f"  {'OK ' if ok else 'FAIL'} {name}" + ("" if ok else f": got {got}, want {want}"))


def throw(game, *darts):
    for d in darts:
        event = game.record_hit(H(d))
    return event


print("The engine")
CAT = {"name": "Cat", "start": 60, "double_out": False}
g = X01Game(["Ann", CAT], start_score=101, legs_to_win=2)
check("each starts on their own score", [p.score for p in g.players], [101, 60])
check("the state says so", [g.to_dict()["handicap"], *((p["start"], p["double_out"]) for p in g.to_dict()["players"])],
      [True, (101, True), (60, False)])
throw(g, "T20", "S20", "S20")
check("Ann still can't leave 1", (g.players[0].score, g.message), (1 + 100, "20 — BUST"))
check("Cat's finish needs no double", g.checkout_hint(), ["T20"])
throw(g, "S20", "S20")
check("nor on the way", g.checkout_hint(), ["20"])
event = throw(g, "S20")
check("Cat wins on a single", (event["leg_won"], g.players[1].legs), (True, 1))
check("a finish on a single isn't a double hit", (g.players[1].checkout_attempts, g.players[1].checkout_hits), (0, 0))
check("the next leg starts the same", ([p.score for p in g.players], g.current, g.turn_start_score), ([101, 60], 1, 60))
throw(g, "T20")
check("and the match is won", g.winner and g.winner.name, "Cat")
g.undo()
check("undo gives the head start back", (g.players[1].score, g.over), (60, False))
throw(g, "S19", "T20")
check("too many is still bust, back to the start", (g.players[1].score, g.current), (60, 0))

g = X01Game([CAT, "Ann"], start_score=101)
throw(g, "S1", "S1", "S1", "T20", "S20", "D10")
check("the first visit counts from the head start", (g.players[0].total_points, round(g.players[0].three_dart_avg)), (3, 3))
for bad in (True, 1, 500, "60", None, 60.5):
    check(f"start {bad!r} is ignored", X01Game([{"name": "Cat", "start": bad}], start_score=101).players[0].score, 101)
check("a level match has no handicap", X01Game(["Ann", {"name": "Bo", "start": 101}], start_score=101).handicap, False)
check("nobody is made to finish on a double", X01Game([{"name": "Cat", "double_out": True}], double_out=False).players[0].double_out, False)
check("other games have none", games.create_game("Cricket", ["Ann", CAT]).to_dict()["handicap"], False)

print("What is kept")
g = X01Game(["Ann", CAT], start_score=101)
throw(g, "S1", "S1", "S1", "S20", "S20", "S20")
saved = history.save_match(g)
check("the match history has the starts", [(p["start"], p["double_out"]) for p in saved["players"]], [(101, True), (60, False)])
record = throws.record_of(g)
check("so do the darts", [(p["start"], p["double_out"]) for p in record["players"]], [(101, True), (60, False)])
visit, = player_stats.visits_of(record, "cat")
check("the stats know Cat won on a single", (visit["won"], visit["bust"], visit["points"]), (True, False, 60))
g = X01Game(["Ann", "Bo"], start_score=20)
throw(g, "D10")
check("a level match says nothing", "start" in history.save_match(g)["players"][0] or "start" in throws.record_of(g)["players"][0], False)

print("How good somebody is")
rng = random.Random(5)


def play(spreads, starts, legs, quick=True, start_score=501, **rules):
    """Legs between players who miss by `spreads` mm, taking turns to start."""
    game = X01Game([{"name": f"P{i}", **s} for i, s in enumerate(starts)], start_score=start_score,
                   legs_to_win=legs, **rules)
    if quick:
        game._push_undo = lambda *_: None       # nobody takes a dart back
    while not game.over and sum(p.legs for p in game.players) < legs:
        x, y = ai.decide_target(game)
        spread = spreads[game.current]
        x, y = rng.gauss(x, spread), rng.gauss(y, spread)
        game.record_hit(dartboard.score_detail(x, y), (x, y))
    return game


FULL = {}
fair = lambda records, name="P0": handicap.head_starts(
    [{"name": name}, {"name": "Rob", "is_ai": True, "ai_level": "Pro"}], 501, records=records)[0]
alone = [throws.record_of(play([23], [FULL], 12, quick=False))]
helped = [throws.record_of(play([23, 8], [{"start": 220, "double_out": False}, FULL], 20, quick=False))]
low = [throws.record_of(play([23, 8], [{"start": 150, "double_out": False}, FULL], 30, quick=False))]
starts = [fair(r)["start"] for r in (alone, helped, low)]
print(f"       starts: {starts}")
check("the same whether alone, with a head start or a big one", max(starts) - min(starts) <= 50)
check("known from their darts", fair(alone)["known"])
check("a few darts aren't enough", fair([throws.record_of(play([23], [FULL], 1, quick=False))])["known"], False)
guess = lambda plays: handicap.head_starts([{"name": "New", "plays": plays}, {"name": "Rob", "is_ai": True, "ai_level": "Pro"}],
                                           501, records=[])[0]["start"]
check("the better they say they are, the less help", sorted(map(guess, handicap.GUESSES)), [guess(p) for p in handicap.GUESSES])
check("no answer is a guess too", guess("??"), guess(None))
two = handicap.head_starts([{"name": "A", "plays": "casual"}, {"name": "B", "plays": "casual"}], 301, records=[])
check("equals both start on the full score", [(p["start"], p["double_out"]) for p in two], [(301, True)] * 2)
far = handicap.head_starts([{"name": "A", "is_ai": True, "ai_level": "Pro"}, {"name": "B", "is_ai": True, "ai_level": 12}], 301, records=[])
check("nobody starts below 60", [(p["start"], p["double_out"]) for p in far], [(301, True), (60, False)])
ai.NEMESIS_FILE.write_text('{"wins": 9}')
check("The Machine counts as it plays now", handicap.head_starts(
    [{"name": ai.NEMESIS_NAME, "is_ai": True, "ai_level": "Beginner"}, {"name": "C", "is_ai": True, "ai_level": "Pro"}], 501, records=[])[0]["start"], 501)

print("Is it fair?")
LEGS = 1500
began = time.time()
for start_score, spreads, rules in (
        (501, (10, 20), {}), (501, (14, 23), {}), (501, (16, 35), {}), (501, (8, 40), {}),
        (501, (18, 30), {"double_out": False}), (301, (14, 20), {}), (301, (18, 35), {}), (701, (12, 26), {}),
        (501, (14, 23), {"check_in": "double"}), (501, (14, 35), {"check_in": "master"}), (501, (10, 18, 30), {})):
    # A computer level is an average, so look up the one for each spread.
    level = {s: a for s, a in ai.SPREAD_AVERAGES}
    who = [{"name": f"P{i}", "is_ai": True, "ai_level": level[s]} for i, s in enumerate(spreads)]
    heads = handicap.head_starts(who, start_score, records=[], **rules)
    game = play(spreads, [{"start": h["start"], "double_out": h["double_out"]} for h in heads], LEGS, start_score=start_score, **rules)
    shares = [p.legs / LEGS for p in game.players]
    line = " v ".join(f"{level[s]:.0f} on {h['start']}{'' if h['double_out'] or not rules.get('double_out', True) else ' any finish'}"
                      for s, h in zip(spreads, heads))
    print(f"       {start_score} {rules or ''} {line}: {', '.join(f'{100 * s:.0f}%' for s in shares)}")
    check("about even", all(abs(s - 1 / len(shares)) < 0.09 for s in shares))
print(f"       ({time.time() - began:.0f} s)")

print(f"\n{passed} passed, {failed} failed")
sys.exit(1 if failed else 0)
