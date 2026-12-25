import { CreatePriceElementDto } from '@commerce/pricing/dto/request/create-price-element.dto';
import { CreatePriceListDto } from '@commerce/pricing/dto/request/create-price-list.dto';
import { CreatePriceSearchSequenceDto } from '@commerce/pricing/dto/request/create-price-search-sequence.dto';
import { CreatePricingSchemeDto } from '@commerce/pricing/dto/request/create-pricing-scheme.dto';
import { SetPricingActiveDto } from '@commerce/pricing/dto/request/set-pricing-active.dto';
import { UpdatePriceElementDto } from '@commerce/pricing/dto/request/update-price-element.dto';
import { UpdatePriceListDto } from '@commerce/pricing/dto/request/update-price-list.dto';
import { UpdatePriceSearchSequenceDto } from '@commerce/pricing/dto/request/update-price-search-sequence.dto';
import { UpdatePricingSchemeDto } from '@commerce/pricing/dto/request/update-pricing-scheme.dto';
import type { PriceElementResponseDto } from '@commerce/pricing/dto/response/price-element-response.dto';
import type { PriceElementTableResponseDto } from '@commerce/pricing/dto/response/price-element-table-response.dto';
import type { PriceListResponseDto } from '@commerce/pricing/dto/response/price-list-response.dto';
import type { PriceListTableResponseDto } from '@commerce/pricing/dto/response/price-list-table-response.dto';
import type { PriceSearchSequenceResponseDto } from '@commerce/pricing/dto/response/price-search-sequence-response.dto';
import type { PriceSearchSequenceTableResponseDto } from '@commerce/pricing/dto/response/price-search-sequence-table-response.dto';
import type { PricingCreateResponseDto } from '@commerce/pricing/dto/response/pricing-create-response.dto';
import type { PricingSchemeResponseDto } from '@commerce/pricing/dto/response/pricing-scheme-response.dto';
import type { PricingSchemeTableResponseDto } from '@commerce/pricing/dto/response/pricing-scheme-table-response.dto';
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Logger,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthType, Require, UserId } from '@vritti/api-sdk/auth';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { ORG_PRICING } from '@vritti/commerce-permissions/pricing';
import { SessionTypeValues } from '@/db/schema';
import { RequireFeature, RequirePermission } from '@/rbac/decorators';
import {
  ApiAddPricingStarterSetup,
  ApiCreatePriceElement,
  ApiCreatePriceList,
  ApiCreatePriceSearchSequence,
  ApiCreatePricingScheme,
  ApiDeletePriceElement,
  ApiDeletePriceList,
  ApiDeletePriceSearchSequence,
  ApiDeletePricingScheme,
  ApiFindPriceElementById,
  ApiFindPriceElementsForTable,
  ApiFindPriceListById,
  ApiFindPriceListsForTable,
  ApiFindPriceSearchSequenceById,
  ApiFindPriceSearchSequencesForTable,
  ApiFindPricingSchemeById,
  ApiFindPricingSchemesForTable,
  ApiSetPriceElementActive,
  ApiSetPriceListActive,
  ApiSetPricingSchemeActive,
  ApiUpdatePriceElement,
  ApiUpdatePriceList,
  ApiUpdatePriceSearchSequence,
  ApiUpdatePricingScheme,
} from './docs/pricing-gateway.docs';
import { PricingGatewayService } from './services/pricing-gateway.service';

@ApiTags('Commerce - Pricing')
@ApiBearerAuth()
@Require(AuthType.Session, SessionTypeValues.WEB)
@RequireFeature(ORG_PRICING.featureCode)
@Controller('org/pricing')
export class PricingGatewayController {
  private readonly logger = new Logger(PricingGatewayController.name);

  constructor(private readonly service: PricingGatewayService) {}

  // Adds the ready-made search sequence, price elements and pricing schemes that are not there yet
  @Post('starter-setup')
  @HttpCode(HttpStatus.OK)
  @RequirePermission(ORG_PRICING.schemes.add)
  @ApiAddPricingStarterSetup()
  addStarterSetup(): Promise<SuccessResponseDto> {
    this.logger.log('POST /commerce-api/org/pricing/starter-setup');
    return this.service.addStarterSetup();
  }

  // Creates a price list
  @Post('price-lists')
  @HttpCode(HttpStatus.CREATED)
  @RequirePermission(ORG_PRICING.priceLists.add)
  @ApiCreatePriceList()
  createPriceList(@Body() dto: CreatePriceListDto): Promise<CreateResponseDto<PricingCreateResponseDto>> {
    this.logger.log('POST /commerce-api/org/pricing/price-lists');
    return this.service.createPriceList(dto);
  }

  // Creates a search sequence
  @Post('search-sequences')
  @HttpCode(HttpStatus.CREATED)
  @RequirePermission(ORG_PRICING.searchSequences.add)
  @ApiCreatePriceSearchSequence()
  createPriceSearchSequence(
    @Body() dto: CreatePriceSearchSequenceDto,
  ): Promise<CreateResponseDto<PricingCreateResponseDto>> {
    this.logger.log('POST /commerce-api/org/pricing/search-sequences');
    return this.service.createPriceSearchSequence(dto);
  }

  // Creates a price element
  @Post('elements')
  @HttpCode(HttpStatus.CREATED)
  @RequirePermission(ORG_PRICING.elements.add)
  @ApiCreatePriceElement()
  createPriceElement(@Body() dto: CreatePriceElementDto): Promise<CreateResponseDto<PricingCreateResponseDto>> {
    this.logger.log('POST /commerce-api/org/pricing/elements');
    return this.service.createPriceElement(dto);
  }

  // Creates a pricing scheme
  @Post('schemes')
  @HttpCode(HttpStatus.CREATED)
  @RequirePermission(ORG_PRICING.schemes.add)
  @ApiCreatePricingScheme()
  createPricingScheme(@Body() dto: CreatePricingSchemeDto): Promise<CreateResponseDto<PricingCreateResponseDto>> {
    this.logger.log('POST /commerce-api/org/pricing/schemes');
    return this.service.createPricingScheme(dto);
  }

  // Updates a price list
  @Patch('price-lists/:id')
  @RequirePermission(ORG_PRICING.priceLists.edit)
  @ApiUpdatePriceList()
  updatePriceList(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdatePriceListDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/org/pricing/price-lists/${id}`);
    return this.service.updatePriceList(id, dto);
  }

  // Updates a search sequence
  @Patch('search-sequences/:id')
  @RequirePermission(ORG_PRICING.searchSequences.edit)
  @ApiUpdatePriceSearchSequence()
  updatePriceSearchSequence(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdatePriceSearchSequenceDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/org/pricing/search-sequences/${id}`);
    return this.service.updatePriceSearchSequence(id, dto);
  }

  // Updates a price element
  @Patch('elements/:id')
  @RequirePermission(ORG_PRICING.elements.edit)
  @ApiUpdatePriceElement()
  updatePriceElement(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdatePriceElementDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/org/pricing/elements/${id}`);
    return this.service.updatePriceElement(id, dto);
  }

  // Updates a pricing scheme
  @Patch('schemes/:id')
  @RequirePermission(ORG_PRICING.schemes.edit)
  @ApiUpdatePricingScheme()
  updatePricingScheme(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdatePricingSchemeDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/org/pricing/schemes/${id}`);
    return this.service.updatePricingScheme(id, dto);
  }

  // Activates or deactivates a price list
  @Patch('price-lists/:id/active')
  @RequirePermission(ORG_PRICING.priceLists.toggle)
  @ApiSetPriceListActive()
  setPriceListActive(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: SetPricingActiveDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/org/pricing/price-lists/${id}/active`);
    return this.service.setPriceListActive(id, dto.isActive);
  }

  // Activates or deactivates a price element
  @Patch('elements/:id/active')
  @RequirePermission(ORG_PRICING.elements.toggle)
  @ApiSetPriceElementActive()
  setPriceElementActive(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: SetPricingActiveDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/org/pricing/elements/${id}/active`);
    return this.service.setPriceElementActive(id, dto.isActive);
  }

  // Activates or deactivates a pricing scheme
  @Patch('schemes/:id/active')
  @RequirePermission(ORG_PRICING.schemes.toggle)
  @ApiSetPricingSchemeActive()
  setPricingSchemeActive(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: SetPricingActiveDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/org/pricing/schemes/${id}/active`);
    return this.service.setPricingSchemeActive(id, dto.isActive);
  }

  // Returns a price list by ID
  @Get('price-lists/:id')
  @RequirePermission(ORG_PRICING.priceLists.view)
  @ApiFindPriceListById()
  findPriceListById(@Param('id', new ParseUUIDPipe()) id: string): Promise<PriceListResponseDto> {
    this.logger.log(`GET /commerce-api/org/pricing/price-lists/${id}`);
    return this.service.findPriceListById(id);
  }

  // Returns a search sequence by ID
  @Get('search-sequences/:id')
  @RequirePermission(ORG_PRICING.searchSequences.view)
  @ApiFindPriceSearchSequenceById()
  findPriceSearchSequenceById(@Param('id', new ParseUUIDPipe()) id: string): Promise<PriceSearchSequenceResponseDto> {
    this.logger.log(`GET /commerce-api/org/pricing/search-sequences/${id}`);
    return this.service.findPriceSearchSequenceById(id);
  }

  // Returns a price element by ID
  @Get('elements/:id')
  @RequirePermission(ORG_PRICING.elements.view)
  @ApiFindPriceElementById()
  findPriceElementById(@Param('id', new ParseUUIDPipe()) id: string): Promise<PriceElementResponseDto> {
    this.logger.log(`GET /commerce-api/org/pricing/elements/${id}`);
    return this.service.findPriceElementById(id);
  }

  // Returns a pricing scheme by ID
  @Get('schemes/:id')
  @RequirePermission(ORG_PRICING.schemes.view)
  @ApiFindPricingSchemeById()
  findPricingSchemeById(@Param('id', new ParseUUIDPipe()) id: string): Promise<PricingSchemeResponseDto> {
    this.logger.log(`GET /commerce-api/org/pricing/schemes/${id}`);
    return this.service.findPricingSchemeById(id);
  }

  // Returns paginated price lists for the data table
  @Get('price-lists/table')
  @RequirePermission(ORG_PRICING.priceLists.view)
  @ApiFindPriceListsForTable()
  getPriceListsTable(@UserId() userId: string): Promise<PriceListTableResponseDto> {
    this.logger.log('GET /commerce-api/org/pricing/price-lists/table');
    return this.service.findPriceListsForTable(userId);
  }

  // Returns paginated search sequences for the data table
  @Get('search-sequences/table')
  @RequirePermission(ORG_PRICING.searchSequences.view)
  @ApiFindPriceSearchSequencesForTable()
  getPriceSearchSequencesTable(@UserId() userId: string): Promise<PriceSearchSequenceTableResponseDto> {
    this.logger.log('GET /commerce-api/org/pricing/search-sequences/table');
    return this.service.findPriceSearchSequencesForTable(userId);
  }

  // Returns paginated price elements for the data table
  @Get('elements/table')
  @RequirePermission(ORG_PRICING.elements.view)
  @ApiFindPriceElementsForTable()
  getPriceElementsTable(@UserId() userId: string): Promise<PriceElementTableResponseDto> {
    this.logger.log('GET /commerce-api/org/pricing/elements/table');
    return this.service.findPriceElementsForTable(userId);
  }

  // Returns paginated pricing schemes for the data table
  @Get('schemes/table')
  @RequirePermission(ORG_PRICING.schemes.view)
  @ApiFindPricingSchemesForTable()
  getPricingSchemesTable(@UserId() userId: string): Promise<PricingSchemeTableResponseDto> {
    this.logger.log('GET /commerce-api/org/pricing/schemes/table');
    return this.service.findPricingSchemesForTable(userId);
  }

  // Deletes a price list
  @Delete('price-lists/:id')
  @RequirePermission(ORG_PRICING.priceLists.delete)
  @ApiDeletePriceList()
  deletePriceList(@Param('id', new ParseUUIDPipe()) id: string): Promise<SuccessResponseDto> {
    this.logger.log(`DELETE /commerce-api/org/pricing/price-lists/${id}`);
    return this.service.deletePriceList(id);
  }

  // Deletes a search sequence
  @Delete('search-sequences/:id')
  @RequirePermission(ORG_PRICING.searchSequences.delete)
  @ApiDeletePriceSearchSequence()
  deletePriceSearchSequence(@Param('id', new ParseUUIDPipe()) id: string): Promise<SuccessResponseDto> {
    this.logger.log(`DELETE /commerce-api/org/pricing/search-sequences/${id}`);
    return this.service.deletePriceSearchSequence(id);
  }

  // Deletes a price element
  @Delete('elements/:id')
  @RequirePermission(ORG_PRICING.elements.delete)
  @ApiDeletePriceElement()
  deletePriceElement(@Param('id', new ParseUUIDPipe()) id: string): Promise<SuccessResponseDto> {
    this.logger.log(`DELETE /commerce-api/org/pricing/elements/${id}`);
    return this.service.deletePriceElement(id);
  }

  // Deletes a pricing scheme
  @Delete('schemes/:id')
  @RequirePermission(ORG_PRICING.schemes.delete)
  @ApiDeletePricingScheme()
  deletePricingScheme(@Param('id', new ParseUUIDPipe()) id: string): Promise<SuccessResponseDto> {
    this.logger.log(`DELETE /commerce-api/org/pricing/schemes/${id}`);
    return this.service.deletePricingScheme(id);
  }
}
