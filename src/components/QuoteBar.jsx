import React, { useEffect, useState } from 'react'
import { fetchQuote } from '../utils/data'

export default function QuoteBar({ symbol }) {
  const [quote, setQuote] = useState(null)

  useEffect(() => {
    if (!symbol) return
    fetchQuote(symbol).then(setQuote)
    const iv = setInterval(() => fetchQuote(symbol).then(setQuote), 15000)
    return () => clearInterval(iv)
  }, [symbol])

  if (!quote) return (
    <div style={styles.bar}>
      <span style={{ color: 'var(--text-dim)', fontFamily: 'var(--font-mono)', fontSize: 12 }}>
        Loading {symbol}…
      </span>
    </div>
  )

  const up = quote.change >= 0

  return (
    <div style={styles.bar}>
      <div style={styles.name}>
        <span style={styles.sym}>{symbol}</span>
        <span style={styles.fullName}>{quote.name}</span>
      </div>

      <div style={styles.priceBlock}>
        <span style={styles.price}>${quote.price?.toFixed(2)}</span>
        <span style={{ ...styles.change, color: up ? 'var(--green)' : 'var(--red)' }}>
          {up ? '+' : ''}{quote.change?.toFixed(2)} ({up ? '+' : ''}{quote.changePct?.toFixed(2)}%)
        </span>
      </div>

      {quote.preMarketChg != null && (
        <div style={styles.stat}>
          <span style={styles.statLabel}>PRE-MKT</span>
          <span style={{ color: quote.preMarketChg >= 0 ? 'var(--green)' : 'var(--red)', fontFamily: 'var(--font-mono)', fontSize: 12 }}>
            ${quote.preMarket?.toFixed(2)} ({quote.preMarketChg >= 0 ? '+' : ''}{quote.preMarketChg?.toFixed(2)}%)
          </span>
        </div>
      )}

      <div style={styles.stat}>
        <span style={styles.statLabel}>HIGH</span>
        <span style={styles.statVal}>${quote.high?.toFixed(2)}</span>
      </div>
      <div style={styles.stat}>
        <span style={styles.statLabel}>LOW</span>
        <span style={styles.statVal}>${quote.low?.toFixed(2)}</span>
      </div>
      <div style={styles.stat}>
        <span style={styles.statLabel}>VOLUME</span>
        <span style={styles.statVal}>{(quote.volume / 1e6)?.toFixed(2)}M</span>
      </div>
      <div style={styles.stat}>
        <span style={styles.statLabel}>PREV CLOSE</span>
        <span style={styles.statVal}>${quote.prevClose?.toFixed(2)}</span>
      </div>

      <div style={styles.live}>
        <span style={styles.liveDot} className="pulse" />
        LIVE
      </div>
    </div>
  )
}

const styles = {
  bar: {
    display: 'flex',
    alignItems: 'center',
    gap: 20,
    padding: '8px 16px',
    background: 'var(--bg-panel)',
    borderBottom: '1px solid var(--border)',
    flexWrap: 'wrap',
  },
  name: { display: 'flex', flexDirection: 'column' },
  sym: { fontFamily: 'var(--font-mono)', fontWeight: 700, fontSize: 16, color: 'var(--text-primary)' },
  fullName: { fontSize: 10, color: 'var(--text-secondary)', marginTop: 1 },
  priceBlock: { display: 'flex', alignItems: 'baseline', gap: 8 },
  price: { fontFamily: 'var(--font-mono)', fontWeight: 700, fontSize: 22, color: 'var(--text-primary)' },
  change: { fontFamily: 'var(--font-mono)', fontSize: 13 },
  stat: { display: 'flex', flexDirection: 'column', gap: 2 },
  statLabel: { fontSize: 9, color: 'var(--text-dim)', fontFamily: 'var(--font-mono)', letterSpacing: '0.1em' },
  statVal: { fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--text-primary)' },
  live: {
    display: 'flex',
    alignItems: 'center',
    gap: 5,
    fontFamily: 'var(--font-mono)',
    fontSize: 10,
    color: 'var(--green)',
    marginLeft: 'auto',
  },
  liveDot: { width: 6, height: 6, borderRadius: '50%', background: 'var(--green)', display: 'inline-block' },
}
