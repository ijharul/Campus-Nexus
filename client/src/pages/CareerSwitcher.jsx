import { useState, useContext, useRef, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../services/api';
import toast from 'react-hot-toast';
import { AuthContext } from '../contexts/AuthContext';
import {
  Shuffle,
  Target,
  Sparkles,
  MapPin,
  TrendingUp,
  ShieldCheck,
  Clock,
  Coins,
  ArrowRight,
  AlertCircle,
  Info,
  Lightbulb,
} from 'lucide-react';
import PageHeader from '../components/ui/PageHeader';
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from '../components/ui/Card';
import Input from '../components/ui/Input';
import Button from '../components/ui/Button';
import Badge from '../components/ui/Badge';
import EmptyState from '../components/ui/EmptyState';

const isCanceledError = (error) =>
  error?.code === 'ERR_CANCELED' || error?.name === 'CanceledError';

const getDifficultyTone = (level) => {
  const normalized = String(level || '').toLowerCase().trim();
  if (normalized === 'easy') return 'emerald';
  if (normalized === 'medium') return 'amber';
  if (normalized === 'hard') return 'rose';
  return 'slate';
};

const normalizeSkills = (value) => {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => {
      if (typeof item === 'string') return item.trim();
      if (item && typeof item === 'object') {
        return String(item.name || item.skill || item.title || '').trim();
      }
      return '';
    })
    .filter(Boolean);
};

const normalizeBridgeSteps = (value) => {
  if (!Array.isArray(value)) return [];
  return value
    .map((item, idx) => {
      if (typeof item === 'string') {
        return { title: `Step ${idx + 1}`, detail: item.trim() };
      }
      if (item && typeof item === 'object') {
        const title = String(item.step || item.title || `Step ${idx + 1}`).trim();
        const detail = String(item.detail || item.description || '').trim();
        if (!title && !detail) return null;
        return { title, detail };
      }
      return null;
    })
    .filter(Boolean);
};

const CareerSwitcher = () => {
  const { user, updateUser } = useContext(AuthContext);
  const [loading, setLoading] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [apiError, setApiError] = useState(null);
  const [formData, setFormData] = useState({
    currentRole: '',
    targetRole: '',
    yearsOfExperience: '',
  });
  const [result, setResult] = useState(null);
  const abortControllerRef = useRef(null);

  useEffect(() => {
    const syncController = new AbortController();
    api
      .get('/users/profile', { signal: syncController.signal })
      .then(({ data }) => {
        if (typeof data?.tokens === 'number') {
          updateUser({ tokens: data.tokens, aiCallsToday: data.aiCallsToday });
        }
      })
      .catch(() => {});

    return () => {
      syncController.abort();
      abortControllerRef.current?.abort();
    };
  }, [updateUser]);

  const isStudent = user?.role === 'student';
  const tokenBalance = user?.tokens ?? 0;

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (fieldErrors[name]) {
      setFieldErrors((prev) => ({ ...prev, [name]: undefined }));
    }
  };

  const validate = () => {
    const nextErrors = {};
    const trimmedCurrent = formData.currentRole.trim();
    const trimmedTarget = formData.targetRole.trim();
    const rawYears = formData.yearsOfExperience.trim();

    if (!trimmedCurrent) {
      nextErrors.currentRole = 'Current role is required.';
    }

    if (!trimmedTarget) {
      nextErrors.targetRole = 'Target role is required.';
    }

    let parsedYears = 0;
    if (rawYears !== '') {
      parsedYears = Number(rawYears);
      if (!Number.isFinite(parsedYears) || parsedYears < 0 || parsedYears > 50) {
        nextErrors.yearsOfExperience = 'Years of experience must be between 0 and 50.';
      }
    }

    return {
      isValid: Object.keys(nextErrors).length === 0,
      nextErrors,
      trimmedCurrent,
      trimmedTarget,
      parsedYears,
    };
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const { isValid, nextErrors, trimmedCurrent, trimmedTarget, parsedYears } = validate();

    if (!isValid) {
      setFieldErrors(nextErrors);
      toast.error('Please review the highlighted fields.');
      return;
    }

    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    setLoading(true);
    setApiError(null);

    try {
      const res = await api.post(
        '/ai/career-switch',
        {
          currentRole: trimmedCurrent,
          targetRole: trimmedTarget,
          yearsOfExperience: parsedYears,
        },
        { signal: controller.signal }
      );

      setResult(res.data);

      if (typeof res.data?.remainingTokens === 'number') {
        updateUser({ tokens: res.data.remainingTokens });
      }

      toast.success('Transition plan generated.');
    } catch (err) {
      if (isCanceledError(err)) return;

      const status = err.response?.status;
      const errorCode = err.response?.data?.errorCode;
      const serverMessage = err.response?.data?.message;
      const serverRemainingTokens = err.response?.data?.remainingTokens;

      if (typeof serverRemainingTokens === 'number') {
        updateUser({ tokens: serverRemainingTokens });
      }

      const isTokenDepleted =
        errorCode === 'INSUFFICIENT_TOKENS' ||
        (status === 403 && /insufficient tokens/i.test(serverMessage || ''));

      let fallbackMessage = 'Unable to complete career switch analysis. Please try again.';

      if (isTokenDepleted) {
        fallbackMessage = 'Career Switch analysis requires 2 tokens.';
      } else if (status === 429) {
        fallbackMessage = 'Daily analysis limit reached (5/5). Your quota resets tomorrow.';
      } else if (status === 503 || status === 502) {
        fallbackMessage = 'Career Assistant service is temporarily unavailable. Your tokens were not deducted.';
      }

      const message = serverMessage || fallbackMessage;
      setApiError({ status, errorCode, isTokenDepleted, message });
      toast.error(message);
    } finally {
      if (abortControllerRef.current === controller) {
        setLoading(false);
      }
    }
  };

  const transferableSkills = normalizeSkills(result?.transferableSkills);
  const bridgeSteps = normalizeBridgeSteps(result?.bridgeSteps);
  const insightsText =
    typeof result?.industryInsights === 'string' ? result.industryInsights.trim() : '';

  return (
    <div className="max-w-6xl mx-auto space-y-6 pb-12 animate-in fade-in slide-in-from-bottom-4">
      <PageHeader
        title="Career Switcher"
        description="Identify transferable skills, estimate difficulty and timeline, and build a practical transition plan."
        badge="2 tokens / analysis"
        actions={
          <div className="flex items-center gap-2.5 flex-wrap">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-sm">
              <Coins className="w-4 h-4 text-amber-500" aria-hidden="true" />
              <span className="font-semibold text-slate-900 dark:text-slate-50">
                {tokenBalance}
              </span>
              <span className="text-slate-500 dark:text-slate-400">
                {tokenBalance === 1 ? 'token' : 'tokens'}
              </span>
            </div>
            {isStudent && (
              <Link to="/pricing" className="btn-secondary py-1.5 text-xs">
                Get More Tokens
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </Link>
            )}
          </div>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Input Form */}
        <div className="lg:col-span-5 space-y-5">
          <Card>
            <CardHeader className="flex flex-row items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-100 dark:border-indigo-900/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                <Target className="w-4 h-4" aria-hidden="true" />
              </div>
              <div>
                <CardTitle>Transition Details</CardTitle>
                <CardDescription>
                  Enter your current background and the role you are targeting.
                </CardDescription>
              </div>
            </CardHeader>

            <CardContent className="space-y-5">
              {apiError && (
                <div
                  role="alert"
                  className="rounded-lg border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 p-3.5 space-y-2.5"
                >
                  <div className="flex items-start gap-2.5 text-sm text-rose-800 dark:text-rose-200">
                    <AlertCircle
                      className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                    <p className="font-medium">{apiError.message}</p>
                  </div>
                  {apiError.isTokenDepleted && isStudent && (
                    <Link to="/pricing" className="btn-primary py-1.5 px-3 text-xs">
                      Get More Tokens
                    </Link>
                  )}
                </div>
              )}

              <form onSubmit={handleSubmit} noValidate className="space-y-4">
                <Input
                  id="switcher-current-role"
                  name="currentRole"
                  label="Current Role"
                  required
                  placeholder="e.g. Sales Executive, Mechanical Engineer"
                  value={formData.currentRole}
                  onChange={handleChange}
                  error={fieldErrors.currentRole}
                />

                <Input
                  id="switcher-target-role"
                  name="targetRole"
                  label="Target Role"
                  required
                  placeholder="e.g. Data Analyst, Product Manager"
                  value={formData.targetRole}
                  onChange={handleChange}
                  error={fieldErrors.targetRole}
                />

                <Input
                  id="switcher-years-experience"
                  name="yearsOfExperience"
                  type="number"
                  min="0"
                  max="50"
                  step="0.5"
                  label="Years of Experience (Optional)"
                  placeholder="e.g. 3"
                  hint="Enter a value from 0 to 50. Defaults to 0 if left blank."
                  value={formData.yearsOfExperience}
                  onChange={handleChange}
                  error={fieldErrors.yearsOfExperience}
                />

                <Button
                  type="submit"
                  variant="primary"
                  size="lg"
                  loading={loading}
                  className="w-full mt-2"
                >
                  {!loading && <Sparkles className="w-4 h-4" aria-hidden="true" />}
                  {loading ? 'Analyzing Transition...' : 'Analyze Career Switch (2 tokens)'}
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card className="bg-slate-50/70 dark:bg-slate-900/70">
            <CardContent className="p-5 flex items-start gap-3">
              <Info
                className="w-5 h-5 text-indigo-600 dark:text-indigo-400 shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  How Career Switcher Works
                </h3>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  The analysis maps overlapping skills from your current role to your target
                  role, estimates preparation time, and outlines concrete steps to bridge remaining
                  gaps. Each run uses 2 tokens and counts toward the daily 5-analysis limit.
                </p>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Right: Results Panel */}
        <div className="lg:col-span-7">
          {result ? (
            <div className="space-y-5 animate-in fade-in slide-in-from-bottom-4">
              {/* Summary Metrics */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Card>
                  <CardContent className="p-5">
                    <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      Difficulty Level
                    </p>
                    <div className="mt-2 flex items-center gap-2.5">
                      <Badge tone={getDifficultyTone(result.difficultyLevel)} className="text-sm px-3 py-1">
                        {result.difficultyLevel || 'Unspecified'}
                      </Badge>
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardContent className="p-5">
                    <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      Estimated Timeline
                    </p>
                    <div className="mt-2 flex items-center gap-2 text-slate-900 dark:text-slate-50">
                      <Clock className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" aria-hidden="true" />
                      <span className="text-lg font-semibold">
                        {result.estimatedTimeline || 'Not specified'}
                      </span>
                    </div>
                  </CardContent>
                </Card>
              </div>

              {/* Transferable Skills */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <TrendingUp
                      className="w-4 h-4 text-emerald-600 dark:text-emerald-400"
                      aria-hidden="true"
                    />
                    Transferable Bridge Skills
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {transferableSkills.length > 0 ? (
                    <div className="flex flex-wrap gap-2">
                      {transferableSkills.map((skill, idx) => (
                        <Badge key={`${skill}-${idx}`} tone="emerald" className="py-1 px-3">
                          <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                          {skill}
                        </Badge>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-slate-500 dark:text-slate-400">
                      No transferable skills were identified.
                    </p>
                  )}
                </CardContent>
              </Card>

              {/* Step-by-Step Transition */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <MapPin
                      className="w-4 h-4 text-indigo-600 dark:text-indigo-400"
                      aria-hidden="true"
                    />
                    Step-by-Step Transition Plan
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {bridgeSteps.length > 0 ? (
                    <ol className="space-y-5">
                      {bridgeSteps.map((step, idx) => (
                        <li key={idx} className="flex gap-4">
                          <span className="w-8 h-8 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800 text-indigo-600 dark:text-indigo-400 text-xs font-bold flex items-center justify-center shrink-0">
                            {idx + 1}
                          </span>
                          <div className="min-w-0">
                            <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-50">
                              {step.title}
                            </h4>
                            {step.detail && (
                              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                                {step.detail}
                              </p>
                            )}
                          </div>
                        </li>
                      ))}
                    </ol>
                  ) : (
                    <p className="text-sm text-slate-500 dark:text-slate-400">
                      No transition steps were returned.
                    </p>
                  )}
                </CardContent>
              </Card>

              {/* Industry Insights (only rendered when non-empty) */}
              {insightsText && (
                <Card className="border-indigo-200 dark:border-indigo-900/60 bg-indigo-50/40 dark:bg-indigo-950/20">
                  <CardContent className="p-6">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-indigo-700 dark:text-indigo-300 flex items-center gap-1.5 mb-2.5">
                      <Lightbulb className="w-4 h-4" aria-hidden="true" />
                      Industry Insights
                    </h3>
                    <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
                      {insightsText}
                    </p>
                  </CardContent>
                </Card>
              )}
            </div>
          ) : (
            <EmptyState
              icon={Shuffle}
              title="Ready to map your career switch?"
              description="Enter your current role, target role, and years of experience to generate a personalized transition plan with bridge skills and milestones."
              className="py-16"
            />
          )}
        </div>
      </div>
    </div>
  );
};

export default CareerSwitcher;
