import { Logger } from '@nestjs/common';
import { Args, ID, Mutation, Query, Resolver } from '@nestjs/graphql';
import { AuthType, Require } from '@vritti/api-sdk/auth';
import { SessionTypeValues } from '@/db/schema';
import { MutationResult } from '../../site-api/inventory-items/graphql/mutation-result.type';
import { Uom } from './graphql/uom.type';
import { UomMeasure } from './graphql/uom-measure.type';
import { UomMeasureInput } from './graphql/uom-measure-mutation.input';
import { CreateUomInput, UpdateUomInput } from './graphql/uom-mutation.input';
import { UomGatewayService } from './services/uom-gateway.service';

// Units GraphQL for the mobile units screens: the measures and their units, turning standard units on and off, and the
// organization's own.
@Resolver()
export class UomResolver {
  private readonly logger = new Logger(UomResolver.name);

  constructor(private readonly uomGatewayService: UomGatewayService) {}

  // Creates a unit of the organization's own
  @Require(AuthType.Session, SessionTypeValues.MOBILE)
  @Mutation(() => Uom, { name: 'createUom' })
  async createUom(@Args('input') input: CreateUomInput): Promise<Uom> {
    this.logger.log('MUTATION createUom');
    const result = await this.uomGatewayService.create(input);
    return result.data;
  }

  // Creates a measure of the organization's own
  @Require(AuthType.Session, SessionTypeValues.MOBILE)
  @Mutation(() => UomMeasure, { name: 'createUomMeasure' })
  async createUomMeasure(@Args('input') input: UomMeasureInput): Promise<UomMeasure> {
    this.logger.log('MUTATION createUomMeasure');
    const result = await this.uomGatewayService.createMeasure(input);
    return result.data;
  }

  // Updates a unit and returns it so the client merges it by id
  @Require(AuthType.Session, SessionTypeValues.MOBILE)
  @Mutation(() => Uom, { name: 'updateUom' })
  async updateUom(@Args('id', { type: () => ID }) id: string, @Args('input') input: UpdateUomInput): Promise<Uom> {
    this.logger.log('MUTATION updateUom');
    await this.uomGatewayService.update(id, input);
    return this.uomGatewayService.findById(id);
  }

  // Renames a measure of the organization's own
  @Require(AuthType.Session, SessionTypeValues.MOBILE)
  @Mutation(() => MutationResult, { name: 'updateUomMeasure' })
  updateUomMeasure(
    @Args('id', { type: () => ID }) id: string,
    @Args('input') input: UomMeasureInput,
  ): Promise<MutationResult> {
    this.logger.log('MUTATION updateUomMeasure');
    return this.uomGatewayService.updateMeasure(id, input);
  }

  // Turns a unit of the standard list on
  @Require(AuthType.Session, SessionTypeValues.MOBILE)
  @Mutation(() => MutationResult, { name: 'turnOnUom' })
  turnOnUom(@Args('unCode', { type: () => String }) unCode: string): Promise<MutationResult> {
    this.logger.log('MUTATION turnOnUom');
    return this.uomGatewayService.turnOn(unCode);
  }

  // Turns a unit of the standard list off
  @Require(AuthType.Session, SessionTypeValues.MOBILE)
  @Mutation(() => MutationResult, { name: 'turnOffUom' })
  turnOffUom(@Args('unCode', { type: () => String }) unCode: string): Promise<MutationResult> {
    this.logger.log('MUTATION turnOffUom');
    return this.uomGatewayService.turnOff(unCode);
  }

  // Returns a unit by id
  @Require(AuthType.Session, SessionTypeValues.MOBILE)
  @Query(() => Uom, { name: 'uom' })
  uom(@Args('id', { type: () => ID }) id: string): Promise<Uom> {
    this.logger.log('QUERY uom');
    return this.uomGatewayService.findById(id);
  }

  // Returns a measure's units, or the packing units
  @Require(AuthType.Session, SessionTypeValues.MOBILE)
  @Query(() => [Uom], { name: 'uoms' })
  uoms(@Args('measure', { type: () => String, nullable: true }) measure?: string): Promise<Uom[]> {
    this.logger.log('QUERY uoms');
    return this.uomGatewayService.list(measure ?? undefined);
  }

  // Returns the standard list's measures and the organization's own
  @Require(AuthType.Session, SessionTypeValues.MOBILE)
  @Query(() => [UomMeasure], { name: 'uomMeasures' })
  uomMeasures(): Promise<UomMeasure[]> {
    this.logger.log('QUERY uomMeasures');
    return this.uomGatewayService.listMeasures();
  }

  // Deletes a unit of the organization's own
  @Require(AuthType.Session, SessionTypeValues.MOBILE)
  @Mutation(() => MutationResult, { name: 'deleteUom' })
  deleteUom(@Args('id', { type: () => ID }) id: string): Promise<MutationResult> {
    this.logger.log('MUTATION deleteUom');
    return this.uomGatewayService.delete(id);
  }

  // Deletes a measure of the organization's own
  @Require(AuthType.Session, SessionTypeValues.MOBILE)
  @Mutation(() => MutationResult, { name: 'deleteUomMeasure' })
  deleteUomMeasure(@Args('id', { type: () => ID }) id: string): Promise<MutationResult> {
    this.logger.log('MUTATION deleteUomMeasure');
    return this.uomGatewayService.deleteMeasure(id);
  }
}
