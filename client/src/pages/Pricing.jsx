import { useState, useContext } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  Check,
  Zap,
  Shield,
  ShieldAlert,
  ArrowRight,
  Crown,
  CreditCard,
  Clock,
  GraduationCap,
} from 'lucide-react';
import api from '../services/api';
import { AuthContext } from '../contexts/AuthContext';
import { getRoleHome } from '../components/ProtectedRoute';
import { formatINR, formatDate } from '../utils/sanitizeUrl';
import PageHeader from '../components/ui/PageHeader';
import Button from '../components/ui/Button';
import Badge from '../components/ui/Badge';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from '../components/ui/Card';

const RAZORPAY_SCRIPT_SRC = 'https://checkout.razorpay.com/v1/checkout.js';
const RAZORPAY_LOAD_TIMEOUT_MS = 10000;
let razorpayScriptPromise = null;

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

const PLANS = [
  {
    id: 'Free',
    name: 'Starter',
    tagline: 'Included free for all students',
    amount: 0,
    periodLabel: 'Free forever',
    passSummary: '50 starter credits included',
    tokens: 50,
    popular: false,
    disabled: true,
    features: [
      '50 starter career assistant credits',
      'Campus directory & alumni discovery',
      'Shareable public portfolio page',
      'Standard mentorship & referral requests',
    ],
  },
  {
    id: 'Monthly',
    name: 'Monthly Pass',
    tagline: 'One-time 1-month pass for active job seekers',
    amount: 199,
    periodLabel: 'one-time · 1 month pass',
    passSummary: '+300 credits added immediately',
    tokens: 300,
    popular: true,
    disabled: false,
    features: [
      '+300 career assistant credits',
      'Resume feedback & optimization tools',
      'Personalized study & placement roadmaps',
      'Full mentorship & referral hub access',
      'No auto-renewal — pay only when you need it',
    ],
  },
  {
    id: 'Yearly',
    name: 'Yearly Pass',
    tagline: 'Best value — save 37% over monthly passes',
    amount: 1499,
    periodLabel: 'one-time · 1 year pass',
    passSummary: '+1,500 credits added immediately',
    tokens: 1500,
    popular: false,
    badgeLabel: 'Save 37%',
    disabled: false,
    features: [
      '+1,500 career assistant credits',
      'Everything included in Monthly Pass',
      'Year-round placement & interview preparation',
      'Priority support from Campus Nexus team',
      'One-time Razorpay checkout with no recurring fees',
    ],
  },
];

const RestrictedView = ({ role }) => (
  <div className="max-w-xl mx-auto py-12">
    <Card>
      <CardContent className="p-8 text-center space-y-5">
        <div className="w-12 h-12 rounded-xl bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800/60 text-amber-600 dark:text-amber-400 flex items-center justify-center mx-auto">
          <ShieldAlert className="w-6 h-6" aria-hidden="true" />
        </div>
        <div className="space-y-2">
          <Badge tone="amber">Student Plans Only</Badge>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-50">
            Institutional access already included
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
            Credit passes are designed exclusively for students. As a{' '}
            <span className="font-semibold text-slate-900 dark:text-slate-100 capitalize">
              {role}
            </span>
            , you already have full access to your Campus Nexus workspace.
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <Link to={getRoleHome(role)} className="btn-primary">
            Back to Dashboard
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Link>
          <Link to="/directory" className="btn-secondary">
            <GraduationCap className="w-4 h-4" aria-hidden="true" />
            Explore Directory
          </Link>
        </div>
      </CardContent>
    </Card>
  </div>
);

const Pricing = () => {
  const navigate = useNavigate();
  const { user, updateUser } = useContext(AuthContext);
  const [loading, setLoading] = useState(null);

  if (user && user.role !== 'student') {
    return <RestrictedView role={user.role} />;
  }

  const handleUpgrade = async (planId) => {
    if (planId === 'Free' || loading) return;

    // Guard missing Razorpay key BEFORE creating an order on the backend
    const razorpayKey = import.meta.env.VITE_RAZORPAY_KEY_ID;
    if (!razorpayKey) {
      toast.error(
        'Razorpay checkout is not configured yet. Please contact your administrator.'
      );
      return;
    }

    setLoading(planId);
    let verificationStarted = false;
    try {
      const isLoaded = await loadRazorpayScript();
      if (!isLoaded || !window.Razorpay) {
        toast.error('Unable to load Razorpay checkout. Please check your connection.');
        setLoading(null);
        return;
      }

      const { data: order } = await api.post('/payment/create-order', { planId });

      const options = {
        key: razorpayKey,
        amount: order.amount,
        currency: order.currency || 'INR',
        name: 'Campus Nexus',
        description: `${planId} Pass (One-time payment)`,
        order_id: order.id,
        prefill: {
          name: user?.name || '',
          email: user?.email || '',
        },
        handler: async (response) => {
          verificationStarted = true;
          try {
            const { data } = await api.post('/payment/verify', {
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_order_id: response.razorpay_order_id,
              razorpay_signature: response.razorpay_signature,
              planId,
            });

            updateUser({
              tokens: data.tokens,
              planName: data.planName || planId,
              planStatus: data.planStatus || 'active',
              expiryDate: data.expiryDate ?? null,
            });

            toast.success(`${planId} Pass activated! Credits added to your account.`);
            navigate('/student/dashboard');
          } catch (err) {
            toast.error(
              err.response?.data?.message ||
                'Payment verification failed. Please contact support with your payment ID.'
            );
          } finally {
            setLoading(null);
          }
        },
        theme: { color: '#D94826' },
        modal: {
          ondismiss: () => {
            if (!verificationStarted) {
              setLoading(null);
            }
          },
        },
      };

      const rzp = new window.Razorpay(options);
      rzp.on('payment.failed', (r) => {
        if (!verificationStarted) {
          setLoading(null);
        }
        toast.error(
          r?.error?.description || 'Payment did not complete. Please try again.'
        );
      });
      rzp.open();
    } catch (err) {
      toast.error(
        err?.response?.data?.message || 'Unable to start checkout. Please try again.'
      );
      setLoading(null);
    }
  };

  const currentTokens = user?.tokens ?? 0;
  const normalizedPlan = (user?.planName || 'Free').trim().toLowerCase();
  const isActivePaid =
    user?.planStatus === 'active' &&
    (!user?.expiryDate || new Date(user.expiryDate).getTime() > Date.now());
  const currentPlanLabel =
    normalizedPlan === 'none' || !normalizedPlan
      ? 'Free'
      : user?.planName || 'Free';

  return (
    <div className="max-w-6xl mx-auto pb-12 space-y-8 animate-in fade-in">
      <PageHeader
        title="Student Credit Passes"
        description="Top up credits with a simple one-time Razorpay pass — no automatic renewals or hidden subscriptions."
        badge="One-time passes"
        actions={
          <div className="flex items-center gap-3 px-4 py-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm text-sm">
            <span className="inline-flex items-center gap-1.5 font-semibold text-slate-900 dark:text-slate-50">
              <Zap className="w-4 h-4 text-amber-500" aria-hidden="true" />
              {currentTokens.toLocaleString()} credits
            </span>
            <span className="h-4 w-px bg-slate-200 dark:bg-slate-800" aria-hidden="true" />
            <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
              <Crown className="w-4 h-4 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
              <span className="font-medium capitalize">{currentPlanLabel}</span>
            </span>
            {isActivePaid && user?.expiryDate && (
              <>
                <span className="hidden sm:inline h-4 w-px bg-slate-200 dark:bg-slate-800" aria-hidden="true" />
                <span className="hidden sm:inline text-xs text-slate-500 dark:text-slate-400">
                  Valid until {formatDate(user.expiryDate)}
                </span>
              </>
            )}
          </div>
        }
      />

      {/* 3-Column Pricing Table */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
        {PLANS.map((plan) => {
          const isPlanLoading = loading === plan.id;
          const anyCheckoutActive = Boolean(loading);
          const isCurrent =
            plan.id === 'Free'
              ? !isActivePaid &&
                (normalizedPlan === 'free' ||
                  normalizedPlan === 'starter' ||
                  normalizedPlan === 'none')
              : isActivePaid && normalizedPlan === plan.id.toLowerCase();

          return (
            <Card
              key={plan.id}
              className={`flex flex-col relative ${
                plan.popular
                  ? 'border-indigo-500 dark:border-indigo-500 ring-1 ring-indigo-500/30 shadow-md'
                  : ''
              }`}
            >
              <CardHeader className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <CardTitle className="text-lg">{plan.name}</CardTitle>
                  <div className="flex items-center gap-1.5">
                    {plan.popular && <Badge tone="indigo">Most Popular</Badge>}
                    {plan.badgeLabel && <Badge tone="emerald">{plan.badgeLabel}</Badge>}
                    {isCurrent && <Badge tone="emerald">Current</Badge>}
                  </div>
                </div>
                <CardDescription>{plan.tagline}</CardDescription>

                <div className="pt-2">
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
                      {formatINR(plan.amount)}
                    </span>
                    <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      {plan.periodLabel}
                    </span>
                  </div>
                  <p className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                    <Zap className="w-3.5 h-3.5" aria-hidden="true" />
                    {plan.passSummary}
                  </p>
                </div>
              </CardHeader>

              <CardContent className="flex-1">
                <ul className="space-y-3">
                  {plan.features.map((feature) => (
                    <li
                      key={feature}
                      className="flex items-start gap-2.5 text-sm text-slate-600 dark:text-slate-300"
                    >
                      <Check
                        className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>
              </CardContent>

              <CardFooter>
                <Button
                  type="button"
                  variant={plan.popular ? 'primary' : 'secondary'}
                  size="lg"
                  loading={isPlanLoading}
                  disabled={plan.disabled || anyCheckoutActive}
                  onClick={() => handleUpgrade(plan.id)}
                  className="w-full"
                >
                  {isPlanLoading
                    ? 'Opening checkout...'
                    : plan.id === 'Free'
                      ? isCurrent
                        ? 'Current Active Pass'
                        : 'Included Free'
                      : isCurrent
                        ? 'Renew / Top Up Pass'
                        : `Purchase ${plan.name}`}
                </Button>
              </CardFooter>
            </Card>
          );
        })}
      </div>

      {/* Transparent Billing Info */}
      <Card>
        <CardContent className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
              <Shield className="w-4 h-4" aria-hidden="true" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Verified Razorpay Checkout
              </h3>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Payments are encrypted and verified server-side via Razorpay UPI, cards, and netbanking.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <CreditCard className="w-4 h-4" aria-hidden="true" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                One-Time Pass, No Auto-Debit
              </h3>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Each pass is a single one-time payment valid for 1 month or 1 year with zero recurring charges.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-lg bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
              <Clock className="w-4 h-4" aria-hidden="true" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Instant Credit Delivery
              </h3>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Your new credits are added to your balance immediately upon successful payment verification.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default Pricing;
