// The party games in words, and what each setting is called. Pure: phones use it too.

export const PUB_GAMES = ['Crazy Golf', 'The Cellar Job', 'Barrel Hunt', 'Woolly Jumpers', 'Hot Potato', 'Splat the Rat', 'Tug of War', 'Shove a Pint']
export const isPub = (mode) => PUB_GAMES.includes(mode)
export const NEEDS_TWO = ['Barrel Hunt', 'Hot Potato', 'Tug of War']

export const CUPS = [['bucket', 'Bucket'], ['pint', 'Pint pot'], ['thimble', 'Shot glass']]
const numbers = (list) => list.map((n) => [n, String(n)])

// What can be chosen for each game, as [setting, label, options, what a screen reader
// calls it]. `rounds` is asked elsewhere. The server's list is OPTIONS in pub_games.py.
export const SETTINGS = {
  'Crazy Golf': [
    ['course', 'Course', [['mix', 'A bit of everything'], ['pub', 'The pub'], ['seaside', 'The seaside'], ['haunted', 'The haunted house']]],
    ['holes', 'Holes', numbers([3, 6, 9])]],
  'The Cellar Job': [
    ['place', 'Where', [['random', 'Surprise us'], ['cellar', 'The landlord’s cellar'], ['ship', 'The pirate ship'], ['tomb', 'The mummy’s tomb'], ['cave', 'The dragon’s cave']]],
    ['sleeper', 'Sleeps', [['heavy', 'Deeply'], ['snoring', 'Snoring'], ['light', 'Lightly']], 'How deeply they sleep']],
  'Barrel Hunt': [
    ['stock', 'Beer', [['few', 'A few'], ['normal', 'Normal'], ['many', 'Lots']], 'How much beer everyone hides'],
    ['pins', 'Little ones', [[0, 'None'], [1, 'One each'], [2, 'Two each']], 'Little barrels that need an exact hit']],
  'Woolly Jumpers': [
    ['land', 'Field', [['random', 'Surprise us'], ['meadow', 'The meadow'], ['bog', 'The muddy bog'], ['pond', 'The duck pond'], ['snow', 'The snow']]],
    ['reach', 'Sheepdog', [[11, 'Easy'], [6, 'Hard'], [0, 'No dog']]]],
  'Hot Potato': [['burns', 'Lives', numbers([2, 3, 5])]],
  'Splat the Rat': [],
  'Tug of War': [['rope', 'Rope', [['short', 'Short'], ['normal', 'Normal'], ['long', 'Long']]]],
  'Shove a Pint': [['mat', 'Beer mat', [['tray', 'Big'], ['mat', 'Normal'], ['coaster', 'Tiny']]]],
}
// What a new player finds chosen.
export const START_WITH = { course: 'mix', holes: 9, place: 'random', sleeper: 'snoring', inside: true, stock: 'normal', pins: 1, land: 'random', reach: 11, burns: 3, rope: 'normal', mat: 'mat' }
export const roundsOf = (mode) => ({ 'Woolly Jumpers': [5, 8, 10], 'Splat the Rat': [5, 8, 10], 'Shove a Pint': [3, 5, 7] })[mode]

// The places of The Cellar Job: who sleeps there, on what, and what is different.
export const PLACES = {
  cellar: { who: 'landlord', vault: 'safe', shout: '“Oi! Come back here!”', open: 'The safe is open!' },
  ship: { who: 'captain', vault: 'treasure chest', shout: '“Walk the plank, ye thieves!”', open: 'The chest is open!',
    twist: 'A parrot sits on one of the numbers. Hit that one and it squawks: three more lots of noise, and it flies somewhere else.' },
  tomb: { who: 'mummy', vault: 'burial chamber', shout: '“Uuuurgh! My gold!”', open: 'The chamber is open!',
    twist: 'The sand keeps blowing. Only the last four clues can still be read, so remember the others.' },
  cave: { who: 'dragon', vault: 'golden gate', shout: '“Come here, little snacks!”', open: 'The gate is open!',
    twist: 'Tiptoe! Singles make two lots of noise in here, but doubles and trebles make none.' },
}
export const placeOf = (game) => PLACES[game?.table?.place] ?? PLACES.cellar

export const PITCH = {
  'Crazy Golf': 'The ball rolls from where it lies to wherever your dart lands. Fewest strokes wins.',
  'The Cellar Job': 'Crack the safe together without waking whoever sleeps there. One of you may be on their side.',
  'Barrel Hunt': 'Everyone’s beer is hidden behind the numbers. Smash theirs, and be the last one with any left.',
  'Woolly Jumpers': 'Your three darts are three fence posts. Every sheep inside the fence scores.',
  'Hot Potato': 'Hit a lit number to pass the potato on, before it goes bang in your hands.',
  'Splat the Rat': 'Rats run round the board, and move on after every dart. Splat them where they are.',
  'Tug of War': 'Two teams and one rope. Hit the lit numbers and pull the others into the mud.',
  'Shove a Pint': 'Every dart slides a pint along the bar. Get yours on the mat, and shove theirs off it.',
}

export const HOW_TO = {
  'Crazy Golf': ['The ball rolls in a straight line from where it lies to your dart, and bounces off the bar.', 'Roll over the cup and it drops in, unless you hit it far too hard. Stop on the beer mat and you tap in, for one more stroke.',
    'Beer and darts off the board cost a stroke. Wake the dog, and it runs off with your ball, drops it on the tee and lies down somewhere else.', 'Whoever isn’t throwing can move the sleeping dog, once a hole: click it, then a new place.', 'Six strokes a hole at most. The bigger your cup, the easier it is.'],
  'The Cellar Job': ['The board is the dial of a safe. Four different numbers open it, one after the other.', 'Each dart tells you: hot is within two numbers, warm three to five, cold further away. A double or treble also says which way to turn.',
    'Every dart makes noise, and one off the board makes three times as much. The bull lulls the landlord back to sleep.', 'Open the safe and the crew wins.'],
  'Barrel Hunt': ['Each number is a bay of the cellar. A single cracks a barrel, a second hit smashes it. A double or treble smashes it at once.', 'If nothing is there, listen: dripping means there is beer in the next bay.',
    'Your own number mends your leak, but shows everyone where it is.', 'Hit the bull to roll one of your barrels somewhere else.'],
  'Woolly Jumpers': ['Sheep run away from your first two posts, so a dart can also push them where you want them.', 'The third dart closes the fence. What is inside scores: white 1, black 3.',
    'A short fence is worth more: twice the points for a snug pen, three times for a tight one.', 'Don’t fence in the ram. A dart off the board leaves a gap.'],
  'Hot Potato': ['Whoever holds the potato throws. Hit a lit number and it goes to the next player. Three darts without one, and it’s still yours.', 'A lit double or treble hurls it at whoever has the most lives.',
    'It lasts 6 to 16 darts, and nobody knows how many. A bull cools it down and passes it on. Off the board makes it hotter.', 'When it goes bang in your hands you lose a life. The last one with any left wins.'],
  'Splat the Rat': ['A fat rat is 1 point, anywhere on its number. A thin one is 3, but keeps to the outside: the treble ring and beyond.', 'Doubles and trebles count twice. After every dart the rats run on, the way their arrows point.',
    'Sometimes the king looks out of the bull: 5 points.', 'Three darts, three splats: 3 more. Hit the cat and you lose 3.'],
  'Tug of War': ['The first player is with the Reds, the second with the Blues, and so on. The Reds pull first, so the Blues start three steps ahead.', 'A lit number pulls the rope a step, a double two, a treble three. The bull is worth two, or four in the middle.',
    'Three out of three is a heave: two more steps. Off the board, your team slips back one.', 'The team that is winning has fewer numbers lit. After four rounds, the mud comes closer.'],
  'Shove a Pint': ['Your pint stops where your dart lands. Any pint close to it, yours too, is shoved away.', 'Shove one over the edge of the bar and it’s gone.',
    'When everybody has thrown, pints on the mat score: 5 in the middle, then 3, then 1.', 'The next round has the mat somewhere else, and somebody else starts.'],
}
const LAND = {
  bog: 'Sheep in the mud are stuck: neither a post nor the dog moves them.',
  pond: 'Sheep walk round the pond. A duck in your pen is worth 2.',
  snow: 'It’s slippery: sheep run twice as far from a post.',
}
const GOOSE = 'Mind the goose. A post right beside it, and off it goes with it. Catch the goose itself and it’s worth 5.'
// The rules of the game that is on, with what is different about this one.
export function howTo(game) {
  const lines = HOW_TO[game.mode], t = game.table ?? {}
  if (game.mode === 'The Cellar Job') {
    const { who, twist, vault } = placeOf(game)
    return [...(twist ? [twist] : []), ...lines.map((l) => l.replaceAll('landlord', who).replace('a safe', `a ${vault}`))]
  }
  if (game.mode === 'Crazy Golf' && t.course) return [...lines, 'Sand stops the ball. A secret passage brings it out somewhere else. And if it meets the goose, that flies off with it and drops it who knows where.']
  if (game.mode === 'Barrel Hunt' && game.rules?.pins) return [...lines, 'Little barrels stand at the front or the back of their number, and only a dart on that side of the treble ring hits them. On the other side you hear a clink.']
  if (game.mode !== 'Woolly Jumpers') return lines
  const { reach, land } = t
  return [...lines.slice(0, 2), ...(LAND[land] ? [LAND[land]] : []), ...(['bog', 'pond'].includes(land) ? [GOOSE] : []),
    ...(reach ? [`Too many sheep at the edge? Call the sheepdog before your first dart, once a turn. Pick two numbers, and it runs round the edge from one to the other and drives the sheep in. It runs past ${reach} numbers at most${reach === 11 ? ', like 20 round to 3' : ''}.`] : []), ...lines.slice(2)]
}
export const WITH_PHONES = {
  'Crazy Golf': 'While you wait, tap the course on your phone to move the dog.',
  'The Cellar Job': 'Your phone has a secret tip. Keep it to yourself, or share it and see who believes you.',
  'Barrel Hunt': 'Hide your barrels on your phone now, before the first dart.',
}
export const insideMan = (game) => `One of you works for the ${placeOf(game).who}, who wakes up if there’s too much noise. Then you vote on who it was. It’s drawn again every game, so it can be anybody.`

export const holeText = (t) => `Hole ${Math.min(t.hole_no + 1, t.holes)}${t.play_off ? ' again' : ''}: ${t.hole.name}`

// What The Cellar Job or Tug of War comes to, as [headline, why], or null in other games.
export function verdictOf(game) {
  if (game.mode === 'Tug of War' && game.over) return [`The ${game.table.teams[game.table.won_by]} win!`, `The ${game.table.teams[1 - game.table.won_by]} are up to their necks in mud.`]
  if (game.mode !== 'The Cellar Job' || !game.table.won_by) return null
  const t = game.table, name = (i) => game.players[i]?.name, { who, open } = placeOf(game)
  if (t.outcome === 'open') return [open, t.bent == null ? 'The whole crew shares the takings.' : `${name(t.bent)} was the inside man, and goes home with nothing.`]
  if (t.won_by === 'crew') return [`${name(t.bent)} was the inside man!`, `The ${who} woke up, but the crew named the right one, so the crew wins.`]
  if (t.won_by === 'inside') return [`${name(t.bent)} gets away with it!`, t.named == null ? 'The inside man wins. The crew couldn’t agree who it was.' : `The inside man wins. The crew blamed ${name(t.named)}.`]
  return [`The ${who} wins`, `Woken up with ${t.found} of the ${t.length} numbers found.`]
}
// Who has something to celebrate.
export const pubWinners = (game) => game.players.filter((p, i) => (game.mode === 'Tug of War' ? p.state.team === game.table.won_by : game.mode !== 'The Cellar Job' ? p.name === game.winner
  : { crew: i !== game.table.bent, inside: i === game.table.bent }[game.table.won_by] ?? false))

const BARRELS = { 1: 'Firkin', 2: 'Keg', 3: 'Hogshead' }
export const barrelName = (b) => b.pin ? 'Little one' : `${BARRELS[b.size]}, ${b.size} ${b.size === 1 ? 'number' : 'numbers'}`
