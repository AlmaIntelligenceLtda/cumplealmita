import { useMemo, useRef, useState } from 'react';
import { api, useApi } from '../lib/api.jsx';
import { tally } from '../lib/guest.js';
import ReceiptsView from './Boletas.jsx';

/* ---------- Compras y presupuesto del cóctel ---------- */

export const CATS = [
  ['lugar', '🏰', 'Lugar', '#0ea5a4'],
  ['servicios', '🎪', 'Servicios y entretención', '#f59e0b'],
  ['torta', '🎂', 'Torta', '#ff5fa2'],
  ['salado', '🥪', 'Cóctel salado', '#ff9f1c'],
  ['dulce', '🧁', 'Cóctel dulce', '#a855f7'],
  ['bebidas', '🧃', 'Bebidas y jugos', '#1fb5ff'],
  ['decoracion', '🎈', 'Decoración', '#ef4444'],
  ['cotillon', '🎁', 'Cotillón y sorpresas', '#22c55e'],
  ['desechables', '🥤', 'Desechables', '#64748b'],
  ['otros', '📦', 'Otros', '#2b1d52'],
];
export const CAT = Object.fromEntries(CATS.map(([id, ico, label, color]) => [id, { ico, label, color }]));
const AUD = { all: 'todos', adults: 'adultos', kids: 'niños' };

export const clp = (n) => new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP', maximumFractionDigits: 0 }).format(Math.round(n || 0));
const qtyLabel = (q, u) => `${String(Math.round((q || 0) * 1000) / 1000).replace('.', ',')} ${u || ''}`.trim();
export const toNum = (v) => {
  const n = Number(String(v ?? '').replace(',', '.'));
  return Number.isFinite(n) ? n : 0;
};

/** Costo total, gastado y rendimiento de un ítem. */
export function costOf(it) {
  if (it.kind === 'service') {
    const ex = it.extras || [];
    const base = it.free ? 0 : toNum(it.unit_price);
    const extras = ex.reduce((a, x) => a + toNum(x.price), 0);
    const paidBase = it.free ? 0 : it.bought ? base : Math.min(base, toNum(it.deposit));
    const paidExtras = ex.filter((x) => x.paid || it.bought).reduce((a, x) => a + toNum(x.price), 0);
    return { total: base + extras, spent: paidBase + paidExtras, base, extras };
  }
  if (it.kind === 'recipe') {
    const ing = it.ingredients || [];
    const total = ing.reduce((a, x) => a + toNum(x.price), 0) + toNum(it.labor);
    const spent = ing.filter((x) => x.bought).reduce((a, x) => a + toNum(x.price), 0) + (it.bought ? toNum(it.labor) : 0);
    return { total, spent, ingredients: total - toNum(it.labor) };
  }
  const total = toNum(it.qty) * toNum(it.unit_price);
  return { total, spent: it.bought ? total : 0 };
}

/** Porciones que rinde el ítem (receta: "rinde"; producto: "rinde" o la cantidad). */
const yieldOf = (it) => (it.kind === 'service' ? 0 : it.yields ? Number(it.yields) : it.kind === 'product' ? toNum(it.qty) : 0);

function needOf(it, people) {
  if (!it.per_person) return null;
  const n = it.audience === 'adults' ? people.adults : it.audience === 'kids' ? people.kids : people.adults + people.kids;
  return Math.ceil(toNum(it.per_person) * n);
}

/* Lista base para un cóctel de cumpleaños infantil (precios en 0 para completar). */
const STARTER = [
  { name: 'Torta de cumpleaños', category: 'torta', kind: 'product', qty: 1, unit: 'un', yields: 30, per_person: 1 },
  { name: 'Velas y vela número 2', category: 'torta', kind: 'product', qty: 1, unit: 'set' },
  { name: 'Empanaditas de queso cóctel', category: 'salado', kind: 'product', qty: 50, unit: 'un', per_person: 2 },
  {
    name: 'Sándwiches de ave mayo (pan de cóctel)', category: 'salado', kind: 'recipe', yields: 60, per_person: 2, audience: 'all',
    ingredients: [
      { name: 'Pan de cóctel', qty: 60, unit: 'un' },
      { name: 'Pechuga de pollo', qty: 1, unit: 'kg' },
      { name: 'Mayonesa', qty: 1, unit: 'kg' },
      { name: 'Apio / lechuga', qty: 1, unit: 'un' },
    ],
  },
  {
    name: 'Brochetas caprese', category: 'salado', kind: 'recipe', yields: 40, per_person: 1, audience: 'adults',
    ingredients: [
      { name: 'Tomates cherry', qty: 0.5, unit: 'kg' },
      { name: 'Queso mozzarella / bocconcino', qty: 0.5, unit: 'kg' },
      { name: 'Albahaca', qty: 1, unit: 'atado' },
      { name: 'Palitos de brocheta', qty: 1, unit: 'paquete' },
    ],
  },
  { name: 'Papas fritas y snacks', category: 'salado', kind: 'product', qty: 4, unit: 'bolsa' },
  {
    name: 'Brochetas de fruta', category: 'dulce', kind: 'recipe', yields: 40, per_person: 1, audience: 'all',
    ingredients: [
      { name: 'Frutillas', qty: 1, unit: 'kg' },
      { name: 'Uvas', qty: 1, unit: 'kg' },
      { name: 'Melón', qty: 1, unit: 'un' },
      { name: 'Palitos de brocheta', qty: 1, unit: 'paquete' },
    ],
  },
  {
    name: 'Cupcakes Plim Plim', category: 'dulce', kind: 'recipe', yields: 24, per_person: 1, audience: 'kids',
    ingredients: [
      { name: 'Harina', qty: 1, unit: 'kg' },
      { name: 'Huevos', qty: 6, unit: 'un' },
      { name: 'Azúcar', qty: 1, unit: 'kg' },
      { name: 'Mantequilla', qty: 250, unit: 'g' },
      { name: 'Pirotines', qty: 1, unit: 'paquete' },
    ],
  },
  { name: 'Jugos', category: 'bebidas', kind: 'product', qty: 6, unit: 'L', per_person: 0.4, audience: 'all' },
  { name: 'Bebidas 3 L', category: 'bebidas', kind: 'product', qty: 4, unit: 'botella' },
  { name: 'Agua mineral', category: 'bebidas', kind: 'product', qty: 4, unit: 'botella' },
  { name: 'Globos de colores (bolsa de 50)', category: 'decoracion', kind: 'product', qty: 1, unit: 'bolsa' },
  { name: 'Bolsitas sorpresa', category: 'cotillon', kind: 'product', qty: 15, unit: 'un', per_person: 1, audience: 'kids' },
  { name: 'Vasos, platos y servilletas', category: 'desechables', kind: 'product', qty: 1, unit: 'set' },
];

export default function TabCompras() {
  const { data, setData, error } = useApi('purchases', { refreshMs: 0 });
  const fam = useApi('families', { refreshMs: 0 });
  const rec = useApi('receipts', { refreshMs: 0 });
  const receipts = rec.data?.receipts || [];
  const realSpent = receipts.reduce((a, x) => a + (x.total || 0), 0);
  const receiptOf = useMemo(() => {
    const m = {};
    for (const x of rec.data?.receipts || []) for (const id of x.item_ids || []) m[id] = x;
    return m;
  }, [rec.data]);
  const [editing, setEditing] = useState(null);
  const [view, setView] = useState('presupuesto');
  const [msg, setMsg] = useState('');
  const t = useRef();
  const flash = (m) => {
    setMsg(m);
    clearTimeout(t.current);
    t.current = setTimeout(() => setMsg(''), 3500);
  };

  const [basis, setBasisRaw] = useState(() => {
    try {
      return { mode: 'all', adults: 10, kids: 10, budget: 0, ...JSON.parse(localStorage.getItem('alma.compras') || '{}') };
    } catch {
      return { mode: 'all', adults: 10, kids: 10, budget: 0 };
    }
  });
  const setBasis = (patch) =>
    setBasisRaw((b) => {
      const n = { ...b, ...patch };
      localStorage.setItem('alma.compras', JSON.stringify(n));
      return n;
    });

  const items = data?.items || [];
  const guests = (fam.data?.families || []).flatMap((f) => f.guests);
  const tl = tally(guests);
  const people =
    basis.mode === 'confirmed'
      ? { adults: tl.yesAdults, kids: tl.yesKids }
      : basis.mode === 'manual'
        ? { adults: toNum(basis.adults), kids: toNum(basis.kids) }
        : { adults: tl.adults - (guests.filter((g) => g.kind !== 'child' && g.attending === false).length), kids: tl.kids - guests.filter((g) => g.kind === 'child' && g.attending === false).length };
  const heads = people.adults + people.kids;

  const sums = useMemo(() => {
    const byCat = {};
    let total = 0;
    let spent = 0;
    for (const it of items) {
      const c = costOf(it);
      total += c.total;
      spent += c.spent;
      byCat[it.category] = (byCat[it.category] || 0) + c.total;
    }
    return { total, spent, byCat };
  }, [items]);

  const run = async (p, ok) => {
    try {
      setData(await p);
      if (ok) flash(ok);
    } catch (e) {
      flash('❌ ' + e.message);
    }
  };
  const toggle = (id, bought, ingredient) => run(api('purchases', { method: 'PATCH', body: { id, bought, ingredient } }));
  const remove = (it) => confirm(`¿Eliminar "${it.name}"?`) && run(api(`purchases?id=${encodeURIComponent(it.id)}`, { method: 'DELETE' }), '🗑️ Eliminado');
  const loadStarter = () => run(api('purchases', { method: 'POST', body: { bulk: STARTER } }), '✨ Lista base cargada: completa los precios de cada ítem.');

  if (editing) {
    return (
      <ItemEditor
        initial={editing}
        people={people}
        onCancel={() => setEditing(null)}
        onSaved={(d) => { setData(d); setEditing(null); flash('✅ Guardado'); }}
      />
    );
  }

  const budget = toNum(basis.budget);

  return (
    <div>
      <div className="totals five">
        <div className="tot c4"><b className="money">{clp(sums.total)}</b><span>costo estimado</span></div>
        <div className="tot c2"><b className="money">{clp(sums.spent)}</b><span>comprado (estimado)</span></div>
        <div className="tot c0"><b className="money">{clp(sums.total - sums.spent)}</b><span>falta comprar / pagar</span></div>
        <div className="tot c1"><b className="money">{clp(realSpent)}</b><span>🧾 gastado real ({receipts.length} boletas)</span></div>
        <div className="tot c3"><b className="money">{heads ? clp(sums.total / heads) : '—'}</b><span>por persona ({heads})</span></div>
      </div>

      <div className="card compras-basis">
        <div className="row wrap center" style={{ marginTop: 0 }}>
          <b>👥 Calcular para:</b>
          {[['all', `Invitados (${tl.adults + tl.kids - tl.no})`], ['confirmed', `Confirmados (${tl.yes})`], ['manual', 'Número a mano']].map(([id, l]) => (
            <button key={id} className={`chip ${basis.mode === id ? 'on' : ''}`} style={{ '--c': '#2b1d52' }} onClick={() => setBasis({ mode: id })}>{l}</button>
          ))}
        </div>
        {basis.mode === 'manual' ? (
          <div className="row wrap center">
            <label className="inline-num">🧑 Adultos<input type="number" min="0" value={basis.adults} onChange={(e) => setBasis({ adults: e.target.value })} /></label>
            <label className="inline-num">🧒 Niños<input type="number" min="0" value={basis.kids} onChange={(e) => setBasis({ kids: e.target.value })} /></label>
          </div>
        ) : (
          <p className="muted small center">
            {people.adults} adultos y {people.kids} niños
            {basis.mode === 'all' ? ' (todos los invitados menos los que dijeron que no)' : ' (solo los que confirmaron)'}.
          </p>
        )}
        <div className="row wrap center">
          <label className="inline-num">💰 Presupuesto máximo<input type="number" min="0" step="1000" value={basis.budget || ''} placeholder="Opcional" onChange={(e) => setBasis({ budget: e.target.value })} /></label>
        </div>
        {budget > 0 && (
          <div className="progress">
            <div className={`progress-bar ${sums.total > budget ? 'over' : ''}`}><i style={{ width: `${Math.min(100, (sums.total / budget) * 100)}%` }} /></div>
            <b className={sums.total > budget ? 'warn' : ''}>
              {sums.total > budget ? `⚠️ Te pasas por ${clp(sums.total - budget)}` : `Quedan ${clp(budget - sums.total)} del presupuesto`}
            </b>
          </div>
        )}
      </div>

      {sums.total > 0 && (
        <div className="card">
          <h3 className="adm-h">📊 ¿En qué se va la plata?</h3>
          <div className="cat-bars">
            {CATS.filter(([id]) => sums.byCat[id]).sort((a, b) => sums.byCat[b[0]] - sums.byCat[a[0]]).map(([id, ico, label, color]) => (
              <div key={id} className="cat-bar">
                <span>{ico} {label}</span>
                <div><i style={{ width: `${(sums.byCat[id] / sums.total) * 100}%`, background: color }} /></div>
                <b>{clp(sums.byCat[id])}</b>
                <small className="muted">{Math.round((sums.byCat[id] / sums.total) * 100)}%</small>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="row wrap center">
        <button className="btn btn-green" onClick={() => setEditing({ kind: 'product' })}>➕ Producto</button>
        <button className="btn btn-purple" onClick={() => setEditing({ kind: 'recipe' })}>👩‍🍳 Receta casera</button>
        <button className="btn btn-blue" onClick={() => setEditing({ kind: 'service', category: 'lugar' })}>🏰 Lugar o servicio</button>
        {[['presupuesto', '📋 Presupuesto'], ['lista', '🛒 Lista de compras'], ['boletas', `🧾 Boletas (${receipts.length})`]].map(([id, l]) => (
          <button key={id} className={`chip ${view === id ? 'on' : ''}`} style={{ '--c': '#1fb5ff' }} onClick={() => setView(id)}>{l}</button>
        ))}
      </div>
      {msg && <p className={`flash-msg ${msg.startsWith('❌') ? 'bad' : ''}`}>{msg}</p>}

      {!data && <p className="muted center">{error || 'Cargando…'}</p>}
      {data && items.length === 0 && view !== 'boletas' && (
        <div className="empty-state">
          <div>🛒</div>
          <p>Aún no hay nada en la lista. Agrega la torta, los bocados del cóctel, las bebidas…<br />o parte con una lista base y solo completa los precios.</p>
          <button className="btn btn-yellow" onClick={loadStarter}>✨ Cargar lista base de cóctel</button>
        </div>
      )}

      {view === 'boletas' && <ReceiptsView rec={rec} items={items} onItemsChanged={setData} flash={flash} />}
      {items.length > 0 && view === 'presupuesto' && (
        <BudgetView items={items} people={people} receiptOf={receiptOf} onEdit={setEditing} onRemove={remove} onToggle={toggle} />
      )}
      {items.length > 0 && view === 'lista' && <ShoppingList items={items} onToggle={toggle} flash={flash} />}
    </div>
  );
}

/* ---------- Vista presupuesto (por categoría) ---------- */
function BudgetView({ items, people, receiptOf, onEdit, onRemove, onToggle }) {
  return (
    <div className="family-list">
      {CATS.map(([id, ico, label, color]) => {
        const list = items.filter((it) => it.category === id);
        if (!list.length) return null;
        const sub = list.reduce((a, it) => a + costOf(it).total, 0);
        return (
          <div key={id} className="family-card" style={{ borderTopColor: color }}>
            <div className="family-head">
              <h4>{ico} {label}</h4>
              <b className="money-sub">{clp(sub)}</b>
            </div>
            <div className="inv-rows">
              {list.map((it) => (
                <ItemRow key={it.id} it={it} people={people} receipt={receiptOf[it.id]} onEdit={() => onEdit(it)} onRemove={() => onRemove(it)} onToggle={onToggle} />
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function ItemRow(props) {
  return props.it.kind === 'service' ? <ServiceRow {...props} /> : <ProductRow {...props} />;
}

/** Estado de pago de un lugar / servicio. */
function payState(it) {
  const c = costOf(it);
  if (!c.total) return it.free ? { label: '🎁 Gratis', cls: 'green' } : { label: '💲 Sin precio', cls: '' };
  if (c.spent >= c.total) return { label: '✅ Pagado', cls: 'green' };
  if (c.spent > 0) return { label: `💵 Abonado ${clp(c.spent)} · falta ${clp(c.total - c.spent)}`, cls: 'blue' };
  return { label: '⏳ Sin abonar', cls: '' };
}

function ServiceRow({ it, receipt, onEdit, onRemove, onToggle }) {
  const c = costOf(it);
  const ex = it.extras || [];
  const st = payState(it);
  const done = c.total > 0 ? c.spent >= c.total : it.free || it.bought;
  return (
    <div className={`inv-row buy-row ${done ? 'done' : ''}`}>
      <div className="inv-row-info">
        <button className={`check ${it.bought ? 'on' : ''}`} title={it.bought ? 'Marcar como no pagado' : 'Marcar como pagado completo'} onClick={() => onToggle(it.id, !it.bought)}>
          {it.bought ? '✓' : ''}
        </button>
        <b>{it.name}</b>
        <span className="st-chip on blue">{it.category === 'lugar' ? '🏰 Lugar' : '🎪 Servicio'}</span>
        <span className={`st-chip on ${st.cls}`}>{st.label}</span>
        {!it.free && <span className="muted small">precio {clp(c.base)}{c.extras ? ` + extras ${clp(c.extras)}` : ''}</span>}
        {it.free && c.extras > 0 && <span className="muted small">🎁 gratis + extras {clp(c.extras)}</span>}
        {receipt && <span className="st-chip on green" title="Tiene boleta">🧾 {receipt.store || 'boleta'} {clp(receipt.total)}</span>}
        {it.store && <span className="muted small">📍 {it.store}</span>}
        {it.contact && <span className="muted small">📞 {it.contact}</span>}
        {it.note && <span className="small">📝 {it.note}</span>}
        {ex.length > 0 && (
          <div className="extra-list">
            {ex.map((x, i) => (
              <label key={i} className={`extra-line ${x.paid || it.bought ? 'done' : ''}`}>
                <input type="checkbox" checked={!!(x.paid || it.bought)} disabled={it.bought} onChange={() => onToggle(it.id, !x.paid, i)} />
                <span>➕ {x.name}</span>
                <b className="money-sub">{clp(x.price)}</b>
              </label>
            ))}
          </div>
        )}
      </div>
      <div className="inv-row-btns">
        <b className="money-sub">{clp(c.total)}</b>
        <button className="btn btn-small btn-ghost" onClick={onEdit}>✏️</button>
        <button className="btn btn-small btn-ghost danger" onClick={onRemove}>🗑️</button>
      </div>
    </div>
  );
}

function ProductRow({ it, people, receipt, onEdit, onRemove, onToggle }) {
  const c = costOf(it);
  const y = yieldOf(it);
  const need = needOf(it, people);
  const ing = it.ingredients || [];
  const boughtIng = ing.filter((x) => x.bought).length;

  return (
    <div className={`inv-row buy-row ${it.bought ? 'done' : ''}`}>
      <div className="inv-row-info">
        <button className={`check ${it.bought ? 'on' : ''}`} title={it.bought ? 'Marcar como pendiente' : 'Marcar como comprado'} onClick={() => onToggle(it.id, !it.bought)}>
          {it.bought ? '✓' : ''}
        </button>
        <b>{it.name}</b>
        <span className={`st-chip on ${it.kind === 'recipe' ? 'blue' : ''}`}>{it.kind === 'recipe' ? '👩‍🍳 Receta' : '🛒 Producto'}</span>
        <span className="muted small">
          {it.kind === 'recipe'
            ? `${ing.length} ingredientes (${clp(c.ingredients)})${toNum(it.labor) ? ` + elaboración ${clp(it.labor)}` : ''}${ing.length ? ` · ${boughtIng}/${ing.length} comprados` : ''}`
            : `${qtyLabel(it.qty, it.unit)} × ${clp(it.unit_price)}`}
        </span>
        {y > 0 && c.total > 0 && <span className="muted small">· rinde {y} → {clp(c.total / y)} c/u</span>}
        {need != null && (
          <span className={`st-chip on ${y >= need ? 'green' : ''}`}>
            {y >= need
              ? `✅ alcanza (${need} para ${AUD[it.audience]})`
              : y
                ? `⚠️ necesitas ${need}, rinde ${y}${it.kind === 'recipe' ? ` → haz ×${Math.ceil((need / y) * 10) / 10}` : ''}`
                : `⚠️ necesitas ${need}`}
          </span>
        )}
        {receipt && <span className="st-chip on green" title="Tiene boleta">🧾 {receipt.store || 'boleta'} {clp(receipt.total)}</span>}
        {it.store && <span className="muted small">🏪 {it.store}</span>}
        {it.note && <span className="small">📝 {it.note}</span>}
      </div>
      <div className="inv-row-btns">
        <b className="money-sub">{clp(c.total)}</b>
        <button className="btn btn-small btn-ghost" onClick={onEdit}>✏️</button>
        <button className="btn btn-small btn-ghost danger" onClick={onRemove}>🗑️</button>
      </div>
    </div>
  );
}

/* ---------- Lista de compras (checklist; junta ingredientes repetidos) ---------- */
function ShoppingList({ items, onToggle, flash }) {
  const [hideDone, setHideDone] = useState(false);
  const lines = useMemo(() => {
    const map = new Map();
    for (const it of items) {
      if (it.kind === 'service') continue; // el lugar y los servicios se pagan, no van a la lista del súper
      const entries =
        it.kind === 'recipe'
          ? (it.ingredients || []).map((x, i) => ({ name: x.name, qty: toNum(x.qty), unit: x.unit, price: toNum(x.price), bought: x.bought, ref: [it.id, i], for: it.name }))
          : [{ name: it.name, qty: toNum(it.qty), unit: it.unit, price: costOf(it).total, bought: it.bought, ref: [it.id, null], for: null }];
      for (const e of entries) {
        e.unit = normUnit(e.unit);
        const key = `${(it.store || '').toLowerCase()}|${e.name.trim().toLowerCase()}|${e.unit.toLowerCase()}`;
        const cur = map.get(key);
        if (cur) {
          cur.qty += e.qty;
          cur.price += e.price;
          cur.bought = cur.bought && e.bought;
          cur.refs.push(e.ref);
          if (e.for) cur.for.push(e.for);
        } else {
          map.set(key, { key, store: it.store || '', name: e.name, qty: e.qty, unit: e.unit, price: e.price, bought: e.bought, refs: [e.ref], for: e.for ? [e.for] : [] });
        }
      }
    }
    return [...map.values()];
  }, [items]);

  const stores = [...new Set(lines.map((l) => l.store))].sort((a, b) => (a ? (b ? a.localeCompare(b) : -1) : 1));
  const pending = lines.filter((l) => !l.bought);

  const toggle = async (l) => {
    for (const [id, ing] of l.refs) await onToggle(id, !l.bought, ing);
  };

  const copy = async () => {
    const txt =
      '🛒 *Compras cumple de Alma*\n' +
      stores
        .map((s) => {
          const ls = pending.filter((l) => l.store === s);
          return ls.length ? `\n*${s || 'Sin tienda'}*\n${ls.map((l) => `▫️ ${l.name} — ${qtyLabel(l.qty, l.unit)}${l.price ? ` (${clp(l.price)})` : ''}`).join('\n')}` : '';
        })
        .join('') +
      `\n\nTotal pendiente: ${clp(pending.reduce((a, l) => a + l.price, 0))}`;
    try {
      await navigator.clipboard.writeText(txt);
      flash('📋 Lista copiada. Pégala en WhatsApp o en tus notas.');
    } catch {
      flash('❌ No se pudo copiar');
    }
  };

  return (
    <div className="card">
      <div className="row wrap center" style={{ marginTop: 0 }}>
        <b>{lines.length - pending.length} de {lines.length} comprados</b>
        <button className={`chip ${hideDone ? 'on' : ''}`} style={{ '--c': '#22c55e' }} onClick={() => setHideDone(!hideDone)}>Ocultar comprados</button>
        <button className="btn btn-small btn-ghost" onClick={copy} disabled={!pending.length}>📋 Copiar lo que falta</button>
      </div>
      <div className="progress">
        <div className="progress-bar"><i style={{ width: `${lines.length ? ((lines.length - pending.length) / lines.length) * 100 : 0}%` }} /></div>
      </div>
      {stores.map((s) => {
        const ls = lines.filter((l) => l.store === s && (!hideDone || !l.bought));
        if (!ls.length) return null;
        return (
          <div key={s || '-'} className="shop-group">
            <h4>🏪 {s || 'Sin tienda asignada'}</h4>
            {ls.map((l) => (
              <label key={l.key} className={`shop-line ${l.bought ? 'done' : ''}`}>
                <input type="checkbox" checked={l.bought} onChange={() => toggle(l)} />
                <span className="shop-name">
                  {l.name} <b>{qtyLabel(l.qty, l.unit)}</b>
                  {l.for.length > 0 && <small className="muted"> · para {[...new Set(l.for)].join(', ')}</small>}
                </span>
                <span className="money-sub">{l.price ? clp(l.price) : '—'}</span>
              </label>
            ))}
          </div>
        );
      })}
      <p className="muted small center">Tip: asigna una tienda a cada ítem (Líder, Jumbo, feria, pastelería…) para que la lista salga ordenada por lugar.</p>
    </div>
  );
}

/* ---------- Unidades (gramaje) ---------- */
export const UNITS = [
  ['Peso', [['g', 'g (gramos)'], ['kg', 'kg (kilos)']]],
  ['Volumen', [['ml', 'ml (mililitros)'], ['cc', 'cc'], ['L', 'L (litros)']]],
  ['Unidades', [['un', 'unidad(es)'], ['docena', 'docena'], ['par', 'par']]],
  ['Envases', [['paquete', 'paquete'], ['bolsa', 'bolsa'], ['caja', 'caja'], ['botella', 'botella'], ['lata', 'lata'], ['frasco', 'frasco'], ['bandeja', 'bandeja'], ['malla', 'malla'], ['sobre', 'sobre']]],
  ['Cocina', [['taza', 'taza'], ['cda', 'cucharada'], ['cdta', 'cucharadita'], ['atado', 'atado'], ['diente', 'diente'], ['pizca', 'pizca']]],
  ['Fiesta', [['porción', 'porción'], ['set', 'set'], ['rollo', 'rollo']]],
];
const UNIT_SET = new Set(UNITS.flatMap(([, us]) => us.map(([v]) => v)));
const UNIT_ALIAS = {
  gr: 'g', grs: 'g', gramo: 'g', gramos: 'g', kilo: 'kg', kilos: 'kg', kgs: 'kg', lt: 'L', lts: 'L', l: 'L', litro: 'L', litros: 'L',
  ml: 'ml', cc: 'cc', u: 'un', und: 'un', unid: 'un', unidad: 'un', unidades: 'un', paq: 'paquete', pqte: 'paquete', torta: 'un',
};
/** Pasa variantes escritas a mano (gr, litro, paq…) a la unidad de la lista. */
export const normUnit = (u) => {
  const t = String(u || '').trim();
  return UNIT_ALIAS[t.toLowerCase()] || t;
};

function UnitSelect({ value, onChange, fallback = 'un' }) {
  const v = normUnit(value);
  const [otherPicked, setCustom] = useState(false);
  // Con valor: es "otra" si no está en la lista. Vacío: solo si eligieron "Otra…" y aún no escriben.
  const custom = v ? !UNIT_SET.has(v) : otherPicked;
  return (
    <span className="unit-pick">
      <select
        value={custom ? '__otra' : v || fallback}
        onChange={(e) => {
          if (e.target.value === '__otra') {
            setCustom(true);
            onChange('');
          } else {
            setCustom(false);
            onChange(e.target.value);
          }
        }}
      >
        {UNITS.map(([group, us]) => (
          <optgroup key={group} label={group}>
            {us.map(([val, label]) => <option key={val} value={val}>{label}</option>)}
          </optgroup>
        ))}
        <option value="__otra">✏️ Otra…</option>
      </select>
      {custom && <input autoFocus maxLength={20} value={value} placeholder="Escribe la unidad" onChange={(e) => onChange(e.target.value)} />}
    </span>
  );
}

/* ---------- Editor de producto / receta ---------- */
const emptyIng = () => ({ name: '', qty: '', unit: 'un', price: '', bought: false });

function ItemEditor({ initial, people, onSaved, onCancel }) {
  const isNew = !initial.id;
  const [f, setF] = useState(() => ({
    free: false, deposit: '', extras: [], contact: '',
    name: '', category: initial.kind === 'recipe' ? 'salado' : initial.kind === 'service' ? 'lugar' : 'torta', kind: 'product', qty: 1, unit: 'un', unit_price: '',
    ingredients: [emptyIng(), emptyIng(), emptyIng()], labor: '', yields: '', per_person: '', audience: 'all', store: '', note: '', bought: false,
    ...initial,
    ...(initial.id
      ? {
          unit: normUnit(initial.unit) || 'un',
          yields: initial.yields ?? '',
          per_person: initial.per_person ?? '',
          deposit: initial.deposit || '',
          extras: initial.extras || [],
          ingredients: initial.ingredients?.length ? initial.ingredients.map((x) => ({ ...x, unit: normUnit(x.unit) || 'un' })) : [emptyIng()],
        }
      : {}),
  }));
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState('');
  const set = (patch) => setF((x) => ({ ...x, ...patch }));
  const setIng = (i, patch) => set({ ingredients: f.ingredients.map((x, j) => (j === i ? { ...x, ...patch } : x)) });

  const draft = { ...f, ingredients: f.ingredients.filter((x) => x.name.trim()), extras: f.extras.filter((x) => x.name.trim()) };
  const c = costOf(draft);
  const y = yieldOf(draft);
  const need = needOf({ ...draft, per_person: toNum(f.per_person) || null }, people);
  const isRecipe = f.kind === 'recipe';
  const isService = f.kind === 'service';

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    setErr('');
    try {
      onSaved(await api('purchases', { method: isNew ? 'POST' : 'PUT', body: draft }));
    } catch (er) {
      setErr(er.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form className="card form family-editor" onSubmit={save}>
      <h3 className="adm-h">{isNew ? (isService ? '🏰 Nuevo lugar o servicio' : isRecipe ? '👩‍🍳 Nueva receta casera' : '🛒 Nuevo producto') : `✏️ ${initial.name}`}</h3>

      <div className="mode-pick three">
        <button type="button" className={f.kind === 'product' ? 'on' : ''} onClick={() => set({ kind: 'product' })}>
          <span>🛒</span><b>Producto</b><small>Se compra listo: cantidad × precio</small>
        </button>
        <button type="button" className={isRecipe ? 'on' : ''} onClick={() => set({ kind: 'recipe', ingredients: f.ingredients.length ? f.ingredients : [emptyIng()] })}>
          <span>👩‍🍳</span><b>Receta casera</b><small>Ingredientes + costo de elaboración</small>
        </button>
        <button type="button" className={isService ? 'on' : ''} onClick={() => set({ kind: 'service', category: ['lugar', 'servicios'].includes(f.category) ? f.category : 'lugar' })}>
          <span>🏰</span><b>Lugar o servicio</b><small>Salón, inflables, payasos… con abonos y extras</small>
        </button>
      </div>

      <label>Nombre<input autoFocus maxLength={100} value={f.name} onChange={(e) => set({ name: e.target.value })} placeholder={isService ? 'Ej: Salón de eventos / Juegos inflables' : isRecipe ? 'Ej: Sándwiches de ave mayo' : 'Ej: Torta de Plim Plim 30 personas'} /></label>

      {isService && (
        <div className="cat-pick">
          {SERVICE_PRESETS.map(([cat, name]) => (
            <button type="button" key={name} className={`chip ${f.name === name ? 'on' : ''}`} style={{ '--c': CAT[cat].color }} onClick={() => set({ name, category: cat })}>
              {CAT[cat].ico} {name}
            </button>
          ))}
        </div>
      )}

      <div className="cat-pick">
        {CATS.map(([id, ico, label, color]) => (
          <button type="button" key={id} className={`chip ${f.category === id ? 'on' : ''}`} style={{ '--c': color }} onClick={() => set({ category: id })}>{ico} {label}</button>
        ))}
      </div>

      {isService ? (
        <ServiceFields f={f} set={set} />
      ) : !isRecipe ? (
        <div className="form-grid">
          <label>Cantidad<input inputMode="decimal" value={f.qty} onChange={(e) => set({ qty: e.target.value })} /></label>
          <label>Unidad<UnitSelect value={f.unit} onChange={(unit) => set({ unit })} /></label>
          <label>Precio unitario ($)<input inputMode="numeric" value={f.unit_price} onChange={(e) => set({ unit_price: e.target.value.replace(/\D/g, '') })} placeholder="0" /></label>
          <label>Rinde (porciones, opcional)<input inputMode="numeric" value={f.yields} onChange={(e) => set({ yields: e.target.value.replace(/\D/g, '') })} placeholder={`= cantidad (${toNum(f.qty)})`} /></label>
        </div>
      ) : (
        <>
          <h4 className="members-title">Ingredientes</h4>
          <p className="muted small">Pon lo que vas a comprar y cuánto pagas en total por cada uno.</p>
          <div className="ing-rows">
            <div className="ing-row head"><span>Ingrediente</span><span>Cant.</span><span>Unidad</span><span>Precio $</span><span /></div>
            {f.ingredients.map((x, i) => (
              <div key={i} className="ing-row">
                <input maxLength={80} value={x.name} placeholder="Ej: Pan de cóctel" onChange={(e) => setIng(i, { name: e.target.value })} />
                <input inputMode="decimal" value={x.qty} placeholder="1" onChange={(e) => setIng(i, { qty: e.target.value })} />
                <UnitSelect value={x.unit} onChange={(unit) => setIng(i, { unit })} />
                <input inputMode="numeric" value={x.price} placeholder="0" onChange={(e) => setIng(i, { price: e.target.value.replace(/\D/g, '') })} />
                <button type="button" className="kid-del" onClick={() => set({ ingredients: f.ingredients.filter((_, j) => j !== i) })} aria-label="Quitar">✕</button>
              </div>
            ))}
          </div>
          <div className="row center"><button type="button" className="btn btn-small btn-blue" onClick={() => set({ ingredients: [...f.ingredients, emptyIng()] })}>➕ Ingrediente</button></div>
          <div className="form-grid">
            <label>Costo de elaboración ($)<input inputMode="numeric" value={f.labor} onChange={(e) => set({ labor: e.target.value.replace(/\D/g, '') })} placeholder="Gas, mano de obra, envases…" /></label>
            <label>Rinde (porciones / unidades)<input inputMode="numeric" value={f.yields} onChange={(e) => set({ yields: e.target.value.replace(/\D/g, '') })} placeholder="Ej: 60" /></label>
          </div>
        </>
      )}

      {isService ? (
        <div className="form-grid">
          <label>{f.category === 'lugar' ? 'Dirección / nombre del lugar' : 'Proveedor / empresa'}<input maxLength={80} value={f.store} onChange={(e) => set({ store: e.target.value })} placeholder={f.category === 'lugar' ? 'Ej: Salón Los Aromos, Av. …' : 'Ej: Inflables Felices'} /></label>
          <label>Contacto<input maxLength={200} value={f.contact} onChange={(e) => set({ contact: e.target.value })} placeholder="Teléfono, Instagram, correo…" /></label>
          <label>Nota<input maxLength={400} value={f.note} onChange={(e) => set({ note: e.target.value })} placeholder="Ej: llegan 1 h antes, de 16 a 19 h" /></label>
        </div>
      ) : (
      <div className="form-grid">
        <label>Porciones por persona (opcional)<input inputMode="decimal" value={f.per_person} onChange={(e) => set({ per_person: e.target.value })} placeholder="Ej: 3 bocados" /></label>
        <label>
          Para
          <select value={f.audience} onChange={(e) => set({ audience: e.target.value })}>
            <option value="all">Todos</option>
            <option value="adults">Solo adultos</option>
            <option value="kids">Solo niños</option>
          </select>
        </label>
        <label>Dónde comprar<input maxLength={80} value={f.store} onChange={(e) => set({ store: e.target.value })} placeholder="Líder, feria, pastelería…" /></label>
        <label>Nota<input maxLength={400} value={f.note} onChange={(e) => set({ note: e.target.value })} placeholder="Ej: encargar con 1 semana" /></label>
      </div>
      )}

      <div className="cost-box">
        <div><span>Costo total</span><b>{clp(c.total)}</b></div>
        {isService && (
          <>
            {!f.free && <div><span>Precio + extras</span><b>{clp(c.base)} + {clp(c.extras)}</b></div>}
            <div><span>Pagado / abonado</span><b>{clp(c.spent)}</b></div>
            <div><span>Falta pagar</span><b className={c.total - c.spent > 0 ? 'warn' : ''}>{clp(c.total - c.spent)}</b></div>
          </>
        )}
        {isRecipe && <div><span>Ingredientes + elaboración</span><b>{clp(c.ingredients)} + {clp(f.labor)}</b></div>}
        {y > 0 && <div><span>Costo por porción ({y})</span><b>{clp(c.total / y)}</b></div>}
        {need != null && (
          <div><span>Se necesitan ({AUD[f.audience]})</span><b className={y >= need ? '' : 'warn'}>{need} {y ? (y >= need ? '✅' : `⚠️ rinde ${y}`) : ''}</b></div>
        )}
      </div>

      {err && <p className="err center">{err}</p>}
      <div className="row center">
        <button className="btn btn-green" disabled={saving}>{saving ? 'Guardando…' : '💾 Guardar'}</button>
        <button type="button" className="btn btn-ghost" onClick={onCancel}>Cancelar</button>
      </div>
    </form>
  );
}

/* ---------- Lugar / servicio: ¿vale plata?, abono y costos extras ---------- */
const SERVICE_PRESETS = [
  ['lugar', 'Salón de eventos'],
  ['lugar', 'Quincho / casa'],
  ['lugar', 'Plaza o parque'],
  ['servicios', 'Juegos inflables'],
  ['servicios', 'Payaso / animador'],
  ['servicios', 'Show de magia'],
  ['servicios', 'Pintacaritas'],
  ['servicios', 'Show de personajes'],
  ['servicios', 'Fotógrafo'],
  ['servicios', 'Música / DJ'],
  ['servicios', 'Banquetería'],
];

const emptyExtra = () => ({ name: '', price: '', paid: false });

function ServiceFields({ f, set }) {
  const base = toNum(f.unit_price);
  const [depositMode, setDepositMode] = useState(() => toNum(f.deposit) > 0);
  const pay = f.bought ? 'paid' : depositMode ? 'deposit' : 'none';
  const setExtra = (i, patch) => set({ extras: f.extras.map((x, j) => (j === i ? { ...x, ...patch } : x)) });
  const isPlace = f.category === 'lugar';

  return (
    <>
      <h4 className="members-title">💲 ¿Vale plata?</h4>
      <div className="row wrap center" style={{ marginTop: 0 }}>
        <button type="button" className={`chip ${!f.free ? 'on' : ''}`} style={{ '--c': '#ff9f1c' }} onClick={() => set({ free: false })}>💰 Sí, se paga</button>
        <button type="button" className={`chip ${f.free ? 'on' : ''}`} style={{ '--c': '#22c55e' }} onClick={() => { setDepositMode(false); set({ free: true, deposit: '', unit_price: '' }); }}>
          🎁 Gratis {isPlace ? '(casa, plaza, prestado…)' : '(regalo, favor…)'}
        </button>
      </div>

      {!f.free && (
        <>
          <div className="form-grid">
            <label>Precio total ($)<input inputMode="numeric" value={f.unit_price} onChange={(e) => set({ unit_price: e.target.value.replace(/\D/g, '') })} placeholder="0" /></label>
          </div>
          <h4 className="members-title">💵 ¿Se abonó?</h4>
          <div className="row wrap center" style={{ marginTop: 0 }}>
            <button type="button" className={`chip ${pay === 'none' ? 'on' : ''}`} style={{ '--c': '#64748b' }} onClick={() => { setDepositMode(false); set({ bought: false, deposit: '' }); }}>⏳ Sin abonar</button>
            <button type="button" className={`chip ${pay === 'deposit' ? 'on' : ''}`} style={{ '--c': '#1fb5ff' }} onClick={() => { setDepositMode(true); set({ bought: false }); }}>💵 Abonado</button>
            <button type="button" className={`chip ${pay === 'paid' ? 'on' : ''}`} style={{ '--c': '#22c55e' }} onClick={() => set({ bought: true })}>✅ Pagado completo</button>
          </div>
          {pay === 'deposit' && (
            <div className="form-grid">
              <label>
                Monto abonado ($)
                <input inputMode="numeric" value={f.deposit} onChange={(e) => set({ deposit: e.target.value.replace(/\D/g, '') })} placeholder="Ej: reserva del 50%" />
              </label>
              <p className={`small ${toNum(f.deposit) > base ? 'warn' : 'muted'}`} style={{ alignSelf: 'end' }}>
                {base > 0 && toNum(f.deposit) > base ? '⚠️ El abono es mayor que el precio' : base > 0 ? `Falta pagar ${clp(Math.max(0, base - toNum(f.deposit)))} del precio` : ''}
              </p>
            </div>
          )}
        </>
      )}

      <h4 className="members-title">➕ Costos extras</h4>
      <p className="muted small">
        {isPlace ? 'Garantía, aseo, hora extra, arriendo de mesas y sillas, luz…' : 'Traslado, hora adicional, monitores extra, permisos…'} Marca los que ya pagaste.
      </p>
      <div className="ing-rows">
        {f.extras.map((x, i) => (
          <div key={i} className="ing-row extra-row">
            <input maxLength={80} value={x.name} placeholder={isPlace ? 'Ej: Garantía' : 'Ej: Traslado'} onChange={(e) => setExtra(i, { name: e.target.value })} />
            <input inputMode="numeric" value={x.price} placeholder="$ 0" onChange={(e) => setExtra(i, { price: e.target.value.replace(/\D/g, '') })} />
            <label className="rc-mark"><input type="checkbox" checked={!!x.paid} onChange={(e) => setExtra(i, { paid: e.target.checked })} /> pagado</label>
            <button type="button" className="kid-del" onClick={() => set({ extras: f.extras.filter((_, j) => j !== i) })} aria-label="Quitar">✕</button>
          </div>
        ))}
      </div>
      <div className="row center"><button type="button" className="btn btn-small btn-blue" onClick={() => set({ extras: [...f.extras, emptyExtra()] })}>➕ Costo extra</button></div>
    </>
  );
}
