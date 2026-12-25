/* Auth screens — landing, dual login, register */

function Landing({ go }) {
  const { t, lang } = useLanguage();
  return (
    <div className="min-h-screen flex flex-col">
      {/* Top nav */}
      <header className="px-4 sm:px-8 lg:px-16 py-5 flex items-center justify-between">
        <Logo />
        <div className="flex items-center gap-2">
          <LanguageSwitchButton/>
          <Button variant="ghost" size="sm" onClick={() => go({ screen: 'login-creator' })}>{t('landing.signIn')}</Button>
          <Button size="sm" iconRight="arrowR" onClick={() => go({ screen: 'register' })}>{t('landing.tryFree')}</Button>
        </div>
      </header>

      <main className="flex-1 grid lg:grid-cols-2 gap-8 px-8 lg:px-16 py-10 items-center">
        <div className="max-w-xl">
          <h1 className="font-display text-[34px] sm:text-[48px] lg:text-[68px] leading-[0.98] tracking-tight text-ink-900 dark:text-ink-50 mt-0">
            {/* key remounts on language change so the word-cycle index resets
                (EN and ID sentences have different word counts). */}
            <TrueFocus
              key={lang}
              sentence={t('landing.headline')}
              blurAmount={3}
              borderColor="#6366f1"
              animationDuration={0.4}
              pauseBetweenAnimations={1.2}
            />
          </h1>
          <p className="text-[16px] text-ink-600 dark:text-ink-300 leading-relaxed mt-5">
            <b>Think Decision</b> {t('landing.lead')}
          </p>
          <div className="flex flex-wrap gap-3 mt-8">
            <Button size="lg" iconRight="arrowR" onClick={() => go({ screen: 'login-creator' })}>{t('landing.loginCreator')}</Button>
            <Button size="lg" variant="secondary" icon="users" onClick={() => go({ screen: 'login-expert' })}>{t('landing.loginExpert')}</Button>
          </div>
        </div>

        {/* Eye-catching elegant hero */}
        <div className="relative flex justify-center items-center min-h-[520px]">
          <div className="absolute inset-10 rounded-full bg-gradient-to-br from-brand-400/30 via-brand-500/10 to-transparent blur-3xl"/>
          <div className="absolute right-8 top-8 w-40 h-40 rounded-full bg-gradient-to-br from-emerald-400/20 to-transparent blur-2xl"/>
          <div className="relative w-full max-w-md anim-float">
            <div className="absolute -inset-1 rounded-3xl bg-gradient-to-br from-brand-500/20 to-transparent blur-xl"/>
            <Card className="relative p-8 shadow-2xl shadow-brand-900/10 backdrop-blur-sm hover:shadow-2xl hover:shadow-brand-600/20 transition-all duration-300">
              <div className="mb-6">
                <span className="text-[10.5px] uppercase tracking-[0.2em] text-ink-500">{t('landing.workflow')}</span>
              </div>
              <ol className="space-y-5">
                {[
                  { n:'01', t: t('landing.step1Title'), d: t('landing.step1Desc'), c:'#6366f1' },
                  { n:'02', t: t('landing.step2Title'), d: t('landing.step2Desc'), c:'#0ea5e9' },
                  { n:'03', t: t('landing.step3Title'), d: t('landing.step3Desc'), c:'#10b981' },
                ].map((s) => (
                  <li key={s.n} className="flex items-start gap-4 group">
                    <span className="font-display text-[34px] leading-none text-ink-200 dark:text-ink-700 tabular-nums w-12 group-hover:text-brand-500 transition">{s.n}</span>
                    <div className="flex-1 pb-5 border-b border-ink-100 dark:border-ink-800 last:border-0 last:pb-0">
                      <div className="flex items-center gap-2">
                        <span className="font-display text-[22px] leading-tight text-ink-900 dark:text-ink-50">{s.t}</span>
                        <span className="w-2 h-2 rounded-full" style={{ background: s.c }}/>
                      </div>
                      <p className="text-[13px] text-ink-500 dark:text-ink-400 mt-0.5">{s.d}</p>
                    </div>
                  </li>
                ))}
              </ol>
              <div className="mt-7 pt-5 border-t border-ink-100 dark:border-ink-800 flex items-center gap-3">
                <div className="flex -space-x-2">
                  {['#6366f1','#0ea5e9','#10b981','#f59e0b'].map((c,i) => (
                    <span key={i} style={{background:c}} className="w-7 h-7 rounded-full border-2 border-white dark:border-ink-900"/>
                  ))}
                </div>
                <div className="text-[12px] text-ink-500 dark:text-ink-400">
                  {t('landing.sameCanvas')}
                </div>
              </div>
            </Card>
            <div className="absolute -top-4 -left-6 px-3 py-1.5 rounded-full bg-white dark:bg-ink-900 border border-ink-200 dark:border-ink-700 shadow-lg text-[11.5px] font-semibold text-brand-700 dark:text-brand-300">AHP</div>
            <div className="absolute top-1/3 -right-5 px-3 py-1.5 rounded-full bg-white dark:bg-ink-900 border border-ink-200 dark:border-ink-700 shadow-lg text-[11.5px] font-semibold text-sky-600 dark:text-sky-400">ANP</div>
            <div className="absolute -bottom-3 -right-2 px-3 py-1.5 rounded-full bg-white dark:bg-ink-900 border border-ink-200 dark:border-ink-700 shadow-lg text-[11.5px] font-semibold text-emerald-600 dark:text-emerald-400">Fuzzy</div>
          </div>
        </div>
      </main>

      {!(typeof window !== "undefined" && window.__TAURI_INTERNALS__) && (
        <section className="px-8 lg:px-16 pb-10" data-testid="desktop-download-card">
          <Card className="p-6 sm:p-7 border border-brand-200/70 dark:border-brand-900/60 bg-gradient-to-br from-brand-50/70 via-white to-sky-50/50 dark:from-brand-950/30 dark:via-ink-900 dark:to-sky-950/20 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="max-w-xl">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-brand-100 dark:bg-brand-950/60 text-brand-700 dark:text-brand-300">
                {t("landing.downloadBadge")}
              </span>
              <h2 className="font-display text-[22px] sm:text-[26px] text-ink-900 dark:text-ink-50 mt-2.5">
                {t("landing.downloadTitle")}
              </h2>
              <p className="text-[13.5px] text-ink-600 dark:text-ink-300 mt-1 leading-relaxed">
                {t("landing.downloadDesc")}
              </p>
            </div>
            <div className="flex flex-wrap gap-3 shrink-0">
              <a
                href="https://github.com/thabedtholibb/thinkdecision/releases"
                target="_blank"
                rel="noopener noreferrer"
                data-testid="download-windows"
                className="flex items-center gap-3 px-4 py-3 rounded-xl bg-ink-900 dark:bg-white text-white dark:text-ink-900 hover:bg-brand-600 dark:hover:bg-brand-100 shadow-sm transition"
              >
                <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M3 5.5L10.5 4.4V11.5H3V5.5ZM11.5 4.2L21 3V11.5H11.5V4.2ZM3 12.5H10.5V19.6L3 18.5V12.5ZM11.5 12.5H21V21L11.5 19.8V12.5Z"/></svg>
                <div className="text-left leading-tight">
                  <div className="text-[13px] font-semibold">{t("landing.downloadWindows")}</div>
                  <div className="text-[11px] opacity-75">{t("landing.downloadWindowsSub")}</div>
                </div>
              </a>
              <a
                href="https://github.com/thabedtholibb/thinkdecision/releases"
                target="_blank"
                rel="noopener noreferrer"
                data-testid="download-macos"
                className="flex items-center gap-3 px-4 py-3 rounded-xl bg-white dark:bg-ink-800 text-ink-900 dark:text-ink-50 border border-ink-200 dark:border-ink-700 hover:border-brand-500 shadow-sm transition"
              >
                <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M16.365 1.43c0 1.14-.493 2.27-1.177 3.08-.744.9-1.99 1.57-2.987 1.57-.12 0-.23-.02-.3-.03-.01-.06-.04-.22-.04-.39 0-1.15.572-2.27 1.206-2.98.804-.94 2.142-1.64 3.248-1.68.03.13.05.28.05.43zm4.565 15.71c-.03.07-.463 1.58-1.518 3.12-.945 1.34-1.94 2.71-3.43 2.71-1.517 0-1.9-.88-3.63-.88-1.698 0-2.302.91-3.67.91-1.377 0-2.332-1.26-3.428-2.8-1.287-1.82-2.323-4.63-2.323-7.28 0-4.28 2.797-6.55 5.552-6.55 1.448 0 2.675.95 3.6.95.865 0 2.222-1.01 3.902-1.01.613 0 2.886.06 4.374 2.19-.13.09-2.383 1.37-2.383 4.19 0 3.26 2.854 4.42 2.955 4.45z"/></svg>
                <div className="text-left leading-tight">
                  <div className="text-[13px] font-semibold">{t("landing.downloadMac")}</div>
                  <div className="text-[11px] text-ink-500 dark:text-ink-400">{t("landing.downloadMacSub")}</div>
                </div>
              </a>
            </div>
          </Card>
        </section>
      )}

      <footer className="px-8 lg:px-16 py-4 border-t border-ink-200 dark:border-ink-800 text-[12px] text-ink-500 flex items-center justify-between">
        <span>© 2026 Think Decision</span>
      </footer>
    </div>
  );
}

// Loading Modal dengan Animated Clock
function LoadingModal() {
  const { t } = useLanguage();
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm anim-fade">
      <div className="bg-white dark:bg-ink-900 rounded-2xl p-8 shadow-2xl flex flex-col items-center gap-4 anim-scale-in">
        <div className="relative w-16 h-16">
          <svg
            className="w-full h-full animate-spin text-brand-600"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <circle cx="12" cy="12" r="9" strokeWidth="2" opacity="0.25" />
            <path strokeWidth="2" d="M12 2a10 10 0 010 20 10 10 0 010-20z" opacity="0" />
            <path
              strokeWidth="2"
              d="M12 6v6l4 2"
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity="0.8"
            />
          </svg>
          <div className="absolute inset-0 rounded-full border-4 border-transparent border-t-brand-600/30 border-r-brand-600/30 animate-pulse" />
        </div>
        <div className="text-center">
          <p className="font-medium text-ink-900 dark:text-ink-50">{t('loading.signingIn')}</p>
          <p className="text-[12px] text-ink-500 dark:text-ink-400 mt-1">{t('loading.verifying')}</p>
        </div>
      </div>
    </div>
  );
}

// Target-language label is a proper noun (doesn't translate), so it's a
// plain lookup here, not routed through t(). Shared with TopBar's switcher.
const LANGUAGE_SWITCH_LABEL = { en: 'ID', id: 'EN' };
const LANGUAGE_SWITCH_TITLE = { en: 'Switch to Bahasa Indonesia', id: 'Switch to English' };

function LanguageSwitchButton({ className = '' }) {
  const { lang, toggleLanguage } = useLanguage();
  return (
    <button
      onClick={toggleLanguage}
      className={`h-8 px-2.5 grid place-items-center rounded-lg border border-ink-200 dark:border-ink-700 hover:bg-ink-50 dark:hover:bg-ink-800 text-ink-600 dark:text-ink-300 text-[11px] font-semibold tracking-wide ${className}`}
      title={LANGUAGE_SWITCH_TITLE[lang]}
    >
      {LANGUAGE_SWITCH_LABEL[lang]}
    </button>
  );
}

// Auth shell — split layout
function AuthShell({ accent = 'brand', children, side }) {
  return (
    <div className="min-h-screen grid lg:grid-cols-[1fr_520px]">
      <div className={
        accent === 'brand'
          ? 'hidden lg:flex flex-col justify-between p-12 relative overflow-hidden bg-gradient-to-br from-brand-700 to-brand-950 text-white'
          : 'hidden lg:flex flex-col justify-between p-12 relative overflow-hidden bg-gradient-to-br from-emerald-700 to-emerald-950 text-white'
      }>
        <div className="inline-flex w-fit px-4 py-3 rounded-xl bg-white shadow-lg">
          <Logo/>
        </div>
        <div className="space-y-6">
          {side}
        </div>
        <div className="text-[12px] opacity-70">© 2026 Think Decision</div>
        <div className="absolute -bottom-24 -right-24 w-72 h-72 rounded-full bg-white/5"/>
        <div className="absolute -top-24 -right-12 w-48 h-48 rounded-full bg-white/5"/>
      </div>
      <div className="relative flex items-center justify-center p-8 bg-white dark:bg-ink-950">
        <LanguageSwitchButton className="absolute top-4 right-4"/>
        <div className="w-full max-w-sm">{children}</div>
      </div>
    </div>
  );
}

function GoogleSignInButton({ role = "creator", onSuccess, onError }) {
  const { t } = useLanguage();
  const [busy, setBusy] = useState(false);
  const handleGoogle = async () => {
    setBusy(true);
    try {
      const res = await window.authService.loginWithGoogle(role);
      const user = res?.data?.user || res?.data;
      if (user && onSuccess) onSuccess(user);
    } catch (err) {
      if (onError) onError(err?.message || "Google sign-in failed");
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="mt-4">
      <div className="relative my-4 flex items-center justify-center">
        <div className="border-t border-ink-200 dark:border-ink-800 w-full"/>
        <span className="px-3 text-[11.5px] uppercase tracking-wider text-ink-400 bg-white dark:bg-ink-950">{t("auth.orContinueWith")}</span>
        <div className="border-t border-ink-200 dark:border-ink-800 w-full"/>
      </div>
      <button
        type="button"
        disabled={busy}
        onClick={handleGoogle}
        data-testid="btn-google-login"
        className="w-full h-11 px-4 rounded-xl border border-ink-200 dark:border-ink-700 bg-white dark:bg-ink-900 hover:bg-ink-50 dark:hover:bg-ink-800 text-ink-800 dark:text-ink-100 text-[13.5px] font-semibold flex items-center justify-center gap-2.5 transition disabled:opacity-50"
      >
        <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
          <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"/>
          <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z"/>
          <path fill="#FBBC05" d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z"/>
          <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z"/>
        </svg>
        <span>{busy ? t("loading.signingIn") : t("auth.continueWithGoogle")}</span>
      </button>
    </div>
  );
}

function OfflineWorkspaceBox({ role = "creator", onEnter, onSwitchOnline }) {
  const { t } = useLanguage();
  return (
    <div className="p-5 rounded-2xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/70 dark:bg-emerald-950/20 space-y-4" data-testid="offline-login-box">
      <div>
        <div className="text-[14px] font-semibold text-emerald-900 dark:text-emerald-200">{t("auth.offlineModeTitle")}</div>
        <p className="text-[12.5px] text-emerald-800/80 dark:text-emerald-300/80 mt-1 leading-relaxed">{t("auth.offlineModeDesc")}</p>
      </div>
      <Button full size="lg" iconRight="arrowR" onClick={onEnter} data-testid="btn-enter-local-workspace">
        {role === "expert" ? t("auth.enterLocalExpert") : t("auth.enterLocalCreator")}
      </Button>
      <button
        type="button"
        onClick={onSwitchOnline}
        data-testid="btn-switch-online-login"
        className="w-full py-2 text-[12px] font-semibold text-brand-700 dark:text-brand-300 hover:underline"
      >
        {t("auth.switchToOnline")}
      </button>
    </div>
  );
}
function LoginCreator({ go }) {
  const { login } = useAuth();
  const { t } = useLanguage();
  const [isLocalMode, setIsLocalMode] = useState(() => Boolean(window.desktopService?.isTauri?.() && window.desktopService?.getMode?.() === "local"));
  const [googleErr, setGoogleErr] = useState("");
  const enterLocalCreator = async () => {
    const res = await window.authService.loginCreator("local@thinkdecision.app", "");
    const user = res?.data || {};
    login({ role: "creator", ...user });
    go({ screen: "creator-dashboard", role: "creator" });
  };

  const form = useFormValidation(
    { email: '', password: '', remember: false },
    {
      email: [window.validators.required, window.validators.email],
      password: window.validators.required,
    },
    async (values, { setSubmitting, setErrors }) => {
      try {
        const response = await window.authService.loginCreator(values.email, values.password);
        const user = response.data || {};
        // Role is server truth — the login endpoint already filters role='creator',
        // so a non-creator role here means something is wrong; refuse loudly.
        if (user.role && user.role !== 'creator') {
          setErrors({ submit: t('loginCreator.notCreator') });
          setSubmitting(false);
          return;
        }
        login({ role: 'creator', ...user });
        go({
          screen: 'creator-dashboard',
          role: 'creator'
        });
      } catch (error) {
        setErrors({ submit: t('loginCreator.invalid') });
        go({ toast: { message: t('loginCreator.invalid'), type: 'error' } });
        setSubmitting(false);
      }
    }
  );
  return (
    <>
      {form.isSubmitting && <LoadingModal />}
      <AuthShell side={
        <div>
          <h2 className="font-serif text-[44px] leading-[1.05]">{t('loginCreator.sideTitle')}</h2>
          <p className="text-white/80 text-[15px] mt-3 max-w-sm">
            {t('loginCreator.sideBody')}
          </p>
          <ul className="space-y-2 mt-6 text-[13.5px] text-white/85">
            {[t('loginCreator.feature1'), t('loginCreator.feature2'), t('loginCreator.feature3')].map(f => (
              <li key={f} className="flex items-center gap-2"><Icon name="check" className="w-4 h-4"/>{f}</li>
            ))}
          </ul>
        </div>
      }>
        <Badge tone="brand" icon="user">{t('loginCreator.badge')}</Badge>
        <h1 className="font-serif text-[34px] mt-3 mb-1 text-ink-900 dark:text-ink-50">{t('loginCreator.title')}</h1>
        <p className="text-[13.5px] text-ink-500 mb-6">{t('loginCreator.subtitle')}</p>
        {isLocalMode ? (
          <OfflineWorkspaceBox
            role="creator"
            onEnter={enterLocalCreator}
            onSwitchOnline={() => { window.desktopService?.setMode?.("online"); setIsLocalMode(false); }}
          />
        ) : (
          <>
        <form onSubmit={form.handleSubmit} className="space-y-3.5">
          <FormField
            name="email"
            label={t('auth.email')}
            type="email"
            placeholder={t('auth.emailPlaceholder')}
            value={form.values.email}
            onChange={form.handleChange}
            onBlur={form.handleBlur}
            error={form.errors.email}
            touched={form.touched.email}
            autoComplete="email"
            required
          />
          <FormField
            name="password"
            label={t('auth.password')}
            type="password"
            placeholder="••••••••"
            value={form.values.password}
            onChange={form.handleChange}
            onBlur={form.handleBlur}
            error={form.errors.password}
            touched={form.touched.password}
            autoComplete="current-password"
            required
          />
          <div className="flex items-center justify-between text-[12px]">
            <label className="inline-flex items-center gap-2">
              <input type="checkbox" name="remember" checked={form.values.remember} onChange={form.handleChange} className="accent-brand-600"/>
              {t('auth.rememberMe')}
            </label>
            <a className="text-brand-600 hover:underline" href="#" onClick={e=>e.preventDefault()}>{t('auth.forgotPassword')}</a>
          </div>
          {form.submitError && (
            <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-900/30 text-[13px] text-rose-700 dark:text-rose-300">
              {form.submitError}
            </div>
          )}
          <Button type="submit" full size="lg" iconRight="arrowR" disabled={form.isSubmitting}>{form.isSubmitting ? t('loading.signingIn') : t('landing.loginCreator')}</Button>
        </form>
            {googleErr && (
              <div className="mt-3 p-3 rounded-lg bg-rose-50 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-900/30 text-[12.5px] text-rose-700 dark:text-rose-300">{googleErr}</div>
            )}
            <GoogleSignInButton
              role="creator"
              onSuccess={(u) => { const r = u.role || "creator"; login({ role: r, ...u }); const needsProfile = !u.institution || u.institution === "Google Account"; go({ screen: needsProfile ? "complete-profile" : (r === "expert" ? "expert-dashboard" : "creator-dashboard"), role: r }); }}
              onError={(msg) => setGoogleErr(msg)}
            />
          </>
        )}
        <div className="text-center text-[12.5px] text-ink-500 mt-6">
          {t('loginCreator.noAccount')} <a className="text-brand-600 font-medium hover:underline" href="#" onClick={e=>{e.preventDefault();go({screen:'register'});}}>{t('loginCreator.registerHere')}</a>
        </div>
        <div className="text-center text-[12px] mt-3">
          {t('loginCreator.areYouExpert')} <a className="text-emerald-600 font-medium hover:underline" href="#" onClick={e=>{e.preventDefault();go({screen:'login-expert'});}}>{t('loginCreator.expertLogin')}</a>
        </div>
        <div className="mt-6 text-center"><a href="#" onClick={e=>{e.preventDefault();go({screen:'landing'});}} className="text-[12px] text-ink-500 hover:underline">{t('auth.backHome')}</a></div>
      </AuthShell>
    </>
  );
}

function LoginExpert({ go }) {
  const { login } = useAuth();
  const { t } = useLanguage();
  const [isLocalMode, setIsLocalMode] = useState(() => Boolean(window.desktopService?.isTauri?.() && window.desktopService?.getMode?.() === "local"));
  const [googleErr, setGoogleErr] = useState("");
  const enterLocalExpert = async () => {
    const res = await window.authService.loginExpert("local@thinkdecision.app", "");
    const user = res?.data || {};
    login({ role: "expert", ...user });
    go({ screen: "expert-dashboard", role: "expert" });
  };

  const form = useFormValidation(
    { email: '', password: '', remember: false },
    {
      email: [window.validators.required, window.validators.email],
      password: window.validators.required,
    },
    async (values, { setSubmitting, setErrors }) => {
      try {
        const response = await window.authService.loginExpert(values.email, values.password);
        const user = response.data || {};
        if (user.role && user.role !== 'expert') {
          setErrors({ submit: t('loginExpert.notExpert') });
          setSubmitting(false);
          return;
        }
        login({ role: 'expert', ...user });
        go({
          screen: 'expert-dashboard',
          role: 'expert'
        });
      } catch (error) {
        setErrors({ submit: t('loginExpert.invalid') });
        go({ toast: { message: t('loginExpert.invalid'), type: 'error' } });
        setSubmitting(false);
      }
    }
  );

  return (
    <>
      {form.isSubmitting && <LoadingModal />}
      <AuthShell accent="emerald" side={
        <div>
          <h2 className="font-serif text-[44px] leading-[1.05]">{t('loginExpert.sideTitle1')}<br/>{t('loginExpert.sideTitle2')}</h2>
          <p className="text-white/80 text-[15px] mt-3 max-w-sm">
            {t('loginExpert.sideBody')}
          </p>
        </div>
      }>
        <Badge tone="green" icon="users">{t('loginExpert.badge')}</Badge>
        <h1 className="font-serif text-[34px] mt-3 mb-1 text-ink-900 dark:text-ink-50">{t('loginExpert.title')}</h1>
        <p className="text-[13.5px] text-ink-500 mb-6">{t('loginExpert.subtitle')}</p>
        {isLocalMode ? (
          <OfflineWorkspaceBox
            role="expert"
            onEnter={enterLocalExpert}
            onSwitchOnline={() => { window.desktopService?.setMode?.("online"); setIsLocalMode(false); }}
          />
        ) : (
          <>
        <form onSubmit={form.handleSubmit} className="space-y-3.5">
          <FormField
            name="email"
            label={t('loginExpert.emailLabel')}
            type="email"
            placeholder={t('auth.emailPlaceholder')}
            value={form.values.email}
            onChange={form.handleChange}
            onBlur={form.handleBlur}
            error={form.errors.email}
            touched={form.touched.email}
            autoComplete="email"
            required
          />
          <FormField
            name="password"
            label={t('loginExpert.passwordLabel')}
            type="password"
            placeholder="••••••••"
            value={form.values.password}
            onChange={form.handleChange}
            onBlur={form.handleBlur}
            error={form.errors.password}
            touched={form.touched.password}
            helperText={t('loginExpert.passwordHelper')}
            autoComplete="current-password"
            required
          />
          {form.submitError && (
            <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-900/30 text-[13px] text-rose-700 dark:text-rose-300">
              {form.submitError}
            </div>
          )}
          <Button type="submit" variant="success" full size="lg" iconRight="arrowR" disabled={form.isSubmitting}>{form.isSubmitting ? t('loading.signingIn') : t('landing.loginExpert')}</Button>
        </form>
            {googleErr && (
              <div className="mt-3 p-3 rounded-lg bg-rose-50 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-900/30 text-[12.5px] text-rose-700 dark:text-rose-300">{googleErr}</div>
            )}
            <GoogleSignInButton
              role="expert"
              onSuccess={(u) => { login({ role: u.role || "expert", ...u }); go({ screen: u.role === "creator" ? "creator-dashboard" : "expert-dashboard", role: u.role || "expert" }); }}
              onError={(msg) => setGoogleErr(msg)}
            />
          </>
        )}
        <div className="text-center text-[12.5px] text-ink-500 mt-6">
          {t('loginExpert.areYouCreator')} <a className="text-brand-600 font-medium hover:underline" href="#" onClick={e=>{e.preventDefault();go({screen:'login-creator'});}}>{t('loginExpert.creatorLogin')}</a>
        </div>
        <div className="mt-6 text-center"><a href="#" onClick={e=>{e.preventDefault();go({screen:'landing'});}} className="text-[12px] text-ink-500 hover:underline">{t('auth.backHome')}</a></div>
      </AuthShell>
    </>
  );
}

function RegisterCreator({ go }) {
  const { login } = useAuth();
  const { t } = useLanguage();
  const [f, setF] = useState({ name:'', inst:'', email:'', pw:'', pw2:'' });
  const [errs, setErrs] = useState({});
  const [loading, setLoading] = useState(false);

  const validate = () => {
    const e = {};
    if (!f.name.trim()) e.name = t('register.nameRequired');
    if (!f.inst.trim()) e.inst = t('register.institutionRequired');
    if (!/^[\w.+-]+@[\w-]+\.[\w.-]+$/.test(f.email)) e.email = t('register.emailInvalid');
    if (f.pw.length < 6) e.pw = t('register.passwordMin');
    if (f.pw !== f.pw2) e.pw2 = t('register.passwordMismatch');
    setErrs(e); return !Object.keys(e).length;
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!validate()) return;

    setLoading(true);

    try {
      const response = await window.authService.registerCreator({
        name: f.name,
        institution: f.inst,
        email: f.email,
        password: f.pw,
        defaultMethod: 'AHP'
      });
      const user = response.data || {};
      login({ role: 'creator', ...user });
      go({
        screen: 'creator-dashboard',
        role: 'creator',
        user: { role: 'creator', ...user }
      });
    } catch (error) {
      setErrs({ submit: error.message || t('register.failed') });
      console.error('Register error:', error);
    } finally {
      setLoading(false);
    }
  };
  return (
    <AuthShell side={
      <div>
        <h2 className="font-serif text-[44px] leading-[1.05]">{t('register.sideTitle1')}<br/>{t('register.sideTitle2')}</h2>
        <p className="text-white/80 text-[15px] mt-3 max-w-sm">
          {t('register.sideBody')}
        </p>
      </div>
    }>
      <h1 className="font-serif text-[32px] mb-1 text-ink-900 dark:text-ink-50">{t('register.title')}</h1>
      <p className="text-[13.5px] text-ink-500 mb-5">{t('register.subtitle')}</p>
      <form onSubmit={submit} className="space-y-3.5">
        <Input label={t('register.fullName')} icon="user" placeholder={t('register.namePlaceholder')} value={f.name} error={errs.name} onChange={e=>setF({...f, name:e.target.value})}/>
        <Input label={t('register.institution')} icon="book" placeholder={t('register.institutionPlaceholder')} value={f.inst} error={errs.inst} onChange={e=>setF({...f, inst:e.target.value})}/>
        <Input label={t('auth.email')} icon="mail" placeholder={t('auth.emailPlaceholder')} value={f.email} error={errs.email} onChange={e=>setF({...f, email:e.target.value})}/>
        <div className="grid grid-cols-2 gap-3">
          <Input label={t('auth.password')} icon="lock" type="password" value={f.pw} error={errs.pw} onChange={e=>setF({...f, pw:e.target.value})}/>
          <Input label={t('register.confirm')} icon="lock" type="password" value={f.pw2} error={errs.pw2} onChange={e=>setF({...f, pw2:e.target.value})}/>
        </div>
        {errs.submit && <div className="text-[12px] text-rose-600">{errs.submit}</div>}
        <Button type="submit" full size="lg" iconRight="arrowR" disabled={loading}>{loading ? t('register.submitting') : t('register.submit')}</Button>
      </form>
      <div className="text-center text-[12.5px] text-ink-500 mt-5">
        {t('register.haveAccount')} <a className="text-brand-600 font-medium hover:underline" href="#" onClick={e=>{e.preventDefault();go({screen:'login-creator'});}}>{t('register.signIn')}</a>
      </div>
      <div className="mt-4 text-center"><a href="#" onClick={e=>{e.preventDefault();go({screen:'landing'});}} className="text-[12px] text-ink-500 hover:underline">{t('auth.back')}</a></div>
    </AuthShell>
  );
}

function CompleteProfile({ go, user }) {
  const { login, logout } = useAuth();
  const { t } = useLanguage();
  const [f, setF] = useState({
    name: user?.name || '',
    inst: (user?.institution && user.institution !== 'Google Account') ? user.institution : '',
    pw: '',
    pw2: '',
  });
  const [errs, setErrs] = useState({});
  const [loading, setLoading] = useState(false);

  const validate = () => {
    const e = {};
    if (!f.name.trim()) e.name = t('register.nameRequired');
    if (!f.inst.trim()) e.inst = t('register.institutionRequired');
    if (f.pw.length < 6) e.pw = t('register.passwordMin');
    if (f.pw !== f.pw2) e.pw2 = t('register.passwordMismatch');
    setErrs(e);
    return !Object.keys(e).length;
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!validate()) return;
    setLoading(true);
    try {
      const response = await window.authService.completeProfile({
        name: f.name.trim(),
        institution: f.inst.trim(),
        password: f.pw,
      });
      const updated = response?.data || { ...user, name: f.name.trim(), institution: f.inst.trim() };
      const targetRole = updated.role || user?.role || 'creator';
      login({ role: targetRole, ...updated });
      go({
        screen: targetRole === 'expert' ? 'expert-dashboard' : 'creator-dashboard',
        role: targetRole,
        toast: t('completeProfile.success'),
      });
    } catch (error) {
      setErrs({ submit: error?.message || t('completeProfile.failed') });
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell accent={user?.role === 'expert' ? 'emerald' : 'brand'} side={
      <div>
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 text-[11.5px] font-semibold mb-4">{t('completeProfile.badge')}</div>
        <h2 className="font-serif text-[44px] leading-[1.05]">{t('completeProfile.sideTitle1')}<br/>{t('completeProfile.sideTitle2')}</h2>
        <p className="text-white/80 text-[15px] mt-3 max-w-sm">{t('completeProfile.sideBody')}</p>
      </div>
    }>
      <div data-testid="complete-profile-screen">
        <h1 className="font-serif text-[30px] mb-1 text-ink-900 dark:text-ink-50">{t('completeProfile.title')}</h1>
        <p className="text-[13.5px] text-ink-500 mb-5">{t('completeProfile.subtitle')}</p>
        {user?.email && (
          <div className="mb-4 px-3.5 py-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/50 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-[11px] font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-300">{t('completeProfile.verifiedEmail')}</div>
              <div className="text-[13.5px] font-medium text-ink-900 dark:text-ink-50 truncate">{user.email}</div>
            </div>
            <Icon name="check" className="w-4 h-4 text-emerald-600 shrink-0"/>
          </div>
        )}
        <form onSubmit={submit} className="space-y-3.5">
          <Input label={t('register.fullName')} icon="user" placeholder={t('register.namePlaceholder')} value={f.name} error={errs.name} onChange={e=>setF({...f, name:e.target.value})}/>
          <Input label={t('register.institution')} icon="book" placeholder={t('register.institutionPlaceholder')} value={f.inst} error={errs.inst} onChange={e=>setF({...f, inst:e.target.value})}/>
          <div className="grid grid-cols-2 gap-3">
            <Input label={t('auth.password')} icon="lock" type="password" value={f.pw} error={errs.pw} onChange={e=>setF({...f, pw:e.target.value})}/>
            <Input label={t('register.confirm')} icon="lock" type="password" value={f.pw2} error={errs.pw2} onChange={e=>setF({...f, pw2:e.target.value})}/>
          </div>
          <p className="text-[11.5px] text-ink-500 -mt-1">{t('completeProfile.passwordHelper')}</p>
          {errs.submit && <div className="text-[12px] text-rose-600">{errs.submit}</div>}
          <Button type="submit" full size="lg" iconRight="arrowR" disabled={loading} data-testid="btn-complete-profile-submit">{loading ? t('completeProfile.submitting') : t('completeProfile.submit')}</Button>
        </form>
        <div className="mt-5 text-center">
          <a href="#" onClick={e=>{e.preventDefault(); logout(); go({screen:"landing", role:null});}} className="text-[12px] text-ink-500 hover:underline">{t('auth.backHome')}</a>
        </div>
      </div>
    </AuthShell>
  );
}

Object.assign(window, { Landing, LoginCreator, LoginExpert, RegisterCreator, CompleteProfile });
