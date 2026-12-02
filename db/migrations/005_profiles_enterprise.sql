-- Enhancement E1: non-destructive profile fields and enable an existing priced plan.
-- Never edit already-applied migrations 001-004.
ALTER TABLE business_profiles
  ADD COLUMN industry VARCHAR(160) NULL,
  ADD COLUMN avatar_path VARCHAR(512) NULL;

-- The Enterprise plan was seeded in 004 with a quoted price and disabled flag.
-- Enabling the request form does not create payments or activate subscriptions.
UPDATE subscription_plans SET enabled = TRUE WHERE code = 'enterprise';
