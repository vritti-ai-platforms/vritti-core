import type { PurchaseOrderDto } from '@domain/purchase-orders/dto/entity/purchase-order.dto';
import type { ChangePurchaseOrderExchangeRateDto } from '@domain/purchase-orders/dto/request/change-purchase-order-exchange-rate.dto';
import type { ChangePurchaseOrderSupplierDto } from '@domain/purchase-orders/dto/request/change-purchase-order-supplier.dto';
import { PurchaseOrdersDomainService } from '@domain/purchase-orders/services/purchase-orders.service';
import { Injectable } from '@nestjs/common';
import { BadRequestException } from '@vritti/api-sdk/exceptions';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import type { NatsSiteContext } from '@vritti/platform/tenancy';
import type { PurchaseOrderProblemsDto } from '@/modules/site/purchase-orders/root/dto/entity/purchase-order-problems.dto';
import { PurchaseOrdersService } from '@/modules/site/purchase-orders/root/services/purchase-orders-root.service';
import type { PoCreatePurchaseOrderDto } from '../dto/request/po-create-purchase-order.dto';

// Purchase order changes in a purchasing organization, which reach the legal entity currency of each order's site from
// the request's site contexts instead of the request's own
@Injectable()
export class PoPurchaseOrdersService {
  constructor(
    private readonly purchaseOrdersService: PurchaseOrdersDomainService,
    private readonly service: PurchaseOrdersService,
  ) {}

  // Creates a draft PO in the purchasing organization at one of its sites, against that site's legal entity currency
  create(
    dto: PoCreatePurchaseOrderDto,
    sites: NatsSiteContext[],
    purchasingOrganizationId: string,
  ): Promise<CreateResponseDto<PurchaseOrderDto>> {
    const { siteId, ...order } = dto;
    const site = PoPurchaseOrdersService.siteOf(siteId, sites);
    return this.service.create(order, {
      siteId,
      legalEntityId: site.legalEntityId,
      leCurrencyCode: site.currencyCode,
      purchasingOrganizationId,
    });
  }

  // Moves a draft PO to another supplier
  async changeSupplier(dto: ChangePurchaseOrderSupplierDto, sites: NatsSiteContext[]): Promise<SuccessResponseDto> {
    return this.service.changeSupplier(dto, await this.leCurrencyOf(dto.id, sites));
  }

  // Changes a foreign-currency PO's rate into its legal entity's currency
  async changeExchangeRate(
    dto: ChangePurchaseOrderExchangeRateDto,
    sites: NatsSiteContext[],
  ): Promise<SuccessResponseDto> {
    return this.service.changeExchangeRate(dto, await this.leCurrencyOf(dto.id, sites));
  }

  // Returns a PO's receipt flags and open invoice holds by order line, its lots checked against the ordered MRP in its
  // site's legal entity currency
  async findProblems(id: string, sites: NatsSiteContext[]): Promise<PurchaseOrderProblemsDto> {
    return this.service.findProblems(id, await this.leCurrencyOf(id, sites));
  }

  // The legal entity currency of a PO's site
  private async leCurrencyOf(purchaseOrderId: string, sites: NatsSiteContext[]): Promise<string> {
    const po = await this.purchaseOrdersService.findDetailOrThrow(purchaseOrderId);
    return PoPurchaseOrdersService.siteOf(po.siteId, sites).currencyCode;
  }

  // One of the purchasing organization's sites, rejecting any other
  private static siteOf(siteId: string, sites: NatsSiteContext[]): NatsSiteContext {
    const site = sites.find((candidate) => candidate.siteId === siteId);
    if (site) return site;
    throw new BadRequestException({
      label: 'Site Not In Purchasing Organization',
      detail: 'Purchase orders can only be raised for sites of this purchasing organization.',
      errors: [{ field: 'siteId', message: 'Not a site of this purchasing organization' }],
    });
  }
}
