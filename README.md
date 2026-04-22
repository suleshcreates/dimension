# Dimension

Dimension is a full-stack image-to-3D project with a React frontend, Supabase-backed project management, and two generation paths:

- a hosted Meshy workflow used by the current frontend processing flow
- a local FastAPI + TripoSR backend for self-hosted image-to-3D generation experiments

## Repository Layout

```text
.
|-- api/                  FastAPI server and TripoSR engine wrapper
|-- image-to-3d/          Vite + React + TypeScript frontend
|-- TripoSR/TripoSR/      Bundled TripoSR source used by the local backend
`-- venv/                 Local virtual environment (ignored)
```

## What The Project Includes

- marketing-style landing page with upload, processing, viewer, and export sections
- Supabase authentication plus dashboard and per-project workflow pages
- Meshy-based processing integration in the frontend
- FastAPI endpoints for local TripoSR generation, status streaming, and GLB download
- Supabase migration SQL in `image-to-3d/supabase/migrations/`

## Requirements

- Node.js 18+
- npm
- Python 3.10+
- CUDA-capable GPU recommended for the local TripoSR backend

## Frontend Setup

```bash
cd image-to-3d
npm install
```

Create `image-to-3d/.env` from `image-to-3d/.env.example` and fill in:

```env
VITE_SUPABASE_URL=your_supabase_project_url
VITE_SUPABASE_ANON_KEY=your_supabase_anon_key
VITE_MESHY_API_KEY=your_meshy_api_key
```

Run the frontend:

```bash
cd image-to-3d
npm run dev
```

The Vite app runs on `http://localhost:5173`.

## Backend Setup

Install the API dependencies in a virtual environment:

```bash
cd api
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
```

Run the FastAPI server:

```bash
cd api
python main.py
```

The local API runs on `http://localhost:8000`.

Notes:

- the backend imports code from `TripoSR/TripoSR`
- the first TripoSR run will download model weights from Hugging Face
- output models are written to `api/output/` and are ignored by git

## Processing Paths

### 1. Hosted Meshy flow

The current frontend project workflow uses the Meshy API from the browser and stores project state in Supabase. This is the path used by the dashboard and project pages today.

### 2. Local TripoSR flow

The repo also includes a FastAPI service in `api/` with endpoints for:

- `POST /generate-3d`
- `POST /generate-3d/multi-view`
- `GET /status/{job_id}`
- `GET /job/{job_id}`
- `GET /models/{job_id}.glb`

The lightweight client for this flow lives in `image-to-3d/src/lib/triposr.ts`.

## Supabase

The project expects Supabase for authentication, project storage, and job metadata. Database setup starts from:

`image-to-3d/supabase/migrations/001_initial_schema.sql`

## Build

Frontend production build:

```bash
cd image-to-3d
npm run build
```

## Safety Note

This repo is configured to ignore local virtual environments, build output, generated models, and real `.env` files. Keep secrets in local env files only.

