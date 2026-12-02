import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { AlertCircle, ChevronDown, ChevronUp, Eye, EyeOff, ShieldCheck, X } from "lucide-react";
import { useAuth } from "../store/AuthContext";
import { toast } from "react-hot-toast";

const GOOGLE_IDENTITY_SCRIPT_SRC = "https://accounts.google.com/gsi/client";

const loadGoogleIdentityScript = () => {
    if (typeof window === "undefined") return Promise.reject(new Error("Browser required"));
    if (window.google?.accounts?.id) return Promise.resolve();

    const existing = document.querySelector(`script[src="${GOOGLE_IDENTITY_SCRIPT_SRC}"]`);
    if (existing) {
        return new Promise((resolve, reject) => {
            existing.addEventListener("load", () => resolve(), { once: true });
            existing.addEventListener("error", () => reject(new Error("Failed to load Google Sign-In script.")), { once: true });
        });
    }

    return new Promise((resolve, reject) => {
        const script = document.createElement("script");
        script.src = GOOGLE_IDENTITY_SCRIPT_SRC;
        script.async = true;
        script.defer = true;
        script.onload = () => resolve();
        script.onerror = () => reject(new Error("Failed to load Google Sign-In script."));
        document.head.appendChild(script);
    });
};

const AdminLoginPage = () => {
    const [username, setUsername] = useState("");
    const [password, setPassword] = useState("");
    const [loading, setLoading] = useState(false);
    const [googleLoading, setGoogleLoading] = useState(false);
    const [error, setError] = useState("");
    const [showPassword, setShowPassword] = useState(false);
    const [showResetPopup, setShowResetPopup] = useState(false);
    const [resetEmail, setResetEmail] = useState("");
    const [resetLoading, setResetLoading] = useState(false);
    const [resetError, setResetError] = useState("");
    const [resetSuccess, setResetSuccess] = useState("");
    const [showLegacyForm, setShowLegacyForm] = useState(false);
    const [googleReady, setGoogleReady] = useState(false);
    const [authConfig, setAuthConfig] = useState({
        googleEnabled: Boolean(import.meta.env.VITE_GOOGLE_CLIENT_ID),
        googleClientId: import.meta.env.VITE_GOOGLE_CLIENT_ID || "",
        legacyLoginEnabled: import.meta.env.VITE_ENABLE_LEGACY_ADMIN_LOGIN !== "false",
    });

    const googleButtonRef = useRef(null);
    const emailRegex = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*$/;

    const { adminLogin, adminGoogleLogin, getAdminAuthConfig, forgotPassword } = useAuth();
    const navigate = useNavigate();
    const location = useLocation();

    useEffect(() => {
        const params = new URLSearchParams(location.search);
        if (params.get("reason") === "expired") {
            setError("Your admin session expired. Please sign in again.");
        }
    }, [location.search]);

    useEffect(() => {
        let cancelled = false;

        const fetchConfig = async () => {
            try {
                const serverConfig = await getAdminAuthConfig();
                if (cancelled) return;
                const envClientId = (import.meta.env.VITE_GOOGLE_CLIENT_ID || "").trim();
                const resolvedClientId = (envClientId || serverConfig?.googleClientId || "").trim();
                const envLegacyAllowed = import.meta.env.VITE_ENABLE_LEGACY_ADMIN_LOGIN !== "false";

                setAuthConfig({
                    googleEnabled: Boolean(resolvedClientId) && (serverConfig?.googleEnabled ?? true),
                    googleClientId: resolvedClientId,
                    legacyLoginEnabled: envLegacyAllowed && (serverConfig?.legacyLoginEnabled ?? true),
                });
            } catch {
                // Keep env fallback if auth-config is unreachable
            }
        };

        fetchConfig();
        return () => {
            cancelled = true;
        };
    }, [getAdminAuthConfig]);

    useEffect(() => {
        if (!authConfig.googleEnabled || !authConfig.googleClientId) {
            setGoogleReady(false);
            return;
        }

        let cancelled = false;

        const initGoogleButton = async () => {
            try {
                await loadGoogleIdentityScript();
                if (cancelled || !window.google?.accounts?.id || !googleButtonRef.current) return;

                window.google.accounts.id.initialize({
                    client_id: authConfig.googleClientId,
                    callback: async (googleResponse) => {
                        if (!googleResponse?.credential) {
                            setError("Google did not return an ID token. Please try again.");
                            return;
                        }
                        setError("");
                        setGoogleLoading(true);
                        try {
                            const result = await adminGoogleLogin(googleResponse.credential);
                            if (result?.success) {
                                toast.success("Signed in with Google!");
                                navigate("/acp", { replace: true });
                            } else {
                                setError(result?.message || "Google admin sign-in failed.");
                            }
                        } catch (err) {
                            const msg = err?.message || "Google admin sign-in failed.";
                            setError(msg);
                            toast.error(msg);
                        } finally {
                            setGoogleLoading(false);
                        }
                    },
                });

                googleButtonRef.current.innerHTML = "";
                window.google.accounts.id.renderButton(googleButtonRef.current, {
                    theme: "filled_blue",
                    size: "large",
                    width: 340,
                    text: "signin_with",
                    shape: "rectangular",
                });
                setGoogleReady(true);
            } catch (err) {
                if (!cancelled) {
                    setGoogleReady(false);
                    setError(err?.message || "Could not initialize Google Sign-In.");
                }
            }
        };

        initGoogleButton();
        return () => {
            cancelled = true;
        };
    }, [authConfig.googleEnabled, authConfig.googleClientId, adminGoogleLogin, navigate]);

    const handleAdminLogin = async (e) => {
        e.preventDefault();
        setError("");

        if (!username || !password) {
            setError("Please fill in all fields");
            return;
        }

        try {
            setLoading(true);
            const loginData = {
                username: username.trim(),
                password,
            };

            const response = await adminLogin(loginData);
            if (response && response.success) {
                toast.success("Admin login successful!");
                navigate("/acp", { replace: true });
            } else {
                setError(response?.message || "Admin login failed");
            }
        } catch (err) {
            const msg = err?.data?.message || err?.message || "Invalid admin credentials";
            if (err?.status === 400 || err?.status === 401 || msg.toLowerCase().includes("credentials")) {
                toast.error(msg);
            }
            setError(msg);
        } finally {
            setLoading(false);
        }
    };

    const handleResetPassword = async (e) => {
        e.preventDefault();
        setResetError("");
        setResetSuccess("");

        if (!resetEmail || !emailRegex.test(resetEmail.trim())) {
            setResetError("Please enter a valid email address");
            return;
        }

        try {
            setResetLoading(true);
            const response = await forgotPassword(resetEmail.trim().toLowerCase());
            if (response && response.message) {
                setResetSuccess(response.message);
                toast.success("Password reset email sent!");
                setTimeout(() => {
                    setShowResetPopup(false);
                    setResetEmail("");
                }, 3000);
            } else {
                setResetError("Unexpected response from server");
            }
        } catch (err) {
            setResetError(err?.message || "Failed to send reset request");
        } finally {
            setResetLoading(false);
        }
    };

    return (
        <div className="min-h-screen w-full bg-no-repeat loginad-bg pb-12">
            <header className="max-w-6xl mx-auto flex items-center justify-between p-4">
                <div className="flex items-center gap-4 ml-2">
                    <Link to="/">
                        <img src="/alc_logo.png" alt="logo" className="w-24" />
                    </Link>
                    <div className="text-white" style={{ fontFamily: "Consolas, serif" }}>
                        <div className="text-xl font-bold leading-tight">ART</div>
                        <div className="text-xl font-bold leading-tight">LAW</div>
                        <div className="text-xl font-bold leading-tight">COMMUNION</div>
                    </div>
                </div>
            </header>

            <div className="flex justify-center items-center mt-10 mx-3">
                <div className="w-full max-w-md p-8 space-y-6 bg-black/70 backdrop-blur-md rounded-xl shadow-xl border border-white/10">
                    <div className="text-center space-y-2">
                        <div className="mx-auto w-12 h-12 rounded-full bg-blue-500/20 border border-blue-400/30 flex items-center justify-center text-blue-400">
                            <ShieldCheck size={24} />
                        </div>
                        <h1 className="text-white text-2xl font-bold">Admin Login</h1>
                        <p className="text-gray-400 text-sm">
                            Sign in with an authorized Art Law Communion Google account
                        </p>
                    </div>

                    {/* Google Sign-In Section */}
                    <div className="space-y-3">
                        {authConfig.googleEnabled && authConfig.googleClientId ? (
                            <div className="flex flex-col items-center gap-3">
                                <div ref={googleButtonRef} className="min-h-[44px] flex items-center justify-center" />
                                {!googleReady && (
                                    <p className="text-xs text-gray-400">Loading Google Sign-In...</p>
                                )}
                                {googleLoading && (
                                    <p className="text-xs text-blue-300">Verifying Google account on server...</p>
                                )}
                            </div>
                        ) : (
                            <div className="flex items-start gap-2 rounded-md border border-amber-500/40 bg-amber-900/20 p-3 text-xs text-amber-200">
                                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                                <span>
                                    Google Sign-In is not configured yet. Set <code>VITE_GOOGLE_CLIENT_ID</code> (frontend) and <code>GOOGLE_OAUTH_CLIENT_ID</code> / <code>ADMIN_ALLOWED_EMAILS</code> (backend).
                                </span>
                            </div>
                        )}
                    </div>

                    {error && (
                        <div className="text-red-300 text-sm text-center bg-red-900/30 p-3 rounded-md border border-red-700/60">
                            {error}
                        </div>
                    )}

                    {/* Legacy Login (Behind Feature Flag for Rollback Safety) */}
                    {authConfig.legacyLoginEnabled && (
                        <div className="border-t border-white/10 pt-4">
                            <button
                                type="button"
                                onClick={() => setShowLegacyForm((prev) => !prev)}
                                className="w-full flex items-center justify-between text-xs text-gray-400 hover:text-gray-200 py-1"
                            >
                                <span>Legacy Username / Password Login (Rollback)</span>
                                {showLegacyForm ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                            </button>

                            {showLegacyForm && (
                                <form className="space-y-4 mt-4" onSubmit={handleAdminLogin}>
                                    <div>
                                        <label htmlFor="username" className="text-sm font-medium text-gray-300 block">
                                            Admin Username
                                        </label>
                                        <input
                                            type="text"
                                            className="w-full px-3 py-2 mt-1 border border-gray-700 rounded-md bg-transparent text-white focus:outline-none focus:ring"
                                            placeholder="admin@example.com"
                                            id="username"
                                            value={username}
                                            onChange={(e) => setUsername(e.target.value)}
                                            required
                                            disabled={loading}
                                        />
                                    </div>

                                    <div>
                                        <label htmlFor="password" className="text-sm font-medium text-gray-300 block">
                                            Password
                                        </label>
                                        <div className="relative">
                                            <input
                                                type={showPassword ? "text" : "password"}
                                                className="w-full px-3 py-2 mt-1 border border-gray-700 rounded-md bg-transparent text-white focus:outline-none focus:ring pr-10"
                                                placeholder="••••••••"
                                                id="password"
                                                value={password}
                                                onChange={(e) => setPassword(e.target.value)}
                                                required
                                                disabled={loading}
                                                minLength="7"
                                            />
                                            <button
                                                type="button"
                                                className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-300"
                                                onClick={() => setShowPassword(!showPassword)}
                                                disabled={loading}
                                            >
                                                {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                                            </button>
                                        </div>
                                    </div>

                                    <button
                                        type="submit"
                                        className="w-full py-2 bg-blue-600 text-white font-semibold rounded-md hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
                                        disabled={loading}
                                    >
                                        {loading ? "Loading..." : "Sign in with Legacy Credentials"}
                                    </button>

                                    <div className="text-center text-xs text-gray-400">
                                        Forgot Password?{" "}
                                        <button
                                            type="button"
                                            onClick={() => setShowResetPopup(true)}
                                            className="text-blue-400 hover:underline"
                                        >
                                            Reset Password
                                        </button>
                                    </div>
                                </form>
                            )}
                        </div>
                    )}

                    <div className="text-center text-gray-400 pt-2">
                        <Link to="/login" className="text-blue-400 hover:underline text-sm block">
                            ← Back to User Login
                        </Link>
                    </div>
                </div>
            </div>

            {/* Password Reset Popup (Legacy) */}
            {showResetPopup && (
                <div className="fixed inset-0 flex items-center justify-center z-50 bg-black/70">
                    <div className="bg-gray-900 rounded-lg shadow-xl p-6 w-full max-w-md relative border border-gray-700">
                        <button
                            onClick={() => {
                                setShowResetPopup(false);
                                setResetEmail("");
                                setResetError("");
                                setResetSuccess("");
                            }}
                            className="absolute top-4 right-4 text-gray-400 hover:text-white"
                        >
                            <X size={24} />
                        </button>

                        <h2 className="text-2xl font-bold text-white mb-4">Admin Password Reset</h2>

                        {resetSuccess ? (
                            <div className="text-green-400 text-center p-4 bg-green-900/20 rounded-md border border-green-700">
                                {resetSuccess}
                            </div>
                        ) : (
                            <>
                                <p className="text-gray-300 mb-4">
                                    Enter your admin email address and we&apos;ll send you a link to reset your password.
                                </p>

                                <form onSubmit={handleResetPassword} className="space-y-4">
                                    <div>
                                        <label htmlFor="reset-email" className="block text-sm font-medium text-gray-300 mb-1">
                                            Admin Email Address
                                        </label>
                                        <input
                                            type="email"
                                            id="reset-email"
                                            className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-md text-white focus:outline-none focus:ring focus:border-blue-500"
                                            placeholder="admin@example.com"
                                            value={resetEmail}
                                            onChange={(e) => setResetEmail(e.target.value)}
                                            required
                                        />
                                    </div>

                                    {resetError && (
                                        <div className="text-red-400 text-sm text-center bg-red-900/20 p-3 rounded-md border border-red-700">
                                            {resetError}
                                        </div>
                                    )}

                                    <button
                                        type="submit"
                                        className="w-full py-2 bg-blue-600 text-white font-semibold rounded-md hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
                                        disabled={resetLoading}
                                    >
                                        {resetLoading ? "Sending..." : "Send Reset Link"}
                                    </button>
                                </form>
                            </>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
};

export default AdminLoginPage;
