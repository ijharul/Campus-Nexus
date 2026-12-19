import nodemailer from 'nodemailer';
import { escapeHtml, isSafeHttpUrl } from './security.js';

let cachedTransporter = null;
let cachedCredentialsKey = null;

export const isEmailConfigured = () =>
  Boolean(process.env.GMAIL_USER?.trim() && process.env.GMAIL_APP_PASSWORD?.trim());

/**
 * Lazily initializes and caches the SMTP transporter so env vars are always read
 * after dotenv bootstrap (avoiding ESM import hoisting issues).
 */
const getTransporter = () => {
  const user = process.env.GMAIL_USER?.trim();
  const pass = process.env.GMAIL_APP_PASSWORD?.trim();

  if (!user || !pass) {
    console.warn(
      '⚠️ Email service inactive: GMAIL_USER or GMAIL_APP_PASSWORD is missing.'
    );
    return null;
  }

  const credentialsKey = `${user}:${pass}`;
  if (!cachedTransporter || cachedCredentialsKey !== credentialsKey) {
    cachedTransporter = nodemailer.createTransport({
      service: 'gmail',
      auth: { user, pass },
      connectionTimeout: 10000,
      greetingTimeout: 10000,
      socketTimeout: 15000,
    });
    cachedCredentialsKey = credentialsKey;
  }

  return cachedTransporter;
};

export const getFrontendBaseUrl = () =>
  (
    process.env.FRONTEND_URL?.trim() ||
    (process.env.NODE_ENV === 'production'
      ? 'https://campus-nexus-ten.vercel.app'
      : 'http://localhost:3000')
  ).replace(/\/+$/, '');

/**
 * @desc    Notify Super Admin of new college onboarding request
 * @param   {Object} data - { collegeName, requesterEmail }
 */
export const sendCollegeRequestAlert = async ({ collegeName, requesterEmail }) => {
  const transporter = getTransporter();
  if (!transporter) return false;

  const safeCollegeName = escapeHtml(collegeName);
  const safeRequesterEmail = escapeHtml(requesterEmail);
  const reviewUrl = escapeHtml(`${getFrontendBaseUrl()}/admin/super/requests`);

  const gmailUser = process.env.GMAIL_USER?.trim();
  const superAdminEmail = process.env.SUPER_ADMIN_EMAIL?.trim();

  const mailOptions = {
    from: `"Campus Nexus" <${gmailUser}>`,
    to: superAdminEmail || gmailUser,
    subject: '🚨 Action Required: New Institute Onboarding Request',
    html: `
      <div style="font-family: sans-serif; max-width: 600px; margin: auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 12px;">
        <h2 style="color: #0ea5e9;">Institute Onboarding Request</h2>
        <p>A new user has requested to onboard an institute that is not currently in the database.</p>
        <hr style="border: 0; border-top: 1px solid #e2e8f0; margin: 20px 0;">
        <p><strong>Institute:</strong> ${safeCollegeName}</p>
        <p><strong>Requester:</strong> ${safeRequesterEmail}</p>
        <div style="margin-top: 30px;">
          <a href="${reviewUrl}" style="background: #0ea5e9; color: white; padding: 12px 24px; text-decoration: none; border-radius: 8px; font-weight: bold;">Review Request</a>
        </div>
      </div>
    `,
  };

  try {
    await transporter.sendMail(mailOptions);
    return true;
  } catch (err) {
    console.error('❌ Email Alert Error:', err.message);
    return false;
  }
};

/**
 * @desc    Notify User when their college is approved
 */
export const sendApprovalNotification = async ({ userEmail, collegeName }) => {
  const transporter = getTransporter();
  if (!transporter) return false;

  const safeCollegeName = escapeHtml(collegeName);
  const loginUrl = escapeHtml(`${getFrontendBaseUrl()}/login`);

  const gmailUser = process.env.GMAIL_USER?.trim();

  const mailOptions = {
    from: `"Campus Nexus" <${gmailUser}>`,
    to: typeof userEmail === 'string' ? userEmail.trim() : userEmail,
    subject: '🎉 Your Institute has been Onboarded!',
    html: `
      <div style="font-family: sans-serif; max-width: 600px; margin: auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 12px;">
        <h2 style="color: #10b981;">Onboarding Confirmed</h2>
        <p>Excellent news! Your request to add <strong>${safeCollegeName}</strong> to the platform has been approved.</p>
        <p>Your profile has been automatically updated to reflect your institute membership.</p>
        <div style="margin-top: 30px;">
          <a href="${loginUrl}" style="background: #10b981; color: white; padding: 12px 24px; text-decoration: none; border-radius: 8px; font-weight: bold;">Sign In to Campus Nexus</a>
        </div>
      </div>
    `,
  };

  try {
    await transporter.sendMail(mailOptions);
    return true;
  } catch (err) {
    console.error('❌ Email Notification Error:', err.message);
    return false;
  }
};

/**
 * @desc    Send password reset email
 */
export const sendPasswordResetEmail = async ({ userEmail, resetUrl }) => {
  if (!isSafeHttpUrl(resetUrl)) {
    throw new Error('Invalid password reset URL');
  }

  const transporter = getTransporter();
  if (!transporter) return false;

  const safeResetUrl = escapeHtml(resetUrl);

  const gmailUser = process.env.GMAIL_USER?.trim();

  const mailOptions = {
    from: `"Campus Nexus Support" <${gmailUser}>`,
    to: typeof userEmail === 'string' ? userEmail.trim() : userEmail,
    subject: '🔐 Password Reset Request',
    html: `
      <div style="font-family: sans-serif; max-width: 600px; margin: auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 12px;">
        <h2 style="color: #0ea5e9;">Password Reset Request</h2>
        <p>You are receiving this email because you (or someone else) have requested a password reset for your account.</p>
        <p>Please click on the button below to complete the process:</p>
        <div style="margin-top: 30px; text-align: center;">
          <a href="${safeResetUrl}" style="background: #0ea5e9; color: white; padding: 12px 24px; text-decoration: none; border-radius: 8px; font-weight: bold; display: inline-block;">Reset Password</a>
        </div>
        <p style="margin-top: 30px; font-size: 12px; color: #64748b;">If you did not request this, please ignore this email and your password will remain unchanged.</p>
        <hr style="border: 0; border-top: 1px solid #e2e8f0; margin: 20px 0;">
        <p style="font-size: 10px; color: #94a3b8;">This link will expire in 15 minutes.</p>
      </div>
    `,
  };

  try {
    await transporter.sendMail(mailOptions);
    return true;
  } catch (err) {
    console.error('❌ Reset Email Error:', err.message);
    throw new Error('Email could not be sent');
  }
};
