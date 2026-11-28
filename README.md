# QuantumLab: Interactive 3D Physics Simulation Engine

[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?style=flat-square)](https://www.typescriptlang.org/)
[![Three.js](https://img.shields.io/badge/Three.js-WebGL%20Shaders-00E5FF?style=flat-square)](https://threejs.org/)
[![License: MIT](https://img.shields.io/badge/License-MIT-green?style=flat-square)](https://opensource.org/licenses/MIT)

## 1. Abstract

QuantumLab is a full-stack interactive physics simulation platform rendering 100 classical, fluid, thermodynamic, acoustic, optical, electromagnetic, quantum, and relativistic experiments at 60 frames per second. The browser presentation layer pairs Three.js 3D scenes, Unreal post-processing bloom, procedural normal maps, and custom GLSL fragment shaders with a layered TypeScript/Express backend, real-time Socket.io collaboration rooms, role-based access control (RBAC), and transactional state persistence.

## 2. System Architecture

- **Frontend Presentation & Rendering (`src/`)**:
  - `ThreeLabCanvas` executes a fixed-step 60Hz `requestAnimationFrame` loop with OrbitControls, `EffectComposer` + `UnrealBloomPass` in Quantum Lab (Dark Mode `#0B0F19`), and crisp `DirectionalLight` shadows in Clinical Lab (Light Mode `#F8F9FA`).
  - Theme transitions synchronize DOM CSS custom properties (`0.3s ease-in-out`) with a 15-frame Three.js `Color.lerp` background transition and `GridHelper` color swap.
  - Pointer interactions compute mass-weighted spring-damper drag dynamics (`a = (k * dx - c * v) / m`) and map impact velocity and mass to Web Audio API synthesis and Web Vibration API pulses.
- **Custom GPU Fragment Shaders (`src/sim/shaders/`)**:
  - Young's Double Slit, Single Slit Diffraction, Diffraction Grating, Chladni 2D Standing Waves, Two-Source Ripple Tank, Thin-Film Soap Bubble Interference, and Gravitational Lensing are evaluated per pixel directly on the GPU.
- **Backend Controller-Service Architecture (`server/`)**:
  - Layered separation into `routes/`, `controllers/`, `services/`, `middlewares/`, `schemas/` (Zod), `utils/`, and `realtime/socketGateway.ts`.
  - Observability via Pino structured JSON logging with PII redaction, `AsyncLocalStorage` `X-Correlation-ID` propagation, and sanitized centralized error handling (`AppError`).
  - Zero-config local ACID SQLite storage (`node:sqlite`) paired with a complete PostgreSQL Prisma ORM schema (`prisma/schema.prisma`), Redis cache-aside with graceful fallback, and S3 Pre-Signed POST asset tickets.

## 3. Mathematical Core & Numerical Methods

- **Classical & Orbital Dynamics**: Fourth-order Runge-Kutta (RK4) and symplectic sub-stepping preserve energy across pendulum oscillations, Keplerian ellipses, and cyclotron Larmor motion:
  $$T = 2\pi\sqrt{\frac{L}{g}}, \qquad \vec{F} = q(\vec{E} + \vec{v} \times \vec{B})$$
- **Optical Wave Interference**:
  $$I(\theta) = I_0 \cos^2\!\left(\frac{\pi d \sin\theta}{\lambda}\right)\operatorname{sinc}^2\!\left(\frac{\pi a \sin\theta}{\lambda}\right)$$
- **Quantum & Relativistic Kernels**:
  $$K_{max} = hf - \phi, \qquad \gamma = \frac{1}{\sqrt{1 - v^2/c^2}}$$

## 4. Local Development & Deployment

```bash
# 1. Install dependencies
npm install

# 2. Configure environment variables
cp .env.example .env

# 3. Seed 100 experiments and demo accounts (Student, Teacher, Admin)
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

## 5. Testing Strategy

Automated verification is implemented with Vitest and Supertest in `tests/`:

- `tests/catalogAndPhysics.test.ts`: Validates all 100 experiment blueprints, category coverage, unique numbering, and physical equation invariants.
- `tests/api.test.ts`: Verifies guest session creation, transactional guest-to-permanent account merging, OAuth email linking, RBAC (`GUEST`, `STUDENT`, `TEACHER`, `ADMIN`), IDOR prevention, refresh cookie rotation, Simulation Architect generation, and experiment cache invalidation.

Run checks via:

```bash
npm run typecheck
npm run lint
npm test
```

## 6. Contribution Guidelines

1. Fork the repository and create a topic branch (`feature/<scope>` or `fix/<scope>`).
2. Follow Conventional Commits (`feat:`, `fix:`, `refactor:`, `test:`, `docs:`).
3. Ensure `npm run typecheck`, `npm run lint`, and `npm test` pass cleanly before opening a Pull Request.
