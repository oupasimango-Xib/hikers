import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { RidesService } from './rides.service';
import { Ride, RideStatus, VehicleClass, PaymentMethod } from './entities/ride.entity';
import { User, UserRole, DriverVerificationStatus } from '../users/entities/user.entity';
import { DriversGateway } from '../drivers/drivers.gateway';

describe('RidesService', () => {
  let service: RidesService;
  let userRepoMock: { findOne: jest.Mock };
  let rideRepoMock: {
    create: jest.Mock;
    save: jest.Mock;
    findOne: jest.Mock;
    find: jest.Mock;
  };
  let gatewayMock: { broadcast: jest.Mock; emitToRoom: jest.Mock };

  beforeEach(async () => {
    rideRepoMock = {
      create: jest.fn().mockImplementation((dto) => ({ id: 'ride-1', ...dto })),
      save: jest.fn().mockImplementation((ride) => Promise.resolve(ride)),
      findOne: jest.fn(),
      find: jest.fn(),
    };
    userRepoMock = {
      findOne: jest.fn(),
    };
    gatewayMock = {
      broadcast: jest.fn(),
      emitToRoom: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        RidesService,
        {
          provide: getRepositoryToken(Ride),
          useValue: rideRepoMock,
        },
        {
          provide: getRepositoryToken(User),
          useValue: userRepoMock,
        },
        {
          provide: DriversGateway,
          useValue: gatewayMock,
        },
      ],
    }).compile();

    service = module.get<RidesService>(RidesService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('createRide verification gate', () => {
    const sampleDto = {
      originLat: -26.145,
      originLng: 28.056,
      originAddress: 'Rosebank',
      destLat: -26.1076,
      destLng: 28.0567,
      destAddress: 'Sandton',
      vehicleClass: VehicleClass.STANDARD,
      paymentMethod: PaymentMethod.CASH,
      pickupPhotoUrl: 'data:image/jpeg;base64,pickupPhoto',
    };

    it('should block ride request when passenger account is unverified', async () => {
      userRepoMock.findOne.mockResolvedValue({
        id: 'passenger-unverified',
        photoVerified: false,
        profilePhotoUrl: null,
        verificationStatus: DriverVerificationStatus.UNVERIFIED,
      });

      await expect(service.createRide('passenger-unverified', sampleDto)).rejects.toThrow(
        ForbiddenException,
      );
      expect(rideRepoMock.save).not.toHaveBeenCalled();
    });

    it('should create ride with separate pickupPhotoUrl for verified passenger', async () => {
      userRepoMock.findOne.mockResolvedValue({
        id: 'passenger-verified',
        photoVerified: true,
        profilePhotoUrl: 'data:image/jpeg;base64,profileSelfie',
        idDocumentPhotoUrl: 'data:image/jpeg;base64,idCard',
        verificationStatus: DriverVerificationStatus.VERIFIED,
      });

      const ride = await service.createRide('passenger-verified', sampleDto);
      expect(ride.pickupPhotoUrl).toBe('data:image/jpeg;base64,pickupPhoto');
      expect(gatewayMock.broadcast).toHaveBeenCalledWith(
        'ride:new_request',
        expect.objectContaining({
          pickupPhotoUrl: 'data:image/jpeg;base64,pickupPhoto',
          passengerProfilePhotoUrl: 'data:image/jpeg;base64,profileSelfie',
        }),
      );
    });
  });

  describe('calculateEstimates', () => {
    it('should calculate ZAR fares for all 4 vehicle classes with minimum fare bounds', () => {
      // Rosebank to Sandton coordinates (~5 km)
      const originLat = -26.1450;
      const originLng = 28.0560;
      const destLat = -26.1076;
      const destLng = 28.0567;

      const estimates = service.calculateEstimates(originLat, originLng, destLat, destLng);

      expect(estimates).toHaveLength(4);

      const standard = estimates.find((e) => e.vehicleClass === VehicleClass.STANDARD);
      const comfort = estimates.find((e) => e.vehicleClass === VehicleClass.COMFORT);
      const xl = estimates.find((e) => e.vehicleClass === VehicleClass.XL);
      const bakkie = estimates.find((e) => e.vehicleClass === VehicleClass.BAKKIE);

      expect(standard).toBeDefined();
      expect(comfort).toBeDefined();
      expect(xl).toBeDefined();
      expect(bakkie).toBeDefined();

      // Bakkie should have a higher base/minimum fare than standard
      expect(bakkie!.fareZar).toBeGreaterThan(standard!.fareZar);
      expect(xl!.fareZar).toBeGreaterThan(standard!.fareZar);
      expect(standard!.fareZar).toBeGreaterThanOrEqual(28); // minimum standard fare in ZAR
      expect(bakkie!.fareZar).toBeGreaterThanOrEqual(75); // minimum bakkie fare in ZAR
    });
  });

  describe('counter-offers & pickup PIN verification', () => {
    it('should allow verified driver counter-offer and passenger acceptance', async () => {
      const pendingRide = {
        id: 'ride-offer-1',
        passengerId: 'pass-1',
        status: RideStatus.PENDING,
        fare: 65,
        pickupPin: '4829',
        originAddress: 'Polokwane CBD',
        destAddress: 'Mall of the North',
        counterOffers: [],
      };
      const verifiedDriver = {
        id: 'drv-1',
        name: 'Kabelo Mampa',
        phone: '+27821112222',
        role: UserRole.DRIVER,
        verificationStatus: DriverVerificationStatus.VERIFIED,
        vehiclePlate: 'LP 412-890',
        vehicleMake: 'Toyota',
        vehicleModel: 'Corolla Quest',
        rating: 4.9,
      };
      rideRepoMock.findOne.mockResolvedValue(pendingRide);
      userRepoMock.findOne.mockResolvedValue(verifiedDriver);

      const withOffer = await service.submitCounterOffer('drv-1', 'ride-offer-1', {
        offeredFare: 75,
        etaMin: 3,
      });
      expect(withOffer.counterOffers).toHaveLength(1);
      expect(withOffer.counterOffers[0].offeredFare).toBe(75);
      expect(gatewayMock.emitToRoom).toHaveBeenCalledWith(
        'rider:pass-1',
        'ride:counter_offer',
        expect.objectContaining({ rideId: 'ride-offer-1' }),
      );

      const matched = await service.acceptCounterOffer(
        'pass-1',
        'ride-offer-1',
        withOffer.counterOffers[0].id,
      );
      expect(matched.status).toBe(RideStatus.MATCHED);
      expect(matched.driverId).toBe('drv-1');
      expect(matched.fare).toBe(75);
    });

    it('should enforce 4-digit pickup PIN before driver starts trip', async () => {
      const matchedRide = {
        id: 'ride-pin-1',
        passengerId: 'pass-1',
        driverId: 'drv-1',
        status: RideStatus.MATCHED,
        pickupPin: '7391',
      };
      const driverActor = {
        id: 'drv-1',
        role: UserRole.DRIVER,
      } as User;

      rideRepoMock.findOne.mockResolvedValue(matchedRide);

      await expect(
        service.updateStatus(
          'ride-pin-1',
          { status: RideStatus.IN_PROGRESS, pickupPin: '0000' },
          driverActor,
        ),
      ).rejects.toThrow(BadRequestException);

      const started = await service.updateStatus(
        'ride-pin-1',
        { status: RideStatus.IN_PROGRESS, pickupPin: '7391' },
        driverActor,
      );
      expect(started.status).toBe(RideStatus.IN_PROGRESS);
      expect(started.startedAt).toBeDefined();
    });
  });
});
