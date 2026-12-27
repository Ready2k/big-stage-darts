import { useState } from 'react'
import Caricature from '../art/Caricature'
import { LOOKS } from '../config/looks'
import { load, store } from '../config/storage'

// The first page of the app: who is playing?
export default function Welcome({ ask, onJoined }) {
  const [name, setName] = useState(() => load('phoneName', ''))
  const [error, setError] = useState(null)

  const begin = async (e) => {
    e.preventDefault()
    const { data, error: problem } = await ask('join', { name })
    if (problem) { setError(problem); return }
    store('phoneName', data.name)
    onJoined(data)
  }

  return (
    <main className="min-h-dvh max-w-xl mx-auto px-4 py-5 flex flex-col gap-5">
      <div className="rounded-lg overflow-hidden h-[34dvh] bg-[#e3b04b]">
        <Caricature look={LOOKS.hammer} pose="aim" className="w-full h-full pt-3" />
      </div>
      <h1 className="title">Big Stage Darts</h1>
      <form onSubmit={begin} className="flex flex-col gap-4">
        <label className="flex flex-col gap-1 font-semibold">Your name
          <input id="player-name" value={name} onChange={(e) => setName(e.target.value)} required maxLength={14}
            autoComplete="given-name" autoCorrect="off" className="field min-h-14 text-xl" />
        </label>
        {error && <p role="alert" className="font-semibold">{error}</p>}
        <button className="btn-go">Step up to the oche</button>
        <p className="text-mute">Played here before? Use the same name and your player, tour and stats come back.</p>
      </form>
    </main>
  )
}
