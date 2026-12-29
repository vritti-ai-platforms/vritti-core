import type { ActivityCalendarQueryDto } from '@commerce/activities/dto/request/activity-calendar-query.dto';
import type { ActivityPageQueryDto } from '@commerce/activities/dto/request/activity-page-query.dto';
import type { ActivityCalendarResponseDto } from '@commerce/activities/dto/response/activity-calendar-response.dto';
import type { ActivityPageResponseDto } from '@commerce/activities/dto/response/activity-response.dto';
import { ActivitiesGatewayService } from '@commerce/activities/services/activities-gateway.service';
import type {
  CustomsDeclarationDto,
  RecordDutyPaymentDto,
  SetAssessedChargeDto,
  SetDeclaredValueDto,
} from '@commerce/import-consignments/dto/request/customs-declaration.dto';
import type {
  AddImportDeliveriesDto,
  CreateImportConsignmentDto,
  SetImportConsignmentStatusDto,
  UpdateImportConsignmentDto,
  UpdateImportLineDto,
} from '@commerce/import-consignments/dto/request/import-consignment.dto';
import type { AddImportCostDto, UpdateImportCostDto } from '@commerce/import-consignments/dto/request/import-cost.dto';
import type { CustomsDeclarationResponseDto } from '@commerce/import-consignments/dto/response/customs-declaration-response.dto';
import type {
  ImportConsignmentCountsResponseDto,
  ImportConsignmentLineResponseDto,
  ImportConsignmentResponseDto,
  ImportConsignmentTableResponseDto,
} from '@commerce/import-consignments/dto/response/import-consignment-response.dto';
import type { ImportCostResponseDto } from '@commerce/import-consignments/dto/response/import-cost-response.dto';
import type { ImportWorkingsResponseDto } from '@commerce/import-consignments/dto/response/import-workings-response.dto';
import { Injectable, Logger } from '@nestjs/common';
import { TableStateService } from '@vritti/api-sdk/data-table';
import { NatsClientService } from '@vritti/api-sdk/nats';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { importConsignmentActivitySubject } from '@vritti/commerce-activities';
import { OwnerNameService } from '@/owner-names/owner-name.service';
import { SiteTaxContextService } from '@/owner-names/site-tax-context.service';

type CommerceImportConsignment = Omit<ImportConsignmentResponseDto, 'siteName' | 'siteCode'>;

@Injectable()
export class ImportConsignmentsGatewayService {
  private readonly logger = new Logger(ImportConsignmentsGatewayService.name);

  constructor(
    private readonly nats: NatsClientService,
    private readonly tableStateService: TableStateService,
    private readonly ownerNames: OwnerNameService,
    private readonly siteTaxContexts: SiteTaxContextService,
    private readonly activities: ActivitiesGatewayService,
  ) {}

  // Creates a planned consignment of deliveries coming to a site from abroad, imported into the site's country
  async create(
    dto: CreateImportConsignmentDto,
    orgId: string,
  ): Promise<CreateResponseDto<{ id: string; consignmentNumber: string }>> {
    const contexts = await this.siteTaxContexts.require(orgId, [dto.siteId]);
    this.logger.log(`le.importConsignments.create — site: ${dto.siteId}`);
    return this.nats.send('commerce', 'le.importConsignments.create', {
      ...dto,
      countryCode: [...contexts.values()][0].address.countryCode,
    });
  }

  // Puts more deliveries on a consignment
  addDeliveries(consignmentId: string, dto: AddImportDeliveriesDto): Promise<SuccessResponseDto> {
    this.logger.log(`le.importConsignments.addDeliveries — id: ${consignmentId}`);
    return this.nats.send('commerce', 'le.importConsignments.addDeliveries', { ...dto, consignmentId });
  }

  // Adds freight, insurance or customs clearance to a consignment
  createCost(consignmentId: string, dto: AddImportCostDto): Promise<SuccessResponseDto> {
    this.logger.log(`le.importConsignments.costs.create — id: ${consignmentId}`);
    return this.nats.send('commerce', 'le.importConsignments.costs.create', { ...dto, consignmentId });
  }

  // Drafts a consignment's customs declaration, or an amendment of the one it was assessed by
  createDeclaration(
    consignmentId: string,
    dto: CustomsDeclarationDto,
  ): Promise<CreateResponseDto<{ id: string; declarationNumber: string }>> {
    this.logger.log(`le.importConsignments.declarations.create — id: ${consignmentId}`);
    return this.nats.send('commerce', 'le.importConsignments.declarations.create', { ...dto, consignmentId });
  }

  // Changes a consignment's delivery terms, transport document, arrival or notes
  update(id: string, dto: UpdateImportConsignmentDto): Promise<SuccessResponseDto> {
    this.logger.log(`le.importConsignments.update — id: ${id}`);
    return this.nats.send('commerce', 'le.importConsignments.update', { ...dto, id });
  }

  // Moves a consignment customs has not cleared along its way
  setStatus(id: string, dto: SetImportConsignmentStatusDto): Promise<SuccessResponseDto> {
    this.logger.log(`le.importConsignments.setStatus — id: ${id}, status: ${dto.status}`);
    return this.nats.send('commerce', 'le.importConsignments.setStatus', { ...dto, id });
  }

  // Corrects a line's commodity code or country of origin
  updateLine(consignmentId: string, id: string, dto: UpdateImportLineDto): Promise<SuccessResponseDto> {
    this.logger.log(`le.importConsignments.updateLine — id: ${id}`);
    return this.nats.send('commerce', 'le.importConsignments.updateLine', { ...dto, consignmentId, id });
  }

  // Changes a cost of a consignment
  updateCost(consignmentId: string, id: string, dto: UpdateImportCostDto): Promise<SuccessResponseDto> {
    this.logger.log(`le.importConsignments.costs.update — id: ${id}`);
    return this.nats.send('commerce', 'le.importConsignments.costs.update', { ...dto, consignmentId, id });
  }

  // Changes a draft declaration's number, date, rates and who pays
  updateDeclaration(consignmentId: string, id: string, dto: CustomsDeclarationDto): Promise<SuccessResponseDto> {
    this.logger.log(`le.importConsignments.declarations.update — id: ${id}`);
    return this.nats.send('commerce', 'le.importConsignments.declarations.update', { ...dto, consignmentId, id });
  }

  // Sets the customs value of a draft declaration's line
  setDeclaredValue(
    consignmentId: string,
    id: string,
    lineId: string,
    dto: SetDeclaredValueDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`le.importConsignments.declarations.setValue — line: ${lineId}`);
    return this.nats.send('commerce', 'le.importConsignments.declarations.setValue', {
      ...dto,
      consignmentId,
      id,
      lineId,
    });
  }

  // Sets what customs assessed for one charge on a draft declaration's line
  setAssessedCharge(
    consignmentId: string,
    id: string,
    chargeId: string,
    dto: SetAssessedChargeDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`le.importConsignments.declarations.setAssessed — charge: ${chargeId}`);
    return this.nats.send('commerce', 'le.importConsignments.declarations.setAssessed', {
      ...dto,
      consignmentId,
      id,
      chargeId,
    });
  }

  // Posts a draft declaration as what customs assessed
  postDeclaration(consignmentId: string, id: string): Promise<SuccessResponseDto> {
    this.logger.log(`le.importConsignments.declarations.post — id: ${id}`);
    return this.nats.send('commerce', 'le.importConsignments.declarations.post', { consignmentId, id });
  }

  // Records when we paid customs ourselves
  recordDutyPayment(consignmentId: string, id: string, dto: RecordDutyPaymentDto): Promise<SuccessResponseDto> {
    this.logger.log(`le.importConsignments.declarations.recordPayment — id: ${id}`);
    return this.nats.send('commerce', 'le.importConsignments.declarations.recordPayment', {
      ...dto,
      consignmentId,
      id,
    });
  }

  // Returns one consignment with its site named
  async findById(id: string, orgId: string): Promise<ImportConsignmentResponseDto> {
    this.logger.log(`le.importConsignments.findById — id: ${id}`);
    const consignment = await this.nats.send<CommerceImportConsignment>('commerce', 'le.importConsignments.findById', {
      id,
    });
    const [named] = await this.ownerNames.withSiteNames(orgId, [consignment]);
    return named;
  }

  // Returns the consignments of the legal entity's sites with server-stored state and site names
  async findForTable(userId: string, orgId: string): Promise<ImportConsignmentTableResponseDto> {
    this.logger.log('le.importConsignments.table');
    const { state, activeViewId } = await this.tableStateService.getTableState(
      userId,
      'commerce-le-import-consignments',
    );
    const { result, count } = await this.nats.send<{ result: CommerceImportConsignment[]; count: number }>(
      'commerce',
      'le.importConsignments.table',
      state,
    );
    return { result: await this.ownerNames.withSiteNames(orgId, result), count, state, activeViewId };
  }

  // Counts the rows of each of a consignment's tabs
  findCounts(id: string): Promise<ImportConsignmentCountsResponseDto> {
    this.logger.log(`le.importConsignments.findCounts — id: ${id}`);
    return this.nats.send('commerce', 'le.importConsignments.findCounts', { id });
  }

  // Returns a consignment's goods
  findLines(id: string): Promise<ImportConsignmentLineResponseDto[]> {
    this.logger.log(`le.importConsignments.findLines — id: ${id}`);
    return this.nats.send('commerce', 'le.importConsignments.findLines', { id });
  }

  // Shows how a consignment's duty and costs work out
  findWorkings(id: string): Promise<ImportWorkingsResponseDto> {
    this.logger.log(`le.importConsignments.findWorkings — id: ${id}`);
    return this.nats.send('commerce', 'le.importConsignments.findWorkings', { id });
  }

  // Returns a consignment's costs
  findCosts(consignmentId: string): Promise<ImportCostResponseDto[]> {
    this.logger.log(`le.importConsignments.costs.findAll — id: ${consignmentId}`);
    return this.nats.send('commerce', 'le.importConsignments.costs.findAll', { consignmentId });
  }

  // Returns a consignment's customs declarations with every line and charge
  findDeclarations(consignmentId: string): Promise<CustomsDeclarationResponseDto[]> {
    this.logger.log(`le.importConsignments.declarations.findAll — id: ${consignmentId}`);
    return this.nats.send('commerce', 'le.importConsignments.declarations.findAll', { consignmentId });
  }

  // Returns the newest activities on one consignment and who did each, as the user's saved context asks
  findActivities(
    id: string,
    query: ActivityPageQueryDto,
    orgId: string,
    userId: string,
  ): Promise<ActivityPageResponseDto> {
    return this.activities.findPage('le', orgId, userId, importConsignmentActivitySubject(id), query);
  }

  // Returns one consignment's activity calendar: the first and last activity, counted by the hour or the day
  findActivityCalendar(
    id: string,
    query: ActivityCalendarQueryDto,
    userId: string,
  ): Promise<ActivityCalendarResponseDto> {
    return this.activities.findCalendar('le', userId, importConsignmentActivitySubject(id), query);
  }

  // Deletes a consignment nothing of which was received, assessed or invoiced
  delete(id: string): Promise<SuccessResponseDto> {
    this.logger.log(`le.importConsignments.delete — id: ${id}`);
    return this.nats.send('commerce', 'le.importConsignments.delete', { id });
  }

  // Takes a delivery off a consignment
  removeDelivery(consignmentId: string, inboundDeliveryId: string): Promise<SuccessResponseDto> {
    this.logger.log(`le.importConsignments.removeDelivery — id: ${consignmentId}`);
    return this.nats.send('commerce', 'le.importConsignments.removeDelivery', { consignmentId, inboundDeliveryId });
  }

  // Takes a cost off a consignment
  deleteCost(consignmentId: string, id: string): Promise<SuccessResponseDto> {
    this.logger.log(`le.importConsignments.costs.delete — id: ${id}`);
    return this.nats.send('commerce', 'le.importConsignments.costs.delete', { consignmentId, id });
  }

  // Deletes a draft declaration
  deleteDeclaration(consignmentId: string, id: string): Promise<SuccessResponseDto> {
    this.logger.log(`le.importConsignments.declarations.delete — id: ${id}`);
    return this.nats.send('commerce', 'le.importConsignments.declarations.delete', { consignmentId, id });
  }
}
