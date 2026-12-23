use crate::ahp::MatrixCell;

pub fn tfn_mul(a: [f64; 3], b: [f64; 3]) -> [f64; 3] {
    [a[0] * b[0], a[1] * b[1], a[2] * b[2]]
}

pub fn tfn_add(a: [f64; 3], b: [f64; 3]) -> [f64; 3] {
    [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
}

pub fn tfn_inv(a: [f64; 3]) -> [f64; 3] {
    [1.0 / a[2], 1.0 / a[1], 1.0 / a[0]]
}

/// Weighted geometric mean of TFN matrices (Fuzzy AIJ).
pub fn aggregate_fuzzy_aij(
    matrices: &[Vec<Vec<MatrixCell>>],
    weights: Option<&[f64]>,
) -> Vec<Vec<[f64; 3]>> {
    if matrices.is_empty() {
        return vec![];
    }
    let n = matrices[0].len();
    let num = matrices.len();
    let mut out = vec![vec![[1.0, 1.0, 1.0]; n]; n];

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
            let (mut l_sum, mut m_sum, mut u_sum) = (0.0_f64, 0.0_f64, 0.0_f64);
            for (k, mat) in matrices.iter().enumerate() {
                let tfn = mat[i][j].as_tfn();
                let w = norm.as_ref().map(|nw| nw[k]).unwrap_or(1.0 / (num as f64));
                l_sum += w * tfn[0].max(1e-9).ln();
                m_sum += w * tfn[1].max(1e-9).ln();
                u_sum += w * tfn[2].max(1e-9).ln();
            }
            out[i][j] = [l_sum.exp(), m_sum.exp(), u_sum.exp()];
        }
    }
    out
}

/// Buckley's (1985) fuzzy geometric mean + centroid defuzzification.
pub fn fuzzy_priorities(tfn_matrix: &[Vec<[f64; 3]>]) -> Vec<f64> {
    let n = tfn_matrix.len();
    if n == 0 {
        return vec![];
    }
    let inv_n = 1.0 / (n as f64);

    let r: Vec<[f64; 3]> = tfn_matrix
        .iter()
        .map(|row| {
            let mut out = [1.0; 3];
            for k in 0..3 {
                let prod = row.iter().fold(1.0_f64, |p, tfn| p * tfn[k]);
                out[k] = prod.powf(inv_n);
            }
            out
        })
        .collect();

    let total = r.iter().fold([0.0, 0.0, 0.0], |acc, &t| tfn_add(acc, t));
    let total_inv = tfn_inv(total);
    let centroids: Vec<f64> = r
        .into_iter()
        .map(|ri| {
            let s = tfn_mul(ri, total_inv);
            (s[0] + s[1] + s[2]) / 3.0
        })
        .collect();

    let sum: f64 = centroids.iter().sum();
    let denom = if sum > 0.0 { sum } else { 1.0 };
    centroids.into_iter().map(|c| c / denom).collect()
}

/// Defuzzify by modal value `m` to keep reciprocal consistency for CR.
pub fn defuzzify_matrix(tfn_matrix: &[Vec<[f64; 3]>]) -> Vec<Vec<f64>> {
    tfn_matrix
        .iter()
        .map(|row| row.iter().map(|tfn| tfn[1]).collect())
        .collect()
}

/// Standard triangular fuzzification of a crisp Saaty value.
pub fn fuzzify_value(x: f64) -> [f64; 3] {
    if (x - 1.0).abs() < 1e-12 {
        return [1.0, 1.0, 1.0];
    }
    if x > 1.0 {
        return [(x - 1.0).max(1.0), x, (x + 1.0).min(9.0)];
    }
    let inv = 1.0 / x;
    let tfn = [(inv - 1.0).max(1.0), inv, (inv + 1.0).min(9.0)];
    [1.0 / tfn[2], 1.0 / tfn[1], 1.0 / tfn[0]]
}

pub fn fuzzify_matrix(matrix: &[Vec<MatrixCell>]) -> Vec<Vec<[f64; 3]>> {
    matrix
        .iter()
        .map(|row| {
            row.iter()
                .map(|cell| match cell {
                    MatrixCell::Tfn(t) => *t,
                    MatrixCell::Crisp(v) => fuzzify_value(*v),
                })
                .collect()
        })
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    fn approx(a: f64, b: f64, tol: f64) {
        assert!((a - b).abs() < tol, "expected {a} ≈ {b} (tol {tol})");
    }

    #[test]
    fn fuzzify_one() {
        assert_eq!(fuzzify_value(1.0), [1.0, 1.0, 1.0]);
    }

    #[test]
    fn buckley_saaty_3x3() {
        let crisp = vec![
            vec![MatrixCell::Crisp(1.0), MatrixCell::Crisp(3.0), MatrixCell::Crisp(5.0)],
            vec![MatrixCell::Crisp(1.0 / 3.0), MatrixCell::Crisp(1.0), MatrixCell::Crisp(3.0)],
            vec![MatrixCell::Crisp(1.0 / 5.0), MatrixCell::Crisp(1.0 / 3.0), MatrixCell::Crisp(1.0)],
        ];
        let weights = fuzzy_priorities(&fuzzify_matrix(&crisp));
        approx(weights[0], 0.6295, 1e-3);
        approx(weights[1], 0.2632, 1e-3);
        approx(weights[2], 0.1073, 1e-3);
    }

    #[test]
    fn buckley_never_zeroes_weak_criterion() {
        let tfn_matrix = vec![
            vec![[1.0, 1.0, 1.0], [4.0, 5.0, 6.0], [6.0, 7.0, 8.0]],
            vec![[1.0 / 6.0, 1.0 / 5.0, 1.0 / 4.0], [1.0, 1.0, 1.0], [2.0, 3.0, 4.0]],
            vec![[1.0 / 8.0, 1.0 / 7.0, 1.0 / 6.0], [1.0 / 4.0, 1.0 / 3.0, 1.0 / 2.0], [1.0, 1.0, 1.0]],
        ];
        let weights = fuzzy_priorities(&tfn_matrix);
        assert!(weights.iter().all(|&w| w > 0.0));
    }
}
