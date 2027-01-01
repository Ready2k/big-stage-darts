// Somebody's first game in arcade mode: what the three guided darts teach, and what to aim
// at against Dave. No screen code here, so tests/test_arcade.mjs can try it.
import { load, store } from '../config/storage.js'

export const ME = 'You', DAVE = 'Dave Next Door'
export const START = 101
// Any dart may finish, and Dave averages 17 or so: a first game should be one you can win.
export const FIRST_MATCH = {
  players: [{ name: ME }, { name: DAVE, is_ai: true, ai_level: 17 }], mode: 'X01', start_score: START, check_in: 'straight',
  double_in: false, double_out: false, legs_to_win: 1, sets_to_win: 1, venue: 'home', warm_up: true,
}

// 'begun' until it has been played or skipped, so closing the app halfway starts it again.
const KEY = 'firstGame'
export const isNewcomer = () => load(KEY, null) === 'begun'
  || (load(KEY, null) === null && !load('arcadeReleases', 0) && !load('phoneSession', null))
export const noteFirst = (state) => store(KEY, state)    // 'begun' or 'done'
// Settings and My player ask for it again with this event.
export const LEARN = 'learn-to-throw'
export const learnAgain = () => window.dispatchEvent(new Event(LEARN))

export const TRIES = 3     // at one dart, before the lesson moves on anyway

// `touch`: a finger, with the sight above it. `aim` is what lights up, `guide` whether the
// board says when to let go.
export const lesson = (touch) => [
  {
    title: 'First, aim', aim: 20,
    text: touch ? 'Put a finger on the board and slide it until the sight is on the lit 20. Lift it to throw.'
      : 'Move the sight to the lit 20. Press, hold for a moment, and let go to throw.',
  },
  {
    title: 'Now hold it', aim: 20, guide: true,
    text: `Keep ${touch ? 'your finger down' : 'the button down'} while the ring shrinks. Let go when it turns green, and the dart goes where you aim.`,
  },
  {
    title: 'On your own', aim: 'T20',
    text: 'Try the thin strip in the 20, the treble. It counts three times: 60 points with one dart.',
  },
]

// What to say about a dart of the lesson, and whether the next one may come.
// `bed` is from bedAt(), `how` how it was let go, `tries` how many darts this step has had.
export function verdict(step, bed, how, tries) {
  const on = bed === 'Miss' ? null : bed.replace(/^[TD](?=\d)/, '')
  if (step === 0) {
    if (!on) return { ok: tries >= TRIES, text: 'Just off the edge. Bring the sight further in.' }
    return { ok: true, text: on === '20' ? 'Straight into the 20!' : 'In the board with your first dart. Good start.' }
  }
  if (step === 1) {
    if (how === 'clean') return { ok: true, text: 'Green! That’s a clean throw.' }
    if (tries >= TRIES) return { ok: true, text: 'That takes practice. You’ve got the idea.' }
    return { ok: false, text: how === 'early' ? 'A bit soon. Wait for the green.' : 'A bit late. Let go as soon as it’s green.' }
  }
  return { ok: true, text: bed === 'T20' ? 'Treble 20! Sixty with one dart.' : on === '20' ? 'In the 20, and close to the treble.' : 'Hard to hit, that one. It’ll come.' }
}

// What to aim at with `left` to go when any dart may finish: { n, text }.
export function hint(left) {
  if (left <= 20) return { n: left, text: `Hit ${left} to win` }
  if (left === 25 || left === 50) return { n: 25, text: `Hit the ${left === 50 ? 'middle of the ' : ''}bull to win` }
  return { n: 20, text: left <= 40 ? `Hit 20 to leave ${left - 20}` : 'Aim for the 20s' }
}
