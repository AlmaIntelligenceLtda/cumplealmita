-- Datos generales (fecha, lugar, portada...)
create table if not exists settings (
  key        text primary key,
  value      jsonb not null,
  updated_at timestamptz not null default now()
);

-- Fotos (galería y portada). La imagen va en base64 (JPEG comprimido en el navegador).
create table if not exists photos (
  id         text primary key,
  kind       text not null default 'gallery' check (kind in ('gallery', 'cover')),
  mime       text not null default 'image/jpeg',
  data       text not null,
  caption    text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists photos_kind_created_idx on photos (kind, created_at desc);

-- Libro de saludos
create table if not exists messages (
  id         text primary key,
  name       text not null,
  text       text not null,
  color      text not null default '#FFD60A',
  sticker    text not null default '🎈',
  created_at timestamptz not null default now()
);
create index if not exists messages_created_idx on messages (created_at desc);

-- Confirmación de asistencia
create table if not exists rsvp (
  id         text primary key,
  name       text not null,
  adults     int  not null default 0 check (adults between 0 and 50),
  kids       int  not null default 0 check (kids between 0 and 50),
  note       text not null default '',
  created_at timestamptz not null default now()
);
