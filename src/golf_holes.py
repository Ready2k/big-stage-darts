"""The holes of Crazy Golf (pub_games.GolfGame), in mm from the bull.

Bars are (x1, y1, x2, y2). `beer` is whatever swallows the ball there: a pint, a
rock pool or slime, as (x, y, radius). `sand` stops the ball. `pipes` are two
mouths, (x1, y1, x2, y2): a ball that rolls into one comes out of the other. After
changing a hole run tests/test_pub_games.py, which fires balls at every bar and
checks that a computer player gets round in about the par.
"""

PUB = [
    {"name": "The Front Door", "par": 2, "tee": (0, -140), "cup": (0, 95), "walls": [(-85, 0, -30, 0), (30, 0, 85, 0)], "beer": [], "dog": (75, 95)},
    {"name": "Mind the Pint", "par": 3, "tee": (-120, -70), "cup": (105, 70), "walls": [(20, 150, 20, 70)], "beer": [(0, 0, 36)], "dog": (40, -100)},
    {"name": "Round the Bar", "par": 3, "tee": (-110, 80), "cup": (110, 80), "walls": [(0, 165, 0, 45)], "beer": [(-70, -70, 28)], "dog": (45, -45)},
    {"name": "The Snug", "par": 2, "tee": (120, -90), "cup": (-70, 60), "walls": [(-130, 5, -45, 5)], "beer": [(40, 75, 28)], "dog": (-60, -60)},
    {"name": "Two Bar Stools", "par": 2, "tee": (0, 145), "cup": (0, -105), "walls": [(-95, 20, -28, 20), (28, 20, 95, 20)], "beer": [(-90, -80, 26), (90, -80, 26)], "dog": (75, -20)},
    {"name": "Past the Jukebox", "par": 3, "tee": (-130, -60), "cup": (90, -90), "walls": [(-20, -165, -20, -40)], "beer": [(70, 30, 30)], "dog": (20, 60)},
    {"name": "The Fruit Machine", "par": 3, "tee": (100, 110), "cup": (-105, -80), "walls": [(-60, 60, 40, -40)], "beer": [(-110, 60, 26)], "dog": (40, -110)},
    {"name": "The Long Corridor", "par": 4, "tee": (-60, -145), "cup": (60, 125), "walls": [(-25, -165, -25, -20), (25, 20, 25, 165)], "beer": [], "dog": (100, -80)},
    {"name": "Last Orders", "par": 3, "tee": (0, -150), "cup": (0, 0), "walls": [(-45, -45, 45, -45), (-45, -45, -45, 45)], "beer": [(95, 95, 30)], "dog": (110, 20)},
]
SEASIDE = [
    {"name": "Bucket and Spade", "par": 2, "tee": (0, -145), "cup": (0, 95), "sand": [(0, -10, 30)], "beer": [(-80, 40, 28), (80, 40, 28)], "dog": (90, -60)},
    {"name": "Under the Pier", "par": 3, "tee": (-130, -50), "cup": (115, 55), "walls": [(-40, -70, -40, 50), (40, -30, 40, 110)], "dog": (100, -90)},
    {"name": "The Rock Pools", "par": 2, "tee": (130, 60), "cup": (-110, -40), "beer": [(20, 50, 30), (0, -55, 30)], "sand": [(-50, 40, 24)], "dog": (-60, 110)},
    {"name": "The Ice Cream Van", "par": 3, "tee": (-90, 110), "cup": (90, -100), "walls": [(-40, 0, 55, 0)], "sand": [(85, 50, 28)], "dog": (-80, -90)},
    {"name": "High Tide", "par": 3, "tee": (0, -150), "cup": (-60, 110), "beer": [(-10, 0, 40)], "walls": [(50, 60, 120, 60)], "dog": (90, -70)},
    {"name": "The Breakwater", "par": 3, "tee": (120, -90), "cup": (110, 90), "walls": [(60, 0, 165, 0)], "sand": [(20, 80, 26)], "dog": (-70, -40)},
    {"name": "Donkey Ride", "par": 3, "tee": (-140, 0), "cup": (125, 0), "walls": [(-60, -45, -60, 45)], "beer": [(40, 0, 26)], "sand": [(0, -90, 26)], "dog": (20, 100)},
    {"name": "The Sandcastle", "par": 3, "tee": (-60, -140), "cup": (0, 20), "walls": [(-45, 65, 45, 65), (45, 65, 45, -20)], "sand": [(-30, -55, 22)], "dog": (110, -40)},
    {"name": "The Lighthouse", "par": 3, "tee": (100, -115), "cup": (-95, 105), "walls": [(-60, 20, 20, -60)], "beer": [(70, 60, 26)], "sand": [(-10, 80, 24)], "dog": (-90, -80)},
]
HAUNTED = [
    {"name": "The Creaking Gate", "par": 2, "tee": (0, -145), "cup": (0, 110), "walls": [(-100, 10, 100, 10)], "pipes": [(-60, -50, 0, 45)], "dog": (90, -70)},
    {"name": "The Back Stairs", "par": 3, "tee": (-130, -60), "cup": (115, 70), "walls": [(-10, -165, -10, 40)], "pipes": [(-70, -120, 60, 110)], "beer": [(65, -20, 26)], "dog": (-60, 90)},
    {"name": "The Hall of Mirrors", "par": 3, "tee": (-100, -100), "cup": (95, 95), "walls": [(-55, 55, 55, -55)], "pipes": [(-115, 30, 20, 115)], "dog": (105, -80)},
    {"name": "The Crypt", "par": 3, "tee": (130, 50), "cup": (-90, -90), "walls": [(-30, -165, -30, -35), (-30, -35, -80, -35)], "pipes": [(60, -60, -130, 20)], "dog": (0, 90)},
    {"name": "Slime Time", "par": 2, "tee": (0, 150), "cup": (0, -115), "beer": [(0, 20, 36), (-85, -40, 24), (85, -40, 24)], "pipes": [(85, 80, -55, -140)], "dog": (-90, 50)},
    {"name": "The Library", "par": 4, "tee": (-135, 30), "cup": (128, 30), "walls": [(-60, -10, -60, 145), (60, -145, 60, 0)], "pipes": [(-95, -75, 60, 95)], "dog": (0, -40)},
    {"name": "The Skeleton Key", "par": 3, "tee": (60, -145), "cup": (-60, 115), "walls": [(-70, 0, 70, 0)], "pipes": [(-60, -70, 80, 60)], "beer": [(20, 90, 22)], "dog": (110, -60)},
    {"name": "The Organ", "par": 4, "tee": (-120, 90), "cup": (110, -90), "walls": [(-45, 0, -45, 165), (45, -165, 45, -20)], "beer": [(-20, -110, 24)], "dog": (10, 100)},
    {"name": "The Attic", "par": 3, "tee": (0, -150), "cup": (0, 0), "walls": [(-50, -45, 50, -45), (50, -45, 50, 45)], "pipes": [(115, -30, -70, 105)], "dog": (110, 90)},
]


def _whole(hole, theme):
    return {"walls": [], "beer": [], "sand": [], "pipes": [], **hole, "theme": theme}


COURSES = {theme: [_whole(h, theme) for h in holes] for theme, holes in (("pub", PUB), ("seaside", SEASIDE), ("haunted", HAUNTED))}


def mirrored(hole):
    """The same hole with left and right swapped."""
    turn = {"walls": 2, "pipes": 2, "beer": 1, "sand": 1}
    flip = {k: [tuple(-v if i % 2 == 0 and i // 2 < n else v for i, v in enumerate(q)) for q in hole[k]] for k, n in turn.items()}
    return {**hole, **flip, **{k: (-hole[k][0], hole[k][1]) for k in ("tee", "cup", "dog")}}


def lay_out(course, rounds, r):
    """The holes of one game: `rounds` of a course, or of all of them mixed. `r`
    is a random.Random. Without a course it is the pub's, in order."""
    if course in COURSES:
        return r.sample(COURSES[course], rounds)
    if course == "mix":
        return [mirrored(h) if r.random() < 0.5 else h for h in r.sample([h for c in COURSES.values() for h in c], rounds)]
    return COURSES["pub"][:rounds]
