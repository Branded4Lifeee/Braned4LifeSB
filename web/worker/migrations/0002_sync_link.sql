-- Sync carried by the account (notes/ACCOUNTS_DESIGN.md, section 4). For each
-- passkey, the sync code locked on the device with a secret only that passkey
-- can give (the WebAuthn PRF extension). The server cannot unlock it.
CREATE TABLE sync_wraps (
  passkey TEXT PRIMARY KEY REFERENCES passkeys(id) ON DELETE CASCADE,
  user TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  locked TEXT NOT NULL,         -- base64url: iv(12) | AES-GCM(code)
  code_check TEXT NOT NULL,     -- tells devices whether they hold the same code, not the code
  changed INTEGER NOT NULL
);
CREATE INDEX sync_wraps_user ON sync_wraps(user);
