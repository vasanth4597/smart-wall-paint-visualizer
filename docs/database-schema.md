# SMART WALL – Database Schema (MongoDB / Mongoose)

## 1. `users`
| Field | Type | Constraints / Notes |
|---|---|---|
| `name` | String | Required, trimmed, 2–80 chars |
| `email` | String | Required, unique, lowercase, indexed |
| `passwordHash` | String | Required, bcrypt hash (`select: false` by default) |
| `role` | String | Enum: `['user', 'admin']`, default `'user'` |
| `avatar` | String | Optional URL |
| `isActive` | Boolean | Default `true` |
| `favorites` | `[ObjectId]` | Ref `'Color'` |
| `resetPasswordToken` | String | Optional hashed token |
| `resetPasswordExpires` | Date | Optional expiration |
| `createdAt`, `updatedAt` | Date | Mongoose timestamps |

## 2. `projects`
| Field | Type | Constraints / Notes |
|---|---|---|
| `userId` | ObjectId | Ref `'User'`, required, indexed |
| `projectName` | String | Required, trimmed, default `'Untitled Room'` |
| `originalImageUrl` | String | Required |
| `originalWidth` | Number | Natural image width in px |
| `originalHeight` | Number | Natural image height in px |
| `finalImageUrl` | String | Optional exported PNG URL / data reference |
| `wallMasks` | Array | Subdocuments: `{ id, name, type: 'polygon' \| 'brush', mode: 'add' \| 'subtract', points: [{x, y}], brushMaskDataUrl, brushSize }` |
| `selectedColors` | Array | `{ regionId, colorId, hexCode, name, finish, opacity, blendMode }` |
| `appliedPatterns` | Array | `{ regionId, patternId, name, imageUrl, scale, rotation, opacity }` |
| `editorSettings` | Object | `{ blendMode, opacity, brightness, saturation, finish }` |
| `createdAt`, `updatedAt` | Date | Mongoose timestamps, indexed on `{ userId: 1, updatedAt: -1 }` |

## 3. `colors`
| Field | Type | Constraints / Notes |
|---|---|---|
| `name` | String | Required, trimmed |
| `hexCode` | String | Required, `#RRGGBB`, uppercase, indexed |
| `rgb` | Object | `{ r: Number, g: Number, b: Number }` |
| `brand` | String | Fictional manufacturer name (e.g. *Atelier Pigments*, *Nordic Coat*, *Verdant Home*) |
| `category` | String | Enum: `['Warm', 'Cool', 'Neutral', 'Pastel', 'Accent']`, indexed |
| `finishes` | `[String]` | E.g. `['Matte', 'Eggshell', 'Satin', 'Semi-Gloss']` |
| `description` | String | Concise interior-design note |
| `isActive` | Boolean | Default `true` |
| `createdAt` | Date | Timestamp |

## 4. `patterns`
| Field | Type | Constraints / Notes |
|---|---|---|
| `name` | String | Required |
| `description` | String | Optional |
| `category` | String | Enum: `['Floral', 'Geometric', 'Minimalist', 'Textured']`, indexed |
| `imageUrl` | String | Required (SVG/PNG tileable texture) |
| `scale` | Number | Default `1.0` |
| `rotation` | Number | Default `0` |
| `opacity` | Number | Default `0.85` |
| `isActive` | Boolean | Default `true` |

## 5. `activities`
| Field | Type | Constraints / Notes |
|---|---|---|
| `userId` | ObjectId | Ref `'User'`, indexed |
| `activityType` | String | E.g. `'REGISTER'`, `'LOGIN'`, `'PROJECT_CREATED'`, `'PROJECT_UPDATED'`, `'PROJECT_EXPORTED'`, `'COLOR_CREATED'`, `'PATTERN_CREATED'` |
| `description` | String | Human-readable summary |
| `projectId` | ObjectId | Ref `'Project'`, optional |
| `timestamp` | Date | Default `Date.now`, indexed |
