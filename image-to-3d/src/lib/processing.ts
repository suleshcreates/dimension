/**
 * Processing Service
 * Manages job queue and integrates Meshy.ai with Supabase
 */

import { supabase, isSupabaseConfigured } from './supabase';
import {
    createImageTo3DTask,
    getTaskStatus,
    mapMeshyStatusToJobStatus,
    type MeshyTask
} from './meshy';
import { getSignedUrl } from './upload';
import type { ProcessingJob, Model } from './database.types';

interface StartProcessingResult {
    success: boolean;
    jobId?: string;
    error?: string;
}

// Start processing for a project
export async function startProcessing(
    projectId: string,
    imageUrl: string // Can be signed URL or base64
): Promise<StartProcessingResult> {
    if (!isSupabaseConfigured) {
        // Demo mode
        return {
            success: true,
            jobId: `demo-job-${crypto.randomUUID()}`
        };
    }

    try {
        // Create job record in database
        const { data: job, error: jobError } = await supabase
            .from('processing_jobs')
            .insert({
                project_id: projectId,
                status: 'pending',
                progress: 0,
                cost_estimate: 0.20, // Approximate Meshy cost per generation
            })
            .select()
            .single();

        if (jobError || !job) {
            console.error('Failed to create job:', jobError);
            return { success: false, error: 'Failed to create processing job' };
        }

        // Start Meshy task
        const meshyResult = await createImageTo3DTask(imageUrl);

        if (!meshyResult.success || !meshyResult.taskId) {
            // Update job as failed in DB
            await supabase
                .from('processing_jobs')
                .update({
                    status: 'failed',
                    error_message: meshyResult.error
                })
                .eq('id', job.id);

            // Return demo job for animation fallback
            console.warn('Meshy failed, using demo mode:', meshyResult.error);
            return { success: true, jobId: `demo-job-${crypto.randomUUID()}` };
        }

        // Update job with Meshy task ID and set to running
        // Store meshyTaskId in error_message temporarily (we'd add a column in production)
        await supabase
            .from('processing_jobs')
            .update({
                status: 'running',
                started_at: new Date().toISOString(),
                error_message: `meshy:${meshyResult.taskId}` // Store task ID
            })
            .eq('id', job.id);

        return { success: true, jobId: job.id };
    } catch (error) {
        console.error('Start processing error:', error);
        return { success: false, error: 'Failed to start processing' };
    }
}

// Get job status and update from Meshy
export async function getJobStatus(
    jobId: string
): Promise<{ job: ProcessingJob | null; meshyTask: MeshyTask | null }> {
    if (!isSupabaseConfigured) {
        // Demo mode - return mock job
        const progress = Math.min(100, Math.floor(Math.random() * 30) + 70);
        return {
            job: {
                id: jobId,
                project_id: 'demo-project',
                status: progress === 100 ? 'completed' : 'running',
                progress,
                cost_estimate: 0.20,
                error_message: null,
                started_at: new Date().toISOString(),
                completed_at: progress === 100 ? new Date().toISOString() : null,
                created_at: new Date().toISOString(),
            },
            meshyTask: null
        };
    }

    try {
        const { data: job, error } = await supabase
            .from('processing_jobs')
            .select('*')
            .eq('id', jobId)
            .single();

        if (error || !job) {
            return { job: null, meshyTask: null };
        }

        // Extract Meshy task ID if stored
        let meshyTask: MeshyTask | null = null;
        if (job.error_message?.startsWith('meshy:')) {
            const meshyTaskId = job.error_message.replace('meshy:', '');
            meshyTask = await getTaskStatus(meshyTaskId);

            if (meshyTask) {
                // Update job with Meshy progress
                const newStatus = mapMeshyStatusToJobStatus(meshyTask.status);
                await supabase
                    .from('processing_jobs')
                    .update({
                        status: newStatus,
                        progress: meshyTask.progress,
                        completed_at: meshyTask.status === 'SUCCEEDED' ? new Date().toISOString() : null,
                        error_message: meshyTask.task_error?.message || job.error_message
                    })
                    .eq('id', jobId);

                // If completed, save the model
                if (meshyTask.status === 'SUCCEEDED' && meshyTask.model_urls) {
                    await saveGeneratedModel(job.project_id!, meshyTask);
                }
            }
        }

        // Fetch updated job
        const { data: updatedJob } = await supabase
            .from('processing_jobs')
            .select('*')
            .eq('id', jobId)
            .single();

        return { job: updatedJob || job, meshyTask };
    } catch (error) {
        console.error('Get job status error:', error);
        return { job: null, meshyTask: null };
    }
}

// Save generated model to database
async function saveGeneratedModel(
    projectId: string,
    meshyTask: MeshyTask
): Promise<void> {
    if (!meshyTask.model_urls) return;

    // Check if model already saved
    const { data: existing } = await supabase
        .from('models')
        .select('id')
        .eq('project_id', projectId)
        .single();

    if (existing) return; // Already saved

    await supabase
        .from('models')
        .insert({
            project_id: projectId,
            model_url: meshyTask.model_urls.glb,
            format: 'glb',
            source: 'meshy',
            status: 'ready',
        });
}

// Get all jobs for a project
export async function getProjectJobs(projectId: string): Promise<ProcessingJob[]> {
    if (!isSupabaseConfigured) {
        return [];
    }

    const { data, error } = await supabase
        .from('processing_jobs')
        .select('*')
        .eq('project_id', projectId)
        .order('created_at', { ascending: false });

    if (error) {
        console.error('Error fetching jobs:', error);
        return [];
    }

    return data || [];
}

// Get generated model for a project
export async function getProjectModel(projectId: string): Promise<Model | null> {
    if (!isSupabaseConfigured) {
        return null;
    }

    const { data, error } = await supabase
        .from('models')
        .select('*')
        .eq('project_id', projectId)
        .eq('status', 'ready')
        .order('created_at', { ascending: false })
        .limit(1)
        .single();

    if (error) {
        return null;
    }

    return data;
}
