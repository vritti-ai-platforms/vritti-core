import { HttpException, Logger } from '@nestjs/common';
import { addressLines } from '@vritti/api-sdk/address';
import { BadGatewayException, BadRequestException } from '@vritti/api-sdk/exceptions';
import type { ShipmentAddress } from '@/db/schema';
import type { DelhiveryAuth, DelhiveryHttpService } from '@/providers/delhivery/services/delhivery-http.service';
import {
  type DelhiveryBookingOptions,
  type LogisticsProviderTransport,
  type ProviderAccountMode,
  type ProviderBooking,
  type ProviderBookingInput,
  type ProviderBookingPackage,
  ProviderCodeValues,
  type ProviderEstimate,
  type ProviderEstimateInput,
  type ProviderLabel,
  type ProviderServiceability,
  type ProviderServiceabilityRoute,
  type ProviderShipmentUpdate,
  type ProviderTracking,
  type WebhookTestResult,
} from '../provider-transport';
import { clip, fingerprint, isRecord, parseJsonObject, readText } from '../webhook-payload';
import { mapDelhiveryStatus, parseDelhiveryTime } from './delhivery-status';

const API_TOKEN_FIELD = 'api_token';

// The serviceability read the token is proved with: one pincode, at most one row
const VERIFY_PINCODE = '110001';

// The dummy shipment a webhook test books: one cheap prepaid parcel from a test warehouse to a customer, both in
// pincodes Delhivery lists as serviceable on its test system
const TEST_WAREHOUSE = {
  name: 'Vritti Webhook Test',
  phone: '9999999998',
  address: 'Webhook test pickup, Sector 14',
  city: 'Gurugram',
  pin: '122001',
  country: 'India',
  return_address: 'Webhook test pickup, Sector 14',
  return_city: 'Gurugram',
  return_pin: '122001',
  return_state: 'Haryana',
  return_country: 'India',
};
const TEST_CUSTOMER = {
  name: 'Webhook Test',
  add: 'Webhook test delivery, Okhla',
  pin: '110044',
  city: 'New Delhi',
  state: 'Delhi',
  country: 'India',
  phone: '9999999999',
};

// Delhivery takes a moment to finish creating a shipment, so the cancel is tried again this often and given up after
// this many tries
const TEST_CANCEL_RETRY_MS = 10_000;
const TEST_CANCEL_ATTEMPTS = 6;

const MPS_CANCEL_RETRY_MS = 10_000;
const MPS_CANCEL_ATTEMPTS = 6;

const BOX_ACCEPTED = 'success';

type DelhiveryCreatedPackage = NonNullable<DelhiveryCreateResponse['packages']>[number];

interface DelhiveryParcel {
  weightGrams: number;
  lengthCm: number | null;
  widthCm: number | null;
  heightCm: number | null;
}

// Delhivery answers a refused shipment with HTTP 200 and `success: false`, the reason in `rmk` or on the package
interface DelhiveryCreateResponse {
  success?: boolean;
  rmk?: string;
  packages?: { waybill?: string; status?: string; remarks?: unknown }[];
}

// What a cancel answers: `status` true once the parcel is cancelled, the reason in `remark` otherwise
interface DelhiveryCancelResponse {
  status?: boolean;
  remark?: string;
  error?: string;
}

// What registering a warehouse answers
interface DelhiveryWarehouseResponse {
  success?: boolean;
  error?: string;
}

// What a pickup request answers: its id once taken, or the reason against the field it is about
interface DelhiveryPickupResponse {
  pickup_id?: number | string;
  error?: unknown;
  pickup_location?: unknown;
  pr_exist?: unknown;
  message?: unknown;
}

// Where anyone can follow a waybill
const TRACKING_PAGE = 'https://www.delhivery.com/track-v2/package/';

// One pincode of a serviceability read; a pincode Delhivery does not serve is left out of `delivery_codes`
interface DelhiveryPincodeResponse {
  delivery_codes?: { postal_code?: { pin?: number | string; pre_paid?: string; cod?: string; pickup?: string } }[];
}

type DelhiveryPincodeFlag = 'pre_paid' | 'cod' | 'pickup';

// What the shipping charge read answers for one parcel, in rupees
interface DelhiveryChargeRow {
  total_amount?: number | string;
  tax_data?: Record<string, number | string>;
}

// Delhivery prices in rupees
const RATE_CURRENCY = 'INR';

const TRACK_BATCH_SIZE = 50;

// Delhivery's B2C API (one.delhivery.com/developer-portal), authenticated with the account's static API token
export class DelhiveryTransport implements LogisticsProviderTransport<DelhiveryBookingOptions> {
  readonly code = ProviderCodeValues.DELHIVERY;
  readonly credentialFields = [API_TOKEN_FIELD] as const;

  private readonly logger = new Logger(DelhiveryTransport.name);

  constructor(private readonly http: DelhiveryHttpService) {}

  // Proves the token works with a one-pincode serviceability read — Delhivery has no whoami, and this read is cheap,
  // changes nothing, and is answered with 401 when the token is wrong or belongs to the other system
  async verifyCredentials(credentials: Record<string, string>, mode: ProviderAccountMode): Promise<void> {
    await this.http.get<unknown>(
      this.auth(credentials, mode),
      '/c/api/pin-codes/json/',
      { filter_codes: VERIFY_PINCODE },
      { credentialField: `credentials.${API_TOKEN_FIELD}` },
    );
    this.logger.log(`Credentials verified (${mode})`);
  }

  // Books a dummy shipment on the test system and cancels it as soon as Delhivery allows. Creating it is a status
  // change (Manifested), which Delhivery pushes to the account's webhook once its team has switched the webhook on.
  // The shipment ships from a test warehouse, registered first since Delhivery refuses one from an unknown warehouse.
  // Never run on the live system, where it would be a real booking
  async sendWebhookTest(credentials: Record<string, string>, mode: ProviderAccountMode): Promise<WebhookTestResult> {
    if (mode !== 'TEST') {
      throw new BadRequestException({
        label: 'Test Accounts Only',
        detail: "A webhook test books a shipment, so it only runs on Delhivery's test system.",
      });
    }
    const auth = this.auth(credentials, mode);
    await this.ensureTestWarehouse(auth);

    const order = `VRITTI-WH-TEST-${Date.now()}`;
    const created = await this.http.postForm<DelhiveryCreateResponse>(auth, '/api/cmu/create.json', {
      shipments: [
        {
          ...TEST_CUSTOMER,
          order,
          payment_mode: 'Prepaid',
          products_desc: 'Webhook test item',
          hsn_code: '85183000',
          cod_amount: '0',
          total_amount: '100',
          quantity: '1',
          weight: '500',
          shipment_width: '10',
          shipment_height: '10',
          shipment_length: '10',
          shipping_mode: 'Surface',
          seller_name: TEST_WAREHOUSE.name,
          seller_add: TEST_WAREHOUSE.address,
          seller_inv: `INV-${order}`,
        },
      ],
      pickup_location: { name: TEST_WAREHOUSE.name },
    });
    const reference = created.packages?.[0]?.waybill;
    if (!created.success || !reference) {
      this.logger.warn(
        `Webhook test booking refused :: ${JSON.stringify(created.rmk ?? created.packages?.[0]?.remarks ?? null)}`,
      );
      throw new BadRequestException({
        label: 'Provider Rejected Request',
        detail: 'Delhivery did not accept the test shipment, so no update was sent. Please try again.',
      });
    }

    this.logger.log(`Webhook test shipment ${reference} booked`);
    void this.cancelTestShipment(auth, reference);
    return { reference };
  }

  // Books one forward parcel. Delhivery only takes a parcel from a pickup place it has on record, so the site is
  // registered as a warehouse the first time Delhivery says it does not know it, and the booking is tried once more.
  // Delhivery picks nothing up unasked, so a pickup is requested for the warehouse once the parcel is booked; a refused
  // pickup request leaves the booking standing and is told in the remarks. Amounts go in rupees, the weight in grams
  async bookShipment(
    credentials: Record<string, string>,
    mode: ProviderAccountMode,
    shipment: ProviderBookingInput,
    options: DelhiveryBookingOptions,
  ): Promise<ProviderBooking> {
    const auth = this.auth(credentials, mode);
    const warehouse = warehouseName(shipment);
    if (shipment.packages.length > 1) return this.bookMultiPackage(auth, mode, shipment, options, warehouse);

    let created = await this.createOrder(auth, shipment, warehouse, []);
    if (!created.success && isUnknownWarehouse(created)) {
      await this.registerWarehouse(auth, shipment, options.pickupEmail, warehouse);
      created = await this.createOrder(auth, shipment, warehouse, []);
    }

    const booked = created.packages?.[0];
    const awbNumber = booked?.waybill;
    if (!created.success || !awbNumber) {
      const reason = refusalOf(created);
      this.logger.warn(`Booking ${shipment.reference} refused :: ${reason ?? 'no reason'}`);
      throw new BadRequestException({
        label: 'Booking Refused',
        detail: reason ? `Delhivery refused the booking: ${reason}` : 'Delhivery refused the booking.',
      });
    }

    this.logger.log(`Booked ${shipment.reference} as ${awbNumber} (${mode})`);
    return {
      awbNumber,
      providerOrderId: null,
      providerStatus: `UD:${booked.status ?? 'Manifested'}`,
      labelUrl: null,
      trackingUrl: `${TRACKING_PAGE}${encodeURIComponent(awbNumber)}`,
      expectedDeliveryAt: null,
      remarks: await this.requestPickup(auth, shipment, options, warehouse),
      packages: [],
    };
  }

  // Books several boxes as one multi-package shipment: a waybill per box, the first box as the master
  private async bookMultiPackage(
    auth: DelhiveryAuth,
    mode: ProviderAccountMode,
    shipment: ProviderBookingInput,
    options: DelhiveryBookingOptions,
    warehouse: string,
  ): Promise<ProviderBooking> {
    const boxes = [...shipment.packages].sort((a, b) => a.sequence - b.sequence);
    const waybills = await this.fetchWaybills(auth, boxes.length);
    const parcels = boxes.map((box, index) => ({ ...box, waybill: waybills[index] }));

    let created = await this.createOrder(auth, shipment, warehouse, parcels);
    if (!created.success && isUnknownWarehouse(created)) {
      await this.registerWarehouse(auth, shipment, options.pickupEmail, warehouse);
      created = await this.createOrder(auth, shipment, warehouse, parcels);
    }

    const answered = created.packages ?? [];
    const accepted = new Set(answered.filter(isAccepted).map((entry) => entry.waybill));
    const master = waybills[0];
    if (!created.success || waybills.some((waybill) => !accepted.has(waybill))) {
      const refused = answered.find((entry) => !isAccepted(entry));
      const reason = (refused ? remarksOf(refused) : '') || refusalOf(created);
      this.logger.warn(`Booking ${shipment.reference} refused :: ${reason ?? 'no reason'}`);
      const manifested = waybills.filter((waybill) => accepted.has(waybill));
      if (manifested.length > 0) {
        await this.cancelRefusedBoxes(auth, shipment.reference, manifested.includes(master) ? [master] : manifested);
      }
      throw new BadRequestException({
        label: 'Booking Refused',
        detail: reason ? `Delhivery refused the booking: ${reason}` : 'Delhivery refused the booking.',
      });
    }

    this.logger.log(`Booked ${shipment.reference} as ${master} with ${waybills.length} boxes (${mode})`);
    const booked = answered.find((entry) => entry.waybill === master);
    return {
      awbNumber: master,
      providerOrderId: null,
      providerStatus: `UD:${booked?.status ?? 'Manifested'}`,
      labelUrl: null,
      trackingUrl: `${TRACKING_PAGE}${encodeURIComponent(master)}`,
      expectedDeliveryAt: null,
      remarks: await this.requestPickup(auth, shipment, options, warehouse),
      packages: parcels.map((parcel) => ({ packageId: parcel.packageId, awbNumber: parcel.waybill })),
    };
  }

  // Reserves one waybill per box ahead of the booking, which a multi-package shipment has to name itself
  private async fetchWaybills(auth: DelhiveryAuth, count: number): Promise<string[]> {
    const answer = await this.http.getWithTokenQuery<unknown>(auth, '/waybill/api/bulk/json/', { count });
    const waybills =
      typeof answer === 'string' || typeof answer === 'number'
        ? String(answer)
            .split(',')
            .map((waybill) => waybill.replace(/["\s]/g, ''))
            .filter(Boolean)
        : [];
    if (waybills.length < count) {
      this.logger.warn(`Delhivery issued ${waybills.length} of ${count} waybills`);
      throw new BadGatewayException({
        label: 'Provider Error',
        detail: 'Delhivery did not issue tracking numbers for the packages. Please try again.',
      });
    }
    return waybills.slice(0, count);
  }

  // Cancels the boxes Delhivery took of a booking it refused in part: one try now, the rest detached
  private async cancelRefusedBoxes(auth: DelhiveryAuth, reference: string, waybills: string[]): Promise<void> {
    const open = await this.cancelBoxes(auth, waybills);
    if (open.length === 0) {
      this.logger.log(`Refused booking ${reference}: ${waybills.join(', ')} cancelled`);
      return;
    }
    void this.retryCancelBoxes(auth, reference, open);
  }

  // Keeps trying to cancel boxes Delhivery was still creating; a failure is only logged and the boxes stay booked
  private async retryCancelBoxes(auth: DelhiveryAuth, reference: string, waybills: string[]): Promise<void> {
    let open = waybills;
    for (let attempt = 2; attempt <= MPS_CANCEL_ATTEMPTS && open.length > 0; attempt++) {
      await new Promise((resolve) => setTimeout(resolve, MPS_CANCEL_RETRY_MS));
      open = await this.cancelBoxes(auth, open);
    }
    if (open.length === 0) {
      this.logger.log(`Refused booking ${reference}: ${waybills.join(', ')} cancelled`);
      return;
    }
    this.logger.error(`Refused booking ${reference}: ${open.join(', ')} could not be cancelled and stay booked`);
  }

  // Asks Delhivery to cancel each waybill once and answers the ones it did not cancel
  private async cancelBoxes(auth: DelhiveryAuth, waybills: string[]): Promise<string[]> {
    const open: string[] = [];
    for (const waybill of waybills) {
      try {
        const answer = await this.http.post<DelhiveryCancelResponse>(auth, '/api/p/edit', {
          waybill,
          cancellation: 'true',
        });
        if (answer.status !== true) open.push(waybill);
      } catch {
        open.push(waybill);
      }
    }
    return open;
  }

  // Cancels a parcel. Delhivery takes a cancel while the parcel is manifested, in transit or pending
  async cancelShipment(
    credentials: Record<string, string>,
    mode: ProviderAccountMode,
    awbNumber: string,
  ): Promise<void> {
    const answer = await this.http.post<DelhiveryCancelResponse>(this.auth(credentials, mode), '/api/p/edit', {
      waybill: awbNumber,
      cancellation: 'true',
    });
    if (answer.status !== true) {
      const reason = answer.remark ?? answer.error;
      this.logger.warn(`Cancel of ${awbNumber} refused :: ${reason ?? 'no reason'}`);
      throw new BadRequestException({
        label: 'Cancel Refused',
        detail: reason ? `Delhivery refused to cancel: ${reason}` : 'Delhivery refused to cancel the shipment.',
      });
    }
    this.logger.log(`Cancelled ${awbNumber} (${mode})`);
  }

  // Sends the parcel's details to Delhivery, which answers with its waybill; boxes make it one entry per box
  private createOrder(
    auth: DelhiveryAuth,
    shipment: ProviderBookingInput,
    warehouse: string,
    boxes: (ProviderBookingPackage & { waybill: string })[],
  ): Promise<DelhiveryCreateResponse> {
    const isCod = shipment.paymentMode === 'COD';
    const to = shipment.deliveryAddress;
    const back = shipment.returnAddress;
    const hsnCodes = [...new Set(shipment.items.map((item) => item.commodityCode).filter(Boolean))];
    const entry = (parcel: DelhiveryParcel, multiPackage: Record<string, string>) => ({
      name: clean(to.name),
      add: clean(streetLines(to)),
      pin: to.address.postalCode,
      city: clean(to.address.city),
      state: clean(to.address.region),
      country: 'India',
      phone: tenDigits(to.phone),
      order: shipment.reference,
      payment_mode: isCod ? 'COD' : 'Prepaid',
      cod_amount: isCod ? toRupees(shipment.codAmount) : '0',
      total_amount: toRupees(shipment.declaredValue),
      products_desc: clip(clean(shipment.items.map((item) => item.name).join(', ')), 200),
      quantity: String(shipment.items.reduce((sum, item) => sum + item.quantity, 0)),
      weight: String(parcel.weightGrams),
      ...(parcel.lengthCm ? { shipment_length: String(parcel.lengthCm) } : {}),
      ...(parcel.widthCm ? { shipment_width: String(parcel.widthCm) } : {}),
      ...(parcel.heightCm ? { shipment_height: String(parcel.heightCm) } : {}),
      ...(hsnCodes.length > 0 ? { hsn_code: hsnCodes.join(',') } : {}),
      shipping_mode: 'Surface',
      seller_name: clean(shipment.pickupAddress.name),
      seller_add: clean(oneLine(shipment.pickupAddress)),
      seller_inv: shipment.invoiceNumber,
      return_name: clean(back.name),
      return_add: clean(streetLines(back)),
      return_pin: back.address.postalCode,
      return_city: clean(back.address.city),
      return_state: clean(back.address.region),
      return_country: 'India',
      return_phone: tenDigits(back.phone),
      ...multiPackage,
    });
    // Delhivery takes the full COD on every box and collects it once, on the master
    const shipments =
      boxes.length > 0
        ? boxes.map((box) =>
            entry(box, {
              shipment_type: 'MPS',
              mps_children: String(boxes.length),
              mps_amount: isCod ? toRupees(shipment.codAmount) : '0',
              master_id: boxes[0].waybill,
              waybill: box.waybill,
            }),
          )
        : [entry(shipment, {})];
    return this.http.postForm<DelhiveryCreateResponse>(auth, '/api/cmu/create.json', {
      shipments,
      pickup_location: { name: warehouse },
    });
  }

  // Puts the site on record at Delhivery as a warehouse, which it needs a contact email for
  private async registerWarehouse(
    auth: DelhiveryAuth,
    shipment: ProviderBookingInput,
    pickupEmail: string | null,
    warehouse: string,
  ): Promise<void> {
    if (!pickupEmail) {
      throw new BadRequestException({
        label: 'Pickup Email Needed',
        detail:
          'Delhivery does not know this site as a pickup place yet, and needs a contact email to register it. Enter one and book again.',
        errors: [{ field: 'pickupEmail', message: 'Required the first time' }],
      });
    }
    const from = shipment.pickupAddress;
    const back = shipment.returnAddress;
    const answer = await this.http.post<DelhiveryWarehouseResponse>(auth, '/api/backend/clientwarehouse/create/', {
      name: warehouse,
      registered_name: warehouse,
      email: pickupEmail,
      phone: tenDigits(from.phone),
      address: clean(streetLines(from)),
      city: clean(from.address.city),
      pin: from.address.postalCode,
      country: 'India',
      return_address: clean(streetLines(back)),
      return_pin: back.address.postalCode,
      return_city: clean(back.address.city),
      return_state: clean(back.address.region),
      return_country: 'India',
    });
    if (answer.success === false) {
      throw new BadRequestException({
        label: 'Pickup Place Refused',
        detail: answer.error
          ? `Delhivery refused to register this site as a pickup place: ${answer.error}`
          : 'Delhivery refused to register this site as a pickup place.',
      });
    }
    this.logger.log(`Warehouse "${warehouse}" registered`);
  }

  // Asks Delhivery to collect from the warehouse at the time staff chose, and says how that went in words staff can
  // act on. Never throws: the parcel is booked either way, and Delhivery refuses a second request for a warehouse while
  // one is still open, which then covers this parcel too
  private async requestPickup(
    auth: DelhiveryAuth,
    shipment: ProviderBookingInput,
    options: DelhiveryBookingOptions,
    warehouse: string,
  ): Promise<string> {
    const when = `${options.pickupDate} ${options.pickupTime}`;
    try {
      const answer = await this.http.post<DelhiveryPickupResponse>(auth, '/fm/request/new/', {
        pickup_date: options.pickupDate,
        pickup_time: `${options.pickupTime}:00`,
        pickup_location: warehouse,
        expected_package_count: Math.max(shipment.packages.length, 1),
      });
      if (answer.pickup_id !== undefined) return `Pickup requested for ${when} (request ${answer.pickup_id}).`;
      const reason = pickupRefusalOf(answer);
      return `Delhivery did not take the pickup request for ${when}${reason ? `: ${reason}` : ''}. An open request for this site covers the parcel; otherwise ask Delhivery to collect it.`;
    } catch (error) {
      const reason = error instanceof HttpException ? error.message : null;
      return `Delhivery did not take the pickup request for ${when}${reason ? `: ${reason}` : ''}. An open request for this site covers the parcel; otherwise ask Delhivery to collect it.`;
    }
  }

  // Prices a parcel in rupees from its weight in grams, after checking that both pincodes are served
  async estimateCharge(
    credentials: Record<string, string>,
    mode: ProviderAccountMode,
    parcel: ProviderEstimateInput,
  ): Promise<ProviderEstimate> {
    const auth = this.auth(credentials, mode);
    const isCod = parcel.paymentMode === 'COD';
    const [served, charges, picksUp] = await Promise.all([
      this.readPincode(auth, parcel.deliveryPostalCode),
      this.http.get<DelhiveryChargeRow[]>(auth, '/api/kinko/v1/invoice/charges/.json', {
        md: 'S',
        ss: 'Delivered',
        o_pin: parcel.pickupPostalCode,
        d_pin: parcel.deliveryPostalCode,
        cgm: parcel.weightGrams,
        pt: isCod ? 'COD' : 'Pre-paid',
      }),
      this.picksUpFrom(auth, parcel.pickupPostalCode),
    ]);

    const pincode = served.delivery_codes?.[0]?.postal_code;
    const carries = isCod ? pincode?.cod === 'Y' : pincode?.pre_paid === 'Y';
    const unserviceable = !picksUp ? 'PICKUP' : !carries ? 'DELIVERY' : null;
    if (unserviceable) {
      return { serviceable: false, unserviceable, amount: null, taxAmount: null, currency: RATE_CURRENCY };
    }

    const row = Array.isArray(charges) ? charges[0] : undefined;
    // Treats a total of zero as no price, since Delhivery's staging answers 0 for every charge
    const total = Number(row?.total_amount);
    if (row?.total_amount === undefined || !Number.isFinite(total) || total <= 0) {
      return { serviceable: true, unserviceable: null, amount: null, taxAmount: null, currency: RATE_CURRENCY };
    }
    const tax = Object.values(row.tax_data ?? {}).reduce<number>((sum, part) => sum + (Number(part) || 0), 0);
    return {
      serviceable: true,
      unserviceable: null,
      amount: Math.round(total * 100),
      taxAmount: row.tax_data ? Math.round(tax * 100) : null,
      currency: RATE_CURRENCY,
    };
  }

  // Reads the pickup flag of the pickup pincode and the prepaid and cash on delivery flags of the delivery pincode
  async checkServiceability(
    credentials: Record<string, string>,
    mode: ProviderAccountMode,
    route: ProviderServiceabilityRoute,
  ): Promise<ProviderServiceability> {
    const auth = this.auth(credentials, mode);
    const [from, to] = await Promise.all([
      this.tryReadPincode(auth, route.pickupPostalCode),
      this.tryReadPincode(auth, route.deliveryPostalCode),
    ]);
    return {
      pickup: pincodeFlag(from, 'pickup'),
      prepaid: pincodeFlag(to, 'pre_paid'),
      cod: pincodeFlag(to, 'cod'),
    };
  }

  // Reads every scan of the waybills from Delhivery's tracking API, a batch per call
  async trackShipment(
    credentials: Record<string, string>,
    mode: ProviderAccountMode,
    awbNumbers: string[],
  ): Promise<ProviderTracking[]> {
    const auth = this.auth(credentials, mode);
    const asked = [...new Set(awbNumbers.map((awbNumber) => awbNumber.trim()).filter(Boolean))];
    const tracked = new Map<string, ProviderTracking>();
    for (let start = 0; start < asked.length; start += TRACK_BATCH_SIZE) {
      const batch = asked.slice(start, start + TRACK_BATCH_SIZE);
      const answer = await this.http.get<unknown>(auth, '/api/v1/packages/json/', { waybill: batch.join(',') });
      const entries = isRecord(answer) && Array.isArray(answer.ShipmentData) ? answer.ShipmentData : [];
      for (const entry of entries) {
        const tracking = isRecord(entry) && isRecord(entry.Shipment) ? trackingOf(entry.Shipment) : null;
        if (tracking && batch.includes(tracking.awbNumber)) tracked.set(tracking.awbNumber, tracking);
      }
    }
    this.logger.log(`Tracked ${tracked.size} of ${asked.length} waybills (${mode})`);
    return [...tracked.values()];
  }

  // Reads each waybill's label link from Delhivery's packing slip API, one call per waybill
  async fetchLabels(
    credentials: Record<string, string>,
    mode: ProviderAccountMode,
    awbNumbers: string[],
  ): Promise<ProviderLabel[]> {
    const auth = this.auth(credentials, mode);
    const asked = [...new Set(awbNumbers.map((awbNumber) => awbNumber.trim()).filter(Boolean))];
    const urls = await Promise.all(asked.map((awbNumber) => this.fetchLabelUrl(auth, awbNumber)));
    const labels = asked.flatMap((awbNumber, index) => {
      const url = urls[index];
      return url ? [{ awbNumber, url }] : [];
    });
    const missing = asked.filter((_, index) => !urls[index]);
    if (missing.length > 0) this.logger.warn(`Delhivery gave no label link for ${missing.join(', ')} (${mode})`);
    if (labels.length === 0) {
      throw new BadRequestException({
        label: 'Labels Unavailable',
        detail:
          asked.length > 0
            ? `Delhivery has no printable label for ${asked.join(', ')} yet. Try again in a few minutes, or print it from the Delhivery panel.`
            : 'This shipment has no tracking number to print a label for.',
      });
    }
    this.logger.log(`Fetched ${labels.length} of ${asked.length} label links (${mode})`);
    return labels;
  }

  // Reads the one scan a status push reports. Delhivery's standard body is
  // { Shipment: { AWB, Status: { Status, StatusType, StatusDateTime, StatusLocation, Instructions } } }; the status
  // is kept with its type ("UD:In Transit"), since the same word means a forward or a returning parcel by its type.
  // Delhivery does not sign a push. A scan is keyed by its time, so a repeat is stored once
  parseWebhook(rawBody: string): ProviderShipmentUpdate[] {
    const body = parseJsonObject(rawBody);
    const shipment = body && isRecord(body.Shipment) ? body.Shipment : null;
    const scan = shipment && isRecord(shipment.Status) ? shipment.Status : null;
    if (!shipment || !scan) return [];

    const awbNumber = readText(shipment, 'AWB');
    const statusText = readText(scan, 'Status');
    const statusType = readText(scan, 'StatusType');
    if (!awbNumber || !statusText || !statusType) return [];

    const providerStatus = `${statusType}:${statusText}`;
    const time = readText(scan, 'StatusDateTime');
    const occurredAt = time ? parseDelhiveryTime(time) : null;
    const moment = occurredAt ? occurredAt.toISOString() : `${fingerprint(rawBody)}:${Date.now()}`;
    return [
      {
        dedupeKey: clip(`${awbNumber}:${providerStatus}:${moment}`, 150) as string,
        awbNumber: clip(awbNumber, 100) as string,
        providerStatus: clip(providerStatus, 100) as string,
        providerStatusText: clip(statusText, 200),
        status: mapDelhiveryStatus(statusType, statusText),
        remarks: readText(scan, 'Instructions'),
        location: clip(readText(scan, 'StatusLocation'), 200),
        occurredAt,
        coversShipment: false,
        raw: body,
      },
    ];
  }

  // Reads the PDF link of one waybill's packing slip, laid out for a 4R thermal label; null when Delhivery's answer
  // carries none
  private async fetchLabelUrl(auth: DelhiveryAuth, awbNumber: string): Promise<string | null> {
    const answer = await this.http.get<unknown>(auth, '/api/p/packing_slip', {
      wbns: awbNumber,
      pdf: 'true',
      pdf_size: '4R',
    });
    const packages = isRecord(answer) && Array.isArray(answer.packages) ? answer.packages : [];
    for (const entry of packages) {
      const link = isRecord(entry) ? readText(entry, 'pdf_download_link') : null;
      if (link && isHttpsUrl(link)) return link;
    }
    return null;
  }

  // Registers the warehouse the dummy shipment ships from. Delhivery refuses a name it already holds, which is every
  // test after the first, so a refusal here is only logged: a warehouse that is really missing fails the booking
  private async ensureTestWarehouse(auth: DelhiveryAuth): Promise<void> {
    try {
      await this.http.post<unknown>(auth, '/api/backend/clientwarehouse/create/', TEST_WAREHOUSE);
      this.logger.log('Webhook test warehouse registered');
    } catch {
      // The refusal is logged by the error mapper
    }
  }

  // Cancels a webhook test's dummy shipment, trying again while Delhivery is still creating it. Runs detached from the
  // request, so a failure is only logged: the shipment then stays open on the test system
  private async cancelTestShipment(auth: DelhiveryAuth, reference: string): Promise<void> {
    for (let attempt = 1; attempt <= TEST_CANCEL_ATTEMPTS; attempt++) {
      await new Promise((resolve) => setTimeout(resolve, TEST_CANCEL_RETRY_MS));
      try {
        await this.http.post<unknown>(auth, '/api/p/edit', { waybill: reference, cancellation: 'true' });
        this.logger.log(`Webhook test shipment ${reference} cancelled`);
        return;
      } catch {
        // The refusal is logged by the error mapper; the next try follows
      }
    }
    this.logger.warn(`Webhook test shipment ${reference} could not be cancelled and stays open on the test system`);
  }

  // Asks whether Delhivery collects from the pincode; a read that fails or cannot be read counts as yes
  private async picksUpFrom(auth: DelhiveryAuth, pincode: string): Promise<boolean> {
    try {
      const pickup = pincodeFlag(await this.readPincode(auth, pincode), 'pickup');
      if (pickup !== null) return pickup;
      this.logger.warn(`Pickup check of ${pincode} could not be read, so the pincode counts as served`);
    } catch (error) {
      const reason = error instanceof HttpException ? error.message : 'unknown failure';
      this.logger.warn(`Pickup check of ${pincode} failed, so the pincode counts as served :: ${reason}`);
    }
    return true;
  }

  // Reads one pincode's serviceability answer; null when the read fails
  private async tryReadPincode(auth: DelhiveryAuth, pincode: string): Promise<DelhiveryPincodeResponse | null> {
    try {
      return await this.readPincode(auth, pincode);
    } catch (error) {
      const reason = error instanceof HttpException ? error.message : 'unknown failure';
      this.logger.warn(`Serviceability of ${pincode} failed :: ${reason}`);
      return null;
    }
  }

  // Reads what Delhivery serves at one pincode
  private readPincode(auth: DelhiveryAuth, pincode: string): Promise<DelhiveryPincodeResponse> {
    return this.http.get<DelhiveryPincodeResponse>(auth, '/c/api/pin-codes/json/', { filter_codes: pincode });
  }

  // Reads the token out of the credential set core decrypted for this one call
  private auth(credentials: Record<string, string>, mode: ProviderAccountMode): DelhiveryAuth {
    const apiToken = credentials[API_TOKEN_FIELD];
    if (!apiToken) {
      throw new BadRequestException({
        label: 'Invalid Credentials',
        detail: 'Delhivery needs an API token.',
        errors: [{ field: `credentials.${API_TOKEN_FIELD}`, message: 'Required' }],
      });
    }
    return { apiToken, mode };
  }
}

// Reads one Y/N flag of a pincode answer: false for a pincode Delhivery leaves out, null when it cannot be read
function pincodeFlag(served: unknown, flag: DelhiveryPincodeFlag): boolean | null {
  const rows = isRecord(served) ? served.delivery_codes : null;
  if (!Array.isArray(rows)) return null;
  if (rows.length === 0) return false;
  const first: unknown = rows[0];
  const postalCode = isRecord(first) && isRecord(first.postal_code) ? first.postal_code : null;
  const value = postalCode?.[flag];
  return typeof value === 'string' ? value.trim().toUpperCase() === 'Y' : null;
}

// The name the site is on record under at Delhivery: its own name with the end of its id, so two sites of one name
// stay apart. Delhivery matches the name letter for letter and takes no underscore in it
function warehouseName(shipment: ProviderBookingInput): string {
  const name = clean(shipment.pickupAddress.name).replace(/_/g, ' ').slice(0, 40).trim();
  const tail = shipment.siteId
    ? shipment.siteId.replace(/-/g, '').slice(-6)
    : shipment.pickupAddress.address.postalCode;
  return `${name} ${tail}`;
}

// True when Delhivery refused the parcel because it has no warehouse of that name
function isUnknownWarehouse(created: DelhiveryCreateResponse): boolean {
  return /clientwarehouse matching|warehouse[^.]*(does not exist|doesn't exist|not found|mismatch)|invalid pickup location/i.test(
    refusalOf(created) ?? '',
  );
}

// Delhivery's own reason for a refused parcel, from the parcel when it names one, else from the answer as a whole
function refusalOf(created: DelhiveryCreateResponse): string | null {
  const first = created.packages?.[0];
  return (first ? remarksOf(first) : '') || created.rmk || null;
}

// What Delhivery remarked on one box of its answer, as one sentence
function remarksOf(entry: DelhiveryCreatedPackage): string {
  const remarks = entry.remarks;
  return Array.isArray(remarks) ? remarks.filter(Boolean).join('; ') : typeof remarks === 'string' ? remarks : '';
}

// True when Delhivery manifested the box
function isAccepted(entry: DelhiveryCreatedPackage): boolean {
  return Boolean(entry.waybill) && entry.status?.toLowerCase() === BOX_ACCEPTED;
}

// Delhivery's reason for a refused pickup request, whichever field it put it in
function pickupRefusalOf(answer: DelhiveryPickupResponse): string | null {
  for (const part of [answer.error, answer.pickup_location, answer.pr_exist, answer.message]) {
    if (typeof part === 'string' && part) return part;
    if (isRecord(part) && typeof part.message === 'string') return part.message;
  }
  return null;
}

// Reads one parcel of a tracking answer into its scans, oldest first, and its expected delivery day
function trackingOf(shipment: Record<string, unknown>): ProviderTracking | null {
  const awbNumber = readText(shipment, 'AWB');
  if (!awbNumber) return null;

  const scans = Array.isArray(shipment.Scans) ? shipment.Scans : [];
  const updates = scans
    .map((entry) => (isRecord(entry) && isRecord(entry.ScanDetail) ? scanUpdateOf(awbNumber, entry.ScanDetail) : null))
    .filter((update): update is ProviderShipmentUpdate => update !== null);
  if (updates.length === 0 && isRecord(shipment.Status)) {
    const current = scanUpdateOf(awbNumber, shipment.Status);
    if (current) updates.push(current);
  }
  // Delhivery lists scans oldest first; they are put in order only when every one of them carries its time
  if (updates.every((update) => update.occurredAt)) {
    updates.sort((a, b) => (a.occurredAt as Date).getTime() - (b.occurredAt as Date).getTime());
  }

  const expected = readText(shipment, 'ExpectedDeliveryDate') ?? readText(shipment, 'PromisedDeliveryDate');
  return {
    awbNumber: clip(awbNumber, 100) as string,
    updates,
    expectedDeliveryAt: expected ? parseDelhiveryDay(expected) : null,
  };
}

// Reads one scan into the shape a status push is read into, keyed the same way
function scanUpdateOf(awbNumber: string, scan: Record<string, unknown>): ProviderShipmentUpdate | null {
  const statusText = readText(scan, 'Scan') ?? readText(scan, 'Status');
  const statusType = readText(scan, 'ScanType') ?? readText(scan, 'StatusType');
  if (!statusText || !statusType) return null;

  const providerStatus = `${statusType}:${statusText}`;
  const time = readText(scan, 'StatusDateTime') ?? readText(scan, 'ScanDateTime');
  const occurredAt = time ? parseDelhiveryTime(time) : null;
  const moment = occurredAt ? occurredAt.toISOString() : fingerprint(JSON.stringify(scan));
  return {
    dedupeKey: clip(`${awbNumber}:${providerStatus}:${moment}`, 150) as string,
    awbNumber: clip(awbNumber, 100) as string,
    providerStatus: clip(providerStatus, 100) as string,
    providerStatusText: clip(statusText, 200),
    status: mapDelhiveryStatus(statusType, statusText),
    remarks: readText(scan, 'Instructions'),
    location: clip(readText(scan, 'ScannedLocation') ?? readText(scan, 'StatusLocation'), 200),
    occurredAt,
    coversShipment: false,
    raw: scan,
  };
}

// Reads a Delhivery date that may come as a time or as a bare day, a bare day as its start in India
function parseDelhiveryDay(value: string): Date | null {
  return parseDelhiveryTime(/^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T00:00:00` : value);
}

// True for a link a browser can open safely
function isHttpsUrl(value: string): boolean {
  try {
    return new URL(value).protocol === 'https:';
  } catch {
    return false;
  }
}

// Delhivery's parser drops a body carrying any of & # % ; \\, so they are taken out of free text
function clean(value: string): string {
  return value
    .replace(/[&#%;\\]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

// An address on one line, without its country
function oneLine({ address }: ShipmentAddress): string {
  return addressLines(address).join(', ');
}

// The street lines of an address on one line
function streetLines({ address }: ShipmentAddress): string {
  return [address.line1, address.line2].filter(Boolean).join(', ');
}

// A phone number as Delhivery takes it: its last ten digits
function tenDigits(phone: string): string {
  return phone.replace(/\D/g, '').slice(-10);
}

// Minor units (paise) as rupees
function toRupees(minor: bigint): string {
  return (Number(minor) / 100).toFixed(2);
}
