# QuantumLab: Interactive 3D Physics Simulation Engine

[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?style=flat-square)](https://www.typescriptlang.org/)
[![Three.js](https://img.shields.io/badge/Three.js-WebGL%20Shaders-00E5FF?style=flat-square)](https://threejs.org/)
[![Vercel](https://img.shields.io/badge/Vercel-Production-000000?style=flat-square)](https://quantumlab-physics-simulator.vercel.app)
[![License: MIT](https://img.shields.io/badge/License-MIT-green?style=flat-square)](./LICENSE)

**Live Production Deployment:** https://quantumlab-physics-simulator.vercel.app  
**Repository:** https://github.com/Yashah01/Physics-Simulator

---

## 1. Abstract

QuantumLab is a full-stack interactive physics simulation platform rendering 100 classical, fluid, thermodynamic, acoustic, optical, electromagnetic, quantum, and relativistic experiments at 60 frames per second. The browser presentation layer pairs Three.js 3D scenes, Unreal post-processing bloom, procedural normal maps, and custom GLSL fragment shaders with a layered TypeScript/Express backend, real-time Socket.io collaboration rooms, role-based access control (RBAC), and transactional state persistence.

---

## 2. System Architecture & Repository Layout

```text
├── frontend/               # React + Three.js + Vite SPA (`index.html`, `public/`, `src/`, `vite.config.ts`)
├── backend/                # Express, Socket.io, SQLite/Prisma schema, auth & physics API services
│   └── prisma/             # PostgreSQL Prisma schema (`schema.prisma`)
├── api/                    # Vercel Serverless Function entrypoint (`index.ts`)
└── tests/                  # Vitest & Supertest full-stack test suite
```

- **Frontend Presentation & Rendering (`frontend/src/`)**:
  - `ThreeLabCanvas` (`frontend/src/sim/ThreeLabCanvas.tsx`) executes a fixed-step 60Hz `requestAnimationFrame` loop with `OrbitControls`, `EffectComposer` + `UnrealBloomPass` in **Quantum Lab (Dark Mode `#0B0F19`)**, and crisp `DirectionalLight` shadow mapping in **Clinical Lab (Light Mode `#F8F9FA`)**.
  - Theme transitions synchronize DOM CSS custom properties (`0.3s ease-in-out`) with a 15-frame Three.js `Color.lerp` background interpolation, lighting shift, and `GridHelper` color swap.
  - **Interactive Introductory Home Screen & Experiment Roulette** (`frontend/src/components/IntroHomeScreen.tsx`, `HeroFieldCanvas.tsx`, `ExperimentRoulette.tsx`, `ExperimentIcon.tsx`) combines a 60fps pointer-reactive HTML5 Canvas constellation with momentum-driven horizontal experiment selection, snap detents, audio/haptic tick feedback, and 1-click transition directly into any lab.
  - **Role-Based Auth & Onboarding** (`frontend/src/components/LoginScreen.tsx`, `AuthModal.tsx`, `ProfileModal.tsx`) supports Student and Teacher profiles (institution, academic/teaching level, department, title prefix) alongside Guest seamless upgrades.
  - Pointer interactions compute mass-weighted spring-damper drag dynamics (`a = (k * dx - c * v) / m`) with deforming SVG cursors and map impact velocity and mass to Web Audio API synthesis and Web Vibration API pulses (`frontend/src/utils/sensoryEngine.ts`).
  - Tactile hardware UI (`frontend/src/components/TactileControls.tsx`) provides raised mechanical buttons, rotatable conic-gradient dials, and a skeuomorphic breaker toggle switch.
- **Custom GPU Fragment Shaders (`frontend/src/sim/shaders/`)**:
  - Young's Double Slit, Single Slit Diffraction, Diffraction Grating, Chladni 2D Standing Waves, Two-Source Ripple Tank, Thin-Film Soap Bubble Interference, and Gravitational Lensing are evaluated per pixel directly on the GPU.
- **Backend Controller-Service Architecture (`backend/`)**:
  - Layered separation into `routes/`, `controllers/`, `services/`, `middlewares/`, `schemas/` (Zod), `utils/`, and `realtime/socketGateway.ts`.
  - Observability via Pino structured JSON logging with PII redaction, `AsyncLocalStorage` `X-Correlation-ID` propagation, and sanitized centralized error handling (`AppError`).
  - Zero-config local ACID SQLite storage (`node:sqlite`) paired with a complete PostgreSQL Prisma ORM schema (`backend/prisma/schema.prisma`), Redis cache-aside with graceful fallback, AES-256-GCM envelope encryption, and S3 Pre-Signed POST asset tickets.
- **Vercel Serverless Deployment (`api/index.ts` & `vercel.json`)**:
  - Serves the Vite production bundle from `dist/` and routes `/api/*` through `api/index.ts` on Node.js `24.x` with `/tmp` serverless ephemeral SQLite fallback when `DATABASE_URL` is not configured.

---

## 3. 100-Experiment Catalog Coverage

| Domain | Experiments | Highlighted Solvers & Shaders |
| --- | --- | --- |
| Classical Mechanics | #1, #6–#25 (21) | RK4 Pendulum, Foucault Precession, Ballistic Pendulum, Kepler Orbits, 1D/2D Collisions, Gyroscope |
| Fluid Mechanics | #26–#35 (10) | Archimedes Buoyancy, Bernoulli & Venturi, Torricelli Efflux, Stokes Viscosity, Reynolds Turbulence, Magnus Lift |
| Thermodynamics | #4, #36–#45 (11) | 3D Ideal Gas & Maxwell-Boltzmann Kinetic Box, Carnot Engine, Stefan-Boltzmann & Wien Blackbody, Fourier Conduction |
| Waves & Acoustics | #46–#55 (10) | Standing Harmonics, Doppler Mach Cone, Beat Superposition, Chladni Plate GLSL Shader, Ripple Tank GLSL Shader |
| Optics & Light | #3, #56–#65 (11) | Snell Refraction & TIR, Young's Double Slit & Diffraction Grating GLSL Shaders, Malus Polarization, Thin Film Shader |
| Electromagnetism | #2, #66–#80 (16) | Ohm DC Circuit, Gauss Flux, RC/RLC Resonance, 3D Lorentz Cyclotron Aura, Faraday Induction, Hysteresis Loop, Hall Effect |
| Modern & Quantum Physics | #5, #81–#90 (11) | Photoelectric Threshold, Bohr Hydrogen Spectrum, Monte-Carlo Decay, Quantum Tunneling, 1D Box Eigenstates, Stern-Gerlach |
| Relativity & Advanced | #91–#100 (10) | Time Dilation, Length Contraction, Twin Paradox, Gravitational Lensing GLSL Shader, Black Hole Metric Well, Franck-Hertz |

---

## 4. Mathematical Core & Numerical Methods

- **Classical & Orbital Dynamics**: Fourth-order Runge-Kutta (RK4) and symplectic sub-stepping preserve energy across pendulum oscillations, Keplerian ellipses, and cyclotron Larmor motion:
  $$T = 2\pi\sqrt{\frac{L}{g}}, \qquad \vec{F} = q(\vec{E} + \vec{v} \times \vec{B})$$
- **Optical Wave Interference**:
  $$I(\theta) = I_0 \cos^2\!\left(\frac{\pi d \sin\theta}{\lambda}\right)\operatorname{sinc}^2\!\left(\frac{\pi a \sin\theta}{\lambda}\right)$$
- **Quantum & Relativistic Kernels**:
  $$K_{max} = hf - \phi, \qquad \gamma = \frac{1}{\sqrt{1 - v^2/c^2}}$$

---

## 5. API & WebSocket Reference

| Method & Path | Access | Description |
| --- | --- | --- |
| `GET /api/health` | Public | Health check with `X-Correlation-ID` propagation |
| `POST /api/auth/guest` | Public | Provision temporary anonymous Guest session |
| `POST /api/auth/register` / `login` | Public | Register/sign in and atomically merge Guest runs |
| `POST /api/auth/oauth/callback` | Public | Google / GitHub / Facebook OAuth with email linking |
| `POST /api/auth/refresh` / `logout` | Cookie | Rotate or revoke HttpOnly refresh session |
| `POST /api/auth/passkey/register` / `login` | Auth / Public | FIDO2 / Passkey credential enrollment & sign-in |
| `GET /api/experiments` | Public (Cached) | Paginated & category/search filtered 100-lab catalog |
| `PUT /api/experiments/:id` | `ADMIN` | Update blueprint defaults & invalidate cache |
| `POST /api/experiments/architect` | Public | Compile 6-section Simulation Architect blueprint |
| `POST /api/simulations` | Auth | Persist simulation variables, results & snapshot URL |
| `GET /api/users/:id/history` | Owner / `ADMIN` | Paginated user simulation history (anti-IDOR) |
| `GET/POST /api/classrooms` | Auth / `TEACHER` | Join classrooms (`QLAB-42`), create & inspect rosters |
| `POST /api/storage/presign` | Auth | Issue S3 Pre-Signed POST or local direct-upload ticket |
| `Socket.io` (`join-experiment`, `sync-state`) | Stateful Node | Real-time multi-user parameter sync rooms |

---

## 6. Authentication, RBAC & Seeded Demo Accounts

| Role | Email | Password | Capabilities |
| --- | --- | --- | --- |
| `STUDENT` | `student@quantumlab.edu` | `QuantumStudent!1` | Run/save labs, join classroom `QLAB-42`, view own history |
| `TEACHER` | `teacher@quantumlab.edu` | `QuantumTeacher!1` | Create classrooms, assign experiments, view student rosters |
| `ADMIN` | `admin@quantumlab.edu` | `QuantumAdmin!1` | Edit catalog blueprints, invalidate cache, inspect audit logs |
| `GUEST` | Anonymous | — | Auto-provisioned; progress merges on account upgrade |

---

## 7. Local Development & Deployment

```bash
# 1. Install dependencies
npm install

# 2. Configure environment variables
cp .env.example .env

# 3. Seed 100 experiments and demo accounts
npm run db:seed

# 4. Run full-stack development servers (Vite :5173 + Express/Socket.io :4000)
npm run dev

# 5. Production build and start
npm run build
npm start
```

Containerized horizontal deployment with Nginx reverse proxy, PostgreSQL, and Redis:

```bash
docker compose up --build
```

Vercel production deployment:

```bash
npx vercel deploy --prod
```

Key environment variables (see `.env.example`): `JWT_SECRET`, `JWT_REFRESH_SECRET`, `ENVELOPE_MASTER_KEY`, optional `DATABASE_URL` (PostgreSQL), `REDIS_URL`, `GEMINI_API_KEY`, `S3_BUCKET`, and `ALERT_WEBHOOK_URL`.

---

## 8. Testing Strategy

Automated verification is implemented with Vitest and Supertest in `tests/`:

- `tests/catalogAndPhysics.test.ts`: Validates all 100 experiment blueprints, category coverage, unique numbering, and physical equation invariants.
- `tests/api.test.ts`: Verifies guest session creation, transactional guest-to-permanent account merging, OAuth email linking, RBAC (`GUEST`, `STUDENT`, `TEACHER`, `ADMIN`), IDOR prevention, refresh cookie rotation, Simulation Architect generation, and experiment cache invalidation.

Run checks via:

```bash
npm run format:check
npm run typecheck
npm run lint
npm test
```

---

## 9. Contribution Guidelines

1. Fork the repository and create a topic branch (`feature/<scope>` or `fix/<scope>`).
2. Follow Conventional Commits (`feat:`, `fix:`, `refactor:`, `test:`, `docs:`).
3. Ensure `npm run format:check`, `npm run typecheck`, `npm run lint`, and `npm test` pass cleanly before opening a Pull Request.
