// While the computer throws in arcade mode, a tap on the board finishes its turn.
import { useState } from 'react'
import { load, store } from '../config/storage'

const KEY = 'arcadeHurried', LEARNING = 3      // taps until the help goes away
const TOUCH = window.matchMedia('(pointer: coarse)').matches

export default function Hurry({ game, onHurry }) {
  const [learning, setLearning] = useState(() => load(KEY, 0) < LEARNING)
  if (!game.arcade || game.pub || game.over || game.paused || game.asking || !game.players[game.current].is_ai) return null
  const tap = () => {
    if (learning) { store(KEY, load(KEY, 0) + 1); setLearning(load(KEY, 0) < LEARNING) }
    onHurry()
  }
  return (
    <button type="button" onClick={tap} aria-label="Finish the computer’s turn" className="absolute inset-0 z-20 w-full rounded-full grid items-end justify-items-center">
      {learning && <span className="mb-[3%] rounded-md bg-pit/85 px-3 py-1 font-score font-bold text-lg leading-tight text-sisal">{TOUCH ? 'Tap' : 'Click'} to finish its turn</span>}
    </button>
  )
}
