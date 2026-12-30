import { canAssignRounds, isAdminUser } from '@/lib/permissions';

export function canImportModelLabels(user: { accountType: string; email: string } | null): boolean {
  if (!user) return false;
  return isAdminUser(user) || canAssignRounds(user.email);
}
