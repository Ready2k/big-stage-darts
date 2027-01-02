import { useState } from 'react'
import { post } from '../config/api'

// Undo, "correct a dart" and manual scoring, shared by the scoreboard and
// broadcast views. `onPick` is null when a click on the board means nothing.
export function useBoardInput(game, config) {
  const [seq, setSeq] = useState(null)   // number of the dart being corrected
  const [undone, setUndone] = useState(null)   // darts left after Undo, until the next one
  const arcade = config.source === 'arcade'   // darts are thrown with the hand (arcade/HandHere.jsx)
  // Nothing is watching the board, so clicks on it are the only way to score.
  const manual = arcade ? false : config.source === 'autodarts' ? !config.autodarts_connected : config.cameras_present === false || game?.cameras?.state === 'none'
  const visits = game?.visits ?? []
  // A dart thrown on the screen can't have been misread, so it stands.
  const mayFix = !arcade
  const canCorrect = mayFix && visits.length > 0 && (!game.over || !!game.practice)   // a drill isn't final
  // Undone, or two visits ago by now: stop, rather than correct another dart.
  const visit = canCorrect ? visits.find((v) => v.darts.some((d) => d.seq === seq)) : undefined
  const correcting = !!visit
  const humanToThrow = !!game && !game.over && !game.paused && !game.review && !game.asking && !game.players?.[game.current]?.is_ai

  // Our cameras and Autodarts won't read an undone dart again, as it is still in
  // the board: a click can say where it landed.
  const replacing = !arcade && !manual && humanToThrow && undone !== null && undone === game.dart_seq

  const correct = (body) => {
    setSeq(null)
    post('/game/correct', { seq, ...body })
  }
  const throwDart = (x_mm, y_mm) => {
    setUndone(null)
    post('/debug/simulate_hit', { x_mm, y_mm })
  }

  return {
    manual,
    arcade,
    mayFix,
    canCorrect,
    correcting,
    replacing,
    visits,
    // While correcting: the dart, and the visit to show on the board.
    chosen: visit?.darts.find((d) => d.seq === seq),
    visit: visit && { player: visit.player, darts: visit.darts.map((d) => ({ ...d, picked: d.seq === seq })) },
    choose: setSeq,
    toggleCorrect: () => setSeq(correcting ? null : visits.at(-1).darts.at(-1).seq),
    remove: () => correct({ remove: true }),
    undo: async () => {
      setSeq(null)
      const done = await (await post('/game/undo'))?.json().catch(() => null)
      setUndone(done?.ok ? done.game?.dart_seq ?? null : null)
    },
    onPick: correcting ? (x_mm, y_mm) => correct({ x_mm, y_mm }) : (manual && humanToThrow) || replacing ? throwDart : null,
  }
}
