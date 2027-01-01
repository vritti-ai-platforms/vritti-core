import { Logger } from '@nestjs/common';
import { Args, ID, Mutation, Query, Resolver } from '@nestjs/graphql';
import { AuthType, Require } from '@vritti/api-sdk/auth';
import { SessionTypeValues } from '@/db/schema';
import { InventoryItemUomConversion } from './graphql/inventory-item-uom-conversion.type';
import {
  CreateInventoryItemUomConversionInput,
  UpdateInventoryItemUomConversionInput,
} from './graphql/inventory-item-uom-conversion-mutation.input';
import { MutationResult } from './graphql/mutation-result.type';
import { SiteInventoryItemsGatewayService } from './services/inventory-items-gateway.service';

// Per-inventory-item UOM conversion overrides for the mobile detail tab.
@Resolver()
export class InventoryItemUomConversionsResolver {
  private readonly logger = new Logger(InventoryItemUomConversionsResolver.name);

  constructor(private readonly inventoryItemsGatewayService: SiteInventoryItemsGatewayService) {}

  @Require(AuthType.Session, SessionTypeValues.MOBILE)
  @Query(() => [InventoryItemUomConversion], { name: 'inventoryItemUomConversions' })
  async inventoryItemUomConversions(
    @Args('inventoryItemId', { type: () => ID }) inventoryItemId: string,
  ): Promise<InventoryItemUomConversion[]> {
    this.logger.log('QUERY inventoryItemUomConversions');
    return this.inventoryItemsGatewayService.findUomConversions(inventoryItemId);
  }

  // Returns the created entity so the client inserts it into the cached list (no refetch).
  @Require(AuthType.Session, SessionTypeValues.MOBILE)
  @Mutation(() => InventoryItemUomConversion, { name: 'createInventoryItemUomConversion' })
  async createInventoryItemUomConversion(
    @Args('inventoryItemId', { type: () => ID }) inventoryItemId: string,
    @Args('input') input: CreateInventoryItemUomConversionInput,
  ): Promise<InventoryItemUomConversion> {
    this.logger.log('MUTATION createInventoryItemUomConversion');
    const result = await this.inventoryItemsGatewayService.createUomConversion(inventoryItemId, input);
    return result.data;
  }

  // Changes the size of a unit on the item
  @Require(AuthType.Session, SessionTypeValues.MOBILE)
  @Mutation(() => InventoryItemUomConversion, { name: 'updateInventoryItemUomConversion' })
  async updateInventoryItemUomConversion(
    @Args('id', { type: () => ID }) id: string,
    @Args('input') input: UpdateInventoryItemUomConversionInput,
  ): Promise<InventoryItemUomConversion> {
    this.logger.log('MUTATION updateInventoryItemUomConversion');
    const { data } = await this.inventoryItemsGatewayService.updateUomConversion(id, input);
    return data;
  }

  // Deletes a conversion; the client evicts it from the cache by the id it already holds.
  @Require(AuthType.Session, SessionTypeValues.MOBILE)
  @Mutation(() => MutationResult, { name: 'deleteInventoryItemUomConversion' })
  async deleteInventoryItemUomConversion(@Args('id', { type: () => ID }) id: string): Promise<MutationResult> {
    this.logger.log('MUTATION deleteInventoryItemUomConversion');
    return this.inventoryItemsGatewayService.deleteUomConversion(id);
  }
}
