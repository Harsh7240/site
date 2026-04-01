import React, { useState, useEffect } from 'react'
import { fetchQuote } from '../utils/data'

const DEFAULT_WATCHLIST = ['AAPL','NVDA','TSLA','MSFT','AMD','META','GOOGL','SPY','QQQ','AMZN']

export default function Sidebar({ selectedSymbol, onSelect }) {
  const [watchlist, setWatchlist]   = useState(DEFAULT_WATCHLIST)
  const [quotes, setQuotes]         = useState({})
  const [addInput, setAddInput]     = useState('')
  const [loading, setLoading]       = useState({})

  useEffect(() => {
    watchlist.forEach(sym => loadQuote(sym))
    const interval = setInterval(() => watchlist.forEach(sym => loadQuote(sym)), 30000)
    return () => clearInterval(interval)
  }, [watchlist])

  async function loadQuote(sym) {
    setLoading(l => ({ ...l, [sym]: true }))
    const q = await fetchQuote(sym)
    if (q) setQuotes(prev => ({ ...prev, [sym]: q }))
    setLoading(l => ({ ...l, [sym]: false }))
  }

  function addTicker() {
    const sym = addInput.trim().toUpperCase()
    if (sym && !watchlist.includes(sym)) {
      setWatchlist(w => [...w, sym])
      loadQuote(sym)
    }
    setAddInput('')
  }

  function removeTicker(sym) {
    setWatchlist(w => w.filter(s => s !== sym))
    setQuotes(q => { const n = { ...q }; delete n[sym]; return n })
  }

  return (
    <aside style={styles.sidebar}>
      <div style={styles.logo}>
        <span style={styles.logoText}>HARSH<span style={styles.logoAccent}>SS</span>BOT</span>
        <span style={styles.logoTag}>PRO</span>
      </div>

      <div style={styles.addRow}>
        <input
          style={styles.addInput}
          value={addInput}
          placeholder="Add ticker…"
          onChange={e => setAddInput(e.target.value.toUpperCase())}
          onKeyDown={e => e.key === 'Enter' && addTicker()}
        />
        <button style={styles.addBtn} onClick={addTicker}>+</button>
      </div>

      <div style={styles.listLabel}>WATCHLIST</div>

      <div style={styles.list}>
        {watchlist.map(sym => {
          const q   = quotes[sym]
          const up  = q?.changePct >= 0
          const sel = sym === selectedSymbol
          return (
            <div
              key={sym}
              style={{ ...styles.row, ...(sel ? styles.rowSel : {}) }}
              onClick={() => onSelect(sym)}
            >
              <div style={styles.rowLeft}>
                <span style={styles.rowSym}>{sym}</span>
                {q?.preMarketChg != null && (
                  <span style={{ ...styles.preMkt, color: q.preMarketChg >= 0 ? 'var(--green)' : 'var(--red)' }}>
                    PRE {q.preMarketChg >= 0 ? '▲' : '▼'}{Math.abs(q.preMarketChg).toFixed(2)}%
                  </span>
                )}
              </div>
              <div style={styles.rowRight}>
                {q ? (
                  <>
                    <span style={styles.rowPrice}>${q.price?.toFixed(2)}</span>
                    <span style={{ ...styles.rowChg, color: up ? 'var(--green)' : 'var(--red)' }}>
                      {up ? '+' : ''}{q.changePct?.toFixed(2)}%
                    </span>
                  </>
                ) : (
                  <span style={styles.loading}>—</span>
                )}
                <button
                  style={styles.removeBtn}
                  onClick={e => { e.stopPropagation(); removeTicker(sym) }}
                >×</button>
              </div>
            </div>
          )
        })}
      </div>

      <div style={styles.footer}>
        <div style={styles.footerRow}>
          <span style={styles.dot} className="pulse" />
          <span style={{ fontSize: 10, color: 'var(--text-dim)' }}>LIVE DATA · YAHOO FINANCE</span>
        </div>
      </div>
    </aside>
  )
}

const styles = {
  sidebar: {
    width: 220,
    minWidth: 220,
    background: 'var(--bg-panel)',
    borderRight: '1px solid var(--border)',
    display: 'flex',
    flexDirection: 'column',
    height: '100%',
    overflow: 'hidden',
  },
  logo: {
    padding: '18px 16px 14px',
    borderBottom: '1px solid var(--border)',
    display: 'flex',
    alignItems: 'center',
    gap: 8,
  },
  logoText: {
    fontFamily: 'var(--font-display)',
    fontWeight: 800,
    fontSize: 15,
    letterSpacing: '0.1em',
    color: 'var(--text-primary)',
  },
  logoAccent: { color: 'var(--accent)' },
  logoTag: {
    fontSize: 9,
    fontFamily: 'var(--font-mono)',
    background: 'var(--accent)',
    color: '#000',
    padding: '1px 5px',
    borderRadius: 2,
    fontWeight: 700,
  },
  addRow: {
    display: 'flex',
    gap: 6,
    padding: '10px 12px',
    borderBottom: '1px solid var(--border)',
  },
  addInput: {
    flex: 1,
    fontSize: 12,
    fontFamily: 'var(--font-mono)',
    background: 'var(--bg-card)',
    border: '1px solid var(--border)',
    color: 'var(--text-primary)',
    borderRadius: 3,
    padding: '5px 8px',
    outline: 'none',
  },
  addBtn: {
    background: 'var(--accent)',
    color: '#000',
    border: 'none',
    borderRadius: 3,
    width: 28,
    fontWeight: 700,
    fontSize: 16,
    cursor: 'pointer',
  },
  listLabel: {
    padding: '8px 14px 4px',
    fontSize: 10,
    fontFamily: 'var(--font-mono)',
    color: 'var(--text-dim)',
    letterSpacing: '0.12em',
  },
  list: {
    flex: 1,
    overflowY: 'auto',
  },
  row: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '7px 12px',
    cursor: 'pointer',
    borderLeft: '2px solid transparent',
    transition: 'all 0.12s',
  },
  rowSel: {
    background: 'var(--bg-hover)',
    borderLeft: '2px solid var(--accent)',
  },
  rowLeft: { display: 'flex', flexDirection: 'column', gap: 1 },
  rowSym: { fontFamily: 'var(--font-mono)', fontWeight: 700, fontSize: 13, color: 'var(--text-primary)' },
  preMkt: { fontSize: 9, fontFamily: 'var(--font-mono)' },
  rowRight: { display: 'flex', alignItems: 'center', gap: 6 },
  rowPrice: { fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--text-primary)' },
  rowChg: { fontFamily: 'var(--font-mono)', fontSize: 11 },
  loading: { color: 'var(--text-dim)', fontSize: 12 },
  removeBtn: {
    color: 'var(--text-dim)',
    fontSize: 14,
    padding: '0 2px',
    opacity: 0,
    transition: 'opacity 0.15s',
    cursor: 'pointer',
    background: 'none',
    border: 'none',
  },
  footer: {
    padding: '10px 14px',
    borderTop: '1px solid var(--border)',
  },
  footerRow: { display: 'flex', alignItems: 'center', gap: 6 },
  dot: {
    width: 6,
    height: 6,
    borderRadius: '50%',
    background: 'var(--green)',
    display: 'inline-block',
  },
}
