import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from 'typeorm';

export enum UserRole {
  PASSENGER = 'passenger',
  DRIVER = 'driver',
  ADMIN = 'admin',
  SAFETY_OPS = 'safety_ops',
}

export enum UserStatus {
  ACTIVE = 'active',
  PENDING_VERIFICATION = 'pending_verification',
  SUSPENDED = 'suspended',
}

export enum DriverVerificationStatus {
  UNVERIFIED = 'unverified',
  SUBMITTED = 'submitted',
  VERIFIED = 'verified',
  REJECTED = 'rejected',
}

@Entity('users')
export class User {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Index({ unique: true })
  @Column({ type: 'varchar', length: 20 })
  phone: string; // e.g. +27821234567

  @Column({ type: 'varchar', length: 100, nullable: true })
  name: string;

  @Column({ type: 'varchar', length: 255, nullable: true })
  email: string;

  @Column({ type: 'varchar', length: 13, nullable: true })
  saIdNumber: string; // 13-digit South African ID number

  @Column({
    type: 'enum',
    enum: UserRole,
    default: UserRole.PASSENGER,
  })
  role: UserRole;

  @Column({
    type: 'enum',
    enum: UserStatus,
    default: UserStatus.ACTIVE,
  })
  status: UserStatus;

  @Column({ type: 'text', nullable: true })
  profilePhotoUrl: string;

  @Column({ type: 'text', nullable: true })
  idDocumentPhotoUrl: string;

  @Column({ type: 'text', nullable: true })
  vehiclePhotoUrl: string;

  @Column({ type: 'boolean', default: false })
  photoVerified: boolean;

  // Driver-specific fields
  @Column({
    type: 'enum',
    enum: DriverVerificationStatus,
    default: DriverVerificationStatus.UNVERIFIED,
  })
  verificationStatus: DriverVerificationStatus;

  @Column({ type: 'varchar', length: 50, nullable: true })
  licenseNumber: string;

  @Column({ type: 'varchar', length: 50, nullable: true })
  prdpNumber: string; // South African Professional Driving Permit

  @Column({ type: 'varchar', length: 100, nullable: true })
  vehicleMake: string; // e.g. Toyota

  @Column({ type: 'varchar', length: 100, nullable: true })
  vehicleModel: string; // e.g. Corolla Quest or Hilux Bakkie

  @Column({ type: 'varchar', length: 20, nullable: true })
  vehiclePlate: string; // e.g. LP 123-456 or GP 789-012

  @Column({ type: 'varchar', length: 50, nullable: true })
  vehicleColor: string;

  @Column({ type: 'varchar', length: 20, default: 'standard' })
  vehicleClass: string; // standard, comfort, xl, bakkie

  @Column({ type: 'boolean', default: false })
  isOnline: boolean;

  // Bro-style Pure Subscription & Vehicle Rental/Finance Fields
  @Column({ type: 'varchar', length: 50, default: 'monthly_pro' })
  subscriptionPlan: string; // weekly_starter, monthly_pro, fleet_unlimited

  @Column({ type: 'varchar', length: 30, default: 'active' })
  subscriptionStatus: string; // active, trial, past_due, expired

  @Column({ type: 'decimal', precision: 10, scale: 2, default: 999.0 })
  subscriptionFeeZar: number;

  @Column({ type: 'timestamp', nullable: true })
  subscriptionExpiresAt: Date;

  @Column({ type: 'varchar', length: 40, default: 'own_car' })
  vehiclePlanType: string; // own_car, vehicle_finance, long_term_rental

  @Column({ type: 'int', nullable: true })
  monthlyKmPackage: number; // e.g. 1500, 3000, 5000, 8000, 10000

  // Passenger & Driver Safety Fields
  @Column({ type: 'varchar', length: 100, nullable: true })
  emergencyContactName: string;

  @Column({ type: 'varchar', length: 20, nullable: true })
  emergencyContactPhone: string;

  // Rating metrics
  @Column({ type: 'decimal', precision: 3, scale: 2, default: 5.0 })
  rating: number;

  @Column({ type: 'int', default: 0 })
  totalRatingsCount: number;

  @Column({ type: 'varchar', length: 255, nullable: true, select: false })
  currentHashedRefreshToken: string;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
