import React, { useContext, useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { AuthContext } from '../contexts/AuthContext';
import api from '../utils/api';
import { Activity, Map, FileStack, Users, CheckCircle, Edit2, Trash2, X, FileText, Download } from 'lucide-react';
import { API_URL } from '../utils/api';
import LandDetailsPopup from '../components/LandDetailsPopup';
import { motion, AnimatePresence } from 'framer-motion';
import toast from 'react-hot-toast';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip as RechartsTooltip, Legend } from 'recharts';

export default function Dashboard() {
    const { activeFamily } = useContext(AuthContext);
    const [lands, setLands] = useState([]);
    const [logs, setLogs] = useState([]);
    const [loading, setLoading] = useState(true);
    const navigate = useNavigate();

    const [editingLand, setEditingLand] = useState(null);
    const [editName, setEditName] = useState("");
    const [editIrrigated, setEditIrrigated] = useState(false);

    const [selectedLandId, setSelectedLandId] = useState(null);
    const [viewingDocs, setViewingDocs] = useState(null);
    const [landDocs, setLandDocs] = useState([]);

    const [appealLandId, setAppealLandId] = useState(null);
    const [appealPercent, setAppealPercent] = useState('');

    useEffect(() => {
        if (!activeFamily) return;
        setLoading(true);
        Promise.all([
            api.get(`/lands/${activeFamily.id}`),
            api.get(`/audit-logs/${activeFamily.id}`)
        ]).then(([landsRes, logsRes]) => {
            setLands(landsRes.data);
            setLogs(logsRes.data);
            setLoading(false);
        }).catch(err => {
            console.error("Failed fetching dashboard metrics", err);
            setLoading(false);
        });
    }, [activeFamily]);

    if (!activeFamily) {
        return (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex flex-col items-center justify-center h-full text-center px-4">
                <Users className="h-16 w-16 text-slate-400 mb-4 animate-bounce" />
                <h2 className="text-3xl font-bold text-slate-800 mb-2">No Active Tenant Workspace</h2>
                <p className="text-slate-500 max-w-md text-lg">
                    You do not belong to any family tenant partitions yet.
                    Ask an Admin for an invite link to join one.
                </p>
            </motion.div>
        );
    }

    if (loading) {
        return (
            <div className="flex items-center justify-center h-full">
                <div className="animate-pulse flex space-x-4 w-full max-w-3xl">
                    <div className="flex-1 space-y-6 py-1">
                        <div className="h-8 bg-slate-200/50 rounded-xl w-1/4"></div>
                        <div className="h-40 bg-slate-200/50 rounded-2xl"></div>
                        <div className="space-y-3">
                            <div className="h-24 bg-slate-200/50 rounded-xl"></div>
                            <div className="h-24 bg-slate-200/50 rounded-xl w-5/6"></div>
                        </div>
                    </div>
                </div>
            </div>
        );
    }

    const approvedLands = lands.filter(l => l.status === 'Approved');
    const totalAreaSqm = approvedLands.reduce((acc, land) => acc + land.area_sqm, 0);
    const totalAcres = (totalAreaSqm * 0.000247105).toFixed(3);
    const approvedCount = approvedLands.length;

    const irrigatedAreaSqm = approvedLands.filter(l => l.is_irrigated).reduce((acc, land) => acc + land.area_sqm, 0);
    const dryAreaSqm = totalAreaSqm - irrigatedAreaSqm;

    // Chart Data
    const areaData = [
        { name: 'Irrigated Area', value: irrigatedAreaSqm, color: '#3b82f6' },
        { name: 'Dry Area', value: dryAreaSqm, color: '#f97316' }
    ].filter(d => d.value > 0);

    const sortedLands = [...lands].sort((a, b) => {
        if (a.status === 'Pending' && b.status !== 'Pending') return -1;
        if (b.status === 'Pending' && a.status !== 'Pending') return 1;
        return new Date(b.created_at || Date.now()) - new Date(a.created_at || Date.now());
    });

    const stats = [
        { label: 'Total Managed Area', value: `${totalAcres} Acres`, sub: `${totalAreaSqm.toFixed(0)} sq.m`, icon: Map },
        { label: 'Irrigated Area', value: `${(irrigatedAreaSqm * 0.000247105).toFixed(2)} Acres`, sub: 'Water Monitored', icon: Activity, color: 'text-blue-500', bg: 'bg-blue-50' },
        { label: 'Dry Area', value: `${(dryAreaSqm * 0.000247105).toFixed(2)} Acres`, sub: 'Rain Fed', icon: FileStack, color: 'text-orange-500', bg: 'bg-orange-50' },
        { label: 'Approved Properties', value: approvedCount, sub: 'Actively Managed', icon: CheckCircle, color: 'text-emerald-500', bg: 'bg-emerald-50' }
    ];

    const handleStatusUpdate = async (landId, newStatus) => {
        const loadingToast = toast.loading(`Marking land as ${newStatus}...`);
        try {
            await api.put(`/lands/${activeFamily.id}/${landId}/status`, { status: newStatus });
            const [landsRes, logsRes] = await Promise.all([
                api.get(`/lands/${activeFamily.id}`),
                api.get(`/audit-logs/${activeFamily.id}`)
            ]);
            setLands(landsRes.data);
            setLogs(logsRes.data);
            toast.success(`Land successfully ${newStatus}!`, { id: loadingToast });
        } catch (err) {
            toast.error(err.response?.data?.detail || "Failed to update status. Admin privileges required.", { id: loadingToast });
        }
    };

    const handleDeleteLand = async (landId) => {
        if (!window.confirm("Are you sure you want to permanently delete this property?")) return;
        const loadingToast = toast.loading("Deleting property...");
        try {
            await api.delete(`/lands/${activeFamily.id}/${landId}`);
            const [landsRes, logsRes] = await Promise.all([
                api.get(`/lands/${activeFamily.id}`),
                api.get(`/audit-logs/${activeFamily.id}`)
            ]);
            setLands(landsRes.data);
            setLogs(logsRes.data);
            toast.success("Property permanently deleted.", { id: loadingToast });
        } catch (err) {
            toast.error(err.response?.data?.detail || "Delete failed. Check permissions.", { id: loadingToast });
        }
    };

    const handleEditSubmit = async (e) => {
        e.preventDefault();
        const loadingToast = toast.loading("Saving changes...");
        try {
            await api.put(`/lands/${activeFamily.id}/${editingLand}`, {
                name: editName,
                is_irrigated: editIrrigated
            });
            setEditingLand(null);
            const [landsRes, logsRes] = await Promise.all([
                api.get(`/lands/${activeFamily.id}`),
                api.get(`/audit-logs/${activeFamily.id}`)
            ]);
            setLands(landsRes.data);
            setLogs(logsRes.data);
            toast.success("Property updated successfully!", { id: loadingToast });
        } catch (err) {
            toast.error(err.response?.data?.detail || "Edit failed. Check permissions.", { id: loadingToast });
        }
    };

    const handleViewDocs = async (landId) => {
        try {
            const res = await api.get(`/lands/${activeFamily.id}/${landId}/documents`);
            setLandDocs(res.data);
            setViewingDocs(landId);
        } catch (err) {
            toast.error("Failed to load property documents.");
        }
    };

    const handleDownloadDocument = async (landId, docId, filename) => {
        const loadingToast = toast.loading("Downloading asset...");
        try {
            const res = await api.get(`/lands/${activeFamily.id}/${landId}/documents/${docId}/download`, { responseType: 'blob' });
            const url = window.URL.createObjectURL(new Blob([res.data]));
            const link = document.createElement('a');
            link.href = url;
            link.setAttribute('download', filename);
            document.body.appendChild(link);
            link.click();
            link.remove();
            toast.success("Download complete!", { id: loadingToast });
        } catch (err) {
            toast.error("Failed to download document securely.", { id: loadingToast });
        }
    };

    const handlePreviewDocument = async (landId, docId) => {
        const loadingToast = toast.loading("Opening preview...");
        try {
            const res = await api.get(`/lands/${activeFamily.id}/${landId}/documents/${docId}/download`, { responseType: 'blob' });
            const url = window.URL.createObjectURL(new Blob([res.data], { type: res.headers['content-type'] }));
            window.open(url, '_blank');
            toast.dismiss(loadingToast);
        } catch (err) {
            toast.error("Failed to open document preview.", { id: loadingToast });
        }
    };

    const handleDownloadReport = async () => {
        const loadingToast = toast.loading("Compiling PDF Report Engine...");
        try {
            const res = await api.get(`/lands/${activeFamily.id}/export/pdf`, { responseType: 'blob' });
            const url = window.URL.createObjectURL(new Blob([res.data]));
            const link = document.createElement('a');
            link.href = url;
            link.setAttribute('download', `${activeFamily.name.replace(/\s+/g, '_')}_Property_Report.pdf`);
            document.body.appendChild(link);
            link.click();
            link.remove();
            toast.success("PDF Downloaded successfully!", { id: loadingToast });
        } catch (err) {
            toast.error("Failed to generate PDF Report.", { id: loadingToast });
        }
    };

    const handleAppealSubmit = async (e) => {
        e.preventDefault();
        const loadingToast = toast.loading("Submitting equity claim...");
        try {
            await api.post(`/lands/${activeFamily.id}/${appealLandId}/appeal`, {
                ownership_percentage: parseFloat(appealPercent)
            });
            toast.success("Ownership Equity Appeal submitted successfully. Pending Admin approval.", { id: loadingToast });
            setAppealLandId(null);
            setAppealPercent('');
        } catch (err) {
            toast.error(err.response?.data?.detail || "Failed to submit appeal.", { id: loadingToast });
        }
    };
    return (
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-8 relative">

            <div className="flex justify-between items-end backdrop-blur-sm bg-white/40 p-6 rounded-3xl border border-white/60 shadow-sm">
                <div>
                    <h1 className="text-3xl font-extrabold text-slate-800 tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-slate-800 to-indigo-800">System Dashboard</h1>
                    <p className="text-sm text-slate-500 mt-2 font-medium">Tenant Workspace: <span className="font-bold text-indigo-600 px-3 py-1 bg-indigo-50 rounded-full">{activeFamily.name}</span></p>
                </div>
                <motion.button
                    whileHover={{ scale: 1.02, y: -2 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={handleDownloadReport}
                    className="flex items-center px-5 py-2.5 bg-indigo-600 text-white rounded-xl text-sm font-semibold shadow-[0_5px_15px_-3px_rgba(79,70,229,0.4)] hover:shadow-[0_8px_20px_-3px_rgba(79,70,229,0.5)] transition-all"
                >
                    <Download className="w-4 h-4 mr-2" /> Compile PDF Report
                </motion.button>
            </div>

            {/* Metrics Engine Grid with Donut Chart */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

                {/* 1. Recharts Donut */}
                <motion.div
                    whileHover={{ y: -4 }}
                    className="bg-white/60 backdrop-blur-xl shadow-[0_8px_30px_rgb(0,0,0,0.04)] rounded-3xl border border-white/80 p-6 col-span-1 flex flex-col items-center justify-between"
                >
                    <h3 className="text-sm font-bold text-slate-400 uppercase tracking-widest self-start">Area Distribution</h3>
                    <div className="w-full h-52 mt-4 relative">
                        {areaData.length > 0 ? (
                            <ResponsiveContainer width="100%" height="100%">
                                <PieChart>
                                    <Pie
                                        data={areaData}
                                        innerRadius={60}
                                        outerRadius={90}
                                        paddingAngle={8}
                                        dataKey="value"
                                        stroke="rgba(255,255,255,0.5)"
                                        strokeWidth={2}
                                    >
                                        {areaData.map((entry, index) => (
                                            <Cell key={`cell-${index}`} fill={entry.color} />
                                        ))}
                                    </Pie>
                                    <RechartsTooltip
                                        formatter={(val) => `${(val * 0.000247105).toFixed(2)} Acres`}
                                        contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 25px rgba(0,0,0,0.1)' }}
                                    />
                                    <Legend iconType="circle" wrapperStyle={{ fontSize: '12px', paddingTop: '10px' }} />
                                </PieChart>
                            </ResponsiveContainer>
                        ) : (
                            <div className="absolute inset-0 flex items-center justify-center text-slate-400 text-sm italic">
                                No approved properties to graph.
                            </div>
                        )}
                    </div>
                </motion.div>

                {/* 2. Stat Cards Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 col-span-1 lg:col-span-2">
                    {stats.map((item, i) => {
                        const Icon = item.icon;
                        return (
                            <motion.div
                                initial={{ opacity: 0, y: 20 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ delay: i * 0.1 }}
                                whileHover={{ y: -4, scale: 1.01 }}
                                key={item.label}
                                className="bg-white/60 backdrop-blur-xl shadow-[0_8px_30px_rgb(0,0,0,0.04)] rounded-3xl border border-white/80 overflow-hidden group"
                            >
                                <div className="p-6">
                                    <div className="flex items-center">
                                        <div className={`flex-shrink-0 p-4 rounded-2xl ${item.bg || 'bg-slate-100'} ring-1 ring-inset ring-black/5`}>
                                            <Icon className={`h-7 w-7 ${item.color || 'text-slate-600'}`} aria-hidden="true" />
                                        </div>
                                        <div className="ml-5 w-0 flex-1">
                                            <dl>
                                                <dt className="text-xs font-bold text-slate-400 uppercase tracking-wider">{item.label}</dt>
                                                <dd className="flex items-baseline mt-1">
                                                    <div className="text-3xl font-black text-slate-800 drop-shadow-sm">{item.value}</div>
                                                </dd>
                                                <dd className="text-sm font-medium text-slate-500 mt-1">{item.sub}</dd>
                                            </dl>
                                        </div>
                                    </div>
                                </div>
                            </motion.div>
                        )
                    })}
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
                {/* Recent Lands Table */}
                <div className="bg-white/60 backdrop-blur-xl shadow-[0_8px_30px_rgb(0,0,0,0.04)] rounded-3xl border border-white/80 overflow-hidden lg:col-span-2">
                    <div className="px-6 py-5 border-b border-slate-100/50 bg-white/40">
                        <h3 className="text-sm font-bold tracking-widest uppercase text-slate-500">Property Directory</h3>
                    </div>
                    <ul className="divide-y divide-slate-100/60">
                        <AnimatePresence>
                            {sortedLands.map((land, i) => (
                                <motion.li
                                    initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.05 }}
                                    key={land.id} className="p-6 hover:bg-white/80 transition-colors group"
                                >
                                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                                        <div>
                                            <div className="flex items-center space-x-3">
                                                <button
                                                    onClick={() => navigate(`/lands/${land.id}`)}
                                                    className="text-lg font-bold text-indigo-600 hover:text-indigo-800 hover:underline text-left focus:outline-none drop-shadow-sm transition-colors"
                                                >
                                                    {land.name}
                                                </button>
                                                {land.is_irrigated && <span className="px-2 py-0.5 rounded-md text-[10px] tracking-widest font-black bg-blue-100 text-blue-700 shadow-sm ring-1 ring-blue-200 ring-inset">IRRIGATED</span>}
                                            </div>
                                            <p className="text-sm text-slate-500 font-medium mt-1">{(land.area_sqm * 0.000247105).toFixed(2)} Acres / {(land.area_sqm / 10000).toFixed(2)} Hectares</p>
                                        </div>
                                        <div className="flex flex-col sm:items-end gap-3">
                                            <div className="flex items-center gap-3">
                                                <span className={`inline-flex items-center px-3 py-1 rounded-lg text-xs font-black uppercase tracking-wider shadow-sm ring-1 ring-inset ${land.status === 'Approved' ? 'bg-emerald-50 text-emerald-700 ring-emerald-200' :
                                                    land.status === 'Rejected' ? 'bg-rose-50 text-rose-700 ring-rose-200' :
                                                        'bg-amber-50 text-amber-700 ring-amber-200'
                                                    }`}>
                                                    {land.status}
                                                </span>
                                                {land.status === 'Pending' && (
                                                    <div className="flex space-x-2 items-center">
                                                        <button onClick={() => handleStatusUpdate(land.id, 'Approved')} className="text-[10px] uppercase tracking-widest bg-emerald-500 text-white font-bold px-3 py-1.5 rounded-lg hover:bg-emerald-400 shadow-sm transition-all focus:ring-2 focus:ring-emerald-500">Approve</button>
                                                        <button onClick={() => handleStatusUpdate(land.id, 'Rejected')} className="text-[10px] uppercase tracking-widest bg-white text-rose-600 border border-rose-200 font-bold px-3 py-1.5 rounded-lg hover:bg-rose-50 shadow-sm transition-all">Reject</button>
                                                    </div>
                                                )}
                                            </div>
                                            <div className="flex space-x-4 items-center sm:justify-end opacity-60 group-hover:opacity-100 transition-opacity">
                                                <button onClick={() => navigate(`/map?focus=${land.id}`)} className="text-xs text-slate-600 hover:text-indigo-600 font-bold transition-colors">Map View</button>
                                                <button onClick={() => setAppealLandId(land.id)} className="text-xs text-slate-600 hover:text-emerald-600 font-bold transition-colors">Equity %</button>
                                                <button onClick={() => handleViewDocs(land.id)} className="text-xs text-slate-600 hover:text-blue-600 font-bold transition-colors flex items-center"><FileText className="w-3.5 h-3.5 mr-1" />Docs</button>
                                                <span className="text-slate-200 w-px h-3 bg-slate-300"></span>
                                                <button onClick={() => { setEditingLand(land.id); setEditName(land.name); setEditIrrigated(land.is_irrigated); }} className="text-xs text-slate-500 hover:text-indigo-600 font-semibold transition-colors flex items-center"><Edit2 className="w-3.5 h-3.5 mr-1" />Edit</button>
                                                <button onClick={() => handleDeleteLand(land.id)} className="text-xs text-slate-500 hover:text-red-500 font-semibold transition-colors flex items-center"><Trash2 className="w-3.5 h-3.5 mr-1" />Delete</button>
                                            </div>
                                        </div>
                                    </div>
                                </motion.li>
                            ))}
                        </AnimatePresence>
                        {sortedLands.length === 0 && (
                            <li className="p-12 text-center text-sm font-medium text-slate-400 bg-white/40">No properties recorded in this partition yet.</li>
                        )}
                    </ul>
                </div>

                {/* Audit Pipe Slice */}
                <div className="bg-white/60 backdrop-blur-xl shadow-[0_8px_30px_rgb(0,0,0,0.04)] rounded-3xl border border-white/80 overflow-hidden lg:col-span-1">
                    <div className="px-6 py-5 border-b border-slate-100/50 bg-white/40 flex justify-between items-center">
                        <h3 className="text-sm font-bold tracking-widest uppercase text-slate-500">Event Audit Pipe</h3>
                        <Activity className="h-4 w-4 text-slate-400" />
                    </div>
                    <ul className="divide-y divide-slate-100/60">
                        {logs.slice(0, 8).map((log, i) => (
                            <motion.li initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: i * 0.1 }} key={log.id} className="p-5 hover:bg-white/80 transition-colors">
                                <div className="space-y-1.5">
                                    <div className="flex items-center justify-between">
                                        <h3 className="text-sm font-bold text-slate-800">{log.action}</h3>
                                        <span className="text-[10px] font-bold tracking-wider text-slate-400 bg-slate-100 px-2 py-0.5 rounded-full">{new Date(log.created_at).toLocaleDateString()}</span>
                                    </div>
                                    <p className="text-xs font-medium text-slate-500">Target Type: <span className="font-mono text-indigo-600 bg-indigo-50 px-1 py-0.5 rounded">{log.entity_type}</span></p>
                                </div>
                            </motion.li>
                        ))}
                        {logs.length === 0 && (
                            <li className="p-8 text-center text-xs font-medium text-slate-400">Audit pipe is currently empty.</li>
                        )}
                    </ul>
                </div>
            </div>

            {/* Modals & Popups */}
            <AnimatePresence>
                {editingLand && (
                    <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4 z-50">
                        <motion.div initial={{ opacity: 0, scale: 0.95, y: 10 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95 }} className="bg-white rounded-3xl shadow-2xl w-full max-w-md overflow-hidden border border-slate-200">
                            <div className="px-6 py-4 border-b border-slate-100 flex justify-between items-center bg-slate-50">
                                <h3 className="font-bold text-slate-800">Edit Property Metadata</h3>
                                <button onClick={() => setEditingLand(null)} className="text-slate-400 hover:text-slate-600 bg-white p-1 rounded-full shadow-sm hover:shadow transition-all"><X className="w-5 h-5" /></button>
                            </div>
                            <form onSubmit={handleEditSubmit} className="p-6 space-y-5 bg-white">
                                <div>
                                    <label className="block text-sm font-bold text-slate-700 mb-1.5">Property Name</label>
                                    <input type="text" value={editName} onChange={e => setEditName(e.target.value)} className="block w-full rounded-xl border-slate-200 bg-slate-50 focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm py-3 px-4 text-slate-900 font-medium transition-colors" required />
                                </div>
                                <div className="flex items-center space-x-3 bg-indigo-50/50 p-4 rounded-xl border border-indigo-100">
                                    <input type="checkbox" id="edit_irrigated" checked={editIrrigated} onChange={(e) => setEditIrrigated(e.target.checked)} className="h-5 w-5 text-indigo-600 border-indigo-300 rounded focus:ring-indigo-500 transition-colors" />
                                    <label htmlFor="edit_irrigated" className="text-sm font-bold text-indigo-900 cursor-pointer select-none">Land is Irrigated (Water Monitored)</label>
                                </div>
                                <div className="pt-4 flex justify-end space-x-3">
                                    <button type="button" onClick={() => setEditingLand(null)} className="px-5 py-2.5 rounded-xl text-sm font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 transition-colors">Cancel</button>
                                    <button type="submit" disabled={loading} className="px-5 py-2.5 rounded-xl shadow-md text-sm font-bold text-white bg-indigo-600 hover:bg-indigo-500 focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 transition-all">Save Changes</button>
                                </div>
                            </form>
                        </motion.div>
                    </div>
                )}

                {viewingDocs && (
                    <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm flex flex-col items-center justify-center p-4 z-50">
                        <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} className="bg-white rounded-3xl shadow-2xl w-full max-w-lg overflow-hidden border border-slate-200">
                            <div className="px-6 py-4 border-b border-slate-100 flex justify-between items-center bg-slate-50">
                                <h3 className="font-bold text-slate-800">Local Document Assets</h3>
                                <button onClick={() => setViewingDocs(null)} className="text-slate-400 hover:text-slate-600 bg-white p-1 rounded-full shadow-sm hover:shadow transition-all"><X className="w-5 h-5" /></button>
                            </div>
                            <ul className="divide-y divide-slate-100 p-6 max-h-[60vh] overflow-y-auto">
                                {landDocs.map(doc => (
                                    <li key={doc.id} className="py-3 flex justify-between items-center group">
                                        <div className="flex items-center space-x-4">
                                            <div className="p-2 bg-blue-50 rounded-lg text-blue-500">
                                                <FileText className="w-6 h-6" />
                                            </div>
                                            <div>
                                                <p className="text-sm font-bold text-slate-800">{doc.filename}</p>
                                                <p className="text-[11px] font-medium text-slate-400 tracking-wide uppercase mt-0.5">v{doc.version} · {new Date(doc.uploaded_at).toLocaleDateString()}</p>
                                            </div>
                                        </div>
                                        <div className="flex space-x-2">
                                            <button type="button" onClick={() => handlePreviewDocument(viewingDocs, doc.id)} className="text-indigo-600 text-xs font-bold hover:underline bg-indigo-50 px-4 py-2 rounded-xl transition-colors flex items-center shadow-sm">Preview</button>
                                            <button type="button" onClick={() => handleDownloadDocument(viewingDocs, doc.id, doc.filename)} className="text-emerald-600 text-xs font-bold hover:underline bg-emerald-50 px-4 py-2 rounded-xl transition-colors flex items-center shadow-sm">Get Asset</button>
                                        </div>
                                    </li>
                                ))}
                                {landDocs.length === 0 && <div className="text-center py-10"><FileStack className="w-12 h-12 text-slate-200 mx-auto mb-3" /><p className="text-sm font-medium text-slate-500">No localized document assets attached to this property.</p></div>}
                            </ul>
                        </motion.div>
                    </div>
                )}

                {appealLandId && (
                    <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm flex flex-col items-center justify-center p-4 z-50">
                        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="bg-white rounded-3xl shadow-2xl w-full max-w-sm overflow-hidden border border-slate-200">
                            <div className="px-6 py-4 border-b border-slate-100 flex justify-between items-center bg-slate-50">
                                <h3 className="font-bold text-slate-800">File Equity Claim</h3>
                                <button onClick={() => { setAppealLandId(null); setAppealPercent(''); }} className="text-slate-400 hover:text-slate-600 bg-white p-1 rounded-full shadow-sm"><X className="w-5 h-5" /></button>
                            </div>
                            <form onSubmit={handleAppealSubmit} className="p-6 space-y-5 bg-white">
                                <div>
                                    <label className="block text-sm font-bold text-slate-700 mb-2">Percentage Tranche</label>
                                    <div className="relative">
                                        <input type="number" step="any" max="100" min="0" required value={appealPercent} onChange={e => setAppealPercent(e.target.value)} className="w-full border-slate-200 rounded-xl bg-slate-50 p-3 pr-10 text-lg font-black text-slate-800 outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all" placeholder="25.0" />
                                        <span className="absolute right-4 top-3.5 text-slate-400 font-bold">%</span>
                                    </div>
                                    <p className="text-xs text-slate-500 mt-3 font-medium leading-relaxed bg-slate-50 p-3 rounded-lg border border-slate-100">By submitting this, an Admin must manually fulfill your legal equity claim.</p>
                                </div>
                                <div className="pt-2">
                                    <button type="submit" className="w-full py-3.5 rounded-xl shadow-md text-sm font-bold text-white bg-indigo-600 hover:bg-indigo-500 focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 transition-all">Submit Equity Appeal</button>
                                </div>
                            </form>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>

            {/* Render Land Details full-screen transparent popup if selected */}
            <AnimatePresence>
                {selectedLandId && (
                    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-50">
                        <LandDetailsPopup landId={selectedLandId} onClose={() => setSelectedLandId(null)} />
                    </motion.div>
                )}
            </AnimatePresence>

        </motion.div>
    );
}
