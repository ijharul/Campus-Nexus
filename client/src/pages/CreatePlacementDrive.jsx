import { useState, useMemo } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import api from '../services/api';
import toast from 'react-hot-toast';
import {
  Building2,
  Briefcase,
  Calendar,
  Target,
  Plus,
  ArrowLeft,
  GraduationCap,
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

const MAX_COMPANY_NAME_LENGTH = 200;
const MAX_ROLE_LENGTH = 200;
const MAX_DESCRIPTION_LENGTH = 5000;

const getLocalTodayISO = () => {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const parseUniqueList = (rawValue) => {
  const seen = new Set();
  const unique = [];

  for (const part of String(rawValue || '').split(',')) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      unique.push(trimmed);
    }
  }

  return unique;
};

const CreatePlacementDrive = () => {
  const navigate = useNavigate();
  const todayISO = useMemo(() => getLocalTodayISO(), []);

  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({});
  const [formData, setFormData] = useState({
    companyName: '',
    role: '',
    description: '',
    deadline: '',
    minCGPA: '',
    skills: '',
    branches: '',
  });

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: undefined }));
    }
  };

  const validate = () => {
    const nextErrors = {};
    const trimmedCompany = formData.companyName.trim();
    const trimmedRole = formData.role.trim();
    const trimmedDescription = formData.description.trim();
    const trimmedDeadline = formData.deadline.trim();
    const rawCGPA = formData.minCGPA.trim();

    if (!trimmedCompany) {
      nextErrors.companyName = 'Company name is required.';
    } else if (trimmedCompany.length > MAX_COMPANY_NAME_LENGTH) {
      nextErrors.companyName = `Company name cannot exceed ${MAX_COMPANY_NAME_LENGTH} characters.`;
    }

    if (!trimmedRole) {
      nextErrors.role = 'Job role is required.';
    } else if (trimmedRole.length > MAX_ROLE_LENGTH) {
      nextErrors.role = `Job role cannot exceed ${MAX_ROLE_LENGTH} characters.`;
    }

    if (trimmedDescription.length > MAX_DESCRIPTION_LENGTH) {
      nextErrors.description = `Job description cannot exceed ${MAX_DESCRIPTION_LENGTH} characters.`;
    }

    if (!trimmedDeadline) {
      nextErrors.deadline = 'Application deadline is required.';
    } else if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmedDeadline)) {
      nextErrors.deadline = 'Please enter a valid deadline date.';
    } else if (trimmedDeadline < todayISO) {
      nextErrors.deadline = 'Deadline must be today or a future date.';
    }

    let parsedMinCGPA = 0;
    if (rawCGPA !== '') {
      parsedMinCGPA = Number(rawCGPA);
      if (!Number.isFinite(parsedMinCGPA) || parsedMinCGPA < 0 || parsedMinCGPA > 10) {
        nextErrors.minCGPA = 'Minimum CGPA must be a number between 0 and 10.';
      }
    }

    return {
      isValid: Object.keys(nextErrors).length === 0,
      nextErrors,
      parsedMinCGPA,
      trimmedCompany,
      trimmedRole,
      trimmedDescription,
      trimmedDeadline,
    };
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const {
      isValid,
      nextErrors,
      parsedMinCGPA,
      trimmedCompany,
      trimmedRole,
      trimmedDescription,
      trimmedDeadline,
    } = validate();

    if (!isValid) {
      setErrors(nextErrors);
      toast.error('Please review the highlighted fields.');
      return;
    }

    setLoading(true);
    try {
      const payload = {
        companyName: trimmedCompany,
        role: trimmedRole,
        description: trimmedDescription,
        deadline: trimmedDeadline,
        eligibility: {
          minCGPA: parsedMinCGPA,
          skills: parseUniqueList(formData.skills),
          branches: parseUniqueList(formData.branches),
        },
      };

      await api.post('/drives', payload);
      toast.success('Placement drive created successfully.');
      navigate('/admin/drives');
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to create placement drive.');
    } finally {
      setLoading(false);
    }
  };

  const previewBranches = parseUniqueList(formData.branches);
  const previewSkills = parseUniqueList(formData.skills);

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-12 animate-in fade-in slide-in-from-bottom-4">
      <div>
        <Link
          to="/admin/drives"
          className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          Back to Placement Drives
        </Link>
      </div>

      <PageHeader
        title="Create Placement Drive"
        description="Publish a new campus recruitment drive with eligibility rules and application deadline."
      />

      <form onSubmit={handleSubmit} noValidate className="space-y-6">
        {/* Company & Role Section */}
        <Card>
          <CardHeader className="flex flex-row items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-100 dark:border-indigo-900/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
              <Building2 className="w-4 h-4" aria-hidden="true" />
            </div>
            <div>
              <CardTitle>Company & Role Details</CardTitle>
              <CardDescription>
                Basic information students will see on the Opportunity Hub.
              </CardDescription>
            </div>
          </CardHeader>

          <CardContent className="space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <Input
                id="drive-company-name"
                name="companyName"
                label="Company Name"
                icon={Building2}
                required
                maxLength={MAX_COMPANY_NAME_LENGTH}
                placeholder="e.g. Acme Systems"
                value={formData.companyName}
                onChange={handleChange}
                error={errors.companyName}
              />

              <Input
                id="drive-role"
                name="role"
                label="Job Role"
                icon={Briefcase}
                required
                maxLength={MAX_ROLE_LENGTH}
                placeholder="e.g. Software Development Engineer"
                value={formData.role}
                onChange={handleChange}
                error={errors.role}
              />
            </div>

            <div>
              <label htmlFor="drive-description" className="field-label">
                Job Description
              </label>
              <textarea
                id="drive-description"
                name="description"
                rows={4}
                maxLength={MAX_DESCRIPTION_LENGTH}
                aria-invalid={errors.description ? 'true' : undefined}
                aria-describedby={errors.description ? 'drive-description-error' : undefined}
                value={formData.description}
                onChange={handleChange}
                placeholder="Describe responsibilities, selection rounds, compensation package, and location..."
                className={`input-field resize-y ${
                  errors.description
                    ? 'border-rose-400 dark:border-rose-500 focus:border-rose-500 focus:ring-rose-500/25'
                    : ''
                }`}
              />
              {errors.description && (
                <p
                  id="drive-description-error"
                  className="mt-1.5 text-xs font-medium text-rose-600 dark:text-rose-400"
                >
                  {errors.description}
                </p>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Eligibility Criteria Section */}
        <Card>
          <CardHeader className="flex flex-row items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-100 dark:border-emerald-900/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <Target className="w-4 h-4" aria-hidden="true" />
            </div>
            <div>
              <CardTitle>Eligibility & Deadline</CardTitle>
              <CardDescription>
                Define academic thresholds, preferred branches, and required skills.
              </CardDescription>
            </div>
          </CardHeader>

          <CardContent className="space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <Input
                id="drive-min-cgpa"
                name="minCGPA"
                type="number"
                step="0.1"
                min="0"
                max="10"
                label="Minimum CGPA (Optional)"
                icon={GraduationCap}
                placeholder="e.g. 7.5"
                hint="Leave blank for no minimum CGPA requirement (0–10)."
                value={formData.minCGPA}
                onChange={handleChange}
                error={errors.minCGPA}
              />

              <Input
                id="drive-deadline"
                name="deadline"
                type="date"
                min={todayISO}
                required
                label="Application Deadline"
                icon={Calendar}
                hint="Applications remain open through the end of this day."
                value={formData.deadline}
                onChange={handleChange}
                error={errors.deadline}
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="space-y-2">
                <Input
                  id="drive-branches"
                  name="branches"
                  label="Target Branches"
                  placeholder="CS, IT, ECE, ME"
                  hint="Comma-separated. Duplicates are automatically removed."
                  value={formData.branches}
                  onChange={handleChange}
                />
                {previewBranches.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {previewBranches.map((branch) => (
                      <Badge key={branch} tone="indigo">
                        {branch}
                      </Badge>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <Input
                  id="drive-skills"
                  name="skills"
                  label="Required Skills"
                  placeholder="React, Node.js, Python, SQL"
                  hint="Comma-separated. Used by students to filter opportunities."
                  value={formData.skills}
                  onChange={handleChange}
                />
                {previewSkills.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {previewSkills.map((skill) => (
                      <Badge key={skill} tone="emerald">
                        {skill}
                      </Badge>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Actions */}
        <div className="flex items-center justify-end gap-3 pt-2">
          <Button
            type="button"
            variant="secondary"
            onClick={() => navigate('/admin/drives')}
            disabled={loading}
          >
            Cancel
          </Button>
          <Button type="submit" variant="primary" loading={loading}>
            {!loading && <Plus className="w-4 h-4" aria-hidden="true" />}
            {loading ? 'Creating Drive...' : 'Publish Drive'}
          </Button>
        </div>
      </form>
    </div>
  );
};

export default CreatePlacementDrive;
