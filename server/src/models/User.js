import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Please add a name'],
    },
    email: {
      type: String,
      required: [true, 'Please add an email'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [
        /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/,
        'Please add a valid email',
      ],
    },
    password: {
      type: String,
      required: [true, 'Please add a password'],
      minlength: 6,
      select: false,
    },
    role: {
      type: String,
      enum: ['student', 'alumni', 'collegeAdmin', 'superAdmin'],
      default: 'student',
    },
    // Multi-tenant: which college this user belongs to
    collegeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'College',
      default: null,
    },
    // Professional Identity & Sharing
    username: {
      type: String,
      unique: true,
      lowercase: true,
      sparse: true, // Allow existing users to not have one initially
    },
    isPublic: {
      type: Boolean,
      default: true,
    },
    // Gamification & Engagement
    contributionScore: {
      type: Number,
      default: 0,
    },
    badges: {
      type: [String],
      default: [],
    },
    // Institutional Verification
    verificationStatus: {
      type: String,
      enum: ['none', 'pending', 'verified', 'rejected'],
      default: 'none',
    },
    verificationDetails: {
      college: String,
      graduationYear: Number,
      adminNote: { type: String, default: '' },
    },
    // Subscription & Plan Targeting (Mandatory for Students)
    planName: {
      type: String,
      enum: ['Free', 'Monthly', 'Yearly', 'none'],
      default: 'none',
    },
    planStatus: {
      type: String,
      enum: ['active', 'expired', 'none'],
      default: 'none',
    },
    expiryDate: {
      type: Date,
      default: null,
    },
    paymentStatus: {
      type: String,
      enum: ['paid', 'pending', 'none'],
      default: 'none',
    },
    // AI Usage Control
    tokens: {
      type: Number,
      default: 50,
    },
    tokensConsumed: {
      type: Number,
      default: 0,
    },
    aiCallsToday: {
      type: Number,
      default: 0,
    },
    lastUsedAI: {
      type: Date,
      default: null,
    },
    // Common profile fields
    bio: { type: String, default: '' },
    skills: { type: [String], default: [] },
    profilePicture: { type: String, default: '' },
    resume: { type: String, default: '' },
    // For users whose college is not in the list
    pendingCollege: { type: String, default: '' },
    // Alumni approval by collegeAdmin (Legacy - transitioning to verificationStatus)
    isApproved: { type: Boolean, default: true },
    // Moderation
    isBlocked: { type: Boolean, default: false },
    // Experience + Projects (rich arrays)
    experience: [
      {
        role: String,
        company: String,
        duration: String,
        description: String,
      },
    ],
    projects: [
      {
        title: String,
        techStack: [String],
        description: String,
      },
    ],
    // Social Links
    socialLinks: [
      {
        platform: { type: String, required: true },
        url:      { type: String, default: '' },
      },
    ],
    // Student-specific fields
    branch: { type: String, default: '' },
    year: { type: Number },
    cgpa: { type: Number, min: 0, max: 10 },
    careerGoal: { type: String, default: '' },
    // Alumni / shared fields
    company: { type: String, default: '' },
    currentRole: { type: String, default: '' },
    college: { type: String, default: '' },
    batch: { type: Number },
    // Presence
    isOnline: { type: Boolean, default: false },
    lastSeen: { type: Date, default: Date.now },
    // Reset Password & Session Invalidation
    resetPasswordToken: { type: String, select: false },
    resetPasswordExpire: { type: Date, select: false },
    passwordChangedAt: { type: Date },
    // Account Lockout / Brute-Force Protection
    failedLoginAttempts: { type: Number, default: 0, select: false },
    lockUntil: { type: Date, default: null, select: false },

    // --- ALUMNI ENHANCEMENTS ---
    impactStats: {
      studentsHelped: { type: Number, default: 0 },
      referralsGiven: { type: Number, default: 0 },
      successfulPlacements: { type: Number, default: 0 },
    },
    isPaidMentor: { type: Boolean, default: false },
    pricePerSession: { type: Number, default: 0 },
    ratings: [
      {
        studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        rating: { type: Number, min: 1, max: 5 },
        feedback: String,
        createdAt: { type: Date, default: Date.now }
      }
    ],
    testimonials: [
      {
        studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        text: String,
        createdAt: { type: Date, default: Date.now }
      }
    ],
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        delete ret.password;
        delete ret.resetPasswordToken;
        delete ret.resetPasswordExpire;
        delete ret.failedLoginAttempts;
        delete ret.lockUntil;
        return ret;
      },
    },
    toObject: {
      transform(_doc, ret) {
        delete ret.password;
        delete ret.resetPasswordToken;
        delete ret.resetPasswordExpire;
        delete ret.failedLoginAttempts;
        delete ret.lockUntil;
        return ret;
      },
    },
  }
);

userSchema.index({ collegeId: 1, role: 1, contributionScore: -1 });
userSchema.index({ collegeId: 1, verificationStatus: 1 });
userSchema.index({ role: 1, createdAt: -1 });
userSchema.index({ collegeId: 1, isBlocked: 1 });

// Hash password before save
userSchema.pre('save', async function (next) {
  if (!this.isModified('password')) return next();
  const salt = await bcrypt.genSalt(12);
  this.password = await bcrypt.hash(this.password, salt);
  if (!this.isNew) {
    this.passwordChangedAt = new Date();
  }
  next();
});

userSchema.methods.matchPassword = async function (enteredPassword) {
  return await bcrypt.compare(enteredPassword, this.password);
};

// Generate and hash password reset token
userSchema.methods.getResetPasswordToken = function () {
  // Generate 256-bit cryptographically secure token
  const resetToken = crypto.randomBytes(32).toString('hex');

  // Hash token and set to resetPasswordToken field
  this.resetPasswordToken = crypto
    .createHash('sha256')
    .update(resetToken)
    .digest('hex');

  // Set expire (15 minutes)
  this.resetPasswordExpire = Date.now() + 15 * 60 * 1000;

  return resetToken;
};

const User = mongoose.model('User', userSchema);
export default User;
