use serde::{Deserialize, Serialize};
use serde_json::Value;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct UserProfile {
    pub id: String,
    pub name: String,
    pub email: String,
    pub institution: Option<String>,
    pub role: String,
    pub expertise: Option<String>,
    pub default_method: String,
    pub is_local_profile: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CriterionRecord {
    pub id: String,
    pub parent_criteria_id: Option<String>,
    pub name: String,
    pub description: Option<String>,
    pub level: i32,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AlternativeRecord {
    pub id: String,
    pub name: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DependencyRecord {
    pub from_criteria_id: String,
    pub to_criteria_id: String,
    #[serde(default = "default_dep_type")]
    pub dependency_type: String,
}

fn default_dep_type() -> String {
    "inner".to_string()
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CaseExpertRecord {
    pub expert_id: String,
    pub name: String,
    pub email: String,
    pub institution: Option<String>,
    pub weight: f64,
    pub status: String,
    pub cr: Option<f64>,
    #[serde(default = "default_entry_mode")]
    pub entry_mode: String,
    #[serde(default = "default_collection_method")]
    pub collection_method: String,
    pub facilitator_notes: Option<String>,
}

fn default_entry_mode() -> String {
    "self_submitted".to_string()
}

fn default_collection_method() -> String {
    "direct".to_string()
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct FacilitatorLevelInput {
    #[serde(rename = "levelId")]
    pub level_id: String,
    pub matrix: Value,
    #[serde(rename = "matrixOrder")]
    pub matrix_order: Option<Vec<String>>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct FacilitatorEntryInput {
    #[serde(rename = "judgmentsByLevel")]
    pub judgments_by_level: Vec<FacilitatorLevelInput>,
    #[serde(rename = "collectionMethod", default = "default_facilitator_method")]
    pub collection_method: String,
    pub notes: Option<String>,
    #[serde(default = "default_true")]
    pub submit: bool,
}

fn default_facilitator_method() -> String {
    "interview".to_string()
}

fn default_true() -> bool {
    true
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CaseSummary {
    pub id: String,
    pub creator_id: String,
    pub name: String,
    pub description: Option<String>,
    pub objective: Option<String>,
    pub goal_name: Option<String>,
    pub method: String,
    pub status: String,
    pub deadline: Option<String>,
    pub method_config: Value,
    pub created_at: String,
    pub updated_at: String,
    #[serde(rename = "totalExperts")]
    pub total_experts: usize,
    #[serde(rename = "completedExperts")]
    pub completed_experts: usize,
    pub collaboration_mode: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CaseDetail {
    #[serde(flatten)]
    pub summary: CaseSummary,
    pub criteria: Vec<CriterionRecord>,
    pub alternatives: Vec<AlternativeRecord>,
    pub dependencies: Vec<DependencyRecord>,
    pub experts: Vec<CaseExpertRecord>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CreateCaseInput {
    pub name: String,
    pub description: Option<String>,
    pub objective: Option<String>,
    pub goal_name: Option<String>,
    pub method: String,
    pub deadline: Option<String>,
    #[serde(default)]
    pub method_config: Value,
    #[serde(default)]
    pub criteria: Vec<CriterionRecord>,
    #[serde(default)]
    pub alternatives: Vec<AlternativeRecord>,
    #[serde(default)]
    pub dependencies: Vec<DependencyRecord>,
    #[serde(default)]
    pub experts: Vec<ExpertInviteInput>,
    #[serde(default)]
    pub publish: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ExpertInviteInput {
    pub name: String,
    pub email: String,
    pub institution: Option<String>,
    pub expertise: Option<String>,
    #[serde(default = "default_weight")]
    pub weight: f64,
}

fn default_weight() -> f64 {
    1.0
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SavedJudgment {
    #[serde(rename = "levelId")]
    pub level_id: String,
    pub matrix: Value,
    pub matrix_order: Option<Vec<String>>,
    pub notes: Option<String>,
    pub submitted: bool,
}
