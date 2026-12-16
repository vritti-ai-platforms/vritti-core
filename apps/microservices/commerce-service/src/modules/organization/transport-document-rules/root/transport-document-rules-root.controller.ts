import type { TransportDocumentRuleDto } from '@domain/transport-document-rules/dto/entity/transport-document-rule.dto';
import { CreateTransportDocumentRuleDto } from '@domain/transport-document-rules/dto/request/create-transport-document-rule.dto';
import { UpdateTransportDocumentRuleDto } from '@domain/transport-document-rules/dto/request/update-transport-document-rule.dto';
import { TransportDocumentRulesDomainService } from '@domain/transport-document-rules/services/transport-document-rules.service';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { TableState } from '@vritti/api-sdk/data-table';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';

@Controller()
export class TransportDocumentRulesRootController {
  private readonly logger = new Logger(TransportDocumentRulesRootController.name);

  constructor(private readonly service: TransportDocumentRulesDomainService) {}

  // Sets the document goods sent from a country or one of its regions travel with
  @MessagePattern({ cmd: 'org.transportDocumentRules.create' })
  create(@Payload() dto: CreateTransportDocumentRuleDto): Promise<CreateResponseDto<{ id: string }>> {
    this.logger.log(`org.transportDocumentRules.create — country: ${dto.countryCode}`);
    return this.service.create(dto);
  }

  // Changes a rule's document name and threshold
  @MessagePattern({ cmd: 'org.transportDocumentRules.update' })
  update(@Payload() dto: UpdateTransportDocumentRuleDto): Promise<SuccessResponseDto> {
    this.logger.log(`org.transportDocumentRules.update — id: ${dto.id}`);
    return this.service.update(dto);
  }

  // Returns one page of the rules
  @MessagePattern({ cmd: 'org.transportDocumentRules.table' })
  table(@Payload() state: TableState): Promise<{ result: TransportDocumentRuleDto[]; count: number }> {
    this.logger.log('org.transportDocumentRules.table');
    return this.service.findForTable(state);
  }

  // Removes a rule
  @MessagePattern({ cmd: 'org.transportDocumentRules.delete' })
  delete(@Payload() data: { id: string }): Promise<SuccessResponseDto> {
    this.logger.log(`org.transportDocumentRules.delete — id: ${data.id}`);
    return this.service.delete(data.id);
  }
}
