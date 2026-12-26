import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { BadRequestException } from '@vritti/api-sdk/exceptions';
import {
  PriceCalculationValues,
  PriceElementKindValues,
  PriceScaleBasisValues,
  PricingSchemeStepKindValues,
} from '@/db/schema';
import type { PricingSchemeStepInputDto } from '../dto/request/pricing-scheme-step-input.dto';
import type { PricingSchemesDomainRepository } from '../repositories/pricing-schemes.repository';
import { PricingSchemesDomainService } from './pricing-schemes.service';

const MRP = '01900000-0000-7000-8000-000000000001';
const TRADE = '01900000-0000-7000-8000-000000000002';
const FREIGHT = '01900000-0000-7000-8000-000000000003';
const FESTIVAL = '01900000-0000-7000-8000-000000000004';

const ELEMENTS = [
  {
    id: MRP,
    name: 'MRP',
    kind: PriceElementKindValues.PRICE,
    calculation: PriceCalculationValues.AMOUNT_PER_UNIT,
    scaleBasis: PriceScaleBasisValues.NONE,
    isActive: true,
  },
  {
    id: TRADE,
    name: 'Trade discount',
    kind: PriceElementKindValues.DISCOUNT,
    calculation: PriceCalculationValues.PERCENT,
    scaleBasis: PriceScaleBasisValues.NONE,
    isActive: true,
  },
  {
    id: FESTIVAL,
    name: 'Festival discount',
    kind: PriceElementKindValues.DISCOUNT,
    calculation: PriceCalculationValues.PERCENT,
    scaleBasis: PriceScaleBasisValues.NONE,
    isActive: true,
  },
  {
    id: FREIGHT,
    name: 'Freight',
    kind: PriceElementKindValues.SURCHARGE,
    calculation: PriceCalculationValues.AMOUNT_PER_UNIT,
    scaleBasis: PriceScaleBasisValues.NONE,
    isActive: false,
  },
];

function setup() {
  const replaceSteps = jest.fn();
  const repository = {
    findConflicts: jest.fn().mockResolvedValue({ nameTaken: false, codeTaken: false }),
    findElements: jest.fn((ids: string[]) => Promise.resolve(ELEMENTS.filter((element) => ids.includes(element.id)))),
    transaction: jest.fn((fn: () => Promise<unknown>) => fn()),
    create: jest.fn().mockResolvedValue({ id: 'scheme-1', code: 'retail', name: 'Retail pricing' }),
    replaceSteps,
    replaceExclusions: jest.fn(),
    countExclusionGroups: jest.fn().mockResolvedValue(0),
  } as unknown as PricingSchemesDomainRepository;
  jest.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
  return { service: new PricingSchemesDomainService(repository), replaceSteps };
}

const NO_FLAGS = { isManual: false, isRequired: false, isStatistical: false };

const element = (
  stepNumber: number,
  priceElementId: string,
  fromStepNumber?: number,
  toStepNumber?: number,
): PricingSchemeStepInputDto => ({
  stepNumber,
  kind: PricingSchemeStepKindValues.ELEMENT,
  priceElementId,
  fromStepNumber,
  toStepNumber,
  ...NO_FLAGS,
});

const subtotalStep = (
  stepNumber: number,
  label: string,
  range: { fromStepNumber?: number; toStepNumber?: number } = {},
): PricingSchemeStepInputDto => ({
  stepNumber,
  kind: PricingSchemeStepKindValues.SUBTOTAL,
  label,
  ...range,
  ...NO_FLAGS,
});

const create = (service: PricingSchemesDomainService, steps: PricingSchemeStepInputDto[]) =>
  service.create({ code: 'retail', name: 'Retail pricing', steps, exclusions: [] });

describe('PricingSchemesDomainService steps', () => {
  it('stores a price, a percent of it and a subtotal', async () => {
    const { service, replaceSteps } = setup();
    await create(service, [element(10, MRP), element(20, TRADE, 10), subtotalStep(30, 'Net price')]);
    expect(replaceSteps).toHaveBeenCalledWith('scheme-1', [
      { stepNumber: 10, kind: 'ELEMENT', priceElementId: MRP, fromStepNumber: undefined, ...NO_FLAGS },
      { stepNumber: 20, kind: 'ELEMENT', priceElementId: TRADE, fromStepNumber: 10, ...NO_FLAGS },
      { stepNumber: 30, kind: 'SUBTOTAL', label: 'Net price', ...NO_FLAGS },
    ]);
  });

  it('refuses a percent that names no step', async () => {
    const { service } = setup();
    await expect(create(service, [element(10, MRP), element(20, TRADE)])).rejects.toBeInstanceOf(BadRequestException);
  });

  it('refuses a percent of a later step', async () => {
    const { service } = setup();
    await expect(create(service, [element(10, TRADE, 20), element(20, MRP)])).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it('refuses an amount taken from another step', async () => {
    const { service } = setup();
    await expect(create(service, [element(10, MRP), element(20, MRP, 10)])).rejects.toBeInstanceOf(BadRequestException);
  });

  it('refuses a repeated step number', async () => {
    const { service } = setup();
    await expect(create(service, [element(10, MRP), element(10, TRADE, 10)])).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it('refuses an inactive price element', async () => {
    const { service } = setup();
    await expect(create(service, [element(10, MRP), element(20, FREIGHT)])).rejects.toBeInstanceOf(BadRequestException);
  });

  it('refuses a scheme with no price step', async () => {
    const { service } = setup();
    await expect(create(service, [subtotalStep(10, 'Net price')])).rejects.toBeInstanceOf(BadRequestException);
  });

  it('refuses a price element on two steps', async () => {
    const { service } = setup();
    await expect(
      create(service, [element(10, MRP), element(20, TRADE, 10), element(30, TRADE, 10)]),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('stores a percent of a single discount step', async () => {
    const { service, replaceSteps } = setup();
    await create(service, [element(10, MRP), element(20, TRADE, 10), element(30, FESTIVAL, 20)]);
    expect(replaceSteps).toHaveBeenCalledTimes(1);
  });

  it('stores a percent of a range of steps and a subtotal of a range', async () => {
    const { service, replaceSteps } = setup();
    await create(service, [
      element(10, MRP),
      element(20, TRADE, 10),
      element(30, FESTIVAL, 10, 20),
      subtotalStep(40, 'Discounts', { fromStepNumber: 20, toStepNumber: 30 }),
    ]);
    expect(replaceSteps).toHaveBeenCalledWith(
      'scheme-1',
      expect.arrayContaining([
        expect.objectContaining({ stepNumber: 30, fromStepNumber: 10, toStepNumber: 20 }),
        expect.objectContaining({ stepNumber: 40, label: 'Discounts', fromStepNumber: 20, toStepNumber: 30 }),
      ]),
    );
  });

  it('refuses a range that ends before it starts or names a last step alone', async () => {
    const { service } = setup();
    await expect(
      create(service, [element(10, MRP), element(20, TRADE, 10), element(30, FESTIVAL, 20, 10)]),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      create(service, [element(10, MRP), subtotalStep(20, 'Net price', { toStepNumber: 10 })]),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('stores a percent of a subtotal', async () => {
    const { service, replaceSteps } = setup();
    await create(service, [
      element(10, MRP),
      element(20, TRADE, 10),
      subtotalStep(30, 'After trade discount'),
      element(40, FESTIVAL, 30),
    ]);
    expect(replaceSteps).toHaveBeenCalledTimes(1);
  });

  it('stores the flags of a step and refuses them on a subtotal', async () => {
    const { service, replaceSteps } = setup();
    await create(service, [element(10, MRP), { ...element(20, TRADE, 10), isRequired: true, isStatistical: true }]);
    expect(replaceSteps).toHaveBeenCalledWith(
      'scheme-1',
      expect.arrayContaining([expect.objectContaining({ stepNumber: 20, isRequired: true, isStatistical: true })]),
    );
    await expect(
      create(service, [element(10, MRP), { ...subtotalStep(20, 'Net price'), isStatistical: true }]),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('refuses a scheme whose only price is for information or waits to be typed in', async () => {
    const { service } = setup();
    await expect(create(service, [{ ...element(10, MRP), isStatistical: true }])).rejects.toBeInstanceOf(
      BadRequestException,
    );
    await expect(create(service, [{ ...element(10, MRP), isManual: true }])).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });
});
