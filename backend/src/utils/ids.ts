import crypto from 'crypto';

export function makeCode(prefix: string): string {
  const rand = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `${prefix}-${new Date().getUTCFullYear()}-${rand}`;
}

export const INSTALLATION_CODE_PREFIX = {
  COLD_STORAGE: 'CS',
  WATER_PUMP: 'WP',
};

export const MAINTENANCE_CODE_PREFIX = 'MNT';
export const LOAN_CODE_PREFIX = 'LOAN';
