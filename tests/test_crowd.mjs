// How the crowd takes each dart in broadcast view, and that every arena, entrance
// and tune the pickers offer exists. Run from the repo root: node tests/test_crowd.mjs
import { existsSync, readFileSync } from 'node:fs'
import { crowdReaction, onMatchDart } from '../frontend/src/cinematic/crowdMood.js'
import { FRAME, BOARD, reelBoard, viewOf } from '../frontend/src/cinematic/reelView.js'
import { ROOMS } from '../frontend/src/cinematic/rooms.js'
import { TUNES } from '../frontend/src/cinematic/tunes.js'
import { VENUES, venueOf } from '../frontend/src/config/venues.js'
import { TUNE_NAMES, WALK_ONS, WALK_ON_FROM, walkOnOf, walkOnsFrom } from '../frontend/src/config/walkons.js'
import { bullText, howItEnded, limitSoon, reactionTo, settleOptions, rematchPayload } from '../frontend/src/gameInfo.js'

let failed = 0
const check = (name, ok) => { console.log(`  ${ok ? 'OK  ' : 'FAIL'}  ${name}`); if (!ok) failed++ }

const D = (points, label = `Single ${points}`) => ({ points, label })
const game = (seq, more = {}) => ({
  mode: 'X01', dart_seq: seq, current: 0, turn: [], display_turn: [], double_out: true, message: '', legs_to_win: 2, sets_to_win: 1,
  players: [{ name: 'Sam', score: 301, double_out: true, legs: 0, sets: 0 }, { name: 'Alex', score: 301, double_out: true, legs: 0, sets: 0 }], ...more,
})
const visit = (darts, more) => crowdReaction(game(3), game(4, { display_turn: darts, current: 1, last_thrower: 0, ...more }))
const T20 = D(60, 'Triple 20')

check('nothing new, no reaction', crowdReaction(game(3), game(3)) === null && crowdReaction(null, game(1)) === null)
check('an undo is not a dart', crowdReaction(game(4), game(3, { display_turn: [T20] })) === null)
check('a 180 brings the house down', visit([T20, T20, T20])?.sound === 'roar')
check('a ton gets a cheer', visit([T20, D(20), D(20)])?.sound === 'cheer')
check('26 does not', visit([D(20), D(5), D(1)]) === null)
check('a bust gets an aww', visit([T20], { message: 'BUST!' })?.sound === 'aww')
check('a leg gets a roar', visit([D(40, 'Double 20')], { message: 'Sam wins the leg!' })?.sound === 'roar')
check('a draw gets a hand', visit([D(20)], { message: 'The game is a draw', over: true, drawn: true })?.sound === 'applause'
  && visit([D(20)], { message: 'BUST. The leg is a draw' })?.sound === 'applause')
check('the last visits are announced', [4, 3, 1, null].map((n) => limitSoon({ visits_left: n, darts_limit: 60 })).join('|')
  === '|3 visits left before the 60-dart limit|Last visit before the 60-dart limit|')
{
  const asking = game(4, { asking: { lowest: null }, display_turn: [T20, T20, T20], last_thrower: 0 })
  const more = { ...asking, asking: null, choices: 1, message: '9 more darts each' }
  const bull = { ...more, message: 'Nearest the bull wins', bull: { order: [0, 1], darts: [] } }
  check('answering doesn’t cheer the last visit again', crowdReaction(asking, more)?.sound === 'cheer' && reactionTo(asking, more) === null)
  check('the lowest score is only offered when there is one', settleOptions(asking).length === 3
    && settleOptions({ ...asking, asking: { lowest: 1 } })[2][2] === 'Alex, with 301 left')
  const one = { ...bull, dart_seq: 5, current: 1, display_turn: [D(0, 'Miss')], bull: { order: [0, 1], darts: [{ player: 0, mm: 12 }] } }
  check('a dart at the bull is no missed double', crowdReaction(bull, one)?.sound === 'ooh' && reactionTo(bull, one) === null)
  check('it says how near it was', bullText(one) === 'Sam: 12 mm from the bull. Alex, one dart at the bull')
  const won = { ...one, dart_seq: 6, last_thrower: 1, bull: null, decided: { by: 'bull', winner: 0 }, message: 'Sam wins the leg' }
  check('the nearest celebrates, not the last to throw', reactionTo(one, won)?.index === 0 && crowdReaction(one, won)?.fan === 0)
  check('the result says why', howItEnded({ ...won, darts_limit: 60 }).endsWith('Nearest the bull won it.') && howItEnded(won.players) === null)
}
const on40 = game(3)
on40.players[0] = { ...on40.players[0], score: 40 }
const at40 = (points, pos, more) => crowdReaction(on40, game(4, { display_turn: [{ ...D(points), pos }], turn: [D(points)], ...more }))
check('a near miss at a double is let go', at40(20, [0, 140]) === null && at40(0, [5, 176]) === null && at40(5, [-60, 150]) === null && at40(20, null) === null)
check('a terrible one gets an ooh', at40(3, [0, -120])?.sound === 'ooh' && at40(0, [90, 210])?.sound === 'ooh')
check('and so with a bust', at40(18, [50, 150], { turn: [], message: 'BUST!' }) === null && at40(60, [0, 0], { turn: [], message: 'BUST!' })?.sound === 'aww')

const close = (legs) => ({ checkout: ['D20'], players: [{ name: 'Sam', score: 40, legs, sets: 0 }, { name: 'Alex', score: 80, legs: 1, sets: 0 }] })
check('match dart', onMatchDart(game(9, close(1))) && !onMatchDart(game(9, close(0))) && !onMatchDart(game(9, { ...close(1), sets_to_win: 2 })))
check('a leg is worth arms in the air', reactionTo(game(3), game(4, { display_turn: [D(40, 'Double 20')], last_thrower: 0, message: 'Sam wins the leg!' }))?.pose === 'celebrate')

check('every arena can be drawn', VENUES.every(({ id }) => ROOMS[id]) && Object.keys(ROOMS).length === VENUES.length)
const python = readFileSync('src/venues.py', 'utf8').match(/VENUES = \((.*)\)/)[1]
check('and the server knows the same ones', python === VENUES.map(({ id }) => `"${id}"`).join(', '))
check('arena of a match', venueOf({ venue: 'club' }) === 'club' && venueOf({}) === 'large' && venueOf({ venue: 'moon' }) === 'large')
check('the tour decides for its own', venueOf({ venue: 'large', tour: { venue: 'home' } }) === 'home')
check('a rematch stays in it', rematchPayload(game(9, { venue: 'club' })).venue === 'club')
const sounds = ['roar', 'cheer', 'applause', 'ooh', 'aww', 'hey', 'murmur']
check('each has its sounds', VENUES.every(({ id }) => sounds.every((s) => existsSync(`frontend/public/hall/${s}${ROOMS[id].sound.clips ?? ''}.mp3`))))
check('every tune exists', Object.keys(TUNE_NAMES).every((id) => TUNES[id]))
check('every entrance too', (() => {
  const show = readFileSync('frontend/src/cinematic/show.js', 'utf8')
  return Object.keys(WALK_ONS).every((id) => new RegExp(`^  ${id}: \\{`, 'm').test(show))
})())
check('earned entrances exist, and so do the venues', Object.entries(WALK_ON_FROM).every(([id, step]) =>
  WALK_ONS[id] && (step === 'champion' || VENUES.some((v) => v.id === step))))
check('new players have some to choose from', !WALK_ON_FROM.classic && Object.keys(WALK_ONS).length - Object.keys(WALK_ON_FROM).length >= 5)
check('a venue names what it unlocks', walkOnsFrom(['medium']).join() === 'Fire and sparks,Rock show' && !walkOnsFrom([]).length && !walkOnsFrom().length)
check('older characters get an entrance', walkOnOf({ theme: 'cyber' }) === 'lights' && walkOnOf({ theme: '?' }) === 'classic' && walkOnOf({ theme: 'pub', walkOn: 'rock' }) === 'rock')

// The highlights' camera: whatever was thrown, the tips are in the picture.
{
  const moment = (...pos) => ({ win: true, darts: pos.map((p) => ({ label: 'Triple 20', points: 60, pos: p })) })
  const inside = (darts, view) => darts.filter((d) => d.x != null).every((d) => {
    const from = (mm, middle) => ((250 + mm * 1.2) / 500 - middle) * BOARD * view.zoom
    return Math.abs(from(d.x, view.x)) < FRAME[0] / 2 && Math.abs(from(-d.y, view.y)) < FRAME[1] / 2
  })
  const spots = [[0, 103], [0, -166], [166, 0], [-166, 0], [117, 117], [0, 0], [-141, -141], null]
  const all = spots.flatMap((a) => spots.flatMap((b) => spots.map((c) => reelBoard(moment(a, b, c), { color: '#fff' }, 0))))
  check('the highlights show every dart', all.every((d) => inside(d, viewOf(d)) && inside(d.slice(-1), viewOf(d.slice(-1), true))))
  check('close up on a group, the whole board for nothing', viewOf(reelBoard(moment([0, 103], [2, 104]), {}, 0)).zoom > 1.5 && viewOf([]).zoom === 1)
  check('only the winning dart is slow', reelBoard(moment([0, 1], [0, 2], [0, 3]), {}, 0).map((d) => d.slow).join() === 'false,false,true')
}

console.log(failed ? `${failed} failed` : 'All passed.')
process.exit(failed ? 1 : 0)
