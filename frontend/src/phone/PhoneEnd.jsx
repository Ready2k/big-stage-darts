import { useState } from 'react'
import Dialog from '../components/Dialog'
import { useAsk } from './useAsk'

// The way out of a game, from the introductions to the last dart. Show it only
// to those who may end one (`mayControl`).
export default function PhoneEnd({ ask, className = '' }) {
  const { busy, error, send } = useAsk(ask)
  const [asking, setAsking] = useState(false)
  return (
    <>
      <button type="button" className={`btn bg-transparent ${className}`} onClick={() => setAsking(true)}>End game</button>
      {asking && (
        <Dialog title="End this game?" onClose={() => setAsking(false)}>
          <p className="text-mute">It stops for everyone and no result is saved.</p>
          <button type="button" className="btn-go" disabled={busy} onClick={() => send('end')}>End game</button>
          {error && <p role="alert" className="font-semibold">{error}</p>}
        </Dialog>
      )}
    </>
  )
}
