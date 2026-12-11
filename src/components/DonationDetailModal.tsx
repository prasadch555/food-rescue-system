import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  X,
  Clock,
  MapPin,
  ShieldCheck,
  AlertTriangle,
  Phone,
  CheckCircle2,
} from 'lucide-react';
import {
  AccountStatus,
  DonationPickupContact,
  DonationStatus,
  FoodDonation,
  UserRole,
  formatStatusLabel,
} from '../types/foodbridge';
import {
  getDonationPickupContact,
  submitFoodRequest,
} from '../services/foodbridgeService';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { SafeImage } from './SafeImage';

interface DonationDetailModalProps {
  donation: FoodDonation | null;
  onClose: () => void;
  onRequestSubmitted?: () => void;
}

export const DonationDetailModal: React.FC<DonationDetailModalProps> = ({
  donation,
  onClose,
  onRequestSubmitted,
}) => {
  const { profile, firebaseUser } = useAuth();
  const { showToast } = useToast();
  const [pickupContact, setPickupContact] = useState<DonationPickupContact | null>(null);
  const [reqQuantity, setReqQuantity] = useState<number>(1);
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!donation) return;
    setReqQuantity(Math.max(1, donation.remainingQuantity));
    setNotes('');
    setPickupContact(null);

    if (
      firebaseUser?.emailVerified &&
      profile &&
      (profile.role === UserRole.ADMIN ||
        profile.uid === donation.donorUid ||
        (profile.role === UserRole.NGO && profile.accountStatus === AccountStatus.ACTIVE) ||
        (profile.role === UserRole.VOLUNTEER && profile.accountStatus === AccountStatus.ACTIVE))
    ) {
      getDonationPickupContact(donation.id).then(setPickupContact);
    }
  }, [donation, firebaseUser, profile]);

  if (!donation) return null;

  const isClaimable =
    donation.remainingQuantity > 0 &&
    (donation.status === DonationStatus.AVAILABLE ||
      donation.status === DonationStatus.PARTIALLY_CLAIMED);

  const isActiveNgo =
    profile?.role === UserRole.NGO && profile.accountStatus === AccountStatus.ACTIVE;

  const handleRequestSubmit = async (fullClaim: boolean) => {
    if (!profile || !isActiveNgo) return;
    const qty = fullClaim ? donation.remainingQuantity : Number(reqQuantity);
    if (qty <= 0 || qty > donation.remainingQuantity) {
      showToast('error', 'Invalid quantity', `Choose between 1 and ${donation.remainingQuantity} ${donation.quantityUnit}.`);
      return;
    }
    setSubmitting(true);
    try {
      const { pickupCode } = await submitFoodRequest({
        donation,
        ngoUid: profile.uid,
        ngoName: profile.organizationName || profile.displayName,
        requestedQuantity: qty,
        notes:
          notes.trim() ||
          (fullClaim
            ? 'Full available donation claim submitted for rapid rescue pickup.'
            : `Partial request for ${qty} ${donation.quantityUnit}.`),
      });
      showToast(
        'success',
        'Food request submitted',
        `Verification code ${pickupCode} generated. Awaiting donor confirmation.`
      );
      onRequestSubmitted?.();
      onClose();
    } catch (err) {
      showToast('error', 'Request could not be submitted', err instanceof Error ? err.message : undefined);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={donation.foodName}
      className="fixed inset-0 z-50 bg-[#1E2421]/60 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto"
    >
      <div className="bg-white border border-[#1E2421]/10 rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-2xl">
        <div className="relative h-56 sm:h-64 w-full overflow-hidden">
          <SafeImage
            src={donation.imageUrl}
            alt={donation.foodName}
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-transparent" />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close details"
            className="absolute top-4 right-4 w-9 h-9 rounded-full bg-white/95 text-[#1E2421] flex items-center justify-center hover:bg-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
          <div className="absolute bottom-4 left-6 right-6 text-white">
            <p className="text-xs font-mono opacity-90">
              {donation.donationCode} · {donation.category} · {donation.foodType}
              {donation.isSampleData ? ' · Sample Demonstration Data' : ''}
            </p>
            <h2 className="text-xl sm:text-2xl font-bold mt-1 leading-tight">
              {donation.foodName}
            </h2>
          </div>
        </div>

        <div className="p-6 space-y-6">
          {/* Quantitative overview */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pb-5 border-b border-[#1E2421]/10">
            <div>
              <p className="text-xs text-[#5A6560]">Remaining</p>
              <p className="text-lg font-bold text-[#1B5E3F] tabular-nums">
                {donation.remainingQuantity} / {donation.quantity} {donation.quantityUnit}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#5A6560]">Est. Meals</p>
              <p className="text-lg font-bold text-[#1E2421] tabular-nums">
                {donation.estimatedMeals} people
              </p>
            </div>
            <div>
              <p className="text-xs text-[#5A6560]">Status</p>
              <p className="text-sm font-semibold text-[#1E2421] mt-1">
                {formatStatusLabel(donation.status)}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#5A6560]">Donor</p>
              <p className="text-sm font-semibold text-[#1E2421] mt-1 truncate">
                {donation.donorName}
              </p>
            </div>
          </div>

          <p className="text-sm text-[#1E2421] leading-relaxed">{donation.description}</p>

          {/* Food Safety & Logistics Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-[#FAF7F0] rounded-xl p-4 border border-[#1E2421]/8 text-xs">
            <div className="space-y-2.5">
              <div className="flex items-start gap-2">
                <Clock className="w-4 h-4 text-[#1B5E3F] shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-[#1E2421]">Preparation & Safe Window</p>
                  <p className="text-[#5A6560] font-mono mt-0.5">
                    Prepared: {donation.preparationDatetime.replace('T', ' ')}
                  </p>
                  <p className="text-[#5A6560] font-mono">
                    Pickup By: {donation.pickupDeadline.replace('T', ' ')}
                  </p>
                  <p className="text-[#B95519] font-mono font-medium">
                    Consume Before: {donation.lastSafeConsumptionDatetime.replace('T', ' ')}
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-2">
                <ShieldCheck className="w-4 h-4 text-[#1B5E3F] shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-[#1E2421]">Storage & Safety Declaration</p>
                  <p className="text-[#5A6560] mt-0.5">{donation.storageConditions}</p>
                  <p className="text-[#1B5E3F] font-medium mt-0.5">
                    Donor certified safe, unserved surplus food.
                  </p>
                </div>
              </div>
            </div>

            <div className="space-y-2.5">
              <div className="flex items-start gap-2">
                <MapPin className="w-4 h-4 text-[#D96B27] shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-[#1E2421]">Pickup Location</p>
                  <p className="text-[#5A6560] mt-0.5">
                    {pickupContact
                      ? pickupContact.pickupAddress
                      : `${donation.pickupArea}, ${donation.city} - ${donation.pinCode}`}
                  </p>
                  {donation.additionalInstructions && (
                    <p className="text-[#5A6560] mt-1">
                      Note: {donation.additionalInstructions}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-[#D96B27] shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-[#1E2421]">Allergen Information</p>
                  <p className="text-[#5A6560] mt-0.5">{donation.allergenInfo || 'None declared'}</p>
                </div>
              </div>

              {pickupContact && (
                <div className="flex items-start gap-2 pt-1">
                  <Phone className="w-4 h-4 text-[#1B5E3F] shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold text-[#1E2421]">Verified Pickup Contact</p>
                    <p className="text-[#5A6560] mt-0.5">
                      {pickupContact.contactPerson} ·{' '}
                      <span className="font-mono">{pickupContact.contactNumber}</span>
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Action Block for Verified NGOs or Guest Prompt */}
          {isClaimable && isActiveNgo ? (
            <div className="pt-2 space-y-4 border-t border-[#1E2421]/10">
              <h3 className="text-sm font-semibold text-[#1E2421]">
                Claim or Request Food (Partial Quantities Supported)
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#1E2421] mb-1">
                    Quantity ({donation.quantityUnit})
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={donation.remainingQuantity}
                    value={reqQuantity}
                    onChange={(e) => setReqQuantity(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-lg border border-[#1E2421]/15 text-sm font-mono tabular-nums"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-[#1E2421] mb-1">
                    Pickup Notes / Vehicle Info
                  </label>
                  <input
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="e.g., Insulated van arriving within 30 minutes"
                    className="w-full px-3 py-2 rounded-lg border border-[#1E2421]/15 text-sm"
                  />
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => handleRequestSubmit(true)}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#1B5E3F] text-white text-sm font-semibold hover:bg-[#13452E] cursor-pointer disabled:opacity-60"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  {submitting
                    ? 'Submitting...'
                    : `Accept Full Donation (${donation.remainingQuantity} ${donation.quantityUnit})`}
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => handleRequestSubmit(false)}
                  className="px-5 py-2.5 rounded-lg border border-[#1B5E3F] text-[#1B5E3F] text-sm font-semibold hover:bg-[#1B5E3F]/5 cursor-pointer disabled:opacity-60"
                >
                  Request Custom Quantity ({reqQuantity} {donation.quantityUnit})
                </button>
              </div>
            </div>
          ) : isClaimable && !profile ? (
            <div className="pt-4 border-t border-[#1E2421]/10 flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-[#5A6560]">
                Sign in with an approved NGO account to request pickup and view protected donor contact details.
              </p>
              <Link
                to="/signup?role=ngo"
                className="px-4 py-2 rounded-lg bg-[#1B5E3F] text-white text-xs font-semibold hover:bg-[#13452E]"
              >
                Register as NGO
              </Link>
            </div>
          ) : isClaimable && profile?.role === UserRole.NGO && profile.accountStatus !== AccountStatus.ACTIVE ? (
            <div className="p-3.5 rounded-lg bg-[#D96B27]/10 text-xs text-[#B95519]">
              Your NGO account is currently <strong>{formatStatusLabel(profile.accountStatus)}</strong>. You can request donations as soon as an administrator approves your organization.
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
};
