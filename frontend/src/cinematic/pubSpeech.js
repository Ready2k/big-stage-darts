// What the caller says in the party games (src/pub/). No names or numbers, so
// every line is recorded: run scripts/make_caller_pack.py after changing one.
import { clockwise } from '../pub/geometry.js'

const call = (text, delivery = 'plain') => ({ text, delivery })
const mate = (text, delivery = 'excited') => ({ text, delivery, who: 'mate' })

export const PUB = {
  ace: call('Hole in one!', 'roar'), eagle: call('An eagle!', 'big'), birdie: call('Birdie!', 'lift'), par: call('That’s par.'), cup: call('In the cup, at last.'),
  mat: call('On the beer mat. That’s a tap-in.'), dog: mate('Oh no. You’ve woken the dog!'), beer: mate('Straight into somebody’s pint!'),
  offTable: mate('Off the table!'), sixth: call('Pick it up. That’s six.', 'low'), nextHole: call('On to the next hole.'), playOff: call('All square! We play that one again.', 'big'),
  dogMoved: mate('Somebody has moved the dog!'),
  hot: call('Hot!', 'lift'), warm: call('Warm.'), cold: call('Cold.', 'low'), clockwise: call('Turn it clockwise.'), anticlockwise: call('Turn it anticlockwise.'),
  click: call('Click! That’s the number.', 'lift'), safe: call('The safe swings open!', 'roar'), clang: mate('Keep it down! You’ll wake him up.', 'tense'),
  hush: mate('Lovely. Back to sleep with him.', 'warm'), stirring: mate('Careful now. He’s stirring.', 'tense'),
  woken: call('Who’s down there?', 'big'), vote: mate('So, who was it? Vote on your phones.', 'tense'), caught: call('Got them! The crew wins!', 'big'), away: call('And the inside man gets away with it!', 'big'),
  smashed: call('Beer everywhere!', 'lift'), cracked: call('Knock, knock. That one sounds full!'), patched: call('All patched up.'), own: mate('That’s your own barrel!'),
  drip: call('Listen. Something’s dripping next door.', 'low'), dry: call('Empty.', 'low'), bull: call('Bull! Roll a barrel away.', 'lift'), out: call('That’s the last of their beer!', 'big'),
  rats: mate('Off the board. The rats are laughing.'),
  hedge: mate('Over the hedge!'), gap: call('There’s a gap in the fence.', 'low'), tight: call('A tight pen! Three times the points!', 'big'), snug: call('A snug pen. Double points!', 'lift'),
  pen: call('In the pen!', 'lift'), empty: mate('A lovely fence. Shame about the sheep.', 'warm'), ram: mate('Not the ram! There goes the fence.'), lastRound: call('Last round!', 'lift'),
  chase: mate('And he’s off with your ball!'), comeBy: call('Come by!', 'lift'), awayToMe: call('Away to me!', 'lift'), ignored: mate('The sheep couldn’t care less.', 'warm'),
  oi: call('Oi! Come back here!', 'big'), trophy: mate('He’s off with the trophy!'), barrels: mate('Mind your backs!'), loose: mate('They’re out! The sheep are out!'),
  won: call('And that’s the game!', 'big'),
}
export const pubLines = () => Object.values(PUB)

// The lines for what has just happened, most important first; only the first two are said.
export function pubCalls(game) {
  const m = game.moment, t = game.table, lines = []
  const say = (id) => PUB[id] && lines.push(PUB[id])
  switch (game.mode) {
    case 'Crazy Golf':
      if (m.done && !m.holed) say('sixth')
      else if (m.end === 'in') say(m.strokes === 1 ? 'ace' : m.under <= -2 ? 'eagle' : m.under === -1 ? 'birdie' : m.under === 0 ? 'par' : 'cup')
      else say({ mat: 'mat', dog: 'dog', beer: 'beer', miss: 'offTable', 'dog-moved': 'dogMoved' }[m.end])
      if (m.end === 'dog') say('chase')
      if (m.hole_over && !game.over) say(t.play_off ? 'playOff' : 'nextHole')
      break
    case 'The Cellar Job':
      if (m.end === 'verdict') say(t.won_by === 'crew' ? 'caught' : 'away')
      else say(['open', 'safe'].includes(m.end) ? 'click' : m.end)      // the door opens in the last scene
      if (m.turn) say(m.turn > 0 ? 'clockwise' : 'anticlockwise')
      if (m.end === 'woken' && t.voting) say('vote')
      else if (!t.outcome && t.noise / t.wakes > 0.7 && m.end !== 'hush' && m.end !== 'clang') say('stirring')
      break
    case 'Barrel Hunt':
      say(m.end === 'miss' ? 'rats' : m.end)
      if (m.out?.length && !game.over) say('out')
      break
    case 'Woolly Jumpers':
      say({ gone: 'hedge', gap: 'gap', ram: 'ram', empty: 'empty', herded: m.came ? null : 'ignored', pen: { 3: 'tight', 2: 'snug', 1: 'pen' }[m.times] }[m.end])
      if (m.end !== 'herded' && !game.over && game.round === t.rounds && game.current === 0 && !game.turn.length) say('lastRound')
      break
    default:
  }
  if (game.winner) say('won')
  return lines.slice(0, 2)
}

// What the shepherd shouts as the dog sets off: those are the real words for it.
export const whistleCall = (moment) => (clockwise(moment.run) ? PUB.comeBy : PUB.awayToMe)

// The words of the last scene (pub/Ending.jsx), as each step of it comes.
export const endingCall = (kind, n) => (kind === 'safe' ? n === 6 && PUB.safe
  : n === 1 && { landlord: PUB.oi, dog: PUB.trophy, barrels: PUB.barrels, sheep: PUB.loose }[kind]) || null

// How the crowd takes it: [mood, sound, level] as arena.js and hall.js name them.
export function pubMood(game) {
  const m = game.moment
  if (game.over) return m.end === 'woken' || game.table.won_by === 'inside' ? ['head', 'aww', 0.8] : ['cheer', 'roar', 0.9]
  return {
    in: m.under < 0 ? ['cheer', 'cheer', 0.8] : ['clap', 'applause', 0.5], mat: ['clap', 'applause', 0.35], dog: ['head', 'aww', 0.7], beer: ['head', 'ooh', 0.6],
    open: ['cheer', 'cheer', 0.5], hot: ['clap', 'ooh', 0.4], woken: ['head', 'aww', 0.8], smashed: ['cheer', 'cheer', 0.5], cracked: ['clap', 'ooh', 0.4],
    herded: m.came ? ['clap', 'applause', 0.45] : null, pen: m.points >= 6 ? ['cheer', 'roar', 0.7] : ['cheer', 'cheer', 0.5], ram: ['head', 'aww', 0.7], empty: ['head', 'ooh', 0.4],
  }[m.end] ?? null
}
