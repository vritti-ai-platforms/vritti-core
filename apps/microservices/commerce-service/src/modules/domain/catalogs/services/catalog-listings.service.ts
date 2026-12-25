import { Injectable, Logger } from '@nestjs/common';
import { type FieldMap, FilterProcessor } from '@vritti/api-sdk/conditions';
import { type TableState } from '@vritti/api-sdk/data-table';
import { and, asc, eq } from '@vritti/api-sdk/drizzle-orm';
import { BadRequestException, NotFoundException } from '@vritti/api-sdk/exceptions';
import { pluralize } from '@vritti/api-sdk/pluralize';
import type { SuccessResponseDto } from '@vritti/api-sdk/responses';
import { catalogListings, offerings, offeringVariants } from '@/db/schema';
import { CatalogListingDto, type CatalogListingRow } from '../dto/entity/catalog-listing.dto';
import type { AddCatalogListingsDto } from '../dto/request/add-catalog-listings.dto';
import { CatalogListingsDomainRepository } from '../repositories/catalog-listings.repository';
import { CatalogsDomainService } from './catalogs.service';

@Injectable()
export class CatalogListingsDomainService {
  private readonly logger = new Logger(CatalogListingsDomainService.name);

  private static readonly FIELD_MAP: FieldMap = {
    code: { column: offeringVariants.code, type: 'string' },
    offeringName: { column: offerings.name, type: 'string' },
    isActive: { column: catalogListings.isActive, type: 'boolean' },
    categoryId: { column: offerings.categoryId, type: 'string' },
    deliveringSiteId: { column: catalogListings.deliveringSiteId, type: 'string' },
  };

  constructor(
    private readonly repository: CatalogListingsDomainRepository,
    private readonly catalogs: CatalogsDomainService,
  ) {}

  // Lists the given variants in a catalog, optionally each at one MRP
  async addVariants(data: AddCatalogListingsDto): Promise<SuccessResponseDto> {
    if (data.inventoryItemMrpId && !(await this.repository.mrpExists(data.inventoryItemMrpId))) {
      throw new NotFoundException('MRP not found.');
    }
    const variantIds = await this.repository.findListableVariantIds({ variantIds: data.offeringVariantIds });
    if (variantIds.length !== new Set(data.offeringVariantIds).size) {
      throw new BadRequestException({
        label: 'Variants Not Sellable',
        detail: 'Some of the selected variants are inactive or no longer exist. Refresh and try again.',
        errors: [{ field: 'offeringVariantIds', message: 'Only active variants can be listed' }],
      });
    }
    return this.list(data.catalogId, variantIds, data.inventoryItemMrpId);
  }

  // Lists every sellable variant of a category in a catalog
  async addCategory(catalogId: string, categoryId: string): Promise<SuccessResponseDto> {
    return this.list(catalogId, await this.repository.findListableVariantIds({ categoryId }));
  }

  // Lists every sellable variant of the organization in a catalog
  async addAll(catalogId: string): Promise<SuccessResponseDto> {
    return this.list(catalogId, await this.repository.findListableVariantIds({}));
  }

  // Sets or clears the site a listing ships from by default
  async setDeliveringSite(
    id: string,
    deliveringSiteId: string | undefined,
    deliveringSiteIds: string[],
  ): Promise<SuccessResponseDto> {
    const listing = await this.requireListing(id);
    if (deliveringSiteId && !deliveringSiteIds.includes(deliveringSiteId)) {
      throw new BadRequestException({
        label: 'Not A Delivering Site',
        detail: 'Pick one of the sites that deliver for this sales organization.',
        errors: [{ field: 'deliveringSiteId', message: 'Not a delivering site of this sales organization' }],
      });
    }
    await this.repository.update(id, { deliveringSiteId: deliveringSiteId ?? null });
    return { success: true, message: `Delivering site of "${listing.code}" updated.` };
  }

  // Opens or closes one listing for selling
  async setActive(id: string, isActive: boolean): Promise<SuccessResponseDto> {
    const listing = await this.requireListing(id);
    await this.repository.update(id, { isActive });
    return { success: true, message: `"${listing.code}" ${isActive ? 'is on sale' : 'is off sale'} in this catalog.` };
  }

  // Returns one page of a catalog's listings for the data table
  async findForTable(catalogId: string, state: TableState): Promise<{ result: CatalogListingDto[]; count: number }> {
    await this.catalogs.requireCatalog(catalogId);
    const filterWhere = FilterProcessor.buildWhere(state.filters, CatalogListingsDomainService.FIELD_MAP);
    const searchWhere = FilterProcessor.buildSearch(state.search, CatalogListingsDomainService.FIELD_MAP);
    const orderBy = FilterProcessor.buildOrderBy(state.sort, CatalogListingsDomainService.FIELD_MAP);
    const { limit = 20, offset = 0 } = state.pagination;

    const { result, count } = await this.repository.findForTable({
      where: and(eq(catalogListings.catalogId, catalogId), filterWhere, searchWhere),
      orderBy: orderBy.length > 0 ? orderBy : [asc(offerings.name), asc(offeringVariants.code)],
      limit,
      offset,
    });
    return { result: result.map((row) => CatalogListingDto.from(row)), count };
  }

  async delete(id: string): Promise<SuccessResponseDto> {
    const listing = await this.requireListing(id);
    await this.repository.delete(id);
    return { success: true, message: `"${listing.code}" removed from the catalog.` };
  }

  // Removes several listings of one catalog
  async bulkRemove(catalogId: string, ids: string[]): Promise<SuccessResponseDto> {
    const removed = await this.repository.removeMany(catalogId, ids);
    return { success: true, message: `${pluralize('listing', removed, true)} removed from the catalog.` };
  }

  private async list(
    catalogId: string,
    variantIds: string[],
    inventoryItemMrpId?: string,
  ): Promise<SuccessResponseDto> {
    const catalog = await this.catalogs.requireCatalog(catalogId);
    const added = await this.repository.addMany(
      variantIds.map((offeringVariantId) => ({
        salesOrganizationId: catalog.salesOrganizationId,
        catalogId,
        offeringVariantId,
        inventoryItemMrpId,
      })),
    );
    const skipped = variantIds.length - added;
    this.logger.log(`Listed ${added} variants in catalog ${catalogId} (${skipped} already listed)`);
    return {
      success: true,
      message:
        skipped > 0
          ? `${pluralize('variant', added, true)} listed; ${skipped} already in the catalog.`
          : `${pluralize('variant', added, true)} listed.`,
    };
  }

  private async requireListing(id: string): Promise<CatalogListingRow> {
    const listing = await this.repository.findDetailById(id);
    if (!listing) throw new NotFoundException('Listing not found.');
    return listing;
  }
}
