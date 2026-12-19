import { useState, useEffect, useContext, useCallback, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import api from '../services/api';
import toast from 'react-hot-toast';
import { AuthContext } from '../contexts/AuthContext';
import {
  Heart,
  TrendingUp,
  Calendar,
  History,
  Loader2,
  Building2,
  ArrowRight,
  AlertCircle,
  RefreshCw,
  CheckCircle2,
  Lock,
  Wallet,
} from 'lucide-react';
import PageHeader from '../components/ui/PageHeader';
import StatCard from '../components/ui/StatCard';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';
import Badge from '../components/ui/Badge';
import EmptyState from '../components/ui/EmptyState';
import { formatINR, formatDate } from '../utils/sanitizeUrl';

const RAZORPAY_SCRIPT_SRC = 'https://checkout.razorpay.com/v1/checkout.js';
const RAZORPAY_LOAD_TIMEOUT_MS = 10000;
let razorpayScriptPromise = null;

const isCampaignExpired = (endDate) => {
  if (!endDate) return false;
  if (typeof endDate === 'string') {
    const trimmed = endDate.trim();
    const dateOnlyMatch = trimmed.match(
      /^(\d{4})-(\d{2})-(\d{2})(?:$|T00:00:00(?:\.000)?Z$)/
    );
    if (dateOnlyMatch) {
      const [, year, month, day] = dateOnlyMatch;
      const endOfDay = new Date(
        Number(year),
        Number(month) - 1,
        Number(day),
        23,
        59,
        59,
        999
      );
      return Date.now() > endOfDay.getTime();
    }
  }
  const parsed = new Date(endDate);
  if (Number.isNaN(parsed.getTime())) return false;
  return Date.now() > parsed.getTime();
};

const loadRazorpayScript = () => {
  if (typeof window !== 'undefined' && window.Razorpay) {
    return Promise.resolve(true);
  }
  if (razorpayScriptPromise) {
    return razorpayScriptPromise;
  }

  razorpayScriptPromise = new Promise((resolve) => {
    let settled = false;
    let timeoutId = null;

    const finish = (ok, scriptEl) => {
      if (settled) return;
      settled = true;
      if (timeoutId) {
        clearTimeout(timeoutId);
        timeoutId = null;
      }
      if (!ok) {
        razorpayScriptPromise = null;
        if (scriptEl && scriptEl.parentNode) {
          scriptEl.remove();
        }
      }
      resolve(ok);
    };

    const existing = document.querySelector(`script[src="${RAZORPAY_SCRIPT_SRC}"]`);
    if (existing) {
      if (window.Razorpay) {
        finish(true);
        return;
      }
      if (existing.dataset.razorpayState === 'loading') {
        timeoutId = window.setTimeout(() => {
          existing.dataset.razorpayState = 'failed';
          finish(Boolean(window.Razorpay), existing);
        }, RAZORPAY_LOAD_TIMEOUT_MS);
        existing.addEventListener(
          'load',
          () => finish(Boolean(window.Razorpay), existing),
          { once: true }
        );
        existing.addEventListener(
          'error',
          () => {
            existing.dataset.razorpayState = 'failed';
            existing.remove();
            finish(false, existing);
          },
          { once: true }
        );
        return;
      }
      existing.remove();
    }

    const script = document.createElement('script');
    script.src = RAZORPAY_SCRIPT_SRC;
    script.async = true;
    script.dataset.razorpayState = 'loading';

    timeoutId = window.setTimeout(() => {
      script.dataset.razorpayState = 'failed';
      finish(Boolean(window.Razorpay), script);
    }, RAZORPAY_LOAD_TIMEOUT_MS);

    script.onload = () => {
      const loaded = Boolean(window.Razorpay);
      script.dataset.razorpayState = loaded ? 'loaded' : 'failed';
      finish(loaded, script);
    };
    script.onerror = () => {
      script.dataset.razorpayState = 'failed';
      script.remove();
      finish(false, script);
    };
    document.body.appendChild(script);
  });

  return razorpayScriptPromise;
};

const AlumniDonations = () => {
  const { user } = useContext(AuthContext);
  const [searchParams, setSearchParams] = useSearchParams();

  const [campaigns, setCampaigns] = useState([]);
  const [myDonations, setMyDonations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [activeTab, setActiveTab] = useState('campaigns');

  const [selectedCampaign, setSelectedCampaign] = useState(null);
  const [donationAmount, setDonationAmount] = useState('');
  const [donationMessage, setDonationMessage] = useState('');

  const scrollTimerRef = useRef(null);
  const deepLinkHandledRef = useRef(false);

  const fetchData = useCallback(async (signal) => {
    setError(null);
    try {
      const [campaignsRes, donationsRes] = await Promise.all([
        api.get('/college-admin/campaigns', { signal }),
        api.get('/donations/my', { signal }),
      ]);
      const activeCamps = (Array.isArray(campaignsRes.data) ? campaignsRes.data : []).filter(
        (camp) => camp && camp.isActive !== false
      );
      setCampaigns(activeCamps);
      setMyDonations(Array.isArray(donationsRes.data) ? donationsRes.data : []);
    } catch (err) {
      if (err?.code === 'ERR_CANCELED' || err?.name === 'CanceledError') return;
      const msg = err.response?.data?.message || 'Unable to load fundraising campaigns.';
      setError(msg);
      toast.error(msg);
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    fetchData(controller.signal);
    return () => {
      controller.abort();
      if (scrollTimerRef.current) {
        clearTimeout(scrollTimerRef.current);
      }
    };
  }, [fetchData]);

  // One-time deep-link selection via ?campaignId=, then strip param to avoid re-selection loops
  useEffect(() => {
    if (deepLinkHandledRef.current || campaigns.length === 0) return;
    const campId = searchParams.get('campaignId');
    if (!campId) return;

    deepLinkHandledRef.current = true;
    const found = campaigns.find((c) => c._id === campId);
    if (found && !isCampaignExpired(found.endDate)) {
      setSelectedCampaign(found);
      setDonationAmount('');
      setDonationMessage('');
      scrollTimerRef.current = setTimeout(() => {
        const el = document.getElementById(`campaign-${campId}`);
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 300);
    }

    const nextParams = new URLSearchParams(searchParams);
    nextParams.delete('campaignId');
    setSearchParams(nextParams, { replace: true });
  }, [campaigns, searchParams, setSearchParams]);

  const handleSelectCampaign = (campaign) => {
    if (isCampaignExpired(campaign.endDate)) return;
    setSelectedCampaign(campaign);
    setDonationAmount('');
    setDonationMessage('');
  };

  const handleCancelSelection = () => {
    setSelectedCampaign(null);
    setDonationAmount('');
    setDonationMessage('');
  };

  const handleDonate = async (e) => {
    e.preventDefault();
    if (!selectedCampaign || busyId) return;

    if (isCampaignExpired(selectedCampaign.endDate)) {
      toast.error('This campaign has closed and is no longer accepting donations.');
      return;
    }

    const parsedAmount = Number(donationAmount);
    if (!Number.isInteger(parsedAmount) || parsedAmount < 1) {
      toast.error('Please enter a valid whole-rupee amount of at least ₹1.');
      return;
    }

    const razorpayKey = import.meta.env.VITE_RAZORPAY_KEY_ID?.trim();
    if (!razorpayKey) {
      toast.error(
        'Online payments are not configured in this environment. Please contact your institution administrator.'
      );
      return;
    }

    const targetCampaign = selectedCampaign;
    const trimmedMessage = donationMessage.trim() || 'Alumni Contribution';

    setBusyId(targetCampaign._id);
    let modalOpened = false;
    let verificationStarted = false;

    try {
      const sdkLoaded = await loadRazorpayScript();
      if (!sdkLoaded || !window.Razorpay) {
        toast.error('Unable to load the payment checkout. Please try again.');
        setBusyId(null);
        return;
      }

      const { data: order } = await api.post('/donations/create-order', {
        amount: parsedAmount,
        campaignId: targetCampaign._id,
        message: trimmedMessage,
      });

      const options = {
        key: razorpayKey,
        amount: order.amount,
        currency: order.currency || 'INR',
        name: 'Campus Nexus Giving',
        description: targetCampaign.title,
        order_id: order.id,
        handler: async (response) => {
          verificationStarted = true;
          try {
            await api.post('/donations/verify', {
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_order_id: response.razorpay_order_id,
              razorpay_signature: response.razorpay_signature,
              amount: parsedAmount,
              message: trimmedMessage,
              campaignId: targetCampaign._id,
            });
            toast.success(`Thank you! Your donation of ${formatINR(parsedAmount)} was received.`);
            setDonationAmount('');
            setDonationMessage('');
            setSelectedCampaign(null);
            await fetchData();
          } catch (err) {
            toast.error(
              err.response?.data?.message ||
                'Payment verification failed. Please contact support if you were charged.'
            );
          } finally {
            setBusyId(null);
          }
        },
        modal: {
          ondismiss: () => {
            if (!verificationStarted) {
              setBusyId(null);
            }
          },
        },
        prefill: {
          name: user?.name || '',
          email: user?.email || '',
        },
        theme: { color: '#D94826' },
      };

      const paymentObject = new window.Razorpay(options);
      paymentObject.on('payment.failed', (response) => {
        toast.error(response?.error?.description || 'Payment did not complete.');
        if (!verificationStarted) {
          setBusyId(null);
        }
      });

      paymentObject.open();
      modalOpened = true;
    } catch (err) {
      const msg =
        err.response?.data?.message ||
        err.message ||
        'Unable to initialize donation checkout.';
      toast.error(msg);
      if (!modalOpened) {
        setBusyId(null);
      }
    }
  };

  if (loading) {
    return (
      <div className="h-[60vh] flex flex-col items-center justify-center gap-3">
        <Loader2 className="w-7 h-7 text-indigo-600 dark:text-indigo-400 animate-spin" aria-hidden="true" />
        <p className="text-sm text-slate-500 dark:text-slate-400">Loading giving campaigns...</p>
      </div>
    );
  }

  const totalDonated = myDonations.reduce((sum, d) => sum + (Number(d.amount) || 0), 0);
  const openCampaignsCount = campaigns.filter((c) => !isCampaignExpired(c.endDate)).length;

  return (
    <div className="space-y-6 pb-16">
      {/* ── Page Header ── */}
      <PageHeader
        title="Alumni Giving & Campaigns"
        badge={`${openCampaignsCount} Open`}
        description="Support scholarships, labs, and student initiatives led by your institution."
        actions={
          <div className="tab-switcher" role="tablist" aria-label="Giving views">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'campaigns'}
              onClick={() => setActiveTab('campaigns')}
              className={`tab-btn ${
                activeTab === 'campaigns' ? 'tab-btn-active' : 'tab-btn-inactive'
              }`}
            >
              Active Campaigns
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'history'}
              onClick={() => setActiveTab('history')}
              className={`tab-btn ${
                activeTab === 'history' ? 'tab-btn-active' : 'tab-btn-inactive'
              }`}
            >
              My Donations ({myDonations.length})
            </button>
          </div>
        }
      />

      {/* ── Error Banner ── */}
      {error && (
        <Card className="p-5 border-rose-200 dark:border-rose-900/60 bg-rose-50/70 dark:bg-rose-950/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <p className="text-sm font-semibold text-rose-900 dark:text-rose-200">
                Could not load campaigns
              </p>
              <p className="text-xs text-rose-700 dark:text-rose-300 mt-0.5">{error}</p>
            </div>
          </div>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => {
              setLoading(true);
              fetchData();
            }}
            className="shrink-0"
          >
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" /> Retry
          </Button>
        </Card>
      )}

      {/* ── Summary Stats ── */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard
          label="Total Contributed"
          value={formatINR(totalDonated)}
          subtext={`${myDonations.length} ${myDonations.length === 1 ? 'donation' : 'donations'} completed`}
          icon={Wallet}
          tone="indigo"
        />
        <StatCard
          label="Open Campaigns"
          value={openCampaignsCount}
          subtext={`${campaigns.length} total institutional campaigns`}
          icon={Building2}
          tone="sky"
        />
        <StatCard
          label="Contribution Points"
          value={Math.floor(totalDonated / 100)}
          subtext="1 point per ₹100 contributed"
          icon={Heart}
          tone="emerald"
        />
      </div>

      {/* ── Campaigns Grid / Donation History ── */}
      {activeTab === 'campaigns' ? (
        !error && campaigns.length === 0 ? (
          <EmptyState
            icon={Building2}
            title="No active campaigns right now"
            description="Check back soon for new scholarship funds and campus development initiatives."
          />
        ) : campaigns.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {campaigns.map((c) => {
              const goal = Number(c.goalAmount) || 0;
              const raised = Number(c.raisedAmount) || 0;
              const progressPct =
                goal > 0 ? Math.min(Math.round((raised / goal) * 100), 100) : 0;
              const expired = isCampaignExpired(c.endDate);
              const isSelected = selectedCampaign?._id === c._id;
              const isBusy = busyId === c._id;

              return (
                <Card
                  key={c._id}
                  id={`campaign-${c._id}`}
                  className={`p-6 flex flex-col transition-colors ${
                    isSelected
                      ? 'border-indigo-500 ring-1 ring-indigo-500/30'
                      : 'hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3 mb-4">
                    <div className="w-10 h-10 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200/70 dark:border-indigo-800/60 flex items-center justify-center text-indigo-600 dark:text-indigo-400 shrink-0">
                      <Heart className="w-5 h-5" aria-hidden="true" />
                    </div>
                    <Badge tone={expired ? 'slate' : 'emerald'}>
                      {expired ? 'Closed' : 'Active'}
                    </Badge>
                  </div>

                  <h3 className="text-base font-semibold text-slate-900 dark:text-slate-50 leading-snug">
                    {c.title}
                  </h3>
                  <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 line-clamp-3 leading-relaxed">
                    {c.description || 'Institutional fundraising initiative.'}
                  </p>

                  <div className="mt-auto pt-5 space-y-4">
                    {/* Funding Progress */}
                    <div className="space-y-2">
                      <div className="flex items-baseline justify-between gap-2 text-xs">
                        <span className="font-semibold text-slate-900 dark:text-slate-100">
                          {formatINR(raised)}
                        </span>
                        <span className="text-slate-500 dark:text-slate-400">
                          {goal > 0 ? `of ${formatINR(goal)}` : 'Open goal'}
                        </span>
                      </div>
                      <div className="w-full h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-indigo-600 dark:bg-indigo-500 rounded-full transition-all duration-300"
                          style={{ width: `${progressPct}%` }}
                        />
                      </div>
                      <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                        <span className="inline-flex items-center gap-1.5">
                          <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
                          Ends {formatDate(c.endDate)}
                        </span>
                        {goal > 0 && (
                          <span className="inline-flex items-center gap-1 font-medium text-emerald-600 dark:text-emerald-400">
                            <TrendingUp className="w-3.5 h-3.5" aria-hidden="true" />
                            {progressPct}%
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Donation Form or CTA */}
                    {expired ? (
                      <Button variant="secondary" disabled className="w-full">
                        <Lock className="w-4 h-4" aria-hidden="true" />
                        Campaign Closed
                      </Button>
                    ) : isSelected ? (
                      <form onSubmit={handleDonate} className="space-y-3 pt-2 border-t border-slate-200 dark:border-slate-800">
                        <div>
                          <label htmlFor={`amount-${c._id}`} className="field-label">
                            Contribution Amount (INR)
                          </label>
                          <div className="relative">
                            <span
                              aria-hidden="true"
                              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm font-semibold text-slate-500"
                            >
                              ₹
                            </span>
                            <input
                              id={`amount-${c._id}`}
                              type="number"
                              required
                              min="1"
                              step="1"
                              autoFocus
                              placeholder="1000"
                              value={donationAmount}
                              onChange={(e) => setDonationAmount(e.target.value)}
                              className="input-field pl-7"
                            />
                          </div>
                        </div>

                        <div>
                          <label htmlFor={`note-${c._id}`} className="field-label">
                            Note (optional)
                          </label>
                          <input
                            id={`note-${c._id}`}
                            type="text"
                            maxLength={200}
                            placeholder="Add a message with your gift..."
                            value={donationMessage}
                            onChange={(e) => setDonationMessage(e.target.value)}
                            className="input-field"
                          />
                        </div>

                        <div className="flex items-center gap-2">
                          <Button
                            type="submit"
                            loading={isBusy}
                            disabled={Boolean(busyId)}
                            className="flex-1"
                          >
                            Proceed to Pay
                          </Button>
                          <Button
                            type="button"
                            variant="secondary"
                            disabled={isBusy}
                            onClick={handleCancelSelection}
                          >
                            Cancel
                          </Button>
                        </div>
                      </form>
                    ) : (
                      <Button
                        variant="primary"
                        disabled={Boolean(busyId)}
                        onClick={() => handleSelectCampaign(c)}
                        className="w-full"
                      >
                        Donate Now
                        <ArrowRight className="w-4 h-4" aria-hidden="true" />
                      </Button>
                    )}
                  </div>
                </Card>
              );
            })}
          </div>
        ) : null
      ) : !error || myDonations.length > 0 ? (
        <Card className="overflow-hidden">
          {!error && myDonations.length === 0 ? (
            <div className="p-8">
              <EmptyState
                icon={History}
                title="No donations recorded yet"
                description="Your completed contributions and receipts will appear here."
                className="border-0 shadow-none"
                action={
                  <Button variant="secondary" size="sm" onClick={() => setActiveTab('campaigns')}>
                    Browse Campaigns
                  </Button>
                }
              />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800">
                    <th className="px-6 py-3.5 text-xs font-semibold text-slate-600 dark:text-slate-400">
                      Reference
                    </th>
                    <th className="px-6 py-3.5 text-xs font-semibold text-slate-600 dark:text-slate-400">
                      Campaign
                    </th>
                    <th className="px-6 py-3.5 text-xs font-semibold text-slate-600 dark:text-slate-400">
                      Date
                    </th>
                    <th className="px-6 py-3.5 text-xs font-semibold text-slate-600 dark:text-slate-400 text-right">
                      Amount
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {myDonations.map((d) => (
                    <tr
                      key={d._id}
                      className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="px-6 py-4">
                        <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
                          #{String(d._id || '').slice(-8).toUpperCase()}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {d.campaignId?.title || 'General Fund'}
                        </p>
                        {d.message && (
                          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                            {d.message}
                          </p>
                        )}
                      </td>
                      <td className="px-6 py-4 text-sm text-slate-600 dark:text-slate-400 whitespace-nowrap">
                        {formatDate(d.createdAt)}
                      </td>
                      <td className="px-6 py-4 text-right whitespace-nowrap">
                        <div className="inline-flex flex-col items-end gap-1">
                          <span className="text-sm font-semibold text-slate-900 dark:text-slate-50">
                            {formatINR(d.amount)}
                          </span>
                          <Badge tone="emerald">
                            <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                            Completed
                          </Badge>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      ) : null}
    </div>
  );
};

export default AlumniDonations;
