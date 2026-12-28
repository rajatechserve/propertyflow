import { Body, Controller, Get, HttpCode, Param, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { CurrentUser, Roles } from '../../common/decorators';
import { uuidPipe } from '../../common/pipes/uuid-param';
import { ApiErrors } from '../../common/swagger/envelope';
import { AuthUser } from '../../common/types';
import { GenerateInvoicesDto, ListInvoicesQueryDto } from './invoices.dto';
import { InvoicesService } from './invoices.service';

@ApiTags('invoices')
@ApiBearerAuth()
@ApiErrors()
@Roles(Role.ADMIN, Role.MANAGER)
@Controller('invoices')
export class InvoicesController {
  constructor(private readonly service: InvoicesService) {}

  @Get()
  @ApiOperation({ summary: 'List invoices (filter by month, year, status)' })
  list(@Query() query: ListInvoicesQueryDto, @CurrentUser() user: AuthUser) {
    return this.service.list(query, user.id);
  }

  @Post('generate')
  @HttpCode(200)
  @ApiOperation({ summary: 'Generate monthly invoices idempotently' })
  generate(@Body() dto: GenerateInvoicesDto, @CurrentUser() user: AuthUser) {
    return this.service.generate(dto, user.id);
  }

  @Get(':id')
  get(@Param('id', uuidPipe()) id: string, @CurrentUser() user: AuthUser) {
    return this.service.get(id, user.id);
  }
}
