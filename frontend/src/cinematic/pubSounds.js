// The noises of the party games, all made here from plain tones.
import { audioContext } from './context'
import { sound } from './audio'

function tone(from, to, secs, type = 'sine', level = 0.3, wait = 0) {
  const c = sound.enabled && audioContext()
  if (!c) return
  const o = c.createOscillator(), g = c.createGain(), t = c.currentTime + wait
  o.type = type
  o.frequency.setValueAtTime(from, t)
  o.frequency.exponentialRampToValueAtTime(to, t + secs)
  g.gain.setValueAtTime(level, t)
  g.gain.exponentialRampToValueAtTime(0.001, t + secs)
  o.connect(g).connect(c.destination)
  o.start(t)
  o.stop(t + secs)
}
const click = () => { tone(1800, 900, 0.04, 'square', 0.1); tone(500, 180, 0.14, 'square', 0.16, 0.09) }
const clang = () => { tone(520, 480, 0.7, 'square', 0.1); tone(1370, 1300, 0.5, 'triangle', 0.18) }
const drip = () => { tone(700, 1500, 0.09, 'sine', 0.22); tone(600, 1300, 0.09, 'sine', 0.18, 0.26) }
const knock = () => { tone(260, 120, 0.12, 'triangle', 0.55); tone(240, 110, 0.12, 'triangle', 0.45, 0.13) }
const crash = () => { knock(); tone(120, 40, 0.35, 'sawtooth', 0.22, 0.1) }
const plop = () => { tone(900, 260, 0.1, 'sine', 0.35); tone(300, 180, 0.16, 'triangle', 0.3, 0.1) }
const woof = () => { tone(330, 120, 0.13, 'sawtooth', 0.22); tone(300, 110, 0.15, 'sawtooth', 0.22, 0.24) }
export const whistle = () => { tone(1500, 2600, 0.16, 'sine', 0.2); tone(2600, 1700, 0.28, 'sine', 0.2, 0.18); tone(330, 120, 0.13, 'sawtooth', 0.2, 0.6); tone(300, 110, 0.15, 'sawtooth', 0.2, 0.8) }
const hum = () => [330, 294, 262].forEach((f, i) => tone(f, f * 0.99, 0.5, 'sine', 0.16, i * 0.4))
const baa = () => [0, 1, 2, 3, 4].forEach((i) => tone(i % 2 ? 390 : 430, i % 2 ? 370 : 410, 0.09, 'sawtooth', 0.09, i * 0.075))
const NOISES = {
  in: plop, mat: plop, dog: woof, 'dog-moved': woof, beer: drip, open: click, safe: click, hot: click, warm: click, cold: click, clang, hush: hum, woken: clang, miss: clang,
  smashed: crash, cracked: knock, patched: knock, own: knock, drip, dry: knock, pen: baa, herded: baa, ram: crash, post: knock,
}
export const pubNoise = (moment) => NOISES[moment.end]?.()
export const roll = (secs) => tone(140, 90, secs, 'triangle', 0.08)
