export class OrderShipmentLabelDto {
  packageId: string | null;
  sequence: number;
  awbNumber: string;
  url: string;

  // Returns the link to one package's printable label
  static from(label: OrderShipmentLabelDto): OrderShipmentLabelDto {
    const dto = new OrderShipmentLabelDto();
    dto.packageId = label.packageId;
    dto.sequence = label.sequence;
    dto.awbNumber = label.awbNumber;
    dto.url = label.url;
    return dto;
  }
}

export class OrderShipmentLabelsDto {
  labels: OrderShipmentLabelDto[];

  // Returns the label links of each package a courier gave for a shipment
  static from(answer: { labels: OrderShipmentLabelDto[] }): OrderShipmentLabelsDto {
    const dto = new OrderShipmentLabelsDto();
    dto.labels = answer.labels.map(OrderShipmentLabelDto.from);
    return dto;
  }
}
