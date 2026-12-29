import { ActivitiesDomainService } from '@domain/activities/services/activities.service';
import type { ImportConsignmentLineDto } from '@domain/import-consignments/dto/entity/import-consignment-line.dto';
import type { ImportWorkingsDto } from '@domain/import-consignments/dto/entity/import-workings.dto';
import type {
  AddImportDeliveriesDto,
  CreateImportConsignmentDto,
  RemoveImportDeliveryDto,
  SetImportConsignmentStatusDto,
  UpdateImportConsignmentDto,
  UpdateImportLineDto,
} from '@domain/import-consignments/dto/request/import-consignment.dto';
import { CustomsDeclarationsDomainService } from '@domain/import-consignments/services/customs-declarations.service';
import { ImportConsignmentsDomainService } from '@domain/import-consignments/services/import-consignments.service';
import { ImportWorkingsDomainService } from '@domain/import-consignments/services/import-workings.service';
import { Injectable, Logger } from '@nestjs/common';
import { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import _ from '@vritti/api-sdk/lodash';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { ImportConsignmentActivityActionValues, importConsignmentActivitySubject } from '@vritti/commerce-activities';
import { type ActivityRef, changesBetween } from '@vritti/platform/activity';
import type { ImportConsignment } from '@/db/schema';
import { ImportLandingService } from '@/modules/site/import-landing/services/import-landing.service';

@Injectable()
export class ImportConsignmentsService {
  private readonly logger = new Logger(ImportConsignmentsService.name);

  constructor(
    private readonly database: PrimaryDatabaseService,
    private readonly consignmentsService: ImportConsignmentsDomainService,
    private readonly declarationsService: CustomsDeclarationsDomainService,
    private readonly workingsService: ImportWorkingsDomainService,
    private readonly landingService: ImportLandingService,
    private readonly activitiesService: ActivitiesDomainService,
  ) {}

  // Creates a planned consignment of deliveries coming to one of the legal entity's sites from abroad
  async create(
    dto: CreateImportConsignmentDto,
    leCurrencyCode: string,
  ): Promise<CreateResponseDto<{ id: string; consignmentNumber: string }>> {
    const consignment = await this.database.runInTransaction(async () => {
      const created = await this.consignmentsService.create(dto, leCurrencyCode);
      await this.activitiesService.record(importConsignmentActivitySubject(created.id), {
        action: ImportConsignmentActivityActionValues.CREATED,
        params: { deliveries: await this.findDeliveries(created.id, dto.inboundDeliveryIds) },
      });
      return created;
    });
    this.logger.log(`importConsignments.create — ${consignment.consignmentNumber} at site ${dto.siteId}`);
    return {
      success: true,
      message: `Import consignment "${consignment.consignmentNumber}" created.`,
      data: { id: consignment.id, consignmentNumber: consignment.consignmentNumber },
    };
  }

  // Changes a consignment's details, working its duty and the stock received on it out again
  async update(dto: UpdateImportConsignmentDto): Promise<SuccessResponseDto> {
    const consignment = await this.consignmentsService.findByIdOrThrow(dto.id);
    return this.database.runInTransaction(async () => {
      const result = await this.consignmentsService.update(consignment, dto);
      await this.followChange(consignment.id);
      const after = await this.consignmentsService.findByIdOrThrow(dto.id);
      const changes = changesBetween(
        ImportConsignmentsService.fields(consignment),
        ImportConsignmentsService.fields(after),
      );
      if (changes.length > 0) {
        await this.activitiesService.record(importConsignmentActivitySubject(consignment.id), {
          action: ImportConsignmentActivityActionValues.CHANGED,
          params: {},
          changes,
        });
      }
      return result;
    });
  }

  // Moves a consignment that customs has not cleared along its way
  async setStatus(dto: SetImportConsignmentStatusDto): Promise<SuccessResponseDto> {
    const { status } = await this.consignmentsService.findByIdOrThrow(dto.id);
    return this.database.runInTransaction(async () => {
      const result = await this.consignmentsService.setStatus(dto);
      if (status !== dto.status) {
        await this.activitiesService.record(importConsignmentActivitySubject(dto.id), {
          action: ImportConsignmentActivityActionValues.STATUS_CHANGED,
          params: { from: status, to: dto.status },
        });
      }
      return result;
    });
  }

  // Puts more deliveries on a consignment customs has not cleared
  async addDeliveries(dto: AddImportDeliveriesDto): Promise<SuccessResponseDto> {
    const consignment = await this.consignmentsService.findByIdOrThrow(dto.consignmentId);
    return this.database.runInTransaction(async () => {
      const result = await this.consignmentsService.addDeliveries(consignment, dto.inboundDeliveryIds);
      await this.followChange(consignment.id);
      await this.activitiesService.record(importConsignmentActivitySubject(consignment.id), {
        action: ImportConsignmentActivityActionValues.DELIVERIES_ADDED,
        params: { deliveries: await this.findDeliveries(consignment.id, dto.inboundDeliveryIds) },
      });
      return result;
    });
  }

  // Takes a delivery nothing of which was received off a consignment customs has not cleared
  async removeDelivery(dto: RemoveImportDeliveryDto): Promise<SuccessResponseDto> {
    const consignment = await this.consignmentsService.findByIdOrThrow(dto.consignmentId);
    const lineIds = await this.consignmentsService.findRemovableLineIds(consignment, dto.inboundDeliveryId);
    const [delivery] = await this.findDeliveries(consignment.id, [dto.inboundDeliveryId]);
    return this.database.runInTransaction(async () => {
      const { draft } = await this.declarationsService.findCurrent(consignment.id);
      if (draft) await this.declarationsService.dropLines(draft.id, lineIds);
      const result = await this.consignmentsService.removeLines(consignment, lineIds);
      await this.followChange(consignment.id);
      await this.activitiesService.record(importConsignmentActivitySubject(consignment.id), {
        action: ImportConsignmentActivityActionValues.DELIVERY_REMOVED,
        params: { delivery },
      });
      return result;
    });
  }

  // Corrects a line's commodity code or country of origin, working its duty out again
  async updateLine(dto: UpdateImportLineDto): Promise<SuccessResponseDto> {
    const before = await this.consignmentsService.findLineOrThrow(dto.consignmentId, dto.id);
    return this.database.runInTransaction(async () => {
      const result = await this.consignmentsService.updateLine(dto);
      await this.followChange(dto.consignmentId);
      const after = await this.consignmentsService.findLineOrThrow(dto.consignmentId, dto.id);
      const changes = changesBetween(
        ImportConsignmentsService.lineFields(before),
        ImportConsignmentsService.lineFields(after),
      );
      if (changes.length > 0) {
        await this.activitiesService.record(importConsignmentActivitySubject(dto.consignmentId), {
          action: ImportConsignmentActivityActionValues.GOODS_CHANGED,
          params: { goods: { id: before.id, name: before.inventoryItemName } },
          changes,
        });
      }
      return result;
    });
  }

  // Works the draft of a consignment's declaration and the stock received on it out again after something they are
  // worked out from changed, in the caller's transaction
  async followChange(consignmentId: string): Promise<void> {
    const consignment = await this.consignmentsService.findByIdOrThrow(consignmentId);
    const { draft } = await this.declarationsService.findCurrent(consignmentId);
    if (draft) {
      const { consigned, worked } = await this.landingService.workOut(
        consignment,
        await this.declarationsService.basisOf(draft),
      );
      await this.declarationsService.workOutAgain(draft.id, consigned, worked);
    }
    await this.landingService.reconcile(consignmentId);
  }

  // Shows how a consignment's duty and costs work out as things stand
  async findWorkings(id: string): Promise<ImportWorkingsDto> {
    const consignment = await this.consignmentsService.findByIdOrThrow(id);
    const { consigned, worked, assessed } = await this.landingService.workOutCurrent(consignment);
    return this.workingsService.describe(consigned, worked, assessed, id);
  }

  // Deletes a consignment with the draft of its declaration
  async delete(id: string): Promise<SuccessResponseDto> {
    const consignment = await this.consignmentsService.findDeletableOrThrow(id);
    return this.database.runInTransaction(async () => {
      const { draft } = await this.declarationsService.findCurrent(id);
      if (draft) await this.declarationsService.deleteDraft(id, draft.id);
      await this.activitiesService.record(importConsignmentActivitySubject(id), {
        action: ImportConsignmentActivityActionValues.DELETED,
        params: {},
      });
      return this.consignmentsService.delete(consignment);
    });
  }

  // Names the given deliveries of a consignment, for its activity
  private async findDeliveries(consignmentId: string, inboundDeliveryIds: string[]): Promise<ActivityRef[]> {
    const lines = await this.consignmentsService.findLines(consignmentId);
    return _.uniqBy(lines, 'inboundDeliveryId')
      .filter((line) => inboundDeliveryIds.includes(line.inboundDeliveryId))
      .map((line) => ({ id: line.inboundDeliveryId, name: line.deliveryNumber }));
  }

  // Returns the fields of a consignment an update may change, as they stand
  private static fields(consignment: ImportConsignment) {
    return {
      deliveryTerms: consignment.deliveryTerms,
      deliveryTermsPlace: consignment.deliveryTermsPlace,
      transportDocumentNumber: consignment.transportDocumentNumber,
      expectedArrivalDate: consignment.expectedArrivalDate,
      notes: consignment.notes,
    };
  }

  // Returns the fields of a line an update may change, as they stand
  private static lineFields(line: ImportConsignmentLineDto) {
    return { commodityCode: line.commodityCode, originCountryCode: line.originCountryCode };
  }
}
