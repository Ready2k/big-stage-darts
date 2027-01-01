// Crazy Golf on the main screen: the sleeping dog can be picked up. Click it and
// then a new place, or drag it there (useDog.js). Lies over the board, and over the arcade hand.
import { useRef, useState } from 'react'
import { SleepingDog } from './Course'
import { DIAL_HALF } from './geometry'

const DRAG = 8       // mm the pointer moves before it is a drag and not a click

export default function DogHandle({ dog, at }) {
  const svg = useRef(null), press = useRef(null)
  const [pointer, setPointer] = useState(null)       // null until it has moved
  if (!dog.held && pointer) setPointer(null)
  const place = (e) => { const q = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.current.getScreenCTM().inverse()); return [q.x, -q.y] }
  const [x, y] = dog.held && pointer ? pointer : at
  return (
    <svg ref={svg} viewBox={`${-DIAL_HALF} ${-DIAL_HALF} ${2 * DIAL_HALF} ${2 * DIAL_HALF}`} aria-hidden="true"
      className="absolute inset-0 z-20 w-full h-full select-none pointer-events-none"
      onPointerDown={(e) => {
        if (e.button) return
        svg.current.setPointerCapture(e.pointerId)
        press.current = { from: place(e), fresh: !dog.held, moved: false }
        if (!dog.held) dog.take()
      }}
      onPointerMove={(e) => {
        const p = place(e), now = press.current
        if (now && Math.hypot(p[0] - now.from[0], p[1] - now.from[1]) > DRAG) now.moved = true
        if (now ? now.moved : dog.held) setPointer(p)
      }}
      onPointerUp={(e) => {
        const now = press.current
        press.current = null
        if (now && (now.moved || !now.fresh)) dog.put(...place(e))
      }}
      onPointerCancel={() => { press.current = null }}>
      {dog.held && <circle r={DIAL_HALF} fill="transparent" className="pointer-events-auto cursor-grabbing touch-none" />}
      <g transform={`translate(${x} ${-y})`} className={dog.held ? '' : 'pointer-events-auto cursor-grab touch-none'}>
        <circle r="28" fill="transparent" stroke="#f0c33c" strokeWidth="4" className={`pub-pick ${dog.held ? 'pub-picked' : ''}`} />
        {dog.held && <g transform="scale(1.15)"><SleepingDog /></g>}
      </g>
    </svg>
  )
}
