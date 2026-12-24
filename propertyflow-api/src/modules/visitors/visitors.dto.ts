import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { VisitorStatus } from '@prisma/client';
import { IsEnum, IsOptional, IsString, IsUUID, MaxLength, MinLength } from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import { IsIndianMobile, Trim } from '../../common/utils/validators';

export class CreateVisitorDto {
  @ApiProperty()
  @IsUUID('4')
  propertyId!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID('4')
  unitId?: string;

  @ApiProperty({ example: 'Visitor name' })
  @Trim()
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  visitorName!: string;

  @ApiPropertyOptional({ example: '9876543210' })
  @IsOptional()
  @IsIndianMobile()
  mobileNumber?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(250)
  purpose?: string;
}

export class ListVisitorsQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID('4')
  propertyId?: string;

  @ApiPropertyOptional({ enum: VisitorStatus })
  @IsOptional()
  @IsEnum(VisitorStatus)
  status?: VisitorStatus;
}
