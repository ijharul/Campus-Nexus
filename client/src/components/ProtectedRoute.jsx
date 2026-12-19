import { useContext } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { AuthContext } from '../contexts/AuthContext';

const ROLE_HOME = {
  student: '/student/dashboard',
  alumni: '/alumni/dashboard',
  collegeAdmin: '/admin/college',
  superAdmin: '/admin/super',
};

export const getRoleHome = (role) => ROLE_HOME[role] || '/login';

const ProtectedRoute = ({ children, allowedRoles }) => {
  const { user, loading } = useContext(AuthContext);
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 dark:bg-slate-950 px-4">
        <Loader2 className="w-8 h-8 text-indigo-600 dark:text-indigo-400 animate-spin" aria-hidden="true" />
        <p className="mt-3 text-sm font-medium text-slate-600 dark:text-slate-400">
          Loading Campus Nexus...
        </p>
      </div>
    );
  }

  // Guest-only routes (e.g., /login, /signup)
  if (allowedRoles === null) {
    if (user && ROLE_HOME[user.role]) {
      const target = ROLE_HOME[user.role];
      if (target !== location.pathname) {
        return <Navigate to={target} replace />;
      }
    }
    return children || <Outlet />;
  }

  // Authenticated routes
  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (!ROLE_HOME[user.role]) {
    if (location.pathname !== '/login') {
      return <Navigate to="/login" replace />;
    }
    return children || <Outlet />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    const target = getRoleHome(user.role);
    if (target !== location.pathname) {
      return <Navigate to={target} replace />;
    }
    return <Navigate to="/login" replace />;
  }

  return children || <Outlet />;
};

export default ProtectedRoute;
