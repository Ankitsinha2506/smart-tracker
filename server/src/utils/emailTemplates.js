const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (character) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[character]);

function layout(title, content, logoUrl) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${escapeHtml(title)}</title></head>
<body style="margin:0;padding:24px 12px;background:#f1f5fb;font-family:Arial,Helvetica,sans-serif;color:#18243b">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr><td align="center">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background:#ffffff;border:1px solid #dfe7f2;border-radius:16px;overflow:hidden">
<tr><td style="padding:24px 28px;background:#102342;color:#ffffff;font-size:24px;font-weight:bold">${logoMarkup(logoUrl)}<div style="font-size:12px;font-weight:normal;color:#bdcce2;margin-top:6px">Your placement workspace</div></td></tr>
<tr><td style="padding:32px 28px"><h1 style="margin:0 0 20px;font-size:24px;line-height:1.3">${escapeHtml(title)}</h1>${content}<p style="margin:28px 0 0;font-size:14px;line-height:1.6">Thank you,<br><strong>The Nexus Corporate Training Center team</strong></p></td></tr>
<tr><td style="padding:20px 28px;border-top:1px solid #e5eaf2;color:#64748b;font-size:12px;line-height:1.6">This is an automated security email from Nexus Corporate Training Center. Please do not reply.<br>Never share your password or password reset link with anyone.</td></tr>
</table></td></tr></table></body></html>`;
}

export function passwordResetEmail(url, logoUrl) {
  const safeUrl = escapeHtml(url);
  return {
    subject: 'Reset your Nexus Corporate Training Center password',
    text: `Nexus Corporate Training Center — Reset your password\n\nUse this link to choose a new password: ${url}\n\nThis link expires in 15 minutes. If you did not request this, ignore this email.\n\nThe Nexus Corporate Training Center team\nThis is an automated email. Please do not reply.`,
    html: layout('Reset your password', `<p style="font-size:15px;line-height:1.7;color:#475569">We received a request to reset your Nexus Corporate Training Center password. Use the button below to choose a new one.</p><p style="margin:28px 0"><a href="${safeUrl}" style="display:inline-block;padding:14px 24px;background:#2563eb;color:#ffffff;text-decoration:none;border-radius:8px;font-weight:bold">Reset password</a></p><p style="font-size:14px;line-height:1.7;color:#475569">This link expires in <strong>15 minutes</strong>. If you didn't request a reset, you can ignore this email.</p><p style="font-size:12px;line-height:1.7;color:#64748b;word-break:break-all">Button not working? Copy this link into your browser:<br><a href="${safeUrl}" style="color:#2563eb">${safeUrl}</a></p>`, logoUrl),
  };
}

const moneyIN = (value) => `₹${Number(value || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
const logoMarkup = (url) => `<table role="presentation" cellspacing="0" cellpadding="0"><tr><td style="background:#fff;padding:8px 12px;border-radius:6px"><img src="${escapeHtml(url)}" alt="Nexus Corporate Training Center" width="144" height="48" style="display:block"></td></tr></table><div style="margin-top:10px;font-size:18px;font-weight:bold;color:#fff">Nexus Corporate Training Center</div>`;
function recoveryShell({ title, subtitle, content, logoUrl, footer = 'This is an automated payment reminder from Nexus Corporate Training Center. If you have already paid, please contact our team with your payment confirmation.' }) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0;padding:32px 12px;background:#f3f6fb;font-family:Arial,Helvetica,sans-serif;color:#17243a"><table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr><td align="center"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:640px;border:1px solid #e2e8f0;border-radius:16px;background:#ffffff;overflow:hidden"><tr><td style="padding:24px 32px;background:#12233f">${logoMarkup(logoUrl)}<div style="margin-top:18px;color:#bfdbfe;font-size:11px;font-weight:700;letter-spacing:1.5px;text-transform:uppercase">BD Recovery</div><h1 style="margin:7px 0 0;color:#ffffff;font-size:25px;line-height:1.25">${escapeHtml(title)}</h1><p style="margin:8px 0 0;color:#cbd5e1;font-size:14px;line-height:1.6">${escapeHtml(subtitle)}</p></td></tr><tr><td style="padding:30px 32px">${content}</td></tr><tr><td style="padding:18px 32px;background:#f8fafc;border-top:1px solid #e8edf4;color:#64748b;font-size:12px;line-height:1.6">${escapeHtml(footer)}</td></tr></table></td></tr></table></body></html>`;
}
function amountCard(label, value, color = '#12233f') {
  return `<td width="33.33%" style="padding:6px"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border:1px solid #e5eaf1;border-radius:10px"><tr><td style="padding:12px 10px"><div style="font-size:11px;color:#64748b">${label}</div><div style="margin-top:6px;color:${color};font-size:16px;font-weight:700">${moneyIN(value)}</div></td></tr></table></td>`;
}
export function recoveryStudentEmail({ name, total, paid, pending, paymentDetails }) {
  const text = `Dear ${name},

Our records show an outstanding balance of ${moneyIN(pending)} for your placement services.

Total placement fee: ${moneyIN(total)}
Amount received: ${moneyIN(paid)}
Outstanding balance: ${moneyIN(pending)}

Payment details
${paymentDetails}

If you have already paid, please share your transaction reference with our team so we can update your account.

Kind regards,
Nexus Corporate Training Center`;

  return { text };
}
export function recoveryOwnerEmail({ total, paid, pending, candidates, logoUrl }) {
  const reportDate = new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'long' }).format(new Date());
  const text = `Nexus Corporate Training Center\nOutstanding placement fees as of ${reportDate}\n\nTotal amount: ${moneyIN(total)}\nPaid amount: ${moneyIN(paid)}\nPending amount: ${moneyIN(pending)}\n\nCandidates with outstanding balances (${candidates.length}):\n${candidates.length ? candidates.map((c, i) => `${i + 1}. ${c.name} — ${moneyIN(c.pendingAmount)}`).join('\n') : 'No pending candidates.'}`;
  const rows = candidates.length ? candidates.map((candidate, index) => `<tr><td style="padding:11px 10px;border-bottom:1px solid #edf1f6;color:#64748b">${index + 1}</td><td style="padding:11px 10px;border-bottom:1px solid #edf1f6;color:#1e293b;font-weight:600">${escapeHtml(candidate.name)}</td><td align="right" style="padding:11px 10px;border-bottom:1px solid #edf1f6;color:#b45309;font-weight:700;white-space:nowrap">${moneyIN(candidate.pendingAmount)}</td></tr>`).join('') : '<tr><td colspan="3" style="padding:18px 10px;color:#64748b;text-align:center">No candidates have pending payments.</td></tr>';
  const content = `<p style="margin:0 0 20px;color:#334155;font-size:15px;line-height:1.7">As of ${reportDate}, ${candidates.length} candidate${candidates.length === 1 ? ' has' : 's have'} an outstanding balance.</p><table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr>${amountCard('TOTAL RECEIVABLE', total)}${amountCard('TOTAL COLLECTED', paid, '#047857')}${amountCard('TOTAL PENDING', pending, '#b45309')}</tr></table><h2 style="margin:28px 0 10px;color:#17243a;font-size:16px">Candidates with pending balances</h2><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border:1px solid #e5eaf1;border-radius:10px;overflow:hidden"><thead><tr style="background:#f8fafc"><th align="left" style="padding:10px;color:#64748b;font-size:11px">#</th><th align="left" style="padding:10px;color:#64748b;font-size:11px">CANDIDATE</th><th align="right" style="padding:10px;color:#64748b;font-size:11px">PENDING</th></tr></thead><tbody>${rows}</tbody></table>`;
  return { subject: 'Outstanding placement fees · Nexus Corporate Training Center', text, html: recoveryShell({ title: 'Outstanding placement fees', subtitle: reportDate, content, logoUrl, footer: 'Prepared for management by Nexus Corporate Training Center.' }) };
}
