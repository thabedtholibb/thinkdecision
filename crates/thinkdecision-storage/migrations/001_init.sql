-- Think Decision Local-First SQLite Schema (1:1 parity with Supabase PostgreSQL)
PRAGMA foreign_keys = ON;
PRAGMA journal_mode = WAL;

CREATE TABLE IF NOT EXISTS methods (
    code TEXT PRIMARY KEY,
    label TEXT NOT NULL,
    description TEXT,
    family TEXT NOT NULL,
    structure_tier TEXT NOT NULL,
    judgment_shape TEXT,
    consistency_kind TEXT NOT NULL,
    result_shape TEXT NOT NULL,
    max_elements INTEGER NOT NULL DEFAULT 20,
    is_selectable INTEGER NOT NULL DEFAULT 1,
    derived_from TEXT REFERENCES methods(code),
    sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    institution TEXT,
    role TEXT NOT NULL DEFAULT 'creator' CHECK (role IN ('creator', 'expert', 'admin')),
    expertise TEXT,
    default_method TEXT DEFAULT 'AHP' REFERENCES methods(code),
    is_local_profile INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS cases (
    id TEXT PRIMARY KEY,
    creator_id TEXT NOT NULL REFERENCES users(id),
    name TEXT NOT NULL,
    description TEXT,
    objective TEXT,
    goal_name TEXT,
    method TEXT NOT NULL REFERENCES methods(code),
    status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'active', 'completed')),
    deadline TEXT,
    method_config TEXT NOT NULL DEFAULT '{}',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    published_at TEXT,
    deleted_at TEXT
);

CREATE TABLE IF NOT EXISTS criteria (
    id TEXT NOT NULL,
    case_id TEXT NOT NULL REFERENCES cases(id) ON DELETE CASCADE,
    parent_criteria_id TEXT,
    name TEXT NOT NULL,
    description TEXT,
    weight REAL,
    level INTEGER NOT NULL DEFAULT 1 CHECK (level >= 1),
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    deleted_at TEXT,
    PRIMARY KEY (case_id, id)
);

CREATE TABLE IF NOT EXISTS alternatives (
    id TEXT NOT NULL,
    case_id TEXT NOT NULL REFERENCES cases(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    deleted_at TEXT,
    PRIMARY KEY (case_id, id)
);

CREATE TABLE IF NOT EXISTS dependencies (
    case_id TEXT NOT NULL REFERENCES cases(id) ON DELETE CASCADE,
    from_criteria_id TEXT NOT NULL,
    to_criteria_id TEXT NOT NULL,
    dependency_type TEXT NOT NULL DEFAULT 'inner',
    created_at TEXT NOT NULL,
    PRIMARY KEY (case_id, from_criteria_id, to_criteria_id),
    CHECK (from_criteria_id <> to_criteria_id)
);

CREATE TABLE IF NOT EXISTS case_experts (
    case_id TEXT NOT NULL REFERENCES cases(id) ON DELETE CASCADE,
    expert_id TEXT NOT NULL REFERENCES users(id),
    weight REAL NOT NULL DEFAULT 1.0,
    status TEXT NOT NULL DEFAULT 'invited' CHECK (status IN ('invited', 'in_progress', 'completed', 'declined')),
    cr REAL,
    entry_mode TEXT NOT NULL DEFAULT 'self_submitted' CHECK (entry_mode IN ('self_submitted', 'facilitator_entered')),
    collection_method TEXT NOT NULL DEFAULT 'direct' CHECK (collection_method IN ('direct', 'interview', 'paper_form', 'fgd', 'excel_import')),
    facilitator_notes TEXT,
    invited_at TEXT NOT NULL,
    completed_at TEXT,
    updated_at TEXT NOT NULL,
    PRIMARY KEY (case_id, expert_id)
);

CREATE TABLE IF NOT EXISTS judgments (
    id TEXT PRIMARY KEY,
    case_id TEXT NOT NULL REFERENCES cases(id) ON DELETE CASCADE,
    expert_id TEXT NOT NULL REFERENCES users(id),
    level_id TEXT NOT NULL,
    level_label TEXT,
    matrix TEXT NOT NULL,
    matrix_order TEXT,
    notes TEXT,
    submitted INTEGER NOT NULL DEFAULT 0,
    saved_at TEXT NOT NULL,
    UNIQUE (case_id, expert_id, level_id)
);

CREATE TABLE IF NOT EXISTS consistency_ratios (
    id TEXT PRIMARY KEY,
    case_id TEXT NOT NULL REFERENCES cases(id) ON DELETE CASCADE,
    expert_id TEXT NOT NULL REFERENCES users(id),
    level_id TEXT NOT NULL,
    level_label TEXT NOT NULL,
    cr REAL NOT NULL,
    weights TEXT,
    calculated_at TEXT NOT NULL,
    UNIQUE (case_id, expert_id, level_id)
);

CREATE TABLE IF NOT EXISTS aggregated_results (
    id TEXT PRIMARY KEY,
    case_id TEXT NOT NULL REFERENCES cases(id) ON DELETE CASCADE,
    aggregation_method TEXT NOT NULL DEFAULT 'AIJ' CHECK (aggregation_method IN ('AIJ', 'AIP')),
    expert_count INTEGER NOT NULL,
    completed_expert_count INTEGER NOT NULL,
    criteria_weights TEXT NOT NULL,
    alternative_scores TEXT NOT NULL,
    recommendation TEXT,
    calculated_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS notifications (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id),
    type TEXT NOT NULL,
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    read INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS audit_logs (
    id TEXT PRIMARY KEY,
    user_id TEXT,
    action TEXT NOT NULL,
    resource_type TEXT NOT NULL,
    resource_id TEXT,
    description TEXT,
    changes TEXT,
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sync_state (
    case_id TEXT PRIMARY KEY REFERENCES cases(id) ON DELETE CASCADE,
    remote_case_id TEXT,
    collaboration_mode TEXT NOT NULL DEFAULT 'offline' CHECK (collaboration_mode IN ('offline', 'cloud', 'lan')),
    server_url TEXT,
    last_synced_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_cases_creator ON cases(creator_id);
CREATE INDEX IF NOT EXISTS idx_judgments_case_expert ON judgments(case_id, expert_id);
CREATE INDEX IF NOT EXISTS idx_case_experts_expert ON case_experts(expert_id);
