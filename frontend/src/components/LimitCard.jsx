import { useState } from 'react'
import { post } from '../config/api'
import LimitChoices from './LimitChoices'

// On the main screen it covers the board but not the buttons above it, so a
// misread last dart can still be put right first.
export default function LimitCard({ game }) {
  const [busy, setBusy] = useState(false)
  const send = async (choice) => {
    setBusy(true)
    await post('/game/settle', { choice })
    setBusy(false)
  }
  return (
    <div className="fixed inset-0 z-40 grid place-items-center p-4 pointer-events-none">
      <section aria-label="How to settle it" className="pointer-events-auto w-full max-w-2xl rounded-lg bg-panel border-2 border-line shadow-2xl p-6 flex flex-col gap-4">
        <div>
          <h2 className="font-score font-bold text-4xl leading-tight">How do you want to settle it?</h2>
          <p className="text-mute text-lg mt-1">Nobody has finished in {game.darts_limit} darts each.</p>
        </div>
        <LimitChoices game={game} send={send} busy={busy} />
      </section>
    </div>
  )
}
