-- Boletas de las compras (foto o PDF), con monto real y los ítems que cubren.
alter table photos drop constraint if exists photos_kind_check;
alter table photos add constraint photos_kind_check check (kind in ('gallery', 'cover', 'theme', 'receipt'));

create table if not exists receipts (
  id         text primary key,
  photo_id   text references photos (id) on delete set null,
  total      integer not null default 0,           -- monto pagado (CLP)
  store      text not null default '',
  date       date,
  note       text not null default '',
  item_ids   text[] not null default '{}',         -- ítems de purchases que cubre
  created_at timestamptz not null default now()
);
create index if not exists receipts_date_idx on receipts (date desc, created_at desc);
