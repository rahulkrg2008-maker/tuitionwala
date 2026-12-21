import React, { useState } from 'react';
import {
  LayoutDashboard, Users, FileText, MessageSquare, LogOut, Globe, ShieldCheck, Settings, BookOpen,
  Calendar, Menu, X, UserCog, CalendarCheck2, ClipboardList, BookOpenCheck, FileCheck2, Award,
  TrendingUp, IndianRupee, GraduationCap, Bell,
} from 'lucide-react';
import { WebsiteSettings, TuitionRequirement, Tutor, Review, ServiceItem, DemoAssignment } from '../../types';
import { AdminDashboard } from './AdminDashboard';
import { TutorsManager } from './TutorsManager';
import { RequirementsManager } from './RequirementsManager';
import { DemoAssignmentsManager } from './DemoAssignmentsManager';
import { ReviewsManager } from './ReviewsManager';
import { ServicesManager } from './ServicesManager';
import { AdminSettings } from './AdminSettings';
import { StudentsManager, AccountsManager } from './StudentsAccounts';
import { AdminAttendanceManager, AdminReportsManager } from './AttendanceReports';
import { AdminAcademics, AdminProgressManager, AdminPaymentsManager } from './AcademicsAdmin';
import { AdminNotifications } from './AdminNotifications';
import { LOGO_IMG } from '../../assets/images';

interface AdminLayoutProps {
  settings: WebsiteSettings;
  requirements: TuitionRequirement[];
  tutors: Tutor[];
  demos?: DemoAssignment[];
  reviews: Review[];
  services: ServiceItem[];
  onLogout: () => void;
  onExitToPublic: () => void;
  onShowNotification: (msg: string) => void;
}

type AdminTab =
  | 'dashboard' | 'requirements' | 'demos' | 'tutors' | 'reviews' | 'notifications' | 'services' | 'settings'
  | 'students' | 'accounts' | 'attendance' | 'reports' | 'homework' | 'assignments' | 'tests' | 'progress' | 'payments';

export const AdminLayout: React.FC<AdminLayoutProps> = ({
  settings, requirements, tutors, demos = [], reviews, services, onLogout, onExitToPublic, onShowNotification,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<AdminTab>('dashboard');

  const pendingTutorsCount = tutors.filter((t) => t.status === 'Pending').length;
  const newReqsCount = requirements.filter((r) => r.status === 'New').length;
  const pendingReviewsCount = reviews.filter((r) => r.status === 'Pending').length;
  const scheduledDemosCount = demos.filter((d) => d.status === 'DEMO_SCHEDULED').length;

  interface NavItem {
    id: AdminTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
    group?: string;
  }

  const navItems: NavItem[] = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, group: 'Coordination' },
    { id: 'requirements', label: 'Requirements', icon: FileText, badge: newReqsCount, group: 'Coordination' },
    { id: 'demos', label: 'Demo Classes', icon: Calendar, badge: scheduledDemosCount, group: 'Coordination' },
    { id: 'tutors', label: 'Tutors Database', icon: Users, badge: pendingTutorsCount, group: 'Coordination' },
    { id: 'reviews', label: 'Parent Reviews', icon: MessageSquare, badge: pendingReviewsCount, group: 'Coordination' },
    { id: 'notifications', label: 'Notifications', icon: Bell, group: 'Coordination' },
    { id: 'services', label: 'Services', icon: BookOpen, group: 'Coordination' },
    { id: 'settings', label: 'Settings', icon: Settings, group: 'Coordination' },

    { id: 'students', label: 'Student Management', icon: GraduationCap, group: 'Academic Management' },
    { id: 'accounts', label: 'User Accounts & Registration', icon: UserCog, group: 'Academic Management' },
    { id: 'attendance', label: 'Daily Attendance', icon: CalendarCheck2, group: 'Academic Management' },
    { id: 'reports', label: 'Monthly Attendance Reports', icon: ClipboardList, group: 'Academic Management' },
    { id: 'homework', label: 'Homework Management', icon: BookOpenCheck, group: 'Academic Management' },
    { id: 'assignments', label: 'Assignment Management', icon: FileCheck2, group: 'Academic Management' },
    { id: 'tests', label: 'Test & Results', icon: Award, group: 'Academic Management' },
    { id: 'progress', label: 'Student Progress', icon: TrendingUp, group: 'Academic Management' },
    { id: 'payments', label: 'Salary & Payments', icon: IndianRupee, group: 'Academic Management' },
  ];

  let lastGroup = '';

  return (
    <div className="tw-panel min-h-screen text-slate-900 dark:text-slate-100 flex flex-col font-sans">

      {/* Top Coordinator Navbar */}
      <header className="tw-panel-top sticky top-0 z-40 px-4 sm:px-6 lg:px-8 py-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-2xl bg-white border border-sky-200 dark:border-sky-400 flex items-center justify-center p-1 shadow-md shadow-sky-900/10 overflow-hidden shrink-0">
            <img src={LOGO_IMG} alt="Tuition Wallah Logo" className="w-full h-full object-contain" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-black text-sm sm:text-base text-white tracking-tight truncate">Tuition Wallah <span className="text-sky-200">Control Center</span></span>
              <span className="hidden sm:inline-block px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-black border border-sky-200 shadow-md">Live Admin</span>
              <span className="hidden md:inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-sky-100 text-sky-800 text-[10px] font-black border border-sky-200 shadow-md" title="Supabase Database & Storage Active">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" /> Supabase
              </span>
            </div>
            <p className="text-[11px] text-sky-100 truncate">Coordinator: <code className="text-white font-bold">rahulkrg2008@gmail.com</code></p>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <button onClick={() => setMenuOpen((o) => !o)} className="p-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-white border border-white/30 cursor-pointer shrink-0" aria-label={menuOpen ? 'Close admin menu' : 'Open admin menu'} aria-expanded={menuOpen}>
            {menuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
          <button onClick={onExitToPublic} className="px-3.5 py-2 bg-white hover:bg-sky-50 text-slate-900 rounded-2xl text-xs font-black flex items-center gap-1.5 cursor-pointer transition-all border border-sky-200 shadow-md" title="View Live Public Website">
            <Globe className="w-3.5 h-3.5 text-[#9A6B00]" /><span className="hidden sm:inline">View Public Website</span>
          </button>
          <button onClick={onLogout} className="px-3.5 py-2 bg-red-50 hover:bg-red-100 text-red-700 rounded-2xl text-xs font-black flex items-center gap-1.5 cursor-pointer transition-all border border-red-200 shadow-md" title="Log Out of Admin Panel">
            <LogOut className="w-3.5 h-3.5" /><span className="hidden sm:inline">Log Out</span>
          </button>
        </div>
      </header>

      <div className="flex-1 flex flex-col">
        {menuOpen && <div className="fixed inset-0 bg-slate-900/40 z-40" onClick={() => setMenuOpen(false)} />}

        <aside className={`tw-panel-side fixed top-0 left-0 bottom-0 z-50 w-72 max-w-[86vw] overflow-y-auto text-white rounded-r-[28px] shadow-2xl p-4 space-y-2 transition-transform duration-200 ${menuOpen ? 'translate-x-0' : '-translate-x-full'}`}>
          <button onClick={() => setMenuOpen(false)} className="absolute top-3 right-3 p-2 rounded-xl bg-white/15 hover:bg-white/25 text-white border border-white/30 cursor-pointer" aria-label="Close admin menu"><X className="w-5 h-5" /></button>
          <div className="flex flex-col gap-1.5">
            {navItems.map((item) => {
              const IconComp = item.icon;
              const isActive = activeTab === item.id;
              const showGroup = item.group && item.group !== lastGroup;
              if (showGroup) lastGroup = item.group!;
              return (
                <React.Fragment key={item.id}>
                  {showGroup && <div className="text-[10px] font-black text-sky-200 uppercase tracking-wider px-3 pt-3 pb-1">{item.group}</div>}
                  <button
                    onClick={() => { setActiveTab(item.id); setMenuOpen(false); }}
                    className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-2xl text-xs font-black transition-all cursor-pointer border-2 ${isActive ? 'bg-[#F5B800]/15 text-[#FFD24D] border-[#F5B800]/50' : 'border-transparent text-sky-100 hover:bg-[#F5B800]/10'}`}
                  >
                    <span className="flex items-center gap-2.5"><IconComp className={`w-4 h-4 ${isActive ? 'text-[#FFD24D]' : 'text-sky-200'}`} /><span>{item.label}</span></span>
                    {item.badge !== undefined && item.badge > 0 && (
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-black border ${isActive ? 'bg-[#F5B800] text-[#0A0A0A] border-[#F5B800]' : 'bg-amber-100 text-amber-900 border-amber-400'}`}>{item.badge}</span>
                    )}
                  </button>
                </React.Fragment>
              );
            })}
          </div>

          <div className="pt-6 border-t border-white/20 mt-6 text-xs text-sky-100 space-y-2">
            <div className="font-black text-white flex items-center gap-1.5"><ShieldCheck className="w-4 h-4 text-emerald-300" /><span>Coordinator Guide</span></div>
            <p className="text-[11px] leading-relaxed">Admin actions for accounts, attendance corrections, report reviews and payments are recorded in the audit log.</p>
          </div>
        </aside>

        <main className="flex-1 w-full p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto">
          {activeTab === 'dashboard' && (
            <AdminDashboard settings={settings} requirements={requirements} tutors={tutors} demos={demos} onNavigateTab={(tab: string) => { if (navItems.some((n) => n.id === tab)) setActiveTab(tab as AdminTab); }} onShowNotification={onShowNotification} />
          )}
          {activeTab === 'requirements' && <RequirementsManager settings={settings} requirements={requirements} tutors={tutors} onShowNotification={onShowNotification} />}
          {activeTab === 'demos' && <DemoAssignmentsManager settings={settings} demos={demos} requirements={requirements} tutors={tutors} onShowNotification={onShowNotification} />}
          {activeTab === 'tutors' && <TutorsManager tutors={tutors} requirements={requirements} onShowNotification={onShowNotification} />}
          {activeTab === 'reviews' && <ReviewsManager reviews={reviews} onShowNotification={onShowNotification} />}
          {activeTab === 'notifications' && <AdminNotifications showToast={onShowNotification} />}
          {activeTab === 'services' && <ServicesManager services={services} onShowNotification={onShowNotification} />}
          {activeTab === 'settings' && <AdminSettings settings={settings} onShowNotification={onShowNotification} />}

          {activeTab === 'students' && <StudentsManager requirements={requirements} tutors={tutors} showToast={onShowNotification} />}
          {activeTab === 'accounts' && <AccountsManager showToast={onShowNotification} />}
          {activeTab === 'attendance' && <AdminAttendanceManager showToast={onShowNotification} />}
          {activeTab === 'reports' && <AdminReportsManager showToast={onShowNotification} />}
          {activeTab === 'homework' && <AdminAcademics mode="homework" showToast={onShowNotification} />}
          {activeTab === 'assignments' && <AdminAcademics mode="assignments" showToast={onShowNotification} />}
          {activeTab === 'tests' && <AdminAcademics mode="tests" showToast={onShowNotification} />}
          {activeTab === 'progress' && <AdminProgressManager />}
          {activeTab === 'payments' && <AdminPaymentsManager showToast={onShowNotification} />}
        </main>
      </div>
    </div>
  );
};
