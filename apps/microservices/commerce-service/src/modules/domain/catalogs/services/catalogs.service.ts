import { Injectable, Logger } from '@nestjs/common';
import { type FieldMap, FilterProcessor } from '@vritti/api-sdk/conditions';
import { type TableState } from '@vritti/api-sdk/data-table';
import { and, asc } from '@vritti/api-sdk/drizzle-orm';
import { BadRequestException, ConflictException, NotFoundException } from '@vritti/api-sdk/exceptions';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { type SelectOptionsQueryDto, type SelectQueryResult, selectPageOptions } from '@vritti/api-sdk/select';
import { type Catalog, catalogs } from '@/db/schema';
import { CatalogDto } from '../dto/entity/catalog.dto';
import { CreateCatalogDto } from '../dto/request/create-catalog.dto';
import { UpdateCatalogDto } from '../dto/request/update-catalog.dto';
import { type CatalogRow, CatalogsDomainRepository } from '../repositories/catalogs.repository';

@Injectable()
export class CatalogsDomainService {
  private readonly logger = new Logger(CatalogsDomainService.name);

  private static readonly FIELD_MAP: FieldMap = {
    name: { column: catalogs.name, type: 'string' },
    isActive: { column: catalogs.isActive, type: 'boolean' },
    distributionChannelId: { column: catalogs.distributionChannelId, type: 'string' },
  };

  constructor(private readonly repository: CatalogsDomainRepository) {}

  // Creates the catalog a sales organization sells from through one channel, priced in its legal entity's currency
  async create(
    salesOrganizationId: string,
    currencyCode: string,
    data: CreateCatalogDto,
  ): Promise<CreateResponseDto<{ id: string }>> {
    if (await this.repository.findBySalesOrgChannel(salesOrganizationId, data.distributionChannelId)) {
      throw new ConflictException({
        label: 'Catalog Already Exists',
        detail: 'This channel already has a catalog. A sales organization has one catalog per channel.',
        errors: [{ field: 'distributionChannelId', message: 'This channel already has a catalog' }],
      });
    }
    await this.assertName(salesOrganizationId, data.name);
    await this.assertPricingScheme(data.pricingSchemeId);

    const entity = await this.repository.create({
      salesOrganizationId,
      distributionChannelId: data.distributionChannelId,
      name: data.name,
      currencyCode,
      pricingSchemeId: data.pricingSchemeId,
      taxInclusive: data.taxInclusive,
    });

    this.logger.log(`Created catalog ${entity.name} (${entity.id})`);
    return { success: true, message: `Catalog "${entity.name}" created.`, data: { id: entity.id } };
  }

  // Renames a catalog and changes how its prices are built
  async update(id: string, data: Omit<UpdateCatalogDto, 'id'>): Promise<SuccessResponseDto> {
    const existing = await this.requireCatalog(id);
    await this.assertName(existing.salesOrganizationId, data.name, id);
    if (data.pricingSchemeId !== existing.pricingSchemeId) await this.assertPricingScheme(data.pricingSchemeId);

    await this.repository.update(id, {
      name: data.name,
      pricingSchemeId: data.pricingSchemeId,
      taxInclusive: data.taxInclusive,
    });

    this.logger.log(`Updated catalog ${id}`);
    return { success: true, message: `Catalog "${data.name}" updated.` };
  }

  // Opens or closes a catalog for selling
  async setActive(id: string, isActive: boolean): Promise<SuccessResponseDto> {
    const existing = await this.requireCatalog(id);
    await this.repository.update(id, { isActive });
    this.logger.log(`${isActive ? 'Activated' : 'Deactivated'} catalog ${id}`);
    return { success: true, message: `Catalog "${existing.name}" ${isActive ? 'activated' : 'deactivated'}.` };
  }

  async findById(id: string): Promise<CatalogDto> {
    return CatalogsDomainService.toDto(await this.requireCatalog(id));
  }

  // Returns paginated catalogs for the data table
  async findForTable(state: TableState): Promise<{ result: CatalogDto[]; count: number }> {
    const filterWhere = FilterProcessor.buildWhere(state.filters, CatalogsDomainService.FIELD_MAP);
    const searchWhere = FilterProcessor.buildSearch(state.search, CatalogsDomainService.FIELD_MAP);
    const orderBy = FilterProcessor.buildOrderBy(state.sort, CatalogsDomainService.FIELD_MAP);
    const { limit = 20, offset = 0 } = state.pagination;

    const { result, count } = await this.repository.findForTable({
      where: and(filterWhere, searchWhere),
      orderBy: orderBy.length > 0 ? orderBy : [asc(catalogs.name)],
      limit,
      offset,
    });
    return { result: result.map((row) => CatalogsDomainService.toDto(row)), count };
  }

  // Returns paginated catalog options for select dropdowns
  findForSelect(query: SelectOptionsQueryDto): Promise<SelectQueryResult> {
    return this.repository.findForSelect({
      ...selectPageOptions(query),
      value: { default: 'id', allowed: { id: catalogs.id } },
      label: { default: 'name', allowed: { name: catalogs.name } },
      orderBy: { default: 'name', allowed: { name: catalogs.name } },
    });
  }

  // The catalog a sales organization sells from through one channel, or nothing when the channel has none
  findForChannel(salesOrganizationId: string, distributionChannelId: string): Promise<Catalog | undefined> {
    return this.repository.findBySalesOrgChannel(salesOrganizationId, distributionChannelId);
  }

  // The catalog a sales organization sells from through one channel, throwing when the channel has none
  async requireForChannel(salesOrganizationId: string, distributionChannelId: string): Promise<Catalog> {
    const catalog = await this.findForChannel(salesOrganizationId, distributionChannelId);
    if (!catalog) {
      throw new NotFoundException({
        label: 'No Catalog',
        detail: 'This sales organization has no catalog for this channel yet.',
      });
    }
    return catalog;
  }

  // Loads a catalog, throwing when it is out of reach
  async requireCatalog(id: string): Promise<CatalogRow> {
    const existing = await this.repository.findDetailById(id);
    if (!existing) throw new NotFoundException('Catalog not found.');
    return existing;
  }

  // Deletes a catalog with its listings, price records and price list members
  async delete(id: string): Promise<SuccessResponseDto> {
    const existing = await this.requireCatalog(id);
    await this.repository.delete(id);
    this.logger.log(`Deleted catalog ${id}`);
    return { success: true, message: `Catalog "${existing.name}" deleted.` };
  }

  private async assertName(salesOrganizationId: string, name: string, excludeId?: string): Promise<void> {
    if (await this.repository.isNameTaken(salesOrganizationId, name, excludeId)) {
      throw new ConflictException({
        label: 'Name Already Exists',
        detail: `A catalog named "${name}" already exists in this sales organization.`,
        errors: [{ field: 'name', message: 'Already in use' }],
      });
    }
  }

  private async assertPricingScheme(pricingSchemeId: string): Promise<void> {
    if (!(await this.repository.isPricingSchemeUsable(pricingSchemeId))) {
      throw new BadRequestException({
        label: 'Pricing Scheme Unavailable',
        detail: 'Pick an active pricing scheme.',
        errors: [{ field: 'pricingSchemeId', message: 'Pick an active pricing scheme' }],
      });
    }
  }

  private static toDto(row: CatalogRow): CatalogDto {
    return CatalogDto.from(row, { pricingSchemeName: row.pricingSchemeName, listingCount: row.listingCount });
  }
}
