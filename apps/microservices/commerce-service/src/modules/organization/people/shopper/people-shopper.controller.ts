import { SavedItemDto } from '@domain/wishlist/dto/entity/wishlist.dto';
import { WishlistDomainService } from '@domain/wishlist/services/wishlist.service';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';

@Controller()
export class PeopleShopperController {
  private readonly logger = new Logger(PeopleShopperController.name);

  constructor(private readonly wishlist: WishlistDomainService) {}

  // Everything a person has saved, across every storefront
  @MessagePattern({ cmd: 'org.people.wishlist.list' })
  async listWishlist(@Payload() data: { partyId: string }): Promise<SavedItemDto[]> {
    this.logger.log(`people.wishlist.list — partyId: ${data.partyId}`);
    const lines = await this.wishlist.findAllLinesForParty(data.partyId);
    return lines.map((line) => SavedItemDto.from(line));
  }
}
