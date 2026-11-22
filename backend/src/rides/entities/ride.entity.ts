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

  @Column({
    type: 'enum',
    enum: PaymentMethod,
    default: PaymentMethod.CASH,
  })
  paymentMethod: PaymentMethod;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
