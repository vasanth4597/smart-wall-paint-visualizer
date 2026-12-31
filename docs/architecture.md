# SMART WALL – System Architecture

## 1. Overview
**SMART WALL** is a commercial-grade MEAN-stack (MongoDB, Express.js, Angular, Node.js) web application for virtual interior wall painting, pattern application, and before-and-after visualization.

## 2. High-Level Architecture

```
+-------------------------------------------------------------------+
|                        Angular 19 Frontend                        |
|  (TypeScript, SCSS, Reactive Forms, RxJS, HTML5 Canvas, Chart.js) |
|                                                                   |
|  - Landing & Inspiration Gallery   - Auth (JWT + Role Guards)     |
|  - User Dashboard                  - Room Image Upload            |
|  - Wall Selection Editor (Polygon & Brush in image-space coords)  |
|  - Paint Visualization Engine (Luminance-preserving blending)     |
|  - Colour & Pattern Studio         - Before/After & Saved Designs |
|  - Admin Dashboard & Analytics                                    |
+---------------------------------+---------------------------------+
                                  | HTTPS / REST JSON + Multipart
                                  v
+-------------------------------------------------------------------+
|                     Node.js + Express.js API                      |
|  - Helmet, CORS, Rate Limiting, Input Validation                  |
|  - JWT Auth & Role-Based Access Control (User / Admin)            |
|  - Multer Upload + Storage Service (Cloudinary / Local Fallback)  |
+----------------+---------------------------------+----------------+
                 |                                 |
                 v                                 v
+---------------------------------+   +-----------------------------+
|       MongoDB + Mongoose        |   |  Cloudinary / Local /uploads |
|  users, projects, colors,       |   |  Room images, exports,      |
|  patterns, activities           |   |  pattern textures           |
+---------------------------------+   +-----------------------------+
```

## 3. Coordinate & Masking Architecture
- **Image-Space Coordinates**: All polygon vertices (`{ x, y }`) and brush mask data are stored in **original image pixel coordinates** (or normalized `[0..1]` ratios relative to `naturalWidth` × `naturalHeight`), never raw viewport/CSS canvas coordinates.
- **Layered Canvas Pipeline**:
  1. **Base Layer**: Original room photograph at full resolution (or capped preview resolution for interactive responsiveness, full resolution for PNG export).
  2. **Mask Layer**: Offscreen binary/alpha mask canvas combining polygon regions and brush/eraser strokes.
  3. **Paint / Pattern Rendering Layer**: Pixel-level luminance-preserving colour blending (`multiply`, `color` HSL-luminance, brightness, saturation, opacity, and finish sheen simulation) or tiled pattern overlay, clipped strictly to the wall mask.
  4. **Overlay Layer**: Interactive polygon vertices, edges, brush cursor preview, pan/zoom viewport transforms.

## 4. Visual Identity & Design System
- **Palette**: Warm Ivory (`#FAF8F5`), Soft Beige (`#F2EDE4`), Deep Charcoal (`#1E2220`), Muted Sage Green (`#5F7A6A`), Soft Terracotta/Sand accents.
- **Typography**: `Playfair Display` (editorial headings) + `Plus Jakarta Sans` / `Inter` (UI & body).
- **Responsive Strategy**: Desktop/tablet-optimized studio editor with collapsible sidebars; mobile-friendly dashboard, colour studio, and comparison views.

## 5. Folder Structure
- `frontend/`: Angular SPA (`core/`, `shared/`, `auth/`, `dashboard/`, `upload/`, `editor/`, `colors/`, `preview/`, `projects/`, `admin/`).
- `backend/`: Express REST API (`config/`, `controllers/`, `middleware/`, `models/`, `routes/`, `services/`, `utils/`, `validators/`, `tests/`).
- `docs/`: Architecture, schema, API docs, and user guide.
