import { useState, useCallback, useRef } from 'react';
import { getProjectModel } from '@/lib/processing';
import { getSignedUrl } from '@/lib/upload';
import type { Model } from '@/lib/database.types';

export interface ViewerControls {
    autoRotate: boolean;
    zoom: number;
    background: 'transparent' | 'dark' | 'light' | 'gradient';
}

export interface ModelInfo {
    name: string;
    format: string;
    polyCount: number | null;
    fileSize: number | null;
    source: string | null;
}

export function useModelViewer(projectId: string | null) {
    const [model, setModel] = useState<Model | null>(null);
    const [modelUrl, setModelUrl] = useState<string | null>(null);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [controls, setControls] = useState<ViewerControls>({
        autoRotate: true,
        zoom: 1,
        background: 'transparent',
    });
    const canvasRef = useRef<HTMLCanvasElement | null>(null);

    // Load model for project
    const loadModel = useCallback(async () => {
        if (!projectId) {
            // Demo mode - show placeholder
            setModelUrl(null);
            return;
        }

        setIsLoading(true);
        setError(null);

        try {
            const modelData = await getProjectModel(projectId);

            if (!modelData) {
                setError('No model found for this project');
                setIsLoading(false);
                return;
            }

            setModel(modelData);

            // If it's a Meshy URL (external), use directly
            // If it's a storage path, get signed URL
            if (modelData.model_url?.startsWith('http')) {
                setModelUrl(modelData.model_url);
            } else if (modelData.model_url) {
                const signedUrl = await getSignedUrl(modelData.model_url, 'generated-models');
                setModelUrl(signedUrl);
            }

            setIsLoading(false);
        } catch (err) {
            console.error('Error loading model:', err);
            setError('Failed to load model');
            setIsLoading(false);
        }
    }, [projectId]);

    // Control toggles
    const toggleAutoRotate = useCallback(() => {
        setControls(prev => ({ ...prev, autoRotate: !prev.autoRotate }));
    }, []);

    const zoomIn = useCallback(() => {
        setControls(prev => ({ ...prev, zoom: Math.min(prev.zoom + 0.2, 3) }));
    }, []);

    const zoomOut = useCallback(() => {
        setControls(prev => ({ ...prev, zoom: Math.max(prev.zoom - 0.2, 0.5) }));
    }, []);

    const resetZoom = useCallback(() => {
        setControls(prev => ({ ...prev, zoom: 1 }));
    }, []);

    const cycleBackground = useCallback(() => {
        const backgrounds: ViewerControls['background'][] = ['transparent', 'dark', 'light', 'gradient'];
        setControls(prev => {
            const currentIndex = backgrounds.indexOf(prev.background);
            const nextIndex = (currentIndex + 1) % backgrounds.length;
            return { ...prev, background: backgrounds[nextIndex] };
        });
    }, []);

    // Take screenshot
    const takeScreenshot = useCallback(() => {
        if (!canvasRef.current) return null;

        try {
            return canvasRef.current.toDataURL('image/png');
        } catch {
            console.error('Failed to take screenshot');
            return null;
        }
    }, []);

    // Model info
    const modelInfo: ModelInfo | null = model ? {
        name: 'Generated Model',
        format: model.format || 'GLB',
        polyCount: model.poly_count,
        fileSize: model.file_size,
        source: model.source,
    } : null;

    return {
        model,
        modelUrl,
        isLoading,
        error,
        controls,
        modelInfo,
        canvasRef,
        loadModel,
        toggleAutoRotate,
        zoomIn,
        zoomOut,
        resetZoom,
        cycleBackground,
        takeScreenshot,
        hasModel: !!modelUrl,
    };
}
