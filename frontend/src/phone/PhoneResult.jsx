import Caricature from '../art/Caricature'
import { CoachSays } from '../components/Drill'
import { getAvatar } from '../config/avatars'
import { gameTitle, howItEnded, matchScore, newWalkOns, signed, winStats } from '../gameInfo'
import { cellarVerdict, pubWinners } from '../pub/rules'
import Figures from './Figures'
import { useAsk } from './useAsk'

export default function PhoneResult({ ask, name, party, game, avatars, mayStart, onTour }) {
  const { busy, error, send } = useAsk(ask)
  const me = game.players.find((p) => p.name === name)
  const shown = me ?? game.players.find((p) => p.name === game.winner) ?? game.players[0]
  const verdict = cellarVerdict(game)
  const won = verdict ? pubWinners(game).includes(shown) : game.winner === shown.name
  const myTour = !!me && game.tour?.player === name
  const rating = me && game.ratings?.[name]
  const persona = getAvatar(avatars[shown.name])
  const beaten = game.players.filter((p) => p !== me)
  const title = verdict ? verdict[0] : game.drawn ? 'It’s a draw' : !me ? `${game.winner} wins`
    : !won ? `${game.winner} beat you`
      : beaten.length === 1 ? `You beat ${beaten[0].name}` : 'You win'

  return (
    <div className="flex flex-col gap-4 flex-1">
      <div className="rounded-lg overflow-hidden h-[34dvh] shrink-0" style={{ background: persona.bg }}>
        <Caricature look={persona.look} pose={won ? 'celebrate' : game.drawn ? 'idle' : 'defeated'} className="w-full h-full pt-3" />
      </div>
      <div>
        <p className="text-mute font-semibold">{gameTitle(game)}</p>
        <h1 className="title break-words">{title}</h1>
      </div>
      {howItEnded(game) && <p>{howItEnded(game)}</p>}
      <Figures items={[...matchScore(game, shown.name), ...winStats(game, shown)]} />
      {rating && <p>Your friendly rating: <strong className="font-semibold">{rating[0]}</strong> ({signed(rating[1])})</p>}
      {myTour && game.tour.says && <CoachSays text={`${game.tour.says[0]}. ${game.tour.says[1]}${newWalkOns(game)}`} />}
      {myTour && <button type="button" className="btn-go" onClick={onTour}>{game.tour.again ? 'Take your second chance' : 'Back to the tour'}</button>}
      {mayStart ? (
        <>
          {party.rematch && <button type="button" className="btn-go" disabled={busy} onClick={() => send('rematch')}>Rematch</button>}
          <button type="button" className="btn min-h-13" disabled={busy} onClick={() => send('lobby')}>Pick another game</button>
        </>
      ) : <p className="text-mute">{party.people[0].name} can start the next game.</p>}
      {error && <p role="alert" className="font-semibold">{error}</p>}
    </div>
  )
}
