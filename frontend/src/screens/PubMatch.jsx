import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { ArrowLeft, Camera, Pause, Play, Undo2 } from 'lucide-react'
import HandHere from '../arcade/HandHere'
import AutodartsStatus from '../components/AutodartsStatus'
import Avatar from '../components/Avatar'
import CameraDialog from '../components/CameraDialog'
import CamerasCard, { CamerasHint } from '../components/CamerasCard'
import CorrectBar from '../components/CorrectBar'
import Dialog from '../components/Dialog'
import EndGame from '../components/EndGame'
import JibeSwitch from '../components/JibeSwitch'
import StreamViewer from '../components/StreamViewer'
import Winner from '../components/Winner'
import { Arena } from '../cinematic/arena'
import { sound } from '../cinematic/audio'
import { toBoardDarts } from '../cinematic/geometry'
import * as hall from '../cinematic/hall'
import { endingNoise, pubNoise, roll, whistle } from '../cinematic/pubSounds'
import { endingCall, pubCalls, pubMood, whistleCall } from '../cinematic/pubSpeech'
import { ROOMS } from '../cinematic/rooms'
import { post } from '../config/api'
import { getAvatar } from '../config/avatars'
import { venueOf } from '../config/venues'
import { camerasBusy, dartsPulled, gameTitle, lastThrower, panelScore, panelSub, step } from '../gameInfo'
import { useBoardInput } from '../hooks/useBoardInput'
import { useIntroStage } from '../hooks/useIntroStage'
import PubBoard from '../pub/PubBoard'
import DogHandle from '../pub/DogHandle'
import PubSide from '../pub/PubSide'
import { COLOURS, DIAL_HALF } from '../pub/geometry'
import { insideMan, PITCH, WITH_PHONES, holeText, howTo, placeOf } from '../pub/rules'
import Ending from '../pub/Ending'
import Unlocked from '../pub/Unlocked'
import { RESULT_MS, endingOf, unlocked } from '../pub/lastScene'
import { Rope } from '../pub/Tug'
import { colourOf } from '../pub/skins'
import { useAct } from '../pub/useAct'
import { useCall } from '../pub/useCall'
import { useDog } from '../pub/useDog'

const CARD_SECS = 25     // how long the rules stay up when nobody is at this screen

const POSES = { in: 'celebrate', mat: 'proud', dog: 'wince', beer: 'wince', safe: 'celebrate', open: 'proud', clang: 'wince', woken: 'wince', smashed: 'proud', own: 'wince', pen: 'celebrate', ram: 'wince', empty: 'sulk', miss: 'sulk', gone: 'sulk',
  goose: 'wince', bang: 'wince', passed: 'proud', lobbed: 'celebrate', splat: 'proud', king: 'celebrate', cat: 'wince', heave: 'celebrate', slip: 'wince', crash: 'proud', 'bang-on': 'celebrate' }

// The arena behind it all, and its crowd, in the broadcast view.
function Hall({ game, venue, cue }) {
  const back = useRef(null), front = useRef(null), arena = useRef(null)
  useEffect(() => {
    const made = arena.current = new Arena(back.current, front.current, { beat: hall.beat, still: window.matchMedia('(prefers-reduced-motion: reduce)').matches })
    return () => { made.stop(); hall.stop() }
  }, [])
  useEffect(() => { hall.setRoom(ROOMS[venue].sound); arena.current.venue(venue); hall.murmur(0.45) }, [venue])
  const names = game.players.map((p) => p.name).join('\n')
  useEffect(() => { const list = names.split('\n'); arena.current.dress(list.map((_, i) => COLOURS[i]), list) }, [names])
  const react = useEffectEvent(() => {
    const [mood, noise, level] = (cue > 0 && pubMood(game)) || []
    if (!mood) return
    arena.current.feel(mood, { hold: 1.6 })
    hall.shout(noise, level)
  })
  useEffect(() => react(), [cue])
  const cover = 'absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 min-w-full min-h-full aspect-[16/9] max-w-none'
  return (
    <div aria-hidden="true" className="absolute inset-0 -z-10 overflow-hidden">
      <canvas ref={back} className={cover} /><canvas ref={front} className={cover} />
      <div className="absolute inset-0 bg-pit/75" />
    </div>
  )
}

function Panel({ game, player, index, avatar, active, darts, pose }) {
  return (
    <li aria-current={active ? 'true' : undefined} style={{ borderColor: colourOf(game, index) }}
      className={`flex items-center gap-3 rounded-lg border-l-[0.6rem] px-3 py-2 min-h-0 min-w-0 lg:max-h-36 ${active ? 'bg-sisal text-ink' : 'bg-panel'} ${player.state.out ? 'opacity-45' : ''}`}>
      <Avatar id={avatar} pose={pose} className="w-12 h-12 lg:w-14 lg:h-14 short:w-11 short:h-11 shrink-0" />
      <span className="flex-1 min-w-0">
        <b className="block font-score text-2xl lg:text-3xl leading-tight truncate">{player.name}</b>
        <span className={`block leading-tight ${active ? 'text-dim' : 'text-mute'}`}>{panelSub(game, player)}</span>
        {active && <span role="img" aria-label={`${3 - darts} darts left`} className="flex gap-1.5 mt-1.5">{[0, 1, 2].map((i) => <i key={i} className={`h-2 w-7 rounded-sm ${i < 3 - darts ? 'bg-treble' : 'bg-ink/20'}`} />)}</span>}
      </span>
      <span className="font-score font-bold text-5xl leading-none tabular-nums">{panelScore(game, player)}</span>
    </li>
  )
}

function RulesCard({ game, onStart, auto, onNavigate }) {
  const go = useEffectEvent(onStart)
  useEffect(() => {
    if (!auto) return undefined
    const timer = setTimeout(() => go(), CARD_SECS * 1000)
    return () => clearTimeout(timer)
  }, [auto])
  const extra = game.phones.length > 0 && WITH_PHONES[game.mode]
  return (
    <section aria-label="How to play" className="absolute inset-0 z-30 overflow-auto grid place-items-center bg-pit/80 p-4">
      <div className="animate-pop w-full max-w-3xl rounded-lg bg-sisal text-ink p-6 sm:p-9 flex flex-col gap-5">
        <div><h2 className="font-score font-bold text-6xl leading-none">{game.mode}</h2><p className="text-xl mt-2">{PITCH[game.mode]}</p></div>
        <ol className="grid sm:grid-cols-2 gap-x-8 gap-y-3 text-lg leading-snug list-decimal pl-6">{howTo(game).map((r) => <li key={r}>{r}</li>)}</ol>
        {game.mode === 'The Cellar Job' && <p className="text-lg">Drawn at random: <b>{game.players[game.current].name}</b> throws first.</p>}
        {extra && <p className="text-lg font-semibold">{extra}{game.table.watch ? ` ${insideMan(game)}` : ''}</p>}
        <div className="flex flex-wrap items-stretch gap-3">
          <button type="button" className="btn-go" onClick={onStart} autoFocus>Let’s play</button>
          <EndGame game={game} onNavigate={onNavigate} className="btn-quiet" />
        </div>
      </div>
    </section>
  )
}

function Voting({ game, onNavigate }) {
  const { voters, voted } = game.table, waiting = voters.filter((i) => !voted.includes(i)).map((i) => game.players[i].name)
  return (
    <section aria-label="The vote" className="absolute inset-0 z-30 grid place-items-center bg-pit/80 p-4">
      <div className="animate-pop max-w-2xl rounded-lg bg-sisal text-ink p-7 sm:p-10 flex flex-col gap-5 text-center items-center">
        <h2 className="font-score font-bold text-6xl leading-none">Who was the inside man?</h2>
        <p className="text-xl">The {placeOf(game).who} is up, and that was somebody here’s doing. Vote on your phone. Name the right one, and the crew still wins.</p>
        <p role="status" className="text-lg font-semibold">{waiting.length ? `Waiting for ${waiting.join(', ')}` : 'All in'}</p>
        <div className="flex flex-wrap justify-center items-stretch gap-3">
          <button type="button" className="btn-quiet" onClick={() => post('/game/settle', { choice: 'reveal' })}>Count the votes now</button>
          <EndGame game={game} onNavigate={onNavigate} className="btn-quiet" />
        </div>
      </div>
    </section>
  )
}

// A party game, filling the window in both match views. `broadcast` puts it in
// the arena; the game itself looks the same.
export default function PubMatch({ game, config, avatarMap, throwing, broadcast, handsFree, onView, onNavigate }) {
  const [dialog, setDialog] = useState(null)   // 'cameras' | 'rules' | null
  const input = useBoardInput(game, config)
  const act = useAct(game)
  const moving = act?.stage === 0
  const { players, table, moment } = game

  // The rules come first, until somebody moves on or throws.
  const [read, setRead] = useState(game.dart_seq > 0)
  const [seen, setSeen] = useState(game)
  if (game !== seen) {
    setSeen(game)
    if (seen.over && !game.over && !game.dart_seq) setRead(false)      // a rematch
    else if (game.dart_seq && !read) setRead(true)
  }
  const card = !read && !game.over
  useIntroStage(card ? 'cards' : act?.moment.hole_over || act?.moment.caught || act?.moment.tally || act?.moment.end === 'bang' || act?.moment.end === 'open' ? 'show' : null, game.party?.go, () => setRead(true), game.mode)

  // Sounds and words, once the dart has done what it does. `cue` counts them.
  const [cue, setCue] = useState([0, step(game)])
  if (!moving && step(game) !== cue[1]) setCue([step(game) > cue[1] && moment.end ? cue[0] + 1 : cue[0], step(game)])
  const speak = useEffectEvent(() => {
    pubNoise(moment)
    for (const line of pubCalls(game)) sound.say(line.text, { ...line, priority: game.over || ['woken', 'bang'].includes(moment.end) })
    if (game.over && !endingOf(game)) sound.cheer(true)
  })
  useEffect(() => { if (cue[0]) speak() }, [cue])
  useEffect(() => {
    if (!moving) return
    if (act.moment.path?.length > 1) roll(act.ms[0] / 1000)
    if (act.moment.end !== 'herded') return
    whistle()
    const line = whistleCall(act.moment)
    sound.say(line.text, line)
  }, [moving, act])

  // The sheepdog, for whoever throws, whether or not they have a phone.
  const mayCall = !!table.may_whistle && !act && !card && !input.correcting && !game.paused && !players[game.current].is_ai
  const dog = useCall(game, mayCall, (first, last) => post('/game/whistle', { first, last }))

  // Golf's dog, for whoever waits at this screen.
  const golfDog = useDog(table, !!table.movers?.length && !act && !card && !input.correcting && !game.paused && !game.over, async (x, y) => !!(await post('/game/dog', { x, y }))?.ok)

  const [settled, setSettled] = useState(game.over)
  const [cast, setCast] = useState(null)       // the last scene, until it has been seen
  if (!game.over && settled) { setSettled(false); setCast(null) }
  useEffect(() => {
    if (!game.over || settled || act) return undefined
    const timer = setTimeout(() => { setCast(endingOf(game)); setSettled(true) }, RESULT_MS)
    return () => clearTimeout(timer)
  // The game is over, so nothing in it changes any more.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game.over, settled, act])
  const onBeat = (kind, n, place) => {
    endingNoise(kind, n)
    const line = endingCall(kind, n, place)
    if (line) sound.say(line.text, { ...line, priority: true })
    if (n === cast.beats.length - (kind === 'safe' ? 0 : 1)) sound.cheer(true)
  }
  useEffect(() => () => endingNoise(null), [])
  if (cast) return <Ending cast={cast} players={players} avatars={avatarMap} onBeat={onBeat} onDone={() => { endingNoise(null); setCast(null) }} />
  if (game.over && settled) return <Winner game={game} avatarMap={avatarMap} onNavigate={onNavigate} />

  const before = moving ? act.from : game      // no spoilers while the ball rolls
  const midVisit = throwing ?? (game.turn.length ? game.turn : null)
  const lastBy = lastThrower(game)
  const active = midVisit || !act ? game.current : act.moment.who
  // The last visit stays in the board until its darts are out, or something is thrown.
  const herding = act?.moment.end === 'herded'
  const thrown = herding ? [] : midVisit ?? (dartsPulled(game) && !act ? [] : game.display_turn)
  const onBoard = input.visit ?? { player: midVisit ? game.current : lastBy, darts: thrown }
  const look = getAvatar(avatarMap[players[onBoard.player ?? 0]?.name]).look
  const ownCameras = config.source !== 'autodarts'
  const count = herding ? 0 : act && !midVisit ? game.display_turn.length : midVisit?.length ?? 0

  const next = players[game.current].name
  const toThrow = dog.asks ? dog.asks : golfDog.asks ? golfDog.asks : game.paused ? 'Paused' : input.replacing ? 'Dart undone. Click the board where it landed, or throw it again.' : ownCameras && config.awaiting_clear ? 'Take out your darts.'
    : input.manual && input.onPick ? `${next} to throw. Click the board where the dart lands.` : `${next} to throw`
  const says = dog.call || golfDog.held || moving || game.paused || !game.message ? null : game.message

  return (
    <div className="match-page relative isolate min-h-dvh lg:h-dvh flex flex-col gap-3 p-3 sm:p-4">
      {broadcast && <Hall game={game} venue={venueOf(game)} cue={cue[0]} />}
      <header className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={() => onNavigate('play')} className="btn px-3" aria-label="Leave the match screen; the game keeps going"><ArrowLeft className="w-5 h-5" /></button>
        <h1 className="heading px-1 mr-auto">{gameTitle(game)}</h1>
        {game.autodarts && !ownCameras && <AutodartsStatus status={game.autodarts} />}
        <button type="button" className="btn" onClick={() => setDialog('rules')}>Rules</button>
        {input.mayFix && <>
          <button type="button" className="btn" onClick={input.undo}><Undo2 className="w-4 h-4" /> Undo dart</button>
          <button type="button" className={`btn ${input.correcting ? 'bg-sisal border-sisal text-ink' : ''}`} disabled={!input.canCorrect} onClick={input.toggleCorrect} aria-pressed={input.correcting}>
            {input.correcting ? 'Cancel correction' : 'Correct a dart'}
          </button>
        </>}
        <button type="button" className="btn" onClick={() => post('/game/pause', { paused: !game.paused })}>
          {game.paused ? <><Play className="w-4 h-4" /> Resume</> : <><Pause className="w-4 h-4" /> Pause</>}
        </button>
        <JibeSwitch party={game.party} />
        <button type="button" className="btn" onClick={() => onView(!broadcast)}>{broadcast ? 'Scoreboard view' : 'Broadcast view'}</button>
        <EndGame game={game} onNavigate={onNavigate} />
      </header>

      <main className={`flex-1 min-h-0 lg:[container-type:size] grid gap-4 lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center ${game.paused ? 'opacity-40' : ''}`}>
        <ol className={`lg:h-full min-h-0 grid gap-2 content-center max-lg:grid-cols-2 max-lg:order-2 ${players.length > 4 ? 'lg:auto-rows-fr' : ''}`}>
          {players.map((p, i) => (
            <Panel key={p.name} game={before} player={before.players[i]} index={i} avatar={avatarMap[p.name]} active={i === active && !game.over} darts={count}
              pose={cue[0] && !moving && moment.who === i ? POSES[moment.end] : undefined} />
          ))}
        </ol>
        <div className="flex flex-col items-center gap-1 max-lg:order-1 lg:h-full min-h-0 justify-center">
          {game.mode === 'Tug of War' && <Rope table={table} className="max-w-md" />}
          {game.mode === 'Crazy Golf' && <h2 className="heading">{holeText((act?.from ?? game).table)}<span className="ml-3 text-[#ffd98a]">Par {(act?.from ?? game).table.hole.par}</span></h2>}
          <div className={`relative w-full aspect-square rounded-full max-w-[min(92vw,38rem)] lg:max-w-none ${game.mode === 'Tug of War' ? 'lg:w-[min(50cqw,100cqh-6rem)]' : game.mode === 'Crazy Golf' ? 'lg:w-[min(50cqw,100cqh-2.5rem)]' : 'lg:w-[min(50cqw,100cqh)]'} ${input.correcting ? 'ring-4 ring-treble' : ''}`}>
            <PubBoard game={golfDog.held ? { ...game, table: { ...table, dog: null } } : moving && game.mode === 'Crazy Golf' ? before : game} act={act} call={dog.call} darts={dog.call ? [] : toBoardDarts(onBoard.darts, undefined, look)} onPick={act || golfDog.held ? null : dog.call ? dog.pick : input.onPick} />
            {!dog.call && !golfDog.held && <HandHere input={input} game={game} avatarMap={avatarMap} half={DIAL_HALF} wait={!!act || card} />}
            {golfDog.may && <DogHandle dog={golfDog} at={table.dog} />}
          </div>
        </div>
        <aside className="max-lg:order-3 lg:max-h-full min-h-0 lg:overflow-y-auto text-lg flex flex-col gap-5 justify-center rounded-lg bg-baize/85 p-4"><PubSide game={before} /></aside>
      </main>

      <footer className="flex items-center gap-3 rounded-lg bg-panel p-2 pl-4 min-h-16">
        {input.correcting ? <CorrectBar input={input} players={players} className="flex-1" /> : (
          <p role="status" className="flex-1 font-score font-semibold text-2xl sm:text-3xl leading-tight">
            {says}{says && !game.over && !act && !table.voting && ' '}{!game.over && !act && !table.voting && <span className={says ? 'text-mute' : ''}>{toThrow}</span>}
          </p>
        )}
        {golfDog.may && <button type="button" aria-pressed={golfDog.held} onClick={golfDog.held ? golfDog.leave : golfDog.take} className={`btn shrink-0 min-h-12 ${golfDog.held ? 'bg-sisal border-sisal text-ink' : ''}`}>{golfDog.held ? 'Leave the dog' : 'Move the dog'}</button>}
        {mayCall && <button type="button" aria-pressed={!!dog.call} onClick={dog.call ? dog.close : dog.open} className={`btn shrink-0 min-h-12 ${dog.call ? 'bg-sisal border-sisal text-ink' : ''}`}>{dog.call ? 'Leave the dog' : 'Call the sheepdog'}</button>}
        {ownCameras && config.cameras_present && dialog !== 'cameras' && (
          <div className="relative shrink-0">
            <StreamViewer scriptName="detect" interactive className="w-20 sm:w-24 aspect-video" />
            <button type="button" onClick={() => setDialog('cameras')} aria-label="Enlarge the camera view" className="absolute inset-0 grid place-items-center rounded-md bg-pit/40 hover:bg-pit/10"><Camera className="w-5 h-5" /></button>
          </div>
        )}
      </footer>

      {act?.stage === 1 && act.moment.end === 'open' && <Unlocked moment={unlocked(game)} />}
      {!card && !dialog && camerasBusy(game, config) && <CamerasCard game={game} />}
      {card && camerasBusy(game, config) && <CamerasHint />}
      {card && <RulesCard game={game} auto={handsFree} onStart={() => setRead(true)} onNavigate={onNavigate} />}
      {table.voting && !input.correcting && <Voting game={game} onNavigate={onNavigate} />}
      {dialog === 'cameras' && <CameraDialog kind="detect" onClose={() => setDialog(null)} />}
      {dialog === 'rules' && <Dialog title={game.mode} onClose={() => setDialog(null)}><ol className="list-decimal pl-6 flex flex-col gap-2 text-lg">{howTo(game).map((r) => <li key={r}>{r}</li>)}</ol></Dialog>}
    </div>
  )
}
