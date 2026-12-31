# SMART WALL — Smart Wall Paint Visualizer

A production-oriented **MEAN-stack** (MongoDB, Express.js, Angular 19, Node.js) virtual interior painting and design visualization platform.

> **Colour Accuracy Disclaimer:** Digital colour previews are approximate. Actual paint appearance varies based on room lighting, wall texture, sheen/finish, and screen calibration. Always test a physical paint sample before purchasing full quantities.

---

## Key Features
- **Premium Editorial UI:** Warm ivory & sage-green SaaS design system with `Playfair Display` and `Plus Jakarta Sans` typography.
- **Authentication & RBAC:** JWT authentication, `bcryptjs` password hashing, route guards, password reset flow, and User/Admin roles.
- **Room Image Upload:** Drag-and-drop JPG/JPEG/PNG upload (up to 10 MB) with progress tracking and Cloudinary / local storage fallback.
- **Image-Space Wall Selection Editor:** Polygon vertex tracing, smooth Brush & Eraser (subtract) tools, Undo/Redo stack, Zoom/Pan/Fit, and multi-wall region management mapped to original image coordinates.
- **Luminance-Preserving Paint Engine:** Pixel-level `color` (HSL luminance-preserving) and `multiply` blending, opacity, brightness, saturation, and finish sheen (*Matte, Eggshell, Satin, Semi-Gloss*), plus full-resolution PNG export.
- **Colour & Pattern Studio:** 54 curated sample paint shades (*Atelier Pigments, Terra & Linen, Nordic Coat, Verdant Home* — fictional sample brands) and 8 tileable patterns (*Floral, Geometric, Minimalist, Textured*) with scale, rotation, and opacity controls.
- **Before & After Comparison:** Draggable comparison slider, Side-by-Side mode, Fullscreen mode, and PNG download.
- **Saved Designs & Admin Control Center:** Project search, sort, rename, duplicate, delete, live MongoDB admin metrics, Chart.js analytics, and user/colour/pattern management.

---

## Architecture & Documentation
- [System Architecture](docs/architecture.md)
- [Database Schema](docs/database-schema.md)
- [REST API Documentation](docs/api-documentation.md)
- [User Guide](docs/user-guide.md)

---

## Local Setup

### 1. Backend
```bash
cd backend
npm install
# Configure backend/.env (see ../.env.example; set USE_IN_MEMORY_DB=true for zero-setup local dev)
npm run dev
```
The API starts on `http://localhost:5000` and automatically seeds 54 sample colours, 8 patterns, and demo accounts:
- **Demo User:** `demo@smartwall.app` / `Demo@1234`
- **Admin User:** `admin@smartwall.app` / `Admin@1234`

### 2. Frontend
```bash
cd frontend
npm install
npm start
```
Open `http://localhost:4200`.

---

## Testing
```bash
cd backend
npm test
```
Runs the Jest + Supertest integration suite against an isolated in-memory MongoDB instance covering auth, upload validation, project CRUD & ownership enforcement, colour/pattern seeding, and admin RBAC.

```bash
cd frontend
npm run build
```
Verifies TypeScript & Angular production bundle compilation.

---

## Deployment
- **Frontend (Vercel):** Deploy `frontend/` (`vercel.json` handles SPA rewrites) and set `environment.prod.ts` `apiUrl` to your Render backend URL.
- **Backend (Render):** Use `render.yaml` with `rootDir: backend`, `MONGODB_URI` (MongoDB Atlas), `JWT_SECRET`, `CLIENT_URL` (your Vercel URL), and Cloudinary credentials.
- **Health Check:** `GET /api/health`
