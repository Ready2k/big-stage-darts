import { useEffect, useMemo, useState } from 'react'
import icon from '../assets/icon.svg'
import GearToast from '../components/GearToast'
import { store } from '../config/storage'
import PhoneApp from '../phone/PhoneApp'
import Welcome from './Welcome'
import { ask, startEngine } from './engine'
import { savedSession, useGame } from './useGame'

const trying = new URLSearchParams(window.location.search).has('try')   // see tryout.js

const ready = startEngine().then(() => {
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

export default function App() {
  const [stage, setStage] = useState('loading')
  const [problem, setProblem] = useState(null)
  useEffect(() => {
    ready.then(() => {
      setStage('playing')
      if (trying) import('./tryout').then((m) => m.tryout(ask))
    }, (e) => { setProblem(e.message); setStage('broken') })
  }, [])

  if (stage === 'playing') return <><PhoneApp useLink={useGame} Welcome={Welcome} /><Gear /></>
  return (
    <main role="status" className="min-h-dvh grid place-content-center justify-items-center gap-5 p-6 text-center">
      <img src={icon} alt="" className="w-32 h-32" />
      {stage === 'loading' ? <p className="text-xl">Lighting the stage…</p> : (
        <>
          <h1 className="heading">The game didn’t start</h1>
          <p>Close the app and open it again. Your saved games are safe.</p>
          <p className="text-mute break-words max-w-full text-[15px]">{problem}</p>
        </>
      )}
    </main>
  )
}
