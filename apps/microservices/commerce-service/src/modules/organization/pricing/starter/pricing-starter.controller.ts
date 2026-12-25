import { Controller, Logger } from '@nestjs/common';
import { MessagePattern } from '@nestjs/microservices';
import type { SuccessResponseDto } from '@vritti/api-sdk/responses';
import { PricingStarterService } from './pricing-starter.service';

@Controller()
export class PricingStarterController {
  private readonly logger = new Logger(PricingStarterController.name);

  constructor(private readonly service: PricingStarterService) {}

  @MessagePattern({ cmd: 'org.pricing.addStarterSetup' })
  async addStarterSetup(): Promise<SuccessResponseDto> {
    this.logger.log('pricing.addStarterSetup');
    return this.service.addStarterSetup();
  }
}
