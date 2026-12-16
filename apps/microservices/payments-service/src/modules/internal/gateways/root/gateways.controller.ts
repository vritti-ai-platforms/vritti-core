import { Controller, Logger } from '@nestjs/common';
import { MessagePattern } from '@nestjs/microservices';
import { type GatewayListResult, GatewaysService } from './services/gateways.service';

@Controller()
export class GatewaysController {
  private readonly logger = new Logger(GatewaysController.name);

  constructor(private readonly service: GatewaysService) {}

  // Lists the gateways that have a transport, with what each one takes and supports
  @MessagePattern({ cmd: 'payments.gateways.list' })
  async list(): Promise<GatewayListResult> {
    this.logger.log('gateways.list');
    return this.service.list();
  }
}
