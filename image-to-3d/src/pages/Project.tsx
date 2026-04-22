import { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
    ArrowLeft, Upload, Play, Loader2, Box,
    CheckCircle, Clock, XCircle
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { supabase, isSupabaseConfigured } from '@/lib/supabase';
import UploadSection from '@/components/UploadSection';
import ProcessingSection from '@/components/ProcessingSection';
import ViewerSection from '@/components/ViewerSection';
import ExportSection from '@/components/ExportSection';

export default function Project() {
    const { id } = useParams<{ id: string }>();
    const navigate = useNavigate();
    const { user, isLoading: authLoading } = useAuth();

    const [project, setProject] = useState<any>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [activeTab, setActiveTab] = useState<'upload' | 'process' | 'view' | 'export'>('upload');

    // Emergency timeout - force loading to end after 8 seconds no matter what
    useEffect(() => {
        const emergencyTimeout = setTimeout(() => {
            if (isLoading) {
                console.warn('Emergency timeout triggered - forcing load complete');
                setIsLoading(false);
            }
        }, 8000);

        return () => clearTimeout(emergencyTimeout);
    }, []);

    // Redirect if not authenticated
    useEffect(() => {
        if (!authLoading && !user) {
            navigate('/login');
        }
    }, [user, authLoading, navigate]);

    // Fetch project - wait for auth to finish
    useEffect(() => {
        async function fetchProject() {
            if (!id || !isSupabaseConfigured) {
                setIsLoading(false);
                return;
            }

            // Add timeout to prevent infinite loading
            const timeoutId = setTimeout(() => {
                console.error('Project fetch timed out');
                setIsLoading(false);
            }, 10000);

            try {
                console.log('Fetching project:', id);
                const { data, error } = await supabase
                    .from('projects')
                    .select('*')
                    .eq('id', id)
                    .single();

                clearTimeout(timeoutId);

                if (error || !data) {
                    console.error('Error fetching project:', error);
                    setIsLoading(false);
                    return;
                }

                console.log('Project loaded:', data.name);
                setProject(data);
            } catch (err) {
                console.error('Unexpected error fetching project:', err);
                clearTimeout(timeoutId);
            } finally {
                setIsLoading(false);
            }
        }

        // Only fetch when auth is done loading AND user exists
        if (!authLoading) {
            if (user) {
                fetchProject();
            } else {
                setIsLoading(false);
            }
        }
    }, [id, user, authLoading, navigate]);

    if (authLoading || isLoading) {
        return (
            <div className="min-h-screen bg-background flex items-center justify-center">
                <Loader2 className="w-8 h-8 animate-spin text-primary" />
            </div>
        );
    }

    if (!project) {
        return (
            <div className="min-h-screen bg-background flex items-center justify-center">
                <div className="text-center">
                    <h1 className="text-2xl font-bold mb-2">Project not found</h1>
                    <Link to="/dashboard" className="text-primary hover:underline">
                        Return to Dashboard
                    </Link>
                </div>
            </div>
        );
    }

    const tabs = [
        { id: 'upload', label: 'Upload', icon: Upload },
        { id: 'process', label: 'Process', icon: Play },
        { id: 'view', label: 'View', icon: Box },
        { id: 'export', label: 'Export', icon: CheckCircle },
    ] as const;

    return (
        <div className="min-h-screen bg-background">
            {/* Header */}
            <header className="border-b border-border sticky top-0 bg-background/80 backdrop-blur-lg z-40">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="flex items-center justify-between h-16">
                        <div className="flex items-center gap-4">
                            <Link
                                to="/dashboard"
                                className="p-2 hover:bg-muted rounded-lg transition-colors"
                            >
                                <ArrowLeft className="w-5 h-5" />
                            </Link>
                            <div>
                                <h1 className="font-display text-lg font-bold">
                                    {project.name || 'Untitled Project'}
                                </h1>
                                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                                    {project.status === 'completed' && <CheckCircle className="w-3 h-3 text-green-500" />}
                                    {project.status === 'processing' && <Loader2 className="w-3 h-3 text-primary animate-spin" />}
                                    {project.status === 'failed' && <XCircle className="w-3 h-3 text-red-500" />}
                                    {project.status === 'draft' && <Clock className="w-3 h-3" />}
                                    <span className="capitalize">{project.status}</span>
                                </div>
                            </div>
                        </div>

                        {/* Tabs */}
                        <nav className="flex gap-1">
                            {tabs.map((tab) => (
                                <button
                                    key={tab.id}
                                    onClick={() => setActiveTab(tab.id)}
                                    className={`px-4 py-2 rounded-lg flex items-center gap-2 transition-colors ${activeTab === tab.id
                                        ? 'bg-primary text-white'
                                        : 'hover:bg-muted text-muted-foreground'
                                        }`}
                                >
                                    <tab.icon className="w-4 h-4" />
                                    <span className="hidden sm:inline">{tab.label}</span>
                                </button>
                            ))}
                        </nav>
                    </div>
                </div>
            </header>

            {/* Content */}
            <main>
                {activeTab === 'upload' && (
                    <div className="py-8">
                        <UploadSection
                            projectId={id}
                            onStartProcessing={() => setActiveTab('process')}
                        />
                    </div>
                )}
                {activeTab === 'process' && (
                    <ProcessingSection projectId={id} />
                )}
                {activeTab === 'view' && (
                    <ViewerSection projectId={id} />
                )}
                {activeTab === 'export' && (
                    <ExportSection />
                )}
            </main>
        </div>
    );
}
