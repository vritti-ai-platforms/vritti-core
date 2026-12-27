import { DeliveryAllocationsDomainRepository } from '@domain/delivery-allocations/repositories/delivery-allocations.repository';
import { ItemValuationDomainService } from '@domain/inventory-item-sites/services/item-valuation.service';
import type { SetOutboundDeliveryTransportDocumentDto } from '@domain/outbound-deliveries/dto/request/set-outbound-delivery-transport-document.dto';
import {
  OutboundDeliveriesDomainService,
  type OutboundDeliveryTransportDocument,
} from '@domain/outbound-deliveries/services/outbound-deliveries.service';
import { PartiesDomainService } from '@domain/parties/services/parties.service';
import { PurchaseOrderItemsDomainService } from '@domain/purchase-order-items/services/purchase-order-items.service';
import { SiteWorkspacesDomainService } from '@domain/site-workspaces/services/site-workspaces.service';
import { TransportDocumentRulesDomainService } from '@domain/transport-document-rules/services/transport-document-rules.service';
import { Injectable } from '@nestjs/common';
import Decimal from '@vritti/api-sdk/decimal';
import { BadRequestException, ConflictException, InternalServerErrorException } from '@vritti/api-sdk/exceptions';
import _ from '@vritti/api-sdk/lodash';
import { CurrencyAmountDto } from '@vritti/api-sdk/money';
import type { SuccessResponseDto } from '@vritti/api-sdk/responses';
import { type OutboundDelivery, OutboundDeliveryKindValues, type OutboundDeliveryTransferTerms } from '@/db/schema';
import { OutboundDeliveryTransportDocumentDto } from '../dto/outbound-delivery-transport-document.dto';

// The transport document a delivery to another of our sites travels with: the rule of the place it is sent from — the
// supplying site's region, else its country — names the document and the value from which it is needed, the value being
// what the delivery carries at the price it is transferred at
@Injectable()
export class TransportDocumentsService {
  constructor(
    private readonly deliveriesService: OutboundDeliveriesDomainService,
    private readonly allocationsRepository: DeliveryAllocationsDomainRepository,
    private readonly partiesService: PartiesDomainService,
    private readonly rulesService: TransportDocumentRulesDomainService,
    private readonly purchaseOrderItemsService: PurchaseOrderItemsDomainService,
    private readonly siteWorkspacesService: SiteWorkspacesDomainService,
    private readonly itemValuationService: ItemValuationDomainService,
  ) {}

  // Records the document the delivery travels with; refused where no rule asks for one
  async set(dto: SetOutboundDeliveryTransportDocumentDto): Promise<SuccessResponseDto> {
    const delivery = await this.deliveriesService.findRowOrThrow(dto.id);
    const document = await this.findForDelivery(delivery.id);
    if (!document) {
      throw new BadRequestException({
        label: 'No Document Needed',
        detail: `No transport document rule covers goods sent from this site, so ${delivery.deliveryNumber} needs none.`,
      });
    }
    return this.deliveriesService.setTransportDocument(delivery, {
      name: document.documentName,
      number: dto.number,
      date: dto.date,
    });
  }

  // The document a delivery to another of our sites travels with — its rule, what the delivery is worth, whether it is
  // needed and what is recorded — or null for a sale or where no rule covers the place it is sent from
  async findForDelivery(deliveryId: string): Promise<OutboundDeliveryTransportDocumentDto | null> {
    const delivery = await this.deliveriesService.findRowOrThrow(deliveryId);
    if (delivery.kind === OutboundDeliveryKindValues.SALE) return null;
    const terms = await this.deliveriesService.findTransferTermsOrThrow(delivery.id);
    const jurisdictionId =
      terms.sellerRegistrationId === null
        ? null
        : await this.partiesService.findRegistrationJurisdictionId(terms.sellerRegistrationId);
    const rule = await this.rulesService.resolve(terms.sellerAddress.countryCode, jurisdictionId);
    if (!rule) return null;
    const worth = await this.findWorth(delivery, terms);
    const required = rule.currencyCode !== terms.currencyCode || worth >= rule.threshold;
    return OutboundDeliveryTransportDocumentDto.from(
      delivery,
      rule,
      CurrencyAmountDto.from(worth, terms.currencyCode),
      required,
    );
  }

  // What a delivery to another of our sites carries is worth: each PO line's price where an invoice follows, read at
  // the buying site; otherwise what the supplying site values the stock at — its valuation price, or each batch's own
  // cost for an item valued per batch or never valued
  async findWorth(delivery: OutboundDelivery, terms: OutboundDeliveryTransferTerms): Promise<bigint> {
    const stock = await this.allocationsRepository.findStockValue(delivery.id);
    if (!terms.invoiceExpected) {
      const issuePrices = await this.itemValuationService.findIssuePrices(
        delivery.siteId,
        stock.map((row) => row.inventoryItemId),
      );
      return worthOf(
        stock.map((row) => {
          const issuePrice = issuePrices.get(row.inventoryItemId);
          return { quantity: row.quantity, price: issuePrice?.per === 'item' ? issuePrice.price : row.unitCost };
        }),
      );
    }
    const { receivingSiteId } = delivery;
    if (receivingSiteId === null) {
      throw new InternalServerErrorException(`${delivery.deliveryNumber} is not sent to one of our sites.`);
    }
    const items = await this.deliveriesService.findItemRows(delivery.id);
    const purchaseOrderIds = _.uniq(items.flatMap((item) => (item.purchaseOrderId ? [item.purchaseOrderId] : [])));
    const agreed = await this.siteWorkspacesService.runAtSite(
      { siteId: receivingSiteId, legalEntityId: terms.buyerLegalEntityId },
      () => this.purchaseOrderItemsService.findRowsByPurchaseOrderIds(purchaseOrderIds),
    );
    return worthOf(
      stock.map((row) => {
        const item = items.find((candidate) => candidate.id === row.deliveryItemId);
        const line = agreed.find((candidate) => candidate.id === item?.purchaseOrderItemId);
        if (!line) {
          throw new InternalServerErrorException(`${delivery.deliveryNumber} carries stock for no line of its PO.`);
        }
        return { quantity: row.quantity, price: line.primaryUomUnitPrice };
      }),
    );
  }

  // Refuses letting a delivery to another of our sites leave without the transport document its rule asks for, and
  // returns the one it travels with — none for a sale or where none is recorded
  async assertCarried(delivery: OutboundDelivery): Promise<OutboundDeliveryTransportDocument | null> {
    const document = await this.findForDelivery(delivery.id);
    if (!document) return null;
    if (document.number !== null && document.date !== null) {
      return { name: document.documentName, number: document.number, date: document.date };
    }
    if (!document.required) return null;
    throw new ConflictException({
      label: `${document.documentName} Needed`,
      detail: `${delivery.deliveryNumber} is worth ${document.value.value} ${document.value.currency}, so it travels with a ${document.documentName}; record it on the outbound delivery before it leaves.`,
    });
  }
}

// The value of stock at a price per stock unit, in the currency's smallest unit
function worthOf(rows: { quantity: number; price: bigint }[]): bigint {
  const value = rows.reduce(
    (sum, row) => sum.plus(new Decimal(row.price.toString()).times(row.quantity)),
    new Decimal(0),
  );
  return BigInt(value.toDecimalPlaces(0, Decimal.ROUND_HALF_UP).toFixed(0));
}
