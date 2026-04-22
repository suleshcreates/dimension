/**
 * Meshy.ai API Service
 * API Docs: https://docs.meshy.ai/api-image-to-3d
 */

const MESHY_API_BASE = 'https://api.meshy.ai';
const MESHY_API_KEY = import.meta.env.VITE_MESHY_API_KEY?.trim(); // Trim whitespace

export const isMeshyConfigured = !!MESHY_API_KEY && MESHY_API_KEY.length > 10;

// Debug: Log API key info (not the actual key!)
console.log('Meshy API Key configured:', isMeshyConfigured);
console.log('Meshy API Key length:', MESHY_API_KEY?.length || 0);
console.log('Meshy API Key prefix:', MESHY_API_KEY?.substring(0, 4) || 'none');

// Task status types
export type MeshyTaskStatus =
    | 'PENDING'
    | 'IN_PROGRESS'
    | 'SUCCEEDED'
    | 'FAILED'
    | 'EXPIRED';

// API response types
export interface MeshyTask {
    id: string;
    model_urls: {
        glb: string;
        obj: string;
        fbx: string;
        usdz: string;
    } | null;
    thumbnail_url: string | null;
    progress: number;
    status: MeshyTaskStatus;
    created_at: number;
    started_at: number;
    finished_at: number;
    expires_at: number;
    task_error: {
        message: string;
    } | null;
}

export interface CreateTaskRequest {
    image_url: string; // Public URL or base64 data URI
    enable_pbr?: boolean; // Enable PBR textures
    ai_model?: 'meshy-4' | 'meshy-3'; // AI model version
    topology?: 'triangle' | 'quad'; // Mesh topology
    target_polycount?: number; // Target polygon count
}

export interface CreateTaskResponse {
    result: string; // Task ID
}

// Utility to convert File to base64 data URI
export async function fileToBase64(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
            const result = reader.result as string;
            resolve(result);
        };
        reader.onerror = reject;
        reader.readAsDataURL(file);
    });
}

// Create a new Image to 3D task
export async function createImageTo3DTask(
    imageUrl: string,
    options?: Partial<CreateTaskRequest>
): Promise<{ success: boolean; taskId?: string; error?: string }> {
    if (!isMeshyConfigured) {
        console.warn('Meshy API not configured - running in demo mode');
        // Return mock task ID for demo
        return {
            success: true,
            taskId: `demo-${crypto.randomUUID()}`
        };
    }

    // Check if image is base64 or URL
    const isBase64 = imageUrl.startsWith('data:');
    console.log('Meshy API: Sending image as', isBase64 ? 'base64' : 'URL');
    console.log('Meshy API: Image size:', Math.round(imageUrl.length / 1024), 'KB');

    try {
        const response = await fetch(`${MESHY_API_BASE}/openapi/v1/image-to-3d`, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${MESHY_API_KEY}`,
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                image_url: imageUrl,
                enable_pbr: options?.enable_pbr ?? true,
                ai_model: options?.ai_model ?? 'meshy-4',
                topology: options?.topology ?? 'triangle',
                target_polycount: options?.target_polycount ?? 30000,
            }),
        });

        console.log('Meshy API: Response status:', response.status);

        if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));
            console.error('Meshy API error details:', {
                status: response.status,
                statusText: response.statusText,
                error: errorData
            });
            return {
                success: false,
                error: errorData.message || errorData.detail || `API error: ${response.status} ${response.statusText}`
            };
        }

        const data: CreateTaskResponse = await response.json();
        console.log('Meshy API: Task created successfully:', data.result);
        return { success: true, taskId: data.result };
    } catch (error) {
        console.error('Meshy API request failed:', error);
        return { success: false, error: 'Network error - failed to reach Meshy API' };
    }
}

// Get task status and results
export async function getTaskStatus(taskId: string): Promise<MeshyTask | null> {
    if (!isMeshyConfigured) {
        // Mock task for demo mode
        const progress = Math.min(100, Math.floor(Math.random() * 30) + 70);
        return {
            id: taskId,
            model_urls: progress === 100 ? {
                glb: '/demo-model.glb',
                obj: '/demo-model.obj',
                fbx: '/demo-model.fbx',
                usdz: '/demo-model.usdz',
            } : null,
            thumbnail_url: null,
            progress,
            status: progress === 100 ? 'SUCCEEDED' : 'IN_PROGRESS',
            created_at: Date.now() - 60000,
            started_at: Date.now() - 55000,
            finished_at: progress === 100 ? Date.now() : 0,
            expires_at: Date.now() + 86400000,
            task_error: null,
        };
    }

    try {
        const response = await fetch(`${MESHY_API_BASE}/openapi/v1/image-to-3d/${taskId}`, {
            method: 'GET',
            headers: {
                'Authorization': `Bearer ${MESHY_API_KEY}`,
            },
        });

        if (!response.ok) {
            console.error('Failed to get task status:', response.status);
            return null;
        }

        return await response.json();
    } catch (error) {
        console.error('Error fetching task status:', error);
        return null;
    }
}

// Poll for task completion
export async function pollTaskUntilComplete(
    taskId: string,
    onProgress?: (task: MeshyTask) => void,
    maxAttempts: number = 60,
    intervalMs: number = 5000
): Promise<MeshyTask | null> {
    let attempts = 0;

    while (attempts < maxAttempts) {
        const task = await getTaskStatus(taskId);

        if (!task) {
            return null;
        }

        onProgress?.(task);

        if (task.status === 'SUCCEEDED' || task.status === 'FAILED' || task.status === 'EXPIRED') {
            return task;
        }

        await new Promise(resolve => setTimeout(resolve, intervalMs));
        attempts++;
    }

    console.error('Task polling timed out');
    return null;
}

// Map Meshy status to our job status
export function mapMeshyStatusToJobStatus(status: MeshyTaskStatus): 'pending' | 'running' | 'completed' | 'failed' {
    switch (status) {
        case 'PENDING':
            return 'pending';
        case 'IN_PROGRESS':
            return 'running';
        case 'SUCCEEDED':
            return 'completed';
        case 'FAILED':
        case 'EXPIRED':
            return 'failed';
        default:
            return 'pending';
    }
}
