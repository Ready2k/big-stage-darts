"""The party games (src/pub_games.py and more_pub_games.py).
Run from the repo root: python3 tests/test_pub_games.py"""
import json
import math
import random
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "src"))

import ai
import games
import golf_holes
import more_pub_games as more
import pub_games as pub
import throws
from autodarts_adapter import notation_to_hit
from dartboard import score_detail

failed = 0


def check(name, got, want=True):
    global failed
    ok = got == want
    print(f"  {'OK  ' if ok else 'FAIL'}  {name}" + ("" if ok else f": {got!r}, not {want!r}"))
    failed += not ok


def at(g, x, y):
    return g.record_hit(score_detail(x, y), (x, y))


def on(g, *names):
    for n in names:
        g.record_hit(notation_to_hit(n))
    return g


def make(mode, names=("Ann", "Bo"), **kw):
    return games.create_game(mode, list(names), seed=kw.pop("seed", 5), **kw)


def public(g):
    return json.dumps(g.to_dict())


print("Crazy Golf")
g = make("Crazy Golf", rounds=3)
at(g, 0, 95)
check("straight in the cup", (g.message, g.players[0].score, g.current), ("Hole in one for Ann!", 1, 1))
at(g, 0, 60)
check("on the mat costs a tap-in, and the next hole starts", (g.players[1].score, g.hole_no, g.current), (2, 1, 1))
check("the finished hole is told to the screens", g.moment["hole_over"], [1, 2])
at(g, 0, 0)
check("in a pint, the ball stays", (g.moment["end"], g.players[1].state["ball"]), ("beer", [-120, -70]))
at(g, 300, 0)
check("off the board, the ball stays", (g.moment["end"], g.players[1].state["strokes"]), ("miss", 2))
at(g, 40, -100)
check("the woken dog lies down somewhere else", g.moment["dog_from"] != g.moment["dog_to"] == g.dog)
check("the dog takes it back to the tee", (g.moment["end"], g.players[1].state["ball"]), ("dog", [-120, -70]))
hole = pub.HOLES[0]
path, end = pub.roll(hole, None, (-60, -60), (-60, 60))
check("a wall turns the ball back", (end, path[1][1], path[-1][1] < 0), ("rest", -pub.BAR, True))
check("far too hard, it jumps the cup", pub.roll(hole, None, (0, 40), (0, 165))[1] != "in")
g = make("Crazy Golf", ["Ann"], rounds=1)
for _ in range(6):
    at(g, 300, 0)
check("six strokes at most", (g.over, g.players[0].score, g.winner.name), (True, 6, "Ann"))
g = make("Crazy Golf", rounds=1, cups={"Ann": "bucket", "Bo": "nonsense"})
check("everybody has their own cup", [p.state["cup"] for p in g.players], ["bucket", "pint"])
at(g, 0, 95), at(g, 0, 95)
check("a tie is played off", (g.over, g.play_off, "All square" in g.message), (False, [0, 1], True))
check("the play-off isn't on the card", [p.score for p in g.players], [1, 1])
first = g.current
at(g, 0, 95), at(g, 0, 60)
check("and won", g.winner, g.players[first])
g = make("Crazy Golf", ["Ann", "Bo", "Cy"], phones=["ann", "Bo"])
check("whoever waits may move the dog, with or without a phone", g.movers(), [1, 2])
check("not whoever throws", g.do("Ann", "dog", {"x": 0, "y": 0}), False)
check("not onto the cup", g.do("Bo", "dog", {"x": 0, "y": 95}), False)
check("into the way", g.do("Bo", "dog", {"x": 0, "y": -20}) and g.dog == (0, -20))
check("once a hole", g.do("Bo", "dog", {"x": 0, "y": -30}), False)
at(g, 0, 95)
check("where it stops the ball", g.moment["end"], "dog")
g.correct_dart(1, score_detail(-20, -100), (-20, -100))
check("a corrected dart leaves the dog where it was", (g.dog, g.moment["end"]), ((0, -20), "rest"))
g.undo()
check("undo takes the dart, not only the dog", (g.dart_seq, g.dog), (0, (0, -20)))
check("nothing left to undo", g.undo(), False)
g = make("Crazy Golf")
on(g, *["Miss"] * 6)
solo = make("Crazy Golf", [{"name": "Ann"}, {"name": "Dee", "is_ai": True, "ai_level": "Pro"}])
check("alone against the computer, you move it yourself", (solo.movers(), solo.do("Ann", "dog", {"x": 0, "y": -20}), solo.movers()), ([0], True, []))
check("without phones the dog wanders by itself", g.dog != pub.HOLES[0]["dog"] and g.dog_moved == [-1])



def through(a, b, wall):
    c, d = wall[:2], wall[2:]
    turn = lambda q, r, t: (r[0] - q[0]) * (t[1] - q[1]) - (r[1] - q[1]) * (t[0] - q[0])
    return turn(a, b, c) * turn(a, b, d) < 0 and turn(c, d, a) * turn(c, d, b) < 0


front = pub.HOLES[0]
lie = pub.stroke(front, None, (60, -80), (60, 0), "pint")[0]
check("a ball lying against a bar can't be rolled through it", pub.stroke(front, None, lie, (60, 90), "pint")[0][1] < 0)
corridor = pub.HOLES[7]
check("nor tapped in from the other side of one", pub.stroke(corridor, None, (0, 40), (6, 120), "bucket")[4], "rest")
r, cheats = random.Random(1), 0
every = [h for course in golf_holes.COURSES.values() for h in course]
for hole in [h for h in every + [golf_holes.mirrored(h) for h in every[9:]] if h["walls"]]:
    mouths = [m for p in hole["pipes"] for m in ((p[:2], p[2:]), (p[2:], p[:2]))]
    for i in range(500):
        ball, size = hole["tee"], list(pub.CUPS)[i % 3]
        for _ in range(5):
            x1, y1, x2, y2 = r.choice(hole["walls"])
            u = r.random()
            aim = (x1 + (x2 - x1) * u, y1 + (y2 - y1) * u) if r.random() < 0.4 else hole["cup"]
            ball, _, done, path, _ = pub.stroke(hole, None, tuple(ball), (r.gauss(aim[0], 15), r.gauss(aim[1], 15)), size)
            cheats += any(through(a, b, w) for a, b in zip(path, path[1:]) for w in hole["walls"] if (a, b) not in mouths)
            if done:
                break
check("nothing gets through a bar on any hole", cheats, 0)

gate = golf_holes.COURSES["haunted"][0]
path, end = pub.roll(gate, None, gate["tee"], (-60, -45))
check("a secret passage comes out on the other side", (path[1:3], path[-1][1] > 45), ([(-60, -50), (0, 45)], True))
bucket = golf_holes.COURSES["seaside"][0]
lie, _, _, _, end = pub.stroke(bucket, None, (0, -145), (0, 95), "pint")
check("sand stops the ball", (end, round(lie[1])), ("sand", -32))
check("and lets it go again", pub.stroke(bucket, None, lie, (0, 95), "pint")[4], "in")
g = make("Crazy Golf", course="mix", rounds=9)
check("a mix has nine different holes", (len({h["name"] for h in g.holes}), len({h["theme"] for h in g.holes}) > 1), (9, True))
check("and others the next time", [h["name"] for h in g.holes] != [h["name"] for h in make("Crazy Golf", course="mix", rounds=9, seed=6).holes])
check("twice mirrored is as it was", golf_holes.mirrored(golf_holes.mirrored(gate)), gate)
check("no goose in the plain nine", make("Crazy Golf").goose, None)
g = next(g for g in (make("Crazy Golf", course="pub", seed=s) for s in range(30)) if g.goose)
g.holes = [dict(g.hole, walls=[], beer=[])] * 9
g.dog, was = (150, 0), g.goose
at(g, *was)
check("the goose drops the ball somewhere else and moves on", (g.moment["end"], g.moment["dropped"] == tuple(g.players[0].state["ball"]) != was, g.goose != was), ("goose", True, True))

print("The Cellar Job")
crew = ["Ann", "Bo", "Cy"]
g = make("The Cellar Job", crew)
code = list(g.code)
check("four different numbers", len(set(code)), 4)
check("nobody bent without phones", (g.bent, g.secret_for("Ann")), (None, None))
check("the code isn't sent out", g.to_dict()["table"]["code"], [])
wrong = pub.bay(pub.SEGMENTS.index(code[0]) + 2)
on(g, f"S{wrong}")
check("two away is hot", (g.tries, g.noise), ([{"n": wrong, "heat": "hot", "turn": 0}], 1))
on(g, f"D{wrong}")
check("a double says which way", g.tries, [{"n": wrong, "heat": "hot", "turn": -1}])
check("which leaves two", sorted(pub.still_possible(g.tries)), sorted([code[0], pub.bay(pub.SEGMENTS.index(wrong) - 1)]))
on(g, "Miss")
check("off the board is loud", g.noise, 5)
on(g, "Bull")
check("the bull is a lullaby", g.noise, 0)
on(g, *[f"S{n}" for n in code])
check("the crew opens it together", (g.over, g.winner, g.to_dict()["table"]["won_by"]), (True, None, "crew"))
g = make("The Cellar Job", crew, sleeper="light")
on(g, *["Miss"] * 6)
check("too much noise", (g.over, g.to_dict()["table"]["won_by"]), (True, "landlord"))
g = make("The Cellar Job", crew, phones=crew[:2])
check("two phones is too few for an inside man", (g.bent, bool(g.secret_for("Ann")["tip"]), g.secret_for("Cy")), (None, True, None))
check("it can be switched off", make("The Cellar Job", crew, phones=crew, inside=False).bent, None)
bent_seen = {make("The Cellar Job", crew, phones=crew, seed=s).bent for s in range(40)}
check("anybody can be bent", bent_seen, {0, 1, 2})
check("anybody can start", {make("The Cellar Job", crew, seed=s).current for s in range(40)}, {0, 1, 2})
g = make("The Cellar Job", crew, seed=next(s for s in range(40) if make("The Cellar Job", crew, seed=s).current == 2))
on(g, "S20", "Miss", "Miss")
check("and then it goes round", g.current, 0)
g.undo(), g.undo(), g.undo()
check("undo goes back to who started", (g.dart_seq, g.current), (0, 2))


def true(tip, code):
    n = code[pub.NTH.index(tip.split()[1])]
    place = pub.SEGMENTS.index(n)
    return {"is odd": n % 2, "is even": not n % 2, "is higher than 10": n > 10, "is 10 or lower": n <= 10,
            "is on the right half of the board": 0 < place < 10, "is on the left half of the board": place > 10,
            "is right at the top or right at the bottom": place in (0, 10)}[tip.split("number ")[1].rstrip(".")]


told = [(s, make("The Cellar Job", crew, phones=crew, seed=s)) for s in range(60)]
check("every tip is true", all(true(tip, g.code) for _, g in told for tip in g.tips.values()))
check("each about another number", all(len({t.split()[1] for t in g.tips.values()}) == 3 for _, g in told))
g = told[0][1]
bent = g.players[g.bent].name
honest = [n for n in crew if n != bent]
check("only the inside man sees the code", [bool(g.secret_for(n)["code"]) for n in (bent, *honest)], [True, False, False])
on(g, *["Miss"] * 8)
t = g.to_dict()["table"]
check("then there is a vote", (g.over, t["voting"], t["bent"], t["code"], len(t["voters"])), (False, True, None, [], 3))
seq = g.dart_seq
on(g, "S20")
check("no darts during it", g.dart_seq, seq)
check("not for yourself", g.do(honest[0], "vote", crew.index(honest[0])), False)
g.do(honest[0], "vote", g.bent), g.do(honest[1], "vote", g.bent)
check("it isn't said who voted for whom", g.to_dict()["table"]["voted"], sorted(crew.index(n) for n in honest))
g.do(bent, "vote", crew.index(honest[0]))
check("caught", (g.over, g.to_dict()["table"]["won_by"], g.to_dict()["table"]["bent"]), (True, "crew", g.bent))
g.undo()
check("undo takes back the dart and the votes", (g.outcome, g.votes, g.over), (None, {}, False))
on(g, "Miss")
g.do(honest[0], "vote", g.bent), g.do(bent, "vote", crew.index(honest[0]))
check("a tie, and they get away", g.settle("reveal") and g.to_dict()["table"]["won_by"], "inside")

g = make("The Cellar Job", crew, place="ship")
other = next(n for n in pub.SEGMENTS if n not in (g.parrot, g.code[0]))
on(g, f"S{other}")
check("the parrot sits still while it is left alone", (g.noise, "squawk" in g.moment), (1, False))
perch = g.parrot
on(g, f"S{perch}")
check("and squawks when it isn't", (g.noise, g.moment["squawk"], g.parrot != perch), (2 + pub.SQUAWK, True, True))
g = make("The Cellar Job", crew, place="tomb")
wrong = [n for n in pub.SEGMENTS if n not in g.code][:6]
on(g, *[f"S{n}" for n in wrong])
check("the sand covers the older clues", [t["n"] for t in g.tries], wrong[-pub.CLUES:])
g = make("The Cellar Job", crew, place="cave")
wrong = [n for n in pub.SEGMENTS if n not in g.code]
on(g, f"S{wrong[0]}", f"D{wrong[1]}", f"T{wrong[2]}")
check("in the cave only singles are loud", g.noise, 2)
check("a random place, and another the next time", len({make("The Cellar Job", crew, place="random", seed=s).place for s in range(30)}), 4)
check("a rematch asks for random again", g.rules()["place"] == "cave" and make("The Cellar Job", crew, place="random").rules()["place"], "random")

print("Barrel Hunt")
g = make("Barrel Hunt", phones=["Ann"])
check("sizes for two", [b["size"] for b in g.players[0].hidden], [3, 2])
check("nothing hidden is sent out", "hidden" not in public(g) and '"start":' not in public(g) and not g.to_dict()["table"]["found"])
mine = g.secret_for("Ann")
free = [n for n in pub.SEGMENTS if g._fits(g.players[0].hidden, g.players[0].hidden[0], pub.SEGMENTS.index(n))]
spot = next(n for n in free if pub.SEGMENTS.index(n) != mine["barrels"][0]["start"])
check("hide them before the first dart", g.do("Ann", "barrel", {"barrel": 0, "n": spot}) and g.secret_for("Ann")["barrels"][0]["start"], pub.SEGMENTS.index(spot))
check("not on top of each other", g.do("Ann", "barrel", {"barrel": 1, "n": spot}), False)
check("only with a phone", g.do("Bo", "barrel", {"barrel": 0, "n": spot}), False)
g = make("Barrel Hunt")
bo = {n: 1 for b in g.players[1].hidden for n in g._bays(b)}
own = {n for b in g.players[0].hidden for n in g._bays(b)}
only = [n for n in bo if n not in own]
on(g, f"S{only[0]}")
check("a single cracks it", (g.moment["end"], g.players[1].score, g.to_dict()["table"]["found"]), ("cracked", 5, [{"who": 1, "n": only[0], "state": "cracked"}]))
on(g, f"S{only[0]}")
check("a second smashes it", (g.moment["end"], g.players[1].score), ("smashed", 4))
on(g, f"T{only[1]}")
check("a treble smashes at once", g.players[1].score, 3)
on(g, f"S{only[2]}")
check("your own is found", (g.moment["end"], g.players[1].score), ("own", 3))
on(g, "Miss", "Miss", f"S{only[2]}", "Miss", "Miss", f"S{only[2]}")
check("and your own number mends it", (g.moment["end"], g.players[1].score), ("patched", 3))
seen = lambda g: [b["seen"] for b in g.players[1].hidden]
on(g, "Bull")
check("a bull hides one again, by itself without a phone", sum(map(sum, seen(g))) < 4 and g.moment["end"] == "bull")
g = make("Barrel Hunt", phones=["Ann", "Bo"])
on(g, "Bull")
check("with a phone they choose", (g.players[0].state["rolls"], g.may_move(0), g.may_move(1)), (1, True, False))
n = next(n for n in pub.SEGMENTS if g._allowed({"who": 0, "do": "barrel", "data": {"barrel": 0, "n": n}}))
check("once", (g.do("Ann", "barrel", {"barrel": 0, "n": n}), g.may_move(0)), (True, False))

check("more or less beer", [make("Barrel Hunt", stock=k).players[0].score for k in ("few", "normal", "many")], [3, 5, 8])
g = make("Barrel Hunt", ["Ann", "Bo", "Cy"], stock="few", pins=1, phones=["Ann"])
pin = next(b for b in g.players[1].hidden if b["pin"])
n = pub.bay(pin["start"])
for i in (0, 2):
    for b in g.players[i].hidden:       # out of the way
        b["start"] = next(s for s in range(20) if s != pin["start"] and g._fits(g.players[i].hidden, b, s))
near, deep = pub.bed(n, 70), pub.bed(n, 135)
right, wrong = (deep, near) if pin["far"] else (near, deep)
at(g, *wrong)
check("a dart at the wrong end only clinks", (g.moment["end"], pin["state"], g.to_dict()["table"]["tapped"]), ("clink", ["whole"], {str(n): "clink-near" if pin["far"] else "clink-far"}))
at(g, *right)
check("at the right end it cracks", (g.moment["end"], pin["state"]), ("cracked", ["cracked"]))
at(g, *right)
check("and then breaks", (pin["state"], g.players[1].score), (["smashed"], 2))
g = make("Barrel Hunt", pins=1, phones=["Ann"])
k, pin = next((k, b) for k, b in enumerate(g.players[0].hidden) if b["pin"])
here = pub.bay(pin["start"])
check("a pin can be turned round where it is", (g.do("Ann", "barrel", {"barrel": k, "n": here, "far": pin["far"]}), g.do("Ann", "barrel", {"barrel": k, "n": here, "far": not pin["far"]})), (False, True))
check("nobody is told of a pin before it is found", '"far"' not in public(g))

print("Woolly Jumpers")
square = [[-60, -60], [60, -60], [0, 80]]
flock = [{"id": 0, "kind": "white", "x": 0, "y": 0}, {"id": 1, "kind": "black", "x": 5, "y": 5}, {"id": 2, "kind": "white", "x": 150, "y": 0}]
check("what is inside counts", pub.penned(flock, square), (flock[:2], 4 * pub.times_for(square)))
check("either way round", pub.penned(flock, square[::-1])[1], pub.penned(flock, square)[1])
check("a shorter fence is worth more", [pub.times_for([[0, 0], [k, 0], [0, k]]) for k in (50, 100, 200)], [3, 2, 1])
check("the ram knocks it down", pub.penned(flock + [{"id": 3, "kind": "ram", "x": 1, "y": 1}], square)[1], 0)
ran = pub.frighten(flock, (0, -20))
check("sheep run away from a post", ran[0]["y"] > 0 and ran[2] == flock[2])
g = make("Woolly Jumpers", rounds=1)
g.sheep = [dict(s, x=s["x"] / 3, y=s["y"] / 3) for s in flock]
at(g, 0, 150), at(g, 130, -90)
g.sheep = flock[:2]
at(g, -130, -90)
check("penned", (g.moment["end"], g.players[0].score, g.moment["caught"]), ("pen", 4, [0, 1]))
check("and new ones come in", (len(g.sheep), sorted(s["kind"] for s in g.sheep), g.posts), (2, ["black", "white"], []))
at(g, 0, 150), at(g, 300, 0), at(g, -130, -90)
check("a post over the hedge leaves a gap", (g.moment["end"], g.over, g.winner.name), ("gap", True, "Ann"))

check("20 round to 3 is eleven numbers", pub.run_of(20, 3), [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3])
check("the short way round", (pub.run_of(1, 5), pub.run_of(3, 20)[1]), ([1, 20, 5], 19))
edge = [{"id": 0, "kind": "white", "x": 150, "y": 0}, {"id": 1, "kind": "white", "x": -150, "y": 0}, {"id": 2, "kind": "white", "x": 40, "y": 0}]
came = pub.herd(edge, 20, 3)
check("the sheepdog brings in the ones it passes", (math.hypot(came[0]["x"], came[0]["y"]) < 100, came[1:]), (True, edge[1:]))
check("and along with it", (came[0]["y"] < 0, pub.herd(edge, 3, 20)[1]["y"] > 0, pub.herd(edge, 10, 13)[0]["y"] > 0), (True, True, True))
g = make("Woolly Jumpers", rounds=2)
g.sheep = [dict(s) for s in edge]
whistle = lambda who, a, b: g.do(who, "herd", {"first": a, "last": b})
check("only whoever throws may call it", whistle("Bo", 20, 3), False)
check("not to the same number", whistle("Ann", 20, 20), False)
check("once a turn", (whistle("Ann", 20, 3), whistle("Ann", 20, 3), g.moment["came"]), (True, False, 1))
after = [dict(s) for s in g.sheep]
at(g, 0, -150)
herded = g.to_dict()["table"]
g.correct_dart(1, score_detail(0, -150), (0, -150))
check("a corrected dart leaves the dog's work alone", g.to_dict()["table"], herded)
g.undo()
check("and so does undo", (g.sheep, g.may_whistle()), (after, False))
at(g, 0, -150)
check("not after a dart", g.may_whistle(), False)
at(g, 5, -150), at(g, 0, -140)
check("the next player has a dog of their own", (g.current, g.may_whistle()), (1, True))
g = make("Woolly Jumpers", reach=6)
check("hard: six numbers", (whistle("Ann", 20, 10), whistle("Ann", 20, 6)), (False, True))
check("no dog", (make("Woolly Jumpers", reach=0).may_whistle(), make("Woolly Jumpers", reach=6).rules()["reach"]), (False, 6))

mud = [(0, 0, 30)]
check("a sheep in the mud stays put", pub.frighten(flock, (0, -20), mud)[0], flock[0])
check("also for the dog", pub.herd(edge, 20, 3, [(150, 0, 30)])[0], edge[0])
check("on snow they slide twice as far", round(pub.frighten(flock, (0, -20), slide=2)[0]["y"], 1), round(2 * ran[0]["y"], 1))
pond = (0, 40, 36)
check("sheep walk round the pond", math.dist(pub.dry(0, 30, pond), pond[:2]) >= 36)
g = make("Woolly Jumpers", land="pond")
check("ducks and a goose live there", [sum(s["kind"] == k for s in g.sheep) for k in ("duck", "goose")], [3, 1])
check("and no sheep in the water", all(math.dist((s["x"], s["y"]), g.pond[:2]) > g.pond[2] for s in g.sheep if s["kind"] not in pub.BIRDS))
goose = next(s for s in g.sheep if s["kind"] == "goose")
at(g, goose["x"], goose["y"])
check("the goose runs off with the post", (g.posts[0] == g.moment["stolen"]["to"], math.dist(g.posts[0], (goose["x"], goose["y"])) > 20), (True, True))

print("Hot Potato")
g = make("Hot Potato", ["Ann", "Bo", "Cy"])
g.fuse = 99
check("the fuse isn't sent out", "fuse" not in public(g))
dark = next(n for n in pub.SEGMENTS if n not in g.lit)
on(g, f"S{dark}")
check("still holding it", (g.moment["end"], g.current, g.warm), ("held", 0, 1))
on(g, f"S{g.lit[0]}")
check("a lit number passes it on and ends the turn", (g.moment["end"], g.current, len(g.turn), len(g.lit)), ("passed", 1, 0, 6))
g.players[0].score = 2
on(g, f"D{g.lit[0]}")
check("a double hurls it at whoever has the most lives", (g.moment["end"], g.current), ("lobbed", 2))
on(g, "Miss")
check("dropping it makes it hotter", g.warm, 5)
on(g, "Bull")
check("the bull cools it down", (g.moment["end"], g.warm, g.current), ("cooled", 2, 0))
dark = next(n for n in pub.SEGMENTS if n not in g.lit)
on(g, *[f"S{dark}"] * 3)
check("three darts and it's still yours", (g.current, len(g.turn)), (0, 0))
g.fuse = g.warm + 1
on(g, f"S{dark}")
check("bang", (g.moment["end"], g.players[0].score, g.current, g.warm), ("bang", 1, 1, 0))
for _ in range(9):
    if not g.over:
        g.fuse = 1
        on(g, "S20")
check("until one is left", (g.over, [p.state["out"] for p in g.players].count(False)), (True, 1))
check("two to five lives", [make("Hot Potato", burns=b).players[0].score for b in (2, 3, 5, 9)], [2, 3, 5, 3])

print("Splat the Rat")
g = make("Splat the Rat")
rat = lambda kind, place, way=1: {"id": place, "kind": kind, "at": place, "way": way}
g.rats, g.next_id = [rat("fat", 0), rat("thin", 0), rat("cat", 5)], 50
at(g, 0, 60)
check("near the bull only the fat one is hit", (g.players[0].score, g.moment["hits"]), (1, [{"id": 0, "kind": "fat", "at": 0}]))
g.rats = [rat("fat", 0), rat("thin", 0), rat("cat", 5), rat("thin", 10, -1)]
at(g, 0, 130)
check("further out both are", g.players[0].score, 5)
check("the others run on, and new ones come out", (sorted((q["kind"], q["at"]) for q in g.rats)[0], [q["at"] for q in g.rats if q["id"] == 10], len(g.rats)), (("cat", 6), [8], 4))
g.rats = [rat("fat", 0), rat("cat", 6)]
at(g, 0, 166)
check("a double counts twice, and three in a row three more", (g.moment["points"], g.moment["trick"], g.players[0].score), (5, True, 10))
g.rats = [rat("cat", 6)]
at(g, *pub.bed(pub.bay(6)))
check("nobody goes below nothing for the cat", (g.moment["end"], g.players[1].score), ("cat", 0))

print("Tug of War")
g = make("Tug of War", ["Ann", "Bo", "Cy"])
check("the Blues start ahead, because the Reds pull first", g.rope, 3)
g.lit, g.rope = [20, 1, 18], 0
on(g, "S20", "T1", "S5")
check("lit numbers pull", (g.rope, g.players[0].score, g.current), (-4, 4, 1))
check("whoever is ahead has less to hold on to", len(g.lit) > 6)
on(g, "Miss", "Miss", "Miss")
check("off the board is a step back", g.rope, -7)
check("the teams take turns, and so do their players", g.current, 2)
g.lit, g.rope = [20], 0
on(g, "S20", "S20", "S20")
check("three out of three is a heave", (g.moment["end"], g.rope), ("heave", -5))
check("the lonely one is up every other time", g.current, 1)
g.lit, g.rope = [20], 8
on(g, "T20")
check("splash", (g.over, g.winner, g.to_dict()["table"]["won_by"]), (True, None, 1))

print("Shove a Pint")
g = make("Shove a Pint", rounds=1)
g.mat_at = (0, 0)
at(g, 0, 0)
check("in the middle", (g.moment["end"], g.players[0].state["now"]), ("bang-on", 5))
at(g, 30, 0)
check("a pint next to another shoves it", (g.moment["end"], g.pints[0]["x"], g.players[0].state["now"]), ("shoved", -8.0, 8))
at(g, 300, 0)
g.pints[0].update(x=150, y=0)
at(g, 140, 0)
check("over the edge", (g.moment["end"], len(g.moment["off"]), g.players[0].state["now"]), ("crash", 1, 3))
at(g, 0, 60), at(g, 0, -300)
check("the score is counted when all have thrown", (g.over, g.moment["tally"], g.winner.name), (True, [3, 1], "Ann"))
a, b = make("Shove a Pint"), make("Shove a Pint", mat="coaster")
check("a coaster is smaller", a.to_dict()["table"]["rings"] > b.to_dict()["table"]["rings"])

print("all of them")
ODD = {"Crazy Golf": {"course": "mix"}, "The Cellar Job": {"place": "random"}, "Barrel Hunt": {"pins": 2}, "Woolly Jumpers": {"land": "random"}}
check("every setting is taken by a game, and has a default", {k for t in pub.TAKES.values() for k in t} - {"rounds", "cups"}, set(pub.OPTIONS))
check("which is one of its values", all(pub.DEFAULTS[k] in v for k, v in pub.OPTIONS.items()))
rng = random.Random(3)
random.seed(3)
for mode in pub.GAMES:
    fine, same, secret = True, True, True
    for seed in range(12):
        names = [{"name": "Ann"}, {"name": "Bo"}, {"name": "Cy"}, {"name": "Dee", "is_ai": True, "ai_level": "Semi Pro"}]
        phones = ["Ann", "Bo", "Cy"] if seed % 2 else []
        new = lambda: make(mode, names, seed=seed, phones=phones, rounds=2, **(ODD.get(mode, {}) if seed > 3 else {}))
        g = new()
        while not g.over:
            if getattr(g, "voting", False):
                for i in (0, 1, 2):
                    g.do(names[i]["name"], "vote", (i + 1) % 3)
                continue
            ai.execute_ai_throw(g, 40)
            fine &= g.dart_seq < 1500 and bool(g.message) and len(g.to_dict()["players"]) == 4
            json.dumps(g.to_dict())
        # The same darts give the same game, also through a misread and its correction.
        darts = [(t["hit"], t["position"]) for t in g.throws[:g.dart_seq]][:40]
        right, wrong = new(), new()
        k = rng.randrange(max(0, len(darts) - 4), len(darts))
        for i, (hit, pos) in enumerate(darts):
            right.record_hit(hit, pos)
            wrong.record_hit(*((score_detail(9, 60), (9, 60)) if i == k else (hit, pos)))
        shape = lambda g: [s["visit_no"] for s in g._undo_stack]
        comparable = shape(right) == shape(wrong)
        wrong.correct_dart(k + 1, *darts[k])
        if comparable and right.dart_seq == wrong.dart_seq and right.dart_seq == len(darts):
            a, b = right.to_dict(), wrong.to_dict()
            same &= all(a[x] == b[x] for x in ("table", "players", "message", "current", "over"))
        g.undo()
        fine &= not g.over
    check(f"{mode}: computer players finish it, and undo reopens it", fine)
    check(f"{mode}: corrected equals read right first time", same)
throws.THROWS_DIR = Path("/nonexistent")
throws._saved["text"] = None
throws.save(g)
check("their darts aren't saved", throws._saved["text"], None)
check("spelling doesn't matter", games.create_game("  crazy golf ", ["Ann"]).mode, "Crazy Golf")

print("all good" if not failed else f"{failed} failed")
sys.exit(bool(failed))
