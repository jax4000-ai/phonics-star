import { useState, useRef, useEffect, useCallback } from 'react'
import { words } from './data.js'

// ── Colors assigned to each chunk slot ──────────────────────────────────────
const COLORS = ['#FF6B6B', '#4ECDC4', '#FFE03D', '#C77DFF']

// ── Text-to-speech helper ────────────────────────────────────────────────────
let _voice = null
function initVoice() {
  const voices = window.speechSynthesis?.getVoices() ?? []
  _voice =
    voices.find(v => v.lang.startsWith('en') && v.name.toLowerCase().includes('female')) ||
    voices.find(v => v.lang.startsWith('en-')) ||
    null
}
if (window.speechSynthesis) {
  window.speechSynthesis.addEventListener('voiceschanged', initVoice)
  initVoice()
}

function speak(text, { rate = 0.85, pitch = 1.15 } = {}, onDone) {
  const synth = window.speechSynthesis
  if (!synth) { onDone?.(); return }
  synth.cancel()
  const u = new SpeechSynthesisUtterance(text)
  u.rate = rate
  u.pitch = pitch
  if (_voice) u.voice = _voice
  if (onDone) u.onend = onDone
  synth.speak(u)
}

// ── Speech recognition hook ──────────────────────────────────────────────────
function useRecognition() {
  const recRef = useRef(null)
  const cbRef = useRef(null)
  const [listening, setListening] = useState(false)
  const [partial, setPartial] = useState('')

  useEffect(() => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition
    if (!SR) return
    const r = new SR()
    r.continuous = false
    r.interimResults = true
    r.lang = 'en-US'

    r.onresult = e => {
      const t = [...e.results].map(res => res[0].transcript).join('')
      setPartial(t)
      // Fire immediately on first interim result — no waiting for final
      if (t.trim()) {
        r.stop()
        cbRef.current?.(t || '…')
      }
    }
    r.onend = () => setListening(false)
    r.onerror = () => setListening(false)

    recRef.current = r
    return () => r.abort()
  }, [])

  const start = useCallback(cb => {
    cbRef.current = cb
    setPartial('')

    if (!recRef.current) {
      // No SR support – auto-accept after 2 s so the app still works
      setListening(true)
      setTimeout(() => { setListening(false); cb('…') }, 2000)
      return
    }
    setListening(true)
    try { recRef.current.start() }
    catch { setListening(false) }
  }, [])

  const stop = useCallback(() => {
    recRef.current?.stop()
    setListening(false)
  }, [])

  return { start, stop, listening, partial }
}

// ── App ──────────────────────────────────────────────────────────────────────
export default function App() {
  const [wi, setWi] = useState(0)          // word index
  const [ci, setCi] = useState(0)          // chunk index
  // phase: 'intro' | 'chunk' | 'reveal' | 'full' | 'celebrate'
  const [phase, setPhase] = useState('intro')
  const [done, setDone] = useState(new Set())

  const { start, stop, listening, partial } = useRecognition()
  const w = words[wi]

  // ── TTS guidance on every phase / chunk change ───────────────────────────
  useEffect(() => {
    const { word, chunks } = words[wi]

    if (phase === 'intro') {
      const t = setTimeout(() => speak(`Let's learn the word… ${word}!`, { rate: 1.1 }), 200)
      return () => clearTimeout(t)
    }

    if (phase === 'chunk') {
      const t = setTimeout(() =>
        speak(`Can you say… ${chunks[ci]}`, { rate: 1.0 }, () =>
          start(() => {
            setDone(prev => new Set([...prev, ci]))
            const isLast = ci >= chunks.length - 1
            if (isLast) setTimeout(() => setPhase('reveal'), 100)
            else setTimeout(() => setCi(c => c + 1), 100)
          })
        )
      , 150)
      return () => clearTimeout(t)
    }

    if (phase === 'reveal') {
      const t1 = setTimeout(
        () => speak(`${chunks.join('… ')}… ${word}!`, { rate: 1.0 }),
        200,
      )
      const t2 = setTimeout(() => setPhase('full'), 2200)
      return () => { clearTimeout(t1); clearTimeout(t2) }
    }

    if (phase === 'full') {
      const t = setTimeout(() =>
        speak(`Can you say… ${word}!`, { rate: 1.0 }, () =>
          start(() => setTimeout(() => setPhase('celebrate'), 100))
        )
      , 150)
      return () => clearTimeout(t)
    }

    if (phase === 'celebrate') {
      const t = setTimeout(
        () => speak(`Amazing! ${word}! You're a star!`, { rate: 1.1, pitch: 1.3 }),
        100,
      )
      return () => clearTimeout(t)
    }
  }, [phase, ci, wi, start])

  // ── Handlers ─────────────────────────────────────────────────────────────
  const handleStart = useCallback(() => {
    setCi(0)
    setDone(new Set())
    setPhase('chunk')
  }, [])

  const handleNext = useCallback(() => {
    const next = (wi + 1) % words.length
    setWi(next)
    setCi(0)
    setDone(new Set())
    setPhase('intro')
  }, [wi])


  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <div className="app">
      {phase === 'celebrate' && <Confetti />}

      <header>
        <span className="logo">⭐ Phonics Star</span>
        <span className="prog">{wi + 1} / {words.length}</span>
      </header>

      <main className="card">
        {/* Emoji */}
        <div className={`emoji${phase === 'intro' ? ' bounce' : ''}`} aria-hidden="true">
          {w.emoji}
        </div>

        {/* Chunk boxes – always visible for context */}
        <div className="chunks" role="group" aria-label="Word chunks">
          {w.chunks.map((ch, i) => {
            const isActive   = i === ci && phase === 'chunk'
            const isDone     = done.has(i)
            const isRevealed = phase === 'reveal' || phase === 'full' || phase === 'celebrate'
            return (
              <div
                key={i}
                className={[
                  'chunk',
                  isActive   ? 'active'   : '',
                  isDone     ? 'done'     : '',
                  isRevealed ? 'revealed' : '',
                ].join(' ').trim()}
                style={{ '--c': COLORS[i % COLORS.length] }}
                aria-label={ch}
              >
                {ch}
                {isDone && <span className="tick" aria-hidden="true">✓</span>}
              </div>
            )
          })}
        </div>

        {/* ── INTRO ── */}
        {phase === 'intro' && (
          <section className="stage">
            <div className="big-word" aria-live="polite">{w.word}</div>
            <p className="hint">Let's learn this word together!</p>
            <button className="btn go-btn" onClick={handleStart}>
              Let's Go! 🚀
            </button>
          </section>
        )}

        {/* ── CHUNK ── */}
        {phase === 'chunk' && (
          <section className="stage">
            <p className="hint">
              Say:{' '}
              <strong style={{ color: COLORS[ci % COLORS.length] }}>
                &ldquo;{w.chunks[ci]}&rdquo;
              </strong>
            </p>
            <ListeningIndicator listening={listening} />
            {partial && (
              <p className="heard" aria-live="polite">I heard: &ldquo;{partial}&rdquo; 👂</p>
            )}
          </section>
        )}

        {/* ── REVEAL ── */}
        {phase === 'reveal' && (
          <section className="stage" aria-live="polite">
            <div className="reveal-row">
              {w.chunks.map((ch, i) => (
                <span
                  key={i}
                  className="rch"
                  style={{ color: COLORS[i % COLORS.length], animationDelay: `${i * 0.28}s` }}
                >
                  {ch}
                </span>
              ))}
              <span className="rarrow" aria-hidden="true">→</span>
              <span className="rfull">{w.word}!</span>
            </div>
            <p className="hint">
              The word is <strong>{w.word}</strong>! 🎉
            </p>
          </section>
        )}

        {/* ── FULL WORD ── */}
        {phase === 'full' && (
          <section className="stage">
            <div className="big-word">{w.word}</div>
            <p className="hint">
              Can <em>YOU</em> say{' '}
              <strong style={{ color: '#9B5DE5' }}>&ldquo;{w.word}&rdquo;</strong>?
            </p>
            <ListeningIndicator listening={listening} />
          </section>
        )}

        {/* ── CELEBRATE ── */}
        {phase === 'celebrate' && (
          <section className="stage">
            <div className="celebrate" aria-live="assertive">{w.word}!</div>
            <p className="hint celebrate-hint">🌟 Amazing! You're a Phonics Star! 🌟</p>
            <button className="btn next-btn" onClick={handleNext}>
              Next Word ➡️
            </button>
          </section>
        )}
      </main>

      {/* Progress dots */}
      <div className="dots" role="list" aria-label="Progress">
        {words.map((_, i) => (
          <span
            key={i}
            role="listitem"
            className={`dot${i === wi ? ' dot-cur' : i < wi ? ' dot-past' : ''}`}
            aria-label={i === wi ? 'current word' : i < wi ? 'done' : 'upcoming'}
          />
        ))}
      </div>
    </div>
  )
}

// ── Listening indicator ──────────────────────────────────────────────────────
function ListeningIndicator({ listening }) {
  return (
    <div className={`listen-indicator${listening ? ' lit' : ''}`} aria-live="polite" aria-label={listening ? 'Listening' : 'Getting ready'}>
      <div className="mic-icon" aria-hidden="true">🎙️</div>
      <div className="bars" aria-hidden="true">
        {[0,1,2,3,4].map(i => (
          <div key={i} className="bar" style={{ animationDelay: `${i * 0.12}s` }} />
        ))}
      </div>
    </div>
  )
}

// ── Confetti ──────────────────────────────────────────────────────────────────
function Confetti() {
  const pieces = Array.from({ length: 50 }, (_, i) => ({
    id: i,
    x: Math.random() * 100,
    d: Math.random() * 1.8,
    s: 7 + Math.random() * 10,
    c: [...COLORS, '#FF9EBC', '#9B5DE5'][i % 6],
    r: Math.random() * 360,
  }))

  return (
    <div className="confetti-wrap" aria-hidden="true">
      {pieces.map(p => (
        <div
          key={p.id}
          className="cp"
          style={{
            left: `${p.x}%`,
            animationDelay: `${p.d}s`,
            width: p.s,
            height: p.s,
            backgroundColor: p.c,
            transform: `rotate(${p.r}deg)`,
          }}
        />
      ))}
    </div>
  )
}

