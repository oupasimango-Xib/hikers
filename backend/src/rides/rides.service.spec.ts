import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { RidesService } from './rides.service';
import { Ride, VehicleClass } from './entities/ride.entity';
import { User } from '../users/entities/user.entity';
import { DriversGateway } from '../drivers/drivers.gateway';

describe('RidesService', () => {
  let service: RidesService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        RidesService,
        {
          provide: getRepositoryToken(Ride),
          useValue: {
            create: jest.fn(),
            save: jest.fn(),
            findOne: jest.fn(),
            find: jest.fn(),
          },
        },
        {
          provide: getRepositoryToken(User),
          useValue: {
            findOne: jest.fn(),
          },
        },
        {
          provide: DriversGateway,
          useValue: {
            broadcast: jest.fn(),
            emitToRoom: jest.fn(),
          },
        },
      ],
    }).compile();

    service = module.get<RidesService>(RidesService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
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
      expect(standard!.fareZar).toBeGreaterThanOrEqual(35); // minimum standard fare in ZAR
      expect(bakkie!.fareZar).toBeGreaterThanOrEqual(85); // minimum bakkie fare in ZAR
    });
  });
});
