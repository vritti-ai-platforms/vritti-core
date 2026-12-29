import type { ImportChargeDto } from '@domain/import-rules/dto/entity/import-charge.dto';
import { CreateImportChargeDto, UpdateImportChargeDto } from '@domain/import-rules/dto/request/import-charge.dto';
import { ImportChargesDomainService } from '@domain/import-rules/services/import-charges.service';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { TableState } from '@vritti/api-sdk/data-table';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { OrgImportChargesService } from './services/org-import-charges.service';

@Controller()
export class OrgImportChargesController {
  private readonly logger = new Logger(OrgImportChargesController.name);

  constructor(
    private readonly service: OrgImportChargesService,
    private readonly chargesService: ImportChargesDomainService,
  ) {}

  // Adds a duty, import tax or fee a country charges on imports
  @MessagePattern({ cmd: 'org.importRules.charges.create' })
  create(@Payload() dto: CreateImportChargeDto): Promise<CreateResponseDto<{ id: string; code: string }>> {
    this.logger.log('org.importRules.charges.create');
    return this.service.create(dto);
  }

  // Changes how an import charge is worked out
  @MessagePattern({ cmd: 'org.importRules.charges.update' })
  update(@Payload() dto: UpdateImportChargeDto): Promise<SuccessResponseDto> {
    this.logger.log(`org.importRules.charges.update — id: ${dto.id}`);
    return this.service.update(dto);
  }

  // Returns one page of import charges
  @MessagePattern({ cmd: 'org.importRules.charges.table' })
  table(@Payload() state: TableState): Promise<{ result: ImportChargeDto[]; count: number }> {
    this.logger.log('org.importRules.charges.table');
    return this.chargesService.findForTable(state);
  }

  // Deletes an import charge with its tariffs
  @MessagePattern({ cmd: 'org.importRules.charges.delete' })
  delete(@Payload() data: { id: string }): Promise<SuccessResponseDto> {
    this.logger.log(`org.importRules.charges.delete — id: ${data.id}`);
    return this.service.delete(data.id);
  }
}
