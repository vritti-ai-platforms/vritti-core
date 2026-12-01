import type { SupplierLegalEntityDto } from '@domain/supplier-legal-entities/dto/entity/supplier-legal-entity.dto';
import { CreateSupplierLegalEntityDto } from '@domain/supplier-legal-entities/dto/request/create-supplier-legal-entity.dto';
import { SetSupplierLegalEntityActiveDto } from '@domain/supplier-legal-entities/dto/request/set-supplier-legal-entity-active.dto';
import { SetSupplierLegalEntityPaymentBlockedDto } from '@domain/supplier-legal-entities/dto/request/set-supplier-legal-entity-payment-blocked.dto';
import { SetSupplierLegalEntityPostingBlockedDto } from '@domain/supplier-legal-entities/dto/request/set-supplier-legal-entity-posting-blocked.dto';
import { SupplierLegalEntityParamsDto } from '@domain/supplier-legal-entities/dto/request/supplier-legal-entity-params.dto';
import { UpdateSupplierLegalEntityDto } from '@domain/supplier-legal-entities/dto/request/update-supplier-legal-entity.dto';
import { SupplierLegalEntitiesDomainService } from '@domain/supplier-legal-entities/services/supplier-legal-entities.service';
import type { SupplierPurchasingOrgDto } from '@domain/supplier-purchasing-orgs/dto/entity/supplier-purchasing-org.dto';
import { SupplierPurchasingOrgsDomainService } from '@domain/supplier-purchasing-orgs/services/supplier-purchasing-orgs.service';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { TableState } from '@vritti/api-sdk/data-table';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';

@Controller()
export class LeSuppliersController {
  private readonly logger = new Logger(LeSuppliersController.name);

  constructor(
    private readonly service: SupplierLegalEntitiesDomainService,
    private readonly purchasingOrgsService: SupplierPurchasingOrgsDomainService,
  ) {}

  // Extends a supplier of the organization to the legal entity
  @MessagePattern({ cmd: 'le.suppliers.create' })
  create(@Payload() dto: CreateSupplierLegalEntityDto): Promise<CreateResponseDto<{ id: string; supplierId: string }>> {
    this.logger.log(`le.suppliers.create — supplierId: ${dto.supplierId}`);
    return this.service.create(dto);
  }

  // Updates the supplier's default payment term, payment method and pay-to account at the legal entity
  @MessagePattern({ cmd: 'le.suppliers.update' })
  update(@Payload() dto: UpdateSupplierLegalEntityDto): Promise<SuccessResponseDto> {
    this.logger.log(`le.suppliers.update — supplierId: ${dto.supplierId}`);
    return this.service.update(dto);
  }

  // Activates or deactivates the supplier at the legal entity
  @MessagePattern({ cmd: 'le.suppliers.setActive' })
  setActive(@Payload() dto: SetSupplierLegalEntityActiveDto): Promise<SuccessResponseDto> {
    this.logger.log(`le.suppliers.setActive — supplierId: ${dto.supplierId}, isActive: ${dto.isActive}`);
    return this.service.setActive(dto.supplierId, dto.isActive);
  }

  // Blocks or unblocks paying the supplier at the legal entity
  @MessagePattern({ cmd: 'le.suppliers.setPaymentBlocked' })
  setPaymentBlocked(@Payload() dto: SetSupplierLegalEntityPaymentBlockedDto): Promise<SuccessResponseDto> {
    this.logger.log(`le.suppliers.setPaymentBlocked — supplierId: ${dto.supplierId}, blocked: ${dto.paymentBlocked}`);
    return this.service.setPaymentBlocked(dto.supplierId, dto.paymentBlocked);
  }

  // Blocks or unblocks posting the supplier's invoices at the legal entity
  @MessagePattern({ cmd: 'le.suppliers.setPostingBlocked' })
  setPostingBlocked(@Payload() dto: SetSupplierLegalEntityPostingBlockedDto): Promise<SuccessResponseDto> {
    this.logger.log(`le.suppliers.setPostingBlocked — supplierId: ${dto.supplierId}, blocked: ${dto.postingBlocked}`);
    return this.service.setPostingBlocked(dto.supplierId, dto.postingBlocked);
  }

  // Returns the supplier's data at the legal entity
  @MessagePattern({ cmd: 'le.suppliers.findById' })
  findById(@Payload() dto: SupplierLegalEntityParamsDto): Promise<SupplierLegalEntityDto> {
    this.logger.log(`le.suppliers.findById — supplierId: ${dto.supplierId}`);
    return this.service.findById(dto.supplierId);
  }

  // Returns the legal entity's suppliers for the table
  @MessagePattern({ cmd: 'le.suppliers.table' })
  table(@Payload() state: TableState): Promise<{ result: SupplierLegalEntityDto[]; count: number }> {
    this.logger.log('le.suppliers.table');
    return this.service.findForTable(state);
  }

  // Returns the supplier's buying terms in each purchasing org serving the legal entity, read-only
  @MessagePattern({ cmd: 'le.suppliers.purchasingOrgs' })
  purchasingOrgs(@Payload() dto: SupplierLegalEntityParamsDto): Promise<SupplierPurchasingOrgDto[]> {
    this.logger.log(`le.suppliers.purchasingOrgs — supplierId: ${dto.supplierId}`);
    return this.purchasingOrgsService.findAllForSupplier(dto.supplierId);
  }

  // Removes the supplier from the legal entity
  @MessagePattern({ cmd: 'le.suppliers.delete' })
  delete(@Payload() dto: SupplierLegalEntityParamsDto): Promise<SuccessResponseDto> {
    this.logger.log(`le.suppliers.delete — supplierId: ${dto.supplierId}`);
    return this.service.delete(dto.supplierId);
  }
}
