import type { SupplierLeEnrollmentDto } from '@domain/supplier-le-enrollments/dto/entity/supplier-le-enrollment.dto';
import { CreateOrgSupplierLeEnrollmentDto } from '@domain/supplier-le-enrollments/dto/request/create-org-supplier-le-enrollment.dto';
import { SetOrgSupplierLeEnrollmentActiveDto } from '@domain/supplier-le-enrollments/dto/request/set-org-supplier-le-enrollment-active.dto';
import { SetOrgSupplierLeEnrollmentPaymentBlockedDto } from '@domain/supplier-le-enrollments/dto/request/set-org-supplier-le-enrollment-payment-blocked.dto';
import { SetOrgSupplierLeEnrollmentPostingBlockedDto } from '@domain/supplier-le-enrollments/dto/request/set-org-supplier-le-enrollment-posting-blocked.dto';
import { UpdateOrgSupplierLeEnrollmentDto } from '@domain/supplier-le-enrollments/dto/request/update-org-supplier-le-enrollment.dto';
import { SupplierLeEnrollmentsDomainService } from '@domain/supplier-le-enrollments/services/supplier-le-enrollments.service';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { TableState } from '@vritti/api-sdk/data-table';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';

@Controller()
export class OrgSupplierLeEnrollmentsController {
  private readonly logger = new Logger(OrgSupplierLeEnrollmentsController.name);

  constructor(private readonly domainService: SupplierLeEnrollmentsDomainService) {}

  // Enrolls a supplier in a legal entity of the organization with its invoice and payment data there
  @MessagePattern({ cmd: 'org.suppliers.leEnrollments.create' })
  create(
    @Payload() dto: CreateOrgSupplierLeEnrollmentDto,
  ): Promise<CreateResponseDto<{ id: string; supplierId: string }>> {
    const { legalEntityId, ...data } = dto;
    this.logger.log(
      `org.suppliers.leEnrollments.create — supplierId: ${dto.supplierId}, legalEntityId: ${legalEntityId}`,
    );
    return this.domainService.create(data, legalEntityId);
  }

  // Updates a supplier's default payment term, payment method and pay-to account in a legal entity of the organization
  @MessagePattern({ cmd: 'org.suppliers.leEnrollments.update' })
  update(@Payload() dto: UpdateOrgSupplierLeEnrollmentDto): Promise<SuccessResponseDto> {
    const { legalEntityId, ...data } = dto;
    this.logger.log(
      `org.suppliers.leEnrollments.update — supplierId: ${dto.supplierId}, legalEntityId: ${legalEntityId}`,
    );
    return this.domainService.update(data, legalEntityId);
  }

  // Activates or deactivates a supplier in a legal entity of the organization
  @MessagePattern({ cmd: 'org.suppliers.leEnrollments.setActive' })
  setActive(@Payload() dto: SetOrgSupplierLeEnrollmentActiveDto): Promise<SuccessResponseDto> {
    this.logger.log(
      `org.suppliers.leEnrollments.setActive — supplierId: ${dto.supplierId}, legalEntityId: ${dto.legalEntityId}, isActive: ${dto.isActive}`,
    );
    return this.domainService.setActive(dto.supplierId, dto.isActive, dto.legalEntityId);
  }

  // Blocks or unblocks payments to a supplier in a legal entity of the organization
  @MessagePattern({ cmd: 'org.suppliers.leEnrollments.setPaymentBlocked' })
  setPaymentBlocked(@Payload() dto: SetOrgSupplierLeEnrollmentPaymentBlockedDto): Promise<SuccessResponseDto> {
    this.logger.log(
      `org.suppliers.leEnrollments.setPaymentBlocked — supplierId: ${dto.supplierId}, legalEntityId: ${dto.legalEntityId}, paymentBlocked: ${dto.paymentBlocked}`,
    );
    return this.domainService.setPaymentBlocked(dto.supplierId, dto.paymentBlocked, dto.legalEntityId);
  }

  // Blocks or unblocks posting a supplier's invoices in a legal entity of the organization
  @MessagePattern({ cmd: 'org.suppliers.leEnrollments.setPostingBlocked' })
  setPostingBlocked(@Payload() dto: SetOrgSupplierLeEnrollmentPostingBlockedDto): Promise<SuccessResponseDto> {
    this.logger.log(
      `org.suppliers.leEnrollments.setPostingBlocked — supplierId: ${dto.supplierId}, legalEntityId: ${dto.legalEntityId}, postingBlocked: ${dto.postingBlocked}`,
    );
    return this.domainService.setPostingBlocked(dto.supplierId, dto.postingBlocked, dto.legalEntityId);
  }

  // Returns one page of the legal entities a supplier is enrolled in, with its invoice and payment data in each
  @MessagePattern({ cmd: 'org.suppliers.leEnrollments.table' })
  table(
    @Payload() data: { supplierId: string } & TableState,
  ): Promise<{ result: SupplierLeEnrollmentDto[]; count: number }> {
    const { supplierId, ...state } = data;
    this.logger.log(`org.suppliers.leEnrollments.table — supplierId: ${supplierId}`);
    return this.domainService.findForSupplierTable(supplierId, state);
  }

  // Returns the ids of every legal entity a supplier is enrolled in, for pickers that offer only the others
  @MessagePattern({ cmd: 'org.suppliers.leEnrollments.findIds' })
  findIds(@Payload() data: { supplierId: string }): Promise<string[]> {
    this.logger.log(`org.suppliers.leEnrollments.findIds — supplierId: ${data.supplierId}`);
    return this.domainService.findLegalEntityIds(data.supplierId);
  }
}
