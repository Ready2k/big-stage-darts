// What a phone adds to the party games: secrets, and things to do while waiting.
import { useEffect, useState } from 'react'
import Segmented from '../components/Segmented'
import { step } from '../gameInfo'
import { MyCellar } from '../pub/Barrels'
import { MiniGreen } from '../pub/Course'
import { FieldNumbers, MiniField } from '../pub/Field'
import { Code, CouldBe, Landlord } from '../pub/Safe'
import { MiniDial } from '../pub/dial'
import { COLOURS } from '../pub/geometry'
import { barrelName, holeText } from '../pub/rules'
import { FlockScene, GolfScene } from '../pub/scenes'
import { useAct } from '../pub/useAct'
import { useCall } from '../pub/useCall'
import { useAsk } from './useAsk'

// Only the server knows it and only this phone may see it, so it is asked for
// again whenever something has happened.
function useSecret(ask, game, starts) {
  const [secret, setSecret] = useState(null)
  const at = `${starts}/${step(game)}/${game.over}`
  useEffect(() => {
    let current = true
    ask('secret').then(({ data }) => { if (current && data) setSecret(data) })
    return () => { current = false }
  }, [ask, at])
  return secret
}

function Golf({ game, index, busy, error, send }) {
  const act = useAct(game)
  const { table } = act?.from ?? game
  const mine = !act && table.movers.includes(index)
  return (
    <section className="flex flex-col gap-2">
      <h2 className="heading">{holeText(table)}, par {table.hole.par}</h2>
      <MiniDial label={`The hole${mine ? '. Tap to move the dog' : ''}`} onTap={mine && !busy ? (x, y) => send('do', { do: 'dog', x, y }) : null}>
        <MiniGreen /><GolfScene game={game} act={act} />
      </MiniDial>
      {error && <p role="alert" className="font-semibold">{error}</p>}
      <p className="text-mute text-center">{mine ? 'Tap the course to move the dog, once a hole.' : index >= 0 && index !== game.current ? 'You’ve moved the dog on this hole.' : 'Aim your dart at where the ball should stop.'}</p>
    </section>
  )
}

function Cellar({ game, index, secret, busy, error, send }) {
  const t = game.table
  const [open, setOpen] = useState(false)
  if (t.voting) {
    const may = t.voters.includes(index)
    return (
      <section className="flex flex-col gap-3">
        <h2 className="title">Who was the inside man?</h2>
        <p>{may ? 'The landlord is up. Name the right one, and the crew still wins.' : 'The crew is voting.'}</p>
        {may && t.voters.filter((i) => i !== index).map((i) => (
          <button key={i} type="button" disabled={busy} aria-pressed={secret?.vote === i} onClick={() => send('do', { do: 'vote', player: i })}
            className={`btn min-h-14 text-lg ${secret?.vote === i ? 'bg-sisal border-sisal text-ink' : ''}`}>{game.players[i].name}</button>
        ))}
        {error && <p role="alert" className="font-semibold">{error}</p>}
        <p role="status" className="text-mute">{t.voted.length} of {t.voters.length} have voted. You can change your mind until everyone has.</p>
      </section>
    )
  }
  return (
    <section className="flex flex-col gap-4">
      <div>
        <h2 className="heading mb-1">{t.found ? `${t.found} of ${t.length} numbers unlocked` : 'The code: nothing unlocked yet'}</h2>
        <Code code={t.code} found={t.found} length={t.length} over={!!t.outcome} />
      </div>
      {secret?.tip && (
        // Covered until it is pressed, so a neighbour can't read it by accident.
        <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="rounded-lg bg-sisal text-ink p-4 text-left">
          <span className="heading block">{open ? 'For your eyes only' : 'Your secret'}</span>
          {open ? (
            <span className="block text-lg leading-snug">
              {secret.bent && <><b>You’re the inside man.</b> You win if the landlord wakes up and nobody names you. The code is {secret.code.join(', ')}. </>}
              {!secret.bent && secret.watch && <><b>You’re one of the crew.</b> Somebody here isn’t. </>}
              Your tip: {secret.tip}
            </span>
          ) : <span className="block">Tap to look. Tap again to hide it.</span>}
        </button>
      )}
      <Landlord noise={t.noise} wakes={t.wakes} outcome={t.outcome} />
      <div><p className="text-mute text-center mb-1">It can still be:</p><CouldBe can={t.can} /></div>
    </section>
  )
}

function Barrels({ game, index, secret, busy, error, send }) {
  const [picked, setPicked] = useState(0)
  if (!secret?.barrels || index < 0) return null
  const { barrels, may_move: may } = secret
  const alive = barrels.map((b, i) => i).filter((i) => barrels[i].state.some((s) => s !== 'smashed'))
  const held = alive.includes(picked) ? picked : alive[0]
  const hiding = !game.dart_seq
  return (
    <section className="flex flex-col gap-3">
      <h2 className="heading">{may ? (hiding ? 'Hide your barrels' : 'Roll one somewhere else') : 'Your barrels'}</h2>
      {may && alive.length > 1 && (
        <Segmented label="Barrel" value={held} onChange={setPicked} options={alive.map((i) => [i, barrelName(barrels[i])])} className="[&>button]:px-1" />
      )}
      <MyCellar barrels={barrels} colour={COLOURS[index]} held={held} onPlace={may && !busy ? (n) => send('do', { do: 'barrel', barrel: held, n }) : null} />
      {error && <p role="alert" className="font-semibold">{error}</p>}
      <p className="text-mute text-center">{may ? `Tap a number to put it there.${hiding ? ' You can until the first dart.' : ''}` : 'Keep this to yourself.'}</p>
    </section>
  )
}

function Flock({ game, index, busy, error, send }) {
  const act = useAct(game)
  const may = game.table.may_whistle && game.current === index && !game.paused && !act
  const { call, open, close, pick, asks } = useCall(game, may, (first, last) => send('do', { do: 'herd', first, last }))
  return (
    <section className="flex flex-col gap-2">
      <h2 className="heading">Round {Math.min(game.round, game.table.rounds)} of {game.table.rounds}</h2>
      {may && <button type="button" disabled={busy} aria-pressed={!!call} onClick={call ? close : open} className={`btn min-h-12 text-lg ${call ? 'bg-sisal border-sisal text-ink' : ''}`}>{call ? 'Leave the dog' : 'Call the sheepdog'}</button>}
      {asks && <p role="status" className="font-semibold text-center">{asks}</p>}
      <MiniDial label="The field" onTap={call && !busy ? pick : null}><MiniField /><FlockScene game={game} act={act} call={call} />{call && <FieldNumbers />}</MiniDial>
      {error && <p role="alert" className="font-semibold">{error}</p>}
      {may && !call && <p className="text-mute text-center">Before your first dart, once a turn: the dog drives sheep in from the edge.</p>}
    </section>
  )
}

const PANELS = { 'Crazy Golf': Golf, 'The Cellar Job': Cellar, 'Barrel Hunt': Barrels, 'Woolly Jumpers': Flock }

export default function PhonePub({ ask, name, party, game }) {
  const secret = useSecret(ask, game, party.starts)
  const Panel = PANELS[game.mode]
  return <Panel game={game} index={game.players.findIndex((p) => p.name === name)} secret={secret} {...useAsk(ask)} />
}
