import { useEffect, useRef, useState } from 'react'

const STORAGE_KEY = 'sorteio-jardim-ipanema'

function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY))
    if (saved && Array.isArray(saved.names) && Array.isArray(saved.drawn)) {
      return { seconds: 5, sound: true, ...saved }
    }
  } catch {}
  return { names: [], drawn: [], seconds: 5, sound: true }
}

// Sons suaves gerados no navegador (sem arquivos)
function createSound() {
  let ctx
  const tone = (freq, dur, vol = 0.15, type = 'sine', when = 0) => {
    try {
      ctx = ctx || new (window.AudioContext || window.webkitAudioContext)()
      const t = ctx.currentTime + when
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = type
      osc.frequency.value = freq
      gain.gain.setValueAtTime(0, t)
      gain.gain.linearRampToValueAtTime(vol, t + 0.01)
      gain.gain.exponentialRampToValueAtTime(0.0001, t + dur)
      osc.connect(gain).connect(ctx.destination)
      osc.start(t)
      osc.stop(t + dur)
    } catch {}
  }
  return {
    unlock: () => tone(1, 0.01, 0.0001),
    tick: () => tone(880, 0.18, 0.12, 'triangle'),
    finale: () => [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, 0.9, 0.12, 'sine', i * 0.12)),
  }
}

function Confetti() {
  const [pieces] = useState(() =>
    Array.from({ length: 110 }, (_, i) => ({
      left: Math.random() * 100,
      delay: Math.random() * 1.2,
      duration: 3 + Math.random() * 2.5,
      color: ['#e9c46a', '#f6e7b4', '#c9a227', '#ffffff', '#b08d3c'][i % 5],
      size: 6 + Math.random() * 8,
      round: i % 3 === 0,
    }))
  )
  return (
    <div className="confetti" aria-hidden="true">
      {pieces.map((p, i) => (
        <span
          key={i}
          style={{
            left: `${p.left}%`,
            width: p.size,
            height: p.round ? p.size : p.size * 1.6,
            borderRadius: p.round ? '50%' : 2,
            background: p.color,
            animationDelay: `${p.delay}s`,
            animationDuration: `${p.duration}s`,
          }}
        />
      ))}
    </div>
  )
}

// Relógio da contagem: anel dourado que esvazia + marcações de mostrador
function CountdownDial({ value, total, drawId }) {
  const R = 140
  const C = 2 * Math.PI * R
  return (
    <div className="dial">
      <svg viewBox="0 0 320 320" aria-hidden="true">
        <defs>
          <linearGradient id="gold" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#f6e7b4" />
            <stop offset="50%" stopColor="#e9c46a" />
            <stop offset="100%" stopColor="#b08d3c" />
          </linearGradient>
        </defs>
        {Array.from({ length: 60 }, (_, i) => (
          <line
            key={i}
            x1="160"
            y1={i % 5 === 0 ? 4 : 8}
            x2="160"
            y2="14"
            className={i % 5 === 0 ? 'tick major' : 'tick'}
            transform={`rotate(${i * 6} 160 160)`}
          />
        ))}
        <circle cx="160" cy="160" r={R} className="track" />
        <circle
          key={drawId}
          cx="160"
          cy="160"
          r={R}
          className="progress"
          stroke="url(#gold)"
          strokeDasharray={C}
          style={{ '--c': C, animationDuration: `${total}s` }}
          transform="rotate(-90 160 160)"
        />
      </svg>
      <div className="dial-number" key={value}>
        {value}
      </div>
    </div>
  )
}

export default function App() {
  const [{ names, drawn, seconds, sound }, setState] = useState(loadState)
  const [input, setInput] = useState('')
  const [countdown, setCountdown] = useState(null)
  const [total, setTotal] = useState(5)
  const [drawId, setDrawId] = useState(0)
  const [rolling, setRolling] = useState('')
  const [winner, setWinner] = useState(null)
  const [showOverlay, setShowOverlay] = useState(false)
  const [pending, setPending] = useState(null)
  const timers = useRef([])
  const pendingTimer = useRef(null)
  const audio = useRef(null)

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ names, drawn, seconds, sound }))
    } catch {}
  }, [names, drawn, seconds, sound])

  useEffect(() => () => timers.current.forEach(clearInterval), [])

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape' && countdown === null) setShowOverlay(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [countdown])

  const available = names.filter((n) => !drawn.includes(n))
  const isDrawing = countdown !== null
  const update = (patch) => setState((s) => ({ ...s, ...patch }))

  // Pede um segundo clique para confirmar ações destrutivas
  function confirmar(acao, fn) {
    clearTimeout(pendingTimer.current)
    if (pending === acao) {
      setPending(null)
      fn()
    } else {
      setPending(acao)
      pendingTimer.current = setTimeout(() => setPending(null), 3000)
    }
  }

  function addNames(e) {
    e.preventDefault()
    const novos = input
      .split(/[\n,;]+/)
      .map((n) => n.trim())
      .filter(Boolean)
    update({ names: [...new Set([...names, ...novos])] })
    setInput('')
  }

  function removeName(name) {
    update({ names: names.filter((n) => n !== name), drawn: drawn.filter((n) => n !== name) })
  }

  function startDraw() {
    if (!available.length || isDrawing) return
    audio.current = audio.current || createSound()
    const sfx = sound ? audio.current : null
    sfx?.unlock()

    // Vencedor escolhido de forma aleatória entre os que ainda não saíram
    const pool = available
    const escolhido = pool[Math.floor(Math.random() * pool.length)]
    const dur = Math.min(30, Math.max(1, Number(seconds) || 5))

    setWinner(null)
    setTotal(dur)
    setDrawId((d) => d + 1)
    setCountdown(dur)
    setShowOverlay(true)
    sfx?.tick()

    let restante = dur
    const embaralha = setInterval(() => {
      setRolling(pool[Math.floor(Math.random() * pool.length)])
    }, 90)

    const relogio = setInterval(() => {
      restante -= 1
      if (restante > 0) {
        setCountdown(restante)
        sfx?.tick()
      } else {
        clearInterval(relogio)
        clearInterval(embaralha)
        setCountdown(null)
        setRolling('')
        setWinner(escolhido)
        setState((s) => ({ ...s, drawn: [...s.drawn, escolhido] }))
        sfx?.finale()
      }
    }, 1000)

    timers.current = [embaralha, relogio]
  }

  const resetDraws = () =>
    confirmar('reset', () => {
      update({ drawn: [] })
      setWinner(null)
    })

  const clearAll = () =>
    confirmar('clear', () => {
      update({ names: [], drawn: [] })
      setWinner(null)
    })

  const winnerIndex = winner ? drawn.indexOf(winner) + 1 : 0

  return (
    <div className="app">
      <header>
        <p className="kicker">Sorteio oficial</p>
        <h1>Família Jardim Ipanema</h1>
        <div className="ornament" aria-hidden="true">
          <span />◆<span />
        </div>
      </header>

      <main>
        <section className="stage card">
          {winner && !showOverlay ? (
            <>
              <p className="label">Último sorteado</p>
              <div className="last-winner">{winner}</div>
            </>
          ) : (
            <p className="label big">
              {names.length === 0
                ? 'Adicione os nomes para começar'
                : available.length === 0
                ? 'Todos os nomes já foram sorteados'
                : 'Tudo pronto para o sorteio'}
            </p>
          )}

          <button className="draw" onClick={startDraw} disabled={!available.length || isDrawing}>
            Sortear
          </button>

          <div className="settings">
            <label>
              Contagem
              <input
                type="number"
                min="1"
                max="30"
                value={seconds}
                disabled={isDrawing}
                onChange={(e) => update({ seconds: e.target.value })}
              />
              segundos
            </label>
            <label className="toggle">
              <input type="checkbox" checked={sound} onChange={(e) => update({ sound: e.target.checked })} />
              Som
            </label>
          </div>

          <div className="stats">
            <div>
              <strong>{available.length}</strong>
              <span>disponíve{available.length === 1 ? 'l' : 'is'}</span>
            </div>
            <div>
              <strong>{drawn.length}</strong>
              <span>sorteado{drawn.length === 1 ? '' : 's'}</span>
            </div>
          </div>
        </section>

        <section className="card">
          <h2>Participantes</h2>
          <form onSubmit={addNames}>
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Digite os nomes, um por linha ou separados por vírgula"
              rows={4}
              disabled={isDrawing}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) addNames(e)
              }}
            />
            <button type="submit" className="ghost" disabled={!input.trim() || isDrawing}>
              Adicionar
            </button>
          </form>

          <ul className="names">
            {names.map((n) => (
              <li key={n} className={drawn.includes(n) ? 'done' : ''}>
                <span>{n}</span>
                <button className="remove" title={`Remover ${n}`} onClick={() => removeName(n)} disabled={isDrawing}>
                  ×
                </button>
              </li>
            ))}
          </ul>

          {names.length > 0 && (
            <div className="actions">
              <button className="ghost" onClick={resetDraws} disabled={isDrawing || !drawn.length}>
                {pending === 'reset' ? 'Clique de novo para confirmar' : 'Recomeçar sorteio'}
              </button>
              <button className="danger" onClick={clearAll} disabled={isDrawing}>
                {pending === 'clear' ? 'Clique de novo para apagar' : 'Apagar tudo'}
              </button>
            </div>
          )}
        </section>

        {drawn.length > 0 && (
          <section className="card">
            <h2>Já sorteados</h2>
            <ol className="history">
              {drawn.map((n, i) => (
                <li key={n}>
                  <em>{i + 1}º</em>
                  {n}
                </li>
              ))}
            </ol>
          </section>
        )}
      </main>

      {showOverlay && (
        <div className="overlay" role="dialog" aria-live="assertive">
          {winner && <Confetti key={winner} />}
          {isDrawing ? (
            <div className="overlay-inner">
              <p className="overlay-title">Sorteando…</p>
              <CountdownDial value={countdown} total={total} drawId={drawId} />
              <div className="rolling">{rolling}</div>
            </div>
          ) : (
            winner && (
              <div className="overlay-inner reveal">
                <p className="overlay-title">Parabéns</p>
                <div className="winner">{winner}</div>
                <p className="position">{winnerIndex}º nome sorteado</p>
                <div className="overlay-actions">
                  <button className="ghost" onClick={() => setShowOverlay(false)}>
                    Fechar
                  </button>
                  {available.length > 0 && (
                    <button className="draw small" onClick={startDraw}>
                      Sortear próximo
                    </button>
                  )}
                </div>
              </div>
            )
          )}
        </div>
      )}
    </div>
  )
}
