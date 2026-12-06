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
import { CounterOfferDto } from './dto/counter-offer.dto';
import { SendRideMessageDto, TipRideDto } from './dto/ride-chat.dto';

export interface RoadRouteResult {
  distanceKm: number;
  durationMin: number;
  polyline: Array<[number, number]>; // [lat, lng] pairs
  source: 'osrm' | 'fallback';
}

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

  // Balanced South African ZAR Rate Card (between Bolt/Bro & UberX; 0% driver commission)
  private readonly pricingConfig = {
    [VehicleClass.STANDARD]: {
      displayName: 'HIKERS Standard',
      description: 'Affordable, everyday rides (Polo, Corolla Quest)',
      baseFare: 15.0,
      perKm: 7.5,
      perMin: 1.0,
      minFare: 28.0,
    },
    [VehicleClass.COMFORT]: {
      displayName: 'HIKERS Comfort',
      description: 'Newer vehicles with extra legroom & top drivers',
      baseFare: 22.0,
      perKm: 9.5,
      perMin: 1.25,
      minFare: 40.0,
    },
    [VehicleClass.XL]: {
      displayName: 'HIKERS XL',
      description: '6-seater vans & SUVs for groups or extra luggage',
      baseFare: 30.0,
      perKm: 11.5,
      perMin: 1.5,
      minFare: 55.0,
    },
    [VehicleClass.BAKKIE]: {
      displayName: 'HIKERS Bakkie',
      description: 'South African utility bakkie for moving goods & hardware',
      baseFare: 45.0,
      perKm: 13.0,
      perMin: 1.6,
      minFare: 75.0,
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

  async getRoadRoute(
    originLat: number,
    originLng: number,
    destLat: number,
    destLng: number,
  ): Promise<RoadRouteResult> {
    const fallbackKm = Number(
      this.calculateDistance(originLat, originLng, destLat, destLng).toFixed(2),
    );
    const fallbackDurationMin = Math.max(3, Math.round((fallbackKm / 35) * 60 + 3));
    const fallbackPolyline: Array<[number, number]> = [
      [originLat, originLng],
      [destLat, destLng],
    ];

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 4500);
      const url = `https://router.project-osrm.org/route/v1/driving/${originLng},${originLat};${destLng},${destLat}?overview=full&geometries=geojson`;
      const res = await fetch(url, {
        signal: controller.signal,
        headers: { Accept: 'application/json' },
      });
      clearTimeout(timeout);
      if (!res.ok) {
        return {
          distanceKm: fallbackKm,
          durationMin: fallbackDurationMin,
          polyline: fallbackPolyline,
          source: 'fallback',
        };
      }
      const data = (await res.json()) as {
        code?: string;
        routes?: Array<{
          distance: number;
          duration: number;
          geometry?: { coordinates?: Array<[number, number]> };
        }>;
      };
      const first = data?.routes?.[0];
      if (!first || !Array.isArray(first.geometry?.coordinates)) {
        return {
          distanceKm: fallbackKm,
          durationMin: fallbackDurationMin,
          polyline: fallbackPolyline,
          source: 'fallback',
        };
      }
      const distanceKm = Math.max(1.0, Number((first.distance / 1000).toFixed(2)));
      const durationMin = Math.max(3, Math.round(first.duration / 60));
      // GeoJSON uses [lng, lat]; convert to [lat, lng] for maps
      const rawCoords = first.geometry.coordinates;
      const step = rawCoords.length > 160 ? Math.ceil(rawCoords.length / 160) : 1;
      const polyline: Array<[number, number]> = [];
      for (let i = 0; i < rawCoords.length; i += step) {
        polyline.push([rawCoords[i][1], rawCoords[i][0]]);
      }
      const last = rawCoords[rawCoords.length - 1];
      if (
        polyline.length === 0 ||
        polyline[polyline.length - 1][0] !== last[1] ||
        polyline[polyline.length - 1][1] !== last[0]
      ) {
        polyline.push([last[1], last[0]]);
      }

      return {
        distanceKm,
        durationMin,
        polyline,
        source: 'osrm',
      };
    } catch {
      return {
        distanceKm: fallbackKm,
        durationMin: fallbackDurationMin,
        polyline: fallbackPolyline,
        source: 'fallback',
      };
    }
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
    const recommendedFare = selectedEstimate ? selectedEstimate.fareZar : 45.0;
    const minAllowedOffer = Math.max(25, Math.round(recommendedFare * 0.8));
    const finalFare =
      typeof dto.offeredFare === 'number' && Number.isFinite(dto.offeredFare)
        ? Math.max(minAllowedOffer, Math.round(dto.offeredFare))
        : recommendedFare;
    const distanceKm = selectedEstimate ? selectedEstimate.distanceKm : 5.0;
    const durationMin = selectedEstimate ? selectedEstimate.durationMin : 15;
    const pickupPin = String(Math.floor(1000 + Math.random() * 9000));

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
      pickupPin,
      offeredFare: finalFare,
      counterOffers: [],
      ridePreferences: Array.isArray(dto.ridePreferences) ? dto.ridePreferences.slice(0, 6) : [],
      chatMessages: [],
      driverTipZar: 0,
      fare: finalFare,
      distanceKm,
      durationMin,
      status: RideStatus.PENDING,
      paymentStatus: PaymentStatus.PENDING,
    });

    const savedRide = await this.rideRepository.save(ride);

    // Notify online drivers in the area via WebSocket
    this.driversGateway.broadcast('ride:new_request', {
      rideId: savedRide.id,
      passengerId: passenger.id,
      passengerName: passenger.name,
      originAddress: savedRide.originAddress,
      destAddress: savedRide.destAddress,
      fare: Number(savedRide.fare),
      offeredFare: Number(savedRide.offeredFare ?? savedRide.fare),
      distanceKm: Number(savedRide.distanceKm),
      durationMin: savedRide.durationMin,
      vehicleClass: savedRide.vehicleClass,
      paymentMethod: savedRide.paymentMethod,
      ridePreferences: savedRide.ridePreferences ?? [],
      originLat: Number(savedRide.originLat),
      originLng: Number(savedRide.originLng),
      destLat: Number(savedRide.destLat),
      destLng: Number(savedRide.destLng),
      pickupPhotoUrl: savedRide.pickupPhotoUrl,
      passengerProfilePhotoUrl: passenger.profilePhotoUrl,
      createdAt: savedRide.createdAt,
    });

    // Notify admin dispatch (include passenger details so Admin Web & Mobile display the real name immediately)
    this.driversGateway.emitToRoom('admin:dashboard', 'ride:created', {
      ...savedRide,
      passenger: {
        id: passenger.id,
        name: passenger.name,
        phone: passenger.phone,
      },
    });

    return savedRide;
  }

  async adminAssignDriver(rideId: string, driverId: string): Promise<Ride> {
    const ride = await this.findById(rideId);
    if (ride.status !== RideStatus.PENDING && ride.status !== RideStatus.MATCHED) {
      throw new BadRequestException('Only pending or matched rides can be manually dispatched.');
    }
    const driver = await this.userRepository.findOne({ where: { id: driverId } });
    if (!driver || driver.role !== UserRole.DRIVER) {
      throw new BadRequestException('Selected user is not a valid driver.');
    }
    if (driver.verificationStatus !== DriverVerificationStatus.VERIFIED) {
      throw new BadRequestException('Selected driver must be verified before dispatch.');
    }

    ride.driverId = driver.id;
    ride.driver = driver;
    ride.status = RideStatus.MATCHED;
    const updated = await this.rideRepository.save(ride);

    const matchedPayload = {
      rideId: updated.id,
      driverId: driver.id,
      driverName: driver.name,
      driverPhone: driver.phone,
      vehiclePlate: driver.vehiclePlate || 'GP 849-210',
      vehicleModel: `${driver.vehicleMake || 'Toyota'} ${driver.vehicleModel || 'Corolla Quest'}`.trim(),
      rating: Number(driver.rating || 4.9),
      fare: Number(updated.fare),
      pickupPin: updated.pickupPin,
      originAddress: updated.originAddress,
      destAddress: updated.destAddress,
      assignedByAdmin: true,
    };

    this.driversGateway.emitToRoom(`rider:${ride.passengerId}`, 'ride:matched', matchedPayload);
    this.driversGateway.emitToRoom(`ride:${ride.id}`, 'ride:matched', matchedPayload);
    this.driversGateway.emitToRoom(`driver:${driver.id}`, 'ride:matched', {
      ...matchedPayload,
      pickupPin: undefined,
      passengerName: ride.passenger?.name || 'Passenger',
      passengerPhone: ride.passenger?.phone,
    });
    this.driversGateway.broadcast('ride:taken', { rideId: updated.id, driverId: driver.id });
    this.driversGateway.emitToRoom('admin:dashboard', 'ride:status_changed', updated);

    return updated;
  }

  async submitCounterOffer(
    driverId: string,
    rideId: string,
    dto: CounterOfferDto,
  ): Promise<Ride> {
    const ride = await this.findById(rideId);
    if (ride.status !== RideStatus.PENDING) {
      throw new BadRequestException('This ride is no longer open for counter-offers.');
    }

    const driver = await this.userRepository.findOne({ where: { id: driverId } });
    if (!driver || driver.role !== UserRole.DRIVER) {
      throw new BadRequestException('Invalid driver account.');
    }
    if (driver.verificationStatus !== DriverVerificationStatus.VERIFIED) {
      throw new ForbiddenException('Only admin-verified drivers can submit fare offers.');
    }

    const existing = Array.isArray(ride.counterOffers) ? [...ride.counterOffers] : [];
    const filtered = existing.filter((o) => o.driverId !== driverId);
    const offer = {
      id: `offer-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      driverId: driver.id,
      driverName: driver.name,
      driverPhone: driver.phone,
      vehiclePlate: driver.vehiclePlate || 'GP 849-210',
      vehicleModel: `${driver.vehicleMake || 'Toyota'} ${driver.vehicleModel || 'Corolla Quest'}`.trim(),
      rating: Number(driver.rating || 4.9),
      offeredFare: Math.round(dto.offeredFare),
      etaMin: Math.max(2, Math.round(dto.etaMin ?? 4)),
      createdAt: new Date().toISOString(),
    };
    ride.counterOffers = [offer, ...filtered];
    const updated = await this.rideRepository.save(ride);

    const eventPayload = {
      rideId: updated.id,
      offer,
      counterOffers: updated.counterOffers,
    };
    this.driversGateway.emitToRoom(`rider:${ride.passengerId}`, 'ride:counter_offer', eventPayload);
    this.driversGateway.emitToRoom(`ride:${ride.id}`, 'ride:counter_offer', eventPayload);
    this.driversGateway.emitToRoom('admin:dashboard', 'ride:counter_offer', eventPayload);

    return updated;
  }

  async acceptCounterOffer(
    passengerId: string,
    rideId: string,
    offerId: string,
  ): Promise<Ride> {
    const ride = await this.findById(rideId);
    if (ride.passengerId !== passengerId) {
      throw new ForbiddenException('Only the requesting passenger can accept a driver offer.');
    }
    if (ride.status !== RideStatus.PENDING) {
      throw new BadRequestException('This ride has already been matched or closed.');
    }

    const offers = Array.isArray(ride.counterOffers) ? ride.counterOffers : [];
    const selected = offers.find((o) => o.id === offerId || o.driverId === offerId);
    if (!selected) {
      throw new NotFoundException('Driver offer not found.');
    }

    const driver = await this.userRepository.findOne({ where: { id: selected.driverId } });
    if (!driver || driver.verificationStatus !== DriverVerificationStatus.VERIFIED) {
      throw new BadRequestException('Selected driver is no longer available.');
    }

    ride.driverId = driver.id;
    ride.driver = driver;
    ride.fare = selected.offeredFare;
    ride.status = RideStatus.MATCHED;

    const updated = await this.rideRepository.save(ride);

    const matchedPayload = {
      rideId: updated.id,
      driverId: driver.id,
      driverName: driver.name,
      driverPhone: driver.phone,
      vehiclePlate: driver.vehiclePlate || selected.vehiclePlate,
      vehicleModel: `${driver.vehicleMake || 'Toyota'} ${driver.vehicleModel || 'Corolla Quest'}`.trim(),
      rating: Number(driver.rating || 4.9),
      fare: Number(updated.fare),
      pickupPin: updated.pickupPin,
      originAddress: updated.originAddress,
      destAddress: updated.destAddress,
    };

    this.driversGateway.emitToRoom(`rider:${ride.passengerId}`, 'ride:matched', matchedPayload);
    this.driversGateway.emitToRoom(`ride:${ride.id}`, 'ride:matched', matchedPayload);
    // Notify driver (omit pickupPin so driver must verify it in person from passenger)
    this.driversGateway.emitToRoom(`driver:${driver.id}`, 'ride:matched', {
      ...matchedPayload,
      pickupPin: undefined,
      passengerName: ride.passenger?.name || 'Passenger',
      passengerPhone: ride.passenger?.phone,
    });
    this.driversGateway.broadcast('ride:taken', { rideId: updated.id, driverId: driver.id });
    this.driversGateway.emitToRoom('admin:dashboard', 'ride:status_changed', updated);

    return updated;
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

    const matchedPayload = {
      rideId: updated.id,
      driverId: driver.id,
      driverName: driver.name,
      driverPhone: driver.phone,
      vehiclePlate: driver.vehiclePlate || 'GP 849-210',
      vehicleModel: `${driver.vehicleMake || 'Toyota'} ${driver.vehicleModel || 'Corolla Quest'}`.trim(),
      rating: Number(driver.rating || 4.9),
      fare: Number(updated.fare),
      pickupPin: updated.pickupPin,
    };

    // Alert rider, ride room, other drivers, and live dashboard
    this.driversGateway.emitToRoom(`rider:${ride.passengerId}`, 'ride:matched', matchedPayload);
    this.driversGateway.emitToRoom(`ride:${ride.id}`, 'ride:matched', matchedPayload);
    this.driversGateway.broadcast('ride:taken', { rideId: updated.id, driverId: driver.id });
    this.driversGateway.emitToRoom('admin:dashboard', 'ride:status_changed', updated);

    return updated;
  }

  async updateStatus(
    rideId: string,
    dto: UpdateRideStatusDto,
    actor?: User,
  ): Promise<Ride> {
    const ride = await this.findById(rideId);

    const isAdmin =
      actor?.role === UserRole.ADMIN || actor?.role === UserRole.SAFETY_OPS;

    if (actor) {
      const isAssignedDriver = actor.role === UserRole.DRIVER && ride.driverId === actor.id;
      const isPassengerCancelling =
        actor.role === UserRole.PASSENGER &&
        ride.passengerId === actor.id &&
        dto.status === RideStatus.CANCELLED;

      if (!isAdmin && !isAssignedDriver && !isPassengerCancelling) {
        throw new ForbiddenException('You do not have permission to update this ride status.');
      }
    }

    // Enforce real 4-digit Pickup PIN verification before driver can start a trip
    if (
      dto.status === RideStatus.IN_PROGRESS &&
      ride.pickupPin &&
      !isAdmin &&
      actor?.role === UserRole.DRIVER
    ) {
      if (!dto.pickupPin || dto.pickupPin.trim() !== ride.pickupPin.trim()) {
        throw new BadRequestException(
          'Invalid 4-digit Pickup PIN. Ask the passenger for their HIKERS trip PIN to start.',
        );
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

  async sendMessage(
    rideId: string,
    actor: User,
    dto: SendRideMessageDto,
  ) {
    const ride = await this.findById(rideId);
    const isAdmin =
      actor.role === UserRole.ADMIN || actor.role === UserRole.SAFETY_OPS;
    if (!isAdmin && ride.passengerId !== actor.id && ride.driverId !== actor.id) {
      throw new ForbiddenException('Only participants on this ride can send chat messages.');
    }

    const senderRole: 'passenger' | 'driver' =
      actor.role === UserRole.DRIVER ? 'driver' : 'passenger';
    const message = {
      id: `msg-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      rideId: ride.id,
      senderId: actor.id,
      senderRole,
      senderName: actor.name || (senderRole === 'driver' ? 'Driver' : 'Passenger'),
      text: dto.text.trim(),
      createdAt: new Date().toISOString(),
    };

    const existing = Array.isArray(ride.chatMessages) ? [...ride.chatMessages] : [];
    ride.chatMessages = [...existing, message].slice(-100);
    await this.rideRepository.save(ride);

    this.driversGateway.emitToRoom(`ride:${ride.id}`, 'ride:message', message);
    this.driversGateway.emitToRoom(`rider:${ride.passengerId}`, 'ride:message', message);
    if (ride.driverId) {
      this.driversGateway.emitToRoom(`driver:${ride.driverId}`, 'ride:message', message);
    }

    return message;
  }

  async getMessages(rideId: string, actor: User) {
    const ride = await this.findByIdForUser(rideId, actor);
    return Array.isArray(ride.chatMessages) ? ride.chatMessages : [];
  }

  async tipAndRateRide(rideId: string, passengerId: string, dto: TipRideDto): Promise<Ride> {
    const ride = await this.findById(rideId);
    if (ride.passengerId !== passengerId) {
      throw new ForbiddenException('Only the passenger on this ride can rate or tip the driver.');
    }
    ride.driverTipZar = Number(dto.tipZar.toFixed(2));
    if (dto.rating) {
      ride.passengerRating = dto.rating;
    }
    const updated = await this.rideRepository.save(ride);

    if (ride.driverId) {
      this.driversGateway.emitToRoom(`driver:${ride.driverId}`, 'ride:tip_received', {
        rideId: updated.id,
        tipZar: Number(updated.driverTipZar),
        rating: updated.passengerRating ?? 5,
        passengerName: ride.passenger?.name || 'Passenger',
      });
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
    // Multiply straight-line Haversine by 1.25x to match real South African road distance
    return Math.max(1.5, R * c * 1.25);
  }
}
