import React, { useEffect, useRef, useState, useCallback } from 'react';
import { setOptions, importLibrary } from '@googlemaps/js-api-loader';
import {
  Layers,
  Search,
  Filter,
  Info,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  Compass,
  Maximize2,
  MapPin,
  ExternalLink,
  Copy,
  Check,
  Eye,
  KeyRound,
  FileCode,
  Globe,
  Sliders,
} from 'lucide-react';
import { api, Layer, Parcel } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { RecordDetailModal } from '../records/RecordDetailModal';

// Color map for Land Use categories (accessible, distinct tones)
const LAND_USE_COLORS: Record<string, { stroke: string; fill: string }> = {
  Residential: { stroke: '#1d4ed8', fill: '#3b82f6' },
  Commercial: { stroke: '#7c3aed', fill: '#8b5cf6' },
  Mixed: { stroke: '#db2777', fill: '#ec4899' },
  'Civic/Public': { stroke: '#059669', fill: '#10b981' },
  Industrial: { stroke: '#d97706', fill: '#f59e0b' },
  Agricultural: { stroke: '#65a30d', fill: '#84cc16' },
};

// Google Maps Dark Theme styling specification
const GOOGLE_MAPS_DARK_STYLE: google.maps.MapTypeStyle[] = [
  { elementType: 'geometry', stylers: [{ color: '#0f172a' }] },
  { elementType: 'labels.text.stroke', stylers: [{ color: '#090d16' }] },
  { elementType: 'labels.text.fill', stylers: [{ color: '#94a3b8' }] },
  {
    featureType: 'administrative.locality',
    elementType: 'labels.text.fill',
    stylers: [{ color: '#cbd5e1' }],
  },
  {
    featureType: 'poi',
    elementType: 'labels.text.fill',
    stylers: [{ color: '#94a3b8' }],
  },
  {
    featureType: 'poi.park',
    elementType: 'geometry',
    stylers: [{ color: '#06261c' }],
  },
  {
    featureType: 'road',
    elementType: 'geometry',
    stylers: [{ color: '#1e293b' }],
  },
  {
    featureType: 'road',
    elementType: 'geometry.stroke',
    stylers: [{ color: '#0f172a' }],
  },
  {
    featureType: 'road',
    elementType: 'labels.text.fill',
    stylers: [{ color: '#64748b' }],
  },
  {
    featureType: 'road.highway',
    elementType: 'geometry',
    stylers: [{ color: '#334155' }],
  },
  {
    featureType: 'transit',
    elementType: 'geometry',
    stylers: [{ color: '#1e293b' }],
  },
  {
    featureType: 'water',
    elementType: 'geometry',
    stylers: [{ color: '#07162c' }],
  },
  {
    featureType: 'water',
    elementType: 'labels.text.fill',
    stylers: [{ color: '#3b82f6' }],
  },
];

export const InteractiveMapPage: React.FC = () => {
  const { hasPermission } = useAuth();
  const { resolvedTheme } = useTheme();

  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<google.maps.Map | null>(null);
  const currentFeaturesRef = useRef<google.maps.Data.Feature[]>([]);

  // State
  const [apiKey, setApiKey] = useState<string>(() => {
    return import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';
  });
  const [mapsLoaded, setMapsLoaded] = useState<boolean>(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [featuresData, setFeaturesData] = useState<any[]>([]);
  const [featureCount, setFeatureCount] = useState<number>(0);
  const [loadingFeatures, setLoadingFeatures] = useState<boolean>(false);

  // Filters & Selection
  const [landUseFilter, setLandUseFilter] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedFeatureProps, setSelectedFeatureProps] = useState<any | null>(null);
  const [selectedParcelForModal, setSelectedParcelForModal] = useState<Parcel | null>(null);
  const [showDetailModal, setShowDetailModal] = useState<boolean>(false);
  const [copiedGeometry, setCopiedGeometry] = useState<boolean>(false);
  const [mapType, setMapType] = useState<string>('roadmap');

  // Center coordinates: Urban Ward 04 Cadastre (19.0760 N, 72.8777 E)
  const defaultCenter = { lat: 19.0760, lng: 72.8777 };

  // 1. Initialize Google Maps via official @googlemaps/js-api-loader
  useEffect(() => {
    if (!apiKey) {
      setLoadError('missing_key');
      return;
    }

    let isMounted = true;
    try {
      setOptions({
        key: apiKey,
        v: 'weekly',
      });

      Promise.all([importLibrary('maps'), importLibrary('geometry')])
        .then(([mapsLib]) => {
          if (!isMounted || !mapContainerRef.current) return;

          // Initialize Google Map instance
          const map = new mapsLib.Map(mapContainerRef.current, {
            center: defaultCenter,
            zoom: 16,
            mapTypeId: google.maps.MapTypeId.ROADMAP,
            streetViewControl: false,
            fullscreenControl: false,
            mapTypeControl: false,
            zoomControl: true,
            zoomControlOptions: {
              position: google.maps.ControlPosition.RIGHT_BOTTOM,
            },
            styles: resolvedTheme === 'dark' ? GOOGLE_MAPS_DARK_STYLE : [],
          });

          // Click listener on data layer
          map.data.addListener('click', (event: google.maps.Data.MouseEvent) => {
            const props: Record<string, any> = {};
            event.feature.forEachProperty((val, key) => {
              props[key] = val;
            });
            props.id = event.feature.getId();
            setSelectedFeatureProps(props);
          });

          // Mouse hover styling
          map.data.addListener('mouseover', (event: google.maps.Data.MouseEvent) => {
            map.data.overrideStyle(event.feature, {
              strokeWeight: 3,
              fillOpacity: 0.6,
            });
          });

          map.data.addListener('mouseout', (event: google.maps.Data.MouseEvent) => {
            map.data.revertStyle(event.feature);
          });

          // Viewport move listener to query features
          map.addListener('idle', () => {
            loadFeaturesFromBackend(map);
          });

          mapInstanceRef.current = map;
          setMapsLoaded(true);
          setLoadError(null);

          // Initial feature load
          loadFeaturesFromBackend(map);
        })
        .catch((err) => {
          console.error('Google Maps loading failure:', err);
          if (isMounted) {
            setLoadError(err.message || 'Failed to load Google Maps JavaScript API.');
          }
        });
    } catch (err: any) {
      console.error('Google Maps loader error:', err);
      if (isMounted) {
        setLoadError(err.message || 'Failed to initialize Google Maps.');
      }
    }

    return () => {
      isMounted = false;
      mapInstanceRef.current = null;
    };
  }, [apiKey]);

  // 2. Dynamically apply light/dark styling without destroying the map
  useEffect(() => {
    if (!mapInstanceRef.current) return;
    mapInstanceRef.current.setOptions({
      styles: resolvedTheme === 'dark' ? GOOGLE_MAPS_DARK_STYLE : [],
    });
  }, [resolvedTheme]);

  // 3. Load backend parcel features
  const loadFeaturesFromBackend = useCallback((mapInstance?: google.maps.Map | null) => {
    const map = mapInstance || mapInstanceRef.current;
    if (!map) {
      // If map is not loaded (e.g. missing key), load features anyway for table/list fallback
      setLoadingFeatures(true);
      api.getMapFeatures(undefined, landUseFilter || undefined, statusFilter || undefined)
        .then((fc) => {
          setFeaturesData(fc.features || []);
          setFeatureCount(fc.total || fc.features.length);
        })
        .catch(console.error)
        .finally(() => setLoadingFeatures(false));
      return;
    }

    const bounds = map.getBounds();
    let bbox = undefined;
    if (bounds) {
      const sw = bounds.getSouthWest();
      const ne = bounds.getNorthEast();
      bbox = {
        min_lon: sw.lng(),
        min_lat: sw.lat(),
        max_lon: ne.lng(),
        max_lat: ne.lat(),
      };
    }

    setLoadingFeatures(true);
    api.getMapFeatures(bbox, landUseFilter || undefined, statusFilter || undefined)
      .then((fc) => {
        setFeaturesData(fc.features || []);
        setFeatureCount(fc.total || fc.features.length);
        renderFeaturesOnGoogleMap(map, fc);
      })
      .catch((err) => {
        console.error('Map features fetch error:', err);
      })
      .finally(() => setLoadingFeatures(false));
  }, [landUseFilter, statusFilter]);

  // 4. Render GeoJSON features onto Google Maps Data Layer
  const renderFeaturesOnGoogleMap = (map: google.maps.Map, fc: any) => {
    // Clear previous features from data layer
    currentFeaturesRef.current.forEach((feat) => {
      map.data.remove(feat);
    });
    currentFeaturesRef.current = [];

    if (!fc || !fc.features || fc.features.length === 0) return;

    // Add new GeoJSON features
    const addedFeatures = map.data.addGeoJson(fc);
    currentFeaturesRef.current = addedFeatures;

    // Apply feature styling
    map.data.setStyle((feature) => {
      const landUse = String(feature.getProperty('land_use') || 'Residential');
      const colors = LAND_USE_COLORS[landUse] || { stroke: '#1d4ed8', fill: '#3b82f6' };
      const isSelected = selectedFeatureProps && selectedFeatureProps.parcel_code === feature.getProperty('parcel_code');

      return {
        fillColor: colors.fill,
        fillOpacity: isSelected ? 0.75 : 0.35,
        strokeColor: isSelected ? '#ffffff' : colors.stroke,
        strokeWeight: isSelected ? 3.5 : 2,
        clickable: true,
        zIndex: isSelected ? 100 : 1,
      };
    });
  };

  // Re-run styling when selectedFeatureProps changes
  useEffect(() => {
    if (!mapInstanceRef.current) return;
    mapInstanceRef.current.data.setStyle((feature) => {
      const landUse = String(feature.getProperty('land_use') || 'Residential');
      const colors = LAND_USE_COLORS[landUse] || { stroke: '#1d4ed8', fill: '#3b82f6' };
      const isSelected = selectedFeatureProps && selectedFeatureProps.parcel_code === feature.getProperty('parcel_code');

      return {
        fillColor: colors.fill,
        fillOpacity: isSelected ? 0.75 : 0.35,
        strokeColor: isSelected ? (resolvedTheme === 'dark' ? '#ffffff' : '#0f172a') : colors.stroke,
        strokeWeight: isSelected ? 3.5 : 2,
        clickable: true,
        zIndex: isSelected ? 100 : 1,
      };
    });
  }, [selectedFeatureProps, resolvedTheme]);

  // Refresh query when filters change
  useEffect(() => {
    loadFeaturesFromBackend();
  }, [landUseFilter, statusFilter, loadFeaturesFromBackend]);

  // Controls: Center study area
  const handleCenterStudyArea = () => {
    if (mapInstanceRef.current) {
      mapInstanceRef.current.panTo(defaultCenter);
      mapInstanceRef.current.setZoom(16);
    }
  };

  // Controls: Fit all visible features
  const handleFitBounds = () => {
    if (!mapInstanceRef.current || currentFeaturesRef.current.length === 0) return;
    const bounds = new google.maps.LatLngBounds();

    currentFeaturesRef.current.forEach((feature) => {
      const geom = feature.getGeometry();
      if (geom) {
        geom.forEachLatLng((latLng) => {
          bounds.extend(latLng);
        });
      }
    });

    if (!bounds.isEmpty()) {
      mapInstanceRef.current.fitBounds(bounds, 50);
    }
  };

  // Map type switcher
  const handleMapTypeChange = (type: string) => {
    setMapType(type);
    if (!mapInstanceRef.current) return;
    if (type === 'satellite') {
      mapInstanceRef.current.setMapTypeId(google.maps.MapTypeId.SATELLITE);
    } else if (type === 'hybrid') {
      mapInstanceRef.current.setMapTypeId(google.maps.MapTypeId.HYBRID);
    } else if (type === 'terrain') {
      mapInstanceRef.current.setMapTypeId(google.maps.MapTypeId.TERRAIN);
    } else {
      mapInstanceRef.current.setMapTypeId(google.maps.MapTypeId.ROADMAP);
    }
  };

  // Search parcel by code / label
  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;

    const term = searchQuery.toLowerCase();
    const match = featuresData.find((f: any) => {
      const code = (f.properties?.parcel_code || '').toLowerCase();
      const label = (f.properties?.display_label || '').toLowerCase();
      return code.includes(term) || label.includes(term);
    });

    if (match) {
      setSelectedFeatureProps(match.properties);
      // Pan to feature if geometry available
      if (mapInstanceRef.current && match.geometry) {
        try {
          const coords = match.geometry.coordinates;
          // Standard polygon: coords[0] is array of [lon, lat]
          if (coords && coords[0] && coords[0][0]) {
            const firstPt = coords[0][0];
            const latLng = new google.maps.LatLng(firstPt[1], firstPt[0]);
            mapInstanceRef.current.panTo(latLng);
            mapInstanceRef.current.setZoom(17);
          }
        } catch (err) {
          console.error('Pan to feature error:', err);
        }
      }
    } else {
      alert(`No parcel found matching "${searchQuery}".`);
    }
  };

  // Copy GeoJSON
  const handleCopyGeoJSON = () => {
    if (!selectedFeatureProps) return;
    const feat = featuresData.find(
      (f: any) => f.properties?.parcel_code === selectedFeatureProps.parcel_code
    );
    if (feat) {
      navigator.clipboard.writeText(JSON.stringify(feat, null, 2));
      setCopiedGeometry(true);
      setTimeout(() => setCopiedGeometry(false), 2000);
    }
  };

  // Open Full Detail Modal
  const handleOpenDetailModal = () => {
    if (!selectedFeatureProps) return;
    // Look up full parcel
    const parcelId = selectedFeatureProps.id || selectedFeatureProps.parcel_code;
    api.getParcel(parcelId)
      .then((p) => {
        setSelectedParcelForModal(p);
        setShowDetailModal(true);
      })
      .catch(() => {
        // Construct partial object
        setSelectedParcelForModal({
          id: selectedFeatureProps.id || 'N/A',
          parcel_code: selectedFeatureProps.parcel_code,
          display_label: selectedFeatureProps.display_label,
          land_use: selectedFeatureProps.land_use,
          reported_area: selectedFeatureProps.reported_area,
          computed_area: selectedFeatureProps.computed_area,
          area_unit: selectedFeatureProps.area_unit || 'sq_m',
          status: selectedFeatureProps.status || 'approved',
          created_at: new Date().toISOString(),
          updated_at: selectedFeatureProps.updated_at || new Date().toISOString(),
        });
        setShowDetailModal(true);
      });
  };

  return (
    <div className="space-y-4">
      {/* Top Banner if API Key is Missing / Needs Configuration */}
      {loadError === 'missing_key' && (
        <div className="rounded-xl border border-blue-200 dark:border-blue-900 bg-blue-50/70 dark:bg-blue-950/30 p-4 shadow-sm">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <KeyRound className="h-5 w-5 text-blue-600 dark:text-blue-400 flex-shrink-0 mt-0.5" />
              <div>
                <h3 className="text-xs font-bold text-slate-900 dark:text-slate-100">
                  Google Maps API Key Configuration Required
                </h3>
                <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5 leading-relaxed">
                  To view the live Google Maps basemap and satellite imagery, add your Google Maps browser key to{' '}
                  <code className="px-1.5 py-0.5 rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono text-[11px]">
                    VITE_GOOGLE_MAPS_API_KEY
                  </code>{' '}
                  in your environment file.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 self-end sm:self-center">
              <input
                type="text"
                placeholder="Paste VITE_GOOGLE_MAPS_API_KEY..."
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value.trim())}
                className="rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 w-60 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
              <button
                type="button"
                onClick={() => {
                  if (apiKey) {
                    setLoadError(null);
                  }
                }}
                className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium shadow-sm transition whitespace-nowrap"
              >
                Apply Key
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Map Workspace Layout */}
      <div className="relative h-[calc(100vh-10rem)] w-full rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm flex flex-col md:flex-row">
        {/* Map Canvas Container */}
        <div className="flex-1 relative h-full w-full bg-slate-100 dark:bg-slate-950">
          {/* Real Google Map Div */}
          <div ref={mapContainerRef} className="h-full w-full z-10" />

          {/* Missing Key Fallback Panel (rendered if Google Maps is not active) */}
          {!mapsLoaded && (
            <div className="absolute inset-0 z-10 flex flex-col items-center justify-center p-6 text-center bg-slate-50 dark:bg-slate-900/95 backdrop-blur-sm">
              <div className="h-12 w-12 rounded-xl bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 flex items-center justify-center text-blue-600 dark:text-blue-400 mb-3 shadow-sm">
                <Globe className="h-6 w-6" />
              </div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Google Maps JavaScript API Integration Ready
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400 max-w-md mt-1.5 leading-relaxed">
                The map workspace is configured to load the official Google Maps JavaScript API with real PostGIS cadastral polygon overlays, satellite views, and theme styling.
              </p>

              <div className="mt-4 p-4 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-left max-w-md w-full space-y-2 text-xs">
                <p className="font-semibold text-slate-800 dark:text-slate-200">Setup Instructions:</p>
                <ol className="list-decimal list-inside space-y-1 text-slate-600 dark:text-slate-400 text-[11px]">
                  <li>Create a project in Google Cloud Console.</li>
                  <li>Enable the <strong>Maps JavaScript API</strong>.</li>
                  <li>Generate a browser API key and restrict it to your domain.</li>
                  <li>Set <code className="font-mono bg-slate-100 dark:bg-slate-900 px-1 py-0.5 rounded">VITE_GOOGLE_MAPS_API_KEY</code> in <code className="font-mono">frontend/.env</code>.</li>
                  <li>Restart the Vite development server.</li>
                </ol>
              </div>

              {/* Show loaded parcels from backend even without Google Maps key */}
              <div className="mt-4">
                <p className="text-xs text-slate-500 dark:text-slate-400 mb-2">
                  Connected to backend: <strong>{featureCount}</strong> parcel records loaded.
                </p>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => {
                      if (featuresData.length > 0) {
                        setSelectedFeatureProps(featuresData[0].properties);
                      }
                    }}
                    className="px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700 transition shadow-sm"
                  >
                    Inspect Loaded Records ({featureCount})
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Top Floating Control Bar */}
          <div className="absolute top-3 left-3 right-3 sm:right-auto z-20 flex flex-wrap items-center gap-2 pointer-events-auto">
            {/* Search Box */}
            <form onSubmit={handleSearchSubmit} className="flex items-center bg-white/95 dark:bg-slate-900/95 backdrop-blur border border-slate-200 dark:border-slate-700 rounded-lg shadow-sm p-1">
              <Search className="h-3.5 w-3.5 text-slate-400 ml-2 mr-1" />
              <input
                type="text"
                placeholder="Search parcel code or label..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="bg-transparent border-none text-xs text-slate-900 dark:text-slate-100 placeholder-slate-400 px-2 py-1 focus:outline-none w-36 sm:w-48"
              />
              <button
                type="submit"
                className="px-2 py-1 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-[11px] font-medium hover:bg-slate-200 dark:hover:bg-slate-700 transition"
              >
                Find
              </button>
            </form>

            {/* Quick Filters */}
            <div className="flex items-center gap-1.5 bg-white/95 dark:bg-slate-900/95 backdrop-blur border border-slate-200 dark:border-slate-700 rounded-lg shadow-sm p-1">
              <Filter className="h-3.5 w-3.5 text-slate-400 ml-1.5" />
              <select
                value={landUseFilter}
                onChange={(e) => setLandUseFilter(e.target.value)}
                className="bg-slate-50 dark:bg-slate-800 border-none text-xs text-slate-800 dark:text-slate-200 rounded px-2 py-1 focus:ring-1 focus:ring-blue-500"
              >
                <option value="">All Land Uses</option>
                <option value="Residential">Residential</option>
                <option value="Commercial">Commercial</option>
                <option value="Mixed">Mixed</option>
                <option value="Civic/Public">Civic/Public</option>
                <option value="Industrial">Industrial</option>
              </select>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="bg-slate-50 dark:bg-slate-800 border-none text-xs text-slate-800 dark:text-slate-200 rounded px-2 py-1 focus:ring-1 focus:ring-blue-500"
              >
                <option value="">All Statuses</option>
                <option value="approved">Approved</option>
                <option value="pending_review">Pending Review</option>
                <option value="draft">Draft</option>
              </select>

              <button
                onClick={() => loadFeaturesFromBackend()}
                disabled={loadingFeatures}
                className="p-1 rounded text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                title="Refresh parcel data"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loadingFeatures ? 'animate-spin text-blue-600' : ''}`} />
              </button>
            </div>

            {/* Map Type Basemap Selector */}
            <div className="hidden lg:flex items-center bg-white/95 dark:bg-slate-900/95 backdrop-blur border border-slate-200 dark:border-slate-700 rounded-lg shadow-sm p-1">
              {['roadmap', 'satellite', 'terrain'].map((type) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => handleMapTypeChange(type)}
                  className={`px-2.5 py-1 rounded text-[11px] font-medium capitalize transition ${
                    mapType === type
                      ? 'bg-blue-600 text-white font-semibold shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {type}
                </button>
              ))}
            </div>

            {/* Quick Actions */}
            <div className="flex items-center gap-1">
              <button
                onClick={handleCenterStudyArea}
                className="flex items-center gap-1.5 bg-white/95 dark:bg-slate-900/95 backdrop-blur border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 shadow-sm hover:bg-slate-50 dark:hover:bg-slate-800 transition"
                title="Pan to Study Area"
              >
                <Compass className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                <span className="hidden sm:inline">Center Ward 04</span>
              </button>

              <button
                onClick={handleFitBounds}
                className="flex items-center gap-1 bg-white/95 dark:bg-slate-900/95 backdrop-blur border border-slate-200 dark:border-slate-700 rounded-lg px-2 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 shadow-sm hover:bg-slate-50 dark:hover:bg-slate-800 transition"
                title="Fit Visible Parcels"
              >
                <Maximize2 className="h-3.5 w-3.5 text-slate-500" />
                <span className="hidden sm:inline">Fit All</span>
              </button>
            </div>
          </div>

          {/* Bottom Badges & Legend */}
          <div className="absolute bottom-3 left-3 z-20 flex flex-wrap items-center gap-2 pointer-events-auto">
            {/* Feature count indicator */}
            <div className="bg-white/95 dark:bg-slate-900/95 backdrop-blur border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-1.5 text-xs text-slate-700 dark:text-slate-300 shadow-sm flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              <span>Parcels: <strong>{featureCount}</strong></span>
              {loadingFeatures && <span className="text-[10px] text-blue-600 animate-pulse">updating...</span>}
            </div>

            {/* Land Use Legend */}
            <div className="hidden sm:flex items-center gap-3 bg-white/95 dark:bg-slate-900/95 backdrop-blur border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-1.5 text-[11px] text-slate-600 dark:text-slate-300 shadow-sm">
              {Object.entries(LAND_USE_COLORS).slice(0, 4).map(([lu, col]) => (
                <span key={lu} className="flex items-center gap-1.5">
                  <span
                    className="h-2.5 w-2.5 rounded-sm"
                    style={{ backgroundColor: col.fill, border: `1px solid ${col.stroke}` }}
                  />
                  <span>{lu}</span>
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* Feature Inspector Drawer (Right Panel) */}
        {selectedFeatureProps ? (
          <div className="w-full md:w-88 flex-shrink-0 bg-white dark:bg-slate-900 border-t md:border-t-0 md:border-l border-slate-200 dark:border-slate-800 flex flex-col z-30 transition-all max-h-[50vh] md:max-h-full">
            {/* Header */}
            <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50/80 dark:bg-slate-850">
              <div>
                <span className="text-[10px] font-mono font-bold uppercase px-2 py-0.5 rounded bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
                  {selectedFeatureProps.parcel_code || 'Cadastral Feature'}
                </span>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white mt-1.5 truncate">
                  {selectedFeatureProps.display_label || 'Parcel Record'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedFeatureProps(null)}
                className="text-slate-400 hover:text-slate-700 dark:hover:text-white text-lg p-1"
                aria-label="Close inspector"
              >
                &times;
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4 text-xs">
              {/* Core Metrics */}
              <div className="grid grid-cols-2 gap-2 bg-slate-50 dark:bg-slate-800/50 p-3 rounded-lg border border-slate-200 dark:border-slate-700/60">
                <div>
                  <p className="text-slate-500 dark:text-slate-400 text-[11px]">Land Use</p>
                  <p className="font-semibold text-slate-800 dark:text-slate-200 mt-0.5">
                    {selectedFeatureProps.land_use || 'Residential'}
                  </p>
                </div>
                <div>
                  <p className="text-slate-500 dark:text-slate-400 text-[11px]">Status</p>
                  <p className="font-semibold text-emerald-600 dark:text-emerald-400 mt-0.5 capitalize">
                    {selectedFeatureProps.status || 'Approved'}
                  </p>
                </div>
                <div>
                  <p className="text-slate-500 dark:text-slate-400 text-[11px]">Computed Area</p>
                  <p className="font-semibold text-slate-800 dark:text-slate-200 mt-0.5">
                    {selectedFeatureProps.computed_area ? `${selectedFeatureProps.computed_area} m²` : 'N/A'}
                  </p>
                </div>
                <div>
                  <p className="text-slate-500 dark:text-slate-400 text-[11px]">Reported Area</p>
                  <p className="font-semibold text-slate-800 dark:text-slate-200 mt-0.5">
                    {selectedFeatureProps.reported_area ? `${selectedFeatureProps.reported_area} m²` : 'N/A'}
                  </p>
                </div>
              </div>

              {/* Location Details */}
              <div>
                <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1">
                  Location & Ward
                </p>
                <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/60 space-y-1.5">
                  <p className="text-slate-800 dark:text-slate-200">
                    {selectedFeatureProps.address || 'Registered with Municipal Ward Authority'}
                  </p>
                  <p className="text-slate-500 dark:text-slate-400 text-[11px]">
                    Zone: {selectedFeatureProps.administrative_area_id || 'Ward 04'}
                  </p>
                </div>
              </div>

              {/* Spatial Metadata */}
              <div>
                <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1">
                  Spatial Reference
                </p>
                <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/30 font-mono text-[11px] text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-700/40">
                  SRS: EPSG:4326 (WGS 84)<br />
                  Geometry: Polygon Boundary<br />
                  Source: Urban Ward 04 Survey
                </div>
              </div>
            </div>

            {/* Footer Actions */}
            <div className="p-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-850 space-y-2">
              <button
                type="button"
                onClick={handleOpenDetailModal}
                className="w-full py-2 px-3 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-medium text-xs transition shadow-sm flex items-center justify-center gap-1.5"
              >
                <Eye className="h-3.5 w-3.5" />
                <span>View Full Record & Edit</span>
              </button>

              <button
                type="button"
                onClick={handleCopyGeoJSON}
                className="w-full py-2 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-medium text-xs transition flex items-center justify-center gap-1.5"
              >
                {copiedGeometry ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-500" />
                    <span>Copied to Clipboard!</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    <span>Copy GeoJSON</span>
                  </>
                )}
              </button>
            </div>
          </div>
        ) : (
          <div className="hidden md:flex w-72 flex-shrink-0 bg-slate-50/60 dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 flex-col items-center justify-center p-6 text-center text-slate-500 dark:text-slate-400">
            <Info className="h-8 w-8 text-slate-400 mb-2" />
            <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">No Parcel Selected</p>
            <p className="text-[11px] mt-1 text-slate-500 dark:text-slate-400">
              Click any parcel boundary polygon on the map or search above to inspect attributes and ownership records.
            </p>
          </div>
        )}
      </div>

      {/* Record Detail Modal */}
      {showDetailModal && selectedParcelForModal && (
        <RecordDetailModal
          parcel={selectedParcelForModal}
          isOpen={showDetailModal}
          onClose={() => setShowDetailModal(false)}
          onUpdated={() => {
            loadFeaturesFromBackend();
          }}
        />
      )}
    </div>
  );
};
