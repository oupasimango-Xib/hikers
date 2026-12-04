import {
  Controller,
  Post,
  Body,
  Get,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { AuthService } from './auth.service';
import { RequestOtpDto } from './dto/request-otp.dto';
import { VerifyOtpDto } from './dto/verify-otp.dto';
import { RefreshTokenDto } from './dto/refresh-token.dto';
import { JwtAuthGuard } from './jwt-auth.guard';
import { CurrentUser } from './current-user.decorator';
import { User } from '../users/entities/user.entity';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('request-otp')
  @HttpCode(HttpStatus.OK)
  async requestOtp(@Body() dto: RequestOtpDto) {
    return this.authService.requestOtp(dto.phone, dto.role, dto.mode);
  }

  @Post('verify-otp')
  @HttpCode(HttpStatus.OK)
  async verifyOtp(@Body() dto: VerifyOtpDto) {
    return this.authService.verifyOtp(dto.phone, dto.code, dto.name, {
      mode: dto.mode,
      email: dto.email,
      saIdNumber: dto.saIdNumber,
      vehicleMake: dto.vehicleMake,
      vehicleModel: dto.vehicleModel,
      vehiclePlate: dto.vehiclePlate,
      prdpNumber: dto.prdpNumber,
      licenseNumber: dto.licenseNumber,
      vehicleColor: dto.vehicleColor,
      vehicleClass: dto.vehicleClass,
      profilePhotoUrl: dto.profilePhotoUrl,
      idDocumentPhotoUrl: dto.idDocumentPhotoUrl,
      vehiclePhotoUrl: dto.vehiclePhotoUrl,
      subscriptionPlan: dto.subscriptionPlan,
      vehiclePlanType: dto.vehiclePlanType,
      monthlyKmPackage: dto.monthlyKmPackage,
    });
  }

  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  async refresh(@Body() dto: RefreshTokenDto) {
    return this.authService.refreshToken(dto.refreshToken);
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  async getProfile(@CurrentUser() user: User) {
    return user;
  }
}
