// What lies on the board in the two games that move, on the main screen and on
// phones alike. `act` is from useAct().
import { step } from '../gameInfo'
import { Course, Rolling } from './Course'
import { RunningDog } from './Dog'
import { Field, RunMarks } from './Field'
import { COLOURS, dogLap, edgeRun, segmentAt } from './geometry'

const place = ([x, y]) => `translate(${x} ${-y})`

export function GolfScene({ game, act }) {
  const { table, players, current } = act?.from ?? game
  const who = act ? act.moment.who : current, me = players[who]
  const others = players.map((p, i) => ({ at: p.state.ball, i, quiet: true })).filter((b) => b.i !== who && !players[b.i].state.done)
  const shared = { hole: table.hole, size: table.cups[me?.state.cup ?? 'pint'], dog: table.dog }
  if (!act) return <Course {...shared} balls={[...others, { at: me.state.ball, i: who }]} />
  const { path, end } = act.moment
  if (!act.stage) return <Rolling key={step(game)} path={path} ms={act.ms[0]}>{(ball) => <Course {...shared} track={path} balls={[...others, { at: ball, i: who }]} />}</Rolling>
  if (end !== 'dog') return <Course {...shared} track={path} balls={[...others, { at: path.at(-1), i: who }]} />
  // It is off with the ball: once round the course, to the tee, and then to a new spot.
  const { points, tee } = dogLap(act.moment.dog_from, table.hole.tee, act.moment.dog_to)
  return (
    <Rolling key={`${step(game)} dog`} path={points} ms={act.ms[1] - 300} steady>
      {(dog, { leg, left, done }) => (
        <>
          <Course {...shared} dog={done ? act.moment.dog_to : null} balls={leg >= tee ? [...others, { at: table.hole.tee, i: who }] : others} />
          {!done && <g transform={place(dog)}><RunningDog left={left} ball={leg < tee ? COLOURS[who] : null} /></g>}
        </>
      )}
    </Rolling>
  )
}

// `call` is { first } while somebody picks where the sheepdog runs.
export function FlockScene({ game, act, call }) {
  if (!act) return <>{call && <RunMarks first={call.first} reach={game.table.reach} />}<Field sheep={game.table.sheep} posts={game.table.posts} /></>
  const { posts, caught = [], end, run } = act.moment
  if (end !== 'herded') return <Field sheep={act.from.table.sheep} posts={posts} caught={end === 'pen' ? caught : []} down={end === 'ram' && act.stage === 1} />
  if (act.stage) return <Field sheep={game.table.sheep} />
  const after = Object.fromEntries(game.table.sheep.map((s) => [s.id, s])), points = edgeRun(run)
  return (
    <Rolling key={step(game)} path={points} ms={act.ms[0]} steady>
      {(dog, { leg, left }) => {
        // Each sheep moves as the dog comes by.
        const passed = run.slice(0, leg + 1)
        return (
          <>
            <Field sheep={act.from.table.sheep.map((s) => (passed.includes(segmentAt(s.x, s.y)) ? after[s.id] ?? s : s))} />
            <g transform={place(dog)}><RunningDog coat="collie" left={left} /></g>
          </>
        )
      }}
    </Rolling>
  )
}
