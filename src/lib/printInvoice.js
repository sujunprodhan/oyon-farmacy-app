const escapeHtml = (str = '') =>
  String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const money = (n) => `৳${Number(n || 0).toFixed(2)}`;

export const printCustomerInvoice = (sale, shopName = 'Oyon Pharmacy') => {
  if (!sale || typeof window === 'undefined') return false;

  const win = window.open('', '_blank', 'width=860,height=760');
  if (!win) return false;

  const total = Number(sale.total || 0);
  const paid = sale.paidAmount !== undefined ? Number(sale.paidAmount) : total;
  const due = Math.max(0, total - paid);
  const created = sale.createdAt ? new Date(sale.createdAt) : new Date();

  const rowsHtml = (sale.items || [])
    .map(
      (item, idx) => `
      <tr>
        <td>${idx + 1}</td>
        <td>${escapeHtml(item.name)}</td>
        <td style="text-align:center;">${Number(item.qty)}</td>
        <td style="text-align:right;">${money(item.price)}</td>
        <td style="text-align:right;font-weight:700;color:#4c1d95;">${money(
          item.lineTotal ?? Number(item.price) * Number(item.qty)
        )}</td>
      </tr>`
    )
    .join('');

  win.document.write(`
    <!doctype html>
    <html>
      <head>
        <meta charset="utf-8" />
        <title>Invoice ${escapeHtml(sale.invoiceNo || '')}</title>
        <style>
          * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
          body { font-family: Arial, 'Noto Sans Bengali', sans-serif; padding: 28px; color: #111827; }
          .header { text-align: center; border-bottom: 3px solid #5b21b6; padding-bottom: 12px; margin-bottom: 18px; }
          .header h1 { margin: 0; font-size: 24px; color: #4c1d95; }
          .header p { margin: 4px 0 0; font-size: 13px; color: #4b5563; }
          .badge { display: inline-block; margin-top: 8px; background: linear-gradient(90deg,#5b21b6,#7c3aed); color: #fff; padding: 4px 14px; border-radius: 999px; font-size: 12px; font-weight: 700; }
          .info { display: flex; justify-content: space-between; gap: 16px; background: #f5f3ff; border: 1px solid #ddd6fe; border-radius: 10px; padding: 12px 16px; margin-bottom: 16px; font-size: 13px; line-height: 1.7; }
          table { width: 100%; border-collapse: collapse; font-size: 13px; }
          th, td { border: 1px solid #e5e7eb; padding: 8px 10px; text-align: left; }
          th { background: #ede9fe; color: #4c1d95; font-weight: 700; }
          tbody tr:nth-child(even) td { background: #faf5ff; }
          .summary { display: flex; gap: 12px; margin-top: 16px; }
          .box { flex: 1; border-radius: 10px; padding: 10px 14px; border: 1px solid #e5e7eb; }
          .box small { display: block; color: #6b7280; font-size: 11px; margin-bottom: 2px; }
          .box strong { font-size: 18px; }
          .b-total { background: #eef2ff; border-color: #c7d2fe; } .b-total strong { color: #3730a3; }
          .b-paid { background: #ecfdf5; border-color: #a7f3d0; } .b-paid strong { color: #047857; }
          .b-due { background: #fef2f2; border-color: #fecaca; } .b-due strong { color: #b91c1c; }
          .notice { margin-top: 18px; border-radius: 10px; padding: 12px 16px; background: linear-gradient(90deg,#fff7ed,#fef3c7); border: 1px dashed #f59e0b; font-size: 13px; line-height: 1.8; }
          .notice strong { color: #b45309; }
          .thanks { text-align: center; margin-top: 16px; font-size: 14px; font-weight: 700; color: #5b21b6; }
          .footer { margin-top: 28px; display: flex; justify-content: space-between; font-size: 12px; color: #6b7280; }
          @media print { body { padding: 10px; } }
        </style>
      </head>
      <body>
        <div class="header">
          <h1>${escapeHtml(shopName)} — ক্যাশ মেমো</h1>
          <p>ওষুধ বিক্রয়ের রসিদ • তারিখ: ${created.toLocaleDateString('en-GB')} • সময়: ${created.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}</p>
          <span class="badge">ইনভয়েস নং: ${escapeHtml(sale.invoiceNo || '-')}</span>
        </div>

        <div class="info">
          <div>
            <div><strong>ক্রেতার নাম:</strong> ${escapeHtml(sale.customerName || 'Walk-in Customer')}</div>
            <div><strong>ফোন নম্বর:</strong> ${escapeHtml(sale.customerPhone || 'উল্লেখ নেই')}</div>
            <div><strong>পেমেন্ট মাধ্যম:</strong> ${escapeHtml(sale.paymentMethod || 'Cash')}</div>
          </div>
          <div style="text-align:right;">
            <div><strong>বিক্রেতা:</strong> ${escapeHtml(sale.cashierName || '-')}</div>
            <div><strong>মোট আইটেম:</strong> ${(sale.items || []).length} টি</div>
            <div><strong>অবস্থা:</strong> ${due > 0 ? '<span style="color:#b91c1c;font-weight:700;">বাকি আছে</span>' : '<span style="color:#047857;font-weight:700;">পরিশোধিত</span>'}</div>
          </div>
        </div>

        <table>
          <thead>
            <tr>
              <th>#</th>
              <th>ওষুধের নাম</th>
              <th style="text-align:center;">পরিমাণ</th>
              <th style="text-align:right;">একক দাম</th>
              <th style="text-align:right;">মোট</th>
            </tr>
          </thead>
          <tbody>
            ${rowsHtml || '<tr><td colspan="5" style="text-align:center;">কোনো আইটেম নেই</td></tr>'}
          </tbody>
        </table>

        <div class="summary">
          <div class="box"><small>সাবটোটাল</small><strong style="color:#374151;">${money(sale.subtotal ?? total)}</strong></div>
          <div class="box"><small>ছাড় (Discount)</small><strong style="color:#7c3aed;">-${money(sale.discount)}</strong></div>
          <div class="box b-total"><small>সর্বমোট বিল</small><strong>${money(total)}</strong></div>
          <div class="box b-paid"><small>পরিশোধ</small><strong>${money(paid)}</strong></div>
          <div class="box b-due"><small>বাকি</small><strong>${money(due)}</strong></div>
        </div>

        <div class="notice">
          ✅ <strong>বিক্রিত ওষুধ ৭ দিনের মধ্যে রিপ্লেসমেন্ট</strong> করা যাবে (রসিদ সঙ্গে আনতে হবে)।<br/>
          🙏 <strong>বাকি চেয়ে লজ্জা দিবেন না।</strong>
        </div>

        <div class="thanks">আমাদের ফার্মেসি থেকে কেনাকাটার জন্য ধন্যবাদ! সুস্থ থাকুন।</div>

        <div class="footer">
          <span>ক্রেতার স্বাক্ষর: ____________________</span>
          <span>বিক্রেতার স্বাক্ষর: ____________________</span>
        </div>
        <script>window.onload = function () { window.print(); };</script>
      </body>
    </html>
  `);
  win.document.close();
  return true;
};
