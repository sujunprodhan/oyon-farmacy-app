'use client';

import { useMemo, useState } from 'react';
import { FaBook, FaTimes } from 'react-icons/fa';
import { matchesBilingual } from '@/lib/banglaSearch';

const CustomerPicker = ({
  customers = [],
  name = '',
  phone = '',
  ledgerCustomerId = '',
  onChange,
}) => {
  const [open, setOpen] = useState(false);

  const suggestions = useMemo(() => {
    if (!name.trim()) return customers;
    return customers.filter((c) => matchesBilingual(name, c.name, c.nameBn, c.phone, c.address));
  }, [customers, name]);

  const selected = ledgerCustomerId
    ? customers.find((c) => c._id === ledgerCustomerId)
    : null;

  return (
    <div className="space-y-2">
      <div className="relative">
        <input
          type="text"
          value={name}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 180)}
          onChange={(e) => {
            onChange({ name: e.target.value, phone, ledgerCustomerId: '' });
            setOpen(true);
          }}
          autoComplete="off"
          placeholder="কাস্টমারের নাম (লিস্ট থেকে বাছুন বা লিখুন)"
          className="input input-bordered input-sm w-full bg-[#0E0C1D] border-white/15 text-white placeholder:text-white/40 focus:border-[#8C85FF] focus:outline-none rounded-lg pr-14"
        />
        <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1.5">
          {(name || ledgerCustomerId) && (
            <button
              type="button"
              onClick={() => onChange({ name: '', phone: '', ledgerCustomerId: '' })}
              className="text-white/50 hover:text-white"
              title="Clear"
            >
              <FaTimes size={11} />
            </button>
          )}
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => setOpen((prev) => !prev)}
            className="text-white/60 hover:text-white text-[10px] px-1"
            title="সব কাস্টমার দেখুন"
          >
            {open ? '▲' : '▼'}
          </button>
        </div>

        {open && (
          <div className="absolute left-0 right-0 top-full mt-1 z-40 bg-[#1B1734] border border-white/15 rounded-xl shadow-2xl overflow-hidden max-h-56 overflow-y-auto">
            <div className="px-3 py-1.5 text-[10px] uppercase tracking-wider text-white/55 border-b border-white/10 flex justify-between">
              <span>হালখাতার কাস্টমার ({customers.length})</span>
              <span className="text-amber-300">বাকি</span>
            </div>
            {suggestions.length === 0 ? (
              <div className="px-3 py-3 text-xs text-white/50 text-center">
                {customers.length === 0
                  ? 'এখনো হালখাতায় কোনো কাস্টমার নেই — নাম লিখে বিক্রি করলে বাকি থাকলে অটো যোগ হবে।'
                  : 'এই নামে কোনো কাস্টমার পাওয়া যায়নি।'}
              </div>
            ) : (
              suggestions.map((c) => (
              <button
                key={c._id}
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  onChange({ name: c.name, phone: c.phone || '', ledgerCustomerId: c._id });
                  setOpen(false);
                }}
                className="w-full px-3 py-2 text-left text-xs flex items-center justify-between gap-2 hover:bg-white/10 text-white/85"
              >
                <span className="min-w-0">
                  <span className="font-semibold text-white block truncate">
                    {c.name}
                    {c.nameBn && c.nameBn !== c.name ? ` (${c.nameBn})` : ''}
                  </span>
                  <span className="text-[10px] text-white/50">
                    {c.phone || 'ফোন নেই'}
                    {c.address ? ` • ${c.address}` : ''}
                  </span>
                </span>
                <span
                  className={`shrink-0 text-[11px] font-bold ${
                    Number(c.balanceDue || 0) > 0 ? 'text-amber-300' : 'text-emerald-300'
                  }`}
                >
                  ৳{Number(c.balanceDue || 0).toFixed(0)}
                </span>
              </button>
              ))
            )}
          </div>
        )}
      </div>

      <input
        type="tel"
        value={phone}
        onChange={(e) => onChange({ name, phone: e.target.value, ledgerCustomerId })}
        placeholder="কাস্টমারের ফোন নম্বর"
        className="input input-bordered input-sm w-full bg-[#0E0C1D] border-white/15 text-white placeholder:text-white/40 focus:border-[#8C85FF] focus:outline-none rounded-lg"
      />

      {selected && (
        <div className="flex items-center justify-between gap-2 rounded-lg bg-[#673DE6]/20 border border-[#8C85FF]/30 px-2.5 py-1.5 text-[11px]">
          <span className="flex items-center gap-1.5 text-[#C4B5FD] font-semibold">
            <FaBook size={10} />
            হালখাতা কাস্টমার
          </span>
          <span className="text-white/75">
            আগের বাকি:{' '}
            <strong className="text-amber-300">৳{Number(selected.balanceDue || 0).toFixed(2)}</strong>
          </span>
        </div>
      )}
    </div>
  );
};

export default CustomerPicker;
