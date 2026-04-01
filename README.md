# HarshSSbot — Pro Trading Platform

A full stock analysis platform built with React + Lightweight Charts.
100% free — no API keys required (uses Yahoo Finance).

## Features

- **Candlestick charts** with multiple timeframes (1m → 1W)
- **Bollinger Bands** overlay (toggle on/off)
- **RSI(14)** panel with overbought/oversold lines
- **Auto Support & Resistance** lines drawn from pivot highs/lows
- **Fibonacci Retracement** overlay (toggle on/off)
- **Volume** panel with 20-period moving average
- **Gap detection** markers on chart
- **Live quote bar** with pre-market data
- **Stock screener** with BB + RSI signal detection
- **News feed** per ticker (Yahoo Finance RSS)
- **Paper trading** — buy/sell with virtual money, track P&L
- **Price alerts** — set above/below alerts with browser notifications
- **Watchlist** — add/remove tickers, live price updates

## Setup

```bash
# 1. Install dependencies
npm install

# 2. Start dev server
npm run dev

# 3. Open http://localhost:3000
```

## Deploy for free

### Option 1 — Vercel (recommended, easiest)
1. Push this folder to a GitHub repo
2. Go to vercel.com → New Project → Import your repo
3. Click Deploy — done. Gets a free .vercel.app URL

### Option 2 — Netlify
1. Run `npm run build`
2. Drag the `dist/` folder to netlify.com/drop
3. Done — free .netlify.app URL

### Option 3 — GitHub Pages
1. Add `"homepage": "https://yourusername.github.io/harshssbot"` to package.json
2. Install: `npm install --save-dev gh-pages`
3. Add to package.json scripts: `"deploy": "gh-pages -d dist"`
4. Run: `npm run build && npm run deploy`

## Customizing

All indicator settings are in `src/utils/data.js`:
- `calcBB(candles, period=20, mult=2)` — change BB period/multiplier
- `calcRSI(candles, period=14)` — change RSI period
- `calcSupportResistance(candles, lookback=10, tolerance=0.002)` — tune S/R sensitivity
- `detectGaps(candles, threshold=0.01)` — change gap % threshold

## Tech Stack

- React 18
- Vite
- Lightweight Charts (TradingView) — free, no API key
- Yahoo Finance via CORS proxy — free, no API key
