import '../config/env.js';
import mongoose from 'mongoose';
import connectDB from '../config/db.js';
import User from '../models/User.js';
import PlacementDrive from '../models/PlacementDrive.js';
import Payment from '../models/Payment.js';
import College from '../models/College.js';
import Message from '../models/Message.js';
import Notification from '../models/Notification.js';
import Notice from '../models/Notice.js';
import ActivityLog from '../models/ActivityLog.js';
import Campaign from '../models/Campaign.js';
import Report from '../models/Report.js';
import Referral from '../models/Referral.js';
import Mentorship from '../models/Mentorship.js';
import Donation from '../models/Donation.js';
import Goal from '../models/Goal.js';
import ChatRequest from '../models/ChatRequest.js';
import CollegeRequest from '../models/CollegeRequest.js';

if (
  process.env.NODE_ENV === 'production' &&
  process.env.ALLOW_DESTRUCTIVE_SCRIPTS !== 'true'
) {
  console.error(
    '❌ Refusing to run destructive database reset in production. Set ALLOW_DESTRUCTIVE_SCRIPTS=true to explicitly override.'
  );
  process.exit(1);
}

const resetDB = async () => {
  try {
    await connectDB();

    console.log('⚠️  WARNING: Clearing all 16 collections from the database...');

    await Promise.all([
      User.deleteMany({}),
      PlacementDrive.deleteMany({}),
      Payment.deleteMany({}),
      College.deleteMany({}),
      Message.deleteMany({}),
      Notification.deleteMany({}),
      Notice.deleteMany({}),
      ActivityLog.deleteMany({}),
      Campaign.deleteMany({}),
      Report.deleteMany({}),
      Referral.deleteMany({}),
      Mentorship.deleteMany({}),
      Donation.deleteMany({}),
      Goal.deleteMany({}),
      ChatRequest.deleteMany({}),
      CollegeRequest.deleteMany({}),
    ]);

    console.log('✅ Database cleared successfully.');
  } catch (error) {
    console.error('❌ Error resetting database:', error.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
};

resetDB();
