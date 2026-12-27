CREATE TABLE stripe_test_coaches (
  owner_id TEXT PRIMARY KEY NOT NULL,
  account_id TEXT NOT NULL UNIQUE
);

CREATE TABLE stripe_test_payments (
  booking_id TEXT PRIMARY KEY NOT NULL,
  checkout_id TEXT UNIQUE,
  intent_id TEXT UNIQUE,
  cents INTEGER NOT NULL,
  state TEXT NOT NULL CHECK (state IN ('starting', 'open', 'paid', 'refunded', 'expired')),
  redirect TEXT NOT NULL DEFAULT ''
);
