import React, { useState, useContext } from 'react';
import { useNavigate } from 'react-router-dom';
import { GoogleOAuthProvider, GoogleLogin } from '@react-oauth/google';
import api from '../utils/api';
import { AuthContext } from '../contexts/AuthContext';
import { Shield, KeyRound, Phone, Mail, ArrowRight } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import toast from 'react-hot-toast';

export default function LoginPage() {
    const [loginMethod, setLoginMethod] = useState("phone"); // 'phone', 'email'
    const [identifier, setIdentifier] = useState("");
    const [otp, setOtp] = useState("");
    const [step, setStep] = useState(1);
    const [loading, setLoading] = useState(false);

    // Name Check Flow
    const [userExists, setUserExists] = useState(null);
    const [fullName, setFullName] = useState("");

    const { login } = useContext(AuthContext);
    const navigate = useNavigate();

    const handleSendOTP = async (e) => {
        e.preventDefault();
        if (!identifier.trim()) {
            toast.error(`Please enter your ${loginMethod}`);
            return;
        }

        setLoading(true);
        try {
            // Check if user exists before sending OTP
            const checkRes = await api.post('/auth/pre-check', { identifier });
            const exists = checkRes.data.exists;
            setUserExists(exists);

            if (exists) {
                setFullName(checkRes.data.name || "");
            } else if (!exists && !fullName.trim()) {
                toast.error("Account not found. Please provide your Full Name to register.");
                setLoading(false);
                return;
            }

            // Validated. Send OTP.
            let res;
            if (loginMethod === "phone") {
                res = await api.post('/auth/login-phone', { phone: identifier });
            } else {
                res = await api.post('/auth/login-email', { email: identifier });
            }
            console.log("[DEV] Simulated OTP:", res.data?.simulated_otp);
            toast.success(res.data?.msg || "OTP Sent!");
            setStep(2);
        } catch (err) {
            toast.error(err.response?.data?.detail || "Failed to send OTP.");
        } finally {
            setLoading(false);
        }
    };

    const handleVerify = async (e) => {
        e.preventDefault();
        if (!otp.trim()) {
            toast.error("Please enter the 6-digit OTP.");
            return;
        }
        setLoading(true);
        try {
            const res = await api.post('/auth/verify-otp', { identifier, otp, full_name: fullName });
            const token = res.data.access_token;
            const userRes = await api.get('/auth/me', { headers: { Authorization: `Bearer ${token}` } });
            login(token, userRes.data);

            toast.success("Authentication successful!");
            checkPendingInvite();
        } catch (err) {
            toast.error(err.response?.data?.detail || "Invalid or Expired OTP");
        } finally {
            setLoading(false);
        }
    };

    const handleGoogleSuccess = async (credentialResponse) => {
        setLoading(true);
        const toastId = toast.loading("Authenticating with Google...");
        try {
            const res = await api.post('/auth/google-login', { credential: credentialResponse.credential });
            const token = res.data.access_token;
            const userRes = await api.get('/auth/me', { headers: { Authorization: `Bearer ${token}` } });
            login(token, userRes.data);

            toast.success("Welcome back!", { id: toastId });
            checkPendingInvite();
        } catch (err) {
            toast.error(err.response?.data?.detail || "Google Login Failed", { id: toastId });
        } finally {
            setLoading(false);
        }
    };

    const checkPendingInvite = () => {
        const pendingToken = localStorage.getItem('pending_invite_token');
        if (pendingToken) {
            localStorage.removeItem('pending_invite_token');
            navigate(`/join?token=${pendingToken}`);
        } else {
            navigate('/');
        }
    };

    return (
        <GoogleOAuthProvider clientId="606083480376-lmggba2k8q9qn84n1vdemsouhsh43tcr.apps.googleusercontent.com">
            <div className="min-h-screen flex flex-col justify-center py-12 sm:px-6 lg:px-8 relative overflow-hidden bg-slate-900">

                {/* Animated Background Orbs */}
                <div className="absolute top-0 left-0 w-[500px] h-[500px] bg-indigo-600 rounded-full mix-blend-screen filter blur-[120px] opacity-30 animate-pulse"></div>
                <div className="absolute bottom-0 right-0 w-[500px] h-[500px] bg-purple-600 rounded-full mix-blend-screen filter blur-[120px] opacity-30 animate-pulse" style={{ animationDelay: '2s' }}></div>
                <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] bg-blue-900 rounded-full mix-blend-screen filter blur-[150px] opacity-20"></div>

                <motion.div
                    initial={{ opacity: 0, y: -20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.6, ease: "easeOut" }}
                    className="sm:mx-auto sm:w-full sm:max-w-md relative z-10"
                >
                    <div className="flex justify-center text-indigo-400 drop-shadow-[0_0_15px_rgba(99,102,241,0.5)]">
                        <Shield size={64} strokeWidth={1.5} />
                    </div>
                    <h2 className="mt-6 text-center text-4xl font-extrabold text-white tracking-tight">
                        GeoTenant
                    </h2>
                    <p className="mt-2 text-center text-sm text-indigo-300 font-medium tracking-wide">
                        Secure Land & Family Multi-Tenancy
                    </p>
                </motion.div>

                <motion.div
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ duration: 0.5, delay: 0.2 }}
                    className="mt-8 sm:mx-auto sm:w-full sm:max-w-md relative z-10"
                >
                    <div className="bg-white/10 backdrop-blur-2xl py-8 px-4 shadow-[0_8px_32px_0_rgba(0,0,0,0.36)] sm:rounded-3xl sm:px-10 border border-white/10 relative overflow-hidden">

                        {/* Shimmer effect inside card */}
                        <div className="absolute top-0 left-[-100%] w-[200%] h-full bg-gradient-to-r from-transparent via-white/5 to-transparent skew-x-[-45deg] animate-[shimmer_3s_infinite]" />

                        <AnimatePresence mode="wait">
                            {step === 1 ? (
                                <motion.div
                                    key="step1"
                                    initial={{ opacity: 0, x: -20 }}
                                    animate={{ opacity: 1, x: 0 }}
                                    exit={{ opacity: 0, x: 20 }}
                                    className="space-y-6 relative z-10"
                                >
                                    <div className="flex justify-center space-x-2 bg-slate-900/50 p-1 rounded-xl backdrop-blur-sm border border-white/5">
                                        <button
                                            type="button"
                                            onClick={() => { setLoginMethod("phone"); setIdentifier(""); setUserExists(null); }}
                                            className={`flex-1 flex justify-center items-center py-2 rounded-lg text-sm font-medium transition-all duration-300 ${loginMethod === 'phone' ? 'bg-indigo-500 text-white shadow-lg' : 'text-slate-400 hover:text-white hover:bg-white/5'}`}
                                        >
                                            <Phone size={16} className="mr-2" /> Phone
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => { setLoginMethod("email"); setIdentifier(""); setUserExists(null); }}
                                            className={`flex-1 flex justify-center items-center py-2 rounded-lg text-sm font-medium transition-all duration-300 ${loginMethod === 'email' ? 'bg-indigo-500 text-white shadow-lg' : 'text-slate-400 hover:text-white hover:bg-white/5'}`}
                                        >
                                            <Mail size={16} className="mr-2" /> Email
                                        </button>
                                    </div>

                                    <form className="space-y-6" onSubmit={handleSendOTP}>
                                        <div>
                                            <label className="block text-sm font-medium text-slate-300 mb-1 ml-1">
                                                {loginMethod === 'phone' ? 'Mobile Number' : 'Email Address'}
                                            </label>
                                            <div className="relative group">
                                                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none transition-colors group-focus-within:text-indigo-400 text-slate-500">
                                                    {loginMethod === 'phone' ? <Phone size={18} /> : <Mail size={18} />}
                                                </div>
                                                <input
                                                    type={loginMethod === 'phone' ? 'tel' : 'email'}
                                                    required
                                                    className="block w-full pl-12 sm:text-sm bg-slate-900/50 border border-white/10 rounded-xl py-3.5 text-white placeholder-slate-500 focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all"
                                                    placeholder={loginMethod === 'phone' ? '+1 (555) 000-0000' : 'you@example.com'}
                                                    value={identifier}
                                                    onChange={(e) => setIdentifier(e.target.value)}
                                                />
                                            </div>
                                        </div>

                                        <AnimatePresence>
                                            {(userExists === false || userExists === null) && (
                                                <motion.div
                                                    initial={{ opacity: 0, height: 0 }}
                                                    animate={{ opacity: 1, height: 'auto' }}
                                                    exit={{ opacity: 0, height: 0 }}
                                                    className="overflow-hidden"
                                                >
                                                    <label className="block text-sm font-medium text-slate-300 mb-1 ml-1 mt-2">
                                                        Full Name <span className="text-indigo-400 text-xs">(Required for new users)</span>
                                                    </label>
                                                    <div className="relative group">
                                                        <input
                                                            type="text"
                                                            className={`block w-full sm:text-sm bg-slate-900/50 border border-white/10 rounded-xl py-3.5 px-4 text-white placeholder-slate-500 focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all ${userExists === false ? 'ring-1 ring-amber-500/50 border-amber-500/50' : ''}`}
                                                            placeholder="John Doe"
                                                            value={fullName}
                                                            onChange={(e) => setFullName(e.target.value)}
                                                        />
                                                    </div>
                                                </motion.div>
                                            )}
                                        </AnimatePresence>

                                        <button
                                            type="submit"
                                            disabled={loading}
                                            className="relative w-full flex justify-center py-3.5 border border-transparent rounded-xl shadow-[0_0_20px_rgba(99,102,241,0.3)] text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-500 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-slate-900 focus:ring-indigo-500 disabled:opacity-50 transition-all overflow-hidden group"
                                        >
                                            <span className="relative z-10 flex items-center">
                                                {loading ? 'Requesting...' : 'Continue'}
                                                {!loading && <ArrowRight size={16} className="ml-2 group-hover:translate-x-1 transition-transform" />}
                                            </span>
                                        </button>
                                    </form>

                                    <div className="mt-8">
                                        <div className="relative">
                                            <div className="absolute inset-0 flex items-center">
                                                <div className="w-full border-t border-white/10" />
                                            </div>
                                            <div className="relative flex justify-center text-sm">
                                                <span className="px-4 bg-slate-900/80 backdrop-blur-sm rounded-full text-slate-400 border border-white/5">Or continue with</span>
                                            </div>
                                        </div>

                                        <div className="mt-6 flex flex-col items-center">
                                            <div className="hover:scale-105 transition-transform duration-300 ease-out shadow-xl rounded-md">
                                                <GoogleLogin
                                                    onSuccess={handleGoogleSuccess}
                                                    onError={() => toast.error("Google Login popup was closed or failed.")}
                                                    disabled={loading}
                                                    theme="filled_black"
                                                    shape="pill"
                                                    text="continue_with"
                                                />
                                            </div>
                                        </div>
                                    </div>
                                </motion.div>
                            ) : (
                                <motion.div
                                    key="step2"
                                    initial={{ opacity: 0, x: 20 }}
                                    animate={{ opacity: 1, x: 0 }}
                                    exit={{ opacity: 0, x: -20 }}
                                    className="space-y-6 relative z-10"
                                >
                                    <div className="text-center mb-6">
                                        <div className="inline-flex justify-center items-center w-16 h-16 rounded-full bg-indigo-500/20 text-indigo-400 mb-4 ring-1 ring-indigo-500/50">
                                            <KeyRound size={28} />
                                        </div>
                                        <h3 className="text-xl font-bold text-white">Verification Code</h3>
                                        <p className="text-sm text-slate-400 mt-2">
                                            We sent a secure 6-digit code to <br /> <span className="text-white font-medium">{identifier}</span>
                                        </p>
                                    </div>

                                    <form className="space-y-6" onSubmit={handleVerify}>
                                        <div>
                                            <div className="relative group">
                                                <input
                                                    type="text"
                                                    required
                                                    maxLength={6}
                                                    className="block w-full text-center text-2xl tracking-[0.5em] font-mono bg-slate-900/50 border border-white/10 rounded-xl py-4 text-white placeholder-slate-600 focus:ring-2 focus:ring-green-400 focus:border-transparent transition-all"
                                                    placeholder="------"
                                                    value={otp}
                                                    onChange={(e) => setOtp(e.target.value.replace(/[^0-9]/g, ''))}
                                                />
                                            </div>
                                        </div>

                                        <button
                                            type="submit"
                                            disabled={loading || otp.length < 6}
                                            className="w-full flex justify-center py-3.5 border border-transparent rounded-xl shadow-[0_0_20px_rgba(7ade80,0.2)] text-sm font-semibold text-slate-900 bg-green-400 hover:bg-green-300 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-slate-900 focus:ring-green-500 disabled:opacity-50 transition-all font-bold"
                                        >
                                            {loading ? 'Verifying...' : 'Authenticate'}
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setStep(1)}
                                            className="w-full flex justify-center py-2 text-sm font-medium text-slate-400 hover:text-white transition-colors"
                                        >
                                            &larr; Use a different {loginMethod}
                                        </button>
                                    </form>
                                </motion.div>
                            )}
                        </AnimatePresence>
                    </div>
                </motion.div>
            </div>
        </GoogleOAuthProvider>
    );
}
