import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  JoinColumn,
  Index,
} from 'typeorm';
import { User } from '../../users/entities/user.entity';

export enum RideStatus {
  PENDING = 'pending',
  MATCHED = 'matched',
  DRIVER_ARRIVING = 'driver_arriving',
  IN_PROGRESS = 'in_progress',
  COMPLETED = 'completed',
  CANCELLED = 'cancelled',
}

export enum VehicleClass {
  STANDARD = 'standard',
  COMFORT = 'comfort',
  XL = 'xl',
  BAKKIE = 'bakkie', // South African utility/freight
}

export enum PaymentMethod {
  CASH = 'cash',
  CARD = 'card',
  OZOW = 'ozow',
  PEACH = 'peach',
}

export enum PaymentStatus {
  PENDING = 'pending',
  PAID = 'paid',
  FAILED = 'failed',
  REFUNDED = 'refunded',
}

@Entity('rides')
export class Ride {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'passenger_id' })
  passenger: User;

  @Column({ name: 'passenger_id' })
  passengerId: string;

  @ManyToOne(() => User, { nullable: true })
  @JoinColumn({ name: 'driver_id' })
  driver: User;

  @Column({ name: 'driver_id', nullable: true })
  driverId: string;

  @Column({ type: 'decimal', precision: 10, scale: 7 })
  originLat: number;

  @Column({ type: 'decimal', precision: 10, scale: 7 })
  originLng: number;

  @Column({ type: 'varchar', length: 255 })
  originAddress: string;

  @Column({ type: 'decimal', precision: 10, scale: 7 })
  destLat: number;

  @Column({ type: 'decimal', precision: 10, scale: 7 })
  destLng: number;

  @Column({ type: 'varchar', length: 255 })
  destAddress: string;

  @Index()
  @Column({
    type: 'enum',
    enum: RideStatus,
    default: RideStatus.PENDING,
  })
  status: RideStatus;

  @Column({
    type: 'enum',
    enum: VehicleClass,
    default: VehicleClass.STANDARD,
  })
  vehicleClass: VehicleClass;

  @Column({ type: 'decimal', precision: 10, scale: 2 })
  fare: number; // In South African Rand (ZAR)

  @Column({ type: 'decimal', precision: 8, scale: 2, default: 0 })
  distanceKm: number;

  @Column({ type: 'int', default: 0 })
  durationMin: number;

  @Column({
    type: 'enum',
    enum: PaymentMethod,
    default: PaymentMethod.CASH,
  })
  paymentMethod: PaymentMethod;

  @Column({
    type: 'enum',
    enum: PaymentStatus,
    default: PaymentStatus.PENDING,
  })
  paymentStatus: PaymentStatus;

  @Column({ type: 'varchar', length: 255, nullable: true })
  cancellationReason: string;

  @Column({ type: 'text', nullable: true })
  pickupPhotoUrl: string;

  @Column({ type: 'varchar', length: 6, nullable: true })
  pickupPin: string;

  @Column({ type: 'decimal', precision: 10, scale: 2, nullable: true })
  offeredFare: number;

  @Column({ type: 'jsonb', nullable: true })
  counterOffers: Array<{
    id: string;
    driverId: string;
    driverName: string;
    driverPhone: string;
    vehiclePlate: string;
    vehicleModel: string;
    rating: number;
    offeredFare: number;
    etaMin: number;
    createdAt: string;
  }>;

  @Column({ type: 'jsonb', nullable: true })
  ridePreferences: string[];

  @Column({ type: 'jsonb', nullable: true })
  chatMessages: Array<{
    id: string;
    senderId: string;
    senderRole: 'passenger' | 'driver';
    senderName: string;
    text: string;
    createdAt: string;
  }>;

  @Column({ type: 'decimal', precision: 10, scale: 2, default: 0 })
  driverTipZar: number;

  @Column({ type: 'int', nullable: true })
  passengerRating: number;

  @Column({ type: 'timestamp', nullable: true })
  startedAt: Date;

  @Column({ type: 'timestamp', nullable: true })
  completedAt: Date;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
