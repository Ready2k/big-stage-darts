// Plays by itself, to test the app where nobody can touch it: GitHub's simulated
// iPhone (.github/workflows/ios.yml). Opened with ?try, which only test builds do.
// Writes how it went to tryout.json, next to the saved files.
import { getState } from './engine'
import { saveFile } from './files'

const NAME = 'Tryout'       // App.jsx has let them in
const T20 = [0, 103], T7 = [-60.5, -83.3], D20 = [0, 166]
const nap = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
async function until(what, check) {
  for (let i = 0; i < 600; i++) {
    const found = check(getState())
    if (found) return found
    await nap(100)
  }
  throw new Error(`Waited a minute for ${what}`)
}

// A perfect leg of 301 against the computer: four treble 20s, treble 7, double 20.
async function play(ask, name) {
  const must = async (path, body = {}) => {
    const { error } = await ask(path, body)
    if (error) throw new Error(`${path}: ${error}`)
  }
  await must('setup', { mode: '301', level: 'Beginner', computer: true, double_out: true })
  await must('start')
  await until('the rules', (s) => s.party.intro === 'cards')
  await must('go', { stage: 'cards' })
  for (;;) {
    const game = await until('my turn', ({ game: g }) =>
      g && (g.over || (g.players[g.current].name === name && (g.turn.length || g.arcade.pulled))) && g)
    if (game.over) return game
    const { score } = game.players[game.current]
    const [x_mm, y_mm] = score === 40 ? D20 : score === 61 ? T7 : T20
    await must('throw', { x_mm, y_mm, seq: game.dart_seq })
    await until('the dart', (s) => s.game.dart_seq > game.dart_seq)
  }
}

export async function tryout(ask) {
  const result = { ok: false }
  try {
    const begun = Date.now()
    const game = await play(ask, NAME)
    const { data: stats } = await ask('stats')
    const { data: session } = await ask('practice')
    const { data: career } = await ask('career')
    Object.assign(result, {
      ok: game.winner === NAME && stats.played >= 1 && !!session.title && !!career.name,
      winner: game.winner, played: stats.played, coach: session.title, tour: career.name,
      seconds: Math.round((Date.now() - begun) / 1000),
    })
  } catch (e) {
    result.error = String(e)
  }
  saveFile('tryout.json', JSON.stringify(result))
}
