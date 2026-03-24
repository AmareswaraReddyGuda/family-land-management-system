import React, { useContext, useState, useEffect } from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import { AuthContext } from '../contexts/AuthContext';
import { Home, Map as MapIcon, ShieldAlert, LogOut, Menu, X, Users, PlusCircle, ClipboardList } from 'lucide-react';
import api from '../utils/api';

export default function Layout() {
    const { user, logout, activeFamily, switchFamily } = useContext(AuthContext);
    const [families, setFamilies] = useState([]);
    const [sidebarOpen, setSidebarOpen] = useState(false);
    const location = useLocation();

    useEffect(() => {
        api.get('/families?ts=' + new Date().getTime()).then(res => {
            setFamilies(res.data);
        }).catch(err => console.error(err));
    }, []);

    const navItems = [
        { name: 'Dashboard', path: '/', icon: Home },
        ...(activeFamily && activeFamily.role === 'Admin' ? [{ name: 'Unified Approvals', path: '/approvals', icon: ClipboardList }] : []),
        { name: 'Geometry View', path: '/map', icon: MapIcon },
        { name: 'Audit Logistics', path: '/audit', icon: ShieldAlert },
        { name: 'Family Roster', path: '/members', icon: Users },
    ];

    return (
        <div className="min-h-screen bg-gray-50 flex overflow-hidden">
            {/* Mobile Sidebar Overlay */}
            {sidebarOpen && (
                <div
                    className="fixed inset-0 z-20 bg-gray-900/50 transition-opacity md:hidden"
                    onClick={() => setSidebarOpen(false)}
                />
            )}

            {/* Sidebar */}
            <div className={`fixed inset-y-0 left-0 z-30 w-64 bg-slate-900/95 backdrop-blur-3xl border-r border-slate-700/50 text-white transform transition-transform duration-300 ease-in-out md:translate-x-0 md:static md:inset-0 shadow-2xl ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}`}>
                <div className="flex flex-col h-full relative overflow-hidden">
                    {/* Sidebar Background Shimmer */}
                    <div className="absolute top-0 left-[-100%] w-[200%] h-full bg-gradient-to-r from-transparent via-white/5 to-transparent skew-x-[-45deg] pointer-events-none opacity-20"></div>

                    {/* Header */}
                    <div className="flex items-center justify-between h-16 px-5 bg-slate-900/50 border-b border-slate-700/50 backdrop-blur-sm relative z-10">
                        <span className="text-xl font-black tracking-widest bg-clip-text text-transparent bg-gradient-to-r from-indigo-400 to-purple-400 drop-shadow-sm">GeoTenant</span>
                        <button onClick={() => setSidebarOpen(false)} className="md:hidden text-slate-400 hover:text-white transition-colors">
                            <X size={24} />
                        </button>
                    </div>

                    {/* Tenant Switcher */}
                    <div className="p-5 bg-slate-800/20 border-b border-slate-700/50 relative z-10">
                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] mb-3 block">
                            Active Workspace
                        </label>
                        <select
                            className="w-full bg-slate-900/80 text-white text-sm font-medium rounded-xl border border-slate-700/80 py-2.5 px-3 focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none mb-4 transition-all shadow-inner"
                            value={activeFamily?.id || ''}
                            onChange={(e) => switchFamily(families.find(f => f.id === e.target.value))}
                        >
                            {families.map(f => (
                                <option key={f.id} value={f.id}>{f.name}</option>
                            ))}
                        </select>

                        <Link to="/onboarding" className="flex items-center justify-center w-full px-4 py-2.5 text-sm font-bold text-slate-300 bg-slate-800 hover:bg-slate-700 hover:text-white rounded-xl transition-all border border-slate-700 shadow-sm group">
                            <PlusCircle size={16} className="mr-2 text-indigo-400 group-hover:text-indigo-300 transition-colors" />
                            Join / Create Tenant
                        </Link>
                    </div>

                    {/* Navigation */}
                    <nav className="flex-1 px-3 py-5 space-y-1 overflow-y-auto relative z-10">
                        {navItems.map((item) => {
                            const active = location.pathname === item.path;
                            const Icon = item.icon;
                            return (
                                <Link
                                    key={item.name}
                                    to={item.path}
                                    className={`group flex items-center px-3 py-2.5 text-sm font-semibold rounded-xl transition-all duration-200 ${active ? 'bg-indigo-500/20 text-white shadow-sm ring-1 ring-inset ring-indigo-500/30' : 'text-slate-400 hover:bg-slate-800/60 hover:text-slate-200'
                                        }`}
                                >
                                    <Icon className={`mr-3 flex-shrink-0 h-5 w-5 ${active ? 'text-indigo-400 drop-shadow-sm' : 'text-slate-500 group-hover:text-slate-400 transition-colors'}`} />
                                    {item.name}
                                </Link>
                            );
                        })}
                    </nav>

                    <div className="p-4 bg-slate-900/80 border-t border-slate-800 backdrop-blur-md space-y-3 relative z-10">
                        <Link to="/profile" className="block text-sm font-bold text-slate-400 hover:text-white truncate px-3 py-2 rounded-xl hover:bg-slate-800 transition-colors ring-1 ring-transparent hover:ring-slate-700 text-center">
                            {user?.full_name || user?.phone || user?.email || 'Profile Settings'}
                        </Link>
                        <button
                            onClick={logout}
                            className="w-full flex items-center justify-center px-4 py-2.5 border border-transparent rounded-xl shadow-sm text-sm font-bold text-rose-100 bg-rose-600/80 hover:bg-rose-600 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-slate-900 focus:ring-rose-500 transition-all opacity-90 hover:opacity-100"
                        >
                            <LogOut size={16} className="mr-2" />
                            End Session
                        </button>
                    </div>
                </div>
            </div>

            {/* Main Content Area */}
            <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
                {/* Mobile Headerbar */}
                <div className="md:hidden bg-white/40 backdrop-blur-lg shadow-[0_4px_30px_rgba(0,0,0,0.05)] border-b border-white/40 h-16 flex items-center px-4 relative z-40">
                    <button
                        onClick={() => setSidebarOpen(true)}
                        className="text-slate-500 hover:text-slate-900 focus:outline-none transition-colors"
                    >
                        <Menu size={24} />
                    </button>
                    <span className="ml-4 text-lg font-black tracking-widest text-slate-800 bg-clip-text text-transparent bg-gradient-to-r from-indigo-600 to-purple-600">GeoTenant</span>
                </div>

                {/* Page Content */}
                <main className="flex-1 relative overflow-y-auto focus:outline-none bg-gradient-to-br from-indigo-50/50 via-white to-purple-50/50 flex flex-col">
                    {/* Ambient Background Orbs */}
                    <div className="fixed top-[-10%] right-[-5%] w-[500px] h-[500px] bg-indigo-200/40 rounded-full mix-blend-multiply filter blur-[100px] animate-blob pointer-events-none z-0"></div>
                    <div className="fixed bottom-[-10%] left-[-10%] w-[600px] h-[600px] bg-purple-200/40 rounded-full mix-blend-multiply filter blur-[120px] animate-blob animation-delay-2000 pointer-events-none z-0"></div>
                    <div className="fixed top-[40%] left-[30%] w-[400px] h-[400px] bg-pink-200/30 rounded-full mix-blend-multiply filter blur-[90px] animate-blob animation-delay-4000 pointer-events-none z-0"></div>

                    <div className="py-8 px-4 sm:px-6 md:px-8 max-w-7xl mx-auto w-full h-full relative z-10 flex-1">
                        {/* Nested Routes render here */}
                        <Outlet />
                    </div>
                </main>
            </div>
        </div>
    );
}
