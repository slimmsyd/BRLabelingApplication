/**
 * Round-assignment access control.
 *
 * ─────────────────────────────────────────────────────────────────────────
 *  WHO CAN ASSIGN / RE-ASSIGN / UNASSIGN ROUNDS TO OTHER PEOPLE.
 *  This list is the WHOLE control surface:
 *    • To grant someone  → add their email below.
 *    • To revoke someone → delete (or comment out) their line.
 *  Keep emails lowercase. After editing, redeploy for it to take effect.
 * ─────────────────────────────────────────────────────────────────────────
 *
 * Note: this does NOT affect labelers picking up their OWN unassigned rounds —
 * that stays open to everyone. It only governs assigning rounds to other users
 * (and removing assignments).
 */
export const ROUND_ASSIGNERS: string[] = [
  'syd@boxraw.com', // Sydney
  'hueman@boxraw.com', // hue
  // 'olly@boxraw.com', // Olly — revoked (re-add this line to give it back)
];

/**
 * ⚠️ FLAGGED: HARDCODED ADMIN ALLOWLIST ⚠️
 *
 * These people are treated as ADMIN everywhere in the app (same rights as
 * users whose User.accountType is `ADMIN`), even if their database row or the
 * external accounts API says LABELER/QUALITY_CONTROL.
 *
 * To grant / revoke admin access manually, edit this array. Keep emails
 * lowercase. Redeploy (or restart dev) after editing.
 *
 * NOTE: the email below was added from a chat request written as
 * "ben@boxrawlabs" — assumed to be `ben@boxrawlabs.com`. Verify it before
 * relying on it in production. Ben also still needs a User row to log in
 * (signup currently only accepts @boxraw.com addresses).
 */
export const HARDCODED_ADMIN_EMAILS: string[] = [
  'ben@boxrawlabs.com', // Ben — manually granted ADMIN (FLAG: verify domain)
];

/**
 * True if the given email is allowed to assign / re-assign / unassign rounds.
 * Used by both the API routes (server enforcement) and the UI (control visibility).
 */
export function canAssignRounds(email?: string | null): boolean {
  if (!email) return false;
  return ROUND_ASSIGNERS.includes(email.trim().toLowerCase());
}

/** True if the email is in the hardcoded admin allowlist. */
export function isHardcodedAdmin(email?: string | null): boolean {
  if (!email) return false;
  return HARDCODED_ADMIN_EMAILS.includes(email.trim().toLowerCase());
}

/**
 * True if the user has full admin rights: either their account role is
 * `ADMIN` or their email is on the hardcoded allowlist above.
 */
export function isAdminUser(
  user: { accountType?: string | null; email?: string | null } | null | undefined
): boolean {
  if (!user) return false;
  return user.accountType === 'ADMIN' || isHardcodedAdmin(user.email);
}

/** True if the user is an admin (see isAdminUser) or a QC reviewer. */
export function isAdminOrQCUser(
  user: { accountType?: string | null; email?: string | null } | null | undefined
): boolean {
  if (!user) return false;
  return isAdminUser(user) || user.accountType === 'QUALITY_CONTROL';
}
