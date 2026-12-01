import type { SupplierPurchasingOrgDto } from '@domain/supplier-purchasing-orgs/dto/entity/supplier-purchasing-org.dto';
import { CreateOrgSupplierPurchasingOrgDto } from '@domain/supplier-purchasing-orgs/dto/request/create-org-supplier-purchasing-org.dto';
import { SupplierPurchasingOrgsDomainService } from '@domain/supplier-purchasing-orgs/services/supplier-purchasing-orgs.service';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { TableState } from '@vritti/api-sdk/data-table';
import type { CreateResponseDto } from '@vritti/api-sdk/responses';
import { OrgSupplierPurchasingOrgsService } from './services/org-supplier-purchasing-orgs.service';

@Controller()
export class OrgSupplierPurchasingOrgsController {
  private readonly logger = new Logger(OrgSupplierPurchasingOrgsController.name);

  constructor(
    private readonly domainService: SupplierPurchasingOrgsDomainService,
    private readonly localService: OrgSupplierPurchasingOrgsService,
  ) {}

  // Extends a supplier to a purchasing org of the organization with its buying terms
  @MessagePattern({ cmd: 'org.suppliers.purchasingOrgs.create' })
  create(@Payload() dto: CreateOrgSupplierPurchasingOrgDto): Promise<CreateResponseDto<{ id: string }>> {
    this.logger.log(
      `org.suppliers.purchasingOrgs.create — supplierId: ${dto.supplierId}, purchasingOrganizationId: ${dto.purchasingOrganizationId}`,
    );
    return this.localService.create(dto);
  }

  // Returns one page of the purchasing orgs a supplier is extended to, with its buying terms in each
  @MessagePattern({ cmd: 'org.suppliers.purchasingOrgs.table' })
  table(
    @Payload() data: { supplierId: string } & TableState,
  ): Promise<{ result: SupplierPurchasingOrgDto[]; count: number }> {
    const { supplierId, ...state } = data;
    this.logger.log(`org.suppliers.purchasingOrgs.table — supplierId: ${supplierId}`);
    return this.domainService.findForSupplierTable(supplierId, state);
  }

  // Returns the ids of every purchasing org a supplier is extended to, for pickers that offer only the others
  @MessagePattern({ cmd: 'org.suppliers.purchasingOrgs.findIds' })
  findIds(@Payload() data: { supplierId: string }): Promise<string[]> {
    this.logger.log(`org.suppliers.purchasingOrgs.findIds — supplierId: ${data.supplierId}`);
    return this.domainService.findPurchasingOrgIds(data.supplierId);
  }
}
