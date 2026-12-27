import type { PurchaseOrderDto } from '@domain/purchase-orders/dto/entity/purchase-order.dto';
import type { PurchaseOrderCountsDto } from '@domain/purchase-orders/dto/entity/purchase-order-counts.dto';
import type { PurchaseOrderDetailDto } from '@domain/purchase-orders/dto/entity/purchase-order-detail.dto';
import type { PurchaseOrderSupplySitesDto } from '@domain/purchase-orders/dto/entity/purchase-order-supply-sites.dto';
import { ChangePurchaseOrderExchangeRateDto } from '@domain/purchase-orders/dto/request/change-purchase-order-exchange-rate.dto';
import { ChangePurchaseOrderSupplierDto } from '@domain/purchase-orders/dto/request/change-purchase-order-supplier.dto';
import { SetPurchaseOrderConversionRateDto } from '@domain/purchase-orders/dto/request/set-purchase-order-conversion-rate.dto';
import { SetPurchaseOrderSupplierContactDto } from '@domain/purchase-orders/dto/request/set-purchase-order-supplier-contact.dto';
import { UpdatePurchaseOrderNotesDto } from '@domain/purchase-orders/dto/request/update-purchase-order-notes.dto';
import { UpdatePurchaseOrderStatusDto } from '@domain/purchase-orders/dto/request/update-purchase-order-status.dto';
import { UpdatePurchaseOrderTaxDateDto } from '@domain/purchase-orders/dto/request/update-purchase-order-tax-date.dto';
import { PurchaseOrdersDomainService } from '@domain/purchase-orders/services/purchase-orders.service';
import { purchasingOrgWorkspaceOf } from '@domain/supplier-item-prices/price-workspace';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { TableState } from '@vritti/api-sdk/data-table';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { type NatsHeaders, type NatsSiteContext } from '@vritti/platform/tenancy';
import { RpcNatsHeaders, RpcSiteContexts } from '@vritti/platform/tenancy/nats';
import type { PurchaseOrderProblemsDto } from '@/modules/site/purchase-orders/root/dto/entity/purchase-order-problems.dto';
import { PurchaseOrdersService } from '@/modules/site/purchase-orders/root/services/purchase-orders-root.service';
import { PoCreatePurchaseOrderDto } from './dto/request/po-create-purchase-order.dto';
import { PoPurchaseOrdersService } from './services/po-purchase-orders.service';

@Controller()
export class PoPurchaseOrdersRootController {
  private readonly logger = new Logger(PoPurchaseOrdersRootController.name);

  constructor(
    private readonly purchaseOrdersService: PurchaseOrdersDomainService,
    private readonly service: PurchaseOrdersService,
    private readonly poService: PoPurchaseOrdersService,
  ) {}

  // Creates a draft purchase order at one of the purchasing organization's sites
  @MessagePattern({ cmd: 'po.purchaseOrders.create' })
  create(
    @Payload() dto: PoCreatePurchaseOrderDto,
    @RpcSiteContexts() sites: NatsSiteContext[],
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<CreateResponseDto<PurchaseOrderDto>> {
    this.logger.log(`po.purchaseOrders.create — site: ${dto.siteId}, supplier: ${dto.supplierId}`);
    return this.poService.create(dto, sites, purchasingOrgWorkspaceOf(headers).purchasingOrgId);
  }

  // Updates the notes of a purchase order of one of the purchasing organization's sites
  @MessagePattern({ cmd: 'po.purchaseOrders.updateNotes' })
  updateNotes(@Payload() dto: UpdatePurchaseOrderNotesDto): Promise<SuccessResponseDto> {
    this.logger.log(`po.purchaseOrders.updateNotes — id: ${dto.id}`);
    return this.purchaseOrdersService.updateNotes(dto);
  }

  // Sets a purchase order's tax date and moves the lines that follow it
  @MessagePattern({ cmd: 'po.purchaseOrders.updateTaxDate' })
  updateTaxDate(@Payload() dto: UpdatePurchaseOrderTaxDateDto): Promise<SuccessResponseDto> {
    this.logger.log(`po.purchaseOrders.updateTaxDate — id: ${dto.id}, date: ${dto.taxDate}`);
    return this.service.updateTaxDate(dto);
  }

  // Confirms or cancels a purchase order
  @MessagePattern({ cmd: 'po.purchaseOrders.updateStatus' })
  updateStatus(@Payload() dto: UpdatePurchaseOrderStatusDto): Promise<SuccessResponseDto> {
    this.logger.log(`po.purchaseOrders.updateStatus — id: ${dto.id}, status: ${dto.status}`);
    return this.service.updateStatus(dto);
  }

  // Moves a draft purchase order to another supplier
  @MessagePattern({ cmd: 'po.purchaseOrders.changeSupplier' })
  changeSupplier(
    @Payload() dto: ChangePurchaseOrderSupplierDto,
    @RpcSiteContexts() sites: NatsSiteContext[],
  ): Promise<SuccessResponseDto> {
    this.logger.log(`po.purchaseOrders.changeSupplier — id: ${dto.id}, supplier: ${dto.supplierId}`);
    return this.poService.changeSupplier(dto, sites);
  }

  // Changes a foreign-currency purchase order's exchange rate
  @MessagePattern({ cmd: 'po.purchaseOrders.changeExchangeRate' })
  changeExchangeRate(
    @Payload() dto: ChangePurchaseOrderExchangeRateDto,
    @RpcSiteContexts() sites: NatsSiteContext[],
  ): Promise<SuccessResponseDto> {
    this.logger.log(
      `po.purchaseOrders.changeExchangeRate — id: ${dto.id}, rate: ${dto.exchangeRate.fromUnits}:${dto.exchangeRate.toUnits}`,
    );
    return this.poService.changeExchangeRate(dto, sites);
  }

  // Sets the rate from another of the supplier's currencies into the purchase order's
  @MessagePattern({ cmd: 'po.purchaseOrders.setConversionRate' })
  setConversionRate(@Payload() dto: SetPurchaseOrderConversionRateDto): Promise<SuccessResponseDto> {
    this.logger.log(`po.purchaseOrders.setConversionRate — id: ${dto.id}, currency: ${dto.currencyCode}`);
    return this.service.setConversionRate(dto);
  }

  // Sets a draft purchase order's supplier contact from the supplier's people, emails, phones and addresses
  @MessagePattern({ cmd: 'po.purchaseOrders.setSupplierContact' })
  setSupplierContact(@Payload() dto: SetPurchaseOrderSupplierContactDto): Promise<SuccessResponseDto> {
    this.logger.log(`po.purchaseOrders.setSupplierContact — id: ${dto.id}`);
    return this.service.setSupplierContact(dto);
  }

  // Marks a confirmed purchase order delivery completed, cancelling what its lines still had to receive
  @MessagePattern({ cmd: 'po.purchaseOrders.completeDelivery' })
  completeDelivery(@Payload() data: { id: string }): Promise<SuccessResponseDto> {
    this.logger.log(`po.purchaseOrders.completeDelivery — id: ${data.id}`);
    return this.service.completeDelivery(data.id);
  }

  // Returns one purchase order of the purchasing organization's sites with what the user may do with its approval
  @MessagePattern({ cmd: 'po.purchaseOrders.findById' })
  findById(@Payload() data: { id: string }, @RpcNatsHeaders() headers: NatsHeaders): Promise<PurchaseOrderDetailDto> {
    this.logger.log(`po.purchaseOrders.findById — id: ${data.id}`);
    return this.service.findById(data.id, headers.userId || null);
  }

  // Returns the site a purchase order is for and, when its supplier is one of our sites, the site that supplies it
  @MessagePattern({ cmd: 'po.purchaseOrders.findSupplySites' })
  async findSupplySites(@Payload() data: { id: string }): Promise<PurchaseOrderSupplySitesDto> {
    this.logger.log(`po.purchaseOrders.findSupplySites — id: ${data.id}`);
    const po = await this.purchaseOrdersService.findDetailOrThrow(data.id);
    return { siteId: po.siteId, supplyingSiteId: po.supplyingSiteId, currencyCode: po.currencyCode };
  }

  // Returns one page of the purchase orders of the purchasing organization's sites the caller's purchasing groups reach
  @MessagePattern({ cmd: 'po.purchaseOrders.table' })
  table(@Payload() state: TableState): Promise<{ result: PurchaseOrderDto[]; count: number }> {
    this.logger.log('po.purchaseOrders.table');
    return this.purchaseOrdersService.findForTable(state);
  }

  // Returns the flags raised on a purchase order's receipts and the open holds on its invoices, grouped by order line
  @MessagePattern({ cmd: 'po.purchaseOrders.problems' })
  problems(
    @Payload() data: { id: string },
    @RpcSiteContexts() sites: NatsSiteContext[],
  ): Promise<PurchaseOrderProblemsDto> {
    this.logger.log(`po.purchaseOrders.problems — id: ${data.id}`);
    return this.poService.findProblems(data.id, sites);
  }

  // Counts a purchase order's lines and the deliveries, receipts and invoices on them, one per tab of its detail page
  @MessagePattern({ cmd: 'po.purchaseOrders.findCounts' })
  findCounts(@Payload() data: { id: string }): Promise<PurchaseOrderCountsDto> {
    this.logger.log(`po.purchaseOrders.findCounts — id: ${data.id}`);
    return this.purchaseOrdersService.findCounts(data.id);
  }

  // Deletes a draft purchase order; what it held of purchases' allocations is ready to order again
  @MessagePattern({ cmd: 'po.purchaseOrders.delete' })
  delete(@Payload() data: { id: string }): Promise<SuccessResponseDto> {
    this.logger.log(`po.purchaseOrders.delete — id: ${data.id}`);
    return this.service.delete(data.id);
  }
}
