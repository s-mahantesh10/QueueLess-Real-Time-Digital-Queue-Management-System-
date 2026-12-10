import React, { useState, useEffect } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import Navbar from '../../components/Navbar';
import ServiceCentreMap from '../../components/ServiceCentreMap';
import { customerService } from '../../services/customerService';
import {
  Search,
  MapPin,
  Filter,
  Navigation,
  Star,
  Clock,
  ArrowUpDown,
  Building,
  HeartPulse,
  Landmark,
  Scissors,
  CheckCircle,
  XCircle,
  ExternalLink,
  ChevronLeft,
  ChevronRight,
  Layers,
  Map as MapIcon,
} from 'lucide-react';

const ServiceDiscovery = () => {
  const [searchParams, setSearchParams] = useSearchParams();

  // Filter and search states
  const [searchTerm, setSearchTerm] = useState(searchParams.get('search') || '');
  const [selectedCategory, setSelectedCategory] = useState(searchParams.get('category') || 'all');
  const [selectedCity, setSelectedCity] = useState(searchParams.get('city') || 'all');
  const [openNowOnly, setOpenNowOnly] = useState(false);
  const [sortBy, setSortBy] = useState('distance'); // 'distance' | 'rating' | 'name'
  const [page, setPage] = useState(1);

  // User location coordinates
  const [userLocation, setUserLocation] = useState({ lat: 12.9716, lng: 77.5946 }); // Default: Bengaluru
  const [locationStatus, setLocationStatus] = useState('Default Location: Bengaluru');
  const [detectingLocation, setDetectingLocation] = useState(false);

  // Data states
  const [centres, setCentres] = useState([]);
  const [filterMeta, setFilterMeta] = useState({ cities: [], categories: [] });
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [showMap, setShowMap] = useState(true);

  // Fetch filter metadata on mount
  useEffect(() => {
    const fetchMeta = async () => {
      try {
        const res = await customerService.getFilterMeta();
        if (res.success) {
          setFilterMeta(res.data);
        }
      } catch (err) {
        console.error('Failed to load filter metadata:', err);
      }
    };
    fetchMeta();
  }, []);

  // Fetch service centres whenever filters or pagination change
  useEffect(() => {
    const fetchCentres = async () => {
      try {
        setLoading(true);
        const params = {
          search: searchTerm,
          category: selectedCategory,
          city: selectedCity,
          openNow: openNowOnly,
          sortBy,
          page,
          limit: 9,
          ...(userLocation && {
            lat: userLocation.lat,
            lng: userLocation.lng,
          }),
        };

        const res = await customerService.getServiceCentres(params);
        if (res.success) {
          setCentres(res.data);
          setTotalPages(res.totalPages || 1);
          setTotalCount(res.total || 0);
        }
      } catch (err) {
        console.error('Failed to load service centres:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchCentres();
  }, [searchTerm, selectedCategory, selectedCity, openNowOnly, sortBy, page, userLocation]);

  // Handle GPS location detection
  const handleDetectLocation = () => {
    if (!navigator.geolocation) {
      setLocationStatus('Geolocation is not supported by your browser');
      return;
    }

    setDetectingLocation(true);
    setLocationStatus('Detecting your GPS location...');

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const coords = {
          lat: position.coords.latitude,
          lng: position.coords.longitude,
        };
        setUserLocation(coords);
        setLocationStatus(`GPS Locked: ${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)}`);
        setDetectingLocation(false);
      },
      (error) => {
        setLocationStatus(`Could not acquire GPS: ${error.message}. Using default.`);
        setDetectingLocation(false);
      },
      { timeout: 10000 }
    );
  };

  const getCategoryIcon = (cat) => {
    switch (cat) {
      case 'hospital':
        return <HeartPulse size={16} color="#dc2626" />;
      case 'bank':
        return <Landmark size={16} color="#2563eb" />;
      case 'government':
        return <Building size={16} color="#7c3aed" />;
      case 'salon':
        return <Scissors size={16} color="#db2777" />;
      default:
        return <Building size={16} color="#059669" />;
    }
  };

  return (
    <div style={{ minHeight: '100vh', background: '#f8fafc', display: 'flex', flexDirection: 'column' }}>
      <Navbar />

      <main style={{ flex: 1, maxWidth: '1280px', margin: '0 auto', width: '100%', padding: '28px 20px' }}>
        {/* Page Title & Search Bar Header */}
        <div style={{ marginBottom: '24px' }}>
          <h1 style={{ fontSize: '26px', fontWeight: 800, color: '#0f172a' }}>
            Find Nearby Service Centres
          </h1>
          <p style={{ color: '#64748b', fontSize: '14px', marginTop: '4px' }}>
            Discover hospitals, banks, civic offices and salons. Check queue loads, operating hours, and book digital tokens.
          </p>
        </div>

        {/* Search & Location Bar */}
        <div style={{
          background: '#ffffff',
          borderRadius: '16px',
          border: '1px solid #e2e8f0',
          padding: '20px',
          boxShadow: '0 4px 6px -1px rgba(0,0,0,0.05)',
          marginBottom: '24px'
        }}>
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
            gap: '14px',
            alignItems: 'center'
          }}>
            {/* Search Input */}
            <div style={{ position: 'relative' }}>
              <Search size={16} style={{ position: 'absolute', left: '12px', top: '13px', color: '#94a3b8' }} />
              <input
                type="text"
                placeholder="Search by hospital, bank name or facility..."
                value={searchTerm}
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                  setPage(1);
                }}
                style={{
                  width: '100%',
                  padding: '11px 14px 11px 38px',
                  borderRadius: '10px',
                  border: '1.5px solid #cbd5e1',
                  fontSize: '14px',
                  outline: 'none'
                }}
              />
            </div>

            {/* City Dropdown */}
            <div style={{ position: 'relative' }}>
              <MapPin size={16} style={{ position: 'absolute', left: '12px', top: '13px', color: '#94a3b8' }} />
              <select
                value={selectedCity}
                onChange={(e) => {
                  setSelectedCity(e.target.value);
                  setPage(1);
                }}
                style={{
                  width: '100%',
                  padding: '11px 14px 11px 38px',
                  borderRadius: '10px',
                  border: '1.5px solid #cbd5e1',
                  fontSize: '14px',
                  background: '#ffffff',
                  outline: 'none',
                  cursor: 'pointer'
                }}
              >
                <option value="all">All Cities & Regions</option>
                {filterMeta.cities.map((city) => (
                  <option key={city} value={city}>
                    {city}
                  </option>
                ))}
              </select>
            </div>

            {/* Detect Location Button */}
            <div style={{ display: 'flex', gap: '8px' }}>
              <button
                type="button"
                onClick={handleDetectLocation}
                disabled={detectingLocation}
                style={{
                  flex: 1,
                  padding: '11px 16px',
                  borderRadius: '10px',
                  background: '#eff6ff',
                  color: '#2563eb',
                  border: '1.5px solid #bfdbfe',
                  fontSize: '13px',
                  fontWeight: 600,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '6px',
                  cursor: 'pointer'
                }}
                title={locationStatus}
              >
                <Navigation size={14} className={detectingLocation ? 'spinner' : ''} />
                {detectingLocation ? 'Detecting...' : 'Near Me (GPS)'}
              </button>

              <button
                type="button"
                onClick={() => setShowMap(!showMap)}
                style={{
                  padding: '11px 16px',
                  borderRadius: '10px',
                  background: showMap ? '#2563eb' : '#ffffff',
                  color: showMap ? '#ffffff' : '#334155',
                  border: '1.5px solid #cbd5e1',
                  fontSize: '13px',
                  fontWeight: 600,
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  cursor: 'pointer'
                }}
              >
                <MapIcon size={14} />
                {showMap ? 'Hide Map' : 'Show Map'}
              </button>
            </div>
          </div>

          {/* Category Filter Pills */}
          <div style={{
            display: 'flex',
            gap: '8px',
            flexWrap: 'wrap',
            marginTop: '16px',
            paddingTop: '16px',
            borderTop: '1px solid #f1f5f9'
          }}>
            <button
              type="button"
              onClick={() => {
                setSelectedCategory('all');
                setPage(1);
              }}
              style={{
                padding: '6px 14px',
                borderRadius: '9999px',
                fontSize: '13px',
                fontWeight: 600,
                cursor: 'pointer',
                background: selectedCategory === 'all' ? '#2563eb' : '#f1f5f9',
                color: selectedCategory === 'all' ? '#ffffff' : '#475569',
                border: 'none',
                transition: 'all 0.2s'
              }}
            >
              All Categories
            </button>

            {[
              { id: 'hospital', label: 'Hospitals' },
              { id: 'bank', label: 'Banks' },
              { id: 'government', label: 'Government Offices' },
              { id: 'salon', label: 'Salons' },
              { id: 'service_center', label: 'Customer Centres' },
            ].map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  setSelectedCategory(cat.id);
                  setPage(1);
                }}
                style={{
                  padding: '6px 14px',
                  borderRadius: '9999px',
                  fontSize: '13px',
                  fontWeight: 600,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  background: selectedCategory === cat.id ? '#2563eb' : '#f1f5f9',
                  color: selectedCategory === cat.id ? '#ffffff' : '#475569',
                  border: 'none',
                  transition: 'all 0.2s'
                }}
              >
                {getCategoryIcon(cat.id)}
                {cat.label}
              </button>
            ))}
          </div>

          {/* Secondary Sorting and Open Now Controls */}
          <div style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '12px',
            marginTop: '16px',
            paddingTop: '14px',
            borderTop: '1px solid #f1f5f9',
            fontSize: '13px',
            color: '#64748b'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer', fontWeight: 600, color: '#334155' }}>
                <input
                  type="checkbox"
                  checked={openNowOnly}
                  onChange={(e) => {
                    setOpenNowOnly(e.target.checked);
                    setPage(1);
                  }}
                  style={{ width: '16px', height: '16px', accentColor: '#2563eb', cursor: 'pointer' }}
                />
                Open Now Only
              </label>

              <span>Found <strong>{totalCount}</strong> verified centres</span>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <ArrowUpDown size={14} />
              <span>Sort By:</span>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                style={{
                  padding: '4px 8px',
                  borderRadius: '6px',
                  border: '1px solid #cbd5e1',
                  background: '#ffffff',
                  fontSize: '12px',
                  fontWeight: 600,
                  color: '#334155'
                }}
              >
                <option value="distance">Nearest Distance</option>
                <option value="rating">Highest Rated</option>
                <option value="name">Name (A-Z)</option>
              </select>
            </div>
          </div>
        </div>

        {/* Map View Toggle */}
        {showMap && (
          <ServiceCentreMap
            centres={centres}
            userLocation={userLocation}
            onSelectCentre={(c) => {
              // Scroll to centre or highlight
            }}
          />
        )}

        {/* Service Centres Grid */}
        {loading ? (
          <div style={{ textAlign: 'center', padding: '60px 20px', color: '#64748b' }}>
            <div className="spinner" style={{ width: '36px', height: '36px', border: '3px solid #e2e8f0', borderTopColor: '#2563eb', borderRadius: '50%', margin: '0 auto 14px' }} />
            <p style={{ fontWeight: 600, fontSize: '15px' }}>Searching nearby service facilities...</p>
          </div>
        ) : centres.length > 0 ? (
          <>
            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))',
              gap: '20px',
              marginBottom: '32px'
            }}>
              {centres.map((centre) => (
                <div
                  key={centre._id}
                  style={{
                    background: '#ffffff',
                    borderRadius: '16px',
                    border: '1px solid #e2e8f0',
                    boxShadow: '0 2px 4px rgba(0,0,0,0.04)',
                    padding: '24px',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    transition: 'all 0.2s',
                  }}
                >
                  <div>
                    {/* Card Header */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '12px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <div style={{
                          width: '38px',
                          height: '38px',
                          borderRadius: '10px',
                          background: '#eff6ff',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center'
                        }}>
                          {getCategoryIcon(centre.category)}
                        </div>
                        <div>
                          <span style={{
                            fontSize: '11px',
                            fontWeight: 700,
                            textTransform: 'uppercase',
                            color: '#64748b',
                            letterSpacing: '0.5px'
                          }}>
                            {centre.category}
                          </span>
                          <span style={{
                            marginLeft: '6px',
                            background: '#f1f5f9',
                            color: '#475569',
                            padding: '1px 6px',
                            borderRadius: '4px',
                            fontSize: '10px',
                            fontWeight: 700
                          }}>
                            {centre.branchCode}
                          </span>
                        </div>
                      </div>

                      {/* Open Now Pill */}
                      <span style={{
                        padding: '3px 8px',
                        borderRadius: '9999px',
                        fontSize: '11px',
                        fontWeight: 700,
                        background: centre.isOpenNow ? '#ecfdf5' : '#fef2f2',
                        color: centre.isOpenNow ? '#047857' : '#b91c1c',
                        border: `1px solid ${centre.isOpenNow ? '#a7f3d0' : '#fecaca'}`
                      }}>
                        {centre.isOpenNow ? 'Open Now' : 'Closed'}
                      </span>
                    </div>

                    {/* Centre Name */}
                    <h3 style={{ fontSize: '17px', fontWeight: 800, color: '#0f172a', marginBottom: '6px' }}>
                      {centre.name}
                    </h3>

                    {/* Organization subtitle */}
                    <p style={{ fontSize: '12px', color: '#64748b', marginBottom: '12px' }}>
                      Operated by <strong>{centre.serviceProvider?.organizationName || 'Verified Provider'}</strong>
                    </p>

                    {/* Address & Distance */}
                    <div style={{ display: 'flex', alignItems: 'flex-start', gap: '6px', color: '#475569', fontSize: '13px', marginBottom: '14px' }}>
                      <MapPin size={15} style={{ flexShrink: 0, marginTop: '2px', color: '#2563eb' }} />
                      <div>
                        {centre.address?.street}, {centre.address?.city}
                        {centre.distanceKm !== null && (
                          <span style={{ display: 'block', color: '#059669', fontWeight: 700, fontSize: '12px', marginTop: '2px' }}>
                            📍 {centre.distanceKm} km away from your location
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Services and Rating badge */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '14px', marginBottom: '18px', fontSize: '13px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '4px', color: '#b45309', fontWeight: 700 }}>
                        <Star size={14} fill="#f59e0b" color="#f59e0b" />
                        <span>{centre.averageRating || 5.0}</span>
                        <span style={{ color: '#94a3b8', fontWeight: 400 }}>({centre.totalReviews || 12})</span>
                      </div>

                      <div style={{ color: '#64748b' }}>
                        • <strong>{centre.servicesCount || 0}</strong> Available Services
                      </div>
                    </div>
                  </div>

                  {/* Actions */}
                  <div style={{ display: 'flex', gap: '10px' }}>
                    <Link
                      to={`/customer/centre/${centre._id}`}
                      style={{
                        flex: 1,
                        padding: '10px 14px',
                        borderRadius: '8px',
                        background: '#2563eb',
                        color: '#ffffff',
                        fontSize: '13px',
                        fontWeight: 600,
                        textAlign: 'center',
                        textDecoration: 'none'
                      }}
                    >
                      View Services & Book
                    </Link>

                    {centre.location?.coordinates && (
                      <a
                        href={`https://www.google.com/maps/dir/?api=1&destination=${centre.location.coordinates[1]},${centre.location.coordinates[0]}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{
                          padding: '10px 14px',
                          borderRadius: '8px',
                          background: '#f1f5f9',
                          color: '#334155',
                          border: '1px solid #cbd5e1',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          textDecoration: 'none'
                        }}
                        title="Open Directions in Google Maps"
                      >
                        <ExternalLink size={15} />
                      </a>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {/* Pagination Controls */}
            {totalPages > 1 && (
              <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '12px', marginTop: '20px' }}>
                <button
                  type="button"
                  onClick={() => setPage(page - 1)}
                  disabled={page <= 1}
                  style={{
                    padding: '8px 14px',
                    borderRadius: '8px',
                    background: '#ffffff',
                    border: '1px solid #cbd5e1',
                    cursor: page <= 1 ? 'not-allowed' : 'pointer',
                    opacity: page <= 1 ? 0.5 : 1,
                    display: 'flex',
                    alignItems: 'center',
                    gap: '4px',
                    fontSize: '13px',
                    fontWeight: 600
                  }}
                >
                  <ChevronLeft size={16} /> Previous
                </button>

                <span style={{ fontSize: '13px', color: '#64748b', fontWeight: 600 }}>
                  Page {page} of {totalPages}
                </span>

                <button
                  type="button"
                  onClick={() => setPage(page + 1)}
                  disabled={page >= totalPages}
                  style={{
                    padding: '8px 14px',
                    borderRadius: '8px',
                    background: '#ffffff',
                    border: '1px solid #cbd5e1',
                    cursor: page >= totalPages ? 'not-allowed' : 'pointer',
                    opacity: page >= totalPages ? 0.5 : 1,
                    display: 'flex',
                    alignItems: 'center',
                    gap: '4px',
                    fontSize: '13px',
                    fontWeight: 600
                  }}
                >
                  Next <ChevronRight size={16} />
                </button>
              </div>
            )}
          </>
        ) : (
          <div style={{
            background: '#ffffff',
            borderRadius: '16px',
            border: '1px solid #e2e8f0',
            padding: '48px 24px',
            textAlign: 'center',
            color: '#64748b'
          }}>
            <Building size={48} color="#94a3b8" style={{ marginBottom: '14px' }} />
            <h3 style={{ fontSize: '17px', fontWeight: 700, color: '#1e293b' }}>
              No Service Centres Found
            </h3>
            <p style={{ fontSize: '14px', marginTop: '6px' }}>
              Try adjusting your search query, expanding your category filters, or selecting a different city.
            </p>
          </div>
        )}
      </main>
    </div>
  );
};

export default ServiceDiscovery;
