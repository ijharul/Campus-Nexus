import { useContext } from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { AuthContext } from '../contexts/AuthContext';

export const getRoleHome = (role) => {
  switch (role) {
    case 'student':
      return '/student/dashboard';
    case 'alumni':
      return '/alumni/dashboard';
    case 'collegeAdmin':
      return '/admin/college';
    case 'superAdmin':
      return '/admin/super';
    default:
      return '/login';
  }
};

const ProtectedRoute = ({ children, allowedRoles }) => {
  const { user, loading } = useContext(AuthContext);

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
    if (user) {
      const target = getRoleHome(user.role);
      if (target !== '/login') {
        return <Navigate to={target} replace />;
      }
    }
    return children || <Outlet />;
  }

  // Authenticated routes
  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to={getRoleHome(user.role)} replace />;
  }

  return children || <Outlet />;
};

export default ProtectedRoute;
