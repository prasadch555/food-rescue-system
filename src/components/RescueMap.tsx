import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { LocateFixed, Navigation } from 'lucide-react';
import {
  FoodDonation,
  UserPublicProfile,
  haversineDistanceKm,
} from '../types/foodbridge';

interface RescueMapProps {
  donations: FoodDonation[];
  ngos?: UserPublicProfile[];
  routePoints?: {
    pickupLat: number;
    pickupLng: number;
    pickupLabel: string;
    deliveryLat: number;
    deliveryLng: number;
    deliveryLabel: string;
  } | null;
  heightClass?: string;
  onSelectDonation?: (donation: FoodDonation) => void;
  onUserLocationChange?: (coords: { lat: number; lng: number }) => void;
}

function createPinIcon(color: string, label: string) {
  return L.divIcon({
    className: 'foodbridge-custom-pin',
    html: `<div style="display:flex;align-items:center;justify-content:center;width:30px;height:30px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);background:${color};border:2.5px solid #ffffff;box-shadow:0 4px 10px rgba(0,0,0,0.28);"><span style="transform:rotate(45deg);color:#fff;font-size:11px;font-weight:700;font-family:DM Sans,sans-serif;">${label}</span></div>`,
    iconSize: [30, 30],
    iconAnchor: [15, 30],
    popupAnchor: [0, -28],
  });
}

export const RescueMap: React.FC<RescueMapProps> = ({
  donations,
  ngos = [],
  routePoints = null,
  heightClass = 'h-[460px]',
  onSelectDonation,
  onUserLocationChange,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const [userCoords, setUserCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [locating, setLocating] = useState(false);
  const [locationMessage, setLocationMessage] = useState<string>('');

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [17.385, 78.4867],
      zoom: 12,
      scrollWheelZoom: false,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 18,
    }).addTo(map);

    layerGroupRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    const resizeTimer = window.setTimeout(() => {
      map.invalidateSize();
    }, 120);

    return () => {
      window.clearTimeout(resizeTimer);
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();
    const boundsPoints: L.LatLngExpression[] = [];

    const donorIcon = createPinIcon('#D96B27', 'F');
    const ngoIcon = createPinIcon('#1B5E3F', 'N');
    const userIcon = createPinIcon('#2563EB', 'U');

    if (userCoords) {
      L.marker([userCoords.lat, userCoords.lng], { icon: userIcon })
        .bindPopup('<strong>Your Current Location</strong>')
        .addTo(group);
      boundsPoints.push([userCoords.lat, userCoords.lng]);
    }

    donations.forEach((d) => {
      if (!d.latitude || !d.longitude) return;
      const distText = userCoords
        ? ` · ${haversineDistanceKm(userCoords.lat, userCoords.lng, d.latitude, d.longitude)} km away`
        : '';
      const dirUrl = `https://www.openstreetmap.org/directions?to=${encodeURIComponent(
        `${d.latitude},${d.longitude}`
      )}`;

      const marker = L.marker([d.latitude, d.longitude], { icon: donorIcon });
      const popupNode = document.createElement('div');
      popupNode.className = 'text-xs text-[#1E2421] min-w-[200px]';

      const titleEl = document.createElement('p');
      titleEl.className = 'font-semibold text-sm text-[#1E2421] mb-1';
      titleEl.textContent = d.foodName;
      popupNode.appendChild(titleEl);

      const metaEl = document.createElement('p');
      metaEl.className = 'text-[#5A6560] mb-1.5';
      metaEl.textContent = `${d.donorName} · ${d.remainingQuantity} ${d.quantityUnit} left${distText}`;
      popupNode.appendChild(metaEl);

      const areaEl = document.createElement('p');
      areaEl.className = 'text-[#5A6560] mb-2';
      areaEl.textContent = `${d.pickupArea}, ${d.city}`;
      popupNode.appendChild(areaEl);

      const actionsDiv = document.createElement('div');
      actionsDiv.className = 'flex items-center gap-2 pt-1';

      if (onSelectDonation) {
        const viewBtn = document.createElement('button');
        viewBtn.type = 'button';
        viewBtn.className =
          'px-2.5 py-1.5 rounded-md bg-[#1B5E3F] text-white text-xs font-medium cursor-pointer';
        viewBtn.textContent = 'View Details';
        viewBtn.onclick = () => onSelectDonation(d);
        actionsDiv.appendChild(viewBtn);
      }

      const dirLink = document.createElement('a');
      dirLink.href = dirUrl;
      dirLink.target = '_blank';
      dirLink.rel = 'noopener noreferrer';
      dirLink.className =
        'px-2.5 py-1.5 rounded-md border border-[#1E2421]/15 text-[#1E2421] text-xs font-medium';
      dirLink.textContent = 'Directions';
      actionsDiv.appendChild(dirLink);

      popupNode.appendChild(actionsDiv);
      marker.bindPopup(popupNode).addTo(group);
      boundsPoints.push([d.latitude, d.longitude]);
    });

    ngos.forEach((ngo) => {
      if (!ngo.latitude || !ngo.longitude) return;
      const distText = userCoords
        ? ` · ${haversineDistanceKm(userCoords.lat, userCoords.lng, ngo.latitude, ngo.longitude)} km away`
        : '';
      const marker = L.marker([ngo.latitude, ngo.longitude], { icon: ngoIcon });
      const popupNode = document.createElement('div');
      popupNode.className = 'text-xs text-[#1E2421] min-w-[180px]';
      const titleEl = document.createElement('p');
      titleEl.className = 'font-semibold text-sm text-[#1B5E3F] mb-1';
      titleEl.textContent = ngo.organizationName || ngo.displayName;
      popupNode.appendChild(titleEl);
      const subEl = document.createElement('p');
      subEl.className = 'text-[#5A6560]';
      subEl.textContent = `Verified NGO · ${ngo.city}${distText}`;
      popupNode.appendChild(subEl);
      if (ngo.serviceAreas) {
        const areasEl = document.createElement('p');
        areasEl.className = 'text-[#5A6560] mt-1';
        areasEl.textContent = `Serves: ${ngo.serviceAreas}`;
        popupNode.appendChild(areasEl);
      }
      marker.bindPopup(popupNode).addTo(group);
      boundsPoints.push([ngo.latitude, ngo.longitude]);
    });

    if (routePoints) {
      const p1: L.LatLngExpression = [routePoints.pickupLat, routePoints.pickupLng];
      const p2: L.LatLngExpression = [routePoints.deliveryLat, routePoints.deliveryLng];

      const pickupPin = createPinIcon('#D96B27', 'D');
      const collectorPin = createPinIcon('#1B5E3F', 'C');

      const pickupPopup = document.createElement('div');
      pickupPopup.className = 'text-xs text-[#1E2421] min-w-[180px]';
      const pickupHead = document.createElement('p');
      pickupHead.className = 'font-bold text-[#D96B27] mb-0.5';
      pickupHead.textContent = 'Donor Pickup Point';
      const pickupBody = document.createElement('p');
      pickupBody.className = 'text-[#1E2421]';
      pickupBody.textContent = routePoints.pickupLabel;
      pickupPopup.appendChild(pickupHead);
      pickupPopup.appendChild(pickupBody);

      const collectorPopup = document.createElement('div');
      collectorPopup.className = 'text-xs text-[#1E2421] min-w-[180px]';
      const collectorHead = document.createElement('p');
      collectorHead.className = 'font-bold text-[#1B5E3F] mb-0.5';
      collectorHead.textContent = 'Food Collector / NGO';
      const collectorBody = document.createElement('p');
      collectorBody.className = 'text-[#1E2421]';
      collectorBody.textContent = routePoints.deliveryLabel;
      collectorPopup.appendChild(collectorHead);
      collectorPopup.appendChild(collectorBody);

      L.marker(p1, { icon: pickupPin }).bindPopup(pickupPopup).addTo(group);
      L.marker(p2, { icon: collectorPin }).bindPopup(collectorPopup).addTo(group);
      L.polyline([p1, p2], {
        color: '#1B5E3F',
        weight: 4,
        dashArray: '8, 8',
      }).addTo(group);
      boundsPoints.push(p1, p2);
    }

    if (boundsPoints.length > 0) {
      const bounds = L.latLngBounds(boundsPoints);
      map.invalidateSize();
      map.fitBounds(bounds, { padding: [44, 44], maxZoom: 14 });
    }
  }, [donations, ngos, routePoints, userCoords, onSelectDonation]);

  const requestUserLocation = () => {
    if (!navigator.geolocation) {
      setLocationMessage('Geolocation is not supported by your browser.');
      return;
    }
    setLocating(true);
    setLocationMessage('');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setUserCoords(coords);
        onUserLocationChange?.(coords);
        setLocating(false);
        setLocationMessage('Location enabled — showing nearby distances.');
      },
      () => {
        setLocating(false);
        setLocationMessage('Location permission declined. Showing city-wide rescue map.');
      },
      { enableHighAccuracy: false, timeout: 8000 }
    );
  };

  return (
    <div className="bg-white border border-[#1E2421]/10 rounded-xl overflow-hidden">
      <div className="px-4 py-3 border-b border-[#1E2421]/10 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-4 text-xs text-[#5A6560]">
          {routePoints ? (
            <>
              <span className="inline-flex items-center gap-1.5 font-medium text-[#1E2421]">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#D96B27]" />
                Donor: {routePoints.pickupLabel}
              </span>
              <span className="inline-flex items-center gap-1.5 font-medium text-[#1E2421]">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#1B5E3F]" />
                Collector: {routePoints.deliveryLabel}
              </span>
              <span className="font-mono text-[#1B5E3F] font-semibold">
                {haversineDistanceKm(
                  routePoints.pickupLat,
                  routePoints.pickupLng,
                  routePoints.deliveryLat,
                  routePoints.deliveryLng
                )}{' '}
                km route
              </span>
            </>
          ) : (
            <>
              <span className="inline-flex items-center gap-1.5 font-medium text-[#1E2421]">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#D96B27]" />
                Food Pickups ({donations.length})
              </span>
              {ngos.length > 0 && (
                <span className="inline-flex items-center gap-1.5 font-medium text-[#1E2421]">
                  <span className="w-2.5 h-2.5 rounded-sm bg-[#1B5E3F]" />
                  Verified NGOs ({ngos.length})
                </span>
              )}
            </>
          )}
          {locationMessage && <span className="text-[#1B5E3F]">{locationMessage}</span>}
        </div>
        <div className="flex items-center gap-2">
          {routePoints && (
            <a
              href={`https://www.openstreetmap.org/directions?engine=fossgis_osrm_car&route=${routePoints.pickupLat}%2C${routePoints.pickupLng}%3B${routePoints.deliveryLat}%2C${routePoints.deliveryLng}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1B5E3F] text-white text-xs font-medium hover:bg-[#13452E] transition-colors whitespace-nowrap"
            >
              <Navigation className="w-3.5 h-3.5" />
              Open Turn-by-Turn Route
            </a>
          )}
          <button
            type="button"
            onClick={requestUserLocation}
            disabled={locating}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#1E2421]/15 text-xs font-medium text-[#1E2421] hover:bg-[#FAF7F0] transition-colors whitespace-nowrap"
          >
            <LocateFixed className="w-3.5 h-3.5 text-[#1B5E3F]" />
            {locating ? 'Locating...' : 'Find Nearby'}
          </button>
        </div>
      </div>
      <div ref={containerRef} className={`w-full ${heightClass}`} />
    </div>
  );
};
