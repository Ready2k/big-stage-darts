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
const honk = () => [0, 0.2].forEach((w) => { tone(420, 330, 0.16, 'sawtooth', 0.16, w); tone(640, 500, 0.16, 'square', 0.05, w) })
const bang = () => { tone(190, 32, 0.7, 'sawtooth', 0.4); tone(90, 30, 0.9, 'square', 0.25); [0, 1, 2, 3, 4].forEach((i) => tone(700 - i * 90, 200, 0.08, 'triangle', 0.15, 0.25 + i * 0.09)) }
const whoosh = () => { tone(300, 1100, 0.22, 'sine', 0.2); tone(500, 1500, 0.2, 'triangle', 0.08, 0.04) }
const hiss = () => { tone(5200, 2400, 0.5, 'sawtooth', 0.03); tone(900, 300, 0.4, 'sine', 0.12) }
const splat = () => { tone(420, 70, 0.14, 'square', 0.22); tone(1900, 900, 0.12, 'sine', 0.16, 0.05) }
const squeak = () => { tone(1700, 2500, 0.07, 'sine', 0.14); tone(2300, 1800, 0.08, 'sine', 0.14, 0.1) }
const miaow = () => { tone(520, 900, 0.18, 'sawtooth', 0.12); tone(900, 420, 0.35, 'sawtooth', 0.12, 0.18) }
const heave = () => { tone(110, 200, 0.3, 'sawtooth', 0.2); tone(90, 150, 0.3, 'square', 0.12, 0.05) }
const clonk = () => { tone(1250, 1100, 0.18, 'triangle', 0.3); tone(840, 780, 0.2, 'triangle', 0.25, 0.05) }
const smash = () => { clonk(); [0, 1, 2, 3, 4, 5].forEach((i) => tone(2600 + (i % 3) * 500, 1800, 0.12, 'triangle', 0.13, 0.35 + i * 0.05)) }
const squelch = () => { tone(240, 90, 0.16, 'sine', 0.3); tone(130, 260, 0.14, 'sine', 0.2, 0.16) }
const squawk = () => [0, 0.17, 0.34].forEach((w) => tone(1500, 850, 0.13, 'sawtooth', 0.13, w))
const NOISES = {
  goose: honk, sand: squelch, clink: clonk, passed: whoosh, lobbed: whoosh, cooled: hiss, held: hiss, dropped: squelch, bang, splat, king: splat, gone: squeak, cat: miaow,
  pull: heave, heave, slip: squelch, burn: knock, crash: smash, shoved: clonk, 'bang-on': clonk, on: clonk, wide: clonk,
  in: plop, mat: plop, dog: woof, 'dog-moved': woof, beer: drip, open: click, safe: click, hot: click, warm: click, cold: click, clang, hush: hum, woken: clang, miss: clang,
  smashed: crash, cracked: knock, patched: knock, own: knock, drip, dry: knock, pen: baa, herded: baa, ram: crash, post: knock,
}
export function pubNoise(moment) {
  NOISES[moment.end]?.()
  if (moment.squawk) squawk()
  if (moment.stolen) honk()
}
export const roll = (secs) => tone(140, 90, secs, 'triangle', 0.08)

// ── The last scene (pub/Ending.jsx) ──
// A chase needs a gallop: sixteen steps of [tune, bass] in Hz, our own notes.
const TUNE = [523, 0, 523, 587, 659, 0, 523, 0, 698, 0, 659, 587, 523, 494, 440, 392]
const BASS = [131, 0, 196, 0, 131, 0, 196, 0, 175, 0, 220, 0, 98, 0, 123, 0]
const STEP = 0.115
const ratchet = () => [0, 1, 2, 3, 4, 5, 6].forEach((i) => tone(1500, 1100, 0.025, 'square', 0.05, i * 0.09))
const creak = () => { tone(150, 330, 0.8, 'sawtooth', 0.05); [0, 1, 2, 3, 4, 5, 6, 7].forEach((i) => tone(1900 + (i % 3) * 420, 1700 + (i % 3) * 400, 0.16, 'triangle', 0.12, 0.7 + i * 0.13)) }
let gallop = null
// What is heard as each step of it comes. `kind` null: it's over or was skipped.
export function endingNoise(kind, n) {
  clearInterval(gallop)
  gallop = null
  if (!kind) return
  if (kind === 'safe') {
    if (n <= 4) click()
    if (n < 4) ratchet()
    if (n === 5) { knock(); clang() }
    if (n === 6) creak()
    return
  }
  if (n === 3) return
  if (n === 1) ({ landlord: clang, dog: woof, barrels: crash, sheep: baa, potato: bang, rats: squeak, mud: squelch, pints: smash })[kind]()
  let i = 0
  gallop = setInterval(() => {
    if (TUNE[i % 16]) tone(TUNE[i % 16], TUNE[i % 16] * 0.99, 0.1, 'square', 0.05)
    if (BASS[i % 16]) tone(BASS[i % 16], BASS[i % 16] * 0.98, 0.12, 'triangle', 0.16)
    i++
  }, STEP * 1000)
}
