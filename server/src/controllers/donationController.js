import mongoose from 'mongoose';
import Razorpay from 'razorpay';
import crypto from 'crypto';
import Donation from '../models/Donation.js';
import Campaign from '../models/Campaign.js';
import Payment from '../models/Payment.js';
import College from '../models/College.js';
import { createNotify } from '../utils/notification.js';

const MAX_DONATION_AMOUNT = 10000000;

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
 * @desc    Create Razorpay Order for Donation
 * @route   POST /api/donations/create-order
 * @access  Private
 */
export const createDonationOrder = async (req, res, next) => {
  try {
    if (!req.user.collegeId) {
      res.status(400);
      throw new Error('You must belong to a college to make a donation.');
    }

    const rawAmount = req.body?.amount;
    const isValidAmountInput =
      typeof rawAmount === 'number' ||
      (typeof rawAmount === 'string' && rawAmount.trim() !== '');
    const numericAmount = isValidAmountInput ? Number(rawAmount) : Number.NaN;

    if (
      !Number.isFinite(numericAmount) ||
      numericAmount < 1 ||
      numericAmount > MAX_DONATION_AMOUNT
    ) {
      res.status(400);
      throw new Error('Invalid donation amount.');
    }

    const roundedAmount = Math.round(numericAmount);
    const amountInPaise = roundedAmount * 100;

    let campaign = null;
    const rawCampaignId = req.body?.campaignId;
    const hasCampaignId =
      rawCampaignId !== undefined &&
      rawCampaignId !== null &&
      String(rawCampaignId).trim() !== '';

    if (hasCampaignId) {
      const campaignId =
        typeof rawCampaignId === 'string' ? rawCampaignId.trim() : '';
      if (!campaignId || !mongoose.Types.ObjectId.isValid(campaignId)) {
        res.status(404);
        throw new Error('Active campaign not found for your college.');
      }

      campaign = await Campaign.findOne({
        _id: campaignId,
        collegeId: req.user.collegeId,
        isActive: true,
      }).lean();

      if (!campaign) {
        res.status(404);
        throw new Error('Active campaign not found for your college.');
      }
    }

    const message =
      typeof req.body?.message === 'string'
        ? req.body.message.trim().slice(0, 500)
        : '';

    const instance = getRazorpayClient();

    const order = await instance.orders.create({
      amount: amountInPaise,
      currency: 'INR',
      receipt: `don_${req.user._id.toString().slice(-6)}_${Date.now()}`,
    });

    if (!order || !order.id) {
      res.status(502);
      throw new Error('Failed to create donation payment order.');
    }

    await Payment.create({
      userId: req.user._id,
      collegeId: req.user.collegeId,
      purpose: 'donation',
      campaignId: campaign ? campaign._id : null,
      amount: roundedAmount,
      amountInPaise,
      currency: 'INR',
      razorpayOrderId: order.id,
      status: 'created',
      message,
    });

    res.json(order);
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Verify payment signature and execute donation state
 * @route   POST /api/donations/verify
 * @access  Private
 */
export const verifyDonation = async (req, res, next) => {
  try {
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
      throw new Error('Missing required Razorpay verification fields.');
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
        purpose: 'donation',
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
        purpose: 'donation',
      }).lean();

      if (existingPayment && existingPayment.status === 'paid') {
        res.status(409);
        throw new Error('Donation payment already verified.');
      }

      res.status(404);
      throw new Error('Donation payment order not found.');
    }

    if (!payment.collegeId) {
      res.status(400);
      throw new Error('Donation order is missing an associated college.');
    }

    const donation = await Donation.create({
      donorId: req.user._id,
      collegeId: payment.collegeId,
      amount: payment.amount,
      message: payment.message || '',
      campaignId: payment.campaignId || undefined,
      paymentId,
      orderId,
    });

    if (payment.campaignId) {
      await Campaign.findOneAndUpdate(
        { _id: payment.campaignId, collegeId: payment.collegeId },
        { $inc: { raisedAmount: payment.amount } }
      );
    }

    // Notify College Admin asynchronously without blocking or failing the response
    College.findById(payment.collegeId)
      .select('adminId')
      .lean()
      .then((college) => {
        if (college && college.adminId) {
          return createNotify({
            recipient: college.adminId,
            sender: req.user._id,
            type: 'donation',
            message: `${req.user.name} donated ₹${payment.amount} to your college.`,
            link: '/admin/college/campaigns',
          });
        }
        return null;
      })
      .catch(() => {});

    res.status(201).json({ success: true, donation });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get user's own donations
 * @route   GET /api/donations/my
 * @access  Private
 */
export const getMyDonations = async (req, res, next) => {
  try {
    const donations = await Donation.find({ donorId: req.user._id })
      .populate('campaignId', 'title')
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();

    res.json(donations);
  } catch (error) {
    next(error);
  }
};
