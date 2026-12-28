// What the caller says, when the commentator is supportive, and whether the
// recordings still match the wording. Run from the repo root: node tests/test_caller.mjs
import { execFileSync } from 'node:child_process'
import { readFileSync, statSync } from 'node:fs'
import { callerLines, numberWords, requireCall, routeCall, visitCall } from '../frontend/src/cinematic/scoreSpeech.js'
import { THROWS_FIRST, faceOffLine, nextLine, nextUpLine, showLines, wonLine } from '../frontend/src/cinematic/showSpeech.js'
import { PUB, pubCalls } from '../frontend/src/cinematic/pubSpeech.js'
import { GAMES } from '../frontend/src/config/games.js'
import { HOW_TO, PITCH, isPub } from '../frontend/src/pub/rules.js'
import { appLines, nameParts, setLines } from '../frontend/src/cinematic/appSpeech.js'
import { findClip } from '../frontend/src/cinematic/clips.js'
import { commentatorLines, keepNamesApart, pickLine } from '../frontend/src/cinematic/commentary.js'
import { shapeVoice } from '../frontend/src/cinematic/shapeVoice.js'
import { supportFor } from '../frontend/src/cinematic/support.js'
import { partsOf } from '../frontend/src/cinematic/ssml.js'
import { turnLine } from '../frontend/src/cinematic/turnSpeech.js'
import { KOKORO_VOICES, asSpoken, voiceFor } from '../frontend/src/cinematic/voices.js'

let failed = 0
const check = (name, ok) => { console.log(`  ${ok ? 'OK  ' : 'FAIL'}  ${name}`); if (!ok) failed++ }

check('route in words', routeCall(['T19', 'D10']).text === 'Triple nineteen, double ten.')
check('singles and bulls', routeCall(['17', 'Bull', 'DBull']).text === 'Single seventeen, outer bull, bullseye.')
check('numbers', numberWords(170) === 'one hundred and seventy' && numberWords(97) === 'ninety-seven' && numberWords(301) === 'three hundred and one')
check('requires', requireCall(40).text === 'You require forty.')
check('nothing scored', visitCall(0).text === 'No score!' && visitCall(60, { bust: true }).text === 'No score!')
check('oche rhymes with hockey', asSpoken('Oche! To the oche, not the ocher.') === 'Ockey! To the ockey, not the ocher.')
check('energy follows the score', ['low', 'plain', 'lift', 'big', 'roar'].join() === [26, 60, 100, 140, 180].map((n) => visitCall(n).delivery).join())
check('commentator is someone else', KOKORO_VOICES.every((v) => v.mate !== v.id && voiceFor('mate', v.id) === v.mate))
check('the coach is neither of them', KOKORO_VOICES.every((v) => ![v.id, v.mate].includes(voiceFor('coach', v.id))))
check('a phone keeps its voice', voiceFor('phone:Sam', 'bm_george') === voiceFor('phone:Sam', 'bm_george') && voiceFor('phone:Sam', 'bm_george') !== 'bm_george')

check('the third player is nobody’s opponent', nextLine('large', 2).text.includes('opponent') && !nextLine('large', 3).text.includes('opponent'))
check('legs are counted', wonLine('leg', 3).text === 'And the third leg...' && wonLine('set', 40).text === 'And the latest set...')
check('the face-off knows the record', new Set([{ never_met: true }, { a_wins: 2, b_wins: 2 }, { a_wins: 1, b_wins: 2 }].map((h) => faceOffLine(h).text)).size === 3)
{
  const recorded = new Set(showLines().map((l) => l.text))
  check('every leg and set can be called', Array.from({ length: 30 }, (_, i) => i + 1).every((n) => recorded.has(wonLine('leg', n).text) && recorded.has(wonLine('set', n).text)))
  check('so can the next one', recorded.has(THROWS_FIRST.text) && nextUpLine('leg', 2).text === 'Second leg.' && nextUpLine('leg', 12).text === 'Next leg.'
    && [1, 9, 10, 30].every((n) => recorded.has(nextUpLine('leg', n).text) && recorded.has(nextUpLine('set', n).text)))
}

// The party games: what is said about each thing a dart can do.
{
  const g = (mode, moment, table = {}, extra = {}) => pubCalls({ mode, moment, table, round: 1, current: 0, turn: [], ...extra })
  const said = (...a) => g(...a).map((l) => l.text).join(' ')
  check('golf counts against par', said('Crazy Golf', { end: 'in', strokes: 2, under: -1, done: true, holed: true }) === PUB.birdie.text)
  check('a hole in one', said('Crazy Golf', { end: 'in', strokes: 1, under: -1, done: true, holed: true }) === PUB.ace.text)
  check('the safe says which way', said('The Cellar Job', { end: 'hot', turn: -1 }, { noise: 1, wakes: 24 }) === `${PUB.hot.text} ${PUB.anticlockwise.text}`)
  check('an open safe is not a turn', said('The Cellar Job', { end: 'open', turn: 0 }, { noise: 1, wakes: 24 }) === PUB.click.text)
  check('a tight pen', said('Woolly Jumpers', { end: 'pen', times: 3 }, { rounds: 8 }) === PUB.tight.text)
  check('a missed barrel', said('Barrel Hunt', { end: 'miss' }) === PUB.rats.text && !said('Barrel Hunt', { end: 'rolled' }))
  check('every party game has rules', GAMES.find(([s]) => s === 'Party games')[1].every(([id]) => isPub(id) && HOW_TO[id] && PITCH[id]))
}

const visit = (points, extra = {}) => ({
  mode: 'X01', dart_seq: 6, current: 1, last_thrower: 0, turn: [], message: '', players: [{ name: 'Sam', score: 400 }, { name: 'Kim', score: 380 }],
  display_turn: points.map((p) => ({ points: p, label: String(p) })), ...extra })
const support = (game) => supportFor({}, game, () => 0)
check('low score', support(visit([5, 1, 1])) === 'supportLow')
check('good score', support(visit([20, 20, 20])) === 'supportGood')
check('coming back', support(visit([20, 20, 20], { players: [{ name: 'Sam', score: 400 }, { name: 'Kim', score: 100 }] })) === 'supportChase')
check('a head start is not a lead', support(visit([20, 20, 20], { start_score: 501, handicap: true,
  players: [{ name: 'Sam', score: 441, start: 501 }, { name: 'Kim', score: 220, start: 220 }] })) === 'supportGood')
check('bust', support(visit([20], { message: 'BUST!' })) === 'supportBust')
check('a ton has its own line', support(visit([60, 20, 20])) === null)
check('nothing for the computer', support(visit([5, 1, 1], { players: [{ name: 'AI', score: 400, is_ai: true }, { name: 'Kim', score: 380 }] })) === null)
check('not every time', supportFor({}, visit([5, 1, 1]), () => 0.99) === null)

// A steady 150 Hz buzz.
const buzz = Float32Array.from({ length: 24000 }, (_, i) => ((i % 160) / 160 - 0.5) * 0.6)
check('unchanged when asked for nothing', shapeVoice(buzz, 24000) === buzz)
check('holding makes it longer', shapeVoice(buzz, 24000, { hold: 2 }).length > 30000)
check('raising keeps the length', Math.abs(shapeVoice(buzz, 24000, { pitch: [1.2] }).length - 24000) < 500)
check('silence is safe', shapeVoice(new Float32Array(5000), 24000, { hold: 2 }).length === 5000)

const routes = JSON.parse(execFileSync('python3', ['-c', `
import json, sys; sys.path.insert(0, "src"); import checkout
print(json.dumps(sorted({tuple(r) for o in (True, False) for s in range(1, 181) for d in (1, 2, 3) if (r := checkout.suggest(s, d, o))})))`]))
const keyOf = (l) => `${l.speed}|${l.text}`
const wanted = [...[...callerLines(routes), ...showLines(), ...commentatorLines()].flatMap((l) => partsOf(l.text, l)), ...setLines()].map(keyOf)
const names = readFileSync('scripts/first_names.txt', 'utf8').trim().split(/\s+/)
for (const { id } of KOKORO_VOICES.filter((v) => v.pack)) {
  const index = JSON.parse(readFileSync(`frontend/public/voices/${id}.json`))
  const missing = [...new Set(wanted)].filter((w) => !index[w])
  check(`${id} has every line recorded${missing.length ? ` (missing ${missing.length}, e.g. ${missing[0]})` : ''}`, !missing.length)
  check(`${id} is complete`, statSync(`frontend/public/voices/${id}.bin`).size === Object.values(index).reduce((n, [, size]) => n + size, 0))

  // The iPhone and iPad app leaves out what it has no recording of.
  const own = JSON.parse(readFileSync(`ios/voices/${id}.app.json`))
  const packs = [{ index }, { index: own }]
  const found = (l) => findClip(packs, l.speed, l.text)
  const silent = [...appLines(), ...nameParts(names)].filter((l) => !found(l))
  check(`${id} has the app's lines and names${silent.length ? ` (missing ${silent.length}, e.g. ${keyOf(silent[0])})` : ''}`, !silent.length)
  check(`${id}'s own file for the app is complete`, statSync(`ios/voices/${id}.app.bin`).size === Object.values(own).reduce((n, [, size]) => n + size, 0))
  const same = (a, b) => found({ speed: 1, text: a })?.[0] === own[b]
  check(`${id} knows names`, same('SAM!', '0.85|sam!') && same('Sam Jones.', '0.94|sam.') && same('The Hammer.', '0.94|the hammer.') && !found({ speed: 1, text: 'Zzyzx.' }) && !found({ speed: 1, text: 'What a day!' }))
}

// In the app every line about a player has to survive without the name.
keepNamesApart()
{
  const said = new Set([...appLines(), ...setLines(), ...callerLines([]).flatMap((l) => partsOf(l.text, l))].map((l) => l.text))
  const whole = (text) => partsOf(text).every((p) => p.text.replace(/[.!]$/, '') === 'Sam' || said.has(p.text))
  const ctx = { name: 'Sam', victim: 'Sam', leader: 'Sam', foe: 'Sam', label: 'Bull' }
  const events = ['turnIntro', 'visitTotal', 'checkoutMissClose', 'checkoutMiss', 'supportLow', 'supportGood', 'supportChase', 'supportBust', 'halved', 'gotchaCatch', 'leadChange', 'killerArm', 'eliminated', 'cricketClose', 'nemesis', 'win']
  const lost = events.flatMap((e) => Array.from({ length: 60 }, () => pickLine(e, ctx))).filter((l) => !l || !whole(l))
  check(`the app's remarks are all recorded${lost.length ? ` (${lost[0]})` : ''}`, !lost.length)
  const turns = [['Around the Clock', { target: 'Bull' }], ['Shanghai', { target: 20 }], ['Killer', { number: 7 }], ['Killer', { killer: true }], ['Cricket', {}],
    ['Halve It', {}, { target: 'TRB' }], ['Gotcha', {}, { target_score: 301 }], ['Gotcha', {}, { target_score: 40 }], ['Baseball', {}, { target: 9 }], ["Bob's 27", {}, { target: 'DBull' }], ['Scram', { role: 'blocker' }]]
  const unsaid = turns.map(([mode, state, game]) => turnLine({ mode, ...game, players: [{ name: 'Sam', state }] }, 0)).filter((l) => !whole(l))
  check(`so is whose turn it is${unsaid.length ? ` (${unsaid[0]})` : ''}`, !unsaid.length)
}
process.exit(failed ? 1 : 0)
