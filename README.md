# 🚕 HIKERS — South African Ride-Hailing Platform

A modern, multi-platform ride-hailing architecture tailored for South Africa (Johannesburg, Pretoria, Cape Town, and Durban), featuring dynamic ZAR pricing (Standard, Comfort, XL, and Bakkie utility classes), driver PrDP verification, real-time WebSocket fleet tracking, and 24/7 Armed Response SOS beacons.

---

## 📁 Monorepo Structure

```
hikers/
├── docker-compose.yml         # PostgreSQL 16 + PostGIS + Redis 7
├── .env.example               # Secret configuration template
├── README.md                  # Project setup and developer instructions
├── .gitignore                 # Files excluded from git
│
├── backend/                   # NestJS TypeScript API (The Brain)
│   ├── src/
│   │   ├── main.ts            # Entrypoint (Port 4000) & Swagger OpenAPI docs
│   │   ├── app.module.ts      # Root NestJS module wiring all domains
│   │   ├── health/            # GET /health system status
│   │   ├── auth/              # Phone OTP login, JWT access & refresh tokens
│   │   ├── users/             # Rider & Driver accounts & PrDP verification
│   │   ├── rides/             # Booking, matching, & dynamic ZAR pricing engine
│   │   ├── drivers/           # Driver tracking, duty toggle & WebSocket gateway
│   │   ├── payments/          # Cash reconciliation & Peach/Ozow EFT gateways
│   │   └── safety/            # Real-time SOS beacons & emergency dispatch
│   ├── package.json
│   ├── tsconfig.json
│   └── Dockerfile
│
├── mobile/                    # Flutter Mobile App & Interactive Web Simulator
│   ├── lib/                   # Flutter cross-platform client (Riders & Drivers)
│   ├── pubspec.yaml           # Flutter dependencies
│   └── simulator.html         # Interactive twin web simulator for instant browser testing
│
└── admin-dashboard/           # React + Vite + TypeScript + Tailwind Web Portal
    ├── src/                   # Fleet Radar, Driver PrDP Queue, Trip Stream, SOS Desk
    ├── package.json
    └── vite.config.ts
```

---

## 🚀 Running the Stack

### 1. Start Database & Redis (Docker)
```bash
docker compose up -d
```

### 2. Run Backend API (NestJS)
```bash
cd backend
npm install
npm run start:dev
```
* **API Server**: http://localhost:4000
* **Swagger OpenAPI Docs**: http://localhost:4000/api/docs
* **Health Check**: http://localhost:4000/health

### 3. Run Admin Operations Console (React + Vite)
```bash
cd admin-dashboard
npm install
npm run dev
```
* **Admin Portal**: http://localhost:3000

### 4. Run Mobile Client or Interactive Simulator
* **Flutter App**:
  ```bash
  cd mobile
  flutter pub get
  flutter run
  ```
* **Instant Web Simulator (Zero setup)**:
  Open `mobile/simulator.html` directly in any web browser to test both Rider and Driver mobile flows side-by-side with live ZAR pricing and Emergency SOS.
