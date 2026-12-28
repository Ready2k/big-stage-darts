// What the board says in the classic games: every dart gets a word, what lights up is
// what counts, and nothing reads "undefined". Plays 99 matches with the real rules
// (games_played.py), so it needs Python. Run: node tests/test_play.mjs
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { parseHitLabel } from '../frontend/src/gameInfo.js'
import { newsOf, numbersOf, progressOf, stakeOf, targetsOf } from '../frontend/src/play/read.js'

let failed = 0
const check = (name, bad) => {
  console.log(`  ${bad.length ? 'FAIL' : 'OK '} ${name}`)
  if (bad.length) { failed++; console.log(`       ${bad.length} times, such as ${bad[0]}`) }
}
const python = process.env.PYTHON ?? (process.platform === 'win32' ? 'python' : 'python3')
const run = spawnSync(python, [fileURLToPath(new URL('./games_played.py', import.meta.url))], { encoding: 'utf8', maxBuffer: 1e9 })
if (run.status) { console.log(run.stderr); process.exit(1) }
const matches = run.stdout.trim().split('\n').map((l) => JSON.parse(l))

const BED = /^([SDT](\d|1\d|20)|[DT]\*|Bull|DBull)$/
// Whether a dart is in one of the lit targets.
function lit(targets, label) {
  const h = parseHitLabel(label)
  if (!h?.mult) return false
  if (h.num === 25) return targets.includes(25) || targets.includes(h.mult === 2 ? 'DBull' : 'Bull')
  return targets.includes(h.num) || targets.includes(`${' SDT'[h.mult]}${h.num}`) || targets.includes(`${' SDT'[h.mult]}*`)
}

const wrong = { silent: [], words: [], beds: [], dark: [], unlit: [], stake: [], far: [], numbers: [], caught: [] }
const banners = new Set()
let darts = 0
for (const states of matches) {
  for (let i = 1; i < states.length; i++) {
    const [prev, game] = [states[i - 1], states[i]], dart = game.display_turn.at(-1), mode = game.mode
    const at = `${mode}, dart ${i}: ${dart.label} (${game.message})`
    darts++
    const news = newsOf(prev, game), targets = targetsOf(prev)
    if (!news) { wrong.silent.push(at); continue }
    if (/undefined|NaN|null/.test(JSON.stringify([news.text, news.end ?? '']))) wrong.words.push(at)
    if (news.end) banners.add(`${mode}: ${news.end.text}`)
    for (const t of targets) if (typeof t === 'string' ? !BED.test(t) : !(t >= 1 && t <= 20 || t === 25)) wrong.beds.push(`${at}: ${t}`)
    // In these every dart scores, so only the finish and rivals light up.
    if (!['X01', 'Gotcha', 'Count Up'].includes(mode)) {
      const on = lit(targets, dart.label), did = !['flat', 'bad'].includes(news.tone)
      if (on && !did) wrong.dark.push(at)
      // Not lit but worth something: a closed number that still pays, your own bed
      // on the way to a Shanghai.
      if (!on && did && !/ wins!$/.test(news.text) && !['Cricket', 'Shanghai'].includes(mode)) wrong.unlit.push(at)
    }
    const stake = stakeOf(game)
    if (stake && (/undefined|NaN|null/.test(stake.text) || stake.text.length > 36)) wrong.stake.push(`${mode}: ${stake.text}`)
    if (mode === 'Gotcha' && stake && !game.over) {
      const me = game.players[game.current], by = Number(stake.text.match(/^\d+/)?.[0])
      if (!game.players.some((p) => p !== me && p.score === me.score + by && stake.text.endsWith(p.name))) wrong.caught.push(stake.text)
    }
    for (const p of game.players) { const far = progressOf(game, p); if (!(far >= 0 && far <= 1)) wrong.far.push(`${at}: ${far}`) }
    for (const [n, b] of Object.entries(numbersOf(game, ['#111', '#222']))) if (!(n >= 1 && n <= 20) || !b.dead && !b.fill) wrong.numbers.push(`${at}: ${n}`)
  }
}
console.log(`${matches.length} matches, ${darts} darts`)
check('every dart gets a word', wrong.silent)
check('the words make sense', wrong.words)
check('only real beds light up', wrong.beds)
check('a dart in what was lit counts', wrong.dark)
check('and what counts was lit', wrong.unlit)
check('what is at stake is short and makes sense', wrong.stake)
check('Gotcha: the catch it promises is right', wrong.caught)
check('nobody is more than all the way there', wrong.far)
check('badges are on real numbers', wrong.numbers)
check('each banner came up', ['X01: 1', 'Gotcha: Gotcha!', 'Baseball: Extra innings!', 'Killer: Armed!', 'Killer: Knocked out!', 'Halve It: Halved!', "Bob's 27: Bust out!", 'Scram: Swap!']
  .filter((b) => ![...banners].some((x) => x.startsWith(b))))
check('an undo says nothing', newsOf(matches[0][3], matches[0][2]) ? ['one'] : [])
console.log(failed ? `${failed} failed` : 'all good')
process.exit(failed ? 1 : 0)
