import { useState } from 'react'
import { step } from '../gameInfo'
import { runLength, segmentAt } from './geometry'

// Picking the two numbers for the sheepdog. `call` is { first } while that goes
// on, `pick(x, y)` takes a place on the board in mm and `send(first, last)` is
// what to do with the two.
export function useCall(game, may, send) {
  const [state, setState] = useState(null)      // { first, at }
  const call = may && state?.at === step(game) ? state : null
  const open = () => setState({ first: null, at: step(game) })
  const close = () => setState(null)
  const pick = (x, y) => {
    const n = segmentAt(x, y)
    if (call.first === n) setState({ ...call, first: null })
    else if (call.first === null) setState({ ...call, first: n })
    else if (runLength(call.first, n) <= game.table.reach) { close(); send(call.first, n) }
  }
  const asks = call && (call.first === null ? 'Pick the number where the dog starts.' : `From ${call.first} to where? The lit numbers are in reach.`)
  return { call, open, close, pick, asks }
}
