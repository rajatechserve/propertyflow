import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEmail, IsIn, IsOptional, IsString, IsUUID, Matches, MaxLength, MinLength } from 'class-validator';
import { IsIndianMobile, Trim } from '../../common/utils/validators';

export class CreateInvitationDto {
  @ApiProperty()
  @IsUUID('4')
  tenantId!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Trim()
  @IsEmail()
  @MaxLength(150)
  email?: string;

  @ApiPropertyOptional({ description: 'Defaults to the tenant mobile number; used for WhatsApp delivery' })
  @IsOptional()
  @IsIndianMobile()
  mobileNumber?: string;
}

export class AcceptInvitationDto {
  @ApiProperty()
  @IsString()
  @MinLength(20)
  @MaxLength(200)
  token!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Trim()
  @IsEmail()
  @MaxLength(150)
  email?: string;

  @ApiProperty({ description: '8-72 chars with upper, lower, digit and special character' })
  @IsString()
  @MinLength(8)
  @MaxLength(72)
  @Matches(/(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9])/, {
    message: 'password must contain upper, lower, digit and special characters',
  })
  password!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(120)
  fullName?: string;
}

export class RegisterDeviceDto {
  @ApiProperty()
  @IsString()
  @MinLength(8)
  @MaxLength(500)
  token!: string;

  @ApiProperty({ enum: ['ios', 'android', 'web'] })
  @IsIn(['ios', 'android', 'web'])
  platform!: string;
}
