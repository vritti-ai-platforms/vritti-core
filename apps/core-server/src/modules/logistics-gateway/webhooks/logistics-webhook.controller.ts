import { Controller, HttpCode, HttpStatus, Logger, Param, ParseUUIDPipe, Post, Req } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import { AuthType, Require, SkipCsrf } from '@vritti/api-sdk/auth';
import type { FastifyRequest } from 'fastify';
import { type LogisticsWebhookIngestResult, LogisticsWebhookService } from './services/logistics-webhook.service';

// Public by necessity: a provider calls the literal URL registered with it. A provider that does not sign its updates
// is matched by the webhook code the URL ends with.
@ApiExcludeController()
@Controller('logistics/webhooks')
@SkipCsrf()
export class LogisticsWebhookController {
  private readonly logger = new Logger(LogisticsWebhookController.name);

  constructor(private readonly service: LogisticsWebhookService) {}

  // Accepts a provider update and queues it for logistics-service, which finds the account the code names
  @Post(':orgId/:providerCode/:webhookCode')
  @Require(AuthType.Public)
  @HttpCode(HttpStatus.OK)
  receive(
    @Req() request: FastifyRequest,
    @Param('orgId', ParseUUIDPipe) orgId: string,
    @Param('providerCode') providerCode: string,
    @Param('webhookCode') webhookCode: string,
  ): Promise<LogisticsWebhookIngestResult> {
    // The code is the URL's secret and is never logged
    this.logger.log(`POST /logistics/webhooks/${orgId}/${providerCode}`);
    return this.service.ingest(request, orgId, providerCode, webhookCode);
  }
}
