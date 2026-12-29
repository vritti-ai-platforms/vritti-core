import type { ImportValueRuleDto } from '@domain/import-rules/dto/entity/import-value-rule.dto';
import {
  CreateImportValueRuleDto,
  UpdateImportValueRuleDto,
} from '@domain/import-rules/dto/request/import-value-rule.dto';
import { ImportValueRulesDomainService } from '@domain/import-rules/services/import-value-rules.service';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { TableState } from '@vritti/api-sdk/data-table';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { OrgImportValueRulesService } from './services/org-import-value-rules.service';

@Controller()
export class OrgImportValueRulesController {
  private readonly logger = new Logger(OrgImportValueRulesController.name);

  constructor(
    private readonly service: OrgImportValueRulesService,
    private readonly valueRulesService: ImportValueRulesDomainService,
  ) {}

  // Sets what a country counts in the value it charges import duty on
  @MessagePattern({ cmd: 'org.importRules.valueRules.create' })
  create(@Payload() dto: CreateImportValueRuleDto): Promise<CreateResponseDto<{ id: string }>> {
    this.logger.log('org.importRules.valueRules.create');
    return this.service.create(dto);
  }

  // Changes what a country counts in the value it charges import duty on
  @MessagePattern({ cmd: 'org.importRules.valueRules.update' })
  update(@Payload() dto: UpdateImportValueRuleDto): Promise<SuccessResponseDto> {
    this.logger.log(`org.importRules.valueRules.update — id: ${dto.id}`);
    return this.service.update(dto);
  }

  // Returns one page of the countries' customs value rules
  @MessagePattern({ cmd: 'org.importRules.valueRules.table' })
  table(@Payload() state: TableState): Promise<{ result: ImportValueRuleDto[]; count: number }> {
    this.logger.log('org.importRules.valueRules.table');
    return this.valueRulesService.findForTable(state);
  }

  // Deletes a country's customs value rule
  @MessagePattern({ cmd: 'org.importRules.valueRules.delete' })
  delete(@Payload() data: { id: string }): Promise<SuccessResponseDto> {
    this.logger.log(`org.importRules.valueRules.delete — id: ${data.id}`);
    return this.service.delete(data.id);
  }
}
