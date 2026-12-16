import { CheckProviderServiceabilityDto } from '@domain/providers/dto/request/check-provider-serviceability.dto';
import { EstimateProviderChargeDto } from '@domain/providers/dto/request/estimate-provider-charge.dto';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import {
  type CheckProviderServiceabilityResult,
  type EstimateProviderChargeResult,
  type ProviderListResult,
  ProvidersService,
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

  @MessagePattern({ cmd: 'logistics.providers.estimateCharge' })
  async estimateCharge(@Payload() dto: EstimateProviderChargeDto): Promise<EstimateProviderChargeResult> {
    this.logger.log(`providers.estimateCharge — account: ${dto.accountId}`);
    return this.service.estimateCharge(dto);
  }

  @MessagePattern({ cmd: 'logistics.providers.checkServiceability' })
  async checkServiceability(
    @Payload() dto: CheckProviderServiceabilityDto,
  ): Promise<CheckProviderServiceabilityResult> {
    this.logger.log(`providers.checkServiceability — account: ${dto.accountId}`);
    return this.service.checkServiceability(dto);
  }
}
