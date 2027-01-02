import { Loader2 } from 'lucide-react'
import { useState } from 'react'
import { post } from '../config/api'

const list = (names) => names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0]

function words({ state, missing = [], working = 0 }) {
  if (state === 'darts') return { title: 'Take the darts out', text: 'There seem to be darts in the board. The match starts as soon as it’s empty.', on: 'The board is empty' }
  if (state === 'moving') return { title: 'Keep the board clear', text: 'Something moved in front of the board. The cameras need to see it empty for a moment.' }
  if (state === 'failed') {
    return {
      title: missing.length > 1 ? 'Some cameras aren’t working' : 'A camera isn’t working',
      text: `No picture from ${list(missing)}. Check the cable. The match starts by itself once the picture is back.`,
      retry: true,
      on: working >= 2 ? 'Play with the other two' : 'Score by clicking the board',
    }
  }
  return { title: 'Getting the cameras ready', text: 'Don’t throw yet, and keep the board empty. This takes a few seconds.' }
}

// Over the board until our own cameras can see a dart. Like LimitCard it leaves
// the buttons along the top alone, so End game stays in reach.
export default function CamerasCard({ game }) {
  const [sent, setSent] = useState(null)      // the state an answer was given to
  const cameras = game.cameras ?? { state: 'starting' }
  const { title, text, retry, on } = words(cameras)
  const answer = (what) => { setSent(cameras); post('/cameras/answer', { answer: what }) }
  const busy = sent?.state === cameras.state
  return (
    <div className="fixed inset-0 z-40 grid place-items-center p-4 pointer-events-none">
      <section role="status" aria-label="Cameras" className="pointer-events-auto w-full max-w-2xl rounded-lg bg-panel border-2 border-line shadow-2xl p-6 flex flex-col gap-4">
        <h2 className="font-score font-bold text-4xl leading-tight flex items-center gap-3">
          {!retry && <Loader2 className="w-8 h-8 shrink-0 animate-spin motion-reduce:animate-none" aria-hidden="true" />}{title}
        </h2>
        <p className="text-mute text-lg">{text}</p>
        {(retry || on) && (
          <div className="flex flex-wrap gap-3">
            {retry && <button type="button" className="btn-go text-[1.375rem]" disabled={busy} onClick={() => answer('retry')}>Try again</button>}
            {on && <button type="button" className="btn" disabled={busy} onClick={() => answer('go_on')}>{on}</button>}
          </div>
        )}
      </section>
    </div>
  )
}

// The same during the introductions, which a dart would otherwise end.
export function CamerasHint() {
  return (
    <p role="status" className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 rounded-md bg-sisal text-ink px-5 py-2 font-score font-bold text-2xl text-center">
      Don’t throw yet: the cameras are getting ready
    </p>
  )
}
