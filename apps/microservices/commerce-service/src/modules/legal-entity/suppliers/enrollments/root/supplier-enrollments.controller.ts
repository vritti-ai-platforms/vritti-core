import type { SupplierEnrollmentDto } from '@domain/supplier-enrollments/dto/entity/supplier-enrollment.dto';
import type { SupplierEnrollmentCountsDto } from '@domain/supplier-enrollments/dto/entity/supplier-enrollment-counts.dto';
import type { SupplierEnrollmentPurchasingDetailDto } from '@domain/supplier-enrollments/dto/entity/supplier-enrollment-purchasing-detail.dto';
import { SupplierEnrolledSitesQueryDto } from '@domain/supplier-enrollments/dto/request/supplier-enrolled-sites-query.dto';
import { UpdateEnrollmentPurchasingDto } from '@domain/supplier-enrollments/dto/request/update-enrollment-purchasing.dto';
import { SupplierEnrollmentsDomainService } from '@domain/supplier-enrollments/services/supplier-enrollments.service';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import { type NatsHeaders, RpcLeCurrencyCode, RpcNatsHeaders } from '@vritti/api-sdk/nats';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { LeCreateSupplierEnrollmentDto } from './dto/request/le-create-supplier-enrollment.dto';
import { LeSetSupplierEnrollmentActiveDto } from './dto/request/le-set-supplier-enrollment-active.dto';
import { LeUpdateSupplierEnrollmentDto } from './dto/request/le-update-supplier-enrollment.dto';
import { LeSupplierEnrollmentsService } from './services/supplier-enrollments.service';

@Controller()
export class SupplierEnrollmentsController {
  private readonly logger = new Logger(SupplierEnrollmentsController.name);

  constructor(
    private readonly service: SupplierEnrollmentsDomainService,
    private readonly localService: LeSupplierEnrollmentsService,
  ) {}

  // Enrolls a supplier at one of the LE's sites with how its purchases run there
  @MessagePattern({ cmd: 'le.suppliers.enrollments.create' })
  create(
    @Payload() dto: LeCreateSupplierEnrollmentDto,
    @RpcLeCurrencyCode() leCurrencyCode: string,
  ): Promise<CreateResponseDto<{ id: string }>> {
    this.logger.log(`le.suppliers.enrollments.create — supplierId: ${dto.supplierId}, siteId: ${dto.siteId}`);
    return this.localService.create(dto, leCurrencyCode);
  }

  // Updates a supplier's enrollment picks and flags at one of the LE's sites
  @MessagePattern({ cmd: 'le.suppliers.enrollments.update' })
  update(@Payload() dto: LeUpdateSupplierEnrollmentDto): Promise<SuccessResponseDto> {
    this.logger.log(`le.suppliers.enrollments.update — supplierId: ${dto.supplierId}, siteId: ${dto.siteId}`);
    const { siteId, ...enrollment } = dto;
    return this.service.update(enrollment, siteId);
  }

  // Sets how purchases from a supplier run at one of the LE's sites
  @MessagePattern({ cmd: 'le.suppliers.enrollments.updatePurchasing' })
  updatePurchasing(
    @Payload() dto: UpdateEnrollmentPurchasingDto,
    @RpcLeCurrencyCode() leCurrencyCode: string,
  ): Promise<SuccessResponseDto> {
    this.logger.log(
      `le.suppliers.enrollments.updatePurchasing — supplierId: ${dto.supplierId}, siteId: ${dto.siteId}, type: ${dto.purchaseType}`,
    );
    return this.localService.updatePurchasing(dto, leCurrencyCode);
  }

  // Activates or deactivates a supplier's own enrollment at one of the LE's sites
  @MessagePattern({ cmd: 'le.suppliers.enrollments.setActive' })
  setActive(@Payload() dto: LeSetSupplierEnrollmentActiveDto): Promise<SuccessResponseDto> {
    this.logger.log(`le.suppliers.enrollments.setActive — supplierId: ${dto.supplierId}, siteId: ${dto.siteId}`);
    const { siteId, ...enrollment } = dto;
    return this.service.setActive(enrollment, siteId);
  }

  // Returns every enrollment of a supplier for the LE Enrollments tab
  @MessagePattern({ cmd: 'le.suppliers.enrollments.findAll' })
  findAll(@Payload() data: { supplierId: string }): Promise<SupplierEnrollmentDto[]> {
    this.logger.log(`le.suppliers.enrollments.findAll — supplierId: ${data.supplierId}`);
    return this.service.findAllForSupplier(data.supplierId);
  }

  // Returns a supplier's enrollment at one of the LE's sites with its commercial identity and purchasing settings,
  // enrolled or not
  @MessagePattern({ cmd: 'le.suppliers.enrollments.findBySite' })
  findBySite(
    @Payload() data: { supplierId: string; siteId: string },
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<SupplierEnrollmentPurchasingDetailDto> {
    this.logger.log(`le.suppliers.enrollments.findBySite — supplierId: ${data.supplierId}, siteId: ${data.siteId}`);
    return this.service.findDetailWithPurchasing(
      headers.legalEntityId,
      data.siteId,
      data.supplierId,
      headers.leCurrencyCode,
    );
  }

  // Returns the sites a supplier, or any supplier of an inventory item, is enrolled at
  @MessagePattern({ cmd: 'le.suppliers.enrollments.siteIds' })
  findEnrolledSiteIds(@Payload() query: SupplierEnrolledSitesQueryDto): Promise<string[]> {
    this.logger.log(
      `le.suppliers.enrollments.siteIds — supplierId: ${query.supplierId}, inventoryItemId: ${query.inventoryItemId}, isActive: ${query.isActive}`,
    );
    return this.service.findEnrolledSiteIds(query);
  }

  // Counts a supplier's items and quotations at one of the LE's sites, one per tab of its enrollment page
  @MessagePattern({ cmd: 'le.suppliers.enrollments.findCounts' })
  findCounts(
    @Payload() data: { supplierId: string; siteId: string },
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<SupplierEnrollmentCountsDto> {
    this.logger.log(`le.suppliers.enrollments.findCounts — supplierId: ${data.supplierId}, siteId: ${data.siteId}`);
    return this.service.findCounts(headers.legalEntityId, data.supplierId, data.siteId);
  }

  // Removes a supplier's enrollment at one of the LE's sites
  @MessagePattern({ cmd: 'le.suppliers.enrollments.delete' })
  delete(@Payload() data: { supplierId: string; siteId: string }): Promise<SuccessResponseDto> {
    this.logger.log(`le.suppliers.enrollments.delete — supplierId: ${data.supplierId}, siteId: ${data.siteId}`);
    return this.service.delete(data.supplierId, data.siteId);
  }
}
