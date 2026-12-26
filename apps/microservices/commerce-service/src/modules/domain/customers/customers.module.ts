import { Module } from '@nestjs/common';
import { CustomersDomainRepository } from './repositories/customers.repository';
import { CustomersDomainService } from './services/customers.service';

@Module({
  providers: [CustomersDomainRepository, CustomersDomainService],
  exports: [CustomersDomainService],
})
export class CustomersDomainModule {}
