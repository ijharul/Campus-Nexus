import { useContext, useEffect, useState } from 'react';
import { NavLink, useNavigate, Link } from 'react-router-dom';
import { AuthContext } from '../contexts/AuthContext';
import { getInitials } from '../utils/sanitizeUrl';
import {
  LayoutDashboard,
  Users,
  UserCheck,
  Inbox,
  Building2,
  Sparkles,
  LogOut,
  HeartHandshake,
  CreditCard,
  Briefcase,
  ShieldCheck,
  MessageSquare,
  Target,
  X,
  Trophy,
  Bell,
  BookOpen,
  Gem,
  ShieldAlert,
  Activity,
  Shuffle,
  Compass,
  FileCheck,
} from 'lucide-react';

const ROLE_LABELS = {
  student: 'Student',
  alumni: 'Alumni',
  collegeAdmin: 'College Admin',
  superAdmin: 'Super Admin',
};

const BrandMark = () => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    className="w-5 h-5 text-white"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
  >
    <path d="M12 4L4 8L12 12L20 8L12 4Z" fill="currentColor" />
    <path
      d="M4 12.5L12 16.5L20 12.5"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

const SectionLabel = ({ label }) => (
  <p className="px-3 pt-5 pb-1.5 text-[11px] font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
    {label}
  </p>
);

const NavItem = ({ to, icon: Icon, label, end = false, onNavigate }) => (
  <NavLink
    to={to}
    end={end}
    onClick={onNavigate}
    className={({ isActive }) =>
      `group relative flex items-center gap-3 px-3 py-2 text-sm font-medium rounded-lg transition-colors duration-150 ${
        isActive
          ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 font-semibold'
          : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-slate-100'
      }`
    }
  >
    {({ isActive }) => (
      <>
        {isActive && (
          <span
            className="absolute left-0 inset-y-1.5 w-1 bg-indigo-600 dark:bg-indigo-400 rounded-r-full"
            aria-hidden="true"
          />
        )}
        <Icon
          className={`w-4 h-4 shrink-0 ${
            isActive
              ? 'text-indigo-600 dark:text-indigo-400'
              : 'text-slate-400 dark:text-slate-500 group-hover:text-slate-600 dark:group-hover:text-slate-300'
          }`}
          aria-hidden="true"
        />
        <span className="truncate">{label}</span>
      </>
    )}
  </NavLink>
);

const NAV_CONFIG = {
  student: [
    {
      section: 'Workspace',
      items: [
        { to: '/student/dashboard', icon: LayoutDashboard, label: 'Dashboard', end: true },
        { to: '/opportunity-hub', icon: Compass, label: 'Opportunity Hub' },
        { to: '/directory', icon: Users, label: 'Directory' },
        { to: '/mentorship', icon: UserCheck, label: 'Mentorship' },
        { to: '/referrals', icon: Inbox, label: 'Referrals' },
        { to: '/chat', icon: MessageSquare, label: 'Messages' },
        { to: '/notices', icon: Bell, label: 'Notices' },
      ],
    },
    {
      section: 'Career & Growth',
      items: [
        { to: '/student/planner', icon: BookOpen, label: 'Goal Planner' },
        { to: '/momentum', icon: Activity, label: 'Weekly Activity' },
        { to: '/ai', icon: Sparkles, label: 'Career Assistant' },
        { to: '/career-switcher', icon: Shuffle, label: 'Career Switcher' },
        { to: '/leaderboard', icon: Trophy, label: 'Leaderboard' },
        { to: '/pricing', icon: Gem, label: 'Plans & Tokens' },
      ],
    },
  ],
  alumni: [
    {
      section: 'Workspace',
      items: [
        { to: '/alumni/dashboard', icon: LayoutDashboard, label: 'Dashboard', end: true },
        { to: '/directory', icon: Users, label: 'Directory' },
        { to: '/mentorship', icon: UserCheck, label: 'Mentorship' },
        { to: '/referrals', icon: Inbox, label: 'Referrals' },
        { to: '/chat', icon: MessageSquare, label: 'Messages' },
        { to: '/alumni/donations', icon: HeartHandshake, label: 'Donations' },
        { to: '/notices', icon: Bell, label: 'Notices' },
      ],
    },
    {
      section: 'Career & Community',
      items: [
        { to: '/momentum', icon: Activity, label: 'Weekly Activity' },
        { to: '/ai', icon: Sparkles, label: 'Career Assistant' },
        { to: '/career-switcher', icon: Shuffle, label: 'Career Switcher' },
        { to: '/leaderboard', icon: Trophy, label: 'Leaderboard' },
      ],
    },
  ],
  collegeAdmin: [
    {
      section: 'Administration',
      items: [
        { to: '/admin/college', icon: LayoutDashboard, label: 'Overview', end: true },
        { to: '/admin/college/users', icon: Users, label: 'Members' },
        { to: '/admin/college/verification', icon: ShieldCheck, label: 'Verifications' },
        { to: '/admin/drives', icon: Briefcase, label: 'Placement Drives' },
        { to: '/admin/college/campaigns', icon: Target, label: 'Campaigns' },
        { to: '/admin/college/donations', icon: HeartHandshake, label: 'Donations' },
        { to: '/admin/college/reports', icon: ShieldAlert, label: 'Reports' },
      ],
    },
    {
      section: 'Campus Network',
      items: [
        { to: '/notices', icon: Bell, label: 'Notices' },
        { to: '/directory', icon: Building2, label: 'Directory' },
        { to: '/chat', icon: MessageSquare, label: 'Messages' },
        { to: '/leaderboard', icon: Trophy, label: 'Leaderboard' },
      ],
    },
  ],
  superAdmin: [
    {
      section: 'Platform',
      items: [
        { to: '/admin/super', icon: LayoutDashboard, label: 'Overview', end: true },
        { to: '/admin/super/colleges', icon: Building2, label: 'Institutions' },
        { to: '/admin/super/requests', icon: FileCheck, label: 'Requests' },
        { to: '/admin/super/revenue', icon: CreditCard, label: 'Revenue' },
        { to: '/admin/super/users', icon: Users, label: 'Users' },
      ],
    },
  ],
};

const Sidebar = ({ isOpen, setIsOpen }) => {
  const { user, logout } = useContext(AuthContext);
  const navigate = useNavigate();
  const [isDesktop, setIsDesktop] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(min-width: 1024px)').matches : true
  );

  useEffect(() => {
    const mediaQuery = window.matchMedia('(min-width: 1024px)');
    const handleChange = (event) => setIsDesktop(event.matches);
    setIsDesktop(mediaQuery.matches);
    mediaQuery.addEventListener('change', handleChange);
    return () => mediaQuery.removeEventListener('change', handleChange);
  }, []);

  const closeSidebar = () => setIsOpen(false);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const role = user?.role;
  const sections = NAV_CONFIG[role] || [];
  const roleLabel = ROLE_LABELS[role] || 'Member';
  const isHiddenOffscreen = !isDesktop && !isOpen;

  return (
    <aside
      aria-label="Primary navigation"
      aria-hidden={isHiddenOffscreen || undefined}
      className={`fixed inset-y-0 left-0 z-40 w-64 shrink-0 flex flex-col bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 transform transition-transform duration-200 ease-out lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 ${
        isOpen ? 'translate-x-0' : '-translate-x-full'
      }`}
    >
      {/* Brand Header */}
      <div className="h-16 px-4 flex items-center justify-between border-b border-slate-200 dark:border-slate-800 shrink-0">
        <Link
          to="/"
          onClick={closeSidebar}
          className="flex items-center gap-2.5 min-w-0"
        >
          <div className="w-8 h-8 rounded-lg bg-indigo-600 flex items-center justify-center shrink-0">
            <BrandMark />
          </div>
          <div className="min-w-0">
            <span className="block text-sm font-bold text-slate-900 dark:text-slate-50 tracking-tight truncate">
              Campus Nexus
            </span>
            <span className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate">
              Institutional Network
            </span>
          </div>
        </Link>

        <button
          type="button"
          onClick={closeSidebar}
          aria-label="Close navigation menu"
          className="lg:hidden p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-200 transition-colors"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      {/* Scrollable Navigation */}
      <nav className="flex-1 overflow-y-auto px-3 pb-4 custom-scrollbar">
        {sections.map((group) => (
          <div key={group.section}>
            <SectionLabel label={group.section} />
            <div className="space-y-0.5">
              {group.items.map((item) => (
                <NavItem
                  key={item.to}
                  to={item.to}
                  icon={item.icon}
                  label={item.label}
                  end={item.end}
                  onNavigate={closeSidebar}
                />
              ))}
            </div>
          </div>
        ))}
      </nav>

      {/* Footer: Profile + Sign Out */}
      <div className="p-3 border-t border-slate-200 dark:border-slate-800 space-y-2 shrink-0">
        <NavLink
          to="/profile"
          onClick={closeSidebar}
          className={({ isActive }) =>
            `flex items-center gap-3 p-2 rounded-lg transition-colors border ${
              isActive
                ? 'bg-indigo-50/70 dark:bg-indigo-950/50 border-indigo-200 dark:border-indigo-800/70'
                : 'border-transparent hover:bg-slate-100 dark:hover:bg-slate-800/70'
            }`
          }
        >
          {user?.profilePicture ? (
            <img
              src={user.profilePicture}
              alt={user.name || 'User avatar'}
              className="w-9 h-9 rounded-full object-cover border border-slate-200 dark:border-slate-700 shrink-0"
            />
          ) : (
            <div className="w-9 h-9 rounded-full bg-indigo-600 text-white text-xs font-semibold flex items-center justify-center shrink-0">
              {getInitials(user?.name)}
            </div>
          )}
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate leading-tight">
              {user?.name || 'Account'}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
              {roleLabel}
            </p>
          </div>
        </NavLink>

        <button
          type="button"
          onClick={handleLogout}
          className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs font-medium text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-rose-50 hover:text-rose-700 dark:hover:bg-rose-950/60 dark:hover:text-rose-300 border border-slate-200 dark:border-slate-700 hover:border-rose-200 dark:hover:border-rose-800/60 transition-colors"
        >
          <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
          Sign out
        </button>
      </div>
    </aside>
  );
};

export default Sidebar;
