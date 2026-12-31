import { useState } from 'react'
import { Eye } from 'lucide-react'
import Dialog from '../components/Dialog'
import { API_URL } from '../config/api'
import { Code, CouldBe, Landlord } from './Safe'
import { Key, MyCellar } from './Barrels'
import { FieldKey } from './Field'
import MoreSide from './MoreSide'
import { COLOURS } from './geometry'

function ScoreCard({ game }) {
  const { pars, hole_no: now } = game.table
  return (
    <table className="w-full text-center tabular-nums">
      <caption className="sr-only">Scorecard</caption>
      <thead><tr className="text-mute"><th scope="col" className="text-left font-medium">Hole</th><th scope="col" className="font-medium">Par</th>
        {game.players.map((p, i) => <th key={p.name} scope="col" className="font-semibold max-w-16 truncate px-1" style={{ color: COLOURS[i] }}>{p.name}</th>)}</tr></thead>
      <tbody>
        {pars.map((par, h) => (
          <tr key={h} className={h === now ? 'bg-panel font-semibold' : ''}>
            <th scope="row" className="text-left font-medium pl-2 rounded-l-md">{h + 1}</th><td className="text-mute">{par}</td>
            {game.players.map((p) => <td key={p.name} className="last:rounded-r-md">{p.state.card[h] ?? ''}</td>)}
          </tr>
        ))}
      </tbody>
    </table>
  )
}

// Barrel Hunt without a phone: a look at your own barrels while the others turn away.
function Peek({ names }) {
  const [who, setWho] = useState(null)         // { name, barrels }
  const [shown, setShown] = useState(false)
  const open = async (name) => {
    const found = await fetch(`${API_URL}/game/secret?name=${encodeURIComponent(name)}`).then((r) => r.json()).catch(() => null)
    if (found?.barrels) { setShown(false); setWho({ name, barrels: found.barrels }) }
  }
  if (!names.length) return null
  return (
    <div className="flex flex-wrap gap-2">
      {names.map(({ name }) => <button key={name} type="button" className="btn" onClick={() => open(name)}><Eye className="w-4 h-4" /> {name}’s barrels</button>)}
      {who && (
        <Dialog title={`Only ${who.name} may look`} onClose={() => setWho(null)}>
          {shown ? <MyCellar barrels={who.barrels} colour={names.find((n) => n.name === who.name)?.colour} /> : <p className="text-lg">Everyone else, turn round.</p>}
          <button type="button" className="btn-go" onClick={() => setShown(!shown)}>{shown ? 'Hide them again' : 'They’re not looking'}</button>
        </Dialog>
      )}
    </div>
  )
}

// What there is to know besides the scores.
export default function PubSide({ game }) {
  const t = game.table
  switch (game.mode) {
    case 'Crazy Golf': return <ScoreCard game={game} />
    case 'The Cellar Job': return (
      <>
        <Code code={t.code} found={t.found} length={t.length} over={!!t.outcome} />
        <Landlord table={t} />
        {!t.outcome && <div className="short:hidden"><p className="text-mute mb-1">It can still be:</p><CouldBe can={t.can} /></div>}
      </>
    )
    case 'Barrel Hunt': return (
      <>
        <Key />
        <Peek names={game.players.map((p, i) => ({ name: p.name, colour: COLOURS[i], p })).filter(({ p }) => !p.is_ai && !p.state.out && !game.phones.includes(p.name))} />
      </>
    )
    case 'Woolly Jumpers': return <><p className="heading">Round {Math.min(game.round, t.rounds)} of {t.rounds}</p><FieldKey pens={t.pens} sheep={t.sheep} /></>
    default: return <MoreSide game={game} />
  }
}
