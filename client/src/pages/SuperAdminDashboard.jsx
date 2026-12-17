import { useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Loader2, AlertCircle, RefreshCw } from 'lucide-react';
import { AuthContext } from '../contexts/AuthContext';
import api from '../services/api';
import { Card, CardContent } from '../components/ui/Card';
import Button from '../components/ui/Button';
import OverviewSection from '../components/superAdmin/OverviewSection';
import CollegesSection from '../components/superAdmin/CollegesSection';
import RequestsSection from '../components/superAdmin/RequestsSection';
import RevenueSection from '../components/superAdmin/RevenueSection';
import UsersSection from '../components/superAdmin/UsersSection';

const VALID_SECTIONS = ['overview', 'colleges', 'requests', 'revenue', 'users'];

const INITIAL_ERRORS = {
  colleges: null,
  users: null,
  analytics: null,
  requests: null,
};

const isCanceledError = (err) =>
  err?.code === 'ERR_CANCELED' ||
  err?.name === 'CanceledError' ||
  err?.name === 'AbortError';

const SuperAdminDashboard = ({ section = 'overview' }) => {
  const { user } = useContext(AuthContext);
  const [colleges, setColleges] = useState([]);
  const [allUsers, setAllUsers] = useState([]);
  const [requests, setRequests] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [errors, setErrors] = useState(INITIAL_ERRORS);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [allFailed, setAllFailed] = useState(false);

  const abortRef = useRef(null);
  const hasLoadedOnceRef = useRef(false);

  const activeSection = VALID_SECTIONS.includes(section) ? section : 'overview';

  const fetchData = useCallback(async () => {
    if (abortRef.current) {
      abortRef.current.abort();
    }
    const controller = new AbortController();
    abortRef.current = controller;

    if (hasLoadedOnceRef.current) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }

    const requestConfig = { signal: controller.signal };
    const results = await Promise.allSettled([
      api.get('/colleges/manage', requestConfig),
      api.get('/users/all', requestConfig),
      api.get('/analytics', requestConfig),
      api.get('/super/requests', requestConfig),
    ]);

    if (controller.signal.aborted) return;

    const allCanceled = results.every(
      (res) => res.status === 'rejected' && isCanceledError(res.reason)
    );
    if (allCanceled) return;

    const [collegesRes, usersRes, analyticsRes, requestsRes] = results;
    const nextErrors = { ...INITIAL_ERRORS };

    if (collegesRes.status === 'fulfilled') {
      const val = collegesRes.value?.data;
      setColleges(Array.isArray(val) ? val : []);
    } else if (!isCanceledError(collegesRes.reason)) {
      nextErrors.colleges =
        collegesRes.reason?.response?.data?.message ||
        'Unable to load partner institutions.';
    }

    if (usersRes.status === 'fulfilled') {
      const val = usersRes.value?.data;
      setAllUsers(Array.isArray(val) ? val : []);
    } else if (!isCanceledError(usersRes.reason)) {
      nextErrors.users =
        usersRes.reason?.response?.data?.message ||
        'Unable to load platform users.';
    }

    if (analyticsRes.status === 'fulfilled') {
      const val = analyticsRes.value?.data;
      setAnalytics(val && typeof val === 'object' ? val : null);
    } else if (!isCanceledError(analyticsRes.reason)) {
      nextErrors.analytics =
        analyticsRes.reason?.response?.data?.message ||
        'Unable to load platform analytics.';
    }

    if (requestsRes.status === 'fulfilled') {
      const val = requestsRes.value?.data;
      setRequests(Array.isArray(val) ? val : []);
    } else if (!isCanceledError(requestsRes.reason)) {
      nextErrors.requests =
        requestsRes.reason?.response?.data?.message ||
        'Unable to load onboarding requests.';
    }

    const everyEndpointFailed =
      Boolean(nextErrors.colleges) &&
      Boolean(nextErrors.users) &&
      Boolean(nextErrors.analytics) &&
      Boolean(nextErrors.requests);

    setErrors(nextErrors);
    setAllFailed(everyEndpointFailed && !hasLoadedOnceRef.current);

    if (!everyEndpointFailed) {
      hasLoadedOnceRef.current = true;
    }

    setLoading(false);
    setRefreshing(false);
  }, []);

  useEffect(() => {
    fetchData();
    return () => {
      if (abortRef.current) {
        abortRef.current.abort();
      }
    };
  }, [fetchData]);

  if (loading) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center px-4">
        <Loader2
          className="w-7 h-7 text-indigo-600 dark:text-indigo-400 animate-spin"
          aria-hidden="true"
        />
        <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">
          Loading platform administration data...
        </p>
      </div>
    );
  }

  if (allFailed) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center px-4">
        <Card className="w-full max-w-md">
          <CardContent className="text-center space-y-4 py-8">
            <div className="w-12 h-12 mx-auto rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-900/60 text-rose-600 dark:text-rose-400 flex items-center justify-center">
              <AlertCircle className="w-6 h-6" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50">
                Unable to load administration dashboard
              </h2>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                We could not reach the Campus Nexus administration endpoints.
                Please verify your connection and try again.
              </p>
            </div>
            <Button variant="primary" onClick={fetchData}>
              <RefreshCw className="w-4 h-4" aria-hidden="true" />
              Retry
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="animate-in fade-in">
      {activeSection === 'overview' && (
        <OverviewSection
          analytics={analytics}
          colleges={colleges}
          requests={errors.requests ? null : requests}
          error={errors.analytics}
          refreshing={refreshing}
          onRefresh={fetchData}
        />
      )}

      {activeSection === 'colleges' && (
        <CollegesSection
          colleges={colleges}
          error={errors.colleges}
          onRefresh={fetchData}
        />
      )}

      {activeSection === 'requests' && (
        <RequestsSection
          requests={requests}
          error={errors.requests}
          onRefresh={fetchData}
        />
      )}

      {activeSection === 'revenue' && (
        <RevenueSection
          analytics={analytics}
          error={errors.analytics}
          refreshing={refreshing}
          onRefresh={fetchData}
        />
      )}

      {activeSection === 'users' && (
        <UsersSection
          allUsers={allUsers}
          currentUser={user}
          error={errors.users}
          onRefresh={fetchData}
        />
      )}
    </div>
  );
};

export default SuperAdminDashboard;
