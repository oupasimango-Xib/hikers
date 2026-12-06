import {
  Injectable,
  NotFoundException,
  BadRequestException,
  Optional,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  User,
  UserRole,
  UserStatus,
  DriverVerificationStatus,
} from './entities/user.entity';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { RegisterDriverDto } from './dto/register-driver.dto';
import { VerifyDriverDto } from './dto/verify-driver.dto';
import { NotificationsService } from '../notifications/notifications.service';

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    @Optional() private readonly notificationsService?: NotificationsService,
  ) {}

  async findById(id: string): Promise<User> {
    const user = await this.userRepository.findOne({ where: { id } });
    if (!user) {
      throw new NotFoundException(`User with ID ${id} not found`);
    }
    return user;
  }

  async updateProfile(id: string, dto: UpdateProfileDto): Promise<User> {
    const user = await this.findById(id);
    const uploadedDocs: string[] = [];
    if (dto.profilePhotoUrl) uploadedDocs.push('Live Verification Selfie / Photo');
    if (dto.idDocumentPhotoUrl) uploadedDocs.push('SA ID / PrDP Document');
    if (dto.vehiclePhotoUrl) uploadedDocs.push('Vehicle Photo');

    Object.assign(user, dto);
    if (
      user.role === UserRole.PASSENGER &&
      user.profilePhotoUrl &&
      user.idDocumentPhotoUrl
    ) {
      user.photoVerified = true;
      user.verificationStatus = DriverVerificationStatus.VERIFIED;
    } else if (user.role === UserRole.PASSENGER && (dto.profilePhotoUrl || dto.idDocumentPhotoUrl)) {
      user.photoVerified = false;
      user.verificationStatus = DriverVerificationStatus.UNVERIFIED;
    }
    const saved = await this.userRepository.save(user);
    if (uploadedDocs.length > 0) {
      await this.notificationsService?.notifyDocumentUploaded(saved, uploadedDocs);
    }
    return saved;
  }

  async registerDriverDetails(id: string, dto: RegisterDriverDto): Promise<User> {
    const user = await this.findById(id);

    user.role = UserRole.DRIVER;
    user.verificationStatus = DriverVerificationStatus.SUBMITTED;
    user.licenseNumber = dto.licenseNumber;
    user.prdpNumber = dto.prdpNumber;
    user.vehicleMake = dto.vehicleMake;
    user.vehicleModel = dto.vehicleModel;
    user.vehiclePlate = dto.vehiclePlate;
    user.vehicleColor = dto.vehicleColor;
    if (dto.vehicleClass) {
      user.vehicleClass = dto.vehicleClass;
    }

    const saved = await this.userRepository.save(user);
    await this.notificationsService?.notifyDriverEnrolled(saved);
    return saved;
  }

  async findAllDrivers(status?: DriverVerificationStatus): Promise<User[]> {
    const where: any = { role: UserRole.DRIVER };
    if (status) {
      where.verificationStatus = status;
    }
    return this.userRepository.find({ where, order: { createdAt: 'DESC' } });
  }

  async findAllPassengers(): Promise<User[]> {
    return this.userRepository.find({
      where: { role: UserRole.PASSENGER },
      order: { createdAt: 'DESC' },
    });
  }

  async setAccountStatus(id: string, status: UserStatus): Promise<User> {
    if (!Object.values(UserStatus).includes(status)) {
      throw new BadRequestException('Invalid account status');
    }
    const user = await this.findById(id);
    if (user.role === UserRole.ADMIN || user.role === UserRole.SAFETY_OPS) {
      throw new BadRequestException('Cannot change admin account status here');
    }
    user.status = status;
    if (status === UserStatus.SUSPENDED) {
      user.isOnline = false;
    }
    const saved = await this.userRepository.save(user);
    const payload = {
      userId: saved.id,
      role: saved.role,
      status: saved.status,
      verificationStatus: saved.verificationStatus,
      name: saved.name,
    };
    this.notificationsService?.emitEvent('admin:dashboard', 'admin:user_updated', payload);
    this.notificationsService?.emitEvent(
      saved.role === UserRole.DRIVER ? `driver:${saved.id}` : `rider:${saved.id}`,
      'user:status_changed',
      payload,
    );
    return saved;
  }

  async verifyDriver(id: string, dto: VerifyDriverDto): Promise<User> {
    const driver = await this.findById(id);
    if (driver.role !== UserRole.DRIVER) {
      throw new BadRequestException('User is not registered as a driver');
    }

    driver.verificationStatus = dto.status;
    if (dto.status === DriverVerificationStatus.VERIFIED) {
      driver.status = UserStatus.ACTIVE;
      if (!driver.subscriptionExpiresAt) {
        driver.subscriptionStatus = 'trial';
        driver.subscriptionExpiresAt = new Date(Date.now() + 7 * 86400000);
      }
    } else if (dto.status === DriverVerificationStatus.REJECTED) {
      driver.isOnline = false;
      driver.status = UserStatus.PENDING_VERIFICATION;
    }
    const saved = await this.userRepository.save(driver);
    const payload = {
      userId: saved.id,
      role: saved.role,
      status: saved.status,
      verificationStatus: saved.verificationStatus,
      name: saved.name,
    };
    this.notificationsService?.emitEvent('admin:dashboard', 'admin:user_updated', payload);
    this.notificationsService?.emitEvent(`driver:${saved.id}`, 'driver:verification_changed', payload);
    return saved;
  }

  async updateDriverSubscription(
    id: string,
    payload: {
      subscriptionPlan?: string;
      subscriptionStatus?: string;
      subscriptionFeeZar?: number;
      extendDays?: number;
      vehiclePlanType?: string;
      monthlyKmPackage?: number;
    },
  ): Promise<User> {
    const driver = await this.findById(id);
    if (driver.role !== UserRole.DRIVER) {
      throw new BadRequestException('User is not registered as a driver');
    }
    if (payload.subscriptionPlan) driver.subscriptionPlan = payload.subscriptionPlan;
    if (payload.subscriptionStatus) driver.subscriptionStatus = payload.subscriptionStatus;
    if (payload.subscriptionFeeZar !== undefined) {
      driver.subscriptionFeeZar = payload.subscriptionFeeZar;
    }
    if (payload.vehiclePlanType) driver.vehiclePlanType = payload.vehiclePlanType;
    if (payload.monthlyKmPackage !== undefined) {
      driver.monthlyKmPackage = payload.monthlyKmPackage;
    }
    if (payload.extendDays && payload.extendDays > 0) {
      const base =
        driver.subscriptionExpiresAt && driver.subscriptionExpiresAt.getTime() > Date.now()
          ? driver.subscriptionExpiresAt.getTime()
          : Date.now();
      driver.subscriptionExpiresAt = new Date(base + payload.extendDays * 86400000);
      driver.subscriptionStatus = 'active';
    }
    if (driver.subscriptionStatus === 'expired') {
      driver.isOnline = false;
    }
    const saved = await this.userRepository.save(driver);
    this.notificationsService?.emitEvent('admin:dashboard', 'admin:user_updated', {
      userId: saved.id,
      role: saved.role,
      subscriptionPlan: saved.subscriptionPlan,
      subscriptionStatus: saved.subscriptionStatus,
    });
    return saved;
  }
}
