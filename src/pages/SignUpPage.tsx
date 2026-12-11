import React, { useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Eye, EyeOff, Building2, User, HeartHandshake, Bike, CheckCircle2 } from 'lucide-react';
import { Navbar } from '../components/Navbar';
import {
  formatAuthError,
  signInWithGooglePopup,
  signUpWithEmail,
} from '../lib/firebase';
import { registerUserProfile } from '../services/foodbridgeService';
import {
  BENEFICIARY_CATEGORIES,
  ORGANIZATION_TYPES,
  UserRole,
} from '../types/foodbridge';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

function computePasswordStrength(pw: string): { score: number; label: string; color: string } {
  let score = 0;
  if (pw.length >= 8) score++;
  if (/[A-Z]/.test(pw)) score++;
  if (/[0-9]/.test(pw)) score++;
  if (/[^A-Za-z0-9]/.test(pw)) score++;
  if (score <= 1) return { score, label: 'Weak', color: 'bg-red-500' };
  if (score === 2) return { score, label: 'Fair', color: 'bg-[#D96B27]' };
  if (score === 3) return { score, label: 'Good', color: 'bg-emerald-600' };
  return { score, label: 'Strong', color: 'bg-[#1B5E3F]' };
}

const ROLE_CARDS = [
  {
    role: UserRole.ORG_DONOR,
    title: 'Hotel / Restaurant / Hostel',
    desc: 'Commercial kitchens, hostels, colleges & banquet halls',
    icon: Building2,
  },
  {
    role: UserRole.INDIVIDUAL_DONOR,
    title: 'Individual Food Donor',
    desc: 'Share prepared safe meals, packed food & groceries',
    icon: User,
  },
  {
    role: UserRole.NGO,
    title: 'NGO / Recovery Org',
    desc: 'Claim surplus food & distribute to communities',
    icon: HeartHandshake,
  },
  {
    role: UserRole.VOLUNTEER,
    title: 'Rescue Volunteer',
    desc: 'Assist with food pickups, transit & delivery proof',
    icon: Bike,
  },
];

export const SignUpPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { refreshProfile } = useAuth();
  const { showToast } = useToast();

  const initialRoleParam = searchParams.get('role');
  const initialRole =
    initialRoleParam === 'ngo'
      ? UserRole.NGO
      : initialRoleParam === 'volunteer'
      ? UserRole.VOLUNTEER
      : initialRoleParam === 'individual'
      ? UserRole.INDIVIDUAL_DONOR
      : UserRole.ORG_DONOR;

  const [role, setRole] = useState<UserRole>(initialRole);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Role-specific fields
  const [organizationName, setOrganizationName] = useState('');
  const [organizationType, setOrganizationType] = useState<string>(ORGANIZATION_TYPES[0]);
  const [ownerManagerName, setOwnerManagerName] = useState('');
  const [fullAddress, setFullAddress] = useState('');
  const [city, setCity] = useState('Hyderabad');
  const [stateName, setStateName] = useState('Telangana');
  const [pinCode, setPinCode] = useState('');
  const [fssaiNumber, setFssaiNumber] = useState('');
  const [registrationNumber, setRegistrationNumber] = useState('');
  const [documentNotes, setDocumentNotes] = useState('');
  const [serviceAreas, setServiceAreas] = useState('');
  const [peopleServed, setPeopleServed] = useState('150');
  const [selectedBeneficiaries, setSelectedBeneficiaries] = useState<string[]>([
    'Poor Families',
    'Shelter Homes',
  ]);
  const [collectionCapacity, setCollectionCapacity] = useState('');
  const [hasTransport, setHasTransport] = useState(true);
  const [availability, setAvailability] = useState('Evenings & Weekends');
  const [preferredArea, setPreferredArea] = useState('');

  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const pwStrength = useMemo(() => computePasswordStrength(password), [password]);

  const toggleBeneficiary = (cat: string) => {
    setSelectedBeneficiaries((prev) =>
      prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat]
    );
  };

  const handleGoogleSignUp = async () => {
    setErrorMsg('');
    setGoogleLoading(true);
    try {
      await signInWithGooglePopup();
      await refreshProfile();
      showToast('success', 'Signed in with Google', 'Complete your role profile if this is your first visit.');
      navigate('/onboarding');
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!acceptedTerms) {
      setErrorMsg('You must agree to the FoodBridge Terms of Service, Privacy Policy, and Food Safety Standards.');
      return;
    }
    if (password.length < 8) {
      setErrorMsg('Password must be at least 8 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg('Passwords do not match.');
      return;
    }
    if (role === UserRole.ORG_DONOR && !organizationName.trim()) {
      setErrorMsg('Please enter your Hotel, Restaurant, or Hostel organization name.');
      return;
    }
    if (role === UserRole.NGO && (!organizationName.trim() || !registrationNumber.trim())) {
      setErrorMsg('Please enter both your NGO name and official registration number.');
      return;
    }

    setLoading(true);
    try {
      const cred = await signUpWithEmail(email.trim(), password, fullName.trim());
      await registerUserProfile({
        uid: cred.user.uid,
        email: email.trim(),
        emailVerified: cred.user.emailVerified,
        displayName: fullName.trim(),
        phone: phone.trim(),
        role,
        organizationName:
          role === UserRole.ORG_DONOR || role === UserRole.NGO ? organizationName.trim() : '',
        organizationType:
          role === UserRole.ORG_DONOR
            ? organizationType
            : role === UserRole.NGO
            ? 'Registered NGO'
            : role === UserRole.VOLUNTEER
            ? 'Volunteer'
            : 'Individual',
        ownerManagerName: ownerManagerName.trim() || fullName.trim(),
        fullAddress: fullAddress.trim(),
        city: city.trim(),
        state: stateName.trim(),
        pinCode: pinCode.trim(),
        fssaiNumber: fssaiNumber.trim(),
        registrationNumber: registrationNumber.trim(),
        documentNotes: documentNotes.trim(),
        serviceAreas: serviceAreas.trim() || preferredArea.trim(),
        beneficiaryCategories: selectedBeneficiaries.join(', '),
        peopleServed: Number(peopleServed || 0),
        collectionCapacity: collectionCapacity.trim(),
        hasTransport,
        availability: availability.trim(),
        preferredArea: preferredArea.trim(),
      });
      await refreshProfile();
      showToast(
        'success',
        'Account Created — Verification Email Sent',
        role === UserRole.NGO
          ? 'Verify your email address. NGO accounts also require administrator approval.'
          : 'Please check your inbox and verify your email address.'
      );
      navigate('/dashboard');
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF7F0] flex flex-col">
      <Navbar />
      <main className="flex-1 max-w-4xl w-full mx-auto px-4 py-10">
        <div className="bg-white border border-[#1E2421]/10 rounded-2xl p-6 sm:p-10">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[#1E2421]/10">
            <div>
              <p className="text-xs font-medium text-[#1B5E3F] mb-1">Join the FoodBridge Network</p>
              <h1 className="text-2xl sm:text-3xl font-bold text-[#1E2421] tracking-tight">
                Create your account
              </h1>
              <p className="text-sm text-[#5A6560] mt-1">
                Select your role to unlock dedicated rescue tools and workflows.
              </p>
            </div>
            <button
              type="button"
              onClick={handleGoogleSignUp}
              disabled={googleLoading || loading}
              className="inline-flex items-center justify-center gap-2.5 px-4 py-2.5 rounded-lg border border-[#1E2421]/15 bg-white hover:bg-[#FAF7F0] text-sm font-medium text-[#1E2421] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
                <path fill="#4285F4" d="M23.745 12.27c0-.79-.07-1.54-.19-2.27h-11.3v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z" />
                <path fill="#34A853" d="M12.255 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96h-3.98v3.09C3.515 21.3 7.565 24 12.255 24z" />
                <path fill="#FBBC05" d="M5.525 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62h-3.98a11.86 11.86 0 000 10.76l3.98-3.09z" />
                <path fill="#EA4335" d="M12.255 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C18.205 1.19 15.495 0 12.255 0c-4.69 0-8.74 2.7-10.71 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z" />
              </svg>
              <span>{googleLoading ? 'Connecting...' : 'Continue with Google'}</span>
            </button>
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="mt-6 p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800 leading-relaxed"
            >
              {errorMsg}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-7 space-y-8">
            {/* Step 1: Role Selection */}
            <div>
              <label className="block text-sm font-semibold text-[#1E2421] mb-3">
                1. Choose Account Role
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {ROLE_CARDS.map((card) => {
                  const Icon = card.icon;
                  const active = role === card.role;
                  return (
                    <button
                      key={card.role}
                      type="button"
                      onClick={() => setRole(card.role)}
                      className={`text-left p-4 rounded-xl border transition-all cursor-pointer ${
                        active
                          ? 'border-[#1B5E3F] bg-[#1B5E3F]/5'
                          : 'border-[#1E2421]/12 hover:border-[#1B5E3F]/40 bg-white'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-2">
                        <Icon
                          className={`w-5 h-5 ${active ? 'text-[#1B5E3F]' : 'text-[#5A6560]'}`}
                        />
                        {active && <CheckCircle2 className="w-4 h-4 text-[#1B5E3F]" />}
                      </div>
                      <p className="text-sm font-semibold text-[#1E2421] leading-snug">
                        {card.title}
                      </p>
                      <p className="text-xs text-[#5A6560] mt-1 leading-relaxed">{card.desc}</p>
                    </button>
                  );
                })}
              </div>
              {role === UserRole.NGO && (
                <p className="mt-3 text-xs text-[#B95519] bg-[#D96B27]/8 border border-[#D96B27]/20 rounded-lg px-3.5 py-2.5">
                  NGO Verification Policy: NGO accounts remain in <strong>Pending Approval</strong> status until an administrator verifies your registration number and service credentials.
                </p>
              )}
            </div>

            {/* Step 2: Account Credentials */}
            <div>
              <h2 className="text-sm font-semibold text-[#1E2421] mb-3">2. Account Credentials</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#1E2421] mb-1">
                    {role === UserRole.NGO
                      ? 'NGO Representative Name *'
                      : role === UserRole.ORG_DONOR
                      ? 'Owner / Manager Full Name *'
                      : 'Full Name *'}
                  </label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g., Priya Nair"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#1E2421]/15 text-sm focus:outline-none focus:border-[#1B5E3F]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#1E2421] mb-1">
                    Email Address *
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="contact@example.org"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#1E2421]/15 text-sm focus:outline-none focus:border-[#1B5E3F]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#1E2421] mb-1">
                    Mobile Number *
                  </label>
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98765 43210"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#1E2421]/15 text-sm focus:outline-none focus:border-[#1B5E3F]"
                  />
                </div>
                <div className="hidden sm:block" />
                <div>
                  <label className="block text-xs font-medium text-[#1E2421] mb-1">
                    Password *
                  </label>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={8}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Minimum 8 characters"
                      className="w-full px-3.5 py-2.5 pr-10 rounded-lg border border-[#1E2421]/15 text-sm focus:outline-none focus:border-[#1B5E3F]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((s) => !s)}
                      aria-label="Toggle password visibility"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#5A6560]"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  {password.length > 0 && (
                    <div className="mt-2">
                      <div className="flex gap-1 h-1.5">
                        {[1, 2, 3, 4].map((step) => (
                          <div
                            key={step}
                            className={`flex-1 rounded-full ${
                              step <= pwStrength.score ? pwStrength.color : 'bg-[#1E2421]/10'
                            }`}
                          />
                        ))}
                      </div>
                      <p className="text-[11px] text-[#5A6560] mt-1">
                        Password strength: <span className="font-medium text-[#1E2421]">{pwStrength.label}</span>
                      </p>
                    </div>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#1E2421] mb-1">
                    Confirm Password *
                  </label>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter password"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#1E2421]/15 text-sm focus:outline-none focus:border-[#1B5E3F]"
                  />
                </div>
              </div>
            </div>

            {/* Step 3: Dynamic Role-Specific Fields */}
            <div>
              <h2 className="text-sm font-semibold text-[#1E2421] mb-3">
                3.{' '}
                {role === UserRole.ORG_DONOR
                  ? 'Organization & FSSAI Details'
                  : role === UserRole.NGO
                  ? 'NGO Verification & Capacity Details'
                  : role === UserRole.VOLUNTEER
                  ? 'Volunteer Availability & Service Area'
                  : 'Location Details'}
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {role === UserRole.ORG_DONOR && (
                  <>
                    <div>
                      <label className="block text-xs font-medium text-[#1E2421] mb-1">
                        Organization Name *
                      </label>
                      <input
                        type="text"
                        required
                        value={organizationName}
                        onChange={(e) => setOrganizationName(e.target.value)}
                        placeholder="e.g., Emerald Courtyard Hotel"
                        className="w-full px-3.5 py-2.5 rounded-lg border border-[#1E2421]/15 text-sm focus:outline-none focus:border-[#1B5E3F]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#1E2421] mb-1">
                        Organization Type *
                      </label>
                      <select
                        value={organizationType}
                        onChange={(e) => setOrganizationType(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-lg border border-[#1E2421]/15 text-sm bg-white focus:outline-none focus:border-[#1B5E3F]"
                      >
                        {ORGANIZATION_TYPES.map((t) => (
                          <option key={t} value={t}>
                            {t}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#1E2421] mb-1">
                        FSSAI Registration Number (where applicable)
                      </label>
                      <input
                        type="text"
                        value={fssaiNumber}
                        onChange={(e) => setFssaiNumber(e.target.value)}
                        placeholder="14-digit FSSAI license number"
                        className="w-full px-3.5 py-2.5 rounded-lg border border-[#1E2421]/15 text-sm font-mono focus:outline-none focus:border-[#1B5E3F]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#1E2421] mb-1">
                        Verification Document Reference / URL
                      </label>
                      <input
                        type="text"
                        value={documentNotes}
                        onChange={(e) => setDocumentNotes(e.target.value)}
                        placeholder="Trade license / FSSAI certificate reference"
                        className="w-full px-3.5 py-2.5 rounded-lg border border-[#1E2421]/15 text-sm focus:outline-none focus:border-[#1B5E3F]"
                      />
                    </div>
                  </>
                )}

                {role === UserRole.NGO && (
                  <>
                    <div>
                      <label className="block text-xs font-medium text-[#1E2421] mb-1">
                        NGO Name *
                      </label>
                      <input
                        type="text"
                        required
                        value={organizationName}
                        onChange={(e) => setOrganizationName(e.target.value)}
                        placeholder="e.g., Asha Kiran Food Rescue Trust"
                        className="w-full px-3.5 py-2.5 rounded-lg border border-[#1E2421]/15 text-sm focus:outline-none focus:border-[#1B5E3F]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#1E2421] mb-1">
                        NGO Registration Number *
                      </label>
                      <input
                        type="text"
                        required
                        value={registrationNumber}
                        onChange={(e) => setRegistrationNumber(e.target.value)}
                        placeholder="Trust / Society / Section 8 Reg. No."
                        className="w-full px-3.5 py-2.5 rounded-lg border border-[#1E2421]/15 text-sm font-mono focus:outline-none focus:border-[#1B5E3F]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#1E2421] mb-1">
                        Service Areas *
                      </label>
                      <input
                        type="text"
                        required
                        value={serviceAreas}
                        onChange={(e) => setServiceAreas(e.target.value)}
                        placeholder="e.g., Banjara Hills, Madhapur, Secunderabad"
                        className="w-full px-3.5 py-2.5 rounded-lg border border-[#1E2421]/15 text-sm focus:outline-none focus:border-[#1B5E3F]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#1E2421] mb-1">
                        Approx. People Served Daily
                      </label>
                      <input
                        type="number"
                        min={1}
                        value={peopleServed}
                        onChange={(e) => setPeopleServed(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-lg border border-[#1E2421]/15 text-sm tabular-nums focus:outline-none focus:border-[#1B5E3F]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#1E2421] mb-1">
                        Food Collection Capacity
                      </label>
                      <input
                        type="text"
                        value={collectionCapacity}
                        onChange={(e) => setCollectionCapacity(e.target.value)}
                        placeholder="e.g., 250 meals per trip"
                        className="w-full px-3.5 py-2.5 rounded-lg border border-[#1E2421]/15 text-sm focus:outline-none focus:border-[#1B5E3F]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#1E2421] mb-1">
                        Applicable FSSAI / Supporting Document Ref
                      </label>
                      <input
                        type="text"
                        value={documentNotes}
                        onChange={(e) => setDocumentNotes(e.target.value)}
                        placeholder="Certificate number or document link"
                        className="w-full px-3.5 py-2.5 rounded-lg border border-[#1E2421]/15 text-sm focus:outline-none focus:border-[#1B5E3F]"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-medium text-[#1E2421] mb-2">
                        Beneficiary Categories Served
                      </label>
                      <div className="flex flex-wrap gap-2">
                        {BENEFICIARY_CATEGORIES.map((cat) => {
                          const active = selectedBeneficiaries.includes(cat);
                          return (
                            <button
                              key={cat}
                              type="button"
                              onClick={() => toggleBeneficiary(cat)}
                              className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                                active
                                  ? 'bg-[#1B5E3F] text-white border-[#1B5E3F]'
                                  : 'bg-white text-[#5A6560] border-[#1E2421]/15 hover:border-[#1B5E3F]'
                              }`}
                            >
                              {cat}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </>
                )}

                {role === UserRole.VOLUNTEER && (
                  <>
                    <div>
                      <label className="block text-xs font-medium text-[#1E2421] mb-1">
                        Availability Schedule *
                      </label>
                      <input
                        type="text"
                        required
                        value={availability}
                        onChange={(e) => setAvailability(e.target.value)}
                        placeholder="e.g., Weekdays 7 PM - 10 PM, Weekends"
                        className="w-full px-3.5 py-2.5 rounded-lg border border-[#1E2421]/15 text-sm focus:outline-none focus:border-[#1B5E3F]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#1E2421] mb-1">
                        Preferred Service Area *
                      </label>
                      <input
                        type="text"
                        required
                        value={preferredArea}
                        onChange={(e) => setPreferredArea(e.target.value)}
                        placeholder="e.g., Jubilee Hills, Gachibowli"
                        className="w-full px-3.5 py-2.5 rounded-lg border border-[#1E2421]/15 text-sm focus:outline-none focus:border-[#1B5E3F]"
                      />
                    </div>
                  </>
                )}

                {/* Common Address Fields */}
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-[#1E2421] mb-1">
                    Full Street Address *
                  </label>
                  <input
                    type="text"
                    required
                    value={fullAddress}
                    onChange={(e) => setFullAddress(e.target.value)}
                    placeholder="Building, street, locality"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#1E2421]/15 text-sm focus:outline-none focus:border-[#1B5E3F]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#1E2421] mb-1">City *</label>
                  <input
                    type="text"
                    required
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#1E2421]/15 text-sm focus:outline-none focus:border-[#1B5E3F]"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-[#1E2421] mb-1">State</label>
                    <input
                      type="text"
                      value={stateName}
                      onChange={(e) => setStateName(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-lg border border-[#1E2421]/15 text-sm focus:outline-none focus:border-[#1B5E3F]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#1E2421] mb-1">
                      PIN Code *
                    </label>
                    <input
                      type="text"
                      required
                      value={pinCode}
                      onChange={(e) => setPinCode(e.target.value)}
                      placeholder="500034"
                      className="w-full px-3.5 py-2.5 rounded-lg border border-[#1E2421]/15 text-sm font-mono focus:outline-none focus:border-[#1B5E3F]"
                    />
                  </div>
                </div>

                {(role === UserRole.NGO || role === UserRole.VOLUNTEER) && (
                  <div className="sm:col-span-2">
                    <label className="flex items-center gap-2.5 text-sm text-[#1E2421] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={hasTransport}
                        onChange={(e) => setHasTransport(e.target.checked)}
                        className="rounded border-[#1E2421]/25 text-[#1B5E3F]"
                      />
                      I have access to hygienic transportation for food collection & delivery
                    </label>
                  </div>
                )}
              </div>
            </div>

            {/* Terms & Submit */}
            <div className="pt-4 border-t border-[#1E2421]/10 space-y-4">
              <label className="flex items-start gap-2.5 text-xs text-[#5A6560] cursor-pointer leading-relaxed">
                <input
                  type="checkbox"
                  checked={acceptedTerms}
                  onChange={(e) => setAcceptedTerms(e.target.checked)}
                  className="mt-0.5 rounded border-[#1E2421]/25 text-[#1B5E3F]"
                />
                <span>
                  I agree to the FoodBridge Terms & Conditions, Privacy Policy, and Food Safety Declaration (only safe, unserved, properly handled surplus food may be donated or distributed).
                </span>
              </label>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <button
                  type="submit"
                  disabled={loading || googleLoading}
                  className="px-6 py-3 rounded-lg bg-[#1B5E3F] text-white text-sm font-semibold hover:bg-[#13452E] transition-colors cursor-pointer disabled:opacity-60"
                >
                  {loading ? 'Creating Account...' : 'Create Account'}
                </button>
                <p className="text-xs text-[#5A6560]">
                  Already have an account?{' '}
                  <Link to="/login" className="font-semibold text-[#1B5E3F] hover:underline">
                    Login
                  </Link>
                </p>
              </div>
            </div>
          </form>
        </div>
      </main>
    </div>
  );
};
