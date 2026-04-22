/**
 * TripoSR API Client
 * Communicates with local Python FastAPI server for 3D generation
 */

const API_BASE = 'http://localhost:8000';

export interface GenerationJob {
    status: 'pending' | 'processing' | 'complete' | 'failed';
    progress: number;
    model_url?: string;
    error?: string;
}

/**
 * Check if the TripoSR API is available
 */
export async function checkHealth(): Promise<boolean> {
    try {
        const response = await fetch(`${API_BASE}/health`);
        return response.ok;
    } catch {
        return false;
    }
}

/**
 * Start 3D generation from an image file
 * @returns Job ID for tracking progress
 */
export async function startGeneration(imageFile: File): Promise<string> {
    const formData = new FormData();
    formData.append('image', imageFile);
    
    const response = await fetch(`${API_BASE}/generate-3d`, {
        method: 'POST',
        body: formData,
    });
    
    if (!response.ok) {
        const error = await response.json().catch(() => ({ detail: 'Unknown error' }));
        throw new Error(error.detail || `API error: ${response.status}`);
    }
    
    const data = await response.json();
    return data.job_id;
}

/**
 * Start 3D generation from base64 image data
 */
export async function startGenerationFromBase64(base64Data: string, filename: string = 'image.png'): Promise<string> {
    // Convert base64 to blob
    const response = await fetch(base64Data);
    const blob = await response.blob();
    const file = new File([blob], filename, { type: blob.type });
    return startGeneration(file);
}

/**
 * Get job status (single request)
 */
export async function getJobStatus(jobId: string): Promise<GenerationJob> {
    const response = await fetch(`${API_BASE}/job/${jobId}`);
    
    if (!response.ok) {
        throw new Error(`Failed to get job status: ${response.status}`);
    }
    
    return response.json();
}

/**
 * Stream job progress via Server-Sent Events
 * @returns Promise that resolves to model URL when complete
 */
export function streamProgress(
    jobId: string,
    onProgress: (progress: number, status: string) => void
): Promise<string> {
    return new Promise((resolve, reject) => {
        const eventSource = new EventSource(`${API_BASE}/status/${jobId}`);
        
        eventSource.onmessage = (event) => {
            try {
                const data: GenerationJob = JSON.parse(event.data);
                onProgress(data.progress, data.status);
                
                if (data.status === 'complete' && data.model_url) {
                    eventSource.close();
                    // Return full URL
                    resolve(`${API_BASE}${data.model_url}`);
                } else if (data.status === 'failed') {
                    eventSource.close();
                    reject(new Error(data.error || 'Generation failed'));
                }
            } catch (e) {
                console.error('Error parsing SSE data:', e);
            }
        };
        
        eventSource.onerror = () => {
            eventSource.close();
            reject(new Error('Connection to API lost'));
        };
    });
}

/**
 * Get the full URL for a generated model
 */
export function getModelUrl(jobId: string): string {
    return `${API_BASE}/models/${jobId}.glb`;
}
