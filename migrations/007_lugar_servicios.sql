-- Lugar y servicios (inflables, payasos, animación…) en el panel de compras:
-- si se paga o es gratis, cuánto se abonó, costos extras y contacto del proveedor.
alter table purchases drop constraint if exists purchases_kind_check;
alter table purchases add constraint purchases_kind_check check (kind in ('product', 'recipe', 'service'));

alter table purchases add column if not exists free    boolean not null default false;      -- servicio/lugar sin costo
alter table purchases add column if not exists deposit integer not null default 0;          -- monto abonado (CLP)
alter table purchases add column if not exists extras  jsonb   not null default '[]'::jsonb; -- [{name, price, paid}]
alter table purchases add column if not exists contact text    not null default '';         -- teléfono, IG, dirección…
