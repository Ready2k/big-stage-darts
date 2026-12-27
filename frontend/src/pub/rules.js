// The party games in words, and what each setting is called. Pure: phones use it too.

export const PUB_GAMES = ['Crazy Golf', 'The Cellar Job', 'Barrel Hunt', 'Woolly Jumpers']
export const isPub = (mode) => PUB_GAMES.includes(mode)

export const HOLES = [[3, '3'], [6, '6'], [9, '9']]
export const CUPS = [['bucket', 'Bucket'], ['pint', 'Pint pot'], ['thimble', 'Shot glass']]
export const SLEEPERS = [['heavy', 'Heavy sleeper'], ['snoring', 'Snoring'], ['light', 'Light sleeper']]

export const DOGS = [[11, 'Easy'], [6, 'Hard'], [0, 'No dog']]     // numbers the sheepdog can run past

export const PITCH = {
  'Crazy Golf': 'The ball rolls from where it lies to wherever your dart lands. Fewest strokes wins.',
  'The Cellar Job': 'Crack the landlord’s safe together, without waking him. With three or more phones, one of you may be working for him.',
  'Barrel Hunt': 'Everyone’s beer is hidden behind the numbers. Smash theirs, and be the last one with any left.',
  'Woolly Jumpers': 'Your three darts are three fence posts. Every sheep inside the fence scores.',
}

export const HOW_TO = {
  'Crazy Golf': ['The ball rolls in a straight line from where it lies to your dart, and bounces off the bar.', 'Roll over the cup and it drops in, unless you hit it far too hard. Stop on the beer mat and you tap in, for one more stroke.',
    'Beer and darts off the board cost a stroke. Wake the dog, and it runs off with your ball, drops it on the tee and lies down somewhere else.', 'Six strokes a hole at most. The bigger your cup, the easier it is.'],
  'The Cellar Job': ['The board is the dial of a safe. Four different numbers open it, one after the other.', 'Each dart tells you: hot is within two numbers, warm three to five, cold further away. A double or treble also says which way to turn.',
    'Every dart makes noise, and one off the board makes three times as much. The bull lulls the landlord back to sleep.', 'Open the safe and the crew wins.'],
  'Barrel Hunt': ['Each number is a bay of the cellar. A single cracks a barrel, a second hit smashes it. A double or treble smashes it at once.', 'If nothing is there, listen: dripping means there is beer in the next bay.',
    'Your own number mends your leak, but shows everyone where it is.', 'Hit the bull to roll one of your barrels somewhere else.'],
  'Woolly Jumpers': ['Sheep run away from your first two posts, so a dart can also push them where you want them.', 'The third dart closes the fence. What is inside scores: white 1, black 3.',
    'A short fence is worth more: twice the points for a snug pen, three times for a tight one.', 'Don’t fence in the ram. A dart off the board leaves a gap.'],
}
// The rules of the game that is on: the sheepdog has settings of its own.
export function howTo(game) {
  const lines = HOW_TO[game.mode], reach = game.table?.reach
  if (!reach) return lines
  return [...lines.slice(0, 2), `Too many sheep at the edge? Call the sheepdog before your first dart, once a turn. Pick two numbers, and it runs round the edge from one to the other and drives the sheep in. It runs past ${reach} numbers at most${reach === 11 ? ', like 20 round to 3' : ''}.`, ...lines.slice(2)]
}
export const WITH_PHONES = {
  'Crazy Golf': 'While you wait, you can move the dog from your phone, once a hole.',
  'The Cellar Job': 'Your phone has a secret tip. Keep it to yourself, or share it and see who believes you.',
  'Barrel Hunt': 'Hide your barrels on your phone now, before the first dart.',
}
export const INSIDE_MAN = 'One of you works for the landlord. If he wakes up, you vote on who it was. It’s drawn again every game, so it can be anybody.'

export const holeText = (t) => `Hole ${Math.min(t.hole_no + 1, t.holes)}${t.play_off ? ' again' : ''}: ${t.hole.name}`

// What The Cellar Job comes to, as [headline, why], or null in other games.
export function cellarVerdict(game) {
  if (game.mode !== 'The Cellar Job' || !game.table.won_by) return null
  const t = game.table, name = (i) => game.players[i]?.name
  if (t.outcome === 'open') return ['The safe is open!', t.bent == null ? 'The whole crew shares the takings.' : `${name(t.bent)} was the inside man, and goes home with nothing.`]
  if (t.won_by === 'crew') return [`${name(t.bent)} was the inside man!`, 'The landlord woke up, but the crew named the right one, so the crew wins.']
  if (t.won_by === 'inside') return [`${name(t.bent)} gets away with it!`, t.named == null ? 'The inside man wins. The crew couldn’t agree who it was.' : `The inside man wins. The crew blamed ${name(t.named)}.`]
  return ['The landlord wins', `He woke up with ${t.found} of the ${t.length} numbers found.`]
}
// Who has something to celebrate.
export const pubWinners = (game) => game.players.filter((p, i) => (game.mode !== 'The Cellar Job' ? p.name === game.winner
  : { crew: i !== game.table.bent, inside: i === game.table.bent }[game.table.won_by] ?? false))

const BARRELS = { 1: 'Firkin', 2: 'Keg', 3: 'Hogshead' }
export const barrelName = (b) => `${BARRELS[b.size]}, ${b.size} ${b.size === 1 ? 'number' : 'numbers'}`
