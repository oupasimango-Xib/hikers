import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { UsersService } from './users.service';
import { User, UserRole, DriverVerificationStatus } from './entities/user.entity';
import { NotificationsService } from '../notifications/notifications.service';

describe('UsersService', () => {
  let service: UsersService;
  let userRepoMock: { findOne: jest.Mock; save: jest.Mock };
  let notificationsMock: {
    notifyDocumentUploaded: jest.Mock;
    notifyDriverEnrolled: jest.Mock;
  };

  beforeEach(async () => {
    userRepoMock = {
      findOne: jest.fn(),
      save: jest.fn().mockImplementation((u) => Promise.resolve(u)),
    };
    notificationsMock = {
      notifyDocumentUploaded: jest.fn().mockResolvedValue({ id: 'notif-doc' }),
      notifyDriverEnrolled: jest.fn().mockResolvedValue({ id: 'notif-enrol' }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UsersService,
        { provide: getRepositoryToken(User), useValue: userRepoMock },
        { provide: NotificationsService, useValue: notificationsMock },
      ],
    }).compile();

    service = module.get<UsersService>(UsersService);
  });

  it('should notify admin when a driver or passenger uploads required verification documents', async () => {
    userRepoMock.findOne.mockResolvedValue({
      id: 'drv-1',
      name: 'Bongani Dube',
      phone: '+27825554433',
      role: UserRole.DRIVER,
      verificationStatus: DriverVerificationStatus.SUBMITTED,
    });

    await service.updateProfile('drv-1', {
      idDocumentPhotoUrl: 'data:image/jpeg;base64,idcard',
      vehiclePhotoUrl: 'data:image/jpeg;base64,vehicle',
    });

    expect(notificationsMock.notifyDocumentUploaded).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'drv-1' }),
      ['SA ID / PrDP Document', 'Vehicle Photo'],
    );
  });

  it('should notify admin when a user submits driver enrolment details', async () => {
    userRepoMock.findOne.mockResolvedValue({
      id: 'usr-1',
      name: 'Kabelo Mampa',
      phone: '+27821110003',
      role: UserRole.PASSENGER,
    });

    await service.registerDriverDetails('usr-1', {
      licenseNumber: 'ZA-DL-1234',
      prdpNumber: 'PRDP-2026',
      vehicleMake: 'Toyota',
      vehicleModel: 'Quest',
      vehiclePlate: 'LP 112 GP',
      vehicleColor: 'White',
    });

    expect(notificationsMock.notifyDriverEnrolled).toHaveBeenCalledWith(
      expect.objectContaining({
        id: 'usr-1',
        role: UserRole.DRIVER,
        verificationStatus: DriverVerificationStatus.SUBMITTED,
      }),
    );
  });
});
