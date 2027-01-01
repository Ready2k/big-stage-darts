import { useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import MainApp from '../App'
import FirstGame from '../arcade/FirstGame'
import { LEARN, isNewcomer } from '../arcade/first'
import icon from '../assets/icon.svg'
import { unlockAudio } from '../cinematic/audio'
import GearToast from '../components/GearToast'
import { AVATARS, NEMESIS_AVATAR_ID, NEMESIS_NAME, draftOf } from '../config/avatars'
import { load, store } from '../config/storage'
import { useGame as useMain } from '../hooks/useGame'
import PhoneApp from '../phone/PhoneApp'
import Welcome from './Welcome'
import { IS_PHONE, fitPage, onTurn, sideways, turn } from './device'
import { VERSION } from './api'
import { ask, getMain, getState, onState, showing, startEngine } from './engine'
import { savedSession, useGame } from './useGame'

const trying = new URLSearchParams(window.location.search).has('try')   // see tryout.js

const lastPicked = load('phoneSetup', {})     // now, since the engine's own first choice is written over it

const ready = startEngine().then(() => {
  if (!IS_PHONE) return null
  if (trying) store('phoneSession', { name: 'Tryout' })
  const session = savedSession()
  if (!session) return null
  return ask('join', { name: session.name }).then(() => ask('setup', lastPicked))
})

// The game picked last is there again when the app is opened. Who was playing isn't kept.
onState(() => {
  const setup = { ...getState().party.setup, players: undefined }
  if (savedSession() && JSON.stringify(setup) !== JSON.stringify(load('phoneSetup', null))) store('phoneSetup', setup)
})

// Special gear is watched for by the main screen elsewhere.
function Gear() {
  const { state } = useGame()
  const game = state?.game, opened = state?.opened
  const seen = useMemo(() => ({ ...game, tour_opened: opened }), [game, opened])
  return <GearToast game={seen} />
}

// Whoever has only played upright shouldn't have to type their name again.
function firstSetup(name = savedSession()?.name, avatar = 'pubguy') {
  if (load('lastSetup', null)) return
  store('lastSetup', { game: '301', legs: 1, doubleOut: false, players: [
    { name: name ?? 'Player 1', avatar, is_ai: false, ai_level: 'Beginner' },
    { name: NEMESIS_NAME, avatar: NEMESIS_AVATAR_ID, is_ai: true, ai_level: 'Beginner' },
  ] })
}

// Who the first game was for. Returns what is wrong with the name, if anything.
async function welcome({ name, avatar }) {
  if (IS_PHONE) {
    const { data, error } = await ask('join', { name })
    if (error) return error
    store('phoneName', data.name)
    store('phoneSession', { name: data.name })
    await ask('character', draftOf(AVATARS.find((a) => a.id === avatar)))
    await ask('setup', { mode: '301', level: 'Beginner', double_out: false })
  }
  firstSetup(name, avatar)
  store('avatarMap', { ...load('avatarMap', {}), [name]: avatar })
  return null
}

function First({ again, onDone }) {
  const game = useMain()
  return <FirstGame game={game} again={again} onDone={async (who) => {
    const problem = who ? await welcome(who) : null
    if (!problem) onDone()
    return problem
  }} />
}

function Pages() {
  const [first, setFirst] = useState(() => (!trying && isNewcomer() ? 'new' : null))     // 'new' | 'again' | null
  useEffect(() => {
    const learn = () => setFirst('again')
    window.addEventListener(LEARN, learn)
    return () => window.removeEventListener(LEARN, learn)
  }, [])
  const isSideways = useSyncExternalStore(onTurn, sideways)
  const main = !IS_PHONE || isSideways
  useEffect(() => { fitPage(main); showing(main ? 'main' : 'phone') }, [main])
  if (first) return <First again={first === 'again'} onDone={() => setFirst(null)} />
  if (!main) return <><PhoneApp useLink={useGame} Welcome={Welcome} onShow={() => turn('sideways')} /><Gear /></>
  firstSetup()
  return <MainApp openOn={getMain()?.players ? 'match' : 'play'} />
}

export default function App() {
  const [stage, setStage] = useState('loading')
  const [problem, setProblem] = useState(null)
  useEffect(() => {
    ready.then(() => {
      setStage('playing')
      if (trying) import('./tryout').then((m) => m.tryout(ask))
    }, (e) => { setProblem(e.message); setStage('broken') })
  }, [])
  // iOS only plays sound after a touch, wherever that was.
  useEffect(() => {
    const unlock = () => unlockAudio()
    window.addEventListener('pointerup', unlock, { once: true })
    return () => window.removeEventListener('pointerup', unlock)
  }, [])

  if (stage === 'playing') return <Pages />
  return (
    <main role="status" className="min-h-dvh grid place-content-center justify-items-center gap-5 p-6 text-center">
      <img src={icon} alt="" className="w-32 h-32" />
      {stage === 'loading' ? <><p className="text-xl">Lighting the stage…</p><p className="text-mute text-[15px]">Version {VERSION}</p></> : (
        <>
          <h1 className="heading">The game didn’t start</h1>
          <p>Close the app and open it again. Your saved games are safe.</p>
          <p className="text-mute break-words max-w-full text-[15px]">{problem}</p>
        </>
      )}
    </main>
  )
}
