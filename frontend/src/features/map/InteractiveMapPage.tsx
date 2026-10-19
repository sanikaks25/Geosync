import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import {
  Layers,
  Search,
  Filter,
  Maximize2,
  Info,
  CheckCircle2,
  AlertTriangle,
  FileEdit,
  ExternalLink,
  RefreshCw,
  Compass,
} from 'lucide-react';
import { api, Layer } from '../../api/client';
import { useAuth } from '../../context/AuthContext';

// Color map for Land Use categories
const LAND_USE_COLORS: Record<string, { stroke: string; fill: string }> = {
  Residential: { stroke: '#3b82f6', fill: '#60a5fa' },
  Commercial: { stroke: '#8b5cf6', fill: '#a78bfa' },
  Mixed: { stroke: '#ec4899', fill: '#f472b6' },
  'Civic/Public': { stroke: '#10b981', fill: '#34d399' },
  Industrial: { stroke: '#f59e0b', fill: '#fbbf24' },
  Agricultural: { stroke: '#84cc16', fill: '#a3e635' },
};

export const InteractiveMapPage: React.FC = () => {
  const { hasPermission } = useAuth();
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const geojsonLayerRef = useRef<L.GeoJSON | null>(null);

  const [layers, setLayers] = useState<Layer[]>([]);
  const [selectedFeature, setSelectedFeature] = useState<any | null>(null);
  const [featureCount, setFeatureCount] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(false);
  const [landUseFilter, setLandUseFilter] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [showInspector, setShowInspector] = useState<boolean>(false);
  const [showLayerManager, setShowLayerManager] = useState<boolean>(false);

  // Initialize Map
  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return;

    // Study Area center: Urban Ward 04
    const map = L.map(mapContainerRef.current, {
      center: [19.0760, 72.8777],
      zoom: 16,
      zoomControl: false,
    });

    // Dark theme Basemap (CartoDB Dark Matter)
    L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
      attribution: '&copy; <a href="https://carto.com/">CARTO</a> &copy; OpenStreetMap contributors',
      maxZoom: 19,
      subdomains: 'abcd',
    }).addTo(map);

    L.control.zoom({ position: 'bottomright' }).addTo(map);

    mapInstanceRef.current = map;

    // Extent move listener
    const onMoveEnd = () => {
      fetchBoundedFeatures();
    };
    map.on('moveend', onMoveEnd);

    // Initial feature load
    fetchBoundedFeatures();

    // Fetch layers
    api.getLayers().then(setLayers).catch(() => {});

    return () => {
      map.off('moveend', onMoveEnd);
      map.remove();
      mapInstanceRef.current = null;
    };
  }, []);

  // Fetch features in current map viewport extent (Blueprint FR-MAP-02)
  const fetchBoundedFeatures = () => {
    if (!mapInstanceRef.current) return;
    const bounds = mapInstanceRef.current.getBounds();
    const bbox = {
      min_lon: bounds.getWest(),
      min_lat: bounds.getSouth(),
      max_lon: bounds.getEast(),
      max_lat: bounds.getNorth(),
    };

    setLoading(true);
    api.getMapFeatures(bbox, landUseFilter || undefined, statusFilter || undefined)
      .then((fc) => {
        setFeatureCount(fc.total || fc.features.length);
        renderGeoJson(fc);
      })
      .catch((err) => console.error('Map feature load error:', err))
      .finally(() => setLoading(false));
  };

  // Re-fetch when filters change
  useEffect(() => {
    fetchBoundedFeatures();
  }, [landUseFilter, statusFilter]);

  const renderGeoJson = (featureCollection: any) => {
    if (!mapInstanceRef.current) return;

    if (geojsonLayerRef.current) {
      mapInstanceRef.current.removeLayer(geojsonLayerRef.current);
    }

    const layer = L.geoJSON(featureCollection, {
      style: (feature) => {
        const lu = feature?.properties?.land_use || 'Residential';
        const color = LAND_USE_COLORS[lu] || { stroke: '#3b82f6', fill: '#60a5fa' };
        return {
          color: color.stroke,
          fillColor: color.fill,
          weight: 2,
          opacity: 0.9,
          fillOpacity: 0.35,
        };
      },
      onEachFeature: (feature, l) => {
        l.on({
          click: () => {
            setSelectedFeature(feature);
            setShowInspector(true);
          },
          mouseover: (e) => {
            const target = e.target;
            target.setStyle({
              weight: 3,
              fillOpacity: 0.65,
              color: '#ffffff',
            });
          },
          mouseout: (e) => {
            if (geojsonLayerRef.current) {
              geojsonLayerRef.current.resetStyle(e.target);
            }
          },
        });
      },
    }).addTo(mapInstanceRef.current);

    geojsonLayerRef.current = layer;
  };

  const zoomToStudyArea = () => {
    if (mapInstanceRef.current) {
      mapInstanceRef.current.flyTo([19.0760, 72.8777], 16, { duration: 1.2 });
    }
  };

  return (
    <div className="relative h-[calc(100vh-8rem)] w-full rounded-2xl overflow-hidden border border-slate-800 bg-slate-950 shadow-2xl flex">
      {/* Map Canvas */}
      <div className="flex-1 relative h-full w-full">
        <div ref={mapContainerRef} className="h-full w-full z-10" />

        {/* Top Floating Controls */}
        <div className="absolute top-4 left-4 z-20 flex flex-wrap items-center gap-2">
          {/* Quick Filters */}
          <div className="flex items-center gap-2 bg-slate-900/90 backdrop-blur border border-slate-700/80 rounded-xl p-1.5 shadow-xl">
            <Filter className="h-4 w-4 text-slate-400 ml-2" />
            <select
              value={landUseFilter}
              onChange={(e) => setLandUseFilter(e.target.value)}
              className="bg-slate-800 border-none text-xs text-slate-200 rounded-lg px-2.5 py-1.5 focus:ring-1 focus:ring-brand-500"
            >
              <option value="">All Land Uses</option>
              <option value="Residential">Residential</option>
              <option value="Commercial">Commercial</option>
              <option value="Mixed">Mixed</option>
              <option value="Civic/Public">Civic/Public</option>
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="bg-slate-800 border-none text-xs text-slate-200 rounded-lg px-2.5 py-1.5 focus:ring-1 focus:ring-brand-500"
            >
              <option value="">All Statuses</option>
              <option value="approved">Approved</option>
              <option value="pending_review">Pending Review</option>
              <option value="draft">Draft</option>
            </select>

            <button
              onClick={fetchBoundedFeatures}
              disabled={loading}
              className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 transition"
              title="Refresh extent query"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin text-brand-400' : ''}`} />
            </button>
          </div>

          {/* Quick Zoom to Study Area */}
          <button
            onClick={zoomToStudyArea}
            className="flex items-center gap-1.5 bg-slate-900/90 backdrop-blur border border-slate-700/80 rounded-xl px-3 py-2 text-xs font-medium text-slate-200 shadow-xl hover:bg-slate-800 transition"
          >
            <Compass className="h-3.5 w-3.5 text-brand-400" />
            Center Ward 04
          </button>
        </div>

        {/* Feature Count & Loading Badge */}
        <div className="absolute bottom-4 left-4 z-20 flex items-center gap-2">
          <div className="bg-slate-900/90 backdrop-blur border border-slate-700/80 rounded-lg px-3 py-1.5 text-xs text-slate-300 shadow-lg flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
            <span>Visible: <strong>{featureCount}</strong> parcel polygons</span>
          </div>

          {/* Land Use Legend */}
          <div className="hidden md:flex items-center gap-3 bg-slate-900/90 backdrop-blur border border-slate-700/80 rounded-lg px-3 py-1.5 text-[11px] text-slate-300 shadow-lg">
            {Object.entries(LAND_USE_COLORS).slice(0, 4).map(([lu, col]) => (
              <span key={lu} className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: col.fill, border: `1px solid ${col.stroke}` }} />
                {lu}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Feature Inspector Drawer */}
      {showInspector && selectedFeature && (
        <div className="w-88 flex-shrink-0 bg-slate-900 border-l border-slate-800 flex flex-col z-30 animate-in slide-in-from-right-10 duration-200">
          {/* Header */}
          <div className="p-4 border-b border-slate-800 flex items-center justify-between bg-slate-850">
            <div>
              <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-brand-500/20 text-brand-300 border border-brand-500/30">
                {selectedFeature.properties.parcel_code || 'Cadastral Feature'}
              </span>
              <h3 className="text-sm font-bold text-white mt-1.5 truncate">
                {selectedFeature.properties.display_label}
              </h3>
            </div>
            <button
              onClick={() => setShowInspector(false)}
              className="text-slate-400 hover:text-white text-lg p-1"
            >
              &times;
            </button>
          </div>

          {/* Body */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4 text-xs">
            {/* Core Metrics */}
            <div className="grid grid-cols-2 gap-2 bg-slate-800/50 p-3 rounded-xl border border-slate-700/50">
              <div>
                <p className="text-slate-500 text-[11px]">Land Use</p>
                <p className="font-semibold text-slate-200 mt-0.5">{selectedFeature.properties.land_use || 'Residential'}</p>
              </div>
              <div>
                <p className="text-slate-500 text-[11px]">Status</p>
                <p className="font-semibold text-emerald-400 mt-0.5 capitalize">{selectedFeature.properties.status || 'Approved'}</p>
              </div>
              <div>
                <p className="text-slate-500 text-[11px]">Computed Area</p>
                <p className="font-semibold text-slate-200 mt-0.5">{selectedFeature.properties.computed_area ? `${selectedFeature.properties.computed_area} m²` : 'N/A'}</p>
              </div>
              <div>
                <p className="text-slate-500 text-[11px]">Reported Area</p>
                <p className="font-semibold text-slate-200 mt-0.5">{selectedFeature.properties.reported_area ? `${selectedFeature.properties.reported_area} m²` : 'N/A'}</p>
              </div>
            </div>

            {/* Address & Provenance */}
            <div>
              <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-1">Location Details</p>
              <div className="p-3 rounded-lg bg-slate-800/40 border border-slate-700/40 space-y-2">
                <p className="text-slate-200">{selectedFeature.properties.address || 'Address registered with Municipal Authority'}</p>
                <p className="text-slate-400 text-[11px]">Administrative Zone: {selectedFeature.properties.administrative_area_id || 'Ward-04'}</p>
              </div>
            </div>

            {/* Geometry Details */}
            <div>
              <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-1">Spatial Geometry</p>
              <div className="p-2.5 rounded-lg bg-slate-800/30 font-mono text-[11px] text-slate-400 border border-slate-700/30">
                Type: {selectedFeature.geometry.type}<br />
                SRID: EPSG:4326 (WGS 84)<br />
                Vertices: {selectedFeature.geometry.coordinates?.[0]?.length || 0}
              </div>
            </div>
          </div>

          {/* Footer Actions */}
          <div className="p-4 border-t border-slate-800 bg-slate-850 space-y-2">
            <button
              onClick={() => {
                navigator.clipboard.writeText(JSON.stringify(selectedFeature.geometry));
                alert('Geometry GeoJSON copied to clipboard!');
              }}
              className="w-full py-2 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-medium text-xs transition"
            >
              Copy GeoJSON Geometry
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
