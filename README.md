# PDF Merger

Local PDF merge tool.

## Features

- Upload multiple PDF files
- Preview uploaded PDF pages
- Drag pages to reorder
- Merge selected page order into one PDF
- Download merged result

## Requirements

- Node.js 22.13+
- npm

## Setup

```bash
npm install
cp .env.example .env
npm start
```

On Windows PowerShell, copy the env file with: `Copy-Item .env.example .env`. Adjust values in `.env` as needed, then run `npm start`.

## Environment variables

| Variable | Default | Description |
| --- | --- | --- |
| `PORT` | `3000` | Port the server listens on (1–65535). |
| `HOST` | `127.0.0.1` | Bind address. Localhost only by default. |
| `MAX_UPLOAD_MB` | `25` | Maximum size per uploaded file, in MB. |
| `PREVIEW_SCALE` | `1.5` | Scale factor for rendered page previews. |
| `TMP_TTL_HOURS` | `2` | Hours before temporary files and finished jobs are swept. |
| `NODE_ENV` | `development` | Set to `production` in production. |

## Limits

- Up to 20 files per upload, 25 MB each (configurable via `MAX_UPLOAD_MB`).
- Up to 1000 pages per merge.
- Temporary uploads, previews, outputs, and jobs are deleted after 2 hours (`TMP_TTL_HOURS`).

## Security note: local-only by default

The server binds to `127.0.0.1` by default and is not reachable from other machines. Setting `HOST=0.0.0.0` in `.env` exposes the server on all network interfaces. Only do this on a trusted network; there is no authentication.

## API

- `POST /api/upload` — multipart field `files` (one or more PDFs). Returns created file metadata.
- `DELETE /api/upload/:id` — delete an uploaded file, its metadata, and its previews. Returns `204`, or `404` if not found.
- `GET /api/preview/:fileId/pages/:page` — PNG preview image for a page (1-based). Cached for 1 hour.
- `POST /api/merge` — JSON `{ pages: [{ fileId, page }], outputName }`. Returns `202` with a job id; merging runs in the background (max 2 concurrent).
- `GET /api/job/:id` — job status (`queued`, `processing`, `completed`, `failed`).
- `GET /api/job/:id/download` — download the merged PDF. Returns `409` until the job completes.
- `GET /health` — `{ status: "ok", uptime }`.
- `GET /api/limits` — `{ MAX_UPLOAD_MB }`.

## Tests

```bash
npm test
```

Runs the Jest suite (`jest --runInBand`) with supertest against the Express app.
