import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  LayoutDashboard,
  Utensils,
  Send,
  CheckCircle2,
  Truck,
  HeartHandshake,
  Users,
  Bike,
  History,
  Bell,
  UserCircle,
  Clock,
  MapPin,
  Search,
  AlertTriangle,
  Navigation,
} from 'lucide-react';
import { collection, getDocs, limit, query, where } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { DashboardLayout, SidebarNavItem } from '../components/DashboardLayout';
import { AccountProfilePanel } from '../components/AccountProfilePanel';
import { NotificationsPanel } from '../components/NotificationsPanel';
import { DonationDetailModal } from '../components/DonationDetailModal';
import { RescueMap } from '../components/RescueMap';
import { SafeImage } from '../components/SafeImage';
import {
  assignVolunteerToCollection,
  cancelFoodRequest,
  recordFoodDistribution,
  updateCollectionStatus,
  verifyPickupAndAdvanceCollection,
} from '../services/foodbridgeService';
import {
  AccountStatus,
  AppNotification,
  BENEFICIARY_CATEGORIES,
  BeneficiaryCategory,
  CollectionStatus,
  DonationStatus,
  FOOD_CATEGORIES,
  FOOD_TYPES,
  FoodCollection,
  FoodDistribution,
  FoodDonation,
  FoodRequest,
  RequestStatus,
  UserPublicProfile,
  UserRole,
  formatStatusLabel,
} from '../types/foodbridge';

export const NgoDashboard: React.FC = () => {
  const { profile } = useAuth();
  const { showToast } = useToast();

  const [activeTab, setActiveTab] = useState('overview');
  const [availableFood, setAvailableFood] = useState<FoodDonation[]>([]);
  const [requests, setRequests] = useState<FoodRequest[]>([]);
  const [collections, setCollections] = useState<FoodCollection[]>([]);
  const [distributions, setDistributions] = useState<FoodDistribution[]>([]);
  const [volunteers, setVolunteers] = useState<UserPublicProfile[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters for Available Food
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('ALL');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [showMap, setShowMap] = useState(false);
  const [selectedDonation, setSelectedDonation] = useState<FoodDonation | null>(null);

  // Volunteer Assignment form states keyed by collectionId
  const [selectedCollectionId, setSelectedCollectionId] = useState<string | null>(null);
  const [assignVolMap, setAssignVolMap] = useState<Record<string, string>>({});
  const [vehicleMap, setVehicleMap] = useState<Record<string, string>>({});
  const [pickupTimeMap, setPickupTimeMap] = useState<Record<string, string>>({});
  const [verifyCodeMap, setVerifyCodeMap] = useState<Record<string, string>>({});

  // Distribution form
  const [distColId, setDistColId] = useState('');
  const [distQty, setDistQty] = useState('');
  const [distPeople, setDistPeople] = useState('');
  const [distCategory, setDistCategory] = useState<BeneficiaryCategory>('Shelter Homes');
  const [distArea, setDistArea] = useState('');
  const [distDate, setDistDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [distVolName, setDistVolName] = useState('');
  const [distImage, setDistImage] = useState('');
  const [distRemarks, setDistRemarks] = useState('');
  const [submittingDist, setSubmittingDist] = useState(false);

  const loadNgoData = useCallback(async () => {
    if (!profile) return;
    setLoading(true);
    try {
      const [donSnap, reqSnap, colSnap, distSnap, volSnap, ntfSnap] = await Promise.all([
        getDocs(
          query(
            collection(db, 'donations'),
            where('status', 'in', [DonationStatus.AVAILABLE, DonationStatus.PARTIALLY_CLAIMED]),
            limit(80)
          )
        ),
        getDocs(
          query(collection(db, 'foodRequests'), where('ngoUid', '==', profile.uid), limit(80))
        ),
        getDocs(
          query(collection(db, 'collections'), where('ngoUid', '==', profile.uid), limit(80))
        ),
        getDocs(
          query(
            collection(db, 'distributions'),
            where('peopleBenefited', '>', 0),
            limit(100)
          )
        ),
        getDocs(
          query(
            collection(db, 'users'),
            where('accountStatus', '==', AccountStatus.ACTIVE),
            limit(100)
          )
        ),
        getDocs(
          query(
            collection(db, 'notifications'),
            where('recipientUid', '==', profile.uid),
            limit(50)
          )
        ),
      ]);

      setAvailableFood(
        donSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<FoodDonation, 'id'>) }))
      );
      setRequests(
        reqSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<FoodRequest, 'id'>) }))
      );
      const cols = colSnap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<FoodCollection, 'id'>),
      }));
      setCollections(cols);
      const allDists = distSnap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<FoodDistribution, 'id'>),
      }));
      setDistributions(allDists.filter((d) => d.ngoUid === profile.uid));
      setVolunteers(
        volSnap.docs
          .map((d) => d.data() as UserPublicProfile)
          .filter((u) => u.role === UserRole.VOLUNTEER)
      );
      setNotifications(
        ntfSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AppNotification, 'id'>) }))
      );
    } catch (err) {
      console.error('Error loading NGO data:', err);
    } finally {
      setLoading(false);
    }
  }, [profile]);

  useEffect(() => {
    loadNgoData();
  }, [loadNgoData]);

  const filteredFood = useMemo(() => {
    const q = search.trim().toLowerCase();
    return availableFood.filter((d) => {
      if (q && !`${d.foodName} ${d.donorName} ${d.pickupArea} ${d.city}`.toLowerCase().includes(q)) {
        return false;
      }
      if (catFilter !== 'ALL' && d.category !== catFilter) return false;
      if (typeFilter !== 'ALL' && d.foodType !== typeFilter) return false;
      return true;
    });
  }, [availableFood, search, catFilter, typeFilter]);

  if (!profile) return null;

  const isApproved = profile.accountStatus === AccountStatus.ACTIVE;
  const distributableCollections = collections.filter(
    (c) =>
      c.collectionStatus !== CollectionStatus.COMPLETED &&
      c.collectedQuantity - c.distributedQuantity > 0
  );

  const selectedDistCollection = distributableCollections.find((c) => c.id === distColId) || null;

  const handleAssignVolunteer = async (col: FoodCollection) => {
    const volUid = assignVolMap[col.id];
    const vol = volunteers.find((v) => v.uid === volUid);
    if (!vol) {
      showToast('warning', 'Select a volunteer first');
      return;
    }
    try {
      await assignVolunteerToCollection({
        collectionRecord: col,
        volunteerUid: vol.uid,
        volunteerName: vol.displayName,
        vehicleDetails: vehicleMap[col.id] || vol.collectionCapacity || 'Rescue Vehicle',
        pickupDate: new Date().toISOString().slice(0, 10),
        pickupTime: pickupTimeMap[col.id] || 'ASAP',
        actorUid: profile.uid,
      });
      showToast('success', `Assigned ${vol.displayName}`, 'Volunteer and donor have been notified.');
      loadNgoData();
    } catch (err) {
      showToast('error', 'Assignment failed', err instanceof Error ? err.message : undefined);
    }
  };

  const handleVerifyPickup = async (col: FoodCollection) => {
    try {
      await verifyPickupAndAdvanceCollection({
        collectionRecord: col,
        enteredCode: verifyCodeMap[col.id] || '',
        actorUid: profile.uid,
      });
      showToast('success', 'Pickup code verified', 'Status advanced to Picked Up.');
      loadNgoData();
    } catch (err) {
      showToast('error', 'Verification failed', err instanceof Error ? err.message : undefined);
    }
  };

  const handleAdvanceStatus = async (col: FoodCollection, status: CollectionStatus) => {
    try {
      await updateCollectionStatus({
        collectionRecord: col,
        newStatus: status,
        actorUid: profile.uid,
      });
      showToast('success', `Collection updated to ${formatStatusLabel(status)}`);
      loadNgoData();
    } catch (err) {
      showToast('error', 'Update failed', err instanceof Error ? err.message : undefined);
    }
  };

  const handleRecordDistribution = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDistCollection) {
      showToast('warning', 'Choose a collected batch to distribute');
      return;
    }
    setSubmittingDist(true);
    try {
      const res = await recordFoodDistribution({
        collectionRecord: selectedDistCollection,
        quantityDistributed: Number(distQty),
        peopleBenefited: Number(distPeople),
        beneficiaryCategory: distCategory,
        distributionArea: distArea.trim(),
        distributionDate: distDate,
        volunteerName: distVolName.trim() || selectedDistCollection.volunteerName || profile.displayName,
        distributionImage: distImage.trim(),
        remarks: distRemarks.trim() || 'Safe community meal distribution completed.',
      });
      showToast(
        'success',
        res.completedCollection ? 'Rescue Completed — 100% Accounted For' : 'Partial Distribution Logged',
        `${distPeople} people served in ${distArea}.`
      );
      setDistQty('');
      setDistPeople('');
      setDistArea('');
      setDistRemarks('');
      setDistImage('');
      await loadNgoData();
    } catch (err) {
      showToast('error', 'Distribution failed', err instanceof Error ? err.message : undefined);
    } finally {
      setSubmittingDist(false);
    }
  };

  const handleCancelRequest = async (req: FoodRequest) => {
    try {
      await cancelFoodRequest(req);
      showToast('warning', 'Food request cancelled');
      loadNgoData();
    } catch (err) {
      showToast('error', 'Could not cancel request', err instanceof Error ? err.message : undefined);
    }
  };

  const totalFoodCollected = collections.reduce((s, c) => s + c.collectedQuantity, 0);
  const totalMealsDistributed = distributions.reduce((s, d) => s + d.quantityDistributed, 0);
  const totalPeopleBenefited = distributions.reduce((s, d) => s + d.peopleBenefited, 0);
  const pendingPickups = collections.filter(
    (c) =>
      c.collectionStatus === CollectionStatus.ACCEPTED ||
      c.collectionStatus === CollectionStatus.READY_FOR_PICKUP
  );

  const navItems: SidebarNavItem[] = [
    { id: 'overview', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'available-food', label: 'Available Food', icon: Utensils, badgeCount: availableFood.length },
    { id: 'requests', label: 'Food Requests', icon: Send },
    { id: 'accepted', label: 'Accepted Donations', icon: CheckCircle2 },
    { id: 'collections', label: 'Collection Management', icon: Truck, badgeCount: pendingPickups.length },
    { id: 'distributions', label: 'Distribution Management', icon: HeartHandshake },
    { id: 'beneficiaries', label: 'Beneficiary Records', icon: Users },
    { id: 'volunteers', label: 'Volunteer Management', icon: Bike },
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
      theme="white"
      workspaceTitle="NGO Food Recovery Portal"
      navItems={navItems}
      activeTab={activeTab}
      onSelectTab={(tab) => {
        setActiveTab(tab);
        if (tab !== 'profile') {
          loadNgoData();
        }
      }}
      headerAction={
        isApproved ? (
          <button
            type="button"
            onClick={() => setActiveTab('available-food')}
            className="px-4 py-2 rounded-lg bg-[#1B5E3F] text-white text-xs font-semibold hover:bg-[#13452E] cursor-pointer whitespace-nowrap shrink-0"
          >
            Browse Live Surplus ({availableFood.length})
          </button>
        ) : null
      }
    >
      {/* Pending Approval Gate Banner */}
      {!isApproved && (
        <div className="mb-6 p-5 rounded-xl bg-[#D96B27]/10 border border-[#D96B27]/30 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-[#B95519] shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-bold text-[#1E2421]">
              NGO Verification Status: {formatStatusLabel(profile.accountStatus)}
            </p>
            <p className="text-xs text-[#5A6560] mt-1 leading-relaxed">
              Your NGO registration is awaiting administrator review. You can explore available donations and update your profile, and food request actions will unlock automatically upon approval.
            </p>
          </div>
        </div>
      )}

      {/* OVERVIEW */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-3.5">
            {[
              { label: 'Available Near Me', val: availableFood.length },
              { label: 'Accepted Claims', val: requests.filter((r) => r.status === RequestStatus.ACCEPTED).length },
              { label: 'Pending Pickups', val: pendingPickups.length },
              { label: 'Completed Rescues', val: collections.filter((c) => c.collectionStatus === CollectionStatus.COMPLETED).length },
              { label: 'Units Collected', val: totalFoodCollected },
              { label: 'Units Distributed', val: totalMealsDistributed },
              { label: 'People Benefited', val: totalPeopleBenefited },
            ].map((stat) => (
              <div key={stat.label} className="bg-white border border-[#1E2421]/10 rounded-xl p-4">
                <p className="text-[11px] text-[#5A6560]">{stat.label}</p>
                <p className="text-2xl font-bold text-[#1B5E3F] tabular-nums mt-1 font-display">
                  {loading ? '—' : stat.val.toLocaleString()}
                </p>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white border border-[#1E2421]/10 rounded-xl p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-base font-bold text-[#1E2421]">Urgent Surplus Available Now</h2>
                <button
                  type="button"
                  onClick={() => setActiveTab('available-food')}
                  className="text-xs font-semibold text-[#1B5E3F] hover:underline cursor-pointer"
                >
                  Open Discovery Board
                </button>
              </div>
              <div className="divide-y divide-[#1E2421]/8">
                {availableFood.slice(0, 4).map((d) => (
                  <div key={d.id} className="py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#1E2421] truncate">{d.foodName}</p>
                      <p className="text-xs text-[#5A6560] truncate">
                        {d.donorName} · {d.remainingQuantity} {d.quantityUnit} · {d.pickupArea}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedDonation(d)}
                      className="px-3 py-1.5 rounded-lg bg-[#1B5E3F] text-white text-xs font-semibold shrink-0 cursor-pointer"
                    >
                      Inspect
                    </button>
                  </div>
                ))}
                {availableFood.length === 0 && (
                  <p className="py-6 text-sm text-[#5A6560]">No active surplus donations right now.</p>
                )}
              </div>
            </div>

            <div className="bg-white border border-[#1E2421]/10 rounded-xl p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-base font-bold text-[#1E2421]">Active Pickup & Transit Queue</h2>
                <button
                  type="button"
                  onClick={() => setActiveTab('collections')}
                  className="text-xs font-semibold text-[#1B5E3F] hover:underline cursor-pointer"
                >
                  Manage Pickups
                </button>
              </div>
              <div className="divide-y divide-[#1E2421]/8">
                {collections.slice(0, 4).map((c) => (
                  <div key={c.id} className="py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#1E2421] truncate">{c.foodName}</p>
                      <p className="text-xs text-[#5A6560] font-mono">
                        Code {c.pickupCode} · {formatStatusLabel(c.collectionStatus)}
                      </p>
                    </div>
                    <span className="text-xs font-semibold text-[#1B5E3F] shrink-0 tabular-nums">
                      {c.distributedQuantity}/{c.collectedQuantity} {c.quantityUnit}
                    </span>
                  </div>
                ))}
                {collections.length === 0 && (
                  <p className="py-6 text-sm text-[#5A6560]">
                    Approved food requests will appear here for volunteer dispatch.
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* AVAILABLE FOOD DISCOVERY */}
      {activeTab === 'available-food' && (
        <div className="space-y-5">
          <div className="bg-white border border-[#1E2421]/10 rounded-xl p-4 flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-4 h-4 text-[#5A6560] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search food, kitchen, or locality..."
                className="w-full pl-9 pr-3 py-2 rounded-lg border border-[#1E2421]/15 text-sm"
              />
            </div>
            <select
              value={catFilter}
              onChange={(e) => setCatFilter(e.target.value)}
              className="px-3 py-2 rounded-lg border border-[#1E2421]/15 text-sm bg-white"
            >
              <option value="ALL">All Categories</option>
              {FOOD_CATEGORIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="px-3 py-2 rounded-lg border border-[#1E2421]/15 text-sm bg-white"
            >
              <option value="ALL">All Types</option>
              {FOOD_TYPES.map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => setShowMap((s) => !s)}
              className="px-3.5 py-2 rounded-lg border border-[#1B5E3F] text-[#1B5E3F] text-xs font-semibold cursor-pointer"
            >
              {showMap ? 'Hide Map' : 'Show Pickup Map'}
            </button>
          </div>

          {showMap && (
            <RescueMap
              donations={filteredFood}
              heightClass="h-[380px]"
              onSelectDonation={(d) => setSelectedDonation(d)}
            />
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredFood.map((don) => (
              <article
                key={don.id}
                className="bg-white border border-[#1E2421]/10 rounded-xl overflow-hidden flex flex-col"
              >
                <div className="h-40 w-full overflow-hidden">
                  <SafeImage
                    src={don.imageUrl}
                    alt={don.foodName}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="p-4 flex-1 flex flex-col">
                  <p className="text-[11px] text-[#5A6560] truncate">
                    {don.category} · {don.foodType} · {formatStatusLabel(don.status)}
                    {don.isSampleData ? ' · Sample Data' : ''}
                  </p>
                  <h3 className="text-sm font-bold text-[#1E2421] mt-1">{don.foodName}</h3>
                  <p className="text-xs text-[#5A6560]">{don.donorName}</p>
                  <div className="mt-3 pt-2.5 border-t border-[#1E2421]/8 space-y-1 text-xs text-[#5A6560]">
                    <p className="font-semibold text-[#1B5E3F] tabular-nums">
                      {don.remainingQuantity} {don.quantityUnit} (~{don.estimatedMeals} meals)
                    </p>
                    <p className="flex items-center gap-1 truncate">
                      <MapPin className="w-3.5 h-3.5 text-[#D96B27] shrink-0" />
                      {don.pickupArea}, {don.city}
                    </p>
                    <p className="flex items-center gap-1 font-mono text-[11px]">
                      <Clock className="w-3.5 h-3.5 text-[#1B5E3F] shrink-0" />
                      Pickup by {don.pickupDeadline.replace('T', ' ')}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedDonation(don)}
                    className="mt-4 w-full py-2 rounded-lg bg-[#1B5E3F] text-white text-xs font-semibold hover:bg-[#13452E] cursor-pointer"
                  >
                    View Details & Request Food
                  </button>
                </div>
              </article>
            ))}
          </div>
        </div>
      )}

      {/* FOOD REQUESTS & ACCEPTED */}
      {(activeTab === 'requests' || activeTab === 'accepted') && (
        <div className="bg-white border border-[#1E2421]/10 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-[#1E2421]/10">
            <h1 className="text-base font-bold text-[#1E2421]">
              {activeTab === 'requests' ? 'My Food Requests' : 'Accepted Donations'}
            </h1>
          </div>
          <div className="divide-y divide-[#1E2421]/8">
            {(activeTab === 'requests'
              ? requests
              : requests.filter((r) => r.status === RequestStatus.ACCEPTED || r.status === RequestStatus.COMPLETED)
            ).map((req) => {
              const linkedCol = collections.find((c) => c.requestId === req.id);
              return (
                <div
                  key={req.id}
                  className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div>
                    <p className="text-xs font-mono text-[#5A6560]">
                      {req.donationCode} · {formatStatusLabel(req.status)} · Verification Code:{' '}
                      <strong className="text-[#D96B27]">{req.pickupCode}</strong>
                    </p>
                    <h3 className="text-sm font-bold text-[#1E2421] mt-1">
                      {req.foodName} ({req.requestedQuantity} {req.quantityUnit})
                    </h3>
                    <p className="text-xs text-[#5A6560]">
                      Donor: {req.donorName}
                      {linkedCol
                        ? ` · Collection: ${formatStatusLabel(linkedCol.collectionStatus)}`
                        : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {(req.status === RequestStatus.ACCEPTED || req.status === RequestStatus.COMPLETED) && (
                      <button
                        type="button"
                        onClick={() => {
                          if (linkedCol) setSelectedCollectionId(linkedCol.id);
                          setActiveTab('collections');
                        }}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#1B5E3F] text-white text-xs font-semibold hover:bg-[#13452E] cursor-pointer"
                      >
                        <Navigation className="w-3.5 h-3.5" />
                        Collection Tracking & Map
                      </button>
                    )}
                    {req.status === RequestStatus.REQUEST_SUBMITTED && (
                      <button
                        type="button"
                        onClick={() => handleCancelRequest(req)}
                        className="px-3.5 py-2 rounded-lg border border-red-200 text-xs font-medium text-red-700 hover:bg-red-50 cursor-pointer"
                      >
                        Cancel Request
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
            {(activeTab === 'requests'
              ? requests
              : requests.filter((r) => r.status === RequestStatus.ACCEPTED || r.status === RequestStatus.COMPLETED)
            ).length === 0 && (
              <p className="p-8 text-center text-sm text-[#5A6560]">
                {activeTab === 'requests'
                  ? 'No food requests submitted yet. Explore Available Food to request surplus meals.'
                  : 'No accepted donations yet. Once a donor approves your request, it appears here with collection tracking and route mapping.'}
              </p>
            )}
          </div>
        </div>
      )}

      {/* COLLECTION MANAGEMENT (DONOR -> COLLECTOR MAP, ASSIGN VOLUNTEER, VERIFY CODE, UPDATE STATUS) */}
      {activeTab === 'collections' && (() => {
        const activeRouteCol =
          collections.find((c) => c.id === selectedCollectionId) || collections[0] || null;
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
          <div>
            <h1 className="text-xl font-bold text-[#1E2421]">
              Collection Tracking & Pickup Route Map ({collections.length})
            </h1>
            <p className="text-xs text-[#5A6560] mt-0.5">
              View the route from the food donor to your NGO hub, dispatch volunteers, verify pickup codes, and track transit status.
            </p>
          </div>

          {activeRouteCol && (
            <div className="space-y-2">
              <div className="bg-white border border-[#1B5E3F]/20 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-3 text-xs">
                  <span className="font-bold text-[#1E2421]">
                    Route: {activeRouteCol.foodName} ({activeRouteCol.donationCode})
                  </span>
                  <span className="inline-flex items-center gap-1 text-[#D96B27] font-medium">
                    <MapPin className="w-3.5 h-3.5" />
                    Donor: {activeRouteCol.donorName} ({activeRouteCol.pickupLocation})
                  </span>
                  <span className="text-[#5A6560]">→</span>
                  <span className="inline-flex items-center gap-1 text-[#1B5E3F] font-medium">
                    <Navigation className="w-3.5 h-3.5" />
                    Food Collector: {activeRouteCol.deliveryLocation}
                  </span>
                </div>
                <span className="text-xs font-mono font-bold text-[#D96B27]">
                  Code: {activeRouteCol.pickupCode}
                </span>
              </div>

              <RescueMap
                donations={[]}
                heightClass="h-[380px]"
                routePoints={{
                  pickupLat: activeRouteCol.pickupLat || 17.385,
                  pickupLng: activeRouteCol.pickupLng || 78.4867,
                  pickupLabel: `${activeRouteCol.donorName} — ${activeRouteCol.pickupLocation}`,
                  deliveryLat:
                    activeRouteCol.deliveryLat ||
                    profile.latitude ||
                    (activeRouteCol.pickupLat || 17.385) + 0.015,
                  deliveryLng:
                    activeRouteCol.deliveryLng ||
                    profile.longitude ||
                    (activeRouteCol.pickupLng || 78.4867) - 0.012,
                  deliveryLabel: `${activeRouteCol.ngoName} — ${activeRouteCol.deliveryLocation}`,
                }}
              />
            </div>
          )}

          {collections.map((col) => {
            const isCompleted = col.collectionStatus === CollectionStatus.COMPLETED;
            const isSelected = activeRouteCol?.id === col.id;
            const currentStep = getStepIdx(col.collectionStatus);
            return (
              <div
                key={col.id}
                className={`bg-white border rounded-xl p-5 space-y-4 ${
                  isSelected ? 'border-[#1B5E3F]/50 ring-1 ring-[#1B5E3F]/15' : 'border-[#1E2421]/10'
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
                      Donor: {col.donorName} ({col.pickupLocation}) → Collector: {col.deliveryLocation}
                    </p>
                    <p className="text-xs text-[#5A6560]">
                      Qty: {col.collectedQuantity} {col.quantityUnit} · Distributed:{' '}
                      {col.distributedQuantity} {col.quantityUnit} · Volunteer:{' '}
                      <strong className="text-[#1E2421]">{col.volunteerName || 'Not yet assigned'}</strong>{' '}
                      {col.vehicleDetails ? `· ${col.vehicleDetails}` : ''}
                    </p>
                  </div>
                  <div className="flex items-start gap-3">
                    <button
                      type="button"
                      onClick={() => setSelectedCollectionId(col.id)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer border ${
                        isSelected
                          ? 'bg-[#1B5E3F] text-white border-[#1B5E3F]'
                          : 'bg-white text-[#1E2421] border-[#1E2421]/15 hover:border-[#1B5E3F]'
                      }`}
                    >
                      <MapPin className="w-3.5 h-3.5" />
                      {isSelected ? 'Showing on Map' : 'Show Route Map'}
                    </button>
                    <div className="text-right">
                      <p className="text-[11px] text-[#5A6560]">Pickup Code</p>
                      <p className="text-lg font-mono font-bold text-[#D96B27]">{col.pickupCode}</p>
                    </div>
                  </div>
                </div>

                {/* Live 6-stage rescue progress strip */}
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 pt-1">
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

                {!isCompleted && (
                  <div className="pt-3 border-t border-[#1E2421]/8 space-y-3">
                    {/* Volunteer Assignment */}
                    <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                      <select
                        value={assignVolMap[col.id] ?? col.volunteerUid}
                        onChange={(e) =>
                          setAssignVolMap((p) => ({ ...p, [col.id]: e.target.value }))
                        }
                        className="px-3 py-2 rounded-lg border border-[#1E2421]/15 text-xs bg-white"
                      >
                        <option value="">Select Volunteer...</option>
                        {volunteers.map((v) => (
                          <option key={v.uid} value={v.uid}>
                            {v.displayName} ({v.city})
                          </option>
                        ))}
                      </select>
                      <input
                        type="text"
                        value={vehicleMap[col.id] ?? col.vehicleDetails}
                        onChange={(e) =>
                          setVehicleMap((p) => ({ ...p, [col.id]: e.target.value }))
                        }
                        placeholder="Vehicle (e.g., Insulated Van TS-09)"
                        className="px-3 py-2 rounded-lg border border-[#1E2421]/15 text-xs"
                      />
                      <input
                        type="time"
                        value={pickupTimeMap[col.id] ?? col.pickupTime}
                        onChange={(e) =>
                          setPickupTimeMap((p) => ({ ...p, [col.id]: e.target.value }))
                        }
                        className="px-3 py-2 rounded-lg border border-[#1E2421]/15 text-xs font-mono"
                      />
                      <button
                        type="button"
                        onClick={() => handleAssignVolunteer(col)}
                        className="px-3.5 py-2 rounded-lg bg-[#1B5E3F] text-white text-xs font-semibold cursor-pointer"
                      >
                        Assign Volunteer
                      </button>
                    </div>

                    {/* Pickup Verification & Transit Step Controls */}
                    <div className="flex flex-wrap items-center gap-2.5">
                      {!col.pickupVerified && (
                        <>
                          <input
                            type="text"
                            value={verifyCodeMap[col.id] || ''}
                            onChange={(e) =>
                              setVerifyCodeMap((p) => ({ ...p, [col.id]: e.target.value }))
                            }
                            placeholder="Verify 6-char pickup code"
                            className="px-3 py-1.5 rounded-lg border border-[#1E2421]/15 text-xs font-mono uppercase w-48"
                          />
                          <button
                            type="button"
                            onClick={() => handleVerifyPickup(col)}
                            className="px-3 py-1.5 rounded-lg bg-[#D96B27] text-white text-xs font-semibold cursor-pointer"
                          >
                            Confirm Pickup
                          </button>
                        </>
                      )}
                      {col.collectionStatus === CollectionStatus.PICKED_UP && (
                        <button
                          type="button"
                          onClick={() => handleAdvanceStatus(col, CollectionStatus.IN_TRANSIT)}
                          className="px-3 py-1.5 rounded-lg border border-[#1B5E3F] text-[#1B5E3F] text-xs font-semibold cursor-pointer"
                        >
                          Mark In Transit
                        </button>
                      )}
                      {(col.collectionStatus === CollectionStatus.PICKED_UP ||
                        col.collectionStatus === CollectionStatus.IN_TRANSIT) && (
                        <button
                          type="button"
                          onClick={() =>
                            handleAdvanceStatus(col, CollectionStatus.DELIVERED_TO_NGO)
                          }
                          className="px-3 py-1.5 rounded-lg bg-[#1B5E3F] text-white text-xs font-semibold cursor-pointer"
                        >
                          Mark Delivered to NGO
                        </button>
                      )}
                      {col.collectionStatus === CollectionStatus.DELIVERED_TO_NGO && (
                        <button
                          type="button"
                          onClick={() => {
                            setDistColId(col.id);
                            setDistQty(String(col.collectedQuantity - col.distributedQuantity));
                            setActiveTab('distributions');
                          }}
                          className="px-3 py-1.5 rounded-lg bg-[#D96B27] text-white text-xs font-semibold cursor-pointer"
                        >
                          Record Distribution →
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
          {collections.length === 0 && (
            <div className="bg-white border border-[#1E2421]/10 rounded-xl p-10 text-center text-sm text-[#5A6560]">
              No collection records yet. Once a donor approves your request, live collection tracking and the Donor-to-Collector route map appear here.
            </div>
          )}
        </div>
        );
      })()}

      {/* DISTRIBUTION MANAGEMENT (PARTIAL & FULL DISTRIBUTION TRACKING) */}
      {activeTab === 'distributions' && (
        <div className="space-y-6 max-w-4xl">
          <form
            onSubmit={handleRecordDistribution}
            className="bg-white border border-[#1E2421]/10 rounded-xl p-6 space-y-4"
          >
            <div>
              <h1 className="text-lg font-bold text-[#1E2421]">Record Community Food Distribution</h1>
              <p className="text-xs text-[#5A6560] mt-0.5">
                Partial distributions are supported. Donations are marked Completed only once all collected food has been accounted for.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[#1E2421] mb-1">
                  Select Collected Food Batch *
                </label>
                <select
                  required
                  value={distColId}
                  onChange={(e) => {
                    setDistColId(e.target.value);
                    const found = distributableCollections.find((c) => c.id === e.target.value);
                    if (found) {
                      const rem = found.collectedQuantity - found.distributedQuantity;
                      setDistQty(String(rem));
                      setDistPeople(String(rem));
                      setDistVolName(found.volunteerName || profile.displayName);
                    }
                  }}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#1E2421]/15 text-sm bg-white"
                >
                  <option value="">Choose a collected batch with undistributed stock...</option>
                  {distributableCollections.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.donationCode} — {c.foodName} ({c.collectedQuantity - c.distributedQuantity}{' '}
                      {c.quantityUnit} remaining)
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#1E2421] mb-1">
                  Quantity Distributed ({selectedDistCollection?.quantityUnit || 'Units'}) *
                </label>
                <input
                  type="number"
                  required
                  min={1}
                  max={
                    selectedDistCollection
                      ? selectedDistCollection.collectedQuantity -
                        selectedDistCollection.distributedQuantity
                      : 10000
                  }
                  value={distQty}
                  onChange={(e) => setDistQty(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-lg border border-[#1E2421]/15 text-sm tabular-nums"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#1E2421] mb-1">
                  Number of People Benefited *
                </label>
                <input
                  type="number"
                  required
                  min={1}
                  value={distPeople}
                  onChange={(e) => setDistPeople(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-lg border border-[#1E2421]/15 text-sm tabular-nums"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#1E2421] mb-1">
                  Beneficiary Category *
                </label>
                <select
                  value={distCategory}
                  onChange={(e) => setDistCategory(e.target.value as BeneficiaryCategory)}
                  className="w-full px-3.5 py-2 rounded-lg border border-[#1E2421]/15 text-sm bg-white"
                >
                  {BENEFICIARY_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>{cat}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#1E2421] mb-1">
                  Distribution Ward / General Area * (Privacy-Safe)
                </label>
                <input
                  type="text"
                  required
                  value={distArea}
                  onChange={(e) => setDistArea(e.target.value)}
                  placeholder="e.g., Secunderabad Community Shelter Ward"
                  className="w-full px-3.5 py-2 rounded-lg border border-[#1E2421]/15 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#1E2421] mb-1">
                  Distribution Date *
                </label>
                <input
                  type="date"
                  required
                  value={distDate}
                  onChange={(e) => setDistDate(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-lg border border-[#1E2421]/15 text-sm font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#1E2421] mb-1">
                  Lead Volunteer Name *
                </label>
                <input
                  type="text"
                  required
                  value={distVolName}
                  onChange={(e) => setDistVolName(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-lg border border-[#1E2421]/15 text-sm"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[#1E2421] mb-1">
                  Distribution Photograph URL (Optional)
                </label>
                <input
                  type="url"
                  value={distImage}
                  onChange={(e) => setDistImage(e.target.value)}
                  placeholder="https://... (optional verified proof image)"
                  className="w-full px-3.5 py-2 rounded-lg border border-[#1E2421]/15 text-sm"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[#1E2421] mb-1">Remarks</label>
                <textarea
                  rows={2}
                  value={distRemarks}
                  onChange={(e) => setDistRemarks(e.target.value)}
                  placeholder="Meal temperature check, community notes..."
                  className="w-full px-3.5 py-2 rounded-lg border border-[#1E2421]/15 text-sm"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submittingDist || !distColId}
              className="px-6 py-2.5 rounded-lg bg-[#1B5E3F] text-white text-sm font-semibold hover:bg-[#13452E] cursor-pointer disabled:opacity-60"
            >
              {submittingDist ? 'Saving Distribution...' : 'Log Verified Distribution'}
            </button>
          </form>
        </div>
      )}

      {/* BENEFICIARY RECORDS & HISTORY */}
      {(activeTab === 'beneficiaries' || activeTab === 'history') && (
        <div className="bg-white border border-[#1E2421]/10 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-[#1E2421]/10">
            <h1 className="text-base font-bold text-[#1E2421]">
              {activeTab === 'beneficiaries'
                ? 'Beneficiary Distribution Records'
                : 'Completed Donation & Rescue History'}
            </h1>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#FAF7F0] text-[#5A6560] border-b border-[#1E2421]/10">
                <tr>
                  <th className="py-3 px-4 font-semibold">Date</th>
                  <th className="py-3 px-4 font-semibold">Donation</th>
                  <th className="py-3 px-4 font-semibold">Beneficiary Group</th>
                  <th className="py-3 px-4 font-semibold">Ward / Area</th>
                  <th className="py-3 px-4 font-semibold text-right">Qty Distributed</th>
                  <th className="py-3 px-4 font-semibold text-right">People Fed</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1E2421]/8">
                {distributions.map((dist) => (
                  <tr key={dist.id}>
                    <td className="py-3 px-4 font-mono">{dist.distributionDate}</td>
                    <td className="py-3 px-4 font-medium text-[#1E2421]">
                      {dist.foodName} ({dist.donationCode})
                    </td>
                    <td className="py-3 px-4">{dist.beneficiaryCategory}</td>
                    <td className="py-3 px-4 text-[#5A6560]">{dist.distributionArea}</td>
                    <td className="py-3 px-4 text-right tabular-nums">
                      {dist.quantityDistributed} {dist.quantityUnit}
                    </td>
                    <td className="py-3 px-4 text-right font-bold text-[#1B5E3F] tabular-nums">
                      {dist.peopleBenefited}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {distributions.length === 0 && (
              <p className="p-8 text-center text-sm text-[#5A6560]">
                No distribution logs recorded yet.
              </p>
            )}
          </div>
        </div>
      )}

      {/* VOLUNTEER DIRECTORY */}
      {activeTab === 'volunteers' && (
        <div className="bg-white border border-[#1E2421]/10 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-[#1E2421]/10">
            <h1 className="text-base font-bold text-[#1E2421]">
              Active Food Rescue Volunteers ({volunteers.length})
            </h1>
          </div>
          <div className="divide-y divide-[#1E2421]/8">
            {volunteers.map((v) => (
              <div key={v.uid} className="p-5 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-bold text-[#1E2421]">{v.displayName}</p>
                  <p className="text-xs text-[#5A6560]">
                    {v.city} · Areas: {v.serviceAreas || 'City-wide'} · Availability:{' '}
                    {v.availability || 'Flexible'}
                  </p>
                </div>
                <p className="text-xs font-medium text-[#1B5E3F]">
                  {v.hasTransport ? v.collectionCapacity || 'Transport Available' : 'On-foot / Local'}
                </p>
              </div>
            ))}
            {volunteers.length === 0 && (
              <p className="p-8 text-center text-sm text-[#5A6560]">
                No registered volunteers available yet.
              </p>
            )}
          </div>
        </div>
      )}

      {activeTab === 'notifications' && (
        <NotificationsPanel notifications={notifications} onRefresh={loadNgoData} />
      )}
      {activeTab === 'profile' && <AccountProfilePanel />}

      <DonationDetailModal
        donation={selectedDonation}
        onClose={() => setSelectedDonation(null)}
        onRequestSubmitted={() => {
          loadNgoData();
          setActiveTab('requests');
        }}
      />
    </DashboardLayout>
  );
};
