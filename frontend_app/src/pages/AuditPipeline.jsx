import React, { useContext, useEffect, useState } from 'react';
import { AuthContext } from '../contexts/AuthContext';
import api from '../utils/api';
import { ShieldAlert, DownloadCloud, FileText } from 'lucide-react';

export default function AuditPipeline() {
    const { activeFamily } = useContext(AuthContext);
    const [logs, setLogs] = useState([]);
    const [loading, setLoading] = useState(true);
    const [lands, setLands] = useState([]);

    useEffect(() => {
        if (!activeFamily) return;
        const fetchData = async () => {
            try {
                const [logsRes, landsRes] = await Promise.all([
                    api.get(`/audit-logs/${activeFamily.id}`),
                    api.get(`/lands/${activeFamily.id}`)
                ]);
                setLogs(logsRes.data);
                setLands(landsRes.data);
            } catch (err) {
                console.error(err);
            } finally {
                setLoading(false);
            }
        };
        fetchData();
    }, [activeFamily]);

    const downloadPDF = async (landId, landName) => {
        try {
            const res = await api.get(`/audit-logs/${activeFamily.id}/lands/${landId}/pdf`, {
                responseType: 'blob'
            });
            const url = window.URL.createObjectURL(new Blob([res.data]));
            const link = document.createElement('a');
            link.href = url;
            link.setAttribute('download', `${landName}_Portfolio.pdf`);
            document.body.appendChild(link);
            link.click();
            link.parentNode.removeChild(link);
        } catch (err) {
            console.error("PDF Export failed", err);
            alert("Export generation failed.");
        }
    };

    if (!activeFamily) return null;
    if (loading) return <div className="p-8 text-center text-gray-500">Compiling event pipelines...</div>;

    return (
        <div className="space-y-6">
            <div>
                <h1 className="text-2xl font-bold text-gray-900 flex items-center">
                    <ShieldAlert className="mr-2 text-primary" />
                    Security & Compliance Data Room
                </h1>
                <p className="text-sm text-gray-500 mt-1">Immutable transaction ledger and geometric document exporting core.</p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

                {/* PDF Generation Hub */}
                <div className="lg:col-span-1 space-y-4">
                    <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
                        <div className="px-6 py-4 border-b border-gray-100 bg-gray-50 flex items-center">
                            <FileText className="h-5 w-5 text-accent mr-2" />
                            <h3 className="font-semibold text-gray-900">Generated Reports (Portfolio)</h3>
                        </div>
                        <div className="p-0">
                            <ul className="divide-y divide-gray-100">
                                {lands.length === 0 && <li className="p-6 text-center text-sm text-gray-500">No registered properties</li>}
                                {lands.map(land => (
                                    <li key={land.id} className="p-4 flex items-center justify-between hover:bg-gray-50 transition-colors">
                                        <div>
                                            <p className="text-sm font-medium text-gray-900">{land.name}</p>
                                            <p className="text-xs text-gray-500 mt-0.5 font-mono">ID: {land.id.substring(0, 8)}</p>
                                        </div>
                                        <button
                                            onClick={() => downloadPDF(land.id, land.name)}
                                            className="p-2 text-gray-400 hover:text-accent hover:bg-blue-50 rounded-full transition-all focus:outline-none"
                                            title="Export Geometry Unit PDF"
                                        >
                                            <DownloadCloud size={20} />
                                        </button>
                                    </li>
                                ))}
                            </ul>
                        </div>
                    </div>
                </div>

                {/* Audit Datatable Tracker */}
                <div className="lg:col-span-2">
                    <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden h-full flex flex-col max-h-[70vh]">
                        <div className="px-6 py-4 border-b border-gray-100 bg-gray-50">
                            <h3 className="font-semibold text-gray-900">System Activity Stream</h3>
                        </div>
                        <div className="overflow-auto flex-1 p-0">
                            <table className="min-w-full divide-y divide-gray-200">
                                <thead className="bg-white sticky top-0 shadow-sm z-10">
                                    <tr>
                                        <th scope="col" className="px-6 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Timestamp</th>
                                        <th scope="col" className="px-6 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Operation</th>
                                        <th scope="col" className="px-6 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Target Node</th>
                                        <th scope="col" className="px-6 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">State Delta Payload</th>
                                    </tr>
                                </thead>
                                <tbody className="bg-white divide-y divide-gray-100">
                                    {logs.length === 0 && (
                                        <tr>
                                            <td colSpan="4" className="px-6 py-8 text-center text-sm text-gray-500">No systemic modifications recorded.</td>
                                        </tr>
                                    )}
                                    {logs.map((log) => (
                                        <tr key={log.id} className="hover:bg-gray-50 transition-colors">
                                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                                                {new Date(log.created_at).toLocaleString()}
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap">
                                                <span className="px-2.5 py-1 inline-flex text-xs leading-5 font-semibold rounded text-blue-700 bg-blue-50 border border-blue-100">
                                                    {log.action}
                                                </span>
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                                                <div className="font-medium">{log.entity_type}</div>
                                                <div className="font-mono text-[10px] text-gray-400 mt-0.5 uppercase tracking-wider">{log.entity_id}</div>
                                            </td>
                                            <td className="px-6 py-4 text-sm text-gray-600 max-w-sm truncate font-mono text-xs">
                                                {JSON.stringify(log.details)}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>

            </div>
        </div>
    );
}
