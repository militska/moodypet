CREATE TABLE IF NOT EXISTS mp_users (
    id CHAR(32) PRIMARY KEY,
    identity_hash CHAR(64) NOT NULL UNIQUE
) ENGINE=InnoDB DEFAULT CHARSET=ascii;

CREATE TABLE IF NOT EXISTS mp_pets (
    user_id CHAR(32) PRIMARY KEY,
    state_json MEDIUMTEXT CHARACTER SET utf8mb4 NOT NULL,
    version INT UNSIGNED NOT NULL DEFAULT 1,
    FOREIGN KEY (user_id) REFERENCES mp_users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=ascii;

CREATE TABLE IF NOT EXISTS mp_sessions (
    token_hash CHAR(64) PRIMARY KEY,
    user_id CHAR(32) NOT NULL,
    expires_at BIGINT NOT NULL,
    INDEX mp_sessions_expiry (expires_at),
    FOREIGN KEY (user_id) REFERENCES mp_users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=ascii;

CREATE TABLE IF NOT EXISTS mp_codes (
    challenge CHAR(32) PRIMARY KEY,
    identity_hash CHAR(64) NOT NULL UNIQUE,
    intent VARCHAR(8) NOT NULL,
    code_hash CHAR(64) NOT NULL,
    attempts INT NOT NULL,
    expires_at BIGINT NOT NULL,
    INDEX mp_codes_expiry (expires_at)
) ENGINE=InnoDB DEFAULT CHARSET=ascii;

CREATE TABLE IF NOT EXISTS mp_limits (
    bucket CHAR(64) PRIMARY KEY,
    hits INT NOT NULL,
    expires_at BIGINT NOT NULL,
    INDEX mp_limits_expiry (expires_at)
) ENGINE=InnoDB DEFAULT CHARSET=ascii;
