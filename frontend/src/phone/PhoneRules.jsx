import { useState } from 'react'
import Dialog from '../components/Dialog'
import { rulesFor } from '../gameRules'

export function RulesList({ game }) {
  const { tagline, lines, extra } = rulesFor(game)
  return (
    <div className="flex flex-col gap-3 text-left">
      <p className="font-semibold text-lg leading-snug">{tagline}</p>
      <ol className="list-decimal pl-6 flex flex-col gap-2 leading-snug">{lines.map((l) => <li key={l}>{l}</li>)}</ol>
      {extra && <p className="font-semibold leading-snug">{extra}</p>}
    </div>
  )
}

// The rules of the game that is on, always one tap away.
export default function PhoneRules({ game, className = '' }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button type="button" className={`btn ${className}`} onClick={() => setOpen(true)}>How to play</button>
      {open && <Dialog title={rulesFor(game).title} onClose={() => setOpen(false)}><RulesList game={game} /></Dialog>}
    </>
  )
}
