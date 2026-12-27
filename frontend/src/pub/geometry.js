// The dartboard in mm from the bull; see dial.jsx for which way is up.

export const SEGMENTS = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5]
// Each player's own colour, by their place in the game.
export const COLOURS = ['#e3b04b', '#e2574c', '#6fa8d6', '#8ecb7a', '#c08be0', '#f2e6c6']
export const INK = '#17130e'

export const at = (place) => SEGMENTS[((place % 20) + 20) % 20]
export const spot = (n, r = 134.5) => { const a = (SEGMENTS.indexOf(n) * Math.PI) / 10; return [r * Math.sin(a), r * Math.cos(a)] }
const p = (r, deg) => { const a = (deg * Math.PI) / 180; return `${(r * Math.sin(a)).toFixed(2)},${(-r * Math.cos(a)).toFixed(2)}` }
const wedge = (r0, r1, a0, a1) => `M${p(r1, a0)}A${r1},${r1} 0 0 1 ${p(r1, a1)}L${p(r0, a1)}A${r0},${r0} 0 0 0 ${p(r0, a0)}Z`
export const wedgeOf = (n, r0 = 15.9, r1 = 170) => { const a = SEGMENTS.indexOf(n) * 18; return wedge(r0, r1, a - 9, a + 9) }

// How long each stretch of a rolling ball's path is, and how long it takes over it.
export const lengths = (path) => path.slice(1).map((q, i) => Math.hypot(q[0] - path[i][0], q[1] - path[i][1]))
export const rollMs = (path) => 350 + lengths(path).reduce((a, b) => a + b, 0) * 2.6
