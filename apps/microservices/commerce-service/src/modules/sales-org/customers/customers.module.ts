import { CustomersDomainModule } from '@domain/customers/customers.module';
import { Module } from '@nestjs/common';
import { SoCustomersController } from './customers.controller';

@Module({
  imports: [CustomersDomainModule],
  controllers: [SoCustomersController],
})
export class SoCustomersModule {}
