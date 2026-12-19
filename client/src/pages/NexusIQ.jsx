import { useState, useContext, useRef, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import api from '../services/api';
import toast from 'react-hot-toast';
import { AuthContext } from '../contexts/AuthContext';
import {
  FileText,
  Map,
  Target,
  Upload,
  Check,
  AlertCircle,
  ChevronRight,
  BookOpen,
  Coins,
  X,
  ArrowRight,
  Info,
  Sparkles,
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

const MAX_PDF_BYTES = 5 * 1024 * 1024; // 5MB

const TOOLS = [
  {
    id: 'resume',
    label: 'Resume Review',
    description: 'Actionable strengths, gaps, and revision suggestions.',
    icon: FileText,
    cost: '1 token',
    features: ['Strengths & gaps', 'Clarity feedback', 'Actionable edits'],
  },
  {
    id: 'roadmap',
    label: 'Career Roadmap',
    description: 'Structured step-by-step plan tailored to your target role.',
    icon: Map,
    cost: '1 token',
    features: ['Core skills', 'Key technologies', 'Milestones'],
  },
  {
    id: 'skills',
    label: 'Skill Gap Analysis',
    description: 'Compare your current stack against role requirements.',
    icon: Target,
    cost: '1 token',
    features: ['Missing skills', 'Priority ranking', 'Learning focus'],
  },
];

const VALID_TABS = new Set(TOOLS.map((tool) => tool.id));
const resolveValidTab = (rawTab) => (VALID_TABS.has(rawTab) ? rawTab : 'resume');

const isCanceledError = (error) =>
  error?.code === 'ERR_CANCELED' || error?.name === 'CanceledError';

const normalizeStringList = (value) => {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => {
      if (typeof item === 'string') return item.trim();
      if (item && typeof item === 'object') {
        return String(item.name || item.skill || item.title || item.label || '').trim();
      }
      return '';
    })
    .filter(Boolean);
};

const normalizeRoadmapSteps = (value) => {
  if (!Array.isArray(value)) return [];
  return value
    .map((item, idx) => {
      if (typeof item === 'string') {
        return { title: `Step ${idx + 1}`, description: item.trim() };
      }
      if (item && typeof item === 'object') {
        const title = String(item.step || item.title || `Step ${idx + 1}`).trim();
        const description = String(item.description || item.detail || '').trim();
        if (!title && !description) return null;
        return { title, description };
      }
      return null;
    })
    .filter(Boolean);
};

const normalizePriorityList = (value) => {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => {
      if (typeof item === 'string') {
        return { skill: item.trim(), reason: '' };
      }
      if (item && typeof item === 'object') {
        const skill = String(item.skill || item.name || item.title || '').trim();
        const reason = String(item.reason || item.description || '').trim();
        if (!skill && !reason) return null;
        return { skill: skill || 'Recommended skill', reason };
      }
      return null;
    })
    .filter(Boolean);
};

const formatFileSize = (bytes) => {
  if (!Number.isFinite(bytes) || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
};

const ResultSection = ({ title, tone = 'slate', children }) => {
  const toneStyles = {
    emerald: 'border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/40 dark:bg-emerald-950/20',
    amber: 'border-amber-200 dark:border-amber-900/60 bg-amber-50/40 dark:bg-amber-950/20',
    indigo: 'border-indigo-200 dark:border-indigo-900/60 bg-indigo-50/40 dark:bg-indigo-950/20',
    rose: 'border-rose-200 dark:border-rose-900/60 bg-rose-50/40 dark:bg-rose-950/20',
    sky: 'border-sky-200 dark:border-sky-900/60 bg-sky-50/40 dark:bg-sky-950/20',
    slate: 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30',
  };

  return (
    <div className={`rounded-xl border p-5 ${toneStyles[tone] || toneStyles.slate}`}>
      <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-3.5">
        {title}
      </h3>
      {children}
    </div>
  );
};

export default function CareerAssistant() {
  const { user, updateUser } = useContext(AuthContext);
  const [searchParams, setSearchParams] = useSearchParams();
  const tabParam = searchParams.get('tab');
  const [activeTab, setActiveTab] = useState(() => resolveValidTab(tabParam));
  const [loadingTab, setLoadingTab] = useState(null);
  const [tabErrors, setTabErrors] = useState({ resume: null, roadmap: null, skills: null });

  const [resumeText, setResumeText] = useState('');
  const [resumeFile, setResumeFile] = useState(null);
  const [fileError, setFileError] = useState('');
  const [careerGoal, setCareerGoal] = useState('');
  const [skillsData, setSkillsData] = useState({ current: '', target: '' });

  const [resumeResult, setResumeResult] = useState(null);
  const [roadmapResult, setRoadmapResult] = useState(null);
  const [skillsResult, setSkillsResult] = useState(null);

  const fileInputRef = useRef(null);
  const abortControllerRef = useRef(null);

  useEffect(() => {
    setActiveTab(resolveValidTab(tabParam));
  }, [tabParam]);

  const handleTabChange = (tabId) => {
    if (!VALID_TABS.has(tabId)) return;
    setActiveTab(tabId);
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.set('tab', tabId);
        return next;
      },
      { replace: true }
    );
  };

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
  const activeTool = TOOLS.find((t) => t.id === activeTab) || TOOLS[0];
  const activeError = tabErrors[activeTab];

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    setFileError('');

    if (!file) {
      setResumeFile(null);
      return;
    }

    const isPdfType =
      file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
    if (!isPdfType) {
      const msg = 'Only PDF files (.pdf) are supported.';
      setFileError(msg);
      toast.error(msg);
      setResumeFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    if (file.size > MAX_PDF_BYTES) {
      const msg = 'PDF file size must be 5 MB or less.';
      setFileError(msg);
      toast.error(msg);
      setResumeFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    setResumeFile(file);
  };

  const clearResumeFile = () => {
    setResumeFile(null);
    setFileError('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const callAssistant = async (tabId, endpoint, payload, onResult) => {
    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    setLoadingTab(tabId);
    setTabErrors((prev) => ({ ...prev, [tabId]: null }));

    try {
      let body = payload;
      if (payload.resumeFile) {
        body = new FormData();
        body.append('resume', payload.resumeFile);
        if (payload.resumeText?.trim()) {
          body.append('resumeText', payload.resumeText.trim());
        }
      }

      const { data } = await api.post(`/ai/${endpoint}`, body, {
        signal: controller.signal,
      });

      onResult(data);

      if (typeof data?.remainingTokens === 'number') {
        updateUser({ tokens: data.remainingTokens });
      }

      toast.success('Analysis complete.');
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

      let fallbackMessage = 'Unable to complete analysis. Please try again.';
      if (isTokenDepleted) {
        fallbackMessage = 'Insufficient tokens to run this analysis.';
      } else if (status === 429) {
        fallbackMessage = 'Daily analysis limit reached (5/5). Your quota resets tomorrow.';
      } else if (status === 503 || status === 502) {
        fallbackMessage = 'Career Assistant service is temporarily unavailable. Your tokens were not deducted.';
      }

      const message = serverMessage || fallbackMessage;
      setTabErrors((prev) => ({
        ...prev,
        [tabId]: { status, errorCode, isTokenDepleted, message },
      }));
      toast.error(message);
    } finally {
      if (abortControllerRef.current === controller) {
        setLoadingTab(null);
      }
    }
  };

  const handleAnalyzeResume = (e) => {
    e.preventDefault();
    const trimmedText = resumeText.trim();
    if (!trimmedText && !resumeFile) return;

    const payload = resumeFile
      ? { resumeFile, resumeText: trimmedText }
      : { resumeText: trimmedText };

    callAssistant('resume', 'analyze-resume', payload, setResumeResult);
  };

  const handleGenerateRoadmap = (e) => {
    e.preventDefault();
    const trimmedGoal = careerGoal.trim();
    if (!trimmedGoal) return;

    callAssistant('roadmap', 'career-roadmap', { goal: trimmedGoal }, setRoadmapResult);
  };

  const parsedCurrentSkills = skillsData.current
    .split(',')
    .map((skill) => skill.trim())
    .filter(Boolean);
  const trimmedTargetRole = skillsData.target.trim();

  const handleAnalyzeSkills = (e) => {
    e.preventDefault();
    if (parsedCurrentSkills.length === 0 || !trimmedTargetRole) return;

    callAssistant(
      'skills',
      'skills-gap',
      { currentSkills: parsedCurrentSkills, targetRole: trimmedTargetRole },
      setSkillsResult
    );
  };

  const resumeStrengths = normalizeStringList(resumeResult?.strengths);
  const resumeWeaknesses = normalizeStringList(resumeResult?.weaknesses);
  const resumeSuggestions = normalizeStringList(resumeResult?.suggestions);

  const roadmapSkills = normalizeStringList(roadmapResult?.requiredSkills);
  const roadmapTech = normalizeStringList(roadmapResult?.recommendedTechnologies);
  const roadmapSteps = normalizeRoadmapSteps(roadmapResult?.roadmap);

  const missingSkills = normalizeStringList(skillsResult?.missingSkills);
  const priorityList = normalizePriorityList(skillsResult?.priorityLearningList);

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-12 animate-in fade-in slide-in-from-bottom-4">
      <PageHeader
        title="Career Assistant"
        description="Get structured resume reviews, personalized career roadmaps, and skill gap plans powered by OpenAI."
        badge="OpenAI Powered"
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

      {/* Usage & Limit Info Bar */}
      <div className="flex items-center gap-2.5 px-4 py-3 rounded-xl bg-slate-100/80 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-400">
        <Info className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" aria-hidden="true" />
        <span>
          Each analysis costs <strong className="font-semibold text-slate-900 dark:text-slate-100">1 token</strong>.
          You can run up to <strong className="font-semibold text-slate-900 dark:text-slate-100">5 analyses per day</strong> across all Career Assistant tools.
        </span>
      </div>

      {/* Tool Picker Tabs */}
      <div
        className="grid grid-cols-1 sm:grid-cols-3 gap-4"
        role="tablist"
        aria-label="Career Assistant Tools"
      >
        {TOOLS.map((tool) => {
          const Icon = tool.icon;
          const isSelected = activeTab === tool.id;

          return (
            <button
              key={tool.id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => handleTabChange(tool.id)}
              className={`text-left p-5 rounded-xl border transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                isSelected
                  ? 'bg-indigo-50/70 dark:bg-indigo-950/40 border-indigo-500 dark:border-indigo-500 shadow-sm'
                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
              }`}
            >
              <div className="flex items-start justify-between gap-3 mb-3">
                <div
                  className={`w-10 h-10 rounded-lg border flex items-center justify-center ${
                    isSelected
                      ? 'bg-indigo-600 text-white border-indigo-600'
                      : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  <Icon className="w-5 h-5" aria-hidden="true" />
                </div>
                <Badge tone={isSelected ? 'indigo' : 'slate'}>{tool.cost}</Badge>
              </div>

              <p className="text-sm font-semibold text-slate-900 dark:text-slate-50">
                {tool.label}
              </p>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                {tool.description}
              </p>
            </button>
          );
        })}
      </div>

      {/* Active Workspace Panel */}
      <Card>
        <CardHeader className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-100 dark:border-indigo-900/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
              <activeTool.icon className="w-4 h-4" aria-hidden="true" />
            </div>
            <div>
              <CardTitle>{activeTool.label}</CardTitle>
              <CardDescription>{activeTool.description}</CardDescription>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {activeTool.features.map((feature) => (
              <Badge key={feature} tone="slate">
                {feature}
              </Badge>
            ))}
          </div>
        </CardHeader>

        <CardContent className="space-y-6">
          {/* Inline Error Banner */}
          {activeError && (
            <div
              role="alert"
              className="rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="flex items-start gap-3">
                <AlertCircle
                  className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <div className="text-sm text-rose-800 dark:text-rose-200">
                  <p className="font-medium">{activeError.message}</p>
                </div>
              </div>
              {activeError.isTokenDepleted && isStudent && (
                <Link to="/pricing" className="btn-primary py-1.5 px-3 text-xs shrink-0">
                  Get More Tokens
                </Link>
              )}
            </div>
          )}

          {/* Tab 1: Resume Review */}
          {activeTab === 'resume' && (
            <div className="space-y-6">
              <form onSubmit={handleAnalyzeResume} className="space-y-5">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div>
                    <label htmlFor="resume-text-input" className="field-label">
                      Paste Resume Text
                    </label>
                    <textarea
                      id="resume-text-input"
                      rows={8}
                      value={resumeText}
                      onChange={(e) => setResumeText(e.target.value)}
                      placeholder="Paste your summary, projects, experience, education, and skills..."
                      className="input-field resize-y"
                    />
                  </div>

                  <div className="flex flex-col">
                    <label htmlFor="resume-file-upload" className="field-label">
                      Or Upload PDF (Max 5 MB)
                    </label>
                    <div className="relative flex-1 min-h-[196px] rounded-lg border-2 border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-900/60 hover:border-indigo-400 dark:hover:border-indigo-600 transition-colors flex flex-col items-center justify-center p-5 text-center">
                      <input
                        ref={fileInputRef}
                        id="resume-file-upload"
                        type="file"
                        accept=".pdf,application/pdf"
                        onChange={handleFileChange}
                        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                      />
                      <Upload
                        className={`w-8 h-8 mb-2.5 ${
                          resumeFile
                            ? 'text-indigo-600 dark:text-indigo-400'
                            : 'text-slate-400 dark:text-slate-500'
                        }`}
                        aria-hidden="true"
                      />
                      {resumeFile ? (
                        <div className="relative z-10 space-y-2 max-w-full">
                          <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate px-2">
                            {resumeFile.name}
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            {formatFileSize(resumeFile.size)}
                          </p>
                          <button
                            type="button"
                            onClick={clearResumeFile}
                            aria-label="Remove uploaded PDF"
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-rose-50 dark:hover:bg-rose-950/40 hover:text-rose-600 dark:hover:text-rose-400 hover:border-rose-300 transition-colors"
                          >
                            <X className="w-3.5 h-3.5" aria-hidden="true" />
                            Remove file
                          </button>
                        </div>
                      ) : (
                        <>
                          <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                            Click or drag a PDF resume here
                          </p>
                          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                            PDF format only, up to 5 MB
                          </p>
                        </>
                      )}
                    </div>
                    {fileError && (
                      <p className="mt-1.5 text-xs font-medium text-rose-600 dark:text-rose-400">
                        {fileError}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex justify-end">
                  <Button
                    type="submit"
                    variant="primary"
                    size="lg"
                    loading={loadingTab === 'resume'}
                    disabled={Boolean(loadingTab) || (!resumeText.trim() && !resumeFile)}
                    className="w-full sm:w-auto"
                  >
                    {loadingTab !== 'resume' && (
                      <Sparkles className="w-4 h-4" aria-hidden="true" />
                    )}
                    {loadingTab === 'resume' ? 'Analyzing Resume...' : 'Analyze Resume (1 token)'}
                  </Button>
                </div>
              </form>

              {resumeResult && (
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 pt-2 border-t border-slate-200 dark:border-slate-800">
                  <ResultSection title="Strengths" tone="emerald">
                    {resumeStrengths.length > 0 ? (
                      <ul className="space-y-2.5">
                        {resumeStrengths.map((item, idx) => (
                          <li
                            key={idx}
                            className="flex items-start gap-2.5 text-sm text-slate-700 dark:text-slate-200 leading-relaxed"
                          >
                            <Check
                              className="w-4 h-4 text-emerald-600 dark:text-emerald-400 mt-0.5 shrink-0"
                              aria-hidden="true"
                            />
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-sm text-slate-500 dark:text-slate-400">
                        No strengths returned.
                      </p>
                    )}
                  </ResultSection>

                  <ResultSection title="Areas to Improve" tone="amber">
                    {resumeWeaknesses.length > 0 ? (
                      <ul className="space-y-2.5">
                        {resumeWeaknesses.map((item, idx) => (
                          <li
                            key={idx}
                            className="flex items-start gap-2.5 text-sm text-slate-700 dark:text-slate-200 leading-relaxed"
                          >
                            <AlertCircle
                              className="w-4 h-4 text-amber-600 dark:text-amber-400 mt-0.5 shrink-0"
                              aria-hidden="true"
                            />
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-sm text-slate-500 dark:text-slate-400">
                        No improvement areas returned.
                      </p>
                    )}
                  </ResultSection>

                  <ResultSection title="Actionable Suggestions" tone="indigo">
                    {resumeSuggestions.length > 0 ? (
                      <ul className="space-y-2.5">
                        {resumeSuggestions.map((item, idx) => (
                          <li
                            key={idx}
                            className="flex items-start gap-2.5 text-sm text-slate-700 dark:text-slate-200 leading-relaxed"
                          >
                            <ChevronRight
                              className="w-4 h-4 text-indigo-600 dark:text-indigo-400 mt-0.5 shrink-0"
                              aria-hidden="true"
                            />
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-sm text-slate-500 dark:text-slate-400">
                        No suggestions returned.
                      </p>
                    )}
                  </ResultSection>
                </div>
              )}
            </div>
          )}

          {/* Tab 2: Career Roadmap */}
          {activeTab === 'roadmap' && (
            <div className="space-y-6">
              <form onSubmit={handleGenerateRoadmap} className="space-y-4">
                <Input
                  id="career-goal-input"
                  label="Target Role or Career Goal"
                  placeholder="e.g. Backend Software Engineer, Product Manager, Data Scientist"
                  value={careerGoal}
                  onChange={(e) => setCareerGoal(e.target.value)}
                />
                <div className="flex justify-end">
                  <Button
                    type="submit"
                    variant="primary"
                    size="lg"
                    loading={loadingTab === 'roadmap'}
                    disabled={Boolean(loadingTab) || !careerGoal.trim()}
                    className="w-full sm:w-auto"
                  >
                    {loadingTab !== 'roadmap' && <Map className="w-4 h-4" aria-hidden="true" />}
                    {loadingTab === 'roadmap'
                      ? 'Building Roadmap...'
                      : 'Generate Roadmap (1 token)'}
                  </Button>
                </div>
              </form>

              {roadmapResult && (
                <div className="space-y-5 pt-2 border-t border-slate-200 dark:border-slate-800">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <ResultSection title="Required Skills" tone="indigo">
                      {roadmapSkills.length > 0 ? (
                        <div className="flex flex-wrap gap-2">
                          {roadmapSkills.map((skill, idx) => (
                            <Badge key={`${skill}-${idx}`} tone="indigo">
                              {skill}
                            </Badge>
                          ))}
                        </div>
                      ) : (
                        <p className="text-sm text-slate-500 dark:text-slate-400">
                          No required skills listed.
                        </p>
                      )}
                    </ResultSection>

                    <ResultSection title="Recommended Technologies" tone="sky">
                      {roadmapTech.length > 0 ? (
                        <div className="flex flex-wrap gap-2">
                          {roadmapTech.map((tech, idx) => (
                            <Badge key={`${tech}-${idx}`} tone="sky">
                              {tech}
                            </Badge>
                          ))}
                        </div>
                      ) : (
                        <p className="text-sm text-slate-500 dark:text-slate-400">
                          No technologies listed.
                        </p>
                      )}
                    </ResultSection>
                  </div>

                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-5 sm:p-6">
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-50 mb-5 flex items-center gap-2">
                      <BookOpen
                        className="w-4 h-4 text-indigo-600 dark:text-indigo-400"
                        aria-hidden="true"
                      />
                      Step-by-Step Roadmap
                    </h3>
                    {roadmapSteps.length > 0 ? (
                      <ol className="space-y-5">
                        {roadmapSteps.map((step, idx) => (
                          <li key={idx} className="flex gap-4">
                            <span className="w-8 h-8 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800 text-indigo-600 dark:text-indigo-400 text-xs font-bold flex items-center justify-center shrink-0">
                              {idx + 1}
                            </span>
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-slate-900 dark:text-slate-50">
                                {step.title}
                              </p>
                              {step.description && (
                                <p className="mt-1 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                                  {step.description}
                                </p>
                              )}
                            </div>
                          </li>
                        ))}
                      </ol>
                    ) : (
                      <p className="text-sm text-slate-500 dark:text-slate-400">
                        No roadmap steps returned.
                      </p>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Tab 3: Skill Gap Analysis */}
          {activeTab === 'skills' && (
            <div className="space-y-6">
              <form onSubmit={handleAnalyzeSkills} className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <Input
                    id="current-skills-input"
                    label="Your Current Skills"
                    placeholder="e.g. React, Python, Node.js, SQL"
                    hint="Separate multiple skills with commas."
                    value={skillsData.current}
                    onChange={(e) =>
                      setSkillsData((prev) => ({ ...prev, current: e.target.value }))
                    }
                  />
                  <Input
                    id="target-role-skills-input"
                    label="Target Role"
                    placeholder="e.g. Full Stack Engineer, Machine Learning Engineer"
                    value={skillsData.target}
                    onChange={(e) =>
                      setSkillsData((prev) => ({ ...prev, target: e.target.value }))
                    }
                  />
                </div>

                <div className="flex justify-end">
                  <Button
                    type="submit"
                    variant="primary"
                    size="lg"
                    loading={loadingTab === 'skills'}
                    disabled={
                      Boolean(loadingTab) ||
                      parsedCurrentSkills.length === 0 ||
                      !trimmedTargetRole
                    }
                    className="w-full sm:w-auto"
                  >
                    {loadingTab !== 'skills' && <Target className="w-4 h-4" aria-hidden="true" />}
                    {loadingTab === 'skills'
                      ? 'Analyzing Skill Gaps...'
                      : 'Run Gap Analysis (1 token)'}
                  </Button>
                </div>
              </form>

              {skillsResult && (
                <div className="space-y-4 pt-2 border-t border-slate-200 dark:border-slate-800">
                  <ResultSection title="Missing Skills" tone="rose">
                    {missingSkills.length > 0 ? (
                      <div className="flex flex-wrap gap-2">
                        {missingSkills.map((skill, idx) => (
                          <Badge key={`${skill}-${idx}`} tone="rose">
                            {skill}
                          </Badge>
                        ))}
                      </div>
                    ) : (
                      <p className="text-sm text-slate-500 dark:text-slate-400">
                        No missing skills identified.
                      </p>
                    )}
                  </ResultSection>

                  <ResultSection title="Priority Learning Order" tone="sky">
                    {priorityList.length > 0 ? (
                      <ol className="space-y-3">
                        {priorityList.map((item, idx) => (
                          <li
                            key={idx}
                            className="flex gap-3.5 p-3.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
                          >
                            <span className="w-6 h-6 rounded-md bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800 text-indigo-600 dark:text-indigo-400 text-xs font-bold flex items-center justify-center shrink-0">
                              {idx + 1}
                            </span>
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-slate-900 dark:text-slate-50">
                                {item.skill}
                              </p>
                              {item.reason && (
                                <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                                  {item.reason}
                                </p>
                              )}
                            </div>
                          </li>
                        ))}
                      </ol>
                    ) : (
                      <p className="text-sm text-slate-500 dark:text-slate-400">
                        No prioritized recommendations returned.
                      </p>
                    )}
                  </ResultSection>
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
