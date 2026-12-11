import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Building2, User, HeartHandshake, Bike, CheckCircle2 } from 'lucide-react';
import { Navbar } from '../components/Navbar';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { registerUserProfile } from '../services/foodbridgeService';
import {
  BENEFICIARY_CATEGORIES,
  ORGANIZATION_TYPES,
  UserRole,
} from '../types/foodbridge';

export const OnboardingPage: React.FC = () => {
  const { firebaseUser, profile, authReady, refreshProfile } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [role, setRole] = useState<UserRole>(UserRole.ORG_DONOR);
  const [displayName, setDisplayName] = useState('');
  const [phone, setPhone] = useState('');
  const [organizationName, setOrganizationName] = useState('');
  const [organizationType, setOrganizationType] = useState<string>(ORGANIZATION_TYPES[0]);
  const [fullAddress, setFullAddress] = useState('');
  const [city, setCity] = useState('Hyderabad');
  const [stateName, setStateName] = useState('Telangana');
  const [pinCode, setPinCode] = useState('');
  const [registrationNumber, setRegistrationNumber] = useState('');
  const [fssaiNumber, setFssaiNumber] = useState('');
  const [serviceAreas, setServiceAreas] = useState('');
  const [peopleServed, setPeopleServed] = useState('120');
  const [collectionCapacity, setCollectionCapacity] = useState('200 meals / trip');
  const [selectedBeneficiaries, setSelectedBeneficiaries] = useState<string[]>([
    'Poor Families',
    'Shelter Homes',
  ]);
  const [availability, setAvailability] = useState('Evenings & Weekends');
  const [hasTransport, setHasTransport] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (authReady && !firebaseUser) {
      navigate('/login');
    } else if (authReady && profile) {
      navigate('/dashboard');
    } else if (firebaseUser) {
      setDisplayName(firebaseUser.displayName || '');
    }
  }, [authReady, firebaseUser, profile, navigate]);

  const handleComplete = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) return;
    setSubmitting(true);
    try {
      await registerUserProfile({
        uid: firebaseUser.uid,
        email: firebaseUser.email || '',
        emailVerified: firebaseUser.emailVerified,
        displayName: displayName.trim() || firebaseUser.displayName || 'FoodBridge Member',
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
        ownerManagerName: displayName.trim(),
        fullAddress: fullAddress.trim(),
        city: city.trim(),
        state: stateName.trim(),
        pinCode: pinCode.trim(),
        registrationNumber: registrationNumber.trim(),
        fssaiNumber: fssaiNumber.trim(),
        serviceAreas: serviceAreas.trim(),
        beneficiaryCategories: selectedBeneficiaries.join(', '),
        peopleServed: Number(peopleServed || 0),
        collectionCapacity: collectionCapacity.trim(),
        hasTransport,
        availability: availability.trim(),
        preferredArea: serviceAreas.trim(),
      });
      await refreshProfile();
      showToast(
        'success',
        'Profile completed',
        role === UserRole.NGO
          ? 'Your NGO application is pending administrator approval.'
          : 'Welcome to your FoodBridge dashboard!'
      );
      navigate('/dashboard');
    } catch (err) {
      showToast('error', 'Could not save profile', err instanceof Error ? err.message : undefined);
    } finally {
      setSubmitting(false);
    }
  };

  if (!authReady || !firebaseUser) {
    return null;
  }

  const options = [
    { role: UserRole.ORG_DONOR, label: 'Hotel / Restaurant / Hostel', icon: Building2 },
    { role: UserRole.INDIVIDUAL_DONOR, label: 'Individual Donor', icon: User },
    { role: UserRole.NGO, label: 'NGO / Food Recovery Org', icon: HeartHandshake },
    { role: UserRole.VOLUNTEER, label: 'Volunteer', icon: Bike },
  ];

  return (
    <div className="min-h-screen bg-[#FAF7F0] flex flex-col">
      <Navbar />
      <main className="flex-1 max-w-3xl w-full mx-auto px-4 py-10">
        <div className="bg-white border border-[#1E2421]/10 rounded-2xl p-6 sm:p-10">
          <p className="text-xs font-medium text-[#1B5E3F] mb-1">Google Sign-Up · Profile Completion</p>
          <h1 className="text-2xl font-bold text-[#1E2421]">Complete your FoodBridge profile</h1>
          <p className="text-sm text-[#5A6560] mt-1">
            Signed in as <span className="font-medium text-[#1E2421]">{firebaseUser.email}</span>. Choose your role and provide location details so we can open the right dashboard.
          </p>

          <form onSubmit={handleComplete} className="mt-6 space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {options.map((opt) => {
                const Icon = opt.icon;
                const active = role === opt.role;
                return (
                  <button
                    key={opt.role}
                    type="button"
                    onClick={() => setRole(opt.role)}
                    className={`flex items-center gap-3 p-3.5 rounded-xl border text-left cursor-pointer transition-colors ${
                      active
                        ? 'border-[#1B5E3F] bg-[#1B5E3F]/5 text-[#1B5E3F]'
                        : 'border-[#1E2421]/12 text-[#1E2421] hover:border-[#1B5E3F]/40'
                    }`}
                  >
                    <Icon className="w-5 h-5 shrink-0" />
                    <span className="text-sm font-semibold flex-1">{opt.label}</span>
                    {active && <CheckCircle2 className="w-4 h-4 shrink-0" />}
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#1E2421] mb-1">Full Name *</label>
                <input
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#1E2421]/15 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#1E2421] mb-1">Mobile Number *</label>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98765 43210"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#1E2421]/15 text-sm"
                />
              </div>

              {(role === UserRole.ORG_DONOR || role === UserRole.NGO) && (
                <div>
                  <label className="block text-xs font-medium text-[#1E2421] mb-1">
                    {role === UserRole.NGO ? 'NGO Name *' : 'Organization Name *'}
                  </label>
                  <input
                    type="text"
                    required
                    value={organizationName}
                    onChange={(e) => setOrganizationName(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#1E2421]/15 text-sm"
                  />
                </div>
              )}

              {role === UserRole.ORG_DONOR && (
                <>
                  <div>
                    <label className="block text-xs font-medium text-[#1E2421] mb-1">Organization Type</label>
                    <select
                      value={organizationType}
                      onChange={(e) => setOrganizationType(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-lg border border-[#1E2421]/15 text-sm bg-white"
                    >
                      {ORGANIZATION_TYPES.map((t) => (
                        <option key={t} value={t}>{t}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#1E2421] mb-1">FSSAI License (if applicable)</label>
                    <input
                      type="text"
                      value={fssaiNumber}
                      onChange={(e) => setFssaiNumber(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-lg border border-[#1E2421]/15 text-sm font-mono"
                    />
                  </div>
                </>
              )}

              {role === UserRole.NGO && (
                <>
                  <div>
                    <label className="block text-xs font-medium text-[#1E2421] mb-1">NGO Registration Number *</label>
                    <input
                      type="text"
                      required
                      value={registrationNumber}
                      onChange={(e) => setRegistrationNumber(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-lg border border-[#1E2421]/15 text-sm font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#1E2421] mb-1">Service Areas *</label>
                    <input
                      type="text"
                      required
                      value={serviceAreas}
                      onChange={(e) => setServiceAreas(e.target.value)}
                      placeholder="Banjara Hills, Madhapur"
                      className="w-full px-3.5 py-2.5 rounded-lg border border-[#1E2421]/15 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#1E2421] mb-1">Collection Capacity</label>
                    <input
                      type="text"
                      value={collectionCapacity}
                      onChange={(e) => setCollectionCapacity(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-lg border border-[#1E2421]/15 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#1E2421] mb-1">People Served Daily</label>
                    <input
                      type="number"
                      min={1}
                      value={peopleServed}
                      onChange={(e) => setPeopleServed(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-lg border border-[#1E2421]/15 text-sm tabular-nums"
                    />
                  </div>
                  <div className="sm:col-span-2 flex flex-wrap gap-2">
                    {BENEFICIARY_CATEGORIES.map((cat) => {
                      const active = selectedBeneficiaries.includes(cat);
                      return (
                        <button
                          key={cat}
                          type="button"
                          onClick={() =>
                            setSelectedBeneficiaries((prev) =>
                              prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat]
                            )
                          }
                          className={`px-3 py-1.5 rounded-lg text-xs font-medium border cursor-pointer ${
                            active
                              ? 'bg-[#1B5E3F] text-white border-[#1B5E3F]'
                              : 'bg-white text-[#5A6560] border-[#1E2421]/15'
                          }`}
                        >
                          {cat}
                        </button>
                      );
                    })}
                  </div>
                </>
              )}

              {role === UserRole.VOLUNTEER && (
                <>
                  <div>
                    <label className="block text-xs font-medium text-[#1E2421] mb-1">Preferred Service Area *</label>
                    <input
                      type="text"
                      required
                      value={serviceAreas}
                      onChange={(e) => setServiceAreas(e.target.value)}
                      placeholder="Jubilee Hills, Gachibowli"
                      className="w-full px-3.5 py-2.5 rounded-lg border border-[#1E2421]/15 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#1E2421] mb-1">Availability *</label>
                    <input
                      type="text"
                      required
                      value={availability}
                      onChange={(e) => setAvailability(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-lg border border-[#1E2421]/15 text-sm"
                    />
                  </div>
                </>
              )}

              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[#1E2421] mb-1">Full Address *</label>
                <input
                  type="text"
                  required
                  value={fullAddress}
                  onChange={(e) => setFullAddress(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#1E2421]/15 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#1E2421] mb-1">City *</label>
                <input
                  type="text"
                  required
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#1E2421]/15 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#1E2421] mb-1">State</label>
                  <input
                    type="text"
                    value={stateName}
                    onChange={(e) => setStateName(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#1E2421]/15 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#1E2421] mb-1">PIN Code *</label>
                  <input
                    type="text"
                    required
                    value={pinCode}
                    onChange={(e) => setPinCode(e.target.value)}
                    placeholder="500034"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#1E2421]/15 text-sm font-mono"
                  />
                </div>
              </div>
            </div>

            {(role === UserRole.NGO || role === UserRole.VOLUNTEER) && (
              <label className="flex items-center gap-2 text-sm text-[#1E2421]">
                <input
                  type="checkbox"
                  checked={hasTransport}
                  onChange={(e) => setHasTransport(e.target.checked)}
                />
                Transportation available for food rescue pickups
              </label>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="px-6 py-3 rounded-lg bg-[#1B5E3F] text-white text-sm font-semibold hover:bg-[#13452E] cursor-pointer disabled:opacity-60"
            >
              {submitting ? 'Saving Profile...' : 'Complete Registration & Open Dashboard'}
            </button>
          </form>
        </div>
      </main>
    </div>
  );
};
