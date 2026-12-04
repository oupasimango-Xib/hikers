import { useState, useEffect } from 'react';
import { io } from 'socket.io-client';
import { Header, AdminNotificationItem } from './components/Header';
import { Sidebar, DashboardTab } from './components/Sidebar';
import { FleetMap, DriverMarker } from './components/FleetMap';
import { DriverVerificationQueue, DriverApplicant } from './components/DriverVerificationQueue';
import { RideMonitor, RideMonitorItem } from './components/RideMonitor';
import { SosIncidentDesk, SosAlertItem } from './components/SosIncidentDesk';
import { MetricsCards } from './components/MetricsCards';
import { AdminLoginGate, AdminSession } from './components/AdminLoginGate';
import { PassengerDirectory, PassengerRecord } from './components/PassengerDirectory';
import { DriverSubscriptions } from './components/DriverSubscriptions';
import { RefreshCw, Download } from 'lucide-react';

const API_BASE = 'http://localhost:4000';

// South African seed data for operations console
const initialDrivers: DriverMarker[] = [
  {
    id: 'drv-1',
    name: 'Sipho Ndlovu',
    vehicleMake: 'Toyota',
    vehicleModel: 'Corolla Quest',
    vehiclePlate: 'GP 849-210',
    vehicleClass: 'standard',
    lat: -26.1952,
    lng: 28.0345,
    isOnline: true,
    status: 'idle',
  },
  {
    id: 'drv-2',
    name: 'Thabo Mokoena',
    vehicleMake: 'Toyota',
    vehicleModel: 'Hilux Double Cab (Bakkie)',
    vehiclePlate: 'GP 512-998',
    vehicleClass: 'bakkie',
    lat: -26.1450,
    lng: 28.0560,
    isOnline: true,
    status: 'on_trip',
  },
  {
    id: 'drv-3',
    name: 'Pieter van der Merwe',
    vehicleMake: 'Toyota',
    vehicleModel: 'Rumion 7-Seater',
    vehiclePlate: 'CA 394-821',
    vehicleClass: 'xl',
    lat: -33.9188,
    lng: 18.4233,
    isOnline: true,
    status: 'idle',
  },
  {
    id: 'drv-4',
    name: 'Nomsa Khumalo',
    vehicleMake: 'Volkswagen',
    vehicleModel: 'Polo Sedan',
    vehiclePlate: 'CA 712-441',
    vehicleClass: 'comfort',
    lat: -33.9350,
    lng: 18.4110,
    isOnline: true,
    status: 'idle',
  },
  {
    id: 'drv-5',
    name: 'Kabelo Mampa',
    vehicleMake: 'Toyota',
    vehicleModel: 'Corolla Quest (Polokwane LP)',
    vehiclePlate: 'LP 412-890',
    vehicleClass: 'standard',
    lat: -23.9045,
    lng: 29.4689,
    isOnline: true,
    status: 'on_trip',
  },
  {
    id: 'drv-6',
    name: 'Mpho Chauke',
    vehicleMake: 'Suzuki',
    vehicleModel: 'Ertiga XL (Pretoria)',
    vehiclePlate: 'GP 718-304',
    vehicleClass: 'xl',
    lat: -25.7479,
    lng: 28.2379,
    isOnline: true,
    status: 'idle',
  },
];

const initialApplicants: DriverApplicant[] = [
  {
    id: 'app-1',
    name: 'Lwazi Dlamini',
    phone: '+27 82 456 7890',
    licenseNumber: 'ZA-DL-890214',
    prdpNumber: 'PRDP-GP-2026-991',
    vehicleMake: 'Toyota',
    vehicleModel: 'Starlet',
    vehiclePlate: 'GP 632-119',
    vehicleColor: 'Silver',
    vehicleClass: 'standard',
    verificationStatus: 'submitted',
    subscriptionPlan: 'weekly_starter',
    subscriptionStatus: 'trial',
    subscriptionFeeZar: 299,
    vehiclePlanType: 'own_car',
    submittedAt: new Date(Date.now() - 3600000).toISOString(),
  },
  {
    id: 'app-2',
    name: 'Kagiso Radebe',
    phone: '+27 71 234 5678',
    licenseNumber: 'ZA-DL-773412',
    prdpNumber: 'PRDP-GP-2026-440',
    vehicleMake: 'Isuzu',
    vehicleModel: 'D-Max Bakkie',
    vehiclePlate: 'GP 901-523',
    vehicleColor: 'White',
    vehicleClass: 'bakkie',
    verificationStatus: 'submitted',
    subscriptionPlan: 'monthly_pro',
    subscriptionStatus: 'trial',
    subscriptionFeeZar: 999,
    vehiclePlanType: 'vehicle_finance',
    submittedAt: new Date(Date.now() - 7200000).toISOString(),
  },
  {
    id: 'app-3',
    name: 'Rendani Netshivhazwaulu',
    phone: '+27 82 111 0008',
    licenseNumber: 'ZA-DL-881230-LP',
    prdpNumber: 'PRDP-LP-2026-512',
    vehicleMake: 'Toyota',
    vehicleModel: 'Hilux Bakkie (Thohoyandou LP)',
    vehiclePlate: 'LP 908-311',
    vehicleColor: 'Grey',
    vehicleClass: 'bakkie',
    verificationStatus: 'submitted',
    subscriptionPlan: 'weekly_starter',
    subscriptionStatus: 'active',
    subscriptionFeeZar: 299,
    subscriptionExpiresAt: new Date(Date.now() + 6 * 86400000).toISOString(),
    vehiclePlanType: 'long_term_rental',
    monthlyKmPackage: 6000,
    submittedAt: new Date(Date.now() - 5400000).toISOString(),
  },
  {
    id: 'app-4',
    name: 'Kabelo Mampa',
    phone: '+27 82 111 0006',
    licenseNumber: 'ZA-DL-614509-LP',
    prdpNumber: 'PRDP-LP-2026-304',
    vehicleMake: 'Toyota',
    vehicleModel: 'Corolla Quest (Polokwane LP)',
    vehiclePlate: 'LP 412-890',
    vehicleColor: 'White',
    vehicleClass: 'standard',
    verificationStatus: 'verified',
    subscriptionPlan: 'monthly_pro',
    subscriptionStatus: 'active',
    subscriptionFeeZar: 999,
    subscriptionExpiresAt: new Date(Date.now() + 21 * 86400000).toISOString(),
    vehiclePlanType: 'own_car',
    submittedAt: new Date(Date.now() - 86400000).toISOString(),
  },
  {
    id: 'app-5',
    name: 'Mpho Chauke',
    phone: '+27 82 111 0007',
    licenseNumber: 'ZA-DL-509812-GP',
    prdpNumber: 'PRDP-GP-2026-718',
    vehicleMake: 'Suzuki',
    vehicleModel: 'Ertiga XL (Pretoria)',
    vehiclePlate: 'GP 718-304',
    vehicleColor: 'Silver',
    vehicleClass: 'xl',
    verificationStatus: 'verified',
    subscriptionPlan: 'fleet_unlimited',
    subscriptionStatus: 'past_due',
    subscriptionFeeZar: 1499,
    subscriptionExpiresAt: new Date(Date.now() - 2 * 86400000).toISOString(),
    vehiclePlanType: 'long_term_rental',
    monthlyKmPackage: 8000,
    submittedAt: new Date(Date.now() - 172800000).toISOString(),
  },
];

const initialRides: RideMonitorItem[] = [
  {
    id: 'ride-900l',
    passengerName: 'Tshepo Ramaphosa',
    driverId: 'drv-5',
    driverName: 'Kabelo Mampa',
    originAddress: 'Polokwane CBD, Limpopo',
    destAddress: 'Mall of the North, Polokwane',
    originLat: -23.9045,
    originLng: 29.4689,
    destLat: -23.8781,
    destLng: 29.5008,
    fareZar: 74.0,
    vehicleClass: 'standard',
    status: 'in_progress',
    paymentMethod: 'cash',
    createdAt: new Date(Date.now() - 420000).toISOString(),
  },
  {
    id: 'ride-901p',
    passengerName: 'Karabo Molefe',
    driverId: 'drv-6',
    driverName: 'Mpho Chauke',
    originAddress: 'Hatfield Gautrain Station, PTA',
    destAddress: 'Menlyn Maine, Pretoria',
    originLat: -25.7479,
    originLng: 28.2379,
    destLat: -25.7867,
    destLng: 28.2797,
    fareZar: 135.0,
    vehicleClass: 'xl',
    status: 'driver_arriving',
    paymentMethod: 'ozow',
    createdAt: new Date(Date.now() - 540000).toISOString(),
  },
  {
    id: 'ride-901a',
    passengerName: 'Naledi Sithole',
    driverId: 'drv-2',
    driverName: 'Thabo Mokoena',
    originAddress: 'Rosebank Gautrain Station, JHB',
    destAddress: 'Sandton City Mall, JHB',
    originLat: -26.1467,
    originLng: 28.0416,
    destLat: -26.1076,
    destLng: 28.0567,
    fareZar: 85.0,
    vehicleClass: 'bakkie',
    status: 'in_progress',
    paymentMethod: 'ozow',
    createdAt: new Date(Date.now() - 600000).toISOString(),
  },
  {
    id: 'ride-902b',
    passengerName: 'David Meyer',
    driverId: 'drv-1',
    driverName: 'Sipho Ndlovu',
    originAddress: 'Braamfontein, JHB',
    destAddress: 'Maboneng Precinct, JHB',
    originLat: -26.1929,
    originLng: 28.0305,
    destLat: -26.2044,
    destLng: 28.0603,
    fareZar: 55.0,
    vehicleClass: 'standard',
    status: 'driver_arriving',
    paymentMethod: 'cash',
    createdAt: new Date(Date.now() - 1200000).toISOString(),
  },
  {
    id: 'ride-903c',
    passengerName: 'Amina Patel',
    driverName: undefined,
    originAddress: 'V&A Waterfront, Cape Town',
    destAddress: 'Camps Bay Beach, Cape Town',
    originLat: -33.9036,
    originLng: 18.4205,
    destLat: -33.9508,
    destLng: 18.3782,
    fareZar: 110.0,
    vehicleClass: 'comfort',
    status: 'pending',
    paymentMethod: 'peach',
    createdAt: new Date(Date.now() - 180000).toISOString(),
  },
];

const initialSosAlerts: SosAlertItem[] = [
  {
    id: 'sos-001',
    userName: 'Lerato Zulu',
    userPhone: '+27 84 555 1234',
    userRole: 'passenger',
    latitude: -26.1989,
    longitude: 28.0289,
    incidentDetails: 'Emergency Beacon triggered: Vehicle diverted unexpectedly from route',
    status: 'triggered',
    createdAt: new Date(Date.now() - 300000).toISOString(),
  },
];

const initialPassengers: PassengerRecord[] = [
  {
    id: 'pax-1',
    name: 'Naledi Sithole',
    phone: '+27831234567',
    email: 'naledi.sithole@wits.ac.za',
    saIdNumber: '9405120184083',
    status: 'active',
    photoVerified: true,
    emergencyContactName: 'Sipho Sithole',
    emergencyContactPhone: '+27824441100',
    rating: 4.95,
  },
  {
    id: 'pax-2',
    name: 'Tshepo Ramaphosa',
    phone: '+27725550192',
    email: 'tshepo.polokwane@gmail.com',
    saIdNumber: '9208145109081',
    status: 'active',
    photoVerified: true,
    emergencyContactName: 'Mmapula Ramaphosa',
    emergencyContactPhone: '+27829012233',
    rating: 4.90,
  },
  {
    id: 'pax-3',
    name: 'Karabo Molefe',
    phone: '+27849123344',
    email: 'karabo.hatfield@tuks.co.za',
    saIdNumber: '9803210234085',
    status: 'active',
    photoVerified: false,
    emergencyContactName: 'Thandi Molefe',
    emergencyContactPhone: '+27837771234',
    rating: 4.88,
  },
];

export default function App() {
  const [adminSession, setAdminSession] = useState<AdminSession | null>(() => {
    try {
      const saved = sessionStorage.getItem('hikers_admin_session');
      return saved ? (JSON.parse(saved) as AdminSession) : null;
    } catch {
      return null;
    }
  });
  const [currentTab, setCurrentTab] = useState<DashboardTab>('fleet');
  const [drivers, setDrivers] = useState<DriverMarker[]>(initialDrivers);
  const [applicants, setApplicants] = useState<DriverApplicant[]>(initialApplicants);
  const [passengers, setPassengers] = useState<PassengerRecord[]>(initialPassengers);
  const [rides, setRides] = useState<RideMonitorItem[]>(initialRides);
  const [sosAlerts, setSosAlerts] = useState<SosAlertItem[]>(initialSosAlerts);
  const [notifications, setNotifications] = useState<AdminNotificationItem[]>([
    {
      id: 'notif-seed-driver',
      type: 'new_signup',
      title: 'New Driver Signed Up',
      message: 'Lwazi Dlamini (+27821110005) registered as a driver (weekly_starter). Awaiting Admin review.',
      targetRole: 'driver',
      userName: 'Lwazi Dlamini',
      userPhone: '+27821110005',
      subscriptionPlan: 'weekly_starter',
      isRead: false,
      createdAt: new Date(Date.now() - 420000).toISOString(),
    },
    {
      id: 'notif-seed-pax',
      type: 'new_signup',
      title: 'New Passenger Signed Up',
      message: 'Naledi Sithole (+27831234567) registered as a verified passenger.',
      targetRole: 'passenger',
      userName: 'Naledi Sithole',
      userPhone: '+27831234567',
      isRead: true,
      createdAt: new Date(Date.now() - 3600000).toISOString(),
    },
  ]);
  const [signupToast, setSignupToast] = useState<AdminNotificationItem | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<string>('Live Demo Seed');
  const [isSyncing, setIsSyncing] = useState(false);
  const [socketConnected, setSocketConnected] = useState(false);
  const [lastTelemetryAt, setLastTelemetryAt] = useState<number | null>(() => Date.now());

  const syncFromBackend = async () => {
    if (!adminSession?.accessToken) {
      setLastSyncedAt(`Local Refresh • ${new Date().toLocaleTimeString()}`);
      return;
    }
    setIsSyncing(true);
    const headers = { Authorization: `Bearer ${adminSession.accessToken}` };
    try {
      const [drvRes, paxRes, fleetRes, ridesRes, alertsRes, notifRes] = await Promise.all([
        fetch(`${API_BASE}/users/drivers`, { headers }),
        fetch(`${API_BASE}/users/passengers`, { headers }),
        fetch(`${API_BASE}/drivers/fleet`, { headers }),
        fetch(`${API_BASE}/rides`, { headers }),
        fetch(`${API_BASE}/safety/alerts`, { headers }),
        fetch(`${API_BASE}/notifications/admin`, { headers }),
      ]);

      if (fleetRes.ok) {
        const fleet = await fleetRes.json();
        if (Array.isArray(fleet) && fleet.length > 0) {
          setDrivers(
            fleet.map((f: any) => ({
              id: f.driverId,
              name: f.driverName || 'Driver',
              phone: f.phone,
              vehicleMake: f.vehicleMake || 'Vehicle',
              vehicleModel: f.vehicleModel || 'Standard',
              vehiclePlate: f.vehiclePlate || 'N/A',
              vehicleClass: f.vehicleClass || 'standard',
              lat: Number(f.lat || -26.1952),
              lng: Number(f.lng || 28.0345),
              heading: typeof f.heading === 'number' ? f.heading : undefined,
              speed: typeof f.speed === 'number' ? f.speed : undefined,
              updatedAt: typeof f.updatedAt === 'number' ? f.updatedAt : Date.now(),
              isOnline: Boolean(f.isOnline),
              status: 'idle' as const,
            })),
          );
          setLastTelemetryAt(Date.now());
        }
      }

      if (drvRes.ok) {
        const list = await drvRes.json();
        if (Array.isArray(list) && list.length > 0) {
          setApplicants(
            list.map((d: any) => ({
              id: d.id,
              name: d.name || 'Driver Applicant',
              phone: d.phone,
              saIdNumber: d.saIdNumber,
              status: d.status || 'active',
              profilePhotoUrl: d.profilePhotoUrl,
              idDocumentPhotoUrl: d.idDocumentPhotoUrl,
              vehiclePhotoUrl: d.vehiclePhotoUrl,
              licenseNumber: d.licenseNumber || 'PENDING',
              prdpNumber: d.prdpNumber || 'PENDING',
              vehicleMake: d.vehicleMake || 'Vehicle',
              vehicleModel: d.vehicleModel || 'Pending',
              vehiclePlate: d.vehiclePlate || 'N/A',
              vehicleColor: d.vehicleColor || 'Standard',
              vehicleClass: d.vehicleClass || 'standard',
              verificationStatus: d.verificationStatus || 'submitted',
              submittedAt: d.createdAt || new Date().toISOString(),
              subscriptionPlan: d.subscriptionPlan || 'monthly_pro',
              subscriptionStatus: d.subscriptionStatus || 'active',
              subscriptionFeeZar: Number(d.subscriptionFeeZar || 999),
              subscriptionExpiresAt: d.subscriptionExpiresAt,
              vehiclePlanType: d.vehiclePlanType || 'own_car',
              monthlyKmPackage: d.monthlyKmPackage,
            })),
          );
        }
      }

      if (paxRes.ok) {
        const paxList = await paxRes.json();
        if (Array.isArray(paxList) && paxList.length > 0) {
          setPassengers(
            paxList.map((p: any) => ({
              id: p.id,
              name: p.name || 'Passenger',
              phone: p.phone,
              email: p.email,
              saIdNumber: p.saIdNumber,
              status: p.status || 'active',
              photoVerified: Boolean(p.photoVerified),
              profilePhotoUrl: p.profilePhotoUrl,
              idDocumentPhotoUrl: p.idDocumentPhotoUrl,
              emergencyContactName: p.emergencyContactName,
              emergencyContactPhone: p.emergencyContactPhone,
              rating: Number(p.rating || 5.0),
              createdAt: p.createdAt,
            })),
          );
        }
      }

      if (ridesRes.ok) {
        const rideList = await ridesRes.json();
        if (Array.isArray(rideList) && rideList.length > 0) {
          setRides(
            rideList.map((r: any) => ({
              id: r.id,
              passengerName: r.passenger?.name || 'Passenger',
              driverId: r.driverId || r.driver?.id,
              driverName: r.driver?.name,
              originAddress: r.originAddress,
              destAddress: r.destAddress,
              originLat: r.originLat !== undefined ? Number(r.originLat) : undefined,
              originLng: r.originLng !== undefined ? Number(r.originLng) : undefined,
              destLat: r.destLat !== undefined ? Number(r.destLat) : undefined,
              destLng: r.destLng !== undefined ? Number(r.destLng) : undefined,
              fareZar: Number(r.fare || 0),
              vehicleClass: r.vehicleClass || 'standard',
              status: r.status,
              paymentMethod: r.paymentMethod || 'cash',
              createdAt: r.createdAt || new Date().toISOString(),
            })),
          );
        }
      }

      if (alertsRes.ok) {
        const alertList = await alertsRes.json();
        if (Array.isArray(alertList) && alertList.length > 0) {
          setSosAlerts(
            alertList.map((a: any) => ({
              id: a.id,
              userName: a.user?.name || 'HIKERS User',
              userPhone: a.user?.phone || '',
              userRole: a.user?.role || 'passenger',
              latitude: Number(a.latitude || -26.1989),
              longitude: Number(a.longitude || 28.0289),
              incidentDetails: a.notes || 'Emergency SOS triggered',
              status: a.status || 'triggered',
              createdAt: a.createdAt || new Date().toISOString(),
            })),
          );
        }
      }
      if (notifRes.ok) {
        const notifList = await notifRes.json();
        if (Array.isArray(notifList)) {
          setNotifications(notifList);
        }
      }
      setLastSyncedAt(`Backend Synced • ${new Date().toLocaleTimeString()}`);
    } catch {
      setLastSyncedAt(`Cached Ops • ${new Date().toLocaleTimeString()}`);
    } finally {
      setIsSyncing(false);
    }
  };

  useEffect(() => {
    if (!adminSession?.accessToken) return;
    syncFromBackend();

    const handleIncomingNotification = (notif: AdminNotificationItem) => {
      setNotifications((prev) => [notif, ...prev.filter((n) => n.id !== notif.id)]);
      setSignupToast(notif);
      syncFromBackend();
    };

    const socket = io(API_BASE, { transports: ['websocket', 'polling'] });
    socket.on('connect', () => {
      setSocketConnected(true);
      socket.emit('join_room', { room: 'admin:dashboard' });
      socket.emit('join_room', { room: 'drivers:live' });
    });
    socket.on('disconnect', () => {
      setSocketConnected(false);
    });
    socket.on('admin:new_signup', handleIncomingNotification);
    socket.on('admin:notification', handleIncomingNotification);

    socket.on('driver:location_changed', (loc: any) => {
      if (typeof loc?.lat !== 'number' || typeof loc?.lng !== 'number') return;
      setLastTelemetryAt(Date.now());
      setDrivers((prev) => {
        const idx = prev.findIndex((d) => d.id === loc.driverId);
        const updatedMarker: DriverMarker = {
          id: loc.driverId,
          name: loc.driverName || 'Driver',
          phone: loc.phone,
          vehicleMake: loc.vehicleMake || 'Vehicle',
          vehicleModel: loc.vehicleModel || 'Standard',
          vehiclePlate: loc.vehiclePlate || 'N/A',
          vehicleClass: loc.vehicleClass || 'standard',
          lat: Number(loc.lat),
          lng: Number(loc.lng),
          heading: typeof loc.heading === 'number' ? loc.heading : undefined,
          speed: typeof loc.speed === 'number' ? loc.speed : undefined,
          updatedAt: Date.now(),
          isOnline: Boolean(loc.isOnline ?? true),
          status: idx >= 0 ? prev[idx].status : 'idle',
        };
        if (idx >= 0) {
          const next = [...prev];
          next[idx] = updatedMarker;
          return next;
        }
        return [updatedMarker, ...prev];
      });
    });

    socket.on('ride:created', (r: any) => {
      if (!r?.id) return;
      setLastTelemetryAt(Date.now());
      const item: RideMonitorItem = {
        id: r.id,
        passengerName: r.passenger?.name || 'Passenger',
        driverId: r.driverId || r.driver?.id,
        driverName: r.driver?.name,
        originAddress: r.originAddress,
        destAddress: r.destAddress,
        originLat: r.originLat !== undefined ? Number(r.originLat) : undefined,
        originLng: r.originLng !== undefined ? Number(r.originLng) : undefined,
        destLat: r.destLat !== undefined ? Number(r.destLat) : undefined,
        destLng: r.destLng !== undefined ? Number(r.destLng) : undefined,
        fareZar: Number(r.fare || 0),
        vehicleClass: r.vehicleClass || 'standard',
        status: r.status || 'pending',
        paymentMethod: r.paymentMethod || 'cash',
        createdAt: r.createdAt || new Date().toISOString(),
      };
      setRides((prev) => [item, ...prev.filter((existing) => existing.id !== item.id)]);
    });

    socket.on('ride:status_changed', (r: any) => {
      if (!r?.id) return;
      setLastTelemetryAt(Date.now());
      setRides((prev) => {
        const idx = prev.findIndex((existing) => existing.id === r.id);
        const mapped: RideMonitorItem = {
          id: r.id,
          passengerName: r.passenger?.name || prev[idx]?.passengerName || 'Passenger',
          driverId: r.driverId || r.driver?.id || prev[idx]?.driverId,
          driverName: r.driver?.name || prev[idx]?.driverName,
          originAddress: r.originAddress || prev[idx]?.originAddress || '',
          destAddress: r.destAddress || prev[idx]?.destAddress || '',
          originLat: r.originLat !== undefined ? Number(r.originLat) : prev[idx]?.originLat,
          originLng: r.originLng !== undefined ? Number(r.originLng) : prev[idx]?.originLng,
          destLat: r.destLat !== undefined ? Number(r.destLat) : prev[idx]?.destLat,
          destLng: r.destLng !== undefined ? Number(r.destLng) : prev[idx]?.destLng,
          fareZar: Number(r.fare ?? prev[idx]?.fareZar ?? 0),
          vehicleClass: r.vehicleClass || prev[idx]?.vehicleClass || 'standard',
          status: r.status,
          paymentMethod: r.paymentMethod || prev[idx]?.paymentMethod || 'cash',
          createdAt: r.createdAt || prev[idx]?.createdAt || new Date().toISOString(),
        };
        if (idx >= 0) {
          const next = [...prev];
          next[idx] = mapped;
          return next;
        }
        return [mapped, ...prev];
      });
    });

    socket.on('safety:emergency_sos', (a: any) => {
      if (!a?.alertId && !a?.id) return;
      setLastTelemetryAt(Date.now());
      const alertItem: SosAlertItem = {
        id: a.alertId || a.id,
        userName: a.userName || 'HIKERS User',
        userPhone: a.userPhone || '',
        userRole: a.userRole || 'passenger',
        latitude: Number(a.latitude || -26.1989),
        longitude: Number(a.longitude || 28.0289),
        incidentDetails: a.incidentDetails || 'EMERGENCY SOS BEACON TRIGGERED',
        status: 'triggered',
        createdAt: a.timestamp || new Date().toISOString(),
      };
      setSosAlerts((prev) => [alertItem, ...prev.filter((s) => s.id !== alertItem.id)]);
    });

    socket.on('safety:alert_updated', (updated: any) => {
      if (!updated?.id) return;
      setSosAlerts((prev) =>
        prev.map((a) => (a.id === updated.id ? { ...a, status: updated.status } : a)),
      );
    });

    const pollTimer = window.setInterval(() => {
      syncFromBackend();
    }, 15000);

    return () => {
      window.clearInterval(pollTimer);
      setSocketConnected(false);
      socket.disconnect();
    };
  }, [adminSession]);

  // Smooth real-time GPS simulation tick for local seeded demo fleet nodes only
  useEffect(() => {
    if (!adminSession) return;
    const simTimer = window.setInterval(() => {
      setDrivers((prev) =>
        prev.map((drv, idx) => {
          if (!drv.id.startsWith('drv-') || !drv.isOnline) return drv;
          const phase = Date.now() / 4000 + idx * 1.4;
          const dLat = Math.sin(phase) * 0.00045;
          const dLng = Math.cos(phase) * 0.00045;
          const heading = Math.round(((Math.atan2(dLng, dLat) * 180) / Math.PI + 360) % 360);
          return {
            ...drv,
            lat: drv.lat + dLat,
            lng: drv.lng + dLng,
            heading,
            speed: drv.status === 'on_trip' ? 48 : 26,
            updatedAt: Date.now(),
          };
        }),
      );
      setLastTelemetryAt(Date.now());
    }, 3000);
    return () => window.clearInterval(simTimer);
  }, [adminSession]);

  const handleLoginSuccess = (session: AdminSession) => {
    try {
      sessionStorage.setItem('hikers_admin_session', JSON.stringify(session));
    } catch {}
    setAdminSession(session);
  };

  const handleLogout = () => {
    try {
      sessionStorage.removeItem('hikers_admin_session');
    } catch {}
    setAdminSession(null);
  };

  if (!adminSession) {
    return <AdminLoginGate onLoginSuccess={handleLoginSuccess} />;
  }

  // Verification action handler
  const handleVerifyDriver = async (id: string, status: 'verified' | 'rejected') => {
    setApplicants((prev) =>
      prev.map((app) => (app.id === id ? { ...app, verificationStatus: status } : app)),
    );
    if (adminSession.accessToken) {
      try {
        await fetch(`${API_BASE}/users/drivers/${id}/verify`, {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${adminSession.accessToken}`,
          },
          body: JSON.stringify({ status }),
        });
      } catch {}
    }
  };

  // SOS resolution handler
  const handleResolveSos = async (id: string, status: 'dispatched' | 'resolved' | 'false_alarm') => {
    setSosAlerts((prev) =>
      prev.map((alert) => (alert.id === id ? { ...alert, status } : alert)),
    );
    if (adminSession.accessToken) {
      try {
        await fetch(`${API_BASE}/safety/alerts/${id}`, {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${adminSession.accessToken}`,
          },
          body: JSON.stringify({ status }),
        });
      } catch {}
    }
  };

  // Account suspend / activate handler (drivers & passengers)
  const handleToggleAccountStatus = async (id: string, nextStatus: 'active' | 'suspended') => {
    setApplicants((prev) =>
      prev.map((app) => (app.id === id ? { ...app, status: nextStatus } : app)),
    );
    setPassengers((prev) =>
      prev.map((pax) => (pax.id === id ? { ...pax, status: nextStatus } : pax)),
    );
    if (adminSession.accessToken) {
      try {
        await fetch(`${API_BASE}/users/${id}/status`, {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${adminSession.accessToken}`,
          },
          body: JSON.stringify({ status: nextStatus }),
        });
      } catch {}
    }
  };

  const handleUpdateSubscription = async (
    id: string,
    payload: {
      subscriptionPlan?: 'weekly_starter' | 'monthly_pro' | 'fleet_unlimited';
      subscriptionStatus?: 'active' | 'trial' | 'past_due' | 'expired';
      subscriptionFeeZar?: number;
      extendDays?: number;
      vehiclePlanType?: 'own_car' | 'vehicle_finance' | 'long_term_rental';
      monthlyKmPackage?: number;
    },
  ) => {
    setApplicants((prev) =>
      prev.map((app) => {
        if (app.id !== id) return app;
        const nextExpires = payload.extendDays
          ? new Date(Date.now() + payload.extendDays * 86400000).toISOString()
          : app.subscriptionExpiresAt;
        return {
          ...app,
          ...(payload.subscriptionPlan ? { subscriptionPlan: payload.subscriptionPlan } : {}),
          ...(payload.subscriptionStatus ? { subscriptionStatus: payload.subscriptionStatus } : {}),
          ...(payload.subscriptionFeeZar !== undefined
            ? { subscriptionFeeZar: payload.subscriptionFeeZar }
            : {}),
          ...(payload.vehiclePlanType ? { vehiclePlanType: payload.vehiclePlanType } : {}),
          ...(payload.monthlyKmPackage !== undefined
            ? { monthlyKmPackage: payload.monthlyKmPackage }
            : {}),
          subscriptionExpiresAt: nextExpires,
        };
      }),
    );

    if (adminSession.accessToken) {
      try {
        await fetch(`${API_BASE}/users/drivers/${id}/subscription`, {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${adminSession.accessToken}`,
          },
          body: JSON.stringify(payload),
        });
      } catch {}
    }
  };

  const handleExportCsv = () => {
    const header = 'ID,Passenger,Driver,Origin,Destination,Class,FareZAR,Payment,Status';
    const rows = rides.map(
      (r) =>
        `"${r.id}","${r.passengerName}","${r.driverName || 'Pending'}","${r.originAddress}","${r.destAddress}","${r.vehicleClass}",${r.fareZar},"${r.paymentMethod}","${r.status}"`,
    );
    const blob = new Blob([[header, ...rows].join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `hikers-ops-report-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const pendingVerificationsCount = applicants.filter(
    (a) => a.verificationStatus === 'submitted',
  ).length;

  const pastDueSubscriptionsCount = applicants.filter(
    (a) => a.subscriptionStatus === 'past_due' || a.subscriptionStatus === 'expired',
  ).length;

  const activeSosCount = sosAlerts.filter((a) => a.status === 'triggered').length;

  const handleMarkNotificationRead = async (id: string) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)),
    );
    if (adminSession.accessToken) {
      try {
        await fetch(`${API_BASE}/notifications/admin/${id}/read`, {
          method: 'PATCH',
          headers: { Authorization: `Bearer ${adminSession.accessToken}` },
        });
      } catch {}
    }
  };

  const handleMarkAllRead = async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    if (adminSession.accessToken) {
      try {
        await fetch(`${API_BASE}/notifications/admin/read-all`, {
          method: 'PATCH',
          headers: { Authorization: `Bearer ${adminSession.accessToken}` },
        });
      } catch {}
    }
  };

  const handleNotificationSelect = (n: AdminNotificationItem) => {
    setCurrentTab(n.targetRole === 'driver' ? 'verification' : 'passengers');
  };

  return (
    <div className="min-h-screen bg-slate-950 flex flex-col font-sans">
      <Header
        onlineDriversCount={drivers.filter((d) => d.isOnline).length}
        activeTripsCount={rides.filter((r) => r.status === 'in_progress').length}
        sosAlertsCount={activeSosCount}
        adminName={adminSession.name}
        adminPhone={adminSession.phone}
        onLogout={handleLogout}
        notifications={notifications}
        onMarkNotificationRead={handleMarkNotificationRead}
        onMarkAllRead={handleMarkAllRead}
        onNotificationSelect={handleNotificationSelect}
      />

      {signupToast && (
        <div className="fixed bottom-5 right-5 z-50 max-w-sm bg-slate-900 border border-amber-500/60 rounded-2xl p-4 shadow-2xl flex items-start gap-3">
          {signupToast.profilePhotoUrl && (
            <img
              src={signupToast.profilePhotoUrl}
              alt={signupToast.userName}
              className="w-10 h-10 rounded-xl object-cover border border-emerald-500 flex-shrink-0"
            />
          )}
          <div className="flex-1 min-w-0">
            <p className="text-xs font-black text-amber-400">{signupToast.title}</p>
            <p className="text-xs text-slate-200 mt-0.5">{signupToast.message}</p>
            <div className="flex gap-2 mt-2">
              <button
                type="button"
                onClick={() => {
                  handleMarkNotificationRead(signupToast.id);
                  handleNotificationSelect(signupToast);
                  setSignupToast(null);
                }}
                className="text-[11px] font-bold text-emerald-400 hover:underline"
              >
                Open {signupToast.targetRole === 'driver' ? 'Verification' : 'Passengers'}
              </button>
              <button
                type="button"
                onClick={() => setSignupToast(null)}
                className="text-[11px] text-slate-400 hover:text-white"
              >
                Dismiss
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="flex-1 flex overflow-hidden">
        <Sidebar
          currentTab={currentTab}
          onSelectTab={setCurrentTab}
          pendingVerificationsCount={pendingVerificationsCount}
          pastDueSubscriptionsCount={pastDueSubscriptionsCount}
          passengersCount={passengers.length}
          activeSosCount={activeSosCount}
        />

        <main className="flex-1 p-6 overflow-y-auto space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-slate-200 uppercase tracking-wider">
                SA National Operations Command
              </h2>
              <p className="text-xs text-slate-500">Sync Status: {lastSyncedAt}</p>
            </div>
            <button
              onClick={syncFromBackend}
              disabled={isSyncing}
              className="px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-semibold text-amber-400 flex items-center gap-2 transition"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
              <span>{isSyncing ? 'Syncing Telemetry...' : 'Sync Live Ops'}</span>
            </button>
          </div>

          {/* Top KPI Metrics */}
          <MetricsCards
            totalRevenueZar={142850.0}
            activeRidersCount={Math.max(384, passengers.length)}
            onlineDriversCount={drivers.filter((d) => d.isOnline).length}
            safetyScorePercent={99.8}
          />

          {/* Tab Views */}
          {currentTab === 'fleet' && (
            <div className="space-y-4">
              <FleetMap
                drivers={drivers}
                rides={rides}
                sosAlerts={sosAlerts}
                socketConnected={socketConnected}
                lastTelemetryAt={lastTelemetryAt}
                onRefresh={syncFromBackend}
                onOpenSosTab={() => setCurrentTab('sos')}
              />
            </div>
          )}

          {currentTab === 'verification' && (
            <DriverVerificationQueue
              applicants={applicants}
              onVerify={handleVerifyDriver}
              onToggleStatus={handleToggleAccountStatus}
            />
          )}

          {currentTab === 'subscriptions' && (
            <DriverSubscriptions
              drivers={applicants}
              onUpdateSubscription={handleUpdateSubscription}
            />
          )}

          {currentTab === 'passengers' && (
            <PassengerDirectory
              passengers={passengers}
              onToggleStatus={handleToggleAccountStatus}
            />
          )}

          {currentTab === 'rides' && <RideMonitor rides={rides} />}

          {currentTab === 'sos' && (
            <SosIncidentDesk alerts={sosAlerts} onResolve={handleResolveSos} />
          )}

          {currentTab === 'analytics' && (
            <div className="space-y-6">
              <div className="bg-slate-900 p-6 rounded-xl border border-slate-800 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="font-bold text-slate-100 text-lg">South Africa Ride Volumes & Regional Payouts</h3>
                    <p className="text-xs text-slate-400">
                      Performance across Limpopo, Johannesburg, Pretoria & Coastal SA (85% Driver / 15% Platform)
                    </p>
                  </div>
                  <button
                    onClick={handleExportCsv}
                    className="px-3.5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 shadow"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Export Ops Report CSV</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="p-4 bg-slate-950 rounded-lg border border-slate-800">
                    <p className="text-xs text-slate-400">Total Bakkie Utility Bookings</p>
                    <p className="text-xl font-bold text-amber-400 font-mono mt-1">R48,320.00</p>
                    <p className="text-[11px] text-slate-500 mt-1">Furniture, hardware & farm/township loads</p>
                  </div>
                  <div className="p-4 bg-slate-950 rounded-lg border border-slate-800">
                    <p className="text-xs text-slate-400">Standard, Comfort & XL Commutes</p>
                    <p className="text-xl font-bold text-emerald-400 font-mono mt-1">R94,530.00</p>
                    <p className="text-[11px] text-slate-500 mt-1">Limpopo, Gautrain JHB/PTA & campus corridors</p>
                  </div>
                  <div className="p-4 bg-slate-950 rounded-lg border border-slate-800">
                    <p className="text-xs text-slate-400">Platform Commission Split (15%)</p>
                    <p className="text-xl font-bold text-blue-400 font-mono mt-1">R21,427.50</p>
                    <p className="text-[11px] text-slate-500 mt-1">R121,422.50 disbursed directly to drivers</p>
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-2">
                  <div className="p-4 bg-slate-950 rounded-xl border border-slate-800 space-y-3">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-300">
                      Regional Demand Share
                    </h4>
                    {[
                      { label: 'Johannesburg Metro (GP)', pct: 42, zar: 'R59,997', color: 'bg-amber-500' },
                      { label: 'Limpopo (Polokwane / Turfloop / Vhembe)', pct: 28, zar: 'R39,998', color: 'bg-emerald-500' },
                      { label: 'Pretoria / Tshwane (PTA)', pct: 21, zar: 'R29,998', color: 'bg-blue-500' },
                      { label: 'Other SA (CPT / DBN / National)', pct: 9, zar: 'R12,857', color: 'bg-purple-500' },
                    ].map((row) => (
                      <div key={row.label} className="space-y-1">
                        <div className="flex justify-between text-xs">
                          <span className="text-slate-300 font-medium">{row.label}</span>
                          <span className="font-mono text-slate-200">{row.zar} ({row.pct}%)</span>
                        </div>
                        <div className="h-2 bg-slate-900 rounded-full overflow-hidden">
                          <div className={`h-full ${row.color}`} style={{ width: `${row.pct}%` }} />
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="p-4 bg-slate-950 rounded-xl border border-slate-800 space-y-3">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-300">
                      Payment Channel Split
                    </h4>
                    {[
                      { label: 'Ozow Instant EFT', pct: 46, color: 'bg-emerald-400' },
                      { label: 'Cash to Verified Driver', pct: 38, color: 'bg-amber-400' },
                      { label: 'Peach Card Checkout', pct: 16, color: 'bg-blue-400' },
                    ].map((pay) => (
                      <div key={pay.label} className="space-y-1">
                        <div className="flex justify-between text-xs">
                          <span className="text-slate-300 font-medium">{pay.label}</span>
                          <span className="font-mono text-slate-200">{pay.pct}%</span>
                        </div>
                        <div className="h-2 bg-slate-900 rounded-full overflow-hidden">
                          <div className={`h-full ${pay.color}`} style={{ width: `${pay.pct}%` }} />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
