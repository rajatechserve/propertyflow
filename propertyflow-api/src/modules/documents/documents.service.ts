import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Document, Prisma } from '@prisma/client';
import { createHash, randomUUID } from 'crypto';
import { promises as fs } from 'fs';
import { join, resolve } from 'path';
import { MAX_UPLOAD_BYTES } from '../../common/constants';
import { Page } from '../../common/types';
import { skipOf, toPage } from '../../common/utils/pagination';
import { PrismaService } from '../../prisma/prisma.service';
import { OrganizationContextService } from '../organizations/organization-context.service';
import { ListDocumentsQueryDto, UploadDocumentDto } from './documents.dto';

interface UploadedFile {
  originalname: string;
  mimetype: string;
  size: number;
  buffer: Buffer;
}

const SIGNATURES: { mime: string; ext: string; match: (b: Buffer) => boolean }[] = [
  { mime: 'application/pdf', ext: 'pdf', match: (b) => b.subarray(0, 5).toString('latin1') === '%PDF-' },
  {
    mime: 'image/png',
    ext: 'png',
    match: (b) => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
  },
  {
    mime: 'image/jpeg',
    ext: 'jpg',
    match: (b) => b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  },
];

function present(doc: Document): Omit<Document, 'filePath'> & { size: number } {
  const { filePath, ...rest } = doc;
  void filePath;
  return { ...rest, size: doc.sizeBytes };
}

@Injectable()
export class DocumentsService {
  private readonly root: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly org: OrganizationContextService,
    config: ConfigService,
  ) {
    this.root = resolve(config.get<string>('UPLOAD_DIR') || './uploads');
  }

  async list(query: ListDocumentsQueryDto, actor: string): Promise<Page<ReturnType<typeof present>>> {
    const { organizationId } = await this.org.resolve(actor);
    const where: Prisma.DocumentWhereInput = { isDeleted: false, organizationId };
    if (query.type) where.type = query.type;
    if (query.tenantId) where.tenantId = query.tenantId;
    if (query.propertyId) where.propertyId = query.propertyId;
    if (query.agreementId) where.agreementId = query.agreementId;
    if (query.search) where.originalName = { contains: query.search, mode: 'insensitive' };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.document.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: skipOf(query.page, query.limit),
        take: query.limit,
      }),
      this.prisma.document.count({ where }),
    ]);
    return toPage(items.map(present), total, query.page, query.limit);
  }

  async get(id: string, actor: string): Promise<ReturnType<typeof present>> {
    return present(await this.find(id, actor));
  }

  async upload(
    file: UploadedFile | undefined,
    dto: UploadDocumentDto,
    actor: string,
  ): Promise<ReturnType<typeof present>> {
    if (!file) throw new BadRequestException('file is required');
    if (file.size > MAX_UPLOAD_BYTES) throw new BadRequestException('file must be at most 10 MB');
    if (!dto.tenantId && !dto.propertyId && !dto.agreementId) {
      throw new BadRequestException('One of tenantId, propertyId or agreementId is required');
    }
    // Trust file content, not the client-declared MIME type.
    const kind = SIGNATURES.find((s) => s.match(file.buffer));
    if (!kind) throw new BadRequestException('Only PDF, PNG and JPEG files are accepted');
    const { organizationId } = await this.org.resolve(actor);
    await this.assertLinks(dto, organizationId);

    await fs.mkdir(this.root, { recursive: true });
    const storedName = `${randomUUID()}.${kind.ext}`;
    await fs.writeFile(join(this.root, storedName), file.buffer, { mode: 0o600 });
    const created = await this.prisma.document.create({
      data: {
        organizationId,
        type: dto.type,
        originalName: file.originalname.slice(0, 255),
        mimeType: kind.mime,
        sizeBytes: file.size,
        checksum: createHash('sha256').update(file.buffer).digest('hex'),
        filePath: storedName,
        tenantId: dto.tenantId,
        propertyId: dto.propertyId,
        agreementId: dto.agreementId,
        createdBy: actor,
        updatedBy: actor,
      },
    });
    return present(created);
  }

  async read(id: string, actor: string): Promise<{ doc: Document; bytes: Buffer }> {
    const doc = await this.find(id, actor);
    try {
      return { doc, bytes: await fs.readFile(join(this.root, doc.filePath)) };
    } catch {
      throw new NotFoundException('Stored file is missing');
    }
  }

  async remove(id: string, actor: string): Promise<{ done: boolean }> {
    const doc = await this.find(id, actor);
    await this.prisma.document.update({ where: { id }, data: { isDeleted: true, updatedBy: actor } });
    await fs.rm(join(this.root, doc.filePath), { force: true });
    return { done: true };
  }

  private async find(id: string, actor: string): Promise<Document> {
    const { organizationId } = await this.org.resolve(actor);
    const doc = await this.prisma.document.findFirst({ where: { id, isDeleted: false, organizationId } });
    if (!doc) throw new NotFoundException('Document not found');
    return doc;
  }

  private async assertLinks(dto: UploadDocumentDto, organizationId: string): Promise<void> {
    const scoped = { isDeleted: false, organizationId };
    if (dto.tenantId && !(await this.prisma.tenant.count({ where: { id: dto.tenantId, ...scoped } }))) {
      throw new NotFoundException('Tenant not found');
    }
    if (dto.propertyId && !(await this.prisma.property.count({ where: { id: dto.propertyId, ...scoped } }))) {
      throw new NotFoundException('Property not found');
    }
    if (dto.agreementId && !(await this.prisma.agreement.count({ where: { id: dto.agreementId, ...scoped } }))) {
      throw new NotFoundException('Agreement not found');
    }
  }
}
