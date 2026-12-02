import type { SupplierPoEnrollmentDto } from '@domain/supplier-po-enrollments/dto/entity/supplier-po-enrollment.dto';
import { CreateOrgSupplierPoEnrollmentDto } from '@domain/supplier-po-enrollments/dto/request/create-org-supplier-po-enrollment.dto';
import { SetOrgSupplierPoEnrollmentActiveDto } from '@domain/supplier-po-enrollments/dto/request/set-org-supplier-po-enrollment-active.dto';
import { SetOrgSupplierPoEnrollmentBlockedDto } from '@domain/supplier-po-enrollments/dto/request/set-org-supplier-po-enrollment-blocked.dto';
import { UpdateOrgSupplierPoEnrollmentDto } from '@domain/supplier-po-enrollments/dto/request/update-org-supplier-po-enrollment.dto';
import { SupplierPoEnrollmentsDomainService } from '@domain/supplier-po-enrollments/services/supplier-po-enrollments.service';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { TableState } from '@vritti/api-sdk/data-table';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { OrgSupplierPoEnrollmentsService } from './services/org-supplier-po-enrollments.service';

@Controller()
export class OrgSupplierPoEnrollmentsController {
  private readonly logger = new Logger(OrgSupplierPoEnrollmentsController.name);

  constructor(
    private readonly domainService: SupplierPoEnrollmentsDomainService,
    private readonly localService: OrgSupplierPoEnrollmentsService,
  ) {}

  // Enrolls a supplier in a purchasing org of the organization with its buying terms
  @MessagePattern({ cmd: 'org.suppliers.poEnrollments.create' })
  create(@Payload() dto: CreateOrgSupplierPoEnrollmentDto): Promise<CreateResponseDto<{ id: string }>> {
    this.logger.log(
      `org.suppliers.poEnrollments.create — supplierId: ${dto.supplierId}, purchasingOrganizationId: ${dto.purchasingOrganizationId}`,
    );
    return this.localService.create(dto);
  }

  // Replaces a supplier's buying terms in a purchasing org of the organization
  @MessagePattern({ cmd: 'org.suppliers.poEnrollments.update' })
  update(@Payload() dto: UpdateOrgSupplierPoEnrollmentDto): Promise<SuccessResponseDto> {
    this.logger.log(
      `org.suppliers.poEnrollments.update — supplierId: ${dto.supplierId}, purchasingOrganizationId: ${dto.purchasingOrganizationId}`,
    );
    return this.localService.update(dto);
  }

  // Activates or deactivates a supplier in a purchasing org of the organization
  @MessagePattern({ cmd: 'org.suppliers.poEnrollments.setActive' })
  setActive(@Payload() dto: SetOrgSupplierPoEnrollmentActiveDto): Promise<SuccessResponseDto> {
    this.logger.log(
      `org.suppliers.poEnrollments.setActive — supplierId: ${dto.supplierId}, purchasingOrganizationId: ${dto.purchasingOrganizationId}, isActive: ${dto.isActive}`,
    );
    return this.domainService.setActive(dto.supplierId, dto.isActive, dto.purchasingOrganizationId);
  }

  // Blocks or unblocks buying from a supplier in a purchasing org of the organization
  @MessagePattern({ cmd: 'org.suppliers.poEnrollments.setPurchasingBlocked' })
  setPurchasingBlocked(@Payload() dto: SetOrgSupplierPoEnrollmentBlockedDto): Promise<SuccessResponseDto> {
    this.logger.log(
      `org.suppliers.poEnrollments.setPurchasingBlocked — supplierId: ${dto.supplierId}, purchasingOrganizationId: ${dto.purchasingOrganizationId}, purchasingBlocked: ${dto.purchasingBlocked}`,
    );
    return this.domainService.setPurchasingBlocked(dto.supplierId, dto.purchasingBlocked, dto.purchasingOrganizationId);
  }

  // Returns one page of the purchasing orgs a supplier is enrolled in, with its buying terms in each
  @MessagePattern({ cmd: 'org.suppliers.poEnrollments.table' })
  table(
    @Payload() data: { supplierId: string } & TableState,
  ): Promise<{ result: SupplierPoEnrollmentDto[]; count: number }> {
    const { supplierId, ...state } = data;
    this.logger.log(`org.suppliers.poEnrollments.table — supplierId: ${supplierId}`);
    return this.domainService.findForSupplierTable(supplierId, state);
  }

  // Returns the ids of every purchasing org a supplier is enrolled in, for pickers that offer only the others
  @MessagePattern({ cmd: 'org.suppliers.poEnrollments.findIds' })
  findIds(@Payload() data: { supplierId: string }): Promise<string[]> {
    this.logger.log(`org.suppliers.poEnrollments.findIds — supplierId: ${data.supplierId}`);
    return this.domainService.findPurchasingOrgIds(data.supplierId);
  }
}
