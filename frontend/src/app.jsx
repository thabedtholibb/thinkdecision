/* App shell — screen state, URL hash routing, theme, toast, mounts everything */
/* Now using AppContext for global state management */

const CREATOR_TABS = ['dashboard', 'cases', 'experts', 'library', 'settings'];

function routeToHash(r) {
  if (!r || !r.screen || r.screen === 'landing') return '#/';
  switch (r.screen) {
    case 'login-creator':     return '#/login';
    case 'login-expert':      return '#/expert/login';
    case 'register':          return '#/register';
    case 'complete-profile':  return '#/complete-profile';
    case 'creator-dashboard': {
      const tab = CREATOR_TABS.includes(r.tab) ? r.tab : 'dashboard';
      return tab === 'dashboard' ? '#/dashboard' : `#/${tab}`;
    }
    case 'creator-tutorial':  return '#/tutorial';
    case 'wizard':            return r.caseId ? `#/cases/${encodeURIComponent(r.caseId)}/edit` : '#/cases/new';
    case 'caseDetail':        return r.caseId ? `#/cases/${encodeURIComponent(r.caseId)}` : '#/cases';
    case 'results':           return r.caseId ? `#/cases/${encodeURIComponent(r.caseId)}/results` : '#/cases';
    case 'expert-dashboard':  return '#/expert/dashboard';
    case 'expert-tutorial':   return '#/expert/tutorial';
    case 'expert-fill':       return r.caseId ? `#/expert/cases/${encodeURIComponent(r.caseId)}` : '#/expert/dashboard';
    default:                  return '#/';
  }
}

function hashToRoute(rawHash) {
  if (!rawHash || !rawHash.startsWith('#/')) return null;
  const path = rawHash.slice(1).split('?')[0].replace(/\/+$/, '') || '/';
  if (path === '/') return { screen: 'landing', caseId: null, tab: null };
  if (path === '/login') return { screen: 'login-creator', caseId: null, tab: null };
  if (path === '/expert/login') return { screen: 'login-expert', caseId: null, tab: null };
  if (path === '/register') return { screen: 'register', caseId: null, tab: null };
  if (path === '/complete-profile') return { screen: 'complete-profile', caseId: null, tab: null };
  if (path === '/dashboard') return { screen: 'creator-dashboard', caseId: null, tab: 'dashboard' };
  if (path === '/cases') return { screen: 'creator-dashboard', caseId: null, tab: 'cases' };
  if (path === '/experts') return { screen: 'creator-dashboard', caseId: null, tab: 'experts' };
  if (path === '/library') return { screen: 'creator-dashboard', caseId: null, tab: 'library' };
  if (path === '/settings') return { screen: 'creator-dashboard', caseId: null, tab: 'settings' };
  if (path === '/tutorial') return { screen: 'creator-tutorial', caseId: null, tab: null };
  if (path === '/cases/new') return { screen: 'wizard', caseId: null, tab: null };
  if (path === '/expert/dashboard') return { screen: 'expert-dashboard', caseId: null, tab: null };
  if (path === '/expert/tutorial') return { screen: 'expert-tutorial', caseId: null, tab: null };
  let m;
  if ((m = path.match(/^\/cases\/([^/]+)\/edit$/))) return { screen: "wizard", caseId: decodeURIComponent(m[1]), tab: null };
  if ((m = path.match(/^\/cases\/([^/]+)\/results$/))) return { screen: "results", caseId: decodeURIComponent(m[1]), tab: null };
  if ((m = path.match(/^\/cases\/([^/]+)$/))) return { screen: "caseDetail", caseId: decodeURIComponent(m[1]), tab: null };
  if ((m = path.match(/^\/expert\/cases\/([^/]+)$/))) return { screen: "expert-fill", caseId: decodeURIComponent(m[1]), tab: null };
  return null;
}

function AppContent() {
  const [route, setRoute] = useState(() => {
    const fromHash = hashToRoute(window.location.hash);
    if (fromHash) return { role: null, ...fromHash };
    // Desktop app always opens on the Landing (Beranda) screen on fresh launch
    // instead of restoring a protected screen that bounces to the login page.
    if (typeof window !== 'undefined' && window.__TAURI_INTERNALS__) {
      return { screen: 'landing', role: null, caseId: null, tab: null };
    }
    try {
      const saved = JSON.parse(localStorage.getItem('decideai:route') || 'null');
      if (saved && saved.screen) return saved;
    } catch {}
    return { screen: 'landing', role: null, caseId: null, tab: null };
  });
  const [toast, setToast] = useState(null);
  const [isTransitioning, setIsTransitioning] = useState(false);

  // Use context for auth and theme
  const { user, isAuthenticated, authChecked, role, logout } = useAuth();
  const { isDark, toggleTheme } = useTheme();

  // Route guard: protected screens require a server-confirmed session with the
  // matching role. Backend stays authoritative; this only decides what renders.
  const CREATOR_SCREENS = ['creator-dashboard', 'wizard', 'caseDetail', 'results', 'creator-tutorial'];
  const EXPERT_SCREENS = ['expert-dashboard', 'expert-fill', 'expert-tutorial'];

  // Handle Google OAuth callback redirect: route new users to CompleteProfile,
  // returning users directly into their dashboard, or surface any OAuth error.
  useEffect(() => {
    if (!authChecked) return;
    if (window.__DECIDEAI_GOOGLE_ERROR__) {
      const msg = window.__DECIDEAI_GOOGLE_ERROR__;
      delete window.__DECIDEAI_GOOGLE_ERROR__;
      go({ screen: 'login-creator', toast: { message: msg, type: 'error' } });
      return;
    }
    if (isAuthenticated && window.__DECIDEAI_GOOGLE_AUTH__) {
      const g = window.__DECIDEAI_GOOGLE_AUTH__;
      delete window.__DECIDEAI_GOOGLE_AUTH__;
      const needsProfile = g.newUser || !user?.institution || user?.institution === 'Google Account';
      if (needsProfile) {
        go({ screen: 'complete-profile', role });
      } else {
        go({ screen: role === 'expert' ? 'expert-dashboard' : 'creator-dashboard', role });
      }
    }
  }, [authChecked, isAuthenticated, role, user]);

  useEffect(() => {
    if (!authChecked) return;
    const screen = route.screen;
    if (screen === 'complete-profile') {
      if (!isAuthenticated) go({ screen: 'login-creator' });
    } else if (CREATOR_SCREENS.includes(screen)) {
      if (!isAuthenticated) go({ screen: 'login-creator' });
      else if (role !== 'creator') go({ screen: 'expert-dashboard' });
    } else if (EXPERT_SCREENS.includes(screen)) {
      if (!isAuthenticated) go({ screen: 'login-expert' });
      else if (role !== 'expert') go({ screen: 'creator-dashboard' });
    }
  }, [authChecked, isAuthenticated, role, route.screen]);

  // Per-screen params (caseId/tab) must be passed on every navigation. Merging
  // them into the previous route leaked the last edited case: "+ Buat Kasus
  // Baru" sent no caseId, yet the wizard re-loaded the case you edited before.
  // Only carry them over for same-screen updates (e.g. a toast).
  const nextRoute = (prev, next) => {
    if (!next.screen) return { ...prev, ...next };
    return { screen: next.screen, role: prev.role, caseId: null, tab: null, method: null, template: null, ...next };
  };

  // Define go first with smooth transition
  const go = useCallback((next) => {
    // If navigating to different screen, trigger fade out
    if (next.screen && next.screen !== route.screen) {
      setIsTransitioning(true);
      // Wait for fade out animation, then change route
      setTimeout(() => {
        setRoute(prev => nextRoute(prev, next));
        setIsTransitioning(false);
      }, 120);
    } else {
      setRoute(prev => nextRoute(prev, next));
    }

    if (next.toast) {
      const toastObj = typeof next.toast === 'string'
        ? { message: next.toast, type: 'success' }
        : next.toast;
      setToast(toastObj);
      setTimeout(() => setToast(null), 3500);
    }
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [route.screen]);

  // Keep URL hash and localStorage in sync with current route
  const hasSyncedHashRef = useRef(false);
  useEffect(() => {
    try { localStorage.setItem('decideai:route', JSON.stringify(route)); } catch {}
    const targetHash = routeToHash(route);
    if (window.location.hash !== targetHash && !window.location.hash.includes("googleToken=")) {
      if (!hasSyncedHashRef.current) {
        window.history.replaceState(null, "", targetHash);
      } else {
        window.history.pushState(null, "", targetHash);
      }
    }
    hasSyncedHashRef.current = true;
  }, [route]);

  // Support browser Back / Forward navigation via hashchange & popstate
  useEffect(() => {
    const syncFromHash = () => {
      const parsed = hashToRoute(window.location.hash);
      if (!parsed) return;
      setRoute(prev => {
        if (prev.screen === parsed.screen && prev.caseId === parsed.caseId && (prev.tab || null) === (parsed.tab || null)) return prev;
        return { ...prev, ...parsed };
      });
    };
    window.addEventListener('hashchange', syncFromHash);
    window.addEventListener('popstate', syncFromHash);
    return () => {
      window.removeEventListener('hashchange', syncFromHash);
      window.removeEventListener('popstate', syncFromHash);
    };
  }, []);

  useEffect(() => {
    const handleTokenExpired = () => {
      logout();
      // Splash/landing dan halaman auth adalah layar publik — sesi mati di
      // sini bukan alasan untuk navigasi paksa. Biarkan pengguna melihat
      // landing dulu; guard di bawah yang mengantar ke login saat mereka
      // membuka layar proteksi.
      const PUBLIC_SCREENS = ['landing', 'login-creator', 'login-expert', 'register'];
      if (PUBLIC_SCREENS.includes(route.screen)) return;
      const isExpert = role === 'expert';
      go({
        screen: isExpert ? 'login-expert' : 'login-creator',
        role: null
      });
    };

    window.addEventListener('auth:expired', handleTokenExpired);
    return () => window.removeEventListener('auth:expired', handleTokenExpired);
  }, [role, logout, go, route.screen]);

  useEffect(() => {
    const onToast = (e) => {
      const detail = e?.detail;
      if (!detail) return;
      setToast(typeof detail === "string" ? { message: detail, type: "success" } : detail);
      setTimeout(() => setToast(null), 4000);
    };
    window.addEventListener("decideai:toast", onToast);
    return () => window.removeEventListener("decideai:toast", onToast);
  }, []);
  const onToggleTheme = toggleTheme;
  const onSwitchRole = () => {
    if (role === 'creator') {
      go({ screen: 'login-expert', role: null });
    } else {
      go({ screen: 'login-creator', role: null });
    }
  };

  const theme = isDark ? 'dark' : 'light';
  const props = { go, theme, onToggleTheme, onSwitchRole, user, caseId: route.caseId, tab: route.tab, initialMethod: route.method, initialTemplate: route.template };

  let view = null;
  if (!authChecked) {
    view = <div className="min-h-screen grid place-items-center bg-ink-50 dark:bg-ink-950"><p className="text-[13px] text-ink-500">{tx('Memeriksa sesi...')}</p></div>;
  } else switch (route.screen) {
    case 'landing':            view = <ErrorBoundary><Landing {...props}/></ErrorBoundary>; break;
    case 'login-creator':      view = <ErrorBoundary><LoginCreator {...props}/></ErrorBoundary>; break;
    case 'login-expert':       view = <ErrorBoundary><LoginExpert {...props}/></ErrorBoundary>; break;
    case 'register':           view = <ErrorBoundary><RegisterCreator {...props}/></ErrorBoundary>; break;
    case 'complete-profile':   view = <ErrorBoundary><CompleteProfile {...props}/></ErrorBoundary>; break;
    case 'creator-dashboard':  view = <ErrorBoundary><CreatorDashboard {...props}/></ErrorBoundary>; break;
    case 'creator-tutorial':   view = <ErrorBoundary><TutorialPage {...props} role="creator"/></ErrorBoundary>; break;
    case 'wizard':             view = <ErrorBoundary><CaseWizard {...props}/></ErrorBoundary>; break;
    case 'caseDetail':         view = <ErrorBoundary><CaseDetail {...props}/></ErrorBoundary>; break;
    case 'results':            view = <ErrorBoundary><CreatorResults {...props}/></ErrorBoundary>; break;
    case 'expert-dashboard':   view = <ErrorBoundary><ExpertDashboard {...props}/></ErrorBoundary>; break;
    case 'expert-tutorial':    view = <ErrorBoundary><TutorialPage {...props} role="expert"/></ErrorBoundary>; break;
    case 'expert-fill':        view = <ErrorBoundary><ExpertFill {...props}/></ErrorBoundary>; break;
    default:                   view = <ErrorBoundary><Landing {...props}/></ErrorBoundary>;
  }

  return (
    <>
      <div className={classNames(
        'transition-opacity duration-150',
        isTransitioning ? 'opacity-0' : 'opacity-100 anim-fade'
      )}>
        {view}
      </div>
      {isAuthenticated && <CommandPalette go={go} role={role} onToggleTheme={onToggleTheme} />}
      {toast && (
        <div className={classNames(
          'fixed left-1/2 z-[100] pointer-events-none anim-fade',
          toast.type === 'error' ? 'bottom-6' : 'top-1/2 -translate-y-1/2'
        )}>
          <div className={classNames(
            'px-6 py-4 rounded-xl text-white text-[14px] font-medium shadow-xl flex items-center gap-3 pointer-events-auto -translate-x-1/2 backdrop-blur-sm border',
            toast.type === 'error'
              ? 'bg-rose-600/90 shadow-rose-900/40 border-rose-500/50'
              : 'bg-emerald-600/90 shadow-emerald-900/40 border-emerald-500/50'
          )}>
            <div className={classNames(
              'w-6 h-6 rounded-full flex items-center justify-center shrink-0',
              toast.type === 'error'
                ? 'bg-rose-500/30'
                : 'bg-emerald-500/30'
            )}>
              <Icon name={toast.type === 'error' ? 'x' : 'check'} className="w-4 h-4"/>
            </div>
            <div>
              <p className="font-semibold">{typeof toast === 'string' ? toast : toast.message}</p>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

// Root App with AppProvider wrapper
function App() {
  return (
    <AppProvider>
      <AppContent />
    </AppProvider>
  );
}

ReactDOM.createRoot(document.getElementById('root')).render(<App/>);
