import { useEffect, useMemo, useRef, useState } from 'react'
import { api } from '../api'
import type { Plan, PlanDay } from './types'
import { errText } from './util'

type Props = { plan: Plan; day: PlanDay; onClose: () => void; onSaved: () => Promise<void> }
type Phase = 'run' | 'saving' | 'done' | 'error'
type SetInput = { reps: string }
type ExerciseResult = { workout_exercise: number; exercise_name: string; sets: { set_number: number; reps: number; weight_kg: number | null }[] }
type History = { exercise_results: ExerciseResult[] }

const CIRC = 2 * Math.PI * 54
const COLORS = ['#BFD9F2', '#8DC49A', '#E8923A', '#F4F8FC']

function speakCue(message: string) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window) || !('SpeechSynthesisUtterance' in window)) return
  window.speechSynthesis.cancel()
  window.speechSynthesis.resume()
  const cue = new SpeechSynthesisUtterance(message)
  cue.lang = 'en-US'
  cue.rate = 1.05
  cue.volume = 0.9
  window.speechSynthesis.speak(cue)
}

export default function Session({ plan, day, onClose, onSaved }: Props) {
  const exs = useMemo(() => [...day.exercises].sort((a, b) => a.order - b.order), [day])
  const [idx, setIdx] = useState(0)
  const [done, setDone] = useState<boolean[][]>(() => exs.map((e) => Array<boolean>(Math.max(1, e.sets)).fill(false)))
  const [inputs, setInputs] = useState<SetInput[][]>(() => exs.map((e) => Array.from({ length: Math.max(1, e.sets) }, () => ({ reps: '' }))))
  const [exerciseWeights, setExerciseWeights] = useState<string[]>(() => exs.map(() => ''))
  const [previous, setPrevious] = useState<ExerciseResult[]>([])
  const [rest, setRest] = useState(0)
  const [restMax, setRestMax] = useState(1)
  const [voiceCountdown, setVoiceCountdown] = useState(true)
  const [phase, setPhase] = useState<Phase>('run')
  const [error, setError] = useState('')
  const lastRest = useRef(0)
  const lastSpoken = useRef<number | null>(null)
  const [bits] = useState(() =>
    Array.from({ length: 30 }, (_, i) => ({ left: Math.random() * 100, delay: Math.random() * 0.9, color: COLORS[i % 4] })))

  useEffect(() => {
    let alive = true
    api.get<History[]>(`/api/workout-history/?workout_day=${day.id}`)
      .then((history) => {
        if (!alive || !history.length) return
        const latest = history[0]
        const results = latest.exercise_results ?? []
        setPrevious(results)
        setInputs((current) => current.map((exerciseSets, ei) => exerciseSets.map((input, si) => {
          const prior = results.find((item) => item.workout_exercise === exs[ei].id)?.sets.find((set) => set.set_number === si + 1)
          return input.reps || !prior ? input : { reps: String(prior.reps) }
        })))
        setExerciseWeights((current) => current.map((weight, ei) => {
          if (weight) return weight
          const priorWeights = results.find((item) => item.workout_exercise === exs[ei].id)?.sets.map((set) => set.weight_kg) ?? []
          if (!priorWeights.length || priorWeights.some((value) => value == null)) return ''
          return priorWeights.every((value) => value === priorWeights[0]) ? String(priorWeights[0]) : ''
        }))
      })
      .catch(() => undefined)
    return () => { alive = false }
  }, [day.id, exs])

  useEffect(() => {
    if (rest <= 0) return
    const t = setTimeout(() => setRest((r) => r - 1), 1000)
    return () => clearTimeout(t)
  }, [rest])

  useEffect(() => {
    const canSpeak = typeof window !== 'undefined' && 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window
    if (!voiceCountdown || phase !== 'run' || !canSpeak) {
      if (canSpeak) window.speechSynthesis.cancel()
      lastRest.current = rest
      return
    }
    if (rest > 0 && lastRest.current === 0) {
      lastSpoken.current = null
      speakCue(`Rest for ${rest} seconds.`)
    } else if (rest > 0 && [10, 5, 4, 3, 2, 1].includes(rest) && lastSpoken.current !== rest) {
      lastSpoken.current = rest
      speakCue(rest <= 5 ? String(rest) : '10 seconds')
    } else if (rest === 0 && lastRest.current > 0) {
      speakCue('Rest complete. Start your next set.')
      lastSpoken.current = null
    }
    lastRest.current = rest
  }, [rest, voiceCountdown, phase])

  useEffect(() => () => {
    if ('speechSynthesis' in window) window.speechSynthesis.cancel()
  }, [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (phase !== 'run') return
      if (e.key === 'Escape') onClose()
      if (e.key === 'ArrowRight') setIdx((i) => Math.min(exs.length - 1, i + 1))
      if (e.key === 'ArrowLeft') setIdx((i) => Math.max(0, i - 1))
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [phase, onClose, exs.length])

  const title = `${plan.name} · Day ${day.day_number}${day.name ? ` · ${day.name}` : ''}`
  const supportsVoice = typeof window !== 'undefined' && 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window

  if (!exs.length) {
    return (
      <div className="db-ses" role="dialog" aria-label="Workout">
        <div className="db-ses-in">
          <h2>{title}</h2>
          <p>This day has no exercises yet.</p>
          <button className="db-btn" onClick={onClose}>Close</button>
        </div>
      </div>
    )
  }

  const total = done.reduce((n, r) => n + r.length, 0)
  const doneCount = done.reduce((n, r) => n + r.filter(Boolean).length, 0)
  const ex = exs[idx]
  const exDone = done[idx].every(Boolean)
  const previousExercise = previous.find((item) => item.workout_exercise === ex.id)
  const targetReps = Number(String(ex.reps).split('-').at(-1)) || 0
  const previousReps = previousExercise?.sets ?? []
  const previousReachedTarget = previousReps.length >= ex.sets && previousReps.every((set) => set.reps >= targetReps)
  const previousWeight = previousReps.map((set) => set.weight_kg).filter((weight): weight is number => weight != null)
  const progression = previousExercise
    ? previousReachedTarget && previousWeight.length
      ? `You hit the rep target last time. If it felt comfortable, try ${(Math.round((Math.max(...previousWeight) + 2.5) * 2) / 2).toFixed(1)} kg, or repeat the same weight.`
      : 'Aim for one more rep per set when you can, using the same weight.'
    : ''

  function toggle(si: number) {
    const was = done[idx][si]
    if (!was && (!inputs[idx][si].reps || Number(inputs[idx][si].reps) < 1)) return
    const next = done.map((r) => [...r])
    next[idx][si] = !was
    setDone(next)
    if (was) { setRest(0); return }
    const finished = next.every((r) => r.every(Boolean))
    if (ex.rest_seconds > 0 && !finished) { setRest(ex.rest_seconds); setRestMax(ex.rest_seconds) }
    else setRest(0)
  }

  function updateSet(si: number, field: keyof SetInput, value: string) {
    setInputs((current) => current.map((sets, ei) => ei === idx
      ? sets.map((input, setIndex) => setIndex === si ? { ...input, [field]: value } : input)
      : sets))
  }

  function updateExerciseWeight(value: string) {
    setExerciseWeights((current) => current.map((weight, ei) => ei === idx ? value : weight))
  }

  async function finish() {
    setPhase('saving')
    setError('')
    try {
      await api.post('/api/workout-history/', {
        workout_day: day.id,
        set_results: exs.flatMap((exercise, ei) => inputs[ei].flatMap((input, si) =>
          done[ei][si] && input.reps ? [{ workout_exercise: exercise.id, set_number: si + 1, reps: Number(input.reps), weight_kg: exerciseWeights[ei] === '' ? null : Number(exerciseWeights[ei]) }] : [])),
      })
      await onSaved()
      setPhase('done')
    } catch (e) {
      setError(errText(e))
      setPhase('error')
    }
  }

  if (phase === 'done') {
    return (
      <div className="db-ses" role="dialog" aria-label="Workout complete">
        {bits.map((b, i) => <i key={i} className="db-conf" style={{ left: `${b.left}%`, background: b.color, animationDelay: `${b.delay}s` }} />)}
        <div className="db-ses-in" style={{ textAlign: 'center' }}>
          <h2 className="db-ses-h">Workout <em>complete</em></h2>
          <p>{doneCount} of {total} sets done · {title}</p>
          <button className="db-btn" onClick={onClose}>Back to dashboard</button>
        </div>
      </div>
    )
  }

  return (
    <div className="db-ses" role="dialog" aria-label="Workout in progress">
      <div className="db-ses-in">
        <div className="db-row-between">
          <span className="db-ses-title">{title}</span>
          <div className="db-ses-controls">
            <button type="button" className="db-btn alt sm db-light db-voice-toggle" disabled={!supportsVoice}
              aria-pressed={voiceCountdown} onClick={() => setVoiceCountdown((enabled) => !enabled)}>
              {supportsVoice ? `${voiceCountdown ? '🔊' : '🔇'} Voice ${voiceCountdown ? 'on' : 'off'}` : 'Voice unavailable'}
            </button>
            {supportsVoice && voiceCountdown && <button type="button" className="db-btn alt sm db-light db-voice-test" onClick={() => speakCue('Voice countdown is working.')}>Test voice</button>}
            <button className="db-x2" onClick={onClose} aria-label="Exit workout">×</button>
          </div>
        </div>
        <div className="db-prog" aria-label={`${doneCount} of ${total} sets done`}><i style={{ width: `${(doneCount / total) * 100}%` }} /></div>

        <div className="db-ses-card" key={idx}>
          <span className="db-chip">{ex.muscle_group}</span>
          <h2 className="db-ses-h">{ex.exercise_name}</h2>
          <p className="db-ses-sub">Target: {ex.sets} × {ex.reps} reps · rest {ex.rest_seconds}s</p>
          {previousExercise && <div className="db-prior" role="status">
            <strong>Last time</strong>
            <span>{previousReps.map((set) => `Set ${set.set_number}: ${set.reps} reps${set.weight_kg == null ? '' : ` at ${set.weight_kg} kg`}`).join(' · ')}</span>
            <span>{progression}</span>
          </div>}
          <label className="db-exercise-weight">Weight for all sets (kg) <span>Optional · leave blank for bodyweight</span>
            <input aria-label="Weight in kilograms for all sets of this exercise" type="number" min="0" step="0.5" inputMode="decimal"
              value={exerciseWeights[idx]} onChange={(event) => updateExerciseWeight(event.target.value)} placeholder="No added weight" />
          </label>
          <div className="db-sets">
            {done[idx].map((d, si) => <div className={`db-set-entry${d ? ' complete' : ''}`} key={si}>
              <span className="db-set-number">Set {si + 1}</span>
              <label>Reps completed<input aria-label={`Set ${si + 1} reps completed`} type="number" min="1" step="1" inputMode="numeric" value={inputs[idx][si].reps} onChange={(event) => updateSet(si, 'reps', event.target.value)} placeholder="e.g. 10" /></label>
              <button className={`db-set${d ? ' on' : ''}`} disabled={!d && (!inputs[idx][si].reps || Number(inputs[idx][si].reps) < 1)} onClick={() => toggle(si)} aria-pressed={d}
                aria-label={d ? `Undo set ${si + 1}` : `Mark set ${si + 1} done`}>{d ? '✓ Done' : inputs[idx][si].reps ? 'Done' : 'Add reps'}</button>
            </div>)}
          </div>
          <p className="db-ses-sub">Target is {ex.reps} reps. Enter the reps you completed, then tap Done. Weight is optional and applies to every set.</p>

          {rest > 0 && (
            <div className="db-rest">
              <svg viewBox="0 0 120 120" width="120" height="120" aria-hidden="true">
                <circle cx="60" cy="60" r="54" className="db-ring-bg" />
                <circle cx="60" cy="60" r="54" className="db-ring" strokeDasharray={CIRC}
                  strokeDashoffset={CIRC * (1 - rest / restMax)} transform="rotate(-90 60 60)" />
              </svg>
              <span className="db-rest-n" aria-live="polite">{rest}s</span>
              <div className="db-btnrow" style={{ justifyContent: 'center' }}>
                <button className="db-btn alt sm db-light" onClick={() => { setRest(rest + 15); setRestMax(restMax + 15) }}>+15s</button>
                <button className="db-btn alt sm db-light" onClick={() => setRest(0)}>Skip rest</button>
              </div>
            </div>
          )}
        </div>

        <div className="db-ses-nav">
          <button className="db-btn alt db-light" disabled={idx === 0} onClick={() => { setRest(0); setIdx(idx - 1) }}>← Previous</button>
          {idx < exs.length - 1
            ? <button className={`db-btn${exDone ? ' db-glow' : ' alt db-light'}`} onClick={() => { setRest(0); setIdx(idx + 1) }}>Next exercise →</button>
            : <button className="db-btn db-glow" onClick={finish} disabled={phase === 'saving'}>{phase === 'saving' ? 'Saving…' : 'Finish workout'}</button>}
        </div>

        <div className="db-dots">
          {exs.map((e, i) => (
            <button key={e.id} className={`db-dot${i === idx ? ' on' : ''}${done[i].every(Boolean) ? ' ok' : ''}`}
              onClick={() => { setRest(0); setIdx(i) }} title={e.exercise_name} aria-label={e.exercise_name} />
          ))}
        </div>

        {phase === 'error' && (
          <div className="db-alert" role="alert">
            Couldn't save this workout: {error}
            <div className="db-btnrow" style={{ marginTop: 10 }}>
              <button className="db-btn sm" onClick={finish}>Try again</button>
              <button className="db-btn alt sm" onClick={onClose}>Close without saving</button>
            </div>
          </div>
        )}
        {phase === 'run' && idx < exs.length - 1 && (
          <button className="db-link db-lightlink" onClick={finish}>Finish early and save</button>
        )}
      </div>
    </div>
  )
}
