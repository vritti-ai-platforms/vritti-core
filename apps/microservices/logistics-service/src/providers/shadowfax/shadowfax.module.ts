import { Module } from '@nestjs/common';
import { ShadowfaxHttpService } from './services/shadowfax-http.service';

// A provider client, not a domain: domain modules import it on the same footing as a database driver
@Module({
  providers: [ShadowfaxHttpService],
  exports: [ShadowfaxHttpService],
})
export class ShadowfaxModule {}
