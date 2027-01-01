import { useEffect, useEffectEvent, useState } from 'react'

// Picking up golf's sleeping dog on the main screen (DogHandle.jsx draws it).
// `may` says whether somebody can move it now. `held` stays true while the computer
// throws, so nobody loses the dog halfway. `move(x, y)` gives whether it was allowed.
export function useDog(table, may, move) {
  const [state, setState] = useState(null)      // { hole, no }, `no` after a place that won't do
  const held = table.movers?.length && state?.hole === table.hole_no ? state : null
  const take = () => setState({ hole: table.hole_no })
  const leave = () => setState(null)
  const put = async (x, y) => {
    if (Math.hypot(x - table.dog[0], y - table.dog[1]) < 12) return leave()     // back where it was costs nothing
    setState((await move(x, y)) ? null : { hole: table.hole_no, no: true })
  }
  const esc = useEffectEvent((e) => e.key === 'Escape' && leave())
  useEffect(() => {
    if (!held) return undefined
    const on = (e) => esc(e)
    window.addEventListener('keydown', on)
    return () => window.removeEventListener('keydown', on)
  }, [held])
  const asks = held && (held.no ? 'Not there. Give the cup, the balls and the passages some room.' : 'Click where the dog should sleep, or press Esc to leave it.')
  return { may, held: may && !!held, take, leave, put, asks: may ? asks : null }
}
