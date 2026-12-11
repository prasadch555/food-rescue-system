import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Clock,
  MapPin,
  ShieldCheck,
  CheckCircle2,
  Send,
} from 'lucide-react';
import { Navbar } from '../components/Navbar';
import { SafeImage } from '../components/SafeImage';
import { DonationDetailModal } from '../components/DonationDetailModal';
import {
  fetchPublicPlatformSnapshot,
  PlatformStats,
  submitContactMessage,
} from '../services/foodbridgeService';
import {
  DonationStatus,
  FoodDistribution,
  FoodDonation,
  GENERATED_IMAGES,
  UserPublicProfile,
  formatStatusLabel,
} from '../types/foodbridge';
import { useToast } from '../context/ToastContext';

export const HomePage: React.FC = () => {
  const { showToast } = useToast();
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState<PlatformStats>({
    totalDonationsCount: 0,
    liveDonationsCount: 0,
    sampleDonationsCount: 0,
    totalMealsDonated: 0,
    totalMealsDistributed: 0,
    peopleBenefited: 0,
    registeredNgos: 0,
    activeDonors: 0,
    registeredVolunteers: 0,
    hasSampleData: false,
  });
  const [donations, setDonations] = useState<FoodDonation[]>([]);
  const [ngos, setNgos] = useState<UserPublicProfile[]>([]);
  const [distributions, setDistributions] = useState<FoodDistribution[]>([]);
  const [selectedDonation, setSelectedDonation] = useState<FoodDonation | null>(null);

  // Contact form
  const [contactName, setContactName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactOrg, setContactOrg] = useState('');
  const [contactMessage, setContactMessage] = useState('');
  const [sendingContact, setSendingContact] = useState(false);

  const loadSnapshot = async () => {
    setLoading(true);
    try {
      const data = await fetchPublicPlatformSnapshot();
      setStats(data.stats);
      setDonations(data.donations);
      setNgos(data.ngos);
      setDistributions(data.distributions);
    } catch (err) {
      console.error('Failed to load platform snapshot:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSnapshot();
  }, []);

  const availableDonations = donations
    .filter(
      (d) =>
        d.status === DonationStatus.AVAILABLE || d.status === DonationStatus.PARTIALLY_CLAIMED
    )
    .slice(0, 6);

  const handleContactSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!contactName.trim() || !contactEmail.trim() || !contactMessage.trim()) return;
    setSendingContact(true);
    try {
      await submitContactMessage({
        name: contactName,
        email: contactEmail,
        organization: contactOrg,
        message: contactMessage,
      });
      showToast('success', 'Message received', 'Our food rescue coordination team will reply shortly.');
      setContactName('');
      setContactEmail('');
      setContactOrg('');
      setContactMessage('');
    } catch (err) {
      showToast('error', 'Failed to send message', err instanceof Error ? err.message : undefined);
    } finally {
      setSendingContact(false);
    }
  };

  const kpis = [
    { label: 'Food Batches Logged', value: stats.totalDonationsCount.toLocaleString(), unit: 'batches' },
    { label: 'Estimated Meals Donated', value: stats.totalMealsDonated.toLocaleString(), unit: 'meals' },
    { label: 'Meals Distributed', value: stats.totalMealsDistributed.toLocaleString(), unit: 'verified' },
    { label: 'Registered NGOs', value: stats.registeredNgos.toLocaleString(), unit: 'approved' },
    { label: 'Active Donors', value: stats.activeDonors.toLocaleString(), unit: 'partners' },
    { label: 'People Benefited', value: stats.peopleBenefited.toLocaleString(), unit: 'individuals' },
  ];

  const steps = [
    {
      num: '01.',
      title: 'Publish Safe Surplus',
      body: 'Hotels, hostels, banquet halls, and individuals log unserved surplus food with preparation time, storage conditions, allergens, and a mandatory FSSAI safety declaration.',
    },
    {
      num: '02.',
      title: 'Verified NGO Requests',
      body: 'Admin-approved NGOs browse live surplus by urgency and proximity, requesting full or partial quantities protected by atomic overbooking locks.',
    },
    {
      num: '03.',
      title: 'Code-Verified Collection',
      body: 'Volunteers receive pickup routes and verify handover at the kitchen gate using a unique 6-character pickup code with timestamped status updates.',
    },
    {
      num: '04.',
      title: 'Tracked Community Distribution',
      body: 'NGOs log actual beneficiary counts across orphanages, shelters, elder homes, and street communities until every rescued meal is accounted for.',
    },
  ];

  return (
    <div className="min-h-screen bg-[#FAF7F0] text-[#1E2421]">
      <Navbar />

      {/* HERO SECTION */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-14 lg:pt-14 lg:pb-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center">
            <p className="text-xs font-semibold tracking-wide text-[#1B5E3F] mb-3">
              FoodBridge · Save Food. Share Hope. Feed Lives.
            </p>
            <h1 className="text-4xl sm:text-5xl lg:text-[52px] font-bold tracking-tight text-[#1E2421] leading-[1.08] text-balance">
              Don’t Waste Food, Donate It to Someone in Need.
            </h1>
            <p className="mt-5 text-base sm:text-lg text-[#5A6560] leading-relaxed max-w-xl">
              Every meal matters. Connect with food donors, verified NGOs, and community volunteers to rescue safe surplus food and track its journey from commercial kitchens to neighborhood tables.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                to="/signup?role=org"
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-lg bg-[#1B5E3F] text-white text-sm font-semibold hover:bg-[#13452E] transition-colors whitespace-nowrap shrink-0"
              >
                Donate Food
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/signup?role=ngo"
                className="px-5 py-3.5 rounded-lg border border-[#1B5E3F] text-[#1B5E3F] text-sm font-semibold hover:bg-[#1B5E3F]/5 transition-colors whitespace-nowrap shrink-0"
              >
                Join as NGO
              </Link>
              <Link
                to="/available-food"
                className="px-4 py-3.5 text-sm font-semibold text-[#D96B27] hover:text-[#B95519] transition-colors whitespace-nowrap shrink-0"
              >
                Explore Available Food →
              </Link>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="h-full min-h-[320px] lg:min-h-[420px] rounded-2xl overflow-hidden border border-[#1E2421]/10 bg-white">
              <SafeImage
                src={GENERATED_IMAGES.hero}
                alt="Chefs and volunteers packing safe surplus meals in stainless catering containers"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>

        {/* LIVE DATABASE STATISTICS STRIP (Full-width row below hero split) */}
        <div className="mt-12 bg-white border border-[#1E2421]/10 rounded-2xl p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-4 mb-5 border-b border-[#1E2421]/8">
            <h2 className="text-sm font-semibold text-[#1E2421]">
              Live Platform Impact (Calculated Directly from Database Records)
            </h2>
            <span className="text-xs text-[#5A6560]">
              {loading
                ? 'Syncing database totals...'
                : stats.hasSampleData
                ? `Includes ${stats.sampleDonationsCount} clearly labeled demonstration records · ${stats.liveDonationsCount} live user entries`
                : `${stats.liveDonationsCount} verified live entries · ${stats.registeredVolunteers} volunteers`}
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-6">
            {kpis.map((item) => (
              <div key={item.label}>
                <p className="text-2xl sm:text-3xl font-bold text-[#1B5E3F] tabular-nums font-display">
                  {loading ? '—' : item.value}
                </p>
                <p className="text-xs font-medium text-[#1E2421] mt-1">{item.label}</p>
                <p className="text-[11px] text-[#5A6560]">{item.unit}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ABOUT & MISSION + WHY FOOD RESCUE MATTERS */}
      <section id="about" className="bg-white border-y border-[#1E2421]/10 py-16 lg:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          <div className="lg:col-span-5">
            <div className="h-full min-h-[300px] rounded-2xl overflow-hidden border border-[#1E2421]/10">
              <SafeImage
                src={GENERATED_IMAGES.communityDistribution}
                alt="Verified NGO volunteers distributing warm packaged meals with dignity"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
          <div className="lg:col-span-7 flex flex-col justify-center space-y-6">
            <div>
              <p className="text-xs font-semibold text-[#D96B27] mb-2">About FoodBridge & Our Mission</p>
              <h2 className="text-3xl font-bold text-[#1E2421] tracking-tight text-balance">
                Closing the gap between surplus commercial kitchens and hungry neighbors.
              </h2>
              <p className="mt-4 text-sm sm:text-base text-[#5A6560] leading-relaxed">
                Every evening, hotels, hostels, college messes, and banquet halls discard untouched, freshly cooked meals simply because there is no safe, accountable bridge to local relief organizations. FoodBridge enforces strict food-safety time windows, verifies every NGO before granting access, and tracks every kilogram from kitchen handover to beneficiary meal service.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-4 border-t border-[#1E2421]/10">
              <div>
                <h3 className="text-sm font-semibold text-[#1E2421] mb-1.5">
                  Food Safety & FSSAI Standards
                </h3>
                <p className="text-xs text-[#5A6560] leading-relaxed">
                  Only unserved, hygienic food held within safe consumption windows is accepted. Plate leftovers, spoiled items, or undeclared allergens are strictly prohibited.
                </p>
              </div>
              <div>
                <h3 className="text-sm font-semibold text-[#1E2421] mb-1.5">
                  End-to-End Accountability
                </h3>
                <p className="text-xs text-[#5A6560] leading-relaxed">
                  Atomic quantity locking prevents overbooking, 6-digit pickup codes verify every handover, and partial distribution logs document real people nourished.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* HOW FOODBRIDGE WORKS */}
      <section id="how-it-works" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-20">
        <div className="max-w-2xl mb-10">
          <p className="text-xs font-semibold text-[#1B5E3F] mb-2">Rescue Workflow</p>
          <h2 className="text-3xl font-bold text-[#1E2421] tracking-tight text-balance">
            How FoodBridge moves safe surplus in under two hours.
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {steps.map((s) => (
            <div
              key={s.num}
              className="bg-white border border-[#1E2421]/10 rounded-xl p-6 flex flex-col justify-between"
            >
              <div>
                <p className="text-sm font-mono font-semibold text-[#D96B27] mb-3">{s.num}</p>
                <h3 className="text-base font-bold text-[#1E2421] mb-2">{s.title}</h3>
                <p className="text-sm text-[#5A6560] leading-relaxed">{s.body}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* LIVE AVAILABLE FOOD DONATIONS */}
      <section className="bg-white border-y border-[#1E2421]/10 py-16 lg:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
            <div>
              <p className="text-xs font-semibold text-[#1B5E3F] mb-2">Live Food Board</p>
              <h2 className="text-3xl font-bold text-[#1E2421] tracking-tight">
                Available Food Donations
              </h2>
            </div>
            <Link
              to="/available-food"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#1B5E3F] hover:underline whitespace-nowrap shrink-0"
            >
              View All Live Donations
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {[1, 2, 3].map((n) => (
                <div key={n} className="h-80 rounded-xl bg-[#FAF7F0] animate-pulse border border-[#1E2421]/8" />
              ))}
            </div>
          ) : availableDonations.length === 0 ? (
            <div className="bg-[#FAF7F0] border border-[#1E2421]/10 rounded-xl p-10 text-center">
              <p className="text-base font-semibold text-[#1E2421]">
                No surplus food batches are currently listed.
              </p>
              <p className="text-sm text-[#5A6560] mt-1.5 max-w-md mx-auto">
                Sign in as a donor to publish a fresh surplus donation, or sign in as Administrator to load the labeled demonstration dataset.
              </p>
              <div className="mt-5 flex justify-center gap-3">
                <Link
                  to="/signup?role=org"
                  className="px-5 py-2.5 rounded-lg bg-[#1B5E3F] text-white text-sm font-medium hover:bg-[#13452E]"
                >
                  Publish First Donation
                </Link>
                <Link
                  to="/login"
                  className="px-5 py-2.5 rounded-lg border border-[#1E2421]/15 text-sm font-medium text-[#1E2421] hover:bg-white"
                >
                  Sign In
                </Link>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {availableDonations.map((don) => (
                <article
                  key={don.id}
                  className="bg-[#FAF7F0]/60 border border-[#1E2421]/10 rounded-xl overflow-hidden flex flex-col hover:border-[#1B5E3F]/40 transition-colors"
                >
                  <div className="h-44 w-full overflow-hidden">
                    <SafeImage
                      src={don.imageUrl}
                      alt={don.foodName}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="p-5 flex-1 flex flex-col">
                    <p className="text-xs text-[#5A6560] truncate">
                      {don.category} · {don.foodType} · {formatStatusLabel(don.status)}
                      {don.isSampleData ? ' · Sample Data' : ''}
                    </p>
                    <h3 className="text-base font-bold text-[#1E2421] mt-1.5 leading-snug">
                      {don.foodName}
                    </h3>
                    <p className="text-xs text-[#5A6560] mt-1">{don.donorName}</p>

                    <div className="mt-4 pt-3 border-t border-[#1E2421]/8 space-y-1.5 text-xs text-[#5A6560]">
                      <div className="flex items-center justify-between">
                        <span>Available Quantity</span>
                        <span className="font-semibold text-[#1B5E3F] tabular-nums">
                          {don.remainingQuantity} {don.quantityUnit} (~{don.estimatedMeals} meals)
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 truncate">
                        <MapPin className="w-3.5 h-3.5 text-[#D96B27] shrink-0" />
                        <span className="truncate">
                          {don.pickupArea}, {don.city}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 font-mono text-[11px]">
                        <Clock className="w-3.5 h-3.5 text-[#1B5E3F] shrink-0" />
                        <span>Pickup by {don.pickupDeadline.replace('T', ' ')}</span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setSelectedDonation(don)}
                      className="mt-5 w-full py-2.5 rounded-lg bg-white border border-[#1E2421]/15 text-xs font-semibold text-[#1E2421] hover:border-[#1B5E3F] hover:text-[#1B5E3F] transition-colors cursor-pointer"
                    >
                      View Details
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* FEATURED NGOS & RECENT RESCUE DISTRIBUTIONS */}
      <section id="ngos" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          {/* Verified NGOs */}
          <div className="lg:col-span-7">
            <p className="text-xs font-semibold text-[#1B5E3F] mb-2">Verified Recovery Partners</p>
            <h2 className="text-2xl sm:text-3xl font-bold text-[#1E2421] tracking-tight mb-6">
              Featured NGOs
            </h2>
            {ngos.length === 0 ? (
              <div className="bg-white border border-[#1E2421]/10 rounded-xl p-6 text-sm text-[#5A6560]">
                Approved NGOs registered on FoodBridge will appear here automatically.
              </div>
            ) : (
              <div className="space-y-4">
                {ngos.slice(0, 4).map((ngo) => (
                  <div
                    key={ngo.uid}
                    className="bg-white border border-[#1E2421]/10 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-base font-bold text-[#1E2421]">
                          {ngo.organizationName || ngo.displayName}
                        </h3>
                        {ngo.verifiedBadge && (
                          <ShieldCheck
                            className="w-4 h-4 text-[#1B5E3F] shrink-0"
                            aria-label="Verified Organization"
                          />
                        )}
                      </div>
                      <p className="text-xs text-[#5A6560] mt-1">
                        {ngo.city} · Serves: {ngo.beneficiaryCategories || 'Community Shelters'}
                        {ngo.isSampleData ? ' · Sample Data' : ''}
                      </p>
                      {ngo.serviceAreas && (
                        <p className="text-xs text-[#5A6560] mt-0.5">
                          Coverage: {ngo.serviceAreas}
                        </p>
                      )}
                    </div>
                    <div className="text-left sm:text-right shrink-0">
                      <p className="text-lg font-bold text-[#1B5E3F] tabular-nums">
                        {ngo.peopleServed.toLocaleString()}
                      </p>
                      <p className="text-[11px] text-[#5A6560]">daily reach</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Recent Rescue Activities & Community Impact */}
          <div className="lg:col-span-5">
            <p className="text-xs font-semibold text-[#D96B27] mb-2">Verified Handover Logs</p>
            <h2 className="text-2xl sm:text-3xl font-bold text-[#1E2421] tracking-tight mb-6">
              Recent Rescue Activities
            </h2>
            <div className="bg-white border border-[#1E2421]/10 rounded-xl divide-y divide-[#1E2421]/8">
              {distributions.length === 0 ? (
                <div className="p-6 text-sm text-[#5A6560]">
                  Verified meal distributions logged by NGOs will appear here with beneficiary counts and areas served.
                </div>
              ) : (
                distributions.slice(0, 4).map((dist) => (
                  <div key={dist.id} className="p-5">
                    <p className="text-xs text-[#5A6560] font-mono">
                      {dist.distributionDate} · {dist.beneficiaryCategory}
                      {dist.isSampleData ? ' · Sample Record' : ''}
                    </p>
                    <h3 className="text-sm font-bold text-[#1E2421] mt-1">{dist.foodName}</h3>
                    <p className="text-xs text-[#5A6560] mt-1 leading-relaxed">
                      Distributed by <strong className="text-[#1E2421]">{dist.ngoName}</strong> in{' '}
                      {dist.distributionArea} —{' '}
                      <strong className="text-[#1B5E3F] tabular-nums">
                        {dist.peopleBenefited} people fed
                      </strong>{' '}
                      ({dist.quantityDistributed} {dist.quantityUnit}).
                    </p>
                  </div>
                ))
              )}
            </div>

            {/* Community Partner Quote */}
            <div className="mt-6 bg-[#1B5E3F] text-white rounded-xl p-6">
              <p className="text-sm leading-relaxed">
                “Before coordinating pickups digitally, evening kitchen surplus often missed shelter meal timings. With 6-digit pickup verification and partial batch claims, our volunteers deliver hot meals safely within 35 minutes.”
              </p>
              <p className="text-xs text-white/80 mt-4 font-medium">
                Ananya Kulkarni · Operations Coordinator, Community Food Recovery Network (Illustrative Case Study)
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* CONTACT US SECTION */}
      <section id="contact" className="bg-white border-t border-[#1E2421]/10 py-16 lg:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-5">
            <p className="text-xs font-semibold text-[#1B5E3F] mb-2">Contact FoodBridge</p>
            <h2 className="text-3xl font-bold text-[#1E2421] tracking-tight">
              Partner with us to end avoidable food waste.
            </h2>
            <p className="text-sm text-[#5A6560] mt-3 leading-relaxed">
              Whether you operate a hotel chain, university hostel, banquet venue, or grassroots NGO, reach out to onboard your kitchens or volunteer fleet.
            </p>
            <div className="mt-6 space-y-2.5 text-sm text-[#1E2421]">
              <p className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#1B5E3F]" />
                Food Safety Helpline & FSSAI Guidance
              </p>
              <p className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#1B5E3F]" />
                Rapid NGO Verification Desk
              </p>
              <p className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#1B5E3F]" />
                Event & Wedding Bulk Rescue Scheduling
              </p>
            </div>
          </div>

          <form
            onSubmit={handleContactSubmit}
            className="lg:col-span-7 bg-[#FAF7F0] border border-[#1E2421]/10 rounded-2xl p-6 sm:p-8 space-y-4"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#1E2421] mb-1">Full Name *</label>
                <input
                  type="text"
                  required
                  value={contactName}
                  onChange={(e) => setContactName(e.target.value)}
                  placeholder="Your name"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#1E2421]/15 bg-white text-sm focus:outline-none focus:border-[#1B5E3F]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#1E2421] mb-1">Email Address *</label>
                <input
                  type="email"
                  required
                  value={contactEmail}
                  onChange={(e) => setContactEmail(e.target.value)}
                  placeholder="you@organization.org"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#1E2421]/15 bg-white text-sm focus:outline-none focus:border-[#1B5E3F]"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#1E2421] mb-1">
                Hotel / Hostel / NGO Name (Optional)
              </label>
              <input
                type="text"
                value={contactOrg}
                onChange={(e) => setContactOrg(e.target.value)}
                placeholder="Organization name"
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#1E2421]/15 bg-white text-sm focus:outline-none focus:border-[#1B5E3F]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#1E2421] mb-1">Message *</label>
              <textarea
                required
                rows={4}
                value={contactMessage}
                onChange={(e) => setContactMessage(e.target.value)}
                placeholder="Tell us how you would like to donate food, register your NGO, or coordinate rescue pickups..."
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#1E2421]/15 bg-white text-sm focus:outline-none focus:border-[#1B5E3F]"
              />
            </div>
            <button
              type="submit"
              disabled={sendingContact}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-[#1B5E3F] text-white text-sm font-semibold hover:bg-[#13452E] transition-colors cursor-pointer disabled:opacity-60"
            >
              <Send className="w-4 h-4" />
              {sendingContact ? 'Sending...' : 'Send Message'}
            </button>
          </form>
        </div>
      </section>

      {/* QUIET FOOTER */}
      <footer className="bg-[#1E2421] text-white/80 py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div>
            <p className="text-lg font-bold text-white font-display">FoodBridge</p>
            <p className="text-xs text-white/60 mt-1">
              Save Food. Share Hope. Feed Lives. · FSSAI-Aligned Safe Surplus Rescue
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-6 text-xs">
            <Link to="/available-food" className="hover:text-white">
              Available Food
            </Link>
            <Link to="/map" className="hover:text-white">
              Rescue Map
            </Link>
            <Link to="/signup" className="hover:text-white">
              Sign Up
            </Link>
            <Link to="/login" className="hover:text-white">
              Login
            </Link>
          </div>
          <p className="text-xs text-white/50">
            © {new Date().getFullYear()} FoodBridge Platform.
          </p>
        </div>
      </footer>

      <DonationDetailModal
        donation={selectedDonation}
        onClose={() => setSelectedDonation(null)}
        onRequestSubmitted={loadSnapshot}
      />
    </div>
  );
};
