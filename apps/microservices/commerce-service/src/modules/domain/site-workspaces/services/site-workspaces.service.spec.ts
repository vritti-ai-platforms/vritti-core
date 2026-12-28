import type { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import type { SiteWorkspacesDomainRepository, WorkspaceSettings } from '../repositories/site-workspaces.repository';
import { SiteWorkspacesDomainService } from './site-workspaces.service';

const CALLER: WorkspaceSettings = {
  role: 'caller-role',
  siteId: '',
  legalEntityId: '',
  salesOrgId: '',
  purchasingOrgId: 'purchasing-org-1',
  siteIds: 'site-1,site-2',
  purchasingOrgIds: '',
  purchasingGroupIds: '',
};

// Records every step in order, so a test can see that the settings are set and read back inside one transaction
function setUp() {
  const steps: string[] = [];
  const database = {
    runInTransaction: async (work: () => Promise<unknown>) => {
      steps.push('begin');
      try {
        const result = await work();
        steps.push('commit');
        return result;
      } catch (error) {
        steps.push('rollback');
        throw error;
      }
    },
  } as unknown as PrimaryDatabaseService;
  const repository = {
    current: async () => {
      steps.push('read');
      return CALLER;
    },
    enterSite: async (siteId: string, legalEntityId: string) => {
      steps.push(`site ${siteId} of ${legalEntityId}`);
    },
    enterSalesOrganization: async (salesOrganizationId: string, legalEntityId: string) => {
      steps.push(`sales organization ${salesOrganizationId} of ${legalEntityId}`);
    },
    restore: async (settings: WorkspaceSettings) => {
      steps.push(`restore ${settings.role}`);
    },
  } as unknown as SiteWorkspacesDomainRepository;
  const work = async () => {
    steps.push('work');
    return 'done';
  };
  return { steps, work, service: new SiteWorkspacesDomainService(database, repository) };
}

describe('SiteWorkspacesDomainService', () => {
  it('runs work at a site inside a transaction and returns to the caller', async () => {
    const { steps, work, service } = setUp();

    await expect(service.runAtSite({ siteId: 'site-1', legalEntityId: 'le-1' }, work)).resolves.toBe('done');

    expect(steps).toEqual(['begin', 'read', 'site site-1 of le-1', 'work', 'restore caller-role', 'commit']);
  });

  it('runs work at a sales organization inside a transaction and returns to the caller', async () => {
    const { steps, work, service } = setUp();

    await expect(
      service.runAtSalesOrganization({ salesOrganizationId: 'so-1', legalEntityId: 'le-1' }, work),
    ).resolves.toBe('done');

    expect(steps).toEqual([
      'begin',
      'read',
      'sales organization so-1 of le-1',
      'work',
      'restore caller-role',
      'commit',
    ]);
  });

  it('takes the settings back by ending the transaction when the work fails', async () => {
    const { steps, service } = setUp();

    await expect(
      service.runAtSite({ siteId: 'site-1', legalEntityId: 'le-1' }, () => Promise.reject(new Error('refused'))),
    ).rejects.toThrow('refused');

    expect(steps).toEqual(['begin', 'read', 'site site-1 of le-1', 'rollback']);
  });
});
