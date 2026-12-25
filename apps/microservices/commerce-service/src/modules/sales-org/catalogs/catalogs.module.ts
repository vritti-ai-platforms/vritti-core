import { CatalogsDomainModule } from '@domain/catalogs/catalogs.module';
import { Module } from '@nestjs/common';
import { SoCatalogsController } from './catalogs.controller';

@Module({
  imports: [CatalogsDomainModule],
  controllers: [SoCatalogsController],
})
export class SoCatalogsModule {}
