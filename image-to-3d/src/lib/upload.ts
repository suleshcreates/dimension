import { supabase, isSupabaseConfigured } from './supabase';
import type { Project, InputAsset } from './database.types';

const ALLOWED_FILE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'video/mp4'];
const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB

export interface UploadResult {
    success: boolean;
    asset?: InputAsset;
    error?: string;
}

export interface ValidationResult {
    valid: boolean;
    message: string;
    status: 'good' | 'warning' | 'error';
}

// Validate file before upload
export function validateFile(file: File): ValidationResult {
    // Check file type
    if (!ALLOWED_FILE_TYPES.includes(file.type)) {
        return {
            valid: false,
            message: 'Invalid file type. Use JPG, PNG, WebP, or MP4.',
            status: 'error'
        };
    }

    // Check file size
    if (file.size > MAX_FILE_SIZE) {
        return {
            valid: false,
            message: 'File too large. Maximum size is 10MB.',
            status: 'error'
        };
    }

    // Check for very small files (suspicious)
    if (file.size < 1000) {
        return {
            valid: true,
            message: 'Very small file - may be low quality',
            status: 'warning'
        };
    }

    return {
        valid: true,
        message: 'File validated successfully',
        status: 'good'
    };
}

// Create a new project
export async function createProject(name: string): Promise<Project | null> {
    if (!isSupabaseConfigured) {
        console.warn('Supabase not configured - running in demo mode');
        return null;
    }

    try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) {
            console.error('User not authenticated');
            return null;
        }

        console.log('Creating project for user:', user.id);

        const { data, error } = await supabase
            .from('projects')
            .insert({
                name,
                user_id: user.id,
                status: 'draft'
            })
            .select()
            .single();

        if (error) {
            console.error('Error creating project:', error.message, error.code, error.details);
            alert(`Failed to create project: ${error.message}`);
            return null;
        }

        console.log('Project created:', data);
        return data;
    } catch (err) {
        console.error('Unexpected error:', err);
        return null;
    }
}

// Upload file to Supabase Storage
export async function uploadFile(
    projectId: string,
    file: File
): Promise<UploadResult> {
    if (!isSupabaseConfigured) {
        // Demo mode - return mock result
        return {
            success: true,
            asset: {
                id: crypto.randomUUID(),
                project_id: projectId,
                file_url: URL.createObjectURL(file),
                file_name: file.name,
                file_size: file.size,
                asset_type: file.type.startsWith('image/') ? 'image' : 'video',
                status: 'validated',
                validation_message: 'Demo mode - file not actually uploaded',
                created_at: new Date().toISOString()
            }
        };
    }

    const validation = validateFile(file);
    if (!validation.valid) {
        return { success: false, error: validation.message };
    }

    // Generate unique filename
    const fileExt = file.name.split('.').pop();
    const fileName = `${projectId}/${crypto.randomUUID()}.${fileExt}`;

    // Get current user for folder structure
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
        return { success: false, error: 'User not authenticated' };
    }

    // Upload to Supabase Storage (private bucket, user-scoped folder)
    const filePath = `${user.id}/${projectId}/${crypto.randomUUID()}.${fileExt}`;
    const { error: uploadError } = await supabase
        .storage
        .from('input-assets')
        .upload(filePath, file);

    if (uploadError) {
        console.error('Upload error:', uploadError);
        return { success: false, error: 'Failed to upload file' };
    }

    // Get signed URL (private bucket - 1 hour expiry, will refresh on access)
    const { data: signedUrlData, error: signedUrlError } = await supabase
        .storage
        .from('input-assets')
        .createSignedUrl(filePath, 3600); // 1 hour

    if (signedUrlError || !signedUrlData) {
        console.error('Signed URL error:', signedUrlError);
        return { success: false, error: 'Failed to generate access URL' };
    }

    // Save to database (store path, not URL - we'll generate signed URLs on access)
    const { data: asset, error: dbError } = await supabase
        .from('input_assets')
        .insert({
            project_id: projectId,
            file_url: filePath, // Store path, generate signed URL when needed
            file_name: file.name,
            file_size: file.size,
            asset_type: file.type.startsWith('image/') ? 'image' : 'video',
            status: validation.status === 'warning' ? 'warning' : 'validated',
            validation_message: validation.message
        })
        .select()
        .single();

    if (dbError) {
        console.error('Database error:', dbError);
        return { success: false, error: 'Failed to save file metadata' };
    }

    return { success: true, asset };
}

// Get all assets for a project
export async function getProjectAssets(projectId: string): Promise<InputAsset[]> {
    if (!isSupabaseConfigured) {
        return [];
    }

    const { data, error } = await supabase
        .from('input_assets')
        .select('*')
        .eq('project_id', projectId)
        .order('created_at', { ascending: false });

    if (error) {
        console.error('Error fetching assets:', error);
        return [];
    }

    return data || [];
}

// Delete an asset
export async function deleteAsset(assetId: string): Promise<boolean> {
    if (!isSupabaseConfigured) {
        return true;
    }

    const { error } = await supabase
        .from('input_assets')
        .delete()
        .eq('id', assetId);

    return !error;
}

// Get user's projects
export async function getUserProjects(): Promise<Project[]> {
    if (!isSupabaseConfigured) {
        console.log('getUserProjects: Supabase not configured, returning empty');
        return [];
    }

    console.log('getUserProjects: Fetching projects...');

    // Add timeout to prevent infinite loading
    const timeoutPromise = new Promise<never>((_, reject) => {
        setTimeout(() => reject(new Error('Request timed out')), 10000);
    });

    try {
        const queryPromise = supabase
            .from('projects')
            .select('*')
            .order('created_at', { ascending: false });

        const { data, error } = await Promise.race([queryPromise, timeoutPromise]);

        if (error) {
            console.error('Error fetching projects:', error.message, error.code);
            return [];
        }

        console.log('getUserProjects: Found', data?.length || 0, 'projects');
        return data || [];
    } catch (err) {
        console.error('getUserProjects: Unexpected error:', err);
        return [];
    }
}

// Generate signed URL for private bucket access
export async function getSignedUrl(filePath: string, bucket: 'input-assets' | 'generated-models' = 'input-assets'): Promise<string | null> {
    if (!isSupabaseConfigured) {
        return null;
    }

    const { data, error } = await supabase
        .storage
        .from(bucket)
        .createSignedUrl(filePath, 3600); // 1 hour expiry

    if (error || !data) {
        console.error('Error generating signed URL:', error);
        return null;
    }

    return data.signedUrl;
}

// Get assets with fresh signed URLs
export async function getProjectAssetsWithUrls(projectId: string): Promise<(InputAsset & { signedUrl: string | null })[]> {
    const assets = await getProjectAssets(projectId);

    const assetsWithUrls = await Promise.all(
        assets.map(async (asset) => ({
            ...asset,
            signedUrl: asset.file_url ? await getSignedUrl(asset.file_url) : null
        }))
    );

    return assetsWithUrls;
}

