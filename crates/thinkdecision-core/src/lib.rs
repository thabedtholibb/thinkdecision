pub mod ahp;
pub mod anp;
pub mod fuzzy;
pub mod ism;
pub mod methods;
pub mod micmac;
pub mod synthesis;

use thiserror::Error;

#[derive(Debug, Error)]
pub enum CoreError {
    #[error("Supermatrix did not converge within {0} iterations")]
    SupermatrixNonConvergence(usize),
    #[error("Invalid input: {0}")]
    InvalidInput(String),
}
