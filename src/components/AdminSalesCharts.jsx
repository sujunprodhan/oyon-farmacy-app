'use client';

import { useMemo, useState } from 'react';
import { FaChartBar, FaUserTie } from 'react-icons/fa';
import AvatarCircle from '@/components/ui/AvatarCircle';

const AdminSalesCharts = ({ sales = [], users = [], employees = [] }) => {
  const [range, setRange] = useState('7days');
  const [empRange, setEmpRange] = useState('all');

  // Group sales by day (last 7 days) or month (last 6 months)
  const chartData = useMemo(() => {
    const now = new Date();

    if (range === '6months') {
      const months = [];
      for (let i = 5; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
        const label = d.toLocaleDateString('en-US', { month: 'short' });
        months.push({ key, label, total: 0, count: 0 });
      }
      sales.forEach((s) => {
        if (!s.createdAt) return;
        const d = new Date(s.createdAt);
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
        const bucket = months.find((m) => m.key === key);
        if (bucket) {
          bucket.total += Number(s.total ?? 0);
          bucket.count += 1;
        }
      });
      return months;
    }

    // Default: last 7 days
    const days = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(now.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      const label = d.toLocaleDateString('en-US', { weekday: 'short' });
      days.push({ key, label, total: 0, count: 0 });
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
  }, [sales, range]);

  const maxTotal = Math.max(1, ...chartData.map((d) => d.total));
  const periodRevenue = chartData.reduce((sum, d) => sum + d.total, 0);

  // Payment method breakdown
  const paymentBreakdown = useMemo(() => {
    const methods = { Cash: 0, Card: 0, 'bKash / Nagad': 0 };
    let grandTotal = 0;

    sales.forEach((s) => {
      const amount = Number(s.total ?? 0);
      const method = s.paymentMethod || 'Cash';
      methods[method] = (methods[method] || 0) + amount;
      grandTotal += amount;
    });

    const colors = {
      Cash: 'bg-[#673DE6]',
      Card: 'bg-[#00B090]',
      'bKash / Nagad': 'bg-[#8C85FF]',
    };

    return Object.entries(methods).map(([name, amount]) => ({
      name,
      amount,
      percent: grandTotal > 0 ? Math.round((amount / grandTotal) * 100) : 0,
      barColor: colors[name] || 'bg-[#673DE6]',
    }));
  }, [sales]);

  // Employee sales comparison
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

    // Seed shop employees (no-login) and registered users so 0-sale staff still appear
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
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Sales Bar Chart (2 cols) */}
        <div className="lg:col-span-2 bg-white/95 backdrop-blur-sm rounded-2xl border border-[#E5E7FB] p-6 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
            <div className="flex items-center gap-2.5">
              <span className="w-9 h-9 rounded-xl bg-[#F4F5FF] text-[#673DE6] flex items-center justify-center">
                <FaChartBar size={16} />
              </span>
              <div>
                <h2 className="text-lg font-bold text-[#2F1C6A]">Sales Overview (Bar Chart)</h2>
                <p className="text-xs text-[#6B7280]">
                  Period Total:{' '}
                  <span className="font-semibold text-[#673DE6]">৳{periodRevenue.toFixed(0)}</span>
                </p>
              </div>
            </div>

            <select
              value={range}
              onChange={(e) => setRange(e.target.value)}
              className="select select-bordered select-sm bg-white border-[#E5E7FB] focus:border-[#673DE6] focus:outline-none rounded-lg w-40"
            >
              <option value="7days">Last 7 Days</option>
              <option value="6months">Last 6 Months</option>
            </select>
          </div>

          {/* Bar Chart Area */}
          <div className="h-56 flex items-end justify-between gap-3 pt-6 pb-2 px-2 border-b border-[#E5E7FB]">
            {chartData.map((bar) => {
              const heightPct =
                bar.total > 0 ? Math.max(8, Math.round((bar.total / maxTotal) * 100)) : 4;
              return (
                <div
                  key={bar.key}
                  className="flex-1 flex flex-col items-center justify-end h-full group relative"
                >
                  <div className="opacity-0 group-hover:opacity-100 transition-opacity absolute -top-2 bg-[#2F1C6A] text-white text-[11px] font-semibold px-2 py-1 rounded-lg shadow whitespace-nowrap pointer-events-none z-10">
                    ৳{bar.total.toFixed(0)} ({bar.count} inv)
                  </div>

                  <span className="text-[11px] font-semibold text-[#2F1C6A] mb-1">
                    {bar.total > 0 ? `৳${bar.total.toFixed(0)}` : ''}
                  </span>

                  <div
                    style={{ height: `${heightPct}%` }}
                    className={`w-full max-w-[44px] rounded-t-xl transition-all duration-300 ${
                      bar.total > 0
                        ? 'bg-gradient-to-t from-[#673DE6] to-[#8C85FF] group-hover:from-[#5025D1] group-hover:to-[#673DE6] shadow-sm'
                        : 'bg-[#F4F5FF]'
                    }`}
                  />
                </div>
              );
            })}
          </div>

          {/* X-Axis Labels */}
          <div className="flex items-center justify-between gap-3 pt-2 px-2">
            {chartData.map((bar) => (
              <div key={bar.key} className="flex-1 text-center text-xs font-medium text-[#6B7280]">
                {bar.label}
              </div>
            ))}
          </div>
        </div>

        {/* Payment Breakdown Card (1 col) */}
        <div className="bg-white/95 backdrop-blur-sm rounded-2xl border border-[#E5E7FB] p-6 shadow-sm flex flex-col justify-between">
          <div>
            <h2 className="text-lg font-bold text-[#2F1C6A]">Sales by Payment</h2>
            <p className="text-xs text-[#6B7280] mt-0.5">Breakdown of all shop POS collections</p>

            <div className="space-y-4 mt-6">
              {paymentBreakdown.map((item) => (
                <div key={item.name} className="space-y-1.5">
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-semibold text-[#2F1C6A]">{item.name}</span>
                    <span className="text-xs font-semibold text-[#6B7280]">
                      ৳{item.amount.toFixed(0)} ({item.percent}%)
                    </span>
                  </div>
                  <div className="w-full h-2.5 rounded-full bg-[#F4F5FF] overflow-hidden">
                    <div
                      style={{ width: `${item.percent}%` }}
                      className={`h-full rounded-full ${item.barColor} transition-all duration-300`}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-6 rounded-xl bg-[#F6F7FE] border border-[#E5E7FB] p-4">
            <p className="text-xs text-[#6B7280]">Total Shop Invoices</p>
            <p className="text-xl font-bold text-[#2F1C6A] mt-0.5">{sales.length} Orders</p>
          </div>
        </div>
      </div>

      {/* Employee Sales Performance Comparison */}
      <div className="bg-white/95 backdrop-blur-sm rounded-2xl border border-[#E5E7FB] p-6 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-xl bg-[#F4F5FF] text-[#673DE6] flex items-center justify-center">
              <FaUserTie size={16} />
            </span>
            <div>
              <h2 className="text-lg font-bold text-[#2F1C6A]">Employee Sales Performance</h2>
              <p className="text-xs text-[#6B7280]">
                Compare total sales, invoice count, and share across your team
              </p>
            </div>
          </div>

          <select
            value={empRange}
            onChange={(e) => setEmpRange(e.target.value)}
            className="select select-bordered select-sm bg-white border-[#E5E7FB] focus:border-[#673DE6] focus:outline-none rounded-lg w-40"
          >
            <option value="all">All Time</option>
            <option value="7days">Last 7 Days</option>
            <option value="today">Today</option>
          </select>
        </div>

        {employeePerformance.length === 0 ? (
          <p className="text-sm text-[#6B7280] text-center py-6">No staff sales data yet.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {employeePerformance.map((emp) => (
              <div
                key={emp.id}
                className="rounded-xl border border-[#E5E7FB] bg-[#F6F7FE]/70 p-4 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <AvatarCircle name={emp.name} image={emp.image} size="md" />
                    <div className="min-w-0">
                      <p className="font-bold text-[#2F1C6A] truncate">{emp.name}</p>
                      <span className="text-[10px] uppercase font-semibold px-2 py-0.5 rounded bg-white border border-[#E5E7FB] text-[#673DE6]">
                        {emp.role}
                      </span>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-lg font-extrabold text-[#673DE6]">৳{emp.total.toFixed(0)}</p>
                    <p className="text-[11px] text-[#6B7280]">{emp.count} invoices</p>
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="w-full h-2.5 rounded-full bg-white overflow-hidden border border-[#E5E7FB]">
                    <div
                      style={{ width: `${emp.barPct}%` }}
                      className="h-full rounded-full bg-gradient-to-r from-[#673DE6] to-[#8C85FF] transition-all duration-300"
                    />
                  </div>
                  <p className="text-[11px] text-right font-medium text-[#6B7280]">
                    {emp.sharePct}% of period sales
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default AdminSalesCharts;
