-- =============================================================================
-- ZÔMATE Migration 0002 — Conversation Read Cursors (Unread Chat Count)
-- =============================================================================

CREATE TABLE IF NOT EXISTS conversation_reads (
    room_type VARCHAR(10) NOT NULL CHECK (room_type IN ('match', 'table')),
    room_id UUID NOT NULL,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    last_read_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (room_type, room_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_conversation_reads_user ON conversation_reads (user_id);

