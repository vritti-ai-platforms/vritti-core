import type { CreateTransportDocumentRuleDto } from '@commerce/transport-document-rules/dto/request/create-transport-document-rule.dto';
import type { UpdateTransportDocumentRuleDto } from '@commerce/transport-document-rules/dto/request/update-transport-document-rule.dto';
import type {
  CreatedTransportDocumentRuleResponseDto,
  TransportDocumentRuleResponseDto,
} from '@commerce/transport-document-rules/dto/response/transport-document-rule-response.dto';
import type { TransportDocumentRuleTableResponseDto } from '@commerce/transport-document-rules/dto/response/transport-document-rule-table-response.dto';
import { Injectable, Logger } from '@nestjs/common';
import { TableStateService } from '@vritti/api-sdk/data-table';
import { NatsClientService } from '@vritti/api-sdk/nats';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';

const TABLE_SLUG = 'commerce-org-transport-document-rules';

@Injectable()
export class TransportDocumentRulesGatewayService {
  private readonly logger = new Logger(TransportDocumentRulesGatewayService.name);

  constructor(
    private readonly nats: NatsClientService,
    private readonly tableStateService: TableStateService,
  ) {}

  // Sets the document goods sent from a country or one of its regions travel with
  create(dto: CreateTransportDocumentRuleDto): Promise<CreateResponseDto<CreatedTransportDocumentRuleResponseDto>> {
    this.logger.log(`org.transportDocumentRules.create — country: ${dto.countryCode}`);
    return this.nats.send('commerce', 'org.transportDocumentRules.create', dto);
  }

  // Changes a rule's document name and threshold
  update(id: string, dto: UpdateTransportDocumentRuleDto): Promise<SuccessResponseDto> {
    this.logger.log(`org.transportDocumentRules.update — id: ${id}`);
    return this.nats.send('commerce', 'org.transportDocumentRules.update', { id, ...dto });
  }

  // Returns one page of the rules
  async findForTable(userId: string): Promise<TransportDocumentRuleTableResponseDto> {
    this.logger.log('org.transportDocumentRules.table');
    const { state, activeViewId } = await this.tableStateService.getTableState(userId, TABLE_SLUG);
    const { result, count } = await this.nats.send<{ result: TransportDocumentRuleResponseDto[]; count: number }>(
      'commerce',
      'org.transportDocumentRules.table',
      state,
    );
    return { result, count, state, activeViewId };
  }

  // Removes a rule
  delete(id: string): Promise<SuccessResponseDto> {
    this.logger.log(`org.transportDocumentRules.delete — id: ${id}`);
    return this.nats.send('commerce', 'org.transportDocumentRules.delete', { id });
  }
}
