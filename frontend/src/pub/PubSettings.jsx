import Segmented from '../components/Segmented'
import { SETTINGS } from './rules'

// What can be set for a party game, for the Play screen and for a phone's lobby.
// `row(label, control)` lays one setting out; `change` gets { setting: value }.
export default function PubSettings({ mode, values, change, row }) {
  return SETTINGS[mode].map(([key, label, options, name = label]) => row(label, options.length > 3 ? (
    <select value={values[key]} aria-label={name} onChange={(e) => change({ [key]: e.target.value })} className="field w-full">
      {options.map(([id, text]) => <option key={id} value={id}>{text}</option>)}
    </select>
  ) : <Segmented label={name} value={values[key]} onChange={(v) => change({ [key]: v })} options={options} className="[&>button]:px-1" />))
}
