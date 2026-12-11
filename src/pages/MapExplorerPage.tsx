import React, { useEffect, useState } from 'react';
import { Navbar } from '../components/Navbar';
import { RescueMap } from '../components/RescueMap';
import { DonationDetailModal } from '../components/DonationDetailModal';
import { fetchPublicPlatformSnapshot } from '../services/foodbridgeService';
import {
  DonationStatus,
  FoodDonation,
  UserPublicProfile,
  haversineDistanceKm,
} from '../types/foodbridge';

export const MapExplorerPage: React.FC = () => {
  const [donations, setDonations] = useState<FoodDonation[]>([]);
  const [ngos, setNgos] = useState<UserPublicProfile[]>([]);
  const [selectedDonation, setSelectedDonation] = useState<FoodDonation | null>(null);
  const [userCoords, setUserCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [loading, setLoading] = useState(true);

  const load = async () => {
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
      setNgos(snap.ngos);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  return (
    <div className="min-h-screen bg-[#FAF7F0] text-[#1E2421]">
      <Navbar />
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        <div>
          <p className="text-xs font-semibold text-[#1B5E3F] mb-1">OpenStreetMap Live Network</p>
          <h1 className="text-3xl font-bold text-[#1E2421] tracking-tight">
            Food Rescue & NGO Location Map
          </h1>
          <p className="text-sm text-[#5A6560] mt-1">
            Inspect active donor pickup areas, verified NGO hubs, and get direct turn-by-turn directions. Exact private street addresses remain protected until authorization.
          </p>
        </div>

        <RescueMap
          donations={donations}
          ngos={ngos}
          heightClass="h-[520px]"
          onSelectDonation={(d) => setSelectedDonation(d)}
          onUserLocationChange={setUserCoords}
        />

        {!loading && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white border border-[#1E2421]/10 rounded-xl p-5">
              <h2 className="text-sm font-bold text-[#1E2421] mb-3">
                Active Pickup Pins ({donations.length})
              </h2>
              <div className="divide-y divide-[#1E2421]/8 max-h-72 overflow-y-auto">
                {donations.map((d) => (
                  <div key={d.id} className="py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#1E2421] truncate">{d.foodName}</p>
                      <p className="text-xs text-[#5A6560] truncate">
                        {d.pickupArea}, {d.city} · {d.remainingQuantity} {d.quantityUnit}
                        {userCoords
                          ? ` · ${haversineDistanceKm(userCoords.lat, userCoords.lng, d.latitude, d.longitude)} km`
                          : ''}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedDonation(d)}
                      className="px-3 py-1.5 rounded-lg border border-[#1B5E3F] text-[#1B5E3F] text-xs font-semibold hover:bg-[#1B5E3F]/5 shrink-0 cursor-pointer"
                    >
                      Details
                    </button>
                  </div>
                ))}
                {donations.length === 0 && (
                  <p className="py-4 text-xs text-[#5A6560]">No active pickups listed yet.</p>
                )}
              </div>
            </div>

            <div className="bg-white border border-[#1E2421]/10 rounded-xl p-5">
              <h2 className="text-sm font-bold text-[#1E2421] mb-3">
                Verified NGO Hubs ({ngos.length})
              </h2>
              <div className="divide-y divide-[#1E2421]/8 max-h-72 overflow-y-auto">
                {ngos.map((ngo) => (
                  <div key={ngo.uid} className="py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#1B5E3F] truncate">
                        {ngo.organizationName || ngo.displayName}
                      </p>
                      <p className="text-xs text-[#5A6560] truncate">
                        {ngo.serviceAreas || ngo.city}
                        {userCoords
                          ? ` · ${haversineDistanceKm(userCoords.lat, userCoords.lng, ngo.latitude, ngo.longitude)} km`
                          : ''}
                      </p>
                    </div>
                    <span className="text-xs font-mono text-[#5A6560] shrink-0 tabular-nums">
                      {ngo.peopleServed} served/day
                    </span>
                  </div>
                ))}
                {ngos.length === 0 && (
                  <p className="py-4 text-xs text-[#5A6560]">No verified NGOs registered yet.</p>
                )}
              </div>
            </div>
          </div>
        )}
      </main>

      <DonationDetailModal
        donation={selectedDonation}
        onClose={() => setSelectedDonation(null)}
        onRequestSubmitted={load}
      />
    </div>
  );
};
