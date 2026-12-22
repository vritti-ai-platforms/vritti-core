import 'reflect-metadata';
import { UsersService } from './users.service';

function setup(hasActivity: boolean) {
  const userService = {
    deleteFromCloud: jest.fn().mockResolvedValue({ success: true, message: 'User removed successfully.' }),
  };
  const userActivity = { hasActivity: jest.fn().mockResolvedValue(hasActivity) };
  const service = new UsersService(userService as never, userActivity as never);
  return { service, userService, userActivity };
}

describe('UsersService.deleteFromCloud', () => {
  it('refuses a user with recorded activity (409), deleting nothing', async () => {
    const { service, userService } = setup(true);
    await expect(service.deleteFromCloud('org-1', 'user-1')).rejects.toMatchObject({
      status: 409,
      response: expect.objectContaining({ label: 'Has Activity' }),
    });
    expect(userService.deleteFromCloud).not.toHaveBeenCalled();
  });

  it('deletes a user with no recorded activity', async () => {
    const { service, userService, userActivity } = setup(false);
    await service.deleteFromCloud('org-1', 'user-1');
    expect(userActivity.hasActivity).toHaveBeenCalledWith('user-1');
    expect(userService.deleteFromCloud).toHaveBeenCalledWith('org-1', 'user-1');
  });
});
