import { LegalEntityDomainRepository } from '@domain/legal-entity/repositories/legal-entity.repository';
import { OrganizationDomainRepository } from '@domain/organization/repositories/organization.repository';
import { PurchasingOrganizationDomainRepository } from '@domain/purchasing-organization/repositories/purchasing-organization.repository';
import { SalesOrganizationDomainRepository } from '@domain/sales-organization/repositories/sales-organization.repository';
import { SiteDomainRepository } from '@domain/site/repositories/site.repository';
import { Injectable } from '@nestjs/common';
import { NotFoundException } from '@vritti/api-sdk/exceptions';
import { OwnerNameCacheService } from './owner-name-cache.service';

export interface OwnedRow {
  ownerScope: string;
  legalEntityId?: string | null;
  siteId: string | null;
  purchasingOrganizationId?: string | null;
}

export interface SiteRef {
  id: string;
  name: string;
  code: string;
}

export interface PurchasingOrgRef {
  id: string;
  name: string;
  code: string;
}

// Who owns a purchasing organization's document: one of its sites, or the purchasing organization itself
export type PurchasingOwnerRef = ({ scope: 'SITE' } & SiteRef) | ({ scope: 'PURCHASING_ORG' } & PurchasingOrgRef);

@Injectable()
export class OwnerNameService {
  constructor(
    private readonly organizationRepository: OrganizationDomainRepository,
    private readonly legalEntityRepository: LegalEntityDomainRepository,
    private readonly siteRepository: SiteDomainRepository,
    private readonly purchasingOrganizationRepository: PurchasingOrganizationDomainRepository,
    private readonly salesOrganizationRepository: SalesOrganizationDomainRepository,
    private readonly cache: OwnerNameCacheService,
  ) {}

  // Commerce stores only the owning ids; the names live in core, so they are resolved here.
  async resolve<T extends OwnedRow>(orgId: string, rows: T[]): Promise<(T & { ownerName: string })[]> {
    if (rows.length === 0) return [];

    const leIds = [...new Set(rows.filter((r) => r.ownerScope === 'LE').map((r) => r.legalEntityId as string))];
    const siteIds = [...new Set(rows.filter((r) => r.ownerScope === 'SITE').map((r) => r.siteId as string))];
    const purchasingOrgIds = [
      ...new Set(
        rows.filter((r) => r.ownerScope === 'PURCHASING_ORG').map((r) => r.purchasingOrganizationId as string),
      ),
    ];
    const orgIds = rows.some((r) => r.ownerScope === 'ORG') ? [orgId] : [];

    const [orgNames, leNames, siteNames, purchasingOrgNames] = await Promise.all([
      this.namesFor('org', orgIds, async () => {
        const organization = await this.organizationRepository.findById(orgId);
        return organization ? [organization] : [];
      }),
      this.namesFor('le', leIds, (missing) => this.legalEntityRepository.findByIds(orgId, missing)),
      this.namesFor('site', siteIds, (missing) => this.siteRepository.findByIds(orgId, missing)),
      this.namesFor('purchasingOrg', purchasingOrgIds, (missing) =>
        this.purchasingOrganizationRepository.findByIds(orgId, missing),
      ),
    ]);

    return rows.map((row) => ({
      ...row,
      ownerName:
        row.ownerScope === 'SITE'
          ? (siteNames.get(row.siteId as string) ?? 'Unknown outlet')
          : row.ownerScope === 'PURCHASING_ORG'
            ? (purchasingOrgNames.get(row.purchasingOrganizationId as string) ?? 'Unknown purchasing organization')
            : row.ownerScope === 'LE'
              ? (leNames.get(row.legalEntityId as string) ?? 'Unknown company')
              : (orgNames.get(orgId) ?? 'Organization'),
    }));
  }

  // Fills each row's site name and code; every row belongs to a site, and one that no longer exists is an error
  async withSiteNames<T extends { siteId: string }>(
    orgId: string,
    rows: T[],
  ): Promise<(T & { siteName: string; siteCode: string })[]> {
    const sites = await this.siteNamesAndCodes(orgId, [...new Set(rows.map((row) => row.siteId))]);
    return rows.map((row) => {
      const site = sites.get(row.siteId);
      if (!site) throw new NotFoundException(`Site ${row.siteId} was not found.`);
      return { ...row, siteName: site.name, siteCode: site.code };
    });
  }

  // Fills the site name and code of the rows that belong to a site; a row with no site is the legal entity's own and
  // stays unnamed
  async withOptionalSiteNames<T extends { siteId: string | null }>(
    orgId: string,
    rows: T[],
  ): Promise<(T & { siteName: string | null; siteCode: string | null })[]> {
    const siteIds = [...new Set(rows.flatMap((row) => (row.siteId ? [row.siteId] : [])))];
    const sites = await this.siteNamesAndCodes(orgId, siteIds);
    return rows.map((row) => {
      if (!row.siteId) return { ...row, siteName: null, siteCode: null };
      const site = sites.get(row.siteId);
      if (!site) throw new NotFoundException(`Site ${row.siteId} was not found.`);
      return { ...row, siteName: site.name, siteCode: site.code };
    });
  }

  // Fills the given field of each row with its site's id, name and code, or null for a row with no site; a site that no
  // longer exists is an error
  withOptionalSiteRefs<T extends { siteId: string | null }, K extends string>(
    orgId: string,
    rows: T[],
    field: K,
  ): Promise<(T & Record<K, SiteRef | null>)[]> {
    return this.withOptionalSiteRefsOf(orgId, rows, 'siteId', field);
  }

  // Fills the given field of each row with the id, name and code of the site its id field names; a site that no longer
  // exists is an error
  async withSiteRefs<I extends string, T extends Record<I, string>, K extends string>(
    orgId: string,
    rows: T[],
    idField: I,
    field: K,
  ): Promise<(T & Record<K, SiteRef>)[]> {
    const sites = await this.siteNamesAndCodes(orgId, [...new Set(rows.map((row) => row[idField]))]);
    return rows.map((row) => {
      const siteId = row[idField];
      const site = sites.get(siteId);
      if (!site) throw new NotFoundException(`Site ${siteId} was not found.`);
      return { ...row, [field]: { id: siteId, name: site.name, code: site.code } } as T & Record<K, SiteRef>;
    });
  }

  // Fills the given field of each row with the id, name and code of the site its id field names, or null when it names
  // none; a site that no longer exists is an error
  async withOptionalSiteRefsOf<I extends string, T extends Record<I, string | null>, K extends string>(
    orgId: string,
    rows: T[],
    idField: I,
    field: K,
  ): Promise<(T & Record<K, SiteRef | null>)[]> {
    const siteIds = [...new Set(rows.flatMap((row) => (row[idField] ? [row[idField]] : [])))];
    const sites = await this.siteNamesAndCodes(orgId, siteIds);
    return rows.map((row) => {
      const siteId = row[idField];
      if (!siteId) return { ...row, [field]: null } as T & Record<K, SiteRef | null>;
      const site = sites.get(siteId);
      if (!site) throw new NotFoundException(`Site ${siteId} was not found.`);
      return { ...row, [field]: { id: siteId, name: site.name, code: site.code } } as T & Record<K, SiteRef | null>;
    });
  }

  // Fills each row's owner: its site when it names one, else its purchasing organization, each with id, name and code; a
  // site or purchasing organization that no longer exists is an error
  async withPurchasingOwners<T extends { siteId: string | null; purchasingOrganizationId: string }>(
    orgId: string,
    rows: T[],
  ): Promise<(T & { owner: PurchasingOwnerRef })[]> {
    const siteIds = [...new Set(rows.flatMap((row) => (row.siteId ? [row.siteId] : [])))];
    const purchasingOrgIds = [...new Set(rows.flatMap((row) => (row.siteId ? [] : [row.purchasingOrganizationId])))];
    const [sites, purchasingOrgs] = await Promise.all([
      this.siteNamesAndCodes(orgId, siteIds),
      this.purchasingOrgNamesAndCodes(orgId, purchasingOrgIds),
    ]);
    return rows.map((row): T & { owner: PurchasingOwnerRef } => {
      if (row.siteId) {
        const site = sites.get(row.siteId);
        if (!site) throw new NotFoundException(`Site ${row.siteId} was not found.`);
        return { ...row, owner: { scope: 'SITE', id: row.siteId, name: site.name, code: site.code } };
      }
      const purchasingOrg = purchasingOrgs.get(row.purchasingOrganizationId);
      if (!purchasingOrg) {
        throw new NotFoundException(`Purchasing organization ${row.purchasingOrganizationId} was not found.`);
      }
      return {
        ...row,
        owner: {
          scope: 'PURCHASING_ORG',
          id: row.purchasingOrganizationId,
          name: purchasingOrg.name,
          code: purchasingOrg.code,
        },
      };
    });
  }

  // Fills each row's supplying site — the site an internal supplier supplies from — with its id, name and code, or null
  // for an outside supplier; a site that no longer exists is an error
  withSupplyingSites<T extends { supplyingSiteId: string | null }>(
    orgId: string,
    rows: T[],
  ): Promise<(T & { supplyingSite: SiteRef | null })[]> {
    return this.withOptionalSiteRefsOf(orgId, rows, 'supplyingSiteId', 'supplyingSite');
  }

  // Fills each row's purchasing organization name; one that no longer exists is an error
  async withPurchasingOrgNames<T extends { purchasingOrganizationId: string }>(
    orgId: string,
    rows: T[],
  ): Promise<(T & { purchasingOrganizationName: string })[]> {
    const ids = [...new Set(rows.map((row) => row.purchasingOrganizationId))];
    const names = await this.namesFor('purchasingOrg', ids, (missing) =>
      this.purchasingOrganizationRepository.findByIds(orgId, missing),
    );
    return rows.map((row) => {
      const name = names.get(row.purchasingOrganizationId);
      if (name === undefined) {
        throw new NotFoundException(`Purchasing organization ${row.purchasingOrganizationId} was not found.`);
      }
      return { ...row, purchasingOrganizationName: name };
    });
  }

  // Fills each row's sales organization name; one that no longer exists is an error
  async withSalesOrgNames<T extends { salesOrganizationId: string }>(
    orgId: string,
    rows: T[],
  ): Promise<(T & { salesOrganizationName: string })[]> {
    const ids = [...new Set(rows.map((row) => row.salesOrganizationId))];
    const names = await this.namesFor('salesOrg', ids, (missing) =>
      this.salesOrganizationRepository.findByIds(orgId, missing),
    );
    return rows.map((row) => {
      const name = names.get(row.salesOrganizationId);
      if (name === undefined)
        throw new NotFoundException(`Sales organization ${row.salesOrganizationId} was not found.`);
      return { ...row, salesOrganizationName: name };
    });
  }

  // Fills each row's legal entity name; one that no longer exists is an error
  async withLegalEntityNames<T extends { legalEntityId: string }>(
    orgId: string,
    rows: T[],
  ): Promise<(T & { legalEntityName: string })[]> {
    const ids = [...new Set(rows.map((row) => row.legalEntityId))];
    const names = await this.namesFor('le', ids, (missing) => this.legalEntityRepository.findByIds(orgId, missing));
    return rows.map((row) => {
      const name = names.get(row.legalEntityId);
      if (name === undefined) throw new NotFoundException(`Legal entity ${row.legalEntityId} was not found.`);
      return { ...row, legalEntityName: name };
    });
  }

  // Names the given purchasing organizations; one that no longer exists is an error
  async requirePurchasingOrgNames(orgId: string, purchasingOrgIds: string[]): Promise<Map<string, string>> {
    const unique = [...new Set(purchasingOrgIds)];
    const names = await this.namesFor('purchasingOrg', unique, (missing) =>
      this.purchasingOrganizationRepository.findByIds(orgId, missing),
    );
    const missing = unique.find((id) => !names.has(id));
    if (missing) throw new NotFoundException(`Purchasing organization ${missing} was not found.`);
    return names;
  }

  // Names the organization; one that no longer exists is an error
  async requireOrganizationName(orgId: string): Promise<string> {
    const names = await this.namesFor('org', [orgId], async () => {
      const organization = await this.organizationRepository.findById(orgId);
      return organization ? [organization] : [];
    });
    const name = names.get(orgId);
    if (name === undefined) throw new NotFoundException(`Organization ${orgId} was not found.`);
    return name;
  }

  // Names one purchasing organization; one that no longer exists is an error
  async requirePurchasingOrgName(orgId: string, purchasingOrgId: string): Promise<string> {
    const names = await this.requirePurchasingOrgNames(orgId, [purchasingOrgId]);
    const name = names.get(purchasingOrgId);
    if (name === undefined) throw new NotFoundException(`Purchasing organization ${purchasingOrgId} was not found.`);
    return name;
  }

  // Returns one purchasing organization's id, name and code, cached; one that no longer exists is an error
  async requirePurchasingOrgRef(orgId: string, purchasingOrgId: string): Promise<PurchasingOrgRef> {
    const purchasingOrg = (await this.purchasingOrgNamesAndCodes(orgId, [purchasingOrgId])).get(purchasingOrgId);
    if (!purchasingOrg) throw new NotFoundException(`Purchasing organization ${purchasingOrgId} was not found.`);
    return { id: purchasingOrgId, name: purchasingOrg.name, code: purchasingOrg.code };
  }

  // Names every site of a row by its id fields (e.g. a transfer's from and to sites); a site that no longer exists is an
  // error
  async requireSiteNames(orgId: string, siteIds: string[]): Promise<Map<string, string>> {
    const unique = [...new Set(siteIds)];
    const sites = await this.siteNamesAndCodes(orgId, unique);
    const missing = unique.find((siteId) => !sites.has(siteId));
    if (missing) throw new NotFoundException(`Site ${missing} was not found.`);
    return new Map([...sites].map(([siteId, site]) => [siteId, site.name]));
  }

  // Reads the names and codes of the given sites from the cache, fetching and caching whatever it lacks; a site that no
  // longer exists is left out, so callers decide whether that is an error
  private async siteNamesAndCodes(
    orgId: string,
    siteIds: string[],
  ): Promise<Map<string, { name: string; code: string }>> {
    if (siteIds.length === 0) return new Map();
    const [names, codes] = await Promise.all([
      this.cache.getMany('site', siteIds),
      this.cache.getMany('siteCode', siteIds),
    ]);
    const missing = [...new Set([...names.missing, ...codes.missing])];
    if (missing.length > 0) {
      const sites = await this.siteRepository.findByIds(orgId, missing);
      await Promise.all([
        this.cache.setMany(
          'site',
          sites.map((site) => ({ id: site.id, name: site.name })),
        ),
        this.cache.setMany(
          'siteCode',
          sites.map((site) => ({ id: site.id, name: site.code })),
        ),
      ]);
      for (const site of sites) {
        names.names.set(site.id, site.name);
        codes.names.set(site.id, site.code);
      }
    }
    const sites = new Map<string, { name: string; code: string }>();
    for (const siteId of siteIds) {
      const name = names.names.get(siteId);
      const code = codes.names.get(siteId);
      if (name !== undefined && code !== undefined) sites.set(siteId, { name, code });
    }
    return sites;
  }

  // Reads the names and codes of the given purchasing organizations from the cache, fetching and caching whatever it lacks;
  // one that no longer exists is left out, so callers decide whether that is an error
  private async purchasingOrgNamesAndCodes(
    orgId: string,
    purchasingOrgIds: string[],
  ): Promise<Map<string, { name: string; code: string }>> {
    if (purchasingOrgIds.length === 0) return new Map();
    const [names, codes] = await Promise.all([
      this.cache.getMany('purchasingOrg', purchasingOrgIds),
      this.cache.getMany('purchasingOrgCode', purchasingOrgIds),
    ]);
    const missing = [...new Set([...names.missing, ...codes.missing])];
    if (missing.length > 0) {
      const purchasingOrgs = await this.purchasingOrganizationRepository.findByIds(orgId, missing);
      await Promise.all([
        this.cache.setMany(
          'purchasingOrg',
          purchasingOrgs.map((purchasingOrg) => ({ id: purchasingOrg.id, name: purchasingOrg.name })),
        ),
        this.cache.setMany(
          'purchasingOrgCode',
          purchasingOrgs.map((purchasingOrg) => ({ id: purchasingOrg.id, name: purchasingOrg.code })),
        ),
      ]);
      for (const purchasingOrg of purchasingOrgs) {
        names.names.set(purchasingOrg.id, purchasingOrg.name);
        codes.names.set(purchasingOrg.id, purchasingOrg.code);
      }
    }
    const purchasingOrgs = new Map<string, { name: string; code: string }>();
    for (const purchasingOrgId of purchasingOrgIds) {
      const name = names.names.get(purchasingOrgId);
      const code = codes.names.get(purchasingOrgId);
      if (name !== undefined && code !== undefined) purchasingOrgs.set(purchasingOrgId, { name, code });
    }
    return purchasingOrgs;
  }

  // Serves what the cache holds and reads only the rest, caching whatever it had to fetch
  private async namesFor(
    kind: 'org' | 'le' | 'purchasingOrg' | 'salesOrg' | 'site',
    ids: string[],
    fetch: (missing: string[]) => Promise<{ id: string; name: string }[]>,
  ): Promise<Map<string, string>> {
    if (ids.length === 0) return new Map();

    const { names, missing } = await this.cache.getMany(kind, ids);
    if (missing.length === 0) return names;

    const rows = await fetch(missing);
    await this.cache.setMany(kind, rows);
    for (const row of rows) names.set(row.id, row.name);
    return names;
  }
}
