import React, { useState, useEffect, useContext } from 'react';
import { AuthContext } from '../contexts/AuthContext';
import api from '../utils/api';
import { ClipboardList, Check, X, UserCog, Map, UserPlus } from 'lucide-react';

export default function ApprovalsDashboard() {
    const { activeFamily } = useContext(AuthContext);
    const [approvals, setApprovals] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [processingId, setProcessingId] = useState(null);

    const fetchApprovals = async () => {
        if (!activeFamily) return;
        setLoading(true);
        setError('');
        try {
            const res = await api.get(`/families/${activeFamily.id}/approvals/all`);
            setApprovals(res.data);
        } catch (err) {
            setError(err.response?.data?.detail || "Failed to load pending approvals");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchApprovals();
    }, [activeFamily]);

    const handleAction = async (itemId, type, action) => {
        setProcessingId(itemId);
        try {
            await api.post(`/families/${activeFamily.id}/approvals/${itemId}/action`, {
                action: action,
                item_type: type
            });
            // Remove from list or refresh
            fetchApprovals();
        } catch (err) {
            alert(err.response?.data?.detail || `Failed to ${action} request`);
        } finally {
            setProcessingId(null);
        }
    };

    if (!activeFamily) return null;

    const renderIcon = (type) => {
        switch (type) {
            case 'membership': return <UserPlus className="w-5 h-5 text-blue-500" />;
            case 'land': return <Map className="w-5 h-5 text-green-500" />;
            case 'profile': return <UserCog className="w-5 h-5 text-purple-500" />;
            default: return <ClipboardList className="w-5 h-5 text-gray-500" />;
        }
    };

    const getTypeLabel = (type) => {
        switch (type) {
            case 'membership': return 'Join Request';
            case 'land': return 'Property Edit';
            case 'profile': return 'Profile Change';
            default: return 'Request';
        }
    };

    return (
        <div className="max-w-4xl mx-auto py-8 px-4 sm:px-6 lg:px-8 animate-in fade-in duration-300">
            <div className="md:flex md:items-center md:justify-between mb-6">
                <div className="flex-1 min-w-0">
                    <h2 className="text-2xl font-bold leading-7 text-gray-900 sm:text-3xl sm:truncate flex items-center">
                        <ClipboardList className="mr-3 h-8 w-8 text-accent" />
                        Unified Approvals Center
                    </h2>
                    <p className="mt-1 text-sm text-gray-500">
                        Review and authorize all pending changes across {activeFamily.name}.
                    </p>
                </div>
            </div>

            {error && (
                <div className="mb-4 bg-red-50 border-l-4 border-red-400 p-4">
                    <p className="text-sm text-red-700">{error}</p>
                </div>
            )}

            {loading ? (
                <div className="text-center py-12">
                    <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-accent"></div>
                    <p className="mt-2 text-sm text-gray-500">Loading pending requests...</p>
                </div>
            ) : approvals.length === 0 ? (
                <div className="text-center bg-white rounded-lg shadow border border-gray-200 py-16 px-4">
                    <ClipboardList className="mx-auto h-12 w-12 text-gray-300" />
                    <h3 className="mt-2 text-sm font-medium text-gray-900">Inbox Zero</h3>
                    <p className="mt-1 text-sm text-gray-500">There are no pending requests requiring your approval.</p>
                </div>
            ) : (
                <div className="bg-white shadow overflow-hidden sm:rounded-md border border-gray-200">
                    <ul className="divide-y divide-gray-200">
                        {approvals.map((item) => (
                            <li key={item.id} className="p-4 hover:bg-gray-50 transition-colors">
                                <div className="flex items-center justify-between">
                                    <div className="flex flex-col md:flex-row md:items-center space-y-3 md:space-y-0 md:space-x-4 flex-1">
                                        <div className="flex-shrink-0 flex items-center justify-center h-12 w-12 rounded-full bg-gray-100 border border-gray-200">
                                            {renderIcon(item.type)}
                                        </div>
                                        <div className="flex-1 min-w-0">
                                            <div className="flex items-center justify-between">
                                                <p className="text-sm font-bold text-gray-900 truncate">
                                                    {item.title}
                                                </p>
                                                <span className="ml-2 inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-800 border border-gray-200">
                                                    {getTypeLabel(item.type)}
                                                </span>
                                            </div>
                                            <p className="mt-1 text-sm text-gray-600">
                                                {item.description}
                                            </p>
                                            <p className="mt-1 text-xs text-gray-400">
                                                Submitted: {new Date(item.created_at).toLocaleString()}
                                            </p>
                                        </div>
                                    </div>
                                    <div className="ml-4 flex-shrink-0 flex flex-col sm:flex-row space-y-2 sm:space-y-0 sm:space-x-2">
                                        <button
                                            onClick={() => handleAction(item.id, item.type, 'approve')}
                                            disabled={processingId === item.id}
                                            className="inline-flex items-center px-3 py-2 border border-transparent shadow-sm text-sm leading-4 font-medium rounded-md text-white bg-green-600 hover:bg-green-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-green-500 disabled:opacity-50"
                                        >
                                            <Check className="mr-1.5 h-4 w-4" />
                                            Approve
                                        </button>
                                        <button
                                            onClick={() => handleAction(item.id, item.type, 'reject')}
                                            disabled={processingId === item.id}
                                            className="inline-flex items-center px-3 py-2 border border-transparent shadow-sm text-sm leading-4 font-medium rounded-md text-white bg-red-600 hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-red-500 disabled:opacity-50"
                                        >
                                            <X className="mr-1.5 h-4 w-4" />
                                            Reject
                                        </button>
                                    </div>
                                </div>
                            </li>
                        ))}
                    </ul>
                </div>
            )}
        </div>
    );
}
