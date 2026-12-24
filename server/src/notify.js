// Notifications, login log, live stream and Resend email. Nothing here may break a request:
// every hook swallows its own errors.
import { EventEmitter } from 'node:events';
import { prisma } from './db.js';
import { capi } from './meta.js';

export const bus = new EventEmitter();
bus.setMaxListeners(200);

const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = (pence, cur = 'GBP') => new Intl.NumberFormat('en-US', { style: 'currency', currency: cur }).format(pence / 100);
const SITE = () => process.env.CLIENT_URL || 'http://localhost:5173';
const BRAND = 'Pawvilla';

export const emailConfigured = () => Boolean(process.env.RESEND_API_KEY);
export const emailSettings = () => ({
  configured: emailConfigured(),
  from: process.env.RESEND_FROM || `${BRAND} <onboarding@resend.dev>`,
  adminTo: process.env.ADMIN_NOTIFY_EMAIL || null,
});

function wrap(title, inner) {
  return `<div style="background:#f8f6ef;padding:24px;font-family:Arial,Helvetica,sans-serif;color:#34433e"><div style="max-width:560px;margin:0 auto;background:#fff;border-radius:14px;overflow:hidden"><div style="background:#0a2f0f;padding:18px 24px;color:#fff;font-size:20px;font-weight:bold">${BRAND}</div><div style="padding:24px"><h2 style="margin:0 0 12px;color:#1b2a26;font-size:20px">${esc(title)}</h2>${inner}</div><div style="padding:14px 24px;background:#f8f6ef;color:#66756f;font-size:12px">Sent by ${BRAND}. ${esc(SITE())}</div></div></div>`;
}

// Resend: https://resend.com/docs/api-reference/emails/send-email
export async function sendEmail({ to, subject, html, replyTo }) {
  if (!emailConfigured()) return { skipped: true };
  if (!to || (Array.isArray(to) && !to.length)) return { skipped: true };
  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: emailSettings().from, to: Array.isArray(to) ? to : [to], subject, html, ...(replyTo ? { reply_to: replyTo } : {}) }),
      signal: AbortSignal.timeout(10000),
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) { console.error('Resend error', res.status, body?.message || body); return { error: body?.message || `Resend returned ${res.status}` }; }
    return { id: body.id };
  } catch (e) { console.error('Resend request failed', e.message); return { error: e.message }; }
}

const toAdmin = (subject, title, inner) => { const to = emailSettings().adminTo; return to ? sendEmail({ to, subject: `[${BRAND}] ${subject}`, html: wrap(title, inner) }) : null; };

export async function notify({ type, title, body = '', link = null, meta = null }) {
  try {
    const n = await prisma.notification.create({ data: { type, title, body, link, meta } });
    bus.emit('notification', n);
    return n;
  } catch (e) { console.error('notify failed:', e.message); return null; }
}

const clientIp = (req) => (req.ip || req.socket?.remoteAddress || '').replace('::ffff:', '') || null;

async function recordLogin(req, { user, email, success, method = 'password' }) {
  try {
    const ev = await prisma.loginEvent.create({ data: { userId: user?.id || null, email: String(email || '').toLowerCase(), success, method, ip: clientIp(req), userAgent: String(req.headers['user-agent'] || '').slice(0, 300) } });
    bus.emit('login', ev);
    if (!success) {
      const since = new Date(Date.now() - 15 * 60 * 1000);
      const fails = await prisma.loginEvent.count({ where: { email: ev.email, success: false, createdAt: { gte: since } } });
      if (fails === 5) await notify({ type: 'security', title: 'Repeated failed sign-ins', body: `${ev.email} had 5 failed attempts in 15 minutes (IP ${ev.ip || 'unknown'}).`, link: '/admin/logins' });
    } else if (user && ['ADMIN', 'STAFF'].includes(user.role)) {
      await notify({ type: 'login', title: `${user.role === 'ADMIN' ? 'Admin' : 'Staff'} sign-in`, body: `${user.email} signed in from ${ev.ip || 'unknown IP'}.`, link: '/admin/logins' });
    }
  } catch (e) { console.error('login log failed:', e.message); }
}

const safe = (fn) => (...a) => { Promise.resolve().then(() => fn(...a)).catch((e) => console.error('hook failed:', e.message)); };

export const hooks = {
  login: safe((req, x) => recordLogin(req, x)),
  registered: safe(async (req, user, method = 'password') => {
    await recordLogin(req, { user, email: user.email, success: true, method: method === 'google' ? 'google' : 'register' });
    await notify({ type: 'user', title: 'New customer', body: `${user.firstName} ${user.lastName} (${user.email}) joined${method === 'google' ? ' with Google' : ''}.`, link: '/admin/users' });
    await sendEmail({ to: user.email, subject: `Welcome to ${BRAND}`, html: wrap(`Welcome, ${user.firstName || 'there'}`, `<p>Your account is ready. You can now save pets, send enquiries and reserve online.</p><p><a href="${esc(SITE())}/pets" style="background:#14501f;color:#fff;padding:12px 22px;border-radius:999px;text-decoration:none;display:inline-block">Browse pets</a></p>`) });
  }),
  enquiry: safe(async (e, req) => {
    capi(req, { name: 'Lead', attribution: e.attribution, email: e.email, phone: e.phone, firstName: String(e.name).split(' ')[0], custom: { content_category: 'enquiry' } });
    const l = e.listingId ? await prisma.listing.findUnique({ where: { id: e.listingId }, select: { title: true } }) : null;
    await notify({ type: 'enquiry', title: l ? `Enquiry about ${l.title}` : 'New enquiry', body: `${e.name}: ${e.message.slice(0, 140)}`, link: '/admin/enquiries' });
    await toAdmin(`New enquiry${l ? ` about ${l.title}` : ''}`, 'New enquiry', `<p><b>${esc(e.name)}</b> &lt;${esc(e.email)}&gt;${e.phone ? ` · ${esc(e.phone)}` : ''}</p><p style="white-space:pre-wrap">${esc(e.message)}</p>`);
    await sendEmail({ to: e.email, subject: `We received your enquiry${l ? ` about ${l.title}` : ''}`, html: wrap('Thanks for getting in touch', `<p>Hi ${esc(e.name)}, we have your message and will reply soon.</p><p style="white-space:pre-wrap;color:#66756f">${esc(e.message)}</p>`) });
  }),
  contact: safe(async (e, req) => {
    capi(req, { name: 'Lead', attribution: e.attribution, email: e.email, firstName: String(e.name).split(' ')[0], custom: { content_category: 'contact' } });
    const seller = /^Seller application/i.test(e.message);
    await notify({ type: seller ? 'seller' : 'enquiry', title: seller ? 'Seller application' : 'New contact message', body: `${e.name}: ${e.message.replace(/\s+/g, ' ').slice(0, 140)}`, link: '/admin/enquiries' });
    await toAdmin(seller ? 'New seller application' : 'New contact message', seller ? 'Seller application' : 'Contact message', `<p><b>${esc(e.name)}</b> &lt;${esc(e.email)}&gt;</p><p style="white-space:pre-wrap">${esc(e.message)}</p>`);
    await sendEmail({ to: e.email, subject: seller ? 'We received your seller application' : 'We received your message', html: wrap('Thank you', `<p>Hi ${esc(e.name)}, we have your ${seller ? 'application' : 'message'} and will be in touch.</p>`) });
  }),
  newsletter: safe((email) => notify({ type: 'newsletter', title: 'Newsletter signup', body: email, link: '/admin' })),
  orderCreated: safe((o) => notify({ type: 'order', title: `New order ${o.reference}`, body: `${o.listing?.title}: ${money(o.amountPence, o.currency)} via ${o.method === 'CARD' ? 'card' : 'Bitcoin'} (awaiting payment).`, link: '/admin/orders' })),
  orderPaid: safe(async (o, req) => {
    // Demo-mode orders are not real sales, so they are never sent to Meta.
    if (!o.demo) capi(req, { name: 'Purchase', attribution: o.attribution, email: o.billing?.email, phone: o.billing?.phone, firstName: String(o.billing?.name || '').split(' ')[0], custom: { value: o.amountPence / 100, currency: o.currency, content_ids: [o.listingId], content_type: 'product', order_id: o.reference } });
    await notify({ type: 'payment', title: `Payment received ${o.reference}`, body: `${o.listing?.title}: ${money(o.amountPence, o.currency)} via ${o.method === 'CARD' ? 'card' : 'Bitcoin'}.`, link: '/admin/orders' });
    await toAdmin(`Payment received ${o.reference}`, 'Payment received', `<p><b>${esc(o.listing?.title)}</b></p><p>${money(o.amountPence, o.currency)} (${o.plan === 'full' ? 'paid in full' : 'deposit'}) via ${o.method === 'CARD' ? 'card' : 'Bitcoin'}.</p><p>Buyer: ${esc(o.billing?.name)} &lt;${esc(o.billing?.email)}&gt;</p>`);
    if (o.billing?.email) await sendEmail({ to: o.billing.email, subject: `Your ${BRAND} receipt ${o.reference}`, html: wrap('Payment received', `<p>Hi ${esc(o.billing.name)}, thank you. Here is your receipt.</p><table style="width:100%;border-collapse:collapse"><tr><td style="padding:6px 0;color:#66756f">Reference</td><td style="text-align:right"><b>${esc(o.reference)}</b></td></tr><tr><td style="padding:6px 0;color:#66756f">Pet</td><td style="text-align:right">${esc(o.listing?.title)}</td></tr><tr><td style="padding:6px 0;color:#66756f">Paid</td><td style="text-align:right"><b>${money(o.amountPence, o.currency)}</b> (${o.plan === 'full' ? 'in full' : 'deposit'})</td></tr></table><p style="color:#66756f;font-size:13px">The seller will contact you to arrange the next steps.</p>`) });
  }),
  review: safe((req, listingTitle, rating, comment) => notify({ type: 'review', title: `${rating}-star review`, body: `${req.session.user.firstName || 'A customer'} on ${listingTitle}${comment ? `: ${comment.slice(0, 120)}` : ''}`, link: '/admin/reviews' })),
};
