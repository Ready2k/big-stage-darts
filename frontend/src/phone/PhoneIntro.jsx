import { useEffect, useEffectEvent, useState } from 'react'
import Wheel from '../components/Wheel'
import { SPIN_MS, useWheel } from '../hooks/useWheel'
import { allSpun, gameTitle } from '../gameInfo'
import BigShow from './BigShow'
import PhonePub from './PhonePub'
import PhoneRules, { RulesList } from './PhoneRules'
import PhoneEnd from './PhoneEnd'
import { useAsk } from './useAsk'

function KillerNumber({ ask, name, game, mayControl }) {
  const { busy, error, send } = useAsk(ask)
  const { rot, rolling, roll } = useWheel()
  const me = game.players.find((p) => p.name === name)
  const number = me?.state.spun ? me.state.number : null
  const [landed, setLanded] = useState(number)
  const settled = number === landed

  // The server drew it, asked by this phone or by the main screen.
  const turn = useEffectEvent(() => roll(number, () => setLanded(number)))
  useEffect(() => {
    const t = setTimeout(() => (number === null ? setLanded(null) : !settled && turn()), 0)
    return () => clearTimeout(t)
  }, [number, settled])

  // Give the main screen time to turn to the last number.
  const all = allSpun(game)
  const [ready, setReady] = useState(false)
  useEffect(() => {
    const t = setTimeout(() => setReady(all), all ? SPIN_MS : 0)
    return () => clearTimeout(t)
  }, [all])

  return (
    <div className="flex flex-col items-center gap-5 flex-1 text-center">
      <h1 className="title">{!me ? 'Everyone is spinning for a number'
        : number === null ? 'Spin for your number'
          : settled ? `Your number is ${number}` : 'Spinning…'}</h1>
      {me && <Wheel rot={rot} rolling={rolling} className="w-[min(70vw,300px)] ml-4" />}
      {/* Their numbers are on the main screen, which may still be turning. */}
      <ul className="w-full max-w-sm flex flex-col gap-1">
        {game.players.filter((p) => p !== me).map((p) => (
          <li key={p.name} className="flex justify-between gap-4 border-b border-line py-2">
            <span className="font-semibold truncate">{p.name}</span>
            <span className="text-mute shrink-0">{p.state.spun ? 'Has a number' : 'Still to spin'}</span>
          </li>
        ))}
      </ul>
      <PhoneRules game={game} />
      <div className="mt-auto w-full flex flex-col gap-2">
        {error && <p role="alert" className="font-semibold">{error}</p>}
        {me && number === null ? (
          <button type="button" className="btn-go w-full" disabled={busy} onClick={() => send('spin')}>Spin</button>
        ) : ready && mayControl ? (
          <button type="button" className="btn-go w-full" disabled={busy} onClick={() => send('go', { stage: 'spin' })}>Start game</button>
        ) : <p className="text-mute min-h-11">{ready ? 'Starting soon' : settled ? 'Waiting for the others' : ''}</p>}
        {mayControl && <PhoneEnd ask={ask} />}
      </div>
    </div>
  )
}

// Before the first dart, while the main screen introduces the players. Nobody
// has to walk over to it: this moves it on.
export default function PhoneIntro(props) {
  const { ask, party, game, mayControl, name, onShow } = props
  const { walking } = party
  const { busy, error, send } = useAsk(ask)
  if (party.intro === 'spin') return <KillerNumber {...props} />
  // Barrels can be hidden, and tips read, while the rules are on the main screen.
  const busyHands = ['Barrel Hunt', 'The Cellar Job'].includes(game.mode) && game.players.some((p) => p.name === name)
  return (
    <div className="flex flex-col flex-1 gap-4">
      <div>
        <h1 className="title">{walking ? (walking === name ? 'You’re walking on!' : `${walking} is walking on`) : gameTitle(game)}</h1>
        <p className="text-lg text-mute">{walking && walking === name ? 'This one is all yours. Take a bow.' : `${game.players[game.current].name === name ? 'You throw' : `${game.players[game.current].name} throws`} first.`}</p>
      </div>
      {error && <p role="alert" className="font-semibold">{error}</p>}
      {mayControl && (
        <button type="button" className="btn-go w-full" disabled={busy} onClick={() => send('go', { stage: 'cards' })}>
          {game.mode === 'Killer' ? 'Spin for numbers' : 'Let’s play'}
        </button>
      )}
      <BigShow onShow={onShow} />
      {busyHands && <PhonePub ask={ask} name={name} party={party} game={game} />}
      <section aria-label="How to play" className="rounded-lg bg-panel p-4"><h2 className="heading mb-2">How to play {walking ? gameTitle(game) : ''}</h2><RulesList game={game} /></section>
      {mayControl && <PhoneEnd ask={ask} className="mt-2" />}
    </div>
  )
}
