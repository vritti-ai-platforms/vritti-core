import type { DeliveryTransportDocument } from '@domain/order-deliveries/services/order-deliveries.service';
import type { SetOrderTransportDocumentDto } from '@domain/orders/dto/request/set-order-transport-document.dto';
import { OrdersDomainService } from '@domain/orders/services/orders.service';
import { PartiesDomainService } from '@domain/parties/services/parties.service';
import { TransportDocumentRulesDomainService } from '@domain/transport-document-rules/services/transport-document-rules.service';
import { Injectable } from '@nestjs/common';
import Decimal from '@vritti/api-sdk/decimal';
import { BadRequestException, ConflictException } from '@vritti/api-sdk/exceptions';
import type { SuccessResponseDto } from '@vritti/api-sdk/responses';
import { type Order, OrderTypeValues } from '@/db/schema';
import { OrderTransportDocumentDto } from '../dto/order-transport-document.dto';

// The transport document a B2B order's delivery travels with: the rule of the place it is sent from — the supplying
// site's region, else its country — names the document and the value from which it is needed, the value being what
// the delivery carries at the price it is transferred at
@Injectable()
export class TransportDocumentsService {
  constructor(
    private readonly ordersService: OrdersDomainService,
    private readonly partiesService: PartiesDomainService,
    private readonly rulesService: TransportDocumentRulesDomainService,
  ) {}

  // Records the document the order's next delivery travels with; refused where no rule asks for one
  async set(dto: SetOrderTransportDocumentDto): Promise<SuccessResponseDto> {
    const order = await this.ordersService.findRowOrThrow(dto.id);
    if (!(await this.findForOrder(order.id))) {
      throw new BadRequestException({
        label: 'No Document Needed',
        detail: `No transport document rule covers goods sent from this site, so ${order.orderNumber} needs none.`,
      });
    }
    return this.ordersService.setTransportDocument(order, { number: dto.number, date: dto.date });
  }

  // The document a B2B order's next delivery travels with — its rule, what the delivery is worth, whether it is needed
  // and what is recorded — or null for a shop order or where no rule covers the place it is sent from
  async findForOrder(orderId: string): Promise<OrderTransportDocumentDto | null> {
    const order = await this.ordersService.findRowOrThrow(orderId);
    if (order.type !== OrderTypeValues.B2B) return null;
    const terms = await this.ordersService.findB2bTermsOrThrow(order.id);
    const jurisdictionId =
      terms.sellerRegistrationId === null
        ? null
        : await this.partiesService.findRegistrationJurisdictionId(terms.sellerRegistrationId);
    const rule = await this.rulesService.resolve(terms.sellerAddress.countryCode, jurisdictionId);
    if (!rule) return null;
    const markup =
      terms.transferMarkupPercent === null
        ? new Decimal(1)
        : new Decimal(terms.transferMarkupPercent).dividedBy(100).plus(1);
    const value = (await this.ordersService.findRoundStock(order.id)).reduce(
      (sum, row) => sum.plus(new Decimal(row.unitCost.toString()).times(row.quantity).times(markup)),
      new Decimal(0),
    );
    const worth = BigInt(value.toDecimalPlaces(0, Decimal.ROUND_HALF_UP).toFixed(0));
    const required = rule.currencyCode !== order.currencyCode || worth >= rule.threshold;
    return OrderTransportDocumentDto.from(order, rule, worth, required);
  }

  // Refuses letting a B2B order's delivery leave without the transport document its rule asks for, and returns the one it
  // travels with — none for a shop order or where none is recorded
  async assertCarried(order: Order): Promise<DeliveryTransportDocument | null> {
    const document = await this.findForOrder(order.id);
    if (!document) return null;
    if (document.number !== null && document.date !== null) {
      return { name: document.documentName, number: document.number, date: document.date };
    }
    if (!document.required) return null;
    throw new ConflictException({
      label: `${document.documentName} Needed`,
      detail: `${order.orderNumber} is worth ${document.value.value} ${document.value.currency}, so it travels with a ${document.documentName}; record it on the order before it leaves.`,
    });
  }
}
