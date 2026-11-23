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
import { Ride } from '../../rides/entities/ride.entity';

export enum AlertSeverity {
  LOW = 'low',
  MEDIUM = 'medium',
  HIGH = 'high',
  CRITICAL = 'critical',
}

export enum AlertStatus {
  TRIGGERED = 'triggered',
  DISPATCHED = 'dispatched',
  RESOLVED = 'resolved',
  FALSE_ALARM = 'false_alarm',
}

@Entity('safety_alerts')
export class SafetyAlert {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ManyToOne(() => Ride, { nullable: true })
  @JoinColumn({ name: 'ride_id' })
  ride: Ride;

  @Column({ name: 'ride_id', nullable: true })
  rideId: string;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'user_id' })
  user: User;

  @Column({ name: 'user_id' })
  userId: string;

  @Column({ type: 'varchar', length: 20 })
  userRole: string; // 'passenger' or 'driver'

  @Column({ type: 'decimal', precision: 10, scale: 7 })
  latitude: number;

  @Column({ type: 'decimal', precision: 10, scale: 7 })
  longitude: number;

  @Index()
  @Column({
    type: 'enum',
    enum: AlertSeverity,
    default: AlertSeverity.CRITICAL,
  })
  severity: AlertSeverity;

  @Index()
  @Column({
    type: 'enum',
    enum: AlertStatus,
    default: AlertStatus.TRIGGERED,
  })
  status: AlertStatus;

  @Column({ type: 'text', nullable: true })
  incidentDetails: string;

  @Column({ type: 'text', nullable: true })
  resolutionNotes: string;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
