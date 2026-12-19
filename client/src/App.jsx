import { lazy, Suspense, useContext } from 'react';
import {
  BrowserRouter as Router,
  Routes,
  Route,
  Navigate,
} from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { Loader2 } from 'lucide-react';
import { AuthProvider, AuthContext } from './contexts/AuthContext';
import { ThemeProvider, ThemeContext } from './contexts/ThemeContext';
import { SocketProvider } from './contexts/SocketContext';
import ProtectedRoute, { getRoleHome } from './components/ProtectedRoute';
import DashboardLayout from './components/DashboardLayout';

// Lazy-loaded Pages
const Login = lazy(() => import('./pages/Login'));
const Signup = lazy(() => import('./pages/Signup'));
const ForgotPassword = lazy(() => import('./pages/ForgotPassword'));
const ResetPassword = lazy(() => import('./pages/ResetPassword'));
const PublicProfile = lazy(() => import('./pages/PublicProfile'));

const StudentDashboard = lazy(() => import('./pages/StudentDashboard'));
const StudentPlanner = lazy(() => import('./pages/StudentPlanner'));
const OpportunityHub = lazy(() => import('./pages/OpportunityHub'));
const Pricing = lazy(() => import('./pages/Pricing'));

const AlumniDashboard = lazy(() => import('./pages/AlumniDashboard'));
const AlumniDonations = lazy(() => import('./pages/AlumniDonations'));

const Mentorship = lazy(() => import('./pages/Mentorship'));
const Referrals = lazy(() => import('./pages/Referrals'));
const CareerAssistant = lazy(() => import('./pages/NexusIQ'));
const CareerSwitcher = lazy(() => import('./pages/CareerSwitcher'));
const WeeklyMomentum = lazy(() => import('./pages/WeeklyMomentum'));

const CollegeAdminDashboard = lazy(() => import('./pages/CollegeAdminDashboard'));
const PlacementDrives = lazy(() => import('./pages/PlacementDrives'));
const CreatePlacementDrive = lazy(() => import('./pages/CreatePlacementDrive'));
const PlacementDriveDetails = lazy(() => import('./pages/PlacementDriveDetails'));

const SuperAdminDashboard = lazy(() => import('./pages/SuperAdminDashboard'));

const Directory = lazy(() => import('./pages/Directory'));
const Leaderboard = lazy(() => import('./pages/Leaderboard'));
const Notices = lazy(() => import('./pages/Notices'));
const Chat = lazy(() => import('./pages/Chat'));
const Profile = lazy(() => import('./pages/Profile'));

const ALL_ROLES = ['student', 'alumni', 'collegeAdmin', 'superAdmin'];
const STUDENT_ONLY = ['student'];
const ALUMNI_ONLY = ['alumni'];
const STUDENT_AND_ALUMNI = ['student', 'alumni'];
const COLLEGE_ADMIN_ONLY = ['collegeAdmin'];
const SUPER_ADMIN_ONLY = ['superAdmin'];
const CAMPUS_ROLES = ['student', 'alumni', 'collegeAdmin'];

const PageLoader = () => (
  <div className="min-h-[60vh] flex flex-col items-center justify-center px-4">
    <Loader2 className="w-7 h-7 text-indigo-600 dark:text-indigo-400 animate-spin" aria-hidden="true" />
    <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">Loading view...</p>
  </div>
);

const RoleRedirect = () => {
  const { user, loading } = useContext(AuthContext);
  if (loading) return <PageLoader />;
  if (!user) return <Navigate to="/login" replace />;
  return <Navigate to={getRoleHome(user.role)} replace />;
};

const ThemedToaster = () => {
  const { isDark } = useContext(ThemeContext);
  const baseStyle = isDark
    ? {
        background: '#1D1B18',
        color: '#FAF8F5',
        border: '1px solid #2A2622',
        fontSize: '14px',
        boxShadow: '0 10px 30px -10px rgba(0, 0, 0, 0.55)',
      }
    : {
        background: '#FFFFFF',
        color: '#1D1B18',
        border: '1px solid #E6E0D6',
        fontSize: '14px',
        boxShadow: '0 10px 30px -10px rgba(20, 19, 17, 0.18)',
      };

  return (
    <Toaster
      position="top-right"
      containerStyle={{ zIndex: 9999 }}
      toastOptions={{
        duration: 4500,
        style: baseStyle,
        error: {
          duration: 6000,
          style: isDark
            ? {
                ...baseStyle,
                background: '#261417',
                color: '#FFE4E6',
                border: '1px solid #BE123C',
              }
            : {
                ...baseStyle,
                background: '#FFF1F2',
                color: '#881337',
                border: '1px solid #FB7185',
              },
        },
        success: {
          duration: 4000,
          style: isDark
            ? {
                ...baseStyle,
                background: '#10241D',
                color: '#D1FAE5',
                border: '1px solid #047857',
              }
            : {
                ...baseStyle,
                background: '#ECFDF5',
                color: '#065F46',
                border: '1px solid #34D399',
              },
        },
      }}
    />
  );
};

function App() {
  return (
    <Router>
      <ThemeProvider>
        <AuthProvider>
          <SocketProvider>
            <ThemedToaster />
            <Suspense fallback={<PageLoader />}>
              <Routes>
                {/* Public & Guest-only Routes */}
                <Route
                  path="/login"
                  element={
                    <ProtectedRoute allowedRoles={null}>
                      <Login />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/signup"
                  element={
                    <ProtectedRoute allowedRoles={null}>
                      <Signup />
                    </ProtectedRoute>
                  }
                />
                <Route path="/u/:username" element={<PublicProfile />} />
                <Route path="/alumni/:id" element={<PublicProfile />} />
                <Route path="/forgot-password" element={<ForgotPassword />} />
                <Route path="/reset-password/:token" element={<ResetPassword />} />
                <Route path="/" element={<RoleRedirect />} />

                {/* Authenticated App Shell */}
                <Route element={<ProtectedRoute allowedRoles={ALL_ROLES} />}>
                  <Route element={<DashboardLayout />}>
                    {/* Student-only routes */}
                    <Route element={<ProtectedRoute allowedRoles={STUDENT_ONLY} />}>
                      <Route path="/student/dashboard" element={<StudentDashboard />} />
                      <Route path="/student/planner" element={<StudentPlanner />} />
                      <Route path="/student/drives" element={<Navigate to="/opportunity-hub" replace />} />
                      <Route path="/opportunity-hub" element={<OpportunityHub />} />
                      <Route path="/ai" element={<CareerAssistant />} />
                      <Route path="/pricing" element={<Pricing />} />
                    </Route>

                    {/* Alumni-only routes */}
                    <Route element={<ProtectedRoute allowedRoles={ALUMNI_ONLY} />}>
                      <Route path="/alumni/dashboard" element={<AlumniDashboard />} />
                      <Route path="/alumni/donations" element={<AlumniDonations />} />
                      <Route path="/career-switcher" element={<CareerSwitcher />} />
                    </Route>

                    {/* Student & Alumni shared routes */}
                    <Route element={<ProtectedRoute allowedRoles={STUDENT_AND_ALUMNI} />}>
                      <Route path="/mentorship" element={<Mentorship />} />
                      <Route path="/referrals" element={<Referrals />} />
                      <Route path="/momentum" element={<WeeklyMomentum />} />
                    </Route>

                    {/* College Admin routes */}
                    <Route element={<ProtectedRoute allowedRoles={COLLEGE_ADMIN_ONLY} />}>
                      <Route path="/admin/college" element={<CollegeAdminDashboard section="overview" />} />
                      <Route path="/admin/college/users" element={<CollegeAdminDashboard section="users" />} />
                      <Route path="/admin/college/reports" element={<CollegeAdminDashboard section="reports" />} />
                      <Route path="/admin/college/campaigns" element={<CollegeAdminDashboard section="campaigns" />} />
                      <Route path="/admin/college/verification" element={<CollegeAdminDashboard section="verification" />} />
                      <Route path="/admin/college/donations" element={<CollegeAdminDashboard section="donations" />} />
                      <Route path="/admin/drives" element={<PlacementDrives />} />
                      <Route path="/admin/drives/create" element={<CreatePlacementDrive />} />
                      <Route path="/admin/drives/:id" element={<PlacementDriveDetails />} />
                    </Route>

                    {/* Super Admin routes */}
                    <Route element={<ProtectedRoute allowedRoles={SUPER_ADMIN_ONLY} />}>
                      <Route path="/admin/super" element={<SuperAdminDashboard section="overview" />} />
                      <Route path="/admin/super/colleges" element={<SuperAdminDashboard section="colleges" />} />
                      <Route path="/admin/super/revenue" element={<SuperAdminDashboard section="revenue" />} />
                      <Route path="/admin/super/requests" element={<SuperAdminDashboard section="requests" />} />
                      <Route path="/admin/super/users" element={<SuperAdminDashboard section="users" />} />
                    </Route>

                    {/* Campus community shared routes */}
                    <Route element={<ProtectedRoute allowedRoles={CAMPUS_ROLES} />}>
                      <Route path="/directory" element={<Directory />} />
                      <Route path="/leaderboard" element={<Leaderboard />} />
                      <Route path="/notices" element={<Notices />} />
                      <Route path="/chat" element={<Chat />} />
                      <Route path="/profile/:userId" element={<Profile />} />
                    </Route>

                    {/* Own profile accessible to all authenticated roles */}
                    <Route path="/profile" element={<Profile />} />
                  </Route>
                </Route>

                {/* Catch-all */}
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </Suspense>
          </SocketProvider>
        </AuthProvider>
      </ThemeProvider>
    </Router>
  );
}

export default App;
