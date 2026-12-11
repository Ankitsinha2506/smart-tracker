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
function recoveryShell({ title, subtitle, content, logoUrl, maxWidth = 640, footer = 'This is an automated payment reminder from Nexus Corporate Training Center. If you have already paid, please contact our team with your payment confirmation.' }) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0;padding:32px 12px;background:#f3f6fb;font-family:Arial,Helvetica,sans-serif;color:#17243a"><table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr><td align="center"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:${maxWidth}px;border:1px solid #e2e8f0;border-radius:16px;background:#ffffff;overflow:hidden"><tr><td style="padding:24px 32px;background:#12233f">${logoMarkup(logoUrl)}<div style="margin-top:18px;color:#bfdbfe;font-size:11px;font-weight:700;letter-spacing:1.5px;text-transform:uppercase">BD Recovery</div><h1 style="margin:7px 0 0;color:#ffffff;font-size:25px;line-height:1.25">${escapeHtml(title)}</h1><p style="margin:8px 0 0;color:#cbd5e1;font-size:14px;line-height:1.6">${escapeHtml(subtitle)}</p></td></tr><tr><td style="padding:26px 24px">${content}</td></tr><tr><td style="padding:18px 32px;background:#f8fafc;border-top:1px solid #e8edf4;color:#64748b;font-size:12px;line-height:1.6">${escapeHtml(footer)}</td></tr></table></td></tr></table></body></html>`;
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
const formatDateIST = (value) => value
  ? new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', year: 'numeric' }).format(new Date(value))
  : '—';
const formatDueDate = (value) => value
  ? new Intl.DateTimeFormat('en-IN', { timeZone: 'UTC', day: '2-digit', month: 'short', year: 'numeric' }).format(new Date(value))
  : '—';

export function recoveryOwnerEmail({ total, paid, pending, candidates, logoUrl }) {
  const reportDate = new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'long' }).format(new Date());
  const textLines = candidates.length
    ? candidates.map((c, i) => {
        const instText = (c.installments || []).length
          ? c.installments.map((inst) => `${inst.label}: ${moneyIN(inst.amount)} (${inst.date ? formatDateIST(inst.date) : 'Opening'})`).join('; ')
          : 'No installments yet';
        const lastText = c.lastPaymentAmount > 0
          ? `${moneyIN(c.lastPaymentAmount)} on ${formatDateIST(c.lastPaymentDate)}`
          : 'No payments yet';
        return `${i + 1}. ${c.name} (${c.company || 'NA'}) | Total: ${moneyIN(c.totalAmount)} | Paid: ${moneyIN(c.paidAmount)} | Pending: ${moneyIN(c.pendingAmount)} | Due: ${formatDueDate(c.dueDate)} (${c.status}) | Last Payment: ${lastText} | Installments: ${instText}`;
      }).join('\n')
    : 'No pending candidates.';

  const text = `Nexus Corporate Training Center\nBD Recovery Detailed Payment Report as of ${reportDate}\n\nTotal Receivable: ${moneyIN(total)} | Total Collected: ${moneyIN(paid)} | Total Pending: ${moneyIN(pending)}\n\nCandidates with outstanding balances (${candidates.length}):\n${textLines}`;

  const rows = candidates.length
    ? candidates.map((candidate, index) => {
        const installmentsHtml = (candidate.installments || []).length
          ? candidate.installments.map((inst) =>
              `<div style="font-size:11px;color:#475569;line-height:1.45"><strong>${escapeHtml(inst.label)}:</strong> ${moneyIN(inst.amount)}${inst.date ? ` <span style="color:#64748b">(${escapeHtml(formatDateIST(inst.date))})</span>` : ''}</div>`,
            ).join('')
          : '<div style="font-size:11px;color:#94a3b8">No payments yet</div>';
        const lastPayHtml = candidate.lastPaymentAmount > 0
          ? `<div style="font-weight:700;color:#0f172a">${moneyIN(candidate.lastPaymentAmount)}</div><div style="font-size:11px;color:#64748b">${escapeHtml(formatDateIST(candidate.lastPaymentDate))}</div>`
          : '<span style="font-size:11px;color:#94a3b8">—</span>';
        const statusColor = candidate.status === 'Overdue' ? '#dc2626' : '#b45309';
        return `<tr style="${index % 2 === 1 ? 'background:#f8fafc' : ''}">
          <td valign="top" style="padding:10px 8px;border-bottom:1px solid #e2e8f0;color:#64748b;font-size:12px">${index + 1}</td>
          <td valign="top" style="padding:10px 8px;border-bottom:1px solid #e2e8f0">
            <div style="color:#0f172a;font-weight:700;font-size:13px">${escapeHtml(candidate.name)}</div>
            <div style="color:#64748b;font-size:11px;margin-top:2px">${escapeHtml(candidate.mobile || '')}${candidate.company ? ` · ${escapeHtml(candidate.company)}` : ''}</div>
          </td>
          <td valign="top" align="right" style="padding:10px 8px;border-bottom:1px solid #e2e8f0;color:#334155;font-size:12px;white-space:nowrap">${moneyIN(candidate.totalAmount)}</td>
          <td valign="top" style="padding:10px 8px;border-bottom:1px solid #e2e8f0">
            <div style="color:#047857;font-weight:700;font-size:12px;margin-bottom:3px">Paid: ${moneyIN(candidate.paidAmount)}</div>
            ${installmentsHtml}
          </td>
          <td valign="top" style="padding:10px 8px;border-bottom:1px solid #e2e8f0;font-size:12px;white-space:nowrap">${lastPayHtml}</td>
          <td valign="top" align="right" style="padding:10px 8px;border-bottom:1px solid #e2e8f0;color:#dc2626;font-weight:700;font-size:13px;white-space:nowrap">${moneyIN(candidate.pendingAmount)}</td>
          <td valign="top" style="padding:10px 8px;border-bottom:1px solid #e2e8f0;white-space:nowrap">
            <div style="color:#0f172a;font-weight:600;font-size:12px">${escapeHtml(formatDueDate(candidate.dueDate))}</div>
            <div style="color:${statusColor};font-weight:700;font-size:11px;margin-top:2px">${escapeHtml(candidate.status || 'Pending')}</div>
          </td>
        </tr>`;
      }).join('')
    : '<tr><td colspan="7" style="padding:18px 10px;color:#64748b;text-align:center">No candidates have pending payments.</td></tr>';

  const content = `<p style="margin:0 0 14px;color:#334155;font-size:14px;line-height:1.6">As of <strong>${escapeHtml(reportDate)}</strong>, <strong>${candidates.length}</strong> candidate${candidates.length === 1 ? ' has' : 's have'} an outstanding placement fee balance. Complete installment history, last payment details, and due dates are listed below:</p>
  <p style="margin:0 0 18px;color:#1e293b;font-size:13px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:10px 14px">
    <strong>Total Receivable:</strong> ${moneyIN(total)} &nbsp;|&nbsp; <strong style="color:#047857">Collected:</strong> ${moneyIN(paid)} &nbsp;|&nbsp; <strong style="color:#dc2626">Pending to Pay:</strong> ${moneyIN(pending)}
  </p>
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border:1px solid #cbd5e1;border-radius:10px;overflow:hidden;border-collapse:collapse">
    <thead>
      <tr style="background:#1e293b;color:#ffffff">
        <th align="left" style="padding:10px 8px;font-size:11px">#</th>
        <th align="left" style="padding:10px 8px;font-size:11px">CANDIDATE</th>
        <th align="right" style="padding:10px 8px;font-size:11px">TOTAL FEE</th>
        <th align="left" style="padding:10px 8px;font-size:11px">PAID &amp; INSTALLMENTS</th>
        <th align="left" style="padding:10px 8px;font-size:11px">LAST PAYMENT</th>
        <th align="right" style="padding:10px 8px;font-size:11px">TO PAY</th>
        <th align="left" style="padding:10px 8px;font-size:11px">DUE DATE</th>
      </tr>
    </thead>
    <tbody>
      ${rows}
      <tr style="background:#eef2ff;font-weight:700">
        <td colspan="2" style="padding:11px 8px;color:#1e1b4b;font-size:12px">TOTALS (${candidates.length} candidates)</td>
        <td align="right" style="padding:11px 8px;color:#1e1b4b;font-size:12px;white-space:nowrap">${moneyIN(total)}</td>
        <td style="padding:11px 8px;color:#047857;font-size:12px;white-space:nowrap">${moneyIN(paid)}</td>
        <td style="padding:11px 8px"></td>
        <td align="right" style="padding:11px 8px;color:#dc2626;font-size:13px;white-space:nowrap">${moneyIN(pending)}</td>
        <td style="padding:11px 8px"></td>
      </tr>
    </tbody>
  </table>`;
  return { subject: 'Outstanding placement fees · Nexus Corporate Training Center', text, html: recoveryShell({ title: 'BD Recovery — Detailed Payment Report', subtitle: reportDate, content, logoUrl, maxWidth: 840, footer: 'Prepared for management by Nexus Corporate Training Center.' }) };
}
