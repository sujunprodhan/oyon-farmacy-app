'use server';

import { revalidatePath } from 'next/cache';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/authOptions';
import { collection, dbConnect } from '@/lib/dbConnect';

/**
 * Saves or updates a customer's live chat profile in MongoDB.
 */
export const saveChatCustomer = async ({
  sessionKey,
  name,
  phone = '',
  address = '',
}) => {
  try {
    const cleanKey = sessionKey?.trim();
    const cleanName = name?.trim();
    if (!cleanKey || cleanKey.length < 6 || !cleanName) {
      return { ok: false, message: 'নাম এবং সেশন সঠিক নয়।' };
    }

    const doc = {
      sessionKey: cleanKey,
      name: cleanName.slice(0, 60),
      phone: phone?.trim().slice(0, 20) || '',
      address: address?.trim().slice(0, 200) || '',
      updatedAt: new Date(),
    };

    await dbConnect(collection.CHAT_CUSTOMER).updateOne(
      { sessionKey: cleanKey },
      { $set: doc, $setOnInsert: { createdAt: new Date() } },
      { upsert: true }
    );

    revalidatePath('/dashboard');
    return { ok: true, customer: JSON.parse(JSON.stringify(doc)) };
  } catch (error) {
    console.error('Error saving chat customer:', error);
    return { ok: false, message: 'কাস্টমার তথ্য সেভ করা যায়নি।' };
  }
};

/**
 * Sends a live chat message (from customer or admin reply).
 */
export const sendChatMessage = async ({
  sessionKey,
  senderName,
  senderPhone = '',
  message,
  isAdminReply = false,
}) => {
  try {
    const cleanKey = sessionKey?.trim();
    const cleanMsg = message?.trim();
    const cleanName = senderName?.trim() || 'Customer';

    if (!cleanKey || cleanKey.length < 6 || cleanKey.length > 80) {
      return { ok: false, message: 'Invalid chat session.' };
    }
    if (!cleanMsg || cleanMsg.length > 1000) {
      return { ok: false, message: 'অনুগ্রহ করে ১-১০০০ অক্ষরের মধ্যে বার্তা লিখুন।' };
    }

    let role = 'customer';
    let finalName = cleanName.slice(0, 60);

    if (isAdminReply) {
      const session = await getServerSession(authOptions);
      if (session?.user?.role !== 'admin') {
        return { ok: false, message: 'Only Admin can send admin replies.' };
      }
      role = 'admin';
      finalName = session.user.name || 'Oyon Pharmacy Admin';
    } else {
      await dbConnect(collection.CHAT_CUSTOMER).updateOne(
        { sessionKey: cleanKey },
        {
          $set: {
            sessionKey: cleanKey,
            name: finalName,
            ...(senderPhone?.trim() ? { phone: senderPhone.trim().slice(0, 20) } : {}),
            updatedAt: new Date(),
          },
          $setOnInsert: { createdAt: new Date() },
        },
        { upsert: true }
      );
    }

    const doc = {
      sessionKey: cleanKey,
      senderRole: role,
      senderName: finalName,
      senderPhone: senderPhone?.trim().slice(0, 20) || '',
      message: cleanMsg,
      createdAt: new Date(),
    };

    const res = await dbConnect(collection.CHAT).insertOne(doc);
    revalidatePath('/dashboard');

    return {
      ok: true,
      chat: JSON.parse(JSON.stringify({ ...doc, _id: res.insertedId })),
    };
  } catch (error) {
    console.error('Error sending chat message:', error);
    return { ok: false, message: 'বার্তা পাঠানো যায়নি।' };
  }
};

/**
 * Customer: Fetches messages for their own sessionKey.
 */
export const getMyChatMessages = async (sessionKey) => {
  try {
    if (!sessionKey || sessionKey.length < 6) return [];
    const msgs = await dbConnect(collection.CHAT)
      .find({ sessionKey: sessionKey.trim() })
      .sort({ createdAt: 1 })
      .limit(100)
      .toArray();
    return JSON.parse(JSON.stringify(msgs));
  } catch (error) {
    console.error('Error fetching chat messages:', error);
    return [];
  }
};

/**
 * Admin only: Fetches grouped chat threads + saved customer profiles for the dashboard.
 */
export const getAllChatThreads = async () => {
  try {
    const session = await getServerSession(authOptions);
    if (session?.user?.role !== 'admin') return [];

    const [allMsgs, customers] = await Promise.all([
      dbConnect(collection.CHAT).find().sort({ createdAt: 1 }).limit(500).toArray(),
      dbConnect(collection.CHAT_CUSTOMER).find().toArray(),
    ]);

    const map = new Map();

    for (const c of customers) {
      map.set(c.sessionKey, {
        sessionKey: c.sessionKey,
        customerName: c.name || 'Customer',
        customerPhone: c.phone || '',
        customerAddress: c.address || '',
        messages: [],
        lastMessageAt: c.updatedAt || c.createdAt || new Date(),
      });
    }

    for (const m of allMsgs) {
      if (!map.has(m.sessionKey)) {
        map.set(m.sessionKey, {
          sessionKey: m.sessionKey,
          customerName: m.senderRole === 'customer' ? m.senderName : 'Customer',
          customerPhone: m.senderPhone || '',
          customerAddress: '',
          messages: [],
          lastMessageAt: m.createdAt,
        });
      }
      const thread = map.get(m.sessionKey);
      if (m.senderRole === 'customer') {
        if (!thread.customerName || thread.customerName === 'Customer') {
          thread.customerName = m.senderName;
        }
        if (m.senderPhone && !thread.customerPhone) {
          thread.customerPhone = m.senderPhone;
        }
      }
      thread.messages.push(m);
      thread.lastMessageAt = m.createdAt;
    }

    const threads = Array.from(map.values()).sort(
      (a, b) => new Date(b.lastMessageAt) - new Date(a.lastMessageAt)
    );
    return JSON.parse(JSON.stringify(threads));
  } catch (error) {
    console.error('Error fetching chat threads:', error);
    return [];
  }
};
