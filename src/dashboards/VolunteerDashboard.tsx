import React, { useCallback, useEffect, useState } from 'react';
import {
  LayoutDashboard,
  ClipboardList,
  PackageCheck,
  Truck,
  HeartHandshake,
  CheckCircle2,
  Bell,
  UserCircle,
  MapPin,
  Navigation,
} from 'lucide-react';
import { collection, getDocs, limit, query, where } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { DashboardLayout, SidebarNavItem } from '../components/DashboardLayout';
import { AccountProfilePanel } from '../components/AccountProfilePanel';
import { NotificationsPanel } from '../components/NotificationsPanel';
import { RescueMap } from '../components/RescueMap';
import {
  updateCollectionStatus,
  verifyPickupAndAdvanceCollection,
} from '../services/foodbridgeService';
import {
  AppNotification,
  CollectionStatus,
  FoodCollection,
  formatStatusLabel,
} from '../types/foodbridge';

export const VolunteerDashboard: React.FC = () => {
  const { profile } = useAuth();
  const { showToast } = useToast();

  const [activeTab, setActiveTab] = useState('overview');
  const [tasks, setTasks] = useState<FoodCollection[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [selectedTask, setSelectedTask] = useState<FoodCollection | null>(null);
  const [loading, setLoading] = useState(true);

  const [codeInputs, setCodeInputs] = useState<Record<string, string>>({});
  const [photoInputs, setPhotoInputs] = useState<Record<string, string>>({});
  const [remarksInputs, setRemarksInputs] = useState<Record<string, string>>({});

  const loadVolunteerData = useCallback(async () => {
    if (!profile) return;
    setLoading(true);
    try {
      const [colSnap, ntfSnap] = await Promise.all([
        getDocs(
          query(collection(db, 'collections'), where('volunteerUid', '==', profile.uid), limit(80))
        ),
        getDocs(
          query(
            collection(db, 'notifications'),
            where('recipientUid', '==', profile.uid),
            limit(50)
          )
        ),
      ]);
      const assigned = colSnap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<FoodCollection, 'id'>),
      }));
      setTasks(assigned);
      if (assigned.length > 0 && !selectedTask) {
        setSelectedTask(assigned[0]);
      }
      setNotifications(
        ntfSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AppNotification, 'id'>) }))
      );
    } catch (err) {
      console.error('Error loading volunteer data:', err);
    } finally {
      setLoading(false);
    }
  }, [profile, selectedTask]);

  useEffect(() => {
    loadVolunteerData();
  }, [loadVolunteerData]);

  if (!profile) return null;

  const pickupTasks = tasks.filter(
    (t) =>
      t.collectionStatus === CollectionStatus.ACCEPTED ||
      t.collectionStatus === CollectionStatus.READY_FOR_PICKUP
  );
  const transitTasks = tasks.filter(
    (t) =>
      t.collectionStatus === CollectionStatus.PICKED_UP ||
      t.collectionStatus === CollectionStatus.IN_TRANSIT
  );
  const distributionTasks = tasks.filter(
    (t) =>
      t.collectionStatus === CollectionStatus.DELIVERED_TO_NGO ||
      t.collectionStatus === CollectionStatus.DISTRIBUTED
  );
  const completedTasks = tasks.filter((t) => t.collectionStatus === CollectionStatus.COMPLETED);

  const handleConfirmPickup = async (task: FoodCollection) => {
    try {
      await verifyPickupAndAdvanceCollection({
        collectionRecord: task,
        enteredCode: codeInputs[task.id] || '',
        actorUid: profile.uid,
        collectionImage: photoInputs[task.id] || '',
        remarks: remarksInputs[task.id] || 'Collected safely by assigned volunteer.',
      });
      showToast('success', 'Pickup confirmed', 'Food batch marked Picked Up.');
      loadVolunteerData();
    } catch (err) {
      showToast('error', 'Verification failed', err instanceof Error ? err.message : undefined);
    }
  };

  const handleUpdateTransit = async (task: FoodCollection, status: CollectionStatus) => {
    try {
      await updateCollectionStatus({
        collectionRecord: task,
        newStatus: status,
        actorUid: profile.uid,
        deliveryImage:
          status === CollectionStatus.DELIVERED_TO_NGO ? photoInputs[task.id] || '' : undefined,
        remarks: remarksInputs[task.id] || `Status updated to ${formatStatusLabel(status)}`,
      });
      showToast('success', `Updated to ${formatStatusLabel(status)}`);
      loadVolunteerData();
    } catch (err) {
      showToast('error', 'Status update failed', err instanceof Error ? err.message : undefined);
    }
  };

  const navItems: SidebarNavItem[] = [
    { id: 'overview', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'assigned', label: 'Assigned Tasks', icon: ClipboardList, badgeCount: pickupTasks.length + transitTasks.length },
    { id: 'pickup', label: 'Pickup Activities', icon: PackageCheck, badgeCount: pickupTasks.length },
    { id: 'delivery', label: 'Delivery Activities', icon: Truck, badgeCount: transitTasks.length },
    { id: 'distribution', label: 'Distribution Activities', icon: HeartHandshake },
    { id: 'completed', label: 'Completed Tasks', icon: CheckCircle2 },
    {
      id: 'notifications',
      label: 'Notifications',
      icon: Bell,
      badgeCount: notifications.filter((n) => !n.read).length,
    },
    { id: 'profile', label: 'Profile', icon: UserCircle },
  ];

  const renderTaskList = (list: FoodCollection[], emptyText: string) => {
    if (list.length === 0) {
      return (
        <div className="bg-white border border-[#1E2421]/10 rounded-xl p-10 text-center text-sm text-[#5A6560]">
          {emptyText}
        </div>
      );
    }
    return (
      <div className="space-y-4">
        {list.map((task) => (
          <div
            key={task.id}
            className="bg-white border border-[#1E2421]/10 rounded-xl p-5 space-y-4"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs font-mono text-[#D96B27] font-semibold">
                  {task.donationCode} · {formatStatusLabel(task.collectionStatus)}
                </p>
                <h3 className="text-base font-bold text-[#1E2421] mt-1">
                  {task.foodName} ({task.collectedQuantity} {task.quantityUnit})
                </h3>
                <div className="mt-2 space-y-1 text-xs text-[#5A6560]">
                  <p className="flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-[#D96B27]" />
                    <strong>Pickup:</strong> {task.donorName} — {task.pickupLocation}
                  </p>
                  <p className="flex items-center gap-1.5">
                    <Navigation className="w-3.5 h-3.5 text-[#1B5E3F]" />
                    <strong>Deliver to:</strong> {task.ngoName} — {task.deliveryLocation}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedTask(task)}
                className="px-3 py-1.5 rounded-lg border border-[#1E2421]/15 text-xs font-semibold text-[#1E2421] hover:border-[#1B5E3F] cursor-pointer"
              >
                Show Route Map
              </button>
            </div>

            {task.collectionStatus !== CollectionStatus.COMPLETED && (
              <div className="pt-3 border-t border-[#1E2421]/8 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    type="url"
                    value={photoInputs[task.id] || ''}
                    onChange={(e) =>
                      setPhotoInputs((p) => ({ ...p, [task.id]: e.target.value }))
                    }
                    placeholder="Pickup / Delivery proof photo URL (optional)"
                    className="px-3 py-2 rounded-lg border border-[#1E2421]/15 text-xs"
                  />
                  <input
                    type="text"
                    value={remarksInputs[task.id] || ''}
                    onChange={(e) =>
                      setRemarksInputs((p) => ({ ...p, [task.id]: e.target.value }))
                    }
                    placeholder="Field remarks (e.g., sealed boxes loaded)"
                    className="px-3 py-2 rounded-lg border border-[#1E2421]/15 text-xs"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  {(task.collectionStatus === CollectionStatus.ACCEPTED ||
                    task.collectionStatus === CollectionStatus.READY_FOR_PICKUP) && (
                    <>
                      <input
                        type="text"
                        value={codeInputs[task.id] || ''}
                        onChange={(e) =>
                          setCodeInputs((p) => ({ ...p, [task.id]: e.target.value }))
                        }
                        placeholder="Enter Donor 6-char Pickup Code"
                        className="px-3 py-2 rounded-lg border border-[#1E2421]/15 text-xs font-mono uppercase w-56"
                      />
                      <button
                        type="button"
                        onClick={() => handleConfirmPickup(task)}
                        className="px-4 py-2 rounded-lg bg-[#D96B27] text-white text-xs font-semibold cursor-pointer"
                      >
                        Verify & Mark Picked Up
                      </button>
                    </>
                  )}

                  {task.collectionStatus === CollectionStatus.PICKED_UP && (
                    <button
                      type="button"
                      onClick={() => handleUpdateTransit(task, CollectionStatus.IN_TRANSIT)}
                      className="px-4 py-2 rounded-lg bg-[#1E2421] text-white text-xs font-semibold cursor-pointer"
                    >
                      Start Transit to NGO
                    </button>
                  )}

                  {(task.collectionStatus === CollectionStatus.PICKED_UP ||
                    task.collectionStatus === CollectionStatus.IN_TRANSIT) && (
                    <button
                      type="button"
                      onClick={() => handleUpdateTransit(task, CollectionStatus.DELIVERED_TO_NGO)}
                      className="px-4 py-2 rounded-lg bg-[#1B5E3F] text-white text-xs font-semibold cursor-pointer"
                    >
                      Confirm Delivery to NGO
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        ))}
      </div>
    );
  };

  return (
    <DashboardLayout
      theme="charcoal"
      workspaceTitle="Volunteer Field Dispatch"
      navItems={navItems}
      activeTab={activeTab}
      onSelectTab={setActiveTab}
    >
      {activeTab === 'overview' && (
        <div className="space-y-6">
          <div className="bg-[#1E2421] text-white rounded-2xl p-6 flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-xs font-mono text-[#F59E0B]">Field Rescue Operations</p>
              <h1 className="text-2xl font-bold mt-1">Ready for dispatch, {profile.displayName}</h1>
              <p className="text-xs text-white/70 mt-1">
                Service area: {profile.serviceAreas || profile.city} · Availability: {profile.availability || 'Flexible'}
              </p>
            </div>
            <div className="flex gap-6 text-right">
              <div>
                <p className="text-2xl font-bold text-[#F59E0B] tabular-nums font-display">
                  {loading ? '—' : pickupTasks.length + transitTasks.length}
                </p>
                <p className="text-[11px] text-white/70">Active Runs</p>
              </div>
              <div>
                <p className="text-2xl font-bold text-white tabular-nums font-display">
                  {loading ? '—' : completedTasks.length}
                </p>
                <p className="text-[11px] text-white/70">Completed</p>
              </div>
            </div>
          </div>

          {selectedTask && (
            <div className="space-y-2">
              <p className="text-xs font-semibold text-[#1E2421]">
                Active Dispatch Route: {selectedTask.donorName} → {selectedTask.ngoName}
              </p>
              <RescueMap
                donations={[]}
                heightClass="h-[340px]"
                routePoints={{
                  pickupLat: selectedTask.pickupLat,
                  pickupLng: selectedTask.pickupLng,
                  pickupLabel: `${selectedTask.donorName} (${selectedTask.pickupLocation})`,
                  deliveryLat: selectedTask.deliveryLat,
                  deliveryLng: selectedTask.deliveryLng,
                  deliveryLabel: `${selectedTask.ngoName} (${selectedTask.deliveryLocation})`,
                }}
              />
            </div>
          )}

          {renderTaskList(
            tasks.filter((t) => t.collectionStatus !== CollectionStatus.COMPLETED),
            'No active pickup runs assigned to you yet. Approved NGOs can assign you to upcoming rescues.'
          )}
        </div>
      )}

      {activeTab === 'assigned' &&
        renderTaskList(tasks, 'No tasks have been assigned to your volunteer profile yet.')}
      {activeTab === 'pickup' &&
        renderTaskList(pickupTasks, 'No pending kitchen pickups awaiting verification.')}
      {activeTab === 'delivery' &&
        renderTaskList(transitTasks, 'No active deliveries currently in transit.')}
      {activeTab === 'distribution' &&
        renderTaskList(distributionTasks, 'No tasks currently in NGO distribution stage.')}
      {activeTab === 'completed' &&
        renderTaskList(completedTasks, 'Completed food rescue runs will appear here.')}
      {activeTab === 'notifications' && (
        <NotificationsPanel notifications={notifications} onRefresh={loadVolunteerData} />
      )}
      {activeTab === 'profile' && <AccountProfilePanel />}
    </DashboardLayout>
  );
};
