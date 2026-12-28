// Small sounds the phone makes itself in arcade mode: your own dart, and what it did.
// Made from scratch, because the phone page has no recordings. The rest of the show is
// on the main screen, so a dart thrown by somebody else makes no sound here.
import { load, store } from '../config/storage'

const KEY = 'phoneSound'
export const soundOn = () => load(KEY, true) !== false
export function setSoundOn(on) {
  store(KEY, on)
  if (on) wake()?.then(() => landed('good'))      // so the switch can be heard to work
  else audio?.suspend()
}

let audio = null
// Phones only let a page make a sound from a touch, and an iPhone only from the end of
// one: the finger going down doesn't count (WebKit bug 149367).
function wake() {
  if (!soundOn()) return null
  try {
    // Otherwise an iPhone on silent mutes it, though it plays videos (WebKit bug 237322; iOS 17).
    if (navigator.audioSession) navigator.audioSession.type = 'playback'
    audio ??= new (window.AudioContext || window.webkitAudioContext)()
    return Promise.resolve(audio.state === 'running' ? null : audio.resume()).catch(() => {})
  } catch { return null /* this phone can't */ }
}
// Any touch will do, and each one: a call or another app can put the sound to sleep again.
const TOUCHES = ['touchend', 'pointerup', 'click']
export function wakeOnTouch() {
  for (const t of TOUCHES) window.addEventListener(t, wake, true)
  return () => { for (const t of TOUCHES) window.removeEventListener(t, wake, true) }
}

function tone(at, from, to, long, { type = 'triangle', loud = 0.25 } = {}) {
  const t = audio.currentTime + at, o = audio.createOscillator(), g = audio.createGain()
  o.type = type
  o.frequency.setValueAtTime(from, t)
  o.frequency.exponentialRampToValueAtTime(to, t + long)
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(loud, t + 0.008)
  g.gain.exponentialRampToValueAtTime(0.0001, t + long)
  o.connect(g).connect(audio.destination)
  o.start(t); o.stop(t + long + 0.02)
}
function hiss(at, from, to, long, loud) {
  const n = Math.ceil(audio.sampleRate * long), buffer = audio.createBuffer(1, n, audio.sampleRate), data = buffer.getChannelData(0)
  for (let i = 0; i < n; i++) data[i] = Math.random() * 2 - 1
  const t = audio.currentTime + at, s = audio.createBufferSource(), f = audio.createBiquadFilter(), g = audio.createGain()
  s.buffer = buffer
  f.type = 'bandpass'
  f.frequency.setValueAtTime(from, t)
  f.frequency.exponentialRampToValueAtTime(to, t + long)
  g.gain.setValueAtTime(loud, t)
  g.gain.exponentialRampToValueAtTime(0.0001, t + long)
  s.connect(f).connect(g).connect(audio.destination)
  s.start(t)
}
const ready = () => soundOn() && audio?.state === 'running'

export function thrown() { if (ready()) hiss(0, 500, 2400, 0.18, 0.18) }
export function thud() { if (ready()) { tone(0, 170, 48, 0.14, { type: 'sine', loud: 0.6 }); hiss(0, 2200, 900, 0.05, 0.25) } }
// `how` is the tone of the news (play/read.js).
export function landed(how) {
  if (!ready()) return
  if (how === 'good') { tone(0.05, 1318, 1318, 0.2); tone(0.13, 1760, 1760, 0.3) }
  if (how === 'great') [784, 1047, 1319, 1568].forEach((f, i) => tone(0.05 + i * 0.07, f, f, 0.32))
  if (how === 'bad') { tone(0.05, 220, 165, 0.28, { type: 'sawtooth', loud: 0.12 }); tone(0.3, 165, 98, 0.45, { type: 'sawtooth', loud: 0.12 }) }
}
