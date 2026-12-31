// How the party games end (frontend/src/pub/lastScene.js). Run: node tests/test_ending.mjs
import { endingCall } from '../frontend/src/cinematic/pubSpeech.js'
import { endingOf, unlocked } from '../frontend/src/pub/lastScene.js'

let failed = 0
const check = (what, got, want = true) => {
  const ok = JSON.stringify(got) === JSON.stringify(want)
  if (!ok) failed++
  console.log(`  ${ok ? 'OK  ' : 'FAIL'}  ${what}${ok ? '' : `: ${JSON.stringify(got)}, not ${JSON.stringify(want)}`}`)
}
const players = ['Ann', 'Bob', 'Cat'].map((name) => ({ name }))
const game = (mode, extra) => ({ pub: true, over: true, mode, players, table: {}, winner: null, ...extra })
const cellar = (table) => endingOf(game('The Cellar Job', { table: { found: 2, length: 4, bent: null, named: null, code: [1, 2, 3, 4], ...table } }))
const who = (cast) => [cast.kind, cast.runners, cast.stay]

check('nothing while a game is on', endingOf(game('Crazy Golf', { over: false, winner: 'Bob' })), null)
check('nor in the older games', endingOf({ over: true, mode: 'Cricket', players, winner: 'Bob' }), null)
check('the crew cracks the safe, without the inside man', who(cellar({ outcome: 'open', won_by: 'crew', bent: 1 })), ['safe', [0, 2], [1]])
check('the landlord chases everybody', who(cellar({ outcome: 'woken', won_by: 'landlord' })), ['landlord', [0, 1, 2], []])
check('but not his own man', who(cellar({ outcome: 'woken', won_by: 'inside', bent: 1 })), ['landlord', [0, 2], [1]])
check('only the inside man runs when he is caught', who(cellar({ outcome: 'woken', won_by: 'crew', bent: 1 })), ['landlord', [1], [0, 2]])
const casts = ['Crazy Golf', 'Barrel Hunt', 'Woolly Jumpers'].map((mode) => endingOf(game(mode, { winner: 'Bob' })))
check('the other games have a chase too', casts.map((c) => [c.kind, c.runners, c.words[1]]),
  [['dog', [0, 2, 1], 'Bob wins!'], ['barrels', [0, 2], 'Bob wins!'], ['sheep', [0, 2, 1], 'Bob wins!']])
for (const place of ['ship', 'tomb', 'cave']) {
  const won = cellar({ outcome: 'open', won_by: 'crew', place }), lost = cellar({ outcome: 'woken', won_by: 'landlord', place })
  check(`${place}: its own safe and its own guard`, [won.place, lost.place, !!endingCall('safe', 6, place), !!endingCall('landlord', 1, place), lost.words[0] !== cellar({ outcome: 'woken', won_by: 'landlord' }).words[0]], [place, place, true, true, true])
}
const teams = players.map((p, i) => ({ ...p, state: { team: i % 2 } }))
const tug = endingOf(game('Tug of War', { players: teams, table: { won_by: 0, outcome: 0, team: 0, teams: 2, rope: 10, goal: 10 } }))
check('the team that lost the rope runs from the mud', who(tug), ['mud', [1], [0, 2]])
const newer = ['Hot Potato', 'Splat the Rat', 'Shove a Pint'].map((mode) => endingOf(game(mode, { winner: 'Bob' })))
check('and the newer games', newer.map((c) => [c.kind, c.runners]), [['potato', [0, 2]], ['rats', [0, 2]], ['pints', [0, 2]]])
for (const cast of [...casts, ...newer, tug, cellar({ outcome: 'open', won_by: 'crew' }), cellar({ outcome: 'woken', won_by: 'landlord' })]) {
  check(`${cast.kind}: somebody says something, and it ends after its last step`,
    [cast.beats.some((_, i) => endingCall(cast.kind, i + 1)), cast.ms > cast.beats.at(-1)], [true, true])
}
check('the padlock shows only what has been found', unlocked({ players, moment: { end: 'open', who: 2 }, table: { code: [7, 9], found: 2, length: 4 } }),
  { kind: 'unlocked', n: 9, code: [7, 9], length: 4, name: 'Cat' })
console.log(failed ? `${failed} failed` : 'all good')
process.exit(failed ? 1 : 0)
