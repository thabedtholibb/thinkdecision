/* Utilities for AHP / ANP / Fuzzy + small shared helpers
   Exported to window so other Babel scripts can use them.        */

// ---------- Saaty RI table ----------
const RI_TABLE = [0, 0, 0, 0.58, 0.9, 1.12, 1.24, 1.32, 1.41, 1.45, 1.49, 1.51, 1.48, 1.56, 1.57, 1.59];

const EIGEN_TOL = 1e-12;
const EIGEN_MAX_ITER = 1000;

// Row geometric mean. Exact for consistent matrices; used as the starting
// vector of the power method below.
function rgmmPriorities(matrix) {
  const n = matrix.length;
  if (!n) return [];
  const geo = matrix.map(row => {
    const prod = row.reduce((a, v) => a * (v > 0 ? v : 1e-9), 1);
    return Math.pow(prod, 1 / n);
  });
  const sum = geo.reduce((a, b) => a + b, 0) || 1;
  return geo.map(g => g / sum);
}

// ---------- AHP: principal right eigenvector (Saaty's eigenvector method) by
// power iteration. Mirrors backend ahpService.getPriorities. ----------
function ahpPriorities(matrix) {
  const n = matrix.length;
  let w = rgmmPriorities(matrix);
  for (let k = 0; k < EIGEN_MAX_ITER && n > 1; k++) {
    const next = matrix.map(row => row.reduce((s, v, j) => s + v * w[j], 0));
    const sum = next.reduce((a, b) => a + b, 0) || 1;
    let diff = 0;
    for (let i = 0; i < n; i++) {
      next[i] /= sum;
      diff = Math.max(diff, Math.abs(next[i] - w[i]));
    }
    w = next;
    if (diff < EIGEN_TOL) break;
  }
  return w;
}

// lambda_max approx: average of (Aw)/w
function ahpLambdaMax(matrix, w) {
  const n = matrix.length;
  if (!n) return n;
  let sum = 0;
  for (let i = 0; i < n; i++) {
    const row = matrix[i];
    let aw = 0;
    for (let j = 0; j < n; j++) aw += row[j] * w[j];
    sum += aw / (w[i] || 1e-9);
  }
  return sum / n;
}

function ahpCRfromMatrix(matrix) {
  const n = matrix.length;
  if (n < 3) return { CI: 0, CR: 0, lambda: n };
  const w = ahpPriorities(matrix);
  const lambda = ahpLambdaMax(matrix, w);
  const CI = (lambda - n) / (n - 1);
  const RI = RI_TABLE[n] || 1.59;
  const CR = CI / RI;
  return { CI, CR, lambda, w };
}

// build full pairwise matrix from upper-triangular sparse object {`${i}-${j}`: value}
function buildMatrix(n, upper) {
  const M = Array.from({ length: n }, () => Array(n).fill(1));
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const v = upper[`${i}-${j}`];
      if (v && v > 0) {
        M[i][j] = v;
        M[j][i] = 1 / v;
      }
    }
  }
  return M;
}

// Detect which pairs have biggest impact on CR
function calculateCRImpact(matrix, itemNames = null) {
  const n = matrix.length;
  if (n < 3) return { topPairs: [], currentCR: 0 };

  const baseCR = ahpCRfromMatrix(matrix).CR;
  const impacts = [];

  // For each pair in upper triangle, test impact of slight adjustment
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const originalValue = matrix[i][j];

      // Test adjustments: multiply by 0.8 and 1.2
      const testValues = [originalValue * 0.8, originalValue * 1.2];
      let bestReduction = 0;

      for (const testVal of testValues) {
        if (testVal <= 0) continue;

        // Create modified matrix
        const testM = matrix.map(row => [...row]);
        testM[i][j] = testVal;
        testM[j][i] = 1 / testVal;

        const newCR = ahpCRfromMatrix(testM).CR;
        const reduction = baseCR - newCR;
        bestReduction = Math.max(bestReduction, reduction);
      }

      if (bestReduction > 0) {
        impacts.push({
          i,
          j,
          itemA: itemNames?.[i] || `Item ${i + 1}`,
          itemB: itemNames?.[j] || `Item ${j + 1}`,
          crReductionPotential: bestReduction,
          originalValue: originalValue
        });
      }
    }
  }

  // Sort by impact potential, take top 2
  const topPairs = impacts
    .sort((a, b) => b.crReductionPotential - a.crReductionPotential)
    .slice(0, 2);

  return { topPairs, currentCR: baseCR };
}

// ---------- Fuzzy Triangular: Chang's extent analysis (simplified) ----------
function tfnMul(a, b) { return [a[0]*b[0], a[1]*b[1], a[2]*b[2]]; }
function tfnAdd(a, b) { return [a[0]+b[0], a[1]+b[1], a[2]+b[2]]; }
function tfnInv(a)    { return [1/a[2], 1/a[1], 1/a[0]]; }

// Fuzzy priorities by Buckley's (1985) fuzzy geometric mean + centroid
// defuzzification. Mirrors backend ahpService.fuzzyPriorities (Chang's extent
// analysis is avoided — it can assign zero weights, Wang et al., 2008).
function fuzzyPriorities(tfnMatrix) {
  // tfnMatrix: n x n of [l,m,u]
  const n = tfnMatrix.length;
  if (!n) return [];

  // r_i = (prod_j a_ij)^(1/n), component-wise on (l, m, u)
  const r = tfnMatrix.map(row =>
    [0, 1, 2].map(k => Math.pow(row.reduce((p, tfn) => p * tfn[k], 1), 1 / n))
  );

  // w_i = r_i ⊗ (sum_k r_k)^-1
  const totalInv = tfnInv(r.reduce((acc, tfn) => tfnAdd(acc, tfn), [0, 0, 0]));
  const S = r.map(ri => tfnMul(ri, totalInv));

  // Defuzzify by centroid (l+m+u)/3, then normalize
  const centroids = S.map(s => (s[0] + s[1] + s[2]) / 3);
  const sum = centroids.reduce((a,b)=>a+b,0) || 1;
  return centroids.map(c => c / sum);
}

// ---------- Aggregation ----------
// AIJ: geometric mean of judgments across experts (per cell), then compute priorities
function aggregateAIJ(matricesByExpert) {
  if (!matricesByExpert.length) return [];
  const n = matricesByExpert[0].length;
  const out = Array.from({ length: n }, () => Array(n).fill(1));
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      const prod = matricesByExpert.reduce((p, M) => p * M[i][j], 1);
      out[i][j] = Math.pow(prod, 1 / matricesByExpert.length);
    }
  }
  return out;
}

// AIP (Forman & Peniwati, 1998): weighted ARITHMETIC mean of each expert's
// own priority vector — not a geometric mean of judgments (that's AIJ).
function aggregateAIP(priorityVectors, weights) {
  if (!priorityVectors.length) return [];
  const n = priorityVectors[0].length;
  const ws = weights || priorityVectors.map(() => 1 / priorityVectors.length);
  const wsSum = ws.reduce((a,b)=>a+b,0) || 1;
  const wn = ws.map(w => w / wsSum);
  const out = Array(n).fill(0).map((_, i) =>
    priorityVectors.reduce((s, vec, k) => s + wn[k] * (vec[i] || 0), 0)
  );
  const s = out.reduce((a,b)=>a+b,0) || 1;
  return out.map(v => v / s);
}

// ---------- Helpers ----------
const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));

function fmtPct(x, d=1) { return (x * 100).toFixed(d) + '%'; }
function fmtNum(x, d=0) { return parseFloat(x).toFixed(d); }

// Deadline helpers
function getDeadlineStatus(deadline) {
  if (!deadline) return { status: 'none', hoursLeft: null, isDue: false, isOverdue: false };
  const deadlineDate = new Date(deadline);
  const now = new Date();
  const hoursLeft = Math.ceil((deadlineDate - now) / 3600000);

  return {
    status: hoursLeft < 0 ? 'overdue' : hoursLeft < 24 ? 'urgent' : hoursLeft < 72 ? 'warning' : 'ok',
    hoursLeft: Math.max(0, hoursLeft),
    isDue: hoursLeft > 0 && hoursLeft < 24,
    isOverdue: hoursLeft < 0,
    daysLeft: Math.ceil(hoursLeft / 24)
  };
}

// Plain helpers (not components) can't use the hook; AppContext publishes the
// active language on window during render (and mirrors it on <html lang>).
function uiLang() {
  const active = window.__DECIDEAI_LANG__ || document.documentElement.lang;
  return active === 'id' ? 'id' : 'en';
}

function formatDeadlineMessage(deadline) {
  const status = getDeadlineStatus(deadline);
  const lang = uiLang();
  if (status.isOverdue) return translate('deadline.overdueHours', lang, { n: Math.abs(status.hoursLeft) });
  if (status.isDue) return translate('deadline.inHours', lang, { n: status.hoursLeft });
  if (status.status === 'warning') return translate('deadline.inDays', lang, { n: status.daysLeft });
  return translate('deadline.on', lang, { date: new Date(deadline).toLocaleDateString(lang === 'id' ? 'id-ID' : 'en-US') });
}
function classNames(...xs) { return xs.filter(Boolean).join(' '); }

// Saaty 1..9 + reciprocals as steps
const SAATY_STEPS = [1/9,1/8,1/7,1/6,1/5,1/4,1/3,1/2, 1, 2,3,4,5,6,7,8,9];
function saatyLabel(v) {
  const lang = uiLang();
  if (v === 1) return translate('saatyLabel.equal', lang);
  if (v >= 9 || v <= 1/9) return translate('saatyLabel.absolute', lang);
  if (v >= 7 || v <= 1/7) return translate('saatyLabel.veryStrong', lang);
  if (v >= 5 || v <= 1/5) return translate('saatyLabel.strong', lang);
  if (v >= 3 || v <= 1/3) return translate('saatyLabel.moderate', lang);
  return translate('saatyLabel.slight', lang);
}
function saatyToFraction(v) {
  if (v >= 1) return Math.round(v).toString();
  return '1/' + Math.round(1/v).toString();
}

// Validation helpers for real-time form validation
const validators = {
  required: (val) => {
    return !val || !val.toString().trim() ? tx('Wajib diisi') : null;
  },
  email: (val) => {
    if (!val) return null;
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val) ? null : tx('Email tidak valid');
  },
  minLength: (min) => (val) => {
    return !val || val.length < min ? `${tx('Minimal')} ${min} ${tx('karakter')}` : null;
  },
  maxLength: (max) => (val) => {
    return val && val.length > max ? `${tx('Maksimal')} ${max} ${tx('karakter')}` : null;
  },
  minValue: (min) => (val) => {
    return val && Number(val) < min ? `${tx('Minimal')} ${min}` : null;
  },
  maxValue: (max) => (val) => {
    return val && Number(val) > max ? `${tx('Maksimal')} ${max}` : null;
  },
  future: (val) => {
    if (!val) return null;
    return new Date(val) > new Date() ? null : tx('Harus tanggal di masa depan');
  },
  minItems: (min) => (arr) => {
    return !arr || arr.length < min ? `${tx('Minimal')} ${min} ${tx('item')}` : null;
  },
  maxItems: (max) => (arr) => {
    return arr && arr.length > max ? `${tx('Maksimal')} ${max} ${tx('item')}` : null;
  },
  cr: (val) => {
    if (!val || isNaN(Number(val))) return null;
    const crNum = Number(val);
    if (crNum > 0.15) return tx('CR terlalu tinggi (>0.15)');
    if (crNum > 0.10) return 'warning'; // Return warning state
    return null;
  },
};

// Debounce helper for validation
function debounce(fn, delay = 300) {
  let timeoutId;
  return (...args) => {
    clearTimeout(timeoutId);
    timeoutId = setTimeout(() => fn(...args), delay);
  };
}

// ---------- Method codes ----------
// Accepts canonical codes (FUZZY_AHP) and legacy labels ('Fuzzy AHP').
// Built-in metadata mirrors GET /methods; used when the request fails.
const METHOD_META = [
  { code:'AHP', label:'AHP (Analytical Hierarchy Process)', description:'A simple hierarchy without cross-dependencies. The most common method for multi-criteria decision making.', structure_tier:'two_tier', judgment_shape:'ratio_matrix', result_shape:'ranking', max_elements:20, is_selectable:true },
  { code:'ANP', label:'ANP (Analytic Network Process)', description:'Allows dependencies and feedback between elements. Suited to complex decisions with interdependent relationships.', structure_tier:'two_tier', judgment_shape:'ratio_matrix', result_shape:'network_ranking', max_elements:20, is_selectable:true },
  { code:'FUZZY_AHP', label:'Fuzzy AHP', description:"AHP with Triangular Fuzzy Numbers to capture uncertainty and experts' linguistic judgments.", structure_tier:'two_tier', judgment_shape:'fuzzy_ratio_matrix', result_shape:'ranking', max_elements:20, is_selectable:true },
  { code:'FUZZY_ANP', label:'Fuzzy ANP', description:'A combination of ANP and fuzzy logic for scenarios with high uncertainty and complex relationships between criteria.', structure_tier:'two_tier', judgment_shape:'fuzzy_ratio_matrix', result_shape:'network_ranking', max_elements:20, is_selectable:true },
  { code:'ISM', label:'ISM', description:'Interpretive Structural Modelling: maps influence relations between elements into a level hierarchy.', structure_tier:'single_tier', judgment_shape:'binary_relation_matrix', result_shape:'level_partition', max_elements:40, is_selectable:true },
  { code:'MICMAC', label:'MICMAC', description:'Analysis of driving power and dependence power from ISM results.', structure_tier:'single_tier', judgment_shape:null, result_shape:'quadrant_scatter', max_elements:40, is_selectable:false },
];
const METHOD_LABELS = { AHP:'AHP', ANP:'ANP', FUZZY_AHP:'Fuzzy AHP', FUZZY_ANP:'Fuzzy ANP', ISM:'ISM', MICMAC:'MICMAC' };
function normMethod(m) { return String(m || '').trim().toUpperCase().replace(/[\s-]+/g, '_'); }
function isFuzzyMethod(m) { return normMethod(m).startsWith('FUZZY_'); }
function isAnpMethod(m) { const k = normMethod(m); return k === 'ANP' || k === 'FUZZY_ANP'; }
function methodLabel(m) { return METHOD_LABELS[normMethod(m)] || m || ''; }
// Descriptions come from GET /methods in Indonesian; translate by code so
// the wizard follows the UI language. Unknown codes fall back to `fallback`.
function methodDescription(code, lang, fallback = '') {
  const key = `method.${normMethod(code)}.description`;
  const s = translate(key, lang);
  return s === key ? fallback : s;
}
function methodMeta(m, list = METHOD_META) {
  const k = normMethod(m) || 'AHP';
  return list.find(x => x.code === k) || METHOD_META.find(x => x.code === k) || METHOD_META[0];
}


// ---------- Publication-grade Multi-Sheet Excel Workbook (.xls SpreadsheetML) ----------
function xmlEscape(val) {
  return String(val ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');
}

function downloadExcelWorkbook(filename, sheets) {
  const sanitizeSheetName = (name, idx) => {
    const clean = String(name || `Sheet${idx + 1}`).replace(/[\\/?*[\]:]/g, ' ').trim().slice(0, 31);
    return clean || `Sheet${idx + 1}`;
  };
  const worksheetsXml = (sheets || []).map((sh, idx) => {
    const rowsXml = (sh.rows || []).map((row, rIdx) => {
      const isHeader = sh.headerRows ? sh.headerRows.includes(rIdx) : rIdx === 0;
      const cellsXml = (row || []).map(cell => {
        const isNum = typeof cell === "number" && Number.isFinite(cell);
        const styleAttr = isHeader ? ' ss:StyleID="hdr"' : "";
        const type = isNum ? "Number" : "String";
        return `<Cell${styleAttr}><Data ss:Type="${type}">${xmlEscape(isNum ? cell : (cell ?? ""))}</Data></Cell>`;
      }).join("");
      return `<Row>${cellsXml}</Row>`;
    }).join("\n");
    return `<Worksheet ss:Name="${xmlEscape(sanitizeSheetName(sh.name, idx))}"><Table>${rowsXml}</Table></Worksheet>`;
  }).join("\n");

  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<?mso-application progid="Excel.Sheet"?>',
    '<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">',
    '  <Styles>',
    '    <Style ss:ID="Default" ss:Name="Normal"><Font ss:FontName="Calibri" ss:Size="11"/></Style>',
    '    <Style ss:ID="hdr"><Font ss:FontName="Calibri" ss:Size="11" ss:Bold="1" ss:Color="#FFFFFF"/><Interior ss:Color="#4F46E5" ss:Pattern="Solid"/></Style>',
    '  </Styles>',
    worksheetsXml,
    '</Workbook>',
  ].join("\n");

  const finalName = filename.endsWith(".xls") ? filename : `${filename}.xls`;
  if (typeof window.saveAppFile === "function") {
    return window.saveAppFile(finalName, xml, "application/vnd.ms-excel;charset=utf-8;");
  }
  const blob = new Blob([xml], { type: "application/vnd.ms-excel;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = finalName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
Object.assign(window, {
  downloadExcelWorkbook,
  RI_TABLE, ahpPriorities, rgmmPriorities, ahpLambdaMax, ahpCRfromMatrix, buildMatrix, calculateCRImpact,
  tfnMul, tfnAdd, tfnInv, fuzzyPriorities,
  aggregateAIJ, aggregateAIP,
  clamp, fmtPct, fmtNum, classNames, SAATY_STEPS, saatyLabel, saatyToFraction,
  getDeadlineStatus, formatDeadlineMessage,
  validators, debounce,
  METHOD_META, normMethod, isFuzzyMethod, isAnpMethod, methodLabel, methodMeta, methodDescription, uiLang,
});
