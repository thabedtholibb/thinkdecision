use std::collections::{HashMap, HashSet};

use serde::{Deserialize, Serialize};

pub const LEVEL_ID: &str = "structure";
pub const MAX_ELEMENTS: usize = 40;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct IsmSubmission {
    pub expert_id: String,
    #[serde(default)]
    pub name: Option<String>,
    pub order: Vec<String>,
    pub comparisons: HashMap<String, String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct IsmConsensus {
    pub score: f64,
    pub ties: Vec<[usize; 2]>,
    pub tie_rule: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct IsmIteration {
    pub level: usize,
    pub elements: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ExpertAgreement {
    pub expert_id: String,
    pub name: Option<String>,
    pub score: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct IsmResult {
    pub element_order: Vec<String>,
    pub consensus: IsmConsensus,
    pub consensus_ssim: Vec<Vec<Option<String>>>,
    pub initial_reachability: Vec<Vec<u8>>,
    pub final_reachability: Vec<Vec<u8>>,
    pub transitive_cells: Vec<[usize; 2]>,
    pub iterations: Vec<IsmIteration>,
    pub digraph_edges: Vec<[String; 2]>,
    pub expert_agreement: Vec<ExpertAgreement>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ValidationOutcome {
    pub errors: Vec<String>,
    pub missing: Vec<String>,
}

pub fn validate_comparisons(
    order: &[String],
    comparisons: &HashMap<String, String>,
    element_ids: &[String],
    submit: bool,
) -> ValidationOutcome {
    let mut errors = Vec::new();
    let n = element_ids.len();
    let id_set: HashSet<&String> = element_ids.iter().collect();
    let ord_set: HashSet<&String> = order.iter().collect();

    if order.len() != n || ord_set.len() != n || !order.iter().all(|id| id_set.contains(id)) {
        errors.push("order must be an exact permutation of the case element ids".to_string());
    }
    if comparisons.is_empty() {
        errors.push("comparisons must contain at least 1 cell".to_string());
    }

    for (key, value) in comparisons {
        let parts: Vec<&str> = key.split('-').collect();
        let valid_pair = if parts.len() == 2 {
            match (parts[0].parse::<usize>(), parts[1].parse::<usize>()) {
                (Ok(i), Ok(j)) => i < j && j < n,
                _ => false,
            }
        } else {
            false
        };
        if !valid_pair {
            errors.push(format!("key {key} is invalid (must be i-j with i < j < {n})"));
        } else if !matches!(value.as_str(), "V" | "A" | "X" | "O") {
            errors.push(format!("value of {key} must be one of V, A, X, O"));
        }
    }

    let mut missing = Vec::new();
    if submit {
        for i in 0..n {
            for j in (i + 1)..n {
                let k = format!("{i}-{j}");
                let ok = comparisons
                    .get(&k)
                    .map(|v| matches!(v.as_str(), "V" | "A" | "X" | "O"))
                    .unwrap_or(false);
                if !ok {
                    missing.push(k);
                }
            }
        }
    }

    ValidationOutcome { errors, missing }
}

pub fn to_reachability(comparisons: &HashMap<String, String>, n: usize) -> Vec<Vec<u8>> {
    let mut r = vec![vec![0u8; n]; n];
    for i in 0..n {
        r[i][i] = 1;
    }
    for (key, v) in comparisons {
        let parts: Vec<&str> = key.split('-').collect();
        if parts.len() == 2 {
            if let (Ok(i), Ok(j)) = (parts[0].parse::<usize>(), parts[1].parse::<usize>()) {
                if i < n && j < n {
                    if v == "V" || v == "X" {
                        r[i][j] = 1;
                    }
                    if v == "A" || v == "X" {
                        r[j][i] = 1;
                    }
                }
            }
        }
    }
    r
}

pub struct MajorityVoteResult {
    pub matrix: Vec<Vec<u8>>,
    pub ties: Vec<[usize; 2]>,
    pub score: f64,
}

pub fn majority_vote(matrices: &[Vec<Vec<u8>>], weights: &[f64]) -> MajorityVoteResult {
    let n = matrices.first().map(|m| m.len()).unwrap_or(0);
    let w: Vec<f64> = (0..matrices.len())
        .map(|k| {
            weights
                .get(k)
                .copied()
                .filter(|&x| x > 0.0)
                .unwrap_or(1.0)
        })
        .collect();
    let total: f64 = w.iter().sum();
    let mut matrix = vec![vec![0u8; n]; n];
    let mut ties = Vec::new();
    let mut unanimous = 0usize;

    for i in 0..n {
        for j in 0..n {
            if i == j {
                matrix[i][j] = 1;
                continue;
            }
            let share: f64 = matrices
                .iter()
                .enumerate()
                .map(|(k, m)| if m[i][j] != 0 { w[k] } else { 0.0 })
                .sum::<f64>()
                / total;
            if (share - 0.5).abs() < 1e-12 {
                ties.push([i, j]);
            } else if share > 0.5 {
                matrix[i][j] = 1;
            }
            let first = matrices[0][i][j];
            if matrices.iter().all(|m| m[i][j] == first) {
                unanimous += 1;
            }
        }
    }

    let score = if n > 1 {
        (unanimous as f64) / ((n * (n - 1)) as f64)
    } else {
        1.0
    };

    MajorityVoteResult {
        matrix,
        ties,
        score,
    }
}

pub fn transitive_closure(r: &[Vec<u8>]) -> Vec<Vec<u8>> {
    let mut t = r.to_vec();
    let n = t.len();
    for k in 0..n {
        for i in 0..n {
            if t[i][k] == 0 {
                continue;
            }
            for j in 0..n {
                if t[k][j] != 0 {
                    t[i][j] = 1;
                }
            }
        }
    }
    t
}

pub fn level_partition(r: &[Vec<u8>]) -> Vec<Vec<usize>> {
    let mut remaining: Vec<usize> = (0..r.len()).collect();
    let mut levels = Vec::new();
    while !remaining.is_empty() {
        let level: Vec<usize> = remaining
            .iter()
            .copied()
            .filter(|&i| remaining.iter().all(|&j| r[i][j] == 0 || r[j][i] != 0))
            .collect();
        if level.is_empty() {
            levels.push(remaining);
            break;
        }
        remaining.retain(|x| !level.contains(x));
        levels.push(level);
    }
    levels
}

pub fn digraph_edges(r: &[Vec<u8>]) -> Vec<[usize; 2]> {
    let n = r.len();
    let same_cycle = |a: usize, b: usize| r[a][b] != 0 && r[b][a] != 0;
    let mut edges = Vec::new();
    for i in 0..n {
        for j in 0..n {
            if i == j || r[i][j] == 0 {
                continue;
            }
            let implied = (0..n).any(|k| {
                k != i
                    && k != j
                    && r[i][k] != 0
                    && r[k][j] != 0
                    && !same_cycle(k, i)
                    && !same_cycle(k, j)
            });
            if !implied {
                edges.push([i, j]);
            }
        }
    }
    edges
}

pub fn to_ssim(r: &[Vec<u8>]) -> Vec<Vec<Option<String>>> {
    let n = r.len();
    (0..n)
        .map(|i| {
            (0..n)
                .map(|j| {
                    if j <= i {
                        None
                    } else if r[i][j] != 0 && r[j][i] != 0 {
                        Some("X".to_string())
                    } else if r[i][j] != 0 {
                        Some("V".to_string())
                    } else if r[j][i] != 0 {
                        Some("A".to_string())
                    } else {
                        Some("O".to_string())
                    }
                })
                .collect()
        })
        .collect()
}

pub fn compute_result(
    submissions: &[IsmSubmission],
    element_ids: &[String],
    weights: &[f64],
) -> Option<IsmResult> {
    if submissions.is_empty() {
        return None;
    }
    let n = element_ids.len();
    let matrices: Vec<Vec<Vec<u8>>> = submissions
        .iter()
        .map(|s| {
            let own = to_reachability(&s.comparisons, n);
            let pos = if s.order.is_empty() {
                element_ids
            } else {
                &s.order
            };
            let at: Vec<usize> = element_ids
                .iter()
                .map(|id| pos.iter().position(|x| x == id).unwrap_or(0))
                .collect();
            (0..n)
                .map(|p| (0..n).map(|q| own[at[p]][at[q]]).collect())
                .collect()
        })
        .collect();

    let vote = majority_vote(&matrices, weights);
    let final_r = transitive_closure(&vote.matrix);
    let mut transitive_cells = Vec::new();
    for i in 0..n {
        for j in 0..n {
            if final_r[i][j] != 0 && vote.matrix[i][j] == 0 {
                transitive_cells.push([i, j]);
            }
        }
    }

    let off_diag = if n > 1 { (n * (n - 1)) as f64 } else { 1.0 };
    let iterations = level_partition(&final_r)
        .into_iter()
        .enumerate()
        .map(|(k, lv)| IsmIteration {
            level: k + 1,
            elements: lv.into_iter().map(|i| element_ids[i].clone()).collect(),
        })
        .collect();

    let edges = digraph_edges(&final_r)
        .into_iter()
        .map(|[i, j]| [element_ids[i].clone(), element_ids[j].clone()])
        .collect();

    let expert_agreement = submissions
        .iter()
        .enumerate()
        .map(|(k, s)| {
            let mut same = 0usize;
            for i in 0..n {
                for j in 0..n {
                    if i != j && matrices[k][i][j] == vote.matrix[i][j] {
                        same += 1;
                    }
                }
            }
            ExpertAgreement {
                expert_id: s.expert_id.clone(),
                name: s.name.clone(),
                score: (same as f64) / off_diag,
            }
        })
        .collect();

    Some(IsmResult {
        element_order: element_ids.to_vec(),
        consensus: IsmConsensus {
            score: vote.score,
            ties: vote.ties,
            tie_rule: "zero".to_string(),
        },
        consensus_ssim: to_ssim(&vote.matrix),
        initial_reachability: vote.matrix,
        final_reachability: final_r,
        transitive_cells,
        iterations,
        digraph_edges: edges,
        expert_agreement,
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::micmac::from_reachability;

    #[test]
    fn contract_example_and_micmac() {
        let ids: Vec<String> = ["e1", "e2", "e3", "e4"].iter().map(|s| s.to_string()).collect();
        let mut ssim = HashMap::new();
        ssim.insert("0-1".into(), "V".into());
        ssim.insert("0-2".into(), "O".into());
        ssim.insert("0-3".into(), "V".into());
        ssim.insert("1-2".into(), "A".into());
        ssim.insert("1-3".into(), "O".into());
        ssim.insert("2-3".into(), "V".into());

        let sub = IsmSubmission {
            expert_id: "x".into(),
            name: Some("A".into()),
            order: ids.clone(),
            comparisons: ssim,
        };
        let payload = compute_result(&[sub], &ids, &[]).unwrap();
        let expected_r = vec![
            vec![1, 1, 0, 1],
            vec![0, 1, 0, 0],
            vec![0, 1, 1, 1],
            vec![0, 0, 0, 1],
        ];
        assert_eq!(payload.initial_reachability, expected_r);
        assert_eq!(payload.final_reachability, expected_r);
        assert!(payload.transitive_cells.is_empty());
        assert_eq!(payload.iterations[0].elements, vec!["e2", "e4"]);
        assert_eq!(payload.iterations[1].elements, vec!["e1", "e3"]);

        let m = from_reachability(&payload.final_reachability, &payload.element_order);
        assert_eq!(m.threshold, 2.0);
        assert_eq!(m.elements[0].quadrant, "independent");
        assert_eq!(m.elements[1].quadrant, "dependent");
    }

    #[test]
    fn transitivity_closure_adds_cell() {
        let ids: Vec<String> = ["a", "b", "c"].iter().map(|s| s.to_string()).collect();
        let mut cmp = HashMap::new();
        cmp.insert("0-1".into(), "V".into());
        cmp.insert("0-2".into(), "O".into());
        cmp.insert("1-2".into(), "V".into());
        let sub = IsmSubmission {
            expert_id: "x".into(),
            name: None,
            order: ids.clone(),
            comparisons: cmp,
        };
        let p = compute_result(&[sub], &ids, &[]).unwrap();
        assert_eq!(p.initial_reachability[0][2], 0);
        assert_eq!(p.final_reachability[0][2], 1);
        assert_eq!(p.transitive_cells, vec![[0, 2]]);
    }
}
