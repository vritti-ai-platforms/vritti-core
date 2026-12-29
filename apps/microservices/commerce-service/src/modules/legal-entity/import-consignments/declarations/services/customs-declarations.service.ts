import { ActivitiesDomainService } from '@domain/activities/services/activities.service';
import type { CustomsDeclarationDto } from '@domain/import-consignments/dto/entity/customs-declaration.dto';
import type {
  CustomsDeclarationFieldsDto,
  CustomsDeclarationRefDto,
  RecordDutyPaymentDto,
  SetAssessedChargeDto,
  SetDeclaredValueDto,
  UpdateCustomsDeclarationDto,
} from '@domain/import-consignments/dto/request/customs-declaration.dto';
import {
  CustomsDeclarationsDomainService,
  enteredValuesOf,
} from '@domain/import-consignments/services/customs-declarations.service';
import { ImportConsignmentsDomainService } from '@domain/import-consignments/services/import-consignments.service';
import type { DeclaredBasis } from '@domain/import-consignments/services/import-workings.service';
import { Injectable } from '@nestjs/common';
import { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import {
  amountChangeBetween,
  ImportConsignmentActivityActionValues,
  importConsignmentActivitySubject,
} from '@vritti/commerce-activities';
import { type ActivityRef, changesBetween } from '@vritti/platform/activity';
import { exchangeRatioText, type ImportConsignment } from '@/db/schema';
import { ImportLandingService } from '@/modules/site/import-landing/services/import-landing.service';
import { ImportConsignmentsService } from '../../root/services/import-consignments.service';

@Injectable()
export class CustomsDeclarationsService {
  constructor(
    private readonly database: PrimaryDatabaseService,
    private readonly consignmentsService: ImportConsignmentsDomainService,
    private readonly declarationsService: CustomsDeclarationsDomainService,
    private readonly landingService: ImportLandingService,
    private readonly importsService: ImportConsignmentsService,
    private readonly activitiesService: ActivitiesDomainService,
  ) {}

  // Drafts a consignment's customs declaration, or an amendment once customs has assessed it, as worked out on its date
  async create(
    dto: CustomsDeclarationFieldsDto,
  ): Promise<CreateResponseDto<{ id: string; declarationNumber: string }>> {
    const consignment = await this.consignmentsService.findByIdOrThrow(dto.consignmentId);
    const { posted } = await this.declarationsService.findCurrent(consignment.id);
    return this.database.runInTransaction(async () => {
      const { consigned, worked } = await this.landingService.workOut(
        consignment,
        await this.basisOf(dto, posted ? posted.id : null),
      );
      const result = await this.declarationsService.create(consignment, dto, consigned, worked);
      await this.landingService.reconcile(consignment.id);
      await this.activitiesService.record(importConsignmentActivitySubject(consignment.id), {
        action: ImportConsignmentActivityActionValues.DECLARATION_DRAFTED,
        params: {
          declaration: CustomsDeclarationsService.refOf(result.data),
          amends: posted ? CustomsDeclarationsService.refOf(posted) : null,
        },
      });
      return result;
    });
  }

  // Changes a draft's number, date, rates and who pays, and works it out again
  async update(dto: UpdateCustomsDeclarationDto): Promise<SuccessResponseDto> {
    const consignment = await this.consignmentsService.findByIdOrThrow(dto.consignmentId);
    const before = await this.declarationsService.findOnConsignment(consignment, dto.id);
    return this.database.runInTransaction(async () => {
      const { consigned, worked } = await this.landingService.workOut(consignment, await this.basisOf(dto, dto.id));
      const result = await this.declarationsService.update(consignment, dto, consigned, worked);
      await this.landingService.reconcile(consignment.id);
      const after = await this.declarationsService.findOnConsignment(consignment, dto.id);
      const changes = changesBetween(
        CustomsDeclarationsService.fields(before, consignment.currencyCode),
        CustomsDeclarationsService.fields(after, consignment.currencyCode),
      );
      if (changes.length > 0) {
        await this.activitiesService.record(importConsignmentActivitySubject(consignment.id), {
          action: ImportConsignmentActivityActionValues.DECLARATION_CHANGED,
          params: { declaration: CustomsDeclarationsService.refOf(after) },
          changes,
        });
      }
      return result;
    });
  }

  // Sets the customs value of a draft's line and works out again what is charged on it
  async setValue(dto: SetDeclaredValueDto): Promise<SuccessResponseDto> {
    const consignment = await this.consignmentsService.findByIdOrThrow(dto.consignmentId);
    const before = await this.declarationsService.findOnConsignment(consignment, dto.id);
    const line = before.lines.find((each) => each.id === dto.lineId);
    return this.database.runInTransaction(async () => {
      const result = await this.declarationsService.setValue(consignment, dto);
      await this.importsService.followChange(consignment.id);
      const after = await this.declarationsService.findOnConsignment(consignment, dto.id);
      const changed = after.lines.find((each) => each.consignmentLineId === line?.consignmentLineId);
      const value = line && changed ? amountChangeBetween(line.customsValue, changed.customsValue) : null;
      if (line && value) {
        await this.activitiesService.record(importConsignmentActivitySubject(consignment.id), {
          action: ImportConsignmentActivityActionValues.CUSTOMS_VALUE_SET,
          params: {
            declaration: CustomsDeclarationsService.refOf(after),
            goods: { id: line.consignmentLineId, name: line.inventoryItemName },
            value,
          },
        });
      }
      return result;
    });
  }

  // Sets what customs assessed for one charge on a draft's line
  async setAssessed(dto: SetAssessedChargeDto): Promise<SuccessResponseDto> {
    const consignment = await this.consignmentsService.findByIdOrThrow(dto.consignmentId);
    const before = await this.declarationsService.findOnConsignment(consignment, dto.id);
    return this.database.runInTransaction(async () => {
      const result = await this.declarationsService.setAssessed(consignment, dto);
      const after = await this.declarationsService.findOnConsignment(consignment, dto.id);
      const chargeOn = (declaration: CustomsDeclarationDto) =>
        declaration.lines
          .flatMap((line) => line.charges.map((charge) => ({ line, charge })))
          .find(({ charge }) => charge.id === dto.chargeId);
      const was = chargeOn(before);
      const is = chargeOn(after);
      const amount = was && is ? amountChangeBetween(was.charge.assessedAmount, is.charge.assessedAmount) : null;
      if (was && amount) {
        await this.activitiesService.record(importConsignmentActivitySubject(consignment.id), {
          action: ImportConsignmentActivityActionValues.CHARGE_ASSESSED,
          params: {
            declaration: CustomsDeclarationsService.refOf(after),
            goods: { id: was.line.consignmentLineId, name: was.line.inventoryItemName },
            charge: was.charge.name,
            amount,
          },
        });
      }
      return result;
    });
  }

  // Posts a draft as what customs assessed, clears the consignment and moves the stock received on it to that duty
  async post(ref: CustomsDeclarationRefDto, postedBy: string): Promise<SuccessResponseDto> {
    const consignment = await this.consignmentsService.findByIdOrThrow(ref.consignmentId);
    return this.database.runInTransaction(async () => {
      const result = await this.declarationsService.post(consignment, ref.id, postedBy);
      await this.consignmentsService.markCleared(consignment.id);
      await this.landingService.reconcile(consignment.id);
      const posted = await this.declarationsService.findOnConsignment(consignment, ref.id);
      await this.activitiesService.record(importConsignmentActivitySubject(consignment.id), {
        action: ImportConsignmentActivityActionValues.DECLARATION_POSTED,
        params: { declaration: CustomsDeclarationsService.refOf(posted), total: posted.totalAmount },
      });
      return result;
    });
  }

  // Records when and under which reference we paid customs ourselves
  async recordPayment(dto: RecordDutyPaymentDto): Promise<SuccessResponseDto> {
    const consignment = await this.consignmentsService.findByIdOrThrow(dto.consignmentId);
    return this.database.runInTransaction(async () => {
      const result = await this.declarationsService.recordPayment(dto);
      const paid = await this.declarationsService.findOnConsignment(consignment, dto.id);
      await this.activitiesService.record(importConsignmentActivitySubject(consignment.id), {
        action: ImportConsignmentActivityActionValues.DUTY_PAID,
        params: {
          declaration: CustomsDeclarationsService.refOf(paid),
          paidOn: dto.paidOn,
          reference: paid.paymentReference,
        },
      });
      return result;
    });
  }

  // Returns a consignment's declarations with every line and charge
  async findForConsignment(consignmentId: string): Promise<CustomsDeclarationDto[]> {
    return this.declarationsService.findForConsignment(await this.consignmentsService.findByIdOrThrow(consignmentId));
  }

  // Deletes a draft, leaving the stock received on the consignment at what it works out to without it
  async delete(ref: CustomsDeclarationRefDto): Promise<SuccessResponseDto> {
    const draft = await this.declarationsService.findDraftOrThrow(ref.consignmentId, ref.id);
    return this.database.runInTransaction(async () => {
      await this.activitiesService.record(importConsignmentActivitySubject(ref.consignmentId), {
        action: ImportConsignmentActivityActionValues.DECLARATION_DELETED,
        params: { declaration: CustomsDeclarationsService.refOf(draft) },
      });
      const result = await this.declarationsService.deleteDraft(ref.consignmentId, ref.id);
      await this.landingService.reconcile(ref.consignmentId);
      return result;
    });
  }

  // Reads what an entered declaration settles, with the customs values set by hand on the one it starts from
  private async basisOf(dto: CustomsDeclarationFieldsDto, startsFromId: string | null): Promise<DeclaredBasis> {
    return {
      onDate: dto.declarationDate,
      rates: Object.fromEntries(
        dto.rates.map(({ currencyCode, fromUnits, toUnits }) => [currencyCode, { fromUnits, toUnits }]),
      ),
      enteredValues: enteredValuesOf(
        startsFromId ? await this.declarationsService.findDeclaredLines(startsFromId) : [],
      ),
    };
  }

  // Names a declaration in an activity by its number
  private static refOf(declaration: { id: string; declarationNumber: string }): ActivityRef {
    return { id: declaration.id, name: declaration.declarationNumber };
  }

  // Returns the fields of a declaration an update may change, as they stand
  private static fields(declaration: CustomsDeclarationDto, currencyCode: ImportConsignment['currencyCode']) {
    const rates = Object.entries(declaration.rates)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([currency, rate]) => exchangeRatioText(rate, currency, currencyCode));
    return {
      declarationNumber: declaration.declarationNumber,
      declarationDate: declaration.declarationDate,
      rates: rates.length === 0 ? null : rates.join(', '),
      paidBy: declaration.paidBy,
      agent:
        declaration.agentSupplierId === null || declaration.agentSupplierName === null
          ? null
          : { id: declaration.agentSupplierId, name: declaration.agentSupplierName },
      notes: declaration.notes,
    };
  }
}
