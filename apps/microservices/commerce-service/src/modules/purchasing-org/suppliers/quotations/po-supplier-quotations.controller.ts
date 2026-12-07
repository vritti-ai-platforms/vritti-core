import { purchasingOrgWorkspaceOf } from '@domain/supplier-item-prices/price-workspace';
import type {
  SupplierQuotationDetailDto,
  SupplierQuotationDto,
} from '@domain/supplier-quotations/dto/entity/supplier-quotation.dto';
import type { SupplierQuotationCountsDto } from '@domain/supplier-quotations/dto/entity/supplier-quotation-counts.dto';
import { AddSupplierQuotationItemDto } from '@domain/supplier-quotations/dto/request/add-supplier-quotation-item.dto';
import { CreateSupplierQuotationDto } from '@domain/supplier-quotations/dto/request/create-supplier-quotation.dto';
import { PostSupplierQuotationDto } from '@domain/supplier-quotations/dto/request/post-supplier-quotation.dto';
import { RemoveSupplierQuotationPostingDto } from '@domain/supplier-quotations/dto/request/remove-supplier-quotation-posting.dto';
import { UpdateSupplierQuotationDto } from '@domain/supplier-quotations/dto/request/update-supplier-quotation.dto';
import { UpdateSupplierQuotationItemDto } from '@domain/supplier-quotations/dto/request/update-supplier-quotation-item.dto';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { TableState } from '@vritti/api-sdk/data-table';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { type NatsHeaders } from '@vritti/platform/tenancy';
import { RpcNatsHeaders } from '@vritti/platform/tenancy/nats';
import { PoSupplierQuotationsService } from './services/po-supplier-quotations.service';

@Controller()
export class PoSupplierQuotationsController {
  private readonly logger = new Logger(PoSupplierQuotationsController.name);

  constructor(private readonly service: PoSupplierQuotationsService) {}

  // Records a draft quotation of the purchasing organization
  @MessagePattern({ cmd: 'po.suppliers.quotations.create' })
  create(
    @Payload() dto: CreateSupplierQuotationDto,
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<CreateResponseDto<SupplierQuotationDto>> {
    this.logger.log(`po.suppliers.quotations.create — supplierId: ${dto.supplierId}`);
    return this.service.create(dto, purchasingOrgWorkspaceOf(headers));
  }

  // Adds a line to a draft quotation
  @MessagePattern({ cmd: 'po.suppliers.quotations.items.add' })
  addItem(@Payload() dto: AddSupplierQuotationItemDto): Promise<SuccessResponseDto> {
    this.logger.log(`po.suppliers.quotations.items.add — quotationId: ${dto.quotationId}`);
    return this.service.addItem(dto);
  }

  // Changes a quotation's header
  @MessagePattern({ cmd: 'po.suppliers.quotations.update' })
  update(@Payload() dto: UpdateSupplierQuotationDto): Promise<SuccessResponseDto> {
    this.logger.log(`po.suppliers.quotations.update — id: ${dto.id}`);
    return this.service.update(dto);
  }

  // Changes a line of a draft quotation
  @MessagePattern({ cmd: 'po.suppliers.quotations.items.update' })
  updateItem(@Payload() dto: UpdateSupplierQuotationItemDto): Promise<SuccessResponseDto> {
    this.logger.log(`po.suppliers.quotations.items.update — id: ${dto.id}`);
    return this.service.updateItem(dto);
  }

  // Posts the quotation to the whole purchasing organization, or to the given sites of it
  @MessagePattern({ cmd: 'po.suppliers.quotations.post' })
  post(@Payload() dto: PostSupplierQuotationDto, @RpcNatsHeaders() headers: NatsHeaders): Promise<SuccessResponseDto> {
    this.logger.log(`po.suppliers.quotations.post — quotationId: ${dto.quotationId}`);
    return this.service.post(dto.quotationId, headers.userId || null);
  }

  // Returns a quotation with its lines and postings
  @MessagePattern({ cmd: 'po.suppliers.quotations.findById' })
  findById(@Payload() data: { id: string }): Promise<SupplierQuotationDetailDto> {
    this.logger.log(`po.suppliers.quotations.findById — id: ${data.id}`);
    return this.service.findById(data.id);
  }

  // Returns the supplier's quotations of the purchasing organization
  @MessagePattern({ cmd: 'po.suppliers.quotations.table' })
  table(
    @Payload() data: { supplierId: string } & TableState,
  ): Promise<{ result: SupplierQuotationDto[]; count: number }> {
    const { supplierId, ...state } = data;
    this.logger.log(`po.suppliers.quotations.table — supplierId: ${supplierId}`);
    return this.service.findForTable(supplierId, state);
  }

  // Counts a quotation's lines and postings, one per tab of its page
  @MessagePattern({ cmd: 'po.suppliers.quotations.findCounts' })
  findCounts(@Payload() data: { id: string }): Promise<SupplierQuotationCountsDto> {
    this.logger.log(`po.suppliers.quotations.findCounts — id: ${data.id}`);
    return this.service.findCounts(data.id);
  }

  // Deletes a quotation with every posting and its prices
  @MessagePattern({ cmd: 'po.suppliers.quotations.delete' })
  delete(@Payload() data: { id: string }): Promise<SuccessResponseDto> {
    this.logger.log(`po.suppliers.quotations.delete — id: ${data.id}`);
    return this.service.delete(data.id);
  }

  // Removes a line from a draft quotation
  @MessagePattern({ cmd: 'po.suppliers.quotations.items.delete' })
  removeItem(@Payload() data: { quotationId: string; id: string }): Promise<SuccessResponseDto> {
    this.logger.log(`po.suppliers.quotations.items.delete — id: ${data.id}`);
    return this.service.removeItem(data.quotationId, data.id);
  }

  // Removes the quotation's posting with its prices
  @MessagePattern({ cmd: 'po.suppliers.quotations.postings.delete' })
  removePosting(@Payload() dto: RemoveSupplierQuotationPostingDto): Promise<SuccessResponseDto> {
    this.logger.log(`po.suppliers.quotations.postings.delete — quotationId: ${dto.quotationId}`);
    return this.service.removePosting(dto.quotationId);
  }
}
