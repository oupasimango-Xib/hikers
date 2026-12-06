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
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { CurrentUser } from '../auth/current-user.decorator';
import { User, UserRole } from '../users/entities/user.entity';
import { EstimateFareDto } from './dto/estimate-fare.dto';
import { CreateRideDto } from './dto/create-ride.dto';
import { UpdateRideStatusDto } from './dto/update-ride-status.dto';
import { AcceptOfferDto, CounterOfferDto } from './dto/counter-offer.dto';
import { SendRideMessageDto, TipRideDto } from './dto/ride-chat.dto';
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

  @Post('route')
  async getRoadRoute(@Body() dto: EstimateFareDto) {
    return this.ridesService.getRoadRoute(
      dto.originLat,
      dto.originLng,
      dto.destLat,
      dto.destLng,
    );
  }

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.PASSENGER)
  async createRide(
    @CurrentUser('id') passengerId: string,
    @Body() dto: CreateRideDto,
  ) {
    return this.ridesService.createRide(passengerId, dto);
  }

  @Post(':id/offer')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.DRIVER)
  async submitCounterOffer(
    @CurrentUser('id') driverId: string,
    @Param('id') rideId: string,
    @Body() dto: CounterOfferDto,
  ) {
    return this.ridesService.submitCounterOffer(driverId, rideId, dto);
  }

  @Post(':id/accept-offer')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.PASSENGER)
  async acceptCounterOffer(
    @CurrentUser('id') passengerId: string,
    @Param('id') rideId: string,
    @Body() dto: AcceptOfferDto,
  ) {
    return this.ridesService.acceptCounterOffer(passengerId, rideId, dto.offerId);
  }

  @Post(':id/accept')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.DRIVER)
  async acceptRide(
    @CurrentUser('id') driverId: string,
    @Param('id') rideId: string,
  ) {
    return this.ridesService.acceptRide(driverId, rideId);
  }

  @Post(':id/assign-driver')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.SAFETY_OPS)
  async adminAssignDriver(
    @Param('id') rideId: string,
    @Body() body: { driverId: string },
  ) {
    return this.ridesService.adminAssignDriver(rideId, body.driverId);
  }

  @Patch(':id/status')
  @UseGuards(JwtAuthGuard)
  async updateStatus(
    @Param('id') rideId: string,
    @Body() dto: UpdateRideStatusDto,
    @CurrentUser() user: User,
  ) {
    return this.ridesService.updateStatus(rideId, dto, user);
  }

  @Post(':id/messages')
  @UseGuards(JwtAuthGuard)
  async sendMessage(
    @Param('id') rideId: string,
    @Body() dto: SendRideMessageDto,
    @CurrentUser() user: User,
  ) {
    return this.ridesService.sendMessage(rideId, user, dto);
  }

  @Get(':id/messages')
  @UseGuards(JwtAuthGuard)
  async getMessages(@Param('id') rideId: string, @CurrentUser() user: User) {
    return this.ridesService.getMessages(rideId, user);
  }

  @Post(':id/tip')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.PASSENGER)
  async tipAndRateRide(
    @Param('id') rideId: string,
    @CurrentUser('id') passengerId: string,
    @Body() dto: TipRideDto,
  ) {
    return this.ridesService.tipAndRateRide(rideId, passengerId, dto);
  }

  @Get(':id')
  @UseGuards(JwtAuthGuard)
  async getRide(@Param('id') id: string, @CurrentUser() user: User) {
    return this.ridesService.findByIdForUser(id, user);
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
    if (user?.role === UserRole.DRIVER && status !== RideStatus.PENDING) {
      filter.driverId = user.id;
    }

    return this.ridesService.findAll(filter, user);
  }
}
