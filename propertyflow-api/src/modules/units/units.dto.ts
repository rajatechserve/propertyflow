import { ApiProperty, ApiPropertyOptional, OmitType, PartialType } from '@nestjs/swagger';
import { UnitStatus } from '@prisma/client';
import { Type } from 'class-transformer';
import { IsEnum, IsInt, IsOptional, IsString, IsUUID, Max, MaxLength, Min, MinLength } from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import { IsMoney, Trim } from '../../common/utils/validators';

export class CreateUnitDto {
  @ApiProperty()
  @IsUUID('4')
  propertyId!: string;

  @ApiProperty({ example: 'A-101' })
  @Trim()
  @IsString()
  @MinLength(1)
  @MaxLength(50)
  unitNumber!: string;

  @ApiPropertyOptional({ example: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(-5)
  @Max(200)
  floor?: number;

  @ApiProperty({ example: '18000.00' })
  @IsMoney(true)
  rentAmount!: string;

  @ApiPropertyOptional({ example: '1500.00' })
  @IsOptional()
  @IsMoney()
  maintenanceAmount?: string;
}

export class UpdateUnitDto extends PartialType(OmitType(CreateUnitDto, ['propertyId'] as const)) {}

export class ListUnitsQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID('4')
  propertyId?: string;

  @ApiPropertyOptional({ enum: UnitStatus })
  @IsOptional()
  @IsEnum(UnitStatus)
  status?: UnitStatus;
}
