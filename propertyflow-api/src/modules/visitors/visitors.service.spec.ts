import { BadRequestException, NotFoundException } from '@nestjs/common';
import { VisitorsService } from './visitors.service';

function build(visitor: Record<string, unknown> | null) {
  const prisma = {
    visitorEntry: {
      findFirst: jest.fn().mockResolvedValue(visitor),
      update: jest.fn().mockResolvedValue({}),
    },
  };
  const context = { resolve: jest.fn().mockResolvedValue({ organizationId: 'org-1', role: 'OWNER' }) };
  return { service: new VisitorsService(prisma as never, context as never), prisma };
}

describe('VisitorsService', () => {
  it('does not expose visitors from other organizations', async () => {
    const { service, prisma } = build(null);
    await expect(service.checkIn('u1', 'v1')).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.visitorEntry.findFirst).toHaveBeenCalledWith({
      where: { id: 'v1', organizationId: 'org-1' },
    });
  });

  it('requires check-in before check-out', async () => {
    const { service } = build({ id: 'v1', status: 'EXPECTED' });
    await expect(service.checkOut('u1', 'v1')).rejects.toBeInstanceOf(BadRequestException);
  });

  it('checks in an expected visitor', async () => {
    const { service, prisma } = build({ id: 'v1', status: 'EXPECTED' });
    await service.checkIn('u1', 'v1');
    expect(prisma.visitorEntry.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ status: 'CHECKED_IN' }) }),
    );
  });
});
