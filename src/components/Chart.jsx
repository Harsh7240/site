import React, { useEffect, useRef, useState, useCallback } from 'react'
import { createChart, CrosshairMode, LineStyle, PriceScaleMode } from 'lightweight-charts'
import {
  fetchOHLCV, calcBB, calcRSI, calcVolumeSMA,
  calcSupportResistance, calcFibLevels, detectGaps
} from '../utils/data'

const INTERVALS = [
  { label: '1m',  value: '1m',  range: '1d'  },
  { label: '5m',  value: '5m',  range: '5d'  },
  { label: '15m', value: '15m', range: '1mo' },
  { label: '30m', value: '30m', range: '1mo' },
  { label: '1H',  value: '60m', range: '3mo' },
  { label: '1D',  value: '1d',  range: '1y'  },
  { label: '1W',  value: '1wk', range: '5y'  },
]

export default function Chart({ symbol }) {
  const mainRef  = useRef()
  const rsiRef   = useRef()
  const volRef   = useRef()
  const chartRef = useRef({})

  const [interval,   setInterval]   = useState('30m')
  const [showBB,     setShowBB]     = useState(true)
  const [showRSI,    setShowRSI]    = useState(true)
  const [showSR,     setShowSR]     = useState(true)
  const [showFib,    setShowFib]    = useState(false)
  const [showVol,    setShowVol]    = useState(true)
  const [showGaps,   setShowGaps]   = useState(true)
  const [loading,    setLoading]    = useState(false)
  const [candles,    setCandles]    = useState([])
  const [srLevels,   setSrLevels]   = useState([])
  const [fibLevels,  setFibLevels]  = useState([])
  const [gaps,       setGaps]       = useState([])
  const [crosshair,  setCrosshair]  = useState(null)

  // ── Initialize charts ────────────────────────────────────────────────────
  useEffect(() => {
    const commonOpts = {
      layout: { background: { color: 'transparent' }, textColor: '#8899aa' },
      grid:   { vertLines: { color: '#1e2d3d55' }, horzLines: { color: '#1e2d3d55' } },
      crosshair: { mode: CrosshairMode.Normal },
      timeScale: { borderColor: '#1e2d3d', timeVisible: true, secondsVisible: false },
      rightPriceScale: { borderColor: '#1e2d3d' },
    }

    // Main candlestick chart
    const mainChart = createChart(mainRef.current, {
      ...commonOpts,
      height: mainRef.current.clientHeight,
      width:  mainRef.current.clientWidth,
    })
    const candleSeries = mainChart.addCandlestickSeries({
      upColor:         '#00e676',
      downColor:       '#ff4444',
      borderUpColor:   '#00e676',
      borderDownColor: '#ff4444',
      wickUpColor:     '#00e676',
      wickDownColor:   '#ff4444',
    })

    // RSI chart
    const rsiChart = createChart(rsiRef.current, {
      ...commonOpts,
      height: rsiRef.current.clientHeight,
      width:  rsiRef.current.clientWidth,
    })
    const rsiSeries = rsiChart.addLineSeries({
      color: '#bb86fc', lineWidth: 2, priceScaleId: 'right',
    })
    // RSI levels
    const rsi70 = rsiChart.addLineSeries({ color: '#ff444466', lineWidth: 1, lineStyle: LineStyle.Dashed, priceScaleId: 'right' })
    const rsi30 = rsiChart.addLineSeries({ color: '#00e67666', lineWidth: 1, lineStyle: LineStyle.Dashed, priceScaleId: 'right' })

    // Volume chart
    const volChart = createChart(volRef.current, {
      ...commonOpts,
      height: volRef.current.clientHeight,
      width:  volRef.current.clientWidth,
    })
    const volSeries = volChart.addHistogramSeries({
      color: '#00d4ff44', priceFormat: { type: 'volume' },
      priceScaleId: 'volume',
    })
    volChart.priceScale('volume').applyOptions({ scaleMargins: { top: 0.1, bottom: 0 } })
    const volMASeries = volChart.addLineSeries({ color: '#ffab00', lineWidth: 1, priceScaleId: 'volume' })

    // Sync timescales
    mainChart.timeScale().subscribeVisibleLogicalRangeChange(range => {
      if (range) {
        rsiChart.timeScale().setVisibleLogicalRange(range)
        volChart.timeScale().setVisibleLogicalRange(range)
      }
    })
    rsiChart.timeScale().subscribeVisibleLogicalRangeChange(range => {
      if (range) mainChart.timeScale().setVisibleLogicalRange(range)
    })

    // Crosshair sync
    mainChart.subscribeCrosshairMove(param => {
      if (param.time) {
        const price = param.seriesData.get(candleSeries)
        setCrosshair({ time: param.time, price })
        rsiChart.setCrosshairPosition(0, param.time, rsiSeries)
        volChart.setCrosshairPosition(0, param.time, volSeries)
      }
    })

    chartRef.current = {
      mainChart, candleSeries,
      rsiChart, rsiSeries, rsi70, rsi30,
      volChart, volSeries, volMASeries,
      bbUpper: null, bbMid: null, bbLower: null,
      srLines: [], fibLines: [], gapMarkers: [],
    }

    // Resize observer
    const ro = new ResizeObserver(() => {
      mainChart.applyOptions({ width: mainRef.current?.clientWidth, height: mainRef.current?.clientHeight })
      rsiChart.applyOptions({ width: rsiRef.current?.clientWidth,  height: rsiRef.current?.clientHeight })
      volChart.applyOptions({ width: volRef.current?.clientWidth,  height: volRef.current?.clientHeight })
    })
    if (mainRef.current) ro.observe(mainRef.current)
    if (rsiRef.current)  ro.observe(rsiRef.current)
    if (volRef.current)  ro.observe(volRef.current)

    return () => {
      ro.disconnect()
      mainChart.remove()
      rsiChart.remove()
      volChart.remove()
    }
  }, [])

  // ── Load data ────────────────────────────────────────────────────────────
  const loadData = useCallback(async () => {
    if (!symbol || !chartRef.current.candleSeries) return
    setLoading(true)
    const iv  = INTERVALS.find(i => i.value === interval) || INTERVALS[3]
    const raw = await fetchOHLCV(symbol, iv.value, iv.range)
    if (!raw.length) { setLoading(false); return }

    setCandles(raw)

    const { candleSeries, rsiSeries, rsi70, rsi30, volSeries, volMASeries, mainChart } = chartRef.current

    // Candles
    candleSeries.setData(raw)

    // RSI
    const rsiData = calcRSI(raw, 14)
    rsiSeries.setData(rsiData)
    if (rsiData.length) {
      rsi70.setData(rsiData.map(d => ({ time: d.time, value: 70 })))
      rsi30.setData(rsiData.map(d => ({ time: d.time, value: 30 })))
    }

    // Volume
    const volData = raw.map(c => ({
      time:  c.time,
      value: c.volume,
      color: c.close >= c.open ? '#00e67633' : '#ff444433',
    }))
    volSeries.setData(volData)
    const volMA = calcVolumeSMA(raw, 20)
    volMASeries.setData(volMA)

    // S&R
    const sr = calcSupportResistance(raw, 10, 0.002)
    setSrLevels(sr)

    // Fib
    const fib = calcFibLevels(raw)
    setFibLevels(fib)

    // Gaps
    const g = detectGaps(raw, 0.01)
    setGaps(g)

    mainChart.timeScale().fitContent()
    setLoading(false)
  }, [symbol, interval])

  useEffect(() => { loadData() }, [loadData])

  // ── BB overlay ───────────────────────────────────────────────────────────
  useEffect(() => {
    const { mainChart, candleSeries } = chartRef.current
    if (!mainChart || !candles.length) return

    // Remove old BB lines
    if (chartRef.current.bbUpper) { try { mainChart.removeSeries(chartRef.current.bbUpper) } catch {} }
    if (chartRef.current.bbMid)   { try { mainChart.removeSeries(chartRef.current.bbMid)   } catch {} }
    if (chartRef.current.bbLower) { try { mainChart.removeSeries(chartRef.current.bbLower) } catch {} }
    chartRef.current.bbUpper = null
    chartRef.current.bbMid   = null
    chartRef.current.bbLower = null

    if (!showBB) return
    const bbData = calcBB(candles, 20, 2)
    if (!bbData.length) return

    const upper = mainChart.addLineSeries({ color: '#00d4ff88', lineWidth: 1, lineStyle: LineStyle.Solid, lastValueVisible: false, priceLineVisible: false })
    const mid   = mainChart.addLineSeries({ color: '#ffab0066', lineWidth: 1, lineStyle: LineStyle.Dashed, lastValueVisible: false, priceLineVisible: false })
    const lower = mainChart.addLineSeries({ color: '#00d4ff88', lineWidth: 1, lineStyle: LineStyle.Solid, lastValueVisible: false, priceLineVisible: false })

    upper.setData(bbData.map(d => ({ time: d.time, value: d.upper })))
    mid.setData(bbData.map(d => ({ time: d.time, value: d.mid })))
    lower.setData(bbData.map(d => ({ time: d.time, value: d.lower })))

    chartRef.current.bbUpper = upper
    chartRef.current.bbMid   = mid
    chartRef.current.bbLower = lower
  }, [showBB, candles])

  // ── S&R lines ────────────────────────────────────────────────────────────
  useEffect(() => {
    const { mainChart } = chartRef.current
    if (!mainChart) return

    chartRef.current.srLines.forEach(l => { try { mainChart.removeSeries(l) } catch {} })
    chartRef.current.srLines = []
    if (!showSR || !srLevels.length) return

    srLevels.forEach(level => {
      const line = mainChart.addLineSeries({
        color:              level.type === 'resistance' ? '#ff444499' : '#00e67699',
        lineWidth:          Math.min(level.strength, 2),
        lineStyle:          LineStyle.Solid,
        lastValueVisible:   true,
        priceLineVisible:   false,
        crosshairMarkerVisible: false,
        title:              level.type === 'resistance' ? `R ${level.price.toFixed(2)}` : `S ${level.price.toFixed(2)}`,
      })
      if (candles.length) {
        line.setData([
          { time: candles[0].time,                 value: level.price },
          { time: candles[candles.length - 1].time, value: level.price },
        ])
      }
      chartRef.current.srLines.push(line)
    })
  }, [showSR, srLevels, candles])

  // ── Fibonacci lines ──────────────────────────────────────────────────────
  useEffect(() => {
    const { mainChart } = chartRef.current
    if (!mainChart) return

    chartRef.current.fibLines.forEach(l => { try { mainChart.removeSeries(l) } catch {} })
    chartRef.current.fibLines = []
    if (!showFib || !fibLevels.length) return

    const fibColors = ['#ffffff33','#bb86fc99','#00d4ff99','#ffab0099','#00e67699','#ff444499','#ffffff33']
    fibLevels.forEach((fib, i) => {
      const line = mainChart.addLineSeries({
        color:            fibColors[i] || '#ffffff33',
        lineWidth:        1,
        lineStyle:        LineStyle.Dashed,
        lastValueVisible: true,
        priceLineVisible: false,
        title:            `FIB ${fib.label}`,
        crosshairMarkerVisible: false,
      })
      if (candles.length) {
        line.setData([
          { time: candles[0].time,                 value: fib.price },
          { time: candles[candles.length - 1].time, value: fib.price },
        ])
      }
      chartRef.current.fibLines.push(line)
    })
  }, [showFib, fibLevels, candles])

  // ── Gap markers ──────────────────────────────────────────────────────────
  useEffect(() => {
    const { candleSeries } = chartRef.current
    if (!candleSeries || !candles.length) return
    if (!showGaps) { candleSeries.setMarkers([]); return }
    const markers = gaps.map(g => ({
      time:     g.time,
      position: g.direction === 'up' ? 'belowBar' : 'aboveBar',
      color:    g.direction === 'up' ? '#00e676' : '#ff4444',
      shape:    g.direction === 'up' ? 'arrowUp' : 'arrowDown',
      text:     `GAP ${g.pct > 0 ? '+' : ''}${g.pct.toFixed(1)}%`,
    }))
    candleSeries.setMarkers(markers)
  }, [showGaps, gaps, candles])

  // ── RSI / Vol panel visibility ────────────────────────────────────────────
  const rsiVisible = showRSI
  const volVisible = showVol

  return (
    <div style={styles.wrap}>
      {/* Toolbar */}
      <div style={styles.toolbar}>
        <div style={styles.symbolBadge}>
          <span style={styles.symText}>{symbol}</span>
        </div>

        {/* Interval selector */}
        <div style={styles.intervals}>
          {INTERVALS.map(iv => (
            <button
              key={iv.value}
              style={{ ...styles.ivBtn, ...(interval === iv.value ? styles.ivBtnActive : {}) }}
              onClick={() => setInterval(iv.value)}
            >{iv.label}</button>
          ))}
        </div>

        {/* Overlay toggles */}
        <div style={styles.toggles}>
          {[
            { key: 'bb',   label: 'BB',    state: showBB,   set: setShowBB,   color: 'var(--accent)'  },
            { key: 'rsi',  label: 'RSI',   state: showRSI,  set: setShowRSI,  color: 'var(--purple)'  },
            { key: 'sr',   label: 'S/R',   state: showSR,   set: setShowSR,   color: 'var(--green)'   },
            { key: 'fib',  label: 'FIB',   state: showFib,  set: setShowFib,  color: 'var(--amber)'   },
            { key: 'vol',  label: 'VOL',   state: showVol,  set: setShowVol,  color: '#00d4ff'        },
            { key: 'gaps', label: 'GAPS',  state: showGaps, set: setShowGaps, color: 'var(--red)'     },
          ].map(t => (
            <button
              key={t.key}
              style={{
                ...styles.toggle,
                background: t.state ? t.color + '22' : 'transparent',
                color:      t.state ? t.color : 'var(--text-dim)',
                border:     `1px solid ${t.state ? t.color + '66' : 'var(--border)'}`,
              }}
              onClick={() => t.set(v => !v)}
            >{t.label}</button>
          ))}
        </div>

        <button style={styles.refreshBtn} onClick={loadData} title="Refresh">
          ↻
        </button>

        {loading && <span style={styles.loadingText}>Loading…</span>}
      </div>

      {/* Main chart */}
      <div ref={mainRef} style={{ flex: 1, minHeight: 0 }} />

      {/* RSI panel */}
      <div ref={rsiRef} style={{
        height: rsiVisible ? 120 : 0,
        minHeight: 0,
        overflow: 'hidden',
        borderTop: rsiVisible ? '1px solid var(--border)' : 'none',
        transition: 'height 0.2s',
      }} />

      {/* Volume panel */}
      <div ref={volRef} style={{
        height: volVisible ? 100 : 0,
        minHeight: 0,
        overflow: 'hidden',
        borderTop: volVisible ? '1px solid var(--border)' : 'none',
        transition: 'height 0.2s',
      }} />
    </div>
  )
}

const styles = {
  wrap: {
    display: 'flex',
    flexDirection: 'column',
    height: '100%',
    background: 'var(--bg-base)',
    overflow: 'hidden',
  },
  toolbar: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    padding: '8px 12px',
    borderBottom: '1px solid var(--border)',
    background: 'var(--bg-panel)',
    flexWrap: 'wrap',
  },
  symbolBadge: {
    background: 'var(--accent)',
    borderRadius: 3,
    padding: '3px 10px',
  },
  symText: {
    fontFamily: 'var(--font-mono)',
    fontWeight: 700,
    fontSize: 13,
    color: '#000',
  },
  intervals: { display: 'flex', gap: 2 },
  ivBtn: {
    fontFamily: 'var(--font-mono)',
    fontSize: 11,
    padding: '4px 8px',
    borderRadius: 3,
    border: '1px solid var(--border)',
    color: 'var(--text-secondary)',
    background: 'transparent',
    cursor: 'pointer',
    transition: 'all 0.12s',
  },
  ivBtnActive: {
    background: 'var(--accent)22',
    color: 'var(--accent)',
    border: '1px solid var(--accent)66',
  },
  toggles: { display: 'flex', gap: 4, flexWrap: 'wrap' },
  toggle: {
    fontFamily: 'var(--font-mono)',
    fontSize: 10,
    padding: '3px 8px',
    borderRadius: 3,
    cursor: 'pointer',
    fontWeight: 700,
    letterSpacing: '0.05em',
    transition: 'all 0.12s',
  },
  refreshBtn: {
    fontSize: 16,
    color: 'var(--text-secondary)',
    padding: '2px 6px',
    borderRadius: 3,
    border: '1px solid var(--border)',
  },
  loadingText: {
    fontSize: 11,
    color: 'var(--accent)',
    fontFamily: 'var(--font-mono)',
  },
}
