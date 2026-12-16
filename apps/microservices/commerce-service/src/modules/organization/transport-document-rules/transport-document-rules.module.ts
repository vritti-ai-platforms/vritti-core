import { TransportDocumentRulesDomainModule } from '@domain/transport-document-rules/transport-document-rules.module';
import { Module } from '@nestjs/common';
import { TransportDocumentRulesRootController } from './root/transport-document-rules-root.controller';

@Module({
  imports: [TransportDocumentRulesDomainModule],
  controllers: [TransportDocumentRulesRootController],
})
export class OrgTransportDocumentRulesModule {}
