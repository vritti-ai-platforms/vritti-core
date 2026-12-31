import { type CreateOwnUomDto, NewUomKindValues } from '@commerce/uom/dto/request/create-uom.dto';
import { Logger } from '@nestjs/common';
import { Args, ID, Mutation, Query, Resolver } from '@nestjs/graphql';
import { AuthType, Require } from '@vritti/api-sdk/auth';
import { ORG_UOM } from '@vritti/commerce-permissions/uom';
import { SessionTypeValues } from '@/db/schema';
import { RequireFeature, RequirePermission } from '@/rbac/decorators';
import { MutationResult } from '../../site-api/inventory-items/graphql/mutation-result.type';
import { Uom } from './graphql/uom.type';
import { UomMeasure } from './graphql/uom-measure.type';
import { CreateUomMeasureInput, UomMeasureInput } from './graphql/uom-measure-mutation.input';
import { CreateUomInput, UpdateUomInput } from './graphql/uom-mutation.input';
import { UomGatewayService } from './services/uom-gateway.service';

// Reads the mobile form's one input as the kind of unit it describes: a measure's, or a packing unit
function newOwnUom({ measure, baseUnitId, uomQty, baseUomQty, ...fields }: CreateUomInput): CreateOwnUomDto {
  if (measure) return { ...fields, kind: NewUomKindValues.MEASURE, measure, uomQty, baseUomQty };
  if (!baseUnitId || !uomQty || !baseUomQty) return { ...fields, kind: NewUomKindValues.PACKING };
  return { ...fields, kind: NewUomKindValues.PACKING, size: { baseUnitId, uomQty, baseUomQty } };
}

// Units GraphQL for the mobile units screens: the measures and their units, adding and removing them.
@Resolver()
@Require(AuthType.Session, SessionTypeValues.MOBILE)
@RequireFeature(ORG_UOM.featureCode)
export class UomResolver {
  private readonly logger = new Logger(UomResolver.name);

  constructor(private readonly uomGatewayService: UomGatewayService) {}

  // Creates a unit of the organization's own
  @Mutation(() => Uom, { name: 'createUom' })
  @RequirePermission(ORG_UOM.add)
  async createUom(@Args('input') input: CreateUomInput): Promise<Uom> {
    this.logger.log('MUTATION createUom');
    const result = await this.uomGatewayService.create(newOwnUom(input));
    return result.data;
  }

  // Creates a measure of the organization's own, with its main unit
  @Mutation(() => UomMeasure, { name: 'createUomMeasure' })
  @RequirePermission(ORG_UOM.measures.add)
  async createUomMeasure(@Args('input') input: CreateUomMeasureInput): Promise<UomMeasure> {
    this.logger.log('MUTATION createUomMeasure');
    const result = await this.uomGatewayService.createMeasure(input);
    return result.data;
  }

  // Updates a unit and returns it so the client merges it by id
  @Mutation(() => Uom, { name: 'updateUom' })
  @RequirePermission(ORG_UOM.edit)
  async updateUom(@Args('id', { type: () => ID }) id: string, @Args('input') input: UpdateUomInput): Promise<Uom> {
    this.logger.log('MUTATION updateUom');
    await this.uomGatewayService.update(id, input);
    return this.uomGatewayService.findById(id);
  }

  // Renames a measure of the organization's own
  @Mutation(() => MutationResult, { name: 'updateUomMeasure' })
  @RequirePermission(ORG_UOM.measures.edit)
  updateUomMeasure(
    @Args('id', { type: () => ID }) id: string,
    @Args('input') input: UomMeasureInput,
  ): Promise<MutationResult> {
    this.logger.log('MUTATION updateUomMeasure');
    return this.uomGatewayService.updateMeasure(id, input);
  }

  // Adds a unit of the standard list
  @Mutation(() => MutationResult, { name: 'addStandardUom' })
  @RequirePermission(ORG_UOM.add)
  addStandardUom(@Args('unCode', { type: () => String }) unCode: string): Promise<MutationResult> {
    this.logger.log('MUTATION addStandardUom');
    return this.uomGatewayService.create({ kind: NewUomKindValues.STANDARD, unCode });
  }

  // Returns a unit by id
  @Query(() => Uom, { name: 'uom' })
  @RequirePermission(ORG_UOM.view)
  uom(@Args('id', { type: () => ID }) id: string): Promise<Uom> {
    this.logger.log('QUERY uom');
    return this.uomGatewayService.findById(id);
  }

  // Returns a measure's units, or the packing units
  @Query(() => [Uom], { name: 'uoms' })
  @RequirePermission(ORG_UOM.view)
  uoms(@Args('measure', { type: () => String, nullable: true }) measure?: string): Promise<Uom[]> {
    this.logger.log('QUERY uoms');
    return this.uomGatewayService.list(measure ?? undefined);
  }

  // Returns the standard list's measures and the organization's own
  @Query(() => [UomMeasure], { name: 'uomMeasures' })
  @RequirePermission(ORG_UOM.measures.view)
  uomMeasures(): Promise<UomMeasure[]> {
    this.logger.log('QUERY uomMeasures');
    return this.uomGatewayService.listMeasures();
  }

  // Deletes a unit of the organization's own
  @Mutation(() => MutationResult, { name: 'deleteUom' })
  @RequirePermission(ORG_UOM.delete)
  deleteUom(@Args('id', { type: () => ID }) id: string): Promise<MutationResult> {
    this.logger.log('MUTATION deleteUom');
    return this.uomGatewayService.delete(id);
  }

  // Deletes a measure of the organization's own
  @Mutation(() => MutationResult, { name: 'deleteUomMeasure' })
  @RequirePermission(ORG_UOM.measures.delete)
  deleteUomMeasure(@Args('id', { type: () => ID }) id: string): Promise<MutationResult> {
    this.logger.log('MUTATION deleteUomMeasure');
    return this.uomGatewayService.deleteMeasure(id);
  }
}
