import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { CurrentUser, Roles } from '../../common/decorators';
import { uuidPipe } from '../../common/pipes/uuid-param';
import { ApiErrors } from '../../common/swagger/envelope';
import { AuthUser } from '../../common/types';
import { CreateAgreementDto, ListAgreementsQueryDto, UpdateAgreementDto } from './agreements.dto';
import { AgreementsService } from './agreements.service';

@ApiTags('agreements')
@ApiBearerAuth()
@ApiErrors()
@Roles(Role.ADMIN, Role.MANAGER)
@Controller('agreements')
export class AgreementsController {
  constructor(private readonly service: AgreementsService) {}

  @Get()
  @ApiOperation({ summary: 'List agreements' })
  list(@Query() query: ListAgreementsQueryDto, @CurrentUser() user: AuthUser) {
    return this.service.list(query, user.id);
  }

  @Get(':id')
  get(@Param('id', uuidPipe()) id: string, @CurrentUser() user: AuthUser) {
    return this.service.get(id, user.id);
  }

  @Post()
  @ApiOperation({ summary: 'Create an agreement; the unit becomes OCCUPIED' })
  create(@Body() dto: CreateAgreementDto, @CurrentUser() user: AuthUser) {
    return this.service.create(dto, user.id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update an agreement; EXPIRED/TERMINATED frees the unit' })
  update(
    @Param('id', uuidPipe()) id: string,
    @Body() dto: UpdateAgreementDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.service.update(id, dto, user.id);
  }

  @Delete(':id')
  remove(@Param('id', uuidPipe()) id: string, @CurrentUser() user: AuthUser) {
    return this.service.remove(id, user.id);
  }
}
