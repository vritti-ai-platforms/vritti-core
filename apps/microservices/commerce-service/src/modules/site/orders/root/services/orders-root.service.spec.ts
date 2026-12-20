import 'reflect-metadata';
import type { OrdersDomainService } from '@domain/orders/services/orders.service';
import type { PartiesDomainService } from '@domain/parties/services/parties.service';
import type { PartyAddressesDomainService } from '@domain/party-addresses/services/party-addresses.service';
import type { PartyCommunicationsDomainService } from '@domain/party-communications/services/party-communications.service';
import type { Address } from '@vritti/api-sdk/address';
import type { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import {
  OrderTypeValues,
  type Party,
  type PartyAddress,
  type PartyCommunication,
  PartyCommunicationChannelValues,
  PartyTypeValues,
} from '@/db/schema';
import type { OrderOutboundDeliveriesService } from '../../outbound-deliveries/services/order-outbound-deliveries.service';
import type { CreateOrderDto } from '../dto/request/create-order.dto';
import { OrdersRootService } from './orders-root.service';

const PARTY_ID = 'party-1';

function person(overrides: Partial<Party> = {}): Party {
  return { id: PARTY_ID, partyType: PartyTypeValues.PERSON, displayName: 'Asha Rao', ...overrides } as Party;
}

function phone(overrides: Partial<PartyCommunication> = {}): PartyCommunication {
  return {
    id: 'phone-1',
    partyId: PARTY_ID,
    channel: PartyCommunicationChannelValues.PHONE,
    value: '+919812345678',
    isActive: true,
    ...overrides,
  } as PartyCommunication;
}

const HOME: Address = {
  countryCode: 'IN',
  line1: '12 MG Road',
  line2: 'Near the lake',
  city: 'Hyderabad',
  region: 'Telangana',
  postalCode: '500081',
};

function address(overrides: Partial<PartyAddress> = {}): PartyAddress {
  return { id: 'address-1', partyId: PARTY_ID, address: HOME, isActive: true, ...overrides } as PartyAddress;
}

function delivery(overrides: Partial<CreateOrderDto> = {}): CreateOrderDto {
  return {
    type: OrderTypeValues.DELIVERY,
    partyId: PARTY_ID,
    partyCommunicationId: 'phone-1',
    partyAddressId: 'address-1',
    ...overrides,
  };
}

function pickup(overrides: Partial<CreateOrderDto> = {}): CreateOrderDto {
  return { type: OrderTypeValues.TAKEAWAY, partyId: PARTY_ID, partyCommunicationId: 'phone-1', ...overrides };
}

function setup(found: { party?: Party; communication?: PartyCommunication; address?: PartyAddress } = {}) {
  const ordersService = {
    create: jest.fn().mockResolvedValue({ success: true, message: '', data: { id: 'order-1', orderNumber: 'ORD-1' } }),
  };
  const partiesService = { findById: jest.fn().mockResolvedValue('party' in found ? found.party : person()) };
  const communicationsService = {
    findById: jest.fn().mockResolvedValue('communication' in found ? found.communication : phone()),
  };
  const addressesService = { findById: jest.fn().mockResolvedValue('address' in found ? found.address : address()) };
  const database = { runInTransaction: jest.fn((work: () => Promise<unknown>) => work()) };
  const orderOutboundDeliveriesService = {};
  const service = new OrdersRootService(
    database as unknown as PrimaryDatabaseService,
    ordersService as unknown as OrdersDomainService,
    orderOutboundDeliveriesService as unknown as OrderOutboundDeliveriesService,
    partiesService as unknown as PartiesDomainService,
    communicationsService as unknown as PartyCommunicationsDomainService,
    addressesService as unknown as PartyAddressesDomainService,
  );
  return { service, ordersService, addressesService };
}

function fieldOf(error: unknown): string | undefined {
  const response = (error as { getResponse?: () => { errors?: { field: string }[] } }).getResponse?.();
  return response?.errors?.[0]?.field;
}

async function refusal(promise: Promise<unknown>): Promise<unknown> {
  return promise.then(
    () => {
      throw new Error('Expected the order to be refused');
    },
    (error: unknown) => error,
  );
}

describe('OrdersRootService create', () => {
  it("keeps the customer's name, the phone picked and the address picked on a delivery order", async () => {
    const { service, ordersService } = setup();
    await service.create(delivery({ notes: 'Call first' }), 'INR');
    expect(ordersService.create).toHaveBeenCalledWith(
      {
        type: OrderTypeValues.DELIVERY,
        partyId: PARTY_ID,
        customerName: 'Asha Rao',
        customerPhone: '+919812345678',
        notes: 'Call first',
        shipmentAddress: HOME,
      },
      'INR',
    );
  });

  it('opens a pickup order with no address', async () => {
    const { service, ordersService, addressesService } = setup();
    await service.create(pickup(), 'INR');
    expect(addressesService.findById).not.toHaveBeenCalled();
    expect(ordersService.create).toHaveBeenCalledWith(
      expect.not.objectContaining({ shipmentAddress: expect.anything() }),
      'INR',
    );
  });

  it('refuses a customer that is gone or is a company', async () => {
    const gone = setup({ party: undefined });
    expect(fieldOf(await refusal(gone.service.create(pickup(), 'INR')))).toBe('partyId');
    const company = setup({ party: person({ partyType: PartyTypeValues.COMPANY }) });
    expect(fieldOf(await refusal(company.service.create(pickup(), 'INR')))).toBe('partyId');
    expect(company.ordersService.create).not.toHaveBeenCalled();
  });

  it("refuses another party's phone", async () => {
    const { service, ordersService } = setup({ communication: phone({ partyId: 'party-2' }) });
    const error = await refusal(service.create(pickup(), 'INR'));
    expect(error).toMatchObject({ status: 404 });
    expect(fieldOf(error)).toBe('partyCommunicationId');
    expect(ordersService.create).not.toHaveBeenCalled();
  });

  it('refuses an email or a phone switched off', async () => {
    const email = setup({ communication: phone({ channel: PartyCommunicationChannelValues.EMAIL }) });
    expect(fieldOf(await refusal(email.service.create(pickup(), 'INR')))).toBe('partyCommunicationId');
    const inactive = setup({ communication: phone({ isActive: false }) });
    expect(fieldOf(await refusal(inactive.service.create(pickup(), 'INR')))).toBe('partyCommunicationId');
  });

  it("refuses another party's address", async () => {
    const { service, ordersService } = setup({ address: address({ partyId: 'party-2' }) });
    const error = await refusal(service.create(delivery(), 'INR'));
    expect(error).toMatchObject({ status: 404 });
    expect(fieldOf(error)).toBe('partyAddressId');
    expect(ordersService.create).not.toHaveBeenCalled();
  });

  it('refuses an address switched off', async () => {
    const { service } = setup({ address: address({ isActive: false }) });
    expect(fieldOf(await refusal(service.create(delivery(), 'INR')))).toBe('partyAddressId');
  });

  it('refuses an address on a pickup order', async () => {
    const { service, ordersService } = setup();
    const error = await refusal(service.create(pickup({ partyAddressId: 'address-1' }), 'INR'));
    expect(error).toMatchObject({ status: 400 });
    expect(fieldOf(error)).toBe('partyAddressId');
    expect(ordersService.create).not.toHaveBeenCalled();
  });

  it('refuses a delivery order with no address', async () => {
    const { service, ordersService } = setup();
    const error = await refusal(service.create(delivery({ partyAddressId: undefined }), 'INR'));
    expect(error).toMatchObject({ status: 400 });
    expect(fieldOf(error)).toBe('partyAddressId');
    expect(ordersService.create).not.toHaveBeenCalled();
  });

  it('refuses a delivery to an address with no postal code', async () => {
    for (const postalCode of [undefined, '']) {
      const { service, ordersService } = setup({ address: address({ address: { ...HOME, postalCode } }) });
      const error = await refusal(service.create(delivery(), 'INR'));
      expect(error).toMatchObject({ status: 400 });
      expect(fieldOf(error)).toBe('partyAddressId');
      expect(ordersService.create).not.toHaveBeenCalled();
    }
  });

  it('takes a postal code in any country format', async () => {
    const { service, ordersService } = setup({
      address: address({
        address: { countryCode: 'GB', line1: '10 Downing St', city: 'London', postalCode: 'SW1A 2AA' },
      }),
    });
    await service.create(delivery(), 'INR');
    expect(ordersService.create).toHaveBeenCalled();
  });
});
