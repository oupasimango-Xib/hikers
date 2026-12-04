import {
  Injectable,
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
  UnauthorizedException,
  Logger,
  Optional,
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
import { NotificationsService } from '../notifications/notifications.service';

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
    @Optional() private readonly notificationsService?: NotificationsService,
  ) {}

  async requestOtp(
    phone: string,
    role: UserRole = UserRole.PASSENGER,
    mode?: 'login' | 'register',
  ): Promise<{ success: boolean; message: string; isRegistered: boolean; debugCode?: string }> {
    const isAdminRequest = role === UserRole.ADMIN || role === UserRole.SAFETY_OPS;
    if (mode === 'register' && isAdminRequest) {
      throw new ForbiddenException('Admin accounts cannot be self-registered.');
    }

    const existingUser = await this.userRepository.findOne({ where: { phone } });

    if (mode === 'login') {
      if (!existingUser) {
        throw new NotFoundException('Account not found. Please register first.');
      }
      if (existingUser.status === UserStatus.SUSPENDED) {
        throw new ForbiddenException('Account suspended. Contact HIKERS Safety Command.');
      }
      if (isAdminRequest) {
        if (existingUser.role !== UserRole.ADMIN && existingUser.role !== UserRole.SAFETY_OPS) {
          throw new ForbiddenException('Access denied: Admin privileges required.');
        }
      } else if (existingUser.role !== role) {
        throw new ForbiddenException(
          `This phone number is registered as a ${existingUser.role} account, not ${role}.`,
        );
      }
    }

    if (mode === 'register' && existingUser) {
      throw new ConflictException('Phone number already registered. Please log in instead.');
    }

    // Generate 6-digit OTP (e.g. 100000 - 999999)
    // For test / sandbox environment, allow predictable or logged OTP
    const isDev = this.configService.get<string>('NODE_ENV') !== 'production';
    const otp = isDev ? '123456' : Math.floor(100000 + Math.random() * 900000).toString();

    const ttlMs = 5 * 60 * 1000; // 5 minutes
    this.otpStore.set(phone, {
      code: otp,
      role: existingUser ? existingUser.role : role,
      expiresAt: Date.now() + ttlMs,
    });

    const smsMessage = `Your HIKERS verification code is ${otp}. Valid for 5 minutes. Do not share this code.`;
    await this.smsProvider.sendSms(phone, smsMessage);

    this.logger.log(`🔑 OTP issued for ${phone} (Mode: ${mode || 'auto'}, Role: ${role}) -> ${otp}`);

    return {
      success: true,
      message: 'Verification code sent via SMS',
      isRegistered: Boolean(existingUser),
      debugCode: isDev ? otp : undefined,
    };
  }

  private isValidSaId(saId?: string): boolean {
    if (!saId) return false;
    const cleaned = saId.replace(/\s+/g, '').trim();
    if (!/^\d{13}$/.test(cleaned)) return false;
    const month = parseInt(cleaned.slice(2, 4), 10);
    const day = parseInt(cleaned.slice(4, 6), 10);
    return month >= 1 && month <= 12 && day >= 1 && day <= 31;
  }

  async verifyOtp(
    phone: string,
    code: string,
    name?: string,
    profileData?: {
      mode?: 'login' | 'register';
      email?: string;
      saIdNumber?: string;
      vehicleMake?: string;
      vehicleModel?: string;
      vehiclePlate?: string;
      prdpNumber?: string;
      licenseNumber?: string;
      vehicleColor?: string;
      vehicleClass?: string;
      profilePhotoUrl?: string;
      idDocumentPhotoUrl?: string;
      vehiclePhotoUrl?: string;
      subscriptionPlan?: string;
      vehiclePlanType?: string;
      monthlyKmPackage?: number;
    },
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

    if (
      profileData?.mode === 'register' &&
      (entry.role === UserRole.ADMIN || entry.role === UserRole.SAFETY_OPS)
    ) {
      throw new ForbiddenException('Admin accounts cannot be self-registered.');
    }

    let user = await this.userRepository.findOne({ where: { phone } });

    if (profileData?.mode === 'login' && !user) {
      throw new NotFoundException('Account not found. Please register first.');
    }
    if (profileData?.mode === 'register' && user) {
      throw new ConflictException('Phone number already registered. Please log in instead.');
    }
    if (profileData?.mode === 'register') {
      if (!name || !name.trim()) {
        throw new BadRequestException('Full name is required for registration');
      }
      if (!this.isValidSaId(profileData.saIdNumber)) {
        throw new BadRequestException(
          'Valid 13-digit South African ID number is required for registration',
        );
      }
      if (!profileData.email || !/\S+@\S+\.\S+/.test(profileData.email.trim())) {
        throw new BadRequestException('Valid email address is required for registration');
      }
      if (!profileData.profilePhotoUrl || !profileData.profilePhotoUrl.trim()) {
        throw new BadRequestException(
          'A live verification selfie photo is required before registering',
        );
      }
      if (!profileData.idDocumentPhotoUrl || !profileData.idDocumentPhotoUrl.trim()) {
        throw new BadRequestException(
          'South African ID picture upload is required before registering',
        );
      }
      if (entry.role === UserRole.DRIVER) {
        if (
          !profileData.licenseNumber?.trim() ||
          !profileData.prdpNumber?.trim() ||
          !profileData.vehicleMake?.trim() ||
          !profileData.vehiclePlate?.trim() ||
          !profileData.subscriptionPlan?.trim()
        ) {
          throw new BadRequestException(
            'Drivers must fill all license, PrDP, vehicle, plate, and subscription plan fields',
          );
        }
      }
    }

    // Code verified! Remove from store
    this.otpStore.delete(phone);

    let isNewUser = false;

    if (!user) {
      isNewUser = true;
      const chosenPlan = profileData?.subscriptionPlan || 'monthly_pro';
      const feeByPlan: Record<string, number> = {
        weekly_starter: 299,
        monthly_pro: 999,
        fleet_unlimited: 1499,
      };
      const planFeeZar = feeByPlan[chosenPlan] ?? 999;

      user = this.userRepository.create({
        phone,
        name: name || (entry.role === UserRole.DRIVER ? 'Driver Partner' : 'Hikers Rider'),
        email: profileData?.email,
        saIdNumber: profileData?.saIdNumber?.replace(/\s+/g, '').trim(),
        role: entry.role,
        status:
          entry.role === UserRole.DRIVER ? UserStatus.PENDING_VERIFICATION : UserStatus.ACTIVE,
        verificationStatus:
          entry.role === UserRole.DRIVER
            ? DriverVerificationStatus.SUBMITTED
            : profileData?.profilePhotoUrl && profileData?.idDocumentPhotoUrl
              ? DriverVerificationStatus.VERIFIED
              : DriverVerificationStatus.UNVERIFIED,
        vehicleMake: profileData?.vehicleMake,
        vehicleModel: profileData?.vehicleModel,
        vehiclePlate: profileData?.vehiclePlate,
        prdpNumber: profileData?.prdpNumber,
        licenseNumber: profileData?.licenseNumber,
        vehicleColor: profileData?.vehicleColor,
        vehicleClass: profileData?.vehicleClass || 'standard',
        profilePhotoUrl: profileData?.profilePhotoUrl,
        idDocumentPhotoUrl: profileData?.idDocumentPhotoUrl,
        vehiclePhotoUrl: profileData?.vehiclePhotoUrl,
        photoVerified: Boolean(
          profileData?.profilePhotoUrl && profileData?.idDocumentPhotoUrl,
        ),
        subscriptionPlan: chosenPlan,
        subscriptionFeeZar: planFeeZar,
        subscriptionStatus: entry.role === UserRole.DRIVER ? 'trial' : 'active',
        vehiclePlanType: profileData?.vehiclePlanType || 'own_car',
        monthlyKmPackage: profileData?.monthlyKmPackage,
      });
      user = await this.userRepository.save(user);
      await this.notificationsService?.notifyNewSignup(user);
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

      const user = await this.userRepository
        .createQueryBuilder('user')
        .addSelect('user.currentHashedRefreshToken')
        .where('user.id = :id', { id: payload.sub })
        .getOne();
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
