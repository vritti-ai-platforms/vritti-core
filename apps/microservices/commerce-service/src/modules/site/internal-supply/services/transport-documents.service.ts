import { DeliveryAllocationsDomainRepository } from '@domain/delivery-allocations/repositories/delivery-allocations.repository';
import type { SetOutboundDeliveryTransportDocumentDto } from '@domain/outbound-deliveries/dto/request/set-outbound-delivery-transport-document.dto';
import {
  OutboundDeliveriesDomainService,
  type OutboundDeliveryTransportDocument,
} from '@domain/outbound-deliveries/services/outbound-deliveries.service';
import { PartiesDomainService } from '@domain/parties/services/parties.service';
import { TransportDocumentRulesDomainService } from '@domain/transport-document-rules/services/transport-document-rules.service';
import { Injectable } from '@nestjs/common';
import Decimal from '@vritti/api-sdk/decimal';
import { BadRequestException, ConflictException } from '@vritti/api-sdk/exceptions';
import { CurrencyAmountDto } from '@vritti/api-sdk/money';
import type { SuccessResponseDto } from '@vritti/api-sdk/responses';
import { type OutboundDelivery, OutboundDeliveryKindValues } from '@/db/schema';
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
    const markup =
      terms.transferMarkupPercent === null
        ? new Decimal(1)
        : new Decimal(terms.transferMarkupPercent).dividedBy(100).plus(1);
    const value = (await this.allocationsRepository.findStockValue(delivery.id)).reduce(
      (sum, row) => sum.plus(new Decimal(row.unitCost.toString()).times(row.quantity).times(markup)),
      new Decimal(0),
    );
    const worth = BigInt(value.toDecimalPlaces(0, Decimal.ROUND_HALF_UP).toFixed(0));
    const required = rule.currencyCode !== terms.currencyCode || worth >= rule.threshold;
    return OutboundDeliveryTransportDocumentDto.from(
      delivery,
      rule,
      CurrencyAmountDto.from(worth, terms.currencyCode),
      required,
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
