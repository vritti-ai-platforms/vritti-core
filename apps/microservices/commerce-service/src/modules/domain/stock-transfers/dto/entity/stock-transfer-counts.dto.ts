export class StockTransferCountsDto {
  items: number;
  issues: number;
  receipts: number;

  // Shapes how many items, issues and receipts a transfer has, for its tabs
  static from(counts: { items: number; issues: number; receipts: number }): StockTransferCountsDto {
    const dto = new StockTransferCountsDto();
    dto.items = counts.items;
    dto.issues = counts.issues;
    dto.receipts = counts.receipts;
    return dto;
  }
}
