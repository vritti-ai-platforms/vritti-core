import { Module } from '@nestjs/common';
import { StructureReferencesRepository } from './repositories/structure-references.repository';
import { StructureReferencesDomainService } from './services/structure-references.service';

@Module({
  providers: [StructureReferencesDomainService, StructureReferencesRepository],
  exports: [StructureReferencesDomainService],
})
export class StructureReferencesDomainModule {}
