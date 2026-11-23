import {
  Injectable,
  BadRequestException,
  UnauthorizedException,
  Logger,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as bcrypt from 'bcryptjs';
import {
  User,
  UserRole,
  UserStatus,
  DriverVerificationStatus,
} from '../users/entities/user.entity';
import { MockSmsProvider } from './sms/mock-sms.provider';

interface OtpEntry {
  code: string;
  role: UserRole;
  expiresAt: number;
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger('AuthService');
  // In-memory OTP storage with TTL fallback when Redis is offline
  private readonly otpStore = new Map<string, OtpEntry>();

  constructor(
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly smsProvider: MockSmsProvider,
  ) {}

  async requestOtp(
    phone: string,
    role: UserRole = UserRole.PASSENGER,
  ): Promise<{ success: boolean; message: string; debugCode?: string }> {
    // Generate 6-digit OTP (e.g. 100000 - 999999)
    // For test / sandbox environment, allow predictable or logged OTP
    const isDev = this.configService.get<string>('NODE_ENV') !== 'production';
    const otp = isDev ? '123456' : Math.floor(100000 + Math.random() * 900000).toString();

    const ttlMs = 5 * 60 * 1000; // 5 minutes
    this.otpStore.set(phone, {
      code: otp,
      role,
      expiresAt: Date.now() + ttlMs,
    });

    const smsMessage = `Your HIKERS verification code is ${otp}. Valid for 5 minutes. Do not share this code.`;
    await this.smsProvider.sendSms(phone, smsMessage);

    this.logger.log(`🔑 OTP issued for ${phone} (Role: ${role}) -> ${otp}`);

    return {
      success: true,
      message: 'Verification code sent via SMS',
      debugCode: isDev ? otp : undefined,
    };
  }

  async verifyOtp(
    phone: string,
    code: string,
    name?: string,
  ): Promise<{
    user: User;
    accessToken: string;
    refreshToken: string;
    isNewUser: boolean;
  }> {
    const entry = this.otpStore.get(phone);
    if (!entry) {
      throw new BadRequestException('No verification code requested for this phone number');
    }

    if (Date.now() > entry.expiresAt) {
      this.otpStore.delete(phone);
      throw new BadRequestException('Verification code has expired. Please request a new one.');
    }

    if (entry.code !== code) {
      throw new BadRequestException('Invalid verification code');
    }

    // Code verified! Remove from store
    this.otpStore.delete(phone);

    // Find or create user
    let user = await this.userRepository.findOne({ where: { phone } });
    let isNewUser = false;

    if (!user) {
      isNewUser = true;
      user = this.userRepository.create({
        phone,
        name: name || (entry.role === UserRole.DRIVER ? 'Driver Partner' : 'Hikers Rider'),
        role: entry.role,
        status: UserStatus.ACTIVE,
        verificationStatus:
          entry.role === UserRole.DRIVER
            ? DriverVerificationStatus.SUBMITTED
            : DriverVerificationStatus.VERIFIED,
      });
      await this.userRepository.save(user);
    } else if (name && !user.name) {
      user.name = name;
      await this.userRepository.save(user);
    }

    const tokens = await this.generateTokens(user);
    await this.updateRefreshToken(user.id, tokens.refreshToken);

    return {
      user,
      ...tokens,
      isNewUser,
    };
  }

  async refreshToken(refreshToken: string): Promise<{ accessToken: string; refreshToken: string }> {
    try {
      const payload = this.jwtService.verify(refreshToken, {
        secret: this.configService.get<string>(
          'JWT_REFRESH_SECRET',
          'super_secret_refresh_key_change_in_production_2026',
        ),
      });

      const user = await this.userRepository.findOne({ where: { id: payload.sub } });
      if (!user || !user.currentHashedRefreshToken) {
        throw new UnauthorizedException('Access denied');
      }

      const isMatch = await bcrypt.compare(refreshToken, user.currentHashedRefreshToken);
      if (!isMatch) {
        throw new UnauthorizedException('Invalid or expired refresh token');
      }

      const tokens = await this.generateTokens(user);
      await this.updateRefreshToken(user.id, tokens.refreshToken);

      return tokens;
    } catch {
      throw new UnauthorizedException('Invalid refresh token');
    }
  }

  async updateRefreshToken(userId: string, refreshToken: string): Promise<void> {
    const hashed = await bcrypt.hash(refreshToken, 10);
    await this.userRepository.update(userId, {
      currentHashedRefreshToken: hashed,
    });
  }

  private async generateTokens(user: User): Promise<{ accessToken: string; refreshToken: string }> {
    const payload = {
      sub: user.id,
      phone: user.phone,
      role: user.role,
    };

    const [accessToken, refreshToken] = await Promise.all([
      this.jwtService.signAsync(payload, {
        secret: this.configService.get<string>(
          'JWT_SECRET',
          'super_secret_jwt_key_change_in_production_2026',
        ),
        expiresIn: this.configService.get<string>('JWT_EXPIRATION', '15m'),
      }),
      this.jwtService.signAsync(payload, {
        secret: this.configService.get<string>(
          'JWT_REFRESH_SECRET',
          'super_secret_refresh_key_change_in_production_2026',
        ),
        expiresIn: this.configService.get<string>('JWT_REFRESH_EXPIRATION', '30d'),
      }),
    ]);

    return { accessToken, refreshToken };
  }
}
