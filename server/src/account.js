// Signed-in account features: profile photo, password change, email preferences, deletion request.
import argon2 from 'argon2';
import multer from 'multer';
import { prisma } from './db.js';
import { requireAuth } from './middleware.js';
import { saveImage, removeFile } from './uploads.js';
import { passwordProblem } from './passwords.js';
import { notify } from './notify.js';

const avatarUpload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024, files: 1 } });
const wrap = (fn) => async (req, res, next) => { try { await fn(req, res); } catch (e) { next(e); } };
const publicUser = (u, session) => ({ id: u.id, email: u.email, firstName: u.firstName, lastName: u.lastName, role: u.role, avatarUrl: u.avatarUrl || null, marketingOptIn: Boolean(u.marketingOptIn), mustChange: session?.mustChange || undefined });

export default function mountAccount(router) {
  router.post('/me/avatar', requireAuth, (req, res, next) => avatarUpload.single('avatar')(req, res, (err) => err ? res.status(400).json({ error: err.code === 'LIMIT_FILE_SIZE' ? 'The photo must be 5 MB or smaller.' : 'Upload failed. Please try again.' }) : next()), wrap(async (req, res) => {
    if (!req.file) return res.status(400).json({ error: 'Choose a photo first.' });
    let key; try { key = await saveImage(req.file); } catch (e) { return res.status(e.status || 400).json({ error: e.message }); }
    const me = await prisma.user.findUnique({ where: { id: req.session.user.id } });
    const user = await prisma.user.update({ where: { id: me.id }, data: { avatarUrl: key } });
    await removeFile(me.avatarUrl);
    req.session.user = { ...req.session.user, avatarUrl: key };
    res.json({ data: { user: publicUser(user, req.session.user) } });
  }));
  router.delete('/me/avatar', requireAuth, wrap(async (req, res) => {
    const me = await prisma.user.findUnique({ where: { id: req.session.user.id } });
    const user = await prisma.user.update({ where: { id: me.id }, data: { avatarUrl: null } });
    await removeFile(me.avatarUrl); req.session.user = { ...req.session.user, avatarUrl: null };
    res.json({ data: { user: publicUser(user, req.session.user) } });
  }));
  router.post('/me/password', requireAuth, wrap(async (req, res) => {
    const { currentPassword = '', newPassword = '' } = req.body || {};
    const me = await prisma.user.findUnique({ where: { id: req.session.user.id } });
    if (!me || !(await argon2.verify(me.passwordHash, String(currentPassword)).catch(() => false))) return res.status(400).json({ error: 'Your current password is not correct.' });
    const problem = passwordProblem(newPassword); if (problem) return res.status(400).json({ error: problem });
    if (String(newPassword) === String(currentPassword)) return res.status(400).json({ error: 'Choose a password different from the current one.' });
    await prisma.user.update({ where: { id: me.id }, data: { passwordHash: await argon2.hash(String(newPassword), { type: argon2.argon2id }) } });
    const { mustChange, ...rest } = req.session.user; req.session.user = rest;
    res.json({ data: { user: publicUser(me, req.session.user) } });
  }));
  router.patch('/me/preferences', requireAuth, wrap(async (req, res) => {
    const user = await prisma.user.update({ where: { id: req.session.user.id }, data: { marketingOptIn: req.body?.marketingOptIn === true } });
    res.json({ data: { user: publicUser(user, req.session.user) } });
  }));
  router.post('/me/delete-request', requireAuth, wrap(async (req, res) => {
    const user = await prisma.user.update({ where: { id: req.session.user.id }, data: { deleteRequestedAt: new Date() } });
    await notify({ type: 'user', title: 'Account deletion requested', body: `${user.firstName} ${user.lastName} (${user.email}) asked to delete their account.`, link: '/admin/users' });
    res.json({ data: { requested: true } });
  }));
}
