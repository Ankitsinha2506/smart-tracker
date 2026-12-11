import { Router } from 'express';
import * as controller from '../controllers/recovery.controller.js';
import { authenticate, authorize } from '../middlewares/auth.middleware.js';
import { USER_ROLES } from '../constants/domain.constants.js';
import { validate } from '../middlewares/validate.middleware.js';
import Joi from 'joi';
import { ApiError } from '../utils/ApiError.js';
export const recoveryRouter = Router();
recoveryRouter.get('/payment-qr', controller.paymentQr);
recoveryRouter.use(authenticate);
recoveryRouter.post('/transfer/:studentId', authorize(USER_ROLES.ADMIN), validate(Joi.object({ studentId: Joi.string().hex().length(24).required() }), 'params'), validate(Joi.object({ company: Joi.string().trim().min(1).max(160).required(), totalAmount: Joi.number().min(0).required(), advancePaidAmount: Joi.number().min(0).required(), dueDate: Joi.date().required() }).custom((value, helpers) => value.advancePaidAmount > value.totalAmount ? helpers.error('any.invalid') : value)), controller.transferPlacedStudent);
recoveryRouter.get('/', authorize(USER_ROLES.ADMIN, USER_ROLES.BD_RECOVERY), controller.list);
const alertAccess = (req, res, next) => {
  if (req.user.role === USER_ROLES.ADMIN || (req.user.role === USER_ROLES.BD_RECOVERY && req.user.recoveryAlerts)) return next();
  return next(new ApiError(403, 'BD alert access is required'));
};
recoveryRouter.get('/alerts/logs', alertAccess, controller.logs);
recoveryRouter.get('/export/pdf', authorize(USER_ROLES.ADMIN, USER_ROLES.BD_RECOVERY), (req, res, next) => {
  if (req.query.section === 'alerts') return alertAccess(req, res, next);
  return next();
}, controller.exportPdf);
recoveryRouter.get('/activity', authorize(USER_ROLES.ADMIN), controller.activity);
recoveryRouter.post('/:id/remarks', authorize(USER_ROLES.ADMIN, USER_ROLES.BD_RECOVERY),
  validate(Joi.object({ id: Joi.string().hex().length(24).required() }), 'params'),
  validate(Joi.object({ text: Joi.string().trim().max(1000).required() })), controller.remark);
recoveryRouter.post('/alerts', alertAccess, validate(Joi.object({ type: Joi.string().valid('all', 'students', 'owner').default('all'), channel: Joi.string().valid('email', 'whatsapp').required(), recipients: Joi.when('type', { is: 'owner', then: Joi.array().items(Joi.string().trim().lowercase().email()).min(1), otherwise: Joi.forbidden() }), candidateId: Joi.when('type', { is: 'owner', then: Joi.forbidden(), otherwise: Joi.string().hex().length(24) }) })), controller.alerts);
recoveryRouter.post('/alerts/logs/:id/retry', alertAccess, controller.retry);
recoveryRouter.patch(
  '/:id/due-alert',
  (req, res, next) => {
    if (req.user.role === USER_ROLES.ADMIN || (req.user.role === USER_ROLES.BD_RECOVERY && (req.user.recoveryAlerts || req.user.recoveryAccess === 'read_write'))) return next();
    return next(new ApiError(403, 'BD alert or write access is required'));
  },
  validate(Joi.object({ id: Joi.string().hex().length(24).required() }), 'params'),
  validate(Joi.object({ enabled: Joi.boolean().required() })),
  controller.toggleDueAlert,
);
const recoveryWrite = (req, res, next) => {
  if (req.user.role === USER_ROLES.ADMIN || (req.user.role === USER_ROLES.BD_RECOVERY && req.user.recoveryAccess === 'read_write')) return next();
  return next(new ApiError(403, 'Read/write BD Recovery access is required'));
};
recoveryRouter.use(recoveryWrite);
const recoveryId = Joi.object({ id: Joi.string().hex().length(24).required() });
const candidate = Joi.object({ name: Joi.string().trim().min(1).max(120).required(), surname: Joi.string().trim().min(1).max(120).required(), mobile: Joi.string().pattern(/^\d{10}$/).required(), email: Joi.string().email().required(), technology: Joi.string().trim().min(1).max(100).required(), selectedDate: Joi.date().required(), company: Joi.string().trim().min(1).max(160).required(), totalAmount: Joi.number().min(0).required(), advancePaidAmount: Joi.number().min(0).required(), dueDate: Joi.date().required() }).custom((value, helpers) => value.advancePaidAmount > value.totalAmount ? helpers.error('any.invalid') : value);
recoveryRouter.post('/import', validate(Joi.object({ rows: Joi.array().items(Joi.object().unknown(true)).min(1).max(50).required() })), controller.importCandidates);
recoveryRouter.post('/', validate(candidate), controller.create);
recoveryRouter.patch('/:id', validate(recoveryId, 'params'), validate(candidate.keys({ advancePaidAmount: Joi.number().min(0).optional(), installmentAmount: Joi.number().min(0.01).optional() })), controller.update);
recoveryRouter.delete('/:id', validate(recoveryId, 'params'), controller.remove);
const paymentParams = Joi.object({ id: Joi.string().hex().length(24).required(), paymentId: Joi.alternatives().try(Joi.string().valid('opening'), Joi.string().hex().length(24)).required() });
recoveryRouter.post('/:id/payments', validate(recoveryId, 'params'), validate(Joi.object({ amount: Joi.number().greater(0).required(), paidAt: Joi.date().optional(), note: Joi.string().max(500).allow('').optional() })), controller.payment);
recoveryRouter.patch('/:id/payments/:paymentId', validate(paymentParams, 'params'), validate(Joi.object({ amount: Joi.number().min(0).required(), paidAt: Joi.date().optional(), note: Joi.string().trim().max(500).allow('').optional() })), controller.updatePayment);
recoveryRouter.delete('/:id/payments/:paymentId', validate(Joi.object({ id: Joi.string().hex().length(24).required(), paymentId: Joi.string().hex().length(24).required() }), 'params'), controller.removePayment);
recoveryRouter.get('/settings', authorize(USER_ROLES.ADMIN), controller.settings);
recoveryRouter.put('/settings', authorize(USER_ROLES.ADMIN), validate(Joi.object({ ownerEmail: Joi.string().email().allow('').optional(), ownerMobile: Joi.string().pattern(/^\d{10}$/).allow('').optional(), paymentMobile: Joi.string().trim().pattern(/^\d{10}$/).allow(''), paymentUpi: Joi.string().trim().max(255).pattern(/^[A-Za-z0-9._-]+@[A-Za-z0-9.-]+$/).allow(''), reminderDay: Joi.number().integer().min(1).max(31), reminderTime: Joi.string().pattern(/^(?:[01]\d|2[0-3]):[0-5]\d$/), autoReminders: Joi.boolean().optional() })), controller.updateSettings);
