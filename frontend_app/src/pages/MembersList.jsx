import React, { useContext, useEffect, useState } from 'react';
import { AuthContext } from '../contexts/AuthContext';
import api from '../utils/api';
import { Users, Mail, Shield, ShieldCheck, CheckCircle, XCircle } from 'lucide-react';

export default function MembersList() {
    const { activeFamily, user } = useContext(AuthContext);
    const [familyMembers, setFamilyMembers] = useState([]);
    const [memberToken, setMemberToken] = useState(null);
    const [viewerToken, setViewerToken] = useState(null);
    const [loading, setLoading] = useState(true);

    const fetchMembers = async () => {
        try {
            const res = await api.get(`/families/${activeFamily.id}/members`);
            setFamilyMembers(res.data);
        } catch (e) {
            console.error("Failed to fetch members", e);
        }
    };

    useEffect(() => {
        if (!activeFamily) return;
        const fetchData = async () => {
            setLoading(true);
            await fetchMembers();

            try {
                const [memRes, viewRes] = await Promise.all([
                    api.post(`/families/${activeFamily.id}/invite-links`, { role: 'Member' }),
                    api.post(`/families/${activeFamily.id}/invite-links`, { role: 'Viewer' })
                ]);
                setMemberToken(memRes.data.token);
                setViewerToken(viewRes.data.token);
            } catch (e) {
                console.error("Invite token error:", e.response?.data);
            }
            setLoading(false);
        };
        fetchData();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [activeFamily]);

    if (!activeFamily) return null;
    if (loading) return <div className="p-8 text-center text-gray-500">Loading Family Roster...</div>;

    const memberLink = memberToken ? `${window.location.origin}/join?token=${memberToken}` : null;
    const viewerLink = viewerToken ? `${window.location.origin}/join?token=${viewerToken}` : null;

    const currentUserMembership = familyMembers.find(m => m.user_id === user?.id);
    const isAdmin = currentUserMembership?.role === 'Admin';

    const activeMembers = familyMembers.filter(m => m.status === 'Active');
    const pendingMembers = familyMembers.filter(m => m.status === 'Pending');

    const handleApproval = async (userId, action) => {
        try {
            await api.put(`/families/${activeFamily.id}/members/${userId}/approve`, { action });
            await fetchMembers();
        } catch (err) {
            alert(err.response?.data?.detail || `Failed to ${action} user.`);
        }
    };

    const handleRoleChange = async (userId, newRole) => {
        try {
            await api.put(`/families/${activeFamily.id}/members/${userId}/role`, { role: newRole });
            await fetchMembers();
        } catch (err) {
            alert(err.response?.data?.detail || "Failed to change role.");
        }
    };

    return (
        <div className="space-y-6">
            <div>
                <h1 className="text-2xl font-bold text-gray-900 flex items-center">
                    <Users className="mr-2 text-primary" />
                    Family Role Roster
                </h1>
                <p className="text-sm text-gray-500 mt-1">Tenant identity and scope access manager.</p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

                {/* Invite Hub */}
                <div className="lg:col-span-1 space-y-4">
                    <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
                        <div className="flex items-center mb-4">
                            <Mail className="h-5 w-5 text-accent mr-2" />
                            <h3 className="font-semibold text-gray-900">Permanent Access Links</h3>
                        </div>
                        {memberLink && viewerLink ? (
                            <div className="space-y-6 mt-4">
                                <div>
                                    <label className="block text-xs font-semibold text-accent uppercase">Member Join Link</label>
                                    <p className="text-xs text-gray-400 mb-2">Can submit and manage land polygons.</p>
                                    <div className="flex rounded-md shadow-sm">
                                        <input
                                            type="text"
                                            readOnly
                                            value={memberLink}
                                            className="flex-1 min-w-0 block w-full px-3 py-2 rounded-none rounded-l-md sm:text-sm border-gray-300 bg-gray-50 border text-gray-600"
                                        />
                                        <button
                                            type="button"
                                            onClick={() => navigator.clipboard.writeText(memberLink)}
                                            className="inline-flex items-center px-4 py-2 border border-l-0 border-gray-300 rounded-r-md bg-gray-100 text-sm font-medium text-gray-700 hover:bg-gray-200 transition-colors"
                                        >
                                            Copy
                                        </button>
                                    </div>
                                </div>
                                <div className="pt-4 border-t border-gray-100">
                                    <label className="block text-xs font-semibold text-green-600 uppercase">Viewer Join Link</label>
                                    <p className="text-xs text-gray-400 mb-2">Read-only access to maps and dashboard.</p>
                                    <div className="flex rounded-md shadow-sm">
                                        <input
                                            type="text"
                                            readOnly
                                            value={viewerLink}
                                            className="flex-1 min-w-0 block w-full px-3 py-2 rounded-none rounded-l-md sm:text-sm border-gray-300 bg-gray-50 border text-gray-600"
                                        />
                                        <button
                                            type="button"
                                            onClick={() => navigator.clipboard.writeText(viewerLink)}
                                            className="inline-flex items-center px-4 py-2 border border-l-0 border-gray-300 rounded-r-md bg-gray-100 text-sm font-medium text-gray-700 hover:bg-gray-200 transition-colors"
                                        >
                                            Copy
                                        </button>
                                    </div>
                                </div>
                            </div>
                        ) : (
                            <p className="text-sm text-red-600 bg-red-50 p-3 flex rounded">
                                <Shield className="mr-2 h-5 w-5" />
                                Could not load invite tokens.
                            </p>
                        )}
                    </div>
                </div>

                {/* Member Roster Array */}
                <div className="lg:col-span-2 space-y-6">
                    {isAdmin && pendingMembers.length > 0 && (
                        <div className="bg-yellow-50 rounded-xl shadow-sm border border-yellow-200 overflow-hidden">
                            <div className="px-6 py-4 border-b border-yellow-200 bg-yellow-100/50">
                                <h3 className="font-semibold text-yellow-900 flex items-center">
                                    <Shield className="w-5 h-5 mr-2" />
                                    Pending Approvals ({pendingMembers.length})
                                </h3>
                            </div>
                            <div className="overflow-auto">
                                <table className="min-w-full divide-y divide-yellow-200">
                                    <tbody className="divide-y divide-yellow-100">
                                        {pendingMembers.map((member) => (
                                            <tr key={member.id} className="hover:bg-yellow-100/30 transition-colors">
                                                <td className="px-6 py-4 whitespace-nowrap">
                                                    <p className="text-sm font-medium text-gray-900">{member.full_name || 'No Name Provided'}</p>
                                                    <p className="text-xs text-gray-500 mb-1">{member.user_email || member.user_phone}</p>
                                                    <p className="text-xs text-blue-600">Requested <span className="font-bold">{member.role}</span> access</p>
                                                </td>
                                                <td className="px-6 py-4 whitespace-nowrap text-right">
                                                    <button onClick={() => handleApproval(member.user_id, 'Approve')} className="inline-flex items-center text-xs font-medium text-green-700 bg-green-100 px-3 py-1.5 rounded hover:bg-green-200 mr-2 transition-colors">
                                                        <CheckCircle className="w-4 h-4 mr-1" /> Approve
                                                    </button>
                                                    <button onClick={() => handleApproval(member.user_id, 'Reject')} className="inline-flex items-center text-xs font-medium text-red-700 bg-red-100 px-3 py-1.5 rounded hover:bg-red-200 transition-colors">
                                                        <XCircle className="w-4 h-4 mr-1" /> Reject
                                                    </button>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    )}

                    <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
                        <div className="px-6 py-4 border-b border-gray-100 bg-gray-50">
                            <h3 className="font-semibold text-gray-900">Tenant Access List</h3>
                        </div>
                        <div className="overflow-auto">
                            <table className="min-w-full divide-y divide-gray-200">
                                <thead className="bg-white sticky top-0 shadow-sm z-10">
                                    <tr>
                                        <th scope="col" className="px-6 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Identity</th>
                                        <th scope="col" className="px-6 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Role Vector</th>
                                        <th scope="col" className="px-6 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Join Cadence</th>
                                    </tr>
                                </thead>
                                <tbody className="bg-white divide-y divide-gray-100">
                                    {activeMembers.map((member) => (
                                        <tr key={member.id} className="hover:bg-gray-50 transition-colors">
                                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900 font-medium flex items-center">
                                                <div className="h-8 w-8 rounded-full bg-accent/10 flex items-center justify-center mr-3 text-accent font-bold uppercase">
                                                    {(member.full_name || member.user_email || member.user_phone).substring(0, 2)}
                                                </div>
                                                <div className="flex flex-col">
                                                    <span className="font-medium text-gray-900">{member.full_name || 'No Name Provided'}</span>
                                                    <span className="text-xs text-gray-500 font-normal">{member.user_email || member.user_phone}</span>
                                                </div>
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap">
                                                {isAdmin && member.user_id !== user?.id ? (
                                                    <select
                                                        value={member.role}
                                                        onChange={(e) => handleRoleChange(member.user_id, e.target.value)}
                                                        className="text-xs border border-gray-300 rounded py-1 px-2 bg-white cursor-pointer focus:ring-accent focus:border-accent"
                                                    >
                                                        <option value="Admin">Admin</option>
                                                        <option value="Member">Member</option>
                                                        <option value="Viewer">Viewer</option>
                                                    </select>
                                                ) : (
                                                    <span className={`px-2.5 py-1 inline-flex text-xs leading-5 font-semibold rounded-full items-center ${member.role === 'Admin' ? 'text-indigo-700 bg-indigo-50 border border-indigo-100' : 'text-green-700 bg-green-50 border border-green-100'}`}>
                                                        {member.role === 'Admin' ? <ShieldCheck className="w-3 h-3 mr-1" /> : null}
                                                        {member.role}
                                                    </span>
                                                )}
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                                                {new Date(member.joined_at).toLocaleDateString()}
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
