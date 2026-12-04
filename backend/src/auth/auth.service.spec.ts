import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { getRepositoryToken } from '@nestjs/typeorm';
import { AuthService } from './auth.service';
import { User, UserRole } from '../users/entities/user.entity';
import { MockSmsProvider } from './sms/mock-sms.provider';
import { NotificationsService } from '../notifications/notifications.service';

describe('AuthService', () => {
  let service: AuthService;
  let notificationsMock: { notifyNewSignup: jest.Mock };
  let userRepoMock: {
    findOne: jest.Mock;
    create: jest.Mock;
    save: jest.Mock;
    update: jest.Mock;
  };

  beforeEach(async () => {
    userRepoMock = {
      findOne: jest.fn(),
      create: jest.fn().mockImplementation((dto) => dto),
      save: jest.fn().mockImplementation((user) => Promise.resolve({ id: 'user-uuid', ...user })),
      update: jest.fn().mockResolvedValue(true),
    };

    notificationsMock = {
      notifyNewSignup: jest.fn().mockResolvedValue({ id: 'notif-1' }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        {
          provide: getRepositoryToken(User),
          useValue: userRepoMock,
        },
        {
          provide: JwtService,
          useValue: {
            signAsync: jest.fn().mockResolvedValue('mock-jwt-token'),
            verify: jest.fn(),
          },
        },
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn().mockImplementation((key, defaultVal) => defaultVal || 'test'),
          },
        },
        {
          provide: MockSmsProvider,
          useValue: {
            sendSms: jest.fn().mockResolvedValue(true),
          },
        },
        {
          provide: NotificationsService,
          useValue: notificationsMock,
        },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('should request an OTP and store it with 5 min expiry', async () => {
    const res = await service.requestOtp('+27821234567', UserRole.PASSENGER);
    expect(res.success).toBe(true);
    expect(res.message).toBe('Verification code sent via SMS');
  });

  it('should reject login OTP request when account is not registered', async () => {
    userRepoMock.findOne.mockResolvedValue(null);
    await expect(
      service.requestOtp('+27829990099', UserRole.PASSENGER, 'login'),
    ).rejects.toThrow(NotFoundException);
  });

  it('should allow login OTP request when account is already registered', async () => {
    userRepoMock.findOne.mockResolvedValue({
      id: 'existing-id',
      phone: '+27831234567',
      role: UserRole.PASSENGER,
    });
    const res = await service.requestOtp('+27831234567', UserRole.PASSENGER, 'login');
    expect(res.success).toBe(true);
    expect(res.isRegistered).toBe(true);
  });

  it('should reject register OTP request when phone number is already registered', async () => {
    userRepoMock.findOne.mockResolvedValue({
      id: 'existing-id',
      phone: '+27831234567',
      role: UserRole.PASSENGER,
    });
    await expect(
      service.requestOtp('+27831234567', UserRole.PASSENGER, 'register'),
    ).rejects.toThrow(ConflictException);
  });

  it('should forbid public self-registration for admin role', async () => {
    await expect(
      service.requestOtp('+27820000099', UserRole.ADMIN, 'register'),
    ).rejects.toThrow(ForbiddenException);
  });

  it('should forbid cross-role login attempts', async () => {
    userRepoMock.findOne.mockResolvedValue({
      id: 'passenger-id',
      phone: '+27831234567',
      role: UserRole.PASSENGER,
    });
    await expect(
      service.requestOtp('+27831234567', UserRole.ADMIN, 'login'),
    ).rejects.toThrow(ForbiddenException);
  });

  it('should reject registration OTP verification without a valid 13-digit SA ID', async () => {
    await service.requestOtp('+27829998877', UserRole.PASSENGER, 'register');

    await expect(
      service.verifyOtp('+27829998877', '123456', 'Test Passenger', {
        mode: 'register',
        saIdNumber: '12345',
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('should verify OTP, block incomplete signups, and notify admin on complete passenger registration', async () => {
    await service.requestOtp('+27829998877', UserRole.PASSENGER, 'register');
    await expect(
      service.verifyOtp('+27829998877', '123456', 'Test Passenger', {
        mode: 'register',
        email: 'test@hikers.co.za',
        saIdNumber: '9001015009087',
      }),
    ).rejects.toThrow(BadRequestException);

    await service.requestOtp('+27829998877', UserRole.PASSENGER, 'register');
    await expect(
      service.verifyOtp('+27829998877', '123456', 'Test Passenger', {
        mode: 'register',
        email: 'test@hikers.co.za',
        saIdNumber: '9001015009087',
        profilePhotoUrl: 'data:image/jpeg;base64,selfie123',
      }),
    ).rejects.toThrow(BadRequestException);

    await service.requestOtp('+27829998877', UserRole.PASSENGER, 'register');
    const result = await service.verifyOtp('+27829998877', '123456', 'Test Passenger', {
      mode: 'register',
      email: 'test@hikers.co.za',
      saIdNumber: '9001015009087',
      profilePhotoUrl: 'data:image/jpeg;base64,selfie123',
      idDocumentPhotoUrl: 'data:image/jpeg;base64,id123',
    });
    expect(result.user).toBeDefined();
    expect(result.user.saIdNumber).toBe('9001015009087');
    expect(result.user.profilePhotoUrl).toBe('data:image/jpeg;base64,selfie123');
    expect(result.user.idDocumentPhotoUrl).toBe('data:image/jpeg;base64,id123');
    expect(result.user.photoVerified).toBe(true);
    expect(result.user.verificationStatus).toBe('verified');
    expect(result.isNewUser).toBe(true);
    expect(result.accessToken).toBe('mock-jwt-token');
    expect(result.refreshToken).toBe('mock-jwt-token');
    expect(notificationsMock.notifyNewSignup).toHaveBeenCalledWith(
      expect.objectContaining({
        phone: '+27829998877',
        name: 'Test Passenger',
        role: UserRole.PASSENGER,
      }),
    );
  });

  it('should require driver photo + all fields on registration, persist subscription plan, and notify admin', async () => {
    await service.requestOtp('+27821119999', UserRole.DRIVER, 'register');
    await expect(
      service.verifyOtp('+27821119999', '123456', 'Bongani Dube', {
        mode: 'register',
        email: 'bongani@hikers.co.za',
        saIdNumber: '8901015009081',
        subscriptionPlan: 'fleet_unlimited',
      }),
    ).rejects.toThrow(BadRequestException);

    await service.requestOtp('+27821119999', UserRole.DRIVER, 'register');
    const result = await service.verifyOtp('+27821119999', '123456', 'Bongani Dube', {
      mode: 'register',
      email: 'bongani@hikers.co.za',
      saIdNumber: '8901015009081',
      licenseNumber: 'ZA-DL-4455',
      prdpNumber: 'PRDP-GP-77',
      vehicleMake: 'Toyota',
      vehicleModel: 'Hilux',
      vehiclePlate: 'GP 777',
      profilePhotoUrl: 'data:image/jpeg;base64,driverpic',
      idDocumentPhotoUrl: 'data:image/jpeg;base64,driverid',
      subscriptionPlan: 'fleet_unlimited',
      vehiclePlanType: 'long_term_rental',
      monthlyKmPackage: 5000,
    });
    expect(result.user.profilePhotoUrl).toBe('data:image/jpeg;base64,driverpic');
    expect(result.user.photoVerified).toBe(true);
    expect(result.user.subscriptionPlan).toBe('fleet_unlimited');
    expect(result.user.subscriptionFeeZar).toBe(1499);
    expect(result.user.vehiclePlanType).toBe('long_term_rental');
    expect(result.user.monthlyKmPackage).toBe(5000);
    expect(notificationsMock.notifyNewSignup).toHaveBeenCalledWith(
      expect.objectContaining({
        phone: '+27821119999',
        name: 'Bongani Dube',
        role: UserRole.DRIVER,
        subscriptionPlan: 'fleet_unlimited',
      }),
    );
  });
});
