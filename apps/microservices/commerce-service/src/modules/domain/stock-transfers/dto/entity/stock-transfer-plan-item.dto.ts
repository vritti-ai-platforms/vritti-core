export class StockTransferPlanItemDto {
  id: string;
  name: string;
  sku: string;
  stockUomSymbol: string;
  // Whether the item's stock unit takes parts of a unit
  allowDecimal: boolean;

  // Shapes the item a plan line moves, with its stock unit
  static from(row: {
    inventoryItemId: string;
    itemName: string;
    itemSku: string;
    stockUomSymbol: string;
    stockUomAllowDecimal: boolean;
  }): StockTransferPlanItemDto {
    const dto = new StockTransferPlanItemDto();
    dto.id = row.inventoryItemId;
    dto.name = row.itemName;
    dto.sku = row.itemSku;
    dto.stockUomSymbol = row.stockUomSymbol;
    dto.allowDecimal = row.stockUomAllowDecimal;
    return dto;
  }
}
