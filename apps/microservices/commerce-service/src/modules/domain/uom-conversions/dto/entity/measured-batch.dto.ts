// What a batch was measured at, in the unit of its item whose size varies by batch: 10 wheels = 103.045 kg
export class MeasuredBatchDto {
  uomId: string;
  uomQty: number;
  primaryUomQty: number;
}
