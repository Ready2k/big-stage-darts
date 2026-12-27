import { Dial } from './dial'
import { SafeMarks } from './Safe'
import { Found } from './Barrels'
import { FlockScene, GolfScene } from './scenes'
import { FIELD_SKIN, GOLF_SKIN, cellarSkin, safeSkin } from './skins'

const LABELS = { 'Crazy Golf': 'The hole, laid out on the dartboard', 'The Cellar Job': 'The safe’s dial on the dartboard', 'Barrel Hunt': 'The cellar, with a bay behind every number', 'Woolly Jumpers': 'The field, on the dartboard' }

// The board as this game dresses it. `act` is from useAct(), `call` from useCall().
export default function PubBoard({ game, act, call, darts, onPick }) {
  const t = game.table
  const [skin, inside] = {
    'Crazy Golf': () => [GOLF_SKIN, <GolfScene key="g" game={game} act={act} />],
    'The Cellar Job': () => [safeSkin(t.tries), <SafeMarks key="s" tries={t.tries} />],
    'Barrel Hunt': () => [cellarSkin(t.tapped), <Found key="b" table={t} />],
    'Woolly Jumpers': () => [FIELD_SKIN, <FlockScene key="f" game={game} act={act} call={call} />],
  }[game.mode]()
  return <Dial skin={skin} label={LABELS[game.mode]} darts={darts} onPick={onPick}>{inside}</Dial>
}
