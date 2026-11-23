import {
  Controller,
  Post,
  Get,
  Patch,
  Param,
  Body,
  UseGuards,
  Query,
} from '@nestjs/common';
import { RidesService } from './rides.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CurrentUser } from '../auth/current-user.decorator';
import { User, UserRole } from '../users/entities/user.entity';
import { EstimateFareDto } from './dto/estimate-fare.dto';
import { CreateRideDto } from './dto/create-ride.dto';
import { UpdateRideStatusDto } from './dto/update-ride-status.dto';
import { RideStatus } from './entities/ride.entity';

@Controller('rides')
export class RidesController {
  constructor(private readonly ridesService: RidesService) {}

  @Post('estimate')
  async estimateFare(@Body() dto: EstimateFareDto) {
    return this.ridesService.calculateEstimates(
      dto.originLat,
      dto.originLng,
      dto.destLat,
      dto.destLng,
    );
  }

  @Post()
  @UseGuards(JwtAuthGuard)
  async createRide(
    @CurrentUser('id') passengerId: string,
    @Body() dto: CreateRideDto,
  ) {
    return this.ridesService.createRide(passengerId, dto);
  }

  @Post(':id/accept')
  @UseGuards(JwtAuthGuard)
  async acceptRide(
    @CurrentUser('id') driverId: string,
    @Param('id') rideId: string,
  ) {
    return this.ridesService.acceptRide(driverId, rideId);
  }

  @Patch(':id/status')
  @UseGuards(JwtAuthGuard)
  async updateStatus(
    @Param('id') rideId: string,
    @Body() dto: UpdateRideStatusDto,
  ) {
    return this.ridesService.updateStatus(rideId, dto);
  }

  @Get(':id')
  @UseGuards(JwtAuthGuard)
  async getRide(@Param('id') id: string) {
    return this.ridesService.findById(id);
  }

  @Get()
  @UseGuards(JwtAuthGuard)
  async listRides(
    @Query('status') status?: RideStatus,
    @CurrentUser() user?: User,
  ) {
    const filter: any = {};
    if (status) filter.status = status;
    if (user?.role === UserRole.PASSENGER) filter.passengerId = user.id;
    if (user?.role === UserRole.DRIVER) filter.driverId = user.id;

    return this.ridesService.findAll(filter);
  }
}
