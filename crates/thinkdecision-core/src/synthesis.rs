use std::collections::HashMap;

use serde::{Deserialize, Serialize};

use crate::{
    ahp::{aggregate_aij, calculate_cr, MatrixCell},
    anp::{anp_synthesis, SupermatrixData},
    fuzzy::{aggregate_fuzzy_aij, defuzzify_matrix, fuzzy_priorities},
    CoreError,
};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CriterionRef {
    pub id: String,
    pub name: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DependencyRef {
    pub from_criteria_id: String,
    pub to_criteria_id: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct WeightedMatrix {
    pub matrix: Vec<Vec<MatrixCell>>,
    pub weight: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct LocalAltWeight {
    #[serde(rename = "criterionId")]
    pub criterion_id: String,
    pub weights: Vec<f64>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct LevelConsistency {
    #[serde(rename = "levelId")]
    pub level_id: String,
    pub label: String,
    pub cr: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SynthesisResult {
    #[serde(rename = "criteriaWeights")]
    pub criteria_weights: Vec<f64>,
    #[serde(rename = "alternativeScores")]
    pub alternative_scores: Vec<f64>,
    #[serde(rename = "localAlternativeWeights")]
    pub local_alternative_weights: Vec<LocalAltWeight>,
    #[serde(rename = "levelConsistency")]
    pub level_consistency: Vec<LevelConsistency>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub supermatrix: Option<SupermatrixData>,
}

pub struct LevelPriority {
    pub weights: Vec<f64>,
    pub cr: f64,
}

pub fn level_priorities(entries: &[WeightedMatrix], is_fuzzy: bool) -> Option<LevelPriority> {
    if entries.is_empty() {
        return None;
    }
    let matrices: Vec<Vec<Vec<MatrixCell>>> = entries.iter().map(|e| e.matrix.clone()).collect();
    let weights: Vec<f64> = entries.iter().map(|e| e.weight).collect();

    if is_fuzzy {
        let agg = aggregate_fuzzy_aij(&matrices, Some(&weights));
        let crisp = defuzzify_matrix(&agg);
        let cr = calculate_cr(&crisp).cr;
        return Some(LevelPriority {
            weights: fuzzy_priorities(&agg),
            cr,
        });
    }

    let agg = aggregate_aij(&matrices, Some(&weights));
    let res = calculate_cr(&agg);
    Some(LevelPriority {
        weights: res.weights,
        cr: res.cr,
    })
}

pub fn synthesize(
    by_level: &HashMap<String, Vec<WeightedMatrix>>,
    top_criteria: &[CriterionRef],
    n_alt: usize,
    is_fuzzy: bool,
    is_anp: bool,
    dependencies: &[DependencyRef],
) -> Result<SynthesisResult, CoreError> {
    let mut level_map: HashMap<String, LevelPriority> = HashMap::new();
    for (id, entries) in by_level {
        if let Some(lp) = level_priorities(entries, is_fuzzy) {
            level_map.insert(id.clone(), lp);
        }
    }

    let n = top_criteria.len();
    let crit_w = level_map
        .get("crit")
        .map(|l| l.weights.clone())
        .unwrap_or_else(|| {
            if n > 0 {
                vec![1.0 / (n as f64); n]
            } else {
                vec![]
            }
        });

    let local_alt: Vec<Vec<f64>> = top_criteria
        .iter()
        .map(|c| {
            let key = format!("alt-{}", c.id);
            level_map
                .get(&key)
                .map(|l| l.weights.clone())
                .unwrap_or_else(|| {
                    if n_alt > 0 {
                        vec![1.0 / (n_alt as f64); n_alt]
                    } else {
                        vec![]
                    }
                })
        })
        .collect();

    let mut criteria_weights = crit_w.clone();
    let mut alternative_scores: Vec<f64> = (0..n_alt)
        .map(|k| {
            (0..n)
                .map(|j| {
                    crit_w.get(j).copied().unwrap_or(0.0)
                        * local_alt[j].get(k).copied().unwrap_or(0.0)
                })
                .sum()
        })
        .collect();
    let mut supermatrix: Option<SupermatrixData> = None;

    if is_anp && n > 0 && n_alt > 0 && !dependencies.is_empty() {
        let idx: HashMap<&str, usize> = top_criteria
            .iter()
            .enumerate()
            .map(|(i, c)| (c.id.as_str(), i))
            .collect();
        let mut inner_dep = vec![vec![0.0_f64; n]; n];
        for (j, c) in top_criteria.iter().enumerate() {
            let influencers: Vec<usize> = (0..n)
                .filter(|&i| {
                    i != j
                        && dependencies.iter().any(|d| {
                            idx.get(d.from_criteria_id.as_str()) == Some(&i)
                                && idx.get(d.to_criteria_id.as_str()) == Some(&j)
                        })
                })
                .collect();
            if influencers.is_empty() {
                continue;
            }
            let dep_key = format!("dep-{}", c.id);
            let w: Vec<f64> = if influencers.len() == 1 {
                vec![1.0]
            } else {
                level_map
                    .get(&dep_key)
                    .map(|l| l.weights.clone())
                    .unwrap_or_else(|| vec![1.0 / (influencers.len() as f64); influencers.len()])
            };
            for (k, &i) in influencers.iter().enumerate() {
                inner_dep[i][j] = w.get(k).copied().unwrap_or(0.0);
            }
        }
        let anp = anp_synthesis(&crit_w, &inner_dep, &local_alt, 0.5)?;
        criteria_weights = anp.criteria_weights;
        alternative_scores = anp.alternative_scores;
        supermatrix = Some(anp.supermatrix);
    }

    let mut level_keys: Vec<&String> = level_map.keys().collect();
    level_keys.sort();

    let level_consistency = level_keys
        .into_iter()
        .map(|id| {
            let prefix = if id == "crit" {
                "Criteria"
            } else if id.starts_with("alt-") {
                "Alternatives"
            } else if id.starts_with("sub-") {
                "Sub-criteria"
            } else if id.starts_with("dep-") {
                "Dependency"
            } else {
                id.as_str()
            };
            let label = if id == "crit" {
                prefix.to_string()
            } else {
                let crit_name = id
                    .get(4..)
                    .and_then(|cid| top_criteria.iter().find(|c| c.id == cid))
                    .map(|c| c.name.as_str())
                    .unwrap_or(id.as_str());
                format!("{prefix} · {crit_name}")
            };
            LevelConsistency {
                level_id: id.clone(),
                label,
                cr: level_map[id].cr,
            }
        })
        .collect();

    Ok(SynthesisResult {
        criteria_weights,
        alternative_scores,
        local_alternative_weights: top_criteria
            .iter()
            .enumerate()
            .map(|(j, c)| LocalAltWeight {
                criterion_id: c.id.clone(),
                weights: local_alt[j].clone(),
            })
            .collect(),
        level_consistency,
        supermatrix,
    })
}
