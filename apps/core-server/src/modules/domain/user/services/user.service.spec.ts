import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { UserDomainService } from './user.service';

beforeAll(() => Logger.overrideLogger(false));

const user = {
  id: 'user-1',
  organizationId: 'org-1',
  fullName: 'Surech Kumar',
  displayName: 'Surech',
  email: 'surech@example.com',
};

function setup() {
  const userRepository = {
    findById: jest.fn().mockResolvedValue(user),
    findByEmailAndOrg: jest.fn().mockResolvedValue(undefined),
    update: jest.fn(),
    transaction: (fn: () => Promise<unknown>) => fn(),
  };
  const profileChangesRepository = { insert: jest.fn() };
  const eventEmitter = { emit: jest.fn() };
  const service = new UserDomainService(
    userRepository as never,
    profileChangesRepository as never,
    {} as never,
    {} as never,
    {} as never,
    {} as never,
    eventEmitter as never,
  );
  return { service, userRepository, profileChangesRepository };
}

describe('UserDomainService.updateFromCloud — name history', () => {
  it('records the name and email an edit changed, from the old value to the new one', async () => {
    const { service, profileChangesRepository } = setup();
    await service.updateFromCloud('user-1', { fullName: 'Ravi Shankar', email: 'ravi@example.com' });
    expect(profileChangesRepository.insert).toHaveBeenCalledWith({
      organizationId: 'org-1',
      userId: 'user-1',
      type: 'UPDATED',
      changes: [
        { field: 'fullName', from: 'Surech Kumar', to: 'Ravi Shankar' },
        { field: 'email', from: 'surech@example.com', to: 'ravi@example.com' },
      ],
    });
  });

  it('records nothing when neither the name nor the email changes', async () => {
    const { service, userRepository, profileChangesRepository } = setup();
    await service.updateFromCloud('user-1', { fullName: 'Surech Kumar', timezone: 'Asia/Kolkata' });
    expect(userRepository.update).toHaveBeenCalled();
    expect(profileChangesRepository.insert).not.toHaveBeenCalled();
  });
});
