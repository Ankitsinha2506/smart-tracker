import mongoose from 'mongoose';
const schema = new mongoose.Schema({
  key: { type: String, default: 'bd-recovery', unique: true },
  ownerEmail: { type: String, trim: true, lowercase: true, default: '' },
  ownerMobile: { type: String, trim: true, default: '' },
  paymentMobile: { type: String, trim: true, default: '' },
  paymentUpi: { type: String, trim: true, default: '' },
  qrCode: { type: String, default: '' },
  autoReminders: { type: Boolean, default: true },
  reminderDay: { type: Number, min: 1, max: 31, default: 1 },
  reminderTime: { type: String, default: '09:00' },
  lastRunMonth: { type: String, default: '' },
}, { timestamps: true });
export const RecoverySetting = mongoose.model('RecoverySetting', schema);
