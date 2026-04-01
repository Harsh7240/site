// Data fetching via Yahoo Finance (no API key required)
// Uses allorigins.win as a CORS proxy for browser-based requests

const PROXY = 'https://query1.finance.yahoo.com/v8/finance/chart/'
const CORS  = 'https://api.allorigins.win/raw?url='

export async function fetchOHLCV(symbol, interval = '30m', range = '1mo') {
  const url = `${PROXY}${symbol}?interval=${interval}&range=${range}`
  try {
    const res  = await fetch(`${CORS}${encodeURIComponent(url)}`)
    const data = await res.json()
    const result = data?.chart?.result?.[0]
    if (!result) return []

    const timestamps = result.timestamp
    const q          = result.indicators.quote[0]
    const candles    = []

    for (let i = 0; i < timestamps.length; i++) {
      if (!q.open[i] || !q.close[i]) continue
      candles.push({
        time:   timestamps[i],
        open:   parseFloat(q.open[i].toFixed(2)),
        high:   parseFloat(q.high[i].toFixed(2)),
        low:    parseFloat(q.low[i].toFixed(2)),
        close:  parseFloat(q.close[i].toFixed(2)),
        volume: q.volume[i] || 0,
      })
    }
    return candles
  } catch (e) {
    console.error('fetchOHLCV error', e)
    return []
  }
}

export async function fetchQuote(symbol) {
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${symbol}?interval=1d&range=5d`
  try {
    const res  = await fetch(`${CORS}${encodeURIComponent(url)}`)
    const data = await res.json()
    const r    = data?.chart?.result?.[0]
    if (!r) return null
    const meta = r.meta
    return {
      symbol,
      price:        meta.regularMarketPrice,
      prevClose:    meta.chartPreviousClose,
      change:       meta.regularMarketPrice - meta.chartPreviousClose,
      changePct:    ((meta.regularMarketPrice - meta.chartPreviousClose) / meta.chartPreviousClose) * 100,
      volume:       meta.regularMarketVolume,
      high:         meta.regularMarketDayHigh,
      low:          meta.regularMarketDayLow,
      name:         meta.shortName || symbol,
      currency:     meta.currency,
      preMarket:    meta.preMarketPrice,
      preMarketChg: meta.preMarketPrice
        ? ((meta.preMarketPrice - meta.regularMarketPrice) / meta.regularMarketPrice) * 100
        : null,
    }
  } catch (e) {
    console.error('fetchQuote error', e)
    return null
  }
}

export async function fetchNews(symbol) {
  // Yahoo Finance RSS via proxy
  const url = `https://feeds.finance.yahoo.com/rss/2.0/headline?s=${symbol}&region=US&lang=en-US`
  try {
    const res  = await fetch(`${CORS}${encodeURIComponent(url)}`)
    const text = await res.text()
    const parser = new DOMParser()
    const xml    = parser.parseFromString(text, 'text/xml')
    const items  = Array.from(xml.querySelectorAll('item')).slice(0, 8)
    return items.map(item => ({
      title:   item.querySelector('title')?.textContent || '',
      link:    item.querySelector('link')?.textContent || '#',
      pubDate: item.querySelector('pubDate')?.textContent || '',
      desc:    item.querySelector('description')?.textContent?.replace(/<[^>]+>/g, '') || '',
    }))
  } catch (e) {
    return []
  }
}

// ── Indicators ──────────────────────────────────────────────────────────────

export function calcBB(candles, period = 20, mult = 2) {
  const result = []
  const closes = candles.map(c => c.close)
  for (let i = 0; i < candles.length; i++) {
    if (i < period - 1) { result.push(null); continue }
    const slice = closes.slice(i - period + 1, i + 1)
    const mean  = slice.reduce((a, b) => a + b, 0) / period
    const std   = Math.sqrt(slice.reduce((a, b) => a + (b - mean) ** 2, 0) / period)
    result.push({
      time:  candles[i].time,
      upper: parseFloat((mean + mult * std).toFixed(2)),
      mid:   parseFloat(mean.toFixed(2)),
      lower: parseFloat((mean - mult * std).toFixed(2)),
    })
  }
  return result.filter(Boolean)
}

export function calcRSI(candles, period = 14) {
  const closes = candles.map(c => c.close)
  const result = []
  let avgGain = 0, avgLoss = 0

  for (let i = 1; i <= period; i++) {
    const diff = closes[i] - closes[i - 1]
    if (diff > 0) avgGain += diff; else avgLoss -= diff
  }
  avgGain /= period; avgLoss /= period

  for (let i = period; i < closes.length; i++) {
    if (i > period) {
      const diff = closes[i] - closes[i - 1]
      const g = diff > 0 ? diff : 0
      const l = diff < 0 ? -diff : 0
      avgGain = (avgGain * (period - 1) + g) / period
      avgLoss = (avgLoss * (period - 1) + l) / period
    }
    const rs  = avgLoss === 0 ? 100 : avgGain / avgLoss
    const rsi = parseFloat((100 - 100 / (1 + rs)).toFixed(2))
    result.push({ time: candles[i].time, value: rsi })
  }
  return result
}

export function calcVolumeSMA(candles, period = 20) {
  return candles.map((c, i) => {
    if (i < period - 1) return { time: c.time, value: 0 }
    const avg = candles.slice(i - period + 1, i + 1).reduce((a, b) => a + b.volume, 0) / period
    return { time: c.time, value: Math.round(avg) }
  })
}

// ── Support & Resistance (pivot-based) ─────────────────────────────────────

export function calcSupportResistance(candles, lookback = 10, tolerance = 0.002) {
  const levels = []
  for (let i = lookback; i < candles.length - lookback; i++) {
    const slice = candles.slice(i - lookback, i + lookback + 1)
    const highs = slice.map(c => c.high)
    const lows  = slice.map(c => c.low)
    const maxH  = Math.max(...highs)
    const minL  = Math.min(...lows)

    // Resistance: local high
    if (candles[i].high === maxH) {
      const price = candles[i].high
      const exists = levels.find(l => l.type === 'resistance' && Math.abs(l.price - price) / price < tolerance)
      if (!exists) levels.push({ type: 'resistance', price, time: candles[i].time, strength: 1 })
      else exists.strength++
    }
    // Support: local low
    if (candles[i].low === minL) {
      const price = candles[i].low
      const exists = levels.find(l => l.type === 'support' && Math.abs(l.price - price) / price < tolerance)
      if (!exists) levels.push({ type: 'support', price, time: candles[i].time, strength: 1 })
      else exists.strength++
    }
  }
  // Return top levels by strength
  return levels.sort((a, b) => b.strength - a.strength).slice(0, 12)
}

// ── Fibonacci Retracement ────────────────────────────────────────────────────

export function calcFibLevels(candles) {
  const highs  = candles.map(c => c.high)
  const lows   = candles.map(c => c.low)
  const high   = Math.max(...highs)
  const low    = Math.min(...lows)
  const diff   = high - low
  const ratios = [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1]
  return ratios.map(r => ({
    ratio: r,
    price: parseFloat((high - diff * r).toFixed(2)),
    label: `${(r * 100).toFixed(1)}%`,
  }))
}

// ── Pre-market gap detection ─────────────────────────────────────────────────

export function detectGaps(candles, threshold = 0.02) {
  const gaps = []
  for (let i = 1; i < candles.length; i++) {
    const prevClose = candles[i - 1].close
    const currOpen  = candles[i].open
    const gapPct    = (currOpen - prevClose) / prevClose
    if (Math.abs(gapPct) >= threshold) {
      gaps.push({
        time:      candles[i].time,
        direction: gapPct > 0 ? 'up' : 'down',
        pct:       gapPct * 100,
        from:      prevClose,
        to:        currOpen,
      })
    }
  }
  return gaps
}
