/* Creator screens — dashboard, wizard, case detail, results */

const CREATOR_NAV = [
  { id: 'dashboard', labelKey: 'creator.nav.dashboard', icon: 'home' },
  { id: 'cases',     labelKey: 'creator.nav.cases',     icon: 'layers' },
  { id: 'experts',   labelKey: 'creator.nav.experts',   icon: 'users' },
  { id: 'library',   labelKey: 'creator.nav.library',   icon: 'book' },
  { id: 'settings',  labelKey: 'creator.nav.settings',  icon: 'settings' },
  { id: 'help',      labelKey: 'creator.nav.help',      icon: 'info' },
];
// Labels resolved at render time so the sidebar follows the active language.
const creatorNav = (t) => CREATOR_NAV.map(item => ({ ...item, label: t(item.labelKey) }));

// =====================================================
// Dashboard
// =====================================================
function CreatorDashboard({ go, theme, onToggleTheme, onSwitchRole, user, tab }) {
  const { t } = useLanguage();
  const [navActive, setNavActive] = useState(tab || 'dashboard');
  useEffect(() => {
    setNavActive(tab || 'dashboard');
  }, [tab]);
  const [deletedIds, setDeletedIds] = useState([]);
  const [confirmDel, setConfirmDel] = useState(null);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [dashFilter, setDashFilter] = useState('all');
  const [dashView, setDashView] = useState('table');
  const [cases, setCases] = useState([]); // Start with empty, fetch real data
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchCases = async () => {
      try {
        setLoading(true);
        const response = await window.casesService.getCases();
        const data = response.data || [];
        if (Array.isArray(data)) {
          setCases(data);
        }
      } catch (error) {
        console.error('Failed to fetch cases:', error);
      } finally {
        setLoading(false);
      }
    };

    // Fetch immediately
    fetchCases();

    // Refresh cases every 30 seconds to get latest status
    const interval = setInterval(fetchCases, 30000);
    return () => clearInterval(interval);
  }, []);

  const visibleCases = cases.filter(c => !deletedIds.includes(c.id) && (searchTerm === '' || c.name.toLowerCase().includes(searchTerm.toLowerCase()) || c.description.toLowerCase().includes(searchTerm.toLowerCase())));
  // Server-side delete (soft delete) + optimistic local hide. Refresh restores
  // truth from the backend; the old local-only hide made deletes reappear.
  const removeCase = async (id) => {
    setDeletedIds(d => [...d, id]);
    try {
      await window.casesService.deleteCase(id);
      go({ toast: t('creator.dash.caseDeleted') });
    } catch (err) {
      console.error('Delete case failed:', err);
      setDeletedIds(d => d.filter(x => x !== id));
      go({ toast: { message: err.message || t('creator.dash.deleteCaseFailed'), type: 'error' } });
    }
  };
  const confirmDelete = async () => {
    if (!confirmDel) return;
    const id = confirmDel.id;
    setConfirmDel(null);
    await removeCase(id);
  };

  // Use notifications hook for real-time notifications
  const { notifications: allNotifications, unreadCount, markAsRead, markAllAsRead } = useNotifications(30000);

  // Fetch active experts for sidebar
  const [activeExperts, setActiveExperts] = useState([]);
  const [notifLoading, setNotifLoading] = useState(true);

  useEffect(() => {
    const fetchActiveExperts = async () => {
      try {
        setNotifLoading(true);
        const expertsResponse = await window.expertsService.getActiveExperts();
        if (expertsResponse.data && Array.isArray(expertsResponse.data)) {
          setActiveExperts(expertsResponse.data);
        }
      } catch (error) {
        console.error('Failed to fetch active experts:', error);
      } finally {
        setNotifLoading(false);
      }
    };
    fetchActiveExperts();

    // Refresh every 30 seconds for real-time updates
    const interval = setInterval(fetchActiveExperts, 30000);
    return () => clearInterval(interval);
  }, []);

  // Get first 4 notifications for dashboard card display
  const notifications = allNotifications.slice(0, 4);

  // Calculate stats
  const totalExperts = cases.reduce((sum, c) => sum + (c.expertsCount || 0), 0);
  const completedCases = cases.filter(c => c.status === 'completed').length;
  const activeCases = cases.filter(c => c.status === 'active').length;
  const draftCases = cases.filter(c => c.status === 'draft').length;

  const onNav = (id) => {
    if (id === 'help') {
      go({ screen: 'creator-tutorial' });
    } else {
      setNavActive(id);
      go({ screen: 'creator-dashboard', tab: id });
    }
  };
  const headerByNav = {
    dashboard: { title:t('creator.dash.greeting', { name: (user?.name || '').split(' ')[0] || 'Thabed' }), subtitle:'' },
    cases:     { title:t('creator.nav.cases'), subtitle:'' },
    experts:   { title:t('creator.experts.directory'), subtitle:'' },
    library:   { title:t('creator.nav.library'), subtitle:'' },
    settings:  { title:t('creator.nav.settings'), subtitle:'' },
  };
  const hdr = headerByNav[navActive] || headerByNav.dashboard;

  // Dynamic nav items with real badges
  const navItems = creatorNav(t).map(item =>
    item.id === 'cases' ? { ...item, badge: cases.length } : item
  );

  const { lang } = useLanguage();
  const isId = lang === "id";
  const filteredDashCases = visibleCases.filter(c => dashFilter === "all" ? true : c.status === dashFilter);
  return (
    <div className="flex min-h-screen app-canvas">
      <Sidebar items={navItems} active={navActive} onChange={onNav} isOpen={sidebarOpen} onToggle={() => setSidebarOpen(!sidebarOpen)}
        footer={
          <div className="p-3 border-t border-ink-200 dark:border-ink-800 flex items-center gap-2">
            <Avatar name={user?.name || 'Rina M'} color="#6366f1"/>
            <div className="min-w-0 flex-1">
              <div className="text-[12.5px] font-semibold truncate text-ink-800 dark:text-ink-100">{user?.name}</div>
              <div className="text-[11px] text-ink-500 truncate">{t('creator.role')}</div>
            </div>
            <button onClick={() => { try { window.authService?.logout()?.catch(() => {}); } catch {} try { localStorage.removeItem('decideai:user'); localStorage.removeItem('decideai:route'); } catch {} go({ screen: 'landing' }); }} className="w-8 h-8 grid place-items-center rounded-md hover:bg-ink-100 dark:hover:bg-ink-800 text-ink-500" title={t('creator.logout')}><Icon name="logout" className="w-4 h-4"/></button>
          </div>
        }
      />
      <div className="flex-1 min-w-0">
        <TopBar
          title={hdr.title}
          subtitle={hdr.subtitle}
          theme={theme} onToggleTheme={onToggleTheme}
          onSwitchRole={onSwitchRole} role="creator"
          notifications={allNotifications}
          unreadCount={unreadCount}
          onMarkAsRead={markAsRead}
          onMarkAllAsRead={markAllAsRead}
          actions={(navActive === 'dashboard' || navActive === 'cases') &&
            <Button icon="plus" onClick={() => go({ screen: 'wizard' })}>{t('creator.dash.newCase')}</Button>
          }
        />
        <main className="p-4 space-y-4 anim-fade" key={navActive}>
          {navActive === 'cases'     && <CasesView go={go} cases={visibleCases} onDelete={(c)=>setConfirmDel(c)}/>}
          {navActive === 'experts'   && <ExpertsView/>}
          {navActive === 'library'   && <LibraryView go={go}/>}
          {navActive === 'settings'  && <SettingsView user={user}/>}
          {navActive === 'dashboard' && (<>
          <div className="max-w-[1360px] mx-auto space-y-5" data-testid="creator-command-center">
            {/* 1. Compact Decision Pipeline Strip (clickable interactive filters) */}
            <Card className="overflow-hidden">
              <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-ink-200/70 dark:divide-white/[0.07]">
                {[
                  { id: "all", label: isId ? "Semua Kasus" : "All Cases", count: cases.length, dot: "bg-brand-500", sub: isId ? "Total studi keputusan" : "Total decision studies" },
                  { id: "active", label: isId ? "Aktif / Mengumpulkan" : "Collecting Judgments", count: activeCases, dot: "bg-sky-500", sub: isId ? `${totalExperts} pakar terlibat` : `${totalExperts} experts invited` },
                  { id: "draft", label: isId ? "Draf" : "Drafts", count: draftCases, dot: "bg-ink-400", sub: isId ? "Belum dipublikasikan" : "Ready to configure" },
                  { id: "completed", label: isId ? "Selesai" : "Completed", count: completedCases, dot: "bg-emerald-500", sub: isId ? "Siap dianalisis & ekspor" : "Ready for synthesis" },
                ].map(seg => {
                  const activeSeg = dashFilter === seg.id;
                  return (
                    <button
                      key={seg.id}
                      type="button"
                      onClick={() => setDashFilter(seg.id)}
                      data-testid={`pipeline-filter-${seg.id}`}
                      className={classNames(
                        "px-5 py-4 text-left transition-[background-color] duration-150 focus:outline-none",
                        activeSeg
                          ? "bg-brand-50/60 dark:bg-white/[0.05]"
                          : "hover:bg-ink-50/80 dark:hover:bg-white/[0.025]"
                      )}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-2 text-[12px] font-medium text-ink-600 dark:text-ink-400">
                          <span className={classNames("w-2 h-2 rounded-full", seg.dot)} />
                          {seg.label}
                        </span>
                        {activeSeg && <span className="text-[10px] font-semibold uppercase tracking-wider text-brand-600 dark:text-brand-400">{isId ? "Aktif" : "Active"}</span>}
                      </div>
                      <div className="mt-1.5 flex items-baseline gap-2.5">
                        <span className="font-mono-num text-[26px] font-semibold tracking-tight text-ink-900 dark:text-white leading-none">{seg.count}</span>
                        <span className="text-[11.5px] text-ink-400 dark:text-ink-500 truncate">{seg.sub}</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </Card>

            {/* 2. Asymmetric Split Workspace: Primary Decision Queue + Contextual Studio Rail */}
            <div className="grid grid-cols-1 xl:grid-cols-[1fr_300px] gap-5 items-start">
              {/* Left: Primary Cases Table / Grid */}
              <Card className="overflow-hidden">
                <div className="px-5 py-3.5 border-b border-ink-200/70 dark:border-white/[0.07] flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <h2 className="font-serif text-[16px] text-ink-900 dark:text-ink-50 truncate">
                      {isId ? "Ruang Kerja Kasus" : "Decision Workspace"}
                    </h2>
                    <span className="font-mono-num text-[11px] px-2 py-0.5 rounded-md bg-ink-100 dark:bg-white/[0.07] text-ink-600 dark:text-ink-300">
                      {filteredDashCases.length}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="relative">
                      <Icon name="search" className="w-3.5 h-3.5 text-ink-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        value={searchTerm}
                        onChange={e => setSearchTerm(e.target.value)}
                        placeholder={t("creator.dash.searchCases")}
                        className="h-8 pl-8 pr-3 w-44 sm:w-52 rounded-lg bg-ink-50 dark:bg-[#141822] border border-ink-200/80 dark:border-white/[0.08] text-[12.5px] text-ink-800 dark:text-ink-100 placeholder:text-ink-400 focus:outline-none focus:border-brand-500"
                      />
                    </div>
                    <div className="inline-flex p-0.5 rounded-lg bg-ink-100/90 dark:bg-white/[0.06] border border-ink-200/60 dark:border-white/[0.06]">
                      <button
                        type="button"
                        onClick={() => setDashView("table")}
                        className={classNames("px-2.5 h-7 rounded-md text-[11.5px] font-medium transition-[background-color,color] duration-150", dashView === "table" ? "bg-white dark:bg-[#1C2130] text-ink-900 dark:text-white shadow-xs" : "text-ink-500 hover:text-ink-800 dark:hover:text-ink-200")}
                      >{isId ? "Tabel" : "Table"}</button>
                      <button
                        type="button"
                        onClick={() => setDashView("grid")}
                        className={classNames("px-2.5 h-7 rounded-md text-[11.5px] font-medium transition-[background-color,color] duration-150", dashView === "grid" ? "bg-white dark:bg-[#1C2130] text-ink-900 dark:text-white shadow-xs" : "text-ink-500 hover:text-ink-800 dark:hover:text-ink-200")}
                      >{isId ? "Kartu" : "Grid"}</button>
                    </div>
                  </div>
                </div>

                {loading ? (
                  <div className="p-5 space-y-3">
                    <SkeletonBar className="h-10 w-full" />
                    <SkeletonBar className="h-10 w-full" />
                    <SkeletonBar className="h-10 w-3/4" />
                  </div>
                ) : filteredDashCases.length === 0 ? (
                  <div className="py-14 px-6 text-center">
                    <div className="w-11 h-11 rounded-xl bg-ink-100 dark:bg-white/[0.06] grid place-items-center mx-auto mb-3 text-ink-500 dark:text-ink-400">
                      <Icon name="layers" className="w-5 h-5" />
                    </div>
                    <p className="text-[14px] font-medium text-ink-800 dark:text-ink-100">
                      {cases.length === 0 ? t("creator.dash.startNewCase") : (isId ? "Tidak ada kasus pada filter ini." : "No cases match this filter.")}
                    </p>
                    <p className="text-[12.5px] text-ink-500 dark:text-ink-400 mt-1 max-w-sm mx-auto">
                      {cases.length === 0 ? (isId ? "Mulai studi AHP, ANP, Fuzzy, atau ISM pertama Anda dalam hitungan menit." : "Start your first AHP, ANP, Fuzzy, or ISM decision study in minutes.") : (isId ? "Ubah filter status atau kata kunci pencarian." : "Try clearing your status filter or search query.")}
                    </p>
                    <div className="mt-4 flex items-center justify-center gap-2">
                      {cases.length === 0 ? (
                        <Button icon="plus" onClick={() => go({ screen: "wizard" })}>{t("creator.dash.newCase")}</Button>
                      ) : (
                        <Button variant="secondary" size="sm" onClick={() => { setDashFilter("all"); setSearchTerm(""); }}>{isId ? "Tampilkan Semua" : "Reset Filters"}</Button>
                      )}
                    </div>
                  </div>
                ) : dashView === "grid" ? (
                  <div className="p-4 grid grid-cols-1 md:grid-cols-2 gap-3">
                    {filteredDashCases.map(c => (
                      <CaseCard key={c.id}
                        data={c}
                        onEdit={() => go({ screen: "wizard", caseId: c.id })}
                        onInvite={() => go({ screen: "caseDetail", caseId: c.id })}
                        onViewResults={() => go({ screen: "results", caseId: c.id })}
                        onDelete={() => setConfirmDel(c)}
                      />
                    ))}
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-ink-200/70 dark:border-white/[0.07] bg-[#FBFBFC] dark:bg-white/[0.02] text-[11px] font-semibold uppercase tracking-wider text-ink-500 dark:text-ink-400">
                          <th className="py-2.5 pl-5 pr-3">{t("creator.col.case")}</th>
                          <th className="py-2.5 px-3">{t("creator.col.method")}</th>
                          <th className="py-2.5 px-3">{t("creator.col.status")}</th>
                          <th className="py-2.5 px-3 text-right">{t("creator.col.progress")}</th>
                          <th className="py-2.5 pl-3 pr-5 text-right">{isId ? "Aksi" : "Actions"}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-ink-100 dark:divide-white/[0.05]">
                        {filteredDashCases.map(c => {
                          const expTotal = c.totalExperts ?? c.expertsCount ?? 0;
                          const expDone = c.completedExperts ?? 0;
                          const prog = c.progress ?? (expTotal > 0 ? Math.round((expDone / expTotal) * 100) : 0);
                          return (
                            <tr
                              key={c.id}
                              onClick={() => go({ screen: c.status === "draft" ? "wizard" : "caseDetail", caseId: c.id })}
                              className="group cursor-pointer hover:bg-ink-50/90 dark:hover:bg-white/[0.03] transition-[background-color] duration-150"
                            >
                              <td className="py-3 pl-5 pr-3 max-w-[320px]">
                                <div className="text-[13.5px] font-semibold text-ink-900 dark:text-ink-50 group-hover:text-brand-600 dark:group-hover:text-brand-400 truncate transition-[color] duration-150">{c.name}</div>
                                {c.description && <div className="text-[12px] text-ink-500 dark:text-ink-400 truncate mt-0.5">{c.description}</div>}
                              </td>
                              <td className="py-3 px-3 whitespace-nowrap"><MethodBadge method={c.method} /></td>
                              <td className="py-3 px-3 whitespace-nowrap"><StatusBadge status={c.status} /></td>
                              <td className="py-3 px-3 whitespace-nowrap text-right">
                                <div className="inline-flex items-center gap-2.5 justify-end">
                                  <div className="w-16 h-1.5 rounded-full bg-ink-200/80 dark:bg-white/10 overflow-hidden">
                                    <div className="h-full rounded-full bg-brand-600 dark:bg-brand-400 transition-[width] duration-300" style={{ width: `${Math.min(100, Math.max(0, prog))}%` }} />
                                  </div>
                                  <span className="font-mono-num text-[12px] font-medium text-ink-700 dark:text-ink-300 w-9 text-right">{prog}%</span>
                                </div>
                                {expTotal > 0 && <div className="font-mono-num text-[10.5px] text-ink-400 mt-0.5">{expDone}/{expTotal} {isId ? "pakar" : "experts"}</div>}
                              </td>
                              <td className="py-3 pl-3 pr-5 whitespace-nowrap text-right" onClick={e => e.stopPropagation()}>
                                <div className="inline-flex items-center gap-1">
                                  <button type="button" onClick={() => go({ screen: "caseDetail", caseId: c.id })} className="h-7 px-2 rounded-md text-[11.5px] font-medium text-ink-600 dark:text-ink-300 hover:bg-ink-200/70 dark:hover:bg-white/[0.08] transition-[background-color] duration-150" title={isId ? "Undang & Kelola Pakar" : "Invite & Manage Experts"}>{isId ? "Undang" : "Invite"}</button>
                                  <button type="button" onClick={() => go({ screen: "results", caseId: c.id })} className="h-7 px-2 rounded-md text-[11.5px] font-medium text-brand-700 dark:text-brand-300 hover:bg-brand-50 dark:hover:bg-brand-950/50 transition-[background-color] duration-150">{isId ? "Hasil" : "Results"}</button>
                                  <button type="button" onClick={() => go({ screen: "wizard", caseId: c.id })} className="w-7 h-7 grid place-items-center rounded-md text-ink-400 hover:text-ink-800 dark:hover:text-white hover:bg-ink-200/60 dark:hover:bg-white/[0.08]" title="Edit"><Icon name="edit" className="w-3.5 h-3.5" /></button>
                                  <button type="button" onClick={() => setConfirmDel(c)} className="w-7 h-7 grid place-items-center rounded-md text-ink-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40" title="Delete"><Icon name="trash" className="w-3.5 h-3.5" /></button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </Card>

              {/* Right: Contextual Studio Rail */}
              <div className="space-y-4">
                <Card className="p-4">
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="text-[12.5px] font-semibold uppercase tracking-wider text-ink-500 dark:text-ink-400">{isId ? "Mulai Cepat Metode" : "Quick Launch Method"}</h3>
                  </div>
                  <div className="space-y-1.5">
                    {[
                      { code: "AHP", name: "Analytic Hierarchy Process", desc: isId ? "Hierarki kriteria & alternatif" : "Structured hierarchy & weights", tone: "brand" },
                      { code: "ANP", name: "Analytic Network Process", desc: isId ? "Ketergantungan & supermatriks" : "Feedback & supermatrix network", tone: "sky" },
                      { code: "FUZZY_AHP", name: "Fuzzy AHP (TFN)", desc: isId ? "Penilaian dengan ketidakpastian" : "Triangular fuzzy numbers", tone: "violet" },
                      { code: "FUZZY_ANP", name: "Fuzzy ANP (TFN)", desc: isId ? "Ketergantungan jaringan + fuzzy" : "Network feedback with fuzzy TFN", tone: "violet" },
                      { code: "ISM", name: "ISM & MICMAC", desc: isId ? "Struktur elemen & daya dorong" : "Reachability & driver power", tone: "green" },
                    ].map(m => (
                      <button
                        key={m.code}
                        type="button"
                        onClick={() => go({ screen: "wizard", method: m.code })}
                        className="w-full p-2.5 rounded-lg border border-transparent hover:border-ink-200/90 dark:hover:border-white/10 hover:bg-ink-50/80 dark:hover:bg-white/[0.04] text-left flex items-center justify-between gap-2 transition-[background-color,border-color,transform] duration-150 active:scale-[0.98]"
                      >
                        <div className="min-w-0">
                          <div className="text-[13px] font-semibold text-ink-900 dark:text-ink-100 truncate">{m.name}</div>
                          <div className="text-[11.5px] text-ink-500 dark:text-ink-400 truncate">{m.desc}</div>
                        </div>
                        <Icon name="chevronR" className="w-3.5 h-3.5 text-ink-400 shrink-0" />
                      </button>
                    ))}
                  </div>
                </Card>

                <Card className="p-4">
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="text-[12.5px] font-semibold uppercase tracking-wider text-ink-500 dark:text-ink-400">{isId ? "Aktivitas Terbaru" : "Recent Activity"}</h3>
                    {unreadCount > 0 && <span className="font-mono-num text-[10.5px] px-1.5 py-0.5 rounded bg-brand-100 dark:bg-brand-950/60 text-brand-700 dark:text-brand-300">{unreadCount}</span>}
                  </div>
                  {notifications.length === 0 ? (
                    <p className="text-[12.5px] text-ink-500 dark:text-ink-400 leading-relaxed">
                      {isId ? "Belum ada aktivitas pakar terbaru. Undangan & kiriman penilaian akan muncul di sini." : "No recent expert activity yet. Invitations and submitted judgments will appear here."}
                    </p>
                  ) : (
                    <ul className="space-y-2.5">
                      {notifications.map((n, i) => (
                        <li key={n.id || i} className="text-[12.5px] leading-snug pb-2.5 border-b border-ink-100 dark:border-white/[0.06] last:border-0 last:pb-0">
                          <div className="font-medium text-ink-800 dark:text-ink-100">{n.title || n.message}</div>
                          {n.created_at && <div className="text-[11px] text-ink-400 mt-0.5">{new Date(n.created_at).toLocaleDateString()}</div>}
                        </li>
                      ))}
                    </ul>
                  )}
                </Card>
              </div>
            </div>
          </div>
          </>)}
          {navActive === 'dashboard_old' && (<>
          {/* KPI tiles with mini visualizations - OLD DASHBOARD */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <StatCardWithChart
              label={t('creator.dash.totalCases')}
              value={cases.length.toString()}
              change={cases.length > 0 ? '+0' : 'N/A'}
              color="brand"
              miniChart={<MiniLineChart data={cases.slice(0, 5).map((_, i) => ({value: Math.random() * 100}))} height={40}/>}
            />
            <StatCardWithChart
              label={t('creator.dash.activeExperts')}
              value={totalExperts.toString()}
              change={t('creator.dash.nActive', { n: activeCases })}
              color="sky"
              miniChart={<MiniPieChart data={[{value: completedCases}, {value: activeCases}, {value: draftCases}]}/>}
            />
            <StatCardWithChart
              label={t('creator.dash.completedCases')}
              value={completedCases.toString()}
              change={completedCases > 0 ? '+' + completedCases : '0'}
              trend={completedCases > 0 ? 'up' : 'down'}
              color="emerald"
              miniChart={<MiniLineChart data={[{value: 20}, {value: 45}, {value: 65}, {value: 75}, {value: 85}]} height={40}/>}
            />
            <StatCardWithChart
              label={t('creator.dash.awaitingResponse')}
              value={activeCases.toString()}
              change={activeCases > 0 ? t('creator.dash.nExperts', { n: activeCases }) : t('creator.dash.allDone')}
              trend={activeCases > 2 ? 'down' : 'up'}
              color="amber"
              miniChart={<MiniPieChart data={[{value: activeCases}, {value: completedCases}]}/>}
            />
          </div>

          {/* Cases list + sidebar */}
          <div className="grid grid-cols-1 lg:grid-cols-[1fr_280px] gap-4">
            <Card>
              <div className="flex items-center justify-between p-3 border-b border-ink-200 dark:border-ink-800">
                <div>
                  <h2 className="font-serif text-[18px] text-ink-900 dark:text-ink-50">{t('creator.nav.cases')}</h2>
                  <p className="text-[12px] text-ink-500">{t('creator.dash.caseSummary', { total: cases.length, completed: completedCases, active: activeCases, draft: draftCases })}</p>
                </div>
                <div className="flex items-center gap-2">
                  <div className="hidden md:block">
                    <Input icon="search" placeholder={t('creator.dash.searchCases')} className="w-44" value={searchTerm} onChange={e => setSearchTerm(e.target.value)}/>
                  </div>
                  <Button variant="secondary" size="sm" icon="grid">{t('creator.dash.filter')}</Button>
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-[11.5px] uppercase tracking-wider text-ink-500 dark:text-ink-400 bg-ink-50/60 dark:bg-ink-950/30">
                      <th className="text-left font-semibold px-3 py-2 w-[35%]">{t('creator.col.case')}</th>
                      <th className="text-left font-semibold px-3 py-2 w-[12%]">{t('creator.col.method')}</th>
                      <th className="text-left font-semibold px-3 py-2 w-[12%]">{t('creator.col.experts')}</th>
                      <th className="text-left font-semibold px-3 py-2 w-[15%]">{t('creator.col.progress')}</th>
                      <th className="text-left font-semibold px-3 py-2 w-[15%]">{t('creator.col.deadline')}</th>
                      <th className="text-left font-semibold px-3 py-2 w-[11%]">{t('creator.col.status')}</th>
                      <th className="px-3 py-2 w-[8%]"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleCases.map(c => {
                      const expCount = c.expertsCount ?? 0;
                      const prog = c.progress ?? 0;
                      return (
                        <tr key={c.id} className="border-t border-ink-100 dark:border-ink-800 hover:bg-ink-50/60 dark:hover:bg-ink-900/40 transition group">
                          <td className="px-3 py-2 w-[35%]">
                            <button className="text-left" onClick={() => go({ screen: 'results', caseId: c.id })}>
                              <div className="text-[13.5px] font-semibold text-ink-900 dark:text-ink-50 group-hover:text-brand-700 dark:group-hover:text-brand-300">{c.name}</div>
                              <div className="text-[11px] text-ink-500 dark:text-ink-400 max-w-[30ch] truncate">{c.description}</div>
                            </button>
                          </td>
                          <td className="px-3 py-2 w-[12%]"><MethodBadge method={c.method}/></td>
                          <td className="px-3 py-2 w-[12%]">
                            <div className="flex -space-x-1">
                              {Array.from({ length: Math.min(expCount, 3) }).map((_, i) => (
                                <span key={i} style={{ background: ['#6366f1','#0ea5e9','#f59e0b','#10b981'][i%4]}} className="inline-block w-5 h-5 rounded-full border border-white dark:border-ink-900 text-[8px]"/>
                              ))}
                              {expCount > 3 && <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-ink-200 dark:bg-ink-800 text-[7px] font-semibold border border-white dark:border-ink-900">+{expCount-3}</span>}
                            </div>
                          </td>
                          <td className="px-3 py-2 w-[15%]">
                            <div className="flex items-center gap-1.5">
                              <div className="flex-1 h-1.5 bg-ink-100 dark:bg-ink-800 rounded-full overflow-hidden">
                                <div className="h-full bg-brand-500" style={{ width: `${prog}%` }}/>
                              </div>
                              <span className="text-[11px] tabular-nums text-ink-500 w-8 text-right">{prog}%</span>
                            </div>
                          </td>
                          <td className="px-3 py-2 w-[15%] text-[12px] text-ink-600 dark:text-ink-300 tabular-nums">{c.deadline}</td>
                          <td className="px-3 py-2 w-[11%]"><StatusBadge status={c.status}/></td>
                          <td className="px-3 py-2 w-[8%] text-right">
                            <div className="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100">
                              <button title={t('creator.dash.deleteCase')} onClick={(e) => { e.stopPropagation(); setConfirmDel(c); }} className="w-8 h-8 grid place-items-center rounded-md text-ink-400 hover:bg-red-50 dark:hover:bg-red-950/40 hover:text-red-600">
                                <Icon name="trash" className="w-4 h-4"/>
                              </button>
                              <button title={t('creator.dash.open')} className="w-8 h-8 grid place-items-center rounded-md text-ink-400 hover:text-brand-600 hover:bg-ink-100 dark:hover:bg-ink-800"
                                onClick={() => go({ screen: 'results', caseId: c.id })}>
                                <Icon name="chevronR"/>
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </Card>

            {/* Right column: notifications + experts */}
            <div className="space-y-5">
              <Card className="p-4">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="font-serif text-[18px] text-ink-900 dark:text-ink-50">{t('creator.dash.expertNotifs')}</h3>
                  <Badge tone="brand">{t('creator.dash.nNew', { n: notifications.length })}</Badge>
                </div>
                <ul className="space-y-3">
                  {notifLoading ? (
                    <SkeletonBar count={3}/>
                  ) : notifications.length === 0 ? (
                    <div className="py-8 text-center">
                      <IllustrationWaiting/>
                      <p className="text-[12px] text-ink-500 mt-3">{t('notif.empty')}</p>
                    </div>
                  ) : (
                    notifications.map(n => (
                      <li key={n.id} className="flex items-start gap-3">
                        <span className="w-2 h-2 mt-1.5 rounded-full shrink-0" style={{ background: n.color || '#6366f1' }}/>
                        <div className="min-w-0">
                          <div className="text-[12.5px] text-ink-800 dark:text-ink-100">
                            <b>{n.expert_name || n.who}</b> {n.message || n.text}
                          </div>
                          <div className="text-[11px] text-ink-500">{n.created_at || n.when}</div>
                        </div>
                      </li>
                    ))
                  )}
                </ul>
              </Card>

              <Card className="p-4">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="font-serif text-[18px] text-ink-900 dark:text-ink-50">{t('creator.dash.activeExperts')}</h3>
                  <button className="text-[12px] text-brand-600 hover:underline" onClick={() => setNavActive('experts')}>{t('creator.dash.manage')}</button>
                </div>
                <div className="space-y-2">
                  {notifLoading ? (
                    <SkeletonBar count={3}/>
                  ) : activeExperts.length === 0 ? (
                    <div className="py-6 text-center">
                      <p className="text-[12px] text-ink-500 mb-3">{t('creator.dash.noActiveExperts')}</p>
                      <Button size="sm" variant="secondary" onClick={() => setNavActive('experts')}>{t('creator.dash.inviteExperts')}</Button>
                    </div>
                  ) : (
                    activeExperts.map(e => (
                      <div key={e.id || e.email} className="flex items-center gap-2.5">
                        <Avatar name={e.name} color={e.avatar_color || e.avatarColor || '#6366f1'} size={32}/>
                        <div className="min-w-0 flex-1">
                          <div className="text-[12.5px] font-medium truncate text-ink-800 dark:text-ink-100">{e.name}</div>
                          <div className="text-[11px] text-ink-500 truncate">{e.role}</div>
                        </div>
                        <StatusBadge status={e.status || 'active'}/>
                      </div>
                    ))
                  )}
                </div>
              </Card>
            </div>
          </div>
          </>)}
        </main>
      </div>
      {confirmDel && (
        <Modal open onClose={() => setConfirmDel(null)} title={t('caseCard.deleteTitle')} size="sm">
          <div className="p-5 space-y-4">
            <p className="text-[13.5px] text-ink-700 dark:text-ink-200">
              {t('creator.dash.deleteConfirmPre')}<b>{confirmDel.name}</b>{t('creator.dash.deleteConfirmPost')}
            </p>
            <div className="flex items-center justify-end gap-2">
              <Button variant="secondary" onClick={() => setConfirmDel(null)}>{t('caseCard.cancel')}</Button>
              <Button variant="danger" icon="trash" onClick={confirmDelete}>{t('caseCard.delete')}</Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}

// =====================================================
// Sub-views for sidebar nav
// =====================================================
function CasesView({ go, cases, onDelete }) {
  const { t } = useLanguage();
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState('Semua');
  const [sortBy, setSortBy] = useState('name'); // 'name', 'deadline', 'progress', 'status'

  // Map filter display names to case status values
  const statusMap = {
    'Semua': null,
    'Draft': 'draft',
    'Aktif': 'active',
    'Selesai': 'completed'
  };

  // Filter cases
  let filtered = cases.filter(c => {
    const matchesSearch = c.name.toLowerCase().includes(q.toLowerCase()) ||
                         (c.description && c.description.toLowerCase().includes(q.toLowerCase()));
    const statusValue = statusMap[filter];
    const matchesStatus = !statusValue || c.status === statusValue;
    return matchesSearch && matchesStatus;
  });

  // Sort cases
  filtered = filtered.sort((a, b) => {
    switch (sortBy) {
      case 'deadline':
        return new Date(a.deadline) - new Date(b.deadline);
      case 'progress':
        const progressA = a.totalExperts > 0 ? (a.completedExperts / a.totalExperts) : 0;
        const progressB = b.totalExperts > 0 ? (b.completedExperts / b.totalExperts) : 0;
        return progressB - progressA; // Descending (high progress first)
      case 'status':
        const statusOrder = { 'completed': 0, 'active': 1, 'draft': 2 };
        return (statusOrder[a.status] || 3) - (statusOrder[b.status] || 3);
      case 'name':
      default:
        return a.name.localeCompare(b.name);
    }
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-3">
        {/* Filter tabs */}
        <div className="flex items-center gap-1 p-1 bg-ink-100 dark:bg-ink-800 rounded-lg">
          {['Semua','Draft','Aktif','Selesai'].map(f => (
            <button key={f} onClick={() => setFilter(f)} className={classNames(
              'h-8 px-3 text-[12.5px] font-semibold rounded-md transition',
              filter === f ? 'bg-white dark:bg-ink-900 text-brand-700 dark:text-brand-300 shadow-sm' : 'text-ink-500 hover:text-ink-700 dark:hover:text-ink-200'
            )}>{({ Semua: t('creator.cases.all'), Draft: t('status.draft'), Aktif: t('status.active'), Selesai: t('status.completed') })[f]}</button>
          ))}
        </div>

        {/* Search and sort */}
        <div className="flex items-center gap-2">
          <Input icon="search" placeholder={t('creator.dash.searchCases')} className="w-56" value={q} onChange={e=>setQ(e.target.value)}/>
          <select value={sortBy} onChange={e => setSortBy(e.target.value)} className="px-3 h-9 rounded-lg text-[13px] border border-ink-200 dark:border-ink-700 bg-white dark:bg-ink-800 text-ink-900 dark:text-ink-50">
            <option value="name">{t('creator.cases.sortName')}</option>
            <option value="deadline">{t('creator.cases.sortDeadline')}</option>
            <option value="progress">{t('creator.cases.sortProgress')}</option>
            <option value="status">{t('creator.cases.sortStatus')}</option>
          </select>
        </div>
      </div>

      {/* Case cards grid */}
      {filtered.length === 0 ? (
        <div className="py-12 text-center">
          <Icon name="layers" className="w-12 h-12 mx-auto text-ink-300 dark:text-ink-700 mb-2"/>
          <p className="text-[13px] text-ink-500">{t('creator.cases.noMatch')}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map(c => (
            <CaseCard
              key={c.id}
              data={c}
              onEdit={() => go({ screen: 'wizard', caseId: c.id })}
              onInvite={() => go({ screen: 'caseDetail', caseId: c.id, tab: 'experts' })}
              onViewResults={() => go({ screen: 'results', caseId: c.id })}
              onDelete={() => onDelete(c)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function ExpertsView() {
  const { t } = useLanguage();
  const [showAddModal, setShowAddModal] = useState(false);
  const [experts, setExperts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [formData, setFormData] = useState({ name: '', email: '', role: '', institution: '' });
  const [formErr, setFormErr] = useState('');
  const [formErrField, setFormErrField] = useState(''); // which input the error belongs to ('' = general)
  const [listErr, setListErr] = useState('');
  const [formLoading, setFormLoading] = useState(false);
  const [stats, setStats] = useState({ activeCount: 0, avgCR: 0, pendingCount: 0, pendingCases: 0 });
  const [refreshKey, setRefreshKey] = useState(0);
  const [selectedExpertPassword, setSelectedExpertPassword] = useState({ expert: null, password: null });

  // Fetch experts from API
  useEffect(() => {
    const fetchExperts = async () => {
      try {
        setLoading(true);
        const response = await window.expertsService.getAllExperts();
        console.log('[ExpertsView] getAllExperts response:', response);

        const expertsList = response.data || [];
        setExperts(Array.isArray(expertsList) ? expertsList : []);
      } catch (error) {
        console.error('[ExpertsView] Failed to fetch experts:', error);
        setExperts([]);
      } finally {
        setLoading(false);
      }
    };
    fetchExperts();

    // Also refresh periodically every 30 seconds
    const interval = setInterval(fetchExperts, 30000);
    return () => clearInterval(interval);
  }, [refreshKey]);

  // Fetch stats from active experts
  useEffect(() => {
    const fetchStats = async () => {
      try {
        const activeExperts = await window.expertsService.getActiveExperts();
        if (activeExperts.data && Array.isArray(activeExperts.data)) {
          const active = activeExperts.data.filter(e => e.status === 'in_progress').length;
          const pending = activeExperts.data.filter(e => e.status === 'invited').length;
          const uniqueCases = new Set(activeExperts.data.map(e => e.case_id || ''));

          // Calculate avg CR (placeholder - would need additional data)
          const avgCR = 0.08;

          setStats({
            activeCount: active,
            avgCR: avgCR,
            pendingCount: pending,
            pendingCases: uniqueCases.size
          });
        }
      } catch (error) {
        console.error('Failed to fetch stats:', error);
      }
    };
    fetchStats();
  }, []);

  const saveExperts = async (newExperts) => {
    setExperts(newExperts);
    // Also update in localStorage for CaseWizard
    localStorage.setItem('app_experts', JSON.stringify(newExperts));
  };

  const submitAdd = async (e) => {
    e.preventDefault();
    setFormErr('');
    if (!formData.name.trim()) { setFormErr(t('creator.experts.nameRequired')); setFormErrField('name'); return; }
    if (!formData.email.trim()) { setFormErr(t('creator.experts.emailRequired')); setFormErrField('email'); return; }
    if (!/^[\w.+-]+@[\w-]+\.[\w.-]+$/.test(formData.email)) { setFormErr(t('validation.email')); setFormErrField('email'); return; }
    if (!formData.role.trim()) { setFormErr(t('creator.experts.roleRequired')); setFormErrField('role'); return; }
    if (!formData.institution.trim()) { setFormErr(t('creator.experts.institutionRequired')); setFormErrField('institution'); return; }
    setFormErrField('');

    setFormLoading(true);
    try {
      // Save to backend API
      const response = await window.expertsService.createExpert({
        name: formData.name,
        email: formData.email,
        role: formData.role,
        institution: formData.institution,
      });

      const colors = ['#6366f1', '#0ea5e9', '#f59e0b', '#a855f7', '#ef4444', '#14b8a6', '#ec4899', '#06b6d4'];
      const newExpert = {
        id: response.data?.id || 'e' + Date.now(),
        name: formData.name,
        email: formData.email,
        role: formData.role,
        institution: formData.institution,
        avatarColor: response.data?.metadata?.avatar_color || colors[Math.floor(Math.random() * colors.length)],
        status: 'active'
      };
      saveExperts([...experts, newExpert]);

      // Show modal with password instead of alert
      const tempPass = response.data?.tempPassword;
      setSelectedExpertPassword({ expert: newExpert, password: tempPass });

      setFormData({ name: '', email: '', role: '', institution: '' });
      setShowAddModal(false);
    } catch (error) {
      setFormErrField(''); setFormErr(error.message || t('creator.experts.addFailed'));
    } finally {
      setFormLoading(false);
    }
  };

  // Server-side delete (hard delete guarded by the backend: experts with
  // judgments/invitations are rejected with 409). Local-only removal made
  // deletes reappear on refresh.
  const deleteExpert = async (id) => {
    if (!confirm(t('creator.experts.deleteConfirm'))) return;
    setListErr('');
    try {
      await window.expertsService.deleteExpert(id);
      saveExperts(experts.filter(e => e.id !== id));
    } catch (error) {
      setListErr(error.message || t('creator.experts.deleteFailed'));
    }
  };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
        <StatCard label={t('creator.experts.total')} value={experts.length.toString()} delta={t('creator.experts.registered')} icon="users" tone="brand"/>
        <StatCard label={t('creator.experts.activeFilling')} value={stats.activeCount.toString()} delta={t('creator.experts.inNCases', { n: stats.pendingCases })} icon="sparkle" tone="sky"/>
        <StatCard label={t('creator.experts.pendingInvites')} value={stats.pendingCount.toString()} delta={stats.pendingCount > 0 ? t('creator.experts.awaitingResponse') : t('creator.experts.none')} icon="bell" tone={stats.pendingCount > 0 ? "amber" : "green"}/>
      </div>
      <Card>
        <div className="flex items-center justify-between p-4 border-b border-ink-200 dark:border-ink-800">
          <h2 className="font-serif text-[20px] text-ink-900 dark:text-ink-50">{t('creator.experts.directory')}</h2>
          <div className="flex items-center gap-2">
            <Button size="sm" variant="ghost" icon="refresh" onClick={() => setRefreshKey(k => k+1)} title={t('creator.experts.refreshTitle')}>{t('creator.experts.refresh')}</Button>
            <Button size="sm" icon="plus" onClick={() => setShowAddModal(true)}>{t('creator.experts.add')}</Button>
          </div>
        </div>
        <div className="divide-y divide-ink-100 dark:divide-ink-800">
          {listErr && (
            <div className="m-4 rounded-lg border border-red-200/60 dark:border-red-900 bg-red-50/50 dark:bg-red-950/30 p-3">
              <p className="text-[12px] text-red-900/90 dark:text-red-200/90">{listErr}</p>
            </div>
          )}
          {loading ? (
            <div className="p-8 text-center text-ink-500">{t('creator.experts.loading')}</div>
          ) : experts.length === 0 ? (
            <div className="p-8 text-center text-ink-500">{t('creator.experts.empty')}</div>
          ) : (
            experts.map(e => (
              <div key={e.id || e.email} className="p-4 flex items-center gap-4 hover:bg-ink-50 dark:hover:bg-ink-950/40 transition cursor-pointer group" onClick={() => setSelectedExpertPassword({ expert: e, password: null })}>
                <Avatar name={e.name} color={e.avatarColor || '#6366f1'} size={40}/>
                <div className="min-w-0 flex-1">
                  <div className="text-[14px] font-semibold text-ink-900 dark:text-ink-50 group-hover:text-brand-600 dark:group-hover:text-brand-400">{e.name}</div>
                  <div className="text-[11.5px] text-ink-500">
                    <span className="font-medium">{e.role}</span>
                    {e.institution && <span> · {e.institution}</span>}
                  </div>
                  <div className="text-[11px] text-ink-500">{e.email}</div>
                </div>
                <div className="flex items-center gap-2">
                  <Button size="sm" variant="ghost" icon="info" onClick={(evt) => { evt.stopPropagation(); setSelectedExpertPassword({ expert: e, password: null }); }} className="text-ink-400 hover:text-brand-500" title={t('creator.experts.viewDetail')}/>
                  <Button size="sm" variant="ghost" icon="trash" onClick={(evt) => { evt.stopPropagation(); deleteExpert(e.id || e.email); }} className="text-ink-400 hover:text-red-500" title={t('creator.experts.delete')}/>
                </div>
              </div>
            ))
          )}
        </div>
      </Card>

      {/* Add Expert Modal */}
      <Modal open={showAddModal} onClose={() => {setShowAddModal(false); setFormData({ name: '', email: '', role: '', institution: '' }); setFormErr('');}} size="md"
        title={t('creator.experts.add')}
        footer={<>
          <Button variant="ghost" onClick={() => {setShowAddModal(false); setFormData({ name: '', email: '', role: '', institution: '' }); setFormErr('');}}>{t('creator.common.cancel')}</Button>
          <Button icon="plus" disabled={formLoading} onClick={submitAdd}>{formLoading ? t('creator.experts.adding') : t('creator.experts.add')}</Button>
        </>}
      >
        <form onSubmit={submitAdd} className="space-y-4">
          <Input
            label={t('creator.experts.fullName')}
            icon="user"
            placeholder={tx('Dr. Budi Hartono')}
            value={formData.name}
            onChange={e => setFormData({...formData, name: e.target.value})}
            error={formErr && formErrField === 'name' ? formErr : ''}
            autoFocus
          />
          <Input
            label="Email"
            icon="mail"
            type="email"
            placeholder={tx("pakar@institusi.ac.id")}
            value={formData.email}
            onChange={e => setFormData({...formData, email: e.target.value})}
            error={formErr && formErrField === 'email' ? formErr : ''}
          />
          <Input
            label={t('creator.experts.roleLabel')}
            icon="sparkle"
            placeholder={tx("Akademisi SI, Praktisi, dll")}
            value={formData.role}
            onChange={e => setFormData({...formData, role: e.target.value})}
            error={formErr && formErrField === 'role' ? formErr : ''}
          />
          <Input
            label={t('creator.experts.institution')}
            icon="building"
            placeholder={t('creator.experts.institutionPlaceholder')}
            value={formData.institution}
            onChange={e => setFormData({...formData, institution: e.target.value})}
            error={formErr && formErrField === 'institution' ? formErr : ''}
          />
          {formErr && !formErrField && (
            <div className="rounded-lg border border-red-200/60 dark:border-red-900 bg-red-50/50 dark:bg-red-950/30 p-3">
              <p className="text-[12px] text-red-900/90 dark:text-red-200/90">{formErr}</p>
            </div>
          )}
        </form>
      </Modal>

      {/* Expert Password Detail Modal */}
      {selectedExpertPassword.expert && (
        <ExpertPasswordModal
          expert={selectedExpertPassword.expert}
          password={selectedExpertPassword.password}
          onClose={() => setSelectedExpertPassword({ expert: null, password: null })}
        />
      )}
    </div>
  );
}

function AnalyticsView() {
  const { t, lang } = useLanguage();
  const { AreaChart, Area, BarChart: BC, Bar, XAxis, YAxis, ResponsiveContainer, Tooltip, CartesianGrid, Legend } = Recharts;
  const [stats, setStats] = useState(null);
  const [trend, setTrend] = useState([]);
  const [crDist, setCrDist] = useState([]);
  const [topExperts, setTopExperts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError('');
    (async () => {
      try {
        const response = await window.analyticsService.getCreatorAnalytics();
        const payload = response?.data || {};
        if (!alive) return;
        setStats(payload.stats || null);
        // Backend month labels default to English; localize in both directions.
        const toIdMonth = { May: 'Mei', Aug: 'Agu', Oct: 'Okt', Dec: 'Des' };
        const toEnMonth = { Mei: 'May', Agu: 'Aug', Okt: 'Oct', Des: 'Dec' };
        setTrend((payload.trends || []).map(row => ({
          m: lang === 'id' ? (toIdMonth[row.month] || row.month) : (toEnMonth[row.month] || row.month),
          kasus: row.cases || 0,
          pakar: row.experts || 0,
        })));
        setCrDist(payload.crDistribution || []);
        setTopExperts(payload.topExperts || []);
      } catch (err) {
        if (alive) setError(err?.message || t('creator.analytics.loadError'));
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => { alive = false; };
  }, [lang, reloadKey, t]);

  if (loading) {
    return <Card className="p-8 text-center text-[13px] text-ink-500">{t('creator.analytics.loading')}</Card>;
  }
  if (error) {
    return (
      <Card className="p-8 text-center space-y-3">
        <p className="text-[13px] text-rose-600 dark:text-rose-400">{error}</p>
        <Button size="sm" onClick={() => setReloadKey(k => k + 1)}>{t('creator.analytics.retry')}</Button>
      </Card>
    );
  }

  const s = stats || {};
  const palette = ['#0ea5e9', '#6366f1', '#a855f7', '#ef4444', '#f59e0b'];
  const maxCases = Math.max(1, ...topExperts.map(r => r.cases || 0));

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label={t('creator.analytics.totalCases')} value={String(s.totalCases || 0)} delta={t('creator.analytics.activeCases', { n: s.activeCases || 0 })} icon="chart" tone="brand"/>
        <StatCard label={t('creator.analytics.avgFillTime')} value={`${s.avgFillTime || 0}d`} delta={t('creator.analytics.daysPerCase')} icon="sparkle" tone="sky"/>
        <StatCard label={t('creator.analytics.avgCr')} value={Number(s.avgCR || 0).toFixed(3)} delta={t('creator.analytics.crThreshold')} icon="check" tone="green"/>
        <StatCard label={t('creator.analytics.inviteConversion')} value={`${Math.round((s.invitationConversion || 0) * 100)}%`} delta={t('creator.analytics.invitedExperts', { n: s.totalExperts || 0 })} icon="users" tone="amber"/>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Card className="p-5">
          <h3 className="font-serif text-[18px] text-ink-900 dark:text-ink-50 mb-3">{t('creator.analytics.activityTrend')}</h3>
          {trend.length === 0 ? (
            <p className="h-[240px] grid place-items-center text-[12.5px] text-ink-500 text-center px-6">{t('creator.analytics.noData')}</p>
          ) : (
            <ResponsiveContainer width="100%" height={240}>
              <AreaChart data={trend} margin={{top:8,right:12,left:-8,bottom:0}}>
                <defs>
                  <linearGradient id="gA" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="#6366f1" stopOpacity={0.4}/><stop offset="100%" stopColor="#6366f1" stopOpacity={0}/></linearGradient>
                  <linearGradient id="gB" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="#0ea5e9" stopOpacity={0.4}/><stop offset="100%" stopColor="#0ea5e9" stopOpacity={0}/></linearGradient>
                </defs>
                <CartesianGrid stroke="rgba(100,116,139,0.15)" strokeDasharray="3 3"/>
                <XAxis dataKey="m" stroke="currentColor" className="text-ink-500 text-[11px]" tickLine={false} axisLine={false}/>
                <YAxis stroke="currentColor" className="text-ink-400 text-[11px]" tickLine={false} axisLine={false}/>
                <Tooltip contentStyle={{background:'rgba(15,23,42,0.95)',border:'none',borderRadius:8,color:'#fff',fontSize:12}}/>
                <Legend wrapperStyle={{fontSize:11}}/>
                <Area type="monotone" dataKey="kasus" stroke="#6366f1" strokeWidth={2} fill="url(#gA)" name={t('creator.analytics.cases')}/>
                <Area type="monotone" dataKey="pakar" stroke="#0ea5e9" strokeWidth={2} fill="url(#gB)" name={t('creator.dash.activeExperts')}/>
              </AreaChart>
            </ResponsiveContainer>
          )}
        </Card>
        <Card className="p-5">
          <h3 className="font-serif text-[18px] text-ink-900 dark:text-ink-50 mb-3">{t('creator.analytics.crDist')}</h3>
          {crDist.every(d => !d.n) ? (
            <p className="h-[240px] grid place-items-center text-[12.5px] text-ink-500 text-center px-6">{t('creator.analytics.noData')}</p>
          ) : (
            <ResponsiveContainer width="100%" height={240}>
              <BC data={crDist} margin={{top:8,right:12,left:-8,bottom:0}}>
                <CartesianGrid stroke="rgba(100,116,139,0.15)" strokeDasharray="3 3"/>
                <XAxis dataKey="range" stroke="currentColor" className="text-ink-500 text-[11px]" tickLine={false} axisLine={false}/>
                <YAxis stroke="currentColor" className="text-ink-400 text-[11px]" tickLine={false} axisLine={false}/>
                <Tooltip contentStyle={{background:'rgba(15,23,42,0.95)',border:'none',borderRadius:8,color:'#fff',fontSize:12}} cursor={{fill:'rgba(99,102,241,0.08)'}}/>
                <Bar dataKey="n" radius={[6,6,0,0]}>
                  {crDist.map((d,i) => <Recharts.Cell key={i} fill={['#10b981','#22c55e','#f59e0b','#ef4444'][i]}/>)}
                </Bar>
              </BC>
            </ResponsiveContainer>
          )}
        </Card>
      </div>
      <Card className="p-5">
        <h3 className="font-serif text-[18px] text-ink-900 dark:text-ink-50 mb-3">{t('creator.analytics.topExperts')}</h3>
        {topExperts.length === 0 ? (
          <p className="text-[12.5px] text-ink-500">{t('creator.analytics.noData')}</p>
        ) : (
          <div className="space-y-2">
            {topExperts.map((r, i) => (
              <div key={r.id || r.name} className="flex items-center gap-3">
                <Avatar name={r.name} color={palette[i % palette.length]}/>
                <span className="text-[13px] font-medium text-ink-800 dark:text-ink-100 w-48 truncate">{r.name}</span>
                <div className="flex-1 h-2 bg-ink-100 dark:bg-ink-800 rounded-full overflow-hidden">
                  <div className="h-full" style={{width:`${((r.cases || 0) / maxCases) * 100}%`, background: palette[i % palette.length]}}/>
                </div>
                <span className="font-mono text-[12px] tabular-nums text-ink-500 w-16 text-right">{t('creator.analytics.nCases', { n: r.cases || 0 })}</span>
                {r.cr === null || r.cr === undefined
                  ? <span className="text-[12px] text-ink-400">—</span>
                  : <ConsistencyIndicator cr={r.cr} compact/>}
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}

function LibraryView({ go }) {
  const { t, lang } = useLanguage();
  const isId = lang === "id";
  const templates = [
    {
      id: "erp",
      title: t("creator.library.erp"),
      method: "AHP",
      domain: "IT · Procurement",
      description: isId ? "Evaluasi sistem ERP untuk integrasi keuangan, pengadaan, dan operasional perusahaan." : "Evaluate enterprise ERP platforms across finance, procurement, and operations.",
      objective: isId ? "Memilih platform ERP terbaik yang seimbang antara biaya, fitur, dan kemudahan implementasi." : "Select the best-fit ERP platform balancing total cost, functionality, and rollout speed.",
      criteria: isId ? ["Total Biaya (TCO)", "Kesesuaian Fitur", "Kecepatan Implementasi", "Dukungan Vendor"] : ["Total Cost of Ownership", "Functional Fit", "Implementation Speed", "Vendor Support"],
      alternatives: ["SAP Business One", "Odoo Enterprise", "Oracle NetSuite", "Microsoft Dynamics 365"],
    },
    {
      id: "beasiswa",
      title: t("creator.library.scholarship"),
      method: "FUZZY_AHP",
      domain: t("creator.library.domainAcademic"),
      description: isId ? "Seleksi penerima beasiswa pascasarjana dengan ketidakpastian penilaian antar penilai." : "Rank graduate scholarship applicants under subjective judgment uncertainty.",
      objective: isId ? "Menentukan kandidat beasiswa paling layak secara transparan dan akuntabel." : "Select the most deserving scholarship candidates transparently.",
      criteria: isId ? ["Prestasi Akademik", "Potensi Riset", "Kebutuhan Finansial", "Kepemimpinan", "Rekomendasi"] : ["Academic Merit", "Research Potential", "Financial Need", "Leadership", "Recommendations"],
      alternatives: isId ? ["Kandidat A", "Kandidat B", "Kandidat C", "Kandidat D"] : ["Candidate A", "Candidate B", "Candidate C", "Candidate D"],
    },
    {
      id: "lokasi",
      title: t("creator.library.location"),
      method: "ANP",
      domain: t("creator.library.domainStrategy"),
      description: isId ? "Penentuan lokasi pabrik/gudang baru dengan keterkaitan antar kriteria logistik dan biaya." : "Select a new facility site accounting for interdependencies between logistics and cost.",
      objective: isId ? "Menemukan lokasi paling strategis untuk ekspansi jangka panjang." : "Identify the most strategic site for long-term expansion.",
      criteria: isId ? ["Akses Logistik", "Biaya Lahan", "Ketersediaan Tenaga Kerja", "Kedekatan Pasar"] : ["Logistics Access", "Land Cost", "Labor Availability", "Market Proximity"],
      alternatives: isId ? ["Kawasan Industri Bekasi", "Karawang Timur", "Kendal Industrial Park"] : ["Site A · West Corridor", "Site B · Port Zone", "Site C · Industrial Park"],
    },
    {
      id: "ism-supply",
      title: isId ? "Pemetaan Hambatan Rantai Pasok (ISM-MICMAC)" : "Supply Chain Barrier Modeling (ISM-MICMAC)",
      method: "ISM",
      domain: isId ? "Riset Sistem · Kebijakan" : "Systems Research · Policy",
      description: isId ? "Analisis struktural hubungan sebab-akibat antar faktor penghambat efisiensi rantai pasok." : "Structural analysis of causal relationships among supply chain efficiency barriers.",
      objective: isId ? "Menentukan faktor akar penggerak utama (Driver) untuk prioritas intervensi kebijakan." : "Identify root driving barriers to prioritize policy intervention.",
      relation: isId ? "mendorong / memperburuk" : "drives / aggravates",
      criteria: isId
        ? ["Keterbatasan Akses Modal", "Infrastruktur Rantai Dingin", "Keterampilan Teknis SDM", "Standardisasi Mutu Produk", "Integrasi Informasi Pasar", "Daya Saing Ekspor"]
        : ["Limited Capital Access", "Cold-Chain Infrastructure", "Technical Workforce Skills", "Quality Standardization", "Market Information Sharing", "Export Competitiveness"],
      alternatives: [],
    },
    {
      id: "cio",
      title: t("creator.library.clevel"),
      method: "AHP",
      domain: t("creator.library.domainHr"),
      description: isId ? "Penilaian kandidat pimpinan eksekutif oleh panel manajemen dan komisaris." : "Executive leadership candidate evaluation by an executive search panel.",
      objective: isId ? "Memilih pemimpin dengan visi strategis dan rekam jejak eksekusi terbaik." : "Select the leader with the strongest strategic vision and execution track record.",
      criteria: isId ? ["Visi Strategis", "Rekam Jejak Eksekusi", "Kepemimpinan Tim", "Tata Kelola & Integritas"] : ["Strategic Vision", "Execution Track Record", "Team Leadership", "Governance & Integrity"],
      alternatives: isId ? ["Kandidat Internal A", "Kandidat Eksternal B", "Kandidat Eksternal C"] : ["Internal Candidate A", "External Candidate B", "External Candidate C"],
    },
    {
      id: "supplier",
      title: t("creator.library.supplier"),
      method: "AHP",
      domain: "Supply Chain",
      description: isId ? "Evaluasi pemasok bahan baku utama berdasarkan kualitas, harga, dan ketepatan pengiriman." : "Evaluate key raw-material suppliers on quality, price, and delivery reliability.",
      objective: isId ? "Menentukan pemasok utama yang andal dan kompetitif." : "Select the most reliable and cost-competitive primary supplier.",
      criteria: isId ? ["Kualitas Bahan", "Harga Kompetitif", "Ketepatan Pengiriman", "Kapasitas Pasokan"] : ["Material Quality", "Competitive Pricing", "On-Time Delivery", "Supply Capacity"],
      alternatives: ["PT Agro Prima", "CV Sumber Makmur", "PT Nusantara Tani"],
    },
  ];
  return (
    <div className="max-w-[1360px] mx-auto space-y-5">
      <Card className="p-5">
        <div className="flex items-center gap-3.5">
          <span className="w-11 h-11 rounded-xl bg-brand-50 dark:bg-brand-950/50 border border-brand-200/70 dark:border-brand-800/60 text-brand-600 dark:text-brand-400 grid place-items-center shrink-0"><Icon name="book" className="w-5 h-5"/></span>
          <div>
            <h2 className="font-serif text-[20px] text-ink-900 dark:text-ink-50 leading-tight">{t("creator.nav.library")}</h2>
            <p className="text-[12.5px] text-ink-500 dark:text-ink-400 mt-0.5">{t("creator.library.intro")}</p>
          </div>
        </div>
      </Card>
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {templates.map(tpl => (
          <Card key={tpl.id} interactive className="p-5 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between gap-2 mb-3">
                <Badge tone="slate">{tpl.domain}</Badge>
                <MethodBadge method={tpl.method}/>
              </div>
              <h3 className="font-serif text-[17.5px] text-ink-900 dark:text-ink-50 leading-snug">{tpl.title}</h3>
              <p className="text-[12px] text-ink-500 dark:text-ink-400 mt-1.5 leading-relaxed line-clamp-2">{tpl.description}</p>
              <div className="font-mono-num text-[11.5px] text-ink-500 mt-3">
                {tpl.method === "ISM"
                  ? (isId ? `${tpl.criteria.length} elemen struktural` : `${tpl.criteria.length} structural elements`)
                  : t("creator.library.counts", { crit: tpl.criteria.length, alt: tpl.alternatives.length })}
              </div>
            </div>
            <div className="flex items-center justify-between mt-4 pt-3 border-t border-ink-100 dark:border-white/[0.06]">
              <span className="text-[11.5px] text-ink-400">{t("creator.library.estimate")}</span>
              <Button size="sm" iconRight="arrowR" data-testid={`use-template-${tpl.id}`} onClick={() => go({ screen: "wizard", template: tpl })}>{t("creator.library.use")}</Button>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
function SettingsView({ user }) {
  const { t } = useLanguage();
  const [defaultMethod, setDefaultMethod] = useState(normMethod(user?.defaultMethod) || 'AHP');
  const methods = useMethods();
  const [notif, setNotif] = useState({ email:true, daily:false, weekly:true });
  return (
    <div className="max-w-3xl space-y-5">
      <Card className="p-5">
        <h3 className="font-serif text-[20px] text-ink-900 dark:text-ink-50 mb-1">{t('creator.settings.profile')}</h3>
        <p className="text-[12.5px] text-ink-500 mb-4">{t('creator.settings.profileSub')}</p>
        <div className="flex items-center gap-4 mb-4">
          <Avatar name={user?.name || 'Rina'} color="#6366f1" size={56}/>
          <div>
            <div className="text-[15px] font-semibold text-ink-900 dark:text-ink-50">{user?.name || 'Rina Maulida'}</div>
            <div className="text-[12px] text-ink-500">{user?.email || 'rina.maulida@nusantara.co.id'}</div>
          </div>
          <Button size="sm" variant="secondary" icon="edit" className="ml-auto">{t('creator.settings.changePhoto')}</Button>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <Input label={t('creator.experts.fullName')} defaultValue={user?.name || 'Rina Maulida'}/>
          <Input label="Email" defaultValue={user?.email || 'rina.maulida@nusantara.co.id'}/>
          <Input label={t('creator.experts.institution')} defaultValue="PT Nusantara"/>
          <Input label={t('creator.settings.position')} defaultValue="Head of Strategy"/>
        </div>
      </Card>
      <Card className="p-5">
        <h3 className="font-serif text-[20px] text-ink-900 dark:text-ink-50 mb-1">{t('creator.settings.defaultMethod')}</h3>
        <p className="text-[12.5px] text-ink-500 mb-4">{t('creator.settings.defaultMethodSub')}</p>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
          {methods.filter(m => m.is_selectable).map(m => (
            <button key={m.code} onClick={()=>setDefaultMethod(m.code)} className={classNames(
              'h-11 px-3 rounded-lg border text-[13px] font-semibold transition',
              defaultMethod === m.code ? 'border-brand-500 bg-brand-50/60 dark:bg-brand-950/30 text-brand-700 dark:text-brand-300' : 'border-ink-200 dark:border-ink-700 text-ink-600 dark:text-ink-300 hover:border-ink-300'
            )}>{methodLabel(m.code)}</button>
          ))}
        </div>
      </Card>
      <Card className="p-5">
        <h3 className="font-serif text-[20px] text-ink-900 dark:text-ink-50 mb-1">{t('creator.settings.notifications')}</h3>
        <p className="text-[12.5px] text-ink-500 mb-4">{t('creator.settings.notificationsSub')}</p>
        <div className="space-y-2">
          {[
            { k:'email',  l:t('creator.settings.notifEmail'),  s:t('creator.settings.notifEmailSub') },
            { k:'daily',  l:t('creator.settings.notifDaily'),  s:t('creator.settings.notifDailySub') },
            { k:'weekly', l:t('creator.settings.notifWeekly'), s:t('creator.settings.notifWeeklySub') },
          ].map(r => (
            <label key={r.k} className="flex items-center justify-between p-3 rounded-lg border border-ink-200 dark:border-ink-800 cursor-pointer">
              <div>
                <div className="text-[13px] font-semibold text-ink-800 dark:text-ink-100">{r.l}</div>
                <div className="text-[11.5px] text-ink-500">{r.s}</div>
              </div>
              <button onClick={()=>setNotif({...notif, [r.k]: !notif[r.k]})} className={classNames(
                'w-10 h-6 rounded-full transition relative',
                notif[r.k] ? 'bg-brand-600' : 'bg-ink-200 dark:bg-ink-700'
              )}>
                <span className={classNames('absolute top-0.5 w-5 h-5 rounded-full bg-white shadow transition', notif[r.k] ? 'left-[18px]' : 'left-0.5')}/>
              </button>
            </label>
          ))}
        </div>
      </Card>
      <div className="flex justify-end gap-2">
        <Button variant="secondary">{t('creator.common.cancel')}</Button>
        <Button icon="save">{t('creator.settings.save')}</Button>
      </div>
    </div>
  );
}

// =====================================================
// Wizard
// =====================================================
function CaseWizard({ go, theme, onToggleTheme, onSwitchRole, caseId, initialMethod, initialTemplate }) {
  useLanguage(); // subscribe so tx() copy re-renders on language change
  const isEdit = !!caseId;
  const [step, setStep] = useState(0);
  const [showPublishConfirm, setShowPublishConfirm] = useState(false);
  const [loadingCase, setLoadingCase] = useState(!!caseId);
  const [caseStatus, setCaseStatus] = useState(null);
  const [saving, setSaving] = useState(false);

  const defaultFutureDeadline = () => {
    const d = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}T23:59`;
  };

  // wizard state
  const [info, setInfo] = useState(() => initialTemplate ? {
    name: initialTemplate.title || "",
    description: initialTemplate.description || "",
    objective: initialTemplate.objective || "",
    method: initialTemplate.method || "AHP",
    deadline: defaultFutureDeadline(),
    relation: initialTemplate.relation || "",
  } : {
    name: '',
    description: '',
    objective: '',
    method: initialMethod || 'AHP',
    deadline: '',
    relation: '',
  });
  useEffect(() => {
    if (!caseId && initialMethod) {
      setInfo(prev => ({ ...prev, method: initialMethod }));
    }
  }, [caseId, initialMethod]);
  const methods = useMethods();
  const meta = methodMeta(info.method, methods);
  const isSingle = meta.structure_tier === 'single_tier';
  const maxEl = meta.max_elements || 40;
  const steps = [
    { id:'info',   label:tx("Informasi Kasus"), hint:tx("Metode & deadline") },
    isSingle
      ? { id:'tree', label:tx("Elemen / Faktor"), hint:tx("Elemen · relasi kontekstual") }
      : { id:'tree', label:tx("Hierarki"),        hint:tx("Goal · kriteria · alternatif") },
    { id:'invite', label:tx("Undang Pakar"),    hint:tx("Email & bobot agregasi") },
    { id:'review', label:tx("Review & Publikasi"), hint:tx("Periksa kembali") },
  ];

  const [crits, setCrits] = useState(() => (initialTemplate?.criteria || []).map((name, i) => ({
    id: `tpl-c-${i + 1}`,
    name,
    desc: '',
    subs: [],
  })));
  const [alts, setAlts] = useState(() => (initialTemplate?.alternatives || []).map((name, i) => ({
    id: `tpl-a-${i + 1}`,
    name,
  })));
  const [deps, setDeps] = useState([]); // ANP dependencies
  const [showDepModal, setShowDepModal] = useState(false);

  const allExperts = (() => {
    const saved = localStorage.getItem('app_experts');
    return saved ? JSON.parse(saved) : [];
  })();

  const [experts, setExperts] = useState([]);
  const [newExpertSearch, setNewExpertSearch] = useState('');
  const [showExpertList, setShowExpertList] = useState(false);
  const [showAddExpertForm, setShowAddExpertForm] = useState(false);
  const [newExpertForm, setNewExpertForm] = useState({ name: '', email: '', role: '', institution: '' });
  const [weighting, setWeighting] = useState(false);
  const [entryMode, setEntryMode] = useState('invite'); // 'invite' | 'manual'
  const [manualJudgments, setManualJudgments] = useState({});
  const draftCaseForManual = useMemo(() => {
    const flatCriteria = [];
    (crits || []).forEach(c => {
      flatCriteria.push({ id: c.id, name: c.name, level: 1, parent_criteria_id: null });
      (c.subs || []).forEach(s => {
        flatCriteria.push({ id: s.id, name: s.name, level: 2, parent_criteria_id: c.id });
      });
    });
    return {
      name: info.name || "Untitled Case",
      method: info.method || "AHP",
      criteria: flatCriteria,
      alternatives: (alts || []).map(a => ({ id: a.id, name: a.name })),
    };
  }, [info.name, info.method, crits, alts]);

  const filteredExperts = newExpertSearch.trim() ? allExperts.filter(e =>
    !experts.find(x => x.email === e.email) &&
    (e.name.toLowerCase().includes(newExpertSearch.toLowerCase()) || e.email.toLowerCase().includes(newExpertSearch.toLowerCase()))
  ) : [];

  const addExpertFromList = (expert) => {
    if (experts.find(x => x.email === expert.email)) return;
    setExperts([...experts, { email: expert.email, name: expert.name, role: expert.role, institution: expert.institution, weight: 1.0, status: 'invited' }]);
    setNewExpertSearch('');
    setShowExpertList(false);
  };

  const addNewExpert = () => {
    if (!newExpertForm.name.trim()) return;
    if (!newExpertForm.email.trim() || !/^[\w.+-]+@[\w-]+\.[\w.-]+$/.test(newExpertForm.email)) return;
    if (!newExpertForm.role.trim()) return;
    if (!newExpertForm.institution.trim()) return;
    if (experts.find(x => x.email === newExpertForm.email)) return;

    setExperts([...experts, { ...newExpertForm, weight: 1.0, status: 'invited' }]);
    setNewExpertForm({ name: '', email: '', role: '', institution: '' });
    setShowAddExpertForm(false);
  };

  const [errs, setErrs] = useState({});
  const [validationStates, setValidationStates] = useState({
    name: 'default',
    deadline: 'default',
    email: 'default',
  });

  const isANP = isAnpMethod(info.method);

  // Edit mode: load the existing case so fields are pre-filled (previously the
  // wizard ignored caseId entirely and always opened empty).
  const isoToLocalInput = (iso) => {
    if (!iso) return '';
    const d = new Date(iso);
    if (isNaN(d)) return '';
    const p = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
  };

  useEffect(() => {
    if (!caseId) {
      // New-case mode: populate from initialTemplate or initialMethod if provided,
      // otherwise blank out any state left from a previously edited case.
      if (initialTemplate) {
        setInfo({
          name: initialTemplate.title || '',
          description: initialTemplate.description || '',
          objective: initialTemplate.objective || '',
          method: normMethod(initialTemplate.method) || 'AHP',
          deadline: defaultFutureDeadline(),
          relation: initialTemplate.relation || '',
        });
        setCrits((initialTemplate.criteria || []).map((name, i) => ({
          id: `tpl-c-${i + 1}`,
          name,
          desc: '',
          subs: [],
        })));
        setAlts((initialTemplate.alternatives || []).map((name, i) => ({
          id: `tpl-a-${i + 1}`,
          name,
        })));
      } else {
        setInfo({
          name: '',
          description: '',
          objective: '',
          method: normMethod(initialMethod) || 'AHP',
          deadline: '',
          relation: '',
        });
        setCrits([]);
        setAlts([]);
      }
      setDeps([]);
      setExperts([]);
      setCaseStatus(null);
      setLoadingCase(false);
      return;
    }
    (async () => {
      try {
        setLoadingCase(true);
        const response = await window.casesService.getCaseById(caseId);
        const d = response.data || {};
        setInfo({
          name: d.name || '',
          description: d.description || '',
          objective: d.objective || '',
          method: normMethod(d.method) || 'AHP',
          deadline: isoToLocalInput(d.deadline),
          relation: d.method_config?.contextual_relation || '',
        });
        const rows = d.criteria || [];
        const tops = rows.filter(c => c.level === 1 || !c.parent_criteria_id);
        const subs = rows.filter(c => c.level === 2 && c.parent_criteria_id);
        setCrits(tops.map(c => ({
          id: c.id,
          name: c.name,
          desc: c.description || '',
          subs: subs
            .filter(s => String(s.parent_criteria_id) === String(c.id))
            .map(s => ({ id: s.id, name: s.name })),
        })));
        setAlts((d.alternatives || []).map(a => ({ id: a.id, name: a.name })));
        setDeps((d.dependencies || []).map(x => ({ from: x.from_criteria_id, to: x.to_criteria_id })));
        setExperts((d.experts || [])
          .map(e => ({
            email: e.users?.email || '',
            name: e.users?.name || '',
            institution: e.users?.institution || '',
            role: '',
            weight: e.weight || 1.0,
            status: e.status || 'invited',
          }))
          .filter(x => x.email));
        setCaseStatus(d.status || null);
      } catch (err) {
        setErrs(prev => ({ ...prev, load: err.message || tx("Gagal memuat kasus") }));
      } finally {
        setLoadingCase(false);
      }
    })();
  }, [caseId, initialMethod, initialTemplate]);

  // Real-time validation with debounce
  const validateField = window.debounce((fieldName, value) => {
    let state = 'default';
    let error = null;

    if (step === 0) {
      if (fieldName === 'name') {
        if (!value.trim()) {
          state = 'invalid';
          error = tx("Wajib diisi");
        } else if (value.length < 3) {
          state = 'warning';
          error = tx("Minimal 3 karakter");
        } else {
          state = 'valid';
        }
      } else if (fieldName === 'deadline') {
        if (!value) {
          state = 'invalid';
          error = tx("Wajib diisi");
        } else if (new Date(value) <= new Date()) {
          state = 'invalid';
          error = tx("Harus tanggal di masa depan");
        } else {
          state = 'valid';
        }
      }
    } else if (step === 2) {
      if (fieldName === 'email') {
        if (!value.trim()) {
          state = 'invalid';
          error = tx("Wajib diisi");
        } else if (!/^[\w.+-]+@[\w-]+\.[\w.-]+$/.test(value)) {
          state = 'invalid';
          error = tx("Email tidak valid");
        } else {
          state = 'valid';
        }
      }
    }

    setValidationStates(prev => ({ ...prev, [fieldName]: state }));
    setErrs(prev => ({ ...prev, [fieldName]: error }));
  }, 300);

  const validateStep = () => {
    const e = {};
    if (step === 0) {
      if (!info.name.trim()) e.name = tx("Wajib diisi");
      if (!info.deadline) e.deadline = tx("Wajib diisi");
      else if (new Date(info.deadline) <= new Date()) e.deadline = tx("Harus tanggal di masa depan");
    }
    if (step === 1) {
      if (isSingle) {
        if (crits.length < 3) e.crits = tx("Minimal 3 elemen");
        if (crits.length > maxEl) e.crits = `${tx('Maksimal')} ${maxEl} ${tx('elemen')}`;
        if (!info.relation.trim()) e.relation = tx("Wajib diisi");
      } else {
        if (crits.length < 2) e.crits = tx("Minimal 2 kriteria");
        if (alts.length < 2) e.alts = tx("Minimal 2 alternatif");
      }
    }
    if (step === 2) {
      if (experts.length < 1) e.experts = tx("Minimal 1 pakar");
    }
    setErrs(e); return !Object.keys(e).length;
  };
  const next = () => { if (validateStep()) setStep(s => Math.min(steps.length - 1, s + 1)); };
  const prev = () => setStep(s => Math.max(0, s - 1));

  const addCrit = () => {
    const id = 'c' + (crits.length + 1) + Date.now().toString(36).slice(-3);
    setCrits([...crits, { id, name: isSingle ? tx("Elemen Baru") : tx("Kriteria Baru"), desc: '', subs: [] }]);
  };
  const removeCrit = (id) => setCrits(crits.filter(c => c.id !== id));
  const updateCrit = (id, patch) => setCrits(crits.map(c => c.id === id ? {...c, ...patch} : c));
  const addSub = (cid) => setCrits(crits.map(c => c.id === cid ? {...c, subs:[...c.subs, { id: cid+'-'+(c.subs.length+1), name: tx("Sub-Kriteria") }]} : c));
  const removeSub = (cid, sid) => setCrits(crits.map(c => c.id === cid ? {...c, subs: c.subs.filter(s => s.id !== sid)} : c));
  const updateSub = (cid, sid, name) => setCrits(crits.map(c => c.id === cid ? {...c, subs: c.subs.map(s => s.id === sid ? {...s, name} : s)} : c));

  const addAlt = () => setAlts([...alts, { id:'a'+Date.now().toString(36).slice(-4), name:tx("Alternatif Baru") }]);
  const removeAlt = (id) => setAlts(alts.filter(a => a.id !== id));
  const updateAlt = (id, name) => setAlts(alts.map(a => a.id === id ? {...a, name} : a));

  const removeExpert = (em) => setExperts(experts.filter(x => x.email !== em));

  const buildPayload = () => {
    const payload = {
      name: info.name,
      description: info.description || '',
      objective: info.objective,
      method: normMethod(info.method),
      deadline: info.deadline,
      criteria: isSingle
        ? crits.map(c => ({ id: c.id, name: c.name, description: c.desc?.trim() || '' }))
        : crits.map(c => ({
          ...c,
          desc: c.desc?.trim() ? c.desc : undefined,
          subs: c.subs || [],
        })),
      alternatives: isSingle ? [] : alts,
      experts: experts.map(e => ({ email: e.email, weight: e.weight, name: e.name, role: e.role })),
    };
    if (isSingle) {
      payload.goal = { name: info.name };
      payload.method_config = { contextual_relation: info.relation.trim() };
    }
    if (isANP && deps.length > 0) {
      payload.dependencies = deps;
    }
    return payload;
  };

  const validateAll = () => {
    if (!info.name.trim()) return tx("Nama kasus wajib diisi");
    if (!info.deadline) return tx("Deadline wajib diisi");
    if (isSingle) {
      if (crits.length < 3) return tx("Minimal 3 elemen");
      if (crits.length > maxEl) return `${tx('Maksimal')} ${maxEl} ${tx('elemen')}`;
      if (!info.relation.trim()) return tx("Relasi kontekstual wajib diisi");
      return null;
    }
    if (crits.length < 2) return tx("Minimal 2 kriteria");
    if (alts.length < 2) return tx("Minimal 2 alternatif");
    return null;
  };

  // Create mode: save as draft (the old button was a no-op)
  const saveDraft = async () => {
    const problem = validateAll();
    if (problem) {
      go({ toast: { message: problem, type: 'error' } });
      return;
    }
    try {
      setSaving(true);
      const response = await window.casesService.createCase(buildPayload());
      const id = response.data?.data?.id || response.data?.id;
      go({ screen: 'creator-dashboard', toast: tx("Draft tersimpan") });
      if (id) go({ screen: 'caseDetail', caseId: id, toast: tx("Draft tersimpan") });
    } catch (error) {
      go({ toast: { message: error.message || tx("Gagal menyimpan draft"), type: 'error' } });
    } finally {
      setSaving(false);
    }
  };

  // Edit mode: persist changes via PUT /cases/:caseId
  const saveChanges = async (andPublish = false) => {
    const problem = validateAll();
    if (problem) {
      go({ toast: { message: problem, type: 'error' } });
      return;
    }
    try {
      setSaving(true);
      const response = await window.casesService.updateCase(caseId, buildPayload());
      const failed = response?.failed || response?.data?.failed || [];
      const failedNote = failed.length > 0
        ? { message: `${tx('Perubahan tersimpan, tetapi undangan gagal untuk:')} ${failed.join(', ')}`, type: 'error' }
        : null;
      if (andPublish && caseStatus === 'draft') {
        await window.casesService.publishExisting(caseId);
        go({ screen: 'results', caseId, toast: failedNote || tx("Perubahan disimpan & kasus dipublikasikan!") });
      } else {
        go({ screen: 'caseDetail', caseId, toast: failedNote || tx("Perubahan tersimpan") });
      }
    } catch (error) {
      const details = error.details ? '\n' + error.details.map(d => `${d.field}: ${d.message}`).join('\n') : '';
      go({ toast: { message: (error.message || tx("Gagal menyimpan")) + details, type: 'error' } });
    } finally {
      setSaving(false);
    }
  };

  const previewData = {
    goal: { id:'g', name: info.name || 'Goal' },
    criteria: crits.map(c => ({ ...c, status: 'none' })),
    alternatives: isSingle ? [] : alts,
  };

  if (loadingCase) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-ink-50 dark:bg-ink-950">
        <p className="text-[13px] text-ink-500">{tx("Memuat kasus...")}</p>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-ink-50 dark:bg-ink-950">
      <Sidebar items={CREATOR_NAV} active="cases" onChange={(item) => {
        if (item === 'help') go({ screen: 'creator-tutorial' });
        else go({ screen: 'creator-dashboard', tab: item });
      }}/>
      <div className="flex-1 min-w-0 flex flex-col">
        <TopBar
          breadcrumbs={[tx('Kasus Saya'), isEdit ? tx('Edit Kasus') : tx('Kasus Baru')]}
          title={isEdit ? tx('Edit Kasus') : tx('Buat Kasus Baru')}
          subtitle=""
          theme={theme} onToggleTheme={onToggleTheme}
          actions={
            <Button variant="ghost" size="sm" icon="x" onClick={() => go({ screen: 'creator-dashboard' })}>{tx("Batal")}</Button>
          }
        />
        <main className="p-6 space-y-5 max-w-[1600px] flex-1">
          {errs.load && (
            <div className="rounded-lg border border-red-200/60 dark:border-red-900 bg-red-50/50 dark:bg-red-950/30 p-3">
              <p className="text-[12px] text-red-900/90 dark:text-red-200/90">{errs.load}</p>
            </div>
          )}
          <Card className="p-5"><Stepper steps={steps} current={step}/></Card>

          {/* Step content */}
          {step === 0 && (
            <Card className="p-6 anim-fade">
              <div className="grid grid-cols-1 xl:grid-cols-[1fr_380px] gap-8">
                <div className="space-y-6 max-w-2xl">
                  <div>
                    <h2 className="font-serif text-[28px] font-medium text-ink-900 dark:text-ink-50 mb-1">{tx("Informasi Kasus")}</h2>
                    <p className="text-[13px] text-ink-500 dark:text-ink-400">{tx("Definisikan nama, deskripsi, tujuan, dan metode analisis untuk kasus keputusan Anda.")}</p>
                  </div>

                  <div className="space-y-4">
                    <div>
                      <Input
                        label={tx("Nama Kasus")}
                        value={info.name}
                        state={validationStates.name}
                        error={errs.name}
                        helperText={validationStates.name === 'valid' ? tx("Nama kasus valid") : errs.name}
                        onChange={e => {
                          setInfo({...info, name:e.target.value});
                          validateField('name', e.target.value);
                        }}
                        placeholder={tx("Contoh: Pemilihan Platform E-Learning")}
                      />
                      <p className="text-[11px] text-ink-400 mt-1">{tx("Gunakan nama deskriptif yang jelas sehingga pakar mudah memahami konteks keputusan.")}</p>
                    </div>
                    <div>
                      <Input
                        as="textarea"
                        label={tx("Deskripsi Latar Belakang")}
                        value={info.description}
                        onChange={e=>setInfo({...info, description:e.target.value})}
                        placeholder={tx("Jelaskan konteks bisnis, tantangan, dan mengapa keputusan ini penting...")}
                      />
                      <p className="text-[11px] text-ink-400 mt-1">{tx("Deskripsi membantu pakar memahami konteks penuh sebelum memberikan penilaian.")}</p>
                    </div>
                    <div>
                      <Input
                        as="textarea"
                        label={tx("Tujuan Pengambilan Keputusan")}
                        value={info.objective}
                        onChange={e=>setInfo({...info, objective:e.target.value})}
                        placeholder={tx("Apa hasil akhir yang ingin dicapai dari analisis ini?")}
                      />
                      <p className="text-[11px] text-ink-400 mt-1">{tx("Tujuan yang jelas memastikan semua pihak selaras dengan hasil yang diharapkan.")}</p>
                    </div>
                  </div>

                  <div className="border-t border-ink-200 dark:border-ink-800 pt-6">
                    <span className="block text-[14px] font-semibold text-ink-900 dark:text-ink-50 mb-3.5">{tx("Pilih Metode Analisis")}</span>
                    <div className="space-y-2">
                      {methods.filter(m => m.is_selectable).map(m => ({ id: m.code, title: m.label || methodLabel(m.code), sub: tx(m.description || methodMeta(m.code).description) })).map(m => (
                        <label key={m.id} className={classNames(
                          'flex items-start gap-3.5 p-3.5 rounded-lg border-2 cursor-pointer transition',
                          normMethod(info.method) === m.id
                            ? 'border-brand-500 bg-brand-50/50 dark:bg-brand-950/30'
                            : 'border-ink-200 dark:border-ink-800 hover:border-ink-300 dark:hover:border-ink-700'
                        )}>
                          <input type="radio" className="sr-only" checked={normMethod(info.method)===m.id} onChange={()=>setInfo({...info, method:m.id})}/>
                          <div className={classNames(
                            'w-5 h-5 mt-0.5 rounded-full border-2 grid place-items-center shrink-0 transition',
                            normMethod(info.method)===m.id ? 'border-brand-600 bg-brand-600' : 'border-ink-300 dark:border-ink-600'
                          )}>
                            {normMethod(info.method)===m.id && <span className="w-1.5 h-1.5 rounded-full bg-white"/>}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="text-[13px] font-semibold text-ink-900 dark:text-ink-50">{m.title}</div>
                            <div className="text-[12px] text-ink-500 dark:text-ink-400 leading-relaxed mt-0.5">{m.sub}</div>
                          </div>
                        </label>
                      ))}
                    </div>
                  </div>

                  <div>
                    <Input
                      label={tx("Batas Waktu Pengisian Pakar")}
                      type="datetime-local"
                      value={info.deadline}
                      state={validationStates.deadline}
                      error={errs.deadline}
                      helperText={validationStates.deadline === 'valid' ? tx("Deadline valid") : errs.deadline}
                      onChange={e => {
                        setInfo({...info, deadline:e.target.value});
                        validateField('deadline', e.target.value);
                      }}
                    />
                    <p className="text-[11px] text-ink-400 mt-1">{tx("Pakar akan menerima undangan dan deadline ini akan ditampilkan di dashboard mereka dengan jam spesifik.")}</p>
                  </div>
                </div>

                {/* Right: helpful sidebar */}
                <div className="space-y-4 xl:sticky xl:top-20 self-start">
                  <div className="rounded-xl border border-brand-200/60 dark:border-brand-900 bg-gradient-to-br from-brand-50/70 to-brand-50/40 dark:from-brand-950/50 dark:to-brand-950/30 p-5">
                    <div className="flex items-center gap-2.5 mb-3">
                      <div className="w-9 h-9 grid place-items-center rounded-lg bg-brand-600/20 text-brand-600">
                        <Icon name="info" className="w-5 h-5"/>
                      </div>
                      <span className="text-[13px] font-semibold text-brand-900 dark:text-brand-100">{tx("Memilih Metode")}</span>
                    </div>
                    <div className="space-y-2 text-[12.5px] text-brand-900/85 dark:text-brand-100/85 leading-relaxed">
                      <p><b className="font-semibold">AHP</b> {tx("untuk keputusan dengan struktur hierarki yang jelas dan terpisah.")}</p>
                      <p><b className="font-semibold">ANP</b> {tx("saat ada saling ketergantungan (misalnya kriteria A mempengaruhi kriteria B).")}</p>
                      <p><b className="font-semibold">Fuzzy</b> {tx("ketika pakar kesulitan memberikan penilaian pasti dan perlu skala linguistik.")}</p>
                    </div>
                  </div>

<Card className="p-4 bg-amber-50/50 dark:bg-amber-950/30 border border-amber-200/60 dark:border-amber-900/40">
                    <div className="flex items-start gap-2 text-[12px]">
                      <Icon name="warn" className="w-4 h-4 text-amber-600 mt-0.5 shrink-0"/>
                      <div className="text-amber-900/80 dark:text-amber-100/80">
                        <b className="font-semibold block mb-1">{tx("Jangan lupa:")}</b>
                        <p>{isSingle ? `${tx('Minimal 3 dan maksimal')} ${maxEl} ${tx('elemen, plus relasi kontekstual.')}` : tx("Minimal 2 kriteria dan 2 alternatif diperlukan untuk analisis.")}</p>
                      </div>
                    </div>
                  </Card>
                </div>
              </div>
            </Card>
          )}

          {step === 1 && isSingle && (
            <ElementListForm
              items={crits} max={maxEl} relation={info.relation} errors={errs}
              onRelation={v => setInfo({ ...info, relation: v })}
              onAdd={addCrit} onRemove={removeCrit} onUpdate={updateCrit}
            />
          )}

          {step === 1 && !isSingle && (
            <div className="anim-fade space-y-6">
              <div>
                <h2 className="font-serif text-[28px] font-medium text-ink-900 dark:text-ink-50">{tx("Definisi Hierarki")}</h2>
                <p className="text-[13px] text-ink-500 dark:text-ink-400 mt-2">{tx("Susun struktur goal → kriteria → sub-kriteria → alternatif. Visualisasi di bawah akan diperbarui secara real-time.")}</p>
              </div>

              {/* Large interactive hierarchy preview */}
              <Card className="p-5 bg-gradient-to-br from-ink-50/50 to-white dark:from-ink-900/50 dark:to-ink-900">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-[12px] uppercase tracking-wider text-ink-500 font-semibold">{tx("Visualisasi Hierarki Real-time")}</span>
                  <Badge tone="brand">{methodLabel(info.method)}</Badge>
                </div>
                <HierarchyViewer mode="edit" data={previewData} dependencies={deps} height={480}/>
              </Card>

              {/* Configuration controls */}
              <Card className="p-6">
                <div className="space-y-6">
                  {/* GOAL */}
                  <div className="rounded-xl border border-brand-200/60 dark:border-brand-900 bg-brand-50/40 dark:bg-brand-950/20 p-3.5">
                    <div className="flex items-center gap-2 mb-1">
                      <Badge tone="brand" icon="target">GOAL</Badge>
                      <span className="text-[11px] text-ink-500">{tx("Otomatis dari nama kasus")}</span>
                    </div>
                    <div className="font-serif text-[20px] text-ink-900 dark:text-ink-50">{info.name || '—'}</div>
                  </div>

                  {/* CRITERIA */}
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2">
                        <Badge tone="sky" icon="layers">{tx("KRITERIA")}</Badge>
                        <span className="text-[12px] text-ink-500">{crits.length} item</span>
                        {errs.crits && <span className="text-[12px] text-rose-600">· {errs.crits}</span>}
                      </div>
                      <Button variant="secondary" size="sm" icon="plus" onClick={addCrit}>{tx("Tambah Kriteria")}</Button>
                    </div>
                    <div className="space-y-2">
                      {crits.map((c, i) => (
                        <div key={c.id} className="rounded-lg border border-ink-200 dark:border-ink-800 bg-white dark:bg-ink-900">
                          <div className="flex items-center gap-2 p-3">
                            <span className="w-6 h-6 grid place-items-center rounded-md bg-sky-100 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300 text-[11px] font-mono">{i+1}</span>
                            <input value={c.name} onChange={e=>updateCrit(c.id, {name:e.target.value})}
                              className="flex-1 bg-transparent font-semibold text-[14px] text-ink-900 dark:text-ink-50 focus:outline-none focus:ring-2 focus:ring-brand-500/30 rounded px-1.5 -mx-1.5 py-0.5"/>
                            <input value={c.desc} placeholder={tx("Deskripsi singkat...")} onChange={e=>updateCrit(c.id, {desc:e.target.value})}
                              className="flex-1 bg-transparent text-[12px] text-ink-500 focus:outline-none focus:ring-2 focus:ring-brand-500/30 rounded px-1.5 py-0.5"/>
                            <button onClick={() => addSub(c.id)} className="text-[11px] text-brand-600 hover:underline whitespace-nowrap">{tx("+ sub")}</button>
                            <button onClick={() => removeCrit(c.id)} className="w-7 h-7 grid place-items-center rounded-md hover:bg-rose-50 dark:hover:bg-rose-950/30 text-rose-500"><Icon name="trash" className="w-4 h-4"/></button>
                          </div>
                          {c.subs.length > 0 && (
                            <div className="border-t border-ink-100 dark:border-ink-800 bg-ink-50/50 dark:bg-ink-950/30 px-10 py-2 space-y-1">
                              {c.subs.map(s => (
                                <div key={s.id} className="flex items-center gap-2 group">
                                  <Icon name="branch" className="w-3.5 h-3.5 text-ink-400"/>
                                  <input value={s.name} onChange={e=>updateSub(c.id, s.id, e.target.value)}
                                    className="flex-1 bg-transparent text-[12.5px] text-ink-700 dark:text-ink-200 focus:outline-none focus:ring-2 focus:ring-brand-500/30 rounded px-1.5 py-0.5"/>
                                  <button onClick={() => removeSub(c.id, s.id)} className="opacity-0 group-hover:opacity-100 w-6 h-6 grid place-items-center rounded text-ink-400 hover:text-rose-500"><Icon name="x" className="w-3 h-3"/></button>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* ALTERNATIVES */}
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2">
                        <Badge tone="green" icon="grid">{tx("ALTERNATIF")}</Badge>
                        <span className="text-[12px] text-ink-500">{alts.length} item</span>
                        {errs.alts && <span className="text-[12px] text-rose-600">· {errs.alts}</span>}
                      </div>
                      <Button variant="secondary" size="sm" icon="plus" onClick={addAlt}>{tx("Tambah Alternatif")}</Button>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                      {alts.map((a, i) => (
                        <div key={a.id} className="flex items-center gap-2 rounded-lg border border-ink-200 dark:border-ink-800 bg-white dark:bg-ink-900 p-2.5">
                          <span className="w-6 h-6 grid place-items-center rounded-md bg-emerald-100 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 text-[11px] font-mono">{String.fromCharCode(65+i)}</span>
                          <input value={a.name} onChange={e=>updateAlt(a.id, e.target.value)}
                            className="flex-1 bg-transparent font-medium text-[13px] text-ink-900 dark:text-ink-50 focus:outline-none focus:ring-2 focus:ring-brand-500/30 rounded px-1.5 py-0.5"/>
                          <button onClick={()=>removeAlt(a.id)} className="w-7 h-7 grid place-items-center rounded-md hover:bg-rose-50 dark:hover:bg-rose-950/30 text-rose-500"><Icon name="trash" className="w-4 h-4"/></button>
                        </div>
                      ))}
                    </div>
                  </div>

                  {isANP && (
                    <div className="rounded-xl border border-violet-200 dark:border-violet-900 bg-violet-50/40 dark:bg-violet-950/20 p-4 flex items-center justify-between">
                      <div>
                        <div className="text-[13px] font-semibold text-violet-800 dark:text-violet-200">{tx("Mode ANP terdeteksi")}</div>
                        <div className="text-[12px] text-violet-700/80 dark:text-violet-300/80">{tx("Definisikan dependensi antar kriteria untuk membentuk jaringan.")}</div>
                      </div>
                      <Button variant="outline" icon="branch" onClick={() => setShowDepModal(true)}>{tx("Definisikan Dependensi")} {deps.length > 0 && <Badge tone="violet" className="ml-1">{deps.length}</Badge>}</Button>
                    </div>
                  )}
                </div>

                {/* Real-time preview */}
                <div className="space-y-3 xl:sticky xl:top-20 self-start">
                  <div className="flex items-center justify-between">
                    <span className="text-[12px] uppercase tracking-wider text-ink-500 font-semibold">{tx("Preview Hierarki")}</span>
                    <Badge tone="brand">{methodLabel(info.method)}</Badge>
                  </div>
                  <HierarchyViewer mode="edit" data={previewData} dependencies={deps} height={380}/>
                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div className="rounded-lg border border-ink-200 dark:border-ink-800 p-2.5">
                      <div className="text-[11px] text-ink-500">{tx("Kriteria")}</div>
                      <div className="font-serif text-[20px] text-ink-900 dark:text-ink-50">{crits.length}</div>
                    </div>
                    <div className="rounded-lg border border-ink-200 dark:border-ink-800 p-2.5">
                      <div className="text-[11px] text-ink-500">{tx("Sub-Krit")}</div>
                      <div className="font-serif text-[20px] text-ink-900 dark:text-ink-50">{crits.reduce((a,c)=>a+c.subs.length,0)}</div>
                    </div>
                    <div className="rounded-lg border border-ink-200 dark:border-ink-800 p-2.5">
                      <div className="text-[11px] text-ink-500">{tx("Alternatif")}</div>
                      <div className="font-serif text-[20px] text-ink-900 dark:text-ink-50">{alts.length}</div>
                    </div>
                  </div>
                </div>
              </Card>
            </div>
          )}

          {step === 2 && (
            <Card className="p-6 anim-fade space-y-6">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-ink-200/70 dark:border-white/[0.07]">
                <div>
                  <h2 className="font-serif text-[26px] font-medium text-ink-900 dark:text-ink-50">
                    {entryMode === "manual" ? tx("Input Penilaian Manual oleh Pembuat Kasus") : tx("Undang Pakar")}
                  </h2>
                  <p className="text-[13px] text-ink-500 dark:text-ink-400 mt-1">
                    {entryMode === "manual"
                      ? tx("Masukkan nama pakar dan isi penilaian langsung (atau impor CSV) sambil melihat pembaruan skor & CR secara real-time.")
                      : tx("Tambahkan email pakar yang akan menerima undangan untuk melakukan penilaian berpasangan. Anda dapat mengatur bobot agregasi untuk setiap pakar jika diperlukan.")}
                  </p>
                </div>
                <div className="inline-flex p-1 rounded-xl bg-ink-100 dark:bg-white/[0.06] border border-ink-200/70 dark:border-white/[0.08] shrink-0 self-start">
                  <button
                    type="button"
                    data-testid="wizard-mode-invite"
                    onClick={() => setEntryMode("invite")}
                    className={classNames(
                      "px-3.5 h-8 rounded-lg text-[12.5px] font-semibold transition-[background-color,color] duration-150",
                      entryMode === "invite"
                        ? "bg-white dark:bg-[#1C2130] text-ink-900 dark:text-white shadow-xs"
                        : "text-ink-500 hover:text-ink-800 dark:hover:text-ink-200"
                    )}
                  >{tx("Undang Pakar")}</button>
                  <button
                    type="button"
                    data-testid="wizard-mode-manual"
                    onClick={() => setEntryMode("manual")}
                    className={classNames(
                      "px-3.5 h-8 rounded-lg text-[12.5px] font-semibold transition-[background-color,color] duration-150",
                      entryMode === "manual"
                        ? "bg-white dark:bg-[#1C2130] text-ink-900 dark:text-white shadow-xs"
                        : "text-ink-500 hover:text-ink-800 dark:hover:text-ink-200"
                    )}
                  >{tx("Input Manual")}</button>
                </div>
              </div>

              {entryMode === "manual" ? (
                <WizardDirectEntry
                  draftCase={draftCaseForManual}
                  experts={experts}
                  setExperts={setExperts}
                  manualJudgments={manualJudgments}
                  setManualJudgments={setManualJudgments}
                  weighting={weighting}
                  setWeighting={setWeighting}
                />
              ) : (<>

              {!showAddExpertForm ? (
                <div className="rounded-lg border border-ink-200 dark:border-ink-800 p-3.5 relative">
                  <span className="block text-[13px] font-medium text-ink-700 dark:text-ink-200 mb-1.5">{tx("Pilih Pakar dari Direktori")}</span>
                  <div className="relative">
                    <input
                      value={newExpertSearch}
                      onChange={e => { setNewExpertSearch(e.target.value); setShowExpertList(true); }}
                      onFocus={() => setShowExpertList(true)}
                      placeholder={tx("Ketik nama atau email pakar…")}
                      className="w-full bg-white dark:bg-ink-900 border border-ink-200 dark:border-ink-700 rounded-lg px-3 py-2.5 text-[13px] focus:outline-none focus:ring-2 focus:ring-brand-500/30"/>

                    {/* Dropdown list */}
                    {showExpertList && (filteredExperts.length > 0 || newExpertSearch.trim()) && (
                      <div className="absolute top-full left-0 right-0 mt-1 bg-white dark:bg-ink-900 border border-ink-200 dark:border-ink-700 rounded-lg shadow-lg z-10 max-h-64 overflow-y-auto">
                        {filteredExperts.length > 0 ? (
                          filteredExperts.map(e => (
                            <button key={e.id} onClick={() => addExpertFromList(e)} className="w-full text-left px-3 py-3 hover:bg-ink-50 dark:hover:bg-ink-800 border-b border-ink-100 dark:border-ink-800 last:border-0 transition">
                              <div className="flex items-center gap-3">
                                <Avatar name={e.name} color={e.avatarColor} size={32}/>
                                <div className="flex-1 min-w-0">
                                  <div className="text-[13px] font-medium text-ink-900 dark:text-ink-50">{e.name}</div>
                                  <div className="text-[11px] text-ink-500">{e.role} · {e.institution}</div>
                                  <div className="text-[10px] text-ink-400">{e.email}</div>
                                </div>
                              </div>
                            </button>
                          ))
                        ) : (
                          <div className="px-3 py-3 text-[12px] text-ink-500">{tx("Pakar tidak ditemukan")}</div>
                        )}
                      </div>
                    )}
                  </div>
                  <div className="flex items-center justify-between mt-3">
                    <label className="inline-flex items-center gap-2 text-[12.5px] text-ink-700 dark:text-ink-200 cursor-pointer">
                      <input type="checkbox" className="accent-brand-600" checked={weighting} onChange={e=>setWeighting(e.target.checked)}/>
                     {tx("Tentukan bobot agregasi per pakar")}
                    </label>
                    <Button size="sm" variant="secondary" icon="plus" onClick={() => setShowAddExpertForm(true)}>{tx("Pakar Baru")}</Button>
                  </div>
                </div>
              ) : (
                <div className="rounded-lg border border-brand-200 dark:border-brand-900 bg-brand-50/30 dark:bg-brand-950/20 p-4 space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="block text-[13px] font-medium text-brand-900 dark:text-brand-100">{tx("Tambah Pakar Baru")}</span>
                    <button onClick={() => setShowAddExpertForm(false)} className="text-brand-600 dark:text-brand-300 hover:text-brand-700">✕</button>
                  </div>
                  <Input
                    label={tx("Nama Lengkap")}
                    icon="user"
                    placeholder={tx('Dr. Budi Hartono')}
                    value={newExpertForm.name}
                    onChange={e => setNewExpertForm({...newExpertForm, name: e.target.value})}
                  />
                  <Input
                    label="Email"
                    icon="mail"
                    type="email"
                    placeholder={tx("pakar@institusi.ac.id")}
                    value={newExpertForm.email}
                    onChange={e => setNewExpertForm({...newExpertForm, email: e.target.value})}
                  />
                  <Input
                    label={tx("Keahlian")}
                    icon="sparkle"
                    placeholder={tx("Akademisi SI, Praktisi, dll")}
                    value={newExpertForm.role}
                    onChange={e => setNewExpertForm({...newExpertForm, role: e.target.value})}
                  />
                  <Input
                    label={tx("Institusi")}
                    icon="building"
                    placeholder={tx("Universitas, PT, Lembaga, dll")}
                    value={newExpertForm.institution}
                    onChange={e => setNewExpertForm({...newExpertForm, institution: e.target.value})}
                  />
                  <div className="flex items-center justify-end gap-2">
                    <Button variant="ghost" size="sm" onClick={() => setShowAddExpertForm(false)}>{tx("Batal")}</Button>
                    <Button size="sm" icon="plus" onClick={addNewExpert}>{tx("Tambah Pakar")}</Button>
                  </div>
                </div>
              )}

              <div className="rounded-lg border border-ink-200 dark:border-ink-800 overflow-hidden">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-ink-50/60 dark:bg-ink-950/30 text-[11.5px] uppercase tracking-wider text-ink-500">
                      <th className="text-left font-semibold px-4 py-2.5">{tx("Pakar")}</th>
                      <th className="text-left font-semibold px-4 py-2.5">{tx("Status")}</th>
                      {weighting && <th className="text-left font-semibold px-4 py-2.5">{tx("Bobot")}</th>}
                      <th className="text-left font-semibold px-4 py-2.5">{tx("Diundang")}</th>
                      <th className="px-4 py-2.5"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {experts.map(x => (
                      <tr key={x.email} className="border-t border-ink-100 dark:border-ink-800">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2.5">
                            <Avatar name={x.name} color="#6366f1" size={28}/>
                            <div>
                              <div className="text-[13px] font-medium text-ink-900 dark:text-ink-50">{x.name}</div>
                              {x.role && <div className="text-[11px] text-ink-600 dark:text-ink-300">{x.role}</div>}
                              {x.institution && <div className="text-[11px] text-ink-500 dark:text-ink-400">{x.institution}</div>}
                              <div className="text-[11px] text-ink-500 dark:text-ink-400">{x.email}</div>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3"><StatusBadge status={x.status}/></td>
                        {weighting && (
                          <td className="px-3 py-2">
                            <div className="flex items-center gap-2">
                              <input type="range" min="0.5" max="2" step="0.1" value={x.weight}
                                onChange={e => setExperts(experts.map(y => y.email===x.email ? {...y, weight: +e.target.value} : y))}
                                className="w-32"/>
                              <span className="font-mono text-[12px] tabular-nums text-ink-700 dark:text-ink-200">{x.weight.toFixed(1)}×</span>
                            </div>
                          </td>
                        )}
                        <td className="px-4 py-3 text-[12px] text-ink-500">{tx("baru saja")}</td>
                        <td className="px-4 py-3 text-right">
                          <button onClick={() => removeExpert(x.email)} className="text-ink-400 hover:text-rose-500"><Icon name="trash"/></button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              </>)}
            </Card>
          )}

          {step === 3 && (
            <Card className="p-6 anim-fade">
              <div className="grid grid-cols-1 xl:grid-cols-[1fr_460px] gap-8">
                <div className="space-y-6">
                  <div>
                    <h2 className="font-serif text-[28px] font-medium text-ink-900 dark:text-ink-50">{tx("Review & Publikasi")}</h2>
                    <p className="text-[13px] text-ink-500 dark:text-ink-400 mt-2">
  {entryMode === "manual"
    ? tx("Klik Publikasikan Kasus di bawah untuk menyimpan penilaian manual Anda dan langsung membuka halaman Hasil & Ekspor (Excel Multi-Sheet, Supermatrix/Limit Supermatrix, Diagram Hierarki HD, dan Analisis Sensitivitas).")
    : tx("Periksa kembali semua konfigurasi. Setelah publikasi, kasus akan dikirimkan ke semua pakar yang diundang.")}
</p>
                  </div>

                  <div>
                    <h3 className="text-[13px] font-semibold text-ink-900 dark:text-ink-50 uppercase tracking-wider mb-3">{tx("Ringkasan Konfigurasi")}</h3>
                    <div className="grid grid-cols-2 gap-3">
                      {[
                        { l:tx("Nama Kasus"),     v:info.name, icon:'file' },
                        { l:tx("Metode"),         v:info.method, badge:true, icon:'sparkle' },
                        { l:tx("Deadline"),       v:info.deadline, icon:'home' },
                        { l:tx("Total Pakar"),    v:experts.length + ' ' + tx('pakar'), icon:'users' },
                        { l:isSingle ? tx('Elemen') : tx("Kriteria"), v:crits.length, icon:'layers' },
                        isSingle ? { l:tx('Relasi'), v:info.relation, icon:'branch' } : { l:tx("Alternatif"), v:alts.length, icon:'grid' },
                      ].map(r => (
                        <div key={r.l} className="rounded-lg border border-ink-200 dark:border-ink-800 bg-white dark:bg-ink-900 p-3.5">
                          <div className="flex items-center gap-2 mb-2">
                            <Icon name={r.icon} className="w-4 h-4 text-ink-400"/>
                            <span className="text-[10.5px] uppercase tracking-wider text-ink-500 font-semibold">{r.l}</span>
                          </div>
                          <div className="text-[15px] font-semibold text-ink-900 dark:text-ink-50">
                            {r.badge ? <MethodBadge method={r.v}/> : r.v}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div>
                    <h3 className="text-[13px] font-semibold text-ink-900 dark:text-ink-50 uppercase tracking-wider mb-3">{isSingle ? tx("Daftar Elemen") : tx("Daftar Kriteria & Sub-Kriteria")}</h3>
                    <Card className="p-4 divide-y divide-ink-200 dark:divide-ink-800">
                      {crits.map((c, ci) => (
                        <div key={c.id} className={ci > 0 ? 'pt-4' : ''}>
                          <div className="flex items-start gap-2 mb-2">
                            <span className="inline-flex items-center justify-center w-6 h-6 rounded-md bg-sky-100 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300 text-[11px] font-semibold shrink-0">{ci + 1}</span>
                            <div className="flex-1 min-w-0">
                              <div className="font-semibold text-[13px] text-ink-900 dark:text-ink-50">{c.name}</div>
                              {c.desc && <div className="text-[12px] text-ink-500 dark:text-ink-400">{c.desc}</div>}
                            </div>
                          </div>
                          {c.subs.length > 0 && (
                            <div className="pl-8 space-y-1.5">
                              {c.subs.map(s => (
                                <div key={s.id} className="flex items-center gap-2 text-[12px] text-ink-600 dark:text-ink-300">
                                  <Icon name="branch" className="w-3 h-3 text-ink-400"/>
                                  <span>{s.name}</span>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      ))}
                    </Card>
                  </div>

                  <div>
                    <h3 className="text-[13px] font-semibold text-ink-900 dark:text-ink-50 uppercase tracking-wider mb-3">{tx("Daftar Pakar yang Diundang")}</h3>
                    <Card className="p-0 divide-y divide-ink-200 dark:divide-ink-800 overflow-hidden">
                      {experts.map((x, xi) => (
                        <div key={x.email} className="flex items-center gap-3 p-3.5 hover:bg-ink-50/50 dark:hover:bg-ink-900/50">
                          <Avatar name={x.name} color="#6366f1" size={32}/>
                          <div className="flex-1 min-w-0">
                            <div className="text-[13px] font-semibold text-ink-900 dark:text-ink-50">{x.name}</div>
                            <div className="text-[11.5px] text-ink-500">{x.email}</div>
                          </div>
                          {weighting && (
                            <div className="text-right">
                              <div className="text-[12px] font-mono font-semibold text-brand-600">{x.weight.toFixed(1)}×</div>
                              <div className="text-[10px] text-ink-400">{tx("bobot")}</div>
                            </div>
                          )}
                        </div>
                      ))}
                    </Card>
                  </div>

                  <div className="rounded-xl border border-emerald-200 dark:border-emerald-900 bg-gradient-to-br from-emerald-50/60 to-emerald-50/30 dark:from-emerald-950/30 dark:to-emerald-950/20 p-4 flex items-start gap-3">
                    <Icon name="check" className="w-5 h-5 text-emerald-600 mt-0.5 shrink-0"/>
                    <div className="text-[13px] text-emerald-900/90 dark:text-emerald-200/90 leading-relaxed">
                      <b className="font-semibold">{tx("Siap untuk dipublikasikan.")}</b> {tx("Undangan akan dikirim ke")} {experts.length} {tx("pakar dengan deadline")} {info.deadline}{tx(". Anda dapat memantau progress mereka di Dashboard dan melihat hasil agregasi secara real-time.")}
                    </div>
                  </div>
                </div>
                <div className="xl:sticky xl:top-20 self-start">
                  <div className="text-[11px] uppercase tracking-wider text-ink-500 font-semibold mb-3">{tx("Preview Struktur Final")}</div>
                  <HierarchyViewer mode="view" data={previewData} dependencies={deps} height={420}/>
                  <div className="mt-3 p-3 rounded-lg bg-ink-50/60 dark:bg-ink-950/40 border border-ink-200 dark:border-ink-800">
                    <div className="text-[11px] text-ink-500 space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span>{tx("Level:")}</span>
                        <span className="font-semibold text-ink-700 dark:text-ink-200">{isSingle ? methodLabel(info.method) : deps.length > 0 ? 'ANP' : 'AHP'}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span>{tx("Kompleksitas:")}</span>
                        <span className="font-semibold text-ink-700 dark:text-ink-200">{isSingle ? `${crits.length} × ${crits.length}` : `${crits.length} × ${alts.length}`}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span>{tx("Kolaborator:")}</span>
                        <span className="font-semibold text-ink-700 dark:text-ink-200">{experts.length}</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </Card>
          )}

          {/* Wizard footer */}
          <div className="flex items-center justify-between sticky bottom-0 bg-gradient-to-r from-ink-50/95 to-ink-50/90 dark:from-ink-950/95 dark:to-ink-950/90 backdrop-blur border-t border-ink-200 dark:border-ink-800 py-4 px-6">
            <Button variant="ghost" icon="chevronL" onClick={prev} disabled={step===0}>{tx("Sebelumnya")}</Button>
            <div className="flex items-center gap-3">
              {step === steps.length - 1 ? (
                isEdit ? (
                  <>
                    <Button variant="secondary" size="sm" icon="save" disabled={saving} onClick={() => saveChanges(false)}>
                      {saving ? tx('Menyimpan...') : tx('Simpan Perubahan')}
                    </Button>
                    {caseStatus === 'draft' && (
                      <Button size="sm" icon="send" disabled={saving} onClick={() => setShowPublishConfirm(true)}>
                       {tx("Simpan & Publikasikan")}
                      </Button>
                    )}
                  </>
                ) : (
                  <>
                    <Button variant="secondary" size="sm" icon="save" disabled={saving} onClick={saveDraft}>
                      {saving ? tx('Menyimpan...') : tx('Simpan Draft')}
                    </Button>
                    <Button size="sm" icon="send" onClick={() => setShowPublishConfirm(true)} className="relative" data-testid="btn-wizard-publish">
                     {entryMode === 'manual' ? (window.__DECIDEAI_LANG__ === 'id' ? 'Publikasikan' : 'Publish') : <>{tx("Publikasikan ke")} {experts.length} {tx("Pakar")}</>}
                    </Button>
                  </>
                )
              ) : (
                <>
                  <span className="text-[12px] text-ink-500">{tx("Langkah")} {step + 1} {tx('dari')} {steps.length}</span>
                  <Button iconRight="chevronR" onClick={next}>{tx("Lanjut")}</Button>
                </>
              )}
            </div>
          </div>
        </main>
      </div>

      {/* ANP dependencies modal */}
      <Modal open={showDepModal} onClose={() => setShowDepModal(false)} size="lg"
        title={tx("Definisikan Dependensi Antar Kriteria")}
        footer={<>
          <Button variant="ghost" onClick={() => setShowDepModal(false)}>{tx("Tutup")}</Button>
          <Button onClick={() => setShowDepModal(false)} icon="check">{tx("Simpan (")}{deps.length})</Button>
        </>}>
        <p className="text-[13px] text-ink-500 dark:text-ink-400 mb-3">{tx("Klik sel matriks untuk men-toggle dependensi")} <i>{tx("baris ➝ kolom")}</i>{tx(". Diagonal tidak diizinkan.")}</p>
        <table className="w-full text-sm">
          <thead>
            <tr>
              <th className="p-2"></th>
              {crits.map(c => <th key={c.id} className="p-2 text-[11px] font-semibold text-ink-500">{c.name}</th>)}
            </tr>
          </thead>
          <tbody>
            {crits.map(r => (
              <tr key={r.id}>
                <th className="p-2 text-[12px] font-semibold text-ink-700 dark:text-ink-200 text-left">{r.name}</th>
                {crits.map(c => {
                  if (r.id === c.id) return <td key={c.id} className="p-2 text-center text-ink-300">—</td>;
                  const has = deps.some(d => d.from === r.id && d.to === c.id);
                  return (
                    <td key={c.id} className="p-2 text-center">
                      <button onClick={() => {
                        setDeps(has ? deps.filter(d => !(d.from===r.id && d.to===c.id)) : [...deps, {from:r.id, to:c.id}]);
                      }} className={classNames(
                        'w-9 h-9 rounded-md grid place-items-center transition',
                        has ? 'bg-violet-600 text-white' : 'bg-ink-100 dark:bg-ink-800 text-ink-400 hover:bg-violet-100 dark:hover:bg-violet-950'
                      )}>{has ? <Icon name="check" className="w-4 h-4"/> : <Icon name="plus" className="w-3 h-3"/>}</button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </Modal>

      {/* Publish confirmation modal */}
      <Modal open={showPublishConfirm} onClose={() => setShowPublishConfirm(false)} size="md"
        title={entryMode === 'manual' ? (window.__DECIDEAI_LANG__ === 'id' ? 'Publikasikan Kasus?' : 'Publish Case?') : tx("Publikasikan Kasus ke Pakar?")}
        footer={<>
          <Button variant="ghost" onClick={() => setShowPublishConfirm(false)}>{tx("Batal")}</Button>
          <Button icon="send" onClick={async () => {
            try {
              setShowPublishConfirm(false);

              // Edit mode on a draft: persist changes first, then publish
              if (isEdit) {
                await saveChanges(true);
                return;
              }

              // Save experts to directory first (if not already exist)
              for (const expert of experts) {
                try {
                  const result = await window.expertsService.createExpert({
                    name: expert.name,
                    email: expert.email,
                    role: expert.role,
                    institution: expert.institution,
                  });
                  console.log('Expert created/found:', expert.email, result);
                } catch (err) {
                  console.error('Error creating expert:', expert.email, err);
                  // Don't fail - expert might already exist
                }
              }

              // Prepare case data for saving
              const casePayload = buildPayload();

              // Save to backend (POST /cases/publish returns { data, invited, failed })
              const response = await window.casesService.publishCase(casePayload);
              const caseId = response.data?.id;

              // If Creator entered manual judgments in Step 3, persist them via facilitator endpoint
              let manualSavedCount = 0;
              let manualSaveError = null;
              if (caseId && entryMode === "manual" && Object.keys(manualJudgments).length > 0 && window.casesService?.saveFacilitatorJudgments) {
                try {
                  const detailRes = await window.casesService.getCaseById(caseId);
                  const savedCase = detailRes?.data || response.data;
                  const savedLevels = window.buildCaseLevels ? window.buildCaseLevels(savedCase) : [];
                  const draftLevels = window.buildCaseLevels ? window.buildCaseLevels(draftCaseForManual) : [];
                  const savedExperts = savedCase?.experts || [];
                  for (const se of savedExperts) {
                    const emailKey = (se.email || se.users?.email || "").toLowerCase();
                    const entry = manualJudgments[emailKey] || Object.entries(manualJudgments).find(([k]) => k.toLowerCase() === emailKey)?.[1];
                    if (!entry) continue;
                    const expertId = se.expert_id || se.id;
                    if (!expertId) continue;
                    const judgmentsByLevel = savedLevels.map((slv, idx) => {
                      const dlv = draftLevels.find(d => d.levelId === slv.levelId || d.label === slv.label) || draftLevels[idx] || slv;
                      if (slv.isIsm) {
                        return { levelId: slv.levelId, matrix: entry.ismMap || {}, matrixOrder: slv.items.map(x => x.id) };
                      }
                      const mat = entry.matrices?.[dlv.levelId] || Array.from({ length: slv.items.length }, () => Array(slv.items.length).fill(1));
                      return { levelId: slv.levelId, matrix: mat, matrixOrder: null };
                    });
                    await window.casesService.saveFacilitatorJudgments(caseId, expertId, {
                      judgmentsByLevel,
                      collectionMethod: entry.collectionMethod || "interview",
                      notes: entry.notes || "",
                      submit: true,
                    });
                    manualSavedCount++;
                  }
                } catch (facErr) {
                  console.error("Failed saving manual wizard judgments:", facErr);
                  manualSaveError = facErr?.message || String(facErr);
                }
              }
              const invited = response.invited || response.data?.invited || [];
              const failed = response.failed || response.data?.failed || [];

              let toastObj = entryMode === "manual"
                ? (manualSaveError
                    ? { message: `Kasus tersimpan, tetapi gagal menyimpan penilaian manual: ${manualSaveError}`, type: "error" }
                    : { message: `${tx("Kasus & penilaian manual")} (${manualSavedCount} ${tx("pakar")}) ${tx("berhasil disimpan!")}`, type: "success" })
                : {
                    message: `${tx('Kasus berhasil dipublikasikan ke')} ${invited.length} ${tx('pakar!')}`,
                    type: 'success',
                  };
              if (failed.length > 0) {
                toastObj = {
                  message: `${tx('Kasus dipublikasikan, tetapi undangan gagal untuk:')} ${failed.join(', ')}`,
                  type: 'error',
                };
              }

              if (caseId) {
                go({ screen: 'results', caseId: caseId, toast: toastObj });
              } else {
                // Fallback if caseId is somehow not returned
                go({ screen: 'creator-dashboard', toast: toastObj });
              }
            } catch (error) {
              const msg = error.message || tx("Gagal menyimpan kasus");
              const details = error.details ? tx('\n\nDetail: ') + error.details.map(d => `${d.field}: ${d.message}`).join('\n') : '';
              alert(tx('Error publikasi: ') + msg + details);
              setShowPublishConfirm(true);
            }
          }}>{tx("Publikasikan Sekarang")}</Button>
        </>}>
        <div className="space-y-4">
          <div className="rounded-lg border border-blue-200/60 dark:border-blue-900 bg-blue-50/50 dark:bg-blue-950/30 p-4">
            <p className="text-[13px] text-blue-900/90 dark:text-blue-200/90 leading-relaxed">
             {entryMode === 'manual' ? (
               window.__DECIDEAI_LANG__ === 'id'
                 ? <>Kasus <b>"{info.name}"</b> beserta penilaian manual dari <b>{experts.length} pakar</b> akan disimpan dan langsung menampilkan hasil agregasi.</>
                 : <>Case <b>"{info.name}"</b> along with manual judgments from <b>{experts.length} expert(s)</b> will be saved and immediately display the aggregated results.</>
             ) : (
               <>{tx("Kasus")} <b>"{info.name}"</b> {tx("akan dipublikasikan dan undangan akan dikirim ke")} <b>{experts.length} {tx('pakar')}</b> {tx("dengan deadline")} <b>{info.deadline}</b>.</>
             )}
            </p>
          </div>
          <div className="space-y-3">
            <div className="text-[12px] font-semibold text-ink-700 dark:text-ink-200 uppercase tracking-wider">{tx("Ringkasan Publikasi:")}</div>
            <div className="grid grid-cols-2 gap-3">
              <div className="flex items-center gap-2 text-[12.5px] text-ink-600 dark:text-ink-300">
                <Icon name="layers" className="w-4 h-4 text-sky-600"/>
                <span>{crits.length} {isSingle ? tx('elemen') : tx('kriteria')}</span>
              </div>
              <div className="flex items-center gap-2 text-[12.5px] text-ink-600 dark:text-ink-300">
                <Icon name="grid" className="w-4 h-4 text-emerald-600"/>
                <span>{isSingle ? info.relation : `${alts.length} ${tx('alternatif')}`}</span>
              </div>
              <div className="flex items-center gap-2 text-[12.5px] text-ink-600 dark:text-ink-300">
                <Icon name="users" className="w-4 h-4 text-brand-600"/>
                <span>{experts.length} {tx('pakar')}</span>
              </div>
              <div className="flex items-center gap-2 text-[12.5px] text-ink-600 dark:text-ink-300">
                <Icon name="sparkle" className="w-4 h-4 text-violet-600"/>
                <span>{methodLabel(info.method)}</span>
              </div>
            </div>
          </div>
          <div className="rounded-lg bg-amber-50/60 dark:bg-amber-950/30 border border-amber-200/60 dark:border-amber-900 p-3 flex items-start gap-2 text-[12px] text-amber-900/80 dark:text-amber-100/80">
            <Icon name="info" className="w-4 h-4 mt-0.5 shrink-0"/>
            <span>{tx("Setelah publikasi, Anda dapat memantau status pakar dan melihat hasil agregasi di halaman Hasil & Agregasi.")}</span>
          </div>
        </div>
      </Modal>
    </div>
  );
}

// =====================================================
// Case Detail View
// =====================================================
function CaseDetail({ go, theme, onToggleTheme, onSwitchRole, user, caseId }) {
  const { lang } = useLanguage(); // subscribe so tx() copy re-renders on language change
  const [caseData, setCaseData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [facilitatorExpert, setFacilitatorExpert] = useState(null);
  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    const fetchCase = async () => {
      try {
        setLoading(true);
        const response = await window.casesService.getCaseById(caseId);
        const data = response.data || null;
        setCaseData(data);
      } catch (error) {
        console.error('Failed to fetch case:', error);
      } finally {
        setLoading(false);
      }
    };
    if (caseId) fetchCase();
  }, [caseId, reloadTick]);

  // Deadline warning status
  const deadlineStatus = caseData ? getDeadlineStatus(caseData.deadline) : null;

  return (
    <div className={`min-h-screen transition-colors ${theme === 'dark' ? 'dark bg-ink-950' : 'bg-ink-50'}`}>
      <div className="max-w-6xl mx-auto p-6">
        {/* Deadline Alert Banner */}
        {deadlineStatus && (deadlineStatus.isDue || deadlineStatus.isOverdue) && (
          <div className={classNames(
            'mb-4 p-4 rounded-lg border flex items-start gap-3 anim-fade',
            deadlineStatus.isOverdue
              ? 'bg-rose-50 dark:bg-rose-950/30 border-rose-300 dark:border-rose-900'
              : 'bg-amber-50 dark:bg-amber-950/30 border-amber-300 dark:border-amber-900'
          )}>
            <Icon name={deadlineStatus.isOverdue ? 'warn' : 'clock'} className={classNames(
              'w-5 h-5 shrink-0 mt-0.5',
              deadlineStatus.isOverdue ? 'text-rose-600 dark:text-rose-400' : 'text-amber-600 dark:text-amber-400'
            )}/>
            <div className="flex-1 min-w-0">
              <div className={classNames(
                'font-semibold text-[14px]',
                deadlineStatus.isOverdue ? 'text-rose-900 dark:text-rose-200' : 'text-amber-900 dark:text-amber-200'
              )}>
                {deadlineStatus.isOverdue ? tx("⚠️ Deadline Sudah Lewat") : '⏰ Deadline Mendekati'}
              </div>
              <div className={classNames(
                'text-[13px] mt-1',
                deadlineStatus.isOverdue ? 'text-rose-800 dark:text-rose-300' : 'text-amber-800 dark:text-amber-300'
              )}>
                {deadlineStatus.isOverdue
                  ? `${tx('Deadline')} ${Math.abs(deadlineStatus.hoursLeft)} ${tx('jam lalu. Secepatnya selesaikan penilaian pakar.')}`
                  : `${deadlineStatus.hoursLeft} ${tx('jam tersisa. Pastikan semua pakar telah menyelesaikan penilaian.')}`}
              </div>
            </div>
          </div>
        )}

        <button
          onClick={() => go({ screen: 'creator-dashboard' })}
          className="flex items-center gap-2 text-ink-600 dark:text-ink-300 hover:text-ink-900 dark:hover:text-ink-100 mb-6 text-sm font-medium"
        >
          <Icon name="arrowL" className="w-4 h-4"/> {tx("Kembali ke Dashboard")}
        </button>

        {loading ? (
          <div className="text-center py-12 text-ink-500">{tx("Memuat detail kasus...")}</div>
        ) : !caseData ? (
          <div className="text-center py-12 text-ink-500">{tx("Kasus tidak ditemukan")}</div>
        ) : (
          <div className="space-y-6">
            {/* Header */}
            <div className="bg-white dark:bg-ink-900 rounded-xl p-6 shadow-sm border border-ink-200 dark:border-ink-800">
              <div className="flex items-start justify-between mb-4">
                <div>
                  <h1 className="text-3xl font-serif text-ink-900 dark:text-ink-50 mb-2">{caseData.name}</h1>
                  <p className="text-ink-600 dark:text-ink-300 text-[14px]">{caseData.description}</p>
                </div>
                <div className="flex items-center gap-2">
                  <MethodBadge method={caseData.method}/>
                  <StatusBadge status={caseData.status}/>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-4 text-sm mt-4 pt-4 border-t border-ink-100 dark:border-ink-800">
                <div>
                  <span className="text-ink-500 text-xs uppercase tracking-wide">{tx("Objektif")}</span>
                  <p className="text-ink-900 dark:text-ink-50 font-medium">{caseData.objective}</p>
                </div>
                <div>
                  <span className="text-ink-500 text-xs uppercase tracking-wide">{tx("Metode")}</span>
                  <p className="text-ink-900 dark:text-ink-50 font-medium">{methodLabel(caseData.method)}</p>
                </div>
                <div>
                  <span className="text-ink-500 text-xs uppercase tracking-wide">{tx("Deadline")}</span>
                  <p className="text-ink-900 dark:text-ink-50 font-medium">{caseData.deadline}</p>
                </div>
              </div>
            </div>

            {/* Status Workflow Guide */}
            <div className="bg-gradient-to-r from-brand-50 to-sky-50 dark:from-brand-950/30 dark:to-sky-950/20 rounded-xl p-6 border border-brand-200 dark:border-brand-900/30">
              <div className="flex items-center gap-2 mb-4">
                <Icon name="info" className="w-5 h-5 text-brand-600 dark:text-brand-400"/>
                <h3 className="font-semibold text-ink-900 dark:text-ink-50">{tx("Alur Kasus")}</h3>
              </div>
              <div className="grid grid-cols-4 gap-4">
                {[
                  { step: 1, label: 'Setup', desc: tx("Goal, Kriteria, Alternatif"), status: caseData.status === 'draft' ? 'current' : 'done' },
                  { step: 2, label: tx("Undang Pakar"), desc: tx("Pakar isi penilaian"), status: caseData.status === 'draft' ? 'pending' : caseData.status === 'active' ? 'current' : 'done' },
                  { step: 3, label: tx("Agregasi"), desc: tx('Review & Analisis'), status: caseData.status !== 'completed' ? 'pending' : 'current' },
                  { step: 4, label: tx('Keputusan'), desc: tx('Export & Dokumentasi'), status: caseData.status === 'completed' ? 'done' : 'pending' }
                ].map((item, idx) => (
                  <div key={item.step} className="flex flex-col items-center gap-2">
                    <div className={classNames(
                      'w-10 h-10 rounded-full flex items-center justify-center font-semibold text-sm transition',
                      item.status === 'done' ? 'bg-emerald-500 text-white' :
                      item.status === 'current' ? 'bg-brand-500 text-white ring-2 ring-brand-300' :
                      'bg-ink-200 dark:bg-ink-700 text-ink-600 dark:text-ink-300'
                    )}>
                      {item.status === 'done' ? '✓' : item.step}
                    </div>
                    <div className="text-center">
                      <div className="font-medium text-[12px] text-ink-900 dark:text-ink-50">{item.label}</div>
                      <div className="text-[11px] text-ink-500 dark:text-ink-400">{item.desc}</div>
                    </div>
                  </div>
                ))}
              </div>
              {caseData.status === 'draft' && (
                <div className="mt-4 pt-4 border-t border-brand-200 dark:border-brand-900/20 flex items-center justify-between">
                  <span className="text-[13px] text-ink-700 dark:text-ink-300">{tx("Siap untuk mengundang pakar?")}</span>
                  <Button size="sm" icon="users" onClick={() => go({ screen: 'caseDetail', caseId: caseId, tab: 'experts' })}>{tx("Mulai Undang Pakar")}</Button>
                </div>
              )}
            </div>

            {/* Status Checklists */}
            {caseData.status === 'draft' && (
              <div className="bg-blue-50 dark:bg-blue-950/20 rounded-xl p-6 border border-blue-200 dark:border-blue-900/30">
                <h3 className="font-semibold text-ink-900 dark:text-ink-50 mb-4 flex items-center gap-2">
                  <Icon name="check" className="w-5 h-5 text-blue-600"/>
                 {tx("Checklist Setup")}
                </h3>
                <div className="space-y-3">
                  {[
                    { done: !!caseData.objective, label: tx('Goal didefinisikan'), desc: caseData.objective },
                    { done: (caseData.criteria || []).length >= 2, label: tx("Kriteria ditambahkan (2+)"), desc: `${(caseData.criteria || []).length} ${tx('kriteria')}` },
                    { done: (caseData.alternatives || []).length >= 2, label: tx("Alternatif ditambahkan (2+)"), desc: `${(caseData.alternatives || []).length} ${tx('alternatif')}` }
                  ].map((item, idx) => (
                    <div key={idx} className="flex items-start gap-3 p-3 bg-white dark:bg-ink-900 rounded-lg">
                      <div className={classNames(
                        'w-5 h-5 rounded flex items-center justify-center shrink-0 mt-0.5',
                        item.done ? 'bg-emerald-500 text-white' : 'bg-blue-200 dark:bg-blue-800'
                      )}>
                        {item.done ? <Icon name="check" className="w-3 h-3"/> : '·'}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className={classNames('font-medium text-[13px]', item.done ? 'text-emerald-700 dark:text-emerald-300' : 'text-ink-700 dark:text-ink-300')}>{item.label}</div>
                        <div className="text-[12px] text-ink-500 dark:text-ink-400">{item.desc}</div>
                      </div>
                    </div>
                  ))}
                </div>
                {(caseData.criteria || []).length >= 2 && (caseData.alternatives || []).length >= 2 && caseData.objective && (
                  <div className="mt-4 pt-4 border-t border-blue-200 dark:border-blue-900/30 flex items-center justify-between">
                    <span className="text-[13px] font-medium text-blue-900 dark:text-blue-200">{tx("✓ Semua siap! Undang pakar untuk memulai penilaian.")}</span>
                    <Button size="sm" icon="users" onClick={() => go({ screen: 'caseDetail', caseId: caseId })}>{tx("Undang Pakar")}</Button>
                  </div>
                )}
              </div>
            )}

            {caseData.status === 'active' && (
              <div className="bg-amber-50 dark:bg-amber-950/20 rounded-xl p-6 border border-amber-200 dark:border-amber-900/30">
                <h3 className="font-semibold text-ink-900 dark:text-ink-50 mb-4 flex items-center gap-2">
                  <Icon name="info" className="w-5 h-5 text-amber-600"/>
                 {tx("Checklist Progres")}
                </h3>
                <div className="space-y-3">
                  {[
                    {
                      done: (caseData.experts || []).length > 0,
                      label: tx("Pakar diundang"),
                      desc: `${(caseData.experts || []).filter(e => e.status !== 'declined').length} ${tx('dari')} ${(caseData.experts || []).length} ${tx('pakar')}`
                    },
                    {
                      done: (caseData.experts || []).filter(e => e.status === 'completed').length > 0,
                      label: tx('Respons diterima'),
                      desc: `${(caseData.experts || []).filter(e => e.status === 'completed').length} ${tx('pakar selesai')}`
                    },
                    {
                      done: (caseData.experts || []).filter(e => e.status === 'completed').length === (caseData.experts || []).filter(e => e.status !== 'declined').length,
                      label: tx("Semua CR acceptable"),
                      desc: tx("Tunggu semua pakar menyelesaikan penilaian")
                    }
                  ].map((item, idx) => (
                    <div key={idx} className="flex items-start gap-3 p-3 bg-white dark:bg-ink-900 rounded-lg">
                      <div className={classNames(
                        'w-5 h-5 rounded flex items-center justify-center shrink-0 mt-0.5',
                        item.done ? 'bg-emerald-500 text-white' : 'bg-amber-200 dark:bg-amber-800'
                      )}>
                        {item.done ? <Icon name="check" className="w-3 h-3"/> : '·'}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className={classNames('font-medium text-[13px]', item.done ? 'text-emerald-700 dark:text-emerald-300' : 'text-ink-700 dark:text-ink-300')}>{item.label}</div>
                        <div className="text-[12px] text-ink-500 dark:text-ink-400">{item.desc}</div>
                      </div>
                    </div>
                  ))}
                </div>
                {(caseData.experts || []).filter(e => e.status === 'completed').length === (caseData.experts || []).filter(e => e.status !== 'declined').length && (caseData.experts || []).length > 0 && (
                  <div className="mt-4 pt-4 border-t border-amber-200 dark:border-amber-900/30 flex items-center justify-between">
                    <span className="text-[13px] font-medium text-amber-900 dark:text-amber-200">{tx("✓ Semua pakar selesai! Lihat hasil agregasi sekarang.")}</span>
                    <Button size="sm" icon="eye" onClick={() => go({ screen: 'results', caseId: caseId })}>{tx("Lihat Hasil")}</Button>
                  </div>
                )}
              </div>
            )}

            {caseData.status === 'completed' && (
              <div className="bg-emerald-50 dark:bg-emerald-950/20 rounded-xl p-6 border border-emerald-200 dark:border-emerald-900/30">
                <h3 className="font-semibold text-ink-900 dark:text-ink-50 mb-4 flex items-center gap-2">
                  <Icon name="check" className="w-5 h-5 text-emerald-600"/>
                 {tx("Kasus Selesai")}
                </h3>
                <div className="space-y-3">
                  <div className="p-3 bg-white dark:bg-ink-900 rounded-lg">
                    <div className="font-medium text-[13px] text-emerald-700 dark:text-emerald-300 mb-1">{tx("✓ Pengambilan keputusan selesai")}</div>
                    <div className="text-[12px] text-ink-500 dark:text-ink-400">{tx("Ranking alternatif telah dikunci dan tersedia untuk export")}</div>
                  </div>
                </div>
                <div className="mt-4 pt-4 border-t border-emerald-200 dark:border-emerald-900/30 flex items-center justify-between">
                  <span className="text-[13px] font-medium text-emerald-900 dark:text-emerald-200">{tx("Tindakan selanjutnya: Review hasil atau export keputusan")}</span>
                  <div className="flex gap-2">
                    <Button variant="secondary" size="sm" icon="eye" onClick={() => go({ screen: 'results', caseId: caseId })}>{tx("Lihat Hasil")}</Button>
                    <Button size="sm" icon="download" onClick={() => setTab("export")}>{tx("Export")}</Button>
                  </div>
                </div>
              </div>
            )}

            {/* Criteria */}
            {caseData.criteria && caseData.criteria.length > 0 && (
              <div className="bg-white dark:bg-ink-900 rounded-xl p-6 shadow-sm border border-ink-200 dark:border-ink-800">
                <h2 className="text-xl font-serif text-ink-900 dark:text-ink-50 mb-4">{tx("Kriteria")}</h2>
                <div className="space-y-2">
                  {caseData.criteria
                    .filter(c => c.level === 1)
                    .map(c => (
                      <div key={c.id} className="p-3 bg-ink-50 dark:bg-ink-800 rounded-lg">
                        <div className="font-medium text-ink-900 dark:text-ink-50">{c.name}</div>
                        {c.description && <div className="text-sm text-ink-500 mt-1">{c.description}</div>}
                        {/* Sub-criteria */}
                        {caseData.criteria
                          .filter(sub => sub.parent_criteria_id === c.id && sub.level === 2)
                          .map(sub => (
                            <div key={sub.id} className="text-sm text-ink-600 dark:text-ink-300 mt-2 ml-2 p-2 border-l-2 border-brand-300 dark:border-brand-700">
                              • {sub.name}
                            </div>
                          ))}
                      </div>
                    ))}
                </div>
              </div>
            )}

            {/* Alternatives */}
            {caseData.alternatives && caseData.alternatives.length > 0 && (
              <div className="bg-white dark:bg-ink-900 rounded-xl p-6 shadow-sm border border-ink-200 dark:border-ink-800">
                <h2 className="text-xl font-serif text-ink-900 dark:text-ink-50 mb-4">{tx("Alternatif")}</h2>
                <div className="grid grid-cols-2 gap-3">
                  {caseData.alternatives.map(alt => (
                    <div key={alt.id} className="p-3 bg-ink-50 dark:bg-ink-800 rounded-lg text-ink-900 dark:text-ink-50 font-medium">
                      {alt.name}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Offline Elicitation & Experts */}
            <div className="bg-white dark:bg-ink-900 rounded-xl p-6 shadow-sm border border-ink-200 dark:border-ink-800 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-xl font-serif text-ink-900 dark:text-ink-50">{tx("Pakar yang Diundang (")}{(caseData.experts || []).length})</h2>
                <div className="flex flex-wrap gap-2">
                  <Button variant="secondary" size="sm" onClick={() => exportPrintableQuestionnaire(caseData, lang)} data-testid="btn-printable-questionnaire">
                    {lang === 'id' ? '🖨 Kuesioner Cetak (PDF)' : '🖨 Printable Questionnaire (PDF)'}
                  </Button>
                  <Button variant="secondary" size="sm" onClick={() => downloadExcelTemplate(caseData, lang)} data-testid="btn-excel-template">
                    {lang === 'id' ? '⬇ Template Excel/CSV' : '⬇ Excel/CSV Template'}
                  </Button>
                </div>
              </div>
              {caseData.experts && caseData.experts.length > 0 && (
                <div className="space-y-3">
                  {caseData.experts.map(e => {
                    const expName = e.users?.name || e.name || 'Expert';
                    const expEmail = e.users?.email || e.email || '';
                    const expRole = e.users?.metadata?.role || e.institution || 'Expert';
                    const isFac = e.entry_mode === 'facilitator_entered';
                    return (
                      <div key={e.expert_id} className="flex flex-wrap items-center gap-3 p-3 bg-ink-50 dark:bg-ink-800 rounded-lg">
                        <Avatar name={expName} color={e.users?.metadata?.avatar_color || '#6366f1'} size={36}/>
                        <div className="flex-1 min-w-0">
                          <div className="font-medium text-ink-900 dark:text-ink-50 flex items-center gap-2 flex-wrap">
                            <span>{expName}</span>
                            {isFac && (
                              <span className="px-2 py-0.5 rounded-full text-[10.5px] font-semibold bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300" data-testid="provenance-badge">
                                {lang === 'id' ? 'Fasilitator' : 'Facilitator'} · {e.collection_method || 'interview'}
                              </span>
                            )}
                          </div>
                          <div className="text-sm text-ink-600 dark:text-ink-400">{expRole}</div>
                          <div className="text-xs text-ink-500">{expEmail}</div>
                        </div>
                        <div className="flex items-center gap-2">
                          <Button size="sm" variant="secondary" onClick={() => setFacilitatorExpert(e)} data-testid="btn-facilitator-input">
                            {lang === 'id' ? 'Input Fasilitator / Excel' : 'Facilitator / Excel Input'}
                          </Button>
                          <Badge variant={e.status === 'completed' ? 'success' : e.status === 'in_progress' ? 'warning' : 'default'}>
                            {e.status === 'completed' ? tx('Selesai') : e.status === 'in_progress' ? tx('Mengisi') : tx("Diundang")}
                          </Badge>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Action Buttons */}
            <div className="flex gap-3 justify-center pt-4">
              <Button variant="ghost" onClick={() => go({ screen: 'creator-dashboard' })}>{tx("Tutup")}</Button>
              {(caseData.status === 'active' || caseData.status === 'completed') && (
                <Button icon="eye" onClick={() => go({ screen: 'results', caseId: caseId })}>{tx("Lihat Hasil & Agregasi")}</Button>
              )}
            </div>
          </div>
        )}
      </div>
      <FacilitatorEntryModal
        open={Boolean(facilitatorExpert)}
        onClose={() => setFacilitatorExpert(null)}
        caseData={caseData}
        expert={facilitatorExpert}
        onSaved={() => setReloadTick(t => t + 1)}
      />
    </div>
  );
}

// =====================================================
// Results Page
// =====================================================
function CreatorResults({ go, theme, onToggleTheme, onSwitchRole, user, caseId }) {
  useLanguage(); // subscribe so tx() copy re-renders on language change
  const [results, setResults] = useState(null);
  const [caseData, setCaseData] = useState(null);
  const [expertsData, setExpertsData] = useState([]);
  const [discrepancyData, setDiscrepancyData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [tab, setTab] = useState('summary');
  const [aggMethod, setAggMethod] = useState('AIJ');

  useEffect(() => {
    const fetchResults = async () => {
      try {
        setLoading(true);
        if (!caseId) {
          setError(tx('Kasus tidak dipilih. Silakan buka hasil dari dashboard.'));
          setResults(null);
          return;
        }
        console.log('[CreatorResults] Fetching results for:', { caseId, aggMethod });
        const res = await window.casesService.getResults(caseId, aggMethod);
        console.log('[CreatorResults] Results response:', res);
        console.log('[CreatorResults] Status:', res?.status, 'Data keys:', Object.keys(res?.data || {}));
        console.log('[CreatorResults] Completed count:', res?.data?.completedExperts);
        setResults(res);

        // Fetch case details (criteria, alternatives)
        const caseInfo = await window.casesService.getCaseById(caseId);
        console.log('[CreatorResults] Case info:', caseInfo);
        setCaseData(caseInfo.data || caseInfo);

        // Fetch experts data from results
        console.log('[CreatorResults] Setting experts data:', res?.data?.experts);
        if (res?.data?.experts && res.data.experts.length > 0) {
          setExpertsData(res.data.experts);
        } else if (res?.data?.completedExperts > 0) {
          console.log('[CreatorResults] No experts data in response but completedExperts > 0');
        }

        // Fetch expert discrepancy analysis (ranking shapes only; others return 422)
        const shape = res?.data?.result_shape;
        if (!shape || shape === 'ranking' || shape === 'network_ranking') try {
          const discrepancyRes = await window.casesService.getDiscrepancy(caseId);
          console.log('[CreatorResults] Discrepancy response:', discrepancyRes);
          if (discrepancyRes?.data) {
            setDiscrepancyData(discrepancyRes.data);
          }
        } catch (discErr) {
          console.log('[CreatorResults] Discrepancy fetch optional:', discErr.message);
          // Non-critical, continue without discrepancy data
        }

        setError(null);
      } catch (err) {
        console.error('[CreatorResults] Error fetching results:', err);
        setError(err.message || tx('Gagal memuat hasil'));
        setResults(null);
      } finally {
        setLoading(false);
      }
    };
    fetchResults();
  }, [caseId, aggMethod]);

  const tabs = [
    { id:'summary',      label:tx("Ringkasan Agregasi"), icon:'chart' },
    { id:'discrepancy',  label:tx("Analisis Divergensi"), icon:'warn' },
    { id:'experts',      label:tx("Perbandingan Pakar"), icon:'users' },
    { id:'sensitivity',  label:tx('Sensitivity Analysis'), icon:'sparkle' },
    { id:'export',       label:tx("Export"), icon:'download' },
  ];

  // Use real data from API
  const c = caseData ? {
    ...caseData,
    name: results?.data?.caseName || caseData?.name || tx("Kasus Tanpa Nama"),
    description: caseData?.description || '',
    criteria: caseData?.criteria || [],
    alternatives: caseData?.alternatives || [],
    method: caseData?.method || 'AHP',
    status: caseData?.status || 'active',
  } : { name: 'Loading...', criteria: [], alternatives: [] };
  const shape = results?.data?.result_shape;
  const isStructural = !!shape && shape !== 'ranking' && shape !== 'network_ranking';
  const baseRanked = results?.data?.alternativeScores || [];
  const consistencyRatio = results?.data?.consistencyRatio || null;
  const criteriaWeights = results?.data?.criteriaWeights || [];
  const levelConsistency = results?.data?.levelConsistency || [];
  const supermatrix = results?.data?.supermatrix || null;
  const localAlternativeWeights = results?.data?.localAlternativeWeights || [];

  // sensitivity state - use real criteria weights
  const defaultOverrides = criteriaWeights?.length > 0 ? criteriaWeights.map(cr => cr.weight || 0) : [];
  const [overrides, setOverrides] = useState(defaultOverrides);

  const overrideTotal = overrides.reduce((a,b)=>a+b,0) || 1;
  const normOverrides = overrides.map(x => x / overrideTotal);
  // Re-rank from the local (per-criterion) alternative weights — same formula
  // as the backend's own what-if synthesis (routes/results.js sensitivity
  // endpoint): score_k = Σ_c normOverrides[c] · local_c[k]. Alternative index
  // k follows c.alternatives order (same table the backend fetched from).
  const ranked = useMemo(() => {
    const altList = (c?.alternatives && c.alternatives.length) ? c.alternatives : baseRanked;
    if (!localAlternativeWeights.length || !altList.length) {
      return (baseRanked || []).slice().sort((a, b) => b.score - a.score);
    }
    const scored = altList.map((alt, k) => {
      const score = criteriaWeights.reduce((s, cw, j) => {
        const lw = localAlternativeWeights.find(x => String(x.criterionId) === String(cw.id));
        return s + (normOverrides[j] || 0) * ((lw?.weights?.[k]) || 0);
      }, 0);
      const base = (baseRanked || []).find(b => String(b.id) === String(alt.id));
      return { ...(base || {}), ...alt, score };
    });
    return scored.sort((a, b) => b.score - a.score);
  }, [localAlternativeWeights, baseRanked, c, criteriaWeights, normOverrides]);

  return (
    <div className="flex min-h-screen bg-ink-50 dark:bg-ink-950">
      <Sidebar items={CREATOR_NAV} active="cases" onChange={(item) => {
        if (item === 'help') go({ screen: 'creator-tutorial' });
        else go({ screen: 'creator-dashboard', tab: item });
      }}/>
      <div className="flex-1 min-w-0">
        <TopBar
          breadcrumbs={[tx('Kasus Saya'), c?.name || 'Loading']}
          title={tx("Hasil & Agregasi")}
          subtitle=""
          theme={theme} onToggleTheme={onToggleTheme}
          onSwitchRole={onSwitchRole} role="creator"
          actions={<>
            <Button variant="secondary" size="sm" icon="arrowL" onClick={() => go({ screen: 'creator-dashboard' })}>Dashboard</Button>
            <Button size="sm" icon="download">{tx("Export")}</Button>
          </>}
        />
        <main className="p-6 space-y-5 anim-fade">

          {/* Loading state with skeleton */}
          {loading && (
            <div className="space-y-4">
              <SkeletonCard count={2}/>
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                <SkeletonCard count={1} height="h-32"/>
                <SkeletonCard count={1} height="h-32"/>
                <SkeletonCard count={1} height="h-32"/>
              </div>
              <SkeletonTable rows={4} cols={5}/>
            </div>
          )}

          {/* Error state */}
          {error && (
            <Card className="p-6 border-red-200/60 dark:border-red-900 bg-red-50/60 dark:bg-red-950/30">
              <div className="flex items-start gap-4">
                <Icon name="alert" className="w-6 h-6 text-red-600 dark:text-red-400 mt-0.5 shrink-0"/>
                <div>
                  <div className="text-[15px] font-semibold text-red-900 dark:text-red-100">{tx("Error Memuat Hasil")}</div>
                  <p className="text-[13px] text-red-800 dark:text-red-200 mt-2">{error}</p>
                  <Button variant="secondary" size="sm" className="mt-4" onClick={() => window.location.reload()}>{tx("Coba Lagi")}</Button>
                </div>
              </div>
            </Card>
          )}

          {!loading && isStructural && <IsmResults data={results.data} caseData={c}/>}

          {/* Waiting state - no completed judgments */}
          {!loading && !isStructural && results?.status === 'waiting' && (
            <Card className="p-12 text-center">
              <div className="max-w-md mx-auto">
                <div className="w-64 h-40 mx-auto mb-6">
                  <IllustrationWaiting/>
                </div>
                <h3 className="font-serif text-[26px] text-ink-900 dark:text-ink-50 mb-3">{tx("Menunggu Penilaian Pakar")}</h3>
                <p className="text-[14px] text-ink-600 dark:text-ink-300 mb-4 leading-relaxed">
                 {tx("Hasil agregasi akan ditampilkan setelah semua pakar menyelesaikan penilaian mereka.")}
                </p>
                <div className="bg-ink-50/60 dark:bg-ink-900/40 rounded-lg p-4 mb-4">
                  <div className="text-[13px] font-semibold text-ink-900 dark:text-ink-50 mb-2">{tx("Progress:")} {results?.data?.completedExperts} {tx('dari')} {results?.data?.totalExperts} {tx('pakar')}</div>
                  <div className="w-full h-2 bg-ink-200 dark:bg-ink-800 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-brand-500 to-emerald-500 transition-all"
                      style={{width: `${(results?.data?.completedExperts / results?.data?.totalExperts) * 100}%`}}
                    />
                  </div>
                </div>
                <Button variant="secondary" size="sm" onClick={() => window.location.reload()}>{tx("Refresh")}</Button>
              </div>
            </Card>
          )}

          {/* Results view - completed */}
          {!loading && !isStructural && results?.status === 'completed' && (
            <div className="p-6 space-y-6">
              <div className="flex items-start justify-between gap-4 flex-wrap">
                <div>
                  <h1 className="font-serif text-3xl text-ink-900 dark:text-ink-50 mb-1">{c?.name}</h1>
                  <p className="text-ink-500">{c?.description}</p>
                </div>
                <AggregationToggle value={aggMethod} onChange={setAggMethod}/>
              </div>

              {/* Tabs */}
              <Card>
                <div className="flex items-center gap-1 px-2 border-b border-ink-200 dark:border-ink-800 overflow-x-auto">
                  {[
                    { id: 'summary', label: tx('Ringkasan'), icon: 'chart' },
                    ...(supermatrix ? [{ id: 'supermatrix', label: 'Supermatrix (ANP)', icon: 'grid' }] : []),
                    { id: 'discrepancy', label: tx('Divergensi Pakar'), icon: 'stats' },
                    { id: 'experts', label: tx('Data Pakar'), icon: 'users' },
                    { id: 'sensitivity', label: tx('Analisis Sensitivitas'), icon: 'sliders' },
                    { id: 'export', label: tx('Ekspor'), icon: 'download' }
                  ].map(t => (
                    <button key={t.id} onClick={() => setTab(t.id)} className={classNames(
                      'h-12 px-4 text-[13px] font-semibold border-b-2 -mb-px flex items-center gap-2 whitespace-nowrap transition',
                      tab === t.id ? 'border-brand-600 text-brand-700 dark:text-brand-300' : 'border-transparent text-ink-500 dark:text-ink-400 hover:text-ink-800 dark:hover:text-ink-100'
                    )}>
                      <Icon name={t.icon} className="w-4 h-4"/>{t.label}
                    </button>
                  ))}
                </div>

                <div className="p-5">
                  {tab === 'summary' && <SummaryTab c={c} ranked={baseRanked} consistencyRatio={consistencyRatio} criteriaWeights={criteriaWeights} levelConsistency={levelConsistency} supermatrix={supermatrix} theme={theme}/>}
                  {tab === 'supermatrix' && supermatrix && <SupermatrixTab c={c} supermatrix={supermatrix} onExportExcel={() => setTab('export')} />}
                  {tab === 'discrepancy' && <ExpertDiscrepancyTab data={discrepancyData} expertsData={expertsData}/>}
                  {tab === 'experts' && <ExpertsTab c={c} experts={expertsData} criteriaWeights={criteriaWeights}/>}
                  {tab === 'sensitivity' && <SensitivityTab c={c} overrides={overrides} setOverrides={setOverrides} normOverrides={normOverrides} ranked={ranked} baseRanked={baseRanked} criteriaWeights={criteriaWeights}/>}
                  {tab === 'export' && <ExportTab caseData={c} resultData={{alternativeScores: baseRanked, criteriaWeights: criteriaWeights, consistencyRatio: consistencyRatio, recommendation: baseRanked?.[0], supermatrix, levelConsistency, expertResults: expertsData}}/>}
                </div>
              </Card>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}

function SupermatrixTab({ c, supermatrix, onExportExcel }) {
  const { lang } = useLanguage();
  const isId = lang === "id";
  const [matKey, setMatKey] = useState("limit"); // unweighted | weighted | limit
  const labels = [
    "Goal",
    ...(c?.criteria || []).filter(x => !x.parent_criteria_id && (x.level === 1 || x.level === undefined)).map(x => x.name),
    ...(c?.alternatives || []).map(x => x.name),
  ];
  const matrix = supermatrix?.[matKey] || [];
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex p-1 rounded-xl bg-ink-100 dark:bg-white/[0.06] border border-ink-200/70 dark:border-white/[0.08]">
          {[
            { id: "unweighted", label: "Unweighted Supermatrix" },
            { id: "weighted", label: "Weighted Supermatrix" },
            { id: "limit", label: "Limit Supermatrix" },
          ].map(t => (
            <button key={t.id} type="button" onClick={() => setMatKey(t.id)}
              className={classNames("px-3 h-8 rounded-lg text-[12px] font-semibold transition", matKey === t.id ? "bg-white dark:bg-[#1C2130] text-ink-900 dark:text-white shadow-xs" : "text-ink-500 hover:text-ink-800 dark:hover:text-ink-200")}>{t.label}</button>
          ))}
        </div>
        <div className="flex items-center gap-3 text-[12px] text-ink-500">
          {supermatrix?.iterations != null && <span className="font-mono-num">{isId ? "Konvergensi:" : "Converged:"} {supermatrix.iterations} {isId ? "iterasi" : "iterations"}</span>}
          <Button size="sm" variant="secondary" icon="download" onClick={onExportExcel}>{isId ? "Unduh di Excel" : "Download in Excel"}</Button>
        </div>
      </div>
      <div className="overflow-x-auto rounded-xl border border-ink-200/80 dark:border-white/[0.08]">
        <table className="w-full text-[12px] border-collapse">
          <thead>
            <tr className="bg-[#FBFBFC] dark:bg-white/[0.03] border-b border-ink-200/70 dark:border-white/[0.08]">
              <th className="py-2.5 px-3 text-left font-semibold text-ink-600 dark:text-ink-300 sticky left-0 bg-[#FBFBFC] dark:bg-[#141822]">Node</th>
              {matrix.map((_, j) => (
                <th key={j} className="py-2.5 px-2.5 text-right font-semibold text-ink-600 dark:text-ink-300 whitespace-nowrap">{labels[j] || `N${j + 1}`}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-ink-100 dark:divide-white/[0.05]">
            {matrix.map((row, i) => (
              <tr key={i} className="hover:bg-ink-50/70 dark:hover:bg-white/[0.02]">
                <td className="py-2 px-3 font-medium text-ink-800 dark:text-ink-100 whitespace-nowrap sticky left-0 bg-white dark:bg-[#11141C]">{labels[i] || `N${i + 1}`}</td>
                {row.map((val, j) => {
                  const n = Number(val || 0);
                  const highlight = n >= 0.15 ? "bg-brand-50/70 dark:bg-brand-950/40 text-brand-700 dark:text-brand-300 font-semibold" : n > 0.0001 ? "text-ink-800 dark:text-ink-200" : "text-ink-300 dark:text-ink-600";
                  return <td key={j} className={classNames("py-2 px-2.5 text-right font-mono-num", highlight)}>{n.toFixed(4)}</td>;
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
function SummaryTab({ c, ranked, consistencyRatio, criteriaWeights, levelConsistency, supermatrix, theme = 'light' }) {
  useLanguage(); // subscribe so tx() copy re-renders on language change
  const { LineChart, Line, ResponsiveContainer, Tooltip, CartesianGrid, XAxis, YAxis } = Recharts;

  // Use real criteria weights from API response instead of c.criteria.weight
  const critData = (criteriaWeights && criteriaWeights.length > 0)
    ? criteriaWeights.map(cr => ({ name: cr.name, weight: cr.weight, color: '#6366f1' }))
    : c.criteria.map(cr => ({ name: cr.name, weight: 0, color: '#6366f1' }));

  const altData = (ranked || []).map((a, i) => ({
    name: a.name, weight: a.score,
    color: ['#10b981','#6366f1','#0ea5e9','#94a3b8'][i] || '#94a3b8'
  }));

  // Per-level CR, straight from the engine (one row per level actually
  // judged: 'crit', 'alt-<critId>', 'sub-<critId>', 'dep-<critId>' for ANP).
  const crByLevel = (levelConsistency && levelConsistency.length > 0)
    ? levelConsistency.map(lv => ({ level: lv.label, cr: lv.cr, status: lv.cr <= 0.1 ? '✓ Ok' : '✗ Inkonsisten' }))
    : [{ level: tx("Kriteria"), cr: (consistencyRatio || 0), status: (consistencyRatio || 0) <= 0.1 ? '✓ Ok' : '✗ Inkonsisten' }];

  // CR distribution chart data
  const crChartData = (levelConsistency && levelConsistency.length > 0)
    ? levelConsistency.map(lv => ({ name: lv.label, value: lv.cr, threshold: 0.1 }))
    : [{ name: tx("Kriteria"), value: (consistencyRatio || 0), threshold: 0.1 }];

  return (
    <div className="space-y-6">
      {/* Executive Summary - Top 3 Alternatives */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {ranked.slice(0, 3).map((a, i) => {
          const medals = ['🥇', '🥈', '🥉'];
          const confidences = ['Sangat Tinggi', 'Tinggi', 'Menengah'];
          const bgClasses = [
            'bg-emerald-50 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-900',
            'bg-blue-50 dark:bg-blue-950/20 border-blue-200 dark:border-blue-900',
            'bg-cyan-50 dark:bg-cyan-950/20 border-cyan-200 dark:border-cyan-900'
          ];
          return (
            <Card key={a.id} className={`p-4 border-2 ${bgClasses[i]}`}>
              <div className="text-center">
                <div className="text-[48px] mb-2">{medals[i]}</div>
                <div className="text-[14px] font-semibold text-ink-900 dark:text-ink-50 mb-1">{a.name}</div>
                <div className="text-[12px] text-ink-500 mb-3">{a.vendor}</div>
                <div className="text-[24px] font-mono font-bold text-brand-600 mb-2">{fmtPct(a.score)}</div>
                <div className={classNames('inline-block px-3 py-1 rounded-full text-[11px] font-semibold',
                  (consistencyRatio || 0) <= 0.1 ? 'bg-emerald-100 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300' : 'bg-amber-100 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300'
                )}>
                  {confidences[i]}
                </div>
              </div>
            </Card>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div>
          <h3 className="font-serif text-[18px] text-ink-900 dark:text-ink-50 mb-2">{tx("Bobot Kriteria (Final)")}</h3>
          <WeightBarChart data={critData} height={200}/>
          <div className="mt-3 grid grid-cols-2 gap-2 text-[12px]">
            {(criteriaWeights && criteriaWeights.length > 0 ? criteriaWeights : c.criteria).map(cr => (
              <div key={cr.id} className="flex items-center justify-between rounded-md bg-ink-50/60 dark:bg-ink-950/40 px-3 py-2">
                <span className="text-ink-700 dark:text-ink-200 font-medium">{cr.name}</span>
                <span className="font-mono tabular-nums text-brand-600">{fmtPct(cr.weight || 0)}</span>
              </div>
            ))}
          </div>
        </div>
        <div>
          <h3 className="font-serif text-[18px] text-ink-900 dark:text-ink-50 mb-2">{tx("Peringkat Lengkap Alternatif")}</h3>
          <WeightBarChart data={altData} height={200}/>
          <div className="mt-3 space-y-2">
            {ranked.map((a, i) => (
              <div key={a.id} className={classNames(
                'flex items-center gap-3 rounded-lg p-3 border',
                i === 0 ? 'border-emerald-200 dark:border-emerald-900 bg-emerald-50/40 dark:bg-emerald-950/20' : 'border-ink-200 dark:border-ink-800',
              )}>
                <span className="text-[22px] w-9 text-center">{i===0?'🥇':i===1?'🥈':i===2?'🥉':'·'}</span>
                <div className="flex-1 min-w-0">
                  <div className="text-[13.5px] font-semibold text-ink-900 dark:text-ink-50">{a.name}</div>
                  <div className="text-[11px] text-ink-500">{a.vendor}</div>
                </div>
                <div className="text-right">
                  <div className="font-mono text-[15px] font-semibold text-brand-600">{fmtPct(a.score)}</div>
                  <div className="text-[10.5px] text-ink-500">rank #{i+1}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      <div className="lg:col-span-2">
        <h3 className="font-serif text-[18px] text-ink-900 dark:text-ink-50 mb-2">{tx("Hierarki + Bobot Final")}</h3>
        <HierarchyViewer height={360} data={{
          goal: { id:'g', name: c.name || 'Goal' },
          criteria: (criteriaWeights && criteriaWeights.length > 0 ? criteriaWeights : c.criteria).map(cr => ({
            ...cr,
            weight: cr.weight || 0,
            status:'ok'
          })),
          alternatives: c.alternatives || [],
        }}/>
      </div>
      <div className="lg:col-span-2">
        <h3 className="font-serif text-[18px] text-ink-900 dark:text-ink-50 mb-4">{tx("Analisis Konsistensi (CR)")}</h3>
        <div className="grid grid-cols-1 gap-4">
          {/* CR Distribution Chart */}
          <Card className="p-4">
            <div className="text-[14px] font-semibold text-ink-800 dark:text-ink-100 mb-3">{tx("Distribusi CR per Level Hierarki")}</div>
            <div style={{ width: '100%', height: '280px' }}>
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={crChartData} margin={{ top: 5, right: 30, left: 0, bottom: 30 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={theme === 'dark' ? '#374151' : '#e5e7eb'} />
                  <XAxis
                    dataKey="name"
                    stroke={theme === 'dark' ? '#9ca3af' : '#6b7280'}
                    style={{ fontSize: '12px' }}
                  />
                  <YAxis
                    stroke={theme === 'dark' ? '#9ca3af' : '#6b7280'}
                    style={{ fontSize: '12px' }}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: theme === 'dark' ? 'rgba(17, 24, 39, 0.95)' : 'rgba(255, 255, 255, 0.95)',
                      border: theme === 'dark' ? '1px solid #4b5563' : '1px solid #e5e7eb',
                      borderRadius: '6px',
                      color: theme === 'dark' ? '#f3f4f6' : '#1f2937'
                    }}
                    formatter={(value) => fmtNum(value, 3)}
                    labelFormatter={(label) => `${label}`}
                  />
                  <Line
                    type="monotone"
                    dataKey="value"
                    stroke="#ef4444"
                    strokeWidth={3}
                    dot={{ fill: '#ef4444', r: 6 }}
                    activeDot={{ r: 8 }}
                    name="CR Value"
                  />
                  <Line
                    type="monotone"
                    dataKey="threshold"
                    stroke="#10b981"
                    strokeWidth={2}
                    strokeDasharray="5 5"
                    dot={false}
                    name="Threshold (0.10)"
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
            <div className="mt-3 text-[12px] text-ink-500">
              <div className="flex items-center gap-2 mb-2">
                <div className="w-3 h-0.5 bg-red-500"></div>
                <span>{tx("CR Aktual")}</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-3 h-0.5 bg-green-600" style={{ backgroundImage: 'repeating-linear-gradient(90deg, #10b981 0px, #10b981 5px, transparent 5px, transparent 10px)' }}></div>
                <span>{tx("Threshold Ideal (≤0.10)")}</span>
              </div>
            </div>
          </Card>

          {/* Consistency Summary */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Card className="p-4">
              <div className="flex items-start justify-between">
                <div>
                  <div className="text-[12px] text-ink-500 mb-1">{tx("CR Agregat")}</div>
                  <div className="text-[32px] font-mono font-bold text-brand-600">{fmtNum(consistencyRatio || 0, 3)}</div>
                  <div className={classNames('text-[12px] font-semibold mt-2', (consistencyRatio || 0) <= 0.1 ? 'text-emerald-600' : 'text-rose-600')}>
                    {(consistencyRatio || 0) <= 0.1 ? tx('✓ Konsisten (≤ 0.10)') : tx('✗ Inkonsisten (> 0.10)')}
                  </div>
                </div>
              </div>
              <div className="mt-4 text-[12px] text-ink-500">
                <p className="mb-2 font-semibold text-ink-700 dark:text-ink-200">{tx("Panduan Saaty:")}</p>
                <ul className="space-y-1 ml-4">
                  <li>{tx("• CR ≤ 0.10: Konsisten ✓")}</li>
                  <li>{tx("• CR > 0.10: Perlu Review")}</li>
                </ul>
              </div>
            </Card>
            <Card className="p-4">
              <table className="w-full text-[12px]">
                <thead>
                  <tr className="border-b border-ink-200 dark:border-ink-800">
                    <th className="text-left py-2 font-semibold text-ink-700 dark:text-ink-200">Level</th>
                    <th className="text-right py-2 font-semibold text-ink-700 dark:text-ink-200">CR</th>
                    <th className="text-center py-2 font-semibold text-ink-700 dark:text-ink-200">{tx("Status")}</th>
                  </tr>
                </thead>
                <tbody>
                  {crByLevel.map((item, i) => (
                    <tr key={i} className="border-b border-ink-100 dark:border-ink-800">
                      <td className="py-2 text-ink-700 dark:text-ink-200">{item.level}</td>
                      <td className="py-2 text-right font-mono text-brand-600">{fmtNum(item.cr, 3)}</td>
                      <td className="py-2 text-center text-[11px]">
                        <span className={classNames('inline-block px-2 py-1 rounded-sm font-semibold', item.status === true || item.status.includes('✓') ? 'bg-emerald-100 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300' : 'bg-rose-100 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300')}>
                          {typeof item.status === 'string' ? item.status.split(' ')[0] : '✓'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>
          </div>
        </div>
      </div>
      {supermatrix && (
        <div className="lg:col-span-2">
          <h3 className="font-serif text-[18px] text-ink-900 dark:text-ink-50 mb-2">{tx("Konvergensi Supermatrix (ANP)")}</h3>
          <Card className="p-4 text-[12.5px] text-ink-600 dark:text-ink-300">
            <div className="grid grid-cols-3 gap-4 text-center">
              <div>
                <div className="text-[11px] text-ink-500 mb-1">{tx("Iterasi")}</div>
                <div className="font-mono text-[18px] font-semibold text-brand-600">{supermatrix.iterations}</div>
              </div>
              <div>
                <div className="text-[11px] text-ink-500 mb-1">{tx("Periode Siklus")}</div>
                <div className="font-mono text-[18px] font-semibold text-brand-600">{supermatrix.period}</div>
              </div>
              <div>
                <div className="text-[11px] text-ink-500 mb-1">{tx("Bobot Cluster Kriteria")}</div>
                <div className="font-mono text-[18px] font-semibold text-brand-600">{fmtNum(supermatrix.clusterWeight, 2)}</div>
              </div>
            </div>
          </Card>
        </div>
      )}
    </div>
    </div>
  );
}

function ExpertsTab({ c, experts, criteriaWeights }) {
  useLanguage(); // subscribe so tx() copy re-renders on language change
  const completed = experts || [];

  if (!completed || completed.length === 0) {
    return (
      <div className="p-8 text-center">
        <p className="text-ink-500">{tx("Belum ada data pakar yang tersimpan")}</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Pakar Summary */}
      <div>
        <h3 className="font-serif text-[18px] text-ink-900 dark:text-ink-50 mb-4">{tx("Daftar Pakar yang Menyelesaikan Penilaian")}</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {completed.map(e => (
            <Card key={e.id} className="p-4">
              <div className="flex items-start gap-3">
                <Avatar name={e.name || tx("Pakar")} size={40}/>
                <div className="flex-1 min-w-0">
                  <div className="font-semibold text-ink-800 dark:text-ink-100">{e.name || tx("Pakar Tanpa Nama")}</div>
                  <div className="text-[12px] text-ink-500">{e.email || tx("Tidak ada email")}</div>
                  {e.cr !== undefined && (
                    <div className="mt-2 text-[12px]">
                      <span className={classNames('font-semibold', (e.cr || 0) <= 0.1 ? 'text-emerald-600' : 'text-rose-600')}>
                       {tx("CR:")} {fmtNum(e.cr || 0, 3)} {(e.cr || 0) <= 0.1 ? '✓' : '✗'}
                      </span>
                    </div>
                  )}
                  {e.crByLevel && Object.keys(e.crByLevel).length > 0 && (
                    <div className="mt-2 pt-2 border-t border-ink-100 dark:border-ink-800 space-y-0.5">
                      <div className="text-[9.5px] uppercase tracking-wider text-ink-400 font-semibold mb-1">{tx("CR per level")}</div>
                      {Object.entries(e.crByLevel).map(([levelId, cr]) => (
                        <div key={levelId} className="flex items-center justify-between text-[11px]">
                          <span className="text-ink-500 truncate">{levelId}</span>
                          <span className={classNames('font-mono', (cr || 0) > 0.1 ? 'text-amber-600 font-semibold' : 'text-ink-600 dark:text-ink-300')}>
                            {fmtNum(cr || 0, 3)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </Card>
          ))}
        </div>
      </div>

      {/* Agregasi Weights Info */}
      {criteriaWeights && criteriaWeights.length > 0 && (
        <div>
          <h3 className="font-serif text-[18px] text-ink-900 dark:text-ink-50 mb-4">{tx("Bobot Kriteria Agregasi")}</h3>
          <div className="space-y-2">
            {criteriaWeights.map(cr => (
              <div key={cr.id} className="flex items-center justify-between p-3 rounded-lg bg-ink-50/60 dark:bg-ink-950/40">
                <span className="text-ink-800 dark:text-ink-100 font-medium">{cr.name}</span>
                <div className="flex items-center gap-3">
                  <div className="w-32 h-2 bg-ink-200 dark:bg-ink-800 rounded-full overflow-hidden">
                    <div className="h-full bg-brand-600" style={{ width: `${(cr.weight || 0)*100}%` }}/>
                  </div>
                  <span className="font-mono text-[13px] w-12 text-right">{fmtPct(cr.weight || 0)}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function ExpertsTab_OLD({ c }) {
  const completed = c.experts?.filter(e => e.status === 'completed' || e.status === 'in_progress') || [];
  const { ScatterChart, Scatter, XAxis, YAxis, ResponsiveContainer, Tooltip, CartesianGrid, ZAxis, ReferenceLine } = Recharts;
  // Build scatter: per expert per criterion, x = expert weight, y = aggregated weight
  const scatter = [];
  completed.forEach((e, ei) => {
    c.criteria?.forEach((cr, ci) => {
      scatter.push({
        x: c.expertCriteriaWeights?.[e.id]?.[ci] || 0,
        y: cr.weight,
        expert: e.name, criterion: cr.name,
        color: e.avatarColor,
      });
    });
  });
  return (
    <div className="space-y-6">
      {/* Side-by-side weight matrix */}
      <div>
        <h3 className="font-serif text-[18px] text-ink-900 dark:text-ink-50 mb-2">{tx("Bobot Kriteria per Pakar")}</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-sm border border-ink-200 dark:border-ink-800 rounded-lg overflow-hidden">
            <thead>
              <tr className="bg-ink-50/60 dark:bg-ink-950/40 text-[11.5px] uppercase tracking-wider text-ink-500">
                <th className="text-left font-semibold px-4 py-2.5">{tx("Kriteria")}</th>
                {completed.map(e => (
                  <th key={e.id} className="px-4 py-2.5">
                    <div className="flex items-center gap-2 normal-case">
                      <Avatar name={e.name} color={e.avatarColor} size={22}/>
                      <span className="text-ink-700 dark:text-ink-200">{e.name?.split(' ')?.slice(0,2)?.join(' ')}</span>
                    </div>
                  </th>
                ))}
                <th className="text-left font-semibold px-4 py-2.5 bg-brand-50/60 dark:bg-brand-950/30 text-brand-700 dark:text-brand-300">{tx("Agregasi")}</th>
              </tr>
            </thead>
            <tbody>
              {c.criteria?.map((cr, ci) => (
                <tr key={cr.id} className="border-t border-ink-100 dark:border-ink-800">
                  <td className="px-4 py-2.5 font-semibold text-ink-800 dark:text-ink-100">{cr.name}</td>
                  {completed.map(e => {
                    const v = c.expertCriteriaWeights?.[e.id]?.[ci] || 0;
                    return (
                      <td key={e.id} className="px-4 py-2.5">
                        <div className="flex items-center gap-2">
                          <div className="flex-1 h-1.5 bg-ink-100 dark:bg-ink-800 rounded-full overflow-hidden">
                            <div className="h-full" style={{ width: `${v*100}%`, background: e.avatarColor }}/>
                          </div>
                          <span className="font-mono text-[11.5px] tabular-nums w-10 text-right">{(v*100).toFixed(0)}%</span>
                        </div>
                      </td>
                    );
                  })}
                  <td className="px-4 py-2.5 bg-brand-50/40 dark:bg-brand-950/20 font-mono font-semibold text-brand-700 dark:text-brand-300 text-right tabular-nums">{fmtPct(cr.weight)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Consistency heatmap */}
      <div>
        <h3 className="font-serif text-[18px] text-ink-900 dark:text-ink-50 mb-2">{tx("Heatmap Konsistensi (CR per Pakar)")}</h3>
        <div className="rounded-lg border border-ink-200 dark:border-ink-800 overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-ink-50/60 dark:bg-ink-950/40 text-[11.5px] uppercase tracking-wider text-ink-500">
                <th className="text-left font-semibold px-4 py-2.5">{tx("Pakar")}</th>
                {[tx("Kriteria"), tx('Harga (Alt)'), tx('Kualitas (Alt)'), 'Support (Alt)', tx('Reputasi (Alt)'), tx('Total CR')].map(h => (
                  <th key={h} className="px-4 py-2.5 text-left font-semibold">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {completed.map(e => {
                const seed = e.cr || 0;
                const cells = [seed, seed*0.8 + 0.02, seed*1.1, seed*0.9, seed*1.2, seed];
                return (
                  <tr key={e.id} className="border-t border-ink-100 dark:border-ink-800">
                    <td className="px-4 py-2.5">
                      <div className="flex items-center gap-2">
                        <Avatar name={e.name} color={e.avatarColor} size={26}/>
                        <span className="text-[13px] font-medium text-ink-800 dark:text-ink-100">{e.name}</span>
                      </div>
                    </td>
                    {cells.map((v, i) => {
                      const ok = v <= 0.10, warn = v > 0.10 && v <= 0.15;
                      const bg = ok ? 'rgba(16,185,129,' + (0.15 + (0.10-v)*1.5) + ')'
                              : warn ? 'rgba(245,158,11,' + (0.20 + (v-0.10)*3) + ')'
                                     : 'rgba(244,63,94,' + (0.20 + (v-0.15)*3) + ')';
                      return (
                        <td key={i} className="px-4 py-2.5">
                          <div className="rounded-md px-2.5 py-1.5 font-mono text-[12px] tabular-nums text-ink-800 dark:text-ink-50" style={{ background: bg }}>
                            {v.toFixed(3)}
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Scatter */}
      <div>
        <h3 className="font-serif text-[18px] text-ink-900 dark:text-ink-50 mb-2">{tx("Bobot Pakar vs Bobot Agregasi")}</h3>
        <Card className="p-4">
          <ResponsiveContainer width="100%" height={280}>
            <ScatterChart margin={{ top: 10, right: 24, bottom: 30, left: 10 }}>
              <CartesianGrid stroke="rgba(100,116,139,0.15)" strokeDasharray="3 3"/>
              <XAxis type="number" dataKey="x" name={tx("Pakar")} domain={[0, 0.5]} tickFormatter={fmtPct} stroke="currentColor" className="text-ink-500 text-[11px]" label={{ value: tx("Bobot per Pakar"), position: 'bottom', offset: 8, fill: '#64748b', fontSize: 11 }}/>
              <YAxis type="number" dataKey="y" name={tx("Agregasi")} domain={[0, 0.5]} tickFormatter={fmtPct} stroke="currentColor" className="text-ink-500 text-[11px]" label={{ value: tx("Bobot Agregasi"), angle:-90, position:'left', offset:0, fill:'#64748b', fontSize:11 }}/>
              <ZAxis range={[80, 80]}/>
              <ReferenceLine segment={[{x:0,y:0},{x:0.5,y:0.5}]} stroke="#94a3b8" strokeDasharray="4 4"/>
              <Tooltip cursor={{strokeDasharray:'3 3'}}
                contentStyle={{background:'rgba(15,23,42,0.95)',border:'none',borderRadius:8,color:'#fff',fontSize:12}}
                formatter={(v, k) => [fmtPct(v), k === 'x' ? tx("Pakar") : tx("Agregasi")]}
                labelFormatter={() => ''}
              />
              <Scatter data={scatter} fill="#6366f1">
                {scatter.map((d, i) => <Recharts.Cell key={i} fill={d.color}/>)}
              </Scatter>
            </ScatterChart>
          </ResponsiveContainer>
          <div className="flex items-center justify-center gap-4 text-[11.5px] text-ink-500 mt-1">
            <span>{tx("Garis diagonal = kesesuaian sempurna")}</span>
            <span className="flex items-center gap-3">
              {completed.map(e => (
                <span key={e.id} className="inline-flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full" style={{background:e.avatarColor}}/>{e.name.split(' ')[1] || e.name}
                </span>
              ))}
            </span>
          </div>
        </Card>
      </div>
    </div>
  );
}

function SensitivityTab({ c, overrides, setOverrides, normOverrides, ranked, baseRanked, criteriaWeights }) {
  useLanguage(); // subscribe so tx() copy re-renders on language change
  const altData = (ranked || []).map((a, i) => ({
    name: a.name, weight: a.score,
    color: ['#10b981','#6366f1','#0ea5e9','#94a3b8'][i] || '#94a3b8'
  }));

  const baseAltData = (baseRanked || []).map((a, i) => ({
    name: a.name, weight: a.score,
    color: ['#10b981','#6366f1','#0ea5e9','#94a3b8'][i] || '#94a3b8'
  }));

  // detect rank changes
  const rankChanged = (ranked || []).map((a, i) => (baseRanked || []).findIndex(b => b.id === a.id) !== i);
  const anyChanged = rankChanged.some(Boolean);

  return (
    <div className="space-y-6">
      {anyChanged && (
        <div className="rounded-lg bg-blue-50/60 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900 p-4">
          <div className="flex items-start gap-3">
            <Icon name="info" className="w-5 h-5 text-blue-600 dark:text-blue-400 mt-0.5"/>
            <div className="text-[13px] text-blue-900 dark:text-blue-200">
              <p className="font-semibold mb-1">{tx("Sensitivitas Terdeteksi")}</p>
              <p>{tx("Perubahan bobot menyebabkan")} {rankChanged.filter(Boolean).length} {tx("alternatif bergeser posisi. Lihat perbandingan di bawah untuk detail perubahan.")}</p>
            </div>
          </div>
        </div>
      )}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <div>
        <div className="flex items-center justify-between mb-3">
          <h3 className="font-serif text-[18px] text-ink-900 dark:text-ink-50">{tx("Atur Bobot Kriteria")}</h3>
          <Button variant="secondary" size="sm" icon="refresh" onClick={() => setOverrides(criteriaWeights?.map(cr => cr.weight || 0) || [])}>{tx("Reset ke Agregasi")}</Button>
        </div>
        <div className="space-y-4">
          {(criteriaWeights || []).map((cr, i) => (
            <div key={cr.id}>
              <div className="flex items-center justify-between mb-1.5">
                <div>
                  <div className="text-[13px] font-semibold text-ink-800 dark:text-ink-100">{cr.name}</div>
                  <div className="text-[11px] text-ink-500">{cr.description || ''}</div>
                </div>
                <div className="text-right">
                  <div className="font-mono text-[14px] tabular-nums text-brand-600">{fmtPct(normOverrides?.[i] || 0)}</div>
                  <div className="text-[10px] text-ink-400">{tx("basis:")} {fmtPct(cr.weight || 0)}</div>
                </div>
              </div>
              <input type="range" min="0.05" max="0.7" step="0.01" value={overrides?.[i] || 0}
                onChange={e => {
                  const next = [...(overrides || [])]; next[i] = +e.target.value; setOverrides(next);
                }} className="w-full"/>
            </div>
          ))}
        </div>
        <div className="mt-4 rounded-lg bg-ink-50/60 dark:bg-ink-950/40 border border-ink-200 dark:border-ink-800 p-3 text-[12px] text-ink-600 dark:text-ink-300">
          <span className="font-semibold text-ink-800 dark:text-ink-100">{tx("Tip:")}</span> {tx("Geser bobot untuk melihat bagaimana ranking berubah secara real-time. Bobot dinormalisasi otomatis.")}
        </div>
      </div>
      <div>
        <h3 className="font-serif text-[18px] text-ink-900 dark:text-ink-50 mb-3">{tx("Ranking Real-time (Saat Ini)")}</h3>
        <WeightBarChart data={altData} height={200}/>
        <div className="mt-3 space-y-2">
          {ranked.map((a, i) => {
            const baseIdx = baseRanked.findIndex(b => b.id === a.id);
            const moved = baseIdx - i;
            return (
              <div key={a.id} className="flex items-center gap-3 rounded-lg border border-ink-200 dark:border-ink-800 p-3">
                <span className="text-[20px] w-7 text-center">{i===0?'🥇':i===1?'🥈':i===2?'🥉':'·'}</span>
                <div className="flex-1 min-w-0">
                  <div className="text-[13.5px] font-semibold text-ink-900 dark:text-ink-50">{a.name}</div>
                  <div className="text-[11px] text-ink-500">{a.vendor}</div>
                </div>
                {moved !== 0 && (
                  <Badge tone={moved > 0 ? 'green' : 'red'}>
                    {moved > 0 ? '↑' : '↓'} {Math.abs(moved)}
                  </Badge>
                )}
                <span className="font-mono text-[14px] font-semibold text-brand-600 tabular-nums">{fmtPct(a.score)}</span>
              </div>
            );
          })}
        </div>
        {rankChanged.some(Boolean) && (
          <div className="mt-3 rounded-lg bg-amber-50/60 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 p-3 flex items-start gap-2 text-[12.5px] text-amber-800 dark:text-amber-200">
            <Icon name="warn" className="w-4 h-4 mt-0.5"/>
            <span>{tx("Perubahan bobot menyebabkan pergeseran ranking — keputusan ini sensitif terhadap bobot kriteria.")}</span>
          </div>
        )}
      </div>
      </div>

      {/* Base Ranking Comparison */}
      {anyChanged && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="order-last lg:order-first">
            <h3 className="font-serif text-[18px] text-ink-900 dark:text-ink-50 mb-3">{tx("Ranking Dasar (Agregasi)")}</h3>
            <WeightBarChart data={baseAltData} height={200}/>
            <div className="mt-3 space-y-2">
              {baseRanked.map((a, i) => (
                <div key={a.id} className="flex items-center gap-3 rounded-lg border border-ink-200 dark:border-ink-800 p-3 opacity-75">
                  <span className="text-[20px] w-7 text-center">{i===0?'🥇':i===1?'🥈':i===2?'🥉':'·'}</span>
                  <div className="flex-1 min-w-0">
                    <div className="text-[13.5px] font-semibold text-ink-900 dark:text-ink-50">{a.name}</div>
                    <div className="text-[11px] text-ink-500">{a.vendor}</div>
                  </div>
                  <span className="font-mono text-[14px] font-semibold text-ink-500 tabular-nums">{fmtPct(a.score)}</span>
                </div>
              ))}
            </div>
          </div>
          <div className="order-first lg:order-last">
            <h3 className="font-serif text-[18px] text-ink-900 dark:text-ink-50 mb-3">{tx("Ranking Baru (Dengan Penyesuaian)")}</h3>
            <WeightBarChart data={altData} height={200}/>
            <div className="mt-3 space-y-2">
              {ranked.map((a, i) => {
                const baseIdx = baseRanked.findIndex(b => b.id === a.id);
                const moved = baseIdx - i;
                return (
                  <div key={a.id} className={classNames(
                    'flex items-center gap-3 rounded-lg border p-3',
                    moved !== 0 ? 'border-blue-200 dark:border-blue-800 bg-blue-50/40 dark:bg-blue-950/20' : 'border-ink-200 dark:border-ink-800'
                  )}>
                    <span className="text-[20px] w-7 text-center">{i===0?'🥇':i===1?'🥈':i===2?'🥉':'·'}</span>
                    <div className="flex-1 min-w-0">
                      <div className="text-[13.5px] font-semibold text-ink-900 dark:text-ink-50">{a.name}</div>
                      <div className="text-[11px] text-ink-500">{a.vendor}</div>
                    </div>
                    {moved !== 0 && (
                      <Badge tone={moved > 0 ? 'green' : 'red'}>
                        {moved > 0 ? '↑' : '↓'} {Math.abs(moved)}
                      </Badge>
                    )}
                    <span className="font-mono text-[14px] font-semibold text-brand-600 tabular-nums">{fmtPct(a.score)}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
        )}
    </div>
  );
}

function ExportTab({ caseData, resultData }) {
  const { lang } = useLanguage(); // subscribe + locale for exported dates
  const [downloading, setDownloading] = useState(null);

  const handlePDFExport = async () => {
    if (!window.html2pdf) {
      alert(tx("PDF library tidak tersedia"));
      return;
    }

    setDownloading('pdf');
    try {
      const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
      const element = document.createElement('div');
      element.innerHTML = `
        <div style="font-family: Arial, sans-serif; padding: 20px; max-width: 800px;">
          <h1 style="margin-bottom: 10px;">${esc(caseData?.name) || tx("Hasil Agregasi")}</h1>
          <p style="color: #666; margin-bottom: 20px;">${tx('Metode:')} ${esc(methodLabel(caseData?.method)) || 'AHP'} | ${tx('Tanggal:')} ${esc(new Date().toLocaleDateString(lang === 'id' ? 'id-ID' : 'en-US'))}</p>

          <h2 style="margin-top: 30px; margin-bottom: 15px; font-size: 18px;">${tx('Ringkasan Eksekutif')}</h2>
          <p style="margin-bottom: 10px;"><strong>${tx('Rekomendasi Teratas:')}</strong> ${esc(resultData?.recommendation?.name) || 'N/A'}</p>
          <p style="margin-bottom: 10px;"><strong>${tx('Skor Kepercayaan:')}</strong> ${(resultData?.recommendation?.score * 100).toFixed(1)}%</p>
          <p style="margin-bottom: 20px;"><strong>${tx('Tingkat Konsistensi:')}</strong> ${(resultData?.consistencyRatio || 0).toFixed(3)} (${(resultData?.consistencyRatio || 0) <= 0.1 ? tx('✓ Konsisten') : tx('✗ Tidak Konsisten')})</p>

          <h2 style="margin-top: 30px; margin-bottom: 15px; font-size: 18px;">${tx('Peringkat Alternatif')}</h2>
          <table style="width: 100%; border-collapse: collapse; margin-bottom: 20px;">
            <thead>
              <tr style="background-color: #f0f0f0;">
                <th style="padding: 10px; text-align: left; border: 1px solid #ddd;">${tx('Peringkat')}</th>
                <th style="padding: 10px; text-align: left; border: 1px solid #ddd;">${tx('Alternatif')}</th>
                <th style="padding: 10px; text-align: right; border: 1px solid #ddd;">${tx('Skor')}</th>
              </tr>
            </thead>
            <tbody>
              ${(resultData?.alternativeScores || []).slice(0, 10).map((alt, i) => `
                <tr style="border-bottom: 1px solid #ddd;">
                  <td style="padding: 10px; border: 1px solid #ddd; text-align: center; font-weight: bold;">${i + 1}</td>
                  <td style="padding: 10px; border: 1px solid #ddd;">${esc(alt.name)}</td>
                  <td style="padding: 10px; border: 1px solid #ddd; text-align: right;">${(alt.score * 100).toFixed(2)}%</td>
                </tr>
              `).join('')}
            </tbody>
          </table>

          <h2 style="margin-top: 30px; margin-bottom: 15px; font-size: 18px;">${tx('Bobot Kriteria')}</h2>
          <table style="width: 100%; border-collapse: collapse;">
            <thead>
              <tr style="background-color: #f0f0f0;">
                <th style="padding: 10px; text-align: left; border: 1px solid #ddd;">${tx('Kriteria')}</th>
                <th style="padding: 10px; text-align: right; border: 1px solid #ddd;">${tx('Bobot')}</th>
              </tr>
            </thead>
            <tbody>
              ${(resultData?.criteriaWeights || []).map(crit => `
                <tr style="border-bottom: 1px solid #ddd;">
                  <td style="padding: 10px; border: 1px solid #ddd;">${esc(crit.name)}</td>
                  <td style="padding: 10px; border: 1px solid #ddd; text-align: right;">${(crit.weight * 100).toFixed(2)}%</td>
                </tr>
              `).join('')}
            </tbody>
          </table>

          <p style="margin-top: 30px; color: #999; font-size: 12px; text-align: center;">${tx('Laporan ini dibuat oleh Think Decision')}</p>
        </div>
      `;

      const opt = {
        margin: 10,
        filename: `${caseData?.name || (lang === 'id' ? 'hasil' : 'results')}-${new Date().toISOString().split('T')[0]}.pdf`,
        image: { type: 'jpeg', quality: 0.98 },
        html2canvas: { scale: 2 },
        jsPDF: { orientation: 'portrait', unit: 'mm', format: 'a4' }
      };

      window.html2pdf().set(opt).from(element).save();
    } catch (error) {
      console.error('PDF export error:', error);
      alert(tx("Gagal mengekspor PDF"));
    } finally {
      setDownloading(null);
    }
  };

  const handleJSONExport = async () => {
    try {
      const data = {
        case: caseData,
        results: resultData,
        exportedAt: new Date().toISOString()
      };
      const json = JSON.stringify(data, null, 2);
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${caseData?.name || (lang === 'id' ? 'hasil' : 'results')}-${new Date().toISOString().split('T')[0]}.json`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      console.error('JSON export error:', error);
      alert(tx("Gagal mengekspor JSON"));
    }
  };

  const [copiedMsg, setCopiedMsg] = useState("");

  const handleExcelExport = async () => {
    setDownloading('xlsx');
    try {
      const isId = lang === "id";
      const dateStr = new Date().toISOString().split("T")[0];
      const safeName = (caseData?.name || (isId ? "hasil" : "results")).replace(/[^a-zA-Z0-9_-]+/g, "_");
      const crVal = Number(resultData?.consistencyRatio || 0);

      const summaryRows = [
        [isId ? "Metrik" : "Metric", isId ? "Nilai" : "Value"],
        [isId ? "Nama Kasus" : "Case Name", caseData?.name || ""],
        [isId ? "Metode Analisis" : "Analysis Method", methodLabel(caseData?.method)],
        [isId ? "Tanggal Ekspor" : "Export Date", dateStr],
        [isId ? "Rekomendasi Teratas (#1)" : "Top Recommendation (#1)", resultData?.recommendation?.name || "-"],
        [isId ? "Skor Rekomendasi" : "Top Score", Number((resultData?.recommendation?.score || 0).toFixed(4))],
        ["Consistency Ratio (CR)", Number(crVal.toFixed(4))],
        [isId ? "Status Konsistensi" : "Consistency Status", crVal <= 0.10 ? (isId ? "Konsisten (<= 0.10)" : "Consistent (<= 0.10)") : (isId ? "Perlu Tinjauan (> 0.10)" : "Needs Review (> 0.10)")],
      ];

      const criteriaRows = [
        [isId ? "Peringkat" : "Rank", isId ? "Kriteria" : "Criterion", isId ? "Bobot (Desimal)" : "Weight (Decimal)", isId ? "Persentase (%)" : "Percentage (%)"],
        ...[...(resultData?.criteriaWeights || [])]
          .sort((a, b) => (b.weight || 0) - (a.weight || 0))
          .map((c, idx) => [idx + 1, c.name, Number((c.weight || 0).toFixed(4)), Number(((c.weight || 0) * 100).toFixed(2))]),
      ];

      const altScores = [...(resultData?.alternativeScores || [])].sort((a, b) => (b.score || 0) - (a.score || 0));
      const critCols = (resultData?.criteriaWeights || []).map(c => c.name);
      const hasLocal = altScores.some(a => a.localScores && Object.keys(a.localScores).length > 0);
      const altHeader = [
        isId ? "Peringkat" : "Rank",
        isId ? "Alternatif" : "Alternative",
        isId ? "Skor Global" : "Global Score",
        isId ? "Persentase (%)" : "Percentage (%)",
        ...(hasLocal ? critCols : []),
      ];
      const altRows = [
        altHeader,
        ...altScores.map((a, idx) => [
          idx + 1,
          a.name,
          Number((a.score || 0).toFixed(4)),
          Number(((a.score || 0) * 100).toFixed(2)),
          ...(hasLocal ? (resultData?.criteriaWeights || []).map(c => Number(((a.localScores?.[c.id] ?? a.localScores?.[c.name] ?? 0)).toFixed(4))) : []),
        ]),
      ];

      const expertsList = resultData?.expertResults || resultData?.experts || caseData?.experts || [];
      const expertRows = [
        [isId ? "Nama Pakar" : "Expert Name", "Email", isId ? "Status" : "Status", "CR", isId ? "Konsistensi" : "Consistency"],
        ...expertsList.map(ex => {
          const exCr = ex.cr ?? ex.consistencyRatio ?? ex.consistency_ratio ?? null;
          return [
            ex.name || ex.expertName || ex.users?.name || "-",
            ex.email || ex.users?.email || "-",
            ex.status || "submitted",
            exCr !== null && exCr !== undefined ? Number(Number(exCr).toFixed(4)) : "-",
            exCr !== null && exCr !== undefined ? (Number(exCr) <= 0.10 ? "OK (<=0.10)" : "Review (>0.10)") : "-",
          ];
        }),
      ];

      const sheets = [
        { name: isId ? "Ringkasan" : "Summary", rows: summaryRows },
        { name: isId ? "Bobot Kriteria" : "Criteria Weights", rows: criteriaRows },
        { name: isId ? "Peringkat Alternatif" : "Alternative Ranking", rows: altRows },
        { name: isId ? "Konsistensi Pakar" : "Expert Consistency", rows: expertRows },
      ];
      if (Array.isArray(resultData?.levelConsistency) && resultData.levelConsistency.length > 0) {
        sheets.push({
          name: isId ? "CR Per Level" : "Level CR",
          rows: [
            ["Level", "CR", isId ? "Status" : "Status"],
            ...resultData.levelConsistency.map(lv => [lv.label || lv.levelId, Number(Number(lv.cr || 0).toFixed(4)), Number(lv.cr || 0) <= 0.10 ? "OK (<=0.10)" : "Review (>0.10)"]),
          ],
        });
      }
      if (resultData?.supermatrix) {
        const sm = resultData.supermatrix;
        const smLabels = [
          "Goal",
          ...(caseData?.criteria || []).filter(x => !x.parent_criteria_id && (x.level === 1 || x.level === undefined)).map(x => x.name),
          ...(caseData?.alternatives || []).map(x => x.name),
        ];
        const matToRows = (mat) => [
          ["Node", ...mat.map((_, j) => smLabels[j] || `N${j + 1}`)],
          ...mat.map((row, i) => [smLabels[i] || `N${i + 1}`, ...row.map(v => Number(Number(v || 0).toFixed(4)))]),
        ];
        if (sm.unweighted) sheets.push({ name: "Unweighted Supermatrix", rows: matToRows(sm.unweighted) });
        if (sm.weighted) sheets.push({ name: "Weighted Supermatrix", rows: matToRows(sm.weighted) });
        if (sm.limit) sheets.push({ name: "Limit Supermatrix", rows: matToRows(sm.limit) });
      }
      window.downloadExcelWorkbook(`${safeName}_${dateStr}.xls`, sheets);
    } catch (error) {
      console.error("[ExcelExport] Error:", error);
      alert(tx("Gagal mengekspor Excel: ") + error.message);
    } finally {
      setDownloading(null);
    }
  };

  const buildHierarchySvgString = () => {
    const isId = lang === "id";
    const W = 1600, H = 960;
    const criteria = (resultData?.criteriaWeights?.length ? resultData.criteriaWeights : (caseData?.criteria || []).map(c => ({ id: c.id, name: c.name, weight: 0 })));
    const alts = [...(resultData?.alternativeScores?.length ? resultData.alternativeScores : (caseData?.alternatives || []).map(a => ({ id: a.id, name: a.name, score: 0 })))].sort((a, b) => (b.score || 0) - (a.score || 0));
    const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    const trunc = (s, max = 22) => String(s || "").length > max ? String(s).slice(0, max - 1) + "…" : String(s || "");

    const goalW = 360, goalH = 74, goalX = (W - goalW) / 2, goalY = 105;
    const critCount = Math.max(criteria.length, 1);
    const critW = Math.min(220, Math.floor((W - 140) / critCount) - 24);
    const critH = 76, critY = 310;
    const critStep = (W - 120) / critCount;

    const altCount = Math.max(alts.length, 1);
    const altW = Math.min(240, Math.floor((W - 140) / altCount) - 24);
    const altH = 86, altY = 560;
    const altStep = (W - 120) / altCount;

    const critCoords = criteria.map((c, i) => ({ x: 60 + i * critStep + (critStep - critW) / 2, y: critY, cx: 60 + i * critStep + critStep / 2, c }));
    const altCoords = alts.map((a, i) => ({ x: 60 + i * altStep + (altStep - altW) / 2, y: altY, cx: 60 + i * altStep + altStep / 2, a, rank: i + 1 }));

    let paths = "";
    critCoords.forEach(({ cx }) => {
      const midY = (goalY + goalH + critY) / 2;
      paths += `<path d="M ${W / 2} ${goalY + goalH} C ${W / 2} ${midY}, ${cx} ${midY}, ${cx} ${critY}" fill="none" stroke="#94A3B8" stroke-width="2" opacity="0.7"/>`;
    });
    critCoords.forEach(({ cx: ccx }) => {
      altCoords.forEach(({ cx: acx }) => {
        const midY = (critY + critH + altY) / 2;
        paths += `<path d="M ${ccx} ${critY + critH} C ${ccx} ${midY}, ${acx} ${midY}, ${acx} ${altY}" fill="none" stroke="#CBD5E1" stroke-width="1.25" opacity="0.65"/>`;
      });
    });

    const critNodes = critCoords.map(({ x, y, c }) => `
      <g>
        <rect x="${x}" y="${y}" width="${critW}" height="${critH}" rx="12" fill="#FFFFFF" stroke="#4F46E5" stroke-width="2"/>
        <text x="${x + critW / 2}" y="${y + 30}" text-anchor="middle" font-family="Inter,Segoe UI,Arial,sans-serif" font-size="14" font-weight="600" fill="#0F172A">${esc(trunc(c.name, 22))}</text>
        <text x="${x + critW / 2}" y="${y + 54}" text-anchor="middle" font-family="Inter,Segoe UI,Arial,sans-serif" font-size="13" font-weight="700" fill="#4F46E5">${((c.weight || 0) * 100).toFixed(1)}% (${(c.weight || 0).toFixed(3)})</text>
      </g>`).join("");

    const rankColors = ["#10B981", "#0EA5E9", "#F59E0B", "#64748B"];
    const altNodes = altCoords.map(({ x, y, a, rank }) => {
      const col = rankColors[Math.min(rank - 1, rankColors.length - 1)];
      return `
      <g>
        <rect x="${x}" y="${y}" width="${altW}" height="${altH}" rx="12" fill="${rank === 1 ? "#ECFDF5" : "#FFFFFF"}" stroke="${col}" stroke-width="${rank === 1 ? 2.5 : 1.75}"/>
        <rect x="${x + 10}" y="${y + 10}" width="32" height="22" rx="6" fill="${col}"/>
        <text x="${x + 26}" y="${y + 25}" text-anchor="middle" font-family="Inter,Segoe UI,Arial,sans-serif" font-size="11" font-weight="700" fill="#FFFFFF">#${rank}</text>
        <text x="${x + altW / 2}" y="${y + 44}" text-anchor="middle" font-family="Inter,Segoe UI,Arial,sans-serif" font-size="14" font-weight="600" fill="#0F172A">${esc(trunc(a.name, 22))}</text>
        <text x="${x + altW / 2}" y="${y + 68}" text-anchor="middle" font-family="Inter,Segoe UI,Arial,sans-serif" font-size="13" font-weight="700" fill="${col}">${((a.score || 0) * 100).toFixed(1)}% (${(a.score || 0).toFixed(3)})</text>
      </g>`;
    }).join("");

    const cr = Number(resultData?.consistencyRatio || 0);
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
      <rect width="${W}" height="${H}" fill="#FFFFFF"/>
      <text x="${W / 2}" y="46" text-anchor="middle" font-family="Inter,Segoe UI,Arial,sans-serif" font-size="24" font-weight="700" fill="#0F172A">${esc(caseData?.name || (isId ? "Hierarki Keputusan" : "Decision Hierarchy"))}</text>
      <text x="${W / 2}" y="74" text-anchor="middle" font-family="Inter,Segoe UI,Arial,sans-serif" font-size="13" fill="#64748B">${esc(methodLabel(caseData?.method))} · Consistency Ratio (CR): ${cr.toFixed(3)} (${cr <= 0.10 ? (isId ? "Konsisten" : "Consistent") : (isId ? "Perlu Tinjauan" : "Needs Review")})</text>
      <text x="60" y="${goalY + 42}" font-family="Inter,Segoe UI,Arial,sans-serif" font-size="12" font-weight="700" fill="#94A3B8">LEVEL 1 · GOAL</text>
      <text x="60" y="${critY + 42}" font-family="Inter,Segoe UI,Arial,sans-serif" font-size="12" font-weight="700" fill="#94A3B8">LEVEL 2 · ${isId ? "KRITERIA" : "CRITERIA"}</text>
      <text x="60" y="${altY + 48}" font-family="Inter,Segoe UI,Arial,sans-serif" font-size="12" font-weight="700" fill="#94A3B8">LEVEL 3 · ${isId ? "ALTERNATIF" : "ALTERNATIVES"}</text>
      ${paths}
      <rect x="${goalX}" y="${goalY}" width="${goalW}" height="${goalH}" rx="14" fill="#4F46E5"/>
      <text x="${W / 2}" y="${goalY + 30}" text-anchor="middle" font-family="Inter,Segoe UI,Arial,sans-serif" font-size="11" font-weight="600" fill="#E0E7FF" letter-spacing="1.2">DECISION GOAL</text>
      <text x="${W / 2}" y="${goalY + 53}" text-anchor="middle" font-family="Inter,Segoe UI,Arial,sans-serif" font-size="16" font-weight="700" fill="#FFFFFF">${esc(trunc(caseData?.name || "Goal", 34))}</text>
      ${critNodes}
      ${altNodes}
      <line x1="60" y1="885" x2="${W - 60}" y2="885" stroke="#E2E8F0" stroke-width="1"/>
      <text x="60" y="918" font-family="Inter,Segoe UI,Arial,sans-serif" font-size="12" fill="#64748B">Think Decision · ${esc(methodLabel(caseData?.method))} · Exported ${new Date().toLocaleDateString(isId ? "id-ID" : "en-US")}</text>
    </svg>`;
  };

  const handleSVGExport = () => {
    const svgStr = buildHierarchySvgString();
    const fname = `${(caseData?.name || "hierarchy").replace(/[^a-zA-Z0-9_-]+/g, "_")}-${new Date().toISOString().split("T")[0]}.svg`;
    if (typeof window.saveAppFile === "function") return window.saveAppFile(fname, svgStr, "image/svg+xml;charset=utf-8");
    const blob = new Blob([svgStr], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = fname;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handlePNGExport = async () => {
    setDownloading('png');
    try {
      const svgStr = buildHierarchySvgString();
      const svgBlob = new Blob([svgStr], { type: "image/svg+xml;charset=utf-8" });
      const url = URL.createObjectURL(svgBlob);
      const img = new Image();
      await new Promise((resolve, reject) => {
        img.onload = resolve;
        img.onerror = reject;
        img.src = url;
      });
      const canvas = document.createElement("canvas");
      canvas.width = 2400;
      canvas.height = 1440;
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "#FFFFFF";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      const fname = `${(caseData?.name || "hierarchy").replace(/[^a-zA-Z0-9_-]+/g, "_")}-${new Date().toISOString().split("T")[0]}.png`;
      const dataUrl = canvas.toDataURL("image/png");
      if (typeof window.saveAppFile === "function") {
        await window.saveAppFile(fname, dataUrl, "image/png");
      } else {
        const link = document.createElement("a");
        link.href = dataUrl;
        link.download = fname;
        link.click();
      }
    } catch (error) {
      console.error("[PNGExport] Error:", error);
      alert(tx("Gagal mengekspor PNG: ") + error.message);
    } finally {
      setDownloading(null);
    }
  };

  const handleCopyAcademicTable = async () => {
    const isId = lang === "id";
    const alts = [...(resultData?.alternativeScores || [])].sort((a, b) => (b.score || 0) - (a.score || 0));
    const crits = [...(resultData?.criteriaWeights || [])].sort((a, b) => (b.weight || 0) - (a.weight || 0));
    const lines = [
      `${caseData?.name || "Think Decision"} (${methodLabel(caseData?.method)}) | CR = ${(resultData?.consistencyRatio || 0).toFixed(4)}`,
      "",
      isId ? "Peringkat\tKriteria\tBobot\tPersentase" : "Rank\tCriterion\tWeight\tPercentage",
      ...crits.map((c, i) => `${i + 1}\t${c.name}\t${(c.weight || 0).toFixed(4)}\t${((c.weight || 0) * 100).toFixed(2)}%`),
      "",
      isId ? "Peringkat\tAlternatif\tSkor Global\tPersentase" : "Rank\tAlternative\tGlobal Score\tPercentage",
      ...alts.map((a, i) => `${i + 1}\t${a.name}\t${(a.score || 0).toFixed(4)}\t${((a.score || 0) * 100).toFixed(2)}%`),
    ].join("\n");
    try {
      await navigator.clipboard.writeText(lines);
      setCopiedMsg(isId ? "Tabel disalin — langsung Paste di Word / Excel!" : "Table copied — paste directly into Word / Excel!");
      setTimeout(() => setCopiedMsg(""), 3500);
    } catch (_) {}
  };

  const isId = lang === "id";
  const opts = [
    { id:"xlsx", title: isId ? "Workbook Excel Multi-Sheet (.xls)" : "Multi-Sheet Excel Workbook (.xls)", desc: isId ? "4 sheet rapi (Ringkasan, Bobot Kriteria, Peringkat Alternatif + skor lokal, Konsistensi Pakar CR)" : "4 structured sheets (Summary, Criteria Weights, Alternative Ranking + local scores, Expert CR)", icon:"grid", handler: handleExcelExport },
    { id:"png",  title: isId ? "Diagram Hierarki HD (PNG 2400px)" : "HD Hierarchy Diagram (PNG 2400px)", desc: isId ? "Diagram publikasi resolusi tinggi dengan bobot, peringkat, & CR — siap tempel di Bab IV" : "High-DPI publication diagram with weights, ranks, & CR — ready for thesis/paper", icon:"eye", handler: handlePNGExport },
    { id:"svg",  title: isId ? "Diagram Vektor (SVG)" : "Vector Diagram (SVG)", desc: isId ? "Gambar vektor tajam tanpa pecah untuk Word, LaTeX, atau jurnal internasional" : "Lossless vector diagram for Word, LaTeX, or journal manuscripts", icon:"branch", handler: handleSVGExport },
    { id:"pdf",  title: tx("Laporan PDF"), desc: tx("Ringkasan eksekutif + detail bobot, hierarki, & sensitivity (12 hal)"), icon:"file", handler: handlePDFExport },
    { id:"copy", title: isId ? "Salin Tabel ke Word / Excel" : "Copy Table for Word / Excel", desc: isId ? "Salin tabel bobot kriteria & peringkat alternatif siap tempel ke dokumen skripsi/tesis" : "Copy clean tab-separated weights & ranking tables straight to clipboard", icon:"check", handler: handleCopyAcademicTable },
    { id:"json", title: tx("Bundle JSON"), desc: tx("Seluruh konfigurasi & hasil — untuk dijalankan ulang di tools lain"), icon:"flask", handler: handleJSONExport },
  ];

  return (
    <div className="space-y-3">
      {copiedMsg && (
        <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-[12.5px] font-medium text-emerald-700 dark:text-emerald-300">
          {copiedMsg}
        </div>
      )}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {opts.map(o => (
          <Card key={o.id} interactive className="p-4 flex items-start gap-3">
            <span className="w-10 h-10 grid place-items-center rounded-lg bg-brand-50 dark:bg-brand-950/40 text-brand-600 dark:text-brand-400 shrink-0"><Icon name={o.icon}/></span>
            <div className="flex-1 min-w-0">
              <div className="text-[13.5px] font-semibold text-ink-900 dark:text-ink-50">{o.title}</div>
              <div className="text-[12px] text-ink-500 dark:text-ink-400 leading-snug mt-0.5">{o.desc}</div>
            </div>
            <Button
              size="sm"
              icon={downloading === o.id ? "loading" : "download"}
              onClick={() => o.handler && o.handler()}
              disabled={!o.handler || downloading !== null}
              data-testid={`export-btn-${o.id}`}
            >
              {downloading === o.id ? (isId ? "Memproses..." : "Processing...") : (o.id === "copy" ? (isId ? "Salin" : "Copy") : tx("Unduh"))}
            </Button>
          </Card>
        ))}
      </div>
    </div>
  );
}
function ExpertDiscrepancyTab({ data, expertsData }) {
  useLanguage(); // subscribe so tx() copy re-renders on language change
  if (!data || data.status === 'no_data') {
    return (
      <div className="p-8 text-center">
        <p className="text-ink-500">{tx("Belum ada data divergensi expert tersedia")}</p>
      </div>
    );
  }

  const experts = data?.experts || [];
  const criteria = data?.criteria || [];

  return (
    <div className="space-y-6">
      {/* Expert CR & Status */}
      <div>
        <h3 className="font-serif text-[18px] text-ink-900 dark:text-ink-50 mb-4">{tx("Status Konsistensi Pakar")}</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {experts.map(e => (
            <Card key={e.id} className="p-4">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-full grid place-items-center" style={{ background: e.avatarColor }}>
                  <span className="text-white text-[12px] font-bold">{e.name.charAt(0)}</span>
                </div>
                <div className="flex-1 min-w-0">
                  <div className="font-semibold text-ink-800 dark:text-ink-100">{e.name}</div>
                  <div className="text-[11px] text-ink-500 truncate">{e.email}</div>
                  <div className="mt-2">
                    <div className="text-[12px] font-mono">{tx("CR:")} {e.cr.toFixed(3)}</div>
                    <div className={classNames('text-[11px] font-semibold', e.cr <= 0.1 ? 'text-emerald-600' : e.cr <= 0.15 ? 'text-amber-600' : 'text-rose-600')}>
                      {e.crStatus}
                    </div>
                  </div>
                </div>
              </div>
            </Card>
          ))}
        </div>
      </div>

      {/* Criteria Divergence Analysis */}
      <div>
        <h3 className="font-serif text-[18px] text-ink-900 dark:text-ink-50 mb-4">{tx("Analisis Divergensi per Kriteria")}</h3>
        <div className="space-y-3">
          {criteria.map(c => (
            <Card key={c.id} className="p-4">
              <div className="flex items-start justify-between gap-4">
                <div className="flex-1">
                  <div className="font-semibold text-ink-800 dark:text-ink-100 mb-2">{c.name}</div>
                  <div className="grid grid-cols-2 gap-2 text-[12px]">
                    <div>
                      <span className="text-ink-500">{tx("Mean:")}</span>
                      <span className="ml-2 font-mono">{(c.mean * 100).toFixed(1)}%</span>
                    </div>
                    <div>
                      <span className="text-ink-500">{tx("Std Dev:")}</span>
                      <span className="ml-2 font-mono">{(c.stdDev * 100).toFixed(2)}%</span>
                    </div>
                    <div>
                      <span className="text-ink-500">{tx("Min:")}</span>
                      <span className="ml-2 font-mono">{(c.min * 100).toFixed(1)}%</span>
                    </div>
                    <div>
                      <span className="text-ink-500">{tx("Max:")}</span>
                      <span className="ml-2 font-mono">{(c.max * 100).toFixed(1)}%</span>
                    </div>
                  </div>
                </div>
                <div className="text-right">
                  <div className={classNames('inline-block px-3 py-1 rounded-full text-[12px] font-semibold',
                    c.divergence === 'HIGH' ? 'bg-red-100 dark:bg-red-950/40 text-red-700 dark:text-red-300' :
                    c.divergence === 'MEDIUM' ? 'bg-amber-100 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300' :
                    'bg-emerald-100 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
                  )}>
                    {c.divergence === 'HIGH' ? '⚠️ Tinggi' : c.divergence === 'MEDIUM' ? '◐ Sedang' : '✓ Rendah'}
                  </div>
                  <div className="text-[11px] text-ink-500 mt-2">{tx("Divergensi")}</div>
                </div>
              </div>

              {/* Mini bar chart showing expert weights for this criteria */}
              <div className="mt-3 flex items-end gap-1 h-16">
                {experts.map(e => {
                  const weight = e.weights?.[criteria.indexOf(c)] || 0;
                  const heightPct = Math.max(weight * 100, 5);
                  return (
                    <div
                      key={e.id}
                      className="flex-1 rounded-t transition"
                      style={{
                        height: `${heightPct}%`,
                        background: e.avatarColor,
                        opacity: 0.8
                      }}
                      title={`${e.name}: ${(weight * 100).toFixed(1)}%`}
                    />
                  );
                })}
              </div>
              <div className="mt-2 flex justify-between text-[10px] text-ink-400">
                <span>0%</span>
                <span>100%</span>
              </div>
            </Card>
          ))}
        </div>
      </div>

      {/* Expert Weight Matrix Table */}
      <div>
        <h3 className="font-serif text-[18px] text-ink-900 dark:text-ink-50 mb-3">{tx("Matrix Bobot Kriteria per Pakar")}</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-[12px] border border-ink-200 dark:border-ink-800">
            <thead>
              <tr className="bg-ink-50/60 dark:bg-ink-950/40">
                <th className="p-2 text-left font-semibold text-ink-700 dark:text-ink-200 border-b border-ink-200 dark:border-ink-800">{tx("Kriteria")}</th>
                {experts.map(e => (
                  <th key={e.id} className="p-2 text-center font-semibold border-b border-ink-200 dark:border-ink-800">
                    <div className="w-6 h-6 rounded-full mx-auto" style={{ background: e.avatarColor }}/>
                    <div className="text-[10px] mt-1 truncate">{e.name.substring(0, 8)}</div>
                  </th>
                ))}
                <th className="p-2 text-center font-semibold border-b border-ink-200 dark:border-ink-800 bg-brand-50/40 dark:bg-brand-950/20">Mean</th>
              </tr>
            </thead>
            <tbody>
              {criteria.map((c, ci) => (
                <tr key={c.id} className="border-b border-ink-100 dark:border-ink-800">
                  <td className="p-2 font-medium text-ink-700 dark:text-ink-200">{c.name}</td>
                  {experts.map(e => {
                    const weight = e.weights?.[ci] || 0;
                    const diff = Math.abs(weight - c.mean);
                    const isHigh = diff > c.stdDev;
                    return (
                      <td
                        key={e.id}
                        className={classNames('p-2 text-center font-mono',
                          isHigh ? 'bg-red-50 dark:bg-red-950/20 text-red-700 dark:text-red-300' : ''
                        )}
                      >
                        {(weight * 100).toFixed(1)}%
                      </td>
                    );
                  })}
                  <td className="p-2 text-center font-mono bg-brand-50/40 dark:bg-brand-950/20 font-semibold text-brand-700 dark:text-brand-300">
                    {(c.mean * 100).toFixed(1)}%
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="mt-2 text-[11px] text-ink-500">
          <span className="inline-block px-2 py-1 bg-red-50 dark:bg-red-950/20 text-red-700 dark:text-red-300 rounded mr-2">{tx("Merah = Outlier")}</span>
         {tx("Sel berwarna merah menunjukkan pakar yang nilainya >1 std dev dari rata-rata")}
        </div>
      </div>

      {/* Summary Insights */}
      <Card className="p-4 border-l-4 border-brand-600 bg-brand-50/30 dark:bg-brand-950/20">
        <div className="text-[13px] text-ink-800 dark:text-ink-100">
          <div className="font-semibold mb-2">📊 Insights</div>
          <ul className="space-y-1 text-[12px]">
            <li>{tx("✓ Total pakar:")} {experts.length}</li>
            <li>{tx("✓ Pakar dengan CR konsisten (≤0.10):")} {experts.filter(e => e.cr <= 0.1).length}/{experts.length}</li>
            <li>{tx("⚠️ Kriteria dengan divergensi tinggi:")} {criteria.filter(c => c.divergence === 'HIGH').length}</li>
            <li className="text-amber-700 dark:text-amber-300">{tx("Rekomendasi:")} {criteria.filter(c => c.divergence === 'HIGH').length > 0 ? tx("Pertimbangkan diskusi dengan pakar untuk kriteria yang divergen") : tx("Konsensus pakar cukup baik")}</li>
          </ul>
        </div>
      </Card>
    </div>
  );
}

Object.assign(window, { CreatorDashboard, CaseWizard, CaseDetail, CreatorResults, CREATOR_NAV, CasesView, ExpertsView, LibraryView, SettingsView });
