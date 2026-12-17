import Razorpay from 'razorpay';
import crypto from 'crypto';
import User from '../models/User.js';
import Payment from '../models/Payment.js';

const SUBSCRIPTION_PLANS = Object.freeze({
  Monthly: Object.freeze({ amount: 199, tokens: 300 }),
  Yearly: Object.freeze({ amount: 1499, tokens: 1500 }),
});

const getRazorpayConfig = () => {
  const keyId = process.env.RAZORPAY_KEY_ID?.trim();
  const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim();

  if (!keyId || !keySecret) {
    const err = new Error('Payment gateway is not configured.');
    err.statusCode = 503;
    throw err;
  }

  return { keyId, keySecret };
};

const getRazorpaySecret = () => {
  const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim();
  if (!keySecret) {
    const err = new Error('Payment gateway is not configured.');
    err.statusCode = 503;
    throw err;
  }
  return keySecret;
};

const getRazorpayClient = () => {
  const { keyId, keySecret } = getRazorpayConfig();
  return new Razorpay({
    key_id: keyId,
    key_secret: keySecret,
  });
};

const verifyRazorpaySignature = (orderId, paymentId, signature, secret) => {
  if (typeof signature !== 'string') {
    return false;
  }

  const expectedHex = crypto
    .createHmac('sha256', secret)
    .update(`${orderId}|${paymentId}`)
    .digest('hex');

  if (
    !/^[0-9a-fA-F]+$/.test(signature) ||
    signature.length !== expectedHex.length
  ) {
    return false;
  }

  const expectedBuf = Buffer.from(expectedHex, 'hex');
  const sigBuf = Buffer.from(signature, 'hex');
  return (
    expectedBuf.length === sigBuf.length &&
    crypto.timingSafeEqual(expectedBuf, sigBuf)
  );
};

/**
 * @desc    Create a subscription payment order (Student only)
 * @route   POST /api/payment/create-order
 * @access  Private/student
 */
export const createOrder = async (req, res, next) => {
  try {
    if (req.user.role !== 'student') {
      res.status(403);
      throw new Error('Only students are eligible to purchase subscription plans.');
    }

    const { planId } = req.body || {};
    if (
      typeof planId !== 'string' ||
      !Object.prototype.hasOwnProperty.call(SUBSCRIPTION_PLANS, planId)
    ) {
      res.status(400);
      throw new Error('Invalid subscription plan selected.');
    }

    const plan = SUBSCRIPTION_PLANS[planId];
    const amountInPaise = plan.amount * 100;
    const instance = getRazorpayClient();

    const order = await instance.orders.create({
      amount: amountInPaise,
      currency: 'INR',
      receipt: `rcpt_${req.user._id.toString().slice(-8)}_${Date.now()}`,
    });

    if (!order || !order.id) {
      res.status(502);
      throw new Error('Failed to create payment order.');
    }

    await Payment.create({
      userId: req.user._id,
      collegeId: req.user.collegeId || null,
      purpose: 'subscription',
      planId,
      amount: plan.amount,
      amountInPaise,
      currency: 'INR',
      razorpayOrderId: order.id,
      status: 'created',
    });

    res.json(order);
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Verify Razorpay subscription payment and activate plan (Student only)
 * @route   POST /api/payment/verify
 * @access  Private/student
 */
export const verifyPayment = async (req, res, next) => {
  try {
    if (req.user.role !== 'student') {
      res.status(403);
      throw new Error('Only students are eligible to verify subscription plans.');
    }

    const orderId =
      typeof req.body?.razorpay_order_id === 'string'
        ? req.body.razorpay_order_id.trim()
        : '';
    const paymentId =
      typeof req.body?.razorpay_payment_id === 'string'
        ? req.body.razorpay_payment_id.trim()
        : '';
    const signature =
      typeof req.body?.razorpay_signature === 'string'
        ? req.body.razorpay_signature.trim()
        : '';

    if (!orderId || !paymentId || !signature) {
      res.status(400);
      throw new Error('Missing required Razorpay payment verification details.');
    }

    const keySecret = getRazorpaySecret();
    if (!verifyRazorpaySignature(orderId, paymentId, signature, keySecret)) {
      res.status(400);
      throw new Error('Invalid payment signature.');
    }

    const payment = await Payment.findOneAndUpdate(
      {
        razorpayOrderId: orderId,
        userId: req.user._id,
        purpose: 'subscription',
        status: 'created',
      },
      {
        $set: {
          status: 'paid',
          razorpayPaymentId: paymentId,
        },
      },
      { new: true }
    );

    if (!payment) {
      const existingPayment = await Payment.findOne({
        razorpayOrderId: orderId,
        userId: req.user._id,
        purpose: 'subscription',
      }).lean();

      if (existingPayment && existingPayment.status === 'paid') {
        res.status(409);
        throw new Error('Payment already verified');
      }

      res.status(404);
      throw new Error('Payment order not found');
    }

    if (
      !payment.planId ||
      !Object.prototype.hasOwnProperty.call(SUBSCRIPTION_PLANS, payment.planId)
    ) {
      res.status(400);
      throw new Error('Invalid subscription plan on payment order.');
    }

    const tokensToAdd = SUBSCRIPTION_PLANS[payment.planId].tokens;
    const currentUser = await User.findById(req.user._id)
      .select('expiryDate')
      .lean();

    if (!currentUser) {
      res.status(404);
      throw new Error('User not found');
    }

    const now = new Date();
    const base =
      currentUser.expiryDate && new Date(currentUser.expiryDate) > now
        ? new Date(currentUser.expiryDate)
        : now;
    const expiry = new Date(base);

    if (payment.planId === 'Monthly') {
      expiry.setMonth(expiry.getMonth() + 1);
    } else if (payment.planId === 'Yearly') {
      expiry.setFullYear(expiry.getFullYear() + 1);
    }

    const updatedUser = await User.findByIdAndUpdate(
      req.user._id,
      {
        $inc: { tokens: tokensToAdd },
        $set: {
          planName: payment.planId,
          planStatus: 'active',
          paymentStatus: 'paid',
          expiryDate: expiry,
        },
      },
      { new: true }
    ).select('planName tokens expiryDate planStatus');

    if (!updatedUser) {
      res.status(404);
      throw new Error('User not found');
    }

    res.json({
      success: true,
      message: 'Plan activated successfully.',
      planName: updatedUser.planName,
      tokens: updatedUser.tokens,
      expiryDate: updatedUser.expiryDate,
      planStatus: updatedUser.planStatus,
    });
  } catch (error) {
    next(error);
  }
};
