
import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import { Customer } from '../types';

const getTierInfo = (tier: string = '') => {
  const t = tier.toString().toUpperCase();
  if (t.includes('1') || t.includes('S') || t.includes('A') || t.includes('高') || t.includes('HIGH')) {
    return { color: '#f43f5e', label: tier || 'T1' }; // Rose
  }
  if (t.includes('2') || t.includes('B') || t.includes('中') || t.includes('MID')) {
    return { color: '#10b981', label: tier || 'T2' }; // Emerald
  }
  if (t.includes('3') || t.includes('C') || t.includes('低') || t.includes('LOW')) {
    return { color: '#3b82f6', label: tier || 'T3' }; // Blue
  }
  return { color: '#64748b', label: tier || '-' }; // Slate
};

const createCustomIcon = (tier: string = '') => {
  const { color, label } = getTierInfo(tier);
  const displayLabel = label.length > 2 ? label.substring(0, 2) : label;
  
  return L.divIcon({
    className: 'custom-div-icon',
    html: `
      <div style="
        background-color: ${color};
        width: 32px;
        height: 32px;
        border-radius: 50% 50% 50% 0;
        transform: rotate(-45deg);
        display: flex;
        align-items: center;
        justify-content: center;
        border: 2px solid white;
        box-shadow: 0 4px 6px -1px rgb(0 0 0 / 0.1);
      ">
        <div style="
          transform: rotate(45deg);
          color: white;
          font-size: 9px;
          font-weight: 900;
        ">${displayLabel}</div>
      </div>
    `,
    iconSize: [32, 32],
    iconAnchor: [16, 32],
    popupAnchor: [0, -32]
  });
};

interface MapViewProps {
  customers: Customer[];
  selectedCustomerId?: string;
  onMarkerClick: (customer: Customer) => void;
}

const MapView: React.FC<MapViewProps> = ({ customers, selectedCustomerId, onMarkerClick }) => {
  const mapRef = useRef<L.Map | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const markersRef = useRef<{ [key: string]: L.Marker }>({});
  const markerGroupRef = useRef<L.FeatureGroup | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    mapRef.current = L.map(containerRef.current, {
      zoomControl: false
    }).setView([35.6895, 139.6917], 5);
    
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap',
      className: 'map-tiles'
    }).addTo(mapRef.current);

    L.control.zoom({ position: 'bottomright' }).addTo(mapRef.current);
    markerGroupRef.current = L.featureGroup().addTo(mapRef.current);

    return () => {
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!mapRef.current || !markerGroupRef.current) return;

    const geocodedOnes = customers.filter(c => c.isGeocoded && c.lat !== undefined && c.lng !== undefined);
    
    Object.keys(markersRef.current).forEach(id => {
      if (!geocodedOnes.find(c => c.id === id)) {
        markerGroupRef.current?.removeLayer(markersRef.current[id]);
        delete markersRef.current[id];
      }
    });

    let hasNewMarkers = false;

    geocodedOnes.forEach(customer => {
      if (!markersRef.current[customer.id]) {
        const marker = L.marker([customer.lat!, customer.lng!], { 
          icon: createCustomIcon(customer.tier),
          title: customer.name 
        });
        
        const gmapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(customer.address)}`;
        const { color } = getTierInfo(customer.tier);
        
        const popup = `
          <div style="min-width: 250px; font-family: 'Inter', sans-serif; padding: 4px;">
            <div style="display: flex; justify-content: space-between; align-items: start; margin-bottom: 8px;">
               <div style="font-weight: 900; font-size: 16px; color: #1e293b;">${customer.name}</div>
               <span style="background: ${color}; color: white; padding: 2px 8px; border-radius: 6px; font-size: 10px; font-weight: 900;">${customer.tier || 'NO TIER'}</span>
            </div>
            <div style="font-size: 11px; color: #64748b; margin-bottom: 12px;">${customer.address}</div>
            <div style="margin-bottom: 12px; font-size: 12px; font-weight: 700; color: #475569;">
               👤 担当: ${customer.salesPerson || '未設定'}
            </div>
            <a href="${gmapsUrl}" target="_blank" style="
              display: block;
              width: 100%;
              padding: 10px;
              background: #10b981;
              color: white;
              text-align: center;
              border-radius: 12px;
              text-decoration: none;
              font-weight: 900;
              font-size: 12px;
              box-shadow: 0 4px 6px -1px rgba(16, 185, 129, 0.2);
            ">Googleマップで詳細・ルート確認</a>
          </div>
        `;
        
        marker.bindPopup(popup, { closeButton: false, offset: L.point(0, -20) });
        marker.on('click', () => onMarkerClick(customer));
        marker.addTo(markerGroupRef.current!);
        markersRef.current[customer.id] = marker;
        hasNewMarkers = true;
      }
    });

    if (hasNewMarkers && Object.keys(markersRef.current).length > 0) {
      const bounds = markerGroupRef.current.getBounds();
      if (bounds.isValid()) {
        mapRef.current.fitBounds(bounds, { padding: [100, 100], maxZoom: 13 });
      }
    }
  }, [customers, onMarkerClick]);

  useEffect(() => {
    if (!mapRef.current || !selectedCustomerId) return;
    const marker = markersRef.current[selectedCustomerId];
    if (marker) {
      mapRef.current.setView(marker.getLatLng(), 15, { animate: true });
      marker.openPopup();
    }
  }, [selectedCustomerId]);

  return <div ref={containerRef} className="h-full w-full" />;
};

export default MapView;
