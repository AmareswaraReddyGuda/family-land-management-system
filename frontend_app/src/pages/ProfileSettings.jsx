import React, { useState, useContext } from 'react';
import { AuthContext } from '../contexts/AuthContext';
import api from '../utils/api';
import { User, Mail, Phone, ShieldCheck } from 'lucide-react';

export default function ProfileSettings() {
    const { user, activeFamily } = useContext(AuthContext);

    // We start state with whatever the user currently has
    const [name, setName] = useState(user?.full_name || '');
    const [email, setEmail] = useState(user?.email || '');
    const [phone, setPhone] = useState(user?.phone || '');

    const [loading, setLoading] = useState(false);
    const [message, setMessage] = useState({ text: '', type: '' });

    const handleSubmit = async (e) => {
        e.preventDefault();

        // If nothing changed, don't submit
        if (name === (user?.full_name || '') &&
            email === (user?.email || '') &&
            phone === (user?.phone || '')) {
            setMessage({ text: "No changes made.", type: "info" });
            return;
        }

        setLoading(true);
        setMessage({ text: '', type: '' });
        try {
            const payload = { family_id: activeFamily.id };
            if (name !== (user?.full_name || '')) payload.requested_full_name = name;
            if (email !== (user?.email || '')) payload.requested_email = email;
            if (phone !== (user?.phone || '')) payload.requested_phone = phone;

            const res = await api.post('/users/me/profile-update-request', payload);
            setMessage({ text: res.data.msg, type: "success" });
        } catch (err) {
            setMessage({ text: err.response?.data?.detail || "Update failed", type: "error" });
        } finally {
            setLoading(false);
        }
    };

    if (!user) return null;

    return (
        <div className="max-w-3xl mx-auto py-8 px-4 sm:px-6 lg:px-8">
            <div className="md:flex md:items-center md:justify-between mb-8">
                <div className="flex-1 min-w-0">
                    <h2 className="text-2xl font-bold leading-7 text-gray-900 sm:text-3xl sm:truncate flex items-center">
                        <User className="mr-3 h-8 w-8 text-accent" />
                        Personal Profile
                    </h2>
                    <p className="mt-1 text-sm text-gray-500">
                        Update your account tracking details.
                    </p>
                </div>
            </div>

            <div className="bg-white shadow overflow-hidden sm:rounded-lg border border-gray-200">
                <div className="px-4 py-5 sm:px-6 bg-gray-50 border-b border-gray-200">
                    <h3 className="text-lg leading-6 font-medium text-gray-900 text-flex items-center">
                        <ShieldCheck className="w-5 h-5 inline-block mr-2 text-green-600" />
                        Identity Verification
                    </h3>
                    <p className="mt-1 max-w-2xl text-sm text-gray-500">
                        Changes to your core identity must be approved by a Tenant Administrator to prevent auditing fraud.
                    </p>
                </div>

                <div className="px-4 py-5 sm:p-6">
                    {message.text && (
                        <div className={`mb-6 p-4 rounded-md ${message.type === 'success' ? 'bg-green-50 text-green-800 border border-green-200' :
                                message.type === 'error' ? 'bg-red-50 text-red-800 border border-red-200' :
                                    'bg-blue-50 text-blue-800 border border-blue-200'
                            }`}>
                            <p className="text-sm font-medium">{message.text}</p>
                        </div>
                    )}

                    <form onSubmit={handleSubmit} className="space-y-6">
                        <div>
                            <label className="block text-sm font-medium text-gray-700">Full Name</label>
                            <div className="mt-1 relative rounded-md shadow-sm">
                                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                                    <User className="h-5 w-5 text-gray-400" />
                                </div>
                                <input
                                    type="text"
                                    className="focus:ring-accent focus:border-accent block w-full pl-10 sm:text-sm border-gray-300 rounded-md py-3 border"
                                    value={name}
                                    onChange={(e) => setName(e.target.value)}
                                    placeholder="Jane Doe"
                                />
                            </div>
                        </div>

                        <div>
                            <label className="block text-sm font-medium text-gray-700">Email Address</label>
                            <div className="mt-1 relative rounded-md shadow-sm">
                                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                                    <Mail className="h-5 w-5 text-gray-400" />
                                </div>
                                <input
                                    type="email"
                                    className="focus:ring-accent focus:border-accent block w-full pl-10 sm:text-sm border-gray-300 rounded-md py-3 border"
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                    placeholder="jane@example.com"
                                />
                            </div>
                        </div>

                        <div>
                            <label className="block text-sm font-medium text-gray-700">Phone Number</label>
                            <div className="mt-1 relative rounded-md shadow-sm">
                                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                                    <Phone className="h-5 w-5 text-gray-400" />
                                </div>
                                <input
                                    type="tel"
                                    className="focus:ring-accent focus:border-accent block w-full pl-10 sm:text-sm border-gray-300 rounded-md py-3 border"
                                    value={phone}
                                    onChange={(e) => setPhone(e.target.value)}
                                    placeholder="+1 (555) 000-0000"
                                />
                            </div>
                        </div>

                        <div className="pt-4 flex justify-end">
                            <button
                                type="submit"
                                disabled={loading}
                                className="inline-flex justify-center py-2 px-6 border border-transparent shadow-sm text-sm font-medium rounded-md text-white bg-accent hover:bg-blue-600 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-accent disabled:opacity-50"
                            >
                                {loading ? 'Submitting...' : 'Request Update Authorization'}
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        </div>
    );
}
