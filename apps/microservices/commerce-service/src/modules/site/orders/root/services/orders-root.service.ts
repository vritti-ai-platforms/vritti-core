import type { DeliveryAddressInput } from '@domain/orders/dto/request/create-order.dto';
import { OrdersDomainService } from '@domain/orders/services/orders.service';
import { PartiesDomainService } from '@domain/parties/services/parties.service';
import { PartyAddressesDomainService } from '@domain/party-addresses/services/party-addresses.service';
import { PartyCommunicationsDomainService } from '@domain/party-communications/services/party-communications.service';
import { Injectable } from '@nestjs/common';
import { BadRequestException, NotFoundException } from '@vritti/api-sdk/exceptions';
import type { CreateResponseDto } from '@vritti/api-sdk/responses';
import { OrderTypeValues, type Party, PartyCommunicationChannelValues, PartyTypeValues } from '@/db/schema';
import type { CreateOrderDto } from '../dto/request/create-order.dto';

const COURIER_PINCODE = /^\d{6}$/;

@Injectable()
export class OrdersRootService {
  constructor(
    private readonly ordersService: OrdersDomainService,
    private readonly partiesService: PartiesDomainService,
    private readonly communicationsService: PartyCommunicationsDomainService,
    private readonly addressesService: PartyAddressesDomainService,
  ) {}

  // Opens an order staff take for a saved customer, with the customer's name, the phone picked and, for a delivery,
  // the address picked as they are now
  async create(
    dto: CreateOrderDto,
    currencyCode: string,
  ): Promise<CreateResponseDto<{ id: string; orderNumber: string }>> {
    const customer = await this.requireCustomer(dto.partyId);
    const customerPhone = await this.requirePhone(dto.partyId, dto.partyCommunicationId);
    const order = { partyId: customer.id, customerName: customer.displayName, customerPhone, notes: dto.notes };

    if (dto.type === OrderTypeValues.DELIVERY) {
      const shipmentAddress = await this.requireDeliveryAddress(dto.partyId, dto.partyAddressId);
      return this.ordersService.create({ ...order, type: dto.type, shipmentAddress }, currencyCode);
    }
    if (dto.partyAddressId) {
      throw new BadRequestException({
        label: 'No Address For Pickup',
        detail: 'A pickup order is collected at the store, so it takes no delivery address.',
        errors: [{ field: 'partyAddressId', message: 'Not taken for pickup' }],
      });
    }
    return this.ordersService.create({ ...order, type: dto.type }, currencyCode);
  }

  // Returns the person the order is for, refusing a party that is gone or is a company
  private async requireCustomer(partyId: string): Promise<Party> {
    const party = await this.partiesService.findById(partyId);
    if (party?.partyType !== PartyTypeValues.PERSON) {
      throw new NotFoundException({
        label: 'Customer Not Found',
        detail: 'The customer picked for this order no longer exists. Pick another customer.',
        errors: [{ field: 'partyId', message: 'Customer not found' }],
      });
    }
    return party;
  }

  // Returns the number of the customer's phone picked for the order, refusing another party's, an email or a phone
  // switched off
  private async requirePhone(partyId: string, communicationId: string): Promise<string> {
    const communication = await this.communicationsService.findById(communicationId);
    if (communication?.partyId !== partyId) {
      throw new NotFoundException({
        label: 'Phone Not Found',
        detail: "The phone picked isn't one of this customer's. Pick one of their phones.",
        errors: [{ field: 'partyCommunicationId', message: 'Phone not found' }],
      });
    }
    if (communication.channel !== PartyCommunicationChannelValues.PHONE) {
      throw new BadRequestException({
        label: 'Not A Phone',
        detail: 'The order needs a phone number to reach the customer on. Pick one of their phones.',
        errors: [{ field: 'partyCommunicationId', message: 'Not a phone number' }],
      });
    }
    if (!communication.isActive) {
      throw new BadRequestException({
        label: 'Phone Inactive',
        detail: "This phone is switched off on the customer's profile. Pick another, or switch it back on.",
        errors: [{ field: 'partyCommunicationId', message: 'Phone is inactive' }],
      });
    }
    return communication.value;
  }

  // Returns the customer's address picked for a delivery, as the order keeps it; a courier needs its 6-digit pincode
  private async requireDeliveryAddress(partyId: string, addressId: string | undefined): Promise<DeliveryAddressInput> {
    if (!addressId) {
      throw new BadRequestException({
        label: 'Delivery Address Needed',
        detail: "A delivery order goes to one of the customer's addresses.",
        errors: [{ field: 'partyAddressId', message: 'Address is required' }],
      });
    }
    const address = await this.addressesService.findById(addressId);
    if (address?.partyId !== partyId) {
      throw new NotFoundException({
        label: 'Address Not Found',
        detail: "The address picked isn't one of this customer's. Pick one of their addresses.",
        errors: [{ field: 'partyAddressId', message: 'Address not found' }],
      });
    }
    if (!address.isActive) {
      throw new BadRequestException({
        label: 'Address Inactive',
        detail: "This address is switched off on the customer's profile. Pick another, or switch it back on.",
        errors: [{ field: 'partyAddressId', message: 'Address is inactive' }],
      });
    }
    if (!address.postalCode || !COURIER_PINCODE.test(address.postalCode)) {
      throw new BadRequestException({
        label: 'Pincode Needed',
        detail: "A courier delivers only to a 6-digit pincode. Add it to the customer's address, or pick another.",
        errors: [{ field: 'partyAddressId', message: 'This address has no pincode' }],
      });
    }
    return {
      line1: address.line1,
      line2: address.line2,
      city: address.city,
      state: address.region,
      pincode: address.postalCode,
      country: address.countryCode,
    };
  }
}
