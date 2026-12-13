import { useEffect, useRef, useState } from 'react'

const STORAGE_KEY = 'sorteio-jardim-ipanema'

function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY))
    if (saved && Array.isArray(saved.names) && Array.isArray(saved.drawn)) return saved
  } catch {}
  return { names: [], drawn: [], seconds: 5 }
}

function Confetti() {
  const pieces = Array.from({ length: 80 }, (_, i) => ({
    left: Math.random() * 100,
    delay: Math.random() * 0.8,
    duration: 2.2 + Math.random() * 1.8,
    color: ['#22c55e', '#facc15', '#38bdf8', '#f472b6', '#fb923c'][i % 5],
    rotate: Math.random() * 360,
  }))
  return (
    <div className="confetti" aria-hidden="true">
      {pieces.map((p, i) => (
        <span
          key={i}
          style={{
            left: `${p.left}%`,
            background: p.color,
            animationDelay: `${p.delay}s`,
            animationDuration: `${p.duration}s`,
            transform: `rotate(${p.rotate}deg)`,
          }}
        />
      ))}
    </div>
  )
}

export default function App() {
  const [{ names, drawn, seconds }, setState] = useState(loadState)
  const [input, setInput] = useState('')
  const [countdown, setCountdown] = useState(null) // número durante a contagem
  const [rolling, setRolling] = useState('') // nome "girando" na tela
  const [winner, setWinner] = useState(null)
  const timers = useRef([])
  const [pending, setPending] = useState(null) // ação aguardando confirmação
  const pendingTimer = useRef(null)

  // Pede um segundo clique para confirmar ações destrutivas
  function confirmar(acao, fn) {
    if (pending === acao) {
      clearTimeout(pendingTimer.current)
      setPending(null)
      fn()
    } else {
      setPending(acao)
      clearTimeout(pendingTimer.current)
      pendingTimer.current = setTimeout(() => setPending(null), 3000)
    }
  }

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ names, drawn, seconds }))
  }, [names, drawn, seconds])

  useEffect(() => () => timers.current.forEach(clearInterval), [])

  const available = names.filter((n) => !drawn.includes(n))
  const isDrawing = countdown !== null

  const update = (patch) => setState((s) => ({ ...s, ...patch }))

  function addNames(e) {
    e.preventDefault()
    const novos = input
      .split(/[\n,;]+/)
      .map((n) => n.trim())
      .filter(Boolean)
    const unicos = [...new Set([...names, ...novos])]
    update({ names: unicos })
    setInput('')
  }

  function removeName(name) {
    update({ names: names.filter((n) => n !== name), drawn: drawn.filter((n) => n !== name) })
  }

  function startDraw() {
    if (!available.length || isDrawing) return
    setWinner(null)

    // Escolhe o vencedor já no início (aleatório e sem repetir)
    const escolhido = available[Math.floor(Math.random() * available.length)]

    let restante = Math.max(1, Number(seconds) || 5)
    setCountdown(restante)

    const embaralha = setInterval(() => {
      setRolling(available[Math.floor(Math.random() * available.length)])
    }, 80)

    const relogio = setInterval(() => {
      restante -= 1
      if (restante > 0) {
        setCountdown(restante)
      } else {
        clearInterval(relogio)
        clearInterval(embaralha)
        setCountdown(null)
        setRolling('')
        setWinner(escolhido)
        setState((s) => ({ ...s, drawn: [...s.drawn, escolhido] }))
      }
    }, 1000)

    timers.current = [embaralha, relogio]
  }

  function resetDraws() {
    confirmar('reset', () => {
      update({ drawn: [] })
      setWinner(null)
    })
  }

  function clearAll() {
    confirmar('clear', () => {
      update({ names: [], drawn: [] })
      setWinner(null)
    })
  }

  return (
    <div className="app">
      {winner && <Confetti key={winner + drawn.length} />}

      <header>
        <h1>Família Jardim Ipanema</h1>
        <p className="subtitle">🎉 Sorteio de nomes 🎉</p>
      </header>

      <main>
        <section className="stage card">
          {isDrawing ? (
            <>
              <div className="countdown" key={countdown}>
                {countdown}
              </div>
              <div className="rolling">{rolling}</div>
            </>
          ) : winner ? (
            <>
              <p className="label">O sorteado foi...</p>
              <div className="winner">{winner}</div>
            </>
          ) : (
            <p className="label">
              {names.length === 0
                ? 'Adicione os nomes ao lado para começar'
                : available.length === 0
                ? 'Todos os nomes já foram sorteados!'
                : 'Pronto para sortear!'}
            </p>
          )}

          <div className="controls">
            <button className="draw" onClick={startDraw} disabled={!available.length || isDrawing}>
              {isDrawing ? 'Sorteando...' : '🎲 SORTEAR'}
            </button>
            <label className="seconds">
              Contagem:
              <input
                type="number"
                min="1"
                max="30"
                value={seconds}
                disabled={isDrawing}
                onChange={(e) => update({ seconds: e.target.value })}
              />
              seg
            </label>
          </div>

          <p className="stats">
            {available.length} disponíve{available.length === 1 ? 'l' : 'is'} · {drawn.length} sorteado
            {drawn.length === 1 ? '' : 's'}
          </p>
        </section>

        <section className="card">
          <h2>Nomes</h2>
          <form onSubmit={addNames}>
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Digite os nomes (um por linha ou separados por vírgula)"
              rows={4}
              disabled={isDrawing}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) addNames(e)
              }}
            />
            <button type="submit" disabled={!input.trim() || isDrawing}>
              Adicionar
            </button>
          </form>

          <ul className="names">
            {names.map((n) => (
              <li key={n} className={drawn.includes(n) ? 'done' : ''}>
                <span>{n}</span>
                <button
                  className="remove"
                  title="Remover"
                  onClick={() => removeName(n)}
                  disabled={isDrawing}
                >
                  ×
                </button>
              </li>
            ))}
          </ul>

          {names.length > 0 && (
            <div className="actions">
              <button onClick={resetDraws} disabled={isDrawing || !drawn.length}>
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
              {drawn.map((n) => (
                <li key={n}>{n}</li>
              ))}
            </ol>
          </section>
        )}
      </main>
    </div>
  )
}
