import { AddPackagingTypeItemDto } from '@commerce/packaging-types/dto/request/add-packaging-type-item.dto';
import { CreatePackagingTypeDto } from '@commerce/packaging-types/dto/request/create-packaging-type.dto';
import { UpdatePackagingTypeDto } from '@commerce/packaging-types/dto/request/update-packaging-type.dto';
import { UpdatePackagingTypeItemDto } from '@commerce/packaging-types/dto/request/update-packaging-type-item.dto';
import type { CreatedPackagingTypeItemResponseDto } from '@commerce/packaging-types/dto/response/created-packaging-type-item-response.dto';
import type { CreatedPackagingTypeResponseDto } from '@commerce/packaging-types/dto/response/created-packaging-type-response.dto';
import type { PackagingTypeResponseDto } from '@commerce/packaging-types/dto/response/packaging-type-response.dto';
import type { PackagingTypeTableResponseDto } from '@commerce/packaging-types/dto/response/packaging-type-table-response.dto';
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
import { ORG_PACKAGING_TYPES } from '@vritti/commerce-permissions/packaging-types';
import { SessionTypeValues } from '@/db/schema';
import { RequireFeature, RequirePermission } from '@/rbac/decorators';
import {
  ApiAddPackagingTypeItem,
  ApiCreatePackagingType,
  ApiDeletePackagingType,
  ApiFindForTablePackagingTypes,
  ApiFindPackagingTypeById,
  ApiRemovePackagingTypeItem,
  ApiUpdatePackagingType,
  ApiUpdatePackagingTypeItem,
} from './docs/packaging-types-gateway.docs';
import { PackagingTypesGatewayService } from './services/packaging-types-gateway.service';

@ApiTags('Commerce - Packaging Types')
@ApiBearerAuth()
@Require(AuthType.Session, SessionTypeValues.WEB)
@RequireFeature(ORG_PACKAGING_TYPES.featureCode)
@Controller('org/packaging-types')
export class PackagingTypesGatewayController {
  private readonly logger = new Logger(PackagingTypesGatewayController.name);

  constructor(private readonly service: PackagingTypesGatewayService) {}

  // Creates a new packaging type
  @Post()
  @HttpCode(HttpStatus.CREATED)
  @RequirePermission(ORG_PACKAGING_TYPES.add)
  @ApiCreatePackagingType()
  create(@Body() dto: CreatePackagingTypeDto): Promise<CreateResponseDto<CreatedPackagingTypeResponseDto>> {
    this.logger.log('POST /commerce-api/org/packaging-types');
    return this.service.create(dto);
  }

  // Adds a Packaging inventory item to a packaging type
  @Post(':id/items')
  @HttpCode(HttpStatus.CREATED)
  @RequirePermission(ORG_PACKAGING_TYPES.edit)
  @ApiAddPackagingTypeItem()
  addItem(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: AddPackagingTypeItemDto,
  ): Promise<CreateResponseDto<CreatedPackagingTypeItemResponseDto>> {
    this.logger.log(`POST /commerce-api/org/packaging-types/${id}/items`);
    return this.service.addItem(id, dto);
  }

  // Updates a packaging type by ID
  @Patch(':id')
  @RequirePermission(ORG_PACKAGING_TYPES.edit)
  @ApiUpdatePackagingType()
  update(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdatePackagingTypeDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/org/packaging-types/${id}`);
    return this.service.update(id, dto);
  }

  // Changes how much of an item one package uses
  @Patch(':id/items/:itemId')
  @RequirePermission(ORG_PACKAGING_TYPES.edit)
  @ApiUpdatePackagingTypeItem()
  updateItem(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('itemId', new ParseUUIDPipe()) itemId: string,
    @Body() dto: UpdatePackagingTypeItemDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/org/packaging-types/${id}/items/${itemId}`);
    return this.service.updateItem(id, itemId, dto);
  }

  // Returns a packaging type by ID, with its items
  @Get(':id')
  @RequirePermission(ORG_PACKAGING_TYPES.view)
  @ApiFindPackagingTypeById()
  findById(@Param('id', new ParseUUIDPipe()) id: string): Promise<PackagingTypeResponseDto> {
    this.logger.log(`GET /commerce-api/org/packaging-types/${id}`);
    return this.service.findById(id);
  }

  // Returns paginated packaging types for the data table
  @Get('table')
  @RequirePermission(ORG_PACKAGING_TYPES.view)
  @ApiFindForTablePackagingTypes()
  findForTable(@UserId() userId: string): Promise<PackagingTypeTableResponseDto> {
    this.logger.log('GET /commerce-api/org/packaging-types/table');
    return this.service.findForTable(userId);
  }

  // Deletes a packaging type by ID
  @Delete(':id')
  @RequirePermission(ORG_PACKAGING_TYPES.delete)
  @ApiDeletePackagingType()
  delete(@Param('id', new ParseUUIDPipe()) id: string): Promise<SuccessResponseDto> {
    this.logger.log(`DELETE /commerce-api/org/packaging-types/${id}`);
    return this.service.delete(id);
  }

  // Removes an item from a packaging type
  @Delete(':id/items/:itemId')
  @RequirePermission(ORG_PACKAGING_TYPES.edit)
  @ApiRemovePackagingTypeItem()
  removeItem(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('itemId', new ParseUUIDPipe()) itemId: string,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`DELETE /commerce-api/org/packaging-types/${id}/items/${itemId}`);
    return this.service.removeItem(id, itemId);
  }
}
