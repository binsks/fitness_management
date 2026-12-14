import { Link } from 'react-router-dom'
import type { Product } from '../dashboard/types'
import { money } from '../dashboard/util'
import { imgSrc } from './helpers'

type Props = { p: Product; i?: number; rank?: number; added: boolean; onAdd: (p: Product) => void }

export default function ProductCard({ p, i = 0, rank, added, onAdd }: Props) {
  const src = imgSrc(p)
  return (
    <div className="st-card" style={{ animationDelay: `${Math.min(i, 12) * 0.05}s` }}>
      <Link to={`/store/${p.id}`} className="st-media" aria-label={`View ${p.name}`}>
        {src ? <img src={src} alt="" loading="lazy" /> : <span>{p.name.charAt(0)}</span>}
        {rank && <b className="st-rank">#{rank}</b>}
        {p.stock > 0 && p.stock <= 5 && <em className="st-low">Only {p.stock} left</em>}
      </Link>
      <div className="st-body">
        <div className="st-product-meta"><span>{p.category_name || 'Training gear'}</span><i className={p.stock > 0 ? 'available' : ''} />{p.stock > 0 ? 'In stock' : 'Sold out'}</div>
        <h3><Link to={`/store/${p.id}`}>{p.name}</Link></h3>
        {rank && p.sold ? <span className="st-small">{p.sold} sold</span> : null}
        <div className="st-row"><strong>{money(p.price)}</strong>
          <button className={`st-btn st-addicon${added ? ' done' : ''}`} disabled={p.stock < 1} onClick={() => onAdd(p)} aria-label={added ? `${p.name} added` : `Add ${p.name} to cart`}>
            {added ? '✓' : p.stock < 1 ? '−' : '+'}
          </button>
        </div>
      </div>
    </div>
  )
}
