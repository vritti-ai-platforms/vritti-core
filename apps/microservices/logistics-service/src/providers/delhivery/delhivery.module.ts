import { Module } from '@nestjs/common';
import { DelhiveryHttpService } from './services/delhivery-http.service';

// A provider client, not a domain: domain modules import it on the same footing as a database driver
@Module({
  providers: [DelhiveryHttpService],
  exports: [DelhiveryHttpService],
})
export class DelhiveryModule {}
