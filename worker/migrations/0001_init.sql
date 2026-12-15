-- GAM-3 migrasi D1 awal (fondasi §5.1): users/identities/sessions/
-- saves provider-agnostik. pair_codes + rate_limits adalah delta
-- implementasi yang diperlukan fondasi §5.2 (pairing sekali pakai
-- TTL ±10 menit) dan §6.2 (rate limit aplikasi) — dicatat di
-- docs/plans/19-game-nusantara.md delta GAM-3.
-- Semua kredensial tersimpan sebagai hash HMAC+pepper; tidak ada
-- kode/token mentah di database. Waktu = epoch ms integer.

CREATE TABLE users (
  id TEXT PRIMARY KEY,
  created_at INTEGER NOT NULL
);

CREATE TABLE identities (
  provider TEXT NOT NULL,
  subject TEXT NOT NULL,
  user_id TEXT NOT NULL REFERENCES users(id),
  created_at INTEGER NOT NULL,
  PRIMARY KEY (provider, subject)
);
CREATE INDEX idx_identities_user ON identities(user_id);

CREATE TABLE sessions (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  last_seen_at INTEGER NOT NULL
);
CREATE INDEX idx_sessions_user ON sessions(user_id);
CREATE INDEX idx_sessions_expires ON sessions(expires_at);

CREATE TABLE pair_codes (
  code_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  used_at INTEGER
);
CREATE INDEX idx_pair_codes_user ON pair_codes(user_id);
CREATE INDEX idx_pair_codes_expires ON pair_codes(expires_at);

CREATE TABLE saves (
  user_id TEXT NOT NULL REFERENCES users(id),
  game_id TEXT NOT NULL,
  blob TEXT NOT NULL,
  blob_bytes INTEGER NOT NULL,
  save_version INTEGER NOT NULL,
  client_saved_at_ms INTEGER NOT NULL,
  server_version INTEGER NOT NULL,
  server_updated_at INTEGER NOT NULL,
  device_id TEXT NOT NULL,
  PRIMARY KEY (user_id, game_id)
);

CREATE TABLE rate_limits (
  key TEXT PRIMARY KEY,
  window_start INTEGER NOT NULL,
  count INTEGER NOT NULL
);
