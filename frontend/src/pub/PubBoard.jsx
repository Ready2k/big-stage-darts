import { Dial } from './dial'
import { Course, Rolling } from './Course'
import { SafeMarks } from './Safe'
import { Found } from './Barrels'
import { Field } from './Field'
import { FIELD_SKIN, GOLF_SKIN, cellarSkin, safeSkin } from './skins'
import { step } from '../gameInfo'

const LABELS = { 'Crazy Golf': 'The hole, laid out on the dartboard', 'The Cellar Job': 'The safe’s dial on the dartboard', 'Barrel Hunt': 'The cellar, with a bay behind every number', 'Woolly Jumpers': 'The field, on the dartboard' }

function Golf({ game, act }) {
  const { table, players, current } = act?.from ?? game
  const who = act ? act.moment.who : current, me = players[who]
  const others = players.map((p, i) => ({ at: p.state.ball, i, quiet: true })).filter((b) => b.i !== who && !players[b.i].state.done)
  const shared = { hole: table.hole, size: table.cups[me.state.cup], dog: table.dog }
  if (!act) return <Course {...shared} balls={[...others, { at: me.state.ball, i: who }]} />
  const { path, end } = act.moment, home = end === 'dog' && act.stage ? table.hole.tee : path.at(-1)
  if (act.stage) return <Course {...shared} awake={end === 'dog'} track={path} balls={[...others, { at: home, i: who }]} />
  return <Rolling key={step(game)} path={path} ms={act.ms[0]}>{(ball) => <Course {...shared} track={path} balls={[...others, { at: ball, i: who }]} />}</Rolling>
}

function Sheep({ game, act }) {
  if (!act) return <Field sheep={game.table.sheep} posts={game.table.posts} />
  const { posts, caught = [], end } = act.moment
  return <Field sheep={act.from.table.sheep} posts={posts} caught={end === 'pen' ? caught : []} down={end === 'ram' && act.stage === 1} />
}

// The board as this game dresses it. `act` is from useAct().
export default function PubBoard({ game, act, darts, onPick }) {
  const t = game.table
  const [skin, inside] = {
    'Crazy Golf': () => [GOLF_SKIN, <Golf key="g" game={game} act={act} />],
    'The Cellar Job': () => [safeSkin(t.tries), <SafeMarks key="s" tries={t.tries} />],
    'Barrel Hunt': () => [cellarSkin(t.tapped), <Found key="b" table={t} />],
    'Woolly Jumpers': () => [FIELD_SKIN, <Sheep key="f" game={game} act={act} />],
  }[game.mode]()
  return <Dial skin={skin} label={LABELS[game.mode]} darts={darts} onPick={onPick}>{inside}</Dial>
}
