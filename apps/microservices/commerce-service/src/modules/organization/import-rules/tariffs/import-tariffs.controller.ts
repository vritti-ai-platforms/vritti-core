import type { ImportTariffDto } from '@domain/import-rules/dto/entity/import-tariff.dto';
import { CreateImportTariffDto, UpdateImportTariffDto } from '@domain/import-rules/dto/request/import-tariff.dto';
import { ImportTariffsDomainService } from '@domain/import-rules/services/import-tariffs.service';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { TableState } from '@vritti/api-sdk/data-table';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { OrgImportTariffsService } from './services/org-import-tariffs.service';

@Controller()
export class OrgImportTariffsController {
  private readonly logger = new Logger(OrgImportTariffsController.name);

  constructor(
    private readonly service: OrgImportTariffsService,
    private readonly tariffsService: ImportTariffsDomainService,
  ) {}

  // Adds what a charge comes to for some goods from a day on
  @MessagePattern({ cmd: 'org.importRules.tariffs.create' })
  create(@Payload() dto: CreateImportTariffDto): Promise<CreateResponseDto<{ id: string }>> {
    this.logger.log('org.importRules.tariffs.create');
    return this.service.create(dto);
  }

  // Changes a tariff's goods, rate or dates
  @MessagePattern({ cmd: 'org.importRules.tariffs.update' })
  update(@Payload() dto: UpdateImportTariffDto): Promise<SuccessResponseDto> {
    this.logger.log(`org.importRules.tariffs.update — id: ${dto.id}`);
    return this.service.update(dto);
  }

  // Returns one page of tariffs
  @MessagePattern({ cmd: 'org.importRules.tariffs.table' })
  table(@Payload() state: TableState): Promise<{ result: ImportTariffDto[]; count: number }> {
    this.logger.log('org.importRules.tariffs.table');
    return this.tariffsService.findForTable(state);
  }

  // Deletes a tariff
  @MessagePattern({ cmd: 'org.importRules.tariffs.delete' })
  delete(@Payload() data: { id: string }): Promise<SuccessResponseDto> {
    this.logger.log(`org.importRules.tariffs.delete — id: ${data.id}`);
    return this.service.delete(data.id);
  }
}
