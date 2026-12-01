-- Panel de compras / presupuesto del cóctel: productos comprados listos o recetas caseras
-- (con sus ingredientes y costo de elaboración).
create table if not exists purchases (
  id          text primary key,
  name        text not null,
  category    text not null default 'otros',
  kind        text not null default 'product' check (kind in ('product', 'recipe')),
  qty         double precision not null default 1,  -- producto: cantidad a comprar
  unit        text not null default 'un',
  unit_price  integer not null default 0,           -- producto: precio unitario (CLP)
  ingredients jsonb not null default '[]'::jsonb,   -- receta: [{name, qty, unit, price, bought}]
  labor       integer not null default 0,           -- receta: costo de elaboración (gas, mano de obra, envases…)
  yields      integer,                              -- porciones / unidades que rinde
  per_person  double precision,                     -- porciones por persona que se calculan
  audience    text not null default 'all' check (audience in ('all', 'adults', 'kids')),
  store       text not null default '',
  note        text not null default '',
  bought      boolean not null default false,
  position    integer not null default 0,
  created_at  timestamptz not null default now()
);
create index if not exists purchases_pos_idx on purchases (position, created_at);
