// Plays by itself, to test the app where nobody can touch it: GitHub's simulated
// iPhone and iPad (.github/workflows/ios.yml). Opened with ?try, which only test
// builds do. Writes how it went to tryout.json, next to the saved files.
import { IS_PHONE, sideways, turn } from './device'
import { getMain, getState } from './engine'
import { saveFile } from './files'
import { heard } from '../cinematic/audio'

const NAME = 'Tryout'       // on an iPhone, App.jsx has let them in
const T20 = [0, 103], T7 = [-60.5, -83.3], D20 = [0, 166]
const nap = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
async function until(what, check) {
  for (let i = 0; i < 600; i++) {
    const found = check()
    if (found) return found
    await nap(100)
  }
  throw new Error(`Waited a minute for ${what}`)
}

const button = (text) => [...document.querySelectorAll('button')].find((b) => b.textContent.includes(text))
const press = async (text) => (await until(`the button “${text}”`, () => button(text))).click()

// A perfect leg of 301: four treble 20s, treble 7, double 20. `now()` is the game.
async function leg(now, name, toss) {
  for (;;) {
    const game = await until('my turn', () => {
      const g = now()
      return g?.players && (g.over || (g.players[g.current].name === name && (g.turn.length || g.arcade.pulled))) && g
    })
    if (game.over) return game
    const { score } = game.players[game.current]
    const [x_mm, y_mm] = score === 40 ? D20 : score === 61 ? T7 : T20
    await toss({ x_mm, y_mm, seq: game.dart_seq })
    await until('the dart', () => now().dart_seq > game.dart_seq)
  }
}

export async function tryout(ask) {
  const result = { ok: false, device: IS_PHONE ? 'iPhone' : 'iPad' }
  const must = async (path, body) => {
    const { data, error } = await ask(path, body)
    if (error) throw new Error(`${path}: ${error}`)
    return data
  }

  // The main screen, pressed through as a player would: the show, the rules, a match.
  const show = async (name) => {
    await press('301')
    await press('One game')
    await press('Start 301')
    await until('the show', () => document.querySelector('canvas'))
    await nap(25000)     // long enough to hear the names and the arena
    await press('Skip to rules')
    await press('Let’s play')
    await until('the board', () => document.querySelector('.cin-board'))
    await nap(4000)
    const board = document.querySelector('.cin-board').getBoundingClientRect()
    result.show = { page: [innerWidth, innerHeight], screen: [screen.width, screen.height], board: Math.round(board.width),
      edge: getComputedStyle(document.querySelector('.cin-bar')).paddingLeft }
    const game = await leg(getMain, name, (dart) => must('arcade/throw', dart))
    await until('the result', () => button('Play again') ?? button('Rematch') ?? button('Skip to the result'))
    // An iPad shows it sideways and fills the screen, whatever version was there before.
    const long = Math.max(screen.width, screen.height), short = Math.min(screen.width, screen.height)
    result.full = IS_PHONE || (innerWidth === long && innerHeight > short - 50)
    return game.winner === name && board.bottom <= innerHeight && result.full
  }

  try {
    const begun = Date.now()
    if (IS_PHONE) {
      await must('setup', { mode: '301', level: 'Beginner', computer: true, double_out: true })
      await must('start', {})
      await until('the rules', () => getState().party.intro === 'cards')
      await must('go', { stage: 'cards' })
      result.upright = (await leg(() => getState().game, NAME, (dart) => must('throw', dart))).winner === NAME
      result.coach = (await must('practice')).title
      result.tour = (await must('career')).name
      await must('end', {})
      turn('sideways')
      await until('the phone to turn', sideways)
    }
    const name = IS_PHONE ? NAME : 'Player 1'
    result.ok = await show(name) && result.upright !== false
    result.played = (await must('history')).length
    result.sound = (await fetch('/voices/bm_george.json')).ok && !!new AudioContext()
    // Everything said was a recording, but for the made-up name.
    result.heard = heard
    result.ok &&= heard.recorded > 5 && heard.missing.every((line) => line.includes(NAME))
    result.seconds = Math.round((Date.now() - begun) / 1000)
  } catch (e) {
    result.ok = false
    result.error = String(e)
  }
  saveFile('tryout.json', JSON.stringify(result))
}
