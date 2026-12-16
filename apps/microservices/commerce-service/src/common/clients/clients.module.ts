import { Global, Module } from '@nestjs/common';
import { LogisticsClientService } from './logistics-client.service';
import { PaymentsClientService } from './payments-client.service';

@Global()
@Module({
  providers: [LogisticsClientService, PaymentsClientService],
  exports: [LogisticsClientService, PaymentsClientService],
})
export class ClientsModule {}
