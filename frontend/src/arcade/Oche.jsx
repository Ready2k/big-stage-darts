// Arcade mode: throwing a dart at the board on the screen, with a mouse, a
// trackpad or a finger. It lies over any of the app's boards. Move to aim, hold to
// close the ring, let go to throw. The rules of it are in aim.js.
//
// The hand is moved by changing the elements, not by React state: it is redrawn on
// every frame.
import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { DART_TIP_Y } from '../art/Caricature'
import { dartTilt } from '../cinematic/geometry'
import { load, store } from '../config/storage'
import { isHot } from '../play/read'
import Hand, { DART_IN_HAND, GRIP, HotDart } from './Hand'
import { canThrow, fingerAim, handLevel, isTiring, land, noteOwn, offBoard, release, ringAt, swayAt } from './aim'

const FLIGHT = 340         // ms
const DART_IN_BOARD = 0.8  // as the boards draw it
const DRAW_BACK = 20       // mm the hand comes back while it is held
const HOME_BAR = 32        // px at the bottom of the screen that are for the phone itself
const UNDER = 96           // mm under the board that take a finger
const TOUCH = window.matchMedia('(pointer: coarse)').matches
const LOST = 3000          // ms to wait for a thrown dart to be scored

const clamp = (v, a, b) => Math.max(a, Math.min(b, v))

// How many darts have been thrown on this device, up to when the help goes away.
const KEY = 'arcadeReleases', LEARNING = 6

const TELL = 1300          // ms to say how a dart was let go
const COLOURS = { clean: '#7dffa8', early: '#ffd84a', late: '#ff9a5e' }
// `fell` is how many mm below the sight it landed: chance has a say too, so it is only
// said to have gone high or dropped when it did.
function words(how, held, fell) {
  if (how === 'clean') return 'Clean!'
  if (held < 0.35) return 'Too quick. Hold until it’s green.'
  if (how === 'early') return fell < -3 ? 'Too early: it went high' : 'Too early'
  return (isTiring(held) ? 'Held too long' : 'Too late') + (fell > 3 ? ': it dropped' : '')
}

// `half` is how many mm from the bull to the edge of the board's drawing, and
// `below` how many mm of room for a finger there is under it. `onThrow(x, y, seq)` resolves to whether the
// dart counted. `guide` (true or false) is for somebody's first darts: true says when to let go. `onRelease(how)` hears 'clean', 'early' or 'late'. `wait` holds the hand back while something else is going on.
export default function Oche({ game, look, half, below = 0, wait = false, guide = null, onThrow, onRelease, onLand }) {
  const svg = useRef(null), hand = useRef(null), sight = useRef(null), ring = useRef(null), dart = useRef(null)
  const [flying, setFlying] = useState(null)       // { x, y, seq, from, tilt }: a dart on its way, or not scored yet
  const [learning, setLearning] = useState(() => load(KEY, 0) < LEARNING)
  const [told, setTold] = useState(null)           // { how, text }: how the last dart was let go
  const [cue, setCue] = useState(null)             // with `guide`, what to do right now: 'hold' or 'now'
  const [keeping, setKeeping] = useState(false)    // aimed off the board, so letting go throws nothing
  if (flying && game.dart_seq !== flying.seq) setFlying(null)
  const ready = canThrow(game) && !wait && !flying
  const hot = !game.pub && !game.practice && isHot(game, game.current)
  const live = useRef(null)
  if (live.current == null) live.current = { aim: [30, half * 0.45], at: [30, half * 0.45], since: null, away: 1, out: null, seen: false, off: false, let: null, cue: null }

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
    // The ring stays where the dart was let go until it has landed inside it.
    const left = s.let && now - s.let.at < FLIGHT + 250 ? s.let : null
    const show = left || (ready && s.away < 0.3 && (s.seen || held != null))
    sight.current.style.display = show ? '' : 'none'
    if (!show) return
    sight.current.setAttribute('transform', left ? `translate(${left.x} ${left.y})` : `translate(${x} ${y})`)
    for (const c of ring.current.children) c.setAttribute('r', left ? left.r : ringAt(held, level))
    const how = left ? left.how : held == null ? null : release(held, level)
    const due = !guide || left || held == null ? null : how === 'clean' ? 'now' : 'hold'
    if (due !== s.cue) { s.cue = due; setCue(due) }
    sight.current.style.opacity = s.off && !left ? 0.35 : 1
    sight.current.style.color = left ? COLOURS[how] : isTiring(held) ? '#ff6b5e' : how === 'clean' && !s.off ? COLOURS.clean : '#fff'
  })
  useEffect(() => {
    let frame, last = performance.now()
    const tick = (now) => { draw(now, Math.min(60, now - last)); last = now; frame = requestAnimationFrame(tick) }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [])

  // Taken away in the middle of a throw: let go of nothing.
  const drop = () => { live.current.since = null; setKeeping(false) }
  useEffect(() => { if (!ready) live.current.since = null }, [ready])
  useEffect(() => {
    if (!told) return undefined
    const timer = setTimeout(() => setTold(null), TELL)
    return () => clearTimeout(timer)
  }, [told])

  const point = (e) => {
    const s = live.current, toBoard = svg.current.getScreenCTM().inverse()
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(toBoard)
    const lowest = new DOMPoint(0, window.innerHeight - HOME_BAR).matrixTransform(toBoard).y
    const y = e.pointerType === 'touch' ? fingerAim(p.y, lowest) : p.y
    s.aim = [clamp(p.x, -half, half), clamp(y, -half, half)]
    s.seen = true
    s.off = offBoard([p.x, y])
    setKeeping(s.off && s.since != null)
  }
  const hold = () => {
    const s = live.current
    if (!ready || s.since != null) return
    s.since = performance.now()
    setKeeping(s.off)
  }
  const letGo = () => {
    const s = live.current, now = performance.now(), held = heldFor(now)
    if (held == null || !ready) return
    if (s.off) { drop(); return }
    const from = sightAt(now), [x, y] = land(from, held, level), how = release(held, level)
    s.since = null
    s.let = { x: from[0], y: from[1], r: ringAt(held, level), how, at: now }
    setTold({ how, text: words(how, held, y - from[1]) })
    s.out = now
    setFlying({ x, y, seq: game.dart_seq, from: [from[0], from[1] + 12 + DRAW_BACK], tilt: dartTilt(game.turn?.length ?? 0) })
    if (learning) { store(KEY, load(KEY, 0) + 1); setLearning(load(KEY, 0) < LEARNING) }
    onRelease?.(how)
  }

  // Space does what the button does: easier than holding down a trackpad.
  const key = useEffectEvent((e) => {
    if (e.code === 'Escape' && e.type === 'keydown') drop()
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

  const line = keeping ? { text: 'Let go to keep the dart', size: 22 } : told ? { text: told.text, colour: COLOURS[told.how], size: 22 }
    : cue && ready ? { text: cue === 'now' ? 'Let go!' : 'Keep holding…', colour: cue === 'now' ? COLOURS.clean : undefined, size: 26 }
    : ready && learning && guide == null ? { text: below || TOUCH ? 'Hold below your aim. Let go on green.' : 'Hold, and let go when the ring is green.', size: 18 } : null

  return (
    <svg ref={svg} viewBox={`${-half} ${-half} ${2 * half} ${2 * half + below}`} role="application" data-ready={ready}
      aria-label="Throw a dart. Move to aim, hold until the ring is green, let go to throw. Move off the board to keep the dart. The space bar works too."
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
      {line && (
        <g pointerEvents="none" className="font-score" transform={`translate(0 ${half - 16})`}>
          <rect x={-line.text.length * line.size * 0.23 - 12} y={-line.size * 0.78} width={line.text.length * line.size * 0.46 + 24} height={line.size * 1.5} rx="6" fill="#0a1a13" fillOpacity="0.94" />
          <text role="status" textAnchor="middle" y={line.size * 0.33} fontSize={line.size} fontWeight="700" fill={line.colour ?? '#f2e6c6'}>{line.text}</text>
        </g>
      )}
      {ready && (
        <rect x={-half} y={-half} width={2 * half} height={2 * half + (below || (TOUCH ? UNDER : 0))} fill="transparent" className="cursor-none"
          style={{ pointerEvents: 'all', touchAction: 'none' }}
          onPointerMove={point}
          onPointerDown={(e) => { if (e.button) return; e.currentTarget.setPointerCapture(e.pointerId); point(e); hold() }}
          onPointerUp={letGo}
          onPointerCancel={drop}
          onContextMenu={(e) => e.preventDefault()} />
      )}
    </svg>
  )
}
