import { Body, Controller, Get, HttpCode, Post, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';
import { CurrentUser, Public } from '../../common/decorators';
import { ApiEnvelope, ApiErrors } from '../../common/swagger/envelope';
import { AuthUser } from '../../common/types';
import { AuthService } from './auth.service';
import {
  ChangePasswordDto,
  LoginDto,
  LoginResponseDto,
  MessageDto,
  ProfileDto,
} from './dto/auth.dto';
import { extractBearer } from './jwt-auth.guard';

@ApiTags('auth')
@ApiErrors()
@Controller('auth')
export class AuthController {
  constructor(private readonly service: AuthService) {}

  @Public()
  @Post('login')
  @HttpCode(200)
  @ApiOperation({ summary: 'Authenticate with email and password (no self-registration)' })
  @ApiBody({ type: LoginDto })
  @ApiEnvelope(LoginResponseDto)
  login(@Body() dto: LoginDto): Promise<{ accessToken: string; user: AuthUser }> {
    return this.service.login(dto);
  }

  @ApiBearerAuth()
  @Get('profile')
  @ApiOperation({ summary: 'Current authenticated user' })
  @ApiEnvelope(ProfileDto)
  profile(@CurrentUser() user: AuthUser): Promise<AuthUser & { fullName: string | null }> {
    return this.service.profile(user.id);
  }

  @ApiBearerAuth()
  @Post('logout')
  @HttpCode(200)
  @ApiOperation({ summary: 'Revoke the presented access token server-side' })
  @ApiEnvelope(MessageDto)
  logout(@Req() request: Request): Promise<{ done: boolean }> {
    return this.service.logout(extractBearer(request) as string);
  }

  @ApiBearerAuth()
  @Post('change-password')
  @HttpCode(200)
  @ApiOperation({ summary: 'Change password; invalidates every previously issued token' })
  @ApiEnvelope(MessageDto)
  changePassword(
    @CurrentUser() user: AuthUser,
    @Body() dto: ChangePasswordDto,
  ): Promise<{ done: boolean }> {
    return this.service.changePassword(user.id, dto);
  }
}