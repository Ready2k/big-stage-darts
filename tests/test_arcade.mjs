// Arcade mode's hand: thrown badly it must miss, thrown well it must pay.
// Run: node tests/test_arcade.mjs
import { HANDS, canThrow, isSteady, isTiring, land, looseness, swayAt } from '../frontend/src/arcade/aim.js'
import { bedAt } from '../frontend/src/boardMm.js'

let failed = 0
const check = (name, ok) => { console.log(`  ${ok ? 'OK ' : 'FAIL'} ${name}`); if (!ok) failed++ }

// The same "chance" every time.
let seed = 7
const random = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296 }
const gauss = () => Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random())

check('a hand steadies while it is held', looseness(0) > looseness(0.4) && looseness(0.4) > looseness(0.9) && looseness(1.2) === 1)
check('and tires when held too long', looseness(4) > 2 && isTiring(3) && isSteady(1.2) && !isSteady(3) && !isSteady(null))
check('a dart never leaves the ring', Array.from({ length: 5000 }, () => land([0, 0], 1.2, 'normal', random)).every(([x, y]) => Math.hypot(x, y) <= HANDS.normal.ring + 1e-9))
const points = (l) => (l === 'Miss' ? 0 : l === 'DBull' ? 50 : l === 'Bull' ? 25 : ({ T: 3, D: 2 }[l[0]] ?? 1) * l.replace(/\D/g, ''))

// Somebody aiming at treble 20: `off` mm from it with the pointer, and letting go either
// after `held` seconds or when the sight comes by, `late` seconds out.
function average(hand, { off, held, late }) {
  let total = 0
  const n = 6000
  for (let i = 0; i < n; i++) {
    const aim = [gauss() * off, 103 + gauss() * off], t0 = random() * 100
    const at = (h) => { const [x, y] = swayAt(t0 + h, h, hand); return [aim[0] + x, aim[1] + y] }
    let when = held
    if (late != null) {
      const moments = Array.from({ length: 56 }, (_, k) => 0.75 + k * 0.02)
      const miss = (h) => { const [x, y] = at(h); return Math.hypot(x, (y - 103) * 1.6) }
      when = Math.max(0, moments.reduce((a, b) => (miss(b) < miss(a) ? b : a)) + gauss() * late)
    }
    total += points(bedAt(...land(at(when), when, hand, random)))
  }
  return (3 * total) / n
}
for (const hand of Object.keys(HANDS)) {
  const click = average(hand, { off: 5, held: 0.1 }), hold = average(hand, { off: 5, held: 1.2 }), timed = average(hand, { off: 3, late: 0.1 })
  console.log(`  ${hand}: averages ${click.toFixed(0)} for a quick click, ${hold.toFixed(0)} held, ${timed.toFixed(0)} timed well`)
  check(`${hand}: holding helps, and so does timing`, click * 1.25 < hold && hold * 1.1 < timed && timed < 150)
}

const game = { arcade: { pulled: true }, current: 0, players: [{ is_ai: false }], turn: [] }
check('your turn', canThrow(game))
check('not in a real match', !canThrow({ ...game, arcade: undefined }))
check('not before the darts are out', !canThrow({ ...game, arcade: { pulled: false } }) && canThrow({ ...game, arcade: { pulled: false }, turn: [{}] }))
check('not for the computer, when it’s over, paused or being settled', ![{ players: [{ is_ai: true }] }, { over: true }, { paused: true }, { asking: true }].some((g) => canThrow({ ...game, ...g })))

console.log(failed ? `${failed} failed` : 'All passed.')
process.exit(failed ? 1 : 0)
