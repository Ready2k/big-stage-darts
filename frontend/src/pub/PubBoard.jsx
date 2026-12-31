import { Dial } from './dial'
import { SafeMarks } from './Safe'
import { Found } from './Barrels'
import Pop from './Pop'
import { FlockScene, GolfScene } from './scenes'
import { spot } from './geometry'
import { PotatoScene } from './Potato'
import { Yard } from './Rats'
import { BarTop } from './Pints'
import { BAR_SKIN, YARD_SKIN, cellarSkin, fieldSkin, golfSkin, potatoSkin, safeSkin, tugSkin } from './skins'

const LABELS = { 'Crazy Golf': 'The hole, laid out on the dartboard', 'The Cellar Job': 'The safe’s dial on the dartboard', 'Barrel Hunt': 'The cellar, with a bay behind every number', 'Woolly Jumpers': 'The field, on the dartboard',
  'Hot Potato': 'The board, with the numbers that pass the potato on lit', 'Splat the Rat': 'The yard, with rats running round the board', 'Tug of War': 'The board, with the numbers that pull the rope lit', 'Shove a Pint': 'The top of the bar, on the dartboard' }

// The board as this game dresses it. `act` is from useAct(), `call` from useCall().
// `mine` are the numbers of a player's own barrels, ringed in their `colour`: only on their phone.
export default function PubBoard({ game, act, call, darts, onPick, mine, colour }) {
  const t = game.table
  const [skin, inside] = {
    'Crazy Golf': () => [golfSkin((act?.from ?? game).table.hole.theme), <GolfScene key="g" game={game} act={act} />],
    'The Cellar Job': () => [safeSkin(t.tries, t.place), <SafeMarks key="s" tries={t.tries} parrot={t.parrot} />],
    'Barrel Hunt': () => [cellarSkin(t.tapped), <Found key="b" table={t} />],
    'Woolly Jumpers': () => [fieldSkin(t.land), <FlockScene key="f" game={game} act={act} call={call} />],
    'Hot Potato': () => [potatoSkin(act ? act.from.table.lit : t.lit), <PotatoScene key="p" game={game} act={act} />],
    'Splat the Rat': () => [YARD_SKIN, <Yard key="r" table={t} moment={game.moment} />],
    'Tug of War': () => [tugSkin(t.lit, t.team), null],
    'Shove a Pint': () => [BAR_SKIN, <BarTop key="p" table={t} act={act} />],
  }[game.mode]()
  return <Dial skin={skin} label={LABELS[game.mode]} darts={darts} onPick={onPick}>{inside}{mine?.map((n) => { const [x, y] = spot(n, 189); return <circle key={n} cx={x} cy={-y} r="16" fill="none" stroke={colour} strokeWidth="4" /> })}<Pop game={game} held={act?.stage === 0} /></Dial>
}
