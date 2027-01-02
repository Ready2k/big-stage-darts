import { useState } from 'react'
import { post } from '../config/api'

const TROUBLE = {
  offline: 'Autodarts isn’t running. Open it to compare.',
  stopped: 'Autodarts is stopped. Start the board there to compare.',
  blind: 'Autodarts saw none of these darts. It probably can’t use the cameras at the same time.',
}
const ORDINAL = ['First', 'Second', 'Third']

// ./start.sh --compare: how our cameras do next to Autodarts, and a question
// when they differ. It waits at the bottom, clear of the board and the buttons.
export default function CompareBar({ compare }) {
  const [said, setSaid] = useState([])
  const { counts, trouble } = compare
  const ask = compare.ask.find((a) => !said.includes(a.n))
  const answer = (right) => { setSaid([...said, ask.n]); post('/compare/answer', { n: ask.n, right }) }
  return (
    <aside aria-label="Comparing with Autodarts" className="fixed bottom-3 left-1/2 -translate-x-1/2 z-50 w-max max-w-[calc(100vw-1.5rem)] rounded-lg bg-panel border-2 border-line shadow-2xl px-4 py-2 flex flex-col gap-2">
      {ask ? (
        <>
          <p className="font-score font-bold text-2xl">{ORDINAL[ask.n] ?? 'Last'} dart: look at the board. What is it?</p>
          <div className="flex flex-wrap gap-2">
            {/* Not whose reading it is, and not always the same one first */}
            {((compare.visit + ask.n) % 2 ? ['ours', 'autodarts'] : ['autodarts', 'ours']).map((who) => (
              <button key={who} type="button" className="btn" onClick={() => answer(who)}>{ask[who] ?? 'No such dart'}</button>
            ))}
            <button type="button" className="btn" onClick={() => answer('neither')}>Something else</button>
          </div>
        </>
      ) : trouble ? <p role="alert" className="font-semibold">{TROUBLE[trouble]}</p> : (
        <p className="text-mute">
          {counts.darts} darts compared, {counts.same} the same
          {counts.ours + counts.autodarts + counts.neither + counts.open > 0 &&
            `. Right: ours ${counts.ours}, Autodarts ${counts.autodarts}${counts.neither ? `, neither ${counts.neither}` : ''}${counts.open ? `, not said ${counts.open}` : ''}`}
        </p>
      )}
    </aside>
  )
}
