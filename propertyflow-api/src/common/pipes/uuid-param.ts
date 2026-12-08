import { ParseUUIDPipe } from '@nestjs/common';

export const uuidPipe = (): ParseUUIDPipe => new ParseUUIDPipe({ version: '4' });