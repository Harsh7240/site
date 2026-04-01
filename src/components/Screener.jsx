import React, { useState, useEffect } from 'react'
import { fetchQuote, fetchOHLCV, calcRSI, calcBB } from '../utils/data'

const SCREEN_LIST = ['AAPL','NVDA','TSLA','MSFT','AMD','META','GOOGL','SPY','QQQ','AMZN','NFLX','BABA','COIN','PLTR','SOFI','MARA','RIOT','GME','AMC','LCID']

export default function Screener({ onSelect }) {
  const [results, setResults]   = useState([])
  const [loading, setLoading]   = useState(false)
  const [sort,    setSort]      = useState({ key: 'changePct', dir: -1 })
  const [filter,  setFilter]    = useState('all') // all | signal | gap

  async function runScreener() {
    setLoading(true)
    setResults([])
    const rows = []
    for (const sym of SCREEN_LIST) {
      try {
        const [quote, candles] = await Promise.all([
          fetchQuote(sym),
          fetchOHLCV(sym, '30m', '1mo')
        ])
        if (!quote || !candles.length) continue

        const rsiData = calcRSI(candles, 14)
        const bbData  = calcBB(candles, 20, 2)
        const rsi     = rsiData[rsiData.length - 1]?.value ?? null
        const bb      = bbData[bbData.length - 1]
        const price   = quote.price

        const aboveUpper = bb && price > bb.upper
        const belowLower = bb && price < bb.lower
        const rsiOB      = rsi > 75
        const rsiOS      = rsi < 25

        const signal = (aboveUpper && rsiOB) ? 'LONG'
                     : (belowLower && rsiOS) ? 'SHORT'
                     : null

        const gapPct = quote.preMarketChg

        rows.push({
          sym,
          name:      quote.name,
          price,
          changePct: quote.changePct,
          volume:    quote.volume,
          rsi:       rsi ? parseFloat(rsi.toFixed(1)) : null,
          bbUpper:   bb?.upper,
          bbLower:   bb?.lower,
          aboveUpper,
          belowLower,
          signal,
          gapPct,
        })
        setResults([...rows])
      } catch {}
    }
    setLoading(false)
  }

  function sortedFiltered() {
    let r = [...results]
    if (filter === 'signal') r = r.filter(x => x.signal)
    if (filter === 'gap')    r = r.filter(x => x.gapPct != null && Math.abs(x.gapPct) >= 1)
    r.sort((a, b) => {
      const av = a[sort.key] ?? -999
      const bv = b[sort.key] ?? -999
      return (av - bv) * sort.dir
    })
    return r
  }

  function th(key, label) {
    const active = sort.key === key
    return (
      <th
        style={{ ...styles.th, color: active ? 'var(--accent)' : 'var(--text-dim)', cursor: 'pointer' }}
        onClick={() => setSort(s => ({ key, dir: s.key === key ? -s.dir : -1 }))}
      >
        {label} {active ? (sort.dir === -1 ? '↓' : '↑') : ''}
      </th>
    )
  }

  return (
    <div style={styles.wrap}>
      <div style={styles.header}>
        <span style={styles.title}>SCREENER</span>
        <div style={styles.filters}>
          {['all','signal','gap'].map(f => (
            <button
              key={f}
              style={{ ...styles.fBtn, ...(filter === f ? styles.fBtnActive : {}) }}
              onClick={() => setFilter(f)}
            >{f.toUpperCase()}</button>
          ))}
        </div>
        <button style={styles.scanBtn} onClick={runScreener} disabled={loading}>
          {loading ? '⟳ Scanning…' : '⚡ Scan'}
        </button>
      </div>

      <div style={styles.tableWrap}>
        <table style={styles.table}>
          <thead>
            <tr style={styles.thead}>
              {th('sym',       'TICKER')}
              {th('price',     'PRICE')}
              {th('changePct', 'CHG%')}
              {th('rsi',       'RSI')}
              {th('volume',    'VOL')}
              {th('gapPct',    'PRE%')}
              <th style={styles.th}>SIGNAL</th>
            </tr>
          </thead>
          <tbody>
            {sortedFiltered().map(row => (
              <tr
                key={row.sym}
                style={styles.tr}
                onClick={() => onSelect(row.sym)}
              >
                <td style={styles.tdSym}>{row.sym}</td>
                <td style={styles.td}>${row.price?.toFixed(2)}</td>
                <td style={{ ...styles.td, color: row.changePct >= 0 ? 'var(--green)' : 'var(--red)' }}>
                  {row.changePct >= 0 ? '+' : ''}{row.changePct?.toFixed(2)}%
                </td>
                <td style={{ ...styles.td, color: row.rsi > 70 ? 'var(--red)' : row.rsi < 30 ? 'var(--green)' : 'var(--text-primary)' }}>
                  {row.rsi ?? '—'}
                </td>
                <td style={styles.td}>{row.volume ? (row.volume / 1e6).toFixed(1) + 'M' : '—'}</td>
                <td style={{ ...styles.td, color: !row.gapPct ? 'var(--text-dim)' : row.gapPct >= 0 ? 'var(--green)' : 'var(--red)' }}>
                  {row.gapPct != null ? `${row.gapPct >= 0 ? '+' : ''}${row.gapPct.toFixed(2)}%` : '—'}
                </td>
                <td style={styles.td}>
                  {row.signal
                    ? <span className={`tag tag-${row.signal === 'LONG' ? 'green' : 'red'}`}>{row.signal}</span>
                    : <span style={{ color: 'var(--text-dim)', fontSize: 11 }}>—</span>
                  }
                </td>
              </tr>
            ))}
            {!loading && !results.length && (
              <tr><td colSpan={7} style={{ textAlign: 'center', padding: 24, color: 'var(--text-dim)', fontSize: 12 }}>
                Click ⚡ Scan to run the screener
              </td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}

const styles = {
  wrap: { display: 'flex', flexDirection: 'column', height: '100%', background: 'var(--bg-panel)' },
  header: {
    display: 'flex', alignItems: 'center', gap: 10,
    padding: '10px 14px', borderBottom: '1px solid var(--border)',
  },
  title: { fontFamily: 'var(--font-mono)', fontSize: 10, color: 'var(--text-dim)', letterSpacing: '0.12em' },
  filters: { display: 'flex', gap: 4 },
  fBtn: {
    fontFamily: 'var(--font-mono)', fontSize: 10, padding: '3px 8px',
    borderRadius: 3, border: '1px solid var(--border)', color: 'var(--text-dim)',
    background: 'transparent', cursor: 'pointer',
  },
  fBtnActive: { background: 'var(--accent)22', color: 'var(--accent)', border: '1px solid var(--accent)66' },
  scanBtn: {
    marginLeft: 'auto', fontFamily: 'var(--font-mono)', fontSize: 11,
    padding: '5px 14px', borderRadius: 3,
    background: 'var(--accent)', color: '#000', fontWeight: 700, border: 'none', cursor: 'pointer',
  },
  tableWrap: { flex: 1, overflowY: 'auto' },
  table: { width: '100%', borderCollapse: 'collapse' },
  thead: { position: 'sticky', top: 0, background: 'var(--bg-card)' },
  th: {
    padding: '8px 12px', textAlign: 'left', fontSize: 10,
    fontFamily: 'var(--font-mono)', letterSpacing: '0.08em',
    borderBottom: '1px solid var(--border)', whiteSpace: 'nowrap',
  },
  tr: { borderBottom: '1px solid var(--border)', cursor: 'pointer', transition: 'background 0.1s' },
  td: { padding: '7px 12px', fontFamily: 'var(--font-mono)', fontSize: 12 },
  tdSym: { padding: '7px 12px', fontFamily: 'var(--font-mono)', fontSize: 12, fontWeight: 700, color: 'var(--text-primary)' },
}
