import { Injectable, Logger } from '@nestjs/common';
import { type FieldMap, FilterProcessor } from '@vritti/api-sdk/conditions';
import type { TableState } from '@vritti/api-sdk/data-table';
import { and, desc } from '@vritti/api-sdk/drizzle-orm';
import { BadRequestException, ConflictException, NotFoundException } from '@vritti/api-sdk/exceptions';
import { pluralize } from '@vritti/api-sdk/pluralize';
import type { SuccessResponseDto } from '@vritti/api-sdk/responses';
import {
  type ImportConsignment,
  ImportConsignmentStatusValues,
  InboundDeliverySourceValues,
  InboundDeliveryStatusValues,
  importConsignments,
} from '@/db/schema';
import { ImportConsignmentCountsDto, ImportConsignmentDto } from '../dto/entity/import-consignment.dto';
import { ImportConsignmentLineDto } from '../dto/entity/import-consignment-line.dto';
import type {
  CreateImportConsignmentDto,
  ImportConsignmentFieldsDto,
  SetImportConsignmentStatusDto,
  UpdateImportConsignmentDto,
  UpdateImportLineDto,
} from '../dto/request/import-consignment.dto';
import {
  type ConsignableDelivery,
  type ConsignedDeliveryLine,
  ImportConsignmentLinesDomainRepository,
} from '../repositories/import-consignment-lines.repository';
import {
  type ImportConsignmentRow,
  ImportConsignmentsDomainRepository,
} from '../repositories/import-consignments.repository';

@Injectable()
export class ImportConsignmentsDomainService {
  private readonly logger = new Logger(ImportConsignmentsDomainService.name);

  private static readonly FIELD_MAP: FieldMap = {
    consignmentNumber: { column: importConsignments.consignmentNumber, type: 'string' },
    status: { column: importConsignments.status, type: 'string' },
    transportDocumentNumber: { column: importConsignments.transportDocumentNumber, type: 'string' },
    expectedArrivalDate: { column: importConsignments.expectedArrivalDate, type: 'string' },
    sites: { column: importConsignments.siteId, type: 'string' },
    createdAt: { column: importConsignments.createdAt, type: 'string' },
  };

  private static readonly SEARCH_FIELD_MAP: FieldMap = {
    consignmentNumber: ImportConsignmentsDomainService.FIELD_MAP.consignmentNumber,
    transportDocumentNumber: ImportConsignmentsDomainService.FIELD_MAP.transportDocumentNumber,
  };

  constructor(
    private readonly repository: ImportConsignmentsDomainRepository,
    private readonly linesRepository: ImportConsignmentLinesDomainRepository,
  ) {}

  // Creates a planned consignment of deliveries coming to one site from abroad, in the caller's transaction
  async create(dto: CreateImportConsignmentDto, currencyCode: string): Promise<ImportConsignment> {
    const consignment = await this.repository.create({
      siteId: dto.siteId,
      consignmentNumber: await this.repository.generateNumber(),
      countryCode: dto.countryCode,
      currencyCode,
      ...this.fieldsOf(dto),
    });
    await this.addDeliveries(consignment, dto.inboundDeliveryIds);
    this.logger.log(`Created import consignment ${consignment.consignmentNumber} (${consignment.id})`);
    return consignment;
  }

  // Changes what a consignment was bought under, its transport document, arrival or notes, in the caller's transaction
  async update(consignment: ImportConsignment, dto: UpdateImportConsignmentDto): Promise<SuccessResponseDto> {
    await this.repository.update(consignment.id, this.fieldsOf(dto));
    this.logger.log(`Updated import consignment ${consignment.consignmentNumber}`);
    return { success: true, message: `Import consignment "${consignment.consignmentNumber}" updated.` };
  }

  // Moves a consignment that customs has not cleared along its way
  async setStatus(dto: SetImportConsignmentStatusDto): Promise<SuccessResponseDto> {
    const consignment = await this.findByIdOrThrow(dto.id);
    if (consignment.status === ImportConsignmentStatusValues.CLEARED) {
      throw new BadRequestException({
        label: 'Already Cleared',
        detail: `"${consignment.consignmentNumber}" is cleared by its customs declaration.`,
      });
    }
    await this.repository.update(consignment.id, { status: dto.status });
    this.logger.log(`Import consignment ${consignment.consignmentNumber} status → ${dto.status}`);
    return { success: true, message: `Import consignment "${consignment.consignmentNumber}" updated.` };
  }

  // Marks a consignment cleared by its declaration, in the caller's transaction
  async markCleared(id: string): Promise<void> {
    await this.repository.update(id, { status: ImportConsignmentStatusValues.CLEARED });
  }

  // Puts deliveries on a consignment customs has not cleared, line by line with each item's commodity code and where
  // the supplier's item is from, in the caller's transaction
  async addDeliveries(
    consignment: Pick<ImportConsignment, 'id' | 'consignmentNumber' | 'siteId' | 'status'>,
    inboundDeliveryIds: string[],
  ): Promise<SuccessResponseDto> {
    this.assertGoodsOpen(consignment);
    const deliveries = await this.linesRepository.findDeliveries(inboundDeliveryIds);
    if (deliveries.length < inboundDeliveryIds.length) throw new NotFoundException('Inbound delivery not found.');
    for (const delivery of deliveries) this.assertConsignable(delivery, consignment);
    const goods = await this.linesRepository.findDeliveryGoods(inboundDeliveryIds);
    await this.linesRepository.createMany(goods.map((line) => ({ ...line, consignmentId: consignment.id })));
    this.logger.log(`Added ${deliveries.length} deliveries to import consignment ${consignment.consignmentNumber}`);
    return {
      success: true,
      message: `${pluralize('delivery', deliveries.length, true)} added to "${consignment.consignmentNumber}".`,
    };
  }

  // Corrects a line's commodity code or country of origin
  async updateLine(dto: UpdateImportLineDto): Promise<SuccessResponseDto> {
    const line = await this.linesRepository.findOnConsignment(dto.consignmentId, dto.id);
    if (!line) throw new NotFoundException('Import consignment line not found.');
    await this.linesRepository.update(line.id, {
      commodityCode: dto.commodityCode ? dto.commodityCode : null,
      originCountryCode: dto.originCountryCode ? dto.originCountryCode : null,
    });
    return { success: true, message: 'Goods updated.' };
  }

  // Returns a consignment with its suppliers, deliveries, declaration and what may still happen to it
  async findById(id: string): Promise<ImportConsignmentDto> {
    return ImportConsignmentDto.from(await this.findDetailOrThrow(id));
  }

  // Returns one page of consignments, the latest first
  async findForTable(state: TableState): Promise<{ result: ImportConsignmentDto[]; count: number }> {
    const fieldMap: FieldMap = {
      ...ImportConsignmentsDomainService.FIELD_MAP,
      supplierId: { expression: (value) => this.repository.carriesSupplier(String(value)), type: 'string' },
    };
    const { limit = 20, offset = 0 } = state.pagination;
    const orderBy = FilterProcessor.buildOrderBy(state.sort, ImportConsignmentsDomainService.FIELD_MAP);
    const { result, count } = await this.repository.findForTable({
      where: and(
        FilterProcessor.buildWhere(state.filters, fieldMap),
        FilterProcessor.buildSearch(state.search, ImportConsignmentsDomainService.SEARCH_FIELD_MAP),
      ),
      orderBy: orderBy.length > 0 ? orderBy : [desc(importConsignments.createdAt)],
      limit,
      offset,
    });
    return { result: result.map(ImportConsignmentDto.from), count };
  }

  // Counts the rows of each of a consignment's tabs
  async findCounts(id: string): Promise<ImportConsignmentCountsDto> {
    const counts = await this.repository.findCounts(id);
    if (!counts) throw new NotFoundException('Import consignment not found.');
    return ImportConsignmentCountsDto.from(counts);
  }

  // Returns a consignment's goods, delivery by delivery
  async findLines(consignmentId: string): Promise<ImportConsignmentLineDto[]> {
    const rows = await this.linesRepository.findRows(consignmentId);
    return rows.map((row) => ImportConsignmentLineDto.from(row));
  }

  // Returns one of a consignment's lines with its item, throwing when it is not on it
  async findLineOrThrow(consignmentId: string, id: string): Promise<ImportConsignmentLineDto> {
    const line = (await this.findLines(consignmentId)).find((each) => each.id === id);
    if (!line) throw new NotFoundException('Import consignment line not found.');
    return line;
  }

  // Returns the consignment lines carrying the given delivery lines
  findByDeliveryLines(inboundDeliveryLineIds: string[]): Promise<ConsignedDeliveryLine[]> {
    return this.linesRepository.findByDeliveryLines(inboundDeliveryLineIds);
  }

  // Returns the consignment lines carrying a delivery's lines, none when it is on no consignment
  findByDelivery(inboundDeliveryId: string): Promise<ConsignedDeliveryLine[]> {
    return this.linesRepository.findByDelivery(inboundDeliveryId);
  }

  // Loads a consignment, throwing when it is out of reach
  async findByIdOrThrow(id: string): Promise<ImportConsignment> {
    const consignment = await this.repository.findById(id);
    if (!consignment) throw new NotFoundException('Import consignment not found.');
    return consignment;
  }

  // Returns the lines a delivery has on a consignment, refusing to take off one received or cleared already
  async findRemovableLineIds(consignment: ImportConsignment, inboundDeliveryId: string): Promise<string[]> {
    this.assertGoodsOpen(consignment);
    const rows = await this.linesRepository.findRows(consignment.id);
    const lines = rows.filter((row) => row.inboundDeliveryId === inboundDeliveryId);
    if (lines.length === 0) throw new NotFoundException('The delivery is not on this consignment.');
    if (lines.length === rows.length) {
      throw new BadRequestException({
        label: 'Last Delivery',
        detail: `"${lines[0].deliveryNumber}" is all "${consignment.consignmentNumber}" carries; delete the consignment instead.`,
      });
    }
    if (lines.some((line) => Number(line.receivedQuantity) > 0)) {
      throw new ConflictException({
        label: 'Already Received',
        detail: `Goods of "${lines[0].deliveryNumber}" were received with this consignment's costs, so it stays on it.`,
      });
    }
    return lines.map((line) => line.id);
  }

  // Takes lines off a consignment, in the caller's transaction
  async removeLines(consignment: ImportConsignment, lineIds: string[]): Promise<SuccessResponseDto> {
    await this.linesRepository.deleteByIds(lineIds);
    this.logger.log(`Took ${lineIds.length} lines off import consignment ${consignment.consignmentNumber}`);
    return { success: true, message: `Delivery taken off "${consignment.consignmentNumber}".` };
  }

  // Loads a consignment that may be deleted: nothing of it received, assessed by customs or invoiced
  async findDeletableOrThrow(id: string): Promise<ImportConsignmentRow> {
    const consignment = await this.findDetailOrThrow(id);
    if (consignment.canDelete) return consignment;
    throw new ConflictException({
      label: 'Consignment in Use',
      detail: `Goods of "${consignment.consignmentNumber}" were received, customs assessed it or an invoice names its costs, so it can't be deleted.`,
    });
  }

  // Deletes a consignment with its lines and costs, in the caller's transaction
  async delete(consignment: Pick<ImportConsignment, 'id' | 'consignmentNumber'>): Promise<SuccessResponseDto> {
    await this.repository.delete(consignment.id);
    this.logger.log(`Deleted import consignment ${consignment.consignmentNumber} (${consignment.id})`);
    return { success: true, message: `Import consignment "${consignment.consignmentNumber}" deleted.` };
  }

  // Loads a consignment with what it carries, throwing when it is out of reach
  private async findDetailOrThrow(id: string): Promise<ImportConsignmentRow> {
    const consignment = await this.repository.findDetail(id);
    if (!consignment) throw new NotFoundException('Import consignment not found.');
    return consignment;
  }

  // Refuses changing what a consignment carries once customs has assessed it
  private assertGoodsOpen(consignment: Pick<ImportConsignment, 'consignmentNumber' | 'status'>): void {
    if (consignment.status !== ImportConsignmentStatusValues.CLEARED) return;
    throw new BadRequestException({
      label: 'Already Cleared',
      detail: `Customs assessed "${consignment.consignmentNumber}" with the goods it carries, so they stay as they are.`,
    });
  }

  // Refuses a delivery of another site, one not announced by an outside supplier, one already received or cancelled, one
  // without lines and one already on a consignment
  private assertConsignable(delivery: ConsignableDelivery, consignment: Pick<ImportConsignment, 'siteId'>): void {
    const closed: ConsignableDelivery['status'][] = [
      InboundDeliveryStatusValues.RECEIVED,
      InboundDeliveryStatusValues.CANCELLED,
    ];
    const problem =
      delivery.siteId !== consignment.siteId
        ? 'arrives at another site'
        : delivery.consignmentNumber !== null
          ? `is already on import consignment "${delivery.consignmentNumber}"`
          : delivery.source !== InboundDeliverySourceValues.ANNOUNCED
            ? 'was not announced by an outside supplier'
            : closed.includes(delivery.status) || delivery.goodsReceiptCount > 0
              ? 'is already received or cancelled'
              : delivery.lineCount === 0
                ? 'has no lines yet'
                : undefined;
    if (!problem) return;
    throw new BadRequestException({
      label: "Delivery Can't Be Added",
      detail: `"${delivery.deliveryNumber}" ${problem}.`,
      errors: [{ field: 'inboundDeliveryIds', message: `${delivery.deliveryNumber} ${problem}` }],
    });
  }

  // Reads the fields a consignment is entered with
  private fieldsOf(dto: ImportConsignmentFieldsDto) {
    return {
      deliveryTerms: dto.deliveryTerms,
      deliveryTermsPlace: dto.deliveryTermsPlace ? dto.deliveryTermsPlace : null,
      transportDocumentNumber: dto.transportDocumentNumber ? dto.transportDocumentNumber : null,
      expectedArrivalDate: dto.expectedArrivalDate,
      notes: dto.notes ? dto.notes : null,
    };
  }
}
