// Lines to record besides the scores and the show (scripts/make_caller_pack.py):
// `setLines` for everybody, and `appLines` and the names for the iPhone and iPad
// app only, which has no voice model and can say nothing else.
import { AVATARS } from '../config/avatars.js'
import { TOUR_AVATARS, TOUR_PERSONAS } from '../config/tour.js'
import { GAMES } from '../config/games.js'
import { rulesFor } from '../gameRules.js'
import { appCommentary } from './commentary.js'
import { RULES_RATE, gameLines } from './gameSpeech.js'
import { nickLine } from './showSpeech.js'
import { partsOf } from './ssml.js'
import { turnLines } from './turnSpeech.js'


// The rules of every game as Play.jsx can set it up.
const RULES = [
  ...[301, 501, 701].flatMap((start_score) => ['straight', 'double', 'master'].flatMap((check_in) =>
    [true, false].map((double_out) => ({ mode: 'X01', start_score, check_in, double_out })))),
  ...[5, 8, 10].map((rounds) => ({ mode: 'Count Up', rounds })),
  ...[201, 301, 501].map((target_score) => ({ mode: 'Gotcha', target_score })),
  { mode: 'Killer', arm_mode: 'double' }, { mode: 'Killer' },
  ...GAMES.filter(([group]) => group !== 'Party games').flatMap(([, games]) => games.map(([mode]) => ({ mode })))
    .filter(({ mode }) => !['301', '501', '701', 'Count Up', 'Gotcha', 'Killer'].includes(mode)),
]

// Lines as [{ text, speed }], once each, without the bits where only a name was.
const parts = (lines) => [...new Map(lines.flatMap((l) => partsOf(l.text, l))
  .filter((p) => /\w/.test(p.text)).map((p) => [p.text, { text: p.text, speed: p.speed }])).values()]

export const setLines = () => parts([
  ...RULES.map((game) => ({ text: rulesFor(game).say, rate: RULES_RATE })),
  ...[...AVATARS, ...TOUR_PERSONAS].flatMap((p) => [nickLine(p.name), ...(p.catchphrase ? [{ text: p.catchphrase, delivery: 'excited' }] : [])]),
  ...gameLines(),
  { text: 'Beautiful throwing! Keep that going.', delivery: 'excited' },   // Settings, "Test voice"
])

export const appLines = () => parts([...appCommentary(), ...turnLines()])

// Computer players, and what players are called before they type a name.
export const FIXED_NAMES = [...Object.keys(TOUR_AVATARS), ...Array.from({ length: 8 }, (_, i) => `Player ${i + 1}`), 'Player']
// How names are asked for: called, and said.
export const nameParts = (names) => [...new Set([...FIXED_NAMES, ...names].map((n) => n.toLowerCase()))]
  .flatMap((n) => [{ text: `${n}!`, speed: 0.85 }, { text: `${n}.`, speed: 0.94 }])
