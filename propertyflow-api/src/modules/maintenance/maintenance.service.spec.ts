import { BadRequestException, NotFoundException } from '@nestjs/common';
import { MaintenanceService } from './maintenance.service';

const ORG = 'org-1';

function build(request: Record<string, unknown> | null) {
  const prisma = {
    maintenanceRequest: {
      findFirst: jest.fn().mockResolvedValue(request),
      update: jest.fn().mockImplementation(({ data }) =>
        Promise.resolve({ ...request, ...data, expenses: [] }),
      ),
    },
  };
  const context = { resolve: jest.fn().mockResolvedValue({ organizationId: ORG, role: 'OWNER' }) };
  const service = new MaintenanceService(prisma as never, context as never);
  return { service, prisma };
}

describe('MaintenanceService', () => {
  it('scopes lookups to the caller organization', async () => {
    const { service, prisma } = build(null);
    await expect(service.get('u1', 'req-1')).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.maintenanceRequest.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 'req-1', organizationId: ORG } }),
    );
  });

  it('rejects skipping workflow states', async () => {
    const { service } = build({ id: 'r', status: 'OPEN', expenses: [] });
    await expect(service.updateStatus('u1', 'r', { status: 'RESOLVED' })).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it('requires an assignee when assigning', async () => {
    const { service } = build({ id: 'r', status: 'OPEN', expenses: [] });
    await expect(service.updateStatus('u1', 'r', { status: 'ASSIGNED' })).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it('assigns an open request', async () => {
    const { service, prisma } = build({ id: 'r', status: 'OPEN', expenses: [] });
    await service.updateStatus('u1', 'r', { status: 'ASSIGNED', assignedTo: 'Plumber' });
    expect(prisma.maintenanceRequest.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ status: 'ASSIGNED' }) }),
    );
  });
});
