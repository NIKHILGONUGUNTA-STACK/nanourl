CREATE TABLE routing_rules (
    id BIGSERIAL PRIMARY KEY,
    short_url_id BIGINT NOT NULL REFERENCES short_urls(id) ON DELETE CASCADE,
    rule_type VARCHAR(32) NOT NULL,
    match_value VARCHAR(64) NOT NULL,
    target_url VARCHAR(2048) NOT NULL,
    priority INT NOT NULL DEFAULT 100,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX idx_routing_rules_short_url_priority
    ON routing_rules (short_url_id, active, priority ASC);
