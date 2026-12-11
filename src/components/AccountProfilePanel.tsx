import React, { useState } from 'react';
import { ShieldCheck, KeyRound, Mail, AlertTriangle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  changeUserPassword,
  formatAuthError,
  resendVerificationEmail,
} from '../lib/firebase';
import { submitComplaint, updateUserProfile } from '../services/foodbridgeService';
import {
  AccountStatus,
  Complaint,
  formatRoleLabel,
  formatStatusLabel,
} from '../types/foodbridge';

export const AccountProfilePanel: React.FC = () => {
  const { firebaseUser, profile, privateProfile, refreshProfile } = useAuth();
  const { showToast } = useToast();

  const [displayName, setDisplayName] = useState(profile?.displayName || '');
  const [organizationName, setOrganizationName] = useState(profile?.organizationName || '');
  const [city, setCity] = useState(profile?.city || '');
  const [stateName, setStateName] = useState(profile?.state || '');
  const [serviceAreas, setServiceAreas] = useState(profile?.serviceAreas || '');
  const [availability, setAvailability] = useState(profile?.availability || '');
  const [phone, setPhone] = useState(privateProfile?.phone || '');
  const [fullAddress, setFullAddress] = useState(privateProfile?.fullAddress || '');
  const [pinCode, setPinCode] = useState(privateProfile?.pinCode || '');
  const [fssaiNumber, setFssaiNumber] = useState(privateProfile?.fssaiNumber || '');
  const [savingProfile, setSavingProfile] = useState(false);

  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [updatingPw, setUpdatingPw] = useState(false);

  // Complaint reporting form
  const [compSubject, setCompSubject] = useState('');
  const [compCategory, setCompCategory] = useState<Complaint['category']>('Food Safety');
  const [compDesc, setCompDesc] = useState('');
  const [sendingComp, setSendingComp] = useState(false);

  if (!profile || !firebaseUser) return null;

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await updateUserProfile(
        profile.uid,
        {
          displayName: displayName.trim(),
          organizationName: organizationName.trim(),
          city: city.trim(),
          state: stateName.trim(),
          serviceAreas: serviceAreas.trim(),
          availability: availability.trim(),
        },
        {
          phone: phone.trim(),
          fullAddress: fullAddress.trim(),
          pinCode: pinCode.trim(),
          fssaiNumber: fssaiNumber.trim(),
        }
      );
      await refreshProfile();
      showToast('success', 'Profile updated', 'Your contact and operational details were saved.');
    } catch (err) {
      showToast('error', 'Failed to update profile', err instanceof Error ? err.message : undefined);
    } finally {
      setSavingProfile(false);
    }
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 8) {
      showToast('error', 'Password too short', 'Use at least 8 characters.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      showToast('error', 'Passwords do not match');
      return;
    }
    setUpdatingPw(true);
    try {
      await changeUserPassword(newPassword);
      setNewPassword('');
      setConfirmNewPassword('');
      showToast('success', 'Password updated');
    } catch (err) {
      showToast('error', 'Password change failed', formatAuthError(err));
    } finally {
      setUpdatingPw(false);
    }
  };

  const handleResendVerification = async () => {
    try {
      await resendVerificationEmail();
      showToast('success', 'Verification email sent', 'Check your inbox and reload after verifying.');
    } catch (err) {
      showToast('error', 'Could not send email', formatAuthError(err));
    }
  };

  const handleReportIssue = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!compSubject.trim() || !compDesc.trim()) return;
    setSendingComp(true);
    try {
      await submitComplaint({
        reporterUid: profile.uid,
        reporterName: profile.organizationName || profile.displayName,
        subject: compSubject,
        description: compDesc,
        category: compCategory,
      });
      setCompSubject('');
      setCompDesc('');
      showToast('success', 'Report submitted', 'An administrator will review your food safety / service ticket.');
    } catch (err) {
      showToast('error', 'Could not submit report', err instanceof Error ? err.message : undefined);
    } finally {
      setSendingComp(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      {/* Status Banner */}
      <div className="bg-white border border-[#1E2421]/10 rounded-xl p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs text-[#5A6560]">Account Status & Identity</p>
          <h2 className="text-xl font-bold text-[#1E2421] mt-0.5">
            {profile.organizationName || profile.displayName}
          </h2>
          <p className="text-xs text-[#5A6560] mt-1">
            {formatRoleLabel(profile.role)} · Status:{' '}
            <strong className="text-[#1B5E3F]">{formatStatusLabel(profile.accountStatus)}</strong> ·
            Email: <span className="font-mono">{firebaseUser.email}</span>
          </p>
        </div>
        <div className="flex items-center gap-3">
          {!firebaseUser.emailVerified && (
            <button
              type="button"
              onClick={handleResendVerification}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#D96B27] text-white text-xs font-semibold cursor-pointer"
            >
              <Mail className="w-3.5 h-3.5" />
              Resend Verification
            </button>
          )}
          {profile.accountStatus === AccountStatus.ACTIVE && (
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1B5E3F]">
              <ShieldCheck className="w-4 h-4" />
              Active Account
            </span>
          )}
        </div>
      </div>

      {/* Edit Profile Form */}
      <form
        onSubmit={handleSaveProfile}
        className="bg-white border border-[#1E2421]/10 rounded-xl p-6 space-y-4"
      >
        <h3 className="text-base font-bold text-[#1E2421]">Edit Profile & Isolated Contact Info</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-[#1E2421] mb-1">Full Name</label>
            <input
              type="text"
              required
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full px-3.5 py-2 rounded-lg border border-[#1E2421]/15 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#1E2421] mb-1">Organization Name</label>
            <input
              type="text"
              value={organizationName}
              onChange={(e) => setOrganizationName(e.target.value)}
              className="w-full px-3.5 py-2 rounded-lg border border-[#1E2421]/15 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#1E2421] mb-1">Mobile Number (Private)</label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full px-3.5 py-2 rounded-lg border border-[#1E2421]/15 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#1E2421] mb-1">FSSAI License (if applicable)</label>
            <input
              type="text"
              value={fssaiNumber}
              onChange={(e) => setFssaiNumber(e.target.value)}
              className="w-full px-3.5 py-2 rounded-lg border border-[#1E2421]/15 text-sm font-mono"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-[#1E2421] mb-1">Street Address (Private)</label>
            <input
              type="text"
              value={fullAddress}
              onChange={(e) => setFullAddress(e.target.value)}
              className="w-full px-3.5 py-2 rounded-lg border border-[#1E2421]/15 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#1E2421] mb-1">City</label>
            <input
              type="text"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="w-full px-3.5 py-2 rounded-lg border border-[#1E2421]/15 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#1E2421] mb-1">State</label>
              <input
                type="text"
                value={stateName}
                onChange={(e) => setStateName(e.target.value)}
                className="w-full px-3.5 py-2 rounded-lg border border-[#1E2421]/15 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#1E2421] mb-1">PIN Code</label>
              <input
                type="text"
                value={pinCode}
                onChange={(e) => setPinCode(e.target.value)}
                className="w-full px-3.5 py-2 rounded-lg border border-[#1E2421]/15 text-sm font-mono"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-[#1E2421] mb-1">Service Areas</label>
            <input
              type="text"
              value={serviceAreas}
              onChange={(e) => setServiceAreas(e.target.value)}
              className="w-full px-3.5 py-2 rounded-lg border border-[#1E2421]/15 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#1E2421] mb-1">Availability</label>
            <input
              type="text"
              value={availability}
              onChange={(e) => setAvailability(e.target.value)}
              className="w-full px-3.5 py-2 rounded-lg border border-[#1E2421]/15 text-sm"
            />
          </div>
        </div>
        <button
          type="submit"
          disabled={savingProfile}
          className="px-5 py-2.5 rounded-lg bg-[#1B5E3F] text-white text-sm font-semibold hover:bg-[#13452E] cursor-pointer disabled:opacity-60"
        >
          {savingProfile ? 'Saving...' : 'Save Changes'}
        </button>
      </form>

      {/* Change Password & Safety Report Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <form
          onSubmit={handlePasswordChange}
          className="bg-white border border-[#1E2421]/10 rounded-xl p-6 space-y-4"
        >
          <div className="flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-[#1B5E3F]" />
            <h3 className="text-sm font-bold text-[#1E2421]">Change Password</h3>
          </div>
          <p className="text-xs text-[#5A6560]">
            Applies to email/password accounts. Google-only accounts manage passwords via Google Account Security.
          </p>
          <input
            type="password"
            minLength={8}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="New password (min 8 chars)"
            className="w-full px-3.5 py-2 rounded-lg border border-[#1E2421]/15 text-sm"
          />
          <input
            type="password"
            value={confirmNewPassword}
            onChange={(e) => setConfirmNewPassword(e.target.value)}
            placeholder="Confirm new password"
            className="w-full px-3.5 py-2 rounded-lg border border-[#1E2421]/15 text-sm"
          />
          <button
            type="submit"
            disabled={updatingPw}
            className="px-4 py-2 rounded-lg border border-[#1E2421]/20 text-xs font-semibold text-[#1E2421] hover:bg-[#FAF7F0] cursor-pointer"
          >
            {updatingPw ? 'Updating...' : 'Update Password'}
          </button>
        </form>

        <form
          onSubmit={handleReportIssue}
          className="bg-white border border-[#1E2421]/10 rounded-xl p-6 space-y-3"
        >
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-[#D96B27]" />
            <h3 className="text-sm font-bold text-[#1E2421]">Report Food Safety / Service Issue</h3>
          </div>
          <select
            value={compCategory}
            onChange={(e) => setCompCategory(e.target.value as Complaint['category'])}
            className="w-full px-3 py-2 rounded-lg border border-[#1E2421]/15 text-xs bg-white"
          >
            <option value="Food Safety">Food Safety Concern</option>
            <option value="Pickup Delay">Pickup Delay</option>
            <option value="No-Show">No-Show</option>
            <option value="Quantity Mismatch">Quantity Mismatch</option>
            <option value="Other">Other</option>
          </select>
          <input
            type="text"
            required
            value={compSubject}
            onChange={(e) => setCompSubject(e.target.value)}
            placeholder="Short issue summary"
            className="w-full px-3 py-2 rounded-lg border border-[#1E2421]/15 text-sm"
          />
          <textarea
            rows={2}
            required
            value={compDesc}
            onChange={(e) => setCompDesc(e.target.value)}
            placeholder="Describe the incident or donation ID..."
            className="w-full px-3 py-2 rounded-lg border border-[#1E2421]/15 text-sm"
          />
          <button
            type="submit"
            disabled={sendingComp}
            className="px-4 py-2 rounded-lg bg-[#D96B27] text-white text-xs font-semibold hover:bg-[#B95519] cursor-pointer"
          >
            {sendingComp ? 'Submitting...' : 'Submit Report to Admin'}
          </button>
        </form>
      </div>
    </div>
  );
};
