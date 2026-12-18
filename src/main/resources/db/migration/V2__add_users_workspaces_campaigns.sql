CREATE TABLE users (
    id BIGSERIAL PRIMARY KEY,
    email VARCHAR(255) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(32) NOT NULL DEFAULT 'USER',
    created_at TIMESTAMPTZ NOT NULL,
    CONSTRAINT uq_users_email UNIQUE (email)
);

CREATE TABLE workspaces (
    id BIGSERIAL PRIMARY KEY,
    name VARCHAR(120) NOT NULL,
    slug VARCHAR(120) NOT NULL,
    owner_id BIGINT NOT NULL REFERENCES users(id),
    created_at TIMESTAMPTZ NOT NULL,
    CONSTRAINT uq_workspaces_slug UNIQUE (slug)
);

CREATE INDEX idx_workspaces_owner_id ON workspaces (owner_id);

CREATE TABLE campaigns (
    id BIGSERIAL PRIMARY KEY,
    workspace_id BIGINT NOT NULL REFERENCES workspaces(id),
    name VARCHAR(120) NOT NULL,
    source VARCHAR(120),
    medium VARCHAR(120),
    created_at TIMESTAMPTZ NOT NULL,
    CONSTRAINT uq_campaigns_workspace_name UNIQUE (workspace_id, name)
);

CREATE INDEX idx_campaigns_workspace_id ON campaigns (workspace_id);

ALTER TABLE short_urls
    ADD COLUMN workspace_id BIGINT REFERENCES workspaces(id),
    ADD COLUMN campaign_id BIGINT REFERENCES campaigns(id),
    ADD COLUMN folder VARCHAR(120),
    ADD COLUMN title VARCHAR(255);

CREATE INDEX idx_short_urls_workspace_id ON short_urls (workspace_id);
CREATE INDEX idx_short_urls_campaign_id ON short_urls (campaign_id);
