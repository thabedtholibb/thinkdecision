use serde::{Deserialize, Serialize};

pub const RI_TABLE: [f64; 16] = [
    0.0, 0.0, 0.0, 0.58, 0.90, 1.12, 1.24, 1.32, 1.41, 1.45, 1.49, 1.51, 1.48, 1.56, 1.57, 1.59,
];

const EIGEN_TOL: f64 = 1e-12;
const EIGEN_MAX_ITER: usize = 1000;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CrResult {
    #[serde(rename = "CR")]
    pub cr: f64,
    #[serde(rename = "CI")]
    pub ci: f64,
    pub lambda: f64,
    pub weights: Vec<f64>,
}

/// Cell value in a pairwise comparison matrix: either crisp `f64` or TFN `[l, m, u]`.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(untagged)]
pub enum MatrixCell {
    Crisp(f64),
    Tfn([f64; 3]),
}

impl MatrixCell {
    pub fn crisp_centroid(&self) -> f64 {
        match self {
            MatrixCell::Crisp(v) => *v,
            MatrixCell::Tfn([l, m, u]) => (l + m + u) / 3.0,
        }
    }

    pub fn modal(&self) -> f64 {
        match self {
            MatrixCell::Crisp(v) => *v,
            MatrixCell::Tfn([_, m, _]) => *m,
        }
    }

    pub fn as_tfn(&self) -> [f64; 3] {
        match self {
            MatrixCell::Crisp(v) => [*v, *v, *v],
            MatrixCell::Tfn(t) => *t,
        }
    }
}

/// Row geometric mean. Exact for consistent matrices; used as starting vector
/// for power iteration.
pub fn rgmm_priorities(matrix: &[Vec<f64>]) -> Vec<f64> {
    let n = matrix.len();
    if n == 0 {
        return vec![];
    }

    let geo: Vec<f64> = matrix
        .iter()
        .map(|row| {
            let prod = row
                .iter()
                .fold(1.0_f64, |acc, &v| acc * if v > 0.0 { v } else { 1e-9 });
            prod.powf(1.0 / (n as f64))
        })
        .collect();

    let sum: f64 = geo.iter().sum();
    let denom = if sum > 0.0 { sum } else { 1.0 };
    geo.into_iter().map(|g| g / denom).collect()
}

/// Principal right eigenvector (Saaty's eigenvector method) by power iteration.
pub fn get_priorities(matrix: &[Vec<f64>]) -> Vec<f64> {
    let n = matrix.len();
    let mut w = rgmm_priorities(matrix);
    if n <= 1 {
        return w;
    }

    for _ in 0..EIGEN_MAX_ITER {
        let mut next: Vec<f64> = matrix
            .iter()
            .map(|row| row.iter().enumerate().map(|(j, &v)| v * w[j]).sum::<f64>())
            .collect();
        let sum: f64 = next.iter().sum();
        let denom = if sum > 0.0 { sum } else { 1.0 };
        let mut diff = 0.0_f64;
        for i in 0..n {
            next[i] /= denom;
            diff = diff.max((next[i] - w[i]).abs());
        }
        w = next;
        if diff < EIGEN_TOL {
            break;
        }
    }
    w
}

pub fn get_lambda_max(matrix: &[Vec<f64>], w: &[f64]) -> f64 {
    let n = matrix.len();
    if n == 0 {
        return 0.0;
    }
    let mut sum = 0.0_f64;
    for (i, row) in matrix.iter().enumerate() {
        let aw: f64 = row.iter().enumerate().map(|(j, &v)| v * w[j]).sum();
        let wi = if w[i] != 0.0 { w[i] } else { 1e-9 };
        sum += aw / wi;
    }
    sum / (n as f64)
}

pub fn calculate_cr(matrix: &[Vec<f64>]) -> CrResult {
    let n = matrix.len();
    let weights = get_priorities(matrix);
    if n < 3 {
        return CrResult {
            cr: 0.0,
            ci: 0.0,
            lambda: n as f64,
            weights,
        };
    }

    let lambda = get_lambda_max(matrix, &weights);
    let ci = (lambda - (n as f64)) / ((n - 1) as f64);
    let ri = RI_TABLE.get(n).copied().unwrap_or(1.59);
    let cr = (ci / ri).max(0.0);

    CrResult {
        cr,
        ci,
        lambda,
        weights,
    }
}

/// Weighted geometric mean of pairwise matrices (AIJ).
pub fn aggregate_aij(matrices: &[Vec<Vec<MatrixCell>>], weights: Option<&[f64]>) -> Vec<Vec<f64>> {
    if matrices.is_empty() {
        return vec![];
    }
    let n = matrices[0].len();
    let num = matrices.len();
    let mut out = vec![vec![1.0_f64; n]; n];

    let norm: Option<Vec<f64>> = weights.and_then(|ws| {
        if ws.len() == num {
            let sum: f64 = ws.iter().map(|&w| if w > 0.0 { w } else { 0.0 }).sum();
            if sum > 0.0 {
                return Some(
                    ws.iter()
                        .map(|&w| (if w > 0.0 { w } else { 0.0 }) / sum)
                        .collect(),
                );
            }
        }
        None
    });

    for i in 0..n {
        for j in 0..n {
            if let Some(ref nw) = norm {
                let mut log_sum = 0.0_f64;
                for (k, mat) in matrices.iter().enumerate() {
                    log_sum += nw[k] * mat[i][j].crisp_centroid().max(1e-9).ln();
                }
                out[i][j] = log_sum.exp();
            } else {
                let prod = matrices
                    .iter()
                    .fold(1.0_f64, |p, mat| p * mat[i][j].crisp_centroid().max(1e-9));
                out[i][j] = prod.powf(1.0 / (num as f64));
            }
        }
    }
    out
}

/// Weighted arithmetic mean of individual priority vectors (AIP).
pub fn aggregate_aip(priority_vectors: &[Vec<f64>], weights: Option<&[f64]>) -> Vec<f64> {
    if priority_vectors.is_empty() {
        return vec![];
    }
    let n = priority_vectors[0].len();
    let num = priority_vectors.len();
    let norm: Vec<f64> = match weights {
        Some(ws) if ws.len() == num => {
            let sum: f64 = ws.iter().map(|&w| if w > 0.0 { w } else { 0.0 }).sum();
            if sum > 0.0 {
                ws.iter()
                    .map(|&w| (if w > 0.0 { w } else { 0.0 }) / sum)
                    .collect()
            } else {
                vec![1.0 / (num as f64); num]
            }
        }
        _ => vec![1.0 / (num as f64); num],
    };

    let mut out = vec![0.0_f64; n];
    for (k, vec) in priority_vectors.iter().enumerate() {
        for i in 0..n.min(vec.len()) {
            out[i] += norm[k] * vec[i];
        }
    }
    let sum: f64 = out.iter().sum();
    if sum > 0.0 {
        for v in &mut out {
            *v /= sum;
        }
    }
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    fn approx(a: f64, b: f64, tol: f64) {
        assert!((a - b).abs() < tol, "expected {a} ≈ {b} (tol {tol})");
    }

    #[test]
    fn consistent_3x3_matrix_has_zero_cr() {
        let matrix = vec![
            vec![1.0, 2.0, 4.0],
            vec![0.5, 1.0, 2.0],
            vec![0.25, 0.5, 1.0],
        ];
        let res = calculate_cr(&matrix);
        approx(res.cr, 0.0, 1e-5);
        approx(res.weights.iter().sum(), 1.0, 1e-5);
    }

    #[test]
    fn inconsistent_3x3_exceeds_threshold() {
        let matrix = vec![
            vec![1.0, 9.0, 1.0 / 9.0],
            vec![1.0 / 9.0, 1.0, 9.0],
            vec![9.0, 1.0 / 9.0, 1.0],
        ];
        let res = calculate_cr(&matrix);
        assert!(res.cr > 0.1);
    }

    #[test]
    fn canonical_saaty_3x3() {
        let matrix = vec![
            vec![1.0, 3.0, 5.0],
            vec![1.0 / 3.0, 1.0, 3.0],
            vec![1.0 / 5.0, 1.0 / 3.0, 1.0],
        ];
        let res = calculate_cr(&matrix);
        approx(res.weights[0], 0.6370, 1e-3);
        approx(res.weights[1], 0.2583, 1e-3);
        approx(res.weights[2], 0.1047, 1e-3);
        approx(res.cr, 0.0332, 1e-3);
    }

    #[test]
    fn inconsistent_4x4() {
        let matrix = vec![
            vec![1.0, 3.0, 1.0 / 5.0, 7.0],
            vec![1.0 / 3.0, 1.0, 5.0, 1.0 / 3.0],
            vec![5.0, 1.0 / 5.0, 1.0, 9.0],
            vec![1.0 / 7.0, 3.0, 1.0 / 9.0, 1.0],
        ];
        let res = calculate_cr(&matrix);
        approx(res.weights[0], 0.2525, 1e-3);
        approx(res.weights[1], 0.2696, 1e-3);
        approx(res.weights[2], 0.3514, 1e-3);
        approx(res.weights[3], 0.1265, 1e-3);
        approx(res.cr, 1.4766, 1e-3);
    }

    #[test]
    fn aij_identical_matrices() {
        let m = vec![
            vec![MatrixCell::Crisp(1.0), MatrixCell::Crisp(2.0)],
            vec![MatrixCell::Crisp(0.5), MatrixCell::Crisp(1.0)],
        ];
        let res = aggregate_aij(&[m.clone(), m], None);
        approx(res[0][1], 2.0, 1e-5);
        approx(res[1][0], 0.5, 1e-5);
    }
}
