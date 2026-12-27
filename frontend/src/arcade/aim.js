// Arcade mode: how steady the hand is, and where a dart lands. Lengths are in mm
// on the board. No screen code here, so tests/test_arcade.mjs can play with it.
import { load, store } from '../config/storage.js'

// `ring` is how far from the sight a dart can stray once the hand is steady, and
// `sway` how far the sight wanders about by itself.
export const HANDS = {
  steady: { ring: 12, sway: 10 },
  normal: { ring: 17, sway: 17 },
  shaky: { ring: 26, sway: 25 },
}
export const HAND_NAMES = [['steady', 'Steady'], ['normal', 'Normal'], ['shaky', 'Shaky']]

const LOOSE = 3.6       // the ring before the hand is steady, in steady rings
const SETTLE = 0.9      // seconds of holding until it is
const HOLD = 1          // and until the arm gets tired
const STRAY = 0.45      // how the darts spread inside the ring

// Seconds held → how wide the ring is, in steady rings. Not held: loose.
export function looseness(held) {
  if (held == null || held <= 0) return LOOSE
  if (held < SETTLE) return 1 + (LOOSE - 1) * (1 - held / SETTLE) ** 2
  return Math.min(LOOSE, 1 + Math.max(0, held - SETTLE - HOLD) * 0.9)
}
export const isSteady = (held) => held != null && held >= SETTLE * 0.8 && held <= SETTLE + HOLD
export const isTiring = (held) => held != null && held > SETTLE + HOLD

// Where the sight has wandered to, `t` seconds in.
export function swayAt(t, held, hand) {
  const far = (HANDS[hand].sway * (isTiring(held) ? looseness(held) : 1)) / 1.6
  return [far * (Math.sin(1.9 * t) + 0.6 * Math.sin(3.1 * t + 1.3)), far * (Math.sin(2.3 * t + 2) + 0.6 * Math.sin(3.7 * t))]
}

// Where a dart let go at `sight` lands: near the middle of the ring more often
// than at its edge, and never outside it.
export function land([x, y], held, hand, random = Math.random) {
  const ring = HANDS[hand].ring * looseness(held)
  const far = ring * Math.min(1, STRAY * Math.sqrt(-2 * Math.log(1 - random())))
  const angle = 2 * Math.PI * random()
  return [x + far * Math.cos(angle), y + far * Math.sin(angle)]
}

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
