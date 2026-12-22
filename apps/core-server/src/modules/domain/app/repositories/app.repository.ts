import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { and, eq, inArray, isNull, sql } from '@vritti/api-sdk/drizzle-orm';
import { type SelectOptionsQueryDto, type SelectQueryResult, selectPageOptions } from '@vritti/api-sdk/select';
import { type App, apps } from '@/db/schema';

export type AppName = Pick<App, 'id' | 'name'>;

@Injectable()
export class AppDomainRepository extends PrimaryBaseRepository<typeof apps> {
  constructor(database: PrimaryDatabaseService) {
    super(database, apps);
  }

  // Resolves a presented client id. The hot path on every signed app request
  async findByClientId(clientId: string): Promise<App | undefined> {
    return this.model.findFirst({
      where: { clientId },
    });
  }

  // Options for the app picker — active, unrevoked credentials only
  async findAppsForSelect(organizationId: string, query: SelectOptionsQueryDto): Promise<SelectQueryResult> {
    return super.findForSelect({
      ...selectPageOptions(query),
      value: { default: 'id', allowed: { id: apps.id } },
      label: { default: 'name', allowed: { name: apps.name } },
      description: { default: 'clientId', allowed: { clientId: apps.clientId } },
      orderBy: { default: 'name', allowed: { name: apps.name, clientId: apps.clientId } },
      where: { organizationId, isActive: true },
      conditions: [isNull(apps.revokedAt)],
    });
  }

  // The names of an organization's apps by id, leaving out ids it has no app for
  async findNamesByIds(organizationId: string, ids: string[]): Promise<AppName[]> {
    if (ids.length === 0) return [];
    return this.db
      .select({ id: apps.id, name: apps.name })
      .from(apps)
      .where(and(eq(apps.organizationId, organizationId), inArray(apps.id, ids)));
  }

  // Every app an organization owns, newest first
  async findAllByOrg(organizationId: string): Promise<App[]> {
    return this.model.findMany({
      where: { organizationId },
      orderBy: { createdAt: 'desc' },
    });
  }

  // Scoped by org as well as id on purpose: the caller supplies both, and matching on id alone would let one organization address another's app
  async findByIdInOrg(id: string, organizationId: string): Promise<App | undefined> {
    return this.model.findFirst({
      where: { id, organizationId },
    });
  }

  // Apps configured to send sign-in codes from a given WhatsApp account
  async findByOtpAccount(organizationId: string, accountId: string): Promise<App[]> {
    return this.db
      .select()
      .from(apps)
      .where(
        and(eq(apps.organizationId, organizationId), sql`${apps.whatsappOtpConfig}->>'accountId' = ${accountId}`),
      ) as Promise<App[]>;
  }

  // Resolves the app that sends sign-in codes from a given number.
  async findByOtpPhoneNumber(phoneNumberId: string): Promise<App | undefined> {
    const [app] = await this.db
      .select()
      .from(apps)
      .where(sql`${apps.whatsappOtpConfig}->>'phoneNumberId' = ${phoneNumberId}`)
      .limit(1);
    return app;
  }

  // Replaces the keypair, keeping the client id so callers only swap one value
  async rotateKeys(id: string, signingKey: string, signingPublicKey: string): Promise<App> {
    return this.update(id, { signingKey, signingPublicKey });
  }

  // Removes the credential outright — no row, no resolvable client id, nothing to restore
  async deleteById(id: string): Promise<void> {
    await this.db.delete(apps).where(eq(apps.id, id));
  }

  // Stamps usage
  async touchLastUsed(id: string): Promise<void> {
    await this.db.update(apps).set({ lastUsedAt: new Date() }).where(eq(apps.id, id));
  }
}
