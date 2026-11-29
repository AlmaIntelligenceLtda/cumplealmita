-- Onboarding de invitados: rol (mamá/papá/otro), hijos, asistencia y token para editar su respuesta
alter table rsvp add column if not exists role       text        not null default '';
alter table rsvp add column if not exists phone      text        not null default '';
alter table rsvp add column if not exists attending  boolean     not null default true;
alter table rsvp add column if not exists children   jsonb       not null default '[]'::jsonb;
alter table rsvp add column if not exists token_hash text;
alter table rsvp add column if not exists updated_at timestamptz not null default now();
create index if not exists rsvp_created_idx on rsvp (created_at);

-- Imágenes de la temática (subidas por el organizador)
alter table photos drop constraint if exists photos_kind_check;
alter table photos add constraint photos_kind_check check (kind in ('gallery', 'cover', 'theme'));
