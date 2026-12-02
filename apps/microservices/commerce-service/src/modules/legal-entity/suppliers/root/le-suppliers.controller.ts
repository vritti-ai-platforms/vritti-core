import type { SupplierLeEnrollmentDto } from '@domain/supplier-le-enrollments/dto/entity/supplier-le-enrollment.dto';
import { CreateSupplierLeEnrollmentDto } from '@domain/supplier-le-enrollments/dto/request/create-supplier-le-enrollment.dto';
import { SetSupplierLeEnrollmentActiveDto } from '@domain/supplier-le-enrollments/dto/request/set-supplier-le-enrollment-active.dto';
import { SetSupplierLeEnrollmentPaymentBlockedDto } from '@domain/supplier-le-enrollments/dto/request/set-supplier-le-enrollment-payment-blocked.dto';
import { SetSupplierLeEnrollmentPostingBlockedDto } from '@domain/supplier-le-enrollments/dto/request/set-supplier-le-enrollment-posting-blocked.dto';
import { SupplierLeEnrollmentParamsDto } from '@domain/supplier-le-enrollments/dto/request/supplier-le-enrollment-params.dto';
import { UpdateSupplierLeEnrollmentDto } from '@domain/supplier-le-enrollments/dto/request/update-supplier-le-enrollment.dto';
import { SupplierLeEnrollmentsDomainService } from '@domain/supplier-le-enrollments/services/supplier-le-enrollments.service';
import type { SupplierPoEnrollmentDto } from '@domain/supplier-po-enrollments/dto/entity/supplier-po-enrollment.dto';
import { SupplierPoEnrollmentsDomainService } from '@domain/supplier-po-enrollments/services/supplier-po-enrollments.service';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { TableState } from '@vritti/api-sdk/data-table';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';

@Controller()
export class LeSuppliersController {
  private readonly logger = new Logger(LeSuppliersController.name);

  constructor(
    private readonly service: SupplierLeEnrollmentsDomainService,
    private readonly purchasingOrgsService: SupplierPoEnrollmentsDomainService,
  ) {}

  // Enrolls a supplier of the organization to the legal entity
  @MessagePattern({ cmd: 'le.suppliers.create' })
  create(
    @Payload() dto: CreateSupplierLeEnrollmentDto,
  ): Promise<CreateResponseDto<{ id: string; supplierId: string }>> {
    this.logger.log(`le.suppliers.create — supplierId: ${dto.supplierId}`);
    return this.service.create(dto);
  }

  // Updates the supplier's default payment term, payment method and pay-to account at the legal entity
  @MessagePattern({ cmd: 'le.suppliers.update' })
  update(@Payload() dto: UpdateSupplierLeEnrollmentDto): Promise<SuccessResponseDto> {
    this.logger.log(`le.suppliers.update — supplierId: ${dto.supplierId}`);
    return this.service.update(dto);
  }

  // Activates or deactivates the supplier at the legal entity
  @MessagePattern({ cmd: 'le.suppliers.setActive' })
  setActive(@Payload() dto: SetSupplierLeEnrollmentActiveDto): Promise<SuccessResponseDto> {
    this.logger.log(`le.suppliers.setActive — supplierId: ${dto.supplierId}, isActive: ${dto.isActive}`);
    return this.service.setActive(dto.supplierId, dto.isActive);
  }

  // Blocks or unblocks paying the supplier at the legal entity
  @MessagePattern({ cmd: 'le.suppliers.setPaymentBlocked' })
  setPaymentBlocked(@Payload() dto: SetSupplierLeEnrollmentPaymentBlockedDto): Promise<SuccessResponseDto> {
    this.logger.log(`le.suppliers.setPaymentBlocked — supplierId: ${dto.supplierId}, blocked: ${dto.paymentBlocked}`);
    return this.service.setPaymentBlocked(dto.supplierId, dto.paymentBlocked);
  }

  // Blocks or unblocks posting the supplier's invoices at the legal entity
  @MessagePattern({ cmd: 'le.suppliers.setPostingBlocked' })
  setPostingBlocked(@Payload() dto: SetSupplierLeEnrollmentPostingBlockedDto): Promise<SuccessResponseDto> {
    this.logger.log(`le.suppliers.setPostingBlocked — supplierId: ${dto.supplierId}, blocked: ${dto.postingBlocked}`);
    return this.service.setPostingBlocked(dto.supplierId, dto.postingBlocked);
  }

  // Returns the supplier's data at the legal entity
  @MessagePattern({ cmd: 'le.suppliers.findById' })
  findById(@Payload() dto: SupplierLeEnrollmentParamsDto): Promise<SupplierLeEnrollmentDto> {
    this.logger.log(`le.suppliers.findById — supplierId: ${dto.supplierId}`);
    return this.service.findById(dto.supplierId);
  }

  // Returns the legal entity's suppliers for the table
  @MessagePattern({ cmd: 'le.suppliers.table' })
  table(@Payload() state: TableState): Promise<{ result: SupplierLeEnrollmentDto[]; count: number }> {
    this.logger.log('le.suppliers.table');
    return this.service.findForTable(state);
  }

  // Returns the supplier's buying terms in each purchasing org serving the legal entity, read-only
  @MessagePattern({ cmd: 'le.suppliers.poEnrollments' })
  purchasingOrgs(@Payload() dto: SupplierLeEnrollmentParamsDto): Promise<SupplierPoEnrollmentDto[]> {
    this.logger.log(`le.suppliers.poEnrollments — supplierId: ${dto.supplierId}`);
    return this.purchasingOrgsService.findAllForSupplier(dto.supplierId);
  }

  // Removes the supplier from the legal entity
  @MessagePattern({ cmd: 'le.suppliers.delete' })
  delete(@Payload() dto: SupplierLeEnrollmentParamsDto): Promise<SuccessResponseDto> {
    this.logger.log(`le.suppliers.delete — supplierId: ${dto.supplierId}`);
    return this.service.delete(dto.supplierId);
  }
}
