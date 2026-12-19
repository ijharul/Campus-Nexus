import ActivityLog from '../models/ActivityLog.js';

/**
 * @desc    Get the logged-in user's weekly activity breakdown (UTC-consistent)
 * @route   GET /api/activity/weekly
 * @access  Private
 */
export const getWeeklyActivity = async (req, res, next) => {
  try {
    const userId = req.user._id;

    // Build exact 7-day UTC window (UTC midnight 6 days ago through today)
    const now = new Date();
    const todayUtcStart = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())
    );
    const sevenDaysAgoUtc = new Date(todayUtcStart);
    sevenDaysAgoUtc.setUTCDate(sevenDaysAgoUtc.getUTCDate() - 6);

    const logs = await ActivityLog.find({
      user: userId,
      createdAt: { $gte: sevenDaysAgoUtc },
    })
      .select('action createdAt')
      .lean();

    // Pre-build 7 UTC day buckets with consistent UTC keys and UTC weekday labels
    const dayBuckets = new Map();
    const dailyBreakdown = [];

    for (let i = 6; i >= 0; i--) {
      const day = new Date(todayUtcStart);
      day.setUTCDate(day.getUTCDate() - i);
      const dayStr = day.toISOString().slice(0, 10);

      const bucket = {
        date: dayStr,
        label: day.toLocaleDateString('en-US', {
          weekday: 'short',
          timeZone: 'UTC',
        }),
        chats: 0,
        applications: 0,
        mentorships: 0,
        total: 0,
      };
      dayBuckets.set(dayStr, bucket);
      dailyBreakdown.push(bucket);
    }

    const summary = { chats: 0, applications: 0, mentorships: 0 };

    for (const log of logs) {
      const logDay = new Date(log.createdAt).toISOString().slice(0, 10);
      const bucket = dayBuckets.get(logDay);
      if (!bucket) continue;

      if (log.action === 'chat_message') {
        summary.chats += 1;
        bucket.chats += 1;
        bucket.total += 1;
      } else if (
        log.action === 'referral_request' ||
        log.action === 'referral_update' ||
        log.action === 'application'
      ) {
        summary.applications += 1;
        bucket.applications += 1;
        bucket.total += 1;
      } else if (
        log.action === 'mentorship_request' ||
        log.action === 'mentorship_update'
      ) {
        summary.mentorships += 1;
        bucket.mentorships += 1;
        bucket.total += 1;
      }
    }

    res.json({
      ...summary,
      summary,
      dailyBreakdown,
    });
  } catch (error) {
    next(error);
  }
};
