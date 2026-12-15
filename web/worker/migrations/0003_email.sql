-- Email code sign-in (notes/ACCOUNTS_DESIGN.md, section 1). One address per
-- account, used only to send sign-in codes. Codes are kept only as a hash and
-- for 10 minutes.
ALTER TABLE users ADD COLUMN email TEXT;
CREATE UNIQUE INDEX users_email ON users(email) WHERE email IS NOT NULL;

CREATE TABLE email_codes (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL,          -- lower case
  hash TEXT NOT NULL,           -- SHA-256 of the id and the 6 digits
  user TEXT,                    -- set when adding an address to an account
  tries INTEGER NOT NULL,       -- wrong codes typed; 5 ends it
  expires INTEGER NOT NULL
);
