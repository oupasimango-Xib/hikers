import {
  Controller,
  Get,
  Post,
  Body,
  Query,
  UseGuards,
} from '@nestjs/common';
import { DriversService } from './drivers.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CurrentUser } from '../auth/current-user.decorator';
import { User, UserRole } from '../users/entities/user.entity';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { UpdateLocationDto } from './dto/update-location.dto';
import { ToggleDutyDto } from './dto/toggle-duty.dto';

@Controller('drivers')
export class DriversController {
  constructor(private readonly driversService: DriversService) {}

  @Get('nearby')
  async getNearby(
    @Query('lat') lat: number,
    @Query('lng') lng: number,
    @Query('radius') radius = 10,
    @Query('vehicleClass') vehicleClass?: string,
  ) {
    return this.driversService.findNearbyDrivers(
      Number(lat),
      Number(lng),
      Number(radius),
      vehicleClass,
    );
  }

  @Post('location')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.DRIVER)
  async updateLocation(
    @CurrentUser('id') driverId: string,
    @Body() dto: UpdateLocationDto,
  ) {
    return this.driversService.updateLocation(
      driverId,
      dto.lat,
      dto.lng,
      dto.heading,
      dto.speed,
    );
  }

  @Post('toggle-duty')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.DRIVER)
  async toggleDuty(
    @CurrentUser('id') driverId: string,
    @Body() dto: ToggleDutyDto,
  ) {
    return this.driversService.setDutyStatus(driverId, dto.isOnline);
  }

  @Get('fleet')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.SAFETY_OPS)
  async getFleet() {
    return this.driversService.ensureOnlineFleetLoaded();
  }
}
