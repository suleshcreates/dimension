import { createContext, useContext, useEffect, useState, ReactNode, useCallback } from 'react';
import { supabase, isSupabaseConfigured } from '@/lib/supabase';
import type { User, Session, AuthError } from '@supabase/supabase-js';

interface AuthState {
    user: User | null;
    session: Session | null;
    isLoading: boolean;
    isAuthenticated: boolean;
}

interface AuthContextType extends AuthState {
    signUp: (email: string, password: string, name?: string) => Promise<{ error: AuthError | null }>;
    signIn: (email: string, password: string) => Promise<{ error: AuthError | null }>;
    signInWithGoogle: () => Promise<{ error: AuthError | null }>;
    signOut: () => Promise<void>;
    resetPassword: (email: string) => Promise<{ error: AuthError | null }>;
}

const AuthContext = createContext<AuthContextType | null>(null);

export function useAuth() {
    const context = useContext(AuthContext);
    if (!context) {
        throw new Error('useAuth must be used within an AuthProvider');
    }
    return context;
}

interface AuthProviderProps {
    children: ReactNode;
}

export function AuthProvider({ children }: AuthProviderProps) {
    const [state, setState] = useState<AuthState>({
        user: null,
        session: null,
        isLoading: true,
        isAuthenticated: false,
    });

    useEffect(() => {
        if (!isSupabaseConfigured) {
            setState(prev => ({ ...prev, isLoading: false }));
            return;
        }

        // Add timeout to prevent infinite loading
        const timeoutId = setTimeout(() => {
            console.warn('Auth session check timed out');
            setState(prev => ({ ...prev, isLoading: false }));
        }, 5000);

        // Get initial session
        supabase.auth.getSession().then(({ data: { session } }) => {
            clearTimeout(timeoutId);
            setState({
                user: session?.user || null,
                session,
                isLoading: false,
                isAuthenticated: !!session,
            });
        }).catch((err) => {
            console.error('Error getting session:', err);
            clearTimeout(timeoutId);
            setState(prev => ({ ...prev, isLoading: false }));
        });

        // Listen for auth changes
        const { data: { subscription } } = supabase.auth.onAuthStateChange(
            async (event, session) => {
                setState({
                    user: session?.user || null,
                    session,
                    isLoading: false,
                    isAuthenticated: !!session,
                });

                // Create usage_limits row for new users
                if (event === 'SIGNED_IN' && session?.user) {
                    const { error } = await supabase
                        .from('usage_limits')
                        .upsert({
                            user_id: session.user.id,
                            max_projects: 3,
                            max_assets_per_project: 12,
                            max_storage_mb: 100,
                            current_storage_mb: 0,
                        }, { onConflict: 'user_id' });

                    if (error) {
                        console.error('Error creating usage limits:', error);
                    }
                }
            }
        );

        return () => subscription.unsubscribe();
    }, []);

    const signUp = useCallback(async (email: string, password: string, name?: string) => {
        if (!isSupabaseConfigured) {
            return { error: { message: 'Auth not configured' } as AuthError };
        }

        const { error } = await supabase.auth.signUp({
            email,
            password,
            options: {
                data: { name },
            },
        });

        return { error };
    }, []);

    const signIn = useCallback(async (email: string, password: string) => {
        if (!isSupabaseConfigured) {
            return { error: { message: 'Auth not configured' } as AuthError };
        }

        const { error } = await supabase.auth.signInWithPassword({
            email,
            password,
        });

        return { error };
    }, []);

    const signInWithGoogle = useCallback(async () => {
        if (!isSupabaseConfigured) {
            return { error: { message: 'Auth not configured' } as AuthError };
        }

        const { error } = await supabase.auth.signInWithOAuth({
            provider: 'google',
            options: {
                redirectTo: `${window.location.origin}/dashboard`,
            },
        });

        return { error };
    }, []);

    const signOut = useCallback(async () => {
        console.log('signOut: Starting...');
        if (!isSupabaseConfigured) {
            console.log('signOut: Supabase not configured');
            return;
        }
        try {
            await supabase.auth.signOut();
            console.log('signOut: Complete');
        } catch (err) {
            console.error('signOut: Error:', err);
        }
    }, []);

    const resetPassword = useCallback(async (email: string) => {
        if (!isSupabaseConfigured) {
            return { error: { message: 'Auth not configured' } as AuthError };
        }

        const { error } = await supabase.auth.resetPasswordForEmail(email, {
            redirectTo: `${window.location.origin}/reset-password`,
        });

        return { error };
    }, []);

    return (
        <AuthContext.Provider
            value={{
                ...state,
                signUp,
                signIn,
                signInWithGoogle,
                signOut,
                resetPassword,
            }}
        >
            {children}
        </AuthContext.Provider>
    );
}
