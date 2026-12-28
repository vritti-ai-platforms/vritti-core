import { GatewayConfigsDomainService } from '@domain/gateway-configs/services/gateway-configs.service';
import { GatewayRegistry } from '@domain/gateways/gateway-registry';
import type { NormalizedRefund, RefundResult } from '@domain/gateways/gateway-transport';
import { PaymentIntentsDomainService } from '@domain/payment-intents/services/payment-intents.service';
import { PaymentPartRefundDto } from '@domain/payment-part-refunds/dto/entity/payment-part-refund.dto';
import { PaymentPartRefundsDomainRepository } from '@domain/payment-part-refunds/repositories/payment-part-refunds.repository';
import { Injectable, Logger } from '@nestjs/common';
import { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { BadRequestException, ConflictException } from '@vritti/api-sdk/exceptions';
import {
  type PaymentIntent,
  PaymentIntentStatusValues,
  type PaymentPartRefund,
  PaymentPartRefundStatusValues,
} from '@/db/schema';
import type { PaymentPartRefundLookupDto } from '../dto/request/payment-part-refund.dto';
import type { RefundPaymentPartDto } from '../dto/request/refund-payment-part.dto';
import { refusalReason } from '../refund-refusal';

// Owns the refunds of part of a payment. The payment stays received; each part is written down before the gateway is
// asked, under an id the gateway is asked with, so an answer lost on the way is looked up and never asked twice
@Injectable()
export class PaymentIntentsPartRefundsService {
  private readonly logger = new Logger(PaymentIntentsPartRefundsService.name);

  constructor(
    private readonly database: PrimaryDatabaseService,
    private readonly registry: GatewayRegistry,
    private readonly intentsService: PaymentIntentsDomainService,
    private readonly configs: GatewayConfigsDomainService,
    private readonly repository: PaymentPartRefundsDomainRepository,
  ) {}

  // Refunds part of a received payment for one of the things it paid. A repeat answers with the refund already asked
  // for, and a refund the gateway failed is asked again
  async refund(dto: RefundPaymentPartDto): Promise<PaymentPartRefundDto> {
    const amount = BigInt(dto.amountMinor);
    const { intent, part, isNew } = await this.database.runInTransaction(() =>
      this.open(dto.paymentIntentId, dto.referenceId, amount),
    );
    if (!isNew) return this.syncPart(intent, part);
    return PaymentPartRefundDto.from(await this.ask(intent, part), intent.currency);
  }

  // Asks the gateway where a refund of part of a payment stands; null when none was asked for
  async sync(dto: PaymentPartRefundLookupDto): Promise<PaymentPartRefundDto | null> {
    const intent = await this.intentsService.require(dto.paymentIntentId);
    const part = await this.repository.findByReference(intent.id, dto.referenceId);
    return part ? this.syncPart(intent, part) : null;
  }

  // Asks the gateway after every part refund it has not settled, for the sweep; one failing never stops the rest
  async syncPending(limit: number): Promise<void> {
    for (const part of await this.repository.findPending(limit)) {
      try {
        await this.syncPart(await this.intentsService.require(part.intentId), part);
      } catch (error: unknown) {
        this.logger.warn(`Sync of part refund ${part.id} failed: ${error instanceof Error ? error.message : error}`);
      }
    }
  }

  // Applies a refund the gateway reported to the part of the payment it returns, in the caller's transaction; false
  // when it is not a part asked for
  async apply(intent: PaymentIntent, refund: NormalizedRefund): Promise<boolean> {
    const parts = await this.repository.findByIntentId(intent.id);
    const part =
      parts.find((candidate) => candidate.providerRefundId === refund.providerRefundId) ??
      parts.find(
        (candidate) =>
          candidate.providerRefundId === null &&
          candidate.status === PaymentPartRefundStatusValues.PENDING &&
          candidate.amount === refund.amount,
      );
    if (!part) return false;
    await this.settle(part, refund);
    return true;
  }

  // Returns the refund of part of a payment for one of the things it paid, null when none was asked for
  async findByReference(dto: PaymentPartRefundLookupDto): Promise<PaymentPartRefundDto | null> {
    const intent = await this.intentsService.require(dto.paymentIntentId);
    const part = await this.repository.findByReference(intent.id, dto.referenceId);
    return part ? PaymentPartRefundDto.from(part, intent.currency) : null;
  }

  // Returns how much of a payment its part refunds return, those still with the gateway included
  async findRefundedAmount(intentId: string): Promise<bigint> {
    return refundedAmount(await this.repository.findByIntentId(intentId));
  }

  // Writes down the part to refund with the payment locked, so two parts never return more than was paid. One already
  // asked for is returned as it is
  private async open(
    intentId: string,
    referenceId: string,
    amount: bigint,
  ): Promise<{ intent: PaymentIntent; part: PaymentPartRefund; isNew: boolean }> {
    const intent = await this.intentsService.lock(intentId);
    const parts = await this.repository.findByIntentId(intent.id);
    const existing = parts.find((part) => part.referenceId === referenceId);
    if (existing && existing.status !== PaymentPartRefundStatusValues.FAILED) {
      if (existing.amount !== amount) {
        throw new ConflictException({
          label: 'Already Refunded',
          detail: 'Another amount of this payment has already been refunded for the same order.',
        });
      }
      return { intent, part: existing, isNew: false };
    }
    if (intent.status !== PaymentIntentStatusValues.SUCCEEDED || !intent.providerPaymentId) {
      throw new BadRequestException({
        label: 'Nothing To Refund',
        detail: 'Only a received payment that is not being refunded in full can be refunded in part.',
      });
    }
    if (amount <= 0n || refundedAmount(parts) + amount >= intent.amount) {
      throw new BadRequestException({
        label: 'Amount Too Large',
        detail: 'A part refund must leave some of the payment. Refund the whole payment instead.',
        errors: [{ field: 'amountMinor', message: 'More than is left of the payment' }],
      });
    }
    const transport = this.registry.resolve(intent.gatewayCode);
    if (!transport.refundPayment || !transport.findRefund) {
      throw new BadRequestException({
        label: 'Part Refunds Not Supported',
        detail: `Part of a payment through ${intent.gatewayCode} can't be refunded here. Refund it in the gateway's dashboard.`,
      });
    }
    const asked = {
      amount,
      status: PaymentPartRefundStatusValues.PENDING,
      merchantRefundId: merchantRefundIdFor(intent.id),
      providerRefundId: null,
      failureMessage: null,
    };
    const part = existing
      ? await this.repository.update(existing.id, asked)
      : await this.repository.create({ intentId: intent.id, referenceId, ...asked });
    return { intent, part, isNew: true };
  }

  // Asks the gateway for a part written down. A refusal marks it failed; no clear answer leaves it pending, to be looked
  // up under the id it was asked with
  private async ask(intent: PaymentIntent, part: PaymentPartRefund): Promise<PaymentPartRefund> {
    const transport = this.registry.resolve(intent.gatewayCode);
    if (!transport.refundPayment || !intent.providerPaymentId) return part;
    let result: RefundResult;
    try {
      const { credentials } = await this.configs.getDecryptedCredentials(intent.configId);
      result = await transport.refundPayment(credentials, {
        providerPaymentId: intent.providerPaymentId,
        providerOrderId: intent.providerOrderId,
        amount: part.amount,
        refundId: part.merchantRefundId,
        part: true,
      });
    } catch (error: unknown) {
      const reason = refusalReason(error);
      this.logger.warn(`Part refund ${part.id} of intent ${intent.id} was not taken: ${reason ?? 'no clear answer'}`);
      if (!reason) return part;
      return this.repository.update(part.id, {
        status: PaymentPartRefundStatusValues.FAILED,
        failureMessage: reason,
      });
    }
    this.logger.log(
      `Part refund ${result.providerRefundId} (${result.status}) of ${part.amount} asked for ${intent.id}`,
    );
    return this.database.runInTransaction(async () => {
      await this.intentsService.lock(intent.id);
      const current = await this.repository.findByReference(intent.id, part.referenceId);
      // The gateway's refund webhook may have settled it first
      if (!current || current.status !== PaymentPartRefundStatusValues.PENDING) return current ?? part;
      return this.repository.update(part.id, {
        providerRefundId: result.providerRefundId,
        ...(result.status === 'processed' && {
          status: PaymentPartRefundStatusValues.REFUNDED,
          refundedAt: new Date(),
        }),
      });
    });
  }

  // Brings a pending part to what the gateway says of it. One it never took is asked again under the same id
  private async syncPart(intent: PaymentIntent, part: PaymentPartRefund): Promise<PaymentPartRefundDto> {
    const unchanged = PaymentPartRefundDto.from(part, intent.currency);
    const transport = this.registry.resolve(intent.gatewayCode);
    if (part.status !== PaymentPartRefundStatusValues.PENDING || !transport.findRefund || !intent.providerPaymentId) {
      return unchanged;
    }
    const { credentials } = await this.configs.getDecryptedCredentials(intent.configId);
    const refund = await transport.findRefund(credentials, {
      providerPaymentId: intent.providerPaymentId,
      providerOrderId: intent.providerOrderId,
      refundId: part.merchantRefundId,
    });
    if (!refund) {
      if (part.providerRefundId !== null) return unchanged;
      return PaymentPartRefundDto.from(await this.ask(intent, part), intent.currency);
    }
    const settled = await this.database.runInTransaction(async () => {
      await this.intentsService.lock(intent.id);
      return this.settle(part, refund);
    });
    return PaymentPartRefundDto.from(settled, intent.currency);
  }

  // Writes what the gateway said of a part's refund; one already returned stays so
  private async settle(part: PaymentPartRefund, refund: NormalizedRefund): Promise<PaymentPartRefund> {
    if (part.status === PaymentPartRefundStatusValues.REFUNDED) return part;
    const { providerRefundId } = refund;
    switch (refund.status) {
      case 'processed':
        return this.repository.update(part.id, {
          status: PaymentPartRefundStatusValues.REFUNDED,
          providerRefundId,
          failureMessage: null,
          refundedAt: new Date(),
        });
      case 'failed':
        return this.repository.update(part.id, {
          status: PaymentPartRefundStatusValues.FAILED,
          providerRefundId,
          failureMessage: refund.errorDescription,
        });
      case 'pending':
        return this.repository.update(part.id, { providerRefundId });
    }
  }
}

// What the parts not failed return together
function refundedAmount(parts: PaymentPartRefund[]): bigint {
  return parts.reduce(
    (sum, part) => (part.status === PaymentPartRefundStatusValues.FAILED ? sum : sum + part.amount),
    0n,
  );
}

// The merchant's id for one attempt at refunding part of a payment, within the 40 letters, digits and underscores a
// gateway takes
function merchantRefundIdFor(intentId: string): string {
  return `rp_${intentId.replaceAll('-', '').slice(-26)}_${Date.now().toString(36)}`;
}
