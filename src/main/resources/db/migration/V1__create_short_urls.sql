CREATE TABLE short_urls (
    id BIGSERIAL PRIMARY KEY,

    short_code VARCHAR(32) NOT NULL,
    original_url VARCHAR(2048) NOT NULL,

    click_count BIGINT NOT NULL DEFAULT 0,
    active BOOLEAN NOT NULL DEFAULT TRUE,

    expires_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL,
    last_accessed_at TIMESTAMPTZ,

    version BIGINT NOT NULL DEFAULT 0,

    CONSTRAINT uq_short_urls_short_code UNIQUE (short_code),
    CONSTRAINT chk_short_urls_click_count_non_negative
        CHECK (click_count >= 0)
);

CREATE INDEX idx_short_urls_expires_at
    ON short_urls (expires_at)
    WHERE expires_at IS NOT NULL;