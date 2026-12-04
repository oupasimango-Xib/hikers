import {
  Controller,
  Get,
  Patch,
  Post,
  Param,
  Body,
  UseGuards,
  Query,
} from '@nestjs/common';
import { UsersService } from './users.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { CurrentUser } from '../auth/current-user.decorator';
import {
  User,
  UserRole,
  UserStatus,
  DriverVerificationStatus,
} from './entities/user.entity';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { RegisterDriverDto } from './dto/register-driver.dto';
import { VerifyDriverDto } from './dto/verify-driver.dto';

@Controller('users')
@UseGuards(JwtAuthGuard)
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get('me')
  async getMyProfile(@CurrentUser() user: User) {
    return this.usersService.findById(user.id);
  }

  @Patch('me')
  async updateMyProfile(
    @CurrentUser('id') userId: string,
    @Body() dto: UpdateProfileDto,
  ) {
    return this.usersService.updateProfile(userId, dto);
  }

  @Post('driver/register')
  async registerAsDriver(
    @CurrentUser('id') userId: string,
    @Body() dto: RegisterDriverDto,
  ) {
    return this.usersService.registerDriverDetails(userId, dto);
  }

  @Get('drivers')
  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.SAFETY_OPS)
  async getDriversList(@Query('status') status?: DriverVerificationStatus) {
    return this.usersService.findAllDrivers(status);
  }

  @Get('passengers')
  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.SAFETY_OPS)
  async getPassengersList() {
    return this.usersService.findAllPassengers();
  }

  @Patch('drivers/:id/verify')
  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.SAFETY_OPS)
  async verifyDriver(
    @Param('id') driverId: string,
    @Body() dto: VerifyDriverDto,
  ) {
    return this.usersService.verifyDriver(driverId, dto);
  }

  @Patch('drivers/:id/subscription')
  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.SAFETY_OPS)
  async updateDriverSubscription(
    @Param('id') driverId: string,
    @Body()
    body: {
      subscriptionPlan?: string;
      subscriptionStatus?: string;
      subscriptionFeeZar?: number;
      extendDays?: number;
      vehiclePlanType?: string;
      monthlyKmPackage?: number;
    },
  ) {
    return this.usersService.updateDriverSubscription(driverId, body);
  }

  @Patch(':id/status')
  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.SAFETY_OPS)
  async setAccountStatus(
    @Param('id') targetUserId: string,
    @Body('status') status: UserStatus,
  ) {
    return this.usersService.setAccountStatus(targetUserId, status);
  }
}
