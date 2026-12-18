CREATE TABLE click_events (
    id BIGSERIAL PRIMARY KEY,
    short_url_id BIGINT NOT NULL REFERENCES short_urls(id),
    clicked_at TIMESTAMPTZ NOT NULL,
    referrer VARCHAR(512),
    device_type VARCHAR(32) NOT NULL DEFAULT 'Unknown',
    browser VARCHAR(64) NOT NULL DEFAULT 'Other',
    country VARCHAR(16) NOT NULL DEFAULT 'Unknown',
    request_id VARCHAR(64)
);

CREATE INDEX idx_click_events_short_url_clicked_at
    ON click_events (short_url_id, clicked_at DESC);
