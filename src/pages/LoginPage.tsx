import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, ArrowRight, ShieldCheck } from 'lucide-react';
import { Navbar } from '../components/Navbar';
import {
  formatAuthError,
  signInWithEmail,
  signInWithGooglePopup,
} from '../lib/firebase';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export const LoginPage: React.FC = () => {
  const navigate = useNavigate();
  const { refreshProfile } = useAuth();
  const { showToast } = useToast();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (!email.trim() || !password) {
      setErrorMsg('Please enter both your email address and password.');
      return;
    }
    setLoading(true);
    try {
      await signInWithEmail(email.trim(), password, rememberMe);
      await refreshProfile();
      showToast('success', 'Signed in to FoodBridge');
      navigate('/dashboard');
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setErrorMsg('');
    setGoogleLoading(true);
    try {
      await signInWithGooglePopup();
      await refreshProfile();
      showToast('success', 'Google authentication successful');
      navigate('/dashboard');
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setGoogleLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF7F0] flex flex-col">
      <Navbar />
      <main className="flex-1 flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-md bg-white border border-[#1E2421]/10 rounded-2xl p-8">
          <div className="mb-7">
            <p className="text-xs font-medium text-[#1B5E3F] mb-1.5">FoodBridge Account Access</p>
            <h1 className="text-2xl font-bold text-[#1E2421] tracking-tight">Sign in to your dashboard</h1>
            <p className="text-sm text-[#5A6560] mt-1.5">
              Access your donor, NGO, volunteer, or administrator workspace.
            </p>
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="mb-5 p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800 leading-relaxed"
            >
              {errorMsg}
            </div>
          )}

          {/* Continue with Google (Real Firebase Google OAuth Popup) */}
          <button
            type="button"
            onClick={handleGoogleSignIn}
            disabled={googleLoading || loading}
            className="w-full flex items-center justify-center gap-3 px-4 py-3 rounded-lg border border-[#1E2421]/15 bg-white hover:bg-[#FAF7F0] text-sm font-medium text-[#1E2421] transition-colors cursor-pointer disabled:opacity-60"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M23.745 12.27c0-.79-.07-1.54-.19-2.27h-11.3v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
              />
              <path
                fill="#34A853"
                d="M12.255 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96h-3.98v3.09C3.515 21.3 7.565 24 12.255 24z"
              />
              <path
                fill="#FBBC05"
                d="M5.525 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62h-3.98a11.86 11.86 0 000 10.76l3.98-3.09z"
              />
              <path
                fill="#EA4335"
                d="M12.255 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C18.205 1.19 15.495 0 12.255 0c-4.69 0-8.74 2.7-10.71 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
              />
            </svg>
            <span>{googleLoading ? 'Connecting to Google...' : 'Continue with Google'}</span>
          </button>

          <div className="my-6 flex items-center gap-3 text-xs text-[#5A6560]">
            <div className="flex-1 h-px bg-[#1E2421]/10" />
            <span>OR</span>
            <div className="flex-1 h-px bg-[#1E2421]/10" />
          </div>

          <form onSubmit={handleEmailLogin} className="space-y-4">
            <div>
              <label htmlFor="login-email" className="block text-xs font-medium text-[#1E2421] mb-1.5">
                Email Address
              </label>
              <input
                id="login-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@organization.org"
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#1E2421]/15 bg-white text-sm text-[#1E2421] focus:outline-none focus:border-[#1B5E3F]"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="login-password" className="block text-xs font-medium text-[#1E2421]">
                  Password
                </label>
                <Link
                  to="/forgot-password"
                  className="text-xs font-medium text-[#1B5E3F] hover:underline"
                >
                  Forgot Password?
                </Link>
              </div>
              <div className="relative">
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full px-3.5 py-2.5 pr-10 rounded-lg border border-[#1E2421]/15 bg-white text-sm text-[#1E2421] focus:outline-none focus:border-[#1B5E3F]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#5A6560] hover:text-[#1E2421]"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <label className="flex items-center gap-2 text-xs text-[#5A6560] cursor-pointer">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="rounded border-[#1E2421]/25 text-[#1B5E3F] focus:ring-[#1B5E3F]"
              />
              Remember me on this device
            </label>

            <button
              type="submit"
              disabled={loading || googleLoading}
              className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-lg bg-[#1B5E3F] text-white text-sm font-medium hover:bg-[#13452E] transition-colors cursor-pointer disabled:opacity-60"
            >
              <span>{loading ? 'Signing in...' : 'Login'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-[#1E2421]/10 flex items-center justify-between text-xs text-[#5A6560]">
            <span>Don’t have an account?</span>
            <Link to="/signup" className="font-semibold text-[#1B5E3F] hover:underline">
              Create Account
            </Link>
          </div>

          <div className="mt-4 flex items-start gap-2 text-[11px] text-[#5A6560]">
            <ShieldCheck className="w-4 h-4 text-[#1B5E3F] shrink-0 mt-0.5" />
            <span>
              Protected by verified Firebase Authentication, role-based access control, and isolated PII storage.
            </span>
          </div>
        </div>
      </main>
    </div>
  );
};
