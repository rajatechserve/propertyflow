import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Tenant, Role } from '@prisma/client';
import { CurrentUser, Roles } from '../../common/decorators';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import { uuidPipe } from '../../common/pipes/uuid-param';
import { ApiErrors } from '../../common/swagger/envelope';
import { AuthUser, Page } from '../../common/types';
import { CreateTenantDto, UpdateTenantDto } from './tenants.dto';
import { TenantsService } from './tenants.service';

@ApiTags('tenants')
@ApiBearerAuth()
@ApiErrors()
@Roles(Role.ADMIN, Role.MANAGER)
@Controller('tenants')
export class TenantsController {
  constructor(private readonly service: TenantsService) {}

  @Get()
  @ApiOperation({ summary: 'List tenants (paginated, searchable)' })
  list(@Query() query: PaginationQueryDto, @CurrentUser() user: AuthUser): Promise<Page<Tenant>> {
    return this.service.list(query, user.id);
  }

  @Get(':id')
  get(@Param('id', uuidPipe()) id: string, @CurrentUser() user: AuthUser): Promise<Tenant> {
    return this.service.get(id, user.id);
  }

  @Post()
  create(@Body() dto: CreateTenantDto, @CurrentUser() user: AuthUser): Promise<Tenant> {
    return this.service.create(dto, user.id);
  }

  @Patch(':id')
  update(
    @Param('id', uuidPipe()) id: string,
    @Body() dto: UpdateTenantDto,
    @CurrentUser() user: AuthUser,
  ): Promise<Tenant> {
    return this.service.update(id, dto, user.id);
  }

  @Delete(':id')
  remove(@Param('id', uuidPipe()) id: string, @CurrentUser() user: AuthUser) {
    return this.service.remove(id, user.id);
  }
}
