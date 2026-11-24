import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { DriversService } from './drivers.service';
import { User } from '../users/entities/user.entity';

describe('DriversService', () => {
  let service: DriversService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DriversService,
        {
          provide: getRepositoryToken(User),
          useValue: {
            findOne: jest.fn().mockResolvedValue({
              id: 'test-driver-1',
              name: 'Sipho Ndlovu',
              phone: '+27821110001',
              vehicleMake: 'Toyota',
              vehicleModel: 'Corolla Quest',
              vehiclePlate: 'GP 849-210',
              vehicleClass: 'standard',
              isOnline: true,
            }),
            find: jest.fn().mockResolvedValue([]),
            save: jest.fn(),
          },
        },
      ],
    }).compile();

    service = module.get<DriversService>(DriversService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('should update driver location and retrieve active fleet', async () => {
    const loc = await service.updateLocation(
      'test-driver-1',
      -26.1450,
      28.0560,
      90,
      45,
    );

    expect(loc.driverId).toBe('test-driver-1');
    expect(loc.lat).toBe(-26.1450);
    expect(loc.lng).toBe(28.0560);
    expect(loc.heading).toBe(90);

    const fleet = service.getLiveFleet();
    expect(fleet).toHaveLength(1);
    expect(fleet[0].vehiclePlate).toBe('GP 849-210');
  });

  it('should find nearby drivers within radius using Haversine calculation', async () => {
    // Driver at Sandton
    await service.updateLocation('test-driver-1', -26.1076, 28.0567);

    // Rider at Rosebank (~4.2 km away)
    const nearby = await service.findNearbyDrivers(-26.1450, 28.0560, 10);
    expect(nearby.length).toBeGreaterThanOrEqual(1);
    expect(nearby[0].distanceKm).toBeLessThanOrEqual(10);
  });
});
