import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { Link } from 'react-router-dom';
import {
  HeartHandshake,
  Receipt,
  Users,
  Search,
  Loader2,
  AlertCircle,
  RefreshCw,
} from 'lucide-react';
import api from '../../services/api';
import PageHeader from '../ui/PageHeader';
import StatCard from '../ui/StatCard';
import { Card, CardContent } from '../ui/Card';
import Input from '../ui/Input';
import Button from '../ui/Button';
import Badge from '../ui/Badge';
import EmptyState from '../ui/EmptyState';
import {
  getInitials,
  formatINR,
  formatDate,
  formatDateTime,
} from '../../utils/sanitizeUrl';

const GENERAL_FUND_FILTER = '__general__';

const DonationsSection = () => {
  const [donations, setDonations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState('');
  const [campaignFilter, setCampaignFilter] = useState('all');
  const abortRef = useRef(null);

  const fetchDonations = useCallback(async () => {
    if (abortRef.current) {
      abortRef.current.abort();
    }
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    setError(null);

    try {
      const { data } = await api.get('/college-admin/donations', {
        signal: controller.signal,
      });
      setDonations(Array.isArray(data) ? data : []);
    } catch (err) {
      if (
        err?.code === 'ERR_CANCELED' ||
        err?.name === 'CanceledError' ||
        controller.signal.aborted
      ) {
        return;
      }
      const message =
        err.response?.data?.message || 'Unable to load donation records.';
      setError(message);
    } finally {
      if (abortRef.current === controller) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    fetchDonations();
    return () => {
      if (abortRef.current) {
        abortRef.current.abort();
      }
    };
  }, [fetchDonations]);

  const summary = useMemo(() => {
    let totalAmount = 0;
    const donorIds = new Set();

    for (const donation of donations) {
      const numeric = Number(donation.amount);
      if (Number.isFinite(numeric) && numeric > 0) {
        totalAmount += numeric;
      }
      const donorId =
        typeof donation.donorId === 'object' && donation.donorId !== null
          ? donation.donorId._id
          : donation.donorId;
      if (donorId) {
        donorIds.add(String(donorId));
      }
    }

    return {
      totalAmount,
      totalCount: donations.length,
      uniqueDonors: donorIds.size,
      latestDate: donations[0]?.createdAt || null,
    };
  }, [donations]);

  const campaignOptions = useMemo(() => {
    const map = new Map();
    let hasGeneral = false;

    for (const donation of donations) {
      if (donation.campaignId?._id) {
        const key = String(donation.campaignId._id);
        if (!map.has(key)) {
          map.set(key, donation.campaignId.title || 'Untitled Campaign');
        }
      } else {
        hasGeneral = true;
      }
    }

    const options = Array.from(map.entries()).map(([id, title]) => ({
      id,
      title,
    }));
    options.sort((a, b) => a.title.localeCompare(b.title));

    if (hasGeneral) {
      options.unshift({ id: GENERAL_FUND_FILTER, title: 'General Campus Fund' });
    }
    return options;
  }, [donations]);

  const filteredDonations = useMemo(() => {
    const query = search.trim().toLowerCase();

    return donations.filter((donation) => {
      const campaignKey = donation.campaignId?._id
        ? String(donation.campaignId._id)
        : GENERAL_FUND_FILTER;

      if (campaignFilter !== 'all' && campaignKey !== campaignFilter) {
        return false;
      }

      if (!query) return true;

      const donorName = (donation.donorId?.name || 'Anonymous').toLowerCase();
      const donorEmail = (donation.donorId?.email || '').toLowerCase();
      const campaignTitle = (
        donation.campaignId?.title || 'General Campus Fund'
      ).toLowerCase();

      return (
        donorName.includes(query) ||
        donorEmail.includes(query) ||
        campaignTitle.includes(query)
      );
    });
  }, [donations, search, campaignFilter]);

  const hasActiveFilters = Boolean(search.trim()) || campaignFilter !== 'all';

  return (
    <div className="space-y-6 animate-in fade-in">
      <PageHeader
        title="Campus Donations"
        description="Track alumni contributions across institutional campaigns and general campus funds."
        actions={
          <Button
            variant="secondary"
            size="sm"
            onClick={fetchDonations}
            disabled={loading}
          >
            <RefreshCw className="w-4 h-4" aria-hidden="true" />
            Refresh
          </Button>
        }
      />

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard
          label="Total Contributions"
          value={formatINR(summary.totalAmount)}
          subtext="Verified donations received"
          icon={HeartHandshake}
          tone="emerald"
        />
        <StatCard
          label="Total Transactions"
          value={summary.totalCount.toLocaleString('en-IN')}
          subtext={
            summary.latestDate
              ? `Latest on ${formatDate(summary.latestDate)}`
              : 'No transactions yet'
          }
          icon={Receipt}
          tone="indigo"
        />
        <StatCard
          label="Unique Donors"
          value={summary.uniqueDonors.toLocaleString('en-IN')}
          subtext="Distinct contributing members"
          icon={Users}
          tone="sky"
        />
      </div>

      {/* Filter Toolbar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
        <div className="flex-1">
          <Input
            icon={Search}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search by donor name, email, or campaign..."
            aria-label="Search donations"
          />
        </div>

        <div className="sm:w-64">
          <label htmlFor="donations-campaign-filter" className="sr-only">
            Filter by campaign
          </label>
          <select
            id="donations-campaign-filter"
            value={campaignFilter}
            onChange={(event) => setCampaignFilter(event.target.value)}
            className="input-field"
          >
            <option value="all">All Campaigns</option>
            {campaignOptions.map((option) => (
              <option key={option.id} value={option.id}>
                {option.title}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Content */}
      {loading ? (
        <Card>
          <CardContent className="py-16 flex flex-col items-center justify-center gap-3">
            <Loader2
              className="w-6 h-6 text-indigo-600 dark:text-indigo-400 animate-spin"
              aria-hidden="true"
            />
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Loading donation records...
            </p>
          </CardContent>
        </Card>
      ) : error ? (
        <Card>
          <CardContent className="py-12 flex flex-col items-center justify-center text-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center">
              <AlertCircle className="w-5 h-5" aria-hidden="true" />
            </div>
            <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
              {error}
            </p>
            <Button variant="secondary" size="sm" onClick={fetchDonations}>
              Retry
            </Button>
          </CardContent>
        </Card>
      ) : filteredDonations.length === 0 ? (
        <EmptyState
          icon={HeartHandshake}
          title={
            donations.length === 0
              ? 'No donations recorded yet'
              : 'No matching donations'
          }
          description={
            donations.length === 0
              ? 'Alumni contributions to your institution will appear here once completed.'
              : 'Try clearing your search term or selecting a different campaign.'
          }
          action={
            hasActiveFilters ? (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  setSearch('');
                  setCampaignFilter('all');
                }}
              >
                Clear Filters
              </Button>
            ) : null
          }
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800/50 border-b border-slate-200 dark:border-slate-800">
                  <th className="px-5 py-3.5 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Donor
                  </th>
                  <th className="px-5 py-3.5 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Campaign
                  </th>
                  <th className="px-5 py-3.5 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Amount
                  </th>
                  <th className="px-5 py-3.5 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Date &amp; Time
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
                {filteredDonations.map((donation) => {
                  const donor = donation.donorId;
                  const donorName = donor?.name || 'Anonymous';
                  const donorId = donor?._id;
                  const campaignTitle =
                    donation.campaignId?.title || 'General Campus Fund';

                  return (
                    <tr
                      key={donation._id}
                      className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      {/* Donor */}
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3 min-w-0">
                          {donorId ? (
                            <Link
                              to={`/profile/${donorId}`}
                              className="w-9 h-9 rounded-full overflow-hidden shrink-0 border border-slate-200 dark:border-slate-700"
                            >
                              {donor.profilePicture ? (
                                <img
                                  src={donor.profilePicture}
                                  alt={donorName}
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <span className="w-full h-full bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 text-xs font-semibold flex items-center justify-center">
                                  {getInitials(donorName)}
                                </span>
                              )}
                            </Link>
                          ) : (
                            <span className="w-9 h-9 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-semibold flex items-center justify-center shrink-0">
                              {getInitials(donorName)}
                            </span>
                          )}

                          <div className="min-w-0">
                            {donorId ? (
                              <Link
                                to={`/profile/${donorId}`}
                                className="font-medium text-slate-900 dark:text-slate-100 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors truncate block"
                              >
                                {donorName}
                              </Link>
                            ) : (
                              <p className="font-medium text-slate-900 dark:text-slate-100 truncate">
                                {donorName}
                              </p>
                            )}
                            {donor?.email && (
                              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                                {donor.email}
                              </p>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* Campaign */}
                      <td className="px-5 py-4">
                        <div className="min-w-0">
                          <p className="font-medium text-slate-800 dark:text-slate-200">
                            {campaignTitle}
                          </p>
                          {donation.message && (
                            <p className="text-xs text-slate-500 dark:text-slate-400 truncate max-w-xs mt-0.5">
                              {donation.message}
                            </p>
                          )}
                        </div>
                      </td>

                      {/* Amount */}
                      <td className="px-5 py-4">
                        <Badge tone="emerald" className="tabular-nums font-semibold">
                          {formatINR(donation.amount)}
                        </Badge>
                      </td>

                      {/* Date & Time */}
                      <td className="px-5 py-4 whitespace-nowrap">
                        <p className="text-xs font-medium text-slate-800 dark:text-slate-200">
                          {formatDate(donation.createdAt)}
                        </p>
                        {formatDateTime(donation.createdAt).includes(',') && (
                          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                            {formatDateTime(donation.createdAt).split(',').slice(1).join(',').trim()}
                          </p>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
};

export default DonationsSection;
