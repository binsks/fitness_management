import { useEffect, useState } from 'react'
import { api } from '../api'
import { errText, loadWater, saveWater } from './util'

type Goal = 'lose' | 'maintain' | 'gain'
type Sex = 'male' | 'female'

const ACTIVITY: [string, number][] = [
  ['Sedentary (little exercise)', 1.2],
  ['Light (1–3 workouts a week)', 1.375],
  ['Moderate (3–5 workouts a week)', 1.55],
  ['Very active (6–7 workouts a week)', 1.725],
]
const GOALS: { id: Goal; label: string; factor: number }[] = [
  { id: 'lose', label: 'Lose weight', factor: 0.85 },
  { id: 'maintain', label: 'Maintain', factor: 1 },
  { id: 'gain', label: 'Build muscle', factor: 1.1 },
]
const MEALS: Record<Goal, [string, string][]> = {
  lose: [
    ['Breakfast', 'Veggie omelette with berries'],
    ['Lunch', 'Grilled chicken salad with chickpeas'],
    ['Dinner', 'Baked fish with steamed vegetables'],
    ['Snack', 'Greek yogurt with fruit'],
  ],
  maintain: [
    ['Breakfast', 'Oats with banana and nuts'],
    ['Lunch', 'Rice bowl with eggs or tofu and vegetables'],
    ['Dinner', 'Lentil soup with whole-grain bread'],
    ['Snack', 'Hummus with carrot and cucumber sticks'],
  ],
  gain: [
    ['Breakfast', 'Peanut butter banana smoothie with milk'],
    ['Lunch', 'Rice, chicken and avocado bowl'],
    ['Dinner', 'Pasta with lean mince and vegetables'],
    ['Snack', 'Cottage cheese with fruit and granola'],
  ],
}

export default function Nutrition({ weight }: { weight?: number }) {
  const [sex, setSex] = useState<Sex>('male')
  const [age, setAge] = useState('')
  const [height, setHeight] = useState('')
  const [kg, setKg] = useState(weight ? String(weight) : '')
  const [act, setAct] = useState(1.55)
  const [goal, setGoal] = useState<Goal>('maintain')
  const [water, setWater] = useState(loadWater)
  const [tips, setTips] = useState<string[]>([])
  const [error, setError] = useState('')
  const [loadingTips, setLoadingTips] = useState(false)

  useEffect(() => {
    saveWater(water)
  }, [water])

  const w = Number(kg), h = Number(height), a = Number(age)
  const filled = w > 0 && h > 0 && a > 0
  let res: { kcal: number; protein: number; carbs: number; fat: number } | null = null
  if (filled && a >= 18) {
    const bmr = 10 * w + 6.25 * h - 5 * a + (sex === 'male' ? 5 : -161) // Mifflin-St Jeor
    const kcal = Math.round(bmr * act * GOALS.find((g) => g.id === goal)!.factor)
    const protein = Math.round(1.8 * w)
    const fat = Math.round((kcal * 0.25) / 9)
    const carbs = Math.max(0, Math.round((kcal - protein * 4 - fat * 9) / 4))
    res = { kcal, protein, carbs, fat }
  }
  const total = res ? res.protein * 4 + res.carbs * 4 + res.fat * 9 || 1 : 1

  async function loadTips() {
    if (loadingTips) return
    setError('')
    setLoadingTips(true)
    try {
      setTips((await api.post<{ suggestions: string[] }>('/api/nutrition/suggestions/', {})).suggestions)
    } catch (e) { setError(errText(e)) }
    finally { setLoadingTips(false) }
  }

  return (
    <div className="nutrition-page">
      <header className="nutrition-intro">
        <span className="nutrition-kicker">YOUR DAILY FUEL</span>
        <h2>Nutrition, made personal.</h2>
        <p>Set a goal to see an estimated daily target, then explore simple meal ideas that fit.</p>
      </header>
      <div className="db-grid nutrition-layout" style={{ alignItems: 'start' }}>
        <div className="db-card nutrition-builder">
          <div className="nutrition-title-row"><div><span className="nutrition-kicker">01 · PERSONALIZE</span><h3>Build your daily target</h3></div><span className="nutrition-goal-tag">{GOALS.find((g) => g.id === goal)!.label}</span></div>
          <div className="nutrition-goals" role="group" aria-label="Choose a nutrition goal">
            {GOALS.map((g) => (
              <button type="button" key={g.id} aria-pressed={goal === g.id} className={`nutrition-goal${goal === g.id ? ' selected' : ''}`} onClick={() => setGoal(g.id)}><span className="nutrition-goal-check" aria-hidden="true">{goal === g.id ? '✓' : ''}</span>{g.label}</button>
            ))}
          </div>
          <div className="db-form nutrition-fields">
            <label>Sex used for estimate
              <select className="db-in" value={sex} onChange={(e) => setSex(e.target.value as Sex)}>
                <option value="male">Male</option><option value="female">Female</option>
              </select>
            </label>
            <label>Age<input className="db-in" type="number" min="0" max="120" inputMode="numeric" placeholder="Years" value={age} onChange={(e) => setAge(e.target.value)} /></label>
            <label>Height<input className="db-in" type="number" min="0" inputMode="decimal" placeholder="cm" value={height} onChange={(e) => setHeight(e.target.value)} /></label>
            <label>Weight<input className="db-in" type="number" min="0" step="0.1" inputMode="decimal" placeholder="kg" value={kg} onChange={(e) => setKg(e.target.value)} /></label>
            <label className="nutrition-activity">Activity level
              <select className="db-in" value={act} onChange={(e) => setAct(Number(e.target.value))}>
                {ACTIVITY.map(([label, v]) => <option key={v} value={v}>{label}</option>)}
              </select>
            </label>
          </div>

          <div style={{ marginTop: 18 }}>
            {!filled && <p className="db-small">Enter your age, height and weight to see your targets.</p>}
            {filled && a < 18 && <p className="db-small">These formulas are for adults (18+). Ask a doctor or dietitian for guidance.</p>}
            {res && (
              <>
              <div className="nutrition-calorie-result"><span className="db-small">ESTIMATED DAILY TARGET</span><strong>{res.kcal.toLocaleString()}<small> kcal</small></strong></div>
                <div className="db-macros">
                  <i style={{ width: `${(res.protein * 4 / total) * 100}%`, background: '#0E5AA7' }} />
                  <i style={{ width: `${(res.carbs * 4 / total) * 100}%`, background: '#BFD9F2' }} />
                  <i style={{ width: `${(res.fat * 9 / total) * 100}%`, background: '#E8923A' }} />
                </div>
                <div className="nutrition-macro-values">
                  <span className="protein">Protein<strong>{res.protein}<small> g</small></strong></span><span className="carbs">Carbs<strong>{res.carbs}<small> g</small></strong></span><span className="fat">Fat<strong>{res.fat}<small> g</small></strong></span>
                </div>
                {res.kcal < 1200 && (
                  <div className="db-alert" style={{ marginTop: 12 }}>
                    This target is quite low. Please talk to a doctor or dietitian before eating this little.
                  </div>
                )}
              </>
            )}
          </div>
        </div>

        <div className="db-grid nutrition-side">
          <div className="db-card nutrition-hydration">
            <div className="nutrition-title-row"><div><span className="nutrition-kicker">02 · CHECK IN</span><h3>Water today</h3></div><strong className="nutrition-water-count">{water}<small>/8</small></strong></div>
            <div className="db-cups" role="group" aria-label="Set glasses of water today">
              {Array.from({ length: 8 }, (_, i) => (
                <button key={i} className={`db-cup${i < water ? ' on' : ''}`}
                  onClick={() => setWater(water === i + 1 ? i : i + 1)} aria-pressed={i < water} aria-label={`Set water to ${i + 1} of 8 glasses`} />
              ))}
            </div>
            <p className="db-small nutrition-water-copy" style={{ marginBottom: 0 }}>{water === 8 ? 'Daily check-in complete' : `${water} of 8 glasses · tap a glass to update`}</p>
          </div>

          <div className="db-card nutrition-tips">
            <div className="nutrition-title-row"><div><span className="nutrition-kicker">03 · FROM YOUR COACH</span><h3>Nutrition tips</h3></div><span className="nutrition-tip-mark" aria-hidden="true">✳</span></div>
            {tips.length ? <ul className="db-tips">{tips.map((t) => <li key={t}>{t}</li>)}</ul>
              : <p className="db-sub">General tips from your coach.</p>}
            {error && <div className="db-alert" role="alert">{error}</div>}
            <button className="db-btn alt sm nutrition-tip-button" onClick={loadTips} disabled={loadingTips}>{loadingTips ? 'Getting suggestions…' : tips.length ? 'Refresh tips' : 'Get nutrition tips'}</button>
          </div>
        </div>
      </div>

      <div className="db-card nutrition-meal-section">
        <div className="nutrition-title-row"><div><span className="nutrition-kicker">IDEAS FOR YOUR GOAL</span><h3>Meal inspiration</h3></div><span className="nutrition-goal-tag">{GOALS.find((g) => g.id === goal)!.label}</span></div>
        <div className="db-meals">
            {MEALS[goal].map(([meal, idea], index) => (
            <div className="db-meal" key={meal}><span className="nutrition-meal-number">0{index + 1}</span><span className="db-chip">{meal}</span><p>{idea}</p></div>
          ))}
        </div>
      </div>
      <p className="db-small db-nutrition-disclaimer">General fitness information, not medical advice.</p>
    </div>
  )
}
