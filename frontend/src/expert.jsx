/* Expert screens — dashboard, pairwise-fill */

const EXPERT_NAV = [
  { id: 'dashboard', labelKey: 'expert.nav.dashboard', icon: 'home' },
  { id: 'help',      labelKey: 'expert.nav.help',      icon: 'info' },
];
// Sidebar renders item.label, so resolve the keys at render time.
const expertNav = (t) => EXPERT_NAV.map(it => ({ ...it, label: t(it.labelKey) }));

// =====================================================
// Expert Dashboard
// =====================================================
function ExpertDashboard({ go, theme, onToggleTheme, onSwitchRole, user }) {
  const { t, lang } = useLanguage();
  const locale = lang === 'id' ? 'id-ID' : 'en-US';
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [dashboardData, setDashboardData] = useState({ invitations: [], stats: { activeCases: 0, completedCases: 0, avgCR: 0, totalContributions: 0 } });
  const [loading, setLoading] = useState(true);

  // Use notifications hook for real-time notifications
  const { notifications: allNotifications, unreadCount, markAsRead, markAllAsRead } = useNotifications(30000);

  useEffect(() => {
    const fetchDashboardData = async () => {
      try {
        setLoading(true);
        const response = await window.expertsService.getExpertDashboard();
        console.log('Dashboard response:', response);

        if (!response.success) {
          console.error('Dashboard fetch failed:', response.error?.message);
          setDashboardData({ invitations: [], stats: {} });
          return;
        }

        const data = response.data || { invitations: [], stats: {} };
        console.log('Dashboard data extracted:', data);
        setDashboardData(data);
      } catch (error) {
        console.error('Failed to fetch expert dashboard:', error);
        alert(t('expert.dash.fetchError', { msg: error.message }));
        setDashboardData({ invitations: [], stats: {} });
      } finally {
        setLoading(false);
      }
    };
    fetchDashboardData();
  }, []);

  const invitations = dashboardData.invitations || [];
  const stats = dashboardData.stats || {};
  const [selectedCaseId, setSelectedCaseId] = useState(null);
  const selectedCase = invitations.find(it => (it.case_id || it.caseId) === selectedCaseId);

  return (
    <div className="flex min-h-screen app-canvas">
      <Sidebar items={expertNav(t)} active="dashboard" onChange={(item) => {
        switch(item) {
          case 'dashboard': go({ screen: 'expert-dashboard' }); break;
          case 'help': go({ screen: 'expert-tutorial' }); break;
        }
      }} isOpen={sidebarOpen} onToggle={() => setSidebarOpen(!sidebarOpen)}
        footer={
          <div className="p-3 border-t border-ink-200 dark:border-ink-800 flex items-center gap-2">
            <Avatar name={user?.name || 'Dr Budi'} color="#10b981"/>
            <div className="min-w-0 flex-1">
              <div className="text-[12.5px] font-semibold truncate text-ink-800 dark:text-ink-100">{user?.name}</div>
              <div className="text-[11px] text-emerald-600">{t('expert.role')}</div>
            </div>
            <button onClick={() => { try { window.authService?.logout()?.catch(() => {}); } catch {} try { localStorage.removeItem('decideai:user'); localStorage.removeItem('decideai:route'); } catch {} go({ screen: 'landing' }); }} className="w-8 h-8 grid place-items-center rounded-md hover:bg-ink-100 dark:hover:bg-ink-800 text-ink-500" title={t('expert.signOut')}><Icon name="logout" className="w-4 h-4"/></button>
          </div>
        }
      />
      <div className="flex-1 min-w-0">
        <TopBar
          title={t('expert.dash.welcome', { name: (user?.name || '').split(' ')[0] || t('expert.dash.defaultName') })}
          subtitle={t('expert.dash.subtitle')}
          theme={theme} onToggleTheme={onToggleTheme}
          onSwitchRole={onSwitchRole} role="expert"
          notifications={allNotifications}
          unreadCount={unreadCount}
          onMarkAsRead={markAsRead}
          onMarkAllAsRead={markAllAsRead}
        />
        <main className="p-6 max-w-[1360px] mx-auto space-y-5 anim-fade">
          <Card className="overflow-hidden">
            <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-ink-200/70 dark:divide-white/[0.07]">
              {[
                { label: t("expert.dash.statActive"), value: String(stats.activeCases || 0), sub: t("expert.dash.statActiveDelta"), dot: "bg-brand-500" },
                { label: t("expert.dash.statCompleted"), value: String(stats.completedCases || 0), sub: t("expert.dash.statCompletedDelta"), dot: "bg-emerald-500" },
                { label: t("expert.dash.statAvgCr"), value: (stats.avgCR || 0).toFixed(3), sub: (stats.avgCR || 0) <= 0.10 ? t("expert.dash.belowThreshold") : t("expert.dash.aboveThreshold"), dot: (stats.avgCR || 0) <= 0.10 ? "bg-emerald-500" : "bg-amber-500" },
                { label: t("expert.dash.statContrib"), value: String(stats.totalContributions || 0), sub: t("expert.dash.statContribDelta"), dot: "bg-sky-500" },
              ].map((m, idx) => (
                <div key={idx} className="px-5 py-4">
                  <div className="inline-flex items-center gap-2 text-[12px] font-medium text-ink-500 dark:text-ink-400">
                    <span className={classNames("w-2 h-2 rounded-full", m.dot)} />
                    {m.label}
                  </div>
                  <div className="mt-1.5 flex items-baseline gap-2.5">
                    <span className="font-mono-num text-[24px] font-semibold tracking-tight text-ink-900 dark:text-white leading-none">{m.value}</span>
                    <span className="text-[11.5px] text-ink-400 dark:text-ink-500 truncate">{m.sub}</span>
                  </div>
                </div>
              ))}
            </div>
          </Card>

          <div className="grid grid-cols-1 xl:grid-cols-[1fr_320px] gap-5">
            <Card>
              <div className="flex items-center justify-between p-4 border-b border-ink-200 dark:border-ink-800">
                <div>
                  <h2 className="font-serif text-[20px] text-ink-900 dark:text-ink-50">{t('expert.dash.invitedCases')}</h2>
                  <p className="text-[12px] text-ink-500">{t('expert.dash.caseCount', { n: invitations.length })} {stats.activeCases > 0 ? t('expert.dash.activeCount', { n: stats.activeCases }) : ''}</p>
                </div>
              </div>
              {loading ? (
                <div className="p-8 text-center text-ink-500">{t('expert.dash.loading')}</div>
              ) : invitations.length === 0 ? (
                <div className="p-8 text-center text-ink-500">{t('expert.dash.empty')}</div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 p-4">
                  {invitations.map(it => {
                    const caseId = it.case_id || it.caseId;
                    const ddl = new Date(it.cases?.deadline || it.deadline);
                    const days = Math.ceil((ddl - new Date()) / (1000*60*60*24));
                    const caseName = it.cases?.name || it.name;
                    const caseMethod = it.cases?.method || it.method;
                    const creatorName = it.cases?.users?.name || it.creator || 'Unknown';
                    const caseStatus = it.status || 'invited';

                    // Status color mapping
                    const statusColors = {
                      'invited': { bg: 'bg-blue-50 dark:bg-blue-950/30', border: 'border-blue-200 dark:border-blue-900', text: 'text-blue-700 dark:text-blue-300', badge: 'blue' },
                      'in_progress': { bg: 'bg-amber-50 dark:bg-amber-950/30', border: 'border-amber-200 dark:border-amber-900', text: 'text-amber-700 dark:text-amber-300', badge: 'amber' },
                      'completed': { bg: 'bg-emerald-50 dark:bg-emerald-950/30', border: 'border-emerald-200 dark:border-emerald-900', text: 'text-emerald-700 dark:text-emerald-300', badge: 'green' }
                    };
                    const colors = statusColors[caseStatus] || statusColors['invited'];

                    return (
                      <div
                        key={caseId}
                        className={classNames(
                          'p-4 rounded-xl border cursor-pointer transition-[border-color,background-color,box-shadow] duration-150',
                          selectedCaseId === caseId ? "border-brand-500 bg-brand-50/35 dark:bg-brand-950/20 ring-2 ring-brand-500/20" : "border-ink-200/80 dark:border-white/[0.08] bg-white dark:bg-[#141822] hover:border-ink-300 dark:hover:border-white/15"
                        )}
                        onClick={() => setSelectedCaseId(caseId)}
                      >
                        <div className="flex items-start gap-3 mb-3">
                          <div className="w-9 h-9 rounded-lg bg-ink-100 dark:bg-white/[0.07] border border-ink-200/70 dark:border-white/[0.08] grid place-items-center text-brand-600 dark:text-brand-400 shrink-0">
                            <Icon name="target" className="w-4 h-4"/>
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="text-[13.5px] font-semibold text-ink-900 dark:text-ink-50 truncate">{caseName}</div>
                            <div className="text-[11px] text-ink-500 dark:text-ink-400 truncate">{t('expert.dash.from', { name: creatorName })}</div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 mb-3">
                          <MethodBadge method={caseMethod}/>
                          <Badge tone={colors.badge}>
                            {caseStatus === 'completed' ? t('status.completed') : caseStatus === 'in_progress' ? t('status.inProgress') : t('status.invited')}
                          </Badge>
                        </div>

                        <div className={classNames('text-[11px] mb-3 px-2 py-1.5 rounded', colors.text, colors.bg)}>
                          <div className="font-medium">
                            {days <= 7 && days > 0 && t('expert.dash.daysLeftAt', { days, time: ddl.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' }) })}
                            {days <= 0 && t('expert.dash.deadlinePassed')}
                            {days > 7 && `${ddl.toLocaleDateString(locale)} · ${ddl.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' })}`}
                          </div>
                        </div>

                        <Button size="sm" className="w-full" iconRight="arrowR"
                          onClick={(e) => { e.stopPropagation(); go({ screen: 'expert-fill', caseId }); }}>
                          {caseStatus === 'completed' ? t('caseCard.view') : caseStatus === 'invited' ? t('expert.dash.start') : t('expert.dash.continue')}
                        </Button>
                      </div>
                    );
                  })}
                </div>
              )}
            </Card>

            {/* Case details sidebar */}
            {selectedCase ? (
              <div className="space-y-4">
                <Card className="p-4">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="font-serif text-[16px] text-ink-900 dark:text-ink-50">{t('expert.dash.caseDetail')}</h3>
                    <button onClick={() => setSelectedCaseId(null)} className="text-ink-400 hover:text-ink-600 dark:hover:text-ink-300">
                      <Icon name="close" className="w-4 h-4"/>
                    </button>
                  </div>

                  <div className="space-y-3">
                    <div>
                      <div className="text-[11px] text-ink-500 uppercase tracking-wider font-semibold">{t('expert.dash.name')}</div>
                      <div className="text-[13.5px] text-ink-900 dark:text-ink-50 font-medium">{selectedCase.cases?.name || selectedCase.name}</div>
                    </div>

                    <div>
                      <div className="text-[11px] text-ink-500 uppercase tracking-wider font-semibold">{t('expert.dash.method')}</div>
                      <MethodBadge method={selectedCase.cases?.method || selectedCase.method}/>
                    </div>

                    <div>
                      <div className="text-[11px] text-ink-500 uppercase tracking-wider font-semibold">{t('expert.dash.creator')}</div>
                      <div className="text-[13px] text-ink-700 dark:text-ink-300">{selectedCase.cases?.users?.name || selectedCase.creator || 'Unknown'}</div>
                    </div>

                    <div>
                      <div className="text-[11px] text-ink-500 uppercase tracking-wider font-semibold">{t('expert.dash.deadline')}</div>
                      <div className="text-[13px] text-ink-700 dark:text-ink-300 font-medium">
                        {new Date(selectedCase.cases?.deadline || selectedCase.deadline).toLocaleString(locale, {
                          year: 'numeric',
                          month: 'long',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit'
                        })}
                      </div>
                    </div>

                    {selectedCase.cases?.description && (
                      <div>
                        <div className="text-[11px] text-ink-500 uppercase tracking-wider font-semibold mb-1">{t('expert.dash.description')}</div>
                        <div className="text-[12px] text-ink-600 dark:text-ink-400 leading-relaxed">{selectedCase.cases.description}</div>
                      </div>
                    )}
                  </div>
                </Card>

                <Card className="p-4 bg-brand-50/40 dark:bg-brand-950/20 border-brand-200/60 dark:border-brand-900">
                  <Badge tone="brand" icon="info">{t('expert.dash.crReminder')}</Badge>
                  <p className="text-[12px] text-brand-900/80 dark:text-brand-200/80 mt-2">{t('expert.dash.crReminderBody')}</p>
                </Card>
              </div>
            ) : (
              <div className="space-y-4">
                <Card className="p-4">
                  <h3 className="font-serif text-[18px] text-ink-900 dark:text-ink-50 mb-2">{t('expert.dash.howItWorks')}</h3>
                  <ol className="space-y-2.5 text-[12.5px] text-ink-600 dark:text-ink-300">
                    {[1, 2, 3, 4].map(n => ({ t: t(`expert.dash.step${n}Title`), d: t(`expert.dash.step${n}Desc`) })).map((s, i) => (
                      <li key={i} className="flex items-start gap-2.5">
                        <span className="w-5 h-5 grid place-items-center rounded-full bg-brand-100 dark:bg-brand-950/40 text-brand-700 dark:text-brand-300 text-[11px] font-bold mt-0.5">{i+1}</span>
                        <div>
                          <div className="font-semibold text-ink-800 dark:text-ink-100">{s.t}</div>
                          <div className="text-ink-500 dark:text-ink-400">{s.d}</div>
                        </div>
                      </li>
                    ))}
                  </ol>
                </Card>

                <Card className="p-4 bg-emerald-50/40 dark:bg-emerald-950/20 border-emerald-200/60 dark:border-emerald-900">
                  <Badge tone="green" icon="check">{t('expert.dash.privacy')}</Badge>
                  <p className="text-[12.5px] text-emerald-900/80 dark:text-emerald-200/80 mt-2 leading-relaxed">
                    {t('expert.dash.privacy1')} <b>{t('expert.dash.privacy2')}</b> {t('expert.dash.privacy3')}
                  </p>
                </Card>
              </div>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}

// =====================================================
// Expert Filling — pairwise matrix interface
// =====================================================
function ExpertFill({ go, theme, onToggleTheme, onSwitchRole, user, caseId }) {
  console.log('[ExpertFill] Props received:', { caseId, user: user?.email });
  const { t, lang } = useLanguage();

  const [caseData, setCaseData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [alreadySubmitted, setAlreadySubmitted] = useState(false);
  const [startTime] = useState(Date.now());
  const [currentUserId, setCurrentUserId] = useState(null);
  const methods = useMethods();

  // Draft key is namespaced per user so two accounts on the same browser
  // don't read or overwrite each other's work.
  const storageKey = `judgments:${user?.id || 'anon'}:${caseId}`;

  // Crisp Saaty value -> TFN [l, m, u], for restoring fuzzy drafts that the
  // backend stores defuzzified.
  const fuzzifyValue = (x) => {
    if (x === 1) return [1, 1, 1];
    if (x > 1) return [Math.max(1, x - 1), x, Math.min(9, x + 1)];
    const inv = 1 / x;
    return [1 / Math.min(9, inv + 1), x, 1 / Math.max(1, inv - 1)];
  };

  useEffect(() => {
    const fetchCaseData = async () => {
      try {
        setLoading(true);
        setError(null);
        if (!caseId) {
          setError(t('expert.fill.noCase'));
          setLoading(false);
          return;
        }

        const response = await window.casesService.getCaseById(caseId);
        const raw = response.data || null;

        // The API returns criteria as flat rows (level 1 + level 2 linked by
        // parent_criteria_id) and goal as a row object; this screen expects
        // nested criteria with .subs and a goal name string. Without this
        // transform, sub-criteria were treated as top-level criteria and a
        // goal object crashed the render.
        let data = raw;
        if (raw && Array.isArray(raw.criteria)) {
          const subsByParent = {};
          raw.criteria.forEach(cr => {
            if (cr.parent_criteria_id) {
              if (!subsByParent[cr.parent_criteria_id]) subsByParent[cr.parent_criteria_id] = [];
              subsByParent[cr.parent_criteria_id].push(cr);
            }
          });
          data = {
            ...raw,
            goal: raw.goal && typeof raw.goal === 'object' ? raw.goal.name : raw.goal,
            criteria: raw.criteria
              .filter(cr => !cr.parent_criteria_id)
              .map(cr => ({ ...cr, subs: cr.subs && cr.subs.length ? cr.subs : (subsByParent[cr.id] || []) })),
          };
        }
        setCaseData(data);

        const fuzzy = isFuzzyMethod(data?.method);

        // Server drafts are authoritative. A local draft is only a recovery
        // cache for levels that have not reached the server yet; it must never
        // overwrite a server value or cross an account boundary.
        let restored = {};
        try {
          const resp = await window.judgmentsService.getMyJudgments(caseId);
          // Submission locks the whole case for this expert (backend rejects
          // further draft saves once any level is submitted=true) — reflect
          // that here so the fill screen doesn't let them edit toward a 409.
          setAlreadySubmitted((resp.data || []).some(row => row.submitted));
          (resp.data || []).forEach(row => {
            const comps = {};
            Object.entries(row.comparisons || {}).forEach(([key, v]) => {
              comps[key] = fuzzy && !Array.isArray(v) ? fuzzifyValue(v) : v;
            });
            if (Object.keys(comps).length > 0) restored[row.levelId] = comps;
          });
        } catch (err) {
          console.warn('[ExpertFill] Could not load saved judgments from server:', err);
        }

        try {
          const savedLocal = localStorage.getItem(storageKey);
          if (savedLocal) {
            const localDraft = JSON.parse(savedLocal);
            restored = { ...localDraft, ...restored };
          }
        } catch (err) {
          console.warn('[ExpertFill] Could not parse local draft:', err);
        }

        if (Object.keys(restored).length > 0) {
          setJudgments(restored);
          // Undo history must start from the restored state — starting from
          // {} meant a single Ctrl+Z wiped the entire loaded draft.
          setHistoryStack([restored]);
          setHistoryIndex(0);
        }
        setLoading(false);

        // Get current user ID (submit fallback also uses the user prop)
        try {
          const meResponse = await window.authService.getMe();
          setCurrentUserId((meResponse.data || {}).id);
        } catch (err) {
          console.warn('[ExpertFill] getMe failed:', err);
        }
      } catch (error) {
        console.error('[ExpertFill] Error:', error);
        setError(error.message);
        setLoading(false);
      }
    };
    fetchCaseData();
  }, [caseId]);

  // Public flows must never render demo data when routing data is missing.
  const c = caseData || { criteria: [], alternatives: [] };

  // levels: goal, criteria, sub-criteria, each criterion has alts comparison
  const levels = useMemo(() => {
    if (!c || !c.criteria) return [];
    const arr = [
      { id: 'crit', label: t('expert.fill.levelCrit'), items: c.criteria, parentName: c.goal || 'Goal', kind:'criteria' },
    ];
    c.criteria.forEach(cr => {
      if (cr.subs && cr.subs.length > 0) {
        arr.push({ id: 'sub-' + cr.id, label: t('expert.fill.levelSub', { name: cr.name }), items: cr.subs, parentName: cr.name, kind:'subs' });
      }
    });
    c.criteria.forEach(cr => {
      arr.push({ id: 'alt-' + cr.id, label: t('expert.fill.levelAlt', { name: cr.name }), items: c.alternatives, parentName: cr.name, kind:'alts' });
    });
    // ANP/Fuzzy ANP: inner dependence among criteria. A criterion influenced
    // by 2+ others needs a pairwise comparison of those influencers (1
    // influencer gets weight 1 with no judgment needed — see results.js).
    if (isAnpMethod(c.method)) {
      c.criteria.forEach(cr => {
        const influencers = c.criteria.filter(x => x.id !== cr.id && (c.dependencies || []).some(d =>
          String(d.from_criteria_id) === String(x.id) && String(d.to_criteria_id) === String(cr.id)
        ));
        if (influencers.length >= 2) {
          arr.push({ id: 'dep-' + cr.id, label: t('expert.fill.levelDep', { name: cr.name }), items: influencers, parentName: cr.name, kind: 'deps' });
        }
      });
    }
    return arr;
  }, [c, t]);

  const initialState = useMemo(() => {
    const st = {};
    if (!c || !c.criteria) return st;
    return st;
  }, [c]);

  const [judgments, setJudgments] = useState(initialState);
  const [historyStack, setHistoryStack] = useState([initialState]);
  const [historyIndex, setHistoryIndex] = useState(0);
  const [activeLevel, setActiveLevel] = useState('crit');
  const [showSubmit, setShowSubmit] = useState(false);
  const [lastSaveTime, setLastSaveTime] = useState(null);
  const [autoSaveEnabled] = useState(true);

  const setLevel = (lid, vals) => {
    const newJudgments = { ...judgments, [lid]: vals };
    setJudgments(newJudgments);

    // Add to history (limit to 10 changes to avoid memory issues)
    const newHistory = historyStack.slice(0, historyIndex + 1);
    newHistory.push(newJudgments);
    if (newHistory.length > 11) newHistory.shift();
    setHistoryStack(newHistory);
    setHistoryIndex(newHistory.length - 1);
  };

  // Undo last change
  const handleUndo = () => {
    if (historyIndex > 0) {
      const prevIndex = historyIndex - 1;
      setHistoryIndex(prevIndex);
      setJudgments(historyStack[prevIndex]);
    }
  };

  const canUndo = historyIndex > 0;

  // Persist every change to localStorage shortly after it happens. The old
  // version used a 30s interval whose timer was reset by every change, so an
  // actively-filling expert could navigate away with nothing ever saved.
  useEffect(() => {
    if (!autoSaveEnabled || !caseId) return;
    // Keep a browser recovery copy between server saves. The server remains
    // authoritative when the case is opened again.
    if (Object.keys(judgments).length === 0) return;
    const timer = setTimeout(() => {
      try {
        localStorage.setItem(storageKey, JSON.stringify(judgments));
        setLastSaveTime(new Date());
      } catch (error) {
        console.error('[ExpertFill] Auto-save failed:', error);
      }
    }, 800);
    return () => clearTimeout(timer);
  }, [judgments, caseId, autoSaveEnabled]);

  // Keyboard shortcut for undo (Ctrl+Z)
  useEffect(() => {
    const handleKeydown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'z' && !e.shiftKey) {
        e.preventDefault();
        if (canUndo) handleUndo();
      }
    };
    window.addEventListener('keydown', handleKeydown);
    return () => window.removeEventListener('keydown', handleKeydown);
  }, [canUndo, historyIndex, historyStack]);

  const levelStatus = (lid) => {
    const lv = levels.find(l => l.id === lid);
    if (!lv) return 'none';
    const j = judgments[lid] || {};
    const total = (lv.items.length * (lv.items.length - 1)) / 2;
    const filled = Object.keys(j).length;
    if (filled === 0) return 'none';
    if (filled < total) return 'part';
    return 'ok';
  };
  const totalProgress = useMemo(() => {
    let totalCells = 0, filledCells = 0;
    levels.forEach(lv => {
      const t = (lv.items.length * (lv.items.length - 1)) / 2;
      totalCells += t;
      filledCells += Object.keys(judgments[lv.id] || {}).length;
    });
    return { filled: filledCells, total: totalCells, pct: filledCells / totalCells };
  }, [judgments, levels]);

  const lv = levels.find(l => l.id === activeLevel) || levels[0];
  const lvJudg = judgments[activeLevel] || {};
  console.log('[ExpertFill] Current level:', activeLevel, 'Judgments stored:', Object.keys(lvJudg).length, 'Expected:', lv?.items.length > 0 ? (lv.items.length * (lv.items.length - 1)) / 2 : 0, 'Values:', lvJudg);

  // Determine mode based on case method
  const isFuzzy = isFuzzyMethod(c?.method);
  const mode = isFuzzy ? 'fuzzy' : 'saaty';

  // Build matrix based on mode
  const lvMatrix = useMemo(() => {
    if (isFuzzy) {
      // For fuzzy, lvJudg contains TFN values [l,m,u], create TFN matrix
      const n = lv?.items.length || 0;
      const tfnMatrix = Array.from({ length: n }, () => Array(n).fill([1,1,1]));
      for (let i = 0; i < n; i++) {
        tfnMatrix[i][i] = [1,1,1];
        for (let j = i + 1; j < n; j++) {
          const tfn = lvJudg[`${i}-${j}`] || [1,1,1];
          tfnMatrix[i][j] = tfn;
          tfnMatrix[j][i] = [1/tfn[2], 1/tfn[1], 1/tfn[0]]; // reciprocal
        }
      }
      return tfnMatrix;
    } else {
      return buildMatrix(lv?.items.length || 0, lvJudg);
    }
  }, [lv, lvJudg, isFuzzy]);

  const allFilled = Object.keys(lvJudg).length === (lv.items.length * (lv.items.length - 1)) / 2;

  // Calculate CR based on mode
  const lvCR = useMemo(() => {
    if (!lv || lv.items.length < 3) return null;
    if (isFuzzy) {
      // Defuzzify by modal value m, not centroid — the centroid of a
      // reciprocal TFN isn't the reciprocal of the centroid, so a
      // centroid-defuzzified matrix isn't reciprocal and CR is ill-defined.
      const defuzzifiedMatrix = lvMatrix.map(row => row.map(tfn => tfn[1]));
      return ahpCRfromMatrix(defuzzifiedMatrix);
    } else {
      return ahpCRfromMatrix(lvMatrix);
    }
  }, [lvMatrix, lv, isFuzzy]);

  // Calculate weights based on mode
  const lvWeights = useMemo(() => {
    if (!lv || lv.items.length < 2) return null;
    if (isFuzzy) {
      return window.fuzzyPriorities(lvMatrix);
    } else {
      return ahpPriorities(lvMatrix);
    }
  }, [lvMatrix, lv, isFuzzy]);

  // Calculate overall CR from all levels with 3+ items
  const overallCR = useMemo(() => {
    const crs = [];
    levels.forEach(level => {
      if (level.items.length >= 3) {
        const jdg = judgments[level.id] || {};
        let m;
        if (isFuzzy) {
          const n = level.items.length;
          const tfnMatrix = Array.from({ length: n }, () => Array(n).fill([1,1,1]));
          for (let i = 0; i < n; i++) {
            tfnMatrix[i][i] = [1,1,1];
            for (let j = i + 1; j < n; j++) {
              const tfn = jdg[`${i}-${j}`] || [1,1,1];
              tfnMatrix[i][j] = tfn;
              tfnMatrix[j][i] = [1/tfn[2], 1/tfn[1], 1/tfn[0]];
            }
          }
          // Defuzzify by modal value m (see lvCR above) — keeps the matrix
          // reciprocal, unlike the centroid.
          m = tfnMatrix.map(row => row.map(tfn => tfn[1]));
        } else {
          m = buildMatrix(level.items.length, jdg);
        }
        const cr = ahpCRfromMatrix(m);
        if (cr) crs.push(cr.CR);
      }
    });
    return crs.length > 0 ? crs.reduce((a,b) => a+b) / crs.length : 0;
  }, [judgments, levels, isFuzzy]);

  const elapsedMinutes = Math.round((Date.now() - startTime) / 60000);

  // Push one level's judgments to the backend. Returns false on failure so
  // callers can warn instead of silently losing the data.
  const saveLevelToServer = async (levelId) => {
    const levelJudgments = judgments[levelId];
    if (!levelJudgments || Object.keys(levelJudgments).length === 0) return true;
    try {
      await window.judgmentsService.saveDraft(caseId, levelId, levelJudgments);
      return true;
    } catch (err) {
      console.error('[ExpertFill] Failed saving level to server:', levelId, err);
      return false;
    }
  };

  const goToNextLevel = async () => {
    // Proactive CR warning before proceeding
    if (lvCR && lvCR.CR > 0.1) {
      const crValue = lvCR.CR.toFixed(3);
      const proceed = window.confirm(t('expert.fill.crWarning', { cr: crValue }));
      if (!proceed) {
        return; // Abort navigation if user cancels
      }
    }

    const ok = await saveLevelToServer(activeLevel);
    if (!ok) {
      go({ toast: { message: t('expert.fill.serverSaveFailed'), type: 'error' } });
    }
    const idx = levels.findIndex(l => l.id === activeLevel);
    if (idx < levels.length - 1) setActiveLevel(levels[idx + 1].id);
    else setShowSubmit(true);
  };
  const goToPrevLevel = () => {
    const idx = levels.findIndex(l => l.id === activeLevel);
    if (idx > 0) setActiveLevel(levels[idx - 1].id);
  };

  // sidebar tree status
  const critStatusByLevel = (cid) => {
    const subSt = levelStatus('sub-' + cid);
    const altSt = levelStatus('alt-' + cid);
    const sts = [subSt, altSt].filter(Boolean);
    if (sts.every(s => s === 'ok')) return 'ok';
    if (sts.some(s => s === 'ok' || s === 'part')) return 'part';
    return 'none';
  };

  if (loading) {
    return (
      <div className="flex min-h-screen bg-ink-50 dark:bg-ink-950 items-center justify-center">
        <div className="text-center">
          <div className="text-ink-600 dark:text-ink-300">{t('expert.fill.loading')}</div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex min-h-screen bg-ink-50 dark:bg-ink-950 items-center justify-center">
        <div className="text-center">
          <div className="text-rose-600 dark:text-rose-400 font-semibold mb-2">{t('expert.error')}</div>
          <div className="text-ink-600 dark:text-ink-300 mb-4">{error}</div>
          <Button variant="secondary" onClick={() => go({ screen: 'expert-dashboard' })}>{t('expert.backToDashboard')}</Button>
        </div>
      </div>
    );
  }

  // Submitted judgments are immutable server-side — don't show an editable
  // matrix the backend would just reject with JUDGMENT_ALREADY_SUBMITTED.
  if (alreadySubmitted) {
    return (
      <div className="flex min-h-screen bg-ink-50 dark:bg-ink-950 items-center justify-center">
        <div className="text-center max-w-md px-4">
          <div className="text-emerald-600 dark:text-emerald-400 font-semibold mb-2">{t('expert.fill.submittedTitle')}</div>
          <div className="text-ink-600 dark:text-ink-300 mb-4">
            {t('expert.fill.submittedBody')}
          </div>
          <Button variant="secondary" onClick={() => go({ screen: 'expert-dashboard' })}>{t('expert.backToDashboard')}</Button>
        </div>
      </div>
    );
  }

  if (methodMeta(c.method, methods).judgment_shape === 'binary_relation_matrix') {
    return <IsmExpertFill go={go} theme={theme} onToggleTheme={onToggleTheme} onSwitchRole={onSwitchRole} user={user} caseId={caseId} caseData={c} currentUserId={currentUserId}/>;
  }

  return (
    <div className="flex min-h-screen bg-ink-50 dark:bg-ink-950">
      <Sidebar items={expertNav(t)} active="cases" onChange={(item) => {
        switch(item) {
          case 'dashboard': go({ screen: 'expert-dashboard' }); break;
          case 'cases': go({ screen: 'expert-dashboard' }); break;
          case 'profile': go({ screen: 'expert-dashboard', tab: 'profile' }); break;
        }
      }}/>
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top bar with case header */}
        <div className="bg-white dark:bg-ink-900 border-b border-ink-200 dark:border-ink-800 sticky top-0 z-20">
          <TopBar
            breadcrumbs={[t('expert.myCases'), c.name]}
            title={c.name}
            theme={theme} onToggleTheme={onToggleTheme}
            onSwitchRole={onSwitchRole} role="expert"
            actions={
              <>
                <MethodBadge method={c.method}/>
                <Button variant="ghost" size="sm" icon="arrowL" onClick={() => go({ screen: 'expert-dashboard' })}>{t('expert.back')}</Button>
              </>
            }
          />
          {/* progress strip with auto-save status (Improvement 8) */}
          <div className="px-6 py-3 flex items-center gap-4 text-[12px] border-t border-ink-100 dark:border-ink-800">
            <span className="text-ink-500">{t('expert.fill.overallProgress')}</span>
            <div className="flex-1 h-2 bg-ink-100 dark:bg-ink-800 rounded-full overflow-hidden max-w-md">
              <div className="h-full bg-gradient-to-r from-brand-500 to-emerald-500 transition-all" style={{ width: `${totalProgress.pct * 100}%` }}/>
            </div>
            <span className="font-mono tabular-nums text-ink-700 dark:text-ink-200 font-semibold">{totalProgress.filled} / {totalProgress.total}</span>
            <span className="text-ink-400">·</span>
            <span className="text-ink-500">{t('expert.fill.deadline')} <b className="text-rose-600">{c.deadline || 'N/A'}</b></span>
            {lastSaveTime && (
              <span className="ml-auto inline-flex items-center gap-1.5 px-2 py-1 rounded-md bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 text-[11px] text-emerald-700 dark:text-emerald-300">
                <Icon name="check" className="w-3 h-3"/>
                {t('expert.fill.draftSaved', { time: lastSaveTime.toLocaleTimeString(lang === 'id' ? 'id-ID' : 'en-US', {hour:'2-digit', minute:'2-digit'}) })}
              </span>
            )}
          </div>
        </div>

        <div className="flex-1 grid grid-cols-1 xl:grid-cols-[280px_1fr] gap-0 min-h-0">
          {/* Left rail: hierarchy nav */}
          <aside className="border-r border-ink-200 dark:border-ink-800 bg-white dark:bg-ink-900 p-4 space-y-4 overflow-y-auto">
            <div>
              <div className="text-[10.5px] uppercase tracking-wider text-ink-500 font-semibold mb-2">{tx("Navigasi Level")}</div>
              <div className="space-y-0.5">
                {/* GOAL → criteria */}
                <LevelButton
                  label={tx("Goal vs Kriteria")}
                  sub={tx("Bandingkan kriteria")}
                  status={levelStatus('crit')}
                  active={activeLevel === 'crit'}
                  onClick={() => setActiveLevel('crit')}
                  level={0}
                />
                {/* per criterion → subs + alts */}
                {c.criteria.map(cr => {
                  const subId = 'sub-' + cr.id;
                  const altId = 'alt-' + cr.id;
                  const hasSubs = (cr.subs || []).length > 0;
                  return (
                    <div key={cr.id}>
                      <div className="px-2 pt-2 pb-1 text-[11px] font-semibold text-ink-600 dark:text-ink-300 flex items-center gap-1.5">
                        <Icon name="branch" className="w-3 h-3 text-ink-400"/>
                        {cr.name}
                        <span className={classNames(
                          'ml-auto w-1.5 h-1.5 rounded-full',
                          critStatusByLevel(cr.id) === 'ok' ? 'bg-emerald-500' :
                          critStatusByLevel(cr.id) === 'part' ? 'bg-amber-500' : 'bg-ink-300 dark:bg-ink-600'
                        )}/>
                      </div>
                      {hasSubs && (
                        <LevelButton label={`${tx('Sub-Kriteria')} · ${cr.name}`} sub={tx("Bandingkan sub")} status={levelStatus(subId)} active={activeLevel === subId} onClick={() => setActiveLevel(subId)} level={1}/>
                      )}
                      <LevelButton label={`${tx('Alternatif')} · ${cr.name}`} sub={tx("Bandingkan vendor")} status={levelStatus(altId)} active={activeLevel === altId} onClick={() => setActiveLevel(altId)} level={1}/>
                    </div>
                  );
                })}
              </div>
            </div>
            <SaatyLegendCard/>
          </aside>

          {/* Main: matrix */}
          <main className="p-6 min-w-0 anim-fade">
            <div className="mb-4 flex items-center justify-between flex-wrap gap-3">
              <div>
                <div className="text-[11px] uppercase tracking-wider text-ink-500 font-semibold">{tx("Tahap Penilaian")}</div>
                <h2 className="font-serif text-[26px] text-ink-900 dark:text-ink-50 leading-tight">{lv.label}</h2>
                <p className="text-[12.5px] text-ink-500 dark:text-ink-400">
                  {lv.kind === 'deps'
                    ? <>{tx("Bandingkan pengaruh tiap pasangan kriteria terhadap")} <b>{lv.parentName}</b>.</>
                    : <>{tx("Bandingkan tiap pasangan")} {lv.kind === 'criteria' ? tx('kriteria') : lv.kind === 'subs' ? tx('sub-kriteria') : tx('alternatif')} {tx("relatif terhadap")} <b>{lv.parentName}</b>.</>}
                </p>
              </div>
              <div className="flex items-center gap-2">
                {lvCR && <ConsistencyIndicator cr={lvCR.CR} compact/>}
                <Badge tone="brand">{Object.keys(lvJudg).length} / {lv.items.length * (lv.items.length - 1) / 2}</Badge>
              </div>
            </div>

            {/* Mode = saaty for AHP, fuzzy for Fuzzy AHP/ANP */}
            <Card className="p-4">
              <PairwiseMatrix
                items={lv.items}
                values={lvJudg}
                onChange={(v) => setLevel(activeLevel, v)}
                mode={mode}
              />
            </Card>

            {/* Helper / instructions */}
            <Card className="p-4 mt-4 bg-ink-50/40 dark:bg-ink-950/40 border-ink-200/80">
              <div className="flex items-start gap-3">
                <Icon name="info" className="w-5 h-5 text-brand-600 mt-0.5 shrink-0"/>
                <div className="text-[12.5px] text-ink-600 dark:text-ink-300 leading-relaxed">
                  {isFuzzy ? (
                    <>
                      <b className="text-ink-800 dark:text-ink-100">{tx("Petunjuk Fuzzy:")}</b> {tx("Atur tiga nilai (lower, mode, upper) untuk menangkap ketidakpastian Anda.")}
                      <ul className="mt-2 ml-4 list-disc">
                        <li><b>{tx("Lower (L)")}</b>{tx(": Nilai minimum (paling pesimis)")}</li>
                        <li><b>{tx("Mode (M)")}</b>{tx(": Nilai yang paling mungkin (penilaian utama Anda)")}</li>
                        <li><b>{tx("Upper (U)")}</b>{tx(": Nilai maksimum (paling optimis)")}</li>
                      </ul>
                     {tx("Pastikan L ≤ M ≤ U. Nilai reciprocal di bawah diagonal otomatis terisi.")}
                    </>
                  ) : (
                    <>
                      <b className="text-ink-800 dark:text-ink-100">{tx("Petunjuk Saaty:")}</b> {tx("geser slider ke kanan jika item baris lebih dominan, ke kiri jika kolom lebih dominan. Sel diagonal otomatis bernilai 1; nilai di bawah diagonal otomatis terisi sebagai 1/x. Sistem memvalidasi konsistensi setelah seluruh sel terisi.")}
                    </>
                  )}
                </div>
              </div>
            </Card>

            {/* Nav */}
            <div className="flex items-center justify-between mt-5">
              <Button variant="ghost" icon="chevronL" onClick={goToPrevLevel} disabled={levels.findIndex(l=>l.id===activeLevel)===0}>{tx("Level sebelumnya")}</Button>
              <div className="flex items-center gap-2">
                <Button variant="secondary" icon="undo" onClick={handleUndo} disabled={!canUndo} title={tx("Batalkan perubahan terakhir (Ctrl+Z)")}>{tx("Batalkan")}</Button>
                <Button variant="secondary" icon="save" onClick={async () => {
                  try {
                    localStorage.setItem(storageKey, JSON.stringify(judgments));
                    const ok = await saveLevelToServer(activeLevel);
                    go({ toast: ok
                      ? tx('Penilaian disimpan')
                      : { message: tx('Tersimpan di browser, tetapi gagal disimpan ke server'), type: 'error' } });
                  } catch (error) {
                    console.error('[ExpertFill] Failed to save:', error);
                    go({ toast: { message: tx('Gagal menyimpan penilaian'), type: 'error' } });
                  }
                }}>{tx("Simpan")}</Button>
                {levels.findIndex(l=>l.id===activeLevel) === levels.length - 1 ? (
                  <Button icon="send" variant="success" onClick={() => setShowSubmit(true)} disabled={!allFilled}>{tx("Selesai & Kirim")}</Button>
                ) : (
                  <Button iconRight="chevronR" onClick={goToNextLevel} disabled={!allFilled}>{tx("Simpan & Lanjut")}</Button>
                )}
              </div>
            </div>

            {/* Bottom: live priority preview & analysis */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mt-6">
              <Card className="p-4">
                <div className="text-[10.5px] uppercase tracking-wider text-ink-500 font-semibold mb-3">{tx("Bobot Lokal (Real-time)")}</div>
                {lvWeights ? (
                  <WeightBarChart
                    data={lv.items.map((it, i) => ({ name: it.name, weight: lvWeights[i], color: ['#6366f1','#0ea5e9','#10b981','#f59e0b','#a855f7','#ef4444'][i % 6] }))}
                    height={200}
                  />
                ) : (
                  <div className="p-4 placeholder-stripes border-dashed text-center text-[12px] text-ink-500 italic rounded">
                   {tx("Lengkapi seluruh sel untuk melihat bobot lokal.")}
                  </div>
                )}
              </Card>

              <Card className="p-4">
                <div className="text-[10.5px] uppercase tracking-wider text-ink-500 font-semibold mb-3">{tx("Konsistensi & CR")}</div>
                {lv.items.length < 3 ? (
                  <div className="p-4 placeholder-stripes border-dashed text-center text-[12px] text-ink-500 italic rounded">
                   {tx("CR hanya berlaku untuk 3+ item. Level ini hanya memiliki")} {lv.items.length} {tx("item.")}
                  </div>
                ) : lvCR ? (
                  <div className="space-y-3">
                    <ConsistencyIndicator cr={lvCR.CR}/>
                    <div>
                      <div className="text-[10.5px] uppercase tracking-wider text-ink-500 font-semibold mb-2">{tx("Petunjuk")}</div>
                      <ul className="space-y-1 text-[11px] text-ink-600 dark:text-ink-300">
                        <li className="flex items-center gap-2"><span className="w-2 h-2 rounded-full bg-emerald-500"/>{tx("CR ≤ 0.10 — OK")}</li>
                        <li className="flex items-center gap-2"><span className="w-2 h-2 rounded-full bg-amber-500"/>{tx("0.10 < CR ≤ 0.15 — Review")}</li>
                        <li className="flex items-center gap-2"><span className="w-2 h-2 rounded-full bg-rose-500"/>{tx("CR > 0.15 — Perbaiki")}</li>
                      </ul>
                    </div>
                  </div>
                ) : (
                  <div className="p-4 placeholder-stripes border-dashed text-center text-[12px] text-ink-500 italic rounded">
                   {tx("Lengkapi semua sel untuk melihat CR.")}
                  </div>
                )}
              </Card>

              <Card className="p-4">
                <div className="text-[10.5px] uppercase tracking-wider text-ink-500 font-semibold mb-3">{tx("Catatan Pribadi")}</div>
                <textarea
                  placeholder={tx("Tuliskan catatan atau asumsi...")}
                  className="w-full min-h-[150px] text-[12px] bg-ink-50/60 dark:bg-ink-950/40 border border-ink-200 dark:border-ink-700 rounded-md p-2 focus:outline-none focus:ring-2 focus:ring-brand-500/30"
                ></textarea>
              </Card>
            </div>
          </main>
        </div>
      </div>

      <Modal open={showSubmit} onClose={() => setShowSubmit(false)} size="md"
        title={tx("Kirim Penilaian Anda?")}
        footer={<>
          <Button variant="ghost" onClick={() => setShowSubmit(false)}>{tx("Tinjau Lagi")}</Button>
          <Button variant="success" icon="send" onClick={async () => {
            try {
              console.log('[ExpertFill] Submitting with:', { currentUserId, caseId, judgmentsCount: Object.keys(judgments).length });
              setShowSubmit(false);
              // Save judgments to localStorage
              localStorage.setItem(storageKey, JSON.stringify(judgments));

              // Save each level's judgments to backend before final
              // submission. A failed level used to be silently skipped, so
              // the case could be marked "completed" with no data recorded —
              // now any failure aborts the submit.
              const failedLevels = [];
              for (const [levelId, levelJudgments] of Object.entries(judgments)) {
                if (!levelJudgments || Object.keys(levelJudgments).length === 0) continue;
                try {
                  await window.judgmentsService.saveDraft(caseId, levelId, levelJudgments);
                  console.log('[ExpertFill] Level saved:', levelId);
                } catch (err) {
                  console.error('[ExpertFill] Error saving level:', levelId, err);
                  failedLevels.push({ levelId, message: err.message });
                }
              }
              if (failedLevels.length > 0) {
                throw new Error(
                  tx('Gagal menyimpan level ') + failedLevels.map(f => f.levelId).join(', ') +
                  ' — ' + failedLevels[0].message
                );
              }

              // Call API to submit
              console.log('[ExpertFill] Submitting judgments...');
              const expertIdForSubmit = currentUserId || user?.id;
              const response = await window.judgmentsService.submitJudgments(expertIdForSubmit, caseId);
              console.log('[ExpertFill] Submit response:', response);
              if (response?.success === false) {
                throw new Error(response?.error?.message || 'Submit failed');
              }
              go({ screen: 'expert-dashboard', toast: tx('Penilaian berhasil dikirim. Terima kasih, Pakar!') });
            } catch (error) {
              console.error('[ExpertFill] Submit failed:', error);
              go({ toast: { message: tx('Gagal mengirim penilaian: ') + (error.message || 'Unknown error'), type: 'error' } });
              setShowSubmit(true);
            }
          }}>{tx("Ya, Kirim")}</Button>
        </>}>
        <p className="text-[13.5px] text-ink-600 dark:text-ink-300 mb-3">
          {tx("Setelah dikirim, penilaian Anda akan dikunci dan dikirim ke pembuat kasus untuk diagregasi. Anda tetap dapat melihat hasil agregasi setelah seluruh pakar selesai.")}
        </p>
        <div className="rounded-lg bg-ink-50/60 dark:bg-ink-950/40 border border-ink-200 dark:border-ink-800 p-3 text-[12.5px] space-y-1.5">
          <div className="flex items-center justify-between"><span className="text-ink-500">{tx("Total perbandingan")}</span><span className="font-mono tabular-nums">{totalProgress.filled} / {totalProgress.total}</span></div>
          <div className="flex items-center justify-between"><span className="text-ink-500">{tx("Estimasi CR keseluruhan")}</span><span className={classNames('font-mono tabular-nums', overallCR <= 0.10 ? 'text-emerald-600' : 'text-amber-600')}>{overallCR.toFixed(3)}</span></div>
          <div className="flex items-center justify-between"><span className="text-ink-500">{tx("Waktu pengisian")}</span><span className="font-mono tabular-nums">{elapsedMinutes} menit</span></div>
        </div>
      </Modal>
    </div>
  );
}

function LevelButton({ label, sub, status, active, onClick, level = 0 }) {
  const dot = status === 'ok' ? 'bg-emerald-500' : status === 'part' ? 'bg-amber-500' : 'bg-ink-300 dark:bg-ink-600';
  return (
    <button onClick={onClick}
      className={classNames(
        'w-full text-left flex items-center gap-2 px-2 py-2 rounded-md transition',
        active ? 'bg-brand-50 dark:bg-brand-950/40' : 'hover:bg-ink-50 dark:hover:bg-ink-800/50',
        level === 1 && 'ml-3 pl-2 border-l border-ink-200 dark:border-ink-800',
      )}>
      <span className={classNames('w-2 h-2 rounded-full shrink-0', dot)}/>
      <div className="min-w-0 flex-1">
        <div className={classNames('text-[12.5px] font-semibold truncate', active ? 'text-brand-700 dark:text-brand-300' : 'text-ink-800 dark:text-ink-100')}>{label}</div>
        <div className="text-[10.5px] text-ink-500 truncate">{sub}</div>
      </div>
      {active && <Icon name="chevronR" className="w-3 h-3 text-brand-600"/>}
    </button>
  );
}

// Saaty Scale Legend with Tooltips (Improvement 7)
function SaatyLegendCard() {
  const [hoveredScale, setHoveredScale] = useState(null);
  const scales = [
    { value: 9, label: tx('Mutlak Lebih'), example: tx('Laptop jauh lebih cepat dari kalkulator'), color: 'bg-red-50 dark:bg-red-950/30 border-red-200' },
    { value: 7, label: tx('Sangat Penting'), example: tx('Cloud lebih aman dari lokal storage'), color: 'bg-orange-50 dark:bg-orange-950/30 border-orange-200' },
    { value: 5, label: tx('Lebih Penting'), example: tx('Framework lebih efisien dari koding manual'), color: 'bg-amber-50 dark:bg-amber-950/30 border-amber-200' },
    { value: 3, label: tx('Sedikit Lebih'), example: tx('API REST sedikit lebih mudah dari RPC'), color: 'bg-yellow-50 dark:bg-yellow-950/30 border-yellow-200' },
    { value: 1, label: tx('Sama Penting'), example: tx('Kedua opsi tidak ada perbedaan'), color: 'bg-slate-50 dark:bg-slate-950/30 border-slate-200' },
  ];

  return (
    <div className="rounded-lg bg-ink-50/60 dark:bg-ink-950/40 border border-ink-200 dark:border-ink-800 p-3 text-[11.5px] text-ink-600 dark:text-ink-300">
      <div className="font-semibold text-ink-800 dark:text-ink-100 mb-2 flex items-center gap-1.5">
       {tx("Skala Saaty 1–9")}9
        <span className="text-[9px] text-ink-400">{tx("arahkan ke item untuk contoh")}</span>
      </div>
      <div className="space-y-1.5">
        {scales.map(scale => (
          <div
            key={scale.value}
            className="relative"
            onMouseEnter={() => setHoveredScale(scale.value)}
            onMouseLeave={() => setHoveredScale(null)}
          >
            <div className={classNames(
              'flex items-center gap-2 px-2 py-1.5 rounded-md transition cursor-help',
              hoveredScale === scale.value ? scale.color + ' border' : 'hover:bg-ink-100 dark:hover:bg-ink-800'
            )}>
              <span className="font-mono font-bold text-[11px] text-brand-600 dark:text-brand-400 w-5 text-right">{scale.value}</span>
              <span className="text-[10.5px] font-medium text-ink-700 dark:text-ink-200">{scale.label}</span>
              {scale.value % 2 === 0 && <span className="ml-auto text-[9px] text-ink-400">{tx("(antara)")}</span>}
            </div>
            {hoveredScale === scale.value && (
              <div className="absolute left-0 right-0 top-full mt-1 px-2 py-1.5 bg-ink-800 dark:bg-ink-700 text-white text-[10px] rounded-md z-10 pointer-events-none">
                📌 {scale.example}
              </div>
            )}
          </div>
        ))}
      </div>
      <div className="mt-2.5 pt-2 border-t border-ink-300/40 dark:border-ink-700/40">
        <div className="text-[10px] text-ink-500 dark:text-ink-400">
          <div className="font-medium mb-0.5">{tx("💡 Tips:")}</div>
          <ul className="space-y-0.5 ml-3">
            <li>{tx("• Gunakan nilai 2, 4, 6, 8 untuk skala antara")}</li>
            <li>{tx("• Gunakan nilai resiprok (1/x) jika baris kurang penting")}</li>
            <li>{tx("• Ingat: konsistensi lebih penting dari presisi")}</li>
          </ul>
        </div>
      </div>
    </div>
  );
}

Object.assign(window, { ExpertDashboard, ExpertFill, EXPERT_NAV });
