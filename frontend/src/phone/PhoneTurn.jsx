import Avatar from '../components/Avatar'
import { camerasBusy, nextUp } from '../gameInfo'

// Whose throw it is, at the top of every game and still there after scrolling.
export default function PhoneTurn({ game, name, avatars, small = false }) {
  const { players, current } = game
  const thrower = players[current], mine = thrower.name === name
  const next = nextUp(game)
  const left = Math.max(0, 3 - (game.turn?.length ?? 0))
  const waits = game.paused ? 'Paused' : camerasBusy(game) ? 'Wait for the cameras' : game.table?.voting ? 'The landlord is up!' : game.asking ? 'Nobody has finished' : null
  return (
    <section role="status" aria-label="Whose throw it is" className={`sticky top-0 z-20 -mx-1 rounded-lg px-4 ${small ? 'py-1.5' : 'py-3'} flex items-center gap-3 shadow-lg ${mine && !waits ? 'bg-treble text-white' : 'bg-sisal text-ink'}`}>
      {!waits && <Avatar id={avatars[thrower.name]} className={`${small ? 'w-10 h-10' : 'w-14 h-14'} shrink-0`} />}
      <span className="flex-1 min-w-0">
        <strong className={`block font-score ${small ? 'text-2xl' : 'text-3xl'} leading-tight break-words`}>{waits ?? (mine ? 'Your throw!' : `${thrower.name} to throw`)}</strong>
        {!waits && next && <span className="block leading-tight">{next.name === name ? 'You’re next' : `Then ${next.name}`}</span>}
      </span>
      {!waits && (
        <span role="img" aria-label={`${left} ${left === 1 ? 'dart' : 'darts'} left`} className="flex flex-col gap-1.5 shrink-0">
          {[0, 1, 2].map((i) => <i key={i} className={`h-2 w-8 rounded-sm ${i < left ? (mine ? 'bg-sisal' : 'bg-treble') : mine ? 'bg-white/30' : 'bg-ink/20'}`} />)}
        </span>
      )}
    </section>
  )
}
