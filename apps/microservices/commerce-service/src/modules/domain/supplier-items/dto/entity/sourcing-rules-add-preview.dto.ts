// What adding sourcing rules for an item at the site would do, shown before the user confirms
export class SourcingRulesAddPreviewDto {
  newCount: number;
  existingCount: number;
  // The supplier whose preferred rule a new preferred rule takes over, none when nothing is preferred yet
  replacedPreferredSupplierName: string | null;
  // Allowed or preferred suppliers that no purchasing org serving the site can buy from yet: the rule holds, but no
  // order follows it until one enrolls them
  notOrderableSupplierNames: string[];

  static from(
    newCount: number,
    existingCount: number,
    replacedSupplierName: string | null,
    notOrderableSupplierNames: string[],
  ): SourcingRulesAddPreviewDto {
    const dto = new SourcingRulesAddPreviewDto();
    dto.newCount = newCount;
    dto.existingCount = existingCount;
    dto.replacedPreferredSupplierName = replacedSupplierName;
    dto.notOrderableSupplierNames = notOrderableSupplierNames;
    return dto;
  }
}
