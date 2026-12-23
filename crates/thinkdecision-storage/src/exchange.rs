use chrono::Utc;
use serde::{Deserialize, Serialize};
use serde_json::Value;
use sha2::{Digest, Sha256};

use crate::db::LocalStore;
use crate::models::{
    AlternativeRecord, CreateCaseInput, CriterionRecord, DependencyRecord, ExpertInviteInput,
    SavedJudgment,
};
use crate::StorageError;

pub const PACKAGE_SCHEMA_VERSION: u32 = 1;

/// Blind case invitation package exported by Creator (`.tdec.json`).
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ExpertCasePackage {
    pub schema_version: u32,
    pub package_type: String,
    pub exported_at: String,
    pub case_id: String,
    pub name: String,
    pub description: Option<String>,
    pub objective: Option<String>,
    pub goal_name: Option<String>,
    pub method: String,
    pub deadline: Option<String>,
    pub method_config: Value,
    pub criteria: Vec<CriterionRecord>,
    pub alternatives: Vec<AlternativeRecord>,
    pub dependencies: Vec<DependencyRecord>,
    pub target_expert: Option<ExpertInviteInput>,
    pub checksum_sha256: String,
}

/// Completed judgments exported by an Expert (`.tdec-resp.json`).
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ExpertResponsePackage {
    pub schema_version: u32,
    pub package_type: String,
    pub exported_at: String,
    pub case_id: String,
    pub expert_name: String,
    pub expert_email: String,
    pub expert_institution: Option<String>,
    pub judgments: Vec<SavedJudgment>,
    pub checksum_sha256: String,
}

fn sha256_of<T: Serialize>(value: &T) -> Result<String, StorageError> {
    let bytes = serde_json::to_vec(value)?;
    let mut hasher = Sha256::new();
    hasher.update(&bytes);
    Ok(hex::encode(hasher.finalize()))
}

pub fn export_expert_package(
    store: &LocalStore,
    case_id: &str,
    target_expert: Option<ExpertInviteInput>,
) -> Result<ExpertCasePackage, StorageError> {
    let detail = store.get_case_detail(case_id)?;
    let mut pkg = ExpertCasePackage {
        schema_version: PACKAGE_SCHEMA_VERSION,
        package_type: "thinkdecision.case_package".to_string(),
        exported_at: Utc::now().to_rfc3339(),
        case_id: detail.summary.id,
        name: detail.summary.name,
        description: detail.summary.description,
        objective: detail.summary.objective,
        goal_name: detail.summary.goal_name,
        method: detail.summary.method,
        deadline: detail.summary.deadline,
        method_config: detail.summary.method_config,
        criteria: detail.criteria,
        alternatives: detail.alternatives,
        dependencies: detail.dependencies,
        target_expert,
        checksum_sha256: String::new(),
    };
    pkg.checksum_sha256 = sha256_of(&pkg)?;
    Ok(pkg)
}

pub fn verify_case_package(pkg: &ExpertCasePackage) -> Result<(), StorageError> {
    let expected = pkg.checksum_sha256.clone();
    let mut copy = pkg.clone();
    copy.checksum_sha256.clear();
    let actual = sha256_of(&copy)?;
    if expected != actual {
        return Err(StorageError::IntegrityMismatch { expected, actual });
    }
    Ok(())
}

/// Expert imports a `.tdec.json` package into their local SQLite store.
pub fn import_case_package(
    store: &LocalStore,
    pkg: &ExpertCasePackage,
) -> Result<String, StorageError> {
    verify_case_package(pkg)?;
    let me = store.get_local_profile()?;
    let exp = pkg.target_expert.clone().unwrap_or(ExpertInviteInput {
        name: me.name,
        email: me.email,
        institution: me.institution,
        expertise: me.expertise,
        weight: 1.0,
    });
    let created = store.create_case(CreateCaseInput {
        name: pkg.name.clone(),
        description: pkg.description.clone(),
        objective: pkg.objective.clone(),
        goal_name: pkg.goal_name.clone(),
        method: pkg.method.clone(),
        deadline: pkg.deadline.clone(),
        method_config: pkg.method_config.clone(),
        criteria: pkg.criteria.clone(),
        alternatives: pkg.alternatives.clone(),
        dependencies: pkg.dependencies.clone(),
        experts: vec![exp],
        publish: true,
    })?;
    // Link imported local case to the origin case_id so responses match cleanly.
    store.set_sync_state(&created.summary.id, "offline", Some(&pkg.case_id), None)?;
    Ok(created.summary.id)
}

pub fn export_expert_response(
    store: &LocalStore,
    case_id: &str,
    origin_case_id: Option<&str>,
    expert_id: &str,
    expert_name: &str,
    expert_email: &str,
    expert_institution: Option<String>,
) -> Result<ExpertResponsePackage, StorageError> {
    let judgments = store.get_expert_judgments(case_id, expert_id)?;
    if judgments.is_empty() {
        return Err(StorageError::Validation(
            "No judgments found to export for this expert".into(),
        ));
    }
    let mut pkg = ExpertResponsePackage {
        schema_version: PACKAGE_SCHEMA_VERSION,
        package_type: "thinkdecision.expert_response".to_string(),
        exported_at: Utc::now().to_rfc3339(),
        case_id: origin_case_id.unwrap_or(case_id).to_string(),
        expert_name: expert_name.to_string(),
        expert_email: expert_email.to_string(),
        expert_institution,
        judgments,
        checksum_sha256: String::new(),
    };
    pkg.checksum_sha256 = sha256_of(&pkg)?;
    Ok(pkg)
}

pub fn verify_response_package(pkg: &ExpertResponsePackage) -> Result<(), StorageError> {
    let expected = pkg.checksum_sha256.clone();
    let mut copy = pkg.clone();
    copy.checksum_sha256.clear();
    let actual = sha256_of(&copy)?;
    if expected != actual {
        return Err(StorageError::IntegrityMismatch { expected, actual });
    }
    Ok(())
}

/// Creator imports an expert's `.tdec-resp.json` into the target case.
pub fn import_expert_response(
    store: &LocalStore,
    target_case_id: &str,
    pkg: &ExpertResponsePackage,
) -> Result<usize, StorageError> {
    verify_response_package(pkg)?;
    if pkg.case_id != target_case_id {
        return Err(StorageError::Validation(format!(
            "Response package is for case {}, expected {}",
            pkg.case_id, target_case_id
        )));
    }
    // Ensure expert exists & is attached to the case
    let detail = store.get_case_detail(target_case_id)?;
    let expert_id = if let Some(found) = detail
        .experts
        .iter()
        .find(|e| e.email.eq_ignore_ascii_case(&pkg.expert_email))
    {
        found.expert_id.clone()
    } else {
        store.upsert_expert(&ExpertInviteInput {
            name: pkg.expert_name.clone(),
            email: pkg.expert_email.clone(),
            institution: pkg.expert_institution.clone(),
            expertise: None,
            weight: 1.0,
        })?
    };

    let mut count = 0usize;
    for j in &pkg.judgments {
        store.save_judgment(
            target_case_id,
            &expert_id,
            &j.level_id,
            &j.matrix,
            j.matrix_order.as_deref(),
            j.notes.as_deref(),
            true,
        )?;
        count += 1;
    }
    store.submit_expert_judgments(target_case_id, &expert_id)?;
    Ok(count)
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn full_offline_exchange_roundtrip() {
        let creator_db = LocalStore::open_in_memory().unwrap();
        let created = creator_db
            .create_case(CreateCaseInput {
                name: "Platform Selection".into(),
                description: Some("Offline AHP test".into()),
                objective: None,
                goal_name: None,
                method: "AHP".into(),
                deadline: None,
                method_config: json!({}),
                criteria: vec![
                    CriterionRecord { id: "c1".into(), parent_criteria_id: None, name: "Cost".into(), description: None, level: 1 },
                    CriterionRecord { id: "c2".into(), parent_criteria_id: None, name: "Quality".into(), description: None, level: 1 },
                ],
                alternatives: vec![
                    AlternativeRecord { id: "a1".into(), name: "Opt A".into() },
                    AlternativeRecord { id: "a2".into(), name: "Opt B".into() },
                ],
                dependencies: vec![],
                experts: vec![ExpertInviteInput {
                    name: "Dr. Jane".into(),
                    email: "jane@uni.edu".into(),
                    institution: Some("MIT".into()),
                    expertise: None,
                    weight: 1.0,
                }],
                publish: true,
            })
            .unwrap();

        let pkg = export_expert_package(&creator_db, &created.summary.id, None).unwrap();
        assert!(verify_case_package(&pkg).is_ok());

        // Expert side
        let expert_db = LocalStore::open_in_memory().unwrap();
        let local_case_id = import_case_package(&expert_db, &pkg).unwrap();
        let exp_detail = expert_db.get_case_detail(&local_case_id).unwrap();
        let exp_id = &exp_detail.experts[0].expert_id;

        expert_db
            .save_judgment(&local_case_id, exp_id, "crit", &json!([[1.0, 3.0], [1.0/3.0, 1.0]]), None, None, true)
            .unwrap();
        expert_db
            .save_judgment(&local_case_id, exp_id, "alt-c1", &json!([[1.0, 2.0], [0.5, 1.0]]), None, None, true)
            .unwrap();
        expert_db
            .save_judgment(&local_case_id, exp_id, "alt-c2", &json!([[1.0, 0.5], [2.0, 1.0]]), None, None, true)
            .unwrap();

        let resp = export_expert_response(
            &expert_db,
            &local_case_id,
            Some(&pkg.case_id),
            exp_id,
            "Dr. Jane",
            "jane@uni.edu",
            Some("MIT".into()),
        )
        .unwrap();

        // Creator imports response & synthesizes
        let imported = import_expert_response(&creator_db, &created.summary.id, &resp).unwrap();
        assert_eq!(imported, 3);

        let result = creator_db.compute_case_results(&created.summary.id, "AIJ").unwrap();
        assert_eq!(result["status"], "ready");
        assert_eq!(result["completedExperts"], 1);
    }
}
