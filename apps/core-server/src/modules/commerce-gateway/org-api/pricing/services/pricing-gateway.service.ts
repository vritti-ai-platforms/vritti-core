import type { CreatePriceElementDto } from '@commerce/pricing/dto/request/create-price-element.dto';
import type { CreatePriceExclusionGroupDto } from '@commerce/pricing/dto/request/create-price-exclusion-group.dto';
import type { CreatePriceListDto } from '@commerce/pricing/dto/request/create-price-list.dto';
import type { CreatePriceSearchSequenceDto } from '@commerce/pricing/dto/request/create-price-search-sequence.dto';
import type { CreatePricingSchemeDto } from '@commerce/pricing/dto/request/create-pricing-scheme.dto';
import type { UpdatePriceElementDto } from '@commerce/pricing/dto/request/update-price-element.dto';
import type { UpdatePriceExclusionGroupDto } from '@commerce/pricing/dto/request/update-price-exclusion-group.dto';
import type { UpdatePriceListDto } from '@commerce/pricing/dto/request/update-price-list.dto';
import type { UpdatePriceSearchSequenceDto } from '@commerce/pricing/dto/request/update-price-search-sequence.dto';
import type { UpdatePricingSchemeDto } from '@commerce/pricing/dto/request/update-pricing-scheme.dto';
import type { PriceElementResponseDto } from '@commerce/pricing/dto/response/price-element-response.dto';
import type { PriceElementTableResponseDto } from '@commerce/pricing/dto/response/price-element-table-response.dto';
import type { PriceExclusionGroupResponseDto } from '@commerce/pricing/dto/response/price-exclusion-group-response.dto';
import type { PriceExclusionGroupTableResponseDto } from '@commerce/pricing/dto/response/price-exclusion-group-table-response.dto';
import type { PriceListResponseDto } from '@commerce/pricing/dto/response/price-list-response.dto';
import type { PriceListTableResponseDto } from '@commerce/pricing/dto/response/price-list-table-response.dto';
import type { PriceSearchSequenceResponseDto } from '@commerce/pricing/dto/response/price-search-sequence-response.dto';
import type { PriceSearchSequenceTableResponseDto } from '@commerce/pricing/dto/response/price-search-sequence-table-response.dto';
import type { PricingCreateResponseDto } from '@commerce/pricing/dto/response/pricing-create-response.dto';
import type { PricingSchemeResponseDto } from '@commerce/pricing/dto/response/pricing-scheme-response.dto';
import type { PricingSchemeTableResponseDto } from '@commerce/pricing/dto/response/pricing-scheme-table-response.dto';
import { Injectable, Logger } from '@nestjs/common';
import { TableStateService } from '@vritti/api-sdk/data-table';
import { NatsClientService } from '@vritti/api-sdk/nats';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';

@Injectable()
export class PricingGatewayService {
  private readonly logger = new Logger(PricingGatewayService.name);

  constructor(
    private readonly nats: NatsClientService,
    private readonly tableStateService: TableStateService,
  ) {}

  // Creates an exclusion group
  createPriceExclusionGroup(dto: CreatePriceExclusionGroupDto): Promise<CreateResponseDto<PricingCreateResponseDto>> {
    this.logger.log(`org.pricing.exclusionGroups.create — code: ${dto.code}`);
    return this.nats.send('commerce', 'org.pricing.exclusionGroups.create', dto);
  }

  // Creates a price list
  createPriceList(dto: CreatePriceListDto): Promise<CreateResponseDto<PricingCreateResponseDto>> {
    this.logger.log(`org.pricing.priceLists.create — code: ${dto.code}`);
    return this.nats.send('commerce', 'org.pricing.priceLists.create', dto);
  }

  // Creates a search sequence
  createPriceSearchSequence(dto: CreatePriceSearchSequenceDto): Promise<CreateResponseDto<PricingCreateResponseDto>> {
    this.logger.log(`org.pricing.searchSequences.create — code: ${dto.code}`);
    return this.nats.send('commerce', 'org.pricing.searchSequences.create', dto);
  }

  // Creates a price element
  createPriceElement(dto: CreatePriceElementDto): Promise<CreateResponseDto<PricingCreateResponseDto>> {
    this.logger.log(`org.pricing.elements.create — code: ${dto.code}`);
    return this.nats.send('commerce', 'org.pricing.elements.create', dto);
  }

  // Creates a pricing scheme
  createPricingScheme(dto: CreatePricingSchemeDto): Promise<CreateResponseDto<PricingCreateResponseDto>> {
    this.logger.log(`org.pricing.schemes.create — code: ${dto.code}`);
    return this.nats.send('commerce', 'org.pricing.schemes.create', dto);
  }

  // Updates an exclusion group
  updatePriceExclusionGroup(id: string, dto: UpdatePriceExclusionGroupDto): Promise<SuccessResponseDto> {
    this.logger.log(`org.pricing.exclusionGroups.update — id: ${id}`);
    return this.nats.send('commerce', 'org.pricing.exclusionGroups.update', { id, ...dto });
  }

  // Updates a price list
  updatePriceList(id: string, dto: UpdatePriceListDto): Promise<SuccessResponseDto> {
    this.logger.log(`org.pricing.priceLists.update — id: ${id}`);
    return this.nats.send('commerce', 'org.pricing.priceLists.update', { id, ...dto });
  }

  // Updates a search sequence
  updatePriceSearchSequence(id: string, dto: UpdatePriceSearchSequenceDto): Promise<SuccessResponseDto> {
    this.logger.log(`org.pricing.searchSequences.update — id: ${id}`);
    return this.nats.send('commerce', 'org.pricing.searchSequences.update', { id, ...dto });
  }

  // Updates a price element
  updatePriceElement(id: string, dto: UpdatePriceElementDto): Promise<SuccessResponseDto> {
    this.logger.log(`org.pricing.elements.update — id: ${id}`);
    return this.nats.send('commerce', 'org.pricing.elements.update', { id, ...dto });
  }

  // Updates a pricing scheme
  updatePricingScheme(id: string, dto: UpdatePricingSchemeDto): Promise<SuccessResponseDto> {
    this.logger.log(`org.pricing.schemes.update — id: ${id}`);
    return this.nats.send('commerce', 'org.pricing.schemes.update', { id, ...dto });
  }

  // Activates or deactivates a price list
  setPriceListActive(id: string, isActive: boolean): Promise<SuccessResponseDto> {
    this.logger.log(`org.pricing.priceLists.setActive — id: ${id}, isActive: ${isActive}`);
    return this.nats.send('commerce', 'org.pricing.priceLists.setActive', { id, isActive });
  }

  // Activates or deactivates a price element
  setPriceElementActive(id: string, isActive: boolean): Promise<SuccessResponseDto> {
    this.logger.log(`org.pricing.elements.setActive — id: ${id}, isActive: ${isActive}`);
    return this.nats.send('commerce', 'org.pricing.elements.setActive', { id, isActive });
  }

  // Activates or deactivates a pricing scheme
  setPricingSchemeActive(id: string, isActive: boolean): Promise<SuccessResponseDto> {
    this.logger.log(`org.pricing.schemes.setActive — id: ${id}, isActive: ${isActive}`);
    return this.nats.send('commerce', 'org.pricing.schemes.setActive', { id, isActive });
  }

  // Returns an exclusion group by ID
  findPriceExclusionGroupById(id: string): Promise<PriceExclusionGroupResponseDto> {
    this.logger.log(`org.pricing.exclusionGroups.findById — id: ${id}`);
    return this.nats.send('commerce', 'org.pricing.exclusionGroups.findById', { id });
  }

  // Returns a price list by ID
  findPriceListById(id: string): Promise<PriceListResponseDto> {
    this.logger.log(`org.pricing.priceLists.findById — id: ${id}`);
    return this.nats.send('commerce', 'org.pricing.priceLists.findById', { id });
  }

  // Returns a search sequence by ID
  findPriceSearchSequenceById(id: string): Promise<PriceSearchSequenceResponseDto> {
    this.logger.log(`org.pricing.searchSequences.findById — id: ${id}`);
    return this.nats.send('commerce', 'org.pricing.searchSequences.findById', { id });
  }

  // Returns a price element by ID
  findPriceElementById(id: string): Promise<PriceElementResponseDto> {
    this.logger.log(`org.pricing.elements.findById — id: ${id}`);
    return this.nats.send('commerce', 'org.pricing.elements.findById', { id });
  }

  // Returns a pricing scheme by ID
  findPricingSchemeById(id: string): Promise<PricingSchemeResponseDto> {
    this.logger.log(`org.pricing.schemes.findById — id: ${id}`);
    return this.nats.send('commerce', 'org.pricing.schemes.findById', { id });
  }

  // Returns paginated exclusion groups, merged with the caller's saved view state
  async findPriceExclusionGroupsForTable(userId: string): Promise<PriceExclusionGroupTableResponseDto> {
    this.logger.log('org.pricing.exclusionGroups.table');
    const { state, activeViewId } = await this.tableStateService.getTableState(
      userId,
      'commerce-org-price-exclusion-groups',
    );
    const { result, count } = await this.nats.send<{ result: PriceExclusionGroupResponseDto[]; count: number }>(
      'commerce',
      'org.pricing.exclusionGroups.table',
      state,
    );
    return { result, count, state, activeViewId };
  }

  // Returns paginated price lists, merged with the caller's saved view state
  async findPriceListsForTable(userId: string): Promise<PriceListTableResponseDto> {
    this.logger.log('org.pricing.priceLists.table');
    const { state, activeViewId } = await this.tableStateService.getTableState(userId, 'commerce-org-price-lists');
    const { result, count } = await this.nats.send<{ result: PriceListResponseDto[]; count: number }>(
      'commerce',
      'org.pricing.priceLists.table',
      state,
    );
    return { result, count, state, activeViewId };
  }

  // Returns paginated search sequences, merged with the caller's saved view state
  async findPriceSearchSequencesForTable(userId: string): Promise<PriceSearchSequenceTableResponseDto> {
    this.logger.log('org.pricing.searchSequences.table');
    const { state, activeViewId } = await this.tableStateService.getTableState(
      userId,
      'commerce-org-price-search-sequences',
    );
    const { result, count } = await this.nats.send<{ result: PriceSearchSequenceResponseDto[]; count: number }>(
      'commerce',
      'org.pricing.searchSequences.table',
      state,
    );
    return { result, count, state, activeViewId };
  }

  // Returns paginated price elements, merged with the caller's saved view state
  async findPriceElementsForTable(userId: string): Promise<PriceElementTableResponseDto> {
    this.logger.log('org.pricing.elements.table');
    const { state, activeViewId } = await this.tableStateService.getTableState(userId, 'commerce-org-price-elements');
    const { result, count } = await this.nats.send<{ result: PriceElementResponseDto[]; count: number }>(
      'commerce',
      'org.pricing.elements.table',
      state,
    );
    return { result, count, state, activeViewId };
  }

  // Returns paginated pricing schemes, merged with the caller's saved view state
  async findPricingSchemesForTable(userId: string): Promise<PricingSchemeTableResponseDto> {
    this.logger.log('org.pricing.schemes.table');
    const { state, activeViewId } = await this.tableStateService.getTableState(userId, 'commerce-org-pricing-schemes');
    const { result, count } = await this.nats.send<{ result: PricingSchemeResponseDto[]; count: number }>(
      'commerce',
      'org.pricing.schemes.table',
      state,
    );
    return { result, count, state, activeViewId };
  }

  // Deletes an exclusion group
  deletePriceExclusionGroup(id: string): Promise<SuccessResponseDto> {
    this.logger.log(`org.pricing.exclusionGroups.delete — id: ${id}`);
    return this.nats.send('commerce', 'org.pricing.exclusionGroups.delete', { id });
  }

  // Deletes a price list
  deletePriceList(id: string): Promise<SuccessResponseDto> {
    this.logger.log(`org.pricing.priceLists.delete — id: ${id}`);
    return this.nats.send('commerce', 'org.pricing.priceLists.delete', { id });
  }

  // Deletes a search sequence
  deletePriceSearchSequence(id: string): Promise<SuccessResponseDto> {
    this.logger.log(`org.pricing.searchSequences.delete — id: ${id}`);
    return this.nats.send('commerce', 'org.pricing.searchSequences.delete', { id });
  }

  // Deletes a price element
  deletePriceElement(id: string): Promise<SuccessResponseDto> {
    this.logger.log(`org.pricing.elements.delete — id: ${id}`);
    return this.nats.send('commerce', 'org.pricing.elements.delete', { id });
  }

  // Deletes a pricing scheme
  deletePricingScheme(id: string): Promise<SuccessResponseDto> {
    this.logger.log(`org.pricing.schemes.delete — id: ${id}`);
    return this.nats.send('commerce', 'org.pricing.schemes.delete', { id });
  }
}
