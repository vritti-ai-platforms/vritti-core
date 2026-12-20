export class OutboundDeliveryShipmentLabelDto {
  packageId: string | null;
  sequence: number;
  awbNumber: string;
  url: string;

  // Returns the link to one package's printable label
  static from(label: OutboundDeliveryShipmentLabelDto): OutboundDeliveryShipmentLabelDto {
    const dto = new OutboundDeliveryShipmentLabelDto();
    dto.packageId = label.packageId;
    dto.sequence = label.sequence;
    dto.awbNumber = label.awbNumber;
    dto.url = label.url;
    return dto;
  }
}

export class OutboundDeliveryShipmentLabelsDto {
  labels: OutboundDeliveryShipmentLabelDto[];

  // Returns the label links of each package a courier gave for a shipment
  static from(answer: { labels: OutboundDeliveryShipmentLabelDto[] }): OutboundDeliveryShipmentLabelsDto {
    const dto = new OutboundDeliveryShipmentLabelsDto();
    dto.labels = answer.labels.map(OutboundDeliveryShipmentLabelDto.from);
    return dto;
  }
}
