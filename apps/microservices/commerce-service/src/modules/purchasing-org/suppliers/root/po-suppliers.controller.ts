import type { SupplierPoEnrollmentDto } from '@domain/supplier-po-enrollments/dto/entity/supplier-po-enrollment.dto';
import type { SupplierPoEnrollmentCountsDto } from '@domain/supplier-po-enrollments/dto/entity/supplier-po-enrollment-counts.dto';
import type { SupplierSitePaymentTermDto } from '@domain/supplier-po-enrollments/dto/entity/supplier-site-payment-term.dto';
import { CreateSupplierPoEnrollmentDto } from '@domain/supplier-po-enrollments/dto/request/create-supplier-po-enrollment.dto';
import { SetSupplierPoEnrollmentActiveDto } from '@domain/supplier-po-enrollments/dto/request/set-supplier-po-enrollment-active.dto';
import { SetSupplierPoEnrollmentBlockedDto } from '@domain/supplier-po-enrollments/dto/request/set-supplier-po-enrollment-blocked.dto';
import { SetSupplierSitePaymentTermDto } from '@domain/supplier-po-enrollments/dto/request/set-supplier-site-payment-term.dto';
import { UpdateSupplierPoEnrollmentDto } from '@domain/supplier-po-enrollments/dto/request/update-supplier-po-enrollment.dto';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { TableState } from '@vritti/api-sdk/data-table';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import type { NatsSiteContext } from '@vritti/platform/tenancy';
import { RpcSiteContexts } from '@vritti/platform/tenancy/nats';
import { PoSuppliersService } from './services/po-suppliers.service';

@Controller()
export class PoSuppliersController {
  private readonly logger = new Logger(PoSuppliersController.name);

  constructor(private readonly service: PoSuppliersService) {}

  // Enrolls a supplier in the caller's purchasing org with its buying terms
  @MessagePattern({ cmd: 'po.suppliers.create' })
  create(@Payload() dto: CreateSupplierPoEnrollmentDto): Promise<CreateResponseDto<{ id: string }>> {
    this.logger.log(`po.suppliers.create — supplierId: ${dto.supplierId}`);
    return this.service.create(dto);
  }

  // Replaces a supplier's buying terms in the caller's purchasing org
  @MessagePattern({ cmd: 'po.suppliers.update' })
  update(@Payload() dto: UpdateSupplierPoEnrollmentDto): Promise<SuccessResponseDto> {
    this.logger.log(`po.suppliers.update — supplierId: ${dto.supplierId}`);
    return this.service.update(dto);
  }

  // Blocks or unblocks buying from a supplier in the caller's purchasing org
  @MessagePattern({ cmd: 'po.suppliers.setPurchasingBlocked' })
  setPurchasingBlocked(@Payload() dto: SetSupplierPoEnrollmentBlockedDto): Promise<SuccessResponseDto> {
    this.logger.log(`po.suppliers.setPurchasingBlocked — supplierId: ${dto.supplierId}, ${dto.purchasingBlocked}`);
    return this.service.setPurchasingBlocked(dto.supplierId, dto.purchasingBlocked);
  }

  // Activates or deactivates a supplier in the caller's purchasing org
  @MessagePattern({ cmd: 'po.suppliers.setActive' })
  setActive(@Payload() dto: SetSupplierPoEnrollmentActiveDto): Promise<SuccessResponseDto> {
    this.logger.log(`po.suppliers.setActive — supplierId: ${dto.supplierId}, isActive: ${dto.isActive}`);
    return this.service.setActive(dto.supplierId, dto.isActive);
  }

  // Sets the payment term one receiving site's orders carry when one of our own sites supplies it
  @MessagePattern({ cmd: 'po.suppliers.setSitePaymentTerm' })
  setSitePaymentTerm(
    @Payload() dto: SetSupplierSitePaymentTermDto,
    @RpcSiteContexts() sites: NatsSiteContext[],
  ): Promise<SuccessResponseDto> {
    this.logger.log(`po.suppliers.setSitePaymentTerm — supplierId: ${dto.supplierId}, siteId: ${dto.siteId}`);
    return this.service.setSitePaymentTerm(dto, sites);
  }

  // Returns a supplier's buying terms in the caller's purchasing org
  @MessagePattern({ cmd: 'po.suppliers.findById' })
  findById(@Payload() data: { supplierId: string }): Promise<SupplierPoEnrollmentDto> {
    this.logger.log(`po.suppliers.findById — supplierId: ${data.supplierId}`);
    return this.service.findById(data.supplierId);
  }

  // Returns the suppliers enrolled in the caller's purchasing org
  @MessagePattern({ cmd: 'po.suppliers.table' })
  table(@Payload() state: TableState): Promise<{ result: SupplierPoEnrollmentDto[]; count: number }> {
    this.logger.log('po.suppliers.table');
    return this.service.findForTable(state);
  }

  // Returns the legal entity of the site an internal supplier supplies from, or null for an outside supplier
  @MessagePattern({ cmd: 'po.suppliers.findSupplyingLegalEntity' })
  findSupplyingLegalEntity(@Payload() data: { supplierId: string }): Promise<{ legalEntityId: string | null }> {
    this.logger.log(`po.suppliers.findSupplyingLegalEntity — supplierId: ${data.supplierId}`);
    return this.service.findSupplyingLegalEntity(data.supplierId);
  }

  // Counts a supplier's items, prices, sourcing rules and quotations in the caller's purchasing org, one per tab
  @MessagePattern({ cmd: 'po.suppliers.findCounts' })
  findCounts(@Payload() data: { supplierId: string }): Promise<SupplierPoEnrollmentCountsDto> {
    this.logger.log(`po.suppliers.findCounts — supplierId: ${data.supplierId}`);
    return this.service.findCounts(data.supplierId);
  }

  // Returns the receiving sites with a payment term of their own for what one of our own sites supplies
  @MessagePattern({ cmd: 'po.suppliers.findSitePaymentTerms' })
  findSitePaymentTerms(@Payload() data: { supplierId: string }): Promise<SupplierSitePaymentTermDto[]> {
    this.logger.log(`po.suppliers.findSitePaymentTerms — supplierId: ${data.supplierId}`);
    return this.service.findSitePaymentTerms(data.supplierId);
  }

  // Removes a supplier from the caller's purchasing org
  @MessagePattern({ cmd: 'po.suppliers.delete' })
  delete(@Payload() data: { supplierId: string }): Promise<SuccessResponseDto> {
    this.logger.log(`po.suppliers.delete — supplierId: ${data.supplierId}`);
    return this.service.delete(data.supplierId);
  }

  // Removes a receiving site's own payment term
  @MessagePattern({ cmd: 'po.suppliers.deleteSitePaymentTerm' })
  deleteSitePaymentTerm(@Payload() data: { supplierId: string; siteId: string }): Promise<SuccessResponseDto> {
    this.logger.log(`po.suppliers.deleteSitePaymentTerm — supplierId: ${data.supplierId}, siteId: ${data.siteId}`);
    return this.service.deleteSitePaymentTerm(data.supplierId, data.siteId);
  }
}
