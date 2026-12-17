import { GitBranch, Plus, Trash2 } from 'lucide-react';
import Button from '../ui/Button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../ui/Card';

const ProfileProjectsSection = ({
  projects,
  onAdd,
  onRemove,
  onChange,
}) => {
  return (
    <Card>
      <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 border border-emerald-100 dark:border-emerald-900/60 flex items-center justify-center shrink-0">
            <GitBranch className="w-4 h-4" aria-hidden="true" />
          </div>
          <div>
            <CardTitle>Key Projects</CardTitle>
            <CardDescription>
              Showcase academic, open-source, or personal projects and technologies used.
            </CardDescription>
          </div>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() =>
            onAdd('projects', {
              title: '',
              techStack: '',
              description: '',
            })
          }
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          Add Project
        </Button>
      </CardHeader>

      <CardContent className="space-y-4">
        {projects.length === 0 ? (
          <p className="text-sm text-slate-500 dark:text-slate-400 text-center py-6 border border-dashed border-slate-200 dark:border-slate-800 rounded-lg">
            No projects added yet. Click &ldquo;Add Project&rdquo; to highlight your work.
          </p>
        ) : (
          projects.map((proj, index) => {
            const techStackValue = Array.isArray(proj.techStack)
              ? proj.techStack.join(', ')
              : proj.techStack || '';

            return (
              <div
                key={proj._id || `proj-${index}`}
                className="relative group p-5 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 space-y-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Project #{index + 1}
                  </span>
                  <button
                    type="button"
                    onClick={() => onRemove('projects', index)}
                    aria-label={`Remove project ${index + 1}`}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition-all opacity-100 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100"
                  >
                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor={`proj-title-${index}`}
                      className="field-label"
                    >
                      Project Name
                    </label>
                    <input
                      id={`proj-title-${index}`}
                      type="text"
                      value={proj.title || ''}
                      onChange={(e) => onChange('projects', index, 'title', e.target.value)}
                      placeholder="e.g. Campus Event Scheduler"
                      className="input-field"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor={`proj-stack-${index}`}
                      className="field-label"
                    >
                      Technologies (comma-separated)
                    </label>
                    <input
                      id={`proj-stack-${index}`}
                      type="text"
                      value={techStackValue}
                      onChange={(e) => onChange('projects', index, 'techStack', e.target.value)}
                      placeholder="React, Node.js, PostgreSQL"
                      className="input-field"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label
                      htmlFor={`proj-desc-${index}`}
                      className="field-label"
                    >
                      Description
                    </label>
                    <textarea
                      id={`proj-desc-${index}`}
                      rows={3}
                      value={proj.description || ''}
                      onChange={(e) => onChange('projects', index, 'description', e.target.value)}
                      placeholder="Describe the problem solved and measurable outcomes..."
                      className="input-field resize-y"
                    />
                  </div>
                </div>
              </div>
            );
          })
        )}
      </CardContent>
    </Card>
  );
};

export default ProfileProjectsSection;
