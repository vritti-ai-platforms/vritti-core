import type { SupplierLegalEntityDto } from '@domain/supplier-legal-entities/dto/entity/supplier-legal-entity.dto';
import { CreateOrgSupplierLegalEntityDto } from '@domain/supplier-legal-entities/dto/request/create-org-supplier-legal-entity.dto';
import { SupplierLegalEntitiesDomainService } from '@domain/supplier-legal-entities/services/supplier-legal-entities.service';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { TableState } from '@vritti/api-sdk/data-table';
import type { CreateResponseDto } from '@vritti/api-sdk/responses';

@Controller()
export class OrgSupplierLegalEntitiesController {
  private readonly logger = new Logger(OrgSupplierLegalEntitiesController.name);

  constructor(private readonly domainService: SupplierLegalEntitiesDomainService) {}

  // Extends a supplier to a legal entity of the organization with its invoice and payment data there
  @MessagePattern({ cmd: 'org.suppliers.legalEntities.create' })
  create(
    @Payload() dto: CreateOrgSupplierLegalEntityDto,
  ): Promise<CreateResponseDto<{ id: string; supplierId: string }>> {
    const { legalEntityId, ...data } = dto;
    this.logger.log(
      `org.suppliers.legalEntities.create — supplierId: ${dto.supplierId}, legalEntityId: ${legalEntityId}`,
    );
    return this.domainService.create(data, legalEntityId);
  }

  // Returns one page of the legal entities a supplier is extended to, with its invoice and payment data in each
  @MessagePattern({ cmd: 'org.suppliers.legalEntities.table' })
  table(
    @Payload() data: { supplierId: string } & TableState,
  ): Promise<{ result: SupplierLegalEntityDto[]; count: number }> {
    const { supplierId, ...state } = data;
    this.logger.log(`org.suppliers.legalEntities.table — supplierId: ${supplierId}`);
    return this.domainService.findForSupplierTable(supplierId, state);
  }

  // Returns the ids of every legal entity a supplier is extended to, for pickers that offer only the others
  @MessagePattern({ cmd: 'org.suppliers.legalEntities.findIds' })
  findIds(@Payload() data: { supplierId: string }): Promise<string[]> {
    this.logger.log(`org.suppliers.legalEntities.findIds — supplierId: ${data.supplierId}`);
    return this.domainService.findLegalEntityIds(data.supplierId);
  }
}
