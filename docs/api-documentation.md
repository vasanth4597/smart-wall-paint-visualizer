# SMART WALL – REST API Documentation

Base URL: `/api`
Response envelope:
```json
{
  "success": true,
  "message": "...",
  "data": {}
}
```

## Health Check
- `GET /api/health` – Returns server status, environment, and database connection state.

## Authentication (`/api/auth`)
- `POST /api/auth/register` – Register new user (`name`, `email`, `password`).
- `POST /api/auth/login` – Authenticate user and return JWT + user profile.
- `GET /api/auth/profile` – *(Auth)* Get current user profile & favorite colors.
- `PUT /api/auth/profile` – *(Auth)* Update name, avatar, or toggle favorite color.
- `PUT /api/auth/change-password` – *(Auth)* Change password with current password verification.
- `POST /api/auth/forgot-password` – Request password reset token.
- `POST /api/auth/reset-password` – Reset password using token.
- `POST /api/auth/logout` – *(Auth)* Log logout activity and acknowledge client token clear.

## Projects (`/api/projects`) *(All require Auth + Ownership check)*
- `POST /api/projects/upload` – Upload room image (JPG/JPEG/PNG, max 10MB) via Multer; returns image URL & dimensions.
- `POST /api/projects` – Create a new project.
- `GET /api/projects` – List authenticated user's projects (supports `search`, `sort`, `page`, `limit`).
- `GET /api/projects/:id` – Get single project by ID.
- `PUT /api/projects/:id` – Update project masks, colors, patterns, settings, or name.
- `POST /api/projects/:id/duplicate` – Duplicate an existing project.
- `POST /api/projects/:id/export` – Save/upload rendered PNG result as `finalImageUrl`.
- `DELETE /api/projects/:id` – Delete project.

## Colors (`/api/colors`)
- `GET /api/colors` – List active colors (supports `category`, `search`, `brand`, `finish`).
- `GET /api/colors/:id` – Get color details.
- `POST /api/colors` – *(Admin)* Create color.
- `PUT /api/colors/:id` – *(Admin)* Update color.
- `DELETE /api/colors/:id` – *(Admin)* Delete color.

## Patterns (`/api/patterns`)
- `GET /api/patterns` – List active patterns (supports `category`, `search`).
- `POST /api/patterns` – *(Admin)* Create pattern (with optional image upload).
- `PUT /api/patterns/:id` – *(Admin)* Update pattern.
- `DELETE /api/patterns/:id` – *(Admin)* Delete pattern.

## Admin (`/api/admin`) *(All require Auth + `admin` role)*
- `GET /api/admin/dashboard` – Real-time counts (users, projects, uploaded images, active colors, patterns) & recent activities.
- `GET /api/admin/users` – List/search users with project counts.
- `PATCH /api/admin/users/:id/status` – Activate/deactivate a user account.
- `GET /api/admin/analytics` – Aggregated usage & category analytics for Chart.js.
