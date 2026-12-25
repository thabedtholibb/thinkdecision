use std::collections::HashMap;
use std::path::Path;

use chrono::Utc;
use rusqlite::{params, Connection, OptionalExtension};
use serde_json::{json, Value};
use thinkdecision_core::{
    ahp::{aggregate_aip, calculate_cr, MatrixCell},
    ism::{compute_result as compute_ism, IsmSubmission, LEVEL_ID as ISM_LEVEL_ID},
    methods::{list_methods, normalize_code},
    micmac::from_reachability,
    synthesis::{synthesize, CriterionRef, DependencyRef, WeightedMatrix},
};
use uuid::Uuid;

use crate::models::*;
use crate::StorageError;

const INIT_SQL: &str = include_str!("../migrations/001_init.sql");

pub struct LocalStore {
    conn: Connection,
}

impl LocalStore {
    pub fn open<P: AsRef<Path>>(path: P) -> Result<Self, StorageError> {
        let conn = Connection::open(path)?;
        let store = Self { conn };
        store.init()?;
        Ok(store)
    }

    pub fn open_in_memory() -> Result<Self, StorageError> {
        let conn = Connection::open_in_memory()?;
        let store = Self { conn };
        store.init()?;
        Ok(store)
    }

    fn init(&self) -> Result<(), StorageError> {
        self.conn.execute_batch(INIT_SQL)?;
        // Safe incremental column additions for existing local SQLite databases
        let _ = self.conn.execute(
            "ALTER TABLE case_experts ADD COLUMN entry_mode TEXT NOT NULL DEFAULT 'self_submitted'",
            [],
        );
        let _ = self.conn.execute(
            "ALTER TABLE case_experts ADD COLUMN collection_method TEXT NOT NULL DEFAULT 'direct'",
            [],
        );
        let _ = self.conn.execute(
            "ALTER TABLE case_experts ADD COLUMN facilitator_notes TEXT",
            [],
        );
        self.seed_methods()?;
        self.ensure_local_profile()?;
        Ok(())
    }

    fn seed_methods(&self) -> Result<(), StorageError> {
        for m in list_methods() {
            self.conn.execute(
                "INSERT INTO methods (code, label, description, family, structure_tier, judgment_shape, consistency_kind, result_shape, max_elements, is_selectable, derived_from, sort_order)
                 VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12)
                 ON CONFLICT(code) DO UPDATE SET
                   label=excluded.label, description=excluded.description,
                   is_selectable=excluded.is_selectable, sort_order=excluded.sort_order",
                params![
                    m.code,
                    m.label,
                    m.description,
                    m.family,
                    m.structure_tier,
                    m.judgment_shape,
                    m.consistency_kind,
                    m.result_shape,
                    m.max_elements as i64,
                    if m.is_selectable { 1 } else { 0 },
                    m.derived_from,
                    m.sort_order,
                ],
            )?;
        }
        Ok(())
    }

    fn ensure_local_profile(&self) -> Result<UserProfile, StorageError> {
        let existing: Option<UserProfile> = self
            .conn
            .query_row(
                "SELECT id, name, email, institution, role, expertise, default_method, is_local_profile
                 FROM users WHERE is_local_profile = 1 LIMIT 1",
                [],
                |row| {
                    Ok(UserProfile {
                        id: row.get(0)?,
                        name: row.get(1)?,
                        email: row.get(2)?,
                        institution: row.get(3)?,
                        role: row.get(4)?,
                        expertise: row.get(5)?,
                        default_method: row.get::<_, Option<String>>(6)?.unwrap_or_else(|| "AHP".into()),
                        is_local_profile: row.get::<_, i64>(7)? != 0,
                    })
                },
            )
            .optional()?;

        if let Some(u) = existing {
            return Ok(u);
        }

        let now = Utc::now().to_rfc3339();
        let profile = UserProfile {
            id: Uuid::new_v4().to_string(),
            name: "Local Researcher".to_string(),
            email: "local@thinkdecision.app".to_string(),
            institution: Some("Local Workspace".to_string()),
            role: "creator".to_string(),
            expertise: None,
            default_method: "AHP".to_string(),
            is_local_profile: true,
        };
        self.conn.execute(
            "INSERT INTO users (id, name, email, institution, role, expertise, default_method, is_local_profile, created_at, updated_at)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, 1, ?8, ?8)",
            params![
                profile.id,
                profile.name,
                profile.email,
                profile.institution,
                profile.role,
                profile.expertise,
                profile.default_method,
                now
            ],
        )?;
        Ok(profile)
    }

    pub fn get_local_profile(&self) -> Result<UserProfile, StorageError> {
        self.ensure_local_profile()
    }

    pub fn switch_local_role(&self, role: &str) -> Result<UserProfile, StorageError> {
        if role != "creator" && role != "expert" {
            return Err(StorageError::Validation("role must be creator or expert".into()));
        }
        let now = Utc::now().to_rfc3339();
        self.conn.execute(
            "UPDATE users SET role = ?1, updated_at = ?2 WHERE is_local_profile = 1",
            params![role, now],
        )?;
        self.get_local_profile()
    }

    pub fn upsert_expert(&self, input: &ExpertInviteInput) -> Result<String, StorageError> {
        let existing: Option<String> = self
            .conn
            .query_row(
                "SELECT id FROM users WHERE lower(email) = lower(?1)",
                params![input.email],
                |row| row.get(0),
            )
            .optional()?;
        if let Some(id) = existing {
            return Ok(id);
        }
        let id = Uuid::new_v4().to_string();
        let now = Utc::now().to_rfc3339();
        self.conn.execute(
            "INSERT INTO users (id, name, email, institution, role, expertise, default_method, is_local_profile, created_at, updated_at)
             VALUES (?1, ?2, ?3, ?4, 'expert', ?5, 'AHP', 0, ?6, ?6)",
            params![id, input.name, input.email, input.institution, input.expertise, now],
        )?;
        Ok(id)
    }

    pub fn list_experts(&self) -> Result<Vec<UserProfile>, StorageError> {
        let mut stmt = self.conn.prepare(
            "SELECT id, name, email, institution, role, expertise, default_method, is_local_profile
             FROM users WHERE role = 'expert' ORDER BY name ASC",
        )?;
        let rows = stmt.query_map([], |row| {
            Ok(UserProfile {
                id: row.get(0)?,
                name: row.get(1)?,
                email: row.get(2)?,
                institution: row.get(3)?,
                role: row.get(4)?,
                expertise: row.get(5)?,
                default_method: row.get::<_, Option<String>>(6)?.unwrap_or_else(|| "AHP".into()),
                is_local_profile: row.get::<_, i64>(7)? != 0,
            })
        })?;
        let mut out = Vec::new();
        for r in rows {
            out.push(r?);
        }
        Ok(out)
    }

    pub fn create_case(&self, input: CreateCaseInput) -> Result<CaseDetail, StorageError> {
        let creator = self.get_local_profile()?;
        let case_id = Uuid::new_v4().to_string();
        let now = Utc::now().to_rfc3339();
        let method = normalize_code(&input.method);
        let status = if input.publish { "active" } else { "draft" };
        let published_at = if input.publish { Some(now.clone()) } else { None };
        let method_cfg = if input.method_config.is_null() {
            "{}".to_string()
        } else {
            serde_json::to_string(&input.method_config)?
        };

        self.conn.execute(
            "INSERT INTO cases (id, creator_id, name, description, objective, goal_name, method, status, deadline, method_config, created_at, updated_at, published_at)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?11, ?12)",
            params![
                case_id,
                creator.id,
                input.name,
                input.description,
                input.objective,
                input.goal_name.or_else(|| Some(input.name.clone())),
                method,
                status,
                input.deadline,
                method_cfg,
                now,
                published_at,
            ],
        )?;

        self.conn.execute(
            "INSERT INTO sync_state (case_id, collaboration_mode) VALUES (?1, 'offline')",
            params![case_id],
        )?;

        for (idx, c) in input.criteria.iter().enumerate() {
            self.conn.execute(
                "INSERT INTO criteria (id, case_id, parent_criteria_id, name, description, level, sort_order, created_at)
                 VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)",
                params![
                    c.id,
                    case_id,
                    c.parent_criteria_id,
                    c.name,
                    c.description,
                    c.level.max(1),
                    idx as i64,
                    now
                ],
            )?;
        }

        for (idx, a) in input.alternatives.iter().enumerate() {
            self.conn.execute(
                "INSERT INTO alternatives (id, case_id, name, sort_order, created_at)
                 VALUES (?1, ?2, ?3, ?4, ?5)",
                params![a.id, case_id, a.name, idx as i64, now],
            )?;
        }

        for d in &input.dependencies {
            self.conn.execute(
                "INSERT OR IGNORE INTO dependencies (case_id, from_criteria_id, to_criteria_id, dependency_type, created_at)
                 VALUES (?1, ?2, ?3, ?4, ?5)",
                params![case_id, d.from_criteria_id, d.to_criteria_id, d.dependency_type, now],
            )?;
        }

        for exp in &input.experts {
            let expert_id = self.upsert_expert(exp)?;
            self.conn.execute(
                "INSERT OR REPLACE INTO case_experts (case_id, expert_id, weight, status, invited_at, updated_at)
                 VALUES (?1, ?2, ?3, 'invited', ?4, ?4)",
                params![case_id, expert_id, exp.weight, now],
            )?;
        }

        self.get_case_detail(&case_id)
    }

    pub fn list_cases(&self) -> Result<Vec<CaseSummary>, StorageError> {
        let mut stmt = self.conn.prepare(
            "SELECT c.id, c.creator_id, c.name, c.description, c.objective, c.goal_name, c.method, c.status,
                    c.deadline, c.method_config, c.created_at, c.updated_at,
                    COALESCE(s.collaboration_mode, 'offline'),
                    (SELECT COUNT(*) FROM case_experts ce WHERE ce.case_id = c.id),
                    (SELECT COUNT(*) FROM case_experts ce WHERE ce.case_id = c.id AND ce.status = 'completed')
             FROM cases c
             LEFT JOIN sync_state s ON s.case_id = c.id
             WHERE c.deleted_at IS NULL
             ORDER BY c.updated_at DESC",
        )?;

        let rows = stmt.query_map([], |row| {
            let cfg_str: String = row.get(9)?;
            let method_config = serde_json::from_str(&cfg_str).unwrap_or_else(|_| json!({}));
            Ok(CaseSummary {
                id: row.get(0)?,
                creator_id: row.get(1)?,
                name: row.get(2)?,
                description: row.get(3)?,
                objective: row.get(4)?,
                goal_name: row.get(5)?,
                method: row.get(6)?,
                status: row.get(7)?,
                deadline: row.get(8)?,
                method_config,
                created_at: row.get(10)?,
                updated_at: row.get(11)?,
                collaboration_mode: row.get(12)?,
                total_experts: row.get::<_, i64>(13)? as usize,
                completed_experts: row.get::<_, i64>(14)? as usize,
            })
        })?;

        let mut out = Vec::new();
        for r in rows {
            out.push(r?);
        }
        Ok(out)
    }

    pub fn get_case_detail(&self, case_id: &str) -> Result<CaseDetail, StorageError> {
        let summary = self
            .conn
            .query_row(
                "SELECT c.id, c.creator_id, c.name, c.description, c.objective, c.goal_name, c.method, c.status,
                        c.deadline, c.method_config, c.created_at, c.updated_at,
                        COALESCE(s.collaboration_mode, 'offline'),
                        (SELECT COUNT(*) FROM case_experts ce WHERE ce.case_id = c.id),
                        (SELECT COUNT(*) FROM case_experts ce WHERE ce.case_id = c.id AND ce.status = 'completed')
                 FROM cases c
                 LEFT JOIN sync_state s ON s.case_id = c.id
                 WHERE c.id = ?1 AND c.deleted_at IS NULL",
                params![case_id],
                |row| {
                    let cfg_str: String = row.get(9)?;
                    let method_config = serde_json::from_str(&cfg_str).unwrap_or_else(|_| json!({}));
                    Ok(CaseSummary {
                        id: row.get(0)?,
                        creator_id: row.get(1)?,
                        name: row.get(2)?,
                        description: row.get(3)?,
                        objective: row.get(4)?,
                        goal_name: row.get(5)?,
                        method: row.get(6)?,
                        status: row.get(7)?,
                        deadline: row.get(8)?,
                        method_config,
                        created_at: row.get(10)?,
                        updated_at: row.get(11)?,
                        collaboration_mode: row.get(12)?,
                        total_experts: row.get::<_, i64>(13)? as usize,
                        completed_experts: row.get::<_, i64>(14)? as usize,
                    })
                },
            )
            .optional()?
            .ok_or_else(|| StorageError::NotFound(format!("case {case_id}")))?;

        let mut c_stmt = self.conn.prepare(
            "SELECT id, parent_criteria_id, name, description, level
             FROM criteria WHERE case_id = ?1 AND deleted_at IS NULL ORDER BY sort_order ASC, id ASC",
        )?;
        let criteria = c_stmt
            .query_map(params![case_id], |row| {
                Ok(CriterionRecord {
                    id: row.get(0)?,
                    parent_criteria_id: row.get(1)?,
                    name: row.get(2)?,
                    description: row.get(3)?,
                    level: row.get(4)?,
                })
            })?
            .collect::<Result<Vec<_>, _>>()?;

        let mut a_stmt = self.conn.prepare(
            "SELECT id, name FROM alternatives WHERE case_id = ?1 AND deleted_at IS NULL ORDER BY sort_order ASC, id ASC",
        )?;
        let alternatives = a_stmt
            .query_map(params![case_id], |row| {
                Ok(AlternativeRecord {
                    id: row.get(0)?,
                    name: row.get(1)?,
                })
            })?
            .collect::<Result<Vec<_>, _>>()?;

        let mut d_stmt = self.conn.prepare(
            "SELECT from_criteria_id, to_criteria_id, dependency_type FROM dependencies WHERE case_id = ?1",
        )?;
        let dependencies = d_stmt
            .query_map(params![case_id], |row| {
                Ok(DependencyRecord {
                    from_criteria_id: row.get(0)?,
                    to_criteria_id: row.get(1)?,
                    dependency_type: row.get(2)?,
                })
            })?
            .collect::<Result<Vec<_>, _>>()?;

        let mut e_stmt = self.conn.prepare(
            "SELECT ce.expert_id, u.name, u.email, u.institution, ce.weight, ce.status, ce.cr,
                    COALESCE(ce.entry_mode, 'self_submitted'),
                    COALESCE(ce.collection_method, 'direct'),
                    ce.facilitator_notes
             FROM case_experts ce JOIN users u ON u.id = ce.expert_id
             WHERE ce.case_id = ?1 ORDER BY u.name ASC",
        )?;
        let experts = e_stmt
            .query_map(params![case_id], |row| {
                Ok(CaseExpertRecord {
                    expert_id: row.get(0)?,
                    name: row.get(1)?,
                    email: row.get(2)?,
                    institution: row.get(3)?,
                    weight: row.get(4)?,
                    status: row.get(5)?,
                    cr: row.get(6)?,
                    entry_mode: row.get(7)?,
                    collection_method: row.get(8)?,
                    facilitator_notes: row.get(9)?,
                })
            })?
            .collect::<Result<Vec<_>, _>>()?;

        Ok(CaseDetail {
            summary,
            criteria,
            alternatives,
            dependencies,
            experts,
        })
    }

    pub fn delete_case(&self, case_id: &str) -> Result<(), StorageError> {
        let now = Utc::now().to_rfc3339();
        self.conn.execute(
            "UPDATE cases SET deleted_at = ?1, updated_at = ?1 WHERE id = ?2",
            params![now, case_id],
        )?;
        Ok(())
    }

    pub fn save_judgment(
        &self,
        case_id: &str,
        expert_id: &str,
        level_id: &str,
        matrix: &Value,
        matrix_order: Option<&[String]>,
        notes: Option<&str>,
        submitted: bool,
    ) -> Result<(), StorageError> {
        let id = Uuid::new_v4().to_string();
        let now = Utc::now().to_rfc3339();
        let matrix_str = serde_json::to_string(matrix)?;
        let order_str = matrix_order.map(serde_json::to_string).transpose()?;

        self.conn.execute(
            "INSERT INTO judgments (id, case_id, expert_id, level_id, matrix, matrix_order, notes, submitted, saved_at)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)
             ON CONFLICT(case_id, expert_id, level_id) DO UPDATE SET
               matrix=excluded.matrix,
               matrix_order=excluded.matrix_order,
               notes=excluded.notes,
               submitted=MAX(judgments.submitted, excluded.submitted),
               saved_at=excluded.saved_at",
            params![
                id,
                case_id,
                expert_id,
                level_id,
                matrix_str,
                order_str,
                notes,
                if submitted { 1 } else { 0 },
                now,
            ],
        )?;

        let new_status = if submitted { "completed" } else { "in_progress" };
        self.conn.execute(
            "UPDATE case_experts
             SET status = CASE WHEN status = 'completed' THEN 'completed' ELSE ?1 END,
                 completed_at = CASE WHEN ?1 = 'completed' THEN ?2 ELSE completed_at END,
                 updated_at = ?2
             WHERE case_id = ?3 AND expert_id = ?4",
            params![new_status, now, case_id, expert_id],
        )?;

        if submitted {
            // If all experts completed, mark case completed.
            let incomplete: i64 = self.conn.query_row(
                "SELECT COUNT(*) FROM case_experts WHERE case_id = ?1 AND status <> 'completed'",
                params![case_id],
                |r| r.get(0),
            )?;
            if incomplete == 0 {
                self.conn.execute(
                    "UPDATE cases SET status = 'completed', updated_at = ?1 WHERE id = ?2",
                    params![now, case_id],
                )?;
            }
        }
        Ok(())
    }

    pub fn submit_expert_judgments(&self, case_id: &str, expert_id: &str) -> Result<(), StorageError> {
        let now = Utc::now().to_rfc3339();
        self.conn.execute(
            "UPDATE judgments SET submitted = 1, saved_at = ?1 WHERE case_id = ?2 AND expert_id = ?3",
            params![now, case_id, expert_id],
        )?;
        self.conn.execute(
            "UPDATE case_experts SET status = 'completed', completed_at = ?1, updated_at = ?1
             WHERE case_id = ?2 AND expert_id = ?3",
            params![now, case_id, expert_id],
        )?;
        let incomplete: i64 = self.conn.query_row(
            "SELECT COUNT(*) FROM case_experts WHERE case_id = ?1 AND status <> 'completed'",
            params![case_id],
            |r| r.get(0),
        )?;
        if incomplete == 0 {
            self.conn.execute(
                "UPDATE cases SET status = 'completed', updated_at = ?1 WHERE id = ?2",
                params![now, case_id],
            )?;
        }
        Ok(())
    }

    pub fn get_expert_judgments(
        &self,
        case_id: &str,
        expert_id: &str,
    ) -> Result<Vec<SavedJudgment>, StorageError> {
        let mut stmt = self.conn.prepare(
            "SELECT level_id, matrix, matrix_order, notes, submitted
             FROM judgments WHERE case_id = ?1 AND expert_id = ?2",
        )?;
        let rows = stmt.query_map(params![case_id, expert_id], |row| {
            let m_str: String = row.get(1)?;
            let o_str: Option<String> = row.get(2)?;
            Ok(SavedJudgment {
                level_id: row.get(0)?,
                matrix: serde_json::from_str(&m_str).unwrap_or(Value::Null),
                matrix_order: o_str.and_then(|s| serde_json::from_str(&s).ok()),
                notes: row.get(3)?,
                submitted: row.get::<_, i64>(4)? != 0,
            })
        })?;
        rows.collect::<Result<Vec<_>, _>>().map_err(Into::into)
    }

    /// Synthesize case results directly using `thinkdecision-core`.
    pub fn compute_case_results(&self, case_id: &str, agg_method: &str) -> Result<Value, StorageError> {
        let detail = self.get_case_detail(case_id)?;
        let method_code = normalize_code(&detail.summary.method);

        if method_code == "ISM" {
            let element_ids: Vec<String> = detail
                .criteria
                .iter()
                .filter(|c| c.parent_criteria_id.is_none())
                .map(|c| c.id.clone())
                .collect();

            let mut submissions = Vec::new();
            let mut weights = Vec::new();
            for exp in &detail.experts {
                let judgments = self.get_expert_judgments(case_id, &exp.expert_id)?;
                if let Some(j) = judgments.into_iter().find(|x| x.level_id == ISM_LEVEL_ID && x.submitted) {
                    let comparisons: HashMap<String, String> =
                        serde_json::from_value(j.matrix).unwrap_or_default();
                    submissions.push(IsmSubmission {
                        expert_id: exp.expert_id.clone(),
                        name: Some(exp.name.clone()),
                        order: j.matrix_order.unwrap_or_else(|| element_ids.clone()),
                        comparisons,
                    });
                    weights.push(exp.weight);
                }
            }

            if submissions.is_empty() {
                return Ok(json!({
                    "status": "waiting",
                    "caseId": case_id,
                    "caseName": detail.summary.name,
                    "method": detail.summary.method,
                    "totalExperts": detail.experts.len(),
                    "completedExperts": 0,
                    "message": "Waiting for expert judgments"
                }));
            }

            let ism_res = compute_ism(&submissions, &element_ids, &weights)
                .ok_or_else(|| StorageError::Validation("No ISM submissions".into()))?;
            let micmac_res = from_reachability(&ism_res.final_reachability, &ism_res.element_order);
            return Ok(json!({
                "status": "ready",
                "caseId": case_id,
                "caseName": detail.summary.name,
                "method": "ISM",
                "ism": ism_res,
                "micmac": micmac_res,
                "totalExperts": detail.experts.len(),
                "completedExperts": submissions.len(),
            }));
        }

        // Pairwise methods: AHP, FUZZY_AHP, ANP, FUZZY_ANP
        let is_fuzzy = method_code.starts_with("FUZZY_");
        let is_anp = method_code == "ANP" || method_code == "FUZZY_ANP";
        let top_criteria: Vec<CriterionRef> = detail
            .criteria
            .iter()
            .filter(|c| c.parent_criteria_id.is_none())
            .map(|c| CriterionRef {
                id: c.id.clone(),
                name: c.name.clone(),
            })
            .collect();
        let deps: Vec<DependencyRef> = detail
            .dependencies
            .iter()
            .map(|d| DependencyRef {
                from_criteria_id: d.from_criteria_id.clone(),
                to_criteria_id: d.to_criteria_id.clone(),
            })
            .collect();

        let mut by_level: HashMap<String, Vec<WeightedMatrix>> = HashMap::new();
        let mut completed_experts = 0usize;
        let mut aip_crit_vectors: Vec<Vec<f64>> = Vec::new();
        let mut aip_alt_vectors: Vec<Vec<f64>> = Vec::new();
        let mut aip_weights: Vec<f64> = Vec::new();

        for exp in &detail.experts {
            let judgments = self.get_expert_judgments(case_id, &exp.expert_id)?;
            let submitted: Vec<SavedJudgment> = judgments.into_iter().filter(|j| j.submitted).collect();
            if submitted.is_empty() {
                continue;
            }
            completed_experts += 1;
            let mut single_expert_levels: HashMap<String, Vec<WeightedMatrix>> = HashMap::new();
            for j in submitted {
                if let Ok(mat) = serde_json::from_value::<Vec<Vec<MatrixCell>>>(j.matrix) {
                    let wm = WeightedMatrix {
                        matrix: mat,
                        weight: exp.weight,
                    };
                    by_level.entry(j.level_id.clone()).or_default().push(wm.clone());
                    single_expert_levels.entry(j.level_id).or_default().push(wm);
                }
            }
            if agg_method.eq_ignore_ascii_case("AIP") {
                if let Ok(ind) = synthesize(
                    &single_expert_levels,
                    &top_criteria,
                    detail.alternatives.len(),
                    is_fuzzy,
                    is_anp,
                    &deps,
                ) {
                    aip_crit_vectors.push(ind.criteria_weights);
                    aip_alt_vectors.push(ind.alternative_scores);
                    aip_weights.push(exp.weight);
                }
            }
        }

        if completed_experts == 0 {
            return Ok(json!({
                "status": "waiting",
                "caseId": case_id,
                "caseName": detail.summary.name,
                "method": detail.summary.method,
                "totalExperts": detail.experts.len(),
                "completedExperts": 0,
                "message": "Waiting for expert judgments"
            }));
        }

        let mut synth = synthesize(
            &by_level,
            &top_criteria,
            detail.alternatives.len(),
            is_fuzzy,
            is_anp,
            &deps,
        )?;

        if agg_method.eq_ignore_ascii_case("AIP") && !aip_crit_vectors.is_empty() {
            synth.criteria_weights = aggregate_aip(&aip_crit_vectors, Some(&aip_weights));
            synth.alternative_scores = aggregate_aip(&aip_alt_vectors, Some(&aip_weights));
        }

        let avg_cr = if synth.level_consistency.is_empty() {
            0.0
        } else {
            synth.level_consistency.iter().map(|l| l.cr).sum::<f64>()
                / (synth.level_consistency.len() as f64)
        };

        let criteria_weights: Vec<Value> = top_criteria
            .iter()
            .enumerate()
            .map(|(i, c)| {
                json!({
                    "id": c.id,
                    "name": c.name,
                    "weight": synth.criteria_weights.get(i).copied().unwrap_or(0.0)
                })
            })
            .collect();

        let mut alt_scores: Vec<(String, String, f64)> = detail
            .alternatives
            .iter()
            .enumerate()
            .map(|(i, a)| {
                (
                    a.id.clone(),
                    a.name.clone(),
                    synth.alternative_scores.get(i).copied().unwrap_or(0.0),
                )
            })
            .collect();
        alt_scores.sort_by(|a, b| b.2.partial_cmp(&a.2).unwrap_or(std::cmp::Ordering::Equal));

        let alternative_scores: Vec<Value> = alt_scores
            .iter()
            .enumerate()
            .map(|(rank, (id, name, score))| {
                json!({
                    "id": id,
                    "name": name,
                    "score": score,
                    "rank": rank + 1
                })
            })
            .collect();

        let recommendation = alternative_scores.first().cloned();

        // Also compute aggregate crisp CR on criteria level if available.
        let _ = calculate_cr;

        Ok(json!({
            "status": "ready",
            "caseId": case_id,
            "caseName": detail.summary.name,
            "method": method_code,
            "aggregationMethod": agg_method.to_uppercase(),
            "totalExperts": detail.experts.len(),
            "completedExperts": completed_experts,
            "consistencyRatio": avg_cr,
            "criteriaWeights": criteria_weights,
            "alternativeScores": alternative_scores,
            "localAlternativeWeights": synth.local_alternative_weights,
            "levelConsistency": synth.level_consistency,
            "supermatrix": synth.supermatrix,
            "recommendation": recommendation
        }))
    }

    pub fn set_sync_state(
        &self,
        case_id: &str,
        mode: &str,
        remote_case_id: Option<&str>,
        server_url: Option<&str>,
    ) -> Result<(), StorageError> {
        let now = Utc::now().to_rfc3339();
        self.conn.execute(
            "INSERT INTO sync_state (case_id, remote_case_id, collaboration_mode, server_url, last_synced_at)
             VALUES (?1, ?2, ?3, ?4, ?5)
             ON CONFLICT(case_id) DO UPDATE SET
               remote_case_id=COALESCE(excluded.remote_case_id, sync_state.remote_case_id),
               collaboration_mode=excluded.collaboration_mode,
               server_url=COALESCE(excluded.server_url, sync_state.server_url),
               last_synced_at=excluded.last_synced_at",
            params![case_id, remote_case_id, mode, server_url, now],
        )?;
        Ok(())
    }

    /// Save judgments entered by a researcher/facilitator on behalf of an expert
    /// (from paper questionnaire, interview, FGD, or Excel import) with explicit provenance.
    pub fn save_facilitator_judgments(
        &self,
        case_id: &str,
        expert_id: &str,
        input: FacilitatorEntryInput,
    ) -> Result<usize, StorageError> {
        if input.judgments_by_level.is_empty() {
            return Err(StorageError::Validation(
                "At least one judgment level is required".into(),
            ));
        }
        let method = match input.collection_method.as_str() {
            "interview" | "paper_form" | "fgd" | "excel_import" => input.collection_method.as_str(),
            _ => "interview",
        };
        let creator = self.get_local_profile()?;
        let now = Utc::now().to_rfc3339();

        for lv in &input.judgments_by_level {
            self.save_judgment(
                case_id,
                expert_id,
                &lv.level_id,
                &lv.matrix,
                lv.matrix_order.as_deref(),
                input.notes.as_deref(),
                input.submit,
            )?;
        }

        self.conn.execute(
            "UPDATE case_experts
             SET entry_mode = 'facilitator_entered',
                 collection_method = ?1,
                 facilitator_notes = ?2,
                 updated_at = ?3
             WHERE case_id = ?4 AND expert_id = ?5",
            params![method, input.notes, now, case_id, expert_id],
        )?;

        if input.submit {
            self.submit_expert_judgments(case_id, expert_id)?;
        }

        let audit_id = Uuid::new_v4().to_string();
        let desc = format!(
            "Facilitator entered {} judgment level(s) for expert {} via {}",
            input.judgments_by_level.len(),
            expert_id,
            method
        );
        self.conn.execute(
            "INSERT INTO audit_logs (id, user_id, action, resource_type, resource_id, description, changes, created_at)
             VALUES (?1, ?2, 'FACILITATOR_ENTRY', 'case_experts', ?3, ?4, ?5, ?6)",
            params![
                audit_id,
                creator.id,
                case_id,
                desc,
                json!({ "expert_id": expert_id, "collection_method": method, "levels": input.judgments_by_level.len(), "submitted": input.submit }).to_string(),
                now,
            ],
        )?;

        Ok(input.judgments_by_level.len())
    }
}
