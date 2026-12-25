/* Multi-Modal Elicitation Tools (shared by Web & Desktop):
 * 1. Printable Questionnaire (PDF / Print-ready HTML)
 * 2. Excel / CSV Template Export & Import (comma, semicolon, or tab delimited)
 * 3. Facilitator / Proxy Entry Modal with live CR check & data provenance
 */

function buildCaseLevels(caseData) {
  if (!caseData) return [];
  const method = normMethod(caseData.method || 'AHP');
  const allCriteria = caseData.criteria || [];
  const topCriteria = allCriteria.filter(c => !c.parent_criteria_id && (c.level === 1 || c.level === undefined));
  const alts = caseData.alternatives || [];

  if (method === 'ISM') {
    return [{
      levelId: 'structure',
      label: 'SSIM Matrix',
      items: topCriteria.map(c => ({ id: String(c.id), name: c.name })),
      isIsm: true,
    }];
  }

  const levels = [];
  if (topCriteria.length >= 2) {
    levels.push({
      levelId: 'crit',
      label: 'Criteria vs Goal',
      items: topCriteria.map(c => ({ id: String(c.id), name: c.name })),
      isIsm: false,
    });
  }

  topCriteria.forEach(c => {
    const subs = allCriteria.filter(s => String(s.parent_criteria_id) === String(c.id));
    if (subs.length >= 2) {
      levels.push({
        levelId: `sub-${c.id}`,
        label: `Sub-Criteria · ${c.name}`,
        items: subs.map(s => ({ id: String(s.id), name: s.name })),
        isIsm: false,
      });
    }
  });

  if (alts.length >= 2) {
    topCriteria.forEach(c => {
      levels.push({
        levelId: `alt-${c.id}`,
        label: `Alternatives · ${c.name}`,
        items: alts.map(a => ({ id: String(a.id), name: a.name })),
        isIsm: false,
      });
    });
  }

  return levels;
}

function makeIdentityMatrix(n) {
  return Array.from({ length: n }, () => Array(n).fill(1));
}

function downloadTextBlob(filename, content, mime) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function csvEscape(v) {
  const s = String(v ?? '');
  return /[",;\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function downloadExcelTemplate(caseData, lang = 'en') {
  const levels = buildCaseLevels(caseData);
  const isIsm = normMethod(caseData?.method) === 'ISM';
  const rows = [];
  if (isIsm) {
    rows.push(['level_id', 'level_label', 'element_i', 'element_j', 'relation_V_A_X_O']);
    levels.forEach(lv => {
      for (let i = 0; i < lv.items.length; i++) {
        for (let j = i + 1; j < lv.items.length; j++) {
          rows.push([lv.levelId, lv.label, lv.items[i].name, lv.items[j].name, 'O']);
        }
      }
    });
  } else {
    rows.push(['level_id', 'level_label', 'item_a', 'item_b', 'dominant_side', 'intensity_1_to_9']);
    levels.forEach(lv => {
      for (let i = 0; i < lv.items.length; i++) {
        for (let j = i + 1; j < lv.items.length; j++) {
          rows.push([lv.levelId, lv.label, lv.items[i].name, lv.items[j].name, 'EQUAL', '1']);
        }
      }
    });
  }

  // UTF-8 BOM so Microsoft Excel opens Unicode/Indonesian characters cleanly
  const csv = '\uFEFF' + rows.map(r => r.map(csvEscape).join(',')).join('\r\n');
  const slug = (caseData?.name || (lang === 'id' ? 'kuesioner' : 'questionnaire')).replace(/\s+/g, '_');
  downloadTextBlob(`${slug}_template.csv`, csv, 'text/csv;charset=utf-8;');
}

function splitCsvLine(line, delimiter) {
  const out = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') { cur += '"'; i++; }
      else inQuotes = !inQuotes;
    } else if (ch === delimiter && !inQuotes) {
      out.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur.trim());
  return out;
}

function parseExcelCsvImport(rawText, levels, isIsm) {
  const clean = String(rawText || '').replace(/^\uFEFF/, '').trim();
  const lines = clean.split(/\r?\n/).filter(l => l.trim().length > 0);
  if (lines.length < 2) {
    return { matricesByLevel: {}, ismMap: {}, matchedRows: 0, warnings: ['Empty or header-only CSV file'] };
  }

  // Auto-detect delimiter (comma, semicolon for Indonesian/EU Excel, or tab)
  const headerLine = lines[0];
  const delimiter = headerLine.includes('\t') ? '\t'
    : (headerLine.split(';').length > headerLine.split(',').length ? ';' : ',');

  const levelMap = new Map(levels.map(lv => [lv.levelId, lv]));
  const matricesByLevel = {};
  const ismMap = {};
  levels.forEach(lv => {
    if (!lv.isIsm) matricesByLevel[lv.levelId] = makeIdentityMatrix(lv.items.length);
  });

  let matchedRows = 0;
  const warnings = [];

  for (let r = 1; r < lines.length; r++) {
    const cols = splitCsvLine(lines[r], delimiter);
    if (cols.length < 5) continue;
    const [levelId, , nameA, nameB, col4, col5] = cols;
    const lv = levelMap.get(levelId);
    if (!lv) {
      warnings.push(`Row ${r + 1}: unknown level_id "${levelId}"`);
      continue;
    }
    const idxA = lv.items.findIndex(x => x.name.trim().toLowerCase() === nameA.trim().toLowerCase());
    const idxB = lv.items.findIndex(x => x.name.trim().toLowerCase() === nameB.trim().toLowerCase());
    if (idxA < 0 || idxB < 0 || idxA === idxB) {
      warnings.push(`Row ${r + 1}: items "${nameA}" / "${nameB}" not found in ${levelId}`);
      continue;
    }

    if (isIsm || lv.isIsm) {
      const sym = String(col4 || '').trim().toUpperCase();
      if (!['V', 'A', 'X', 'O'].includes(sym)) {
        warnings.push(`Row ${r + 1}: invalid ISM symbol "${sym}"`);
        continue;
      }
      const lo = Math.min(idxA, idxB);
      const hi = Math.max(idxA, idxB);
      const adjusted = idxA < idxB ? sym : (sym === 'V' ? 'A' : sym === 'A' ? 'V' : sym);
      ismMap[`${lo}-${hi}`] = adjusted;
      matchedRows++;
    } else {
      const side = String(col4 || 'EQUAL').trim().toUpperCase();
      const rawVal = parseFloat(String(col5 || '1').replace(',', '.'));
      const intensity = Number.isFinite(rawVal) ? Math.min(9, Math.max(1, rawVal)) : 1;
      const mat = matricesByLevel[lv.levelId];
      let val = 1;
      if (side === 'A' || side === 'LEFT' || side === 'KIRI') val = intensity;
      else if (side === 'B' || side === 'RIGHT' || side === 'KANAN') val = 1 / intensity;
      else val = 1;
      mat[idxA][idxB] = val;
      mat[idxB][idxA] = 1 / val;
      matchedRows++;
    }
  }

  return { matricesByLevel, ismMap, matchedRows, warnings };
}

function exportPrintableQuestionnaire(caseData, lang = 'en') {
  const isId = lang === 'id';
  const levels = buildCaseLevels(caseData);
  const isIsm = normMethod(caseData?.method) === 'ISM';
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const scaleLegend = isIsm
    ? (isId
      ? '<b>Kode Relasi SSIM:</b> <b>V</b> = Elemen i memengaruhi j &nbsp;|&nbsp; <b>A</b> = Elemen j memengaruhi i &nbsp;|&nbsp; <b>X</b> = Saling memengaruhi &nbsp;|&nbsp; <b>O</b> = Tidak berhubungan'
      : '<b>SSIM Relation Codes:</b> <b>V</b> = Element i influences j &nbsp;|&nbsp; <b>A</b> = Element j influences i &nbsp;|&nbsp; <b>X</b> = Mutual influence &nbsp;|&nbsp; <b>O</b> = No relation')
    : (isId
      ? '<b>Skala Saaty (1–9):</b> 1 = Sama penting &nbsp;|&nbsp; 3 = Sedikit lebih penting &nbsp;|&nbsp; 5 = Lebih penting &nbsp;|&nbsp; 7 = Sangat lebih penting &nbsp;|&nbsp; 9 = Mutlak lebih penting (2,4,6,8 = nilai tengah). Lingkari angka di sisi item yang lebih penting.'
      : '<b>Saaty Scale (1–9):</b> 1 = Equally important &nbsp;|&nbsp; 3 = Moderately more &nbsp;|&nbsp; 5 = Strongly more &nbsp;|&nbsp; 7 = Very strongly more &nbsp;|&nbsp; 9 = Extremely more (2,4,6,8 = intermediate). Circle the number toward the more important item.');

  const tablesHtml = levels.map((lv, li) => {
    const pairs = [];
    for (let i = 0; i < lv.items.length; i++) {
      for (let j = i + 1; j < lv.items.length; j++) {
        pairs.push([lv.items[i].name, lv.items[j].name]);
      }
    }
    const rowsHtml = pairs.map(([a, b], pi) => {
      if (isIsm) {
        return `
          <tr>
            <td style="padding:7px;border:1px solid #cbd5e1;text-align:center;">${pi + 1}</td>
            <td style="padding:7px;border:1px solid #cbd5e1;font-weight:600;">${esc(a)}</td>
            <td style="padding:7px;border:1px solid #cbd5e1;text-align:center;font-family:monospace;letter-spacing:4px;">[ ]V &nbsp;[ ]A &nbsp;[ ]X &nbsp;[ ]O</td>
            <td style="padding:7px;border:1px solid #cbd5e1;font-weight:600;">${esc(b)}</td>
          </tr>`;
      }
      return `
        <tr>
          <td style="padding:6px;border:1px solid #cbd5e1;text-align:center;">${pi + 1}</td>
          <td style="padding:6px;border:1px solid #cbd5e1;font-weight:600;width:24%;">${esc(a)}</td>
          <td style="padding:6px;border:1px solid #cbd5e1;text-align:center;font-family:monospace;font-size:11px;white-space:nowrap;">
            9 &nbsp; 7 &nbsp; 5 &nbsp; 3 &nbsp; <b>1</b> &nbsp; 3 &nbsp; 5 &nbsp; 7 &nbsp; 9
          </td>
          <td style="padding:6px;border:1px solid #cbd5e1;font-weight:600;width:24%;text-align:right;">${esc(b)}</td>
        </tr>`;
    }).join('');

    return `
      <div style="margin-top:20px;page-break-inside:avoid;">
        <h3 style="font-size:14px;margin:0 0 8px 0;color:#1e293b;">${li + 1}. ${esc(lv.label)}</h3>
        <table style="width:100%;border-collapse:collapse;font-size:12px;">
          <thead>
            <tr style="background:#f1f5f9;">
              <th style="padding:6px;border:1px solid #cbd5e1;width:36px;">#</th>
              <th style="padding:6px;border:1px solid #cbd5e1;text-align:left;">${isId ? 'Item A (Kiri)' : 'Item A (Left)'}</th>
              <th style="padding:6px;border:1px solid #cbd5e1;text-align:center;">${isIsm ? 'SSIM (V / A / X / O)' : (isId ? '← A lebih penting &nbsp;|&nbsp; B lebih penting →' : '← A more important &nbsp;|&nbsp; B more important →')}</th>
              <th style="padding:6px;border:1px solid #cbd5e1;text-align:right;">${isId ? 'Item B (Kanan)' : 'Item B (Right)'}</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>
      </div>`;
  }).join('');

  const html = `
    <div style="font-family:Arial,Helvetica,sans-serif;color:#0f172a;padding:24px;max-width:820px;margin:0 auto;">
      <div style="border-bottom:2px solid #4f46e5;padding-bottom:12px;margin-bottom:16px;">
        <div style="font-size:11px;text-transform:uppercase;letter-spacing:1px;color:#4f46e5;font-weight:700;">
          Think Decision · ${isId ? 'Kuesioner Penilaian Pakar (Cetak)' : 'Expert Judgment Questionnaire (Printable)'}
        </div>
        <h1 style="font-size:20px;margin:6px 0 4px 0;">${esc(caseData?.name || '')}</h1>
        <div style="font-size:12px;color:#475569;">
          <b>${isId ? 'Metode' : 'Method'}:</b> ${esc(methodLabel(caseData?.method))}
          ${caseData?.objective ? ` &nbsp;|&nbsp; <b>${isId ? 'Tujuan' : 'Objective'}:</b> ${esc(caseData.objective)}` : ''}
        </div>
      </div>

      <table style="width:100%;border-collapse:collapse;font-size:12px;margin-bottom:14px;">
        <tr>
          <td style="padding:6px;border:1px solid #cbd5e1;width:50%;"><b>${isId ? 'Nama Pakar' : 'Expert Name'}:</b> ___________________________</td>
          <td style="padding:6px;border:1px solid #cbd5e1;width:50%;"><b>${isId ? 'Institusi / Jabatan' : 'Institution / Role'}:</b> ______________________</td>
        </tr>
        <tr>
          <td style="padding:6px;border:1px solid #cbd5e1;"><b>Email:</b> __________________________________</td>
          <td style="padding:6px;border:1px solid #cbd5e1;"><b>${isId ? 'Tanggal Pengisian' : 'Date'}:</b> ___________________________</td>
        </tr>
      </table>

      <div style="background:#eef2ff;border:1px solid #c7d2fe;border-radius:6px;padding:10px;font-size:11.5px;color:#1e1b4b;">
        ${scaleLegend}
      </div>

      ${tablesHtml}

      <div style="margin-top:28px;padding-top:14px;border-top:1px dashed #cbd5e1;display:flex;justify-content:space-between;font-size:12px;">
        <div>${isId ? 'Diverifikasi oleh Peneliti / Fasilitator:' : 'Verified by Researcher / Facilitator:'}<br/><br/><br/>( ___________________________ )</div>
        <div>${isId ? 'Tanda Tangan Pakar:' : 'Expert Signature:'}<br/><br/><br/>( ___________________________ )</div>
      </div>
    </div>`;

  const slug = (caseData?.name || 'questionnaire').replace(/\s+/g, '_');
  if (window.html2pdf) {
    const el = document.createElement('div');
    el.innerHTML = html;
    window.html2pdf().set({
      margin: 8,
      filename: `${slug}_questionnaire.pdf`,
      image: { type: 'jpeg', quality: 0.96 },
      html2canvas: { scale: 2 },
      jsPDF: { orientation: 'portrait', unit: 'mm', format: 'a4' },
    }).from(el).save();
  } else {
    downloadTextBlob(`${slug}_questionnaire.html`, `<!doctype html><html><body>${html}</body></html>`, 'text/html;charset=utf-8;');
  }
}

function FacilitatorEntryModal({ open, onClose, caseData, expert, onSaved }) {
  const { lang } = useLanguage();
  const isId = lang === 'id';
  const levels = React.useMemo(() => buildCaseLevels(caseData), [caseData]);
  const isIsm = normMethod(caseData?.method) === 'ISM';

  const [activeIdx, setActiveIdx] = useState(0);
  const [collectionMethod, setCollectionMethod] = useState('interview');
  const [notes, setNotes] = useState('');
  const [matrices, setMatrices] = useState({});
  const [ismMap, setIsmMap] = useState({});
  const [importMsg, setImportMsg] = useState('');
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState('');

  useEffect(() => {
    if (!open) return;
    const init = {};
    levels.forEach(lv => {
      if (!lv.isIsm) init[lv.levelId] = makeIdentityMatrix(lv.items.length);
    });
    setMatrices(init);
    setIsmMap({});
    setActiveIdx(0);
    setImportMsg('');
    setErr('');
    setCollectionMethod(expert?.collection_method && expert.collection_method !== 'direct' ? expert.collection_method : 'interview');
    setNotes(expert?.facilitator_notes || '');
  }, [open, caseData?.id, expert?.expert_id]);

  if (!open || !expert) return null;

  const activeLevel = levels[activeIdx] || levels[0];
  const expertName = expert.users?.name || expert.name || 'Expert';

  const setPairValue = (levelId, i, j, val) => {
    setMatrices(prev => {
      const mat = (prev[levelId] || makeIdentityMatrix(activeLevel.items.length)).map(r => [...r]);
      mat[i][j] = val;
      mat[j][i] = 1 / val;
      return { ...prev, [levelId]: mat };
    });
  };

  const handleImportCsv = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseExcelCsvImport(text, levels, isIsm);
      if (isIsm) {
        setIsmMap(parsed.ismMap);
      } else {
        setMatrices(prev => ({ ...prev, ...parsed.matricesByLevel }));
      }
      setCollectionMethod('excel_import');
      setImportMsg(
        isId
          ? `Berhasil mengimpor ${parsed.matchedRows} baris penilaian dari ${file.name}${parsed.warnings.length ? ` (${parsed.warnings.length} peringatan)` : ''}.`
          : `Imported ${parsed.matchedRows} judgment row(s) from ${file.name}${parsed.warnings.length ? ` (${parsed.warnings.length} warning(s))` : ''}.`
      );
    } catch (ex) {
      setErr(ex.message || String(ex));
    }
  };

  const handleSave = async (submit = true) => {
    setSaving(true);
    setErr('');
    try {
      const judgmentsByLevel = levels.map(lv => {
        if (lv.isIsm) {
          return {
            levelId: lv.levelId,
            matrix: ismMap,
            matrixOrder: lv.items.map(x => x.id),
          };
        }
        return {
          levelId: lv.levelId,
          matrix: matrices[lv.levelId] || makeIdentityMatrix(lv.items.length),
          matrixOrder: null,
        };
      });

      await window.casesService.saveFacilitatorJudgments(caseData.id, expert.expert_id, {
        judgmentsByLevel,
        collectionMethod,
        notes,
        submit,
      });
      if (onSaved) onSaved();
      onClose();
    } catch (ex) {
      setErr(ex.message || String(ex));
    } finally {
      setSaving(false);
    }
  };

  const crOfLevel = (lv) => {
    if (lv.isIsm) return null;
    const mat = matrices[lv.levelId];
    if (!mat || mat.length < 3 || !window.ahpCRfromMatrix) return 0;
    return window.ahpCRfromMatrix(mat).cr;
  };

  const pairsOf = (lv) => {
    const out = [];
    for (let i = 0; i < lv.items.length; i++) {
      for (let j = i + 1; j < lv.items.length; j++) out.push([i, j]);
    }
    return out;
  };

  return (
    <div className="fixed inset-0 z-50 bg-ink-950/60 backdrop-blur-sm grid place-items-center p-4" data-testid="facilitator-modal">
      <div className="w-full max-w-4xl max-h-[92vh] overflow-y-auto rounded-2xl bg-white dark:bg-ink-900 border border-ink-200 dark:border-ink-800 shadow-2xl p-6 space-y-5">
        <div className="flex items-start justify-between gap-4 border-b border-ink-200 dark:border-ink-800 pb-4">
          <div>
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-100 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300">
              {isId ? 'Mode Fasilitator / Proxy Entry' : 'Facilitator / Proxy Entry Mode'}
            </span>
            <h2 className="font-serif text-[20px] text-ink-900 dark:text-ink-50 mt-1">
              {isId ? `Input Penilaian untuk ${expertName}` : `Enter Judgments for ${expertName}`}
            </h2>
            <p className="text-[12.5px] text-ink-500 mt-0.5">
              {isId
                ? 'Semua entri tercatat sebagai facilitator_entered di audit trail. Penilaian pakar lain disembunyikan (blind).'
                : 'All entries are recorded as facilitator_entered in the audit trail. Other experts remain hidden (blind).'}
            </p>
          </div>
          <button onClick={onClose} className="px-3 py-1.5 rounded-lg text-[12px] font-semibold bg-ink-100 dark:bg-ink-800 text-ink-600 dark:text-ink-300">
            {isId ? 'Tutup' : 'Close'}
          </button>
        </div>

        {/* Provenance & Excel Import toolbar */}
        <div className="grid sm:grid-cols-2 gap-3 p-4 rounded-xl bg-ink-50 dark:bg-ink-950/60 border border-ink-200 dark:border-ink-800">
          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-ink-500 mb-1">
              {isId ? 'Metode Pengumpulan Data' : 'Data Collection Method'}
            </label>
            <select
              value={collectionMethod}
              onChange={(e) => setCollectionMethod(e.target.value)}
              data-testid="facilitator-collection-method"
              className="w-full h-9 px-3 rounded-lg border border-ink-200 dark:border-ink-700 bg-white dark:bg-ink-900 text-[13px]"
            >
              <option value="interview">{isId ? 'Wawancara Terstruktur' : 'Structured Interview'}</option>
              <option value="paper_form">{isId ? 'Kuesioner Cetak (Kertas)' : 'Paper Questionnaire'}</option>
              <option value="fgd">{isId ? 'Focus Group Discussion (FGD)' : 'Focus Group Discussion (FGD)'}</option>
              <option value="excel_import">{isId ? 'Impor Excel / CSV' : 'Excel / CSV Import'}</option>
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-ink-500 mb-1">
              {isId ? 'Catatan / Tanggal Wawancara (Opsional)' : 'Notes / Interview Date (Optional)'}
            </label>
            <input
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={isId ? 'Mis. Wawancara tatap muka, 25 Des 2026' : 'e.g. In-person interview, Dec 25, 2026'}
              className="w-full h-9 px-3 rounded-lg border border-ink-200 dark:border-ink-700 bg-white dark:bg-ink-900 text-[13px]"
            />
          </div>
          <div className="sm:col-span-2 flex flex-wrap items-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => downloadExcelTemplate(caseData, lang)}
              className="px-3 py-1.5 rounded-lg bg-white dark:bg-ink-800 border border-ink-200 dark:border-ink-700 text-[12px] font-semibold hover:border-brand-500"
            >
              {isId ? '⬇ Unduh Template Excel/CSV' : '⬇ Download Excel/CSV Template'}
            </button>
            <label className="px-3 py-1.5 rounded-lg bg-brand-600 text-white text-[12px] font-semibold cursor-pointer hover:bg-brand-700">
              {isId ? '⬆ Impor Excel / CSV' : '⬆ Import Excel / CSV'}
              <input type="file" accept=".csv,.tsv,.txt" onChange={handleImportCsv} className="hidden" data-testid="facilitator-csv-input" />
            </label>
            <button
              type="button"
              onClick={() => exportPrintableQuestionnaire(caseData, lang)}
              className="px-3 py-1.5 rounded-lg bg-white dark:bg-ink-800 border border-ink-200 dark:border-ink-700 text-[12px] font-semibold hover:border-brand-500"
            >
              {isId ? '🖨 Cetak Kuesioner PDF' : '🖨 Printable Questionnaire PDF'}
            </button>
          </div>
          {importMsg && (
            <div className="sm:col-span-2 text-[12px] text-emerald-700 dark:text-emerald-300 font-medium">{importMsg}</div>
          )}
        </div>

        {/* Level selector with live CR */}
        <div className="flex flex-wrap gap-2">
          {levels.map((lv, idx) => {
            const cr = crOfLevel(lv);
            return (
              <button
                key={lv.levelId}
                onClick={() => setActiveIdx(idx)}
                className={classNames(
                  'px-3 py-1.5 rounded-lg text-[12px] font-semibold border transition flex items-center gap-2',
                  idx === activeIdx
                    ? 'bg-brand-600 text-white border-brand-600'
                    : 'bg-white dark:bg-ink-800 text-ink-700 dark:text-ink-200 border-ink-200 dark:border-ink-700'
                )}
              >
                <span>{lv.label}</span>
                {cr !== null && (
                  <span className={classNames(
                    'px-1.5 py-0.5 rounded text-[10.5px] font-mono',
                    cr <= 0.10 ? 'bg-emerald-500/20 text-emerald-200' : cr <= 0.15 ? 'bg-amber-500/20 text-amber-200' : 'bg-rose-500/20 text-rose-200',
                    idx !== activeIdx && (cr <= 0.10 ? '!text-emerald-700 dark:!text-emerald-300' : cr <= 0.15 ? '!text-amber-700' : '!text-rose-700')
                  )}>
                    CR {cr.toFixed(3)}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Pairwise / ISM entry list */}
        {activeLevel && (
          <div className="space-y-2.5">
            {pairsOf(activeLevel).map(([i, j]) => {
              const a = activeLevel.items[i].name;
              const b = activeLevel.items[j].name;
              if (activeLevel.isIsm) {
                const key = `${i}-${j}`;
                const cur = ismMap[key] || 'O';
                return (
                  <div key={key} className="p-3 rounded-xl border border-ink-200 dark:border-ink-800 flex items-center justify-between gap-3">
                    <span className="font-semibold text-[13px] flex-1">{a}</span>
                    <div className="flex gap-1.5">
                      {['V', 'A', 'X', 'O'].map(sym => (
                        <button
                          key={sym}
                          onClick={() => setIsmMap(prev => ({ ...prev, [key]: sym }))}
                          className={classNames(
                            'w-8 h-8 rounded-lg font-mono text-[12px] font-bold border',
                            cur === sym ? 'bg-brand-600 text-white border-brand-600' : 'bg-white dark:bg-ink-800 border-ink-200 dark:border-ink-700'
                          )}
                        >{sym}</button>
                      ))}
                    </div>
                    <span className="font-semibold text-[13px] flex-1 text-right">{b}</span>
                  </div>
                );
              }

              const val = (matrices[activeLevel.levelId]?.[i]?.[j]) || 1;
              const side = val > 1.01 ? 'A' : val < 0.99 ? 'B' : 'EQUAL';
              const intensity = Math.round(val >= 1 ? val : 1 / val);

              return (
                <div key={`${i}-${j}`} className="p-3 rounded-xl border border-ink-200 dark:border-ink-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-2 flex-1 min-w-0">
                    <button
                      type="button"
                      onClick={() => setPairValue(activeLevel.levelId, i, j, Math.max(2, intensity))}
                      className={classNames('px-2.5 py-1 rounded-lg text-[12.5px] font-semibold border truncate', side === 'A' ? 'bg-brand-600 text-white border-brand-600' : 'bg-ink-50 dark:bg-ink-800 border-ink-200 dark:border-ink-700')}
                    >{a}</button>
                    <button
                      type="button"
                      onClick={() => setPairValue(activeLevel.levelId, i, j, 1)}
                      className={classNames('px-2 py-1 rounded-lg text-[11px] font-semibold border shrink-0', side === 'EQUAL' ? 'bg-emerald-600 text-white border-emerald-600' : 'bg-white dark:bg-ink-800 border-ink-200 dark:border-ink-700')}
                    >=</button>
                    <button
                      type="button"
                      onClick={() => setPairValue(activeLevel.levelId, i, j, 1 / Math.max(2, intensity))}
                      className={classNames('px-2.5 py-1 rounded-lg text-[12.5px] font-semibold border truncate', side === 'B' ? 'bg-brand-600 text-white border-brand-600' : 'bg-ink-50 dark:bg-ink-800 border-ink-200 dark:border-ink-700')}
                    >{b}</button>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {[1, 2, 3, 4, 5, 6, 7, 8, 9].map(num => (
                      <button
                        key={num}
                        type="button"
                        onClick={() => {
                          if (num === 1) setPairValue(activeLevel.levelId, i, j, 1);
                          else if (side === 'B') setPairValue(activeLevel.levelId, i, j, 1 / num);
                          else setPairValue(activeLevel.levelId, i, j, num);
                        }}
                        className={classNames(
                          'w-7 h-7 rounded-md text-[11.5px] font-mono font-semibold border',
                          intensity === num ? 'bg-ink-900 dark:bg-white text-white dark:text-ink-900 border-ink-900' : 'bg-white dark:bg-ink-800 border-ink-200 dark:border-ink-700 text-ink-600 dark:text-ink-300'
                        )}
                      >{num}</button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {err && <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/30 border border-rose-200 text-[12.5px] text-rose-700 dark:text-rose-300">{err}</div>}

        <div className="flex items-center justify-end gap-2 pt-3 border-t border-ink-200 dark:border-ink-800">
          <Button variant="ghost" onClick={onClose}>{isId ? 'Batal' : 'Cancel'}</Button>
          <Button variant="secondary" disabled={saving} onClick={() => handleSave(false)}>
            {isId ? 'Simpan Draft' : 'Save Draft'}
          </Button>
          <Button disabled={saving} onClick={() => handleSave(true)} data-testid="facilitator-submit-btn">
            {saving ? (isId ? 'Menyimpan...' : 'Saving...') : (isId ? 'Simpan & Submit atas Nama Pakar' : 'Save & Submit on Behalf of Expert')}
          </Button>
        </div>
      </div>
    </div>
  );
}

Object.assign(window, {
  buildCaseLevels,
  downloadExcelTemplate,
  parseExcelCsvImport,
  exportPrintableQuestionnaire,
  FacilitatorEntryModal,
});
