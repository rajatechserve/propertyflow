import { Global, Module } from '@nestjs/common';
import { OrganizationContextService } from './organization-context.service';
import { OrganizationsController } from './organizations.controller';
import { OrganizationsService } from './organizations.service';

@Global()
@Module({
  controllers: [OrganizationsController],
  providers: [OrganizationsService, OrganizationContextService],
  exports: [OrganizationContextService],
})
export class OrganizationsModule {}
