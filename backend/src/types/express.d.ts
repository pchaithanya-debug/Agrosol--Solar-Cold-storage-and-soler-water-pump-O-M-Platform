import type { UserRole } from '../constants';

declare global {
  namespace Express {
    interface Request {
      cookies?: Record<string, string>;
      user?: {
        id: string;
        role: UserRole;
        name: string;
        email: string;
        active: boolean;
      };
    }
  }
}

export {};
