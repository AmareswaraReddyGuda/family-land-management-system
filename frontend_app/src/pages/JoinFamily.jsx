import React, { useEffect, useState, useContext } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import api from '../utils/api';
import { AuthContext } from '../contexts/AuthContext';
import { ShieldAlert, CheckCircle, Loader } from 'lucide-react';

export default function JoinFamily() {
    const [searchParams] = useSearchParams();
    const navigate = useNavigate();
    const authContext = useContext(AuthContext);

    const [status, setStatus] = useState('processing');
    const [errorMsg, setErrorMsg] = useState('');
    const [targetFamilyName, setTargetFamilyName] = useState('');

    const [hasAttemptedJoin, setHasAttemptedJoin] = useState(false);

    useEffect(() => {
        const token = searchParams.get('token');
        if (!token) {
            setStatus('error');
            setErrorMsg("No invite token provided in the URL.");
            return;
        }

        // If the user isn't logged in, stash the token and redirect to login
        if (!authContext.user) {
            localStorage.setItem('pending_invite_token', token);
            navigate('/login');
            return;
        }

        // Prevent infinite loop if React strict mode double-invokes or component remounts
        if (hasAttemptedJoin) return;

        const joinWorkspace = async () => {
            setHasAttemptedJoin(true);
            try {
                const res = await api.post(`/families/join/${token}`);

                // If it's a 200 OK meaning "already a member", treat it as a success redirect directly
                if (res.data?.msg === "You are already a member of this family." || !res.data?.family_id) {
                    setStatus('success_member');
                    setTimeout(() => navigate('/'), 2000);
                    return;
                }

                // If they are put in Pending queue
                if (res.data?.msg?.includes("Awaiting Admin Approval")) {
                    setTargetFamilyName(res.data.family_name || 'the requested');
                    setStatus('success_pending');
                    return;
                }

                const familyId = res.data.family_id;
                authContext.switchFamily({ id: familyId, name: "New Family" }, false);

                setStatus('success_member');
                setTimeout(() => navigate('/'), 2000);
            } catch (err) {
                setStatus('error');
                setErrorMsg(err.response?.data?.detail || "Failed to join workspace. The link may be invalid or expired.");
            }
        };

        joinWorkspace();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [authContext.user, hasAttemptedJoin, navigate, searchParams]);

    return (
        <div className="min-h-screen bg-gray-50 flex flex-col justify-center py-12 sm:px-6 lg:px-8">
            <div className="sm:mx-auto sm:w-full sm:max-w-md">
                <div className="bg-white py-8 px-4 shadow sm:rounded-lg sm:px-10 text-center">
                    {status === 'processing' && (
                        <div className="animate-pulse space-y-4">
                            <Loader className="mx-auto h-12 w-12 text-accent animate-spin" />
                            <h2 className="text-xl font-bold text-gray-900">Joining Workspace...</h2>
                            <p className="text-gray-500 text-sm">Validating secure cryptographic token.</p>
                        </div>
                    )}

                    {status === 'success_member' && (
                        <div className="space-y-4">
                            <CheckCircle className="mx-auto h-12 w-12 text-success" />
                            <h2 className="text-xl font-bold text-gray-900">Access Granted!</h2>
                            <p className="text-gray-500 text-sm">You have been successfully added to the family workspace. Redirecting to dashboard...</p>
                        </div>
                    )}

                    {status === 'success_pending' && (
                        <div className="space-y-4">
                            <ShieldAlert className="mx-auto h-12 w-12 text-yellow-500" />
                            <h2 className="text-xl font-bold text-gray-900">Pending Approval</h2>
                            <p className="text-gray-500 text-sm">Request to join <span className="font-bold text-gray-800">"{targetFamilyName}"</span> sent. Waiting for admin approval. Contact an admin for faster approval.</p>
                        </div>
                    )}

                    {status === 'error' && (
                        <div className="space-y-4">
                            <ShieldAlert className="mx-auto h-12 w-12 text-red-500" />
                            <h2 className="text-xl font-bold text-gray-900">Access Denied</h2>
                            <p className="text-red-500 text-sm">{errorMsg}</p>
                            <button
                                onClick={() => navigate('/')}
                                className="mt-4 w-full flex justify-center py-2 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-accent hover:bg-blue-600 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-accent"
                            >
                                Return to Dashboard
                            </button>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
