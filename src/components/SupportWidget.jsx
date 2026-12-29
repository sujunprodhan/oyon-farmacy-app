'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  FaComments,
  FaPaperPlane,
  FaTimes,
  FaTruck,
  FaWhatsapp,
} from 'react-icons/fa';
import { getMyChatMessages, saveChatCustomer, sendChatMessage } from '@/actions/server/chat';
import { playChatClickSound, playNotificationSound } from '@/lib/posSound';

const WHATSAPP_NUMBER =
  process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || '8801711191200';

const SupportWidget = () => {
  const [chatOpen, setChatOpen] = useState(false);
  const [sessionKey, setSessionKey] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerAddress, setCustomerAddress] = useState('');
  const [profileSaved, setProfileSaved] = useState(false);
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const bottomRef = useRef(null);
  const prevAdminMsgCountRef = useRef(0);

  const initChatIdentity = () => {
    if (typeof window === 'undefined') return;
    if (!sessionKey) {
      let key = localStorage.getItem('oyon_chat_session');
      if (!key) {
        key = `chat-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
        localStorage.setItem('oyon_chat_session', key);
      }
      setSessionKey(key);
    }
    if (!profileSaved) {
      const savedName = localStorage.getItem('oyon_chat_name') || '';
      const savedPhone = localStorage.getItem('oyon_chat_phone') || '';
      if (savedName) {
        setCustomerName(savedName);
        setCustomerPhone(savedPhone);
        setProfileSaved(true);
      }
    }
  };

  useEffect(() => {
    if (!chatOpen || !sessionKey) return;
    let active = true;
    const load = async () => {
      const list = await getMyChatMessages(sessionKey);
      if (!active) return;
      const adminCount = list.filter((m) => m.senderRole === 'admin').length;
      if (adminCount > prevAdminMsgCountRef.current && prevAdminMsgCountRef.current > 0) {
        playNotificationSound();
      }
      prevAdminMsgCountRef.current = adminCount;
      setMessages(list);
    };
    load();
    const timer = setInterval(load, 5000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [chatOpen, sessionKey]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, chatOpen]);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    if (!customerName.trim() || !sessionKey) return;
    localStorage.setItem('oyon_chat_name', customerName.trim());
    localStorage.setItem('oyon_chat_phone', customerPhone.trim());
    await saveChatCustomer({
      sessionKey,
      name: customerName.trim(),
      phone: customerPhone.trim(),
      address: customerAddress.trim(),
    });
    setProfileSaved(true);
  };

  const handleSend = async (e) => {
    e.preventDefault();
    if (!text.trim() || !sessionKey) return;
    setSending(true);
    const res = await sendChatMessage({
      sessionKey,
      senderName: customerName || 'Customer',
      senderPhone: customerPhone,
      message: text,
      isAdminReply: false,
    });
    setSending(false);
    if (res.ok && res.chat) {
      setMessages((prev) => [...prev, res.chat]);
      setText('');
    }
  };

  const whatsappUrl = `https://wa.me/${WHATSAPP_NUMBER.replace(/\D/g, '')}?text=${encodeURIComponent(
    'আসসালামু আলাইকুম, আমি Oyon Pharmacy থেকে ওষুধ এবং হোম ডেলিভারি সম্পর্কে জানতে চাই।'
  )}`;

  return (
    <div className="no-print fixed bottom-20 right-5 z-40 flex flex-col items-end gap-3">

      {chatOpen && (
        <div className="w-[330px] sm:w-[370px] bg-[#17142B] border border-white/15 rounded-3xl shadow-2xl overflow-hidden animate-card text-white">
          <div className="hostinger-gradient px-5 py-4 flex items-center justify-between">
            <div>
              <h3 className="font-bold text-base">Oyon Pharmacy Live Chat</h3>
              <p className="text-[11px] text-white/80">
                সরাসরি ফার্মাসিস্টের সাথে কথা বলুন
              </p>
            </div>
            <button
              type="button"
              onClick={() => setChatOpen(false)}
              aria-label="Close Live Chat"
              className="btn btn-xs btn-circle bg-white/15 hover:bg-white/25 border-none text-white"
            >
              <FaTimes />
            </button>
          </div>

          <div className="p-4 space-y-3">

            <div className="grid grid-cols-2 gap-2">
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-xs bg-emerald-600 hover:bg-emerald-500 text-white border-none rounded-xl h-8"
              >
                <FaWhatsapp size={13} />
                WhatsApp-এ যান
              </a>
              <Link
                href="/order"
                onClick={() => setChatOpen(false)}
                className="btn btn-xs bg-[#673DE6] hover:bg-[#5025D1] text-white border-none rounded-xl h-8"
              >
                <FaTruck size={12} />
                হোম ডেলিভারি
              </Link>
            </div>

            {!profileSaved ? (
              <form onSubmit={handleSaveProfile} className="space-y-2.5 pt-2">
                <p className="text-xs text-white/75">
                  লাইভ চ্যাট শুরু করতে আপনার নাম ও মোবাইল নম্বর দিন:
                </p>
                <input
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="আপনার নাম"
                  className="input input-bordered input-sm w-full bg-[#0E0C1D] border-white/15 text-white placeholder:text-white/40 rounded-xl"
                />
                <input
                  type="text"
                  required
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="মোবাইল নম্বর (e.g. 017XXXXXXXX) *"
                  className="input input-bordered input-sm w-full bg-[#0E0C1D] border-white/15 text-white placeholder:text-white/40 rounded-xl"
                />
                <input
                  type="text"
                  value={customerAddress}
                  onChange={(e) => setCustomerAddress(e.target.value)}
                  placeholder="ঠিকানা (ঐচ্ছিক)"
                  className="input input-bordered input-sm w-full bg-[#0E0C1D] border-white/15 text-white placeholder:text-white/40 rounded-xl"
                />
                <button
                  type="submit"
                  className="btn btn-sm w-full bg-gradient-to-r from-[#5025D1] to-[#673DE6] text-white border-none rounded-xl"
                >
                  চ্যাট শুরু করুন
                </button>
              </form>
            ) : (
              <>
                <div className="h-60 overflow-y-auto space-y-2 pr-1 bg-[#0E0C1D] rounded-2xl p-3 border border-white/10">
                  <div className="bg-[#1F1B38] border border-white/10 rounded-xl p-2.5 text-xs text-white/85">
                    স্বাগতম <span className="font-bold text-[#C4B5FD]">{customerName}</span>! আপনার
                    প্রয়োজনীয় ওষুধের নাম বা প্রশ্ন লিখুন, আমাদের টিম দ্রুত উত্তর দেবে।
                  </div>
                  {messages.map((m) => {
                    const isAdmin = m.senderRole === 'admin';
                    return (
                      <div
                        key={m._id}
                        className={`flex flex-col ${isAdmin ? 'items-start' : 'items-end'}`}
                      >
                        <div
                          className={`max-w-[85%] rounded-2xl px-3 py-2 text-xs ${
                            isAdmin
                              ? 'bg-[#1F1B38] text-white border border-white/10'
                              : 'bg-[#673DE6] text-white'
                          }`}
                        >
                          <p className="font-semibold text-[10px] opacity-75 mb-0.5">
                            {isAdmin ? 'Oyon Pharmacy' : m.senderName}
                          </p>
                          <p>{m.message}</p>
                        </div>
                      </div>
                    );
                  })}
                  <div ref={bottomRef} />
                </div>

                <form onSubmit={handleSend} className="flex items-center gap-2">
                  <input
                    type="text"
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    placeholder="আপনার বার্তা লিখুন..."
                    className="input input-bordered input-sm flex-1 bg-[#0E0C1D] border-white/15 text-white placeholder:text-white/40 focus:border-[#8C85FF] rounded-xl"
                  />
                  <button
                    type="submit"
                    disabled={sending || !text.trim()}
                    aria-label="Send message"
                    className="btn btn-sm bg-[#673DE6] hover:bg-[#5025D1] text-white border-none rounded-xl"
                  >
                    <FaPaperPlane size={12} />
                  </button>
                </form>
              </>
            )}
          </div>
        </div>
      )}

      <div className="flex items-center gap-2.5">
        <a
          href={whatsappUrl}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => playChatClickSound()}
          title="Connect on WhatsApp"
          className="btn btn-circle bg-emerald-500 hover:bg-emerald-400 text-white border-none shadow-lg hover:scale-105 transition-transform"
        >
          <FaWhatsapp size={22} />
        </a>
        <button
          type="button"
          onClick={() => {
            playChatClickSound();
            initChatIdentity();
            setChatOpen((prev) => !prev);
          }}
          title="Live Chat Support"
          className="btn rounded-full bg-gradient-to-r from-[#5025D1] to-[#673DE6] hover:from-[#673DE6] hover:to-[#8C85FF] text-white border border-white/15 shadow-xl px-4 hover:scale-105 transition-transform"
        >
          <FaComments size={16} />
          <span className="text-xs font-bold">Live Chat</span>
        </button>
      </div>
    </div>
  );
};

export default SupportWidget;
