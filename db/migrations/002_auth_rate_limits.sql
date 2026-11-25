-- Bounded, per-email authentication throttling. Prune expired windows periodically.
CREATE TABLE auth_rate_limits (
  action ENUM('login','register') NOT NULL,
  key_hash BINARY(32) NOT NULL,
  attempts INT UNSIGNED NOT NULL DEFAULT 0,
  expires_at DATETIME(3) NOT NULL,
  PRIMARY KEY (action, key_hash),
  KEY ix_auth_rate_limits_expires (expires_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
