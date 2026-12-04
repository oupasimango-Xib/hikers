import {
  Injectable,
  NotFoundException,
  BadRequestException,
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

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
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
    Object.assign(user, dto);
    return this.userRepository.save(user);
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

    return this.userRepository.save(user);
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
    return this.userRepository.save(user);
  }

  async verifyDriver(id: string, dto: VerifyDriverDto): Promise<User> {
    const driver = await this.findById(id);
    if (driver.role !== UserRole.DRIVER) {
      throw new BadRequestException('User is not registered as a driver');
    }

    driver.verificationStatus = dto.status;
    if (dto.status === DriverVerificationStatus.VERIFIED) {
      driver.status = UserStatus.ACTIVE;
    } else if (dto.status === DriverVerificationStatus.REJECTED) {
      driver.isOnline = false;
      driver.status = UserStatus.PENDING_VERIFICATION;
    }
    return this.userRepository.save(driver);
  }
}
