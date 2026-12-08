import type { AddSupplierQuotationItemDto } from '@commerce/supplier-quotations/dto/request/add-supplier-quotation-item.dto';
import type { CreateSupplierQuotationDto } from '@commerce/supplier-quotations/dto/request/create-supplier-quotation.dto';
import type { SupplierQuotationItemFieldsDto } from '@commerce/supplier-quotations/dto/request/supplier-quotation-item-fields.dto';
import type { UpdateSupplierQuotationDto } from '@commerce/supplier-quotations/dto/request/update-supplier-quotation.dto';
import type { CreatedSupplierQuotationResponseDto } from '@commerce/supplier-quotations/dto/response/created-supplier-quotation-response.dto';
import type { SupplierQuotationCountsResponseDto } from '@commerce/supplier-quotations/dto/response/supplier-quotation-counts-response.dto';
import type {
  SupplierQuotationDetailResponseDto,
  SupplierQuotationResponseDto,
} from '@commerce/supplier-quotations/dto/response/supplier-quotation-response.dto';
import type { SupplierQuotationTableResponseDto } from '@commerce/supplier-quotations/dto/response/supplier-quotation-table-response.dto';
import { Injectable, Logger } from '@nestjs/common';
import { TableStateService } from '@vritti/api-sdk/data-table';
import { NatsClientService } from '@vritti/api-sdk/nats';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';

@Injectable()
export class PoQuotationsGatewayService {
  private readonly logger = new Logger(PoQuotationsGatewayService.name);

  constructor(
    private readonly nats: NatsClientService,
    private readonly tableStateService: TableStateService,
  ) {}

  // Records a draft quotation of the purchasing organization
  create(dto: CreateSupplierQuotationDto): Promise<CreateResponseDto<CreatedSupplierQuotationResponseDto>> {
    this.logger.log(`po.quotations.create — supplierId: ${dto.supplierId}`);
    return this.nats.send('commerce', 'po.quotations.create', dto);
  }

  // Adds a line to a draft quotation
  addItem(quotationId: string, dto: AddSupplierQuotationItemDto): Promise<SuccessResponseDto> {
    this.logger.log(`po.quotations.items.add — quotationId: ${quotationId}`);
    return this.nats.send('commerce', 'po.quotations.items.add', { ...dto, quotationId });
  }

  // Updates a quotation's header
  update(id: string, dto: UpdateSupplierQuotationDto): Promise<SuccessResponseDto> {
    this.logger.log(`po.quotations.update — id: ${id}`);
    return this.nats.send('commerce', 'po.quotations.update', { ...dto, id });
  }

  // Updates a line of a draft quotation
  updateItem(quotationId: string, id: string, dto: SupplierQuotationItemFieldsDto): Promise<SuccessResponseDto> {
    this.logger.log(`po.quotations.items.update — id: ${id}`);
    return this.nats.send('commerce', 'po.quotations.items.update', { ...dto, quotationId, id });
  }

  // Posts the quotation as the purchasing organization's prices
  post(quotationId: string): Promise<SuccessResponseDto> {
    this.logger.log(`po.quotations.post — quotationId: ${quotationId}`);
    return this.nats.send('commerce', 'po.quotations.post', { quotationId });
  }

  // Returns a quotation with its lines
  findById(id: string): Promise<SupplierQuotationDetailResponseDto> {
    this.logger.log(`po.quotations.findById — id: ${id}`);
    return this.nats.send('commerce', 'po.quotations.findById', { id });
  }

  // Returns the purchasing organization's quotations from every supplier, with server-stored table state
  async findForTable(userId: string): Promise<SupplierQuotationTableResponseDto> {
    this.logger.log('po.quotations.table');
    const { state, activeViewId } = await this.tableStateService.getTableState(userId, 'commerce-po-quotations');
    const { result, count } = await this.nats.send<{ result: SupplierQuotationResponseDto[]; count: number }>(
      'commerce',
      'po.quotations.table',
      state,
    );
    return { result, count, state, activeViewId };
  }

  // Counts a quotation's lines
  findCounts(id: string): Promise<SupplierQuotationCountsResponseDto> {
    this.logger.log(`po.quotations.findCounts — id: ${id}`);
    return this.nats.send('commerce', 'po.quotations.findCounts', { id });
  }

  // Deletes a quotation, removing its posting and prices first
  delete(id: string): Promise<SuccessResponseDto> {
    this.logger.log(`po.quotations.delete — id: ${id}`);
    return this.nats.send('commerce', 'po.quotations.delete', { id });
  }

  // Removes a line from a draft quotation
  removeItem(quotationId: string, id: string): Promise<SuccessResponseDto> {
    this.logger.log(`po.quotations.items.delete — id: ${id}`);
    return this.nats.send('commerce', 'po.quotations.items.delete', { quotationId, id });
  }

  // Removes the quotation's posting with its prices
  removePosting(quotationId: string): Promise<SuccessResponseDto> {
    this.logger.log(`po.quotations.postings.delete — quotationId: ${quotationId}`);
    return this.nats.send('commerce', 'po.quotations.postings.delete', { quotationId });
  }
}
