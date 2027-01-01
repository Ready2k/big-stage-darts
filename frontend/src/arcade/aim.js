// Arcade mode: how steady the hand is, and where a dart lands. Lengths are in mm
// on the board. No screen code here, so tests/test_arcade.mjs can play with it.
import { load, store } from '../config/storage.js'

// While a dart is held the ring around the sight closes, opens and closes again, and
// the dart lands inside the ring as it was when it was let go. `tight` and `open` are
// its size then, `sway` how far the sight wanders about by itself, and `clean` how many
// seconds to either side of the closed ring still count as a clean release.
export const HANDS = {
  steady: { tight: 9, open: 21, sway: 14, clean: 0.2 },
  normal: { tight: 8.5, open: 27, sway: 23, clean: 0.13 },
  shaky: { tight: 8, open: 33, sway: 32, clean: 0.08 },
}
// Saved under the names they had when they were how steady the hand was.
export const HAND_NAMES = [['steady', 'Easy'], ['normal', 'Normal'], ['shaky', 'Expert']]

const CLOSE = 0.9       // seconds of holding until the ring is closed
const BEAT = 1.5        // and from then until it is closed again
const CHANCES = 3       // how often it closes before the arm gets tired
const LOOSE = 1.6       // the ring before anything is held, in open rings
const STRAY = 0.45      // how the darts spread inside the ring
const LEAN = 0.6        // how much of a badly timed throw goes up or down

export const isTiring = (held) => held != null && held > CLOSE + (CHANCES - 0.5) * BEAT

// Seconds from the closest moment the ring was closed: below zero is too early.
export function offBeat(held) {
  if (held < CLOSE) return held - CLOSE
  return ((held - CLOSE + BEAT / 2) % BEAT) - BEAT / 2
}

// How far from the sight a dart let go now can land.
export function ringAt(held, hand) {
  const { tight, open } = HANDS[hand]
  if (held == null || held <= 0) return open * LOOSE
  if (held < CLOSE) return tight + (open * LOOSE - tight) * (1 - held / CLOSE) ** 2
  const beat = tight + (open - tight) * (1 - Math.cos((2 * Math.PI * (held - CLOSE)) / BEAT)) / 2
  return isTiring(held) ? Math.min(open * LOOSE, Math.max(beat, tight * 2 + (held - CLOSE - (CHANCES - 0.5) * BEAT) * 12)) : beat
}

// How a dart was let go: 'clean', 'early' or 'late'.
export function release(held, hand) {
  if (isTiring(held)) return 'late'
  const off = offBeat(held)
  return Math.abs(off) <= HANDS[hand].clean ? 'clean' : off < 0 ? 'early' : 'late'
}

// Where the sight has wandered to, `t` seconds in.
export function swayAt(t, held, hand) {
  const far = (HANDS[hand].sway * (isTiring(held) ? 1.5 : 1)) / 1.6
  return [far * (Math.sin(1.9 * t) + 0.6 * Math.sin(3.1 * t + 1.3)), far * (Math.sin(2.3 * t + 2) + 0.6 * Math.sin(3.7 * t))]
}

// Where a dart let go at `sight` lands (y points down): never outside the ring, and near
// the middle of it more often than at its edge. Let go too early it goes high, and too
// late it drops, as a real dart does.
export function land([x, y], held, hand, random = Math.random) {
  const ring = ringAt(held, hand), how = release(held, hand)
  const lean = how === 'clean' ? 0 : LEAN * (ring - HANDS[hand].tight) * (how === 'early' ? -1 : 1)
  const far = (ring - Math.abs(lean)) * Math.min(1, STRAY * Math.sqrt(-2 * Math.log(1 - random())))
  const angle = 2 * Math.PI * random()
  return [x + far * Math.cos(angle), y + lean + far * Math.sin(angle)]
}

// Where a finger at `y` mm under the bull aims, when `lowest` is the furthest down a
// finger can go: well above it, so that it can be seen, but closer in the lower half where
// the screen would otherwise end before the bottom of the board is reached.
const FINGER = 96, REACH = 182
export function fingerAim(y, lowest) {
  if (y <= 0 || lowest >= REACH + FINGER) return y - FINGER
  return y * ((REACH + FINGER) / Math.max(lowest, FINGER)) - FINGER
}
// Aimed past the edge of the board, letting go keeps the dart in the hand.
export const offBoard = ([x, y]) => Math.hypot(x, y) > 195

const KEY = 'arcadeHand'
export const handLevel = () => { const kept = load(KEY, 'normal'); return HANDS[kept] ? kept : 'normal' }
export const setHandLevel = (level) => store(KEY, level)

// Whether whoever's turn it is can throw on a screen now.
export const canThrow = (game) => !!game?.arcade && !game.over && !game.paused && !game.review && !game.asking
  && !game.players[game.current].is_ai && (game.turn?.length > 0 || !!game.arcade.pulled)

// Darts thrown on this screen have flown already, so the board must not fly them in again.
const own = []
export const noteOwn = (x, y) => { own.push([x, y]); if (own.length > 12) own.shift() }
export const isOwn = (pos) => !!pos && own.some(([x, y]) => Math.hypot(x - pos[0], y - pos[1]) < 0.2)
