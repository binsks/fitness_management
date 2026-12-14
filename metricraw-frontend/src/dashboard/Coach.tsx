import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { api } from '../api'
import { errText } from './util'

const QUICK = [
  'Plan my week',
  'Explain progressive overload',
  'How much protein do I need?',
  'Tips for muscle recovery',
  'Deadlift form tips',
]

type Msg = { role: 'user' | 'assistant'; content: string }

export default function Coach() {
  const [messages, setMessages] = useState<Msg[]>([
    { role: 'assistant', content: "Hi! I'm Guts, your AI fitness coach. Ask me about workouts, nutrition, technique, or recovery." },
  ])
  const [convId, setConvId] = useState<number | null>(null)
  const [text, setText] = useState('')
  const [sending, setSending] = useState(false)
  const [loadingHistory, setLoadingHistory] = useState(true)
  const [tips, setTips] = useState<string[]>([])
  const [error, setError] = useState('')
  const [tipsError, setTipsError] = useState('')
  const [refreshingTips, setRefreshingTips] = useState(false)
  const end = useRef<HTMLDivElement>(null)

  // Auto-scroll to bottom of conversation
  useEffect(() => {
    end.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, sending])

  // Load existing chat history and nutrition suggestions on mount
  useEffect(() => {
    let alive = true
    api.get<{ conversation_id: number | null; messages: Msg[] }>('/api/ai/chat/')
      .then((res) => {
        if (!alive) return
        if (res.conversation_id && res.messages?.length) {
          setConvId(res.conversation_id)
          setMessages(res.messages.map((message) => message.role === 'assistant'
            ? { ...message, content: message.content.replace(/MetricRaw AI Coach/g, 'Guts') }
            : message))
        }
      })
      .catch(() => undefined)
      .finally(() => {
        if (alive) setLoadingHistory(false)
      })

    api.post<{ suggestions: string[] }>('/api/nutrition/suggestions/', {})
      .then((res) => {
        if (alive && res.suggestions) setTips(res.suggestions)
      })
      .catch(() => undefined)

    return () => { alive = false }
  }, [])

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    void sendText(text.trim())
  }

  async function sendText(msg: string) {
    if (!msg || sending) return
    setText('')
    setError('')
    setMessages((m) => [...m, { role: 'user', content: msg }])
    setSending(true)
    try {
      const r = await api.post<{ conversation_id: number; reply: string }>('/api/ai/chat/', {
        message: msg,
        ...(convId ? { conversation_id: convId } : {}),
      })
      setConvId(r.conversation_id)
      setMessages((m) => [...m, { role: 'assistant', content: r.reply }])
    } catch (err) {
      setError(errText(err))
    } finally {
      setSending(false)
    }
  }

  function startNewChat() {
    setConvId(null)
    setMessages([
      { role: 'assistant', content: "Started a new session! I'm ready for your training and recovery questions." },
    ])
    setError('')
  }

  async function refreshTips() {
    if (refreshingTips) return
    setTipsError('')
    setRefreshingTips(true)
    try {
      const r = await api.post<{ suggestions: string[] }>('/api/nutrition/suggestions/', {})
      setTips(r.suggestions)
    } catch (err) { setTipsError(errText(err)) }
    finally { setRefreshingTips(false) }
  }

  return (
    <div className="coach-page">
      <header className="coach-intro">
        <span className="coach-kicker">YOUR TRAINING PARTNER</span>
        <h2>What are you working on?</h2>
        <p>Ask about workouts, nutrition, form, or recovery and get practical next steps.</p>
      </header>

      <div className="coach-layout">
        <section className="db-card coach-chat-card">
          <div className="coach-chat-head">
            <div className="coach-identity">
              <span className="coach-avatar" aria-hidden="true">G</span>
              <div><strong>Guts</strong><span><i /> Ready to help</span></div>
            </div>
            <div className="coach-head-actions">
              <span className="coach-model">AI coach</span>
              {messages.length > 1 && <button type="button" className="coach-new-chat" onClick={startNewChat}>＋ New chat</button>}
            </div>
          </div>

          <div className="coach-messages" aria-live="polite" aria-busy={loadingHistory || sending}>
            {loadingHistory ? (
              <div className="coach-loading"><span className="coach-loading-mark">G</span><div><i /><i /><i /></div><small>Loading your conversation…</small></div>
            ) : messages.map((m, i) => (
              <div key={i} className={`coach-message ${m.role}`}>
                {m.role === 'assistant' && <span className="coach-message-avatar" aria-hidden="true">G</span>}
                <div className="coach-message-body"><span>{m.role === 'assistant' ? 'Guts' : 'You'}</span><div className={`db-bubble ${m.role}`}>{m.content}</div></div>
              </div>
            ))}
            {sending && <div className="coach-message assistant"><span className="coach-message-avatar" aria-hidden="true">G</span><div className="coach-message-body"><span>Guts is thinking</span><div className="db-bubble assistant db-typing" aria-label="Generating a response"><i /><i /><i /></div></div></div>}
            <div ref={end} />
          </div>

          {error && <div className="db-alert coach-error" role="alert">{error}</div>}

          <div className="coach-suggestions">
            <div className="coach-suggestions-head"><span>TRY ASKING</span><small>Choose a prompt to get started</small></div>
            <div className="coach-prompt-list">
              {QUICK.map((q) => <button type="button" key={q} disabled={sending || loadingHistory} onClick={() => sendText(q)}>{q}<span aria-hidden="true">↗</span></button>)}
            </div>
          </div>

          <form onSubmit={onSubmit} className="coach-composer">
            <label className="coach-sr-only" htmlFor="coach-message">Message your AI coach</label>
            <input id="coach-message" className="db-in" placeholder="Ask Guts about training, food, or recovery…" value={text}
              disabled={sending || loadingHistory} onChange={(e) => setText(e.target.value)} />
            <button className="coach-send" disabled={sending || loadingHistory || !text.trim()} aria-label={sending ? 'Sending message' : 'Send message'}>
              {sending ? '…' : '↑'}
            </button>
          </form>
          <p className="coach-disclaimer">AI suggestions can be wrong. Use your judgment and seek professional advice when needed.</p>
        </section>

        <aside className="coach-side">
          <section className="db-card coach-guidance">
            <div className="coach-side-head"><span className="coach-side-icon" aria-hidden="true">✳</span><div><span className="coach-kicker">SMALL, USEFUL IDEAS</span><h3>Nutrition guidance</h3></div></div>
            {tips.length ? <ul className="coach-tip-list">{tips.map((tip, idx) => <li key={idx}><span>{String(idx + 1).padStart(2, '0')}</span><p>{tip}</p></li>)}</ul>
              : <p className="coach-side-copy">Get a few general ideas to support your training and recovery.</p>}
            {tipsError && <div className="db-alert" role="alert">{tipsError}</div>}
            <button type="button" className="coach-refresh" onClick={refreshTips} disabled={refreshingTips}><span aria-hidden="true">↻</span> {refreshingTips ? 'Refreshing…' : 'Refresh suggestions'}</button>
          </section>
          <section className="db-card coach-topics">
            <span className="coach-kicker">I CAN HELP WITH</span>
            <ul><li><span>01</span>Workout planning</li><li><span>02</span>Exercise technique</li><li><span>03</span>Food and fueling</li><li><span>04</span>Rest and recovery</li></ul>
          </section>
        </aside>
      </div>
    </div>
  )
}
