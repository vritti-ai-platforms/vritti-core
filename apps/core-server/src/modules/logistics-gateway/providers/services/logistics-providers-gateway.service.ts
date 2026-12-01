import type { LogisticsProviderAccountVerificationResponseDto } from '@domain/logistics-provider-account/dto/response/logistics-provider-account-verification-response.dto';
import type { LogisticsWebhookCheckStartedResponseDto } from '@domain/logistics-provider-account/dto/response/logistics-webhook-check-response.dto';
import type { LogisticsProviderAccountDetail } from '@domain/logistics-provider-account/repositories/logistics-provider-account.repository';
import { LogisticsProviderAccountDomainService } from '@domain/logistics-provider-account/services/logistics-provider-account.service';
import { Injectable, Logger } from '@nestjs/common';
import { NatsClientService } from '@vritti/api-sdk/nats';
import type { LogisticsAccountMode } from '@/db/schema';

interface VerifyCredentialsResult {
  ok: true;
}

interface SendWebhookTestResult {
  reference: string;
}

@Injectable()
export class LogisticsProvidersGatewayService {
  private readonly logger = new Logger(LogisticsProvidersGatewayService.name);

  constructor(
    private readonly nats: NatsClientService,
    private readonly accountService: LogisticsProviderAccountDomainService,
  ) {}

  // Has the provider check a credential set on its test or live system before it is saved; a rejection surfaces as the
  // provider's own 400 on the credential fields, and nothing is written. Answers when the check passed
  async verifyCredentials(
    providerCode: string,
    mode: LogisticsAccountMode,
    credentials: Record<string, string>,
  ): Promise<Date> {
    this.logger.log(`logistics.providers.verifyCredentials — new credentials for provider: ${providerCode} (${mode})`);
    await this.nats.send<VerifyCredentialsResult>('logistics', 'logistics.providers.verifyCredentials', {
      providerCode,
      mode,
      credentials,
    });
    return new Date();
  }

  // Has the provider check a guarded account's stored credentials, then records the pass on it
  async verifyAccount(
    account: LogisticsProviderAccountDetail,
  ): Promise<LogisticsProviderAccountVerificationResponseDto> {
    const credentials = this.accountService.decryptCredentials(account);

    this.logger.log(`logistics.providers.verifyCredentials — account: ${account.id} provider: ${account.providerCode}`);
    await this.nats.send<VerifyCredentialsResult>('logistics', 'logistics.providers.verifyCredentials', {
      providerCode: account.providerCode,
      mode: account.mode,
      credentials,
    });

    return this.accountService.markVerified(account);
  }

  // Has the provider send an update to a guarded account's webhook by booking and cancelling a dummy shipment on its
  // test system. The account turns active when that update reaches the webhook route, not here
  async startWebhookCheck(account: LogisticsProviderAccountDetail): Promise<LogisticsWebhookCheckStartedResponseDto> {
    const credentials = this.accountService.decryptCredentials(account);

    this.logger.log(`logistics.providers.sendWebhookTest — account: ${account.id} provider: ${account.providerCode}`);
    const { reference } = await this.nats.send<SendWebhookTestResult>(
      'logistics',
      'logistics.providers.sendWebhookTest',
      {
        providerCode: account.providerCode,
        mode: account.mode,
        credentials,
      },
    );
    return { success: true, message: `Test shipment ${reference} booked.`, reference };
  }
}
