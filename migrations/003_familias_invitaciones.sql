-- Los invitados ya no se autoregistran: el organizador crea familias con sus integrantes
-- y se generan invitaciones (por familia o individuales) con un link personal.
drop table if exists rsvp;

create table if not exists families (
  id         text primary key,
  name       text not null,
  mode       text not null default 'family' check (mode in ('family', 'individual')),
  phone      text not null default '',   -- contacto de la familia (WhatsApp)
  note       text not null default '',   -- nota interna del organizador
  created_at timestamptz not null default now()
);

create table if not exists guests (
  id           text primary key,
  family_id    text not null references families (id) on delete cascade,
  name         text not null,
  kind         text not null default 'adult' check (kind in ('adult', 'child')),
  age          int check (age between 0 and 120),
  phone        text not null default '',  -- para invitaciones individuales
  attending    boolean,                   -- null = sin respuesta
  responded_at timestamptz,
  position     int not null default 0,
  created_at   timestamptz not null default now()
);
create index if not exists guests_family_idx on guests (family_id, position);

create table if not exists invitations (
  id           text primary key,
  code         text not null unique,      -- va en el link: /i/<code>
  family_id    text not null references families (id) on delete cascade,
  guest_id     text references guests (id) on delete cascade,  -- null = invitación familiar
  note         text not null default '',  -- alergias / comentarios del invitado
  sent_at      timestamptz,
  opened_at    timestamptz,
  responded_at timestamptz,
  created_at   timestamptz not null default now()
);
create unique index if not exists invitations_family_uq on invitations (family_id) where guest_id is null;
create unique index if not exists invitations_guest_uq on invitations (guest_id) where guest_id is not null;
