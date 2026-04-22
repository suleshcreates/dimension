import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Link, useNavigate } from 'react-router-dom';
import {
    Plus, Box, Loader2, Settings, LogOut, Trash2,
    MoreVertical, Clock, CheckCircle, XCircle
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { getUserProjects, createProject } from '@/lib/upload';
import type { Project } from '@/lib/database.types';

export default function Dashboard() {
    const navigate = useNavigate();
    const { user, signOut, isLoading: authLoading } = useAuth();

    const [projects, setProjects] = useState<Project[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [isCreating, setIsCreating] = useState(false);
    const [showNewProject, setShowNewProject] = useState(false);
    const [newProjectName, setNewProjectName] = useState('');

    // Redirect if not authenticated
    useEffect(() => {
        if (!authLoading && !user) {
            navigate('/login');
        }
    }, [user, authLoading, navigate]);

    // Fetch projects - wait for auth to complete
    useEffect(() => {
        async function fetchProjects() {
            try {
                console.log('Dashboard: Fetching projects...');
                const data = await getUserProjects();
                console.log('Dashboard: Found', data.length, 'projects');
                setProjects(data);
            } catch (err) {
                console.error('Dashboard: Error fetching projects:', err);
            } finally {
                setIsLoading(false);
            }
        }

        // Only fetch when auth is done loading
        if (!authLoading) {
            if (user) {
                fetchProjects();
            } else {
                setIsLoading(false);
            }
        }
    }, [user, authLoading]);

    const handleCreateProject = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!newProjectName.trim()) return;

        setIsCreating(true);

        try {
            const project = await createProject(newProjectName.trim());

            if (project) {
                setProjects(prev => [project, ...prev]);
                setShowNewProject(false);
                setNewProjectName('');
                // Don't navigate - stay on dashboard to see the new project
            } else {
                // Project creation failed - modal stays open
                console.error('Project creation returned null');
            }
        } catch (error) {
            console.error('Project creation error:', error);
        } finally {
            setIsCreating(false);
        }
    };

    const getStatusIcon = (status: string) => {
        switch (status) {
            case 'completed':
                return <CheckCircle className="w-4 h-4 text-green-500" />;
            case 'processing':
                return <Loader2 className="w-4 h-4 text-primary animate-spin" />;
            case 'failed':
                return <XCircle className="w-4 h-4 text-red-500" />;
            default:
                return <Clock className="w-4 h-4 text-muted-foreground" />;
        }
    };

    if (authLoading) {
        return (
            <div className="min-h-screen bg-background flex items-center justify-center">
                <Loader2 className="w-8 h-8 animate-spin text-primary" />
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-background">
            {/* Header */}
            <header className="border-b border-border">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="flex items-center justify-between h-16">
                        <Link to="/" className="flex items-center gap-2">
                            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-red-500 to-red-700 flex items-center justify-center">
                                <span className="text-white font-bold">D</span>
                            </div>
                            <span className="font-display text-xl font-bold">Dimension</span>
                        </Link>

                        <div className="flex items-center gap-4">
                            <Link
                                to="/settings"
                                className="p-2 hover:bg-muted rounded-lg transition-colors"
                            >
                                <Settings className="w-5 h-5" />
                            </Link>
                            <button
                                onClick={async () => {
                                    await signOut();
                                    navigate('/');
                                }}
                                className="p-2 hover:bg-muted rounded-lg transition-colors"
                            >
                                <LogOut className="w-5 h-5" />
                            </button>
                            <div className="w-8 h-8 rounded-full bg-primary/20 flex items-center justify-center">
                                <span className="text-primary font-medium text-sm">
                                    {user?.email?.charAt(0).toUpperCase()}
                                </span>
                            </div>
                        </div>
                    </div>
                </div>
            </header>

            {/* Main content */}
            <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
                <div className="flex items-center justify-between mb-8">
                    <div>
                        <h1 className="font-display text-3xl font-bold">My Projects</h1>
                        <p className="text-muted-foreground mt-1">
                            Manage your 3D models and projects
                        </p>
                    </div>

                    <button
                        onClick={() => setShowNewProject(true)}
                        className="btn-primary flex items-center gap-2"
                    >
                        <Plus className="w-5 h-5" />
                        New Project
                    </button>
                </div>

                {/* New project modal */}
                {showNewProject && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4"
                        onClick={() => setShowNewProject(false)}
                    >
                        <motion.div
                            initial={{ scale: 0.95 }}
                            animate={{ scale: 1 }}
                            className="glass-card-strong rounded-2xl p-6 w-full max-w-md"
                            onClick={e => e.stopPropagation()}
                        >
                            <h2 className="font-display text-xl font-bold mb-4">New Project</h2>
                            <form onSubmit={handleCreateProject}>
                                <input
                                    type="text"
                                    value={newProjectName}
                                    onChange={(e) => setNewProjectName(e.target.value)}
                                    placeholder="Project name"
                                    autoFocus
                                    className="w-full px-4 py-3 rounded-xl bg-muted border border-border focus:border-primary outline-none mb-4"
                                />
                                <div className="flex gap-3">
                                    <button
                                        type="button"
                                        onClick={() => setShowNewProject(false)}
                                        className="flex-1 py-2 rounded-xl border border-border hover:bg-muted transition-colors"
                                    >
                                        Cancel
                                    </button>
                                    <button
                                        type="submit"
                                        disabled={isCreating || !newProjectName.trim()}
                                        className="flex-1 btn-primary py-2 flex items-center justify-center gap-2"
                                    >
                                        {isCreating ? (
                                            <Loader2 className="w-4 h-4 animate-spin" />
                                        ) : (
                                            'Create'
                                        )}
                                    </button>
                                </div>
                            </form>
                        </motion.div>
                    </motion.div>
                )}

                {/* Projects grid */}
                {isLoading ? (
                    <div className="flex items-center justify-center py-20">
                        <Loader2 className="w-8 h-8 animate-spin text-primary" />
                    </div>
                ) : projects.length === 0 ? (
                    <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="text-center py-20"
                    >
                        <div className="w-20 h-20 mx-auto mb-4 rounded-2xl bg-muted flex items-center justify-center">
                            <Box className="w-10 h-10 text-muted-foreground" />
                        </div>
                        <h2 className="font-display text-xl font-bold mb-2">No projects yet</h2>
                        <p className="text-muted-foreground mb-6">
                            Create your first project to get started
                        </p>
                        <button
                            onClick={() => setShowNewProject(true)}
                            className="btn-primary inline-flex items-center gap-2"
                        >
                            <Plus className="w-5 h-5" />
                            Create Project
                        </button>
                    </motion.div>
                ) : (
                    <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
                        {projects.map((project, index) => (
                            <motion.div
                                key={project.id}
                                initial={{ opacity: 0, y: 20 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ delay: index * 0.05 }}
                            >
                                <Link
                                    to={`/project/${project.id}`}
                                    className="block glass-card-strong rounded-2xl p-6 hover:glow-border transition-all group"
                                >
                                    <div className="flex items-start justify-between mb-4">
                                        <div className="w-12 h-12 rounded-xl bg-primary/20 flex items-center justify-center">
                                            <Box className="w-6 h-6 text-primary" />
                                        </div>
                                        <button
                                            onClick={(e) => {
                                                e.preventDefault();
                                                // Handle delete
                                            }}
                                            className="p-2 opacity-0 group-hover:opacity-100 hover:bg-muted rounded-lg transition-all"
                                        >
                                            <MoreVertical className="w-4 h-4" />
                                        </button>
                                    </div>

                                    <h3 className="font-display text-lg font-bold mb-1 truncate">
                                        {project.name || 'Untitled Project'}
                                    </h3>

                                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                                        {getStatusIcon(project.status)}
                                        <span className="capitalize">{project.status}</span>
                                        <span className="mx-2">•</span>
                                        <span>{new Date(project.created_at).toLocaleDateString()}</span>
                                    </div>
                                </Link>
                            </motion.div>
                        ))}
                    </div>
                )}
            </main>
        </div>
    );
}
