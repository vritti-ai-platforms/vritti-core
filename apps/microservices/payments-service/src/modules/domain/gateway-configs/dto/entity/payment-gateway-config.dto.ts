import {
  type PaymentCheckoutMode,
  type PaymentGatewayConfig,
  type PaymentGatewayConfigKind,
  PaymentGatewayConfigKindValues,
} from '@/db/schema';
import { type PaymentGatewayConfigStatus, paymentGatewayConfigStatus } from '../../payment-gateway-config-status';

export class PaymentGatewayConfigDto {
  id: string;
  kind: PaymentGatewayConfigKind;
  gatewayCode: string;
  keyId: string | null;
  hasWebhookSecret: boolean;
  gatewayAccountId: string;
  platformFeeBps: number;
  logoLightUrl: string | null;
  logoDarkUrl: string | null;
  checkoutMode: PaymentCheckoutMode;
  verifiedAt: string | null;
  webhookVerifiedAt: string | null;
  lastWebhookAt: string | null;
  status: PaymentGatewayConfigStatus;
  createdAt: string;
  updatedAt: string;

  // Creates a DTO without secrets, withholding Vritti's key id from an organization (tenantView)
  static from(row: PaymentGatewayConfig, options: { tenantView?: boolean } = {}): PaymentGatewayConfigDto {
    const dto = new PaymentGatewayConfigDto();
    dto.id = row.id;
    dto.kind = row.kind;
    dto.gatewayCode = row.gatewayCode;
    dto.keyId = options.tenantView && row.kind === PaymentGatewayConfigKindValues.PLATFORM ? null : row.keyId;
    dto.hasWebhookSecret = row.webhookSecret !== null;
    dto.gatewayAccountId = row.gatewayAccountId;
    dto.platformFeeBps = row.platformFeeBps;
    dto.logoLightUrl = row.logoLightUrl ?? null;
    dto.logoDarkUrl = row.logoDarkUrl ?? null;
    dto.checkoutMode = row.checkoutMode;
    dto.verifiedAt = row.verifiedAt?.toISOString() ?? null;
    dto.webhookVerifiedAt = row.webhookVerifiedAt?.toISOString() ?? null;
    dto.lastWebhookAt = row.lastWebhookAt?.toISOString() ?? null;
    dto.status = paymentGatewayConfigStatus(row);
    dto.createdAt = row.createdAt.toISOString();
    dto.updatedAt = row.updatedAt.toISOString();
    return dto;
  }
}
