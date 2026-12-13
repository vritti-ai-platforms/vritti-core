import { Injectable, Logger } from '@nestjs/common';
import { BadRequestException, NotFoundException } from '@vritti/api-sdk/exceptions';
import { type CurrencyAmountDto, type CurrencyCode, majorToMinor } from '@vritti/api-sdk/money';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import type { Order, OrderManualPayment } from '@/db/schema';
import { OrderManualPaymentDto } from '../dto/entity/order-manual-payment.dto';
import type { CreateOrderManualPaymentDto } from '../dto/request/create-order-manual-payment.dto';
import type { DeleteOrderManualPaymentDto } from '../dto/request/delete-order-manual-payment.dto';
import type { UpdateOrderManualPaymentDto } from '../dto/request/update-order-manual-payment.dto';
import { OrderManualPaymentsDomainRepository } from '../repositories/order-manual-payments.repository';

export type ManualPaymentOrder = Pick<Order, 'id' | 'orderNumber' | 'currencyCode'>;

@Injectable()
export class OrderManualPaymentsDomainService {
  private readonly logger = new Logger(OrderManualPaymentsDomainService.name);

  constructor(private readonly repository: OrderManualPaymentsDomainRepository) {}

  // Records a payment staff took for the order outside any gateway: cash, UPI, a bank transfer, a card machine
  async create(
    order: ManualPaymentOrder,
    dto: CreateOrderManualPaymentDto,
  ): Promise<CreateResponseDto<{ id: string }>> {
    const amount = paymentMinor(dto.amount, order.currencyCode);
    const created = await this.repository.create({
      orderId: order.id,
      amount,
      currencyCode: order.currencyCode,
      method: dto.method,
      reference: dto.reference ?? null,
      paidAt: new Date(dto.paidAt),
      notes: dto.notes ?? null,
      createdBy: dto.createdBy,
    });
    this.logger.log(`Order ${order.orderNumber}: recorded ${dto.method} payment ${created.id} of ${amount}`);
    return { success: true, message: `Payment recorded on ${order.orderNumber}.`, data: { id: created.id } };
  }

  // Changes a payment recorded against the order
  async update(order: ManualPaymentOrder, dto: UpdateOrderManualPaymentDto): Promise<SuccessResponseDto> {
    const existing = await this.requireInOrder(order, dto.paymentId);
    await this.repository.update(existing.id, {
      amount: paymentMinor(dto.amount, order.currencyCode),
      method: dto.method,
      reference: dto.reference ?? null,
      paidAt: new Date(dto.paidAt),
      notes: dto.notes ?? null,
    });
    this.logger.log(`Order ${order.orderNumber}: updated payment ${existing.id}`);
    return { success: true, message: `Payment on ${order.orderNumber} updated.` };
  }

  // Returns the payments recorded against the order, latest first
  async findAllByOrderId(orderId: string): Promise<OrderManualPaymentDto[]> {
    const rows = await this.repository.findAllByOrderId(orderId);
    return rows.map((row) => OrderManualPaymentDto.from(row));
  }

  // Deletes a payment recorded against the order
  async delete(order: ManualPaymentOrder, dto: DeleteOrderManualPaymentDto): Promise<SuccessResponseDto> {
    const existing = await this.requireInOrder(order, dto.paymentId);
    await this.repository.delete(existing.id);
    this.logger.log(`Order ${order.orderNumber}: deleted payment ${existing.id}`);
    return { success: true, message: `Payment removed from ${order.orderNumber}.` };
  }

  private async requireInOrder(order: ManualPaymentOrder, id: string): Promise<OrderManualPayment> {
    const existing = await this.repository.findInOrder(order.id, id);
    if (!existing) throw new NotFoundException('Payment not found on this order.');
    return existing;
  }
}

// The amount in minor units, refused when it is not in the order's currency or not above zero
function paymentMinor(amount: CurrencyAmountDto, currencyCode: string): bigint {
  if (amount.currency !== currencyCode) {
    throw new BadRequestException({
      label: 'Wrong Currency',
      detail: `This order is priced in ${currencyCode}.`,
      errors: [{ field: 'amount', message: `Use ${currencyCode}` }],
    });
  }
  const minor = majorToMinor(amount.value, currencyCode as CurrencyCode, 'amount');
  if (minor <= 0n) {
    throw new BadRequestException({
      label: 'Amount Needed',
      detail: 'A payment must be for more than zero.',
      errors: [{ field: 'amount', message: 'More than zero' }],
    });
  }
  return minor;
}
