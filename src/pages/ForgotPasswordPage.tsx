import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, MailCheck } from 'lucide-react';
import { Navbar } from '../components/Navbar';
import { requestPasswordReset } from '../lib/firebase';

export const ForgotPasswordPage: React.FC = () => {
  const [email, setEmail] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setLoading(true);
    try {
      await requestPasswordReset(email.trim());
    } catch {
      // Intentionally do not reveal whether an email address exists
    } finally {
      setLoading(false);
      setSubmitted(true);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF7F0] flex flex-col">
      <Navbar />
      <main className="flex-1 flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-md bg-white border border-[#1E2421]/10 rounded-2xl p-8">
          <Link
            to="/login"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5A6560] hover:text-[#1B5E3F] mb-6"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Login
          </Link>

          {submitted ? (
            <div className="space-y-4">
              <div className="w-11 h-11 rounded-xl bg-[#1B5E3F]/10 text-[#1B5E3F] flex items-center justify-center">
                <MailCheck className="w-5 h-5" />
              </div>
              <h1 className="text-xl font-bold text-[#1E2421]">Check your email</h1>
              <p className="text-sm text-[#5A6560] leading-relaxed">
                If an account exists for <span className="font-medium text-[#1E2421]">{email}</span>, a secure single-use password reset link has been sent. Please follow the link before it expires.
              </p>
              <Link
                to="/login"
                className="inline-block mt-2 px-5 py-2.5 rounded-lg bg-[#1B5E3F] text-white text-sm font-medium hover:bg-[#13452E]"
              >
                Return to Login
              </Link>
            </div>
          ) : (
            <>
              <h1 className="text-2xl font-bold text-[#1E2421] tracking-tight">Reset your password</h1>
              <p className="text-sm text-[#5A6560] mt-1.5 mb-6">
                Enter your registered email address and we will send a secure single-use reset link.
              </p>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label htmlFor="reset-email" className="block text-xs font-medium text-[#1E2421] mb-1.5">
                    Registered Email Address
                  </label>
                  <input
                    id="reset-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@organization.org"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#1E2421]/15 text-sm focus:outline-none focus:border-[#1B5E3F]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full px-4 py-3 rounded-lg bg-[#1B5E3F] text-white text-sm font-medium hover:bg-[#13452E] transition-colors cursor-pointer disabled:opacity-60"
                >
                  {loading ? 'Sending Reset Link...' : 'Send Reset Link'}
                </button>
              </form>
            </>
          )}
        </div>
      </main>
    </div>
  );
};
