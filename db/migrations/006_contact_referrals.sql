-- E2: referral-based introductions. Additive only; preserve legacy subscriptions/payments.
-- Legacy accounts have no selected contact channel until they opt in themselves.
ALTER TABLE users
  ADD COLUMN phone VARCHAR(20) NULL,
  ADD COLUMN contact_preference ENUM('none','email','phone','both') NOT NULL DEFAULT 'none';

-- An old idea is not retroactively described as ownership-confirmed.
ALTER TABLE ideas
  ADD COLUMN ownership_confirmed BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE business_inquiries
  ADD COLUMN responded_at DATETIME(3) NULL,
  ADD COLUMN approved_email VARCHAR(254) NULL,
  ADD COLUMN approved_phone VARCHAR(20) NULL,
  ADD COLUMN introduction_fee_status ENUM('unbilled','invoiced','paid') NOT NULL DEFAULT 'unbilled',
  ADD INDEX ix_inquiries_business_idea (business_user_id, idea_id);
-- No fee amount or payment is fabricated. A separate verified billing flow is future scope.
