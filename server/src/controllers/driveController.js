import mongoose from 'mongoose';
import PlacementDrive from '../models/PlacementDrive.js';
import ActivityLog from '../models/ActivityLog.js';
import { createNotify } from '../utils/notification.js';

const VALID_APPLICATION_STATUSES = ['applied', 'shortlisted', 'rejected', 'selected'];

const extractId = (ref) => {
  const raw = ref?._id || ref;
  return raw ? raw.toString() : null;
};

const isValidObjectId = (val) =>
  (typeof val === 'string' || val instanceof mongoose.Types.ObjectId) &&
  mongoose.Types.ObjectId.isValid(val);

const createHttpError = (statusCode, message) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

const validateEligibility = (rawEligibility) => {
  if (rawEligibility === undefined || rawEligibility === null) {
    return undefined;
  }

  if (typeof rawEligibility !== 'object' || Array.isArray(rawEligibility)) {
    throw createHttpError(400, 'Eligibility must be a valid object');
  }

  const sanitized = {};

  if (
    rawEligibility.minCGPA !== undefined &&
    rawEligibility.minCGPA !== null &&
    rawEligibility.minCGPA !== ''
  ) {
    if (
      typeof rawEligibility.minCGPA !== 'number' &&
      typeof rawEligibility.minCGPA !== 'string'
    ) {
      throw createHttpError(400, 'Minimum CGPA must be a number between 0 and 10');
    }
    const parsedMinCGPA = Number(rawEligibility.minCGPA);
    if (!Number.isFinite(parsedMinCGPA) || parsedMinCGPA < 0 || parsedMinCGPA > 10) {
      throw createHttpError(400, 'Minimum CGPA must be a number between 0 and 10');
    }
    sanitized.minCGPA = parsedMinCGPA;
  } else if (rawEligibility.minCGPA === '' || rawEligibility.minCGPA === null) {
    sanitized.minCGPA = 0;
  }

  if (rawEligibility.skills !== undefined) {
    if (
      !Array.isArray(rawEligibility.skills) ||
      !rawEligibility.skills.every((item) => typeof item === 'string')
    ) {
      throw createHttpError(400, 'Eligibility skills must be an array of strings');
    }
    sanitized.skills = rawEligibility.skills
      .map((skill) => skill.trim())
      .filter(Boolean);
  }

  if (rawEligibility.branches !== undefined) {
    if (
      !Array.isArray(rawEligibility.branches) ||
      !rawEligibility.branches.every((item) => typeof item === 'string')
    ) {
      throw createHttpError(400, 'Eligibility branches must be an array of strings');
    }
    sanitized.branches = rawEligibility.branches
      .map((branch) => branch.trim())
      .filter(Boolean);
  }

  return sanitized;
};

const parseDateInput = (value) => {
  if (
    value === undefined ||
    value === null ||
    value === '' ||
    (typeof value !== 'string' && typeof value !== 'number' && !(value instanceof Date))
  ) {
    return null;
  }
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value.trim())) {
    const parsed = new Date(`${value.trim()}T23:59:59.999Z`);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
};

/**
 * @desc    Create new placement drive
 * @route   POST /api/drives
 * @access  Private/collegeAdmin, superAdmin
 */
export const createDrive = async (req, res, next) => {
  try {
    const { companyName, role, description, eligibility, deadline, collegeId } = req.body || {};

    let targetCollegeId;
    if (req.user.role === 'superAdmin') {
      if (!isValidObjectId(collegeId)) {
        res.status(400);
        throw new Error('A valid collegeId is required to create a placement drive');
      }
      targetCollegeId = collegeId;
    } else {
      targetCollegeId = extractId(req.user.collegeId);
      if (!targetCollegeId) {
        res.status(400);
        throw new Error('Your account is not associated with a college');
      }
    }

    if (typeof companyName !== 'string' || !companyName.trim()) {
      res.status(400);
      throw new Error('Company name is required');
    }
    const trimmedCompanyName = companyName.trim();
    if (trimmedCompanyName.length > 200) {
      res.status(400);
      throw new Error('Company name cannot exceed 200 characters');
    }

    if (typeof role !== 'string' || !role.trim()) {
      res.status(400);
      throw new Error('Job role is required');
    }
    const trimmedRole = role.trim();
    if (trimmedRole.length > 200) {
      res.status(400);
      throw new Error('Job role cannot exceed 200 characters');
    }

    let trimmedDescription = '';
    if (description !== undefined && description !== null) {
      if (typeof description !== 'string') {
        res.status(400);
        throw new Error('Description must be a string');
      }
      trimmedDescription = description.trim();
      if (trimmedDescription.length > 5000) {
        res.status(400);
        throw new Error('Description cannot exceed 5000 characters');
      }
    }

    const parsedDeadline = parseDateInput(deadline);
    if (!parsedDeadline || parsedDeadline <= new Date()) {
      res.status(400);
      throw new Error('Deadline must be a valid future date');
    }

    const sanitizedEligibility = validateEligibility(eligibility);

    const drivePayload = {
      companyName: trimmedCompanyName,
      role: trimmedRole,
      description: trimmedDescription,
      deadline: parsedDeadline,
      createdBy: req.user._id,
      collegeId: targetCollegeId,
    };

    if (sanitizedEligibility !== undefined) {
      drivePayload.eligibility = {
        minCGPA: sanitizedEligibility.minCGPA ?? 0,
        skills: sanitizedEligibility.skills ?? [],
        branches: sanitizedEligibility.branches ?? [],
      };
    }

    const drive = await PlacementDrive.create(drivePayload);
    res.status(201).json(drive);
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get all drives (college scoped, student PII redacted for non-admins)
 * @route   GET /api/drives
 * @access  Private
 */
export const getDrives = async (req, res, next) => {
  try {
    const isAdmin = ['collegeAdmin', 'superAdmin'].includes(req.user.role);
    const query = {};

    if (req.user.role === 'superAdmin') {
      if (req.query.collegeId !== undefined && req.query.collegeId !== '') {
        if (!isValidObjectId(req.query.collegeId)) {
          res.status(400);
          throw new Error('Invalid collegeId query parameter');
        }
        query.collegeId = req.query.collegeId;
      }
    } else {
      const userCollegeId = extractId(req.user.collegeId);
      if (!userCollegeId) {
        return res.json([]);
      }
      query.collegeId = userCollegeId;
    }

    const drives = await PlacementDrive.find(query)
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();

    const userIdStr = req.user._id.toString();
    const sanitizedDrives = drives.map((drive) => {
      const allApplications = Array.isArray(drive.applications) ? drive.applications : [];
      const applicantCount = allApplications.length;

      if (isAdmin) {
        return {
          ...drive,
          applicantCount,
        };
      }

      return {
        ...drive,
        applications: allApplications.filter(
          (app) => extractId(app.studentId) === userIdStr
        ),
        applicantCount,
        studentsAssigned: [],
      };
    });

    res.json(sanitizedDrives);
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get single drive details
 * @route   GET /api/drives/:id
 * @access  Private
 */
export const getDriveById = async (req, res, next) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      res.status(404);
      throw new Error('Placement drive not found');
    }

    const isAdmin = ['collegeAdmin', 'superAdmin'].includes(req.user.role);
    let driveQuery = PlacementDrive.findById(req.params.id);

    if (isAdmin) {
      driveQuery = driveQuery
        .populate('applications.studentId', 'name email profilePicture branch year')
        .populate('studentsAssigned', 'name email');
    }

    const drive = await driveQuery.lean();

    if (!drive) {
      res.status(404);
      throw new Error('Placement drive not found');
    }

    const userCollegeId = extractId(req.user.collegeId);
    const driveCollegeId = extractId(drive.collegeId);

    if (req.user.role !== 'superAdmin' && (!userCollegeId || driveCollegeId !== userCollegeId)) {
      res.status(403);
      throw new Error('Not authorized to access this placement drive');
    }

    const allApplications = Array.isArray(drive.applications) ? drive.applications : [];
    const applicantCount = allApplications.length;

    if (isAdmin) {
      return res.json({
        ...drive,
        applicantCount,
      });
    }

    const userIdStr = req.user._id.toString();
    return res.json({
      ...drive,
      applications: allApplications.filter(
        (app) => extractId(app.studentId) === userIdStr
      ),
      applicantCount,
      studentsAssigned: [],
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Update drive
 * @route   PUT /api/drives/:id
 * @access  Private/collegeAdmin, superAdmin
 */
export const updateDrive = async (req, res, next) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      res.status(404);
      throw new Error('Drive not found');
    }

    const drive = await PlacementDrive.findById(req.params.id);

    if (!drive) {
      res.status(404);
      throw new Error('Drive not found');
    }

    const userCollegeId = extractId(req.user.collegeId);
    const driveCollegeId = extractId(drive.collegeId);

    if (req.user.role !== 'superAdmin' && (!userCollegeId || driveCollegeId !== userCollegeId)) {
      res.status(403);
      throw new Error('Not authorized to update this drive');
    }

    const body = req.body || {};
    const updates = {};

    if (body.companyName !== undefined) {
      if (typeof body.companyName !== 'string' || !body.companyName.trim()) {
        res.status(400);
        throw new Error('Company name must be a non-empty string');
      }
      const trimmedCompanyName = body.companyName.trim();
      if (trimmedCompanyName.length > 200) {
        res.status(400);
        throw new Error('Company name cannot exceed 200 characters');
      }
      updates.companyName = trimmedCompanyName;
    }

    if (body.role !== undefined) {
      if (typeof body.role !== 'string' || !body.role.trim()) {
        res.status(400);
        throw new Error('Job role must be a non-empty string');
      }
      const trimmedRole = body.role.trim();
      if (trimmedRole.length > 200) {
        res.status(400);
        throw new Error('Job role cannot exceed 200 characters');
      }
      updates.role = trimmedRole;
    }

    if (body.description !== undefined) {
      if (typeof body.description !== 'string') {
        res.status(400);
        throw new Error('Description must be a string');
      }
      const trimmedDescription = body.description.trim();
      if (trimmedDescription.length > 5000) {
        res.status(400);
        throw new Error('Description cannot exceed 5000 characters');
      }
      updates.description = trimmedDescription;
    }

    if (body.deadline !== undefined) {
      const parsedDeadline = parseDateInput(body.deadline);
      if (!parsedDeadline) {
        res.status(400);
        throw new Error('Deadline must be a valid date');
      }
      updates.deadline = parsedDeadline;
    }

    if (body.eligibility !== undefined) {
      if (body.eligibility === null) {
        res.status(400);
        throw new Error('Eligibility must be a valid object');
      }
      const sanitizedEligibility = validateEligibility(body.eligibility);
      if (sanitizedEligibility) {
        if ('minCGPA' in sanitizedEligibility) {
          updates['eligibility.minCGPA'] = sanitizedEligibility.minCGPA;
        }
        if ('skills' in sanitizedEligibility) {
          updates['eligibility.skills'] = sanitizedEligibility.skills;
        }
        if ('branches' in sanitizedEligibility) {
          updates['eligibility.branches'] = sanitizedEligibility.branches;
        }
      }
    }

    if (Object.keys(updates).length === 0) {
      return res.json(drive);
    }

    const updatedDrive = await PlacementDrive.findByIdAndUpdate(
      req.params.id,
      { $set: updates },
      { new: true, runValidators: true }
    );

    res.json(updatedDrive);
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Delete drive
 * @route   DELETE /api/drives/:id
 * @access  Private/collegeAdmin, superAdmin
 */
export const deleteDrive = async (req, res, next) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      res.status(404);
      throw new Error('Drive not found');
    }

    const drive = await PlacementDrive.findById(req.params.id);

    if (!drive) {
      res.status(404);
      throw new Error('Drive not found');
    }

    const userCollegeId = extractId(req.user.collegeId);
    const driveCollegeId = extractId(drive.collegeId);

    if (req.user.role !== 'superAdmin' && (!userCollegeId || driveCollegeId !== userCollegeId)) {
      res.status(403);
      throw new Error('Not authorized to delete this drive');
    }

    await PlacementDrive.findByIdAndDelete(req.params.id);
    res.json({ message: 'Drive removed successfully' });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Student applies to drive
 * @route   POST /api/drives/:id/apply
 * @access  Private/student
 */
export const applyToDrive = async (req, res, next) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      res.status(404);
      throw new Error('Drive not found');
    }

    const drive = await PlacementDrive.findById(req.params.id)
      .select('collegeId deadline eligibility companyName role')
      .lean();

    if (!drive) {
      res.status(404);
      throw new Error('Drive not found');
    }

    const userCollegeId = extractId(req.user.collegeId);
    const driveCollegeId = extractId(drive.collegeId);

    if (!userCollegeId || driveCollegeId !== userCollegeId) {
      res.status(403);
      throw new Error('Not authorized to apply to this placement drive');
    }

    if (new Date() >= new Date(drive.deadline)) {
      res.status(400);
      throw new Error('Application deadline has passed');
    }

    const minCGPA = drive.eligibility?.minCGPA || 0;
    if (minCGPA > 0) {
      if (
        typeof req.user.cgpa !== 'number' ||
        !Number.isFinite(req.user.cgpa)
      ) {
        res.status(400);
        throw new Error(
          `Please update your CGPA in your profile. A minimum CGPA of ${minCGPA} is required for this drive.`
        );
      }
      if (req.user.cgpa < minCGPA) {
        res.status(400);
        throw new Error(
          `Minimum CGPA of ${minCGPA} is required for this drive`
        );
      }
    }

    const allowedBranches = Array.isArray(drive.eligibility?.branches)
      ? drive.eligibility.branches
          .filter((b) => typeof b === 'string' && b.trim())
          .map((b) => b.trim().toLowerCase())
      : [];
    if (
      allowedBranches.length > 0 &&
      typeof req.user.branch === 'string' &&
      req.user.branch.trim()
    ) {
      const studentBranch = req.user.branch.trim().toLowerCase();
      if (!allowedBranches.includes(studentBranch)) {
        res.status(400);
        throw new Error(
          `This drive is open only to eligible branches: ${drive.eligibility.branches.join(', ')}.`
        );
      }
    }

    const updatedDrive = await PlacementDrive.findOneAndUpdate(
      {
        _id: drive._id,
        collegeId: userCollegeId,
        deadline: { $gt: new Date() },
        'applications.studentId': { $ne: req.user._id },
      },
      {
        $push: {
          applications: {
            studentId: req.user._id,
            status: 'applied',
            appliedAt: new Date(),
          },
        },
      },
      { new: true }
    );

    if (!updatedDrive) {
      const latestDrive = await PlacementDrive.findById(drive._id)
        .select('deadline')
        .lean();

      if (!latestDrive) {
        res.status(404);
        throw new Error('Drive not found');
      }

      if (new Date() >= new Date(latestDrive.deadline)) {
        res.status(400);
        throw new Error('Application deadline has passed');
      }

      res.status(400);
      throw new Error('You have already applied to this drive');
    }

    ActivityLog.create({
      user: req.user._id,
      action: 'application',
      details: {
        driveId: drive._id,
        companyName: drive.companyName,
        role: drive.role,
      },
      collegeId: userCollegeId,
    }).catch((logErr) => {
      console.error('Failed to record drive application activity:', logErr.message);
    });

    res.json({ message: 'Application submitted successfully' });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Admin updates student status
 * @route   PUT /api/drives/:id/status
 * @access  Private/collegeAdmin, superAdmin
 */
export const updateStudentStatus = async (req, res, next) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      res.status(404);
      throw new Error('Drive not found');
    }

    const { studentId, status } = req.body || {};

    if (!isValidObjectId(studentId)) {
      res.status(400);
      throw new Error('Valid studentId is required');
    }

    if (typeof status !== 'string' || !VALID_APPLICATION_STATUSES.includes(status)) {
      res.status(400);
      throw new Error(
        `Status must be one of: ${VALID_APPLICATION_STATUSES.join(', ')}`
      );
    }

    const drive = await PlacementDrive.findById(req.params.id);

    if (!drive) {
      res.status(404);
      throw new Error('Drive not found');
    }

    const userCollegeId = extractId(req.user.collegeId);
    const driveCollegeId = extractId(drive.collegeId);

    if (req.user.role !== 'superAdmin' && (!userCollegeId || driveCollegeId !== userCollegeId)) {
      res.status(403);
      throw new Error('Not authorized to update applications for this drive');
    }

    const studentIdStr = studentId.toString();
    const application = drive.applications.find(
      (app) => extractId(app.studentId) === studentIdStr
    );

    if (!application) {
      res.status(404);
      throw new Error('Application not found');
    }

    application.status = status;
    await drive.save();

    await createNotify({
      recipient: studentIdStr,
      sender: req.user._id,
      type: 'drive_update',
      message: `Your status for ${drive.companyName} drive has been updated to ${status}.`,
      link: '/opportunity-hub',
    });

    res.json({ message: `Status updated to ${status}` });
  } catch (error) {
    next(error);
  }
};
