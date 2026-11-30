-- Recordatorio de confirmación (por WhatsApp, días antes de la fiesta)
alter table invitations add column if not exists reminded_at timestamptz;
