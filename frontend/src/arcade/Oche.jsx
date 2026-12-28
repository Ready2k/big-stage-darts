// Arcade mode: throwing a dart at the board on the screen, with a mouse, a
// trackpad or a finger. It lies over any of the app's boards. Move to aim, hold to
// steady the hand, let go to throw. The rules of it are in aim.js.
//
// The hand is moved by changing the elements, not by React state: it is redrawn on
// every frame.
import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { DART_TIP_Y } from '../art/Caricature'
import { dartTilt } from '../cinematic/geometry'
import { load, store } from '../config/storage'
import { isHot } from '../play/read'
import Hand, { DART_IN_HAND, GRIP, HotDart } from './Hand'
import { HANDS, canThrow, handLevel, isSteady, isTiring, land, looseness, noteOwn, swayAt } from './aim'

const FLIGHT = 340         // ms
const DART_IN_BOARD = 0.8  // as the boards draw it
const DRAW_BACK = 20       // mm the hand comes back while it is held
const FINGER = 96          // mm from a finger up to the sight, so that it can be seen
const TOUCH = window.matchMedia('(pointer: coarse)').matches
const LOST = 3000          // ms to wait for a thrown dart to be scored

const clamp = (v, a, b) => Math.max(a, Math.min(b, v))

// How many darts have been thrown on this device, up to when the help goes away.
const KEY = 'arcadeThrown', LEARNING = 6

// `half` is how many mm from the bull to the edge of the board's drawing, and
// `below` how many mm of room for a finger there is under it. `onThrow(x, y, seq)` resolves to whether the
// dart counted. `wait` holds the hand back while something else is going on.
export default function Oche({ game, look, half, below = 0, wait = false, onThrow, onRelease, onLand }) {
  const svg = useRef(null), hand = useRef(null), sight = useRef(null), ring = useRef(null), dart = useRef(null)
  const [flying, setFlying] = useState(null)       // { x, y, seq, from, tilt }: a dart on its way, or not scored yet
  const [learning, setLearning] = useState(() => load(KEY, 0) < LEARNING)
  if (flying && game.dart_seq !== flying.seq) setFlying(null)
  const ready = canThrow(game) && !wait && !flying
  const hot = !game.pub && !game.practice && isHot(game, game.current)
  const live = useRef(null)
  if (live.current == null) live.current = { aim: [30, half * 0.45], at: [30, half * 0.45], since: null, away: 1, out: null, seen: false }

  const level = handLevel()
  const heldFor = (now) => (live.current.since == null ? null : (now - live.current.since) / 1000)
  // Where the sight is. Everything in here has y pointing down, as SVG has it.
  const sightAt = (now) => {
    const s = live.current, [dx, dy] = swayAt(now / 1000, heldFor(now), level)
    return [s.at[0] + dx, s.at[1] + dy]
  }

  const draw = useEffectEvent((now, dt) => {
    if (!hand.current || !sight.current) return      // being taken away
    const s = live.current, held = heldFor(now)
    const follow = 1 - Math.exp(-dt / 45)
    s.at = s.at.map((v, i) => v + (s.aim[i] - v) * follow)
    // The hand sinks out of sight between darts and comes back with the next.
    const gone = s.out == null ? null : now - s.out
    s.away = ready ? Math.max(0, s.away - dt / 260) : gone != null && gone < 170 ? 0 : Math.min(1, s.away + dt / 260)
    if (ready && gone != null && gone > 170 && s.away > 0.9) s.out = null
    if (ready && s.away === 0) s.out = null
    const [x, y] = sightAt(now)
    const back = held == null ? 0 : clamp(held / 0.3, 0, 1)
    const flick = s.out == null ? 0 : clamp(gone / 90, 0, 1)
    const lean = -13 + clamp(x, -half, half) * 0.05
    const drop = 12 + DRAW_BACK * back * (1 - flick) - 46 * flick + s.away * s.away * (half * 2.4)
    hand.current.setAttribute('transform', `translate(${x} ${y + drop}) rotate(${lean}) scale(${1 + 0.07 * back}) translate(0 ${GRIP})`)
    hand.current.style.visibility = s.away >= 1 ? 'hidden' : ''
    for (const part of hand.current.querySelectorAll('[data-hand]')) part.style.display = (part.dataset.hand === 'open') === (s.out != null) ? '' : 'none'
    const show = ready && s.away < 0.3 && (s.seen || held != null)
    sight.current.style.display = show ? '' : 'none'
    if (!show) return
    sight.current.setAttribute('transform', `translate(${x} ${y})`)
    for (const c of ring.current.children) c.setAttribute('r', HANDS[level].ring * looseness(held))
    sight.current.style.color = isTiring(held) ? '#ff6b5e' : isSteady(held) ? '#7dffa8' : '#fff'
  })
  useEffect(() => {
    let frame, last = performance.now()
    const tick = (now) => { draw(now, Math.min(60, now - last)); last = now; frame = requestAnimationFrame(tick) }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [])

  // Taken away in the middle of a throw: let go of nothing.
  useEffect(() => { if (!ready) live.current.since = null }, [ready])

  const point = (e) => {
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.current.getScreenCTM().inverse())
    live.current.aim = [clamp(p.x, -half, half), clamp(p.y - (e.pointerType === 'touch' ? FINGER : 0), -half, half)]
    live.current.seen = true
  }
  const hold = () => { if (ready && live.current.since == null) live.current.since = performance.now() }
  const letGo = () => {
    const s = live.current, now = performance.now(), held = heldFor(now)
    if (held == null || !ready) return
    const from = sightAt(now), [x, y] = land(from, held, level)
    s.since = null
    s.out = now
    setFlying({ x, y, seq: game.dart_seq, from: [from[0], from[1] + 12 + DRAW_BACK], tilt: dartTilt(game.turn?.length ?? 0) })
    if (learning) { store(KEY, load(KEY, 0) + 1); setLearning(load(KEY, 0) < LEARNING) }
    onRelease?.()
  }

  // Space does what the button does: easier than holding down a trackpad.
  const key = useEffectEvent((e) => {
    if (e.code !== 'Space' || !ready || e.target.closest?.('input, textarea, select, dialog, [role=dialog]')) return
    e.preventDefault()
    if (e.type === 'keydown') hold()
    else letGo()
  })
  useEffect(() => {
    const on = (e) => key(e)
    window.addEventListener('keydown', on)
    window.addEventListener('keyup', on)
    return () => { window.removeEventListener('keydown', on); window.removeEventListener('keyup', on) }
  }, [])

  // Holding a finger down would select text or scroll the page on some phones.
  const touched = useEffectEvent((e) => { if (ready) e.preventDefault() })
  useEffect(() => {
    const on = (e) => touched(e), el = svg.current
    el.addEventListener('touchstart', on, { passive: false })
    return () => el.removeEventListener('touchstart', on)
  }, [])

  // The dart's flight. It is thrown point first, dips on the way and ends up
  // hanging from the board, so on the way it is seen from behind.
  const landed = useEffectEvent(async () => {
    const { x, y, seq } = flying
    onLand?.()
    noteOwn(x, -y)
    if (!await onThrow(x, -y, seq)) setFlying((f) => (f?.seq === seq ? null : f))
  })
  useEffect(() => {
    if (!flying) return undefined
    const { x, y, from, tilt } = flying, start = performance.now()
    let frame
    const fly = (now) => {
      if (!dart.current) return
      const p = clamp((now - start) / FLIGHT, 0, 1), q = 1 - (1 - p) ** 1.6
      const size = DART_IN_HAND + (DART_IN_BOARD - DART_IN_HAND) * q
      dart.current.setAttribute('transform', `translate(${from[0] + (x - from[0]) * q} ${from[1] + (y - from[1]) * q - 26 * Math.sin(Math.PI * q)}) `
        + `rotate(${-13 + (tilt + 13) * q}) scale(${size} ${-size * Math.cos(Math.PI * q)}) translate(0 ${-DART_TIP_Y})`)
      if (p < 1) frame = requestAnimationFrame(fly)
      else landed()
    }
    frame = requestAnimationFrame(fly)
    const lost = setTimeout(() => setFlying(null), FLIGHT + LOST)
    return () => { cancelAnimationFrame(frame); clearTimeout(lost) }
  }, [flying])

  return (
    <svg ref={svg} viewBox={`${-half} ${-half} ${2 * half} ${2 * half + below}`} role="application" data-ready={ready}
      aria-label="Throw a dart. Move to aim, hold to steady your hand, let go to throw. The space bar works too."
      className="absolute inset-0 z-20 w-full h-full overflow-visible select-none"
      style={{ touchAction: ready ? 'none' : undefined, pointerEvents: 'none', WebkitTouchCallout: 'none' }}>
      <g ref={dart} pointerEvents="none">{flying && <HotDart look={look} hot={hot} />}</g>
      <g ref={sight} pointerEvents="none" style={{ display: 'none' }}>
        <g ref={ring}>
          <circle r="40" fill="currentColor" fillOpacity="0.12" stroke="#000" strokeOpacity="0.6" strokeWidth="5.5" />
          <circle r="40" fill="none" stroke="currentColor" strokeWidth="2.6" />
        </g>
        <circle r="2.6" fill="currentColor" stroke="#000" strokeWidth="1.2" />
      </g>
      <g ref={hand} pointerEvents="none" style={{ visibility: 'hidden' }}><Hand look={look} hot={hot} /></g>
      {ready && learning && (
        <g pointerEvents="none" className="font-score" transform={`translate(0 ${half - 16})`}>
          <rect x={-half * 0.82} y="-13" width={half * 1.64} height="27" rx="6" fill="#0a1a13" fillOpacity="0.88" />
          <text textAnchor="middle" y="6" fontSize="17" fontWeight="700" fill="#f2e6c6">{below || TOUCH ? 'Hold a finger below your aim. Let go to throw.' : 'Hold to steady your hand. Let go to throw.'}</text>
        </g>
      )}
      {ready && (
        <rect x={-half} y={-half} width={2 * half} height={2 * half + (below || (TOUCH ? FINGER : 0))} fill="transparent" className="cursor-none"
          style={{ pointerEvents: 'all', touchAction: 'none' }}
          onPointerMove={point}
          onPointerDown={(e) => { if (e.button) return; e.currentTarget.setPointerCapture(e.pointerId); point(e); hold() }}
          onPointerUp={letGo}
          onPointerCancel={() => { live.current.since = null }}
          onContextMenu={(e) => e.preventDefault()} />
      )}
    </svg>
  )
}
