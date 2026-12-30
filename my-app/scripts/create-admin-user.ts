/**
 * Create or update an ADMIN user with a known password.
 *
 * Not a secret-storing script: the password must be passed at runtime (env var,
 * --password, or stdin) and is hashed with bcrypt before it touches the DB.
 *
 * Usage:
 *   # create/update admin
 *   ADMIN_PASSWORD='...' npx tsx --env-file=.env scripts/create-admin-user.ts \
 *     --email ben@boxrawlabs.com --username ben
 *
 *   # password via stdin (keeps it out of shell history)
 *   printf '%s' '...' | npx tsx --env-file=.env scripts/create-admin-user.ts \
 *     --email ben@boxrawlabs.com --username ben --password-stdin
 *
 *   # list every ADMIN account (does not require a password)
 *   npx tsx --env-file=.env scripts/create-admin-user.ts --list
 */
import { readFileSync } from 'node:fs';
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { isHardcodedAdmin } from '../src/lib/permissions';

interface Args {
  email?: string;
  username?: string;
  password?: string;
  passwordStdin: boolean;
  list: boolean;
  help: boolean;
}

function parseArgs(argv: string[]): Args {
  const args: Args = { passwordStdin: false, list: false, help: false };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--list') args.list = true;
    else if (arg === '--help' || arg === '-h') args.help = true;
    else if (arg === '--password-stdin') args.passwordStdin = true;
    else if (arg === '--email' || arg === '--username' || arg === '--password') {
      const value = argv[i + 1];
      if (!value || value.startsWith('--')) {
        throw new Error(`${arg} needs a value`);
      }
      i += 1;
      if (arg === '--email') args.email = value;
      if (arg === '--username') args.username = value;
      if (arg === '--password') args.password = value;
    } else {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }
  return args;
}

function printHelp() {
  console.log(`Create or update an ADMIN user.

Options:
  --email <email>       User email (required unless --list)
  --username <name>     Username (defaults to the email local part on create)
  --password <value>    Password (prefer ADMIN_PASSWORD env var or --password-stdin)
  --password-stdin      Read the password from stdin
  --list                List every ADMIN account and exit
  --help                Show this help

Examples:
  ADMIN_PASSWORD='...' npx tsx --env-file=.env scripts/create-admin-user.ts --email ben@boxrawlabs.com --username ben
  npx tsx --env-file=.env scripts/create-admin-user.ts --list`);
}

function resolvePassword(args: Args): string {
  if (args.passwordStdin) {
    return readFileSync(0, 'utf8').replace(/\r?\n$/, '');
  }
  return args.password ?? process.env.ADMIN_PASSWORD ?? '';
}

async function listAdmins(prisma: PrismaClient) {
  const admins = await prisma.user.findMany({
    where: { accountType: 'ADMIN' },
    select: { email: true, username: true, accountType: true },
    orderBy: { email: 'asc' },
  });

  console.log(`ADMIN accounts (${admins.length}):`);
  for (const admin of admins) {
    const flag = isHardcodedAdmin(admin.email) ? ' [hardcoded allowlist]' : '';
    console.log(`  - ${admin.email} (username: ${admin.username})${flag}`);
  }
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    printHelp();
    return;
  }

  const prisma = new PrismaClient();
  try {
    if (args.list) {
      await listAdmins(prisma);
      return;
    }

    const email = args.email?.trim().toLowerCase();
    if (!email) throw new Error('--email is required (or pass --list)');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new Error(`Invalid email address: ${email}`);
    }

    const password = resolvePassword(args);
    if (password.length < 12) {
      throw new Error('Password must be at least 12 characters long.');
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const existing = await prisma.user.findUnique({ where: { email } });

    if (existing) {
      const username = args.username?.trim();
      if (username && username !== existing.username) {
        const taken = await prisma.user.findUnique({ where: { username } });
        if (taken && taken.id !== existing.id) {
          throw new Error(`Username "${username}" is already taken by ${taken.email}`);
        }
      }

      const updated = await prisma.user.update({
        where: { id: existing.id },
        data: {
          password: passwordHash,
          accountType: 'ADMIN',
          ...(username ? { username } : {}),
        },
        select: { email: true, username: true, accountType: true },
      });
      console.log(
        `Updated ${updated.email} (username: ${updated.username}) → ${updated.accountType}`,
      );
    } else {
      const username = args.username?.trim() || email.split('@')[0];
      const taken = await prisma.user.findUnique({ where: { username } });
      if (taken) {
        throw new Error(`Username "${username}" is already taken by ${taken.email}`);
      }

      const created = await prisma.user.create({
        data: {
          email,
          username,
          password: passwordHash,
          accountType: 'ADMIN',
        },
        select: { email: true, username: true, accountType: true },
      });
      console.log(
        `Created ${created.email} (username: ${created.username}) → ${created.accountType}`,
      );
    }

    console.log('');
    await listAdmins(prisma);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
