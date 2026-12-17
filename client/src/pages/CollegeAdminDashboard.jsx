import { useState, useEffect, useContext, useCallback, useRef } from 'react';
import { Loader2, AlertCircle } from 'lucide-react';
import { AuthContext } from '../contexts/AuthContext';
import api from '../services/api';
import { Card, CardContent } from '../components/ui/Card';
import Button from '../components/ui/Button';
import OverviewSection from '../components/collegeAdmin/OverviewSection';
import UserManagementSection from '../components/collegeAdmin/UserManagementSection';
import VerificationSection from '../components/collegeAdmin/VerificationSection';
import ReportsSection from '../components/collegeAdmin/ReportsSection';
import CampaignsSection from '../components/collegeAdmin/CampaignsSection';
import DonationsSection from '../components/collegeAdmin/DonationsSection';

const ALLOWED_SECTIONS = new Set([
  'overview',
  'users',
  'verification',
  'reports',
  'campaigns',
  'donations',
]);

const CollegeAdminDashboard = ({ section = 'overview' }) => {
  const { user } = useContext(AuthContext);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [statsError, setStatsError] = useState(null);
  const abortRef = useRef(null);

  const activeSection = ALLOWED_SECTIONS.has(section) ? section : 'overview';
  const collegeName =
    user?.collegeId?.name || user?.college || 'Your Institution';

  const fetchStats = useCallback(async ({ isBackground = false } = {}) => {
    if (abortRef.current) {
      abortRef.current.abort();
    }
    const controller = new AbortController();
    abortRef.current = controller;

    if (isBackground) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setStatsError(null);

    try {
      const { data } = await api.get('/college-admin/stats', {
        signal: controller.signal,
      });
      setStats(data && typeof data === 'object' ? data : {});
    } catch (err) {
      if (
        err?.code === 'ERR_CANCELED' ||
        err?.name === 'CanceledError' ||
        controller.signal.aborted
      ) {
        return;
      }
      const message =
        err.response?.data?.message || 'Unable to load campus overview statistics.';
      setStatsError(message);
    } finally {
      if (abortRef.current === controller) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, []);

  useEffect(() => {
    fetchStats();
    return () => {
      if (abortRef.current) {
        abortRef.current.abort();
      }
    };
  }, [fetchStats]);

  const refreshStats = useCallback(() => {
    fetchStats({ isBackground: true });
  }, [fetchStats]);

  const handleRetryStats = useCallback(() => {
    fetchStats({ isBackground: Boolean(stats) });
  }, [fetchStats, stats]);

  if (activeSection === 'overview' && loading && !stats) {
    return (
      <div className="min-h-[55vh] flex flex-col items-center justify-center gap-3 px-4">
        <Loader2
          className="w-7 h-7 text-indigo-600 dark:text-indigo-400 animate-spin"
          aria-hidden="true"
        />
        <p className="text-sm font-medium text-slate-500 dark:text-slate-400">
          Loading campus overview...
        </p>
      </div>
    );
  }

  if (activeSection === 'overview' && !loading && statsError && !stats) {
    return (
      <div className="py-10">
        <Card className="max-w-lg mx-auto">
          <CardContent className="py-10 flex flex-col items-center justify-center text-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center">
              <AlertCircle className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="space-y-1">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Unable to load campus overview
              </h2>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                {statsError}
              </p>
            </div>
            <Button variant="primary" size="sm" onClick={handleRetryStats}>
              Retry
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="pb-8">
      {activeSection === 'overview' && (
        <OverviewSection
          stats={stats}
          statsError={statsError}
          onRetryStats={handleRetryStats}
          collegeName={collegeName}
          refreshing={refreshing}
        />
      )}
      {activeSection === 'users' && (
        <UserManagementSection onRefresh={refreshStats} />
      )}
      {activeSection === 'verification' && (
        <VerificationSection onRefresh={refreshStats} />
      )}
      {activeSection === 'reports' && (
        <ReportsSection onRefresh={refreshStats} />
      )}
      {activeSection === 'campaigns' && (
        <CampaignsSection onRefresh={refreshStats} />
      )}
      {activeSection === 'donations' && <DonationsSection />}
    </div>
  );
};

export default CollegeAdminDashboard;
