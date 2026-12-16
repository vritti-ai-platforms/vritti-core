import type { CourierAccountDto } from '@domain/provider-accounts/dto/entity/courier-account.dto';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import { SiteCouriersDto } from './dto/request/site-couriers.dto';
import { CouriersRootService } from './services/couriers-root.service';

@Controller()
export class CouriersRootController {
  private readonly logger = new Logger(CouriersRootController.name);

  constructor(private readonly service: CouriersRootService) {}

  // Returns the verified accounts a site ships with, never their credentials, webhook code or webhook secret
  @MessagePattern({ cmd: 'logistics.couriers.forSite' })
  forSite(@Payload() dto: SiteCouriersDto): Promise<CourierAccountDto[]> {
    this.logger.log(`couriers.forSite — site: ${dto.siteId}`);
    return this.service.forSite(dto);
  }
}
