import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { and, eq, gte, inArray, isNull, lte, or } from '@vritti/api-sdk/drizzle-orm';
import {
  type TaxBase,
  type TaxCalculation,
  type TaxJurisdictionCheck,
  type TaxTreatment,
  taxClasses,
  taxClassGroups,
  taxComponents,
  taxGroupRates,
  taxGroups,
  taxJurisdictions,
} from '@/db/schema';

export interface TaxClassMappingRow {
  taxClassId: string;
  taxClassName: string;
  taxGroupId: string;
  taxGroupName: string;
  treatment: TaxTreatment;
  maxUnitPrice: bigint | null;
  currencyCode: string | null;
}

export interface TaxRateRow {
  taxGroupId: string;
  taxComponentId: string;
  componentCode: string;
  componentName: string;
  jurisdictionId: string | null;
  originJurisdictionId: string | null;
  jurisdictionCheck: TaxJurisdictionCheck | null;
  calculation: TaxCalculation;
  base: TaxBase;
  rate: number | null;
}

export interface TaxJurisdictionLink {
  id: string;
  parentId: string | null;
}

@Injectable()
export class TaxResolutionDomainRepository extends PrimaryBaseRepository<typeof taxGroupRates> {
  constructor(database: PrimaryDatabaseService) {
    super(database, taxGroupRates);
  }

  // Returns the mappings of classes to active tax groups in a country that are in force on a date: of the given
  // classes, or of every class when none are named
  findClassMappings(
    countryCode: string,
    taxClassIds: string[] | undefined,
    taxDate: string,
  ): Promise<TaxClassMappingRow[]> {
    if (taxClassIds && taxClassIds.length === 0) return Promise.resolve([]);
    return this.db
      .select({
        taxClassId: taxClassGroups.taxClassId,
        taxClassName: taxClasses.name,
        taxGroupId: taxClassGroups.taxGroupId,
        taxGroupName: taxGroups.name,
        treatment: taxGroups.treatment,
        maxUnitPrice: taxClassGroups.maxUnitPrice,
        currencyCode: taxClassGroups.currencyCode,
      })
      .from(taxClassGroups)
      .innerJoin(taxClasses, eq(taxClasses.id, taxClassGroups.taxClassId))
      .innerJoin(taxGroups, eq(taxGroups.id, taxClassGroups.taxGroupId))
      .where(
        and(
          eq(taxClassGroups.countryCode, countryCode),
          taxClassIds ? inArray(taxClassGroups.taxClassId, taxClassIds) : undefined,
          eq(taxGroups.isActive, true),
          lte(taxClassGroups.validFrom, taxDate),
          or(isNull(taxClassGroups.validTo), gte(taxClassGroups.validTo, taxDate)),
        ),
      );
  }

  // Returns the rate rows of the given tax groups in force on a date, with their component's code and name
  findRates(taxGroupIds: string[], taxDate: string): Promise<TaxRateRow[]> {
    if (taxGroupIds.length === 0) return Promise.resolve([]);
    return this.db
      .select({
        taxGroupId: taxGroupRates.taxGroupId,
        taxComponentId: taxGroupRates.taxComponentId,
        componentCode: taxComponents.code,
        componentName: taxComponents.name,
        jurisdictionId: taxGroupRates.jurisdictionId,
        originJurisdictionId: taxGroupRates.originJurisdictionId,
        jurisdictionCheck: taxGroupRates.jurisdictionCheck,
        calculation: taxGroupRates.calculation,
        base: taxGroupRates.base,
        rate: taxGroupRates.rate,
      })
      .from(taxGroupRates)
      .innerJoin(taxComponents, eq(taxComponents.id, taxGroupRates.taxComponentId))
      .where(
        and(
          inArray(taxGroupRates.taxGroupId, taxGroupIds),
          lte(taxGroupRates.validFrom, taxDate),
          or(isNull(taxGroupRates.validTo), gte(taxGroupRates.validTo, taxDate)),
        ),
      )
      .orderBy(taxGroupRates.sequence, taxComponents.code);
  }

  // Returns every jurisdiction of a country with its parent, so a place can be walked up to the top
  findJurisdictionLinks(countryCode: string): Promise<TaxJurisdictionLink[]> {
    return this.db
      .select({ id: taxJurisdictions.id, parentId: taxJurisdictions.parentId })
      .from(taxJurisdictions)
      .where(eq(taxJurisdictions.countryCode, countryCode));
  }
}
