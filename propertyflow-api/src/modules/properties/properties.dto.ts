import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { PropertyType } from '@prisma/client';
import { IsEnum, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import { IsPincode, Trim } from '../../common/utils/validators';

export class CreatePropertyDto {
  @ApiProperty({ example: 'Green Valley Apartments' })
  @Trim()
  @IsString()
  @MinLength(1)
  @MaxLength(150)
  propertyName!: string;

  @ApiProperty({ enum: PropertyType })
  @IsEnum(PropertyType)
  propertyType!: PropertyType;

  @ApiProperty({ example: '12 MG Road' })
  @Trim()
  @IsString()
  @MinLength(1)
  @MaxLength(300)
  address!: string;

  @ApiProperty({ example: 'Bengaluru' })
  @Trim()
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  city!: string;

  @ApiProperty({ example: 'Karnataka' })
  @Trim()
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  state!: string;

  @ApiProperty({ example: '560001' })
  @IsPincode()
  pincode!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(1000)
  description?: string;
}

export class UpdatePropertyDto extends PartialType(CreatePropertyDto) {}

export class ListPropertiesQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: PropertyType })
  @IsOptional()
  @IsEnum(PropertyType)
  propertyType?: PropertyType;
}
