import { StructureReferencesDomainModule } from '@domain/structure-references/structure-references.module';
import { Module } from '@nestjs/common';
import { StructureReferencesController } from './structure-references.controller';

@Module({
  imports: [StructureReferencesDomainModule],
  controllers: [StructureReferencesController],
})
export class OrgStructureReferencesModule {}
