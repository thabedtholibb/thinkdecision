use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct MicmacElement {
    pub id: String,
    pub driving: usize,
    pub dependence: usize,
    pub quadrant: String,
    pub on_boundary: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct MicmacResult {
    pub source_analysis: String,
    pub threshold: f64,
    pub elements: Vec<MicmacElement>,
}

pub fn from_reachability(r: &[Vec<u8>], element_order: &[String]) -> MicmacResult {
    let n = r.len();
    let threshold = (n as f64) / 2.0;
    let elements = element_order
        .iter()
        .enumerate()
        .map(|(i, id)| {
            let driving: usize = r[i].iter().map(|&v| v as usize).sum();
            let dependence: usize = r.iter().map(|row| row[i] as usize).sum();
            let high_drv = (driving as f64) >= threshold;
            let high_dep = (dependence as f64) >= threshold;
            let quadrant = match (high_drv, high_dep) {
                (false, false) => "autonomous",
                (false, true) => "dependent",
                (true, true) => "linkage",
                (true, false) => "independent",
            }
            .to_string();
            let on_boundary = ((driving as f64) - threshold).abs() < 1e-12
                || ((dependence as f64) - threshold).abs() < 1e-12;
            MicmacElement {
                id: id.clone(),
                driving,
                dependence,
                quadrant,
                on_boundary,
            }
        })
        .collect();

    MicmacResult {
        source_analysis: "ISM".to_string(),
        threshold,
        elements,
    }
}
