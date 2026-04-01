import React, { useEffect, useState } from 'react'
import { fetchNews } from '../utils/data'

export default function NewsPanel({ symbol }) {
  const [news,    setNews]    = useState([])
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (!symbol) return
    setLoading(true)
    fetchNews(symbol).then(n => { setNews(n); setLoading(false) })
  }, [symbol])

  function timeAgo(dateStr) {
    if (!dateStr) return ''
    const diff = (Date.now() - new Date(dateStr)) / 1000
    if (diff < 3600)  return `${Math.floor(diff / 60)}m ago`
    if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`
    return `${Math.floor(diff / 86400)}d ago`
  }

  return (
    <div style={styles.wrap}>
      <div style={styles.header}>
        <span style={styles.title}>NEWS</span>
        <span style={styles.sym}>{symbol}</span>
      </div>
      <div style={styles.list}>
        {loading && <div style={styles.empty}>Loading news…</div>}
        {!loading && !news.length && <div style={styles.empty}>No news found.</div>}
        {news.map((item, i) => (
          <a
            key={i}
            href={item.link}
            target="_blank"
            rel="noopener noreferrer"
            style={styles.item}
          >
            <div style={styles.itemTitle}>{item.title}</div>
            {item.desc && <div style={styles.itemDesc}>{item.desc.slice(0, 120)}…</div>}
            <div style={styles.itemMeta}>{timeAgo(item.pubDate)}</div>
          </a>
        ))}
      </div>
    </div>
  )
}

const styles = {
  wrap: {
    display: 'flex',
    flexDirection: 'column',
    height: '100%',
    background: 'var(--bg-panel)',
    borderLeft: '1px solid var(--border)',
    overflow: 'hidden',
  },
  header: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    padding: '10px 14px',
    borderBottom: '1px solid var(--border)',
  },
  title: {
    fontFamily: 'var(--font-mono)',
    fontSize: 10,
    color: 'var(--text-dim)',
    letterSpacing: '0.12em',
  },
  sym: {
    fontFamily: 'var(--font-mono)',
    fontSize: 11,
    color: 'var(--accent)',
    fontWeight: 700,
  },
  list: { flex: 1, overflowY: 'auto', padding: '4px 0' },
  empty: { padding: '20px 14px', color: 'var(--text-dim)', fontSize: 12, textAlign: 'center' },
  item: {
    display: 'block',
    padding: '10px 14px',
    borderBottom: '1px solid var(--border)',
    textDecoration: 'none',
    transition: 'background 0.12s',
    cursor: 'pointer',
  },
  itemTitle: {
    fontSize: 12,
    color: 'var(--text-primary)',
    lineHeight: 1.5,
    marginBottom: 4,
    fontWeight: 600,
  },
  itemDesc: {
    fontSize: 11,
    color: 'var(--text-secondary)',
    lineHeight: 1.4,
    marginBottom: 4,
  },
  itemMeta: {
    fontSize: 10,
    color: 'var(--text-dim)',
    fontFamily: 'var(--font-mono)',
  },
}
