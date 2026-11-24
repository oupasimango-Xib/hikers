import { NestFactory } from '@nestjs/core';
import { Logger } from '@nestjs/common';
import { AppModule } from './app.module';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  User,
  UserRole,
  UserStatus,
  DriverVerificationStatus,
} from './users/entities/user.entity';
import {
  Ride,
  RideStatus,
  VehicleClass,
  PaymentMethod,
  PaymentStatus,
} from './rides/entities/ride.entity';
import {
  Payment,
  PaymentGateway,
  PaymentTransactionStatus,
} from './payments/entities/payment.entity';
import {
  SafetyAlert,
  AlertSeverity,
  AlertStatus,
} from './safety/entities/safety-alert.entity';

async function seed() {
  const logger = new Logger('DatabaseSeed');
  logger.log('🌱 Starting HIKERS South Africa database seed...');

  const app = await NestFactory.createApplicationContext(AppModule);

  const userRepo = app.get<Repository<User>>(getRepositoryToken(User));
  const rideRepo = app.get<Repository<Ride>>(getRepositoryToken(Ride));
  const paymentRepo = app.get<Repository<Payment>>(getRepositoryToken(Payment));
  const alertRepo = app.get<Repository<SafetyAlert>>(getRepositoryToken(SafetyAlert));

  // 1. Seed System Admin & Safety Dispatch
  const adminPhone = '+27820000001';
  let admin = await userRepo.findOne({ where: { phone: adminPhone } });
  if (!admin) {
    admin = userRepo.create({
      phone: adminPhone,
      name: 'HIKERS Safety Command',
      email: 'dispatch@hikers.co.za',
      role: UserRole.SAFETY_OPS,
      status: UserStatus.ACTIVE,
    });
    await userRepo.save(admin);
    logger.log('✅ Created Safety Command Admin user');
  }

  // 2. Seed Verified Active Drivers (Johannesburg & Cape Town)
  const driversData = [
    {
      phone: '+27821110001',
      name: 'Sipho Ndlovu',
      email: 'sipho.ndlovu@gmail.com',
      role: UserRole.DRIVER,
      status: UserStatus.ACTIVE,
      verificationStatus: DriverVerificationStatus.VERIFIED,
      licenseNumber: 'ZA-DL-890412-A',
      prdpNumber: 'PRDP-GP-2026-091',
      vehicleMake: 'Toyota',
      vehicleModel: 'Corolla Quest',
      vehiclePlate: 'GP 849-210',
      vehicleColor: 'Silver',
      vehicleClass: 'standard',
      isOnline: true,
      rating: 4.92,
      totalRatingsCount: 184,
      emergencyContactName: 'Bongiwe Ndlovu',
      emergencyContactPhone: '+27829990001',
    },
    {
      phone: '+27821110002',
      name: 'Thabo Mokoena',
      email: 'thabo.bakkie@hikers.co.za',
      role: UserRole.DRIVER,
      status: UserStatus.ACTIVE,
      verificationStatus: DriverVerificationStatus.VERIFIED,
      licenseNumber: 'ZA-DL-773412-B',
      prdpNumber: 'PRDP-GP-2026-440',
      vehicleMake: 'Toyota',
      vehicleModel: 'Hilux Double Cab (Bakkie)',
      vehiclePlate: 'GP 512-998',
      vehicleColor: 'White',
      vehicleClass: 'bakkie',
      isOnline: true,
      rating: 4.88,
      totalRatingsCount: 96,
      emergencyContactName: 'Lerato Mokoena',
      emergencyContactPhone: '+27829990002',
    },
    {
      phone: '+27821110003',
      name: 'Pieter van der Merwe',
      email: 'pieter.vdm@outlook.com',
      role: UserRole.DRIVER,
      status: UserStatus.ACTIVE,
      verificationStatus: DriverVerificationStatus.VERIFIED,
      licenseNumber: 'ZA-DL-651239-C',
      prdpNumber: 'PRDP-WC-2025-102',
      vehicleMake: 'Toyota',
      vehicleModel: 'Rumion 7-Seater',
      vehiclePlate: 'CA 394-821',
      vehicleColor: 'Metallic Grey',
      vehicleClass: 'xl',
      isOnline: true,
      rating: 4.97,
      totalRatingsCount: 312,
      emergencyContactName: 'Annelize van der Merwe',
      emergencyContactPhone: '+27829990003',
    },
    {
      phone: '+27821110004',
      name: 'Nomsa Khumalo',
      email: 'nomsa.khumalo@gmail.com',
      role: UserRole.DRIVER,
      status: UserStatus.ACTIVE,
      verificationStatus: DriverVerificationStatus.VERIFIED,
      licenseNumber: 'ZA-DL-918234-A',
      prdpNumber: 'PRDP-WC-2026-215',
      vehicleMake: 'Volkswagen',
      vehicleModel: 'Polo Sedan',
      vehiclePlate: 'CA 712-441',
      vehicleColor: 'Deep Blue',
      vehicleClass: 'comfort',
      isOnline: true,
      rating: 4.95,
      totalRatingsCount: 220,
      emergencyContactName: 'Zanele Khumalo',
      emergencyContactPhone: '+27829990004',
    },
    // Driver Applicant Pending PrDP Verification
    {
      phone: '+27821110005',
      name: 'Lwazi Dlamini',
      email: 'lwazi.dlamini@gmail.com',
      role: UserRole.DRIVER,
      status: UserStatus.PENDING_VERIFICATION,
      verificationStatus: DriverVerificationStatus.SUBMITTED,
      licenseNumber: 'ZA-DL-991204-A',
      prdpNumber: 'PRDP-GP-2026-991',
      vehicleMake: 'Toyota',
      vehicleModel: 'Starlet',
      vehiclePlate: 'GP 632-119',
      vehicleColor: 'Red',
      vehicleClass: 'standard',
      isOnline: false,
      rating: 5.0,
      totalRatingsCount: 0,
    },
  ];

  const savedDrivers: User[] = [];
  for (const d of driversData) {
    let driver = await userRepo.findOne({ where: { phone: d.phone } });
    if (!driver) {
      driver = userRepo.create(d);
      await userRepo.save(driver);
    }
    savedDrivers.push(driver);
  }
  logger.log(`✅ Seeded ${savedDrivers.length} Driver accounts`);

  // 3. Seed Sample Riders
  const ridersData = [
    {
      phone: '+27831234567',
      name: 'Naledi Sithole',
      email: 'naledi.sithole@wits.ac.za',
      role: UserRole.PASSENGER,
      status: UserStatus.ACTIVE,
      emergencyContactName: 'Kagiso Sithole',
      emergencyContactPhone: '+27839998877',
    },
    {
      phone: '+27832345678',
      name: 'David Meyer',
      email: 'david.meyer@investec.co.za',
      role: UserRole.PASSENGER,
      status: UserStatus.ACTIVE,
      emergencyContactName: 'Sarah Meyer',
      emergencyContactPhone: '+27838887766',
    },
  ];

  const savedRiders: User[] = [];
  for (const r of ridersData) {
    let rider = await userRepo.findOne({ where: { phone: r.phone } });
    if (!rider) {
      rider = userRepo.create(r);
      await userRepo.save(rider);
    }
    savedRiders.push(rider);
  }
  logger.log(`✅ Seeded ${savedRiders.length} Rider accounts`);

  // 4. Seed Sample Rides
  const sampleRideData = [
    {
      passenger: savedRiders[0],
      passengerId: savedRiders[0].id,
      driver: savedDrivers[1], // Thabo (Bakkie)
      driverId: savedDrivers[1].id,
      originLat: -26.1450,
      originLng: 28.0560,
      originAddress: 'Rosebank Gautrain Station, Oxford Rd, JHB',
      destLat: -26.1076,
      destLng: 28.0567,
      destAddress: 'Sandton City Mall, 5th St, Sandton, JHB',
      status: RideStatus.IN_PROGRESS,
      vehicleClass: VehicleClass.BAKKIE,
      fare: 85.0,
      distanceKm: 5.4,
      durationMin: 14,
      paymentMethod: PaymentMethod.OZOW,
      paymentStatus: PaymentStatus.PAID,
    },
    {
      passenger: savedRiders[1],
      passengerId: savedRiders[1].id,
      driver: savedDrivers[0], // Sipho (Standard)
      driverId: savedDrivers[0].id,
      originLat: -26.1929,
      originLng: 28.0305,
      originAddress: 'Braamfontein Wits Campus, JHB',
      destLat: -26.2045,
      destLng: 28.0601,
      destAddress: 'Maboneng Precinct, Fox St, JHB',
      status: RideStatus.DRIVER_ARRIVING,
      vehicleClass: VehicleClass.STANDARD,
      fare: 55.0,
      distanceKm: 3.8,
      durationMin: 11,
      paymentMethod: PaymentMethod.CASH,
      paymentStatus: PaymentStatus.PENDING,
    },
  ];

  for (const rData of sampleRideData) {
    const existing = await rideRepo.findOne({
      where: { originAddress: rData.originAddress, passengerId: rData.passengerId },
    });
    if (!existing) {
      const ride = rideRepo.create(rData);
      const savedRide = await rideRepo.save(ride);

      // Seed corresponding payment record
      const payment = paymentRepo.create({
        rideId: savedRide.id,
        payerId: savedRide.passengerId,
        amount: savedRide.fare,
        currency: 'ZAR',
        gateway: rData.paymentMethod === PaymentMethod.CASH ? PaymentGateway.CASH : PaymentGateway.OZOW,
        status:
          rData.paymentStatus === PaymentStatus.PAID
            ? PaymentTransactionStatus.SUCCESS
            : PaymentTransactionStatus.PENDING,
        transactionReference: `HIKERS-SEED-${Date.now()}`,
      });
      await paymentRepo.save(payment);
    }
  }
  logger.log('✅ Seeded sample live Rides & Payments');

  // 5. Seed Test Safety SOS Alert
  const existingAlert = await alertRepo.findOne({ where: { userRole: 'passenger' } });
  if (!existingAlert) {
    const alert = alertRepo.create({
      userId: savedRiders[0].id,
      userRole: 'passenger',
      latitude: -26.1450,
      longitude: 28.0560,
      severity: AlertSeverity.CRITICAL,
      status: AlertStatus.TRIGGERED,
      incidentDetails: 'Emergency Beacon triggered: Vehicle diverted unexpectedly from designated route',
    });
    await alertRepo.save(alert);
    logger.log('✅ Seeded test SOS Incident Alert for Operations Console');
  }

  logger.log('🎉 Database seeding complete!');
  await app.close();
}

seed().catch((err) => {
  console.error('❌ Seeding failed:', err);
  process.exit(1);
});
