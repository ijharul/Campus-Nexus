import User from '../models/User.js';
import College from '../models/College.js';
import Donation from '../models/Donation.js';
import Payment from '../models/Payment.js';

/**
 * @desc    Platform analytics for superAdmin (100% real aggregated ledger & user metrics)
 * @route   GET /api/analytics
 * @access  Private/superAdmin
 */
export const getPlatformAnalytics = async (req, res, next) => {
  try {
    const now = new Date();
    const startOfWeek = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const startOfMonth = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)
    );
    const startOfYear = new Date(Date.UTC(now.getUTCFullYear(), 0, 1));
    const sixMonthsAgoStart = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 5, 1)
    );

    const [
      totalColleges,
      userFacetResult,
      paymentFacetResult,
      donationFacetResult,
    ] = await Promise.all([
      College.countDocuments(),
      User.aggregate([
        { $match: { role: { $ne: 'superAdmin' } } },
        {
          $facet: {
            summary: [
              {
                $group: {
                  _id: null,
                  total: { $sum: 1 },
                  weekly: {
                    $sum: {
                      $cond: [{ $gte: ['$createdAt', startOfWeek] }, 1, 0],
                    },
                  },
                  monthly: {
                    $sum: {
                      $cond: [{ $gte: ['$createdAt', startOfMonth] }, 1, 0],
                    },
                  },
                  pendingCollegeUsers: {
                    $sum: {
                      $cond: [
                        { $ne: [{ $ifNull: ['$pendingCollege', ''] }, ''] },
                        1,
                        0,
                      ],
                    },
                  },
                  totalTokensRemaining: {
                    $sum: {
                      $convert: {
                        input: '$tokens',
                        to: 'double',
                        onError: 0,
                        onNull: 0,
                      },
                    },
                  },
                  // Prefer tracked tokensConsumed when > 0; fall back to plan allocation minus remaining tokens
                  // Plan allocations: Free: 50, Monthly: 350, Yearly: 1550 (default/none: 50)
                  totalTokensConsumed: {
                    $sum: {
                      $cond: [
                        {
                          $gt: [
                            {
                              $convert: {
                                input: '$tokensConsumed',
                                to: 'double',
                                onError: 0,
                                onNull: 0,
                              },
                            },
                            0,
                          ],
                        },
                        {
                          $convert: {
                            input: '$tokensConsumed',
                            to: 'double',
                            onError: 0,
                            onNull: 0,
                          },
                        },
                        {
                          $max: [
                            0,
                            {
                              $subtract: [
                                {
                                  $switch: {
                                    branches: [
                                      {
                                        case: { $eq: ['$planName', 'Monthly'] },
                                        then: 350,
                                      },
                                      {
                                        case: { $eq: ['$planName', 'Yearly'] },
                                        then: 1550,
                                      },
                                      {
                                        case: { $eq: ['$planName', 'Free'] },
                                        then: 50,
                                      },
                                    ],
                                    default: 50,
                                  },
                                },
                                {
                                  $convert: {
                                    input: '$tokens',
                                    to: 'double',
                                    onError: 0,
                                    onNull: 0,
                                  },
                                },
                              ],
                            },
                          ],
                        },
                      ],
                    },
                  },
                },
              },
            ],
            roleCounts: [{ $group: { _id: '$role', count: { $sum: 1 } } }],
            planCounts: [{ $group: { _id: '$planName', count: { $sum: 1 } } }],
          },
        },
      ]),
      Payment.aggregate([
        { $match: { purpose: 'subscription', status: 'paid' } },
        {
          $facet: {
            totals: [
              {
                $group: {
                  _id: null,
                  weekly: {
                    $sum: {
                      $cond: [
                        { $gte: ['$createdAt', startOfWeek] },
                        '$amount',
                        0,
                      ],
                    },
                  },
                  monthly: {
                    $sum: {
                      $cond: [
                        { $gte: ['$createdAt', startOfMonth] },
                        '$amount',
                        0,
                      ],
                    },
                  },
                  yearly: {
                    $sum: {
                      $cond: [
                        { $gte: ['$createdAt', startOfYear] },
                        '$amount',
                        0,
                      ],
                    },
                  },
                  allTime: { $sum: '$amount' },
                },
              },
            ],
            byMonth: [
              { $match: { createdAt: { $gte: sixMonthsAgoStart } } },
              {
                $group: {
                  _id: {
                    year: { $year: { date: '$createdAt', timezone: 'UTC' } },
                    month: { $month: { date: '$createdAt', timezone: 'UTC' } },
                  },
                  total: { $sum: '$amount' },
                },
              },
            ],
          },
        },
      ]),
      Donation.aggregate([
        {
          $facet: {
            summary: [{ $group: { _id: null, total: { $sum: '$amount' } } }],
            perCollege: [
              { $group: { _id: '$collegeId', total: { $sum: '$amount' } } },
              {
                $lookup: {
                  from: 'colleges',
                  localField: '_id',
                  foreignField: '_id',
                  as: 'college',
                },
              },
              {
                $unwind: {
                  path: '$college',
                  preserveNullAndEmptyArrays: true,
                },
              },
              {
                $project: {
                  _id: 1,
                  name: {
                    $ifNull: [
                      '$college.name',
                      'Deleted / Unassigned Institution',
                    ],
                  },
                  total: 1,
                },
              },
              { $sort: { total: -1 } },
            ],
            byMonth: [
              { $match: { createdAt: { $gte: sixMonthsAgoStart } } },
              {
                $group: {
                  _id: {
                    year: { $year: { date: '$createdAt', timezone: 'UTC' } },
                    month: { $month: { date: '$createdAt', timezone: 'UTC' } },
                  },
                  total: { $sum: '$amount' },
                },
              },
            ],
          },
        },
      ]),
    ]);

    const userFacet = userFacetResult[0] || {};
    const userSummary = userFacet.summary?.[0] || {};
    const roleMap = new Map(
      (userFacet.roleCounts || []).map((r) => [r._id, r.count || 0])
    );
    const planMap = new Map(
      (userFacet.planCounts || []).map((p) => [p._id, p.count || 0])
    );

    const paymentFacet = paymentFacetResult[0] || {};
    const paymentTotals = paymentFacet.totals?.[0] || {};
    const subByMonthMap = new Map(
      (paymentFacet.byMonth || []).map((row) => [
        `${row._id.year}-${row._id.month}`,
        row.total || 0,
      ])
    );

    const donationFacet = donationFacetResult[0] || {};
    const donationByMonthMap = new Map(
      (donationFacet.byMonth || []).map((row) => [
        `${row._id.year}-${row._id.month}`,
        row.total || 0,
      ])
    );

    // Build exact 6-month historical revenue series (UTC calendar months)
    const monthlyRevenueSeries = [];
    for (let i = 5; i >= 0; i--) {
      const bucketDate = new Date(
        Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1)
      );
      const key = `${bucketDate.getUTCFullYear()}-${bucketDate.getUTCMonth() + 1}`;
      const subscriptions = subByMonthMap.get(key) || 0;
      const donations = donationByMonthMap.get(key) || 0;

      monthlyRevenueSeries.push({
        month: bucketDate.toLocaleDateString('en-US', {
          month: 'short',
          timeZone: 'UTC',
        }),
        subscriptions,
        donations,
        total: subscriptions + donations,
      });
    }

    res.json({
      users: {
        total: userSummary.total || 0,
        weekly: userSummary.weekly || 0,
        monthly: userSummary.monthly || 0,
        roleBreakdown: {
          students: roleMap.get('student') || 0,
          alumni: roleMap.get('alumni') || 0,
          admins: roleMap.get('collegeAdmin') || 0,
        },
        planBreakdown: {
          none: planMap.get('none') || 0,
          free: planMap.get('Free') || 0,
          monthly: planMap.get('Monthly') || 0,
          yearly: planMap.get('Yearly') || 0,
        },
        pendingCollegeUsers: userSummary.pendingCollegeUsers || 0,
      },
      colleges: {
        total: totalColleges,
      },
      revenue: {
        weekly: paymentTotals.weekly || 0,
        monthly: paymentTotals.monthly || 0,
        yearly: paymentTotals.yearly || 0,
        allTime: paymentTotals.allTime || 0,
        monthlyRevenueSeries,
      },
      monthlyRevenueSeries,
      donations: {
        total: donationFacet.summary?.[0]?.total || 0,
        perCollege: donationFacet.perCollege || [],
      },
      ai: {
        totalTokensConsumed: userSummary.totalTokensConsumed || 0,
        totalTokensRemaining: userSummary.totalTokensRemaining || 0,
      },
    });
  } catch (error) {
    next(error);
  }
};
