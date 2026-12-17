import '../src/config/env.js';
import mongoose from 'mongoose';
import User from '../src/models/User.js';

const migrate = async () => {
  const mongoUri = process.env.MONGO_URI;
  if (!mongoUri) {
    console.error('❌ MONGO_URI is not configured in the environment.');
    process.exit(1);
  }

  try {
    await mongoose.connect(mongoUri);
    console.log('✅ Connected to MongoDB for migration...');

    const users = await User.find({});
    let updatedCount = 0;

    for (const user of users) {
      const updates = {};

      // If student, preserve legacy plan if it exists
      if (user.role === 'student') {
        const legacyPlan = user.get('plan') || user.planName || 'Free';
        updates.planName = legacyPlan;
        updates.planStatus =
          legacyPlan === 'Free' || legacyPlan === 'none' ? 'none' : 'active';
        updates.paymentStatus =
          legacyPlan === 'Free' || legacyPlan === 'none' ? 'none' : 'paid';

        if (!user.expiryDate && updates.planStatus === 'active') {
          const expiry = new Date();
          expiry.setMonth(expiry.getMonth() + 1);
          updates.expiryDate = expiry;
        }
      } else {
        // Non-students strictly use 'none'
        updates.planName = 'none';
        updates.planStatus = 'none';
        updates.paymentStatus = 'none';
        updates.expiryDate = null;
      }

      await User.findByIdAndUpdate(user._id, {
        $set: updates,
        $unset: { plan: '' },
      });
      updatedCount += 1;
    }

    console.log(`✅ Successfully migrated ${updatedCount} users.`);
  } catch (error) {
    console.error('❌ Migration failed:', error.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
};

migrate();
