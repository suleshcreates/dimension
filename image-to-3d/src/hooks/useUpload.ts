import { useState, useCallback } from 'react';
import { uploadFile, validateFile, type UploadResult, type ValidationResult } from '@/lib/upload';

export interface FileUpload {
    id: string;
    file: File;
    name: string;
    status: 'pending' | 'uploading' | 'good' | 'warning' | 'error';
    message: string;
    progress: number;
    previewUrl?: string;
}

export function useUpload(projectId: string | null) {
    const [uploads, setUploads] = useState<FileUpload[]>([]);
    const [isUploading, setIsUploading] = useState(false);

    const addFiles = useCallback(async (files: FileList | File[]) => {
        const fileArray = Array.from(files);

        // Validate and add files to state
        const newUploads: FileUpload[] = fileArray.map(file => {
            const validation = validateFile(file);
            return {
                id: crypto.randomUUID(),
                file,
                name: file.name,
                status: validation.valid ? 'pending' : 'error',
                message: validation.message,
                progress: 0,
                previewUrl: file.type.startsWith('image/') ? URL.createObjectURL(file) : undefined
            };
        });

        setUploads(prev => [...prev, ...newUploads]);

        // If we have a project, upload valid files
        if (projectId) {
            setIsUploading(true);

            for (const upload of newUploads) {
                if (upload.status === 'error') continue;

                // Update status to uploading
                setUploads(prev =>
                    prev.map(u => u.id === upload.id ? { ...u, status: 'uploading' as const, progress: 50 } : u)
                );

                const result = await uploadFile(projectId, upload.file);

                // Update with final status
                setUploads(prev =>
                    prev.map(u => {
                        if (u.id !== upload.id) return u;

                        if (result.success && result.asset) {
                            return {
                                ...u,
                                status: (result.asset.status === 'warning' ? 'warning' : 'good') as FileUpload['status'],
                                message: result.asset.validation_message || 'Upload complete',
                                progress: 100
                            };
                        } else {
                            return {
                                ...u,
                                status: 'error',
                                message: result.error || 'Upload failed',
                                progress: 0
                            };
                        }
                    })
                );
            }

            setIsUploading(false);
        }
    }, [projectId]);

    const removeFile = useCallback((id: string) => {
        setUploads(prev => {
            const upload = prev.find(u => u.id === id);
            if (upload?.previewUrl) {
                URL.revokeObjectURL(upload.previewUrl);
            }
            return prev.filter(u => u.id !== id);
        });
    }, []);

    const clearAll = useCallback(() => {
        uploads.forEach(u => {
            if (u.previewUrl) URL.revokeObjectURL(u.previewUrl);
        });
        setUploads([]);
    }, [uploads]);

    const validUploads = uploads.filter(u => u.status === 'good' || u.status === 'warning');
    const errorUploads = uploads.filter(u => u.status === 'error');

    return {
        uploads,
        isUploading,
        addFiles,
        removeFile,
        clearAll,
        validUploads,
        errorUploads,
        uploadCount: uploads.length,
        recommendedCount: 8
    };
}
