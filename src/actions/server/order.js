'use server';

import { ObjectId } from 'mongodb';
import { revalidatePath } from 'next/cache';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/authOptions';
import { collection, dbConnect } from '@/lib/dbConnect';

const ALLOWED_PAYMENT_METHODS = ['bKash', 'Nagad', 'Upay', 'Card'];
const ALLOWED_ORDER_STATUSES = [
  'Pending',
  'Confirmed',
  'Out for Delivery',
  'Delivered',
  'Cancelled',
];

const DELIVERY_FEE = 60;
const FREE_DELIVERY_THRESHOLD = 1000;

/**
 * Public (Customer): Creates a secure Home Delivery medicine order.
 * Prices, stock, and totals are calculated strictly on the server from MongoDB.
 */
export const createHomeDeliveryOrder = async ({
  items = [],
  customerName,
  phone,
  address,
  notes = '',
  paymentMethod,
  senderNumber = '',
  transactionId = '',
  cardHolderName = '',
  cardBrand = 'Visa',
  cardLast4 = '',
}) => {
  try {
    const cleanName = customerName?.trim();
    const cleanPhone = phone?.replace(/\s+/g, '').trim();
    const cleanAddress = address?.trim();

    if (!cleanName || cleanName.length < 2) {
      return { ok: false, message: 'অনুগ্রহ করে আপনার সঠিক নাম লিখুন।' };
    }
    if (!cleanPhone || !/^(\+?88)?01[3-9]\d{8}$/.test(cleanPhone)) {
      return { ok: false, message: 'সঠিক বাংলাদেশি মোবাইল নম্বর দিন (যেমন: 017XXXXXXXX)।' };
    }
    if (!cleanAddress || cleanAddress.length < 6) {
      return { ok: false, message: 'বিস্তারিত ডেলিভারি ঠিকানা লিখুন।' };
    }
    if (!ALLOWED_PAYMENT_METHODS.includes(paymentMethod)) {
      return { ok: false, message: 'অবৈধ পেমেন্ট মেথড নির্বাচন করা হয়েছে।' };
    }
    if (!Array.isArray(items) || items.length === 0) {
      return { ok: false, message: 'অর্ডার করার জন্য অন্তত একটি ওষুধ যোগ করুন।' };
    }

    // Payment validation (never store full card number or CVV)
    let paymentInfo = { method: paymentMethod };

    if (paymentMethod === 'Card') {
      const cleanHolder = cardHolderName?.trim();
      const cleanLast4 = cardLast4?.replace(/\D/g, '').slice(-4);
      if (!cleanHolder || cleanHolder.length < 2) {
        return { ok: false, message: 'কার্ড হোল্ডারের নাম দিন।' };
      }
      if (!cleanLast4 || cleanLast4.length !== 4) {
        return { ok: false, message: 'সঠিক কার্ড নম্বর দিন (কমপক্ষে শেষ ৪ সংখ্যা)।' };
      }
      paymentInfo = {
        method: 'Card',
        cardBrand: ['Visa', 'Mastercard', 'Amex', 'NexusPay'].includes(cardBrand)
          ? cardBrand
          : 'Card',
        cardHolderName: cleanHolder,
        cardLast4: cleanLast4,
        referenceId: `CARD-${Date.now().toString().slice(-6)}`,
      };
    } else {
      const cleanSender = senderNumber?.replace(/\s+/g, '').trim();
      const cleanTrx = transactionId?.trim().toUpperCase();
      if (!cleanSender || !/^(\+?88)?01[3-9]\d{8}$/.test(cleanSender)) {
        return { ok: false, message: `${paymentMethod} সেন্ডার মোবাইল নম্বরটি সঠিক নয়।` };
      }
      if (!cleanTrx || !/^[A-Z0-9]{6,20}$/.test(cleanTrx)) {
        return {
          ok: false,
          message: `সঠিক ${paymentMethod} Transaction ID (৬-২০ অক্ষর/সংখ্যা) লিখুন।`,
        };
      }

      const existingTrx = await dbConnect(collection.ORDER).findOne({
        'paymentInfo.transactionId': cleanTrx,
      });
      if (existingTrx) {
        return {
          ok: false,
          message: 'এই Transaction ID ইতিমধ্যে ব্যবহৃত হয়েছে। অনুগ্রহ করে সঠিক ID দিন।',
        };
      }

      paymentInfo = {
        method: paymentMethod,
        senderNumber: cleanSender,
        transactionId: cleanTrx,
      };
    }

    const productCollection = dbConnect(collection.PRODUCT);
    const verifiedItems = [];
    const decremented = [];

    // Verify each item from DB, check expiry & stock, and atomically decrement stock
    for (const reqItem of items) {
      const id = reqItem.productId;
      const qty = Math.floor(Number(reqItem.qty));
      if (!id || id.length !== 24 || Number.isNaN(qty) || qty <= 0 || qty > 500) {
        for (const d of decremented) {
          await productCollection.updateOne({ _id: new ObjectId(d.id) }, { $inc: { stock: d.qty } });
        }
        return { ok: false, message: 'অবৈধ ওষুধ বা পরিমাণ দেওয়া হয়েছে।' };
      }

      const med = await productCollection.findOne({ _id: new ObjectId(id) });
      if (!med) {
        for (const d of decremented) {
          await productCollection.updateOne({ _id: new ObjectId(d.id) }, { $inc: { stock: d.qty } });
        }
        return { ok: false, message: 'একটি ওষুধ ডাটাবেজে পাওয়া যায়নি।' };
      }

      if (med.expiryDate) {
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const exp = new Date(med.expiryDate);
        if (!Number.isNaN(exp.getTime()) && exp < today) {
          for (const d of decremented) {
            await productCollection.updateOne({ _id: new ObjectId(d.id) }, { $inc: { stock: d.qty } });
          }
          return { ok: false, message: `${med.name} এর মেয়াদ উত্তীর্ণ হয়েছে।` };
        }
      }

      const stockRes = await productCollection.updateOne(
        { _id: new ObjectId(id), stock: { $gte: qty } },
        { $inc: { stock: -qty } }
      );

      if (stockRes.modifiedCount === 0) {
        for (const d of decremented) {
          await productCollection.updateOne({ _id: new ObjectId(d.id) }, { $inc: { stock: d.qty } });
        }
        return {
          ok: false,
          message: `${med.name} পর্যাপ্ত স্টকে নেই (বর্তমান স্টক: ${med.stock ?? 0})।`,
        };
      }

      decremented.push({ id, qty });

      const unitPrice = Number(med.price ?? 0);
      verifiedItems.push({
        productId: id,
        name: med.name || med.title,
        mg: med.mg || '',
        price: unitPrice,
        qty,
        lineTotal: unitPrice * qty,
      });
    }

    const subtotal = verifiedItems.reduce((sum, i) => sum + i.lineTotal, 0);
    const deliveryFee = subtotal >= FREE_DELIVERY_THRESHOLD ? 0 : DELIVERY_FEE;
    const total = subtotal + deliveryFee;

    const session = await getServerSession(authOptions);
    const orderDoc = {
      orderNo: `ORD-${Date.now().toString().slice(-6)}`,
      userId: session?.user?.id || null,
      customerName: cleanName,
      phone: cleanPhone,
      address: cleanAddress,
      notes: notes?.trim().slice(0, 300) || '',
      items: verifiedItems,
      subtotal,
      deliveryFee,
      total,
      paymentMethod,
      paymentInfo,
      paymentStatus: 'Verification Pending',
      status: 'Pending',
      createdAt: new Date(),
    };

    const res = await dbConnect(collection.ORDER).insertOne(orderDoc);

    revalidatePath('/dashboard');
    revalidatePath('/product');
    revalidatePath('/pos');

    return {
      ok: true,
      message: 'আপনার হোম ডেলিভারি অর্ডারটি সফলভাবে গ্রহণ করা হয়েছে!',
      order: JSON.parse(JSON.stringify({ ...orderDoc, _id: res.insertedId })),
    };
  } catch (error) {
    console.error('Error creating home delivery order:', error);
    return { ok: false, message: 'অর্ডার সম্পন্ন করতে সমস্যা হয়েছে। আবার চেষ্টা করুন।' };
  }
};

/**
 * Public (Customer): Securely tracks an order by exact orderNo and phone number.
 */
export const trackHomeDeliveryOrder = async (orderNo, phone) => {
  try {
    const cleanOrderNo = orderNo?.trim().toUpperCase();
    const cleanPhone = phone?.replace(/\s+/g, '').trim();
    if (!cleanOrderNo || !cleanPhone) {
      return { ok: false, message: 'অর্ডার নম্বর এবং মোবাইল নম্বর দিন।' };
    }

    const order = await dbConnect(collection.ORDER).findOne({
      orderNo: cleanOrderNo,
      phone: cleanPhone,
    });

    if (!order) {
      return { ok: false, message: 'এই অর্ডার নম্বর ও মোবাইল নম্বরের কোনো অর্ডার পাওয়া যায়নি।' };
    }

    return {
      ok: true,
      order: JSON.parse(JSON.stringify(order)),
    };
  } catch (error) {
    console.error('Error tracking order:', error);
    return { ok: false, message: 'অর্ডার ট্র্যাক করা যায়নি।' };
  }
};

/**
 * Admin only: Fetches all Home Delivery orders.
 */
export const getHomeDeliveryOrders = async () => {
  try {
    const session = await getServerSession(authOptions);
    if (session?.user?.role !== 'admin') return [];
    const orders = await dbConnect(collection.ORDER).find().sort({ createdAt: -1 }).toArray();
    return JSON.parse(JSON.stringify(orders));
  } catch (error) {
    console.error('Error fetching orders:', error);
    return [];
  }
};

/**
 * Admin only: Updates Home Delivery order status & payment verification.
 */
export const updateHomeDeliveryOrderStatus = async (orderId, nextStatus, nextPaymentStatus) => {
  try {
    const session = await getServerSession(authOptions);
    if (session?.user?.role !== 'admin') {
      return { ok: false, message: 'Only Admin can update order status.' };
    }
    if (!orderId || orderId.length !== 24) {
      return { ok: false, message: 'Invalid order ID.' };
    }
    if (!ALLOWED_ORDER_STATUSES.includes(nextStatus)) {
      return { ok: false, message: 'Invalid status.' };
    }

    const updateFields = { status: nextStatus, updatedAt: new Date() };
    if (nextPaymentStatus) {
      updateFields.paymentStatus = nextPaymentStatus;
    }

    await dbConnect(collection.ORDER).updateOne(
      { _id: new ObjectId(orderId) },
      { $set: updateFields }
    );

    revalidatePath('/dashboard');
    return { ok: true, status: nextStatus, paymentStatus: nextPaymentStatus };
  } catch (error) {
    console.error('Error updating order status:', error);
    return { ok: false, message: 'Failed to update order status.' };
  }
};
