// The dartboard in mm from the bull; see dial.jsx for which way is up.

export const SEGMENTS = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5]
// Each player's own colour, by their place in the game.
export const COLOURS = ['#e3b04b', '#e2574c', '#6fa8d6', '#8ecb7a', '#c08be0', '#f2e6c6']
export const INK = '#17130e'
export const DIAL_HALF = 212      // mm from the bull to the edge of a dial's drawing

export const at = (place) => SEGMENTS[((place % 20) + 20) % 20]
export const spot = (n, r = 134.5) => { const a = (SEGMENTS.indexOf(n) * Math.PI) / 10; return [r * Math.sin(a), r * Math.cos(a)] }
const p = (r, deg) => { const a = (deg * Math.PI) / 180; return `${(r * Math.sin(a)).toFixed(2)},${(-r * Math.cos(a)).toFixed(2)}` }
const wedge = (r0, r1, a0, a1) => `M${p(r1, a0)}A${r1},${r1} 0 0 1 ${p(r1, a1)}L${p(r0, a1)}A${r0},${r0} 0 0 0 ${p(r0, a0)}Z`
export const wedgeOf = (n, r0 = 15.9, r1 = 170) => { const a = SEGMENTS.indexOf(n) * 18; return wedge(r0, r1, a - 9, a + 9) }

// The number a place on the board belongs to.
export const segmentAt = (x, y) => at(Math.round((Math.atan2(x, y) * 10) / Math.PI))
// How many numbers the sheepdog passes from one to the other, the short way, and which way that is.
const turnsTo = (a, b) => { const d = (SEGMENTS.indexOf(b) - SEGMENTS.indexOf(a) + 20) % 20; return d > 10 ? d - 20 : d }
export const runLength = (a, b) => Math.abs(turnsTo(a, b)) + 1
export const clockwiseTo = (a, b) => turnsTo(a, b) > 0
export const clockwise = (run) => turnsTo(run[0], run[1]) > 0

// Its way round the edge: one point for each number.
export const edgeRun = (run) => [...run.map((n) => spot(n, 152)), spot(run.at(-1), 158)]

// The golf dog's way with the ball: out to the edge, round it to the tee's side,
// to the tee (point number `tee`), and on to where it lies down next.
export function dogLap(from, tee, to) {
  const angle = ([x, y]) => Math.atan2(x, y), R = 138
  const a = angle(from), round = (angle(tee) - a + 4 * Math.PI) % (2 * Math.PI)
  const all = round < 2.4 ? round + 2 * Math.PI : round, n = Math.ceil(all / 0.2)
  const lap = Array.from({ length: n + 1 }, (_, i) => [R * Math.sin(a + (all * i) / n), R * Math.cos(a + (all * i) / n)])
  return { points: [from, ...lap, tee, to], tee: lap.length + 1 }
}
export const gooseFlight = (from, dropped, to) => [from, dropped, to]
export const flightMs = (m) => 900 + lengths(gooseFlight(m.goose_from, m.dropped, m.goose_to)).reduce((a, b) => a + b, 0) * 7
export const lapMs = (m, tee) => lengths(dogLap(m.dog_from, tee, m.dog_to).points).reduce((a, b) => a + b, 0) * 3.4

// How long each stretch of a rolling ball's path is, and how long it takes over it.
export const lengths = (path) => path.slice(1).map((q, i) => Math.hypot(q[0] - path[i][0], q[1] - path[i][1]))
export const rollMs = (path) => 350 + lengths(path).reduce((a, b) => a + b, 0) * 2.6
