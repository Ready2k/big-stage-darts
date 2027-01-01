import { useEffect, useState } from 'react'
import Avatar from '../components/Avatar'
import Segmented from '../components/Segmented'
import { GAMES, HOW_GOOD, HOW_GOOD_DEFAULT, LENGTHS, SETS, startText, WELL_KNOWN, X01 } from '../config/games'
import { NEMESIS_NAME } from '../config/avatars'
import { VENUES } from '../config/venues'
import { CUPS, DOGS, HOLES, PITCH, SLEEPERS, isPub } from '../pub/rules'
import BigShow from './BigShow'
import { useAsk } from './useAsk'

// What each player starts on, with a question about anyone we haven't seen enough of.
function HeadStarts({ ask, name, setup, change }) {
  const [heads, setHeads] = useState([])
  const wanted = JSON.stringify([setup.mode, setup.players, setup.computer, setup.level, setup.double_out, setup.plays])
  useEffect(() => {
    let current = true
    ask('starts').then(({ data }) => { if (current && data) setHeads(data) })
    return () => { current = false }
  }, [ask, wanted])
  if (!heads.length) return null
  return (
    <div className="col-span-2 flex flex-col gap-2 rounded-md bg-panel p-3">
      {heads.map((h) => (
        <div key={h.name} className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span><strong className="font-semibold">{h.name === name ? 'You' : h.name}</strong><span className="block text-mute whitespace-nowrap">{startText(h, setup.double_out)}</span></span>
          {!h.known && (
            <select value={setup.plays[h.name] ?? HOW_GOOD_DEFAULT} aria-label={`How good is ${h.name}?`}
              onChange={(e) => change({ plays: { [h.name]: e.target.value } })} className="field flex-1 min-w-0">
              {HOW_GOOD.map(([id, text]) => <option key={id} value={id}>{text}</option>)}
            </select>
          )}
        </div>
      ))}
      <p className="text-mute">Worked out from everyone’s own darts, so anyone can win.</p>
    </div>
  )
}

function Chip({ on, avatar, onClick, children }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={on}
      className={`min-h-14 min-w-0 flex items-center gap-2.5 rounded-md border px-2 font-semibold text-left ${on ? 'bg-sisal border-sisal text-ink' : 'border-line text-mute'}`}>
      <Avatar id={avatar} className="w-10 h-10" />
      <span className="truncate">{children}</span>
    </button>
  )
}

export default function PhoneLobby({ ask, name, party, avatars, mayStart, onShow, kind }) {
  const { busy, error, send } = useAsk(ask)
  const { setup, people } = party
  // `kind` ('darts' or 'party') is a page with only those games, in the app.
  const astray = !!kind && mayStart && isPub(setup.mode) !== (kind === 'party')
  useEffect(() => { if (astray) ask('setup', { mode: kind === 'party' ? 'Crazy Golf' : '301' }) }, [ask, astray, kind])
  const [more, setMore] = useState(false)
  const unusual = more || !WELL_KNOWN.includes(setup.mode)
  const games = GAMES.flatMap(([, list]) => list).filter(([id]) => !kind || isPub(id) === (kind === 'party'))
  const shown = kind !== 'darts' ? games : WELL_KNOWN.map((id) => games.find(([g]) => g === id))
    .concat(unusual ? games.filter(([id]) => !WELL_KNOWN.includes(id)) : [])
  if (!mayStart) {
    return (
      <div className="m-auto flex flex-col items-center gap-4 text-center">
        <Avatar id={avatars[people[0].name]} className="w-32 h-32" />
        <h1 className="title">{people[0].name} is picking the game</h1>
        <p className="text-mute text-lg">{setup.mode} so far. This changes when it starts.</p>
      </div>
    )
  }

  const change = (patch) => send('setup', patch)
  const toggle = (who) => change({
    players: setup.players.includes(who) ? setup.players.filter((n) => n !== who) : [...setup.players, who],
  })
  const count = setup.players.length + (setup.computer ? 1 : 0)
  const problem = !setup.players.length ? 'Pick who is playing.'
    : count < 2 && !(isPub(setup.mode) && setup.mode !== 'Barrel Hunt') ? 'Pick someone to play against.'
      : setup.mode === 'Scram' && count !== 2 ? 'Scram needs exactly two players.' : null

  return (
    <div className="flex flex-col gap-5 flex-1">
      {onShow && (
        <div className="flex items-center gap-3 rounded-lg bg-panel p-3">
          <p className="flex-1">Turn your phone on its side for the broadcast show, with walk-ons and a crowd.</p>
          <BigShow onShow={onShow} className="shrink-0" />
        </div>
      )}
      <section className="flex flex-col gap-2.5">
        <h1 className="heading">Who’s playing?</h1>
        <div className="grid grid-cols-2 gap-2">
          {people.map((p) => (
            <Chip key={p.name} on={setup.players.includes(p.name)} avatar={avatars[p.name]} onClick={() => toggle(p.name)}>
              {p.name}{p.name === name ? ' (you)' : ''}
            </Chip>
          ))}
          <Chip on={setup.computer} avatar={avatars[NEMESIS_NAME]} onClick={() => change({ computer: !setup.computer })}>Computer</Chip>
        </div>
        {setup.computer && (
          <>
            <Segmented label="Computer’s level" value={setup.level} onChange={(level) => change({ level })}
              options={[['Beginner', 'Beginner'], ['Semi Pro', 'Semi Pro'], ['Pro', 'Pro']]} className="[&>button]:px-2" />
            <p className="text-mute">{NEMESIS_NAME} gets harder the more it wins.</p>
          </>
        )}
      </section>

      <section className="flex flex-col gap-2.5">
        <h2 className="heading">Pick a game</h2>
        <div className="grid grid-cols-2 gap-2">
          {shown.map(([id, about]) => (
            <button key={id} type="button" onClick={() => change({ mode: id })} aria-pressed={setup.mode === id}
              className={`text-left min-h-[72px] px-3 py-2 rounded-md border ${setup.mode === id ? 'bg-sisal border-sisal text-ink' : 'border-line'}`}>
              <span className="block font-score font-bold text-2xl leading-tight">{id}</span>
              <span className="block text-[15px] leading-tight">{about}</span>
            </button>
          ))}
          {kind === 'darts' && (
            <button type="button" aria-expanded={unusual} className="btn min-h-[72px]"
              onClick={() => { setMore(!unusual); if (unusual && !WELL_KNOWN.includes(setup.mode)) change({ mode: '301' }) }}>{unusual ? 'Fewer games' : 'More games'}</button>
          )}
        </div>
      </section>

      <section className="grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-2">
        {X01.includes(setup.mode) && (
          <>
            <span className="text-mute">Finish on</span>
            <Segmented label="Finish on" value={setup.double_out} onChange={(v) => change({ double_out: v })} options={[[false, 'Any'], [true, 'Double']]} />
            <span className="text-mute">Handicap</span>
            <Segmented label="Handicap" value={setup.handicap} onChange={(v) => change({ handicap: v })} options={[[false, 'Off'], [true, 'Even it up']]} />
            {setup.handicap && !problem && <HeadStarts ask={ask} name={name} setup={setup} change={change} />}
          </>
        )}
        {isPub(setup.mode) && <p className="col-span-2 text-mute">{PITCH[setup.mode]}</p>}
        {setup.mode === 'Crazy Golf' && (
          <>
            <span className="text-mute">Holes</span>
            <Segmented label="Holes" value={setup.holes} onChange={(v) => change({ holes: v })} options={HOLES} />
            {setup.players.map((p) => (
              <label key={p} className="contents">
                <span className="text-mute truncate max-w-32">{p === name ? 'Your cup' : `${p}’s cup`}</span>
                <select value={setup.cups[p] ?? 'pint'} onChange={(e) => change({ cups: { [p]: e.target.value } })} className="field w-full">
                  {CUPS.map(([id, text]) => <option key={id} value={id}>{text}</option>)}
                </select>
              </label>
            ))}
          </>
        )}
        {setup.mode === 'Woolly Jumpers' && (
          <>
            <span className="text-mute">Sheepdog</span>
            <Segmented label="Sheepdog" value={setup.reach} onChange={(v) => change({ reach: v })} options={DOGS} />
          </>
        )}
        {setup.mode === 'The Cellar Job' && (
          <>
            <span className="text-mute">Landlord</span>
            <select value={setup.sleeper} aria-label="How the landlord sleeps" onChange={(e) => change({ sleeper: e.target.value })} className="field w-full">
              {SLEEPERS.map(([id, text]) => <option key={id} value={id}>{text}</option>)}
            </select>
            {setup.players.length >= 3 && (
              <>
                <span className="text-mute">Inside man</span>
                <Segmented label="Inside man" value={setup.inside} onChange={(v) => change({ inside: v })} options={[[true, 'One of you'], [false, 'Nobody']]} />
              </>
            )}
          </>
        )}
        {!isPub(setup.mode) && <>
        <span className="text-mute">{setup.best_of > 1 && setup.sets > 1 ? 'Each set' : 'Match'}</span>
        <Segmented label="Match length" value={setup.best_of} onChange={(v) => change({ best_of: v })} options={LENGTHS} className="[&>button]:px-2" />
        {setup.best_of > 1 && (
          <>
            <span className="text-mute">Sets</span>
            <Segmented label="Sets" value={setup.sets} onChange={(v) => change({ sets: v })} options={SETS} className="[&>button]:px-2" />
          </>
        )}
        </>}
        <span className="text-mute">Arena</span>
        <select value={setup.venue} aria-label="Arena" onChange={(e) => change({ venue: e.target.value })} className="field w-full">
          {VENUES.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
        </select>
      </section>

      <div className="sticky -bottom-4 -mx-4 -mb-4 mt-auto px-4 py-3 bg-baize border-t border-line flex flex-col gap-2">
        {(problem || error) && <p role="status" className="font-semibold">{problem || error}</p>}
        <button type="button" className="btn-go w-full" disabled={busy || !!problem} onClick={() => send('start')}>Start {setup.mode}</button>
      </div>
    </div>
  )
}
