import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  LayoutDashboard,
  Users,
  Building2,
  HeartHandshake,
  Bike,
  ShieldCheck,
  Package,
  Inbox,
  Truck,
  CheckCircle2,
  AlertTriangle,
  BarChart3,
  FileSpreadsheet,
  Settings,
  Download,
  Database,
} from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  CartesianGrid,
} from 'recharts';
import { collection, doc, getDoc, getDocs, limit, query } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { DashboardLayout, SidebarNavItem } from '../components/DashboardLayout';
import { AccountProfilePanel } from '../components/AccountProfilePanel';
import {
  adminUpdateUserStatus,
  updateComplaintAdmin,
} from '../services/foodbridgeService';
import { seedSampleDemonstrationData } from '../lib/seedData';
import {
  AccountStatus,
  AuditLog,
  Complaint,
  DonationStatus,
  FoodCollection,
  FoodDistribution,
  FoodDonation,
  FoodRequest,
  UserPublicProfile,
  UserRole,
  formatRoleLabel,
  formatStatusLabel,
} from '../types/foodbridge';

const CHART_COLORS = ['#1B5E3F', '#D96B27', '#2E7D5B', '#E5955A', '#4A9975', '#8C5E3C'];

export const AdminDashboard: React.FC = () => {
  const { profile } = useAuth();
  const { showToast } = useToast();

  const [activeTab, setActiveTab] = useState('overview');
  const [users, setUsers] = useState<UserPublicProfile[]>([]);
  const [donations, setDonations] = useState<FoodDonation[]>([]);
  const [requests, setRequests] = useState<FoodRequest[]>([]);
  const [collections, setCollections] = useState<FoodCollection[]>([]);
  const [distributions, setDistributions] = useState<FoodDistribution[]>([]);
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [seededAlready, setSeededAlready] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [loading, setLoading] = useState(true);

  const loadAdminData = useCallback(async () => {
    setLoading(true);
    try {
      const [
        usersSnap,
        donSnap,
        reqSnap,
        colSnap,
        distSnap,
        cmpSnap,
        audSnap,
        metaSnap,
      ] = await Promise.all([
        getDocs(query(collection(db, 'users'), limit(200))),
        getDocs(query(collection(db, 'donations'), limit(200))),
        getDocs(query(collection(db, 'foodRequests'), limit(200))),
        getDocs(query(collection(db, 'collections'), limit(200))),
        getDocs(query(collection(db, 'distributions'), limit(200))),
        getDocs(query(collection(db, 'complaints'), limit(100))),
        getDocs(query(collection(db, 'auditLogs'), limit(100))),
        getDoc(doc(db, 'appMeta', 'seedSentinel')),
      ]);

      setUsers(usersSnap.docs.map((d) => d.data() as UserPublicProfile));
      setDonations(
        donSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<FoodDonation, 'id'>) }))
      );
      setRequests(
        reqSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<FoodRequest, 'id'>) }))
      );
      setCollections(
        colSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<FoodCollection, 'id'>) }))
      );
      setDistributions(
        distSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<FoodDistribution, 'id'>) }))
      );
      setComplaints(
        cmpSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Complaint, 'id'>) }))
      );
      setAuditLogs(
        audSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AuditLog, 'id'>) }))
      );
      setSeededAlready(metaSnap.exists() && Boolean(metaSnap.data()?.seeded));
    } catch (err) {
      console.error('Error loading admin dashboard:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAdminData();
  }, [loadAdminData]);

  const donors = useMemo(
    () =>
      users.filter(
        (u) => u.role === UserRole.ORG_DONOR || u.role === UserRole.INDIVIDUAL_DONOR
      ),
    [users]
  );
  const ngos = useMemo(() => users.filter((u) => u.role === UserRole.NGO), [users]);
  const volunteers = useMemo(() => users.filter((u) => u.role === UserRole.VOLUNTEER), [users]);
  const pendingApprovals = useMemo(
    () =>
      users.filter(
        (u) =>
          u.accountStatus === AccountStatus.PENDING_APPROVAL ||
          (u.role === UserRole.ORG_DONOR && !u.verifiedBadge && u.accountStatus === AccountStatus.ACTIVE)
      ),
    [users]
  );

  // Real Recharts datasets derived strictly from Firestore records
  const categoryData = useMemo(() => {
    const map: Record<string, number> = {};
    donations.forEach((d) => {
      map[d.category] = (map[d.category] || 0) + (d.estimatedMeals || 0);
    });
    return Object.entries(map)
      .map(([name, meals]) => ({ name, meals }))
      .sort((a, b) => b.meals - a.meals);
  }, [donations]);

  const beneficiaryData = useMemo(() => {
    const map: Record<string, number> = {};
    distributions.forEach((d) => {
      map[d.beneficiaryCategory] = (map[d.beneficiaryCategory] || 0) + (d.peopleBenefited || 0);
    });
    return Object.entries(map).map(([name, value]) => ({ name, value }));
  }, [distributions]);

  const donorContributionData = useMemo(() => {
    const map: Record<string, number> = {};
    donations.forEach((d) => {
      map[d.donorName] = (map[d.donorName] || 0) + (d.estimatedMeals || 0);
    });
    return Object.entries(map)
      .map(([name, meals]) => ({ name: name.slice(0, 18), meals }))
      .sort((a, b) => b.meals - a.meals)
      .slice(0, 6);
  }, [donations]);

  const ngoPerformanceData = useMemo(() => {
    const map: Record<string, number> = {};
    distributions.forEach((d) => {
      map[d.ngoName] = (map[d.ngoName] || 0) + (d.peopleBenefited || 0);
    });
    return Object.entries(map)
      .map(([name, people]) => ({ name: name.slice(0, 18), people }))
      .sort((a, b) => b.people - a.people)
      .slice(0, 6);
  }, [distributions]);

  if (!profile) return null;

  const handleStatusChange = async (
    target: UserPublicProfile,
    newStatus: AccountStatus,
    verifiedBadge?: boolean
  ) => {
    try {
      await adminUpdateUserStatus({
        targetUser: target,
        newStatus,
        verifiedBadge,
        actorUid: profile.uid,
        actorName: profile.displayName,
      });
      showToast(
        'success',
        `Updated ${target.organizationName || target.displayName}`,
        `Status set to ${formatStatusLabel(newStatus)}.`
      );
      loadAdminData();
    } catch (err) {
      showToast('error', 'Action failed', err instanceof Error ? err.message : undefined);
    }
  };

  const handleSeedDemo = async () => {
    setSeeding(true);
    try {
      await seedSampleDemonstrationData(profile.uid);
      showToast(
        'success',
        'Sample Demonstration Data Loaded',
        'Added 5 hotels, 3 hostels, 5 individual donors, 5 NGOs, 5 volunteers, and 15 labeled food donations.'
      );
      await loadAdminData();
    } catch (err) {
      showToast('error', 'Seeding failed', err instanceof Error ? err.message : undefined);
    } finally {
      setSeeding(false);
    }
  };

  const handleResolveComplaint = async (c: Complaint, status: Complaint['status']) => {
    try {
      await updateComplaintAdmin(
        c.id,
        status,
        `Reviewed by ${profile.displayName} on ${new Date().toISOString().slice(0, 10)}`,
        profile.uid,
        profile.displayName
      );
      showToast('success', `Complaint marked ${status}`);
      loadAdminData();
    } catch (err) {
      showToast('error', 'Failed to update complaint', err instanceof Error ? err.message : undefined);
    }
  };

  const downloadCsvReport = (type: 'donations' | 'distributions') => {
    const rows =
      type === 'donations'
        ? [
            ['Code', 'Food Name', 'Donor', 'Category', 'Type', 'Qty', 'Remaining', 'Unit', 'Est Meals', 'City', 'Status', 'Sample'],
            ...donations.map((d) => [
              d.donationCode,
              `"${d.foodName.replace(/"/g, '""')}"`,
              `"${d.donorName.replace(/"/g, '""')}"`,
              d.category,
              d.foodType,
              d.quantity,
              d.remainingQuantity,
              d.quantityUnit,
              d.estimatedMeals,
              d.city,
              d.status,
              d.isSampleData ? 'YES' : 'NO',
            ]),
          ]
        : [
            ['Date', 'Code', 'Food Name', 'NGO', 'Beneficiary Group', 'Area', 'Qty Distributed', 'People Benefited', 'Sample'],
            ...distributions.map((d) => [
              d.distributionDate,
              d.donationCode,
              `"${d.foodName.replace(/"/g, '""')}"`,
              `"${d.ngoName.replace(/"/g, '""')}"`,
              d.beneficiaryCategory,
              `"${d.distributionArea.replace(/"/g, '""')}"`,
              `${d.quantityDistributed} ${d.quantityUnit}`,
              d.peopleBenefited,
              d.isSampleData ? 'YES' : 'NO',
            ]),
          ];
    const csv = rows.map((r) => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `foodbridge-${type}-report-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    showToast('success', `Downloaded ${type} CSV report`);
  };

  const navItems: SidebarNavItem[] = [
    { id: 'overview', label: 'Dashboard', icon: LayoutDashboard },
    {
      id: 'verify',
      label: 'Verify Organizations',
      icon: ShieldCheck,
      badgeCount: pendingApprovals.length,
    },
    { id: 'users', label: 'Manage Users', icon: Users },
    { id: 'donors', label: 'Manage Donors', icon: Building2 },
    { id: 'ngos', label: 'Manage NGOs', icon: HeartHandshake },
    { id: 'volunteers', label: 'Manage Volunteers', icon: Bike },
    { id: 'donations', label: 'Manage Donations', icon: Package },
    { id: 'requests', label: 'Manage Requests', icon: Inbox },
    { id: 'collections', label: 'Collection Monitoring', icon: Truck },
    { id: 'distributions', label: 'Distribution Monitoring', icon: CheckCircle2 },
    {
      id: 'complaints',
      label: 'Complaints',
      icon: AlertTriangle,
      badgeCount: complaints.filter((c) => c.status === 'OPEN').length,
    },
    { id: 'analytics', label: 'Analytics', icon: BarChart3 },
    { id: 'reports', label: 'Reports & Audit', icon: FileSpreadsheet },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  const renderUserTable = (list: UserPublicProfile[], title: string) => (
    <div className="bg-white border border-[#1E2421]/10 rounded-xl overflow-hidden">
      <div className="px-6 py-4 border-b border-[#1E2421]/10 flex items-center justify-between">
        <h2 className="text-base font-bold text-[#1E2421]">
          {title} ({list.length})
        </h2>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-[#FAF7F0] text-[#5A6560] border-b border-[#1E2421]/10">
            <tr>
              <th className="py-3 px-4 font-semibold">Organization / Name</th>
              <th className="py-3 px-4 font-semibold">Role</th>
              <th className="py-3 px-4 font-semibold">City</th>
              <th className="py-3 px-4 font-semibold">Status</th>
              <th className="py-3 px-4 font-semibold text-right">Governance Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#1E2421]/8">
            {list.map((u) => (
              <tr key={u.uid} className="hover:bg-[#FAF7F0]/50">
                <td className="py-3 px-4">
                  <p className="font-semibold text-[#1E2421]">
                    {u.organizationName || u.displayName}
                    {u.isSampleData && (
                      <span className="ml-2 text-[10px] font-mono text-[#5A6560]">(Sample)</span>
                    )}
                  </p>
                  <p className="text-[11px] text-[#5A6560]">
                    {u.displayName} · {u.verifiedBadge ? 'Verified' : 'Unverified'}
                  </p>
                </td>
                <td className="py-3 px-4">{formatRoleLabel(u.role)}</td>
                <td className="py-3 px-4">{u.city}</td>
                <td className="py-3 px-4 font-mono">{formatStatusLabel(u.accountStatus)}</td>
                <td className="py-3 px-4 text-right space-x-1.5 whitespace-nowrap">
                  {u.role !== UserRole.ADMIN && (
                    <>
                      {(u.accountStatus !== AccountStatus.ACTIVE || !u.verifiedBadge) && (
                        <button
                          type="button"
                          onClick={() => handleStatusChange(u, AccountStatus.ACTIVE, true)}
                          className="px-2.5 py-1 rounded bg-[#1B5E3F] text-white font-semibold cursor-pointer"
                        >
                          Approve / Verify
                        </button>
                      )}
                      {u.accountStatus === AccountStatus.PENDING_APPROVAL && (
                        <button
                          type="button"
                          onClick={() => handleStatusChange(u, AccountStatus.REJECTED, false)}
                          className="px-2.5 py-1 rounded border border-red-200 text-red-700 font-medium cursor-pointer"
                        >
                          Reject
                        </button>
                      )}
                      {u.accountStatus === AccountStatus.ACTIVE && (
                        <button
                          type="button"
                          onClick={() => handleStatusChange(u, AccountStatus.SUSPENDED, false)}
                          className="px-2.5 py-1 rounded border border-[#1E2421]/20 text-[#5A6560] font-medium cursor-pointer"
                        >
                          Suspend
                        </button>
                      )}
                    </>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );

  return (
    <DashboardLayout
      theme="command"
      workspaceTitle="FoodBridge Administration"
      navItems={navItems}
      activeTab={activeTab}
      onSelectTab={setActiveTab}
      headerAction={
        !seededAlready ? (
          <button
            type="button"
            disabled={seeding}
            onClick={handleSeedDemo}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#D96B27] text-white text-xs font-semibold hover:bg-[#B95519] cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-60"
          >
            <Database className="w-3.5 h-3.5" />
            {seeding ? 'Loading Sample Data...' : 'Load Sample Demo Dataset'}
          </button>
        ) : (
          <button
            type="button"
            onClick={() => downloadCsvReport('donations')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#1B5E3F] text-white text-xs font-semibold hover:bg-[#13452E] cursor-pointer whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV Report
          </button>
        )
      }
    >
      {/* OVERVIEW */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
            {[
              { label: 'Total Users', val: users.length },
              { label: 'Total Donors', val: donors.length },
              { label: 'Registered NGOs', val: ngos.length },
              { label: 'Volunteers', val: volunteers.length },
              { label: 'Pending Approvals', val: pendingApprovals.length },
              { label: 'Total Donations', val: donations.length },
              {
                label: 'Active Donations',
                val: donations.filter(
                  (d) =>
                    d.status === DonationStatus.AVAILABLE ||
                    d.status === DonationStatus.PARTIALLY_CLAIMED
                ).length,
              },
              {
                label: 'Completed Donations',
                val: donations.filter((d) => d.status === DonationStatus.COMPLETED).length,
              },
              {
                label: 'Est. Meals Rescued',
                val: donations.reduce((s, d) => s + (d.estimatedMeals || 0), 0),
              },
              {
                label: 'People Benefited',
                val: distributions.reduce((s, d) => s + (d.peopleBenefited || 0), 0),
              },
            ].map((kpi) => (
              <div key={kpi.label} className="bg-white border border-[#1E2421]/10 rounded-xl p-4">
                <p className="text-[11px] text-[#5A6560]">{kpi.label}</p>
                <p className="text-2xl font-bold text-[#0F291E] tabular-nums mt-1 font-display">
                  {loading ? '—' : kpi.val.toLocaleString()}
                </p>
              </div>
            ))}
          </div>

          {pendingApprovals.length > 0 &&
            renderUserTable(pendingApprovals, 'Pending NGO & Organization Verification Queue')}

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white border border-[#1E2421]/10 rounded-xl p-6">
              <h2 className="text-sm font-bold text-[#1E2421] mb-4">
                Food Category Analysis (Estimated Meals)
              </h2>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={categoryData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                    <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="meals" fill="#1B5E3F" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-white border border-[#1E2421]/10 rounded-xl p-6">
              <h2 className="text-sm font-bold text-[#1E2421] mb-4">
                Beneficiary Reach by Category
              </h2>
              <div className="h-64">
                {beneficiaryData.length === 0 ? (
                  <p className="text-xs text-[#5A6560] pt-16 text-center">
                    No distribution records logged yet.
                  </p>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={beneficiaryData}
                        dataKey="value"
                        nameKey="name"
                        outerRadius={88}
                        label
                      >
                        {beneficiaryData.map((_, i) => (
                          <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'verify' &&
        renderUserTable(pendingApprovals, 'Organizations & NGOs Awaiting Verification')}
      {activeTab === 'users' && renderUserTable(users, 'All Registered Accounts')}
      {activeTab === 'donors' && renderUserTable(donors, 'Registered Food Donors')}
      {activeTab === 'ngos' && renderUserTable(ngos, 'Registered NGOs')}
      {activeTab === 'volunteers' && renderUserTable(volunteers, 'Registered Volunteers')}

      {/* DONATIONS MONITORING */}
      {activeTab === 'donations' && (
        <div className="bg-white border border-[#1E2421]/10 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-[#1E2421]/10">
            <h1 className="text-base font-bold text-[#1E2421]">
              All Food Donations ({donations.length})
            </h1>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#FAF7F0] text-[#5A6560] border-b border-[#1E2421]/10">
                <tr>
                  <th className="py-3 px-4 font-semibold">Code</th>
                  <th className="py-3 px-4 font-semibold">Food Item</th>
                  <th className="py-3 px-4 font-semibold">Donor</th>
                  <th className="py-3 px-4 font-semibold">Category</th>
                  <th className="py-3 px-4 font-semibold text-right">Remaining / Total</th>
                  <th className="py-3 px-4 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1E2421]/8">
                {donations.map((d) => (
                  <tr key={d.id}>
                    <td className="py-3 px-4 font-mono">{d.donationCode}</td>
                    <td className="py-3 px-4 font-semibold text-[#1E2421]">
                      {d.foodName}
                      {d.isSampleData && (
                        <span className="ml-1.5 text-[10px] font-mono text-[#5A6560]">(Sample)</span>
                      )}
                    </td>
                    <td className="py-3 px-4">{d.donorName}</td>
                    <td className="py-3 px-4">{d.category}</td>
                    <td className="py-3 px-4 text-right tabular-nums">
                      {d.remainingQuantity}/{d.quantity} {d.quantityUnit}
                    </td>
                    <td className="py-3 px-4 font-mono">{formatStatusLabel(d.status)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* REQUESTS MONITORING */}
      {activeTab === 'requests' && (
        <div className="bg-white border border-[#1E2421]/10 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-[#1E2421]/10">
            <h1 className="text-base font-bold text-[#1E2421]">
              NGO Food Requests ({requests.length})
            </h1>
          </div>
          <div className="divide-y divide-[#1E2421]/8">
            {requests.map((r) => (
              <div key={r.id} className="p-4 flex flex-wrap justify-between gap-3 text-xs">
                <div>
                  <p className="font-mono text-[#5A6560]">
                    {r.donationCode} · Code {r.pickupCode} · {formatStatusLabel(r.status)}
                  </p>
                  <p className="font-bold text-[#1E2421] text-sm mt-0.5">{r.foodName}</p>
                  <p className="text-[#5A6560]">
                    {r.donorName} → {r.ngoName}
                  </p>
                </div>
                <p className="font-semibold text-[#1B5E3F] tabular-nums">
                  Requested {r.requestedQuantity} / Approved {r.approvedQuantity} {r.quantityUnit}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* COLLECTION MONITORING */}
      {activeTab === 'collections' && (
        <div className="bg-white border border-[#1E2421]/10 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-[#1E2421]/10">
            <h1 className="text-base font-bold text-[#1E2421]">
              Collection & Transit Monitoring ({collections.length})
            </h1>
          </div>
          <div className="divide-y divide-[#1E2421]/8">
            {collections.map((c) => (
              <div key={c.id} className="p-4 flex flex-wrap justify-between gap-3 text-xs">
                <div>
                  <p className="font-mono text-[#5A6560]">
                    {c.donationCode} · {formatStatusLabel(c.collectionStatus)} ·{' '}
                    {c.pickupVerified ? 'Code Verified' : 'Awaiting Verification'}
                  </p>
                  <p className="font-bold text-sm text-[#1E2421] mt-0.5">{c.foodName}</p>
                  <p className="text-[#5A6560]">
                    {c.donorName} → {c.ngoName} · Volunteer: {c.volunteerName || 'Unassigned'}
                  </p>
                </div>
                <p className="font-mono text-[#1B5E3F] tabular-nums">
                  {c.distributedQuantity}/{c.collectedQuantity} {c.quantityUnit} distributed
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* DISTRIBUTION MONITORING */}
      {activeTab === 'distributions' && (
        <div className="bg-white border border-[#1E2421]/10 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-[#1E2421]/10">
            <h1 className="text-base font-bold text-[#1E2421]">
              Verified Community Distributions ({distributions.length})
            </h1>
          </div>
          <div className="divide-y divide-[#1E2421]/8">
            {distributions.map((d) => (
              <div key={d.id} className="p-4 flex flex-wrap justify-between gap-3 text-xs">
                <div>
                  <p className="font-mono text-[#5A6560]">
                    {d.distributionDate} · {d.beneficiaryCategory} · {d.distributionArea}
                  </p>
                  <p className="font-bold text-sm text-[#1E2421] mt-0.5">{d.foodName}</p>
                  <p className="text-[#5A6560]">
                    NGO: {d.ngoName} · Lead: {d.volunteerName}
                  </p>
                </div>
                <p className="font-bold text-[#1B5E3F] text-sm tabular-nums">
                  {d.peopleBenefited} people fed
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* COMPLAINTS */}
      {activeTab === 'complaints' && (
        <div className="bg-white border border-[#1E2421]/10 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-[#1E2421]/10">
            <h1 className="text-base font-bold text-[#1E2421]">
              Food Safety & Operational Complaints ({complaints.length})
            </h1>
          </div>
          <div className="divide-y divide-[#1E2421]/8">
            {complaints.map((c) => (
              <div key={c.id} className="p-5 flex flex-wrap items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-mono text-[#D96B27]">
                    {c.category} · {c.status}
                  </p>
                  <h3 className="text-sm font-bold text-[#1E2421] mt-0.5">{c.subject}</h3>
                  <p className="text-xs text-[#5A6560] mt-1">{c.description}</p>
                  <p className="text-[11px] text-[#5A6560] mt-1">Reported by: {c.reporterName}</p>
                </div>
                {c.status !== 'RESOLVED' && (
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => handleResolveComplaint(c, 'RESOLVED')}
                      className="px-3 py-1.5 rounded-lg bg-[#1B5E3F] text-white text-xs font-semibold cursor-pointer"
                    >
                      Mark Resolved
                    </button>
                    <button
                      type="button"
                      onClick={() => handleResolveComplaint(c, 'DISMISSED')}
                      className="px-3 py-1.5 rounded-lg border border-[#1E2421]/15 text-xs text-[#5A6560] cursor-pointer"
                    >
                      Dismiss
                    </button>
                  </div>
                )}
              </div>
            ))}
            {complaints.length === 0 && (
              <p className="p-8 text-center text-sm text-[#5A6560]">
                No complaints or food safety alerts reported.
              </p>
            )}
          </div>
        </div>
      )}

      {/* FULL ANALYTICS */}
      {activeTab === 'analytics' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white border border-[#1E2421]/10 rounded-xl p-6">
            <h2 className="text-sm font-bold text-[#1E2421] mb-4">Top Donor Contributions (Meals)</h2>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={donorContributionData} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                  <XAxis type="number" tick={{ fontSize: 11 }} />
                  <YAxis type="category" dataKey="name" width={130} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="meals" fill="#D96B27" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="bg-white border border-[#1E2421]/10 rounded-xl p-6">
            <h2 className="text-sm font-bold text-[#1E2421] mb-4">NGO Performance (People Benefited)</h2>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={ngoPerformanceData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="people" fill="#1B5E3F" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="bg-white border border-[#1E2421]/10 rounded-xl p-6">
            <h2 className="text-sm font-bold text-[#1E2421] mb-4">Food Category Analysis</h2>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={categoryData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="meals" fill="#2E7D5B" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="bg-white border border-[#1E2421]/10 rounded-xl p-6">
            <h2 className="text-sm font-bold text-[#1E2421] mb-4">Beneficiary Categories Served</h2>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={beneficiaryData} dataKey="value" nameKey="name" outerRadius={95} label>
                    {beneficiaryData.map((_, i) => (
                      <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {/* REPORTS & AUDIT LOGS */}
      {activeTab === 'reports' && (
        <div className="space-y-6">
          <div className="bg-white border border-[#1E2421]/10 rounded-xl p-6 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="text-base font-bold text-[#1E2421]">Export Platform Reports (CSV)</h1>
              <p className="text-xs text-[#5A6560] mt-1">
                Download live database records with sample vs. production flags clearly preserved.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => downloadCsvReport('donations')}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#1B5E3F] text-white text-xs font-semibold cursor-pointer"
              >
                <Download className="w-4 h-4" />
                Download Donations CSV
              </button>
              <button
                type="button"
                onClick={() => downloadCsvReport('distributions')}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-[#1B5E3F] text-[#1B5E3F] text-xs font-semibold cursor-pointer"
              >
                <Download className="w-4 h-4" />
                Download Distributions CSV
              </button>
            </div>
          </div>

          <div className="bg-white border border-[#1E2421]/10 rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-[#1E2421]/10">
              <h2 className="text-sm font-bold text-[#1E2421]">
                Governance Audit Trail ({auditLogs.length})
              </h2>
            </div>
            <div className="divide-y divide-[#1E2421]/8">
              {auditLogs.map((log) => (
                <div key={log.id} className="px-6 py-3.5 text-xs">
                  <p className="font-mono text-[#1B5E3F] font-semibold">
                    {log.action} · {log.targetCollection}/{log.targetId}
                  </p>
                  <p className="text-[#1E2421] mt-0.5">{log.details}</p>
                  <p className="text-[#5A6560] text-[11px] mt-0.5">Actor: {log.actorName}</p>
                </div>
              ))}
              {auditLogs.length === 0 && (
                <p className="p-6 text-xs text-[#5A6560]">No administrative actions logged yet.</p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* SETTINGS & DEMO SEEDING */}
      {activeTab === 'settings' && (
        <div className="space-y-6">
          <div className="bg-white border border-[#1E2421]/10 rounded-xl p-6 max-w-4xl">
            <h2 className="text-base font-bold text-[#1E2421]">
              Demonstration Sample Data Control
            </h2>
            <p className="text-xs text-[#5A6560] mt-1 leading-relaxed">
              Load the structured demonstration dataset (5 hotels/restaurants, 3 hostels, 5 individual donors, 5 NGOs, 5 volunteers, and 15 food donations) into Firestore. Every sample record is explicitly tagged with <code className="font-mono">isSampleData: true</code> so live rescue claims remain clearly separated.
            </p>
            <button
              type="button"
              disabled={seeding || seededAlready}
              onClick={handleSeedDemo}
              className="mt-4 inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#D96B27] text-white text-xs font-semibold hover:bg-[#B95519] cursor-pointer disabled:opacity-50"
            >
              <Database className="w-4 h-4" />
              {seededAlready
                ? 'Sample Dataset Already Seeded'
                : seeding
                ? 'Seeding Database...'
                : 'Load Labeled Sample Dataset'}
            </button>
          </div>
          <AccountProfilePanel />
        </div>
      )}
    </DashboardLayout>
  );
};
