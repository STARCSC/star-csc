import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import { ArrowLeft, ExternalLink, Eye, EyeOff, KeyRound, LogIn, ShieldAlert } from 'lucide-react';
import firebaseConfig from '../firebase-applet-config.json';
import { auth, googleProvider } from './lib/firebase';
import { DEFAULT_SITE_SETTINGS } from './data/defaults';
import {
  CSC_REPLACED_FLAG,
  getCsc48ServiceItems,
  hasMigratedToCsc48,
} from './data/cscServicesData';
import {
  FaqItem,
  GENERATED_IMAGES,
  NoticeItem,
  PRIMARY_ADMIN_EMAIL,
  ServiceItem,
  SiteSettings,
} from './types';
import {
  checkAdminDocExists,
  fetchPublicFaqs,
  fetchPublicNotices,
  fetchPublicServices,
  subscribeSiteSettings,
} from './services/firestoreService';
import { ErrorBoundary } from './components/ErrorBoundary';
import { PublicPortal } from './components/PublicPortal';

const AdminDashboard = lazy(() =>
  import('./components/admin/AdminDashboard').then((mod) => ({ default: mod.AdminDashboard }))
);

function AppContent() {
  const [view, setView] = useState<'public' | 'admin'>('public');

  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [checkingRole, setCheckingRole] = useState(false);
  const [loginBusy, setLoginBusy] = useState(false);
  const [loginError, setLoginError] = useState('');
  const [emailAuthDisabled, setEmailAuthDisabled] = useState(false);
  const [showUsersLink, setShowUsersLink] = useState(false);
  const [adminLoginId, setAdminLoginId] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [settings, setSettings] = useState<SiteSettings>(DEFAULT_SITE_SETTINGS);
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [notices, setNotices] = useState<NoticeItem[]>([]);
  const [faqs, setFaqs] = useState<FaqItem[]>([]);
  const [publicLoading, setPublicLoading] = useState(true);

  useEffect(() => {
    document.documentElement.lang = 'hi';
    const unsubscribe = subscribeSiteSettings((next) => {
      setSettings(next);
      document.title = `${next.shopName} — डिजिटल नागरिक सेवाएं`;
    });
    return unsubscribe;
  }, []);

  const loadPublicCatalog = useCallback(async () => {
    setPublicLoading(true);
    try {
      const [svc, ntc, fq] = await Promise.all([
        fetchPublicServices(),
        fetchPublicNotices(),
        fetchPublicFaqs(),
      ]);
      setServices(svc);
      setNotices(ntc);
      setFaqs(fq);
    } catch {
      // Errors logged via handleFirestoreError
    } finally {
      setPublicLoading(false);
    }
  }, []);

  const publicDisplayServices: ServiceItem[] = (() => {
    let alreadyMigratedFlag = false;
    try {
      alreadyMigratedFlag =
        typeof window !== 'undefined' && window.localStorage.getItem(CSC_REPLACED_FLAG) === '1';
    } catch {
      // Incognito / strict WebView browsers may block localStorage access
    }
    if (alreadyMigratedFlag || hasMigratedToCsc48(services)) {
      return services;
    }
    return getCsc48ServiceItems();
  })();

  useEffect(() => {
    void loadPublicCatalog();
  }, [loadPublicCatalog]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (!nextUser) {
        setIsAdmin(false);
        setCheckingRole(false);
        setAuthReady(true);
        return;
      }

      const emailLower = (nextUser.email || '').toLowerCase();
      if (nextUser.emailVerified && emailLower === PRIMARY_ADMIN_EMAIL.toLowerCase()) {
        setIsAdmin(true);
        setCheckingRole(false);
        setAuthReady(true);
        return;
      }

      setCheckingRole(true);
      try {
        const allowed = await checkAdminDocExists(nextUser.uid);
        setIsAdmin(allowed);
      } catch {
        setIsAdmin(false);
      } finally {
        setCheckingRole(false);
        setAuthReady(true);
      }
    });
    return unsubscribe;
  }, []);

  const handlePasswordSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');
    setEmailAuthDisabled(false);
    setShowUsersLink(false);
    const rawId = adminLoginId.trim();
    if (!rawId || !adminPassword) {
      setLoginError('कृपया एडमिन आईडी (मोबाइल/ईमेल) और पासवर्ड दोनों दर्ज करें।');
      return;
    }
    const digitsOnly = rawId.replace(/\D/g, '');
    const isIndianMobile =
      !rawId.includes('@') && (digitsOnly.length === 10 || (digitsOnly.length === 12 && digitsOnly.startsWith('91')));
    const authEmail = isIndianMobile ? `${digitsOnly.slice(-10)}@starcsc.in` : rawId;
    setLoginBusy(true);
    try {
      await signInWithEmailAndPassword(auth, authEmail, adminPassword);
      setAdminPassword('');
    } catch (err) {
      const code =
        err && typeof err === 'object' && 'code' in err ? String((err as { code: unknown }).code) : '';
      if (code.includes('operation-not-allowed')) {
        setEmailAuthDisabled(true);
        setLoginError(
          'आईडी/पासवर्ड लॉगिन अभी Firebase Console में बंद है। अभी तुरंत लॉगिन करने के लिए ऊपर दिया गया "गूगल से लॉगिन करें" बटन उपयोग करें।'
        );
      } else if (
        code.includes('user-not-found') ||
        code.includes('wrong-password') ||
        code.includes('invalid-credential')
      ) {
        setShowUsersLink(true);
        setLoginError(
          `खाता "${authEmail}" या पासवर्ड मैच नहीं हुआ। कृपया Firebase Console → Users में जांचें कि ठीक यही ईमेल (${authEmail}) और यही पासवर्ड जुड़ा हुआ है।`
        );
      } else if (code.includes('too-many-requests')) {
        setLoginError('बहुत अधिक गलत प्रयास हुए हैं। कृपया कुछ मिनट बाद पुनः प्रयास करें।');
      } else {
        setLoginError('लॉगिन पूरा नहीं हो सका। कृपया आईडी और पासवर्ड जांचें।');
      }
    } finally {
      setLoginBusy(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setLoginError('');
    setEmailAuthDisabled(false);
    setShowUsersLink(false);
    setLoginBusy(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (!msg.includes('popup-closed-by-user')) {
        setLoginError('गूगल लॉगिन पूरा नहीं हो सका। कृपया दोबारा प्रयास करें।');
      }
    } finally {
      setLoginBusy(false);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setView('public');
  };

  if (view === 'admin') {
    if (!authReady || checkingRole) {
      return (
        <div className="min-h-screen bg-slate-100 flex items-center justify-center p-6">
          <div className="text-center space-y-2">
            <div className="w-8 h-8 border-2 border-[#0a2240] border-t-orange-500 rounded-full animate-spin mx-auto" />
            <p className="text-sm font-semibold text-[#0a2240]">एडमिन सत्र की जांच हो रही है...</p>
          </div>
        </div>
      );
    }

    if (!user) {
      return (
        <div className="min-h-screen bg-slate-100 flex flex-col justify-between p-4 sm:p-6">
          <div className="max-w-5xl w-full mx-auto flex items-center justify-between pb-4">
            <div className="flex items-center gap-2.5 min-w-0">
              <img
                src={GENERATED_IMAGES.logo}
                alt={`${settings.shopName} लोगो`}
                className="w-9 h-9 rounded-full object-cover bg-white ring-2 ring-orange-500/40 shrink-0"
              />
              <span className="font-serif font-bold text-[#0a2240] tracking-wide text-sm sm:text-base truncate">
                {settings.shopName}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setView('public')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-[#0a2240] bg-white border border-slate-300 hover:bg-orange-50 hover:border-orange-300 rounded-lg shadow-xs transition cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5 text-orange-600" />
              वेबसाइट पर वापस जाएं
            </button>
          </div>

          <div className="w-full max-w-md mx-auto my-auto bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden border-t-4 border-t-orange-500">
            <div className="bg-[#0a2240] text-white p-6 text-center border-b-2 border-orange-500">
              <img
                src={GENERATED_IMAGES.logo}
                alt={`${settings.shopName} आधिकारिक लोगो`}
                className="w-20 h-20 mx-auto rounded-full object-cover border-2 border-orange-500 bg-white shadow-xl mb-3"
              />
              <h1 className="text-xl sm:text-2xl font-serif font-bold tracking-wide text-white">
                एडमिन कंट्रोल लॉगिन
              </h1>
              <p className="text-xs text-orange-400 font-bold tracking-wider mt-1">
                {settings.shopName}
              </p>
            </div>

            <div className="p-6 sm:p-7 space-y-5">
              <div className="space-y-2.5 text-center">
                <p className="text-sm text-slate-600 leading-relaxed">
                  एडमिन पैनल तुरंत खोलने के लिए अपने अधिकृत गूगल खाते से लॉगिन करें।
                </p>
                <button
                  type="button"
                  disabled={loginBusy}
                  onClick={() => void handleGoogleSignIn()}
                  className="w-full inline-flex items-center justify-center gap-2.5 px-5 py-3 text-sm font-bold text-white bg-[#0a2240] rounded-xl hover:bg-orange-600 shadow-md disabled:opacity-60 transition-colors cursor-pointer tracking-wide"
                >
                  <LogIn className="w-4 h-4" />
                  {loginBusy ? 'लॉगिन हो रहा है...' : 'गूगल से लॉगिन करें'}
                </button>
                <p className="text-[11px] text-slate-500">
                  मुख्य खाता:{' '}
                  <span className="font-mono font-semibold text-[#0a2240]">{PRIMARY_ADMIN_EMAIL}</span>
                </p>
              </div>

              <div className="relative flex items-center py-0.5">
                <div className="flex-grow border-t border-slate-200" />
                <span className="shrink mx-3 text-xs font-semibold text-slate-400">
                  या मोबाइल आईडी व पासवर्ड
                </span>
                <div className="flex-grow border-t border-slate-200" />
              </div>

              <form onSubmit={(e) => void handlePasswordSignIn(e)} className="space-y-3.5">
                <div>
                  <label
                    htmlFor="admin-login-id"
                    className="block text-xs font-bold text-slate-700 mb-1"
                  >
                    एडमिन आईडी (मोबाइल नंबर या ईमेल)
                  </label>
                  <input
                    id="admin-login-id"
                    type="text"
                    autoComplete="username"
                    required
                    value={adminLoginId}
                    onChange={(e) => setAdminLoginId(e.target.value)}
                    placeholder="9557054388"
                    className="w-full px-3.5 py-2.5 text-sm font-mono bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500 focus:bg-white"
                  />
                </div>

                <div>
                  <label
                    htmlFor="admin-login-password"
                    className="block text-xs font-bold text-slate-700 mb-1"
                  >
                    पासवर्ड
                  </label>
                  <div className="relative">
                    <input
                      id="admin-login-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      required
                      value={adminPassword}
                      onChange={(e) => setAdminPassword(e.target.value)}
                      placeholder="अपना पासवर्ड दर्ज करें"
                      className="w-full pl-3.5 pr-10 py-2.5 text-sm bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500 focus:bg-white"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? 'पासवर्ड छुपाएं' : 'पासवर्ड देखें'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-500 hover:text-[#0a2240] cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {loginError && (
                  <div className="text-xs font-semibold text-red-700 bg-red-50 border border-red-200 rounded-xl px-3.5 py-2.5 space-y-2">
                    <p>{loginError}</p>
                    {(emailAuthDisabled || showUsersLink) && (
                      <div className="flex flex-wrap items-center gap-3 pt-1">
                        {emailAuthDisabled && (
                          <a
                            href={`https://console.firebase.google.com/project/${firebaseConfig.projectId}/authentication/providers`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[#0a2240] underline hover:text-orange-700"
                          >
                            1. Email/Password चालू करें
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                        <a
                          href={`https://console.firebase.google.com/project/${firebaseConfig.projectId}/authentication/users`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[#0a2240] underline hover:text-orange-700"
                        >
                          {emailAuthDisabled ? '2. यूज़र जोड़ें' : 'Firebase Users खोलें / जांचें'}
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      </div>
                    )}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loginBusy}
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-bold text-[#0a2240] bg-white border-2 border-[#0a2240]/20 rounded-xl hover:bg-orange-50 hover:border-orange-400 disabled:opacity-60 transition-colors cursor-pointer"
                >
                  <KeyRound className="w-4 h-4 text-orange-600" />
                  आईडी और पासवर्ड से लॉगिन करें
                </button>
              </form>

              <p className="text-[11px] text-slate-500 text-center leading-relaxed">
                मोबाइल आईडी से लॉगिन हेतु Firebase Auth में{' '}
                <span className="font-mono text-[#0a2240]">9557054388@starcsc.in</span> उपयोग होता है।
              </p>
            </div>
          </div>

          <p className="text-center text-xs text-slate-500 pt-4">
            © {new Date().getFullYear()} {settings.shopName}
          </p>
        </div>
      );
    }

    if (!isAdmin) {
      return (
        <div className="min-h-screen bg-slate-100 flex items-center justify-center p-6">
          <div className="w-full max-w-md bg-white border border-slate-200 border-t-4 border-t-orange-500 rounded-2xl shadow-2xl overflow-hidden">
            <div className="bg-[#0a2240] text-white p-6 text-center border-b-2 border-orange-500">
              <div className="w-12 h-12 rounded-full bg-orange-500/20 border border-orange-400 text-orange-300 flex items-center justify-center mx-auto mb-3">
                <ShieldAlert className="w-6 h-6" />
              </div>
              <h1 className="text-xl font-serif font-bold text-white">एडमिन अनुमति आवश्यक</h1>
            </div>
            <div className="p-6 space-y-5">
              <p className="text-sm text-slate-600 leading-relaxed">
                आप <span className="font-mono font-semibold text-[#0a2240]">{user.email || user.phoneNumber || 'इस खाते'}</span> से लॉगिन हैं, लेकिन इस खाते को एडमिन पैनल की अनुमति नहीं है।
              </p>
              <div className="p-3.5 bg-orange-50/60 border border-orange-200 rounded-xl">
                <p className="text-xs font-semibold text-orange-800 mb-1">
                  आपका यूज़र आईडी (स्टाफ एक्सेस के लिए):
                </p>
                <p className="text-xs font-mono text-[#0a2240] break-all">{user.uid}</p>
              </div>
              <div className="flex flex-col sm:flex-row gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => void handleSignOut()}
                  className="flex-1 px-4 py-2.5 text-sm font-bold text-white bg-[#0a2240] rounded-xl hover:bg-orange-600 transition-colors cursor-pointer"
                >
                  खाता बदलें
                </button>
                <button
                  type="button"
                  onClick={() => setView('public')}
                  className="flex-1 px-4 py-2.5 text-sm font-bold text-[#0a2240] bg-slate-100 rounded-xl hover:bg-slate-200 transition-colors cursor-pointer"
                >
                  वेबसाइट पर जाएं
                </button>
              </div>
            </div>
          </div>
        </div>
      );
    }

    return (
      <Suspense
        fallback={
          <div className="min-h-screen bg-slate-100 flex items-center justify-center p-6">
            <div className="text-center space-y-2">
              <div className="w-8 h-8 border-2 border-[#0a2240] border-t-orange-500 rounded-full animate-spin mx-auto" />
              <p className="text-sm font-semibold text-[#0a2240]">एडमिन पैनल लोड हो रहा है...</p>
            </div>
          </div>
        }
      >
        <AdminDashboard
          userEmail={user.email || user.phoneNumber || PRIMARY_ADMIN_EMAIL}
          settings={settings}
          onSettingsUpdated={(next) => setSettings(next)}
          onPublicDataChanged={loadPublicCatalog}
          onViewPublicSite={() => setView('public')}
          onSignOut={handleSignOut}
        />
      </Suspense>
    );
  }

  return (
    <PublicPortal
      settings={settings}
      services={publicDisplayServices}
      notices={notices}
      faqs={faqs}
      isLoading={publicLoading && publicDisplayServices.length === 0}
      isAdmin={isAdmin}
      isSignedIn={Boolean(user)}
      onOpenAdmin={() => setView('admin')}
    />
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppContent />
    </ErrorBoundary>
  );
}
