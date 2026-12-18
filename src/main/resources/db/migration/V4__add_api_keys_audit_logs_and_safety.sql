CREATE TABLE api_keys (
    id BIGSERIAL PRIMARY KEY,
    workspace_id BIGINT NOT NULL REFERENCES workspaces(id),
    name VARCHAR(120) NOT NULL,
    key_prefix VARCHAR(24) NOT NULL,
    key_hash VARCHAR(64) NOT NULL,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    expires_at TIMESTAMPTZ,
    last_used_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL,
    CONSTRAINT uq_api_keys_key_hash UNIQUE (key_hash)
);

CREATE INDEX idx_api_keys_workspace_id ON api_keys (workspace_id);

CREATE TABLE audit_logs (
    id BIGSERIAL PRIMARY KEY,
    workspace_id BIGINT NOT NULL REFERENCES workspaces(id),
    actor_id BIGINT NOT NULL REFERENCES users(id),
    action VARCHAR(64) NOT NULL,
    resource_id VARCHAR(120),
    created_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX idx_audit_logs_workspace_created_at ON audit_logs (workspace_id, created_at DESC);

ALTER TABLE short_urls
    ADD COLUMN safety_status VARCHAR(32) NOT NULL DEFAULT 'SAFE';
