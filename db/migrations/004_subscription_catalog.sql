-- Phase 6 snapshot of plan terms at request time, plus initial proposed/demo catalog.
-- This migration is applied once by scripts/migrate.mjs; never change it after applying.
-- The columns make future payment verification compare against the original quote,
-- rather than a plan price that may be edited later.
ALTER TABLE subscriptions
  ADD COLUMN quoted_amount DECIMAL(18,2) NULL,
  ADD COLUMN quoted_currency CHAR(3) NULL,
  ADD COLUMN quoted_duration_days SMALLINT UNSIGNED NULL,
  ADD CONSTRAINT ck_subscription_quote CHECK (
    (quoted_amount IS NULL AND quoted_currency IS NULL) OR
    (quoted_amount >= 0 AND quoted_currency IS NOT NULL)
  );

-- Proposed/demo IRR amounts; a real payment gateway is NOT enabled.
-- INSERT IGNORE preserves preexisting plan configuration.
-- Free access is implicit and does not create fake subscriptions or payments.
INSERT IGNORE INTO subscription_plans (code, title, amount, currency, duration_days, enabled)
VALUES
  ('free', 'رایگان', 0.00, 'IRR', NULL, TRUE),
  ('trial-pro', 'آزمایشی حرفه‌ای', 0.00, 'IRR', 14, TRUE),
  ('pro', 'حرفه‌ای', 4900000.00, 'IRR', 30, TRUE),
  ('enterprise', 'سازمانی', 14900000.00, 'IRR', 30, FALSE);
