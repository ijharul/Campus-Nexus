import { useState, useEffect, useContext, useMemo, useCallback } from 'react';
import api from '../services/api';
import toast from 'react-hot-toast';
import { AuthContext } from '../contexts/AuthContext';
import {
  Target,
  CheckCircle2,
  Play,
  RotateCcw,
  Trash2,
  Plus,
  Calendar,
  Award,
  MessageSquareText,
  AlertCircle,
  RefreshCw,
  X,
} from 'lucide-react';
import PageHeader from '../components/ui/PageHeader';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../components/ui/Card';
import Button from '../components/ui/Button';
import Input from '../components/ui/Input';
import Badge from '../components/ui/Badge';
import { formatDate } from '../utils/sanitizeUrl';

const RING_RADIUS = 56;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

const getLocalDateKey = (dateInput = new Date()) => {
  const d = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (Number.isNaN(d.getTime())) return null;
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const getGoalDateKey = (targetDate) => {
  if (!targetDate) return null;
  if (typeof targetDate === 'string' && /^\d{4}-\d{2}-\d{2}/.test(targetDate)) {
    return targetDate.slice(0, 10);
  }
  return getLocalDateKey(targetDate);
};

const formatCalendarDate = (targetDate) => {
  const key = getGoalDateKey(targetDate);
  if (!key) return '—';
  const [year, month, day] = key.split('-').map(Number);
  return formatDate(new Date(year, month - 1, day));
};

const COLUMNS = [
  {
    status: 'pending',
    title: 'To Do',
    emptyIcon: Target,
    emptyText: 'No goals queued yet.',
    dotClass: 'bg-amber-500',
    badgeTone: 'amber',
  },
  {
    status: 'in-progress',
    title: 'In Progress',
    emptyIcon: Play,
    emptyText: 'No goals currently in progress.',
    dotClass: 'bg-indigo-600 dark:bg-indigo-400',
    badgeTone: 'indigo',
  },
  {
    status: 'completed',
    title: 'Completed',
    emptyIcon: Award,
    emptyText: 'Completed goals will appear here.',
    dotClass: 'bg-emerald-500',
    badgeTone: 'emerald',
  },
];

const PlannerSkeleton = () => (
  <div className="space-y-6 animate-pulse" aria-label="Loading career goal planner">
    <div className="h-20 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800" />
    <div className="h-44 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800" />
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      {[1, 2, 3].map((col) => (
        <div
          key={col}
          className="h-80 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
        />
      ))}
    </div>
  </div>
);

function GoalCard({ goal, busyAction, todayKey, onUpdateStatus, onRequestDelete }) {
  const isBusy = Boolean(busyAction);
  const targetKey = getGoalDateKey(goal.targetDate);
  const isOverdue = Boolean(
    goal.status !== 'completed' && targetKey && todayKey && targetKey < todayKey
  );
  const isDueToday = Boolean(
    goal.status !== 'completed' && targetKey && todayKey && targetKey === todayKey
  );

  return (
    <article className="group bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 shadow-sm hover:border-slate-300 dark:hover:border-slate-700 transition-colors flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <span
          className={`inline-flex items-center gap-1.5 text-xs font-medium px-2 py-0.5 rounded-md ${
            isOverdue
              ? 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800/60'
              : isDueToday
              ? 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800/60'
              : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          <Calendar className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>{formatCalendarDate(goal.targetDate)}</span>
          {isOverdue && <span>(Overdue)</span>}
          {isDueToday && <span>(Due today)</span>}
        </span>

        {goal.status === 'completed' && (
          <CheckCircle2
            className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0"
            aria-label="Completed"
          />
        )}
      </div>

      <div>
        <h4
          className={`text-sm font-semibold leading-snug break-words ${
            goal.status === 'completed'
              ? 'text-slate-500 dark:text-slate-400 line-through'
              : 'text-slate-900 dark:text-slate-100'
          }`}
        >
          {goal.title}
        </h4>
        <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-400 leading-relaxed whitespace-pre-line break-words">
          {goal.description}
        </p>
      </div>

      {goal.mentorNotes?.trim() && (
        <div className="p-3 rounded-lg bg-indigo-50/70 dark:bg-indigo-950/40 border border-indigo-200/80 dark:border-indigo-800/60">
          <p className="text-[11px] font-semibold text-indigo-700 dark:text-indigo-300 flex items-center gap-1.5 mb-1">
            <MessageSquareText className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            Mentor Note
          </p>
          <p className="text-xs text-slate-700 dark:text-slate-200 leading-relaxed whitespace-pre-wrap break-words">
            {goal.mentorNotes}
          </p>
        </div>
      )}

      {/* Touch & Keyboard Accessible Actions */}
      <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center gap-2">
        {goal.status === 'pending' && (
          <Button
            variant="secondary"
            size="sm"
            loading={busyAction === 'in-progress'}
            disabled={isBusy}
            onClick={() => onUpdateStatus(goal._id, 'in-progress')}
            aria-label={`Move "${goal.title}" to In Progress`}
            className="flex-1 min-h-[36px]"
          >
            {busyAction !== 'in-progress' && <Play className="w-3.5 h-3.5" aria-hidden="true" />}
            Start
          </Button>
        )}

        {goal.status === 'in-progress' && (
          <>
            <Button
              variant="secondary"
              size="sm"
              loading={busyAction === 'todo'}
              disabled={isBusy}
              onClick={() => onUpdateStatus(goal._id, 'pending')}
              aria-label={`Move "${goal.title}" back to To Do`}
              className="min-h-[36px]"
            >
              {busyAction !== 'todo' && <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />}
              To Do
            </Button>
            <Button
              variant="primary"
              size="sm"
              loading={busyAction === 'done'}
              disabled={isBusy}
              onClick={() => onUpdateStatus(goal._id, 'completed')}
              aria-label={`Mark "${goal.title}" as Completed`}
              className="flex-1 min-h-[36px]"
            >
              {busyAction !== 'done' && (
                <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              Complete
            </Button>
          </>
        )}

        {goal.status === 'completed' && (
          <Button
            variant="secondary"
            size="sm"
            loading={busyAction === 'in-progress'}
            disabled={isBusy}
            onClick={() => onUpdateStatus(goal._id, 'in-progress')}
            aria-label={`Reopen "${goal.title}" to In Progress`}
            className="flex-1 min-h-[36px]"
          >
            {busyAction !== 'in-progress' && (
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            Reopen
          </Button>
        )}

        <Button
          variant="ghost"
          size="sm"
          loading={busyAction === 'delete'}
          disabled={isBusy}
          onClick={() => onRequestDelete(goal)}
          aria-label={`Delete goal "${goal.title}"`}
          className="min-h-[36px] px-2.5 text-slate-500 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50"
        >
          {busyAction !== 'delete' && <Trash2 className="w-4 h-4" aria-hidden="true" />}
        </Button>
      </div>
    </article>
  );
}

export default function StudentPlanner() {
  const { user } = useContext(AuthContext);
  const [goals, setGoals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);

  const [showForm, setShowForm] = useState(false);
  const [creating, setCreating] = useState(false);
  const [busyActions, setBusyActions] = useState({});
  const [goalToDelete, setGoalToDelete] = useState(null);
  const [formError, setFormError] = useState('');

  const [form, setForm] = useState({
    title: '',
    description: '',
    targetDate: '',
  });

  const handleRetry = useCallback(() => {
    setError(null);
    setLoading(true);
    setReloadKey((prev) => prev + 1);
  }, []);

  useEffect(() => {
    if (user?.role !== 'student') {
      setLoading(false);
      return undefined;
    }

    const controller = new AbortController();
    let isActive = true;

    const loadGoals = async () => {
      try {
        const { data } = await api.get('/goals', { signal: controller.signal });
        if (!isActive) return;
        setGoals(Array.isArray(data) ? data : []);
        setError(null);
      } catch (err) {
        if (err?.code === 'ERR_CANCELED' || err?.name === 'CanceledError' || !isActive) return;
        const message = err?.response?.data?.message || 'Unable to load your career goals.';
        setError(message);
        toast.error(message);
      } finally {
        if (isActive) setLoading(false);
      }
    };

    loadGoals();

    return () => {
      isActive = false;
      controller.abort();
    };
  }, [user?.role, reloadKey]);

  const isDeletingSelected = Boolean(
    goalToDelete?._id && busyActions[goalToDelete._id] === 'delete'
  );

  // Close delete modal on Escape
  useEffect(() => {
    if (!goalToDelete) return;
    const onKeyDown = (event) => {
      if (event.key === 'Escape' && !isDeletingSelected) {
        setGoalToDelete(null);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [goalToDelete, isDeletingSelected]);

  const todayKey = getLocalDateKey(new Date());

  const { pendingGoals, inProgressGoals, completedGoals, completionPct } = useMemo(() => {
    const pending = goals.filter((g) => g.status === 'pending');
    const inProgress = goals.filter((g) => g.status === 'in-progress');
    const completed = goals.filter((g) => g.status === 'completed');
    const pct = goals.length === 0 ? 0 : Math.round((completed.length / goals.length) * 100);
    return {
      pendingGoals: pending,
      inProgressGoals: inProgress,
      completedGoals: completed,
      completionPct: pct,
    };
  }, [goals]);

  if (user?.role !== 'student') return null;

  const createGoal = async (e) => {
    e.preventDefault();
    const title = form.title.trim();
    const description = form.description.trim();

    if (!title || !description || !form.targetDate) {
      setFormError('Please fill in the title, action plan, and target date.');
      return;
    }

    setFormError('');
    setCreating(true);
    try {
      const { data } = await api.post('/goals', {
        title,
        description,
        targetDate: form.targetDate,
      });
      toast.success('Goal added to your planner.');
      setShowForm(false);
      setForm({ title: '', description: '', targetDate: '' });
      if (data && data._id) {
        setGoals((prev) => [...prev, data]);
      } else {
        handleRetry();
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to save goal.');
    } finally {
      setCreating(false);
    }
  };

  const updateGoalStatus = async (id, status) => {
    if (busyActions[id]) return;
    const actionKey =
      status === 'pending' ? 'todo' : status === 'completed' ? 'done' : status;
    setBusyActions((prev) => ({ ...prev, [id]: actionKey }));
    try {
      const { data } = await api.put(`/goals/${encodeURIComponent(id)}`, { status });
      setGoals((prev) =>
        prev.map((goal) => (goal._id === id ? { ...goal, ...(data || {}), status } : goal))
      );
      const statusLabel =
        status === 'completed'
          ? 'Marked as Completed.'
          : status === 'in-progress'
          ? 'Moved to In Progress.'
          : 'Moved to To Do.';
      toast.success(statusLabel);
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Unable to update goal status.');
    } finally {
      setBusyActions((prev) => {
        const next = { ...prev };
        delete next[id];
        return next;
      });
    }
  };

  const confirmDeleteGoal = async () => {
    if (!goalToDelete?._id) return;
    const id = goalToDelete._id;
    if (busyActions[id]) return;
    setBusyActions((prev) => ({ ...prev, [id]: 'delete' }));
    try {
      await api.delete(`/goals/${encodeURIComponent(id)}`);
      setGoals((prev) => prev.filter((goal) => goal._id !== id));
      setGoalToDelete(null);
      toast.success('Goal deleted.');
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to delete goal.');
    } finally {
      setBusyActions((prev) => {
        const next = { ...prev };
        delete next[id];
        return next;
      });
    }
  };

  if (loading) {
    return <PlannerSkeleton />;
  }

  const goalsByStatus = {
    pending: pendingGoals,
    'in-progress': inProgressGoals,
    completed: completedGoals,
  };

  const strokeDashoffset = RING_CIRCUMFERENCE - (RING_CIRCUMFERENCE * completionPct) / 100;

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4">
      <PageHeader
        title="Career Goal Planner"
        description="Track actionable milestones, deadlines, and mentor feedback across your career plan."
        badge={
          <Badge tone="indigo">
            <Target className="w-3 h-3" aria-hidden="true" />
            {goals.length} {goals.length === 1 ? 'Goal' : 'Goals'}
          </Badge>
        }
        actions={
          <Button
            variant={showForm ? 'secondary' : 'primary'}
            onClick={() => {
              setShowForm((prev) => !prev);
              setFormError('');
            }}
          >
            {showForm ? (
              <>
                <X className="w-4 h-4" aria-hidden="true" />
                Cancel
              </>
            ) : (
              <>
                <Plus className="w-4 h-4" aria-hidden="true" />
                New Goal
              </>
            )}
          </Button>
        }
      />

      {error && (
        <Card className="border-rose-200 dark:border-rose-900/60 bg-rose-50/60 dark:bg-rose-950/30">
          <CardContent className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <p className="text-sm font-semibold text-rose-900 dark:text-rose-200">
                  Could not load goals
                </p>
                <p className="text-xs text-rose-700 dark:text-rose-300 mt-0.5">{error}</p>
              </div>
            </div>
            <Button variant="secondary" size="sm" onClick={handleRetry}>
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              Retry
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Goal Progress Overview */}
      <Card>
        <CardHeader>
          <CardTitle>Goal Progress</CardTitle>
          <CardDescription>Overall completion across your career milestones.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col md:flex-row items-center gap-6">
          <div className="relative w-32 h-32 shrink-0">
            <svg
              className="w-full h-full -rotate-90"
              viewBox="0 0 140 140"
              aria-hidden="true"
            >
              <circle
                cx="70"
                cy="70"
                r={RING_RADIUS}
                stroke="currentColor"
                strokeWidth="10"
                fill="transparent"
                className="text-slate-100 dark:text-slate-800"
              />
              <circle
                cx="70"
                cy="70"
                r={RING_RADIUS}
                stroke="currentColor"
                strokeWidth="10"
                fill="transparent"
                strokeDasharray={RING_CIRCUMFERENCE}
                strokeDashoffset={strokeDashoffset}
                strokeLinecap="round"
                className="text-indigo-600 dark:text-indigo-400 transition-all duration-500 ease-out"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-2xl font-bold text-slate-900 dark:text-slate-50 tabular-nums">
                {completionPct}%
              </span>
              <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Completed
              </span>
            </div>
          </div>

          <div className="flex-1 w-full grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              {
                label: 'Total Goals',
                value: goals.length,
                box: 'bg-slate-50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-800',
                valClass: 'text-slate-900 dark:text-slate-50',
              },
              {
                label: 'To Do',
                value: pendingGoals.length,
                box: 'bg-amber-50/70 dark:bg-amber-950/30 border-amber-200/80 dark:border-amber-900/60',
                valClass: 'text-amber-700 dark:text-amber-300',
              },
              {
                label: 'In Progress',
                value: inProgressGoals.length,
                box: 'bg-indigo-50/70 dark:bg-indigo-950/30 border-indigo-200/80 dark:border-indigo-900/60',
                valClass: 'text-indigo-700 dark:text-indigo-300',
              },
              {
                label: 'Completed',
                value: completedGoals.length,
                box: 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-200/80 dark:border-emerald-900/60',
                valClass: 'text-emerald-700 dark:text-emerald-300',
              },
            ].map((stat) => (
              <div
                key={stat.label}
                className={`p-4 rounded-xl border text-center ${stat.box}`}
              >
                <p className={`text-2xl font-bold tabular-nums ${stat.valClass}`}>{stat.value}</p>
                <p className="mt-1 text-xs font-medium text-slate-600 dark:text-slate-400">
                  {stat.label}
                </p>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* New Goal Form */}
      {showForm && (
        <Card>
          <CardHeader>
            <CardTitle>Create a Career Goal</CardTitle>
            <CardDescription>Break down a milestone and set a target completion date.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={createGoal} className="space-y-4" noValidate>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Input
                  id="goal-title"
                  label="Goal Title"
                  type="text"
                  required
                  value={form.title}
                  onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))}
                  placeholder="e.g. Complete system design interview prep"
                />

                <Input
                  id="goal-target-date"
                  label="Target Date"
                  type="date"
                  required
                  value={form.targetDate}
                  onChange={(e) => setForm((prev) => ({ ...prev, targetDate: e.target.value }))}
                  className="dark:[color-scheme:dark]"
                />
              </div>

              <div>
                <label htmlFor="goal-description" className="field-label">
                  Action Plan
                </label>
                <textarea
                  id="goal-description"
                  rows={3}
                  required
                  value={form.description}
                  onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
                  placeholder="Outline the steps you will take or feedback from your mentor..."
                  className="input-field resize-y"
                />
              </div>

              {formError && (
                <p role="alert" className="text-xs font-medium text-rose-600 dark:text-rose-400">
                  {formError}
                </p>
              )}

              <div className="flex items-center justify-end gap-2.5">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => {
                    setShowForm(false);
                    setFormError('');
                  }}
                >
                  Cancel
                </Button>
                <Button type="submit" loading={creating}>
                  Save Goal
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Kanban Columns */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        {COLUMNS.map((column) => {
          const columnGoals = goalsByStatus[column.status] || [];
          const EmptyIcon = column.emptyIcon;
          return (
            <section
              key={column.status}
              aria-label={`${column.title} goals`}
              className="bg-slate-100/70 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3"
            >
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-200 dark:border-slate-800">
                <div className="flex items-center gap-2">
                  <span
                    className={`w-2.5 h-2.5 rounded-full shrink-0 ${column.dotClass}`}
                    aria-hidden="true"
                  />
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {column.title}
                  </h3>
                </div>
                <Badge tone={column.badgeTone}>{columnGoals.length}</Badge>
              </div>

              {columnGoals.length === 0 ? (
                <div className="py-10 px-4 text-center rounded-lg border border-dashed border-slate-300 dark:border-slate-700 bg-white/60 dark:bg-slate-900/40">
                  <EmptyIcon
                    className="w-6 h-6 text-slate-400 dark:text-slate-500 mx-auto mb-2"
                    aria-hidden="true"
                  />
                  <p className="text-xs text-slate-500 dark:text-slate-400">{column.emptyText}</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {columnGoals.map((goal) => (
                    <GoalCard
                      key={goal._id}
                      goal={goal}
                      busyAction={busyActions[goal._id] || null}
                      todayKey={todayKey}
                      onUpdateStatus={updateGoalStatus}
                      onRequestDelete={setGoalToDelete}
                    />
                  ))}
                </div>
              )}
            </section>
          );
        })}
      </div>

      {/* Accessible Delete Confirmation Modal */}
      {goalToDelete && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-goal-title"
          onClick={() => {
            if (!isDeletingSelected) setGoalToDelete(null);
          }}
        >
          <Card
            className="w-full max-w-md shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <CardHeader className="flex flex-row items-center justify-between gap-3">
              <CardTitle id="delete-goal-title">Delete Goal</CardTitle>
              <button
                type="button"
                onClick={() => setGoalToDelete(null)}
                disabled={isDeletingSelected}
                aria-label="Close confirmation dialog"
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-slate-600 dark:text-slate-300">
                Are you sure you want to delete{' '}
                <span className="font-semibold text-slate-900 dark:text-slate-100">
                  &ldquo;{goalToDelete.title}&rdquo;
                </span>
                ? This action cannot be undone.
              </p>
              <div className="flex items-center justify-end gap-2.5">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={isDeletingSelected}
                  onClick={() => setGoalToDelete(null)}
                >
                  Cancel
                </Button>
                <Button
                  variant="danger"
                  size="sm"
                  loading={isDeletingSelected}
                  onClick={confirmDeleteGoal}
                >
                  Delete Goal
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
