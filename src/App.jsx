import React, { useState, useEffect } from 'react'
import Sidebar      from './components/Sidebar'
import Chart        from './components/Chart'
import QuoteBar     from './components/QuoteBar'
import NewsPanel    from './components/NewsPanel'
import Screener     from './components/Screener'
import PaperTrading from './components/PaperTrading'
import { fetchQuote } from './utils/data'

const VIEWS = ['chart', 'screener']

export default function App() {
  const [symbol,       setSymbol]       = useState('AAPL')
  const [view,         setView]         = useState('chart')
  const [rightPanel,   setRightPanel]   = useState('news')  // news | paper
  const [currentPrice, setCurrentPrice] = useState(null)

  useEffect(() => {
    fetchQuote(symbol).then(q => { if (q) setCurrentPrice(q.price) })
    const iv = setInterval(() => fetchQuote(symbol).then(q => { if (q) setCurrentPrice(q.price) }), 15000)
    return () => clearInterval(iv)
  }, [symbol])

  return (
    <div style={styles.root}>
      {/* Left sidebar */}
      <Sidebar selectedSymbol={symbol} onSelect={sym => { setSymbol(sym); setView('chart') }} />

      {/* Main area */}
      <div style={styles.main}>
        {/* Top nav */}
        <div style={styles.topNav}>
          <div style={styles.viewTabs}>
            {VIEWS.map(v => (
              <button
                key={v}
                style={{ ...styles.viewTab, ...(view === v ? styles.viewTabActive : {}) }}
                onClick={() => setView(v)}
              >{v.toUpperCase()}</button>
            ))}
          </div>
          <div style={styles.rightTabs}>
            {['news','paper'].map(p => (
              <button
                key={p}
                style={{ ...styles.viewTab, ...(rightPanel === p ? styles.viewTabActive : {}) }}
                onClick={() => setRightPanel(p)}
              >{p === 'news' ? '📰 NEWS' : '📋 PAPER'}</button>
            ))}
          </div>
        </div>

        {/* Content */}
        <div style={styles.content}>
          {view === 'chart' && (
            <>
              <div style={styles.chartArea}>
                <QuoteBar symbol={symbol} />
                <div style={{ flex: 1, minHeight: 0 }}>
                  <Chart symbol={symbol} />
                </div>
              </div>
              <div style={styles.rightArea}>
                {rightPanel === 'news'  && <NewsPanel    symbol={symbol} />}
                {rightPanel === 'paper' && <PaperTrading symbol={symbol} currentPrice={currentPrice} />}
              </div>
            </>
          )}
          {view === 'screener' && (
            <div style={{ flex: 1, overflow: 'hidden' }}>
              <Screener onSelect={sym => { setSymbol(sym); setView('chart') }} />
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

const styles = {
  root: {
    display: 'flex',
    height: '100vh',
    width:  '100vw',
    overflow: 'hidden',
    background: 'var(--bg-base)',
  },
  main: {
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
    overflow: 'hidden',
    minWidth: 0,
  },
  topNav: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '0 12px',
    background: 'var(--bg-panel)',
    borderBottom: '1px solid var(--border)',
    height: 38,
    flexShrink: 0,
  },
  viewTabs: { display: 'flex', gap: 2 },
  rightTabs: { display: 'flex', gap: 2 },
  viewTab: {
    fontFamily: 'var(--font-mono)',
    fontSize: 10,
    padding: '4px 12px',
    borderRadius: 3,
    border: '1px solid transparent',
    color: 'var(--text-dim)',
    background: 'transparent',
    cursor: 'pointer',
    letterSpacing: '0.08em',
    transition: 'all 0.12s',
  },
  viewTabActive: {
    color: 'var(--accent)',
    background: 'var(--accent)15',
    border: '1px solid var(--accent)44',
  },
  content: {
    flex: 1,
    display: 'flex',
    overflow: 'hidden',
    minHeight: 0,
  },
  chartArea: {
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
    overflow: 'hidden',
    minWidth: 0,
  },
  rightArea: {
    width: 280,
    minWidth: 280,
    flexShrink: 0,
    overflow: 'hidden',
    borderLeft: '1px solid var(--border)',
  },
}
