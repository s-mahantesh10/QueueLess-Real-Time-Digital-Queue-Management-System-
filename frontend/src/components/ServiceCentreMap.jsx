import React, { useState } from 'react';
import { MapPin, Navigation, ExternalLink, Star, Clock } from 'lucide-react';
import { Link } from 'react-router-dom';

const ServiceCentreMap = ({ centres = [], userLocation = null, onSelectCentre }) => {
  const [selectedMarker, setSelectedMarker] = useState(null);

  // Fallback interactive visual map viewer
  return (
    <div style={{
      background: '#ffffff',
      border: '1px solid #e2e8f0',
      borderRadius: '16px',
      overflow: 'hidden',
      boxShadow: '0 4px 6px -1px rgba(0,0,0,0.05)',
      marginBottom: '24px'
    }}>
      {/* Map Header */}
      <div style={{
        padding: '16px 20px',
        borderBottom: '1px solid #e2e8f0',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: '10px',
        background: '#f8fafc'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <div style={{
            width: '32px',
            height: '32px',
            borderRadius: '8px',
            background: '#eff6ff',
            color: '#2563eb',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center'
          }}>
            <MapPin size={18} />
          </div>
          <div>
            <h3 style={{ fontSize: '15px', fontWeight: 700, color: '#0f172a' }}>
              Interactive Service Centre Map & Radar
            </h3>
            <p style={{ fontSize: '12px', color: '#64748b' }}>
              {centres.length} service centres mapped in your area
            </p>
          </div>
        </div>

        {userLocation && (
          <span style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            padding: '4px 10px',
            borderRadius: '9999px',
            background: '#ecfdf5',
            color: '#047857',
            fontSize: '12px',
            fontWeight: 600
          }}>
            <Navigation size={12} />
            GPS Position: {userLocation.lat.toFixed(4)}, {userLocation.lng.toFixed(4)}
          </span>
        )}
      </div>

      {/* Map Canvas Visualizer */}
      <div style={{
        position: 'relative',
        height: '340px',
        background: 'radial-gradient(circle, #f1f5f9 10%, #e2e8f0 90%)',
        backgroundImage: `
          linear-gradient(to right, rgba(203, 213, 225, 0.4) 1px, transparent 1px),
          linear-gradient(to bottom, rgba(203, 213, 225, 0.4) 1px, transparent 1px)
        `,
        backgroundSize: '40px 40px',
        overflow: 'hidden',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center'
      }}>
        {/* Radar Ring animation in centre */}
        <div style={{
          position: 'absolute',
          width: '260px',
          height: '260px',
          border: '1.5px dashed rgba(37, 99, 235, 0.25)',
          borderRadius: '50%',
          pointerEvents: 'none'
        }} />
        <div style={{
          position: 'absolute',
          width: '140px',
          height: '140px',
          border: '1.5px solid rgba(37, 99, 235, 0.2)',
          borderRadius: '50%',
          pointerEvents: 'none'
        }} />

        {/* User GPS Center Marker */}
        <div style={{
          position: 'absolute',
          zIndex: 10,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center'
        }}>
          <div style={{
            width: '18px',
            height: '18px',
            borderRadius: '50%',
            background: '#2563eb',
            border: '3px solid #ffffff',
            boxShadow: '0 0 0 6px rgba(37, 99, 235, 0.3)'
          }} />
          <span style={{
            background: '#1e293b',
            color: '#ffffff',
            fontSize: '11px',
            fontWeight: 700,
            padding: '2px 8px',
            borderRadius: '4px',
            marginTop: '6px',
            whiteSpace: 'nowrap'
          }}>
            You Are Here
          </span>
        </div>

        {/* Mapped Service Centre Markers with calculated offsets */}
        {centres.map((centre, index) => {
          // Spread markers pseudo-geographically or in a clean circle around user
          const angle = (index / Math.max(centres.length, 1)) * 2 * Math.PI - Math.PI / 2;
          const radius = 95 + (index % 2) * 35;
          const leftPercent = 50 + (radius / 3.4) * Math.cos(angle);
          const topPercent = 50 + (radius / 3.4) * Math.sin(angle);

          const isSelected = selectedMarker?._id === centre._id;

          const getCategoryColor = (cat) => {
            switch (cat) {
              case 'hospital': return '#dc2626';
              case 'bank': return '#2563eb';
              case 'government': return '#7c3aed';
              case 'salon': return '#db2777';
              default: return '#059669';
            }
          };

          return (
            <div
              key={centre._id}
              style={{
                position: 'absolute',
                left: `${leftPercent}%`,
                top: `${topPercent}%`,
                transform: 'translate(-50%, -50%)',
                zIndex: isSelected ? 25 : 15,
                cursor: 'pointer'
              }}
              onClick={() => {
                setSelectedMarker(centre);
                if (onSelectCentre) onSelectCentre(centre);
              }}
            >
              <div style={{
                background: getCategoryColor(centre.category),
                color: '#ffffff',
                padding: '6px 12px',
                borderRadius: '9999px',
                fontSize: '12px',
                fontWeight: 700,
                display: 'flex',
                alignItems: 'center',
                gap: '5px',
                boxShadow: isSelected ? '0 0 0 4px rgba(37,99,235,0.4), 0 4px 10px rgba(0,0,0,0.2)' : '0 2px 6px rgba(0,0,0,0.15)',
                transition: 'all 0.2s',
                transform: isSelected ? 'scale(1.15)' : 'scale(1)'
              }}>
                <MapPin size={13} />
                <span>{centre.branchCode || centre.name.slice(0, 10)}</span>
              </div>
            </div>
          );
        })}

        {/* Selected Centre Floating Info Popup */}
        {selectedMarker && (
          <div style={{
            position: 'absolute',
            bottom: '16px',
            left: '50%',
            transform: 'translateX(-50%)',
            background: '#ffffff',
            borderRadius: '12px',
            border: '1.5px solid #2563eb',
            boxShadow: '0 10px 25px rgba(0,0,0,0.15)',
            padding: '14px 18px',
            maxWidth: '380px',
            width: '90%',
            zIndex: 30,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '12px'
          }}>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <span style={{
                  fontSize: '10px',
                  fontWeight: 700,
                  textTransform: 'uppercase',
                  padding: '2px 6px',
                  borderRadius: '4px',
                  background: '#eff6ff',
                  color: '#2563eb'
                }}>
                  {selectedMarker.category}
                </span>
                {selectedMarker.distanceKm !== null && (
                  <span style={{ fontSize: '11px', color: '#059669', fontWeight: 600 }}>
                    📍 {selectedMarker.distanceKm} km away
                  </span>
                )}
              </div>
              <h4 style={{ fontSize: '14px', fontWeight: 700, color: '#0f172a', margin: '4px 0 2px' }}>
                {selectedMarker.name}
              </h4>
              <p style={{ fontSize: '12px', color: '#64748b' }}>
                {selectedMarker.address?.city}, {selectedMarker.address?.state}
              </p>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <Link
                to={`/customer/centre/${selectedMarker._id}`}
                style={{
                  background: '#2563eb',
                  color: '#ffffff',
                  fontSize: '12px',
                  fontWeight: 600,
                  padding: '6px 12px',
                  borderRadius: '6px',
                  textAlign: 'center',
                  textDecoration: 'none',
                  whiteSpace: 'nowrap'
                }}
              >
                View Services
              </Link>
              {selectedMarker.location?.coordinates && (
                <a
                  href={`https://www.google.com/maps/dir/?api=1&destination=${selectedMarker.location.coordinates[1]},${selectedMarker.location.coordinates[0]}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{
                    background: '#f1f5f9',
                    color: '#334155',
                    fontSize: '11px',
                    fontWeight: 600,
                    padding: '4px 10px',
                    borderRadius: '6px',
                    textAlign: 'center',
                    textDecoration: 'none',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '4px'
                  }}
                >
                  <ExternalLink size={11} /> Directions
                </a>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default ServiceCentreMap;
