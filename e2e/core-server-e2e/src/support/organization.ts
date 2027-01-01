import { randomUUID } from 'node:crypto';
import { hashPassword } from '@vritti/api-sdk/crypto/password';
import { Client } from 'pg';
import { BUSINESS, PLAN, readCode, unlocks } from './catalog';
import { signInOnMobile, signInOnWeb } from './client';

const PASSWORD = 'Correct-horse-1';

async function insert(table: string, row: Record<string, unknown>): Promise<string> {
  const core = new Client({ connectionString: process.env.E2E_CORE_DB });
  await core.connect();
  try {
    const columns = Object.keys(row);
    const places = columns.map((_, index) => `$${index + 1}`);
    const { rows } = await core.query<{ id: string }>(
      `insert into core.${table}(${columns.join(', ')}) values (${places.join(', ')}) returning id`,
      Object.values(row),
    );
    return rows[0].id;
  } finally {
    await core.end();
  }
}

// An organization of its own for a test, with users who hold exactly the permissions named
export async function newOrganization() {
  const subdomain = `t${randomUUID().slice(0, 8)}`;
  const organizationId = await insert('organizations', {
    name: 'Test organization',
    subdomain,
    size: '0-10',
    default_currency_code: 'INR',
    country_code: 'IN',
    business_code: BUSINESS,
    plan_code: PLAN,
    storage: '{}',
  });

  return {
    id: organizationId,

    // Adds a user whose one role, at the organization, holds these permissions
    async userWith(...codes: string[]) {
      const email = `${randomUUID()}@vritti.test`;
      const userId = await insert('users', {
        organization_id: organizationId,
        email,
        password_hash: await hashPassword(PASSWORD),
        full_name: 'Test User',
        display_name: 'Test',
        status: 'ACTIVE',
        locale: 'en-IN',
        timezone: 'Asia/Kolkata',
      });
      const roleId = await insert('roles', {
        organization_id: organizationId,
        name: userId,
        code: userId,
        scope: codes.length > 0 ? readCode(codes[0]).scope : 'ORG',
        features: JSON.stringify(unlocks(codes)),
      });
      await insert('user_role_assignments', { user_id: userId, role_id: roleId });
      const credentials = { email, password: PASSWORD, organizationId, subdomain };
      return { credentials, web: () => signInOnWeb(credentials), mobile: () => signInOnMobile(credentials) };
    },
  };
}
