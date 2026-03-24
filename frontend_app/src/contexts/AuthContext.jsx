import React, { createContext, useState, useEffect } from 'react';
import api from '../utils/api';

export const AuthContext = createContext(null);

export function AuthProvider({ children }) {
    const [user, setUser] = useState(null);
    const [activeFamily, setActiveFamily] = useState(null);
    const [requiresOnboarding, setRequiresOnboarding] = useState(false);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const initAuth = async () => {
            const token = localStorage.getItem('token');
            if (token) {
                try {
                    const res = await api.get('/auth/me');
                    setUser(res.data);

                    // Use cache-buster to bypass corrupted 307 Redirect caches in the browser
                    const fams = await api.get('/families?ts=' + new Date().getTime());

                    if (fams.data.length > 0) {
                        setRequiresOnboarding(false);
                        const savedFam = localStorage.getItem('activeFamily');
                        const selectedFam = fams.data.find(f => f.id === savedFam) || fams.data[0];
                        setActiveFamily(selectedFam);
                    } else {
                        // User exists but has no family mapping
                        setRequiresOnboarding(true);
                    }
                } catch (err) {
                    console.error("Auth validation failed", err);
                    if (err.response && err.response.status === 401) {
                        localStorage.removeItem('token');
                        setUser(null);
                    }
                }
            }
            setLoading(false);
        };
        initAuth();
    }, []);

    const login = async (token, userData) => {
        localStorage.setItem('token', token);
        setUser(userData);

        // Immediately check family status to trigger strict onboarding
        try {
            const fams = await api.get('/families?ts=' + new Date().getTime(), { headers: { Authorization: `Bearer ${token}` } });
            if (fams.data.length > 0) {
                setRequiresOnboarding(false);
                setActiveFamily(fams.data[0]);
            } else {
                setRequiresOnboarding(true);
            }
        } catch (e) {
            setRequiresOnboarding(true);
        }
    };

    const logout = () => {
        localStorage.removeItem('token');
        localStorage.removeItem('activeFamily');
        setUser(null);
        setActiveFamily(null);
        setRequiresOnboarding(false);
    };

    const switchFamily = (fam, shouldReload = true) => {
        setActiveFamily(fam);
        setRequiresOnboarding(false);
        localStorage.setItem('activeFamily', fam.id);
        if (shouldReload) {
            window.location.reload();
        }
    };

    if (loading) {
        return <div className="flex h-screen items-center justify-center text-xl text-gray-500">Initializing tenancy architecture...</div>;
    }

    return (
        <AuthContext.Provider value={{ user, login, logout, activeFamily, switchFamily, requiresOnboarding }}>
            {children}
        </AuthContext.Provider>
    );
}
