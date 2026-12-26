// Where the highlights' camera looks (show.js, Reel.jsx): pure, so
// tests/test_crowd.mjs can run it.
import { C, SCALE, SIZE, dartTilt } from './geometry.js'

export const FRAME = [1010, 600], BOARD = 590   // the picture and the board in it, in stage units
const TALL = 85, ROOM = 45                       // a dart's length and some air, in the board's own units
const CHIPS = 75                                 // what the labels along the bottom cover

// The darts of a moment as BroadcastBoard draws them. A dart without a position
// missed the board, so there is nothing to draw but the slot in the list.
export const reelBoard = (moment, player, n) => moment.darts.map((d, i) => ({
  id: `h${n}-${i}`, x: d.pos?.[0], y: d.pos?.[1], rot: dartTilt(i), color: player.color, look: player.look, label: d.label,
  slow: moment.win && i === moment.darts.length - 1, win: moment.win && i === moment.darts.length - 1,
}))

// { zoom, x, y }: how far in, and which spot of the board (0 to 1) is in the
// middle, so that all of `darts` fit. `near` goes as close as it gets.
export function viewOf(darts, near = false) {
  const seen = darts.filter((d) => d.x != null)
  if (!seen.length) return { zoom: 1, x: 0.5, y: 0.5 }
  const xs = seen.map((d) => C + d.x * SCALE), ys = seen.map((d) => C - d.y * SCALE)
  const [left, right] = [Math.min(...xs) - ROOM, Math.max(...xs) + ROOM]
  const [top, low] = [Math.min(...ys) - TALL - ROOM / 2, Math.max(...ys) + ROOM + CHIPS]
  const unit = BOARD / SIZE
  const zoom = Math.max(0.85, Math.min(near ? 2.5 : 1.9, FRAME[0] / ((right - left) * unit), FRAME[1] / ((low - top) * unit)))
  return { zoom, x: (left + right) / 2 / SIZE, y: (top + low) / 2 / SIZE }
}
