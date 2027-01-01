// The iPhone app's game, without a phone: the packed Python, asked what its pages ask.
// Pack it first: cd frontend && npm run build:ios. Run: node tests/test_iphone_game.mjs
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const WEB = path.join(path.dirname(path.dirname(fileURLToPath(import.meta.url))), 'ios', 'web')
const { loadPyodide } = await import(path.join(WEB, 'pyodide', 'pyodide.mjs'))
const sources = JSON.parse(fs.readFileSync(path.join(WEB, 'game.json')))
const nap = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

let passed = 0, failed = 0
const check = (name, ok) => {
  console.log(`  ${ok ? 'OK ' : 'FAIL'} ${name}`)
  if (ok) passed++
  else failed++
}

// As in engine.worker.js, from the saved files of an earlier run.
async function open(saved) {
  const py = await loadPyodide({ packageCacheDir: path.join(WEB, 'pyodide') + '/', stdout: () => {}, stderr: (t) => console.log('   ', t) })
  await py.loadPackage('numpy', { checkIntegrity: false, messageCallback: () => {} })
  const write = (name, text) => { py.FS.mkdirTree(path.dirname(name)); py.FS.writeFile(name, text) }
  for (const [name, text] of Object.entries(sources)) write(`/game/${name}`, text)
  py.FS.mkdirTree('/data')
  for (const [name, text] of Object.entries(saved)) write(`/data/${name}`, text)
  py.runPython('import os, sys; os.chdir("/data"); sys.path[:0] = ["/game/app/stand_ins", "/game/app", "/game/src"]')
  const game = py.pyimport('phone_game')
  const phone = { state: null, main: null, files: { ...saved }, show: (which) => game.show(which) }
  await game.start((s) => { phone.state = JSON.parse(s) }, (s) => { phone.main = JSON.parse(s) }, (name, text) => { phone.files[name] = text })
  phone.ask = async (what, body) => JSON.parse(await game.ask(what, body && JSON.stringify(body)))
  phone.until = async (test) => {
    for (let i = 0; i < 300; i++) { if (phone.state && test(phone.state)) return true; await nap(50) }
    return false
  }
  phone.routes = py.runPython('import party; [p for (m, p) in party.app.routes if m == "GET"]').toJs()
  return phone
}

let phone = await open({})
check('someone joins without a code', (await phone.ask('join', { name: 'Sam' })).data?.name === 'Sam')
check('and is told they are on their own', await phone.until((s) => s.party.alone && s.party.people[0]?.online))
for (const route of phone.routes.filter((r) => r.startsWith('/api/'))) {
  check(`${route} answers`, 'data' in await phone.ask(route.slice(5)))
}
check('a mistake is explained', (await phone.ask('setup', { mode: 'Chess' })).error === 'unknown mode')

const games = ['301', '501', '701', 'Cricket', 'Killer', 'Shanghai', 'Around the Clock', 'Count Up', 'Halve It', 'Gotcha',
  'Baseball', "Bob's 27", 'Scram', 'Crazy Golf', 'The Cellar Job', 'Barrel Hunt', 'Woolly Jumpers']
for (const mode of games) {
  await phone.ask('setup', { mode })
  const { error } = await phone.ask('start', {})
  let ok = !error && await phone.until((s) => s.party.intro === 'cards')
  await phone.ask('go', { stage: 'cards' })
  if (mode === 'Killer') {
    ok &&= await phone.until((s) => s.party.intro === 'spin' && s.game.players[1].state.spun)
    await phone.ask('spin', {})
    ok &&= !(await phone.ask('go', { stage: 'spin' })).error
  }
  // The Cellar Job draws who starts. When it's the computer, it throws the first dart itself.
  const { players, current } = phone.state.game
  if (!players[current].is_ai) ok &&= !(await phone.ask('throw', { x_mm: 0, y_mm: 103, seq: 0 })).error
  ok &&= await phone.until((s) => s.game?.dart_seq >= 1)
  await phone.ask('end', {})
  await phone.until((s) => !s.game)
  check(`${mode}: rules, then a dart`, ok)
}

// The main screen's pages, as an iPad has them.
const now = (check) => phone.until(() => phone.main && check(phone.main))
const main = async (what, body) => (await phone.ask(what, body)).data
phone.show('main')
const pair = [{ name: 'Sam' }, { name: 'Ellie' }]
check('the main screen hears of a game', (await main('game/new', { players: pair, mode: 'X01', start_score: 301, legs_to_win: 1, sets_to_win: 1, venue: 'club' })).venue === 'club'
  && await now((s) => s.players?.length === 2))
await nap(300)
check('and shows its own introductions', phone.state.party.intro === null)
await main('arcade/throw', { x_mm: 0, y_mm: 103, seq: 0 })
check('a dart scores there', await now((s) => s.dart_seq === 1 && s.players[0].score === 241))
check('and stands', (await phone.ask('game/undo', {})).error && phone.main.dart_seq === 1)
check('a stale dart is refused', (await phone.ask('arcade/throw', { x_mm: 0, y_mm: 0, seq: 7 })).error?.includes('can’t be thrown'))
await main('game/new', { players: pair, mode: 'Barrel Hunt' })
check('answers can depend on the address', (await main('game/secret?name=Sam')).barrels?.length > 0)
await main('tournament/new', { players: pair, mode: 'X01', start_score: 301 })
check('there are cups', await now((s) => s.tournament))
for (const route of ['config', 'history?limit=5', 'leaderboard', 'stats/players', 'stats/player?name=Sam', 'coach/players', 'coach?name=Sam',
  'tour?name=Sam', 'ratings', 'highlights', 'h2h?a=Sam&b=Ellie']) check(`/api/${route} answers`, 'data' in await phone.ask(route))
await main('tournament/end', {})
await main('game/end', {})
await now((s) => !s.players)
phone.show('phone')

// Somebody's first game: no cards in the way, and nothing kept of it.
phone.show('phone')
const before = Object.keys(phone.files).length
await main('game/new', { players: [{ name: 'You' }, { name: 'Dave Next Door', is_ai: true, ai_level: 17 }], mode: 'X01', start_score: 101,
  double_out: false, legs_to_win: 1, sets_to_win: 1, warm_up: true })
await now((s) => s.players?.[0].name === 'You' && s.dart_seq === 0)
await nap(300)
check('a first game starts without the rules card', phone.state.party.intro === null)
for (const [x_mm, y_mm, seq] of [[0, 103, 0], [0, 134, 1], [0, 134, 2]]) await main('arcade/throw', { x_mm, y_mm, seq })
check('Dave throws back', await now((s) => s.dart_seq >= 4))
await now((s) => s.players[s.current].name === 'You' && s.arcade.pulled)
await main('arcade/throw', { x_mm: 134 * Math.sin(Math.PI / 10), y_mm: 134 * Math.cos(Math.PI / 10), seq: phone.main.dart_seq })
check('and any dart can win it', await now((s) => s.over && s.winner === 'You'))
await nap(1200)
check('nothing of it is saved', Object.keys(phone.files).length === before && (await main('history')).every((m) => m.winner !== 'You'))
await main('game/end', {})
await now((s) => !s.players)

// The tour is open to somebody who hasn't thrown a dart.
const tour = async () => (await phone.ask('career')).data
const { average, needs, venues } = await tour()
check('the road is open at once', needs === undefined && venues[0].open && venues[0].route[0].name === 'Dave Next Door')
check('the tour starts', !(await phone.ask('career/play', { venue: 0 })).error)
await phone.until((s) => s.game?.tour)
for (let seq = 0; seq < 6; seq++) {
  await phone.until((s) => s.game.current === 0 && (s.game.turn.length || s.game.arcade.pulled) && s.game.dart_seq >= seq)
  await phone.ask('throw', { x_mm: 0, y_mm: 103, seq: phone.state.game.dart_seq })
  await nap(150)
}
await nap(1200)
check('darts are saved', Object.entries(phone.files).some(([name, text]) => name.startsWith('arcade/throws/') && text.includes('"x":')))

const { files } = phone
phone = await open(files)
await phone.ask('join', { name: 'Sam' })
check('and still count after a restart', (await tour()).average > average + 5)

console.log(`\n${passed} passed, ${failed} failed`)
process.exit(failed ? 1 : 0)
