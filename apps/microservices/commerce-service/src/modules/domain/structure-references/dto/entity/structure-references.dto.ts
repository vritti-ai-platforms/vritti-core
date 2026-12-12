export class StructureReferencesDto {
  // What still holds rows of the workspace, one plain name per table ("supplier po enrollments")
  records: string[];

  // Names each table holding rows, its words spaced out
  static from(tables: string[]): StructureReferencesDto {
    const dto = new StructureReferencesDto();
    dto.records = tables.map((table) => table.replaceAll('_', ' '));
    return dto;
  }
}
