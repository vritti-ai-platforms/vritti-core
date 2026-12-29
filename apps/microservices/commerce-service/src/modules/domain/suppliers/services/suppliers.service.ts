import { Injectable, Logger } from '@nestjs/common';
import { type FieldMap, FilterOperators, FilterProcessor } from '@vritti/api-sdk/conditions';
import { type TableState } from '@vritti/api-sdk/data-table';
import { and, asc, not } from '@vritti/api-sdk/drizzle-orm';
import { BadRequestException, ConflictException, NotFoundException } from '@vritti/api-sdk/exceptions';
import { pluralize } from '@vritti/api-sdk/pluralize';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { type SelectOptionsQueryDto, type SelectQueryResult, selectPageOptions } from '@vritti/api-sdk/select';
import { parties, type Supplier, supplierKindIn, suppliers, suppliesItem } from '@/db/schema';
import { SupplierDetailDto, SupplierDto } from '../dto/entity/supplier.dto';
import { SupplierCountsDto } from '../dto/entity/supplier-counts.dto';
import type { CreateSupplierDto } from '../dto/request/create-supplier.dto';
import type { UpdateSupplierDto } from '../dto/request/update-supplier.dto';
import {
  type InternalSupplier,
  type SupplierSelectFilters,
  SuppliersDomainRepository,
  type SupplierWithParty,
} from '../repositories/suppliers.repository';

@Injectable()
export class SuppliersDomainService {
  private readonly logger = new Logger(SuppliersDomainService.name);

  private static readonly SEARCH_FIELD_MAP: FieldMap = {
    partyName: { column: parties.displayName, type: 'string' },
    code: { column: suppliers.code, type: 'string' },
  };

  private static readonly FILTER_FIELD_MAP: FieldMap = {
    name: { column: parties.displayName, type: 'string' },
    partyName: { column: parties.displayName, type: 'string' },
    code: { column: suppliers.code, type: 'string' },
    purchasingBlocked: { column: suppliers.purchasingBlocked, type: 'boolean' },
    postingBlocked: { column: suppliers.postingBlocked, type: 'boolean' },
    isActive: { column: suppliers.isActive, type: 'boolean' },
    isCarrier: { column: suppliers.isCarrier, type: 'boolean' },
    isCustomsAgent: { column: suppliers.isCustomsAgent, type: 'boolean' },
    isInsurer: { column: suppliers.isInsurer, type: 'boolean' },
    inventoryItemId: {
      expression: (value, operator) => {
        const supplies = suppliesItem(suppliers.id, String(value));
        return operator === FilterOperators.NOT_EQUALS ? not(supplies) : supplies;
      },
      type: 'string',
    },
    kind: {
      multiExpression: (values, operator) => {
        const matches = supplierKindIn(values);
        return operator === FilterOperators.IS_NOT_ANY_OF ? not(matches) : matches;
      },
      type: 'string',
    },
  };

  constructor(private readonly repository: SuppliersDomainRepository) {}

  // Creates a new supplier of the organization referencing an existing party for its identity
  async create(data: CreateSupplierDto): Promise<CreateResponseDto<{ id: string; code: string }>> {
    await this.assertPartyFree(data.partyId);
    await this.assertCodeFree(data.code);
    const entity = await this.repository.create({
      partyId: data.partyId,
      code: data.code,
      notes: data.notes,
      purchasingBlocked: data.purchasingBlocked,
      postingBlocked: data.postingBlocked,
      isActive: data.isActive,
      isCarrier: data.isCarrier,
      isCustomsAgent: data.isCustomsAgent,
      isInsurer: data.isInsurer,
    });

    this.logger.log(`Created supplier: ${entity.code}`);
    return {
      success: true,
      message: `Supplier "${entity.code}" created.`,
      data: { id: entity.id, code: entity.code },
    };
  }

  // Creates the internal supplier of one of our sites: its party is the site's legal entity's and its code the site's
  async createInternal(
    data: Omit<CreateSupplierDto, 'isCarrier' | 'isCustomsAgent' | 'isInsurer'> & { siteId: string },
  ): Promise<Supplier> {
    if (await this.repository.isSiteSupplier(data.siteId)) {
      throw new ConflictException({
        label: 'Already an Internal Supplier',
        detail: 'This site already supplies the others as an internal supplier.',
        errors: [{ field: 'siteId', message: 'Already an internal supplier' }],
      });
    }
    if (await this.repository.isCodeTaken(data.code)) {
      throw new ConflictException({
        label: 'Code Taken',
        detail: `Another supplier already has the site's code "${data.code}"; change that supplier's code first.`,
        errors: [{ field: 'siteId', message: "Another supplier has the site's code" }],
      });
    }
    const entity = await this.repository.create({
      partyId: data.partyId,
      code: data.code,
      supplyingSiteId: data.siteId,
      notes: data.notes,
      purchasingBlocked: data.purchasingBlocked,
      postingBlocked: data.postingBlocked,
      isActive: data.isActive,
    });
    this.logger.log(`Created internal supplier: ${entity.code} (site ${data.siteId})`);
    return entity;
  }

  // Updates a supplier's code, notes and whether it is a carrier, customs agent or insurer; an internal supplier's code
  // is its site's and changes only with it, and it is none of them
  async update(id: string, data: Omit<UpdateSupplierDto, 'id'>): Promise<SuccessResponseDto> {
    const existing = await this.findByIdOrThrow(id);
    if (data.code && data.code !== existing.code) {
      if (existing.supplyingSiteId !== null) {
        throw new BadRequestException({
          label: 'Code Follows the Site',
          detail: "An internal supplier's code is its site's code; change the site's code instead.",
          errors: [{ field: 'code', message: "The site's code" }],
        });
      }
      await this.assertCodeFree(data.code, id);
    }
    if (existing.supplyingSiteId !== null && (data.isCarrier || data.isCustomsAgent || data.isInsurer)) {
      throw new BadRequestException({
        label: 'A Site of Ours',
        detail:
          'One of our own sites sends no invoice for freight, customs or insurance, so it is no carrier, customs agent or insurer.',
        errors: [
          {
            field: data.isCarrier ? 'isCarrier' : data.isCustomsAgent ? 'isCustomsAgent' : 'isInsurer',
            message: 'Not for a site of ours',
          },
        ],
      });
    }

    if (Object.keys(data).length > 0) {
      await this.repository.update(id, data);
    }

    this.logger.log(`Updated supplier: ${existing.code} (${existing.id})`);
    return { success: true, message: 'Supplier updated successfully.' };
  }

  // Gives the site's internal supplier the site's new code; nothing to do while the site supplies no other
  async setSiteCode(siteId: string, code: string): Promise<SuccessResponseDto> {
    const supplier = await this.repository.findBySupplyingSite(siteId);
    if (!supplier || supplier.code === code) return { success: true, message: 'Supplier code unchanged.' };
    await this.assertSiteCodeFreeFor(supplier, code);
    await this.repository.update(supplier.id, { code });
    this.logger.log(`Internal supplier ${supplier.code} now ${code} (site ${siteId})`);
    return { success: true, message: `Supplier code changed to "${code}".` };
  }

  // Blocks or unblocks buying from a supplier in every purchasing organization
  async setPurchasingBlocked(id: string, purchasingBlocked: boolean): Promise<SuccessResponseDto> {
    const existing = await this.findWithPartyOrThrow(id);
    await this.repository.update(id, { purchasingBlocked });
    return {
      success: true,
      message: `Purchasing ${purchasingBlocked ? 'blocked' : 'unblocked'} for "${existing.partyName}".`,
    };
  }

  // Blocks or unblocks posting a supplier's invoices and payments in every legal entity
  async setPostingBlocked(id: string, postingBlocked: boolean): Promise<SuccessResponseDto> {
    const existing = await this.findWithPartyOrThrow(id);
    await this.repository.update(id, { postingBlocked });
    return {
      success: true,
      message: `Posting ${postingBlocked ? 'blocked' : 'unblocked'} for "${existing.partyName}".`,
    };
  }

  // Activates or deactivates a supplier
  async setActive(id: string, isActive: boolean): Promise<SuccessResponseDto> {
    const existing = await this.findWithPartyOrThrow(id);
    await this.repository.update(id, { isActive });
    return {
      success: true,
      message: `Supplier "${existing.partyName}" ${isActive ? 'activated' : 'deactivated'}.`,
    };
  }

  // Activates or deactivates several suppliers at once
  async bulkSetActive(ids: string[], isActive: boolean): Promise<SuccessResponseDto> {
    const updated = await this.repository.bulkSetActive([...new Set(ids)], isActive);
    return {
      success: true,
      message: `${pluralize('supplier', updated, true)} ${isActive ? 'activated' : 'deactivated'}.`,
    };
  }

  // Returns supplier detail with its party's name, type and tax ID, whether it holds a sales-tax registration, and its
  // purchasing org, LE and item counts
  async findById(id: string): Promise<SupplierDetailDto> {
    const supplier = await this.repository.findDetail(id);
    if (!supplier) throw new NotFoundException('Supplier not found.');
    return SupplierDetailDto.fromDetail(supplier);
  }

  // Returns paginated suppliers for the data table with the joined party name
  async findForTable(state: TableState): Promise<{ result: SupplierDto[]; count: number }> {
    const filterWhere = FilterProcessor.buildWhere(state.filters, SuppliersDomainService.FILTER_FIELD_MAP);
    const searchWhere = FilterProcessor.buildSearch(state.search, SuppliersDomainService.SEARCH_FIELD_MAP);
    const where = and(filterWhere, searchWhere);
    const orderBy = FilterProcessor.buildOrderBy(state.sort, {
      ...SuppliersDomainService.SEARCH_FIELD_MAP,
      ...SuppliersDomainService.FILTER_FIELD_MAP,
    });
    const { limit = 20, offset = 0 } = state.pagination;

    const { result: rows, count } = await this.repository.findAllWithParty({
      where: where || undefined,
      orderBy: orderBy.length > 0 ? orderBy : [asc(parties.displayName)],
      limit,
      offset,
    });

    return { result: rows.map((row) => SupplierDto.from(row)), count };
  }

  // Counts a supplier's items, party people, purchasing orgs and legal entities, one per tab of its detail page
  async findCounts(id: string): Promise<SupplierCountsDto> {
    return SupplierCountsDto.from(await this.repository.findCountsOrThrow(id));
  }

  // Returns supplier options by the picker's filters
  findForSelect(query: SelectOptionsQueryDto, filters: SupplierSelectFilters): Promise<SelectQueryResult> {
    return this.repository.findForSelectOptions(selectPageOptions(query), filters);
  }

  // Returns supplier options for a picker that buys in a purchasing org, with their terms there
  findForTermsSelect(query: SelectOptionsQueryDto, filters: SupplierSelectFilters): Promise<SelectQueryResult> {
    return this.repository.findForTermsSelectOptions(selectPageOptions(query), filters);
  }

  // Returns supplier options for an item, with the units each supplier sells it in
  findForPricedSelect(
    query: SelectOptionsQueryDto,
    filters: SupplierSelectFilters & { pricedItemId: string },
  ): Promise<SelectQueryResult> {
    return this.repository.findForPricedSelectOptions(selectPageOptions(query), filters);
  }

  // Loads a supplier by id, throwing when it does not exist
  async findByIdOrThrow(id: string): Promise<Supplier> {
    const supplier = await this.repository.findById(id);
    if (!supplier) throw new NotFoundException('Supplier not found.');
    return supplier;
  }

  // Loads a supplier joined with its party display name, throwing when it does not exist
  async findWithPartyOrThrow(id: string): Promise<SupplierWithParty> {
    const supplier = await this.repository.findByIdWithParty(id);
    if (!supplier) throw new NotFoundException('Supplier not found.');
    return supplier;
  }

  // Loads an internal supplier with its site and that site's legal entity, or nothing for an outside supplier
  findInternal(id: string): Promise<InternalSupplier | undefined> {
    return this.repository.findInternal(id);
  }

  // Returns the legal entity of the site an internal supplier supplies from, or null for an outside supplier
  async findSupplyingLegalEntity(id: string): Promise<{ legalEntityId: string | null }> {
    await this.findByIdOrThrow(id);
    const internal = await this.repository.findInternal(id);
    return { legalEntityId: internal ? internal.legalEntityId : null };
  }

  // Rejects an internal supplier that cannot supply the item to the site: the site itself, a site of another legal
  // entity without an agreement to supply it, or one that does not offer the item in the unit: from its site within
  // its legal entity, through a supplier item to another
  async assertInternalSupplies(
    internal: InternalSupplier,
    to: { siteId: string; legalEntityId: string; inventoryItemId: string; uomId: string },
    field: string,
  ): Promise<void> {
    if (internal.siteId === to.siteId) {
      throw new BadRequestException({
        label: "A Site Doesn't Supply Itself",
        detail: "This supplier is the item's own site; pick another supplier or another site of ours.",
        errors: [{ field, message: 'The site itself' }],
      });
    }
    if (internal.legalEntityId !== to.legalEntityId) {
      await this.assertSuppliesLegalEntity(internal, to.legalEntityId, field);
    }
    const sameLegalEntity = internal.legalEntityId === to.legalEntityId;
    const offered = await this.repository.findOfferedUomIds(internal.id, to.inventoryItemId, to.legalEntityId);
    if (offered === null) {
      throw new BadRequestException(
        sameLegalEntity
          ? {
              label: "Site Doesn't Carry the Item",
              detail: 'The supplying site does not carry this item, or has blocked it.',
              errors: [{ field, message: "Doesn't carry this item" }],
            }
          : {
              label: 'No Supplier Item',
              detail:
                'This site of ours is in another legal entity, so it supplies only the items it has a supplier item for; add one on the supplier first.',
              errors: [{ field, message: 'No supplier item for this item' }],
            },
      );
    }
    if (!offered.includes(to.uomId)) {
      throw new BadRequestException({
        label: 'Unit Not Offered',
        detail: sameLegalEntity
          ? 'The supplying site transfers this item only in the units the item can use exactly.'
          : 'This site of ours supplies another legal entity only in the units of its supplier items.',
        errors: [{ field: 'uomId', message: 'Not offered in this unit' }],
      });
    }
  }

  // Refuses a new site code another supplier already has, while the site is an internal supplier taking its code
  async assertSiteCodeFree(siteId: string, code: string): Promise<SuccessResponseDto> {
    const supplier = await this.repository.findBySupplyingSite(siteId);
    if (supplier) await this.assertSiteCodeFreeFor(supplier, code);
    return { success: true, message: "The code is free for the site's supplier." };
  }

  // Returns the sites that already are internal suppliers
  findSupplyingSiteIds(): Promise<string[]> {
    return this.repository.findSupplyingSiteIds();
  }

  // Deletes a supplier that nothing references
  async delete(id: string): Promise<SuccessResponseDto> {
    const existing = await this.findWithPartyOrThrow(id);
    await this.assertNotReferenced(existing);
    await this.repository.delete(id);
    this.logger.log(`Deleted supplier: ${existing.code} (${id})`);
    return { success: true, message: `Supplier "${existing.partyName}" deleted successfully.` };
  }

  // Rejects a party that is already a supplier of the caller's organization
  // Rejects one of our sites supplying another legal entity that hasn't enrolled it with a payment term, or
  // holds it inactive or blocked for posting
  async assertSuppliesLegalEntity(internal: InternalSupplier, legalEntityId: string, field: string): Promise<void> {
    const enrollment = await this.repository.findLeEnrollmentState(internal.id, legalEntityId);
    if (!enrollment) {
      throw new BadRequestException({
        label: 'Not Enrolled in the Legal Entity',
        detail: `${internal.code} is a site of another legal entity; enroll it in this legal entity with a payment term first.`,
        errors: [{ field, message: 'Not enrolled in this legal entity' }],
      });
    }
    if (!enrollment.isActive || enrollment.postingBlocked) {
      throw new BadRequestException({
        label: enrollment.isActive ? 'Posting Blocked' : 'Supplier Inactive',
        detail: enrollment.isActive
          ? `This legal entity has blocked posting invoices of ${internal.code}.`
          : `${internal.code} is inactive in this legal entity.`,
        errors: [{ field, message: enrollment.isActive ? 'Posting blocked' : 'Inactive here' }],
      });
    }
  }

  private async assertPartyFree(partyId: string): Promise<void> {
    const isSupplier = await this.repository.isPartySupplier(partyId);
    if (!isSupplier) return;
    throw new ConflictException({
      label: 'Already A Supplier',
      detail: 'This party is already a supplier of the organization.',
      errors: [{ field: 'partyId', message: 'Already a supplier' }],
    });
  }

  // Rejects a code another supplier of the caller's organization already has
  private async assertCodeFree(code: string, exceptId?: string): Promise<void> {
    if (!(await this.repository.isCodeTaken(code, exceptId))) return;
    throw new ConflictException({
      label: 'Code Taken',
      detail: `Another supplier already has the code "${code}".`,
      errors: [{ field: 'code', message: 'Already used by another supplier' }],
    });
  }

  // Rejects a site code another supplier has, since the site's internal supplier takes it
  private async assertSiteCodeFreeFor(supplier: Supplier, code: string): Promise<void> {
    if (!(await this.repository.isCodeTaken(code, supplier.id))) return;
    throw new ConflictException({
      label: 'Code Taken',
      detail: `Supplier "${code}" already has this code, and the site's internal supplier takes the site's code; change that supplier's code first.`,
      errors: [{ field: 'code', message: 'Already used by a supplier' }],
    });
  }

  // Rejects deleting a supplier that purchase orders, quotations or item prices still reference
  private async assertNotReferenced(supplier: SupplierWithParty): Promise<void> {
    const references = await this.repository.countReferences(supplier.id);
    const parts: string[] = [];
    if (references.purchaseOrders > 0) {
      parts.push(`${references.purchaseOrders} ${pluralize('purchase order', references.purchaseOrders)}`);
    }
    if (references.quotations > 0) {
      parts.push(`${references.quotations} ${pluralize('quotation', references.quotations)}`);
    }
    if (references.prices > 0) {
      parts.push(`${references.prices} ${pluralize('item price', references.prices)}`);
    }
    if (parts.length === 0) return;
    throw new ConflictException({
      label: 'Supplier In Use',
      detail: `Cannot delete "${supplier.partyName}" — it is referenced by ${parts.join(', ')}. Remove those references first.`,
    });
  }
}
