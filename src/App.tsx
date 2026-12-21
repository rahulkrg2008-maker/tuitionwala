/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useRef, useState, useEffect, lazy, Suspense } from 'react';
import { StorageService } from './services/storageService';
import { 
  TuitionRequirement, 
  Tutor, 
  Review, 
  ServiceItem, 
  WebsiteSettings,
  DemoAssignment
} from './types';

// Public Components
import { FindTuitionModal } from './components/public/FindTuitionModal';
import { BecomeTutorModal } from './components/public/BecomeTutorModal';
import { PrivacyPolicyView } from './components/public/PrivacyPolicyView';
import { TermsConditionsView } from './components/public/TermsConditionsView';
import { SafetyPolicyView } from './components/public/SafetyPolicyView';
import { Landing } from './components/landing/Landing';
import { SiteNav, SiteFooter, scrollToSection } from './components/landing/parts';
import { FloatingContact } from './components/public/FloatingContact';

// Admin + portal screens are loaded on demand so the public website opens faster
const AdminLayout = lazy(() => import('./components/admin/AdminLayout').then((m) => ({ default: m.AdminLayout })));
const AdminPortalView = lazy(() => import('./components/admin/AdminPortalView').then((m) => ({ default: m.AdminPortalView })));
const PortalAuthPage = lazy(() => import('./components/portal/PortalAuthPage').then((m) => ({ default: m.PortalAuthPage })));
const TutorPortal = lazy(() => import('./components/portal/TutorPortal').then((m) => ({ default: m.TutorPortal })));
const StudentPortal = lazy(() => import('./components/portal/StudentPortal').then((m) => ({ default: m.StudentPortal })));
import { AdminLoginModal } from './components/admin/AdminLoginModal';
import { portalSession } from './services/portalApi';

type ViewMode = 'public' | 'admin' | 'admin-portal' | 'tutor-auth' | 'student-auth' | 'tutor' | 'student';

function initialViewMode(): ViewMode {
  if (typeof window === 'undefined') return 'public';
  const p = window.location.pathname;
  const isAdmin = p.startsWith('/admin') || window.location.hash === '#admin' || new URLSearchParams(window.location.search).has('admin');
  if (isAdmin) return StorageService.isAdminAuthenticated() ? 'admin' : 'admin-portal';
  if (p === '/tutor/login' || p === '/tutor/register' || p === '/tutor' || p === '/tutor/') return 'tutor-auth';
  if (p.startsWith('/tutor')) return portalSession.getToken('TUTOR') ? 'tutor' : 'tutor-auth';
  if (p === '/student/login' || p === '/student/register' || p === '/student' || p === '/student/') return 'student-auth';
  if (p.startsWith('/student')) return portalSession.getToken('STUDENT') ? 'student' : 'student-auth';
  return 'public';
}

function portalEntryFromPath(): { role: 'tutor' | 'student'; mode: 'login' | 'register' } {
  if (typeof window === 'undefined') return { role: 'tutor', mode: 'login' };
  const p = window.location.pathname;
  return { role: p.startsWith('/student') ? 'student' : 'tutor', mode: p.endsWith('/register') ? 'register' : 'login' };
}

type PublicPage = 'home' | 'how-it-works' | 'classes' | 'safety' | 'about' | 'contact' | 'safety-policy' | 'privacy' | 'terms';
const PUBLIC_PAGES: PublicPage[] = ['home', 'how-it-works', 'classes', 'safety', 'about', 'contact', 'safety-policy', 'privacy', 'terms'];
const pageFromHash = (): PublicPage => {
  if (typeof window === 'undefined') return 'home';
  const h = window.location.hash.replace(/^#\/?/, '');
  return (PUBLIC_PAGES as string[]).includes(h) ? (h as PublicPage) : 'home';
};

export default function App() {
  // App view state: decides synchronously from the URL so no view flashes the wrong screen
  const [viewMode, setViewMode] = useState<ViewMode>(() => initialViewMode());
  const [portalAuthRole, setPortalAuthRole] = useState<'tutor' | 'student'>(() => portalEntryFromPath().role);
  const [portalAuthMode, setPortalAuthMode] = useState<'login' | 'register'>(() => portalEntryFromPath().mode);
  const [publicPage, setPublicPage] = useState<PublicPage>(() => pageFromHash());

  // Core data states
  const [settings, setSettings] = useState<WebsiteSettings>(StorageService.getSettings());
  const [requirements, setRequirements] = useState<TuitionRequirement[]>([]);
  const [tutors, setTutors] = useState<Tutor[]>([]);
  const [demos, setDemos] = useState<DemoAssignment[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [services, setServices] = useState<ServiceItem[]>([]);

  // Modals
  const [isTuitionModalOpen, setIsTuitionModalOpen] = useState(false);
  const [tuitionInitialType, setTuitionInitialType] = useState<'Home Tuition (India)' | 'Online Classes (Worldwide)'>('Home Tuition (India)');
  const openTuitionForm = (mode?: unknown) => {
    setTuitionInitialType(mode === 'Online Classes (Worldwide)' ? 'Online Classes (Worldwide)' : 'Home Tuition (India)');
    setIsTuitionModalOpen(true);
  };
  const [isTutorModalOpen, setIsTutorModalOpen] = useState(false);
  const [isAdminLoginModalOpen, setIsAdminLoginModalOpen] = useState(false);

  // Dark mode theme state (default to true for rich Dark Blue aesthetic)
  const [isDarkMode, setIsDarkMode] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('tw_theme');
      return saved === 'dark';
    }
    return false;
  });

  useEffect(() => {
    // If not explicitly set to light, activate dark blue theme
    if (isDarkMode) {
      document.documentElement.classList.add('dark');
      localStorage.setItem('tw_theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('tw_theme', 'light');
    }
  }, [isDarkMode]);

  const toggleDarkMode = () => {
    // Switch off all transitions for one frame pair so the whole page repaints once (no lag on phones)
    const root = document.documentElement;
    root.classList.add('theme-switching');
    setIsDarkMode((prev) => !prev);
    window.setTimeout(() => root.classList.remove('theme-switching'), 120);
  };

  // Toast notifications
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showNotification = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 4500);
  };

  // Sync data from Storage
  const loadAllData = () => {
    setSettings(StorageService.getSettings());
    setRequirements(StorageService.getRequirements());
    setTutors(StorageService.getTutors());
    setDemos(StorageService.getDemoAssignments());
    setReviews(StorageService.getReviews());
    setServices(StorageService.getServices());
  };

  useEffect(() => {
    loadAllData();
    // Synchronize data from Supabase backend
    StorageService.syncFromBackend().then(() => {
      loadAllData();
    });

    // Route check for /admin, /tutor/* and /student/* (direct URLs and browser back/forward)
    const syncRoute = async () => {
      const hash = window.location.hash;
      const search = new URLSearchParams(window.location.search);
      const path = window.location.pathname;
      const isAdminPath = path === '/admin' || path === '/admin/' || path.startsWith('/admin') || hash === '#admin' || search.has('admin');

      if (isAdminPath) {
        if (StorageService.isAdminAuthenticated()) {
          const isValid = await StorageService.verifyAdminSession();
          setViewMode(isValid ? 'admin' : 'admin-portal');
        } else {
          setViewMode('admin-portal');
        }
        return;
      }

      if (path.startsWith('/tutor')) {
        const mode = path === '/tutor/register' ? 'register' : 'login';
        setPortalAuthRole('tutor');
        setPortalAuthMode(mode);
        if (path === '/tutor/login' || path === '/tutor/register' || path === '/tutor' || path === '/tutor/') {
          setViewMode('tutor-auth');
        } else {
          setViewMode(portalSession.getToken('TUTOR') ? 'tutor' : 'tutor-auth');
        }
        return;
      }

      if (path.startsWith('/student')) {
        const mode = path === '/student/register' ? 'register' : 'login';
        setPortalAuthRole('student');
        setPortalAuthMode(mode);
        if (path === '/student/login' || path === '/student/register' || path === '/student' || path === '/student/') {
          setViewMode('student-auth');
        } else {
          setViewMode(portalSession.getToken('STUDENT') ? 'student' : 'student-auth');
        }
        return;
      }

      setViewMode((curr) => (['admin', 'admin-portal', 'tutor-auth', 'student-auth', 'tutor', 'student'].includes(curr) ? 'public' : curr));
    };

    syncRoute();
    window.addEventListener('hashchange', syncRoute);
    window.addEventListener('popstate', syncRoute);

    // Coordinator shortcut: Alt + A or Ctrl + Shift + A to open separate admin panel
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.altKey && e.key.toLowerCase() === 'a') || (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === 'a')) {
        e.preventDefault();
        if (window.location.pathname !== '/admin') {
          window.history.pushState(null, '', '/admin');
        }
        if (StorageService.isAdminAuthenticated()) {
          setViewMode('admin');
        } else {
          setViewMode('admin-portal');
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    const handleDataChange = () => {
      loadAllData();
    };

    window.addEventListener('rht_data_changed', handleDataChange);
    return () => {
      window.removeEventListener('rht_data_changed', handleDataChange);
      window.removeEventListener('hashchange', syncRoute);
      window.removeEventListener('popstate', syncRoute);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const handleAdminLoginSuccess = () => {
    setViewMode('admin');
    if (window.location.pathname !== '/admin') {
      window.history.pushState(null, '', '/admin');
    }
  };

  const handleAdminLogout = () => {
    StorageService.logoutAdmin();
    if (window.location.pathname.startsWith('/admin')) {
      setViewMode('admin-portal');
    } else {
      setViewMode('public');
      window.history.pushState(null, '', '/');
    }
    showNotification('Logged out of Admin Control Center.');
  };

  const handleExitAdminToPublic = () => {
    setViewMode('public');
    window.history.pushState(null, '', '/');
  };

  const handlePortalLoginSuccess = (role: 'TUTOR' | 'STUDENT') => {
    setViewMode(role === 'TUTOR' ? 'tutor' : 'student');
    window.history.pushState(null, '', role === 'TUTOR' ? '/tutor/dashboard' : '/student/dashboard');
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const handlePortalLogout = (role: 'TUTOR' | 'STUDENT') => {
    portalSession.clear(role);
    setPortalAuthRole(role === 'TUTOR' ? 'tutor' : 'student');
    setPortalAuthMode('login');
    setViewMode(role === 'TUTOR' ? 'tutor-auth' : 'student-auth');
    window.history.pushState(null, '', role === 'TUTOR' ? '/tutor/login' : '/student/login');
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const handlePortalModeChange = (mode: 'login' | 'register') => {
    setPortalAuthMode(mode);
    window.history.pushState(null, '', `/${portalAuthRole}/${mode}`);
  };

  // Landing sections scroll within the single home page; legal pages are separate views
  const landingPages: PublicPage[] = ['home', 'how-it-works', 'classes', 'safety', 'about', 'contact'];
  const pendingScroll = useRef<string | null>(null);
  const handleNavigateTab = (tab: string) => {
    const legal = ['safety-policy', 'privacy', 'terms'];
    if (legal.includes(tab)) {
      setPublicPage(tab as PublicPage);
      window.history.pushState(null, '', window.location.pathname + window.location.search + `#/${tab}`);
      window.scrollTo({ top: 0, behavior: 'auto' });
      return;
    }
    if (publicPage !== 'home' && !landingPages.includes(publicPage)) {
      pendingScroll.current = tab;
      setPublicPage('home');
      window.history.pushState(null, '', window.location.pathname + window.location.search);
      return;
    }
    scrollToSection(tab);
  };

  useEffect(() => {
    if (pendingScroll.current && landingPages.includes(publicPage)) {
      const t = pendingScroll.current;
      pendingScroll.current = null;
      setTimeout(() => scrollToSection(t, true), 750);
    }
  }, [publicPage]);

  useEffect(() => {
    const onNav = () => setPublicPage(pageFromHash());
    window.addEventListener('popstate', onNav);
    window.addEventListener('hashchange', onNav);
    return () => {
      window.removeEventListener('popstate', onNav);
      window.removeEventListener('hashchange', onNav);
    };
  }, []);

  return (
    <div className={`min-h-screen ${isDarkMode ? 'dark text-slate-100' : 'text-slate-900'} ${viewMode === 'public' ? 'bg-transparent' : (isDarkMode ? 'bg-slate-950' : 'bg-slate-50')} font-sans selection:bg-sky-500 selection:text-white`}>
      
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed top-20 right-4 sm:right-6 z-50 max-w-sm bg-slate-900 text-white px-4 py-3 rounded-2xl shadow-2xl border border-sky-400/50 flex items-center gap-3">
          <div className="w-2 h-2 rounded-full bg-sky-400 animate-ping shrink-0" />
          <p className="text-xs font-semibold text-slate-200">{toastMessage}</p>
          <button
            onClick={() => setToastMessage(null)}
            className="ml-auto text-slate-400 hover:text-white text-xs cursor-pointer"
          >
            ✕
          </button>
        </div>
      )}

      {/* TUTOR / STUDENT PORTALS */}
      <Suspense fallback={<div className="min-h-screen flex items-center justify-center text-sm font-bold text-slate-500">Loading…</div>}>
      {viewMode === 'tutor-auth' || viewMode === 'student-auth' ? (
        <PortalAuthPage
          role={viewMode === 'tutor-auth' ? 'tutor' : 'student'}
          mode={portalAuthMode}
          onModeChange={handlePortalModeChange}
          onSuccess={(role) => handlePortalLoginSuccess(role)}
          onExit={handleExitAdminToPublic}
          onShowNotification={showNotification}
        />
      ) : viewMode === 'tutor' ? (
        <TutorPortal
          onLogout={() => handlePortalLogout('TUTOR')}
          onPublicHome={handleExitAdminToPublic}
          showToast={showNotification}
        />
      ) : viewMode === 'student' ? (
        <StudentPortal
          onLogout={() => handlePortalLogout('STUDENT')}
          onPublicHome={handleExitAdminToPublic}
          showToast={showNotification}
        />
      ) : viewMode === 'admin' ? (
        <AdminLayout
          settings={settings}
          requirements={requirements}
          tutors={tutors}
          demos={demos}
          reviews={reviews}
          services={services}
          onLogout={handleAdminLogout}
          onExitToPublic={handleExitAdminToPublic}
          onShowNotification={showNotification}
        />
      ) : viewMode === 'admin-portal' ? (
        <AdminPortalView
          onLoginSuccess={handleAdminLoginSuccess}
          onExitToPublic={handleExitAdminToPublic}
          onShowNotification={showNotification}
        />
      ) : (
        /* PUBLIC WEBSITE VIEW MODE */
        <>
          {landingPages.includes(publicPage) ? (
            <Landing
              settings={settings}
              reviews={reviews}
              onNavigate={handleNavigateTab}
              onOpenTuitionForm={openTuitionForm}
              onOpenTutorRegister={() => setIsTutorModalOpen(true)}
              onNotify={showNotification}
            />
          ) : (
            <div className="tw-root">
              <SiteNav
                settings={settings}
                solid
                onNavigate={handleNavigateTab}
                onOpenTuitionForm={openTuitionForm}
                onOpenTutorRegister={() => setIsTutorModalOpen(true)}
              />
              <main className="tw-legal">
                {publicPage === 'safety-policy' && <SafetyPolicyView settings={settings} onBackToHome={() => handleNavigateTab('safety')} />}
                {publicPage === 'privacy' && <PrivacyPolicyView settings={settings} onBackToHome={() => handleNavigateTab('home')} />}
                {publicPage === 'terms' && <TermsConditionsView settings={settings} onBackToHome={() => handleNavigateTab('home')} />}
              </main>
              <SiteFooter
                settings={settings}
                onNavigate={handleNavigateTab}
                onOpenTuitionForm={openTuitionForm}
                onOpenTutorRegister={() => setIsTutorModalOpen(true)}
              />
            </div>
          )}
          <FloatingContact
            settings={settings}
            onOpenTuitionForm={() => openTuitionForm()}
            isDarkMode={isDarkMode}
            onToggleDarkMode={toggleDarkMode}
          />
        </>
      )}
      </Suspense>

      {/* Find Home Tuition Modal (Auto Form No. HW01, HW02, WhatsApp 7520907126) */}
      <FindTuitionModal
        isOpen={isTuitionModalOpen}
        onClose={() => setIsTuitionModalOpen(false)}
        settings={settings}
        onSuccessNotification={showNotification}
        initialTuitionType={tuitionInitialType}
      />

      {/* Become a Tutor Modal (Strictly Private, ID TW-0001, KYC Consent) */}
      <BecomeTutorModal
        isOpen={isTutorModalOpen}
        onClose={() => setIsTutorModalOpen(false)}
        settings={settings}
        onSuccessNotification={showNotification}
      />

      {/* Admin Login Modal (Coordinator Supabase Authenticated Session) */}
      <AdminLoginModal
        isOpen={isAdminLoginModalOpen}
        onClose={() => setIsAdminLoginModalOpen(false)}
        onLoginSuccess={handleAdminLoginSuccess}
        onShowNotification={showNotification}
      />

    </div>
  );
}
