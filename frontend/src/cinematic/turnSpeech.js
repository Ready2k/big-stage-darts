// What the caller says as somebody's turn starts in the games that aren't 501 or
// the like: who it is, and what they need. Mode-aware, so every game has one.
import { namesApart } from './commentary.js'
import { requireCall } from './scoreSpeech.js'

const capital = (s) => s.charAt(0).toUpperCase() + s.slice(1)

// "D5", "DBL": as they are on the scoreboard, and how they are said.
const inWords = (target) => ({ DBL: 'any double', TRB: 'any treble', BULL: 'the bull', Bull: 'the bull', DBull: 'the bullseye' })[target]
  ?? String(target).replace(/^D(?=\d)/, 'double ')

// [what they are told, what goes between it and their name], or null for nothing.
function needs(game, p) {
  const st = p.state || {}
  switch (game.mode) {
    case 'Around the Clock':
      return st.target ? [`needs ${inWords(st.target)}`] : ['to throw']
    case 'Shanghai':
      return [`needs ${st.target ?? game.round}`]
    case 'Killer':
      if (st.out) return null
      return st.killer ? ['you\'re a killer', ', '] : [`arm on ${st.number ?? 'your number'}`, ', ']
    case 'Halve It':
      return [`${inWords(game.target ?? 'the target')}, or lose half`, ' — ']
    case 'Gotcha': {
      const need = (game.target_score ?? 0) - (p.score ?? 0)
      if (need <= 0) return ['to throw']
      if (namesApart()) return [need <= 170 ? requireCall(need).text.slice(0, -1) : 'to throw']   // these are recorded
      return [`needs ${need}`]
    }
    case 'Baseball':
      return [`inning ${game.target ?? game.round}`, ', ']
    case "Bob's 27":
      return st.out ? null : [`needs ${inWords(game.target ?? 'the double')}`]
    case 'Scram':
      return [st.role === 'blocker' ? 'kill the board' : 'fill your boots', ', ']
    default:
      return ['to throw']
  }
}

const apart = (what) => `${capital(what)}.`

export function turnLine(game, i) {
  const p = game?.players?.[i]
  const [what, link = ' '] = (p && needs(game, p)) ?? []
  if (!what) return null
  const name = p.name || 'Player'
  return namesApart() ? `<speak>${name}. <break time="50ms"/> ${apart(what)}</speak>` : `${name}${link}${what}`
}

// All of it without the names, for the app's recordings.
export function turnLines() {
  const n = (count) => Array.from({ length: count }, (_, i) => i + 1)
  const all = [
    ...n(20).flatMap((t) => [['Around the Clock', { target: t }], ['Killer', { number: t }], ['Baseball', {}, { target: t }], ["Bob's 27", {}, { target: `D${t}` }]]),
    ['Around the Clock', { target: 'Bull' }], ["Bob's 27", {}, { target: 'DBull' }], ['Killer', {}], ['Killer', { killer: true }],
    ...['20', '16', 'DBL', '17', '18', 'TRB', '19', 'BULL'].map((target) => ['Halve It', {}, { target }]),
    ['Scram', { role: 'blocker' }], ['Scram', { role: 'scorer' }], ['Cricket', {}],
  ]
  return [...new Set(all.map(([mode, state, game]) => apart(needs({ mode, ...game }, { state })[0])))].map((text) => ({ text, delivery: 'plain' }))
}
