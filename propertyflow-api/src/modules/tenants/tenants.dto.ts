import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { IsEmail, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { Transform } from 'class-transformer';
import { IsAadhaar, IsIndianMobile, IsPan, Trim } from '../../common/utils/validators';

const lower = (): PropertyDecorator =>
  Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  );

export class CreateTenantDto {
  @ApiProperty({ example: 'Ravi' })
  @Trim()
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  firstName!: string;

  @ApiProperty({ example: 'Kumar' })
  @Trim()
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  lastName!: string;

  @ApiProperty({ example: '9876543210' })
  @IsIndianMobile()
  mobileNumber!: string;

  @ApiPropertyOptional({ example: 'ravi@example.com' })
  @IsOptional()
  @lower()
  @IsEmail()
  @MaxLength(254)
  email?: string;

  @ApiPropertyOptional({ example: '234523452346' })
  @IsOptional()
  @IsAadhaar()
  aadhaarNumber?: string;

  @ApiPropertyOptional({ example: 'ABCPE1234F' })
  @IsOptional()
  @IsPan()
  panNumber?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(300)
  address?: string;

  @ApiPropertyOptional({ example: '9876500001' })
  @IsOptional()
  @IsIndianMobile()
  emergencyContact?: string;
}

export class UpdateTenantDto extends PartialType(CreateTenantDto) {}
