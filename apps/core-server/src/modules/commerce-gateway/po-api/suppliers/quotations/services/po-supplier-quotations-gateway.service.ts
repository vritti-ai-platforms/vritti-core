import type { AddSupplierQuotationItemDto } from '@commerce/supplier-quotations/dto/request/add-supplier-quotation-item.dto';
import type { CreateSupplierQuotationDto } from '@commerce/supplier-quotations/dto/request/create-supplier-quotation.dto';
import type { SupplierQuotationItemFieldsDto } from '@commerce/supplier-quotations/dto/request/supplier-quotation-item-fields.dto';
import type { UpdateSupplierQuotationDto } from '@commerce/supplier-quotations/dto/request/update-supplier-quotation.dto';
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
import { OwnerNameService } from '@/owner-names/owner-name.service';

type QuotationRow = Omit<SupplierQuotationResponseDto, 'purchasingOrganizationName'>;

@Injectable()
export class PoSupplierQuotationsGatewayService {
  private readonly logger = new Logger(PoSupplierQuotationsGatewayService.name);

  constructor(
    private readonly nats: NatsClientService,
    private readonly tableStateService: TableStateService,
    private readonly ownerNames: OwnerNameService,
  ) {}

  // Records a draft quotation of the purchasing organization
  create(supplierId: string, dto: CreateSupplierQuotationDto): Promise<CreateResponseDto<QuotationRow>> {
    this.logger.log(`po.suppliers.quotations.create — supplierId: ${supplierId}`);
    return this.nats.send('commerce', 'po.suppliers.quotations.create', { ...dto, supplierId });
  }

  // Adds a line to a draft quotation
  addItem(quotationId: string, dto: AddSupplierQuotationItemDto): Promise<SuccessResponseDto> {
    this.logger.log(`po.suppliers.quotations.items.add — quotationId: ${quotationId}`);
    return this.nats.send('commerce', 'po.suppliers.quotations.items.add', { ...dto, quotationId });
  }

  // Updates a quotation's header
  update(id: string, dto: UpdateSupplierQuotationDto): Promise<SuccessResponseDto> {
    this.logger.log(`po.suppliers.quotations.update — id: ${id}`);
    return this.nats.send('commerce', 'po.suppliers.quotations.update', { ...dto, id });
  }

  // Updates a line of a draft quotation
  updateItem(quotationId: string, id: string, dto: SupplierQuotationItemFieldsDto): Promise<SuccessResponseDto> {
    this.logger.log(`po.suppliers.quotations.items.update — id: ${id}`);
    return this.nats.send('commerce', 'po.suppliers.quotations.items.update', { ...dto, quotationId, id });
  }

  // Posts the quotation as the purchasing organization's prices
  post(quotationId: string): Promise<SuccessResponseDto> {
    this.logger.log(`po.suppliers.quotations.post — quotationId: ${quotationId}`);
    return this.nats.send('commerce', 'po.suppliers.quotations.post', { quotationId });
  }

  // A quotation with its lines, its purchasing organization named
  async findById(id: string, orgId: string): Promise<SupplierQuotationDetailResponseDto> {
    this.logger.log(`po.suppliers.quotations.findById — id: ${id}`);
    const quotation = await this.nats.send<Omit<SupplierQuotationDetailResponseDto, 'purchasingOrganizationName'>>(
      'commerce',
      'po.suppliers.quotations.findById',
      { id },
    );
    const [named] = await this.ownerNames.withPurchasingOrgNames(orgId, [quotation]);
    return named;
  }

  // The supplier's quotations of the purchasing organization, with server-stored table state
  async findForTable(supplierId: string, userId: string, orgId: string): Promise<SupplierQuotationTableResponseDto> {
    this.logger.log(`po.suppliers.quotations.table — supplierId: ${supplierId}`);
    const { state, activeViewId } = await this.tableStateService.getTableState(
      userId,
      `commerce-po-supplier-${supplierId}-quotations`,
    );
    const { result, count } = await this.nats.send<{ result: QuotationRow[]; count: number }>(
      'commerce',
      'po.suppliers.quotations.table',
      { supplierId, ...state },
    );
    return { result: await this.ownerNames.withPurchasingOrgNames(orgId, result), count, state, activeViewId };
  }

  // Counts a quotation's lines
  findCounts(id: string): Promise<SupplierQuotationCountsResponseDto> {
    this.logger.log(`po.suppliers.quotations.findCounts — id: ${id}`);
    return this.nats.send('commerce', 'po.suppliers.quotations.findCounts', { id });
  }

  // Deletes a quotation with its posting and prices
  delete(id: string): Promise<SuccessResponseDto> {
    this.logger.log(`po.suppliers.quotations.delete — id: ${id}`);
    return this.nats.send('commerce', 'po.suppliers.quotations.delete', { id });
  }

  // Removes a line from a draft quotation
  removeItem(quotationId: string, id: string): Promise<SuccessResponseDto> {
    this.logger.log(`po.suppliers.quotations.items.delete — id: ${id}`);
    return this.nats.send('commerce', 'po.suppliers.quotations.items.delete', { quotationId, id });
  }

  // Removes the quotation's posting with its prices
  removePosting(quotationId: string): Promise<SuccessResponseDto> {
    this.logger.log(`po.suppliers.quotations.postings.delete — quotationId: ${quotationId}`);
    return this.nats.send('commerce', 'po.suppliers.quotations.postings.delete', { quotationId });
  }
}
