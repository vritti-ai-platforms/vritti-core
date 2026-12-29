import { Injectable, Logger } from '@nestjs/common';
import { BadRequestException, ConflictException, NotFoundException } from '@vritti/api-sdk/exceptions';
import { type CurrencyAmountDto, majorToMinor } from '@vritti/api-sdk/money';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import {
  type ConsignedImport,
  CostCategoryValues,
  type CustomsDeclaration,
  CustomsDeclarationStatusValues,
  CustomsDutyPayerValues,
  deliveryCostBillerError,
  type ExchangeRatio,
  type ImportConsignment,
  type WorkedImport,
} from '@/db/schema';
import { CustomsDeclarationDto } from '../dto/entity/customs-declaration.dto';
import type {
  CustomsDeclarationFieldsDto,
  RecordDutyPaymentDto,
  SetAssessedChargeDto,
  SetDeclaredValueDto,
  UpdateCustomsDeclarationDto,
} from '../dto/request/customs-declaration.dto';
import {
  CustomsDeclarationsDomainRepository,
  type DeclaredLine,
  type NewDeclaredLine,
} from '../repositories/customs-declarations.repository';
import type { DeclaredBasis } from './import-workings.service';

type DeclaredConsignment = Pick<ImportConsignment, 'id' | 'consignmentNumber' | 'currencyCode'>;

@Injectable()
export class CustomsDeclarationsDomainService {
  private readonly logger = new Logger(CustomsDeclarationsDomainService.name);

  constructor(private readonly repository: CustomsDeclarationsDomainRepository) {}

  // Drafts a consignment's declaration as worked out; one drafted once customs has assessed the consignment amends that
  // assessment and starts from what customs changed in it, in the caller's transaction
  async create(
    consignment: DeclaredConsignment,
    dto: CustomsDeclarationFieldsDto,
    consigned: ConsignedImport,
    worked: WorkedImport,
  ): Promise<CreateResponseDto<{ id: string; declarationNumber: string }>> {
    const { posted, draft } = await this.findCurrent(consignment.id);
    if (draft) {
      throw new ConflictException({
        label: 'Draft Open',
        detail: `"${draft.declarationNumber}" is still a draft on "${consignment.consignmentNumber}"; post or delete it first.`,
      });
    }
    await this.assertFields(consignment.id, dto);
    const declaration = await this.repository.create({
      consignmentId: consignment.id,
      amendsId: posted ? posted.id : null,
      ...this.fieldsOf(dto, consigned.rates),
    });
    const changed = posted ? await this.repository.findDeclaredLines(posted.id) : [];
    await this.repository.replaceLines(declaration.id, this.declaredLines(consigned, worked, changed));
    this.logger.log(`Drafted customs declaration ${dto.declarationNumber} for ${consignment.consignmentNumber}`);
    return {
      success: true,
      message: `Customs declaration "${dto.declarationNumber}" drafted.`,
      data: { id: declaration.id, declarationNumber: declaration.declarationNumber },
    };
  }

  // Changes a draft's number, date, rates and who pays, and works it out again, in the caller's transaction
  async update(
    consignment: DeclaredConsignment,
    dto: UpdateCustomsDeclarationDto,
    consigned: ConsignedImport,
    worked: WorkedImport,
  ): Promise<SuccessResponseDto> {
    const draft = await this.findDraftOrThrow(consignment.id, dto.id);
    await this.assertFields(consignment.id, dto);
    await this.repository.update(draft.id, this.fieldsOf(dto, consigned.rates));
    await this.workOutAgain(draft.id, consigned, worked);
    return { success: true, message: `Customs declaration "${dto.declarationNumber}" updated.` };
  }

  // Works a draft out again, keeping every value and amount entered by hand, in the caller's transaction
  async workOutAgain(declarationId: string, consigned: ConsignedImport, worked: WorkedImport): Promise<void> {
    const lines = await this.repository.findDeclaredLines(declarationId);
    await this.repository.replaceLines(declarationId, this.declaredLines(consigned, worked, lines));
  }

  // Sets the customs value of a draft's line, or lets it follow the calculation again, in the caller's transaction
  async setValue(consignment: DeclaredConsignment, dto: SetDeclaredValueDto): Promise<SuccessResponseDto> {
    const draft = await this.findDraftOrThrow(consignment.id, dto.id);
    const line = (await this.repository.findDeclaredLines(draft.id)).find((each) => each.id === dto.lineId);
    if (!line) throw new NotFoundException('Declaration line not found.');
    const entered = this.amountIn(dto.customsValue, consignment.currencyCode, 'customsValue');
    await this.repository.updateLine(line.id, {
      customsValue: entered === null ? line.calculatedValue : entered,
      isValueChanged: entered !== null,
    });
    return { success: true, message: 'Customs value updated.' };
  }

  // Sets what customs assessed for one charge on a draft's line, or lets it follow the calculation again, in the
  // caller's transaction
  async setAssessed(consignment: DeclaredConsignment, dto: SetAssessedChargeDto): Promise<SuccessResponseDto> {
    const draft = await this.findDraftOrThrow(consignment.id, dto.id);
    const charge = (await this.repository.findDeclaredLines(draft.id))
      .flatMap((line) => line.charges)
      .find((each) => each.id === dto.chargeId);
    if (!charge) throw new NotFoundException('Declaration charge not found.');
    const entered = this.amountIn(dto.assessedAmount, consignment.currencyCode, 'assessedAmount');
    await this.repository.updateCharge(charge.id, {
      assessedAmount: entered === null ? charge.calculatedAmount : entered,
      isAmountChanged: entered !== null,
    });
    return { success: true, message: `${charge.name} updated.` };
  }

  // Posts a draft as what customs assessed, in place of the one it amends, in the caller's transaction
  async post(consignment: DeclaredConsignment, id: string, postedBy: string): Promise<SuccessResponseDto> {
    const draft = await this.findDraftOrThrow(consignment.id, id);
    const lines = await this.repository.findDeclaredLines(draft.id);
    const isIncomplete = lines.some(
      (line) => line.customsValue === null || line.charges.some((charge) => charge.assessedAmount === null),
    );
    if (lines.length === 0 || isIncomplete) {
      throw new BadRequestException({
        label: 'Not Assessed Yet',
        detail: `Enter the customs value and every charge customs assessed on "${draft.declarationNumber}" before posting it.`,
      });
    }
    const { posted } = await this.findCurrent(consignment.id);
    if (posted) await this.repository.update(posted.id, { status: CustomsDeclarationStatusValues.SUPERSEDED });
    await this.repository.update(draft.id, {
      status: CustomsDeclarationStatusValues.POSTED,
      postedBy,
      postedAt: new Date(),
    });
    this.logger.log(`Posted customs declaration ${draft.declarationNumber} (${draft.id})`);
    return { success: true, message: `Customs declaration "${draft.declarationNumber}" posted.` };
  }

  // Records when and under which reference we paid customs ourselves
  async recordPayment(dto: RecordDutyPaymentDto): Promise<SuccessResponseDto> {
    const declaration = await this.findOnConsignmentOrThrow(dto.consignmentId, dto.id);
    const isOurs = declaration.paidBy === CustomsDutyPayerValues.IMPORTER;
    if (!isOurs || declaration.status === CustomsDeclarationStatusValues.DRAFT) {
      throw new BadRequestException({
        label: isOurs ? 'Not Posted' : 'Paid by the Agent',
        detail: isOurs
          ? `Post "${declaration.declarationNumber}" before recording what was paid on it.`
          : `The customs agent paid "${declaration.declarationNumber}" and invoices it.`,
      });
    }
    await this.repository.update(declaration.id, {
      paidOn: dto.paidOn,
      paymentReference: dto.paymentReference ? dto.paymentReference : null,
    });
    return { success: true, message: `Payment of "${declaration.declarationNumber}" recorded.` };
  }

  // Returns a consignment's declarations with every line and charge, the latest first
  async findForConsignment(consignment: DeclaredConsignment): Promise<CustomsDeclarationDto[]> {
    const declarations = await this.repository.findByConsignment(consignment.id);
    const lines = await this.repository.findLineRows(declarations.map((declaration) => declaration.id));
    const charges = await this.repository.findCharges(lines.map((line) => line.id));
    return declarations.map((declaration) =>
      CustomsDeclarationDto.from(
        declaration,
        lines.filter((line) => line.declarationId === declaration.id),
        charges,
        consignment.currencyCode,
      ),
    );
  }

  // Returns one of a consignment's declarations with every line and charge, throwing when it is not on it
  async findOnConsignment(consignment: DeclaredConsignment, id: string): Promise<CustomsDeclarationDto> {
    const declaration = (await this.findForConsignment(consignment)).find((each) => each.id === id);
    if (!declaration) throw new NotFoundException('Customs declaration not found.');
    return declaration;
  }

  // Returns the declaration customs assessed a consignment by and the draft open on it, if any
  async findCurrent(
    consignmentId: string,
  ): Promise<{ posted: CustomsDeclaration | undefined; draft: CustomsDeclaration | undefined }> {
    const declarations = await this.repository.findByConsignment(consignmentId);
    return {
      posted: declarations.find((declaration) => declaration.status === CustomsDeclarationStatusValues.POSTED),
      draft: declarations.find((declaration) => declaration.status === CustomsDeclarationStatusValues.DRAFT),
    };
  }

  // Returns a declaration's lines with their charges
  findDeclaredLines(declarationId: string): Promise<DeclaredLine[]> {
    return this.repository.findDeclaredLines(declarationId);
  }

  // Loads a draft of a consignment, throwing when it is posted already
  async findDraftOrThrow(consignmentId: string, id: string): Promise<CustomsDeclaration> {
    const declaration = await this.findOnConsignmentOrThrow(consignmentId, id);
    if (declaration.status === CustomsDeclarationStatusValues.DRAFT) return declaration;
    throw new BadRequestException({
      label: 'Already Posted',
      detail: `"${declaration.declarationNumber}" is posted; draft an amendment when customs assesses it again.`,
    });
  }

  // Reads what a declaration settles of how its consignment is worked out
  async basisOf(declaration: CustomsDeclaration): Promise<DeclaredBasis> {
    return {
      onDate: declaration.declarationDate,
      rates: declaration.conversionRates,
      enteredValues: enteredValuesOf(await this.repository.findDeclaredLines(declaration.id)),
    };
  }

  // Deletes a draft, in the caller's transaction
  async deleteDraft(consignmentId: string, id: string): Promise<SuccessResponseDto> {
    const draft = await this.findDraftOrThrow(consignmentId, id);
    await this.repository.delete(draft.id);
    this.logger.log(`Deleted customs declaration ${draft.declarationNumber} (${draft.id})`);
    return { success: true, message: `Customs declaration "${draft.declarationNumber}" deleted.` };
  }

  // Drops a draft's lines of goods about to leave the consignment, in the caller's transaction
  async dropLines(declarationId: string, consignmentLineIds: string[]): Promise<void> {
    await this.repository.deleteLines(declarationId, consignmentLineIds);
  }

  // Loads a declaration only when it is on the consignment, throwing otherwise
  private async findOnConsignmentOrThrow(consignmentId: string, id: string): Promise<CustomsDeclaration> {
    const declaration = await this.repository.findOnConsignment(consignmentId, id);
    if (!declaration) throw new NotFoundException('Customs declaration not found.');
    return declaration;
  }

  // Refuses a number another consignment was declared under, and an agent not marked as one
  private async assertFields(consignmentId: string, dto: CustomsDeclarationFieldsDto): Promise<void> {
    const taken = await this.repository.findConsignmentDeclaring(dto.declarationNumber, consignmentId);
    if (taken) {
      throw new ConflictException({
        label: 'Declaration Number Taken',
        detail: `"${dto.declarationNumber}" is the customs declaration of "${taken}".`,
        errors: [{ field: 'declarationNumber', message: `Used by ${taken}` }],
      });
    }
    if (dto.paidBy !== CustomsDutyPayerValues.AGENT) return;
    if (dto.agentSupplierId && (await this.repository.isCustomsAgent(dto.agentSupplierId))) return;
    const { label } = deliveryCostBillerError(CostCategoryValues.CUSTOMS);
    throw new BadRequestException({
      label,
      detail: 'Pick an active supplier marked as a customs agent.',
      errors: [{ field: 'agentSupplierId', message: 'Not marked as a customs agent' }],
    });
  }

  private fieldsOf(dto: CustomsDeclarationFieldsDto, rates: Record<string, ExchangeRatio>) {
    return {
      declarationNumber: dto.declarationNumber,
      declarationDate: dto.declarationDate,
      conversionRates: rates,
      paidBy: dto.paidBy,
      agentSupplierId: dto.paidBy === CustomsDutyPayerValues.AGENT && dto.agentSupplierId ? dto.agentSupplierId : null,
      notes: dto.notes ? dto.notes : null,
    };
  }

  // Lays a consignment's workings out as a declaration's lines, keeping what was entered by hand on the given ones
  private declaredLines(consigned: ConsignedImport, worked: WorkedImport, entered: DeclaredLine[]): NewDeclaredLine[] {
    return consigned.lines.map((line, index) => {
      const value = worked.lines[index];
      const before = entered.find((each) => each.consignmentLineId === line.id);
      const changed = before?.isValueChanged ? before : undefined;
      return {
        consignmentLineId: line.id,
        commodityCode: line.commodityCode,
        originCountryCode: line.originCountryCode,
        calculatedValue: value.calculatedValue,
        customsValue: changed ? changed.customsValue : value.calculatedValue,
        isValueChanged: changed !== undefined,
        charges: consigned.rules.charges.map((charge) => {
          const share = worked.charges.find((each) => each.chargeId === charge.id && each.lineId === line.id);
          const calculated = share ? share.value : null;
          const kept = before?.charges.find((each) => each.code === charge.code && each.isAmountChanged);
          return {
            importChargeId: charge.id,
            code: charge.code,
            name: charge.name,
            kind: charge.kind,
            sequence: charge.sequence,
            isRecoverable: charge.isRecoverable,
            base: share ? share.base : null,
            calculatedAmount: calculated,
            assessedAmount: kept ? kept.assessedAmount : calculated,
            isAmountChanged: kept !== undefined,
          };
        }),
      };
    });
  }

  // Reads an amount entered in the consignment's currency, null when it is left to the calculation
  private amountIn(entered: CurrencyAmountDto | null | undefined, currencyCode: string, field: string): bigint | null {
    if (!entered) return null;
    const amount = majorToMinor(entered.value, entered.currency, field);
    if (entered.currency === currencyCode && amount >= 0n) return amount;
    throw new BadRequestException({
      label: entered.currency === currencyCode ? 'Below Zero' : 'Wrong Currency',
      detail: `Customs is paid in ${currencyCode}; enter zero or more.`,
      errors: [{ field, message: entered.currency === currencyCode ? 'Below zero' : `Must be in ${currencyCode}` }],
    });
  }
}

// The customs values entered by hand on a declaration, by consignment line
export function enteredValuesOf(lines: DeclaredLine[]): Map<string, bigint> {
  return new Map(
    lines.flatMap((line) =>
      line.isValueChanged && line.customsValue !== null ? [[line.consignmentLineId, line.customsValue]] : [],
    ),
  );
}
