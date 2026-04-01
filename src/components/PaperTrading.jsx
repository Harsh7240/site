import React, { useState, useEffect } from 'react'

export default function PaperTrading({ symbol, currentPrice }) {
  const [trades,   setTrades]   = useState(() => JSON.parse(localStorage.getItem('paper_trades') || '[]'))
  const [alerts,   setAlerts]   = useState(() => JSON.parse(localStorage.getItem('price_alerts') || '[]'))
  const [tab,      setTab]      = useState('trades')
  const [qty,      setQty]      = useState('')
  const [side,     setSide]     = useState('BUY')
  const [alertPx,  setAlertPx]  = useState('')
  const [alertDir, setAlertDir] = useState('above')

  useEffect(() => {
    localStorage.setItem('paper_trades', JSON.stringify(trades))
  }, [trades])

  useEffect(() => {
    localStorage.setItem('price_alerts', JSON.stringify(alerts))
  }, [alerts])

  // Check alerts
  useEffect(() => {
    if (!currentPrice) return
    alerts.forEach(a => {
      if (a.triggered) return
      const triggered = a.direction === 'above' ? currentPrice >= a.price : currentPrice <= a.price
      if (triggered) {
        setAlerts(prev => prev.map(x => x.id === a.id ? { ...x, triggered: true } : x))
        if ('Notification' in window && Notification.permission === 'granted') {
          new Notification(`HarshSSbot Alert`, {
            body: `${a.symbol} ${a.direction} $${a.price} — now at $${currentPrice.toFixed(2)}`,
          })
        }
      }
    })
  }, [currentPrice, alerts])

  function placeTrade() {
    if (!qty || !currentPrice) return
    const trade = {
      id:        Date.now(),
      symbol,
      side,
      qty:       parseFloat(qty),
      entryPx:   currentPrice,
      exitPx:    null,
      status:    'open',
      openedAt:  new Date().toISOString(),
    }
    setTrades(t => [trade, ...t])
    setQty('')
  }

  function closeTrade(id) {
    setTrades(t => t.map(x => x.id === id && x.status === 'open'
      ? { ...x, exitPx: currentPrice, status: 'closed', closedAt: new Date().toISOString() }
      : x
    ))
  }

  function addAlert() {
    if (!alertPx) return
    setAlerts(a => [{
      id:        Date.now(),
      symbol,
      price:     parseFloat(alertPx),
      direction: alertDir,
      triggered: false,
      createdAt: new Date().toISOString(),
    }, ...a])
    setAlertPx('')
  }

  function pnl(trade) {
    const exitPx = trade.exitPx || currentPrice
    if (!exitPx) return null
    const diff = trade.side === 'BUY'
      ? (exitPx - trade.entryPx) * trade.qty
      : (trade.entryPx - exitPx) * trade.qty
    return diff
  }

  function requestNotifPermission() {
    if ('Notification' in window) Notification.requestPermission()
  }

  return (
    <div style={styles.wrap}>
      <div style={styles.tabs}>
        {['trades','alerts'].map(t => (
          <button
            key={t}
            style={{ ...styles.tabBtn, ...(tab === t ? styles.tabActive : {}) }}
            onClick={() => setTab(t)}
          >{t.toUpperCase()}</button>
        ))}
      </div>

      {tab === 'trades' && (
        <div style={styles.content}>
          <div style={styles.orderBox}>
            <div style={styles.sideRow}>
              {['BUY','SELL'].map(s => (
                <button
                  key={s}
                  style={{
                    ...styles.sideBtn,
                    background: side === s ? (s === 'BUY' ? 'var(--green-dim)' : 'var(--red-dim)') : 'transparent',
                    color:      side === s ? '#fff' : 'var(--text-secondary)',
                    border:     `1px solid ${s === 'BUY' ? 'var(--green-dim)' : 'var(--red-dim)'}`,
                  }}
                  onClick={() => setSide(s)}
                >{s}</button>
              ))}
            </div>
            <div style={styles.inputRow}>
              <input
                style={styles.qtyInput}
                type="number"
                placeholder="Shares"
                value={qty}
                onChange={e => setQty(e.target.value)}
              />
              <button style={styles.placeBtn} onClick={placeTrade}>
                {side} @ ${currentPrice?.toFixed(2) ?? '—'}
              </button>
            </div>
          </div>

          <div style={styles.tradeList}>
            {!trades.length && <div style={styles.empty}>No paper trades yet</div>}
            {trades.map(t => {
              const p   = pnl(t)
              const up  = p >= 0
              return (
                <div key={t.id} style={styles.tradeRow}>
                  <div style={styles.tradeInfo}>
                    <span style={{ ...styles.tradeSide, color: t.side === 'BUY' ? 'var(--green)' : 'var(--red)' }}>{t.side}</span>
                    <span style={styles.tradeSym}>{t.symbol}</span>
                    <span style={styles.tradeQty}>{t.qty} @ ${t.entryPx?.toFixed(2)}</span>
                  </div>
                  <div style={styles.tradeRight}>
                    {p != null && (
                      <span style={{ color: up ? 'var(--green)' : 'var(--red)', fontFamily: 'var(--font-mono)', fontSize: 12 }}>
                        {up ? '+' : ''}${p.toFixed(2)}
                      </span>
                    )}
                    {t.status === 'open' && (
                      <button style={styles.closeBtn} onClick={() => closeTrade(t.id)}>CLOSE</button>
                    )}
                    {t.status === 'closed' && (
                      <span style={{ fontSize: 10, color: 'var(--text-dim)', fontFamily: 'var(--font-mono)' }}>CLOSED</span>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {tab === 'alerts' && (
        <div style={styles.content}>
          <button style={styles.notifBtn} onClick={requestNotifPermission}>
            🔔 Enable browser notifications
          </button>
          <div style={styles.alertBox}>
            <div style={styles.alertRow}>
              <select
                style={styles.alertSelect}
                value={alertDir}
                onChange={e => setAlertDir(e.target.value)}
              >
                <option value="above">Price above</option>
                <option value="below">Price below</option>
              </select>
              <input
                style={{ ...styles.qtyInput, width: 90 }}
                type="number"
                placeholder="Price"
                value={alertPx}
                onChange={e => setAlertPx(e.target.value)}
              />
              <button style={styles.placeBtn} onClick={addAlert}>Set Alert</button>
            </div>
          </div>
          <div style={styles.tradeList}>
            {!alerts.length && <div style={styles.empty}>No alerts set</div>}
            {alerts.map(a => (
              <div key={a.id} style={{ ...styles.tradeRow, opacity: a.triggered ? 0.5 : 1 }}>
                <div style={styles.tradeInfo}>
                  <span style={styles.tradeSym}>{a.symbol}</span>
                  <span style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
                    {a.direction} ${a.price.toFixed(2)}
                  </span>
                </div>
                <div style={styles.tradeRight}>
                  {a.triggered
                    ? <span className="tag tag-green">TRIGGERED</span>
                    : <span className="tag tag-amber">WATCHING</span>
                  }
                  <button
                    style={styles.closeBtn}
                    onClick={() => setAlerts(al => al.filter(x => x.id !== a.id))}
                  >✕</button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

const styles = {
  wrap: { display: 'flex', flexDirection: 'column', height: '100%', background: 'var(--bg-panel)', borderLeft: '1px solid var(--border)' },
  tabs: { display: 'flex', borderBottom: '1px solid var(--border)' },
  tabBtn: {
    flex: 1, padding: '9px 0', fontFamily: 'var(--font-mono)', fontSize: 10,
    letterSpacing: '0.1em', border: 'none', background: 'transparent',
    color: 'var(--text-dim)', cursor: 'pointer', borderBottom: '2px solid transparent',
  },
  tabActive: { color: 'var(--accent)', borderBottom: '2px solid var(--accent)' },
  content: { flex: 1, overflowY: 'auto', padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: 10 },
  orderBox: { display: 'flex', flexDirection: 'column', gap: 8, padding: '10px', background: 'var(--bg-card)', borderRadius: 4, border: '1px solid var(--border)' },
  sideRow: { display: 'flex', gap: 6 },
  sideBtn: { flex: 1, padding: '6px 0', borderRadius: 3, fontFamily: 'var(--font-mono)', fontSize: 12, fontWeight: 700, cursor: 'pointer' },
  inputRow: { display: 'flex', gap: 6 },
  qtyInput: { flex: 1, fontSize: 12, padding: '6px 8px', background: 'var(--bg-base)', border: '1px solid var(--border)', color: 'var(--text-primary)', borderRadius: 3, fontFamily: 'var(--font-mono)' },
  placeBtn: { padding: '6px 10px', background: 'var(--accent)', color: '#000', fontWeight: 700, fontFamily: 'var(--font-mono)', fontSize: 11, border: 'none', borderRadius: 3, cursor: 'pointer', whiteSpace: 'nowrap' },
  tradeList: { display: 'flex', flexDirection: 'column', gap: 4 },
  empty: { textAlign: 'center', color: 'var(--text-dim)', fontSize: 12, padding: 20 },
  tradeRow: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 10px', background: 'var(--bg-card)', borderRadius: 3, border: '1px solid var(--border)' },
  tradeInfo: { display: 'flex', alignItems: 'center', gap: 8 },
  tradeSide: { fontFamily: 'var(--font-mono)', fontSize: 11, fontWeight: 700 },
  tradeSym: { fontFamily: 'var(--font-mono)', fontSize: 12, fontWeight: 700, color: 'var(--text-primary)' },
  tradeQty: { fontSize: 11, color: 'var(--text-secondary)', fontFamily: 'var(--font-mono)' },
  tradeRight: { display: 'flex', alignItems: 'center', gap: 8 },
  closeBtn: { fontSize: 10, fontFamily: 'var(--font-mono)', padding: '3px 7px', background: 'var(--bg-base)', border: '1px solid var(--border)', color: 'var(--text-secondary)', borderRadius: 3, cursor: 'pointer' },
  alertBox: { background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 4, padding: 10 },
  alertRow: { display: 'flex', gap: 6, flexWrap: 'wrap' },
  alertSelect: { flex: 1, fontSize: 11, fontFamily: 'var(--font-mono)', background: 'var(--bg-base)', border: '1px solid var(--border)', color: 'var(--text-primary)', borderRadius: 3, padding: '5px 6px' },
  notifBtn: { fontSize: 11, fontFamily: 'var(--font-mono)', padding: '7px 10px', background: 'var(--amber)22', border: '1px solid var(--amber)44', color: 'var(--amber)', borderRadius: 3, cursor: 'pointer', textAlign: 'center' },
}
