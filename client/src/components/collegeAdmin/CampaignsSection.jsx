import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  TrendingUp,
  Plus,
  X,
  Calendar,
  IndianRupee,
  ChevronDown,
  ChevronUp,
  Loader2,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';
import api from '../../services/api';
import PageHeader from '../ui/PageHeader';
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
} from '../ui/Card';
import Input from '../ui/Input';
import Button from '../ui/Button';
import Badge from '../ui/Badge';
import EmptyState from '../ui/EmptyState';
import { getInitials, formatINR, formatDate } from '../../utils/sanitizeUrl';

const INITIAL_FORM = {
  title: '',
  description: '',
  goalAmount: '',
  endDate: '',
};

const getTodayLocalISO = () => {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const isCampaignExpired = (endDate) => {
  if (!endDate) return false;
  if (typeof endDate === 'string') {
    const trimmed = endDate.trim();
    const dateOnlyMatch = trimmed.match(
      /^(\d{4})-(\d{2})-(\d{2})(?:$|T00:00:00(?:\.000)?Z?$)/
    );
    if (dateOnlyMatch) {
      const year = Number(dateOnlyMatch[1]);
      const month = Number(dateOnlyMatch[2]) - 1;
      const day = Number(dateOnlyMatch[3]);
      const localEndOfDay = new Date(year, month, day, 23, 59, 59, 999);
      if (Number.isNaN(localEndOfDay.getTime())) return false;
      return Date.now() > localEndOfDay.getTime();
    }
  }
  const parsed = new Date(endDate);
  if (Number.isNaN(parsed.getTime())) return false;
  const localEndOfDay = new Date(
    parsed.getFullYear(),
    parsed.getMonth(),
    parsed.getDate(),
    23,
    59,
    59,
    999
  );
  return Date.now() > localEndOfDay.getTime();
};

const CampaignsSection = ({ onRefresh }) => {
  const [campaigns, setCampaigns] = useState([]);
  const [donations, setDonations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [donationsWarning, setDonationsWarning] = useState(false);

  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(INITIAL_FORM);
  const [formErrors, setFormErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [expandedId, setExpandedId] = useState(null);

  const abortRef = useRef(null);

  const fetchCampaigns = useCallback(async () => {
    if (abortRef.current) {
      abortRef.current.abort();
    }
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    setError(null);
    setDonationsWarning(false);

    try {
      const [campaignsResult, donationsResult] = await Promise.allSettled([
        api.get('/college-admin/campaigns', { signal: controller.signal }),
        api.get('/college-admin/donations', { signal: controller.signal }),
      ]);

      if (controller.signal.aborted) return;

      if (campaignsResult.status === 'rejected') {
        const message =
          campaignsResult.reason?.response?.data?.message ||
          'Unable to load fundraising campaigns.';
        setError(message);
        return;
      }

      setCampaigns(
        Array.isArray(campaignsResult.value.data) ? campaignsResult.value.data : []
      );

      if (donationsResult.status === 'fulfilled') {
        setDonations(
          Array.isArray(donationsResult.value.data) ? donationsResult.value.data : []
        );
      } else {
        setDonations([]);
        setDonationsWarning(true);
      }
    } finally {
      if (abortRef.current === controller) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    fetchCampaigns();
    return () => {
      if (abortRef.current) {
        abortRef.current.abort();
      }
    };
  }, [fetchCampaigns]);

  const donationsByCampaign = useMemo(() => {
    const grouped = new Map();
    for (const donation of donations) {
      const campaignId =
        typeof donation.campaignId === 'object' && donation.campaignId !== null
          ? donation.campaignId._id
          : donation.campaignId;
      if (!campaignId) continue;
      const key = String(campaignId);
      if (!grouped.has(key)) {
        grouped.set(key, []);
      }
      grouped.get(key).push(donation);
    }
    return grouped;
  }, [donations]);

  const updateField = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    setFormErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  const validateForm = () => {
    const nextErrors = {};
    if (!form.title.trim()) {
      nextErrors.title = 'Campaign title is required.';
    }
    if (!form.description.trim()) {
      nextErrors.description = 'Campaign description is required.';
    }

    const parsedGoal = Number(form.goalAmount);
    if (
      form.goalAmount === '' ||
      !Number.isFinite(parsedGoal) ||
      parsedGoal < 1
    ) {
      nextErrors.goalAmount = 'Enter a valid goal amount of at least ₹1.';
    }

    if (form.endDate) {
      const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(form.endDate.trim());
      if (!match) {
        nextErrors.endDate = 'Please select a valid end date.';
      } else {
        const year = Number(match[1]);
        const month = Number(match[2]) - 1;
        const day = Number(match[3]);
        const candidate = new Date(year, month, day);
        const isRealDate =
          !Number.isNaN(candidate.getTime()) &&
          candidate.getFullYear() === year &&
          candidate.getMonth() === month &&
          candidate.getDate() === day;

        if (!isRealDate) {
          nextErrors.endDate = 'Please select a valid end date.';
        } else if (isCampaignExpired(form.endDate)) {
          nextErrors.endDate = 'End date must be today or a future date.';
        }
      }
    }

    return nextErrors;
  };

  const handleToggleForm = () => {
    if (submitting) return;
    setShowForm((prev) => {
      if (prev) {
        setForm(INITIAL_FORM);
        setFormErrors({});
      }
      return !prev;
    });
  };

  const handleCreate = async (event) => {
    event.preventDefault();
    const validationErrors = validateForm();
    if (Object.keys(validationErrors).length > 0) {
      setFormErrors(validationErrors);
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        title: form.title.trim(),
        description: form.description.trim(),
        goalAmount: Number(form.goalAmount),
        ...(form.endDate ? { endDate: form.endDate } : {}),
      };
      await api.post('/college-admin/campaigns', payload);
      toast.success('Giving campaign launched successfully.');
      setForm(INITIAL_FORM);
      setFormErrors({});
      setShowForm(false);
      await fetchCampaigns();
      onRefresh?.();
    } catch (err) {
      toast.error(
        err.response?.data?.message || 'Unable to create campaign. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const todayISO = getTodayLocalISO();

  return (
    <div className="space-y-6 animate-in fade-in">
      <PageHeader
        title="Giving Campaigns"
        description="Launch fundraising goals and track alumni contributions for institutional initiatives."
        actions={
          <Button
            variant={showForm ? 'secondary' : 'primary'}
            size="sm"
            onClick={handleToggleForm}
            disabled={submitting}
          >
            {showForm ? (
              <>
                <X className="w-4 h-4" aria-hidden="true" />
                Cancel
              </>
            ) : (
              <>
                <Plus className="w-4 h-4" aria-hidden="true" />
                New Campaign
              </>
            )}
          </Button>
        }
      />

      {/* Create Campaign Form */}
      {showForm && (
        <Card className="animate-in fade-in">
          <CardHeader>
            <CardTitle>Create Giving Campaign</CardTitle>
            <CardDescription>
              Alumni registered with your institution will be notified when the campaign goes live.
            </CardDescription>
          </CardHeader>

          <form onSubmit={handleCreate} noValidate>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="md:col-span-2">
                  <Input
                    label="Campaign Title"
                    required
                    value={form.title}
                    onChange={(event) => updateField('title', event.target.value)}
                    placeholder="e.g., Annual Library Modernization Fund"
                    error={formErrors.title}
                    disabled={submitting}
                  />
                </div>

                <div className="md:col-span-2">
                  <label
                    htmlFor="campaign-description"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                  >
                    Campaign Description
                  </label>
                  <textarea
                    id="campaign-description"
                    rows={4}
                    required
                    value={form.description}
                    onChange={(event) => updateField('description', event.target.value)}
                    placeholder="Describe the initiative, how contributions will be used, and the expected campus impact..."
                    disabled={submitting}
                    aria-invalid={formErrors.description ? 'true' : undefined}
                    className={`input-field resize-y min-h-[108px] ${
                      formErrors.description
                        ? 'border-rose-400 dark:border-rose-500 focus:border-rose-500 focus:ring-rose-500/25'
                        : ''
                    }`}
                  />
                  {formErrors.description && (
                    <p className="mt-1.5 text-xs font-medium text-rose-600 dark:text-rose-400">
                      {formErrors.description}
                    </p>
                  )}
                </div>

                <Input
                  label="Goal Amount (INR)"
                  type="number"
                  min="1"
                  step="any"
                  required
                  icon={IndianRupee}
                  value={form.goalAmount}
                  onChange={(event) => updateField('goalAmount', event.target.value)}
                  placeholder="500000"
                  error={formErrors.goalAmount}
                  disabled={submitting}
                />

                <Input
                  label="End Date (optional)"
                  type="date"
                  min={todayISO}
                  value={form.endDate}
                  onChange={(event) => updateField('endDate', event.target.value)}
                  error={formErrors.endDate}
                  disabled={submitting}
                />
              </div>
            </CardContent>

            <CardFooter className="flex items-center justify-end gap-2.5">
              <Button
                type="button"
                variant="secondary"
                onClick={handleToggleForm}
                disabled={submitting}
              >
                Cancel
              </Button>
              <Button type="submit" variant="primary" loading={submitting}>
                Launch Campaign
              </Button>
            </CardFooter>
          </form>
        </Card>
      )}

      {donationsWarning && !loading && !error && (
        <div
          role="alert"
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/40"
        >
          <div className="flex items-center gap-2 text-xs text-amber-800 dark:text-amber-200">
            <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>
              Campaigns loaded, but individual contribution records could not be retrieved.
            </span>
          </div>
          <Button variant="secondary" size="sm" onClick={fetchCampaigns}>
            Retry
          </Button>
        </div>
      )}

      {/* Content */}
      {loading ? (
        <Card>
          <CardContent className="py-16 flex flex-col items-center justify-center gap-3">
            <Loader2
              className="w-6 h-6 text-indigo-600 dark:text-indigo-400 animate-spin"
              aria-hidden="true"
            />
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Loading giving campaigns...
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
            <Button variant="secondary" size="sm" onClick={fetchCampaigns}>
              Retry
            </Button>
          </CardContent>
        </Card>
      ) : campaigns.length === 0 ? (
        <EmptyState
          icon={TrendingUp}
          title="No giving campaigns yet"
          description="Create your first fundraising campaign to rally alumni support for campus initiatives."
          action={
            !showForm ? (
              <Button variant="primary" size="sm" onClick={() => setShowForm(true)}>
                <Plus className="w-4 h-4" aria-hidden="true" />
                New Campaign
              </Button>
            ) : null
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {campaigns.map((campaign) => {
            const rawGoal = Number(campaign.goalAmount);
            const rawRaised = Number(campaign.raisedAmount);
            const goal = Number.isFinite(rawGoal) && rawGoal > 0 ? rawGoal : 0;
            const raised = Number.isFinite(rawRaised) && rawRaised > 0 ? rawRaised : 0;
            const percent = goal > 0 ? Math.round((raised / goal) * 100) : 0;
            const barWidth =
              goal > 0 ? Math.min(Math.max((raised / goal) * 100, 0), 100) : 0;
            const remaining = Math.max(goal - raised, 0);
            const goalReached = goal > 0 && raised >= goal;

            const campaignDonations =
              donationsByCampaign.get(String(campaign._id)) || [];
            const isExpanded = expandedId === campaign._id;
            const isExpired = isCampaignExpired(campaign.endDate);
            const isCurrentlyActive = Boolean(campaign.isActive) && !isExpired;

            return (
              <Card key={campaign._id} className="flex flex-col">
                <CardContent className="space-y-4 flex-1 flex flex-col">
                  {/* Header */}
                  <div className="flex items-start justify-between gap-3">
                    <h3 className="text-base font-semibold text-slate-900 dark:text-slate-50 leading-snug">
                      {campaign.title}
                    </h3>
                    <Badge
                      tone={isCurrentlyActive ? 'emerald' : 'slate'}
                      className="shrink-0"
                    >
                      {isCurrentlyActive ? 'Active' : 'Ended'}
                    </Badge>
                  </div>

                  {/* Description */}
                  <p className="text-sm text-slate-600 dark:text-slate-400 line-clamp-3 leading-relaxed">
                    {campaign.description}
                  </p>

                  {/* Funding Progress */}
                  <div className="mt-auto pt-2 space-y-2.5">
                    <div className="flex items-baseline justify-between gap-2 text-xs">
                      <span className="font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                        {formatINR(raised)}{' '}
                        <span className="font-normal text-slate-500 dark:text-slate-400">
                          of {formatINR(goal)}
                        </span>
                      </span>
                      <span
                        className={`font-semibold tabular-nums ${
                          goalReached
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-indigo-600 dark:text-indigo-400'
                        }`}
                      >
                        {percent}%
                      </span>
                    </div>

                    <div
                      className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden"
                      role="progressbar"
                      aria-valuenow={percent}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-label={`${campaign.title} funding progress`}
                    >
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          goalReached ? 'bg-emerald-500' : 'bg-indigo-600'
                        }`}
                        style={{ width: `${barWidth}%` }}
                      />
                    </div>

                    <div className="flex items-center justify-between gap-2 text-xs">
                      {goalReached ? (
                        <span className="inline-flex items-center gap-1 font-medium text-emerald-600 dark:text-emerald-400">
                          <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                          Goal reached!
                        </span>
                      ) : (
                        <span className="text-slate-500 dark:text-slate-400 tabular-nums">
                          {formatINR(remaining)} remaining
                        </span>
                      )}

                      <span className="inline-flex items-center gap-1 text-slate-500 dark:text-slate-400">
                        <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
                        {campaign.endDate
                          ? `${isExpired ? 'Ended' : 'Ends'} ${formatDate(campaign.endDate)}`
                          : 'No end date'}
                      </span>
                    </div>
                  </div>

                  {/* Expandable Contribution Ledger */}
                  {isExpanded && (
                    <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2.5 animate-in fade-in">
                      <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                        Contribution Ledger
                      </p>

                      {donationsWarning ? (
                        <p className="text-xs text-amber-700 dark:text-amber-300">
                          Contribution details are currently unavailable.
                        </p>
                      ) : campaignDonations.length === 0 ? (
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          No donations recorded for this campaign yet.
                        </p>
                      ) : (
                        <ul className="space-y-2 max-h-52 overflow-y-auto custom-scrollbar pr-1">
                          {campaignDonations.map((donation) => {
                            const donorName = donation.donorId?.name || 'Anonymous';
                            const donorId = donation.donorId?._id;

                            return (
                              <li
                                key={donation._id}
                                className="flex items-center justify-between gap-2.5 px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-800"
                              >
                                <div className="flex items-center gap-2 min-w-0">
                                  <span className="w-6 h-6 rounded-full bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 text-[10px] font-semibold flex items-center justify-center shrink-0">
                                    {getInitials(donorName)}
                                  </span>
                                  {donorId ? (
                                    <Link
                                      to={`/profile/${donorId}`}
                                      className="text-xs font-medium text-slate-800 dark:text-slate-200 hover:text-indigo-600 dark:hover:text-indigo-400 truncate"
                                    >
                                      {donorName}
                                    </Link>
                                  ) : (
                                    <span className="text-xs font-medium text-slate-800 dark:text-slate-200 truncate">
                                      {donorName}
                                    </span>
                                  )}
                                </div>

                                <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 shrink-0 tabular-nums">
                                  {formatINR(donation.amount)}
                                </span>
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </div>
                  )}
                </CardContent>

                <CardFooter className="py-3">
                  <button
                    type="button"
                    aria-expanded={isExpanded}
                    onClick={() => setExpandedId(isExpanded ? null : campaign._id)}
                    className="w-full inline-flex items-center justify-center gap-1.5 text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 dark:hover:text-indigo-300 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 rounded-md py-1"
                  >
                    {isExpanded ? (
                      <>
                        Hide Donations
                        <ChevronUp className="w-4 h-4" aria-hidden="true" />
                      </>
                    ) : (
                      <>
                        Show Donations ({campaignDonations.length})
                        <ChevronDown className="w-4 h-4" aria-hidden="true" />
                      </>
                    )}
                  </button>
                </CardFooter>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default CampaignsSection;
