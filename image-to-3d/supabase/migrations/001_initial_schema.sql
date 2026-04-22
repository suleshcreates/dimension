-- Dimension Database Schema
-- Run this in Supabase SQL Editor

-- ============================================
-- TABLES
-- ============================================

-- Organizations (for future team support)
CREATE TABLE IF NOT EXISTS organizations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Projects
CREATE TABLE IF NOT EXISTS projects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users,
  org_id UUID REFERENCES organizations,
  name TEXT,
  status TEXT DEFAULT 'draft',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  deleted_at TIMESTAMPTZ
);

-- Input Assets (images, videos, etc.)
CREATE TABLE IF NOT EXISTS input_assets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID REFERENCES projects ON DELETE CASCADE,
  file_url TEXT,
  file_name TEXT,
  file_size INTEGER,
  asset_type TEXT,
  status TEXT,
  validation_message TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  CONSTRAINT asset_type_check CHECK (asset_type IN ('image', 'video', 'depth_map', 'mask'))
);

-- Generated 3D Models
CREATE TABLE IF NOT EXISTS models (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID REFERENCES projects ON DELETE CASCADE,
  model_url TEXT,
  format TEXT,
  poly_count INTEGER,
  file_size INTEGER,
  source TEXT,
  status TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  CONSTRAINT model_format_check CHECK (format IN ('glb', 'obj', 'usdz', 'fbx'))
);

-- Processing Jobs
CREATE TABLE IF NOT EXISTS processing_jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID REFERENCES projects ON DELETE CASCADE,
  status TEXT DEFAULT 'pending',
  progress INTEGER DEFAULT 0,
  cost_estimate NUMERIC,
  error_message TEXT,
  started_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  CONSTRAINT job_status_check CHECK (status IN ('pending', 'running', 'completed', 'failed'))
);

-- Usage Limits
CREATE TABLE IF NOT EXISTS usage_limits (
  user_id UUID PRIMARY KEY REFERENCES auth.users,
  max_projects INTEGER DEFAULT 3,
  max_assets_per_project INTEGER DEFAULT 12,
  max_storage_mb INTEGER DEFAULT 100,
  current_storage_mb INTEGER DEFAULT 0
);

-- ============================================
-- INDEXES (Performance)
-- ============================================

CREATE INDEX idx_projects_user_id ON projects(user_id);
CREATE INDEX idx_input_assets_project_id ON input_assets(project_id);
CREATE INDEX idx_models_project_id ON models(project_id);
CREATE INDEX idx_jobs_project_id ON processing_jobs(project_id);

-- ============================================
-- ROW LEVEL SECURITY
-- ============================================

ALTER TABLE projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE input_assets ENABLE ROW LEVEL SECURITY;
ALTER TABLE models ENABLE ROW LEVEL SECURITY;
ALTER TABLE processing_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE usage_limits ENABLE ROW LEVEL SECURITY;

-- ============================================
-- RLS POLICIES: projects
-- ============================================

CREATE POLICY "Users can view own projects" ON projects
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can create own projects" ON projects
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own projects" ON projects
  FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "Users can delete own projects" ON projects
  FOR DELETE USING (auth.uid() = user_id);

-- ============================================
-- RLS POLICIES: input_assets
-- ============================================

CREATE POLICY "Users can view own assets" ON input_assets
  FOR SELECT USING (
    project_id IN (SELECT id FROM projects WHERE user_id = auth.uid())
  );

CREATE POLICY "Users can create assets in own projects" ON input_assets
  FOR INSERT WITH CHECK (
    project_id IN (SELECT id FROM projects WHERE user_id = auth.uid())
  );

CREATE POLICY "Users can update own assets" ON input_assets
  FOR UPDATE USING (
    project_id IN (SELECT id FROM projects WHERE user_id = auth.uid())
  );

CREATE POLICY "Users can delete own assets" ON input_assets
  FOR DELETE USING (
    project_id IN (SELECT id FROM projects WHERE user_id = auth.uid())
  );

-- ============================================
-- RLS POLICIES: models
-- ============================================

CREATE POLICY "Users can view own models" ON models
  FOR SELECT USING (
    project_id IN (SELECT id FROM projects WHERE user_id = auth.uid())
  );

CREATE POLICY "Users can update own models" ON models
  FOR UPDATE USING (
    project_id IN (SELECT id FROM projects WHERE user_id = auth.uid())
  );

-- ============================================
-- RLS POLICIES: processing_jobs
-- ============================================

CREATE POLICY "Users can view own jobs" ON processing_jobs
  FOR SELECT USING (
    project_id IN (SELECT id FROM projects WHERE user_id = auth.uid())
  );

CREATE POLICY "Users can update own jobs" ON processing_jobs
  FOR UPDATE USING (
    project_id IN (SELECT id FROM projects WHERE user_id = auth.uid())
  );

-- ============================================
-- RLS POLICIES: usage_limits
-- ============================================

CREATE POLICY "Users can view own limits" ON usage_limits
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own usage limits" ON usage_limits
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own usage limits" ON usage_limits
  FOR UPDATE USING (auth.uid() = user_id);

-- ============================================
-- STORAGE BUCKETS (Create manually in Supabase Dashboard)
-- ============================================
-- 
-- IMPORTANT: Create these as PRIVATE buckets, NOT public!
--
-- 1. Bucket: "input-assets" (private)
--    - For user uploaded images/videos
--    - Access via signed URLs only
--
-- 2. Bucket: "generated-models" (private)
--    - For AI-generated 3D models
--    - Access via signed URLs only
--
-- Storage RLS Policies (add in Storage > Policies):
--
-- For "input-assets" bucket:
-- INSERT: (bucket_id = 'input-assets' AND auth.uid()::text = (storage.foldername(name))[1])
-- SELECT: (bucket_id = 'input-assets' AND auth.uid()::text = (storage.foldername(name))[1])
-- DELETE: (bucket_id = 'input-assets' AND auth.uid()::text = (storage.foldername(name))[1])
--
-- For "generated-models" bucket:
-- Same pattern as above
