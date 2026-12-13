import { CheckProviderServiceabilityDto } from '@domain/providers/dto/request/check-provider-serviceability.dto';
import { EstimateProviderChargeDto } from '@domain/providers/dto/request/estimate-provider-charge.dto';
import { SendProviderWebhookTestDto } from '@domain/providers/dto/request/send-provider-webhook-test.dto';
import { VerifyProviderCredentialsDto } from '@domain/providers/dto/request/verify-provider-credentials.dto';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import {
  type CheckProviderServiceabilityResult,
  type EstimateProviderChargeResult,
  type ProviderListResult,
  ProvidersService,
  type SendProviderWebhookTestResult,
  type VerifyProviderCredentialsResult,
} from './services/providers.service';

@Controller()
export class ProvidersController {
  private readonly logger = new Logger(ProvidersController.name);

  constructor(private readonly service: ProvidersService) {}

  @MessagePattern({ cmd: 'logistics.providers.list' })
  async list(): Promise<ProviderListResult> {
    this.logger.log('providers.list');
    return this.service.list();
  }

  @MessagePattern({ cmd: 'logistics.providers.verifyCredentials' })
  async verifyCredentials(@Payload() dto: VerifyProviderCredentialsDto): Promise<VerifyProviderCredentialsResult> {
    this.logger.log(`providers.verifyCredentials — provider: ${dto.providerCode}, mode: ${dto.mode}`);
    return this.service.verifyCredentials(dto);
  }

  @MessagePattern({ cmd: 'logistics.providers.sendWebhookTest' })
  async sendWebhookTest(@Payload() dto: SendProviderWebhookTestDto): Promise<SendProviderWebhookTestResult> {
    this.logger.log(`providers.sendWebhookTest — provider: ${dto.providerCode}, mode: ${dto.mode}`);
    return this.service.sendWebhookTest(dto);
  }

  @MessagePattern({ cmd: 'logistics.providers.estimateCharge' })
  async estimateCharge(@Payload() dto: EstimateProviderChargeDto): Promise<EstimateProviderChargeResult> {
    this.logger.log(`providers.estimateCharge — provider: ${dto.providerCode}, mode: ${dto.mode}`);
    return this.service.estimateCharge(dto);
  }

  @MessagePattern({ cmd: 'logistics.providers.checkServiceability' })
  async checkServiceability(
    @Payload() dto: CheckProviderServiceabilityDto,
  ): Promise<CheckProviderServiceabilityResult> {
    this.logger.log(`providers.checkServiceability — provider: ${dto.providerCode}, mode: ${dto.mode}`);
    return this.service.checkServiceability(dto);
  }
}
