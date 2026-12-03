-- Imagen de "lamentamos que no puedas venir" y registro de su envío.
alter table photos drop constraint if exists photos_kind_check;
alter table photos add constraint photos_kind_check check (kind in ('gallery', 'cover', 'theme', 'receipt', 'regret'));

alter table invitations add column if not exists regret_sent_at timestamptz;
