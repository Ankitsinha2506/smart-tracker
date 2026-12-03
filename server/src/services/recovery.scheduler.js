import { runMonthlyAlerts } from './recovery.service.js';
import { logger } from '../config/logger.js';

export function startRecoveryScheduler() {
  const check = async () => {
    try { await runMonthlyAlerts(); } catch (error) { logger.error('BD Recovery scheduled alert failed', { error }); }
  };
  void check();
  return setInterval(check, 60_000);
}
