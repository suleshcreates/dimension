export type Json =
    | string
    | number
    | boolean
    | null
    | { [key: string]: Json | undefined }
    | Json[];

export interface Database {
    public: {
        Tables: {
            organizations: {
                Row: {
                    id: string;
                    name: string | null;
                    created_at: string;
                };
                Insert: {
                    id?: string;
                    name?: string | null;
                    created_at?: string;
                };
                Update: {
                    id?: string;
                    name?: string | null;
                    created_at?: string;
                };
            };
            projects: {
                Row: {
                    id: string;
                    user_id: string | null;
                    org_id: string | null;
                    name: string | null;
                    status: string;
                    created_at: string;
                    deleted_at: string | null;
                };
                Insert: {
                    id?: string;
                    user_id?: string | null;
                    org_id?: string | null;
                    name?: string | null;
                    status?: string;
                    created_at?: string;
                    deleted_at?: string | null;
                };
                Update: {
                    id?: string;
                    user_id?: string | null;
                    org_id?: string | null;
                    name?: string | null;
                    status?: string;
                    created_at?: string;
                    deleted_at?: string | null;
                };
            };
            input_assets: {
                Row: {
                    id: string;
                    project_id: string | null;
                    file_url: string | null;
                    file_name: string | null;
                    file_size: number | null;
                    asset_type: string | null;
                    status: string | null;
                    validation_message: string | null;
                    created_at: string;
                };
                Insert: {
                    id?: string;
                    project_id?: string | null;
                    file_url?: string | null;
                    file_name?: string | null;
                    file_size?: number | null;
                    asset_type?: string | null;
                    status?: string | null;
                    validation_message?: string | null;
                    created_at?: string;
                };
                Update: {
                    id?: string;
                    project_id?: string | null;
                    file_url?: string | null;
                    file_name?: string | null;
                    file_size?: number | null;
                    asset_type?: string | null;
                    status?: string | null;
                    validation_message?: string | null;
                    created_at?: string;
                };
            };
            models: {
                Row: {
                    id: string;
                    project_id: string | null;
                    model_url: string | null;
                    format: string | null;
                    poly_count: number | null;
                    file_size: number | null;
                    source: string | null;
                    status: string | null;
                    created_at: string;
                };
                Insert: {
                    id?: string;
                    project_id?: string | null;
                    model_url?: string | null;
                    format?: string | null;
                    poly_count?: number | null;
                    file_size?: number | null;
                    source?: string | null;
                    status?: string | null;
                    created_at?: string;
                };
                Update: {
                    id?: string;
                    project_id?: string | null;
                    model_url?: string | null;
                    format?: string | null;
                    poly_count?: number | null;
                    file_size?: number | null;
                    source?: string | null;
                    status?: string | null;
                    created_at?: string;
                };
            };
            processing_jobs: {
                Row: {
                    id: string;
                    project_id: string | null;
                    status: string;
                    progress: number;
                    cost_estimate: number | null;
                    error_message: string | null;
                    started_at: string | null;
                    completed_at: string | null;
                    created_at: string;
                };
                Insert: {
                    id?: string;
                    project_id?: string | null;
                    status?: string;
                    progress?: number;
                    cost_estimate?: number | null;
                    error_message?: string | null;
                    started_at?: string | null;
                    completed_at?: string | null;
                    created_at?: string;
                };
                Update: {
                    id?: string;
                    project_id?: string | null;
                    status?: string;
                    progress?: number;
                    cost_estimate?: number | null;
                    error_message?: string | null;
                    started_at?: string | null;
                    completed_at?: string | null;
                    created_at?: string;
                };
            };
            usage_limits: {
                Row: {
                    user_id: string;
                    max_projects: number;
                    max_assets_per_project: number;
                    max_storage_mb: number;
                    current_storage_mb: number;
                };
                Insert: {
                    user_id: string;
                    max_projects?: number;
                    max_assets_per_project?: number;
                    max_storage_mb?: number;
                    current_storage_mb?: number;
                };
                Update: {
                    user_id?: string;
                    max_projects?: number;
                    max_assets_per_project?: number;
                    max_storage_mb?: number;
                    current_storage_mb?: number;
                };
            };
        };
        Views: {};
        Functions: {};
        Enums: {};
    };
}

// Helper types
export type Project = Database['public']['Tables']['projects']['Row'];
export type InputAsset = Database['public']['Tables']['input_assets']['Row'];
export type Model = Database['public']['Tables']['models']['Row'];
export type ProcessingJob = Database['public']['Tables']['processing_jobs']['Row'];
export type UsageLimits = Database['public']['Tables']['usage_limits']['Row'];
