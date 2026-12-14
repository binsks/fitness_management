import { useState } from 'react'
import type { FormEvent } from 'react'
import { api } from '../api'
import type { ProgressRow } from './types'
import { LineChart } from './charts'
import { dayKey, errText, fmtDate, loadGoal, num, saveGoal } from './util'

const keys = ['weight_kg', 'body_fat', 'waist_cm', 'chest_cm'] as const
const labels: Record<(typeof keys)[number], string> = {
  weight_kg: 'Weight (kg)', body_fat: 'Body fat (%)', waist_cm: 'Waist (cm)', chest_cm: 'Chest (cm)',
}
const RANGES: { label: string; days: number }[] = [
  { label: '7 days', days: 7 }, { label: '30 days', days: 30 }, { label: 'All', days: 0 },
]

export default function ProgressTab({ rows, reload }: { rows: ProgressRow[]; reload: () => Promise<void> }) {
  const [form, setForm] = useState<Record<string, string>>({ date: dayKey(new Date()), weight_kg: '', body_fat: '', waist_cm: '', chest_cm: '' })
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [range, setRange] = useState(0)
  const [goal, setGoal] = useState<number | null>(loadGoal)
  const [goalIn, setGoalIn] = useState(goal !== null ? String(goal) : '')

  const cutoff = range ? Date.now() - range * 864e5 : 0
  const orderedRows = [...rows].sort((a, b) => a.date.localeCompare(b.date))
  const weights = orderedRows
    .filter((r) => +new Date(`${r.date}T00:00:00`) >= cutoff)
    .map((r) => ({ label: fmtDate(r.date), value: num(r.weight_kg) }))
    .filter((p): p is { label: string; value: number } => p.value !== null)
  const allW = orderedRows.map((r) => num(r.weight_kg)).filter((v): v is number => v !== null)
  const lastW = allW[allW.length - 1]
  const toGo = goal !== null && lastW !== undefined ? Math.round((goal - lastW) * 10) / 10 : null
  const weightChange = allW.length > 1 ? Math.round((allW[allW.length - 1] - allW[allW.length - 2]) * 10) / 10 : null

  function applyGoal() {
    const v = num(goalIn)
    const next = v !== null && v > 0 ? v : null
    setGoal(next)
    saveGoal(next)
  }

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setMsg(null)
    const body: Record<string, unknown> = { date: form.date }
    for (const k of keys) if (form[k] !== '') body[k] = Number(form[k])
    if (Object.keys(body).length === 1) {
      setMsg({ ok: false, text: 'Enter at least one measurement.' })
      return
    }
    setBusy(true)
    try {
      await api.post('/api/progress/', body)
      await reload()
      setForm({ ...form, weight_kg: '', body_fat: '', waist_cm: '', chest_cm: '' })
      setMsg({ ok: true, text: 'Entry saved.' })
    } catch (err) {
      setMsg({ ok: false, text: errText(err) })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="progress-page">
      <header className="progress-intro">
        <span className="progress-kicker">YOUR TRENDS</span>
        <h2>Small steps add up.</h2>
        <p>Log measurements over time to see how your progress is changing.</p>
      </header>

      <section className="progress-summary" aria-label="Progress summary">
        <article className="progress-stat">
          <span>Latest weight</span><strong>{lastW !== undefined ? <>{lastW}<small> kg</small></> : '—'}</strong>
          <small>{rows.length ? 'Most recent measurement' : 'Add your first measurement'}</small>
        </article>
        <article className="progress-stat">
          <span>Since previous entry</span>
          <strong className={weightChange === null ? '' : weightChange === 0 ? 'steady' : 'changed'}>
            {weightChange === null ? '—' : <>{weightChange > 0 ? '+' : ''}{weightChange}<small> kg</small></>}
          </strong>
          <small>{weightChange === null ? 'Log again to see a change' : 'Weight change'}</small>
        </article>
        <article className="progress-stat">
          <span>Measurements logged</span><strong>{rows.length}</strong>
          <small>{rows.length === 1 ? '1 check-in recorded' : 'Across your history'}</small>
        </article>
      </section>

      <div className="progress-layout">
        <section className="db-card progress-log-card">
          <div className="progress-card-head"><div><span className="progress-kicker">CHECK IN</span><h3>Log measurements</h3><p>Add the measurements you want to track.</p></div><span className="progress-step">01</span></div>
          <form onSubmit={submit} className="db-form progress-form">
            <label className="progress-date">Entry date<input className="db-in" type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} /></label>
            {keys.map((k) => (
              <label key={k}>{labels[k]}
                <input className="db-in" type="number" step="0.1" min="0" inputMode="decimal" placeholder="Optional" value={form[k]} onChange={(e) => setForm({ ...form, [k]: e.target.value })} />
              </label>
            ))}
            <p className="progress-form-note">Only enter the measurements you want to track.</p>
            {msg && <div className={msg.ok ? 'db-ok' : 'db-alert'} role={msg.ok ? 'status' : 'alert'}>{msg.text}</div>}
            <button className="db-btn progress-save" disabled={busy}>{busy ? 'Saving…' : 'Save check-in'} <span aria-hidden="true">↗</span></button>
          </form>
        </section>

        <section className="db-card progress-chart-card">
          <div className="progress-card-head progress-chart-head">
            <div><span className="progress-kicker">WEIGHT</span><h3>Weight trend</h3><p>{lastW !== undefined ? <>Latest: <strong>{lastW} kg</strong></> : 'Your chart will appear after your first entry.'}</p></div>
            <div className="progress-ranges" role="group" aria-label="Select chart range">
              {RANGES.map((r) => (
                <button type="button" key={r.label} aria-pressed={range === r.days}
                  className={range === r.days ? 'selected' : ''} onClick={() => setRange(r.days)}>{r.label}</button>
              ))}
            </div>
          </div>
          {weights.length ? <LineChart data={weights} unit=" kg" goal={goal} /> : (
            <div className="progress-chart-empty"><span aria-hidden="true">↗</span><p>{rows.length ? 'No weight entries for this range. Choose another range or add a check-in.' : 'Your weight entries will be plotted here over time.'}</p></div>
          )}
          <p className="progress-chart-hint">Hover or drag across the chart to inspect a measurement.</p>

          <div className="progress-goal">
            <div><span className="progress-kicker">PERSONAL TARGET</span><strong>{goal !== null ? <>{goal}<small> kg</small></> : 'Not set'}</strong></div>
            <div className="progress-goal-form">
              <label className="sr-only" htmlFor="progress-target">Target weight in kilograms</label>
              <input id="progress-target" className="db-in" type="number" step="0.1" min="0" placeholder="Set target (kg)" value={goalIn}
                onChange={(e) => setGoalIn(e.target.value)} />
              <button type="button" className="db-btn alt sm" onClick={applyGoal}>{goal !== null ? 'Update' : 'Set target'}</button>
            </div>
            {toGo !== null && <p className="progress-goal-status">{toGo === 0 ? 'You reached your target.' : `${Math.abs(toGo)} kg ${toGo < 0 ? 'above' : 'below'} your target.`}</p>}
          </div>
        </section>
      </div>

      <section className="db-card progress-history-card">
        <div className="progress-card-head"><div><span className="progress-kicker">YOUR CHECK-INS</span><h3>Measurement history</h3><p>Most recent entries first · {rows.length} total</p></div></div>
        {rows.length ? (
          <div className="db-scroll progress-history-scroll">
            <table className="db-table progress-history">
              <thead><tr><th scope="col">Date</th>{keys.map((k) => <th scope="col" key={k}>{labels[k]}</th>)}</tr></thead>
              <tbody>
                {[...orderedRows].reverse().map((r, i) => (
                  <tr key={`${r.date}-${i}`}><td>{fmtDate(r.date)}</td>{keys.map((k) => <td key={k}>{r[k] ?? '—'}</td>)}</tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="progress-history-empty"><span aria-hidden="true">＋</span><p>Your saved check-ins will show up here. Start with any measurement you want to track.</p></div>
        )}
      </section>
    </div>
  )
}
