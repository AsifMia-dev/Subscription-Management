import type { UserRole } from '../enums/user-role.enum';

export interface AuthenticatedUser {
  sub: string;
  role: UserRole;
}
