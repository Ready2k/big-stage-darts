import { useEffect, useState } from 'react'
import { Plus, Smartphone, X } from 'lucide-react'
import AvatarPicker from '../components/AvatarPicker'
import Segmented from '../components/Segmented'
import { IN_APP, post } from '../config/api'
import { load, store } from '../config/storage'
import { GAMES, HOW_GOOD, HOW_GOOD_DEFAULT, LENGTHS, SETS, startText, WELL_KNOWN, X01 } from '../config/games'
import { DEFAULT_VENUE, VENUES } from '../config/venues'
import PartyMenu from '../pub/PartyMenu'
import { CUPS, DOGS, HOLES, PITCH, SLEEPERS, isPub } from '../pub/rules'
import { NEMESIS_AVATAR_ID, NEMESIS_NAME } from '../config/avatars'
import { unlockAudio } from '../cinematic/audio'

const NOTES = {
  Killer: 'Everyone gets a number. Arm yourself, then knock out the rest.',
  'Halve It': '20s, 16s, any double, 17s, 18s, any treble, 19s, then bull. Blank a round and your score is halved.',
  Baseball: 'Only the inning’s number scores: single 1 run, double 2, treble 3. Ties go to extra innings.',
  "Bob's 27": 'Start on 27, then D1 to D20 and bull. Hits add the double, a blank round takes it away. Below 1 and you’re out.',
}

const ROUNDS = { 'Count Up': [5, 8, 10], Shanghai: [7, 10, 20], 'Woolly Jumpers': [5, 8, 10] }

const DEFAULTS = {
  game: '501',
  players: [{ name: 'Player 1', avatar: 'pubguy', is_ai: false, ai_level: 'Beginner' }],
  checkIn: 'straight', doubleOut: true, legs: 3, sets: 1, venue: DEFAULT_VENUE,
  rounds: 8, lives: 3, killerIn: 'marks', gotchaTarget: 301, handicap: false, holes: 9, reach: 11, sleeper: 'snoring', inside: true,
}

function problemWith({ game, players }) {
  const names = players.map((p) => p.name.trim().toLowerCase())
  if (names.some((n) => !n)) return 'Give every player a name.'
  if (new Set(names).size < names.length) return 'Two players share a name.'
  if (game === 'Scram' && players.length !== 2) return 'Scram needs exactly two players.'
  if (['Killer', 'Barrel Hunt'].includes(game) && players.length < 2) return `${game} needs at least two players.`
  return null
}

// What everyone starts on for an even match, or null if the server can't say.
async function headStarts({ game, players, doubleOut, checkIn }) {
  const res = await post('/handicap', {
    players: players.map((p) => ({ name: p.name.trim(), is_ai: p.is_ai, ai_level: p.ai_level, plays: p.plays ?? HOW_GOOD_DEFAULT })),
    start_score: Number(game), double_out: doubleOut, check_in: checkIn,
  })
  return res?.ok ? res.json() : null
}

function Rule({ label, children }) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 side:flex-nowrap side:gap-x-2">
      <span className="w-24 side:w-15 side:text-sm side:whitespace-nowrap text-mute">{label}</span>
      <div className="flex-1 basis-56 side:min-w-0 side:text-sm side:[&>div]:flex-nowrap side:[&_button]:min-w-0 side:[&_button]:min-h-10 side:[&_button]:px-0.5 side:[&_button]:text-[0.8125rem]">{children}</div>
    </div>
  )
}

const DARTS = GAMES.filter(([, items]) => !isPub(items[0][0]))
const ALL = DARTS.flatMap(([, items]) => items)
// The app's list: a few games most people have heard of, and the others when asked for.
const shortList = (more) => [
  ['', WELL_KNOWN.map((id) => ALL.find(([g]) => g === id))],
  ...(more ? [['More games', ALL.filter(([id]) => !WELL_KNOWN.includes(id))]] : []),
]

// The last setup, with a game of this `kind`.
function lastSetup(kind) {
  const setup = { ...DEFAULTS, ...load('lastSetup', {}) }
  if (!kind || isPub(setup.game) === (kind === 'party')) return setup
  return { ...setup, game: kind === 'party' ? 'Crazy Golf' : '301' }
}

// `kind`: 'darts' or 'party' for a page with only those games. Without it, both, with a switch.
export default function Play({ config, kind, onStarted, onPhones }) {
  // Starts from the last game set up on this device.
  const [setup, setSetup] = useState(() => lastSetup(kind))
  const [more, setMore] = useState(!WELL_KNOWN.includes(setup.game))
  const [menu, setMenu] = useState(isPub(setup.game) ? 'party' : 'darts')
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  const [noPhones, setNoPhones] = useState(false)
  const { game, players } = setup

  const set = (patch) => setSetup((s) => ({ ...s, ...patch }))
  const setPlayer = (i, patch) =>
    set({ players: players.map((p, j) => (j === i ? { ...p, ...patch } : p)) })

  const pickGame = (id) => set({
    game: id,
    rounds: ROUNDS[id] && !ROUNDS[id].includes(setup.rounds) ? ROUNDS[id][id === 'Shanghai' ? 0 : 1] : setup.rounds,
  })
  // The nemesis persona pins the player as an AI with a fixed name, so the
  // backend's nemesis ramp and trash-talk recognise it.
  const pickAvatar = (i, id) => setPlayer(i, id === NEMESIS_AVATAR_ID
    ? { avatar: id, name: NEMESIS_NAME, is_ai: true, ai_level: players[i].is_ai ? players[i].ai_level : 'Semi Pro' }
    : { avatar: id })
  const addPlayer = () => {
    let n = players.length + 1
    while (players.some((p) => p.name === `Player ${n}`)) n++
    set({ players: [...players, { name: `Player ${n}`, avatar: 'pubguy', is_ai: false, ai_level: 'Beginner' }] })
  }

  const isX01 = X01.includes(game), party = isPub(game)
  const problem = problemWith(setup)

  // Shown while setting up, and worked out again when the game starts.
  const handicapped = isX01 && setup.handicap && players.length > 1 && !problem
  const [heads, setHeads] = useState(null)
  useEffect(() => {
    if (!handicapped) return undefined
    let current = true
    const timer = setTimeout(async () => {
      const found = await headStarts(setup)
      if (current) setHeads(found)
    }, 250)
    return () => { current = false; clearTimeout(timer) }
  }, [handicapped, setup])
  const headOf = (p) => (handicapped ? heads?.find((h) => h.name === p.name.trim()) : undefined)

  const start = async () => {
    unlockAudio()
    setBusy(true)
    setFailed(false)
    const starts = handicapped ? await headStarts(setup) : []
    const res = starts && await post('/game/new', {
      players: players.map((p, i) => ({
        name: p.name.trim(), is_ai: p.is_ai, ai_level: p.ai_level,
        ...(starts[i] && { start: starts[i].start, double_out: starts[i].double_out }),
      })),
      mode: isX01 ? 'X01' : game,
      start_score: isX01 ? Number(game) : (game === 'Gotcha' ? setup.gotchaTarget : null),
      check_in: isX01 ? setup.checkIn : 'straight',
      double_in: isX01 && setup.checkIn !== 'straight',
      double_out: setup.doubleOut,
      // Nine innings said outright: the server reuses the last game's rounds.
      rounds: game === 'Baseball' ? 9 : game === 'Crazy Golf' ? setup.holes : ROUNDS[game] ? setup.rounds : null,
      lives: game === 'Killer' ? setup.lives : null,
      killer_in: game === 'Killer' ? setup.killerIn : null,
      ...(party && { reach: setup.reach, sleeper: setup.sleeper, inside: setup.inside, cups: Object.fromEntries(players.filter((p) => !p.is_ai).map((p) => [p.name.trim(), p.cup ?? 'pint'])) }),
      legs_to_win: party ? 1 : Math.ceil(setup.legs / 2), sets_to_win: !party && setup.legs > 1 ? Math.ceil(setup.sets / 2) : 1,
      venue: setup.venue,
      debug: load('debugRecording', false),
    })
    setBusy(false)
    if (!res?.ok) { setFailed(true); return }
    store('lastSetup', setup)
    onStarted(Object.fromEntries(players.map((p) => [p.name.trim(), p.avatar])))
  }

  const numbers = (list) => list.map((n) => [n, String(n)])

  return (
    // wrap-reverse: on a narrow screen the setup (and Start) comes first.
    <div className="flex-1 flex flex-wrap-reverse lg:flex-nowrap gap-8 side:gap-4">
      <section className="flex-[999_1_35rem] side:flex-[0_0_16rem] min-w-0 flex flex-col gap-4 short:gap-2 side:gap-1.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="title side:hidden">{kind === 'party' ? 'Party games' : 'Tonight’s games'}</h1>
          {!kind && <Segmented label="Kind of game" value={menu} onChange={setMenu} options={[['darts', 'Darts'], ['party', 'Party games']]} className="w-52 mr-auto side:w-full" />}
          {!IN_APP && <button type="button" className="btn" onClick={async () => setNoPhones(!await onPhones())}><Smartphone className="w-4 h-4" /> Play with phones</button>}
        </div>
        {noPhones && <p role="alert" className="font-semibold">Phones can’t connect right now. Restart the server, then try again.</p>}
        {menu === 'party' ? <PartyMenu game={game} onPick={pickGame} /> : (kind ? shortList(more) : DARTS).map(([section, items]) => (
          <div key={section} className="flex flex-col gap-2.5 short:gap-1.5 side:gap-1"
            style={{ flexGrow: Math.ceil(items.length / 3), maxHeight: `${4 + 9 * Math.ceil(items.length / 3)}rem` }}>
            <h2 hidden={!section} className="text-lg font-semibold text-mute border-b-2 border-dashed border-line pb-1.5 side:text-sm side:border-0 side:pb-0 side:leading-tight">{section}</h2>
            <div className={`flex-1 grid auto-rows-fr grid-cols-[repeat(auto-fill,minmax(min(13.125rem,100%),1fr))] lg:grid-cols-3 gap-2 short:gap-1.5 ${kind && !more ? 'side:grid-cols-1!' : ''}`}>
              {items.map(([id, desc]) => (
                <button key={id} type="button" onClick={() => pickGame(id)} aria-pressed={game === id}
                  className={`text-left min-h-[4.75rem] short:min-h-0 px-3.5 py-2.5 short:py-1 side:px-2 side:min-h-11 rounded-md border transition-colors ${
                    game === id ? 'bg-sisal border-sisal text-ink' : 'border-line hover:border-mute'}`}>
                  <span className="block heading side:text-lg side:leading-none">{id}</span>
                  <span className="block text-[0.9375rem] leading-tight short:text-sm short:leading-tight side:hidden">{desc}</span>
                </button>
              ))}
            </div>
          </div>
        ))}
        {kind === 'darts' && (
          <button type="button" className="btn self-start side:self-stretch" aria-expanded={more} onClick={() => { setMore(!more); if (more && !WELL_KNOWN.includes(game)) pickGame('301') }}>
            {more ? 'Fewer games' : 'More games'}
          </button>
        )}
      </section>

      <section aria-label="Players and rules"
        className="flex-[1_1_25rem] lg:flex-[0_0_32rem] min-w-0 self-end lg:self-start rounded-lg bg-panel p-5 sm:p-6 short:p-4 flex flex-col gap-5 short:gap-3.5 side:flex-1 side:p-3 side:grid side:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] side:content-start side:gap-x-4 side:gap-y-2">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 side:row-start-1 side:col-start-1 side:flex-nowrap">
          <h2 className="font-score font-bold text-[2.125rem] leading-none side:text-2xl side:leading-none">{game}</h2>
          <label className="flex items-center gap-2 text-mute min-w-0">
            <span className="side:sr-only">Arena</span>
            <select value={setup.venue} onChange={(e) => set({ venue: e.target.value })} className="field text-sisal min-w-0">
              {VENUES.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
            </select>
          </label>
        </div>

        <div className="flex flex-col gap-2 side:gap-1 side:row-start-2 side:col-start-1 side:row-span-5">
          {players.map((p, i) => (
            <div key={i} className="flex items-center gap-3 rounded-md bg-baize p-2 side:gap-1.5 side:py-0.5 side:pl-1.5 side:pr-1">
              <AvatarPicker selectedId={p.avatar} playerName={p.name} onChange={(id) => pickAvatar(i, id)} />
              <div className="flex-1 min-w-0 flex flex-wrap gap-2 side:gap-1">
                <input value={p.name} onChange={(e) => setPlayer(i, { name: e.target.value })}
                  aria-label={`Name of player ${i + 1}`} className="field flex-[1_1_7.5rem] side:flex-[1.1_1_3.5rem] side:min-w-0 side:px-1.5 font-semibold" />
                <select value={p.is_ai ? p.ai_level : 'Human'} aria-label={`Who plays as ${p.name}`}
                  onChange={(e) => setPlayer(i, e.target.value === 'Human'
                    ? { is_ai: false } : { is_ai: true, ai_level: e.target.value })}
                  className="field flex-[1_1_7.5rem] side:flex-[1_1_3.5rem] side:min-w-0 side:px-1 side:text-sm">
                  <option value="Human">Human</option>
                  <option value="Beginner">AI, Beginner</option>
                  <option value="Semi Pro">AI, Semi Pro</option>
                  <option value="Pro">AI, Pro</option>
                </select>
                {game === 'Crazy Golf' && !p.is_ai && (
                  <label className="basis-full flex items-center gap-3">
                    <span className="text-mute">Cup</span>
                    <select value={p.cup ?? 'pint'} aria-label={`${p.name}’s cup`} onChange={(e) => setPlayer(i, { cup: e.target.value })} className="field flex-1 min-w-0">
                      {CUPS.map(([id, text]) => <option key={id} value={id}>{text}</option>)}
                    </select>
                  </label>
                )}
                {headOf(p) && (
                  <div className="basis-full flex flex-wrap items-center gap-x-3 gap-y-1">
                    <span className="whitespace-nowrap">{startText(headOf(p), setup.doubleOut)}</span>
                    {!headOf(p).known && (
                      <select value={p.plays ?? HOW_GOOD_DEFAULT} aria-label={`How good is ${p.name}?`}
                        onChange={(e) => setPlayer(i, { plays: e.target.value })} className="field flex-[1_1_8rem] min-w-0">
                        {HOW_GOOD.map(([id, text]) => <option key={id} value={id}>{text}</option>)}
                      </select>
                    )}
                  </div>
                )}
              </div>
              {players.length > 1 && (
                <button type="button" onClick={() => set({ players: players.filter((_, j) => j !== i) })}
                  aria-label={`Remove ${p.name}`} className="w-11 h-11 side:w-8 shrink-0 flex items-center justify-center text-mute hover:text-sisal">
                  <X className="w-5 h-5" />
                </button>
              )}
            </div>
          ))}
          {players.length < 6 && (
            <button type="button" onClick={addPlayer} className="btn border-2 border-dashed bg-transparent">
              <Plus className="w-4 h-4" /> Add player
            </button>
          )}
        </div>

        <div className="flex flex-col gap-2.5 side:gap-1.5 side:row-start-2 side:col-start-2">
          {isX01 && (
            <>
              <Rule label="Start on">
                <Segmented label="Start on" value={setup.checkIn} onChange={(v) => set({ checkIn: v })}
                  options={[['straight', 'Any'], ['double', 'Double'], ['master', 'Master']]} />
              </Rule>
              <Rule label="Finish on">
                <Segmented label="Finish on" value={setup.doubleOut} onChange={(v) => set({ doubleOut: v })}
                  options={[[false, 'Any'], [true, 'Double']]} />
              </Rule>
              {players.length > 1 && (
                <Rule label="Handicap">
                  <Segmented label="Handicap" value={setup.handicap} onChange={(v) => set({ handicap: v })}
                    options={[[false, 'Off'], [true, 'Even it up']]} />
                </Rule>
              )}
            </>
          )}
          {ROUNDS[game] && (
            <Rule label="Rounds">
              <Segmented label="Rounds" value={setup.rounds} onChange={(v) => set({ rounds: v })} options={numbers(ROUNDS[game])} />
            </Rule>
          )}
          {game === 'Killer' && (
            <>
              <Rule label="Lives">
                <Segmented label="Lives" value={setup.lives} onChange={(v) => set({ lives: v })} options={numbers([3, 5, 7])} />
              </Rule>
              <Rule label="Arm with">
                <Segmented label="Arm with" value={setup.killerIn} onChange={(v) => set({ killerIn: v })}
                  options={[['marks', '3 hits'], ['double', 'Your double']]} />
              </Rule>
            </>
          )}
          {game === 'Gotcha' && (
            <Rule label="Race to">
              <Segmented label="Race to" value={setup.gotchaTarget} onChange={(v) => set({ gotchaTarget: v })} options={numbers([201, 301, 501])} />
            </Rule>
          )}
          {game === 'Crazy Golf' && (
            <Rule label="Holes"><Segmented label="Holes" value={setup.holes} onChange={(v) => set({ holes: v })} options={HOLES} /></Rule>
          )}
          {game === 'Woolly Jumpers' && (
            <Rule label="Sheepdog"><Segmented label="Sheepdog" value={setup.reach} onChange={(v) => set({ reach: v })} options={DOGS} /></Rule>
          )}
          {game === 'The Cellar Job' && (
            <Rule label="Landlord"><Segmented label="How the landlord sleeps" value={setup.sleeper} onChange={(v) => set({ sleeper: v })} options={SLEEPERS} className="[&>button]:px-1" /></Rule>
          )}
          {!party && <Rule label={setup.legs > 1 && setup.sets > 1 ? 'Each set' : 'Match'}>
            <Segmented label="Match length" value={setup.legs} onChange={(v) => set({ legs: v })} options={LENGTHS} className="[&>button]:px-1" />
          </Rule>}
          {!party && setup.legs > 1 && (
            <Rule label="Sets">
              <Segmented label="Sets" value={setup.sets} onChange={(v) => set({ sets: v })} options={SETS} className="[&>button]:px-1" />
            </Rule>
          )}
        </div>

        {handicapped && <p className="text-mute side:col-start-2 side:text-sm">Weaker players get a head start, worked out from everyone’s own darts, so anyone can win.</p>}
        {NOTES[game] && <p className="text-mute side:col-start-2 side:text-sm">{NOTES[game]}</p>}
        {party && <p className="hidden side:block side:col-start-2 side:text-sm text-mute">{PITCH[game]}</p>}
        {IN_APP ? null : config.source === 'arcade' ? (
          <p className="text-mute">Arcade mode: throw with the mouse here, or join on a phone and throw there. Nothing here counts towards your real results.</p>
        ) : config.source !== 'autodarts' && config.cameras_present === false && (
          <p className="text-mute">No cameras found. You can still play: click the board to score each dart.</p>
        )}

        {/* In reach on a small laptop, where the rules can run off the screen. */}
        <div className="sticky bottom-0 bg-panel -my-3 py-3 grid side:static side:m-0 side:p-0 side:row-start-1 side:col-start-2">
          <button type="button" onClick={start} disabled={busy || !!problem} className="btn-go side:min-h-11 side:py-0">Start {game}</button>
        </div>
        {(problem || failed) && (
          <p role="status" className="font-semibold side:col-start-2">
            {problem || `The game didn’t start. ${IN_APP ? 'Try again.' : 'Check the server is running, then try again.'}`}
          </p>
        )}
      </section>
    </div>
  )
}
