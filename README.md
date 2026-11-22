# 🚕 HIKERS — South African Ride-Hailing Platform

A modern, multi-platform ride-hailing architecture tailored for South Africa.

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
│   │   ├── main.ts            # Entrypoint (Port 4000)
│   │   ├── app.module.ts      # Root NestJS module
│   │   ├── health/            # GET /health system status
│   │   ├── auth/              # Phone OTP login, JWT tokens
│   │   ├── users/             # Passenger & Driver accounts
│   │   ├── rides/             # Booking, matching, pricing lifecycle
│   │   ├── drivers/           # Driver tracking & WebSocket gateway
│   │   ├── payments/          # Cash & Peach/Ozow payment gateways
│   │   └── safety/            # Real SOS beacons & incident reporting
│   ├── package.json
│   ├── tsconfig.json
│   └── Dockerfile
│
├── mobile/                    # Flutter Mobile App (Passenger & Driver)
│   └── README.md
│
└── admin-dashboard/           # React + TypeScript + Tailwind Web Portal
    └── README.md
```

## 🚀 Quick Start (Milestone 1)

### 1. Start Database & Redis (Docker)
```bash
docker compose up -d
```

### 2. Configure Environment Variables
```bash
cp .env.example .env
```

### 3. Start Backend Server
```bash
cd backend
npm install
npm run start:dev
```

### 4. Verify Health Status
Open in your browser or curl:
```bash
curl http://localhost:4000/health
```
Response:
```json
{
  "status": "ok",
  "timestamp": "2026-11-22T09:30:00.000Z",
  "uptime": 12.34,
  "database": "connected",
  "redis": "connected"
}
```
