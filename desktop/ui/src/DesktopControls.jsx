import React, { useEffect, useState } from 'react';

const COPY = {
  en: {
    pillOffline: 'Local SQLite (Offline)',
    pillOnline: 'Online Server',
    title: 'Desktop Collaboration Hub',
    subtitle: 'Switch between offline SQLite, .tdec file exchange, local LAN FGD, or online cloud sync.',
    modeLabel: 'Working Mode',
    localMode: 'Offline / Local SQLite',
    onlineMode: 'Online Server',
    serverUrl: 'Server API URL',
    saveServer: 'Save URL',
    selectCase: 'Select Case',
    noCases: 'No local cases yet — create one in the dashboard.',
    offlineTitle: 'Offline File Exchange (.tdec)',
    exportCase: 'Export Case (.tdec)',
    importCase: 'Import Case (.tdec)',
    exportResp: 'Export My Response (.tdec-resp)',
    importResp: 'Import Expert Response (.tdec-resp)',
    lanTitle: 'Local LAN FGD Session (No Internet)',
    startLan: 'Start Local Session',
    stopLan: 'Stop Session',
    lanRunning: 'LAN session active at:',
    copyUrl: 'Copy URL',
    copied: 'Copied!',
    cloudTitle: 'Online Cloud Sync (Optional)',
    syncNow: 'Publish / Sync to Server',
    close: 'Close',
    refresh: 'Refresh Cases',
  },
  id: {
    pillOffline: 'SQLite Lokal (Offline)',
    pillOnline: 'Server Online',
    title: 'Pusat Kolaborasi Desktop',
    subtitle: 'Pilih mode SQLite offline, pertukaran file .tdec, sesi FGD LAN lokal, atau sinkronisasi cloud.',
    modeLabel: 'Mode Kerja',
    localMode: 'Offline / SQLite Lokal',
    onlineMode: 'Server Online',
    serverUrl: 'URL API Server',
    saveServer: 'Simpan URL',
    selectCase: 'Pilih Kasus',
    noCases: 'Belum ada kasus lokal — buat kasus baru di dashboard.',
    offlineTitle: 'Pertukaran File Offline (.tdec)',
    exportCase: 'Ekspor Paket Kasus (.tdec)',
    importCase: 'Impor Paket Kasus (.tdec)',
    exportResp: 'Ekspor Jawaban Saya (.tdec-resp)',
    importResp: 'Impor Jawaban Pakar (.tdec-resp)',
    lanTitle: 'Sesi FGD LAN Lokal (Tanpa Internet)',
    startLan: 'Mulai Sesi Lokal',
    stopLan: 'Hentikan Sesi',
    lanRunning: 'Sesi LAN aktif di:',
    copyUrl: 'Salin URL',
    copied: 'Tersalin!',
    cloudTitle: 'Sinkronisasi Cloud Online (Opsional)',
    syncNow: 'Publikasi / Sinkron ke Server',
    close: 'Tutup',
    refresh: 'Muat Ulang Kasus',
  },
};

function downloadJsonFile(filename, content) {
  const blob = new Blob([content], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function pickJsonFile() {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.tdec,.json,.tdec-resp';
    input.onchange = async (e) => {
      const file = e.target.files?.[0];
      if (!file) return resolve(null);
      resolve(await file.text());
    };
    input.click();
  });
}

export default function DesktopControls() {
  const ds = window.desktopService;
  const [open, setOpen] = useState(false);
  const [lang, setLang] = useState(window.__DECIDEAI_LANG__ || 'en');
  const [mode, setMode] = useState(ds?.getMode?.() || 'local');
  const [serverUrl, setServerUrl] = useState(ds?.getServerUrl?.() || 'http://localhost:3000/api/v1');
  const [cases, setCases] = useState([]);
  const [selectedCaseId, setSelectedCaseId] = useState('');
  const [lanInfo, setLanInfo] = useState(null);
  const [statusMsg, setStatusMsg] = useState('');
  const [copied, setCopied] = useState(false);

  const c = COPY[lang === 'id' ? 'id' : 'en'];

  useEffect(() => {
    const id = setInterval(() => {
      const cur = window.__DECIDEAI_LANG__ || (document.documentElement.lang === 'id' ? 'id' : 'en');
      setLang((prev) => (prev !== cur ? cur : prev));
    }, 400);
    return () => clearInterval(id);
  }, []);

  const loadCases = async () => {
    if (!ds?.isTauri?.()) return;
    try {
      const res = await window.casesService.getCases();
      const list = res?.data || [];
      setCases(list);
      if (list.length > 0 && !selectedCaseId) setSelectedCaseId(list[0].id);
    } catch (err) {
      setStatusMsg(err.message || String(err));
    }
  };

  useEffect(() => {
    if (open) loadCases();
  }, [open, mode]);

  if (!ds || !ds.isTauri?.()) return null;

  const handleSwitchMode = (nextMode) => {
    ds.setMode(nextMode);
    setMode(nextMode);
    setStatusMsg(nextMode === 'local' ? 'Switched to Local SQLite (Offline)' : 'Switched to Online Server');
    window.location.reload();
  };

  const handleExportCase = async () => {
    if (!selectedCaseId) return;
    try {
      const json = await ds.exportCasePackage(selectedCaseId);
      const found = cases.find((x) => x.id === selectedCaseId);
      const slug = (found?.name || selectedCaseId).replace(/\s+/g, '_');
      downloadJsonFile(`${slug}.tdec.json`, json);
      setStatusMsg(`Exported ${slug}.tdec.json`);
    } catch (e) {
      setStatusMsg(String(e));
    }
  };

  const handleImportCase = async () => {
    try {
      const text = await pickJsonFile();
      if (!text) return;
      const newId = await ds.importCasePackage(text);
      setStatusMsg(`Imported case (${newId})`);
      await loadCases();
    } catch (e) {
      setStatusMsg(String(e));
    }
  };

  const handleExportResp = async () => {
    if (!selectedCaseId) return;
    try {
      const json = await ds.exportExpertResponse(selectedCaseId);
      downloadJsonFile(`response-${selectedCaseId.slice(0, 8)}.tdec-resp.json`, json);
      setStatusMsg('Exported expert response package (.tdec-resp.json)');
    } catch (e) {
      setStatusMsg(String(e));
    }
  };

  const handleImportResp = async () => {
    if (!selectedCaseId) return;
    try {
      const text = await pickJsonFile();
      if (!text) return;
      const count = await ds.importExpertResponse(selectedCaseId, text);
      setStatusMsg(`Imported ${count} judgment level(s) into local SQLite.`);
    } catch (e) {
      setStatusMsg(String(e));
    }
  };

  const handleStartLan = async () => {
    if (!selectedCaseId) return;
    try {
      const info = await ds.startLanSession(selectedCaseId, 8787);
      setLanInfo(info);
      setStatusMsg(`LAN session started at ${info.url}`);
    } catch (e) {
      setStatusMsg(String(e));
    }
  };

  const handleStopLan = async () => {
    try {
      await ds.stopLanSession();
      setLanInfo(null);
      setStatusMsg('LAN session stopped.');
    } catch (e) {
      setStatusMsg(String(e));
    }
  };

  const handleSyncOnline = async () => {
    if (!selectedCaseId) return;
    try {
      const out = await ds.syncCaseOnline(selectedCaseId, serverUrl, null);
      setStatusMsg(`Synced to ${out.server_url} (remote ID: ${out.remote_case_id})`);
    } catch (e) {
      setStatusMsg(String(e));
    }
  };

  return (
    <>
      {/* Floating status pill in bottom-left corner so it never overlaps bottom-right Wizard/Submit buttons */}
      <button
        onClick={() => setOpen(true)}
        className="fixed bottom-3 left-3 z-50 flex items-center gap-2 px-3.5 py-2 rounded-full shadow-lg border border-ink-200 dark:border-ink-700 bg-white/95 dark:bg-ink-900/95 text-[12px] font-semibold text-ink-800 dark:text-ink-100 hover:border-brand-500 transition"
        title={c.title}
      >
        <span className={`w-2 h-2 rounded-full ${mode === 'local' ? 'bg-emerald-500' : 'bg-sky-500'}`} />
        <span>{mode === 'local' ? c.pillOffline : c.pillOnline}</span>
        {lanInfo && <span className="px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-900/50 text-amber-800 dark:text-amber-200 text-[10px]">LAN</span>}
      </button>

      {open && (
        <div className="fixed inset-0 z-50 bg-ink-950/50 backdrop-blur-sm grid place-items-center p-4">
          <div className="w-full max-w-xl rounded-2xl bg-white dark:bg-ink-900 border border-ink-200 dark:border-ink-800 shadow-2xl p-6 space-y-5 max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="font-serif text-[20px] text-ink-900 dark:text-ink-50">{c.title}</h2>
                <p className="text-[12.5px] text-ink-500 mt-0.5">{c.subtitle}</p>
              </div>
              <button onClick={() => setOpen(false)} className="px-2.5 py-1 rounded-lg text-[12px] font-semibold bg-ink-100 dark:bg-ink-800 text-ink-600 dark:text-ink-300">
                {c.close}
              </button>
            </div>

            {/* Mode Switcher */}
            <div className="space-y-2">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-ink-500">{c.modeLabel}</div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => handleSwitchMode('local')}
                  className={`p-3 rounded-xl border text-left text-[13px] font-semibold transition ${
                    mode === 'local'
                      ? 'border-brand-500 bg-brand-50 dark:bg-brand-950/40 text-brand-700 dark:text-brand-300'
                      : 'border-ink-200 dark:border-ink-700 text-ink-600 dark:text-ink-300'
                  }`}
                >
                  {c.localMode}
                </button>
                <button
                  onClick={() => handleSwitchMode('online')}
                  className={`p-3 rounded-xl border text-left text-[13px] font-semibold transition ${
                    mode === 'online'
                      ? 'border-brand-500 bg-brand-50 dark:bg-brand-950/40 text-brand-700 dark:text-brand-300'
                      : 'border-ink-200 dark:border-ink-700 text-ink-600 dark:text-ink-300'
                  }`}
                >
                  {c.onlineMode}
                </button>
              </div>
            </div>

            {/* Case selector */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-[11px] font-semibold uppercase tracking-wider text-ink-500">{c.selectCase}</label>
                <button onClick={loadCases} className="text-[11px] text-brand-600 hover:underline">{c.refresh}</button>
              </div>
              {cases.length === 0 ? (
                <p className="text-[12px] text-ink-500 italic">{c.noCases}</p>
              ) : (
                <select
                  value={selectedCaseId}
                  onChange={(e) => setSelectedCaseId(e.target.value)}
                  className="w-full h-9 px-3 rounded-lg border border-ink-200 dark:border-ink-700 bg-white dark:bg-ink-950 text-[13px]"
                >
                  {cases.map((cs) => (
                    <option key={cs.id} value={cs.id}>{cs.name} ({cs.method})</option>
                  ))}
                </select>
              )}
            </div>

            {/* Offline .tdec Exchange */}
            <div className="p-4 rounded-xl bg-ink-50 dark:bg-ink-950/60 border border-ink-200 dark:border-ink-800 space-y-2.5">
              <div className="text-[12.5px] font-semibold text-ink-800 dark:text-ink-100">{c.offlineTitle}</div>
              <div className="grid grid-cols-2 gap-2">
                <button onClick={handleExportCase} disabled={!selectedCaseId} className="px-3 py-2 rounded-lg bg-brand-600 text-white text-[12px] font-semibold disabled:opacity-40">{c.exportCase}</button>
                <button onClick={handleImportCase} className="px-3 py-2 rounded-lg bg-white dark:bg-ink-800 border border-ink-200 dark:border-ink-700 text-[12px] font-semibold">{c.importCase}</button>
                <button onClick={handleExportResp} disabled={!selectedCaseId} className="px-3 py-2 rounded-lg bg-white dark:bg-ink-800 border border-ink-200 dark:border-ink-700 text-[12px] font-semibold disabled:opacity-40">{c.exportResp}</button>
                <button onClick={handleImportResp} disabled={!selectedCaseId} className="px-3 py-2 rounded-lg bg-emerald-600 text-white text-[12px] font-semibold disabled:opacity-40">{c.importResp}</button>
              </div>
            </div>

            {/* Local LAN FGD Session */}
            <div className="p-4 rounded-xl bg-ink-50 dark:bg-ink-950/60 border border-ink-200 dark:border-ink-800 space-y-2.5">
              <div className="text-[12.5px] font-semibold text-ink-800 dark:text-ink-100">{c.lanTitle}</div>
              {lanInfo ? (
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-[12px] text-ink-600 dark:text-ink-300">{c.lanRunning}</span>
                  <code className="px-2 py-1 rounded bg-white dark:bg-ink-900 border border-ink-200 dark:border-ink-700 text-[12px] font-mono text-brand-600">{lanInfo.url}</code>
                  <button
                    onClick={() => { navigator.clipboard?.writeText(lanInfo.url); setCopied(true); setTimeout(() => setCopied(false), 1500); }}
                    className="px-2.5 py-1 rounded-lg bg-ink-200 dark:bg-ink-800 text-[11.5px] font-semibold"
                  >
                    {copied ? c.copied : c.copyUrl}
                  </button>
                  <button onClick={handleStopLan} className="ml-auto px-3 py-1.5 rounded-lg bg-rose-600 text-white text-[12px] font-semibold">{c.stopLan}</button>
                </div>
              ) : (
                <button onClick={handleStartLan} disabled={!selectedCaseId} className="px-3 py-2 rounded-lg bg-amber-600 text-white text-[12px] font-semibold disabled:opacity-40">
                  {c.startLan}
                </button>
              )}
            </div>

            {/* Online Cloud Sync */}
            <div className="p-4 rounded-xl bg-ink-50 dark:bg-ink-950/60 border border-ink-200 dark:border-ink-800 space-y-2.5">
              <div className="text-[12.5px] font-semibold text-ink-800 dark:text-ink-100">{c.cloudTitle}</div>
              <div className="flex gap-2">
                <input
                  value={serverUrl}
                  onChange={(e) => setServerUrl(e.target.value)}
                  placeholder="https://api.example.com/api/v1"
                  className="flex-1 h-9 px-3 rounded-lg border border-ink-200 dark:border-ink-700 bg-white dark:bg-ink-900 text-[12.5px]"
                />
                <button onClick={() => { ds.setServerUrl(serverUrl); setStatusMsg(`Saved server URL: ${serverUrl}`); }} className="px-3 rounded-lg bg-ink-200 dark:bg-ink-800 text-[12px] font-semibold">
                  {c.saveServer}
                </button>
              </div>
              <button onClick={handleSyncOnline} disabled={!selectedCaseId} className="px-3 py-2 rounded-lg bg-sky-600 text-white text-[12px] font-semibold disabled:opacity-40">
                {c.syncNow}
              </button>
            </div>

            {statusMsg && (
              <div className="p-2.5 rounded-lg bg-brand-50 dark:bg-brand-950/40 border border-brand-200 dark:border-brand-900 text-[12px] text-brand-800 dark:text-brand-200 break-all">
                {statusMsg}
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
