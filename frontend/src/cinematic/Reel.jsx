import Caricature from '../art/Caricature'
import { shortLabel } from '../gameInfo'
import BroadcastBoard from './BroadcastBoard'
import { BOARD, FRAME } from './reelView'

// The picture of the highlights: the board close up, whose darts they are, and
// what they made. `reel` is what show.js asked for.
export default function Reel({ reel: { n, of, moment, darts, view, pose, done, wipe, colour }, players }) {
  const me = moment && players[moment.player]
  return (
    <div className="show-reel">
      {me && <div className="reel-who" key={`who${moment.player}`}><Caricature look={me.look} pose={pose} className="block w-full h-full overflow-visible" /></div>}
      <div className="reel-frame" style={{ width: FRAME[0], height: FRAME[1] }}>
        <div className="reel-board" style={{
          width: BOARD, height: BOARD, marginLeft: -BOARD / 2, marginTop: -BOARD / 2,
          transform: `scale(${view.zoom}) translate(${(0.5 - view.x) * 100}%, ${(0.5 - view.y) * 100}%)`,
        }}>
          <BroadcastBoard darts={darts.filter((d) => d.x != null)} />
        </div>
        {me ? (
          <>
            <b className="reel-badge">Highlights</b>
            {of > 1 && <span className="reel-count">{Array.from({ length: of }, (_, i) => <i key={i} className={i < n ? 'on' : ''} />)}</span>}
            <span className="reel-darts">{moment.darts.map((d, i) => <b key={i} className={i < darts.length ? 'in' : ''}>{i < darts.length ? shortLabel(d.label) : ''}</b>)}</span>
            {done && <strong className="reel-title" key={`title${n}`} style={{ '--chars': moment.title.length }}>{moment.title}</strong>}
          </>
        ) : <div className="reel-card">Match highlights</div>}
        {wipe && <div className="reel-wipe" key={wipe} style={{ '--with': colour }} />}
      </div>
      {me && <div className="show-strap" key={`strap${n}`}><i style={{ background: me.cardBg }} /><b>{me.name}</b>{moment.note && <span>{moment.note}</span>}</div>}
    </div>
  )
}
