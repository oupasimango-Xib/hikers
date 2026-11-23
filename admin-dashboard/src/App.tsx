import React, { useState, useEffect } from 'react';
import { Header } from './components/Header';
import { Sidebar, DashboardTab } from './components/Sidebar';
import { FleetMap, DriverMarker } from './components/FleetMap';
import { DriverVerificationQueue, DriverApplicant } from './components/DriverVerificationQueue';
import { RideMonitor, RideMonitorItem } from './components/RideMonitor';
import { SosIncidentDesk, SosAlertItem } from './components/SosIncidentDesk';
import { MetricsCards } from './components/MetricsCards';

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
    submittedAt: new Date(Date.now() - 7200000).toISOString(),
  },
  {
    id: 'app-3',
    name: 'Craig Johnson',
    phone: '+27 83 999 1234',
    licenseNumber: 'ZA-DL-651239',
    prdpNumber: 'PRDP-WC-2025-102',
    vehicleMake: 'Hyundai',
    vehicleModel: 'Grand i10',
    vehiclePlate: 'CA 129-940',
    vehicleColor: 'Grey',
    vehicleClass: 'standard',
    verificationStatus: 'verified',
    submittedAt: new Date(Date.now() - 86400000).toISOString(),
  },
];

const initialRides: RideMonitorItem[] = [
  {
    id: 'ride-901a',
    passengerName: 'Naledi Sithole',
    driverName: 'Thabo Mokoena',
    originAddress: 'Rosebank Gautrain Station, JHB',
    destAddress: 'Sandton City Mall, JHB',
    fareZar: 85.0,
    vehicleClass: 'bakkie',
    status: 'in_progress',
    paymentMethod: 'ozow',
    createdAt: new Date(Date.now() - 600000).toISOString(),
  },
  {
    id: 'ride-902b',
    passengerName: 'David Meyer',
    driverName: 'Sipho Ndlovu',
    originAddress: 'Braamfontein, JHB',
    destAddress: 'Maboneng Precinct, JHB',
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

export default function App() {
  const [currentTab, setCurrentTab] = useState<DashboardTab>('fleet');
  const [drivers, setDrivers] = useState<DriverMarker[]>(initialDrivers);
  const [applicants, setApplicants] = useState<DriverApplicant[]>(initialApplicants);
  const [rides, setRides] = useState<RideMonitorItem[]>(initialRides);
  const [sosAlerts, setSosAlerts] = useState<SosAlertItem[]>(initialSosAlerts);

  // Verification action handler
  const handleVerifyDriver = (id: string, status: 'verified' | 'rejected') => {
    setApplicants((prev) =>
      prev.map((app) => (app.id === id ? { ...app, verificationStatus: status } : app)),
    );
  };

  // SOS resolution handler
  const handleResolveSos = (id: string, status: 'dispatched' | 'resolved' | 'false_alarm') => {
    setSosAlerts((prev) =>
      prev.map((alert) => (alert.id === id ? { ...alert, status } : alert)),
    );
  };

  const pendingVerificationsCount = applicants.filter(
    (a) => a.verificationStatus === 'submitted',
  ).length;

  const activeSosCount = sosAlerts.filter((a) => a.status === 'triggered').length;

  return (
    <div className="min-h-screen bg-slate-950 flex flex-col font-sans">
      <Header
        onlineDriversCount={drivers.filter((d) => d.isOnline).length}
        activeTripsCount={rides.filter((r) => r.status === 'in_progress').length}
        sosAlertsCount={activeSosCount}
      />

      <div className="flex-1 flex overflow-hidden">
        <Sidebar
          currentTab={currentTab}
          onSelectTab={setCurrentTab}
          pendingVerificationsCount={pendingVerificationsCount}
          activeSosCount={activeSosCount}
        />

        <main className="flex-1 p-6 overflow-y-auto space-y-6">
          {/* Top KPI Metrics */}
          <MetricsCards
            totalRevenueZar={142850.0}
            activeRidersCount={384}
            onlineDriversCount={drivers.filter((d) => d.isOnline).length}
            safetyScorePercent={99.8}
          />

          {/* Tab Views */}
          {currentTab === 'fleet' && (
            <div className="space-y-4">
              <FleetMap drivers={drivers} />
            </div>
          )}

          {currentTab === 'verification' && (
            <DriverVerificationQueue
              applicants={applicants}
              onVerify={handleVerifyDriver}
            />
          )}

          {currentTab === 'rides' && <RideMonitor rides={rides} />}

          {currentTab === 'sos' && (
            <SosIncidentDesk alerts={sosAlerts} onResolve={handleResolveSos} />
          )}

          {currentTab === 'analytics' && (
            <div className="bg-slate-900 p-6 rounded-xl border border-slate-800 space-y-4">
              <h3 className="font-bold text-slate-100 text-lg">South Africa Ride Volumes & Payouts</h3>
              <p className="text-xs text-slate-400">
                Detailed breakdowns across Standard, Comfort, XL, and Bakkie categories.
              </p>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-4">
                <div className="p-4 bg-slate-950 rounded-lg border border-slate-800">
                  <p className="text-xs text-slate-400">Total Bakkie Utility Bookings</p>
                  <p className="text-xl font-bold text-amber-400 font-mono mt-1">R48,320.00</p>
                  <p className="text-[11px] text-slate-500 mt-1">Popular for furniture & hardware moving</p>
                </div>
                <div className="p-4 bg-slate-950 rounded-lg border border-slate-800">
                  <p className="text-xs text-slate-400">Standard & Comfort Commutes</p>
                  <p className="text-xl font-bold text-emerald-400 font-mono mt-1">R76,190.00</p>
                  <p className="text-[11px] text-slate-500 mt-1">Daily peak: Gautrain & Cape Town CBD</p>
                </div>
                <div className="p-4 bg-slate-950 rounded-lg border border-slate-800">
                  <p className="text-xs text-slate-400">Platform Commission Split (15%)</p>
                  <p className="text-xl font-bold text-blue-400 font-mono mt-1">R21,427.50</p>
                  <p className="text-[11px] text-slate-500 mt-1">85% disbursed directly to drivers</p>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
