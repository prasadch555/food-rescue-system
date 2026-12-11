import React, { useEffect, useMemo, useState } from 'react';
import { Search, MapPin, Clock, SlidersHorizontal, LocateFixed } from 'lucide-react';
import { Navbar } from '../components/Navbar';
import { SafeImage } from '../components/SafeImage';
import { DonationDetailModal } from '../components/DonationDetailModal';
import { fetchPublicPlatformSnapshot } from '../services/foodbridgeService';
import {
  DonationStatus,
  FOOD_CATEGORIES,
  FOOD_TYPES,
  FoodDonation,
  formatStatusLabel,
  haversineDistanceKm,
} from '../types/foodbridge';

export const AvailableFoodPage: React.FC = () => {
  const [donations, setDonations] = useState<FoodDonation[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('ALL');
  const [foodType, setFoodType] = useState('ALL');
  const [cityFilter, setCityFilter] = useState('ALL');
  const [minQuantity, setMinQuantity] = useState(0);
  const [sortBy, setSortBy] = useState<'urgency' | 'nearest' | 'quantity'>('urgency');
  const [userCoords, setUserCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [selectedDonation, setSelectedDonation] = useState<FoodDonation | null>(null);

  const loadData = async () => {
    setLoading(true);
    try {
      const snap = await fetchPublicPlatformSnapshot();
      setDonations(
        snap.donations.filter(
          (d) =>
            d.status === DonationStatus.AVAILABLE ||
            d.status === DonationStatus.PARTIALLY_CLAIMED
        )
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const cities = useMemo(() => {
    return Array.from(new Set(donations.map((d) => d.city).filter(Boolean))).sort();
  }, [donations]);

  const requestLocation = () => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setSortBy('nearest');
      },
      () => {}
    );
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = donations.filter((d) => {
      if (q) {
        const hay = `${d.foodName} ${d.donorName} ${d.pickupArea} ${d.city} ${d.category}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (category !== 'ALL' && d.category !== category) return false;
      if (foodType !== 'ALL' && d.foodType !== foodType) return false;
      if (cityFilter !== 'ALL' && d.city !== cityFilter) return false;
      if (minQuantity > 0 && d.remainingQuantity < minQuantity) return false;
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'nearest' && userCoords) {
        const da = haversineDistanceKm(userCoords.lat, userCoords.lng, a.latitude, a.longitude);
        const db = haversineDistanceKm(userCoords.lat, userCoords.lng, b.latitude, b.longitude);
        return da - db;
      }
      if (sortBy === 'quantity') {
        return b.remainingQuantity - a.remainingQuantity;
      }
      return a.pickupDeadline.localeCompare(b.pickupDeadline);
    });
  }, [donations, search, category, foodType, cityFilter, minQuantity, sortBy, userCoords]);

  return (
    <div className="min-h-screen bg-[#FAF7F0] text-[#1E2421]">
      <Navbar />
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
          <div>
            <p className="text-xs font-semibold text-[#1B5E3F] mb-1">Live Surplus Discovery</p>
            <h1 className="text-3xl font-bold text-[#1E2421] tracking-tight">
              Available Food Donations
            </h1>
            <p className="text-sm text-[#5A6560] mt-1">
              Filter safe surplus food by category, dietary type, quantity, proximity, or pickup urgency.
            </p>
          </div>
          <button
            type="button"
            onClick={requestLocation}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-white border border-[#1E2421]/15 text-xs font-semibold text-[#1E2421] hover:border-[#1B5E3F] cursor-pointer self-start md:self-auto whitespace-nowrap shrink-0"
          >
            <LocateFixed className="w-4 h-4 text-[#1B5E3F]" />
            {userCoords ? 'Sorted by Your Location' : 'Sort by Nearest'}
          </button>
        </div>

        {/* Search & Filters Bar */}
        <div className="bg-white border border-[#1E2421]/10 rounded-xl p-4 mb-8 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
            <div className="md:col-span-4 relative">
              <Search className="w-4 h-4 text-[#5A6560] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search food, donor, or neighborhood..."
                className="w-full pl-10 pr-3.5 py-2.5 rounded-lg border border-[#1E2421]/15 text-sm focus:outline-none focus:border-[#1B5E3F]"
              />
            </div>
            <div className="md:col-span-2">
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                aria-label="Filter by category"
                className="w-full px-3 py-2.5 rounded-lg border border-[#1E2421]/15 text-sm bg-white"
              >
                <option value="ALL">All Categories</option>
                {FOOD_CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div className="md:col-span-2">
              <select
                value={foodType}
                onChange={(e) => setFoodType(e.target.value)}
                aria-label="Filter by food type"
                className="w-full px-3 py-2.5 rounded-lg border border-[#1E2421]/15 text-sm bg-white"
              >
                <option value="ALL">All Food Types</option>
                {FOOD_TYPES.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </div>
            <div className="md:col-span-2">
              <select
                value={cityFilter}
                onChange={(e) => setCityFilter(e.target.value)}
                aria-label="Filter by location"
                className="w-full px-3 py-2.5 rounded-lg border border-[#1E2421]/15 text-sm bg-white"
              >
                <option value="ALL">All Cities</option>
                {cities.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div className="md:col-span-2">
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as 'urgency' | 'nearest' | 'quantity')}
                aria-label="Sort donations"
                className="w-full px-3 py-2.5 rounded-lg border border-[#1E2421]/15 text-sm bg-white"
              >
                <option value="urgency">Sort: Most Urgent</option>
                <option value="quantity">Sort: Largest Quantity</option>
                <option value="nearest">Sort: Nearest</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#1E2421]/8 text-xs text-[#5A6560]">
            <div className="flex items-center gap-3">
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <label className="flex items-center gap-2">
                Min Remaining Qty:
                <input
                  type="number"
                  min={0}
                  value={minQuantity}
                  onChange={(e) => setMinQuantity(Number(e.target.value))}
                  className="w-20 px-2 py-1 rounded border border-[#1E2421]/15 text-[#1E2421] tabular-nums"
                />
              </label>
            </div>
            <span className="tabular-nums">
              Showing <strong className="text-[#1E2421]">{filtered.length}</strong> available batches
            </span>
          </div>
        </div>

        {/* Results Grid */}
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div key={n} className="h-80 rounded-xl bg-white animate-pulse border border-[#1E2421]/8" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="bg-white border border-[#1E2421]/10 rounded-xl p-12 text-center">
            <p className="text-base font-semibold text-[#1E2421]">No matching food donations found.</p>
            <p className="text-sm text-[#5A6560] mt-1">
              Try clearing your filters or checking back shortly as kitchens post new batches.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setCategory('ALL');
                setFoodType('ALL');
                setCityFilter('ALL');
                setMinQuantity(0);
              }}
              className="mt-4 px-4 py-2 rounded-lg bg-[#1B5E3F] text-white text-xs font-semibold cursor-pointer"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filtered.map((don) => {
              const dist = userCoords
                ? haversineDistanceKm(userCoords.lat, userCoords.lng, don.latitude, don.longitude)
                : null;
              return (
                <article
                  key={don.id}
                  className="bg-white border border-[#1E2421]/10 rounded-xl overflow-hidden flex flex-col hover:border-[#1B5E3F]/50 transition-colors"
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
                    <h2 className="text-base font-bold text-[#1E2421] mt-1.5 leading-snug">
                      {don.foodName}
                    </h2>
                    <p className="text-xs text-[#5A6560] mt-0.5">{don.donorName}</p>

                    <div className="mt-4 pt-3 border-t border-[#1E2421]/8 space-y-1.5 text-xs text-[#5A6560]">
                      <div className="flex items-center justify-between">
                        <span>Available</span>
                        <span className="font-semibold text-[#1B5E3F] tabular-nums">
                          {don.remainingQuantity} {don.quantityUnit} (~{don.estimatedMeals} meals)
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 truncate">
                          <MapPin className="w-3.5 h-3.5 text-[#D96B27] shrink-0" />
                          <span className="truncate">{don.pickupArea}, {don.city}</span>
                        </span>
                        {dist !== null && (
                          <span className="font-mono text-[11px] text-[#1E2421] shrink-0 tabular-nums">
                            {dist} km
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5 font-mono text-[11px]">
                        <Clock className="w-3.5 h-3.5 text-[#1B5E3F] shrink-0" />
                        <span>Pickup by {don.pickupDeadline.replace('T', ' ')}</span>
                      </div>
                      <div className="font-mono text-[11px] text-[#B95519]">
                        Safe until {don.lastSafeConsumptionDatetime.replace('T', ' ')}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setSelectedDonation(don)}
                      className="mt-5 w-full py-2.5 rounded-lg bg-[#1B5E3F] text-white text-xs font-semibold hover:bg-[#13452E] transition-colors cursor-pointer"
                    >
                      View Details
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>

      <DonationDetailModal
        donation={selectedDonation}
        onClose={() => setSelectedDonation(null)}
        onRequestSubmitted={loadData}
      />
    </div>
  );
};
