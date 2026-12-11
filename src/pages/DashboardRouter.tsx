import React, { useState } from 'react';
import { Navigate } from 'react-router-dom';
import { MailCheck, RefreshCw, ShieldAlert } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { resendVerificationEmail, formatAuthError } from '../lib/firebase';
import { AccountStatus, UserRole } from '../types/foodbridge';
import { DonorDashboard } from '../dashboards/DonorDashboard';
import { NgoDashboard } from '../dashboards/NgoDashboard';
import { VolunteerDashboard } from '../dashboards/VolunteerDashboard';
import { AdminDashboard } from '../dashboards/AdminDashboard';
import { Navbar } from '../components/Navbar';

export const DashboardRouter: React.FC = () => {
  const { firebaseUser, profile, authReady, needsOnboarding, isAdmin, refreshProfile, signOut } =
    useAuth();
  const { showToast } = useToast();
  const [checking, setChecking] = useState(false);

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#FAF7F0] flex items-center justify-center">
        <p className="text-sm text-[#5A6560]">Loading your FoodBridge workspace...</p>
      </div>
    );
  }

  if (!firebaseUser) {
    return <Navigate to="/login" replace />;
  }

  if (needsOnboarding) {
    return <Navigate to="/onboarding" replace />;
  }

  if (!profile) {
    return <Navigate to="/onboarding" replace />;
  }

  // Email verification gate for unverified email/password signups
  if (
    !firebaseUser.emailVerified ||
    profile.accountStatus === AccountStatus.EMAIL_VERIFICATION_PENDING
  ) {
    return (
      <div className="min-h-screen bg-[#FAF7F0] flex flex-col">
        <Navbar />
        <main className="flex-1 flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-[#1E2421]/10 rounded-2xl p-8 text-center space-y-4">
            <div className="w-12 h-12 rounded-xl bg-[#D96B27]/12 text-[#D96B27] flex items-center justify-center mx-auto">
              <MailCheck className="w-6 h-6" />
            </div>
            <h1 className="text-xl font-bold text-[#1E2421]">Verify your email address</h1>
            <p className="text-sm text-[#5A6560] leading-relaxed">
              We sent a verification link to <strong className="text-[#1E2421]">{firebaseUser.email}</strong>. Click the link in your inbox, then refresh below to activate your account.
            </p>
            <div className="flex flex-col gap-2.5 pt-2">
              <button
                type="button"
                disabled={checking}
                onClick={async () => {
                  setChecking(true);
                  await refreshProfile();
                  setChecking(false);
                }}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#1B5E3F] text-white text-sm font-semibold cursor-pointer"
              >
                <RefreshCw className="w-4 h-4" />
                {checking ? 'Checking...' : 'I Verified My Email — Continue'}
              </button>
              <button
                type="button"
                onClick={async () => {
                  try {
                    await resendVerificationEmail();
                    showToast('success', 'Verification email re-sent');
                  } catch (err) {
                    showToast('error', 'Failed to resend', formatAuthError(err));
                  }
                }}
                className="w-full px-4 py-2.5 rounded-lg border border-[#1E2421]/15 text-xs font-semibold text-[#1E2421] cursor-pointer"
              >
                Resend Verification Email
              </button>
            </div>
          </div>
        </main>
      </div>
    );
  }

  // Suspended or Rejected Gate
  if (
    profile.accountStatus === AccountStatus.SUSPENDED ||
    profile.accountStatus === AccountStatus.REJECTED
  ) {
    return (
      <div className="min-h-screen bg-[#FAF7F0] flex flex-col">
        <Navbar />
        <main className="flex-1 flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-red-200 rounded-2xl p-8 text-center space-y-4">
            <div className="w-12 h-12 rounded-xl bg-red-50 text-red-600 flex items-center justify-center mx-auto">
              <ShieldAlert className="w-6 h-6" />
            </div>
            <h1 className="text-xl font-bold text-[#1E2421]">
              Account {profile.accountStatus === AccountStatus.SUSPENDED ? 'Suspended' : 'Not Approved'}
            </h1>
            <p className="text-sm text-[#5A6560] leading-relaxed">
              Your account access has been restricted by FoodBridge Administration. Please contact support via the homepage form if you believe this is an error.
            </p>
            <button
              type="button"
              onClick={() => signOut()}
              className="px-5 py-2.5 rounded-lg bg-[#1E2421] text-white text-sm font-semibold cursor-pointer"
            >
              Sign Out
            </button>
          </div>
        </main>
      </div>
    );
  }

  if (isAdmin || profile.role === UserRole.ADMIN) {
    return <AdminDashboard />;
  }
  if (profile.role === UserRole.NGO) {
    return <NgoDashboard />;
  }
  if (profile.role === UserRole.VOLUNTEER) {
    return <VolunteerDashboard />;
  }
  return <DonorDashboard />;
};
