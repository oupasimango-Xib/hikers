import { ForbiddenException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User, UserRole, DriverVerificationStatus } from '../users/entities/user.entity';

export interface DriverLiveLocation {
  driverId: string;
  driverName: string;
  phone: string;
  lat: number;
  lng: number;
  heading?: number;
  speed?: number;
  vehicleMake: string;
  vehicleModel: string;
  vehiclePlate: string;
  vehicleClass: string;
  isOnline: boolean;
  updatedAt: number;
}

@Injectable()
export class DriversService {
  private readonly logger = new Logger('DriversService');
  private readonly liveLocations = new Map<string, DriverLiveLocation>();

  constructor(
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
  ) {}

  async updateLocation(
    driverId: string,
    lat: number,
    lng: number,
    heading = 0,
    speed = 0,
  ): Promise<DriverLiveLocation> {
    let location = this.liveLocations.get(driverId);
    if (!location) {
      const driver = await this.userRepository.findOne({ where: { id: driverId } });
      location = {
        driverId,
        driverName: driver?.name || 'Driver',
        phone: driver?.phone || '',
        lat,
        lng,
        heading,
        speed,
        vehicleMake: driver?.vehicleMake || 'Toyota',
        vehicleModel: driver?.vehicleModel || 'Corolla',
        vehiclePlate: driver?.vehiclePlate || 'GP 123-456',
        vehicleClass: driver?.vehicleClass || 'standard',
        isOnline: driver?.isOnline ?? true,
        updatedAt: Date.now(),
      };
    } else {
      location.lat = lat;
      location.lng = lng;
      location.heading = heading;
      location.speed = speed;
      location.updatedAt = Date.now();
    }

    this.liveLocations.set(driverId, location);
    return location;
  }

  async setDutyStatus(driverId: string, isOnline: boolean): Promise<User> {
    const driver = await this.userRepository.findOne({ where: { id: driverId } });
    if (!driver) {
      throw new NotFoundException('Driver account not found');
    }
    if (isOnline && driver.verificationStatus !== DriverVerificationStatus.VERIFIED) {
      throw new ForbiddenException(
        'Your driver enrolment is pending admin approval. You cannot go online yet.',
      );
    }

    driver.isOnline = isOnline;
    await this.userRepository.save(driver);

    const location = this.liveLocations.get(driverId);
    if (location) {
      location.isOnline = isOnline;
    }
    return driver;
  }

  async findNearbyDrivers(
    lat: number,
    lng: number,
    radiusKm = 10,
    vehicleClass?: string,
  ): Promise<Array<DriverLiveLocation & { distanceKm: number }>> {
    const nearby: Array<DriverLiveLocation & { distanceKm: number }> = [];

    // Also include any verified online drivers in DB if not yet in cache
    const onlineDrivers = await this.userRepository.find({
      where: {
        role: UserRole.DRIVER,
        isOnline: true,
        verificationStatus: DriverVerificationStatus.VERIFIED,
      },
    });

    for (const driver of onlineDrivers) {
      if (!this.liveLocations.has(driver.id)) {
        // Seed driver location slightly offset from rider for demo/simulation
        this.liveLocations.set(driver.id, {
          driverId: driver.id,
          driverName: driver.name || 'Driver',
          phone: driver.phone,
          lat: lat + (Math.random() - 0.5) * 0.03,
          lng: lng + (Math.random() - 0.5) * 0.03,
          heading: Math.floor(Math.random() * 360),
          speed: 25,
          vehicleMake: driver.vehicleMake || 'Toyota',
          vehicleModel: driver.vehicleModel || 'Quest',
          vehiclePlate: driver.vehiclePlate || 'GP 890-123',
          vehicleClass: driver.vehicleClass || 'standard',
          isOnline: true,
          updatedAt: Date.now(),
        });
      }
    }

    for (const loc of this.liveLocations.values()) {
      if (!loc.isOnline) continue;
      if (vehicleClass && loc.vehicleClass.toLowerCase() !== vehicleClass.toLowerCase()) {
        continue;
      }

      const distance = this.calculateHaversineDistance(lat, lng, loc.lat, loc.lng);
      if (distance <= radiusKm) {
        nearby.push({
          ...loc,
          distanceKm: Number(distance.toFixed(2)),
        });
      }
    }

    return nearby.sort((a, b) => a.distanceKm - b.distanceKm);
  }

  getLiveFleet(): DriverLiveLocation[] {
    return Array.from(this.liveLocations.values());
  }

  async ensureOnlineFleetLoaded(): Promise<DriverLiveLocation[]> {
    if (this.liveLocations.size === 0) {
      await this.findNearbyDrivers(-26.1952, 28.0345, 5000);
    }
    return this.getLiveFleet();
  }

  private calculateHaversineDistance(
    lat1: number,
    lon1: number,
    lat2: number,
    lon2: number,
  ): number {
    const R = 6371; // Earth radius in km
    const dLat = this.deg2rad(lat2 - lat1);
    const dLon = this.deg2rad(lon2 - lon1);
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(this.deg2rad(lat1)) *
        Math.cos(this.deg2rad(lat2)) *
        Math.sin(dLon / 2) *
        Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  }

  private deg2rad(deg: number): number {
    return deg * (Math.PI / 180);
  }
}
