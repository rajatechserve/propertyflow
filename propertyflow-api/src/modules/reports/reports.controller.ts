import { Controller, Get, Param, ParseEnumPipe, Query, Res, StreamableFile } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiParam, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { Response } from 'express';
import { CurrentUser, Roles } from '../../common/decorators';
import { ExportQueryDto, PeriodQueryDto } from '../../common/dto/period-query.dto';
import { ApiErrors } from '../../common/swagger/envelope';
import { AuthUser } from '../../common/types';
import { ReportRow, ReportsService, ReportType } from './reports.service';

const TYPES: ReportType[] = [
  'collection',
  'outstanding',
  'property-performance',
  'income-expense',
  'security-deposits',
];
const typePipe = () => new ParseEnumPipe(Object.fromEntries(TYPES.map((t) => [t, t])));

@ApiTags('reports')
@ApiBearerAuth()
@ApiErrors()
@Roles(Role.ADMIN, Role.MANAGER)
@Controller('reports')
export class ReportsController {
  constructor(private readonly service: ReportsService) {}

  @Get(':type')
  @ApiParam({ name: 'type', enum: TYPES })
  @ApiOperation({ summary: 'Period report rows' })
  rows(
    @Param('type', typePipe()) type: ReportType,
    @Query() query: PeriodQueryDto,
    @CurrentUser() user: AuthUser,
  ): Promise<ReportRow[]> {
    return this.service.rows(type, query, user.id);
  }

  @Get(':type/export')
  @ApiParam({ name: 'type', enum: TYPES })
  @ApiOperation({ summary: 'Download the report as PDF or Excel' })
  async export(
    @Param('type', typePipe()) type: ReportType,
    @Query() query: ExportQueryDto,
    @CurrentUser() user: AuthUser,
    @Res({ passthrough: true }) res: Response,
  ): Promise<StreamableFile> {
    const file = await this.service.export(type, query.format, query, user.id);
    res.set({
      'Content-Type': file.contentType,
      'Content-Disposition': `attachment; filename="${file.filename}"`,
    });
    return new StreamableFile(file.bytes);
  }
}
