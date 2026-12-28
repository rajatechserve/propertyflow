import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Property, Role } from '@prisma/client';
import { CurrentUser, Roles } from '../../common/decorators';
import { uuidPipe } from '../../common/pipes/uuid-param';
import { ApiErrors } from '../../common/swagger/envelope';
import { AuthUser, Page } from '../../common/types';
import { CreatePropertyDto, ListPropertiesQueryDto, UpdatePropertyDto } from './properties.dto';
import { PropertiesService } from './properties.service';

@ApiTags('properties')
@ApiBearerAuth()
@ApiErrors()
@Roles(Role.ADMIN, Role.MANAGER)
@Controller('properties')
export class PropertiesController {
  constructor(private readonly service: PropertiesService) {}

  @Get()
  @ApiOperation({ summary: 'List properties (paginated, searchable)' })
  list(
    @Query() query: ListPropertiesQueryDto,
    @CurrentUser() user: AuthUser,
  ): Promise<Page<Property>> {
    return this.service.list(query, user.id);
  }

  @Get(':id')
  get(@Param('id', uuidPipe()) id: string, @CurrentUser() user: AuthUser): Promise<Property> {
    return this.service.get(id, user.id);
  }

  @Post()
  create(@Body() dto: CreatePropertyDto, @CurrentUser() user: AuthUser): Promise<Property> {
    return this.service.create(dto, user.id);
  }

  @Patch(':id')
  update(
    @Param('id', uuidPipe()) id: string,
    @Body() dto: UpdatePropertyDto,
    @CurrentUser() user: AuthUser,
  ): Promise<Property> {
    return this.service.update(id, dto, user.id);
  }

  @Delete(':id')
  remove(@Param('id', uuidPipe()) id: string, @CurrentUser() user: AuthUser) {
    return this.service.remove(id, user.id);
  }
}
