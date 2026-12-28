import { useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import MainApp from '../App'
import icon from '../assets/icon.svg'
import { unlockAudio } from '../cinematic/audio'
import GearToast from '../components/GearToast'
import { NEMESIS_AVATAR_ID, NEMESIS_NAME } from '../config/avatars'
import { load, store } from '../config/storage'
import PhoneApp from '../phone/PhoneApp'
import Welcome from './Welcome'
import { IS_PHONE, fitPage, onTurn, sideways, turn } from './device'
import { VERSION } from './api'
import { ask, getMain, showing, startEngine } from './engine'
import { savedSession, useGame } from './useGame'

const trying = new URLSearchParams(window.location.search).has('try')   // see tryout.js

const ready = startEngine().then(() => {
  if (!IS_PHONE) return null
  if (trying) store('phoneSession', { name: 'Tryout' })
  const session = savedSession()
  return session && ask('join', { name: session.name })
})

// Special gear is watched for by the main screen elsewhere.
function Gear() {
  const { state } = useGame()
  const game = state?.game, opened = state?.opened
  const seen = useMemo(() => ({ ...game, tour_opened: opened }), [game, opened])
  return <GearToast game={seen} />
}

// Whoever has only played upright shouldn't have to type their name again.
function firstSetup() {
  const name = savedSession()?.name
  if (load('lastSetup', null)) return
  store('lastSetup', { players: [
    { name: name ?? 'Player 1', avatar: 'pubguy', is_ai: false, ai_level: 'Beginner' },
    { name: NEMESIS_NAME, avatar: NEMESIS_AVATAR_ID, is_ai: true, ai_level: 'Beginner' },
  ] })
}

function Pages() {
  const isSideways = useSyncExternalStore(onTurn, sideways)
  const main = !IS_PHONE || isSideways
  useEffect(() => { fitPage(main); showing(main ? 'main' : 'phone') }, [main])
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
    const unlock = () => { unlockAudio(); window.speechSynthesis?.speak(new SpeechSynthesisUtterance('')) }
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
