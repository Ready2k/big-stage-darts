// Arcade mode's hand: thrown badly it must miss, thrown well it must pay.
// Run: node tests/test_arcade.mjs
import { HANDS, canThrow, fingerAim, isTiring, land, offBoard, release, ringAt, swayAt } from '../frontend/src/arcade/aim.js'
import { START, TRIES, hint, lesson, verdict } from '../frontend/src/arcade/first.js'
import { bedAt, spotOf } from '../frontend/src/boardMm.js'

let failed = 0
const check = (name, ok) => { console.log(`  ${ok ? 'OK ' : 'FAIL'} ${name}`); if (!ok) failed++ }

// The same "chance" every time.
let seed = 7
const random = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296 }
const gauss = () => Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random())

const CLOSED = 0.9, BEAT = 1.5, HAND = Object.keys(HANDS)
check('the ring closes while a dart is held', ringAt(0, 'normal') > ringAt(0.4, 'normal') && ringAt(0.4, 'normal') > ringAt(0.8, 'normal') && ringAt(CLOSED, 'normal') === HANDS.normal.tight)
check('opens, and closes again', Math.abs(ringAt(CLOSED + BEAT / 2, 'normal') - HANDS.normal.open) < 0.01 && Math.abs(ringAt(CLOSED + BEAT, 'normal') - HANDS.normal.tight) < 0.01)
check('an arm held up too long gets tired', isTiring(6) && !isTiring(CLOSED + 2 * BEAT) && Array.from({ length: 80 }, (_, i) => 4.8 + i / 10).every((h) => release(h, 'steady') === 'late' && ringAt(h, 'steady') > HANDS.steady.tight * 1.5))
check('early, clean and late', HAND.every((h) => release(CLOSED - 0.3, h) === 'early' && release(CLOSED, h) === 'clean' && release(CLOSED + 0.3, h) === 'late' && release(CLOSED + BEAT - 0.3, h) === 'early' && release(CLOSED + BEAT, h) === 'clean'))
const helds = [0.05, 0.4, 0.8, CLOSED, 1.2, 1.65, 2, 2.4, 5, 9]
check('a dart never leaves the ring', helds.every((held) => HAND.every((h) => Array.from({ length: 2000 }, () => land([0, 0], held, h, random)).every(([x, y]) => Math.hypot(x, y) <= ringAt(held, h) + 1e-9))))
const middle = (held) => { let sum = 0; for (let i = 0; i < 4000; i++) sum += land([0, 0], held, 'normal', random)[1]; return sum / 4000 }
check('too early goes high and too late drops', middle(0.4) < -5 && Math.abs(middle(CLOSED)) < 0.5 && middle(1.4) > 5)

// A finger under the sight. On an iPhone on its side the screen ends about 215 mm under the bull.
for (const lowest of [180, 215, 250, 290, 400]) {
  const aims = Array.from({ length: lowest + 211 }, (_, i) => fingerAim(i - 210, lowest))
  check(`every target can be reached, with ${lowest} mm of screen under the bull`, Math.min(...aims) <= -175 && Math.max(...aims) >= 175 && aims.every((v, i) => !i || (v > aims[i - 1] && v - aims[i - 1] < 2)))
  check('and the finger never covers it', aims.every((v, i) => i - 210 > v || i - 210 > 150))
}
check('past the edge the dart is kept, on the board it isn’t', offBoard([0, -200]) && offBoard([150, 150]) && !offBoard([0, 175]) && !offBoard([-120, 120]))

const points = (l) => (l === 'Miss' ? 0 : l === 'DBull' ? 50 : l === 'Bull' ? 25 : ({ T: 3, D: 2 }[l[0]] ?? 1) * l.replace(/\D/g, ''))

// Somebody aiming at treble 20: `off` mm from it with the finger, following the wandering
// sight until `left` of it remains, and letting go at any time or `late` seconds out.
function player(hand, { off, late, left }) {
  const n = 8000
  let total = 0, trebles = 0, twenties = 0
  for (let i = 0; i < n; i++) {
    const held = late == null ? 0.7 + 1.8 * random() : Math.max(0.05, CLOSED + (random() < 0.5 ? BEAT : 0) + gauss() * late)
    const [dx, dy] = swayAt(random() * 100, held, hand)
    const [x, y] = land([gauss() * off + dx * left, -103 + gauss() * off + dy * left], held, hand, random)
    const bed = bedAt(x, -y)
    total += points(bed)
    trebles += bed === 'T20'
    twenties += /^[TD]?20$/.test(bed)
  }
  return { average: (3 * total) / n, trebles: trebles / n, twenties: twenties / n }
}
const all = {}
for (const hand of HAND) {
  const any = player(hand, { off: 5, left: 1 }), new_ = player(hand, { off: 5, late: 0.18, left: 0.7 })
  const good = player(hand, { off: 3, late: 0.07, left: 0.25 }), perfect = player(hand, { off: 0, late: 0, left: 0 })
  all[hand] = { any, new_, good, perfect }
  console.log(`  ${hand}: ` + Object.entries({ 'let go any time': any, learning: new_, good, perfect }).map(([k, v]) => `${k} ${v.average.toFixed(0)} (treble ${(100 * v.trebles).toFixed(0)}%)`).join(', '))
  check(`${hand}: timing and following the sight both pay`, any.average * 1.1 < new_.average && new_.average * 1.15 < good.average && good.average < perfect.average && perfect.average < 155)
}
check('a perfect release hits the treble most of the time', all.normal.perfect.trebles >= 0.6)
check('holding without timing rarely does', all.normal.any.trebles < 0.2)
check('somebody new still hits the number they aim at', all.normal.new_.twenties > 0.8 && all.normal.any.twenties > 0.65)
check('Easy helps those who need it most', all.steady.any.average > all.normal.any.average * 1.2 && all.normal.any.average > all.shaky.any.average * 1.15)

const game = { arcade: { pulled: true }, current: 0, players: [{ is_ai: false }], turn: [] }
check('your turn', canThrow(game))
check('not in a real match', !canThrow({ ...game, arcade: undefined }))
check('not before the darts are out', !canThrow({ ...game, arcade: { pulled: false } }) && canThrow({ ...game, arcade: { pulled: false }, turn: [{}] }))
check('not for the computer, when it’s over, paused or being settled', ![{ players: [{ is_ai: true }] }, { over: true }, { paused: true }, { asking: true }].some((g) => canThrow({ ...game, ...g })))

// ── The first game ──
check('the lesson always gets to its end', lesson(true).every((_, step) => ['T20', '20', '3', 'Bull', 'Miss'].every((bed) => ['clean', 'early', 'late'].every((how) => verdict(step, bed, how, TRIES).ok))))
check('a board hit is enough for the first dart, and green for the second', verdict(0, '7', 'early', 1).ok && !verdict(0, 'Miss', 'clean', 1).ok && verdict(1, '7', 'clean', 1).ok && !verdict(1, '20', 'early', 1).ok)
check('what it says to hit never takes too much', Array.from({ length: START }, (_, i) => i + 1).every((left) => hint(left).n <= left))
// Somebody new, on Easy: 20 mm beside what they aim at, and a quarter of a second off the green.
function firstGame() {
  for (let left = START, visits = 1; ; visits++) {
    const from = left
    for (let dart = 0; dart < 3; dart++) {
      const { n } = hint(left), [x, y] = spotOf(n === 25 ? 'DBull' : String(n))
      const at = land([x + 20 * gauss(), -y + 20 * gauss()], Math.max(0.1, CLOSED + 0.25 * gauss()), 'steady', random)
      const bed = bedAt(at[0], -at[1])
      const points = bed === 'Miss' ? 0 : bed === 'DBull' ? 50 : bed === 'Bull' ? 25 : Number(bed.replace(/\D/g, '')) * ({ T: 3, D: 2 }[bed[0]] ?? 1)
      left -= points
      if (!left) return visits
      if (left < 0) { left = from; break }
    }
  }
}
const games = Array.from({ length: 4000 }, firstGame).sort((a, b) => a - b)
console.log(`  a first game takes ${games[2000]} turns, and one in ten takes more than ${games[3600]}`)
check('a first game is over in a few turns', games[2000] <= 6)

console.log(failed ? `${failed} failed` : 'All passed.')
process.exit(failed ? 1 : 0)
