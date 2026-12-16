import { Module } from '@nestjs/common';
import { TransportDocumentRulesDomainRepository } from './repositories/transport-document-rules.repository';
import { TransportDocumentRulesDomainService } from './services/transport-document-rules.service';

@Module({
  providers: [TransportDocumentRulesDomainRepository, TransportDocumentRulesDomainService],
  exports: [TransportDocumentRulesDomainService],
})
export class TransportDocumentRulesDomainModule {}
