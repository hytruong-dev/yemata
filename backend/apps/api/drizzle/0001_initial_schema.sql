-- =============================================================================
-- ZÔMATE Initial Schema — PostgreSQL 16 + PostGIS
-- Compliant with PRD & BA Specification v1.3 (Section 6.2 & ERD)
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. Users & "Thần Cồn" Profile
CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    phone VARCHAR(20) UNIQUE,
    email VARCHAR(255) UNIQUE,
    google_id VARCHAR(255) UNIQUE,
    display_name VARCHAR(80) NOT NULL,
    birth_date DATE NOT NULL,
    gender VARCHAR(20) CHECK (gender IN ('male', 'female', 'other')),
    job_title VARCHAR(100),
    avatar_url TEXT,
    photos JSONB DEFAULT '[]'::jsonb,
    drinking_capacity VARCHAR(50) NOT NULL DEFAULT 'moderate'
        CHECK (drinking_capacity IN ('light_taster', 'beginner', 'moderate', 'veteran')),
    fav_drinks TEXT[] DEFAULT '{}',
    fav_foods TEXT[] DEFAULT '{}',
    style_tags TEXT[] DEFAULT '{}',
    earned_badges JSONB DEFAULT '{}'::jsonb,
    is_kyc_verified BOOLEAN DEFAULT FALSE,
    kyc_selfie_url TEXT,
    kyc_gesture VARCHAR(50),
    gps_consent_at TIMESTAMPTZ,
    kyc_consent_at TIMESTAMPTZ,
    subscription_tier VARCHAR(20) DEFAULT 'free' CHECK (subscription_tier IN ('free', 'plus')),
    trust_score INT DEFAULT 85 CHECK (trust_score BETWEEN 0 AND 100),
    account_status VARCHAR(20) DEFAULT 'active'
        CHECK (account_status IN ('active', 'shadowbanned', 'banned')),
    shadowbanned_until TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_users_account_status ON users (account_status);

-- Refresh Tokens (JWT Rotation & Revocation)
CREATE TABLE IF NOT EXISTS refresh_tokens (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash VARCHAR(255) NOT NULL UNIQUE,
    expires_at TIMESTAMPTZ NOT NULL,
    revoked_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_refresh_tokens_user_id ON refresh_tokens (user_id);

-- 2. On-Demand "Lên Đèn" Live Sessions
CREATE TABLE IF NOT EXISTS live_sessions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    time_slot VARCHAR(30) NOT NULL CHECK (time_slot IN ('now', 'tonight', 'late_night')),
    vibe_category VARCHAR(50) NOT NULL
        CHECK (vibe_category IN ('craft_beer', 'seafood_street', 'cocktail_bar', 'soju_bbq', 'hotpot_spirits')),
    bill_policy VARCHAR(30) NOT NULL
        CHECK (bill_policy IN ('campuchia', 'host_round_1', 'looking_for_treat')),
    status_quote VARCHAR(160),
    exact_location GEOGRAPHY(POINT, 4326),
    fuzzed_location GEOGRAPHY(POINT, 4326) NOT NULL,
    district_name VARCHAR(100),
    search_radius_meters INT DEFAULT 3000 CHECK (search_radius_meters BETWEEN 1000 AND 15000),
    is_active BOOLEAN DEFAULT TRUE,
    expires_at TIMESTAMPTZ NOT NULL,
    gps_purged_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_live_sessions_exact_loc
    ON live_sessions USING GIST (exact_location) WHERE is_active = TRUE;
CREATE INDEX IF NOT EXISTS idx_live_sessions_active_exp
    ON live_sessions (is_active, expires_at);
CREATE INDEX IF NOT EXISTS idx_live_sessions_user_active
    ON live_sessions (user_id) WHERE is_active = TRUE;

-- 3. Swipes
CREATE TABLE IF NOT EXISTS swipes (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    swiper_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    target_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    session_id UUID REFERENCES live_sessions(id) ON DELETE SET NULL,
    action VARCHAR(20) NOT NULL CHECK (action IN ('pass', 'like', 'super_invite')),
    invite_note VARCHAR(120),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    CONSTRAINT uq_swipe_pair_session UNIQUE (swiper_id, target_id, session_id)
);

CREATE INDEX IF NOT EXISTS idx_swipes_swiper_created ON swipes (swiper_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_swipes_target_action ON swipes (target_id, action, created_at DESC);

-- 4. Verified Venues (PostGIS GiST + Blacklist Check)
CREATE TABLE IF NOT EXISTS venues (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(150) NOT NULL,
    address TEXT NOT NULL,
    district VARCHAR(100),
    vibe_category VARCHAR(50) NOT NULL
        CHECK (vibe_category IN ('craft_beer', 'seafood_street', 'cocktail_bar', 'soju_bbq', 'hotpot_spirits')),
    location GEOGRAPHY(POINT, 4326) NOT NULL,
    avg_price_vnd INT,
    rating NUMERIC(2,1) DEFAULT 4.5,
    open_hour SMALLINT DEFAULT 16,
    close_hour SMALLINT DEFAULT 2,
    is_partner BOOLEAN DEFAULT FALSE,
    partner_perk TEXT,
    is_blacklisted BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_venues_location
    ON venues USING GIST (location) WHERE is_blacklisted = FALSE;
CREATE INDEX IF NOT EXISTS idx_venues_vibe_partner
    ON venues (vibe_category, is_partner) WHERE is_blacklisted = FALSE;

-- 5. Matches & Meetup Lifecycle State Machine
CREATE TABLE IF NOT EXISTS matches (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_a_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    user_b_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    selected_venue_id UUID REFERENCES venues(id),
    scheduled_time TIMESTAMPTZ,
    meetup_status VARCHAR(25) DEFAULT 'proposed'
        CHECK (meetup_status IN (
            'proposed', 'confirmed', 'checked_in', 'completed',
            'reviewed', 'cancelled', 'no_show', 'penalized', 'expired'
        )),
    confirmed_by_a BOOLEAN DEFAULT FALSE,
    confirmed_by_b BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_matches_users ON matches (user_a_id, user_b_id);
CREATE INDEX IF NOT EXISTS idx_matches_status ON matches (meetup_status);

-- 6. Group / Party Tables
CREATE TABLE IF NOT EXISTS group_tables (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    host_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title VARCHAR(140) NOT NULL,
    venue_id UUID REFERENCES venues(id),
    venue_name_custom VARCHAR(150) NOT NULL,
    venue_address TEXT,
    table_number VARCHAR(30),
    vibe_category VARCHAR(50) NOT NULL DEFAULT 'seafood_street'
        CHECK (vibe_category IN ('craft_beer', 'seafood_street', 'cocktail_bar', 'soju_bbq', 'hotpot_spirits')),
    bill_policy VARCHAR(30) NOT NULL DEFAULT 'campuchia'
        CHECK (bill_policy IN ('campuchia', 'host_round_1', 'looking_for_treat')),
    location GEOGRAPHY(POINT, 4326) NOT NULL,
    fuzzed_location GEOGRAPHY(POINT, 4326) NOT NULL,
    current_members INT DEFAULT 2 CHECK (current_members >= 1),
    max_slots INT NOT NULL CHECK (max_slots BETWEEN 1 AND 8),
    filled_slots INT DEFAULT 0 CHECK (filled_slots >= 0),
    estimated_bill_vnd INT,
    description TEXT,
    status VARCHAR(20) DEFAULT 'open' CHECK (status IN ('open', 'full', 'closed')),
    expires_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_group_tables_location
    ON group_tables USING GIST (location) WHERE status = 'open';
CREATE INDEX IF NOT EXISTS idx_group_tables_status_exp
    ON group_tables (status, expires_at);

-- 7. Table Join Requests
CREATE TABLE IF NOT EXISTS table_requests (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    table_id UUID NOT NULL REFERENCES group_tables(id) ON DELETE CASCADE,
    applicant_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    note VARCHAR(140),
    status VARCHAR(20) DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    CONSTRAINT uq_table_applicant UNIQUE (table_id, applicant_id)
);

CREATE INDEX IF NOT EXISTS idx_table_requests_table ON table_requests (table_id, status);

-- 8. Chat Messages (1-1 Match or Group Table)
CREATE TABLE IF NOT EXISTS messages (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    match_id UUID REFERENCES matches(id) ON DELETE CASCADE,
    table_id UUID REFERENCES group_tables(id) ON DELETE CASCADE,
    sender_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    msg_type VARCHAR(20) DEFAULT 'text'
        CHECK (msg_type IN ('text', 'image', 'venue_proposal', 'bill_split', 'system')),
    content TEXT NOT NULL,
    metadata JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    CONSTRAINT chk_message_room_xor CHECK (
        (match_id IS NOT NULL AND table_id IS NULL) OR
        (match_id IS NULL AND table_id IS NOT NULL)
    )
);

CREATE INDEX IF NOT EXISTS idx_messages_match_created ON messages (match_id, created_at DESC) WHERE match_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_messages_table_created ON messages (table_id, created_at DESC) WHERE table_id IS NOT NULL;

-- 9. Double-Blind Reviews & Trust Score Feedback
CREATE TABLE IF NOT EXISTS reviews (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    match_id UUID NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
    reviewer_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    reviewee_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    did_meet BOOLEAN NOT NULL,
    positive_badges TEXT[] DEFAULT '{}',
    negative_flag VARCHAR(40),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    CONSTRAINT uq_review_per_match UNIQUE (match_id, reviewer_id)
);

CREATE INDEX IF NOT EXISTS idx_reviews_reviewee ON reviews (reviewee_id);

-- 10. User Blocks (FR-04 BR-04.1)
CREATE TABLE IF NOT EXISTS blocks (
    blocker_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    blocked_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    PRIMARY KEY (blocker_id, blocked_id)
);

-- 11. Safety Reports (ERD + FR-09 BR-09.3)
CREATE TABLE IF NOT EXISTS reports (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    reporter_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    reported_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    match_id UUID REFERENCES matches(id) ON DELETE SET NULL,
    venue_id UUID REFERENCES venues(id) ON DELETE SET NULL,
    reason VARCHAR(40) NOT NULL
        CHECK (reason IN ('no_show', 'forced_drinking', 'booking_bar_scam', 'harassment', 'fake_profile', 'other')),
    details TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_reports_reported_reason ON reports (reported_user_id, reason);

-- 12. Safety Check-ins & Share Trip Links (ERD + FR-09 BR-09.1)
CREATE TABLE IF NOT EXISTS safety_checkins (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    match_id UUID REFERENCES matches(id) ON DELETE CASCADE,
    table_id UUID REFERENCES group_tables(id) ON DELETE CASCADE,
    share_token VARCHAR(64) NOT NULL UNIQUE,
    venue_name VARCHAR(150) NOT NULL,
    venue_address TEXT,
    scheduled_time TIMESTAMPTZ,
    companion_snapshot JSONB NOT NULL,
    checked_in_at TIMESTAMPTZ,
    expires_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_safety_checkins_token ON safety_checkins (share_token);

