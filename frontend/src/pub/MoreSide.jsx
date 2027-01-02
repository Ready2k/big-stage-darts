// What there is to know about the four newer games besides the scores: beside the
// board on the main screen, and under it on a phone.
import { Potato } from './Potato'
import { RatKey } from './Rats'
import { Rope } from './Tug'

const Round = ({ game }) => <p className="heading">Round {Math.min(game.round, game.table.rounds)} of {game.table.rounds}</p>
const FEEL = ['Nice and warm', 'Getting hot', 'Very hot!', 'Ouch! Any moment now']

export default function MoreSide({ game, rope }) {
  const t = game.table
  switch (game.mode) {
    case 'Hot Potato': return (
      <div className="flex items-center gap-4">
        <svg viewBox="-36 -44 72 66" aria-hidden="true" className="w-28 shrink-0"><Potato warm={t.warm} /></svg>
        <div>
          <p className="heading">{FEEL[t.warm]}</p>
          <p>{game.over ? 'Nobody wants it any more.' : <><b>{game.players[game.current].name}</b> has the potato. It lasts at least {t.from} darts{t.held ? `, and has had ${t.held}` : ''}.</>}</p>
        </div>
      </div>
    )
    case 'Splat the Rat': return <><Round game={game} /><RatKey /></>
    case 'Tug of War': return (
      <>
        {rope && <Rope table={t} />}
        {!game.over && <p>The {t.teams[t.team]} pull with any of the {t.lit.length} lit numbers. The further they are ahead, the fewer they get.</p>}
      </>
    )
    default: return <><Round game={game} /><p>Pints on the mat score when everybody has thrown. Land close to one and you shove it away.</p></>
  }
}
