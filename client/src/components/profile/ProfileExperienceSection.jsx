import { Briefcase, Plus, Trash2 } from 'lucide-react';
import Button from '../ui/Button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../ui/Card';

const ProfileExperienceSection = ({
  experience,
  onAdd,
  onRemove,
  onChange,
}) => {
  return (
    <Card>
      <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 border border-indigo-100 dark:border-indigo-900/60 flex items-center justify-center shrink-0">
            <Briefcase className="w-4 h-4" aria-hidden="true" />
          </div>
          <div>
            <CardTitle>Work Experience</CardTitle>
            <CardDescription>
              Highlight internships, full-time roles, and leadership positions.
            </CardDescription>
          </div>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() =>
            onAdd('experience', {
              role: '',
              company: '',
              duration: '',
              description: '',
            })
          }
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          Add Experience
        </Button>
      </CardHeader>

      <CardContent className="space-y-4">
        {experience.length === 0 ? (
          <p className="text-sm text-slate-500 dark:text-slate-400 text-center py-6 border border-dashed border-slate-200 dark:border-slate-800 rounded-lg">
            No work experience added yet. Click &ldquo;Add Experience&rdquo; to showcase your roles.
          </p>
        ) : (
          experience.map((exp, index) => (
            <div
              key={exp._id || `exp-${index}`}
              className="relative group p-5 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 space-y-4"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Role #{index + 1}
                </span>
                <button
                  type="button"
                  onClick={() => onRemove('experience', index)}
                  aria-label={`Remove experience ${index + 1}`}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition-all opacity-100 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100"
                >
                  <Trash2 className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor={`exp-role-${index}`}
                    className="field-label"
                  >
                    Title / Role
                  </label>
                  <input
                    id={`exp-role-${index}`}
                    type="text"
                    value={exp.role || ''}
                    onChange={(e) => onChange('experience', index, 'role', e.target.value)}
                    placeholder="e.g. Software Engineer Intern"
                    className="input-field"
                  />
                </div>

                <div>
                  <label
                    htmlFor={`exp-company-${index}`}
                    className="field-label"
                  >
                    Company / Organization
                  </label>
                  <input
                    id={`exp-company-${index}`}
                    type="text"
                    value={exp.company || ''}
                    onChange={(e) => onChange('experience', index, 'company', e.target.value)}
                    placeholder="e.g. Atlassian"
                    className="input-field"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label
                    htmlFor={`exp-duration-${index}`}
                    className="field-label"
                  >
                    Duration
                  </label>
                  <input
                    id={`exp-duration-${index}`}
                    type="text"
                    value={exp.duration || ''}
                    onChange={(e) => onChange('experience', index, 'duration', e.target.value)}
                    placeholder="e.g. May 2024 – Present"
                    className="input-field"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label
                    htmlFor={`exp-description-${index}`}
                    className="field-label"
                  >
                    Key Achievements
                  </label>
                  <textarea
                    id={`exp-description-${index}`}
                    rows={3}
                    value={exp.description || ''}
                    onChange={(e) => onChange('experience', index, 'description', e.target.value)}
                    placeholder="Summarize what you built, improved, or led..."
                    className="input-field resize-y"
                  />
                </div>
              </div>
            </div>
          ))
        )}
      </CardContent>
    </Card>
  );
};

export default ProfileExperienceSection;
