# Frontend App

This directory contains the Vite + React + TypeScript frontend for Dimension.

For the full project overview, backend setup, and repository-level instructions, see the root `README.md`.

## Local Development

```bash
npm install
npm run dev
```

## Required Environment Variables

Create `image-to-3d/.env` with:

```env
VITE_SUPABASE_URL=your_supabase_project_url
VITE_SUPABASE_ANON_KEY=your_supabase_anon_key
VITE_MESHY_API_KEY=your_meshy_api_key
```

## Notes

- Supabase powers auth, project records, and storage flows.
- Meshy is used by the current frontend processing workflow.
- A separate local TripoSR client also exists in `src/lib/triposr.ts`.
