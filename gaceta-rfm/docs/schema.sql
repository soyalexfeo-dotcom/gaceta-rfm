-- Esquema PostgreSQL equivalente al modelo actual (db.json). Ejecutar: psql "$DATABASE_URL" -f docs/schema.sql
CREATE TABLE IF NOT EXISTS settings (key text PRIMARY KEY, value text NOT NULL);            -- key='mode': normal | premod | frozen
CREATE TABLE IF NOT EXISTS users (
  id text PRIMARY KEY, email text UNIQUE NOT NULL, alias text NOT NULL, pass_hash text NOT NULL,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','suspended')),
  guardian_declared boolean NOT NULL DEFAULT false, terms_version text, terms_accepted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS news (
  id text PRIMARY KEY, sub text NOT NULL, title text NOT NULL, summary text NOT NULL, body text NOT NULL,
  image text, caption text, author text NOT NULL, created_at timestamptz NOT NULL);
CREATE TABLE IF NOT EXISTS news_reactions (
  news_id text REFERENCES news(id) ON DELETE CASCADE, user_id text NOT NULL,
  reaction text NOT NULL CHECK (reaction IN ('Informativo','Relevante','Requiere Atención')), PRIMARY KEY (news_id, user_id));
CREATE TABLE IF NOT EXISTS threads (
  id text PRIMARY KEY, sub text NOT NULL, title text NOT NULL, body text NOT NULL, status text NOT NULL,
  author_id text, author_alias text NOT NULL, author_email text, approved boolean NOT NULL DEFAULT true,
  poll jsonb, resolution jsonb, created_at timestamptz NOT NULL);
CREATE TABLE IF NOT EXISTS replies (
  id text PRIMARY KEY, thread_id text NOT NULL REFERENCES threads(id) ON DELETE CASCADE, parent_id text,
  quote text, body text NOT NULL, author_id text, author_alias text NOT NULL, author_email text,
  approved boolean NOT NULL DEFAULT true, created_at timestamptz NOT NULL);
CREATE TABLE IF NOT EXISTS votes (target_id text NOT NULL, user_id text NOT NULL, PRIMARY KEY (target_id, user_id));
CREATE TABLE IF NOT EXISTS reports (
  id text PRIMARY KEY, thread_id text NOT NULL, reply_id text, reason text NOT NULL, detail text, snapshot text,
  reporter_id text NOT NULL, status text NOT NULL DEFAULT 'Recibido' CHECK (status IN ('Recibido','En Revisión','Resuelto','Desestimado')),
  note text, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz);
CREATE INDEX IF NOT EXISTS idx_threads_sub ON threads(sub); CREATE INDEX IF NOT EXISTS idx_replies_thread ON replies(thread_id);
-- La auditoría (audit.log, cadena de hashes) debe conservarse como archivo de solo anexado o en una tabla sin UPDATE/DELETE.
