import { Dial } from './dial'
import { SafeMarks } from './Safe'
import { Found } from './Barrels'
import Pop from './Pop'
import { FlockScene, GolfScene } from './scenes'
import { spot } from './geometry'
import { FIELD_SKIN, GOLF_SKIN, cellarSkin, safeSkin } from './skins'

const LABELS = { 'Crazy Golf': 'The hole, laid out on the dartboard', 'The Cellar Job': 'The safe’s dial on the dartboard', 'Barrel Hunt': 'The cellar, with a bay behind every number', 'Woolly Jumpers': 'The field, on the dartboard' }

// The board as this game dresses it. `act` is from useAct(), `call` from useCall().
// `mine` are the numbers of a player's own barrels, ringed in their `colour`: only on their phone.
export default function PubBoard({ game, act, call, darts, onPick, mine, colour }) {
  const t = game.table
  const [skin, inside] = {
    'Crazy Golf': () => [GOLF_SKIN, <GolfScene key="g" game={game} act={act} />],
    'The Cellar Job': () => [safeSkin(t.tries), <SafeMarks key="s" tries={t.tries} />],
    'Barrel Hunt': () => [cellarSkin(t.tapped), <Found key="b" table={t} />],
    'Woolly Jumpers': () => [FIELD_SKIN, <FlockScene key="f" game={game} act={act} call={call} />],
  }[game.mode]()
  return <Dial skin={skin} label={LABELS[game.mode]} darts={darts} onPick={onPick}>{inside}{mine?.map((n) => { const [x, y] = spot(n, 189); return <circle key={n} cx={x} cy={-y} r="16" fill="none" stroke={colour} strokeWidth="4" /> })}<Pop game={game} held={act?.stage === 0} /></Dial>
}
