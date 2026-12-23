use serde::{Deserialize, Serialize};

use crate::CoreError;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct LimitSupermatrixResult {
    pub limit: Vec<Vec<f64>>,
    pub iterations: usize,
    pub period: usize,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SupermatrixData {
    pub unweighted: Vec<Vec<f64>>,
    pub weighted: Vec<Vec<f64>>,
    pub limit: Vec<Vec<f64>>,
    #[serde(rename = "clusterWeight")]
    pub cluster_weight: f64,
    pub iterations: usize,
    pub period: usize,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AnpResult {
    #[serde(rename = "criteriaWeights")]
    pub criteria_weights: Vec<f64>,
    #[serde(rename = "alternativeScores")]
    pub alternative_scores: Vec<f64>,
    pub supermatrix: SupermatrixData,
}

fn mat_mul(a: &[Vec<f64>], b: &[Vec<f64>]) -> Vec<Vec<f64>> {
    let rows = a.len();
    let cols = b.first().map(|r| r.len()).unwrap_or(0);
    let inner = b.len();
    let mut out = vec![vec![0.0_f64; cols]; rows];
    for i in 0..rows {
        for k in 0..inner {
            let aik = a[i][k];
            if aik == 0.0 {
                continue;
            }
            for j in 0..cols {
                out[i][j] += aik * b[k][j];
            }
        }
    }
    out
}

fn max_abs_diff(a: &[Vec<f64>], b: &[Vec<f64>]) -> f64 {
    let mut diff = 0.0_f64;
    for (ra, rb) in a.iter().zip(b.iter()) {
        for (&va, &vb) in ra.iter().zip(rb.iter()) {
            diff = diff.max((va - vb).abs());
        }
    }
    diff
}

/// Limit of a column-stochastic supermatrix: W^k until consecutive powers agree.
/// If powers cycle with period `p`, returns the Cesàro mean of one cycle (Saaty, 2001).
pub fn limit_supermatrix(
    w: &[Vec<f64>],
    tol: f64,
    max_iter: usize,
) -> Result<LimitSupermatrixResult, CoreError> {
    let n = w.len();
    let mut hist: Vec<Vec<Vec<f64>>> = vec![w.to_vec()];

    for k in 1..max_iter {
        let next = mat_mul(hist.last().unwrap(), w);
        if max_abs_diff(&next, hist.last().unwrap()) < tol {
            return Ok(LimitSupermatrixResult {
                limit: next,
                iterations: k + 1,
                period: 1,
            });
        }
        hist.push(next.clone());
        if hist.len() > n + 1 {
            hist.remove(0);
        }
        for p in 2..hist.len() {
            if max_abs_diff(&next, &hist[hist.len() - 1 - p]) < tol {
                let cycle = &hist[hist.len() - p..];
                let mut mean = vec![vec![0.0_f64; n]; n];
                for m in cycle {
                    for i in 0..n {
                        for j in 0..n {
                            mean[i][j] += m[i][j] / (p as f64);
                        }
                    }
                }
                return Ok(LimitSupermatrixResult {
                    limit: mean,
                    iterations: k + 1,
                    period: p,
                });
            }
        }
    }
    Err(CoreError::SupermatrixNonConvergence(max_iter))
}

/// ANP synthesis for Goal -> Criteria (with inner dependence) -> Alternatives.
pub fn anp_synthesis(
    crit_weights: &[f64],
    inner_dep: &[Vec<f64>],
    alt_local: &[Vec<f64>],
    cluster_weight: f64,
) -> Result<AnpResult, CoreError> {
    let n = crit_weights.len();
    let m = alt_local.first().map(|r| r.len()).unwrap_or(0);
    let a = cluster_weight.clamp(0.01, 0.99);

    let aj: Vec<f64> = (0..n)
        .map(|j| {
            if inner_dep.iter().any(|row| row[j] > 0.0) {
                a
            } else {
                0.0
            }
        })
        .collect();

    let size = 1 + n + m;
    let mut unweighted = vec![vec![0.0_f64; size]; size];
    let mut weighted = vec![vec![0.0_f64; size]; size];

    for i in 0..n {
        unweighted[1 + i][0] = crit_weights[i];
        weighted[1 + i][0] = crit_weights[i];
    }
    for j in 0..n {
        for i in 0..n {
            unweighted[1 + i][1 + j] = inner_dep[i][j];
            weighted[1 + i][1 + j] = aj[j] * inner_dep[i][j];
        }
        for k in 0..m {
            unweighted[1 + n + k][1 + j] = alt_local[j][k];
            weighted[1 + n + k][1 + j] = (1.0 - aj[j]) * alt_local[j][k];
        }
    }
    for k in 0..m {
        unweighted[1 + n + k][1 + n + k] = 1.0;
        weighted[1 + n + k][1 + n + k] = 1.0;
    }

    let lim = limit_supermatrix(&weighted, 1e-10, 10_000)?;
    let alt: Vec<f64> = (0..m).map(|k| lim.limit[1 + n + k][0]).collect();
    let alt_sum: f64 = alt.iter().sum();
    let alt_denom = if alt_sum > 0.0 { alt_sum } else { 1.0 };

    // Effective criteria weights so sensitivity weighted-sum reproduces ANP scores.
    let mut reach = vec![0.0_f64; n];
    let mut v = crit_weights.to_vec();
    for _ in 0..10_000 {
        let max_v = v.iter().cloned().fold(0.0_f64, f64::max);
        if max_v <= 1e-15 {
            break;
        }
        for i in 0..n {
            reach[i] += v[i];
        }
        let next_v: Vec<f64> = (0..n)
            .map(|i| {
                (0..n)
                    .map(|j| aj[j] * inner_dep[i][j] * v[j])
                    .sum::<f64>()
            })
            .collect();
        v = next_v;
    }

    let c: Vec<f64> = (0..n).map(|j| (1.0 - aj[j]) * reach[j]).collect();
    let c_sum: f64 = c.iter().sum();
    let c_denom = if c_sum > 0.0 { c_sum } else { 1.0 };

    Ok(AnpResult {
        criteria_weights: c.into_iter().map(|x| x / c_denom).collect(),
        alternative_scores: alt.into_iter().map(|x| x / alt_denom).collect(),
        supermatrix: SupermatrixData {
            unweighted,
            weighted,
            limit: lim.limit,
            cluster_weight: a,
            iterations: lim.iterations,
            period: lim.period,
        },
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    fn approx(a: f64, b: f64, tol: f64) {
        assert!((a - b).abs() < tol, "expected {a} ≈ {b} (tol {tol})");
    }

    #[test]
    fn limit_2_cycle_cesaro_mean() {
        let w = vec![vec![0.0, 1.0], vec![1.0, 0.0]];
        let res = limit_supermatrix(&w, 1e-10, 10_000).unwrap();
        assert_eq!(res.period, 2);
        approx(res.limit[0][0], 0.5, 1e-5);
        approx(res.limit[0][1], 0.5, 1e-5);
        approx(res.limit[1][0], 0.5, 1e-5);
        approx(res.limit[1][1], 0.5, 1e-5);
    }

    #[test]
    fn anp_2_criterion_cycle() {
        let crit = vec![0.5, 0.3, 0.2];
        let alt_local = vec![vec![0.6, 0.4], vec![0.3, 0.7], vec![0.5, 0.5]];
        let inner = vec![vec![0.0, 1.0, 0.0], vec![1.0, 0.0, 0.0], vec![0.0, 0.0, 0.0]];
        let res = anp_synthesis(&crit, &inner, &alt_local, 0.5).unwrap();
        approx(res.alternative_scores[0], 0.47, 1e-2);
        approx(res.alternative_scores[1], 0.53, 1e-2);

        for k in 0..2 {
            let reconstructed: f64 = (0..3)
                .map(|j| res.criteria_weights[j] * alt_local[j][k])
                .sum();
            approx(reconstructed, res.alternative_scores[k], 1e-5);
        }
    }
}
