import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { api } from '../api'
import type { Order, Product, Rec } from '../dashboard/types'
import { fmtDate, money, num, rows } from '../dashboard/util'
import { imgSrc, payLabel } from '../store/helpers'
import ProductCard from '../store/ProductCard'
import StoreShell from '../store/StoreShell'
import type { Cmd } from '../dashboard/Palette'
import { useCart } from '../store/useCart'

type Category = { id: number; name: string }
type List<T> = T[] | { results: T[] }
type Sort = 'featured' | 'low' | 'high' | 'name'

export default function StorePage() {
  const c = useCart()
  const { fail, add } = c
  const location = useLocation()
  const navigate = useNavigate()
  const [q, setQ] = useState('')
  const [cat, setCat] = useState<number | null>(null)
  const [sort, setSort] = useState<Sort>('featured')
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid')
  const [inStockOnly, setInStockOnly] = useState(false)
  const [priceBand, setPriceBand] = useState<'all' | 'under20' | '20to40' | 'over40'>('all')
  const [products, setProducts] = useState<Product[]>([])
  const [categorySamples, setCategorySamples] = useState<Product[]>([])
  const [cats, setCats] = useState<Category[]>([])
  const [orders, setOrders] = useState<Order[]>([])
  const [recs, setRecs] = useState<Rec[]>([])
  const [top, setTop] = useState<Product[]>([])
  const [loading, setLoading] = useState(true)
  const productRequest = useRef(0)

  const loadProducts = useCallback(async (requestId: number) => {
    const qs = new URLSearchParams()
    const search = q.trim()
    if (search) qs.set('search', search)
    if (cat) qs.set('category', String(cat))
    try {
      const result = rows(await api.get<List<Product>>(`/api/products/?${qs}`))
      if (requestId === productRequest.current) {
        setProducts(result)
        if (!search && !cat) setCategorySamples(result)
      }
    } catch (e) {
      if (requestId === productRequest.current) fail(e)
    } finally {
      if (requestId === productRequest.current) setLoading(false)
    }
  }, [q, cat, fail])
  const loadOrders = useCallback(async () => {
    try { setOrders(rows(await api.get<List<Order>>('/api/orders/'))) } catch { /* shown empty */ }
  }, [])
  const loadRecs = useCallback(async () => {
    try { setRecs(rows(await api.get<List<Rec>>('/api/recommendations/'))) } catch { /* shown empty */ }
  }, [])

  useEffect(() => {
    api.get<List<Category>>('/api/categories/').then((d) => setCats(rows(d))).catch(() => undefined)
    api.get<List<Product>>('/api/products/top-selling/')
      .then((d) => setTop(rows(d).slice(0, 6))).catch(() => undefined)
    loadOrders(); loadRecs()
  }, [loadOrders, loadRecs])

  useEffect(() => {
    const requestId = ++productRequest.current
    setLoading(true)
    const t = setTimeout(() => loadProducts(requestId), 250)
    return () => {
      clearTimeout(t)
      if (productRequest.current === requestId) productRequest.current++
    }
  }, [loadProducts])

  // Jump to #top-selling / #orders when arriving from another store page.
  useEffect(() => {
    if (loading || !location.hash) return
    document.getElementById(location.hash.slice(1))?.scrollIntoView({ behavior: 'smooth' })
  }, [loading, location.hash])

  const shown = useMemo(() => {
    const list = products.filter((p) => {
      const price = num(p.price) ?? 0
      if (inStockOnly && p.stock < 1) return false
      if (priceBand === 'under20' && price >= 500) return false
      if (priceBand === '20to40' && (price < 500 || price > 2000)) return false
      if (priceBand === 'over40' && price <= 2000) return false
      return true
    })
    if (sort === 'low') list.sort((a, b) => (num(a.price) ?? 0) - (num(b.price) ?? 0))
    if (sort === 'high') list.sort((a, b) => (num(b.price) ?? 0) - (num(a.price) ?? 0))
    if (sort === 'name') list.sort((a, b) => a.name.localeCompare(b.name))
    return list
  }, [products, sort, inStockOnly, priceBand])

  const hasFilters = !!q.trim() || cat !== null || inStockOnly || priceBand !== 'all'
  const categoryLabel = cats.find((item) => item.id === cat)?.name
  function clearFilters() { setQ(''); setCat(null); setInStockOnly(false); setPriceBand('all') }
  const arrivals = [...products].sort((a, b) => b.id - a.id).slice(0, 6)
  const bestSellers = (top.length ? top : [...products].sort((a, b) => (b.sold ?? 0) - (a.sold ?? 0))).slice(0, 3)
  function scrollToSection(id: string) { document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }) }

  async function getRecs() {
    try { await api.post('/api/recommendations/', {}); await loadRecs() } catch (e) { fail(e) }
  }

  const extra: Cmd[] = [
    ...products.map((p) => ({ id: `p${p.id}`, label: `Open ${p.name}`, hint: money(p.price), run: () => navigate(`/store/${p.id}`) })),
    ...orders.map((o) => ({ id: `b${o.id}`, label: `Open bill #${o.id}`, hint: money(o.total), run: () => navigate(`/store/bill/${o.id}`) })),
  ]

  const hero = (
    <section className="st-storehead">
      <div className="st-storeintro">
        <span className="st-eyebrow">TRENDING NOW · METRICRAW</span>
        <h1>Discover gear<br />you’ll love</h1>
        <p>Training essentials, selected to help you move, train and recover.</p>
        <div className="st-hero-actions">
          <button onClick={() => scrollToSection('all-products')}>Shop now <span aria-hidden="true">↗</span></button>
          <button onClick={() => scrollToSection('categories')}>Explore categories</button>
        </div>
        <label className="st-searchbox" aria-label="Search products">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4 4"/></svg>
          <input placeholder="Search products…" value={q} onChange={(e) => setQ(e.target.value)} />
          {q && <button type="button" className="st-searchclear" onClick={() => setQ('')} aria-label="Clear search">×</button>}
        </label>
      </div>
    </section>
  )

  return (
    <StoreShell c={c} hero={hero} extra={extra} onOrdered={async () => {
      const requestId = ++productRequest.current
      setLoading(true)
      await Promise.all([loadOrders(), loadProducts(requestId)])
    }}>
      <main className="st-main">
        <section className="st-benefits" aria-label="Store features">
          <div><i aria-hidden="true">✦</i><span><b>Training essentials</b><small>Gear for every kind of session</small></span></div>
          <div><i aria-hidden="true">◇</i><span><b>Flexible checkout</b><small>Cash, UPI or card options</small></span></div>
          <div><i aria-hidden="true">↻</i><span><b>Order history</b><small>Keep track of past purchases</small></span></div>
          <div><i aria-hidden="true">♡</i><span><b>Personal picks</b><small>Recommendations based on your profile</small></span></div>
        </section>

        {cats.length > 0 && <section className="st-home-section st-category-section" id="categories">
          <div className="st-home-heading"><h2>Shop by <em>category</em></h2><button onClick={() => scrollToSection('all-products')}>View all categories <span>→</span></button></div>
          <div className="st-category-tiles">
            {cats.map((ct, i) => {
              const sample = categorySamples.find((p) => p.category === ct.id && imgSrc(p))
              return <button key={ct.id} className={`st-category-tile tile-${i % 6}${cat === ct.id ? ' on' : ''}`} onClick={() => { setCat(ct.id); scrollToSection('all-products') }} aria-pressed={cat === ct.id}>
                {sample && <img src={imgSrc(sample) ?? undefined} alt="" loading="lazy" />}
                <span className="st-category-scrim" />
                <span className="st-category-copy"><b>{ct.name}</b><small>Shop now <span>→</span></small></span>
              </button>
            })}
          </div>
        </section>}

        {arrivals.length > 0 && <section className="st-home-section" id="new-arrivals">
          <div className="st-home-heading"><h2>New <em>arrivals</em></h2><button onClick={() => scrollToSection('all-products')}>View all arrivals <span>→</span></button></div>
          <div className="st-grid st-home-products">
            {arrivals.map((p, i) => <ProductCard key={p.id} p={p} i={i} added={c.added === p.id} onAdd={add} />)}
          </div>
        </section>}

        {bestSellers.length > 0 && <section className="st-home-section st-best-section" id="top-selling">
          <div className="st-home-heading"><h2>Best <em>sellers</em></h2><button onClick={() => scrollToSection('all-products')}>View all best sellers <span>→</span></button></div>
          <div className="st-grid st-best-grid">
            {bestSellers.map((p, i) => <ProductCard key={p.id} p={p} i={i} rank={i + 1} added={c.added === p.id} onAdd={add} />)}
          </div>
        </section>}

        <section className="st-catalog" id="all-products" aria-label="Product catalog">
          <div className="st-catalog-intro">
            <div><span className="st-catalog-kicker">THE FULL COLLECTION</span><h2>Find your <em>next essential</em></h2>
              <p>Thoughtful gear for stronger sessions and better recovery.</p></div>
            <span className="st-catalog-total">{loading ? 'Refreshing collection' : `${shown.length} ${shown.length === 1 ? 'item' : 'items'}`}</span>
          </div>
          <aside className="st-filters">
            <h2>Filters</h2>
            <div className="st-filtergroup"><h3>Category</h3>
              <button className={!cat ? 'selected' : ''} onClick={() => setCat(null)}>All products <span>{products.length}</span></button>
              {cats.map((ct) => <button key={ct.id} className={cat === ct.id ? 'selected' : ''} onClick={() => setCat(ct.id)}>{ct.name}<span>{categorySamples.filter((p) => p.category === ct.id).length}</span></button>)}
            </div>
            <div className="st-filtergroup"><h3>Price</h3>
              {([['all', 'Any price'], ['under20', 'Under ₹500'], ['20to40', '₹500 to ₹2,000'], ['over40', 'Over ₹2,000']] as const).map(([id, label]) => <label key={id}><input type="radio" name="store-price" checked={priceBand === id} onChange={() => setPriceBand(id)} />{label}</label>)}
            </div>
            <label className="st-stockfilter"><span><b>In stock</b><small>Only show available items</small></span><input type="checkbox" checked={inStockOnly} onChange={(e) => setInStockOnly(e.target.checked)} /></label>
          </aside>
          <div className="st-catalog-products">
            {cats.length > 0 && <div className="st-quickcats" aria-label="Browse categories">
              <button className={!cat ? 'on' : ''} aria-pressed={!cat} onClick={() => setCat(null)}>Everything</button>
              {cats.map((ct) => <button key={ct.id} className={cat === ct.id ? 'on' : ''} aria-pressed={cat === ct.id} onClick={() => setCat(ct.id)}>{ct.name}</button>)}
            </div>}
            <div className="st-toolbar"><span className="st-count">{loading ? 'Loading products…' : <><b>{shown.length}</b> {shown.length === 1 ? 'product' : 'products'}</>}</span>
              <div className="st-tools">
                <div className="st-viewtoggle" role="group" aria-label="Product view">
                  <button type="button" aria-label="Grid view" aria-pressed={viewMode === 'grid'} className={viewMode === 'grid' ? 'on' : ''} onClick={() => setViewMode('grid')}><svg viewBox="0 0 20 20" aria-hidden="true"><rect x="2" y="2" width="6" height="6" rx="1"/><rect x="12" y="2" width="6" height="6" rx="1"/><rect x="2" y="12" width="6" height="6" rx="1"/><rect x="12" y="12" width="6" height="6" rx="1"/></svg></button>
                  <button type="button" aria-label="List view" aria-pressed={viewMode === 'list'} className={viewMode === 'list' ? 'on' : ''} onClick={() => setViewMode('list')}><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M7 4h11M7 10h11M7 16h11"/><circle cx="3" cy="4" r=".8"/><circle cx="3" cy="10" r=".8"/><circle cx="3" cy="16" r=".8"/></svg></button>
                </div>
                <label className="st-sort">Sort by
                  <select value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
                    <option value="featured">Featured</option><option value="low">Price: low to high</option>
                    <option value="high">Price: high to low</option><option value="name">Name</option>
                  </select>
                </label>
              </div>
            </div>
            {hasFilters && <div className="st-activefilters" aria-label="Active filters">
              {q.trim() && <button onClick={() => setQ('')}>Search: “{q.trim()}” <span>×</span></button>}
              {categoryLabel && <button onClick={() => setCat(null)}>{categoryLabel} <span>×</span></button>}
              {priceBand !== 'all' && <button onClick={() => setPriceBand('all')}>{priceBand === 'under20' ? 'Under ₹500' : priceBand === '20to40' ? '₹500–₹2,000' : 'Over ₹2,000'} <span>×</span></button>}
              {inStockOnly && <button onClick={() => setInStockOnly(false)}>In stock <span>×</span></button>}
              <button className="st-clearfilters" onClick={clearFilters}>Clear all</button>
            </div>}
            {loading ? <div className="st-loadingcards" aria-label="Loading products"><i/><i/><i/><i/></div> : <div className={`st-grid${viewMode === 'list' ? ' is-list' : ''}`}>
              {shown.map((p, i) => <ProductCard key={p.id} p={p} i={i} added={c.added === p.id} onAdd={add} />)}
            </div>}
            {!loading && !shown.length && <p className="st-empty">No products found. Try changing your filters.</p>}
          </div>
        </section>

        <section className="st-section">
          <div className="st-row"><h2>Recommended <em>for you</em></h2>
            <button className="st-btn alt" onClick={getRecs}>Get recommendations</button></div>
          {recs.length ? (
            <div className="st-recs">
              {recs.map((r) => (
                <div className="st-rec" key={r.id}>
                  <strong>{r.product.name}</strong> <span className="st-small">{money(r.product.price)}</span>
                  <p className="st-small">{r.reason}</p>
                  <button className="st-btn alt" disabled={r.product.stock < 1} onClick={() => add(r.product)}>Add to cart</button>
                </div>
              ))}
            </div>
          ) : <p className="st-empty">No recommendations yet.</p>}
        </section>

        <section className="st-section" id="orders">
          <h2>Your <em>orders</em></h2>
          {orders.length ? (
            <div className="st-scroll"><table>
              <thead><tr><th>Order</th><th>Date</th><th>Items</th><th>Billing</th><th>Status</th><th>Total</th><th></th></tr></thead>
              <tbody>{orders.map((o) => (
                <tr key={o.id}><td>#{o.id}</td><td>{fmtDate(o.created_at)}</td>
                  <td>{o.items.map((i) => `${i.product_name} × ${i.quantity}`).join(', ')}</td>
                  <td>{payLabel(o.payment_method)}</td>
                  <td><span className="st-chip">{o.status}</span></td><td>{money(o.total)}</td>
                  <td><Link to={`/store/bill/${o.id}`} className="st-billlink">View bill</Link></td></tr>
              ))}</tbody>
            </table></div>
          ) : <p className="st-empty">No orders yet.</p>}
        </section>
      </main>
    </StoreShell>
  )
}
