import { ProviderAccountsDomainService } from '@domain/provider-accounts/services/provider-accounts.service';
import { ProviderRegistry } from '@domain/providers/provider-registry';
import { ShipmentPackagesDomainService } from '@domain/shipment-packages/services/shipment-packages.service';
import type { ShipmentLabelDto, ShipmentLabelsDto } from '@domain/shipments/dto/entity/shipment-labels.dto';
import type { ShipmentLabelsRequestDto } from '@domain/shipments/dto/request/shipment-labels.dto';
import { ShipmentsDomainRepository } from '@domain/shipments/repositories/shipments.repository';
import { Injectable } from '@nestjs/common';
import { BadRequestException, NotFoundException } from '@vritti/api-sdk/exceptions';
import { ShipmentStatusValues } from '@/db/schema';

const LABELS_UNAVAILABLE = 'Labels Unavailable';

@Injectable()
export class ShipmentLabelsService {
  constructor(
    private readonly registry: ProviderRegistry,
    private readonly accounts: ProviderAccountsDomainService,
    private readonly shipments: ShipmentsDomainRepository,
    private readonly packages: ShipmentPackagesDomainService,
  ) {}

  // Fetches the label of each package from the provider, by sequence
  async labels(dto: ShipmentLabelsRequestDto): Promise<ShipmentLabelsDto> {
    const shipment = await this.shipments.findById(dto.shipmentId);
    if (!shipment) throw new NotFoundException('Shipment not found.');
    if (shipment.status === ShipmentStatusValues.CANCELLED) {
      throw new BadRequestException({
        label: LABELS_UNAVAILABLE,
        detail: 'This shipment was cancelled, so it has no labels to print.',
      });
    }

    const packages = await this.packages.findByShipmentId(shipment.id);
    // A shipment without package rows is one parcel under its own tracking number
    const parcels = (
      packages.length > 0
        ? packages.map((item) => ({ packageId: item.packageId, sequence: item.sequence, awbNumber: item.awbNumber }))
        : [{ packageId: null, sequence: 1, awbNumber: shipment.awbNumber }]
    ).flatMap((parcel) => (parcel.awbNumber ? [{ ...parcel, awbNumber: parcel.awbNumber }] : []));
    if (parcels.length === 0) {
      throw new BadRequestException({
        label: LABELS_UNAVAILABLE,
        detail: 'This shipment has no tracking number yet, so the courier has no label for it.',
      });
    }

    const account = await this.accounts.requireConnection(shipment.accountId);
    const fetched = await this.registry
      .resolve(shipment.providerCode)
      .fetchLabels(account.credentials, shipment.mode, [...new Set(parcels.map((parcel) => parcel.awbNumber))]);
    const urlOf = new Map(fetched.map((label) => [label.awbNumber, label.url]));

    const labels = parcels.flatMap((parcel): ShipmentLabelDto[] => {
      const url = urlOf.get(parcel.awbNumber);
      return url ? [{ ...parcel, url }] : [];
    });
    if (labels.length === 0) {
      throw new BadRequestException({
        label: LABELS_UNAVAILABLE,
        detail: 'The courier returned no label for this shipment. Try again in a little while.',
      });
    }
    return { labels };
  }
}
