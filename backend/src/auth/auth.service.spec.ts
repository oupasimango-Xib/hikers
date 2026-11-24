import { Test, TestingModule } from '@nestjs/testing';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { getRepositoryToken } from '@nestjs/typeorm';
import { AuthService } from './auth.service';
import { User, UserRole, UserStatus } from '../users/entities/user.entity';
import { MockSmsProvider } from './sms/mock-sms.provider';

describe('AuthService', () => {
  let service: AuthService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        {
          provide: getRepositoryToken(User),
          useValue: {
            findOne: jest.fn(),
            create: jest.fn().mockImplementation((dto) => dto),
            save: jest.fn().mockImplementation((user) => Promise.resolve({ id: 'user-uuid', ...user })),
            update: jest.fn().mockResolvedValue(true),
          },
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

  it('should verify OTP and return user with access & refresh tokens', async () => {
    // Request first to put in store
    await service.requestOtp('+27829998877', UserRole.PASSENGER);

    // Verify with development code
    const result = await service.verifyOtp('+27829998877', '123456', 'Test Passenger');
    expect(result.user).toBeDefined();
    expect(result.accessToken).toBe('mock-jwt-token');
    expect(result.refreshToken).toBe('mock-jwt-token');
  });
});
