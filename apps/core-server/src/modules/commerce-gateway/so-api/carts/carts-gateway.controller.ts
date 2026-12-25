import { AddCartLineDto, OpenCartDto, UpdateCartLineDto } from '@commerce/carts/dto/request/cart.dto';
import type { CartCountsResponseDto } from '@commerce/carts/dto/response/cart-counts-response.dto';
import type {
  CartLinesResponseDto,
  CartLineTableResponseDto,
} from '@commerce/carts/dto/response/cart-line-response.dto';
import type { CartCreateResponseDto, CartResponseDto } from '@commerce/carts/dto/response/cart-response.dto';
import type { CartTableResponseDto } from '@commerce/carts/dto/response/cart-table-response.dto';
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
import { SO_CARTS } from '@vritti/commerce-permissions/carts';
import { SessionTypeValues } from '@/db/schema';
import { RequireFeature, RequirePermission } from '@/rbac/decorators';
import { OrgId, SalesOrgId } from '@/security/decorators';
import {
  ApiAddCartLine,
  ApiDeleteCart,
  ApiFindCartById,
  ApiFindCartCounts,
  ApiFindCartLines,
  ApiGetCartLinesTable,
  ApiGetCartsTable,
  ApiOpenCart,
  ApiRemoveCartLine,
  ApiUpdateCartLine,
} from './docs/carts-gateway.docs';
import { SoCartsGatewayService } from './services/carts-gateway.service';

@ApiTags('Commerce - Sales Org Carts')
@ApiBearerAuth()
@Require(AuthType.Session, SessionTypeValues.WEB)
@RequireFeature(SO_CARTS.featureCode)
@Controller('so/carts')
export class SoCartsGatewayController {
  private readonly logger = new Logger(SoCartsGatewayController.name);

  constructor(private readonly service: SoCartsGatewayService) {}

  @Post()
  @RequirePermission(SO_CARTS.add)
  @ApiOpenCart()
  create(
    @SalesOrgId() salesOrganizationId: string,
    @Body() dto: OpenCartDto,
  ): Promise<CreateResponseDto<CartCreateResponseDto>> {
    this.logger.log('POST /commerce-api/so/carts');
    return this.service.create(salesOrganizationId, dto);
  }

  @Post(':id/items')
  @RequirePermission(SO_CARTS.add)
  @HttpCode(HttpStatus.OK)
  @ApiAddCartLine()
  addItem(
    @OrgId() orgId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: AddCartLineDto,
  ): Promise<CartLinesResponseDto> {
    this.logger.log(`POST /commerce-api/so/carts/${id}/items`);
    return this.service.addItem(orgId, id, dto);
  }

  @Patch(':id/items/:offeringVariantId')
  @RequirePermission(SO_CARTS.edit)
  @ApiUpdateCartLine()
  updateItem(
    @OrgId() orgId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('offeringVariantId', new ParseUUIDPipe()) offeringVariantId: string,
    @Body() dto: UpdateCartLineDto,
  ): Promise<CartLinesResponseDto> {
    this.logger.log(`PATCH /commerce-api/so/carts/${id}/items/${offeringVariantId}`);
    return this.service.updateItem(orgId, id, offeringVariantId, dto.quantity);
  }

  @Get(':id')
  @RequirePermission(SO_CARTS.view)
  @ApiFindCartById()
  findById(
    @OrgId() orgId: string,
    @SalesOrgId() salesOrganizationId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<CartResponseDto> {
    this.logger.log(`GET /commerce-api/so/carts/${id}`);
    return this.service.findById(orgId, salesOrganizationId, id);
  }

  @Get('table')
  @RequirePermission(SO_CARTS.view)
  @ApiGetCartsTable()
  findForTable(
    @OrgId() orgId: string,
    @SalesOrgId() salesOrganizationId: string,
    @UserId() userId: string,
  ): Promise<CartTableResponseDto> {
    this.logger.log('GET /commerce-api/so/carts/table');
    return this.service.findForTable(orgId, salesOrganizationId, userId);
  }

  @Get(':id/items/table')
  @RequirePermission(SO_CARTS.view)
  @ApiGetCartLinesTable()
  findItemsForTable(
    @OrgId() orgId: string,
    @UserId() userId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<CartLineTableResponseDto> {
    this.logger.log(`GET /commerce-api/so/carts/${id}/items/table`);
    return this.service.findItemsForTable(orgId, userId, id);
  }

  @Get(':id/counts')
  @RequirePermission(SO_CARTS.view)
  @ApiFindCartCounts()
  findCounts(@Param('id', new ParseUUIDPipe()) id: string): Promise<CartCountsResponseDto> {
    this.logger.log(`GET /commerce-api/so/carts/${id}/counts`);
    return this.service.findCounts(id);
  }

  @Get(':id/items')
  @RequirePermission(SO_CARTS.view)
  @ApiFindCartLines()
  findItems(@OrgId() orgId: string, @Param('id', new ParseUUIDPipe()) id: string): Promise<CartLinesResponseDto> {
    this.logger.log(`GET /commerce-api/so/carts/${id}/items`);
    return this.service.findItems(orgId, id);
  }

  @Delete(':id')
  @RequirePermission(SO_CARTS.delete)
  @ApiDeleteCart()
  delete(@Param('id', new ParseUUIDPipe()) id: string): Promise<SuccessResponseDto> {
    this.logger.log(`DELETE /commerce-api/so/carts/${id}`);
    return this.service.delete(id);
  }

  @Delete(':id/items/:offeringVariantId')
  @RequirePermission(SO_CARTS.delete)
  @ApiRemoveCartLine()
  removeItem(
    @OrgId() orgId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('offeringVariantId', new ParseUUIDPipe()) offeringVariantId: string,
  ): Promise<CartLinesResponseDto> {
    this.logger.log(`DELETE /commerce-api/so/carts/${id}/items/${offeringVariantId}`);
    return this.service.removeItem(orgId, id, offeringVariantId);
  }
}
