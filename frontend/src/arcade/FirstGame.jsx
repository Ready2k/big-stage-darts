// The first thing a new player sees in arcade mode: three guided darts, then a 101 against
// Dave Next Door, and only then who they are. The lesson is played here on the page; the
// match is a real one, but counts for nothing (`warm_up` in src/detect.py).
import { useEffect, useEffectEvent, useRef, useState, useSyncExternalStore } from 'react'
import Caricature from '../art/Caricature'
import { bedAt } from '../boardMm'
import { sound, unlockAudio } from '../cinematic/audio'
import { BOARD_HALF, toBoardDarts } from '../cinematic/geometry'
import { visitCall } from '../cinematic/scoreSpeech'
import Avatar from '../components/Avatar'
import { post } from '../config/api'
import { AVATARS, getAvatar } from '../config/avatars'
import { COACH_LOOK, COACH_NAME } from '../config/coach'
import { TOUR_AVATARS } from '../config/tour'
import { dartsPulled, lastThrower } from '../gameInfo'
import GameBoard from '../play/GameBoard'
import Hurry from './Hurry'
import Oche from './Oche'
import { setHandLevel } from './aim'
import { DAVE, FIRST_MATCH, ME, hint, lesson, noteFirst, verdict } from './first'

const BELOW = 80            // mm under the board for a finger, on a phone held upright
const READ = 1900           // ms to read what a guided dart did
const LOOK = 1700           // and to see the last dart of the match
const PRESETS = AVATARS.filter((a) => !a.isNemesis)
const MINE = PRESETS[0]
const dave = getAvatar(TOUR_AVATARS[DAVE])

const TOUCH = window.matchMedia('(pointer: coarse)').matches
const PORTRAIT = window.matchMedia('(orientation: portrait)')
const onTurn = (fn) => { PORTRAIT.addEventListener('change', fn); return () => PORTRAIT.removeEventListener('change', fn) }

const POINTS = (bed) => (bed === 'Miss' ? 0 : bed === 'DBull' ? 50 : bed === 'Bull' ? 25 : Number(bed.replace(/\D/g, '')) * ({ T: 3, D: 2 }[bed[0]] ?? 1))

// The board with the hand over it, as big as the place it is put in allows.
function Board({ game, darts, aim, wait, guide, onThrow, onRelease, hurry }) {
  const below = useSyncExternalStore(onTurn, () => PORTRAIT.matches) && TOUCH ? BELOW : 0
  const shape = (2 * BOARD_HALF) / (2 * BOARD_HALF + below)
  return (
    <div className="min-h-0 min-w-0 [container-type:size] grid place-items-center">
      <div className="relative" style={{ width: `min(100cqw, ${100 * shape}cqh)`, aspectRatio: shape }}>
        <div className="relative aspect-square"><GameBoard game={game} darts={darts} targets={aim ? [aim] : []} quiet /></div>
        <Oche game={game} half={BOARD_HALF} below={below} look={MINE.look} wait={wait} guide={guide} onThrow={onThrow}
          onRelease={(how) => { if (how === 'clean') navigator.vibrate?.(10); sound.whoosh(); onRelease?.(how) }}
          onLand={() => { navigator.vibrate?.(25); sound.thud() }} />
        {hurry && <Hurry game={game} onHurry={() => post('/arcade/hurry')} />}
      </div>
    </div>
  )
}

// Words on one side of the board, or above it on a phone held upright.
function Scene({ figure, onSkip, skip = 'Skip', board, children }) {
  return (
    <main className="h-dvh overflow-hidden grid grid-rows-[auto_minmax(0,1fr)] landscape:grid-rows-1 landscape:grid-cols-[minmax(0,1fr)_minmax(0,min(56vw,100dvh))] gap-4 landscape:gap-8 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(0.75rem,env(safe-area-inset-bottom))] pl-[max(1.25rem,env(safe-area-inset-left))] pr-[max(1.25rem,env(safe-area-inset-right))]">
      <section aria-live="polite" className="relative min-h-0 flex flex-col gap-4 portrait:h-[13.5rem]">
        <button type="button" onClick={onSkip} className="self-end min-h-11 px-3 -my-2 font-semibold text-mute">{skip}</button>
        <div className="landscape:flex-1 min-h-0 flex flex-col landscape:justify-center gap-3">{children}</div>
        {figure && <div className="portrait:hidden side:hidden min-h-0 basis-2/5">{figure}</div>}
      </section>
      {board}
    </main>
  )
}

function Lesson({ onDone, onSkip }) {
  const steps = lesson(TOUCH)
  const [at, setAt] = useState({ step: 0, tries: 0 })
  const [said, setSaid] = useState(null)       // verdict() on the dart that has just landed
  const [dart, setDart] = useState(null)
  const [seq, setSeq] = useState(0)
  const how = useRef(null)
  const step = steps[at.step]
  const turn = dart ? [dart] : []
  const game = { mode: 'X01', players: [{ name: ME, score: 501 }], current: 0, dart_seq: seq, turn, display_turn: turn, arcade: { pulled: true }, message: '' }

  const score = async (x, y) => {
    const bed = bedAt(x, y), tries = at.tries + 1
    setDart({ label: bed, points: POINTS(bed), pos: [x, y] })
    setSeq(seq + 1)
    setAt({ ...at, tries })
    setSaid(verdict(at.step, bed, how.current, tries))
    return true
  }
  const next = useEffectEvent(() => {
    setSaid(null)
    setDart(null)
    if (!said.ok) return
    if (at.step === steps.length - 1) onDone()
    else setAt({ step: at.step + 1, tries: 0 })
  })
  useEffect(() => {
    if (!said) return undefined
    const timer = setTimeout(() => next(), READ)
    return () => clearTimeout(timer)
  }, [said])

  return (
    <Scene onSkip={onSkip} figure={<Caricature look={COACH_LOOK} pose={said?.ok ? 'proud' : 'idle'} framing="0 -22 200 222" className="h-full max-w-full" />}
      board={<Board game={game} darts={toBoardDarts(turn, undefined, MINE.look)} aim={said ? null : step.aim} wait={!!said} guide={!!step.guide}
        onThrow={score} onRelease={(h) => { how.current = h }} />}>
      <p className="font-semibold text-mute">{COACH_NAME}, your coach. Dart {at.step + 1} of {steps.length}</p>
      <h1 className="title">{said ? said.text : step.title}</h1>
      {!said && <p className="text-lg max-w-[40ch]">{step.text}</p>}
    </Scene>
  )
}

function Score({ name, avatar, left, on }) {
  return (
    <div className={`flex items-center gap-2.5 rounded-lg p-2 landscape:p-2.5 min-w-0 ${on ? 'bg-sisal text-ink' : 'bg-panel'}`}>
      <Avatar id={avatar} className="w-10 h-10 landscape:w-14 landscape:h-14" />
      <span className="flex-1 min-w-0 font-semibold leading-tight">{name}</span>
      <span className="font-score font-bold text-4xl landscape:text-6xl leading-none tabular-nums">{left}</span>
    </div>
  )
}

function Play({ game, onSkip }) {
  const mine = game.current === 0, mid = game.turn?.length > 0
  const shown = mid ? game.turn : dartsPulled(game) ? [] : game.display_turn ?? []
  const by = mid ? game.current : lastThrower(game)
  const bust = /BUST/.test(game.message ?? '') && !mid
  const tip = hint(game.players[0].score)

  // The caller, for both of them.
  const [seen, setSeen] = useState(0)
  if (game.dart_seq !== seen) setSeen(game.dart_seq)
  const heard = useEffectEvent(() => {
    if (!game.dart_seq) return
    if (by === 1) sound.thud()
    if (mid) return
    const call = visitCall(game.display_turn.reduce((sum, d) => sum + d.points, 0), { bust, legWon: game.over })
    sound.say(call.text, { delivery: call.delivery, priority: game.over })
    if (game.over && game.winner === ME) sound.cheer(true)
  })
  useEffect(() => { heard() }, [game.dart_seq])

  const line = game.over ? (game.winner === ME ? 'Game shot!' : 'Dave’s done it')
    : bust && shown.length ? `Too many! ${by ? 'Dave stays' : 'You stay'} on ${game.players[by].score}`
      : mine ? tip.text : 'Dave’s throwing'
  return (
    <Scene onSkip={onSkip} figure={<Caricature look={dave.look} pose={mine ? 'idle' : 'aim'} framing="0 -22 200 222" className="h-full max-w-full" />}
      board={<Board game={game} darts={toBoardDarts(shown, undefined, by ? dave.look : MINE.look)} aim={mine && !game.over ? (tip.n === 25 ? 25 : tip.n) : null}
        onThrow={async (x_mm, y_mm, seq) => !!(await post('/arcade/throw', { x_mm, y_mm, seq }))?.ok} hurry />}>
      <div className="grid grid-cols-2 landscape:grid-cols-1 gap-2">
        <Score name="You" avatar={MINE.id} left={game.players[0].score} on={mine && !game.over} />
        <Score name="Dave" avatar={TOUR_AVATARS[DAVE]} left={game.players[1].score} on={!mine && !game.over} />
      </div>
      <h1 className="title max-landscape:text-[2.125rem]">{line}</h1>
      {mine && !game.over && game.dart_seq < 6 && <p className="max-w-[40ch]">Every dart comes off your score. Get to exactly zero before Dave.</p>}
    </Scene>
  )
}

// A page with a figure and something to press.
function Card({ look, bg, pose, title, children }) {
  return (
    <main className="h-dvh grid grid-rows-[minmax(0,1fr)_auto] landscape:grid-rows-1 landscape:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
      <div className="min-h-0 pt-[max(1.5rem,env(safe-area-inset-top))] flex justify-center" style={{ background: bg }}>
        <Caricature look={look} pose={pose} className="h-full max-w-full" />
      </div>
      <div className="flex flex-col justify-center gap-4 px-5 pt-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] landscape:px-12 landscape:pr-[max(3rem,env(safe-area-inset-right))]">
        <h1 className="title">{title}</h1>
        {children}
      </div>
    </main>
  )
}

function WhoAreYou({ onDone }) {
  const [name, setName] = useState('')
  const [avatar, setAvatar] = useState(MINE.id)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const save = async (e) => {
    e.preventDefault()
    setBusy(true)
    const problem = await onDone({ name: name.trim() || 'Player 1', avatar })
    if (problem) { setError(problem); setBusy(false) }
  }
  return (
    <main className="min-h-dvh landscape:grid landscape:place-items-center px-5 pt-[max(1.25rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))]">
      <form onSubmit={save} className="w-full max-w-4xl flex flex-col gap-5 side:gap-3 landscape:grid landscape:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] landscape:gap-x-12 landscape:items-center">
        <div className="flex flex-col gap-4 side:gap-3">
          <h1 className="title">Who shall we put on the board?</h1>
          <label className="flex flex-col gap-1 font-semibold">Your name
            <input id="player-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={14} placeholder="Player 1"
              autoComplete="given-name" autoCorrect="off" className="field min-h-14 text-xl" />
          </label>
        </div>
        <fieldset className="min-w-0 landscape:row-span-2">
          <legend className="font-semibold mb-2">Your character</legend>
          <div className="grid grid-cols-3 gap-2">
            {PRESETS.map((p) => (
              <button key={p.id} type="button" onClick={() => setAvatar(p.id)} aria-pressed={avatar === p.id}
                className={`flex flex-col items-center gap-1 rounded-md border p-2 font-semibold text-[0.9375rem] leading-tight ${avatar === p.id ? 'bg-sisal border-sisal text-ink' : 'border-line'}`}>
                <Avatar id={p.id} className="w-16 h-16" />{p.name}
              </button>
            ))}
          </div>
        </fieldset>
        <div className="flex flex-col gap-2">
          {error && <p role="alert" className="font-semibold">{error}</p>}
          <button className="btn-go" disabled={busy}>Let’s play darts</button>
          <p className="text-mute">You can change both later, and make a character of your own.</p>
        </div>
      </form>
    </main>
  )
}

// `game` is what the main screen gets. `again`: somebody who is known here wants another go
// at it. `onDone({ name, avatar })` may answer with what is wrong; with `again` it gets nothing.
export default function FirstGame({ game, again = false, onDone }) {
  const [stage, setStage] = useState('lesson')      // lesson | meet | match | result | who
  const [live, setLive] = useState(false)           // the match has been seen on the board
  const [failed, setFailed] = useState(false)
  const match = game?.players?.[0]?.name === ME && game.players[1]?.name === DAVE ? game : null
  if (stage === 'match' && !live && match && !match.over) setLive(true)

  useEffect(() => {
    if (!again) { noteFirst('begun'); setHandLevel('steady') }    // easy, until they choose
    const unlock = () => unlockAudio()
    window.addEventListener('pointerup', unlock, { once: true })
    return () => window.removeEventListener('pointerup', unlock)
  }, [again])
  const over = stage === 'match' && live && !!match?.over
  useEffect(() => {
    if (!over) return undefined
    const timer = setTimeout(() => setStage('result'), LOOK)
    return () => clearTimeout(timer)
  }, [over])

  const play = async () => {
    setLive(false)
    const res = await post('/game/new', FIRST_MATCH)
    setFailed(!res?.ok)
    if (res?.ok) setStage('match')
  }
  const finish = async (who) => {
    noteFirst('done')
    const problem = await onDone(who)
    if (problem) noteFirst('begun')
    return problem
  }
  const leave = () => {
    if (match) post('/game/end')
    if (again) finish()
    else setStage('who')
  }
  const skip = again ? 'Back to the games' : 'Skip'

  if (stage === 'lesson') return <Lesson onDone={() => setStage('meet')} onSkip={leave} />
  if (stage === 'who') return <WhoAreYou onDone={finish} />
  if (stage === 'match' && live && match) return <Play game={match} onSkip={leave} />
  if (stage === 'result') {
    const won = match?.winner === ME
    return (
      <Card look={won ? MINE.look : dave.look} bg={won ? MINE.bg : dave.bg} pose="celebrate" title={won ? 'You beat Dave!' : 'Dave got there first'}>
        <p className="text-lg max-w-[44ch]">{won ? `From 101 to zero in ${match.players[0].darts ?? match.players[0].total_darts} darts. Dave wants a rematch, and he’s telling everyone it was the lighting.`
          : 'He lives next door to a dartboard, so don’t feel bad. Have another go: he’s not that good.'}</p>
        <div className="flex flex-wrap gap-3">
          {won ? <button type="button" className="btn-go" onClick={leave}>{again ? skip : 'Carry on'}</button>
            : <><button type="button" className="btn-go" onClick={play}>Play Dave again</button><button type="button" className="btn-quiet" onClick={leave}>{again ? skip : 'Carry on'}</button></>}
        </div>
      </Card>
    )
  }
  return (
    <Card look={dave.look} bg={dave.bg} pose="idle" title="Dave from next door wants a game">
      <p className="text-lg max-w-[44ch]">You both start on 101 and throw three darts a turn. What you hit comes off your score, and the first to land on exactly zero wins.</p>
      {failed && <p role="alert" className="font-semibold">The game didn’t start. Try again.</p>}
      <div className="flex flex-wrap gap-3">
        <button type="button" className="btn-go" onClick={play}>Play Dave</button>
        <button type="button" className="btn-quiet" onClick={leave}>{skip}</button>
      </div>
    </Card>
  )
}
