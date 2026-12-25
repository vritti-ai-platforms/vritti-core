import { Injectable } from '@nestjs/common';
import { NotFoundException } from '@vritti/api-sdk/exceptions';
import {
  isUUID,
  registerDecorator,
  type ValidationOptions,
  ValidatorConstraint,
  type ValidatorConstraintInterface,
} from 'class-validator';
import { PurchasingOrgContextResolverService } from '@/context/purchasing-org-context/purchasing-org-context-resolver.service';
import { SiteContextResolverService } from '@/context/site-context/site-context-resolver.service';
import { WorkspaceContextService } from '../services/workspace-context.service';

@Injectable()
@ValidatorConstraint({ name: 'isWorkspaceSite', async: true })
export class IsWorkspaceSiteConstraint implements ValidatorConstraintInterface {
  constructor(
    private readonly workspaceContext: WorkspaceContextService,
    private readonly siteContextResolver: SiteContextResolverService,
    private readonly purchasingOrgContext: PurchasingOrgContextResolverService,
  ) {}

  // Accepts a site of the workspace the user is working in: one the purchasing organization buys for, or one of the
  // legal entity's
  async validate(siteId: unknown): Promise<boolean> {
    if (typeof siteId !== 'string' || !isUUID(siteId)) return false;
    const { purchasingOrganizationId, legalEntityId } = this.workspaceContext;
    if (purchasingOrganizationId) {
      const sites = await this.purchasingOrgContext.resolveSiteContexts(purchasingOrganizationId);
      return sites.some((site) => site.siteId === siteId);
    }
    if (!legalEntityId) return false;
    try {
      const site = await this.siteContextResolver.resolve(siteId);
      return site.legalEntityId === legalEntityId;
    } catch (error) {
      if (error instanceof NotFoundException) return false;
      throw error;
    }
  }

  defaultMessage(): string {
    return 'Not one of your sites';
  }
}

// Validates that a site belongs to the workspace the user is working in — its purchasing organization or legal entity
export function IsWorkspaceSite(validationOptions?: ValidationOptions): PropertyDecorator {
  return (target: object, propertyName: string | symbol) => {
    registerDecorator({
      target: target.constructor,
      propertyName: String(propertyName),
      options: validationOptions,
      validator: IsWorkspaceSiteConstraint,
    });
  };
}
