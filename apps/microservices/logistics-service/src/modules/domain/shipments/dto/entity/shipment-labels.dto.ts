export class ShipmentLabelDto {
  packageId: string | null;
  sequence: number;
  awbNumber: string;
  url: string;
}

export class ShipmentLabelsDto {
  labels: ShipmentLabelDto[];
}
