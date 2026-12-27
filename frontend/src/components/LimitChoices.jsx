import { settleOptions } from '../gameInfo'

// The choices when nobody has finished in 60 darts each. `send` answers with one
// of them. Phones use it too, so nothing here may import config/api.js.
export default function LimitChoices({ game, send, busy }) {
  return (
    <div className="grid sm:grid-cols-2 gap-3">
      {settleOptions(game).map(([id, label, about]) => (
        <button key={id} type="button" disabled={busy} onClick={() => send(id)}
          className="btn flex-col items-start justify-center gap-0.5 px-4 py-3 text-left whitespace-normal">
          <span className="font-score font-bold text-2xl leading-tight">{label}</span>
          <span className="font-medium text-mute">{about}</span>
        </button>
      ))}
    </div>
  )
}
