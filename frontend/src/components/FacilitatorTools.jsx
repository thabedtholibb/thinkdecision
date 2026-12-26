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
  if (typeof window.saveAppFile === "function") {
    return window.saveAppFile(filename, content, mime);
  }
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

  const slug = (caseData?.name || 'questionnaire').replace(/[^a-zA-Z0-9_-]+/g, '_');
  if (window.html2pdf) {
    const el = document.createElement('div');
    el.innerHTML = html;
    const worker = window.html2pdf().set({
      margin: 8,
      filename: `${slug}_questionnaire.pdf`,
      image: { type: 'jpeg', quality: 0.96 },
      html2canvas: { scale: 2 },
      jsPDF: { orientation: 'portrait', unit: 'mm', format: 'a4' },
    }).from(el);
    if (window.desktopService?.isTauri?.() && typeof window.saveAppFile === "function") {
      worker.outputPdf("blob").then(blob => window.saveAppFile(`${slug}_questionnaire.pdf`, blob, "application/pdf")).catch(() => {
        downloadTextBlob(`${slug}_questionnaire.html`, `<!doctype html><html><body>${html}</body></html>`, "text/html;charset=utf-8;");
      });
    } else {
      worker.save();
    }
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
    const res = window.ahpCRfromMatrix(mat); return res?.CR ?? res?.cr ?? 0;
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
              const side = val > 1.01 ? "A" : val < 0.99 ? "B" : "EQUAL";
              const intensity = side === "A" ? Math.min(9, Math.max(1, Math.round(val))) : side === "B" ? Math.min(9, Math.max(1, Math.round(1 / val))) : 1;
              const summaryText = side === "A"
                ? (isId ? `← ${a} (${intensity}× lebih penting)` : `← ${a} (${intensity}× more important)`)
                : side === "B"
                ? (isId ? `${b} (${intensity}× lebih penting) →` : `${b} (${intensity}× more important) →`)
                : (isId ? "Sama penting (1)" : "Equally important (1)");
              return (
                <div key={`${i}-${j}`} className="p-3 rounded-xl border border-ink-200 dark:border-ink-800 space-y-2.5">
                  <div className="flex items-center justify-between gap-2 text-[12.5px]">
                    <span className={classNames("px-2.5 py-1 rounded-md font-semibold", side === "A" ? "bg-brand-600 text-white" : "bg-ink-100 dark:bg-ink-800 text-ink-700 dark:text-ink-200")}>{a}</span>
                    <span className={classNames("text-[11px] font-medium text-center", side === "A" ? "text-brand-600" : side === "B" ? "text-emerald-600" : "text-ink-500")}>{summaryText}</span>
                    <span className={classNames("px-2.5 py-1 rounded-md font-semibold", side === "B" ? "bg-emerald-600 text-white" : "bg-ink-100 dark:bg-ink-800 text-ink-700 dark:text-ink-200")}>{b}</span>
                  </div>
                  <div className="flex items-center justify-center gap-1 flex-wrap">
                    {[9, 8, 7, 6, 5, 4, 3, 2].map(num => (
                      <button key={`ML-${num}`} type="button" onClick={() => setPairValue(activeLevel.levelId, i, j, num)}
                        className={classNames("w-7 h-7 rounded-md font-mono-num text-[11px] font-semibold border active:scale-95", side === "A" && intensity === num ? "bg-brand-600 text-white border-brand-600" : "bg-brand-50/40 dark:bg-brand-950/20 border-brand-200/70 text-brand-700 dark:text-brand-300")}>{num}</button>
                    ))}
                    <button type="button" onClick={() => setPairValue(activeLevel.levelId, i, j, 1)}
                      className={classNames("w-8 h-7 mx-0.5 rounded-md font-mono-num text-[11.5px] font-bold border active:scale-95", side === "EQUAL" ? "bg-ink-900 dark:bg-white text-white dark:text-ink-900 border-ink-900" : "bg-ink-100 dark:bg-ink-800 border-ink-300 text-ink-700 dark:text-ink-200")}>1</button>
                    {[2, 3, 4, 5, 6, 7, 8, 9].map(num => (
                      <button key={`MR-${num}`} type="button" onClick={() => setPairValue(activeLevel.levelId, i, j, 1 / num)}
                        className={classNames("w-7 h-7 rounded-md font-mono-num text-[11px] font-semibold border active:scale-95", side === "B" && intensity === num ? "bg-emerald-600 text-white border-emerald-600" : "bg-emerald-50/40 dark:bg-emerald-950/20 border-emerald-200/70 text-emerald-700 dark:text-emerald-300")}>{num}</button>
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


// ============================================================
// Wizard Step 3 — Direct / Manual Entry by Creator + Live Score
// ============================================================
function WizardDirectEntry({ draftCase, experts, setExperts, manualJudgments, setManualJudgments, weighting, setWeighting }) {
  const { lang } = useLanguage();
  const isId = lang === "id";
  const levels = useMemo(() => buildCaseLevels(draftCase), [draftCase]);
  const isIsm = normMethod(draftCase?.method) === "ISM";

  const [activeExpertEmail, setActiveExpertEmail] = useState(() => experts[0]?.email || "");
  const [activeLevelIdx, setActiveLevelIdx] = useState(0);
  const [scoreScope, setScoreScope] = useState("expert"); // "expert" | "group"
  const [newExp, setNewExp] = useState({ name: "", institution: "", email: "", collectionMethod: "interview", notes: "" });
  const [importMsg, setImportMsg] = useState("");
  const [err, setErr] = useState("");

  useEffect(() => {
    if (experts.length > 0 && !experts.some(e => e.email === activeExpertEmail)) {
      setActiveExpertEmail(experts[0].email);
    }
  }, [experts, activeExpertEmail]);

  useEffect(() => {
    if (activeLevelIdx >= levels.length) setActiveLevelIdx(0);
  }, [levels.length, activeLevelIdx]);

  const ensureExpertEntry = (email) => {
    const existing = manualJudgments[email];
    if (existing) return existing;
    const matrices = {};
    levels.forEach(lv => { if (!lv.isIsm) matrices[lv.levelId] = makeIdentityMatrix(lv.items.length); });
    return { matrices, ismMap: {}, collectionMethod: "interview", notes: "" };
  };

  const activeEntry = activeExpertEmail ? ensureExpertEntry(activeExpertEmail) : null;
  const activeLevel = levels[activeLevelIdx] || null;

  const updateActiveEntry = (updater) => {
    if (!activeExpertEmail) return;
    setManualJudgments(prev => {
      const base = prev[activeExpertEmail] || ensureExpertEntry(activeExpertEmail);
      return { ...prev, [activeExpertEmail]: updater(base) };
    });
  };

  const addManualExpert = (e) => {
    if (e) e.preventDefault();
    const name = newExp.name.trim();
    if (!name) { setErr(isId ? "Nama pakar wajib diisi." : "Expert name is required."); return; }
    setErr("");
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, ".").replace(/^\.|\.$/g, "") || "expert";
    const email = (newExp.email || "").trim().toLowerCase() || `${slug}.${Date.now().toString(36).slice(-4)}@manual.thinkdecision.app`;
    if (experts.some(x => x.email === email)) {
      setErr(isId ? "Pakar dengan email tersebut sudah ada." : "An expert with that email already exists.");
      return;
    }
    const added = {
      id: `manual-${Date.now().toString(36)}`,
      name,
      email,
      role: isId ? "Pakar (Input Manual)" : "Expert (Manual Entry)",
      institution: newExp.institution.trim() || (isId ? "Input Langsung" : "Direct Entry"),
      weight: 1.0,
      status: "in_progress",
      isManual: true,
    };
    setExperts(prev => [...prev, added]);
    const initMatrices = {};
    levels.forEach(lv => { if (!lv.isIsm) initMatrices[lv.levelId] = makeIdentityMatrix(lv.items.length); });
    setManualJudgments(prev => ({
      ...prev,
      [email]: {
        matrices: initMatrices,
        ismMap: {},
        collectionMethod: newExp.collectionMethod || "interview",
        notes: newExp.notes || "",
      },
    }));
    setActiveExpertEmail(email);
    setNewExp({ name: "", institution: "", email: "", collectionMethod: newExp.collectionMethod, notes: "" });
  };

  const removeManualExpert = (email) => {
    setExperts(prev => prev.filter(x => x.email !== email));
    setManualJudgments(prev => {
      const next = { ...prev };
      delete next[email];
      return next;
    });
  };

  const setPairValue = (levelId, i, j, val) => {
    updateActiveEntry(base => {
      const lv = levels.find(l => l.levelId === levelId);
      const n = lv ? lv.items.length : 0;
      const prevMat = base.matrices[levelId] || makeIdentityMatrix(n);
      const nextMat = prevMat.map(r => [...r]);
      nextMat[i][j] = val;
      nextMat[j][i] = 1 / val;
      return { ...base, matrices: { ...base.matrices, [levelId]: nextMat } };
    });
  };

  const handleImportCsv = async (e) => {
    const file = e.target.files?.[0];
    if (!file || !activeExpertEmail) return;
    try {
      const text = await file.text();
      const parsed = parseExcelCsvImport(draftCase, text);
      updateActiveEntry(base => ({
        ...base,
        collectionMethod: "excel_import",
        ismMap: parsed.isIsm ? { ...base.ismMap, ...parsed.ismMap } : base.ismMap,
        matrices: parsed.isIsm ? base.matrices : { ...base.matrices, ...parsed.matrices },
      }));
      setImportMsg(isId ? `Berhasil impor ${parsed.matchedRows} baris dari ${file.name}.` : `Imported ${parsed.matchedRows} row(s) from ${file.name}.`);
      setErr("");
    } catch (ex) {
      setErr(ex.message || String(ex));
    }
    e.target.value = "";
  };

  const getMatrixFor = (entry, lv) => {
    if (!lv || lv.isIsm) return null;
    const m = entry?.matrices?.[lv.levelId];
    if (m && m.length === lv.items.length) return m;
    return makeIdentityMatrix(lv.items.length);
  };

  const crOfMatrix = (mat) => {
    if (!mat || mat.length < 3 || !window.ahpCRfromMatrix) return 0;
    const res = window.ahpCRfromMatrix(mat);
    return res?.CR ?? res?.cr ?? 0;
  };

  // Compute live score (Active Expert OR AIJ Group Aggregation across all manual experts)
  const liveSummary = useMemo(() => {
    if (isIsm || levels.length === 0 || experts.length === 0) return null;
    const targetEmails = (scoreScope === "group" && experts.length > 1) ? experts.map(e => e.email) : (activeExpertEmail ? [activeExpertEmail] : []);
    if (!targetEmails.length) return null;

    const getAggMatrix = (lv) => {
      const mats = targetEmails.map(em => getMatrixFor(manualJudgments[em], lv)).filter(Boolean);
      if (!mats.length) return makeIdentityMatrix(lv.items.length);
      if (mats.length === 1) return mats[0];
      return window.aggregateAIJ ? window.aggregateAIJ(mats) : mats[0];
    };

    const critLevel = levels.find(l => l.levelId === "crit");
    let critWeights = [];
    let critCR = 0;
    if (critLevel) {
      const cMat = getAggMatrix(critLevel);
      critWeights = window.ahpPriorities ? window.ahpPriorities(cMat) : critLevel.items.map(() => 1 / critLevel.items.length);
      critCR = crOfMatrix(cMat);
    }

    const activeLv = levels[activeLevelIdx];
    const activeMat = activeLv && !activeLv.isIsm ? getAggMatrix(activeLv) : null;
    const activeCR = activeMat ? crOfMatrix(activeMat) : 0;

    // Global alternative ranking: sum_c (w_c * w_alt_given_c)
    const altLevels = levels.filter(l => l.levelId.startsWith("alt-"));
    let altScores = [];
    if (critLevel && altLevels.length > 0 && (draftCase.alternatives || []).length >= 2) {
      const alts = draftCase.alternatives;
      const totals = alts.map(() => 0);
      critLevel.items.forEach((cItem, cIdx) => {
        const aLv = altLevels.find(l => l.levelId === `alt-${cItem.id}`);
        const wc = critWeights[cIdx] ?? (1 / critLevel.items.length);
        if (aLv) {
          const aMat = getAggMatrix(aLv);
          const wa = window.ahpPriorities ? window.ahpPriorities(aMat) : alts.map(() => 1 / alts.length);
          wa.forEach((v, aIdx) => { totals[aIdx] = (totals[aIdx] || 0) + wc * v; });
        } else {
          alts.forEach((_, aIdx) => { totals[aIdx] = (totals[aIdx] || 0) + wc * (1 / alts.length); });
        }
      });
      const sum = totals.reduce((a, b) => a + b, 0) || 1;
      altScores = alts.map((a, idx) => ({ id: a.id, name: a.name, score: totals[idx] / sum })).sort((x, y) => y.score - x.score);
    }

    const critRanked = critLevel
      ? critLevel.items.map((c, i) => ({ id: c.id, name: c.name, weight: critWeights[i] || 0 })).sort((a, b) => b.weight - a.weight)
      : [];

    return { critRanked, critCR, activeCR, altScores, expertCount: targetEmails.length };
  }, [isIsm, levels, experts, manualJudgments, activeExpertEmail, activeLevelIdx, scoreScope, draftCase]);

  const pairsOf = (lv) => {
    const out = [];
    for (let i = 0; i < lv.items.length; i++) {
      for (let j = i + 1; j < lv.items.length; j++) out.push([i, j]);
    }
    return out;
  };

  return (
    <div className="space-y-5" data-testid="wizard-direct-entry">
      {/* Add Manual Expert Form */}
      <div className="p-4 rounded-xl border border-ink-200/80 dark:border-white/[0.08] bg-[#FBFBFC] dark:bg-white/[0.02] space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="text-[12.5px] font-semibold uppercase tracking-wider text-ink-600 dark:text-ink-300">
            {isId ? "1. Tambah Pakar yang Dinilai" : "1. Add Expert Being Entered"}
          </div>
          <label className="inline-flex items-center gap-1.5 text-[12px] text-ink-600 dark:text-ink-300 cursor-pointer">
            <input type="checkbox" className="accent-brand-600" checked={weighting} onChange={e => setWeighting(e.target.checked)} />
            {isId ? "Atur bobot pakar" : "Custom expert weights"}
          </label>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          <input
            value={newExp.name}
            onChange={e => setNewExp({ ...newExp, name: e.target.value })}
            placeholder={isId ? "Nama Pakar (wajib)*" : "Expert Name (required)*"}
            data-testid="direct-expert-name"
            className="h-9 px-3 rounded-lg border border-ink-200 dark:border-white/10 bg-white dark:bg-[#141822] text-[13px]"
          />
          <input
            value={newExp.institution}
            onChange={e => setNewExp({ ...newExp, institution: e.target.value })}
            placeholder={isId ? "Institusi / Peran" : "Institution / Role"}
            data-testid="direct-expert-institution"
            className="h-9 px-3 rounded-lg border border-ink-200 dark:border-white/10 bg-white dark:bg-[#141822] text-[13px]"
          />
          <select
            value={newExp.collectionMethod}
            onChange={e => setNewExp({ ...newExp, collectionMethod: e.target.value })}
            className="h-9 px-3 rounded-lg border border-ink-200 dark:border-white/10 bg-white dark:bg-[#141822] text-[13px]"
          >
            <option value="interview">{isId ? "Wawancara" : "Interview"}</option>
            <option value="paper_form">{isId ? "Kuesioner Cetak" : "Paper Form"}</option>
            <option value="fgd">{isId ? "FGD / Diskusi" : "FGD / Panel"}</option>
            <option value="excel_import">{isId ? "Impor Excel/CSV" : "Excel / CSV"}</option>
          </select>
          <Button icon="plus" onClick={addManualExpert} data-testid="btn-add-direct-expert">
            {isId ? "Tambah & Isi Skor" : "Add & Enter Scores"}
          </Button>
        </div>
        {err && <div className="text-[12px] text-rose-600 dark:text-rose-400 font-medium">{err}</div>}
      </div>

      {experts.length === 0 ? (
        <div className="py-10 px-6 rounded-xl border border-dashed border-ink-300 dark:border-white/15 text-center">
          <p className="text-[13.5px] font-medium text-ink-700 dark:text-ink-200">
            {isId ? "Tambahkan minimal 1 pakar di atas untuk mulai mengisi penilaian dan melihat skor langsung." : "Add at least 1 expert above to start entering judgments and seeing live scores."}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-[1fr_320px] gap-5 items-start">
          {/* Left: Expert selector + Pairwise/SSIM entry */}
          <div className="space-y-4 min-w-0">
            {/* Expert selector pills */}
            <div className="flex flex-wrap items-center gap-2">
              {experts.map(exp => {
                const isSel = exp.email === activeExpertEmail;
                return (
                  <div
                    key={exp.email}
                    className={classNames(
                      "inline-flex items-center gap-2 pl-2.5 pr-1.5 h-9 rounded-lg border text-[12.5px] font-medium transition-[background-color,border-color] duration-150",
                      isSel
                        ? "bg-brand-600 text-white border-brand-600"
                        : "bg-white dark:bg-[#141822] text-ink-700 dark:text-ink-200 border-ink-200 dark:border-white/10 hover:border-ink-300"
                    )}
                  >
                    <button type="button" onClick={() => setActiveExpertEmail(exp.email)} className="flex items-center gap-1.5">
                      <span>{exp.name}</span>
                      {weighting && <span className="font-mono-num text-[11px] opacity-80">({(exp.weight || 1).toFixed(1)}x)</span>}
                    </button>
                    <button type="button" onClick={() => removeManualExpert(exp.email)} className={classNames("w-5 h-5 grid place-items-center rounded-md transition-[background-color,color] duration-150", isSel ? "text-white bg-white/20 hover:bg-rose-500" : "text-ink-500 dark:text-ink-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40")} title={isId ? "Hapus pakar" : "Remove expert"}>
                      <Icon name="x" className="w-3.5 h-3.5" strokeWidth={2.4} />
                    </button>
                  </div>
                );
              })}
            </div>

            {/* Quick Tools (Printable / Excel Template / Import CSV) */}
            <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-lg bg-[#FBFBFC] dark:bg-white/[0.02] border border-ink-200/70 dark:border-white/[0.07]">
              <div className="flex flex-wrap items-center gap-2">
                <button type="button" onClick={() => exportPrintableQuestionnaire(draftCase, lang)} className="h-7 px-2.5 rounded-md bg-white dark:bg-[#161A24] border border-ink-200 dark:border-white/10 text-[11.5px] font-medium hover:border-brand-400">
                  {isId ? "Cetak Kuesioner" : "Printable Form"}
                </button>
                <button type="button" onClick={() => downloadExcelTemplate(draftCase, lang)} className="h-7 px-2.5 rounded-md bg-white dark:bg-[#161A24] border border-ink-200 dark:border-white/10 text-[11.5px] font-medium hover:border-brand-400">
                  {isId ? "Template CSV" : "CSV Template"}
                </button>
                <label className="h-7 px-2.5 rounded-md bg-brand-50 dark:bg-brand-950/40 text-brand-700 dark:text-brand-300 border border-brand-200 dark:border-brand-800 text-[11.5px] font-semibold inline-flex items-center cursor-pointer hover:bg-brand-100">
                  {isId ? "Impor CSV/Excel" : "Import CSV/Excel"}
                  <input type="file" accept=".csv,.tsv,.txt" onChange={handleImportCsv} className="hidden" />
                </label>
              </div>
              {weighting && activeExpertEmail && (
                <div className="flex items-center gap-2 text-[11.5px] text-ink-600 dark:text-ink-300">
                  <span>{isId ? "Bobot:" : "Weight:"}</span>
                  <input type="range" min="0.5" max="2" step="0.1" value={experts.find(e => e.email === activeExpertEmail)?.weight || 1}
                    onChange={e => setExperts(prev => prev.map(x => x.email === activeExpertEmail ? { ...x, weight: +e.target.value } : x))} className="w-24" />
                  <span className="font-mono-num">{(experts.find(e => e.email === activeExpertEmail)?.weight || 1).toFixed(1)}x</span>
                </div>
              )}
            </div>
            {importMsg && <div className="text-[12px] text-emerald-700 dark:text-emerald-300 font-medium">{importMsg}</div>}

            {/* Level tabs */}
            <div className="flex flex-wrap gap-1.5">
              {levels.map((lv, idx) => {
                const mat = activeEntry ? getMatrixFor(activeEntry, lv) : null;
                const cr = (!lv.isIsm && mat) ? crOfMatrix(mat) : null;
                const isAct = idx === activeLevelIdx;
                return (
                  <button
                    key={lv.levelId}
                    type="button"
                    onClick={() => setActiveLevelIdx(idx)}
                    className={classNames(
                      "px-3 h-8 rounded-lg text-[12px] font-medium border inline-flex items-center gap-2 transition-[background-color,border-color] duration-150",
                      isAct
                        ? "bg-ink-900 dark:bg-white text-white dark:text-ink-900 border-ink-900 dark:border-white"
                        : "bg-white dark:bg-[#141822] text-ink-700 dark:text-ink-300 border-ink-200 dark:border-white/10 hover:border-ink-300"
                    )}
                  >
                    <span>{lv.label}</span>
                    {cr !== null && (
                      <span className={classNames(
                        "font-mono-num text-[10.5px] px-1.5 py-0.5 rounded",
                        cr <= 0.10 ? "bg-emerald-500/20 text-emerald-600 dark:text-emerald-300" : "bg-amber-500/20 text-amber-600 dark:text-amber-300"
                      )}>CR {cr.toFixed(2)}</span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Pairwise / SSIM inputs */}
            {activeLevel && activeEntry && (
              <div className="space-y-2.5">
                {pairsOf(activeLevel).map(([i, j]) => {
                  const a = activeLevel.items[i].name;
                  const b = activeLevel.items[j].name;
                  if (activeLevel.isIsm) {
                    const key = `${i}-${j}`;
                    const cur = activeEntry.ismMap[key] || "O";
                    return (
                      <div key={key} className="p-3 rounded-xl border border-ink-200/80 dark:border-white/[0.08] bg-white dark:bg-[#141822] flex items-center justify-between gap-3">
                        <span className="font-medium text-[13px] text-ink-900 dark:text-ink-100 flex-1">{a}</span>
                        <div className="flex gap-1">
                          {["V", "A", "X", "O"].map(sym => (
                            <button key={sym} type="button" onClick={() => updateActiveEntry(base => ({ ...base, ismMap: { ...base.ismMap, [key]: sym } }))}
                              className={classNames("w-8 h-8 rounded-md font-mono-num text-[12px] font-bold border active:scale-95 transition-[transform,background-color] duration-150", cur === sym ? "bg-brand-600 text-white border-brand-600" : "bg-white dark:bg-[#181C28] border-ink-200 dark:border-white/10 text-ink-600 dark:text-ink-300")}>{sym}</button>
                          ))}
                        </div>
                        <span className="font-medium text-[13px] text-ink-900 dark:text-ink-100 flex-1 text-right">{b}</span>
                      </div>
                    );
                  }
                  const mat = getMatrixFor(activeEntry, activeLevel);
                  const val = mat?.[i]?.[j] || 1;
                  const side = val > 1.01 ? "A" : val < 0.99 ? "B" : "EQUAL";
                  const intensity = side === "A" ? Math.min(9, Math.max(1, Math.round(val))) : side === "B" ? Math.min(9, Math.max(1, Math.round(1 / val))) : 1;
                  const summaryText = side === "A"
                    ? (isId ? `← ${a} (${intensity}× lebih penting)` : `← ${a} (${intensity}× more important)`)
                    : side === "B"
                    ? (isId ? `${b} (${intensity}× lebih penting) →` : `${b} (${intensity}× more important) →`)
                    : (isId ? "Sama penting (1)" : "Equally important (1)");
                  return (
                    <div key={`${i}-${j}`} className="p-3.5 rounded-xl border border-ink-200/80 dark:border-white/[0.08] bg-white dark:bg-[#141822] space-y-2.5">
                      <div className="flex items-center justify-between gap-2 text-[12.5px]">
                        <span className={classNames("px-2.5 py-1 rounded-md font-semibold text-left", side === "A" ? "bg-brand-600 text-white" : "bg-ink-100 dark:bg-white/[0.07] text-ink-700 dark:text-ink-200")}>{a}</span>
                        <span className={classNames("text-[11px] font-medium text-center px-2", side === "A" ? "text-brand-600 dark:text-brand-400" : side === "B" ? "text-emerald-600 dark:text-emerald-400" : "text-ink-500")}>{summaryText}</span>
                        <span className={classNames("px-2.5 py-1 rounded-md font-semibold text-right", side === "B" ? "bg-emerald-600 text-white" : "bg-ink-100 dark:bg-white/[0.07] text-ink-700 dark:text-ink-200")}>{b}</span>
                      </div>
                      <div className="flex items-center justify-center gap-1 flex-wrap">
                        {[9, 8, 7, 6, 5, 4, 3, 2].map(num => {
                          const active = side === "A" && intensity === num;
                          return (
                            <button key={`L-${num}`} type="button"
                              data-testid={`direct-scale-${i}-${j}-${num}`}
                              title={isId ? `${a} ${num}× lebih penting dari ${b}` : `${a} is ${num}× more important than ${b}`}
                              onClick={() => setPairValue(activeLevel.levelId, i, j, num)}
                              className={classNames(
                                "w-7 h-7 rounded-md font-mono-num text-[11px] font-semibold border active:scale-95 transition-[transform,background-color] duration-150",
                                active ? "bg-brand-600 text-white border-brand-600 shadow-xs" : "bg-brand-50/40 dark:bg-brand-950/20 border-brand-200/70 dark:border-brand-800/50 text-brand-700 dark:text-brand-300 hover:bg-brand-100/70"
                              )}>{num}</button>
                          );
                        })}
                        <button type="button"
                          data-testid={`direct-scale-${i}-${j}-1`}
                          title={isId ? "Sama penting (1)" : "Equally important (1)"}
                          onClick={() => setPairValue(activeLevel.levelId, i, j, 1)}
                          className={classNames(
                            "w-8 h-7 mx-0.5 rounded-md font-mono-num text-[11.5px] font-bold border active:scale-95 transition-[transform,background-color] duration-150",
                            side === "EQUAL" ? "bg-ink-900 dark:bg-white text-white dark:text-ink-900 border-ink-900 dark:border-white" : "bg-ink-100 dark:bg-white/[0.08] border-ink-300 dark:border-white/15 text-ink-700 dark:text-ink-200 hover:bg-ink-200"
                          )}>1</button>
                        {[2, 3, 4, 5, 6, 7, 8, 9].map(num => {
                          const active = side === "B" && intensity === num;
                          return (
                            <button key={`R-${num}`} type="button"
                              data-testid={`direct-scale-right-${i}-${j}-${num}`}
                              title={isId ? `${b} ${num}× lebih penting dari ${a}` : `${b} is ${num}× more important than ${a}`}
                              onClick={() => setPairValue(activeLevel.levelId, i, j, 1 / num)}
                              className={classNames(
                                "w-7 h-7 rounded-md font-mono-num text-[11px] font-semibold border active:scale-95 transition-[transform,background-color] duration-150",
                                active ? "bg-emerald-600 text-white border-emerald-600 shadow-xs" : "bg-emerald-50/40 dark:bg-emerald-950/20 border-emerald-200/70 dark:border-emerald-800/50 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100/70"
                              )}>{num}</button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right: Live Update Score & CR Panel */}
          <div className="sticky top-20 space-y-4" data-testid="live-score-panel">
            <Card className="p-4 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                  <h3 className="text-[12.5px] font-semibold uppercase tracking-wider text-ink-700 dark:text-ink-200">{isId ? "Live Update Skor" : "Live Score Preview"}</h3>
                </div>
                {experts.length > 1 && !isIsm && (
                  <div className="inline-flex p-0.5 rounded-md bg-ink-100 dark:bg-white/[0.07] text-[10.5px] font-medium">
                    <button type="button" onClick={() => setScoreScope("expert")} className={classNames("px-2 py-0.5 rounded", scoreScope === "expert" ? "bg-white dark:bg-[#1C2130] text-ink-900 dark:text-white" : "text-ink-500")}>{isId ? "Pakar" : "Expert"}</button>
                    <button type="button" onClick={() => setScoreScope("group")} className={classNames("px-2 py-0.5 rounded", scoreScope === "group" ? "bg-white dark:bg-[#1C2130] text-ink-900 dark:text-white" : "text-ink-500")}>{isId ? "Grup" : "Group"}</button>
                  </div>
                )}
              </div>

              {isIsm ? (() => {
                const els = activeLevel?.items || [];
                const n = els.length;
                const map = activeEntry?.ismMap || {};
                const R = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (i === j ? 1 : 0)));
                for (let i = 0; i < n; i++) {
                  for (let j = i + 1; j < n; j++) {
                    const s = map[`${i}-${j}`] || "O";
                    if (s === "V" || s === "X") R[i][j] = 1;
                    if (s === "A" || s === "X") R[j][i] = 1;
                  }
                }
                // Warshall transitive closure
                for (let k = 0; k < n; k++) {
                  for (let i = 0; i < n; i++) {
                    if (!R[i][k]) continue;
                    for (let j = 0; j < n; j++) {
                      if (R[k][j]) R[i][j] = 1;
                    }
                  }
                }
                // ISM Level partitioning
                const remaining = new Set(Array.from({ length: n }, (_, i) => i));
                const ismLevels = [];
                let guard = 0;
                while (remaining.size > 0 && guard < n + 2) {
                  guard++;
                  const curLvl = [];
                  for (const i of remaining) {
                    let ok = true;
                    for (const j of remaining) {
                      if (R[i][j] && !R[j][i]) { ok = false; break; }
                    }
                    if (ok) curLvl.push(i);
                  }
                  const pick = curLvl.length ? curLvl : Array.from(remaining);
                  ismLevels.push(pick);
                  pick.forEach(i => remaining.delete(i));
                }
                // MICMAC Driving & Dependence power
                const mid = n / 2;
                const micmacItems = els.map((el, i) => {
                  const drv = R[i].reduce((s, v) => s + v, 0);
                  const dep = R.reduce((s, row) => s + row[i], 0);
                  const q = drv > mid && dep <= mid ? "Independent" : drv > mid && dep > mid ? "Linkage" : drv <= mid && dep > mid ? "Dependent" : "Autonomous";
                  const tone = q === "Independent" ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300" : q === "Linkage" ? "bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300" : q === "Dependent" ? "bg-sky-100 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300" : "bg-ink-100 text-ink-600 dark:bg-white/10 dark:text-ink-300";
                  return { idx: i, name: el.name, drv, dep, q, tone };
                });
                return (
                  <div className="space-y-4" data-testid="live-ism-micmac-preview">
                    <div className="space-y-2">
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-ink-500">{isId ? "Hierarki Level ISM (Live)" : "Live ISM Hierarchy Levels"}</div>
                      {ismLevels.map((lvl, li) => (
                        <div key={li} className="p-2.5 rounded-lg bg-[#FBFBFC] dark:bg-white/[0.03] border border-ink-200/70 dark:border-white/[0.07]">
                          <div className="text-[10.5px] font-mono-num font-bold text-brand-600 dark:text-brand-400 mb-1">LEVEL {li + 1} {li === 0 ? (isId ? "(Paling Dipengaruhi)" : "(Top / Dependent)") : li === ismLevels.length - 1 ? (isId ? "(Akar Penggerak)" : "(Root Driver)") : ""}</div>
                          <div className="flex flex-wrap gap-1">
                            {lvl.map(i => (
                              <span key={i} className="px-2 py-0.5 rounded bg-white dark:bg-[#141822] border border-ink-200 dark:border-white/10 text-[11.5px] font-medium text-ink-800 dark:text-ink-100">E{i + 1}. {els[i]?.name}</span>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                    <div className="space-y-1.5 pt-3 border-t border-ink-200/70 dark:border-white/[0.07]">
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-ink-500">{isId ? "Kuadran MICMAC (Live)" : "Live MICMAC Quadrants"}</div>
                      {micmacItems.map(item => (
                        <div key={item.idx} className="flex items-center justify-between gap-2 text-[11.5px] py-1">
                          <span className="truncate text-ink-800 dark:text-ink-100 font-medium">E{item.idx + 1}. {item.name}</span>
                          <span className="flex items-center gap-1.5 shrink-0">
                            <span className="font-mono-num text-[10.5px] text-ink-400">D:{item.drv}/P:{item.dep}</span>
                            <span className={classNames("px-1.5 py-0.5 rounded text-[10px] font-semibold", item.tone)}>{item.q}</span>
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })() : liveSummary && (
                <>
                  {/* Live CR Meter */}
                  <div className="p-3 rounded-lg bg-[#FBFBFC] dark:bg-white/[0.03] border border-ink-200/70 dark:border-white/[0.07]">
                    <div className="flex items-baseline justify-between">
                      <span className="text-[11.5px] font-medium text-ink-500">{isId ? "Consistency Ratio (CR)" : "Consistency Ratio (CR)"}</span>
                      <span className={classNames("font-mono-num text-[18px] font-semibold", liveSummary.activeCR <= 0.10 ? "text-emerald-600 dark:text-emerald-400" : "text-amber-600 dark:text-amber-400")} data-testid="live-cr-value">
                        {liveSummary.activeCR.toFixed(3)}
                      </span>
                    </div>
                    <div className="mt-2 h-1.5 rounded-full bg-ink-200 dark:bg-white/10 overflow-hidden">
                      <div className={classNames("h-full rounded-full transition-[width,background-color] duration-200", liveSummary.activeCR <= 0.10 ? "bg-emerald-500" : "bg-amber-500")} style={{ width: `${Math.min(100, Math.max(4, (liveSummary.activeCR / 0.2) * 100))}%` }} />
                    </div>
                    <div className="mt-1.5 text-[11px] text-ink-500 flex justify-between">
                      <span>{liveSummary.activeCR <= 0.10 ? (isId ? "Konsisten (≤ 0.10)" : "Consistent (≤ 0.10)") : (isId ? "Perlu ditinjau (> 0.10)" : "Needs review (> 0.10)")}</span>
                      <span className="font-mono-num">0.10 max</span>
                    </div>
                  </div>

                  {/* Live Criteria Weights */}
                  {liveSummary.critRanked.length > 0 && (
                    <div className="space-y-2">
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-ink-500">{isId ? "Bobot Kriteria" : "Criteria Weights"}</div>
                      {liveSummary.critRanked.map(item => (
                        <div key={item.id} className="space-y-1">
                          <div className="flex justify-between text-[12px]">
                            <span className="text-ink-800 dark:text-ink-100 font-medium truncate pr-2">{item.name}</span>
                            <span className="font-mono-num font-semibold text-ink-900 dark:text-white shrink-0">{(item.weight * 100).toFixed(1)}%</span>
                          </div>
                          <div className="h-1.5 rounded-full bg-ink-100 dark:bg-white/[0.07] overflow-hidden">
                            <div className="h-full rounded-full bg-brand-600 dark:bg-brand-400 transition-[width] duration-200" style={{ width: `${(item.weight * 100).toFixed(1)}%` }} />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Live Alternative Ranking */}
                  {liveSummary.altScores.length > 0 && (
                    <div className="space-y-2 pt-3 border-t border-ink-200/70 dark:border-white/[0.07]" data-testid="live-alt-ranking">
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-ink-500">{isId ? "Peringkat Alternatif (Live)" : "Live Alternative Ranking"}</div>
                      {liveSummary.altScores.map((alt, idx) => (
                        <div key={alt.id} className="space-y-1">
                          <div className="flex items-center justify-between text-[12px]">
                            <span className="flex items-center gap-1.5 min-w-0">
                              <span className={classNames("font-mono-num text-[10.5px] w-5 h-5 rounded grid place-items-center font-bold shrink-0", idx === 0 ? "bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300" : "bg-ink-100 dark:bg-white/[0.07] text-ink-500")}>#{idx + 1}</span>
                              <span className="text-ink-800 dark:text-ink-100 font-medium truncate">{alt.name}</span>
                            </span>
                            <span className="font-mono-num font-semibold text-ink-900 dark:text-white shrink-0">{(alt.score * 100).toFixed(1)}%</span>
                          </div>
                          <div className="h-1.5 rounded-full bg-ink-100 dark:bg-white/[0.07] overflow-hidden">
                            <div className={classNames("h-full rounded-full transition-[width] duration-200", idx === 0 ? "bg-emerald-500" : "bg-sky-500/80")} style={{ width: `${(alt.score * 100).toFixed(1)}%` }} />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </>
              )}
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}
Object.assign(window, {
  buildCaseLevels,
  downloadExcelTemplate,
  parseExcelCsvImport,
  exportPrintableQuestionnaire,
  FacilitatorEntryModal,
  WizardDirectEntry,
});
