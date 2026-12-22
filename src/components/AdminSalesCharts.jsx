'use client';

import { useMemo, useState } from 'react';
import { FaChartBar, FaUserTie } from 'react-icons/fa';
import AvatarCircle from '@/components/ui/AvatarCircle';

const AdminSalesCharts = ({ sales = [], users = [], employees = [] }) => {
  const [empRange, setEmpRange] = useState('all');

  const lastSevenDays = useMemo(() => {
    const now = new Date();
    const days = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(now.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      const dayNum = d.toLocaleDateString('en-US', { day: '2-digit' });
      const fullLabel = d.toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      });
      days.push({ key, dayNum, fullLabel, total: 0, count: 0 });
    }
    sales.forEach((s) => {
      if (!s.createdAt) return;
      const key = new Date(s.createdAt).toISOString().slice(0, 10);
      const bucket = days.find((d) => d.key === key);
      if (bucket) {
        bucket.total += Number(s.total ?? 0);
        bucket.count += 1;
      }
    });
    return days;
  }, [sales]);

  const sevenDayTotal = lastSevenDays.reduce((sum, d) => sum + d.total, 0);
  const maxSevenDay = Math.max(1, ...lastSevenDays.map((d) => d.total));

  const paymentBreakdown = useMemo(() => {
    const methods = { Cash: 0, Card: 0, 'bKash / Nagad': 0 };
    let grandTotal = 0;

    sales.forEach((s) => {
      const amount = Number(s.total ?? 0);
      const method = s.paymentMethod || 'Cash';
      methods[method] = (methods[method] || 0) + amount;
      grandTotal += amount;
    });

    const styles = {
      Cash: {
        card: 'from-[#4C2AC2]/50 to-[#2F1C6A]/60 border-[#8C85FF]/30',
        bar: 'bg-gradient-to-r from-[#8C85FF] to-[#C4BFFF]',
      },
      Card: {
        card: 'from-[#0D9488]/45 to-[#115E59]/60 border-emerald-400/30',
        bar: 'bg-gradient-to-r from-emerald-400 to-teal-200',
      },
      'bKash / Nagad': {
        card: 'from-[#1D4ED8]/45 to-[#1E3A8A]/60 border-blue-400/30',
        bar: 'bg-gradient-to-r from-sky-400 to-indigo-300',
      },
    };

    return Object.entries(methods).map(([name, amount]) => ({
      name,
      amount,
      percent: grandTotal > 0 ? Math.round((amount / grandTotal) * 100) : 0,
      cardStyle: styles[name]?.card || styles.Cash.card,
      barColor: styles[name]?.bar || styles.Cash.bar,
    }));
  }, [sales]);

  const employeePerformance = useMemo(() => {
    const now = new Date();
    const todayKey = now.toISOString().slice(0, 10);
    const sevenDaysAgo = new Date(now);
    sevenDaysAgo.setDate(now.getDate() - 6);
    sevenDaysAgo.setHours(0, 0, 0, 0);

    const filteredSales = sales.filter((s) => {
      if (empRange === 'all') return true;
      if (!s.createdAt) return false;
      const d = new Date(s.createdAt);
      if (empRange === 'today') return d.toISOString().slice(0, 10) === todayKey;
      if (empRange === '7days') return d >= sevenDaysAgo;
      return true;
    });

    const map = new Map();

    employees.forEach((emp) => {
      map.set(emp._id, {
        id: emp._id,
        name: emp.name,
        image: emp.image || '',
        role: 'employee',
        total: 0,
        count: 0,
      });
    });

    users.forEach((u) => {
      if (!map.has(u._id)) {
        map.set(u._id, {
          id: u._id,
          name: u.name,
          image: u.image || '',
          role: u.role || 'user',
          total: 0,
          count: 0,
        });
      }
    });

    filteredSales.forEach((s) => {
      const key = s.cashierId || s.cashierName || 'unknown';
      const existing = map.get(key) || {
        id: key,
        name: s.cashierName || 'Unknown Staff',
        image: '',
        role: 'user',
        total: 0,
        count: 0,
      };
      existing.total += Number(s.total ?? 0);
      existing.count += 1;
      map.set(key, existing);
    });

    const list = Array.from(map.values()).sort((a, b) => b.total - a.total);
    const grand = list.reduce((sum, e) => sum + e.total, 0);
    const maxEmp = Math.max(1, ...list.map((e) => e.total));

    return list.map((item) => ({
      ...item,
      sharePct: grand > 0 ? Math.round((item.total / grand) * 100) : 0,
      barPct: item.total > 0 ? Math.max(6, Math.round((item.total / maxEmp) * 100)) : 0,
    }));
  }, [sales, users, employees, empRange]);

  return (
    <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
      {/* Left (2 cols): Employee Performance & Payment Breakdown */}
      <div className="xl:col-span-2 space-y-6">
        <div className="rounded-2xl bg-gradient-to-br from-[#191538]/95 to-[#120F28]/95 backdrop-blur-md border border-white/10 p-6 shadow-xl text-white">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
            <div className="flex items-center gap-2.5">
              <span className="w-9 h-9 rounded-xl bg-[#673DE6]/30 border border-[#8C85FF]/30 text-[#C4BFFF] flex items-center justify-center">
                <FaUserTie size={16} />
              </span>
              <div>
                <h2 className="text-lg font-bold text-white">Employee Sales Performance</h2>
                <p className="text-xs text-white/60">
                  Compare total sales, invoice count, and share across your team
                </p>
              </div>
            </div>

            <select
              value={empRange}
              onChange={(e) => setEmpRange(e.target.value)}
              className="select select-bordered select-sm bg-[#0E0C1D] border-white/15 text-white focus:border-[#8C85FF] focus:outline-none rounded-lg w-40"
            >
              <option value="all">All Time</option>
              <option value="7days">Last 7 Days</option>
              <option value="today">Today</option>
            </select>
          </div>

          {employeePerformance.length === 0 ? (
            <p className="text-sm text-white/60 text-center py-6">No staff sales data yet.</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {employeePerformance.map((emp) => (
                <div
                  key={emp.id}
                  className="rounded-xl border border-white/10 bg-white/5 hover:bg-white/10 hover:border-[#8C85FF]/50 transition-all p-4 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <AvatarCircle
                        name={emp.name}
                        image={emp.image}
                        size="md"
                        className="border border-white/25"
                      />
                      <div className="min-w-0">
                        <p className="font-bold text-white truncate">{emp.name}</p>
                        <span className="text-[10px] uppercase font-semibold px-2 py-0.5 rounded bg-[#673DE6]/35 border border-[#8C85FF]/30 text-[#C4BFFF]">
                          {emp.role}
                        </span>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-lg font-extrabold text-amber-300">
                        ৳{emp.total.toFixed(0)}
                      </p>
                      <p className="text-[11px] text-white/60">{emp.count} invoices</p>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <div className="w-full h-2.5 rounded-full bg-[#0E0C1D] overflow-hidden border border-white/10">
                      <div
                        style={{ width: `${emp.barPct}%` }}
                        className="h-full rounded-full bg-gradient-to-r from-[#673DE6] via-[#8C85FF] to-amber-300 transition-all duration-300"
                      />
                    </div>
                    <p className="text-[11px] text-right font-medium text-white/60">
                      {emp.sharePct}% of period sales
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Payment Breakdown Card */}
        <div className="rounded-2xl bg-gradient-to-br from-[#191538]/95 to-[#120F28]/95 backdrop-blur-md border border-white/10 p-6 shadow-xl text-white">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-lg font-bold text-white">Sales by Payment Method</h2>
              <p className="text-xs text-white/60">All shop POS collections ({sales.length} orders)</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {paymentBreakdown.map((item) => (
              <div
                key={item.name}
                className={`rounded-xl border bg-gradient-to-br ${item.cardStyle} p-4 space-y-2 shadow-md`}
              >
                <div className="flex items-center justify-between text-sm">
                  <span className="font-semibold text-white/90">{item.name}</span>
                  <span className="text-xs font-bold text-amber-300">{item.percent}%</span>
                </div>
                <p className="text-xl font-extrabold text-white">৳{item.amount.toFixed(0)}</p>
                <div className="w-full h-2 rounded-full bg-black/30 overflow-hidden">
                  <div
                    style={{ width: `${item.percent}%` }}
                    className={`h-full rounded-full ${item.barColor} transition-all duration-300`}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Right (1 col): Dark Maroon/Violet "Last Seven Days Report" Card */}
      <div className="rounded-2xl overflow-hidden shadow-xl border border-white/10 bg-[#15112B]/95 backdrop-blur-md flex flex-col text-white">
        <div className="bg-gradient-to-br from-[#3A112C] via-[#221238] to-[#131129] text-white p-5">
          <div className="flex items-center justify-between mb-3">
            <span className="inline-flex items-center gap-2 text-sm font-bold">
              <FaChartBar size={14} className="text-amber-400" />
              Last Seven Days Report
            </span>
            <span className="text-[11px] bg-white/10 px-2.5 py-0.5 rounded-full text-white/80">
              7 Days
            </span>
          </div>

          <div className="text-center my-2">
            <p className="text-xs text-white/70">Total Sales Amount</p>
            <p className="text-2xl font-extrabold text-amber-300 mt-0.5">
              ৳{sevenDayTotal.toFixed(0)}
            </p>
          </div>

          <div className="h-44 flex items-end justify-between gap-2 pt-6 pb-2 border-b border-white/10">
            {lastSevenDays.map((day) => {
              const heightPct =
                day.total > 0 ? Math.max(10, Math.round((day.total / maxSevenDay) * 100)) : 5;
              const isPeak = day.total > 0 && day.total === maxSevenDay;
              return (
                <div
                  key={day.key}
                  className="flex-1 flex flex-col items-center justify-end h-full group relative"
                >
                  <div className="opacity-0 group-hover:opacity-100 transition-opacity absolute -top-2 bg-white text-[#131129] text-[10px] font-bold px-1.5 py-0.5 rounded shadow whitespace-nowrap pointer-events-none">
                    ৳{day.total.toFixed(0)}
                  </div>
                  <div
                    style={{ height: `${heightPct}%` }}
                    className={`w-full max-w-[26px] rounded-t-lg transition-all duration-300 ${
                      day.total === 0
                        ? 'bg-white/10'
                        : isPeak
                          ? 'bg-gradient-to-t from-amber-500 to-amber-200 shadow-[0_0_12px_rgba(251,191,36,0.6)]'
                          : 'bg-gradient-to-t from-[#673DE6] to-[#C4BFFF] shadow-[0_0_10px_rgba(140,133,255,0.45)]'
                    }`}
                  />
                </div>
              );
            })}
          </div>

          <div className="flex items-center justify-between gap-2 pt-2">
            {lastSevenDays.map((day) => (
              <span key={day.key} className="flex-1 text-center text-[11px] text-white/70">
                {day.dayNum}
              </span>
            ))}
          </div>
        </div>

        {/* Daily Breakdown List */}
        <div className="p-4 divide-y divide-white/10 flex-1 bg-[#15112B]">
          {[...lastSevenDays].reverse().map((day) => (
            <div key={day.key} className="py-2 flex items-center justify-between text-xs">
              <div className="flex items-center gap-2">
                <span
                  className={`w-2 h-2 rounded-full ${
                    day.total > 0 ? 'bg-amber-400 shadow-[0_0_6px_rgba(251,191,36,0.8)]' : 'bg-white/20'
                  }`}
                />
                <span className="font-medium text-white/80">{day.fullLabel}</span>
              </div>
              <span className="font-bold text-white">৳{day.total.toFixed(0)}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default AdminSalesCharts;
