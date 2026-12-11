import React, { useCallback, useEffect, useState } from 'react';
import {
  LayoutDashboard,
  PlusCircle,
  Package,
  Inbox,
  CheckSquare,
  Truck,
  History,
  Bell,
  UserCircle,
  ShieldCheck,
  Edit3,
  Trash2,
  RefreshCw,
  CheckCircle2,
  Clock,
  ExternalLink,
  MapPin,
  Navigation,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { collection, getDocs, limit, query, where } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { DashboardLayout, SidebarNavItem } from '../components/DashboardLayout';
import { AccountProfilePanel } from '../components/AccountProfilePanel';
import { NotificationsPanel } from '../components/NotificationsPanel';
import { RescueMap } from '../components/RescueMap';
import { SafeImage } from '../components/SafeImage';
import {
  approveFoodRequest,
  cancelFoodDonation,
  createFoodDonation,
  markDonationDirectlyCompleted,
  rejectFoodRequest,
  updateFoodDonation,
  verifyPickupAndAdvanceCollection,
} from '../services/foodbridgeService';
import {
  AppNotification,
  CollectionStatus,
  DonationStatus,
  FOOD_CATEGORIES,
  FOOD_TYPES,
  FoodCategory,
  FoodCollection,
  FoodDonation,
  FoodRequest,
  FoodType,
  QUANTITY_UNITS,
  QuantityUnit,
  RequestStatus,
  UserRole,
  formatStatusLabel,
  getCategoryImage,
} from '../types/foodbridge';

export const DonorDashboard: React.FC = () => {
  const { profile, privateProfile } = useAuth();
  const { showToast } = useToast();

  const isIndividual = profile?.role === UserRole.INDIVIDUAL_DONOR;
  const [activeTab, setActiveTab] = useState('overview');

  const [donations, setDonations] = useState<FoodDonation[]>([]);
  const [requests, setRequests] = useState<FoodRequest[]>([]);
  const [collections, setCollections] = useState<FoodCollection[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [loading, setLoading] = useState(true);

  // Add / Edit Donation 19-field form
  const [editingId, setEditingId] = useState<string | null>(null);
  const [foodName, setFoodName] = useState('');
  const [category, setCategory] = useState<FoodCategory>('Cooked Meals');
  const [description, setDescription] = useState('');
  const [foodType, setFoodType] = useState<FoodType>('Vegetarian');
  const [quantity, setQuantity] = useState('30');
  const [quantityUnit, setQuantityUnit] = useState<QuantityUnit>('Plates');
  const [estimatedMeals, setEstimatedMeals] = useState('30');
  const [prepDatetime, setPrepDatetime] = useState(() =>
    new Date(Date.now() - 3600 * 1000).toISOString().slice(0, 16)
  );
  const [lastSafeDatetime, setLastSafeDatetime] = useState(() =>
    new Date(Date.now() + 5 * 3600 * 1000).toISOString().slice(0, 16)
  );
  const [pickupDeadline, setPickupDeadline] = useState(() =>
    new Date(Date.now() + 2.5 * 3600 * 1000).toISOString().slice(0, 16)
  );
  const [storageConditions, setStorageConditions] = useState(
    'Held hot at 65°C in covered food-grade containers'
  );
  const [allergenInfo, setAllergenInfo] = useState('None declared');
  const [imageUrl, setImageUrl] = useState('');
  const [pickupAddress, setPickupAddress] = useState(privateProfile?.fullAddress || '');
  const [pickupArea, setPickupArea] = useState(profile?.serviceAreas || profile?.city || '');
  const [city, setCity] = useState(profile?.city || 'Hyderabad');
  const [pinCode, setPinCode] = useState(privateProfile?.pinCode || '500034');
  const [contactPerson, setContactPerson] = useState(profile?.displayName || '');
  const [contactNumber, setContactNumber] = useState(privateProfile?.phone || '');
  const [additionalInstructions, setAdditionalInstructions] = useState('');
  const [safetyDeclared, setSafetyDeclared] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Pickup code verification inputs keyed by collectionId
  const [pickupCodeInputs, setPickupCodeInputs] = useState<Record<string, string>>({});
  const [selectedTrackingId, setSelectedTrackingId] = useState<string | null>(null);
  const [historyFilter, setHistoryFilter] = useState<'ALL' | 'ACTIVE' | 'CLAIMED' | 'COMPLETED' | 'CANCELLED'>('ALL');

  const loadDonorData = useCallback(async () => {
    if (!profile) return;
    setLoading(true);
    try {
      const [donRes, reqRes, colRes, ntfRes] = await Promise.allSettled([
        getDocs(
          query(collection(db, 'donations'), where('donorUid', '==', profile.uid), limit(80))
        ),
        getDocs(
          query(collection(db, 'foodRequests'), where('donorUid', '==', profile.uid), limit(80))
        ),
        getDocs(
          query(collection(db, 'collections'), where('donorUid', '==', profile.uid), limit(80))
        ),
        getDocs(
          query(
            collection(db, 'notifications'),
            where('recipientUid', '==', profile.uid),
            limit(50)
          )
        ),
      ]);

      const getTimeMs = (ts: unknown): number => {
        if (!ts) return 0;
        if (typeof ts === 'object' && ts !== null && 'toMillis' in ts && typeof (ts as { toMillis: () => number }).toMillis === 'function') {
          return (ts as { toMillis: () => number }).toMillis();
        }
        return 0;
      };

      if (donRes.status === 'fulfilled') {
        const list = donRes.value.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<FoodDonation, 'id'>) }))
          .sort((a, b) => getTimeMs(b.createdAt) - getTimeMs(a.createdAt));
        setDonations(list);
      } else {
        console.error('Error loading donor donations:', donRes.reason);
      }

      if (reqRes.status === 'fulfilled') {
        const list = reqRes.value.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<FoodRequest, 'id'>) }))
          .sort((a, b) => getTimeMs(b.createdAt) - getTimeMs(a.createdAt));
        setRequests(list);
      } else {
        console.error('Error loading donor foodRequests:', reqRes.reason);
      }

      if (colRes.status === 'fulfilled') {
        const list = colRes.value.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<FoodCollection, 'id'>) }))
          .sort((a, b) => getTimeMs(b.createdAt) - getTimeMs(a.createdAt));
        setCollections(list);
      } else {
        console.error('Error loading donor collections:', colRes.reason);
      }

      if (ntfRes.status === 'fulfilled') {
        const list = ntfRes.value.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<AppNotification, 'id'>) }))
          .sort((a, b) => getTimeMs(b.createdAt) - getTimeMs(a.createdAt));
        setNotifications(list);
      } else {
        console.error('Error loading donor notifications:', ntfRes.reason);
      }
    } finally {
      setLoading(false);
    }
  }, [profile]);

  useEffect(() => {
    loadDonorData();
  }, [loadDonorData]);

  useEffect(() => {
    if (privateProfile && !pickupAddress) setPickupAddress(privateProfile.fullAddress || '');
    if (privateProfile && !contactNumber) setContactNumber(privateProfile.phone || '');
    if (privateProfile && !pinCode) setPinCode(privateProfile.pinCode || '500034');
  }, [privateProfile, pickupAddress, contactNumber, pinCode]);

  if (!profile) return null;

  const resetForm = () => {
    setEditingId(null);
    setFoodName('');
    setDescription('');
    setQuantity('30');
    setEstimatedMeals('30');
    setAllergenInfo('None declared');
    setImageUrl('');
    setAdditionalInstructions('');
    setSafetyDeclared(false);
  };

  const handlePublishDonation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!safetyDeclared) {
      showToast(
        'warning',
        'Food safety declaration required',
        'Confirm that the surplus food is unserved, unspoiled, and within its safe window.'
      );
      return;
    }
    if (new Date(pickupDeadline) > new Date(lastSafeDatetime)) {
      showToast(
        'error',
        'Invalid safety window',
        'Pickup deadline must be earlier than the Last Safe Consumption Time.'
      );
      return;
    }
    setSubmitting(true);
    try {
      if (editingId) {
        await updateFoodDonation(
          editingId,
          {
            foodName: foodName.trim(),
            category,
            description: description.trim(),
            foodType,
            quantity: Number(quantity),
            remainingQuantity: Number(quantity),
            quantityUnit,
            estimatedMeals: Number(estimatedMeals),
            preparationDatetime: prepDatetime,
            lastSafeConsumptionDatetime: lastSafeDatetime,
            pickupDeadline,
            storageConditions: storageConditions.trim(),
            allergenInfo: allergenInfo.trim(),
            imageUrl: imageUrl.trim() || getCategoryImage(category),
            pickupArea: pickupArea.trim() || city.trim(),
            city: city.trim(),
            pinCode: pinCode.trim(),
            additionalInstructions: additionalInstructions.trim(),
          },
          {
            pickupAddress: pickupAddress.trim(),
            contactPerson: contactPerson.trim(),
            contactNumber: contactNumber.trim(),
          }
        );
        showToast('success', 'Donation updated');
      } else {
        const res = await createFoodDonation({
          donorUid: profile.uid,
          donorName: profile.organizationName || profile.displayName,
          donorRole: isIndividual ? 'INDIVIDUAL_DONOR' : 'ORG_DONOR',
          foodName,
          category,
          description,
          foodType,
          quantity: Number(quantity),
          quantityUnit,
          estimatedMeals: Number(estimatedMeals),
          preparationDatetime: prepDatetime,
          lastSafeConsumptionDatetime: lastSafeDatetime,
          pickupDeadline,
          storageConditions,
          allergenInfo,
          safetyDeclared: true,
          imageUrl: imageUrl.trim() || getCategoryImage(category),
          pickupAddress: pickupAddress.trim() || `${pickupArea}, ${city}`,
          pickupArea: pickupArea.trim() || city.trim(),
          city: city.trim(),
          pinCode: pinCode.trim() || '500001',
          latitude: profile.latitude || 17.385,
          longitude: profile.longitude || 78.4867,
          contactPerson: contactPerson.trim() || profile.displayName,
          contactNumber: contactNumber.trim() || '+91-00000-00000',
          additionalInstructions,
        });
        showToast(
          'success',
          `Donation ${res.donationCode} Published`,
          'Verified NGOs can now inspect and request this surplus food.'
        );
      }
      resetForm();
      await loadDonorData();
      setActiveTab('my-donations');
    } catch (err) {
      showToast('error', 'Failed to publish donation', err instanceof Error ? err.message : undefined);
    } finally {
      setSubmitting(false);
    }
  };

  const startEditDonation = (d: FoodDonation) => {
    setEditingId(d.id);
    setFoodName(d.foodName);
    setCategory(d.category);
    setDescription(d.description);
    setFoodType(d.foodType);
    setQuantity(String(d.quantity));
    setQuantityUnit(d.quantityUnit);
    setEstimatedMeals(String(d.estimatedMeals));
    setPrepDatetime(d.preparationDatetime);
    setLastSafeDatetime(d.lastSafeConsumptionDatetime);
    setPickupDeadline(d.pickupDeadline);
    setStorageConditions(d.storageConditions);
    setAllergenInfo(d.allergenInfo);
    setImageUrl(d.imageUrl);
    setPickupArea(d.pickupArea);
    setCity(d.city);
    setPinCode(d.pinCode);
    setAdditionalInstructions(d.additionalInstructions);
    setSafetyDeclared(true);
    setActiveTab('add-donation');
  };

  const handleCancelDonation = async (id: string) => {
    try {
      await cancelFoodDonation(id);
      showToast('success', 'Donation cancelled');
      loadDonorData();
    } catch (err) {
      showToast('error', 'Could not cancel donation', err instanceof Error ? err.message : undefined);
    }
  };

  const handleApproveRequest = async (req: FoodRequest) => {
    try {
      const collectionId = await approveFoodRequest({
        request: req,
        approvedQuantity: req.requestedQuantity,
      });
      showToast(
        'success',
        `Accepted ${req.ngoName}`,
        `Pickup code ${req.pickupCode} issued. Opening Collection Tracking & Donor-to-Collector route map.`
      );
      setSelectedTrackingId(collectionId);
      setActiveTab('tracking');
      await loadDonorData();
    } catch (err) {
      showToast('error', 'Approval failed', err instanceof Error ? err.message : undefined);
    }
  };

  const handleRejectRequest = async (req: FoodRequest) => {
    try {
      await rejectFoodRequest(req, 'Unable to allocate requested batch at this time.');
      showToast('warning', 'Request declined');
      loadDonorData();
    } catch (err) {
      showToast('error', 'Could not decline request', err instanceof Error ? err.message : undefined);
    }
  };

  const handleVerifyPickup = async (col: FoodCollection) => {
    const code = pickupCodeInputs[col.id] || '';
    try {
      await verifyPickupAndAdvanceCollection({
        collectionRecord: col,
        enteredCode: code,
        actorUid: profile.uid,
        remarks: `Handover confirmed by donor using code ${code.toUpperCase()}.`,
      });
      showToast('success', 'Pickup verified', `${col.foodName} handed over to ${col.ngoName}.`);
      loadDonorData();
    } catch (err) {
      showToast('error', 'Verification failed', err instanceof Error ? err.message : undefined);
    }
  };

  const handleDirectComplete = async (d: FoodDonation) => {
    try {
      await markDonationDirectlyCompleted(d.id);
      showToast(
        'success',
        'Donation marked completed',
        `${d.foodName} (${d.donationCode}) has been recorded as handed over in your Donation History.`
      );
      loadDonorData();
    } catch (err) {
      showToast('error', 'Could not update donation', err instanceof Error ? err.message : undefined);
    }
  };

  const pendingRequests = requests.filter((r) => r.status === RequestStatus.REQUEST_SUBMITTED);
  const acceptedRequests = requests.filter(
    (r) => r.status === RequestStatus.ACCEPTED || r.status === RequestStatus.COMPLETED
  );
  const activeDonations = donations.filter(
    (d) =>
      d.status === DonationStatus.AVAILABLE || d.status === DonationStatus.PARTIALLY_CLAIMED
  );
  const claimedOrCompletedDonations = donations.filter(
    (d) =>
      d.status === DonationStatus.PARTIALLY_CLAIMED ||
      d.status === DonationStatus.FULLY_CLAIMED ||
      d.status === DonationStatus.COMPLETED
  );
  const completedDonations = donations.filter((d) => d.status === DonationStatus.COMPLETED);
  const totalMealsDonated = donations.reduce((sum, d) => sum + (d.estimatedMeals || 0), 0);

  const filteredHistoryDonations = donations.filter((d) => {
    if (historyFilter === 'ALL') return true;
    if (historyFilter === 'ACTIVE') {
      return d.status === DonationStatus.AVAILABLE || d.status === DonationStatus.PARTIALLY_CLAIMED;
    }
    if (historyFilter === 'CLAIMED') {
      return d.status === DonationStatus.PARTIALLY_CLAIMED || d.status === DonationStatus.FULLY_CLAIMED;
    }
    if (historyFilter === 'COMPLETED') return d.status === DonationStatus.COMPLETED;
    return d.status === DonationStatus.CANCELLED || d.status === DonationStatus.EXPIRED;
  });

  const navItems: SidebarNavItem[] = [
    { id: 'overview', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'add-donation', label: editingId ? 'Edit Donation' : 'Add Food Donation', icon: PlusCircle },
    { id: 'my-donations', label: 'My Donations', icon: Package },
    {
      id: 'requests',
      label: 'Donation Requests',
      icon: Inbox,
      badgeCount: pendingRequests.length,
    },
    { id: 'accepted', label: 'Accepted Donations', icon: CheckSquare },
    { id: 'tracking', label: 'Collection Tracking', icon: Truck },
    { id: 'history', label: 'Donation History', icon: History },
    {
      id: 'notifications',
      label: 'Notifications',
      icon: Bell,
      badgeCount: notifications.filter((n) => !n.read).length,
    },
    { id: 'profile', label: 'Profile', icon: UserCircle },
  ];

  return (
    <DashboardLayout
      theme={isIndividual ? 'cream' : 'forest'}
      workspaceTitle={isIndividual ? 'Individual Food Donor' : 'Kitchen & Organization Donor'}
      navItems={navItems}
      activeTab={activeTab}
      onSelectTab={(tab) => {
        setActiveTab(tab);
        if (['overview', 'my-donations', 'requests', 'accepted', 'tracking', 'history', 'notifications'].includes(tab)) {
          loadDonorData();
        }
      }}
      headerAction={
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => loadDonorData()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#1E2421]/15 bg-white text-[#1E2421] text-xs font-semibold hover:border-[#1B5E3F] cursor-pointer whitespace-nowrap disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <button
            type="button"
            onClick={() => {
              resetForm();
              setActiveTab('add-donation');
            }}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-white text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 ${
              isIndividual
                ? 'bg-[#D96B27] hover:bg-[#B95519]'
                : 'bg-[#1B5E3F] hover:bg-[#13452E]'
            }`}
          >
            <PlusCircle className="w-4 h-4" />
            Donate Surplus Food
          </button>
        </div>
      }
    >
      {/* OVERVIEW TAB */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          <div
            className={`rounded-2xl p-6 border ${
              isIndividual
                ? 'bg-[#FAF7F0] border-[#D96B27]/25'
                : 'bg-[#13452E] text-white border-[#13452E]'
            }`}
          >
            <p
              className={`text-xs font-medium ${
                isIndividual ? 'text-[#D96B27]' : 'text-white/75'
              }`}
            >
              {isIndividual ? 'Community Kitchen Sharing' : 'Commercial Surplus Rescue Operations'}
            </p>
            <h1 className="text-2xl font-bold mt-1">
              Welcome back, {profile.organizationName || profile.displayName}
            </h1>
            <p
              className={`text-sm mt-1.5 max-w-2xl ${
                isIndividual ? 'text-[#5A6560]' : 'text-white/80'
              }`}
            >
              {isIndividual
                ? 'Share fresh home-prepared meals, event extras, or sealed groceries directly with verified local NGOs.'
                : 'Log end-of-service kitchen surplus with FSSAI time-temperature metadata, approve NGO claims, and verify gate handovers.'}
            </p>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-6 gap-4">
            {[
              { label: 'Total Donations', val: donations.length },
              { label: 'Active Listings', val: activeDonations.length },
              { label: 'Pending Requests', val: pendingRequests.length },
              { label: 'Accepted Claims', val: acceptedRequests.length },
              { label: 'Completed Rescues', val: completedDonations.length },
              { label: 'Est. Meals Shared', val: totalMealsDonated },
            ].map((kpi) => (
              <div
                key={kpi.label}
                className="bg-white border border-[#1E2421]/10 rounded-xl p-4"
              >
                <p className="text-xs text-[#5A6560]">{kpi.label}</p>
                <p className="text-2xl font-bold text-[#1B5E3F] tabular-nums mt-1 font-display">
                  {loading ? '—' : kpi.val.toLocaleString()}
                </p>
              </div>
            ))}
          </div>

          {/* Actionable Pending Requests Preview */}
          <div className="bg-white border border-[#1E2421]/10 rounded-xl p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-bold text-[#1E2421]">
                Pending NGO Requests ({pendingRequests.length})
              </h2>
              <button
                type="button"
                onClick={() => setActiveTab('requests')}
                className="text-xs font-semibold text-[#1B5E3F] hover:underline cursor-pointer"
              >
                Manage All Requests
              </button>
            </div>
            {pendingRequests.length === 0 ? (
              <p className="text-sm text-[#5A6560]">
                No pending NGO requests right now. Publish a surplus donation to notify verified recovery partners.
              </p>
            ) : (
              <div className="divide-y divide-[#1E2421]/8">
                {pendingRequests.slice(0, 4).map((req) => (
                  <div
                    key={req.id}
                    className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div>
                      <p className="text-sm font-semibold text-[#1E2421]">
                        {req.ngoName} · requested {req.requestedQuantity} {req.quantityUnit}
                      </p>
                      <p className="text-xs text-[#5A6560]">
                        {req.foodName} ({req.donationCode}) — {req.notes}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleApproveRequest(req)}
                        className="px-3.5 py-2 rounded-lg bg-[#1B5E3F] text-white text-xs font-semibold cursor-pointer"
                      >
                        Approve & Issue Code
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRejectRequest(req)}
                        className="px-3 py-2 rounded-lg border border-[#1E2421]/15 text-xs font-medium text-[#5A6560] cursor-pointer"
                      >
                        Decline
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ADD / EDIT FOOD DONATION FORM (ALL 19 REQUIRED FIELDS + FOOD SAFETY DECLARATION) */}
      {activeTab === 'add-donation' && (
        <form
          onSubmit={handlePublishDonation}
          className="bg-white border border-[#1E2421]/10 rounded-2xl p-6 sm:p-8 max-w-4xl space-y-6"
        >
          <div className="pb-4 border-b border-[#1E2421]/10">
            <h1 className="text-xl font-bold text-[#1E2421]">
              {editingId ? 'Edit Surplus Food Listing' : 'Publish Surplus Food Donation'}
            </h1>
            <p className="text-xs text-[#5A6560] mt-1">
              Provide accurate preparation times, storage conditions, and allergen disclosures so verified NGOs can rescue food safely.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[#1E2421] mb-1">1. Food Name *</label>
              <input
                type="text"
                required
                value={foodName}
                onChange={(e) => setFoodName(e.target.value)}
                placeholder="e.g., Steamed Vegetable Pulao & Raita"
                className="w-full px-3.5 py-2 rounded-lg border border-[#1E2421]/15 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#1E2421] mb-1">2. Food Category *</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as FoodCategory)}
                className="w-full px-3 py-2 rounded-lg border border-[#1E2421]/15 text-sm bg-white"
              >
                {FOOD_CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-3">
              <label className="block text-xs font-medium text-[#1E2421] mb-1">3. Food Description *</label>
              <textarea
                rows={2}
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe dishes, packaging type, and unserved kitchen batch details..."
                className="w-full px-3.5 py-2 rounded-lg border border-[#1E2421]/15 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#1E2421] mb-1">4. Food Type *</label>
              <select
                value={foodType}
                onChange={(e) => setFoodType(e.target.value as FoodType)}
                className="w-full px-3 py-2 rounded-lg border border-[#1E2421]/15 text-sm bg-white"
              >
                {FOOD_TYPES.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#1E2421] mb-1">5. Food Quantity *</label>
              <input
                type="number"
                required
                min={1}
                value={quantity}
                onChange={(e) => {
                  setQuantity(e.target.value);
                  if (!editingId) setEstimatedMeals(e.target.value);
                }}
                className="w-full px-3.5 py-2 rounded-lg border border-[#1E2421]/15 text-sm tabular-nums"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#1E2421] mb-1">6. Quantity Unit *</label>
              <select
                value={quantityUnit}
                onChange={(e) => setQuantityUnit(e.target.value as QuantityUnit)}
                className="w-full px-3 py-2 rounded-lg border border-[#1E2421]/15 text-sm bg-white"
              >
                {QUANTITY_UNITS.map((u) => (
                  <option key={u} value={u}>{u}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#1E2421] mb-1">
                7. People It Can Serve *
              </label>
              <input
                type="number"
                required
                min={1}
                value={estimatedMeals}
                onChange={(e) => setEstimatedMeals(e.target.value)}
                className="w-full px-3.5 py-2 rounded-lg border border-[#1E2421]/15 text-sm tabular-nums"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#1E2421] mb-1">
                8. Preparation Date & Time *
              </label>
              <input
                type="datetime-local"
                required
                value={prepDatetime}
                onChange={(e) => setPrepDatetime(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[#1E2421]/15 text-sm font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#1E2421] mb-1">
                9. Last Safe Consumption Time *
              </label>
              <input
                type="datetime-local"
                required
                value={lastSafeDatetime}
                onChange={(e) => setLastSafeDatetime(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[#1E2421]/15 text-sm font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#1E2421] mb-1">
                10. Pickup Deadline *
              </label>
              <input
                type="datetime-local"
                required
                value={pickupDeadline}
                onChange={(e) => setPickupDeadline(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[#1E2421]/15 text-sm font-mono"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[#1E2421] mb-1">
                11. Storage Conditions *
              </label>
              <input
                type="text"
                required
                value={storageConditions}
                onChange={(e) => setStorageConditions(e.target.value)}
                placeholder="e.g., Hot-held at 65°C / Refrigerated at 4°C / Sealed dry pantry"
                className="w-full px-3.5 py-2 rounded-lg border border-[#1E2421]/15 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#1E2421] mb-1">
                12. Allergen Information
              </label>
              <input
                type="text"
                value={allergenInfo}
                onChange={(e) => setAllergenInfo(e.target.value)}
                placeholder="Dairy, peanuts, gluten, none..."
                className="w-full px-3.5 py-2 rounded-lg border border-[#1E2421]/15 text-sm"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[#1E2421] mb-1">
                13. Food Photo URL (Optional — category photo used automatically if blank)
              </label>
              <input
                type="url"
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                placeholder="https://... (optional verified image URL)"
                className="w-full px-3.5 py-2 rounded-lg border border-[#1E2421]/15 text-sm"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[#1E2421] mb-1">
                14. Full Pickup Street Address (Protected) *
              </label>
              <input
                type="text"
                required
                value={pickupAddress}
                onChange={(e) => setPickupAddress(e.target.value)}
                placeholder="Building / gate / street address"
                className="w-full px-3.5 py-2 rounded-lg border border-[#1E2421]/15 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#1E2421] mb-1">
                Neighborhood / Area (Public Map Pin) *
              </label>
              <input
                type="text"
                required
                value={pickupArea}
                onChange={(e) => setPickupArea(e.target.value)}
                placeholder="e.g., Banjara Hills Road No. 12"
                className="w-full px-3.5 py-2 rounded-lg border border-[#1E2421]/15 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#1E2421] mb-1">15. City *</label>
              <input
                type="text"
                required
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full px-3.5 py-2 rounded-lg border border-[#1E2421]/15 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#1E2421] mb-1">16. PIN Code *</label>
              <input
                type="text"
                required
                value={pinCode}
                onChange={(e) => setPinCode(e.target.value)}
                className="w-full px-3.5 py-2 rounded-lg border border-[#1E2421]/15 text-sm font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#1E2421] mb-1">
                17. Contact Person *
              </label>
              <input
                type="text"
                required
                value={contactPerson}
                onChange={(e) => setContactPerson(e.target.value)}
                className="w-full px-3.5 py-2 rounded-lg border border-[#1E2421]/15 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#1E2421] mb-1">
                18. Contact Number (Protected) *
              </label>
              <input
                type="tel"
                required
                value={contactNumber}
                onChange={(e) => setContactNumber(e.target.value)}
                className="w-full px-3.5 py-2 rounded-lg border border-[#1E2421]/15 text-sm font-mono"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[#1E2421] mb-1">
                19. Additional Pickup Instructions
              </label>
              <input
                type="text"
                value={additionalInstructions}
                onChange={(e) => setAdditionalInstructions(e.target.value)}
                placeholder="e.g., Bring stainless vessels; enter through kitchen service gate"
                className="w-full px-3.5 py-2 rounded-lg border border-[#1E2421]/15 text-sm"
              />
            </div>
          </div>

          {/* Mandatory Food Safety & FSSAI Declaration */}
          <div className="p-4 rounded-xl bg-[#FAF7F0] border border-[#1B5E3F]/25">
            <label className="flex items-start gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={safetyDeclared}
                onChange={(e) => setSafetyDeclared(e.target.checked)}
                className="mt-1 rounded border-[#1B5E3F] text-[#1B5E3F]"
              />
              <span className="text-xs text-[#1E2421] leading-relaxed">
                <strong className="inline-flex items-center gap-1 text-[#1B5E3F]">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Mandatory Food Safety & FSSAI Surplus Declaration:
                </strong>{' '}
                I certify that this food is completely unserved (never plate leftovers), unspoiled, uncontaminated, handled under hygienic conditions, and falls safely within its stated safe consumption window.
              </span>
            </label>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="submit"
              disabled={submitting}
              className="px-6 py-3 rounded-lg bg-[#1B5E3F] text-white text-sm font-semibold hover:bg-[#13452E] cursor-pointer disabled:opacity-60"
            >
              {submitting
                ? 'Saving...'
                : editingId
                ? 'Update Donation'
                : 'Publish Food Donation'}
            </button>
            {editingId && (
              <button
                type="button"
                onClick={() => {
                  resetForm();
                  setActiveTab('my-donations');
                }}
                className="px-4 py-3 rounded-lg border border-[#1E2421]/15 text-sm text-[#5A6560] cursor-pointer"
              >
                Cancel Edit
              </button>
            )}
          </div>
        </form>
      )}

      {/* MY DONATIONS */}
      {activeTab === 'my-donations' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h1 className="text-xl font-bold text-[#1E2421]">My Food Donations ({donations.length})</h1>
          </div>
          {donations.length === 0 ? (
            <div className="bg-white border border-[#1E2421]/10 rounded-xl p-10 text-center">
              <p className="text-sm text-[#5A6560]">You have not published any food donations yet.</p>
              <button
                type="button"
                onClick={() => setActiveTab('add-donation')}
                className="mt-4 px-5 py-2.5 rounded-lg bg-[#1B5E3F] text-white text-xs font-semibold cursor-pointer"
              >
                Publish Your First Donation
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {donations.map((d) => {
                const canEdit = d.status === DonationStatus.AVAILABLE;
                return (
                  <div
                    key={d.id}
                    className="bg-white border border-[#1E2421]/10 rounded-xl p-4 flex gap-4"
                  >
                    <SafeImage
                      src={d.imageUrl}
                      alt={d.foodName}
                      className="w-24 h-24 rounded-lg object-cover shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <p className="text-[11px] font-mono text-[#5A6560]">
                        {d.donationCode} · {formatStatusLabel(d.status)}
                      </p>
                      <h3 className="text-sm font-bold text-[#1E2421] truncate mt-0.5">
                        {d.foodName}
                      </h3>
                      <p className="text-xs text-[#1B5E3F] font-semibold tabular-nums mt-1">
                        {d.remainingQuantity} / {d.quantity} {d.quantityUnit} remaining
                      </p>
                      <p className="text-[11px] font-mono text-[#5A6560] mt-1">
                        Pickup by: {d.pickupDeadline.replace('T', ' ')}
                      </p>
                      {canEdit && (
                        <div className="flex flex-wrap items-center gap-2 mt-3">
                          <button
                            type="button"
                            onClick={() => startEditDonation(d)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-[#1E2421]/15 text-xs font-medium text-[#1E2421] hover:border-[#1B5E3F] cursor-pointer"
                          >
                            <Edit3 className="w-3 h-3" />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDirectComplete(d)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-[#1B5E3F]/30 text-xs font-medium text-[#1B5E3F] hover:bg-[#1B5E3F]/5 cursor-pointer"
                          >
                            <CheckCircle2 className="w-3 h-3" />
                            Mark Handed Over
                          </button>
                          <button
                            type="button"
                            onClick={() => handleCancelDonation(d.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-red-200 text-xs font-medium text-red-700 hover:bg-red-50 cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                            Cancel
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* DONATION REQUESTS */}
      {activeTab === 'requests' && (
        <div className="space-y-6">
          <div className="bg-white border border-[#1E2421]/10 rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-[#1E2421]/10 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h1 className="text-base font-bold text-[#1E2421]">
                  Incoming NGO Food Requests ({requests.length})
                </h1>
                <p className="text-xs text-[#5A6560] mt-0.5">
                  Review and approve pickup requests submitted by verified NGOs for your surplus food.
                </p>
              </div>
              <button
                type="button"
                onClick={() => loadDonorData()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#1E2421]/15 text-xs font-medium text-[#1E2421] hover:border-[#1B5E3F] cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                Check for New Requests
              </button>
            </div>
            <div className="divide-y divide-[#1E2421]/8">
              {requests.map((req) => (
                <div
                  key={req.id}
                  className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div>
                    <p className="text-xs font-mono text-[#5A6560]">
                      {req.donationCode} · {formatStatusLabel(req.status)} · Pickup Code:{' '}
                      <strong className="text-[#1B5E3F]">{req.pickupCode}</strong>
                    </p>
                    <h3 className="text-sm font-bold text-[#1E2421] mt-1">
                      {req.foodName} — {req.requestedQuantity} {req.quantityUnit}
                    </h3>
                    <p className="text-xs text-[#5A6560] mt-0.5">
                      NGO: <strong className="text-[#1E2421]">{req.ngoName}</strong>
                      {req.notes ? ` · ${req.notes}` : ''}
                    </p>
                  </div>
                  {req.status === RequestStatus.REQUEST_SUBMITTED && (
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleApproveRequest(req)}
                        className="px-4 py-2 rounded-lg bg-[#1B5E3F] text-white text-xs font-semibold hover:bg-[#13452E] cursor-pointer"
                      >
                        Approve Request
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRejectRequest(req)}
                        className="px-3.5 py-2 rounded-lg border border-[#1E2421]/15 text-xs font-medium text-[#5A6560] hover:bg-red-50 hover:text-red-700 cursor-pointer"
                      >
                        Reject
                      </button>
                    </div>
                  )}
                </div>
              ))}
              {requests.length === 0 && (
                <div className="p-8 text-center space-y-2">
                  <p className="text-sm font-medium text-[#1E2421]">
                    No NGO has requested your donations yet.
                  </p>
                  <p className="text-xs text-[#5A6560] max-w-lg mx-auto leading-relaxed">
                    When an approved NGO selects one of your published donations from the Available Food board and submits a pickup request, it will appear here immediately for your approval.
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Published Donations Currently Open & Awaiting NGO Requests */}
          <div className="bg-white border border-[#1E2421]/10 rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-[#1E2421]/10 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-[#1E2421]">
                  Your Live Donations Awaiting NGO Requests ({activeDonations.length})
                </h2>
                <p className="text-xs text-[#5A6560] mt-0.5">
                  These listings are live on the public Available Food board for verified NGOs to claim.
                </p>
              </div>
              <Link
                to="/available-food"
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#1B5E3F] hover:underline"
              >
                View Public Listing
                <ExternalLink className="w-3.5 h-3.5" />
              </Link>
            </div>
            {activeDonations.length === 0 ? (
              <p className="p-6 text-center text-xs text-[#5A6560]">
                You have no open donations waiting for NGO requests right now.
              </p>
            ) : (
              <div className="divide-y divide-[#1E2421]/8">
                {activeDonations.map((d) => {
                  const reqCount = requests.filter((r) => r.donationId === d.id).length;
                  return (
                    <div
                      key={d.id}
                      className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <SafeImage
                          src={d.imageUrl}
                          alt={d.foodName}
                          className="w-12 h-12 rounded-lg object-cover shrink-0"
                        />
                        <div className="min-w-0">
                          <p className="text-[11px] font-mono text-[#5A6560]">
                            {d.donationCode} · {formatStatusLabel(d.status)} · {reqCount} NGO{' '}
                            {reqCount === 1 ? 'request' : 'requests'}
                          </p>
                          <p className="text-sm font-bold text-[#1E2421] truncate">{d.foodName}</p>
                          <p className="text-xs text-[#5A6560]">
                            {d.remainingQuantity} / {d.quantity} {d.quantityUnit} remaining ·{' '}
                            {d.pickupArea}, {d.city}
                          </p>
                        </div>
                      </div>
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#D96B27] shrink-0">
                        <Clock className="w-3.5 h-3.5" />
                        Pickup by {d.pickupDeadline.replace('T', ' ')}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ACCEPTED DONATIONS */}
      {activeTab === 'accepted' && (
        <div className="space-y-6">
          <div className="bg-white border border-[#1E2421]/10 rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-[#1E2421]/10">
              <h1 className="text-base font-bold text-[#1E2421]">
                Accepted Donations ({acceptedRequests.length})
              </h1>
              <p className="text-xs text-[#5A6560] mt-0.5">
                NGO requests you have approved, complete with 6-character pickup verification codes.
              </p>
            </div>
            <div className="divide-y divide-[#1E2421]/8">
              {acceptedRequests.map((req) => {
                const linkedCol = collections.find((c) => c.requestId === req.id);
                return (
                  <div
                    key={req.id}
                    className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div>
                      <p className="text-xs font-mono text-[#5A6560]">
                        {req.donationCode} · {formatStatusLabel(req.status)}
                        {linkedCol
                          ? ` · Collection: ${formatStatusLabel(linkedCol.collectionStatus)}`
                          : ''}
                      </p>
                      <h3 className="text-sm font-bold text-[#1E2421] mt-1">
                        {req.foodName} — {req.approvedQuantity || req.requestedQuantity}{' '}
                        {req.quantityUnit}
                      </h3>
                      <p className="text-xs text-[#5A6560] mt-0.5">
                        NGO: <strong className="text-[#1E2421]">{req.ngoName}</strong>
                        {linkedCol?.volunteerName
                          ? ` · Volunteer: ${linkedCol.volunteerName}`
                          : ' · Awaiting NGO volunteer dispatch'}
                      </p>
                    </div>
                    <div className="flex items-center gap-4 shrink-0">
                      <div className="text-right">
                        <p className="text-[11px] text-[#5A6560]">Pickup Code</p>
                        <p className="text-base font-mono font-bold text-[#D96B27] tracking-wider">
                          {req.pickupCode}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          if (linkedCol) setSelectedTrackingId(linkedCol.id);
                          setActiveTab('tracking');
                        }}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#1B5E3F] text-white text-xs font-semibold hover:bg-[#13452E] cursor-pointer"
                      >
                        <Navigation className="w-3.5 h-3.5" />
                        Track Collection & Map
                      </button>
                    </div>
                  </div>
                );
              })}

              {acceptedRequests.length === 0 && claimedOrCompletedDonations.length > 0 && (
                <>
                  {claimedOrCompletedDonations.map((d) => (
                    <div
                      key={d.id}
                      className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                    >
                      <div>
                        <p className="text-xs font-mono text-[#5A6560]">
                          {d.donationCode} · {formatStatusLabel(d.status)}
                        </p>
                        <h3 className="text-sm font-bold text-[#1E2421] mt-1">
                          {d.foodName} — {d.quantity} {d.quantityUnit} (~{d.estimatedMeals} meals)
                        </h3>
                        <p className="text-xs text-[#5A6560] mt-0.5">
                          {d.pickupArea}, {d.city} · Direct donor handover recorded
                        </p>
                      </div>
                      <span className="text-xs font-semibold text-[#1B5E3F]">
                        {formatStatusLabel(d.status)}
                      </span>
                    </div>
                  ))}
                </>
              )}

              {acceptedRequests.length === 0 && claimedOrCompletedDonations.length === 0 && (
                <div className="p-8 text-center space-y-3">
                  <p className="text-sm font-medium text-[#1E2421]">
                    No donations have been accepted by an NGO yet.
                  </p>
                  <p className="text-xs text-[#5A6560] max-w-lg mx-auto leading-relaxed">
                    You currently have <strong>{activeDonations.length}</strong> active{' '}
                    {activeDonations.length === 1 ? 'listing' : 'listings'} live for verified NGOs.
                    Once an NGO submits a request and you click <strong>Approve Request</strong> under
                    Donation Requests, the accepted handover and pickup code will appear here.
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveTab('requests')}
                    className="px-4 py-2 rounded-lg bg-[#1B5E3F] text-white text-xs font-semibold cursor-pointer"
                  >
                    Go to Donation Requests
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* COLLECTION TRACKING WITH DONOR -> FOOD COLLECTOR MAP & PICKUP CODE VERIFICATION */}
      {activeTab === 'tracking' && (() => {
        const trackedCollection =
          collections.find((c) => c.id === selectedTrackingId) || collections[0] || null;
        const trackingSteps: { key: CollectionStatus; label: string }[] = [
          { key: CollectionStatus.ACCEPTED, label: 'Accepted' },
          { key: CollectionStatus.READY_FOR_PICKUP, label: 'Ready' },
          { key: CollectionStatus.PICKED_UP, label: 'Picked Up' },
          { key: CollectionStatus.IN_TRANSIT, label: 'In Transit' },
          { key: CollectionStatus.DELIVERED_TO_NGO, label: 'Delivered' },
          { key: CollectionStatus.COMPLETED, label: 'Completed' },
        ];
        const getStepIdx = (status: CollectionStatus) => {
          if (status === CollectionStatus.DISTRIBUTED) return 4;
          const idx = trackingSteps.findIndex((s) => s.key === status);
          return idx === -1 ? 0 : idx;
        };

        return (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h1 className="text-xl font-bold text-[#1E2421]">
                  Live Collection Tracking & Route Map ({collections.length})
                </h1>
                <p className="text-xs text-[#5A6560] mt-0.5">
                  Track every accepted donation from your pickup point to the food collector and verify handovers.
                </p>
              </div>
            </div>

            {trackedCollection && (
              <div className="space-y-2">
                <div className="bg-white border border-[#1B5E3F]/20 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-3 text-xs">
                    <span className="font-bold text-[#1E2421]">
                      Active Route: {trackedCollection.foodName} ({trackedCollection.donationCode})
                    </span>
                    <span className="inline-flex items-center gap-1 text-[#D96B27] font-medium">
                      <MapPin className="w-3.5 h-3.5" />
                      Donor: {trackedCollection.pickupLocation}
                    </span>
                    <span className="text-[#5A6560]">→</span>
                    <span className="inline-flex items-center gap-1 text-[#1B5E3F] font-medium">
                      <Navigation className="w-3.5 h-3.5" />
                      Food Collector: {trackedCollection.ngoName} ({trackedCollection.deliveryLocation})
                    </span>
                  </div>
                  <span className="text-xs font-mono font-bold text-[#D96B27]">
                    Code: {trackedCollection.pickupCode}
                  </span>
                </div>

                <RescueMap
                  donations={[]}
                  heightClass="h-[380px]"
                  routePoints={{
                    pickupLat: trackedCollection.pickupLat || profile.latitude || 17.385,
                    pickupLng: trackedCollection.pickupLng || profile.longitude || 78.4867,
                    pickupLabel: `${trackedCollection.donorName} — ${trackedCollection.pickupLocation}`,
                    deliveryLat:
                      trackedCollection.deliveryLat ||
                      (trackedCollection.pickupLat || 17.385) + 0.015,
                    deliveryLng:
                      trackedCollection.deliveryLng ||
                      (trackedCollection.pickupLng || 78.4867) - 0.012,
                    deliveryLabel: `${trackedCollection.ngoName} — ${trackedCollection.deliveryLocation}`,
                  }}
                />
              </div>
            )}

            {collections.map((col) => {
              const awaitingPickup =
                col.collectionStatus === CollectionStatus.ACCEPTED ||
                col.collectionStatus === CollectionStatus.READY_FOR_PICKUP;
              const isSelectedOnMap = trackedCollection?.id === col.id;
              const currentStep = getStepIdx(col.collectionStatus);

              return (
                <div
                  key={col.id}
                  className={`bg-white border rounded-xl p-5 space-y-4 ${
                    isSelectedOnMap ? 'border-[#1B5E3F]/50 ring-1 ring-[#1B5E3F]/15' : 'border-[#1E2421]/10'
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="text-xs font-mono text-[#5A6560]">
                        {col.donationCode} · Status:{' '}
                        <strong className="text-[#1B5E3F]">
                          {formatStatusLabel(col.collectionStatus)}
                        </strong>
                      </p>
                      <h3 className="text-base font-bold text-[#1E2421] mt-1">{col.foodName}</h3>
                      <p className="text-xs text-[#5A6560] mt-0.5">
                        Food Collector (NGO): <strong className="text-[#1E2421]">{col.ngoName}</strong> · Qty:{' '}
                        {col.collectedQuantity} {col.quantityUnit} · Volunteer:{' '}
                        {col.volunteerName || 'Pending NGO assignment'}
                      </p>
                      <p className="text-xs text-[#5A6560] mt-0.5">
                        Route: <span className="text-[#D96B27] font-medium">{col.pickupLocation}</span> →{' '}
                        <span className="text-[#1B5E3F] font-medium">{col.deliveryLocation}</span>
                      </p>
                      {col.vehicleDetails && (
                        <p className="text-xs text-[#5A6560]">
                          Vehicle: {col.vehicleDetails} · Scheduled: {col.pickupDate} {col.pickupTime}
                        </p>
                      )}
                    </div>
                    <div className="flex items-start gap-3">
                      <button
                        type="button"
                        onClick={() => setSelectedTrackingId(col.id)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer border ${
                          isSelectedOnMap
                            ? 'bg-[#1B5E3F] text-white border-[#1B5E3F]'
                            : 'bg-white text-[#1E2421] border-[#1E2421]/15 hover:border-[#1B5E3F]'
                        }`}
                      >
                        <MapPin className="w-3.5 h-3.5" />
                        {isSelectedOnMap ? 'Showing on Map' : 'Show on Map'}
                      </button>
                      <div className="text-right">
                        <p className="text-[11px] text-[#5A6560]">Pickup Code</p>
                        <p className="text-lg font-mono font-bold text-[#D96B27] tracking-wider">
                          {col.pickupCode}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Live 6-stage rescue progress strip */}
                  <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 pt-2">
                    {trackingSteps.map((st, idx) => {
                      const reached = idx <= currentStep;
                      return (
                        <div
                          key={st.key}
                          className={`rounded-lg px-2.5 py-1.5 text-center text-[11px] font-semibold border ${
                            reached
                              ? 'bg-[#1B5E3F]/10 border-[#1B5E3F]/30 text-[#1B5E3F]'
                              : 'bg-[#FAF7F0] border-[#1E2421]/8 text-[#5A6560]'
                          }`}
                        >
                          {idx + 1}. {st.label}
                        </div>
                      );
                    })}
                  </div>

                  {awaitingPickup && (
                    <div className="pt-3 border-t border-[#1E2421]/8 flex flex-wrap items-center gap-3">
                      <input
                        type="text"
                        value={pickupCodeInputs[col.id] || ''}
                        onChange={(e) =>
                          setPickupCodeInputs((prev) => ({ ...prev, [col.id]: e.target.value }))
                        }
                        placeholder="Enter 6-char code shown by collector"
                        className="px-3.5 py-2 rounded-lg border border-[#1E2421]/15 text-xs font-mono uppercase w-64"
                      />
                      <button
                        type="button"
                        onClick={() => handleVerifyPickup(col)}
                        className="px-4 py-2 rounded-lg bg-[#1B5E3F] text-white text-xs font-semibold cursor-pointer"
                      >
                        Verify Code & Confirm Pickup
                      </button>
                    </div>
                  )}
                </div>
              );
            })}

            {collections.length === 0 && (
              <div className="bg-white border border-[#1E2421]/10 rounded-xl p-10 text-center space-y-2">
                <p className="text-sm font-medium text-[#1E2421]">No active collections in transit yet.</p>
                <p className="text-xs text-[#5A6560]">
                  Once you approve an NGO request under Donation Requests, live collection tracking and the Donor-to-Collector route map will open here automatically.
                </p>
              </div>
            )}
          </div>
        );
      })()}

      {/* DONATION HISTORY (ALL PUBLISHED, CLAIMED, COMPLETED & CANCELLED DONATIONS) */}
      {activeTab === 'history' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h1 className="text-xl font-bold text-[#1E2421]">
                Donation History ({donations.length})
              </h1>
              <p className="text-xs text-[#5A6560] mt-0.5">
                Complete ledger of every food donation you have published, its rescue status, and NGO handovers.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'ALL', label: `All (${donations.length})` },
                  { id: 'ACTIVE', label: `Active (${activeDonations.length})` },
                  { id: 'CLAIMED', label: 'Claimed' },
                  { id: 'COMPLETED', label: `Completed (${completedDonations.length})` },
                  { id: 'CANCELLED', label: 'Cancelled' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setHistoryFilter(f.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer border ${
                    historyFilter === f.id
                      ? 'bg-[#1B5E3F] text-white border-[#1B5E3F]'
                      : 'bg-white text-[#5A6560] border-[#1E2421]/15 hover:border-[#1B5E3F]'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {filteredHistoryDonations.length === 0 ? (
            <div className="bg-white border border-[#1E2421]/10 rounded-xl p-10 text-center space-y-3">
              <p className="text-sm text-[#5A6560]">
                {donations.length === 0
                  ? 'You have not published any food donations yet.'
                  : 'No donations match the selected filter.'}
              </p>
              {donations.length === 0 && (
                <button
                  type="button"
                  onClick={() => setActiveTab('add-donation')}
                  className="px-5 py-2.5 rounded-lg bg-[#1B5E3F] text-white text-xs font-semibold cursor-pointer"
                >
                  Publish Your First Donation
                </button>
              )}
            </div>
          ) : (
            <div className="bg-white border border-[#1E2421]/10 rounded-xl divide-y divide-[#1E2421]/8">
              {filteredHistoryDonations.map((d) => {
                const linkedRequests = requests.filter((r) => r.donationId === d.id);
                const linkedCollections = collections.filter((c) => c.donationId === d.id);
                const canDirectComplete =
                  d.status === DonationStatus.AVAILABLE ||
                  d.status === DonationStatus.PARTIALLY_CLAIMED;

                return (
                  <div key={d.id} className="p-5 flex flex-col md:flex-row md:items-center gap-4">
                    <SafeImage
                      src={d.imageUrl}
                      alt={d.foodName}
                      className="w-20 h-20 rounded-lg object-cover shrink-0"
                    />
                    <div className="flex-1 min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-[#5A6560]">
                        <span>{d.donationCode}</span>
                        <span>·</span>
                        <span className="font-semibold text-[#1B5E3F]">
                          {formatStatusLabel(d.status)}
                        </span>
                        <span>·</span>
                        <span>{d.category}</span>
                        <span>·</span>
                        <span>{d.foodType}</span>
                      </div>
                      <h3 className="text-sm font-bold text-[#1E2421]">{d.foodName}</h3>
                      <p className="text-xs text-[#5A6560]">
                        Quantity:{' '}
                        <strong className="text-[#1E2421] tabular-nums">
                          {d.quantity} {d.quantityUnit}
                        </strong>{' '}
                        ({d.remainingQuantity} remaining) · Est.{' '}
                        <strong className="text-[#1E2421] tabular-nums">{d.estimatedMeals}</strong>{' '}
                        meals · {d.pickupArea}, {d.city}
                      </p>
                      <p className="text-[11px] font-mono text-[#5A6560]">
                        Prepared: {d.preparationDatetime.replace('T', ' ')} · Pickup By:{' '}
                        {d.pickupDeadline.replace('T', ' ')} · Safe Until:{' '}
                        {d.lastSafeConsumptionDatetime.replace('T', ' ')}
                      </p>

                      {linkedRequests.length > 0 && (
                        <div className="pt-2 flex flex-wrap gap-2">
                          {linkedRequests.map((r) => (
                            <span
                              key={r.id}
                              className="text-[11px] px-2.5 py-1 rounded-md bg-[#FAF7F0] border border-[#1E2421]/10 text-[#1E2421]"
                            >
                              NGO: <strong>{r.ngoName}</strong> ({r.requestedQuantity}{' '}
                              {r.quantityUnit}) · {formatStatusLabel(r.status)} · Code{' '}
                              <span className="font-mono font-semibold text-[#D96B27]">
                                {r.pickupCode}
                              </span>
                            </span>
                          ))}
                        </div>
                      )}

                      {linkedCollections.length > 0 && (
                        <div className="pt-1 flex flex-wrap gap-2">
                          {linkedCollections.map((c) => (
                            <span
                              key={c.id}
                              className="text-[11px] px-2.5 py-1 rounded-md bg-[#1B5E3F]/8 text-[#1B5E3F]"
                            >
                              Collection: {formatStatusLabel(c.collectionStatus)} ·{' '}
                              {c.distributedQuantity}/{c.collectedQuantity} {c.quantityUnit}{' '}
                              distributed
                              {c.volunteerName ? ` · Volunteer: ${c.volunteerName}` : ''}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    {canDirectComplete && (
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleDirectComplete(d)}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#1B5E3F]/30 text-[#1B5E3F] text-xs font-semibold hover:bg-[#1B5E3F]/5 cursor-pointer whitespace-nowrap"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Mark Handed Over
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {activeTab === 'notifications' && (
        <NotificationsPanel notifications={notifications} onRefresh={loadDonorData} />
      )}
      {activeTab === 'profile' && <AccountProfilePanel />}
    </DashboardLayout>
  );
};
