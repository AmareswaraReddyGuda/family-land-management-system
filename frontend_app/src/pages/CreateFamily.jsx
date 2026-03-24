import React, { useState, useContext } from 'react';
import { useNavigate } from 'react-router-dom';
import { Building2 } from 'lucide-react';
import api from '../utils/api';
import { AuthContext } from '../contexts/AuthContext';

export default function CreateFamily() {
    const [name, setName] = useState("");
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const navigate = useNavigate();
    const { switchFamily } = useContext(AuthContext);

    const [inviteLink, setInviteLink] = useState("");

    const handleCreate = async (e) => {
        e.preventDefault();
        if (!name.trim()) return;

        setLoading(true);
        setError("");

        try {
            const res = await api.post('/families', { name });
            // User becomes Admin automatically in backend
            // Force reload context to capture new tenant
            switchFamily(res.data, false);
            window.location.href = '/';
        } catch (err) {
            setError(err.response?.data?.detail || "Failed to create family workspace.");
            setLoading(false);
        }
    };

    const handleJoinLink = (e) => {
        e.preventDefault();
        if (!inviteLink.trim()) return;

        let token = inviteLink.trim();
        // If it's a full URL, attempt to parse out the token
        if (token.includes('join?token=')) {
            token = token.split('join?token=')[1];
        } else if (token.includes('/')) {
            token = token.split('/').pop();
        }

        navigate(`/join?token=${token}`);
    };

    return (
        <div className="min-h-screen bg-gray-50 flex flex-col justify-center py-12 sm:px-6 lg:px-8">
            <div className="sm:mx-auto sm:w-full sm:max-w-md">
                <div className="flex justify-center text-accent">
                    <Building2 size={48} strokeWidth={1.5} />
                </div>
                <h2 className="mt-6 text-center text-3xl font-extrabold text-gray-900">
                    Create Family Workspace
                </h2>
                <p className="mt-2 text-center text-sm text-gray-600 px-4">
                    Welcome! To get started, you need to create a secure tenant boundary for your family's records. You will automatically be assigned as the Admin.
                </p>
            </div>

            <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
                <div className="bg-white py-8 px-4 shadow sm:rounded-lg sm:px-10 border border-gray-100">
                    {error && (
                        <div className="bg-red-50 border-l-4 border-red-400 p-4 mb-6">
                            <p className="text-sm text-red-700">{error}</p>
                        </div>
                    )}

                    <form className="space-y-6" onSubmit={handleCreate}>
                        <div>
                            <label className="block text-sm font-medium text-gray-700">Family/Workspace Name</label>
                            <div className="mt-1">
                                <input
                                    type="text"
                                    required
                                    className="focus:ring-accent focus:border-accent block w-full sm:text-sm border-gray-300 rounded-md py-3 border px-4"
                                    placeholder="e.g. The Smith Estate"
                                    value={name}
                                    onChange={(e) => setName(e.target.value)}
                                />
                            </div>
                        </div>

                        <button
                            type="submit"
                            disabled={loading}
                            className="w-full flex justify-center py-3 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-accent hover:bg-blue-600 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-accent disabled:opacity-50 transition-colors"
                        >
                            {loading ? 'Creating...' : 'Initialize Workspace'}
                        </button>
                    </form>

                    <div className="mt-8 pt-6 border-t border-gray-200">
                        <div className="relative mb-6">
                            <div className="absolute inset-0 flex items-center">
                                <div className="w-full border-t border-gray-300"></div>
                            </div>
                            <div className="relative flex justify-center text-sm">
                                <span className="px-2 bg-white text-gray-500">Or join existing</span>
                            </div>
                        </div>

                        <form onSubmit={handleJoinLink} className="space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-gray-700">Paste Invite Link</label>
                                <div className="mt-1">
                                    <input
                                        type="text"
                                        className="focus:ring-accent focus:border-accent block w-full sm:text-sm border-gray-300 rounded-md py-3 border px-4"
                                        placeholder="https://.../join?token=xyz"
                                        value={inviteLink}
                                        onChange={(e) => setInviteLink(e.target.value)}
                                    />
                                </div>
                            </div>
                            <button
                                type="submit"
                                disabled={!inviteLink.trim()}
                                className="w-full flex justify-center py-3 px-4 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-accent disabled:opacity-50 transition-colors"
                            >
                                Request to Join Workspace
                            </button>
                        </form>
                    </div>
                </div>
            </div>
        </div>
    );
}
