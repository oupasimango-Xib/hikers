import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
  Logger,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  Ride,
  RideStatus,
  VehicleClass,
  PaymentStatus,
} from './entities/ride.entity';
import {
  User,
  UserRole,
  DriverVerificationStatus,
} from '../users/entities/user.entity';
import { DriversGateway } from '../drivers/drivers.gateway';
import { CreateRideDto } from './dto/create-ride.dto';
import { UpdateRideStatusDto } from './dto/update-ride-status.dto';

export interface FareCalculation {
  vehicleClass: VehicleClass;
  displayName: string;
  description: string;
  fareZar: number;
  distanceKm: number;
  durationMin: number;
}

@Injectable()
export class RidesService {
  private readonly logger = new Logger('RidesService');

  // Rates in South African Rand (ZAR)
  private readonly pricingConfig = {
    [VehicleClass.STANDARD]: {
      displayName: 'HIKERS Standard',
      description: 'Affordable, everyday rides (Polo, Corolla Quest)',
      baseFare: 25.0,
      perKm: 8.5,
      perMin: 1.2,
      minFare: 35.0,
    },
    [VehicleClass.COMFORT]: {
      displayName: 'HIKERS Comfort',
      description: 'Newer vehicles with extra legroom & top drivers',
      baseFare: 35.0,
      perKm: 11.0,
      perMin: 1.5,
      minFare: 50.0,
    },
    [VehicleClass.XL]: {
      displayName: 'HIKERS XL',
      description: '6-seater vans & SUVs for groups or extra luggage',
      baseFare: 45.0,
      perKm: 14.0,
      perMin: 1.8,
      minFare: 65.0,
    },
    [VehicleClass.BAKKIE]: {
      displayName: 'HIKERS Bakkie',
      description: 'South African utility bakkie for moving goods & hardware',
      baseFare: 65.0,
      perKm: 16.5,
      perMin: 2.0,
      minFare: 85.0,
    },
  };

  constructor(
    @InjectRepository(Ride)
    private readonly rideRepository: Repository<Ride>,
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    private readonly driversGateway: DriversGateway,
  ) {}

  calculateEstimates(
    originLat: number,
    originLng: number,
    destLat: number,
    destLng: number,
  ): FareCalculation[] {
    const distanceKm = Number(
      this.calculateDistance(originLat, originLng, destLat, destLng).toFixed(2),
    );
    // Average urban speed ~35 km/h + 3 min pickup buffer
    const durationMin = Math.max(3, Math.round((distanceKm / 35) * 60 + 3));

    return Object.entries(this.pricingConfig).map(([vClass, config]) => {
      const calculated =
        config.baseFare + distanceKm * config.perKm + durationMin * config.perMin;
      const fareZar = Math.max(config.minFare, Math.round(calculated));

      return {
        vehicleClass: vClass as VehicleClass,
        displayName: config.displayName,
        description: config.description,
        fareZar,
        distanceKm,
        durationMin,
      };
    });
  }

  async createRide(passengerId: string, dto: CreateRideDto): Promise<Ride> {
    const passenger = await this.userRepository.findOne({ where: { id: passengerId } });
    if (!passenger) {
      throw new NotFoundException('Passenger account not found');
    }
    if (
      !passenger.photoVerified ||
      !passenger.profilePhotoUrl ||
      !passenger.idDocumentPhotoUrl ||
      passenger.verificationStatus !== DriverVerificationStatus.VERIFIED
    ) {
      throw new ForbiddenException(
        'Account verification required. Please take your live selfie and upload your SA ID picture before requesting a ride.',
      );
    }

    const estimates = this.calculateEstimates(
      dto.originLat,
      dto.originLng,
      dto.destLat,
      dto.destLng,
    );
    const selectedEstimate = estimates.find((e) => e.vehicleClass === dto.vehicleClass);
    const fare = selectedEstimate ? selectedEstimate.fareZar : 45.0;
    const distanceKm = selectedEstimate ? selectedEstimate.distanceKm : 5.0;
    const durationMin = selectedEstimate ? selectedEstimate.durationMin : 15;

    const ride = this.rideRepository.create({
      passengerId,
      originLat: dto.originLat,
      originLng: dto.originLng,
      originAddress: dto.originAddress,
      destLat: dto.destLat,
      destLng: dto.destLng,
      destAddress: dto.destAddress,
      vehicleClass: dto.vehicleClass,
      paymentMethod: dto.paymentMethod,
      pickupPhotoUrl: dto.pickupPhotoUrl,
      fare,
      distanceKm,
      durationMin,
      status: RideStatus.PENDING,
      paymentStatus: PaymentStatus.PENDING,
    });

    const savedRide = await this.rideRepository.save(ride);

    // Notify online drivers in the area via WebSocket
    this.driversGateway.broadcast('ride:new_request', {
      rideId: savedRide.id,
      originAddress: savedRide.originAddress,
      destAddress: savedRide.destAddress,
      fare: savedRide.fare,
      distanceKm: savedRide.distanceKm,
      vehicleClass: savedRide.vehicleClass,
      originLat: savedRide.originLat,
      originLng: savedRide.originLng,
      destLat: savedRide.destLat,
      destLng: savedRide.destLng,
      pickupPhotoUrl: savedRide.pickupPhotoUrl,
      passengerProfilePhotoUrl: passenger.profilePhotoUrl,
    });

    // Notify admin dispatch
    this.driversGateway.emitToRoom('admin:dashboard', 'ride:created', savedRide);

    return savedRide;
  }

  async acceptRide(driverId: string, rideId: string): Promise<Ride> {
    const ride = await this.findById(rideId);
    if (ride.status !== RideStatus.PENDING) {
      throw new BadRequestException('This ride is no longer available');
    }

    const driver = await this.userRepository.findOne({ where: { id: driverId } });
    if (!driver || driver.role !== UserRole.DRIVER) {
      throw new BadRequestException('Invalid driver');
    }
    if (driver.verificationStatus !== DriverVerificationStatus.VERIFIED) {
      throw new ForbiddenException('Only admin-verified drivers can accept rides.');
    }

    ride.driverId = driverId;
    ride.driver = driver;
    ride.status = RideStatus.MATCHED;

    const updated = await this.rideRepository.save(ride);

    // Alert rider and live dashboard
    this.driversGateway.emitToRoom(`rider:${ride.passengerId}`, 'ride:matched', {
      rideId: updated.id,
      driverName: driver.name,
      driverPhone: driver.phone,
      vehiclePlate: driver.vehiclePlate,
      vehicleModel: `${driver.vehicleMake} ${driver.vehicleModel}`,
      rating: driver.rating,
    });

    this.driversGateway.emitToRoom('admin:dashboard', 'ride:status_changed', updated);

    return updated;
  }

  async updateStatus(
    rideId: string,
    dto: UpdateRideStatusDto,
    actor?: User,
  ): Promise<Ride> {
    const ride = await this.findById(rideId);

    if (actor) {
      const isAdmin = actor.role === UserRole.ADMIN || actor.role === UserRole.SAFETY_OPS;
      const isAssignedDriver = actor.role === UserRole.DRIVER && ride.driverId === actor.id;
      const isPassengerCancelling =
        actor.role === UserRole.PASSENGER &&
        ride.passengerId === actor.id &&
        dto.status === RideStatus.CANCELLED;

      if (!isAdmin && !isAssignedDriver && !isPassengerCancelling) {
        throw new ForbiddenException('You do not have permission to update this ride status.');
      }
    }

    ride.status = dto.status;
    if (dto.cancellationReason) {
      ride.cancellationReason = dto.cancellationReason;
    }

    if (dto.status === RideStatus.IN_PROGRESS && !ride.startedAt) {
      ride.startedAt = new Date();
    } else if (dto.status === RideStatus.COMPLETED) {
      ride.completedAt = new Date();
      ride.paymentStatus = PaymentStatus.PAID;
    }

    const updated = await this.rideRepository.save(ride);

    // Notify connected parties
    this.driversGateway.emitToRoom(`ride:${rideId}`, 'ride:status_changed', updated);
    this.driversGateway.emitToRoom(`rider:${ride.passengerId}`, 'ride:status_changed', updated);
    if (ride.driverId) {
      this.driversGateway.emitToRoom(`driver:${ride.driverId}`, 'ride:status_changed', updated);
    }
    this.driversGateway.emitToRoom('admin:dashboard', 'ride:status_changed', updated);

    return updated;
  }

  async findById(id: string): Promise<Ride> {
    const ride = await this.rideRepository.findOne({
      where: { id },
      relations: ['passenger', 'driver'],
    });
    if (!ride) {
      throw new NotFoundException(`Ride #${id} not found`);
    }
    return ride;
  }

  async findByIdForUser(id: string, user: User): Promise<Ride> {
    const ride = await this.findById(id);
    const isAdmin = user.role === UserRole.ADMIN || user.role === UserRole.SAFETY_OPS;
    if (!isAdmin && ride.passengerId !== user.id && ride.driverId !== user.id) {
      throw new ForbiddenException('Access denied for this ride.');
    }
    return ride;
  }

  async findAll(
    options?: { status?: RideStatus; passengerId?: string; driverId?: string },
    actor?: User,
  ): Promise<Ride[]> {
    if (
      actor?.role === UserRole.DRIVER &&
      options?.status === RideStatus.PENDING &&
      actor.verificationStatus !== DriverVerificationStatus.VERIFIED
    ) {
      throw new ForbiddenException('Driver enrolment pending admin approval.');
    }

    const where: any = {};
    if (options?.status) where.status = options.status;
    if (options?.passengerId) where.passengerId = options.passengerId;
    if (options?.driverId) where.driverId = options.driverId;

    return this.rideRepository.find({
      where,
      relations: ['passenger', 'driver'],
      order: { createdAt: 'DESC' },
      take: 50,
    });
  }

  private calculateDistance(
    lat1: number,
    lon1: number,
    lat2: number,
    lon2: number,
  ): number {
    const R = 6371;
    const dLat = (lat2 - lat1) * (Math.PI / 180);
    const dLon = (lon2 - lon1) * (Math.PI / 180);
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(lat1 * (Math.PI / 180)) *
        Math.cos(lat2 * (Math.PI / 180)) *
        Math.sin(dLon / 2) *
        Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  }
}
