/**
 * useProcessing Hook
 * Handles 3D generation via TripoSR API with real-time progress updates
 */

import { useState, useCallback, useEffect, useRef } from 'react';
import { startGeneration, streamProgress, checkHealth } from '@/lib/triposr';

export interface ProcessingStage {
    id: string;
    label: string;
    progress: number;
    status: 'pending' | 'active' | 'complete' | 'error';
}

const STAGES = [
    { id: 'preprocess', label: 'Preprocessing image' },
    { id: 'inference', label: 'Running AI model' },
    { id: 'mesh', label: 'Extracting 3D mesh' },
    { id: 'export', label: 'Exporting model' },
];

function getStagesFromProgress(totalProgress: number): ProcessingStage[] {
    const progressPerStage = 100 / STAGES.length;

    return STAGES.map((stage, index) => {
        const stageStart = index * progressPerStage;
        const stageEnd = (index + 1) * progressPerStage;

        let status: ProcessingStage['status'] = 'pending';
        let progress = 0;

        if (totalProgress >= stageEnd) {
            status = 'complete';
            progress = 100;
        } else if (totalProgress > stageStart) {
            status = 'active';
            progress = ((totalProgress - stageStart) / progressPerStage) * 100;
        }

        return {
            id: stage.id,
            label: stage.label,
            progress,
            status,
        };
    });
}

export function useProcessing(projectId: string | null) {
    const [stages, setStages] = useState<ProcessingStage[]>(getStagesFromProgress(0));
    const [isProcessing, setIsProcessing] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [progress, setProgress] = useState(0);
    const [status, setStatus] = useState<'pending' | 'processing' | 'complete' | 'failed'>('pending');
    const [modelUrl, setModelUrl] = useState<string | null>(null);
    const [isApiAvailable, setIsApiAvailable] = useState<boolean | null>(null);

    const abortRef = useRef(false);

    // Check API availability on mount
    useEffect(() => {
        checkHealth().then(setIsApiAvailable);
    }, []);

    // Start processing with a File
    const startWithFile = useCallback(async (imageFile: File) => {
        if (!projectId) {
            setError('No project selected');
            return false;
        }

        abortRef.current = false;
        setIsProcessing(true);
        setError(null);
        setProgress(0);
        setStatus('pending');
        setModelUrl(null);
        setStages(getStagesFromProgress(0));

        try {
            // Start generation
            console.log('Starting TripoSR generation...');
            const jobId = await startGeneration(imageFile);
            console.log('Job created:', jobId);

            // Stream progress
            setStatus('processing');
            const url = await streamProgress(jobId, (p, s) => {
                if (abortRef.current) return;
                setProgress(p);
                setStages(getStagesFromProgress(p));
                console.log(`Progress: ${p}% (${s})`);
            });

            // Complete
            setModelUrl(url);
            setStatus('complete');
            setProgress(100);
            setStages(getStagesFromProgress(100));
            setIsProcessing(false);
            console.log('Generation complete:', url);
            return true;

        } catch (err) {
            console.error('Processing failed:', err);
            setError(err instanceof Error ? err.message : 'Processing failed');
            setStatus('failed');
            setIsProcessing(false);
            return false;
        }
    }, [projectId]);

    // Legacy start method (accepts URL/base64, converts to file)
    const start = useCallback(async (imageData: string) => {
        try {
            // Convert base64/URL to File
            const response = await fetch(imageData);
            const blob = await response.blob();
            const file = new File([blob], 'image.png', { type: blob.type || 'image/png' });
            return startWithFile(file);
        } catch (err) {
            console.error('Failed to convert image:', err);
            setError('Failed to process image data');
            return false;
        }
    }, [startWithFile]);

    // Cancel processing
    const cancel = useCallback(() => {
        abortRef.current = true;
        setIsProcessing(false);
    }, []);

    return {
        // State
        stages,
        isProcessing,
        error,
        progress,
        status,
        modelUrl,
        isApiAvailable,

        // Actions
        start,
        startWithFile,
        cancel,

        // Computed
        isComplete: status === 'complete',
        isFailed: status === 'failed',
    };
}
