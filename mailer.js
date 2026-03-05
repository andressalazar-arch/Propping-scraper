// utils/mailer.js — sends email alerts for new unsold properties
const nodemailer = require('nodemailer');

function createTransport() {
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST || 'smtp.gmail.com',
    port: parseInt(process.env.SMTP_PORT || '587'),
    secure: false,
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });
}

function formatPrice(n) {
  return new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP', maximumFractionDigits: 0 }).format(n);
}

function discountPct(guide, estimated) {
  if (!estimated || estimated === 0) return 0;
  return Math.round(((estimated - guide) / estimated) * 100);
}

function buildEmailHtml(properties) {
  const rows = properties.map(p => {
    const disc = discountPct(p.guidPrice, p.estimatedValue);
    const discColor = disc >= 30 ? '#16a34a' : disc >= 20 ? '#d97706' : '#dc2626';
    return `
      <tr style="border-bottom:1px solid #e5e7eb">
        <td style="padding:14px 12px">
          <div style="font-weight:600;color:#111827;margin-bottom:3px">${p.address}</div>
          <div style="font-size:12px;color:#6b7280">${p.auctionHouse} · ${p.region}</div>
          ${p.contact ? `<div style="font-size:12px;color:#2563eb;margin-top:4px">📞 ${p.contact.phone} · ✉️ ${p.contact.email}</div>` : ''}
        </td>
        <td style="padding:14px 12px;text-align:center;white-space:nowrap">
          <div style="font-weight:700;color:#d97706">${formatPrice(p.guidPrice)}</div>
          <div style="font-size:11px;color:#6b7280">guide price</div>
        </td>
        <td style="padding:14px 12px;text-align:center">
          <div style="font-weight:700;color:#111827">${formatPrice(p.estimatedValue || 0)}</div>
          <div style="font-size:11px;color:#6b7280">est. value</div>
        </td>
        <td style="padding:14px 12px;text-align:center">
          <span style="background:${discColor}20;color:${discColor};padding:4px 10px;border-radius:20px;font-weight:700;font-size:13px">-${disc}%</span>
        </td>
        <td style="padding:14px 12px;text-align:center">
          <div style="font-weight:600;color:${p.daysOnMarket > 60 ? '#dc2626' : '#374151'}">${p.daysOnMarket || '?'}d</div>
          <div style="font-size:11px;color:#6b7280">unsold</div>
        </td>
      </tr>
    `;
  }).join('');

  return `
    <!DOCTYPE html>
    <html>
    <head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
    <body style="margin:0;padding:0;background:#f9fafb;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif">
      <div style="max-width:700px;margin:32px auto;background:#fff;border-radius:12px;overflow:hidden;box-shadow:0 4px 24px rgba(0,0,0,0.08)">

        <!-- Header -->
        <div style="background:linear-gradient(135deg,#1a1c23,#2d2f3a);padding:28px 32px;display:flex;align-items:center;gap:14px">
          <div style="background:linear-gradient(135deg,#d4a853,#e8c66a);width:42px;height:42px;border-radius:10px;display:flex;align-items:center;justify-content:center;font-size:22px;flex-shrink:0">🏠</div>
          <div>
            <div style="font-size:22px;font-weight:700;color:#fff;letter-spacing:-0.02em">PropPing Alert</div>
            <div style="font-size:13px;color:#9aa0b0;margin-top:2px">${properties.length} new unsold propert${properties.length === 1 ? 'y' : 'ies'} detected · ${new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</div>
          </div>
        </div>

        <!-- Summary bar -->
        <div style="background:#fffbeb;border-bottom:1px solid #fde68a;padding:14px 32px;display:flex;gap:32px">
          <div><span style="font-size:11px;text-transform:uppercase;letter-spacing:0.05em;color:#92400e">Properties Found</span><br><span style="font-size:20px;font-weight:700;color:#92400e">${properties.length}</span></div>
          <div><span style="font-size:11px;text-transform:uppercase;letter-spacing:0.05em;color:#92400e">Avg. Discount</span><br><span style="font-size:20px;font-weight:700;color:#92400e">${Math.round(properties.reduce((s,p) => s + discountPct(p.guidPrice, p.estimatedValue || 0), 0) / properties.length)}%</span></div>
          <div><span style="font-size:11px;text-transform:uppercase;letter-spacing:0.05em;color:#92400e">Lowest Entry</span><br><span style="font-size:20px;font-weight:700;color:#92400e">${formatPrice(Math.min(...properties.map(p => p.guidPrice || Infinity)))}</span></div>
        </div>

        <!-- Properties table -->
        <div style="padding:0 20px 20px">
          <table style="width:100%;border-collapse:collapse;margin-top:8px">
            <thead>
              <tr style="border-bottom:2px solid #e5e7eb">
                <th style="padding:10px 12px;text-align:left;font-size:11px;text-transform:uppercase;letter-spacing:0.05em;color:#6b7280">Property</th>
                <th style="padding:10px 12px;text-align:center;font-size:11px;text-transform:uppercase;letter-spacing:0.05em;color:#6b7280">Guide</th>
                <th style="padding:10px 12px;text-align:center;font-size:11px;text-transform:uppercase;letter-spacing:0.05em;color:#6b7280">Est. Value</th>
                <th style="padding:10px 12px;text-align:center;font-size:11px;text-transform:uppercase;letter-spacing:0.05em;color:#6b7280">Discount</th>
                <th style="padding:10px 12px;text-align:center;font-size:11px;text-transform:uppercase;letter-spacing:0.05em;color:#6b7280">Unsold</th>
              </tr>
            </thead>
            <tbody>${rows}</tbody>
          </table>
        </div>

        <!-- Footer -->
        <div style="background:#f9fafb;border-top:1px solid #e5e7eb;padding:18px 32px;font-size:12px;color:#9ca3af;text-align:center">
          Sent by PropPing · Automated auction monitor · <a href="mailto:${process.env.SMTP_USER}" style="color:#d97706">Unsubscribe</a>
        </div>
      </div>
    </body>
    </html>
  `;
}

async function sendAlert(properties) {
  if (!process.env.SMTP_USER || !process.env.SMTP_PASS) {
    console.log('⚠️  Email not configured — skipping send. Set SMTP_USER and SMTP_PASS in .env');
    return;
  }

  const transport = createTransport();
  const html = buildEmailHtml(properties);
  const avgDisc = Math.round(properties.reduce((s, p) => s + discountPct(p.guidPrice, p.estimatedValue || 0), 0) / properties.length);

  await transport.sendMail({
    from: `"PropPing" <${process.env.SMTP_USER}>`,
    to: process.env.ALERT_EMAIL || process.env.SMTP_USER,
    subject: `🏠 ${properties.length} new unsold propert${properties.length === 1 ? 'y' : 'ies'} · avg -${avgDisc}% below market`,
    html,
  });

  console.log(`✅ Alert email sent to ${process.env.ALERT_EMAIL || process.env.SMTP_USER}`);
}

async function sendTestEmail() {
  const testProps = [{
    address: '14 Test Street, London, E1 6RF',
    auctionHouse: 'Clive Emson',
    region: 'London',
    guidPrice: 250000,
    estimatedValue: 340000,
    daysOnMarket: 45,
    contact: { phone: '020 1234 5678', email: 'agent@test.com' }
  }];
  await sendAlert(testProps);
}

module.exports = { sendAlert, sendTestEmail };
