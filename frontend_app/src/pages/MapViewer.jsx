import React, { useContext, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AuthContext } from '../contexts/AuthContext';
import api from '../utils/api';
import { MapContainer, TileLayer, GeoJSON, useMap, useMapEvents, Polygon, Marker, LayersControl, LayerGroup } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import { MapPin, Info, Plus, X, Trash2, Crosshair, Navigation, Calculator, Search } from 'lucide-react';
import L from 'leaflet';

// Fix for default Leaflet icon paths in React
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
    iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
    iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
    shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
});

// Spherical polygon area calculation (approximate)
function calculateSphericalArea(latLngs) {
    if (latLngs.length < 3) return 0;
    const R = 6378137; // Earth radius in meters
    let area = 0;
    for (let i = 0; i < latLngs.length; i++) {
        let p1 = latLngs[i];
        let p2 = latLngs[(i + 1) % latLngs.length];
        let lng1 = p1[1] * Math.PI / 180;
        let lat1 = p1[0] * Math.PI / 180;
        let lng2 = p2[1] * Math.PI / 180;
        let lat2 = p2[0] * Math.PI / 180;
        area += (lng2 - lng1) * (2 + Math.sin(lat1) + Math.sin(lat2));
    }
    return Math.abs(area * R * R / 2.0);
}

// Helper block to auto-zoom to geometries payload
function MapBounds({ lands, focusId }) {
    const map = useMap();
    useEffect(() => {
        if (!lands || lands.length === 0) return;

        let targetLands = lands;
        if (focusId) {
            const focusedLand = lands.find(l => l.id === focusId);
            if (focusedLand) {
                targetLands = [focusedLand];
            }
        }

        const bounds = new L.LatLngBounds();
        let validLayers = 0;

        targetLands.forEach(land => {
            if (land.geometry) {
                try {
                    const layer = L.geoJSON(land.geometry);
                    bounds.extend(layer.getBounds());
                    validLayers++;
                } catch (e) { }
            }
        });

        if (validLayers > 0) {
            const opts = { padding: [50, 50] };
            if (focusId) opts.maxZoom = 18;
            map.fitBounds(bounds, opts);
        }
    }, [lands, map, focusId]);
    return null;
}

// Map Teleportation Hook
function MapTeleporter({ targetCoords }) {
    const map = useMap();
    useEffect(() => {
        if (targetCoords) {
            map.flyTo([targetCoords.lat, targetCoords.lng], 16, { animate: true, duration: 2 });
        }
    }, [targetCoords, map]);
    return null;
}

// Helper to handle Map Clicks for drawing
function MapDrawingHelper({ isAddMode, addMethod, draftPolygon, setDraftPolygon }) {
    useMapEvents({
        click(e) {
            if (isAddMode && addMethod === 'click') {
                setDraftPolygon(prev => [...prev, [e.latlng.lat, e.latlng.lng]]);
            }
        }
    });

    return (
        <>
            {draftPolygon.length > 0 && (
                <Polygon positions={draftPolygon} pathOptions={{ color: '#3b82f6', weight: 3, fillColor: '#3b82f6', fillOpacity: 0.2 }} />
            )}
            {draftPolygon.map((pos, idx) => (
                <Marker key={idx} position={pos} />
            ))}
        </>
    );
}

export default function MapViewer() {
    const { activeFamily } = useContext(AuthContext);
    const [searchParams] = useSearchParams();
    const focusId = searchParams.get('focus');
    const [lands, setLands] = useState([]);
    const [loading, setLoading] = useState(true);

    // New Land State
    const [isAddMode, setIsAddMode] = useState(false);
    const [isEditMode, setIsEditMode] = useState(false);
    const [editingLandId, setEditingLandId] = useState(null);
    // 'click' | 'directional' | 'coordinate' | 'manual'
    const [addMethod, setAddMethod] = useState('click');
    const [landName, setLandName] = useState('');
    const [isIrrigated, setIsIrrigated] = useState(false);

    // Geometry States
    const [draftPolygon, setDraftPolygon] = useState([]); // Used by 'click' and 'coordinate'
    const [manualArea, setManualArea] = useState('');
    const [manualAreaUnit, setManualAreaUnit] = useState('acres'); // 'acres' or 'sqm'

    // Coordinate Array State
    const [coordArray, setCoordArray] = useState([{ lat: '', lng: '' }]);

    // Teleportation State
    const [jumpLat, setJumpLat] = useState('');
    const [jumpLng, setJumpLng] = useState('');
    const [teleportTarget, setTeleportTarget] = useState(null);
    const [searchQuery, setSearchQuery] = useState('');
    const [isSearching, setIsSearching] = useState(false);

    const handleSearch = async (e) => {
        e.preventDefault();
        if (!searchQuery.trim()) return;
        setIsSearching(true);
        try {
            const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(searchQuery)}`);
            const data = await res.json();
            if (data && data.length > 0) {
                setTeleportTarget({ lat: parseFloat(data[0].lat), lng: parseFloat(data[0].lon) });
            } else {
                alert("Location not found.");
            }
        } catch (err) {
            alert("Search Geocoding failed.");
        } finally {
            setIsSearching(false);
        }
    };

    const handleJump = () => {
        if (jumpLat && jumpLng) {
            setTeleportTarget({ lat: parseFloat(jumpLat), lng: parseFloat(jumpLng) });
        }
    };

    const fetchLands = async () => {
        try {
            const res = await api.get(`/lands/${activeFamily.id}`);
            setLands(res.data);
        } catch (err) {
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (!activeFamily) return;
        setLoading(true);
        fetchLands();
    }, [activeFamily]);

    // Update draft polygon when coordinate array changes
    useEffect(() => {
        if (addMethod === 'coordinate') {
            const validCoords = coordArray
                .filter(c => c.lat !== '' && c.lng !== '')
                .map(c => [parseFloat(c.lat), parseFloat(c.lng)]);
            setDraftPolygon(validCoords);
        }
    }, [coordArray, addMethod]);

    const [documentFile, setDocumentFile] = useState(null);

    const submitLand = async (e) => {
        e.preventDefault();
        if (!landName.trim()) return alert("Land Name is required.");

        let payload = { name: landName, is_irrigated: isIrrigated };

        if (addMethod === 'click' || addMethod === 'coordinate') {
            if (draftPolygon.length < 3) return alert("A polygon requires at least 3 coordinates.");

            // Convert to GeoJSON, close loop, flip lat/lng
            const coordinates = draftPolygon.map(p => [p[1], p[0]]);
            coordinates.push([...coordinates[0]]); // close loop

            payload.geometry = {
                type: "Polygon",
                coordinates: [coordinates]
            };
        } else if (addMethod === 'manual') {
            if (!manualArea) return alert("Please specify the area.");
            let areaSqm = parseFloat(manualArea);
            if (manualAreaUnit === 'acres') {
                areaSqm = areaSqm / 0.000247105; // Convert acres to sqm
            }
            if (areaSqm <= 0) return alert("Area must be greater than zero.");
            payload.manual_area_sqm = areaSqm;
        }

        try {
            if (isEditMode && editingLandId) {
                // Determine if we need to send updated geometry, or just properties
                if ((addMethod === 'click' || addMethod === 'coordinate') && payload.geometry) {
                    await api.put(`/lands/${activeFamily.id}/${editingLandId}`, payload);
                } else if (addMethod === 'manual' && payload.manual_area_sqm) {
                    // Current backend schema doesn't support generic area overwrites without geometry via PUT, 
                    // we'll just send properties if they didn't touch geometry.
                    await api.put(`/lands/${activeFamily.id}/${editingLandId}`, { name: payload.name, is_irrigated: payload.is_irrigated });
                } else {
                    await api.put(`/lands/${activeFamily.id}/${editingLandId}`, { name: payload.name, is_irrigated: payload.is_irrigated });
                }
                alert("Land modifications submitted for Admin Review.");
            } else {
                const formData = new FormData();
                formData.append('land_data_json', JSON.stringify(payload));
                if (documentFile) {
                    formData.append('document', documentFile);
                }

                await api.post(`/lands/${activeFamily.id}`, formData, {
                    headers: {
                        'Content-Type': 'multipart/form-data'
                    }
                });
            }

            setIsAddMode(false);
            setIsEditMode(false);
            setEditingLandId(null);
            setLandName('');
            setIsIrrigated(false);
            setDraftPolygon([]);
            setCoordArray([{ lat: '', lng: '' }]);
            setManualArea('');
            setDocumentFile(null);

            fetchLands();
        } catch (err) {
            alert(err.response?.data?.detail || "Submission Error");
        }
    };

    const startEditing = (land) => {
        setIsEditMode(true);
        setIsAddMode(true); // Re-use the right sidebar
        setEditingLandId(land.id);
        setLandName(land.name);
        setIsIrrigated(land.is_irrigated);

        if (land.geometry && land.geometry.coordinates && land.geometry.coordinates[0]) {
            setAddMethod('click'); // Default to click mode to easily edit vertices
            // Convert GeoJSON [lng, lat] back to Leaflet [lat, lng] array
            const coords = land.geometry.coordinates[0].map(p => [p[1], p[0]]);
            // Remove the closing point usually appended by GeoJSON
            if (coords.length > 2 && coords[0][0] === coords[coords.length - 1][0] && coords[0][1] === coords[coords.length - 1][1]) {
                coords.pop();
            }
            setDraftPolygon(coords);
            setCoordArray(coords.map(c => ({ lat: c[0].toString(), lng: c[1].toString() })));
        } else {
            setAddMethod('manual');
            setManualArea(land.area_sqm * 0.000247105); // Default to acres assuming that's preferred
            setManualAreaUnit('acres');
        }
    };

    const cancelEditing = () => {
        setIsAddMode(false);
        setIsEditMode(false);
        setEditingLandId(null);
        setLandName('');
        setIsIrrigated(false);
        setDraftPolygon([]);
        setCoordArray([{ lat: '', lng: '' }]);
    };

    if (!activeFamily) return (
        <div className="flex flex-col items-center justify-center h-[calc(100vh-6rem)] relative overflow-hidden bg-gray-50">
            <div className="relative z-10 text-center max-w-lg mx-auto bg-white p-12 rounded-2xl shadow-xl border border-gray-200">
                <MapPin className="mx-auto h-16 w-16 text-gray-300 mb-6" />
                <h3 className="text-2xl font-bold text-gray-900 mb-2">No Geographic Scope Selected</h3>
                <p className="text-gray-500 mb-8">
                    The Geographic Information System (GIS) requires an active Tenant Workspace to load map layers and calculate polygon mathematics.
                </p>
                <div className="flex flex-col sm:flex-row space-y-3 sm:space-y-0 sm:space-x-4 justify-center">
                    <button
                        onClick={() => window.location.href = '/onboarding'}
                        className="inline-flex items-center px-6 py-3 border border-transparent text-base font-medium rounded-md shadow-sm text-white bg-accent hover:bg-blue-600 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-accent transition-colors"
                    >
                        Join / Create Tenant
                    </button>
                    <button
                        onClick={() => window.location.href = '/'}
                        className="inline-flex items-center px-6 py-3 border border-gray-300 shadow-sm text-base font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-accent transition-colors"
                    >
                        Return to Dashboard
                    </button>
                </div>
            </div>

            {/* Minimalist Map Background Illusion */}
            <div className="absolute inset-0 z-0 opacity-10 bg-[url('https://unpkg.com/leaflet@1.9.4/dist/images/layers.png')] bg-repeat"></div>
        </div>
    );
    if (loading) return <div className="p-8 text-center text-gray-500">Loading Geographic Data Matrix...</div>;

    const currentDraftAreaSqm = draftPolygon.length >= 3 ? calculateSphericalArea(draftPolygon) : 0;
    const currentDraftAreaAcres = currentDraftAreaSqm * 0.000247105;

    return (
        <div className="flex flex-col h-[calc(100vh-6rem)]">
            <div className="flex justify-between items-center mb-4">
                <div>
                    <h1 className="text-2xl font-bold text-gray-900 flex items-center">
                        <MapPin className="mr-2 text-accent" />
                        Geographic Land Boundaries
                    </h1>
                    <p className="text-sm text-gray-500 mt-1">Interactive polygon inspector & editor for {activeFamily.name}</p>
                </div>

                <div className="flex space-x-3 items-center">
                    <form onSubmit={handleSearch} className="flex items-center space-x-2 bg-white rounded-lg border border-gray-200 p-1.5 shadow-sm">
                        <input
                            type="text" placeholder="Search global map..."
                            className="w-48 text-sm border-0 bg-transparent focus:ring-0 text-gray-700 outline-none"
                            value={searchQuery} onChange={e => setSearchQuery(e.target.value)}
                        />
                        <button type="submit" disabled={isSearching} className="p-1.5 bg-gray-100 rounded text-gray-600 hover:bg-gray-200" title="Find Address">
                            <Search className="w-4 h-4" />
                        </button>
                    </form>

                    <div className="flex items-center space-x-2 bg-white rounded-lg border border-gray-200 p-1.5 shadow-sm">
                        <input
                            type="number" step="any" placeholder="Lat"
                            className="w-24 text-sm border-0 bg-transparent focus:ring-0 text-gray-700"
                            value={jumpLat} onChange={e => setJumpLat(e.target.value)}
                        />
                        <span className="text-gray-300">|</span>
                        <input
                            type="number" step="any" placeholder="Lng"
                            className="w-24 text-sm border-0 bg-transparent focus:ring-0 text-gray-700"
                            value={jumpLng} onChange={e => setJumpLng(e.target.value)}
                        />
                        <button onClick={handleJump} className="p-1.5 bg-gray-100 rounded text-gray-600 hover:bg-gray-200" title="Jump to Location">
                            <Navigation className="w-4 h-4" />
                        </button>
                    </div>

                    {!isAddMode && (
                        <button
                            onClick={() => setIsAddMode(true)}
                            className="flex items-center bg-accent text-white px-4 py-2 rounded-md text-sm font-medium hover:bg-blue-600 transition-colors"
                        >
                            <Plus className="w-4 h-4 mr-1" /> Add Land
                        </button>
                    )}
                </div>
            </div>

            <div className="flex flex-1 gap-4 overflow-hidden relative">
                {/* Map Container Block */}
                <div className={`flex-1 bg-white rounded-xl shadow-lg border border-gray-200 overflow-hidden relative transition-all ${isAddMode ? 'ring-2 ring-accent' : ''}`}>
                    <MapContainer
                        center={[20, 0]}
                        zoom={2}
                        style={{ height: '100%', width: '100%', zIndex: 1, cursor: isAddMode && addMethod === 'click' ? 'crosshair' : 'grab' }}
                    >
                        <LayersControl position="topright">
                            <LayersControl.BaseLayer name="Street Map">
                                <TileLayer
                                    attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OSM</a>'
                                    url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                                />
                            </LayersControl.BaseLayer>
                            <LayersControl.BaseLayer checked name="Satellite (Hybrid Places)">
                                <LayerGroup>
                                    <TileLayer
                                        attribution='Tiles &copy; Esri &mdash; Source: Esri, i-cubed, USDA, USGS, AEX, GeoEye, Getmapping, Aerogrid, IGN, IGP, UPR-EGP, and the GIS User Community'
                                        url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
                                    />
                                    <TileLayer
                                        url="https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}"
                                    />
                                </LayerGroup>
                            </LayersControl.BaseLayer>
                        </LayersControl>

                        <MapTeleporter targetCoords={teleportTarget} />
                        {!isAddMode && <MapBounds lands={lands} focusId={focusId} />}

                        <MapDrawingHelper
                            isAddMode={isAddMode}
                            addMethod={addMethod}
                            draftPolygon={draftPolygon}
                            setDraftPolygon={setDraftPolygon}
                        />

                        {lands.map((land) => {
                            if (!land.geometry) return null;
                            const styleOpts = {
                                color: land.status === 'Approved' ? '#10b981' : '#f59e0b',
                                weight: 2,
                                opacity: 0.9,
                                fillColor: land.status === 'Approved' ? '#10b981' : '#f59e0b',
                                fillOpacity: 0.3
                            };

                            return (
                                <GeoJSON
                                    key={land.id}
                                    data={land.geometry}
                                    style={styleOpts}
                                    onEachFeature={(feature, layer) => {
                                        // Create permanent text label attached to polygon centroid
                                        layer.bindTooltip(
                                            `<div style="text-shadow: 1px 1px 2px black;">${land.name}</div>`,
                                            {
                                                permanent: true,
                                                direction: 'center',
                                                className: 'bg-transparent border-0 shadow-none text-white font-bold drop-shadow-md text-sm whitespace-nowrap'
                                            }
                                        );

                                        layer.bindPopup(`
                                                    <div class="px-1 py-1">
                                                        <h4 class="font-bold text-gray-900 mb-1">${land.name}</h4>
                                                        <div class="text-xs text-gray-500 mb-2 font-mono">ID: ${land.id.substring(0, 8)}</div>
                                                        <div class="space-y-1 text-sm bg-gray-50 p-2 rounded border border-gray-100">
                                                            <div class="flex justify-between">
                                                                <span>Status:</span>
                                                                <span class="font-medium ${land.status === 'Approved' ? 'text-green-600' : 'text-yellow-600'}">${land.status}</span>
                                                            </div>
                                                            <div class="flex justify-between">
                                                                <span>Area:</span>
                                                                <span class="font-bold text-gray-900">${(land.area_sqm * 0.000247105).toFixed(3)} Acres</span>
                                                            </div>
                                                        </div>
                                                        <div class="mt-3 text-center">
                                                            <button id="edit-btn-${land.id}" class="w-full bg-blue-50 text-blue-700 hover:bg-blue-100 py-1.5 rounded text-xs font-semibold border border-blue-200 transition-colors">Edit Land & Geometry</button>
                                                        </div>
                                                    </div>
                                                `);

                                        layer.on('popupopen', () => {
                                            const btn = document.getElementById(`edit-btn-${land.id}`);
                                            if (btn) btn.onclick = () => { layer.closePopup(); startEditing(land); };
                                        });
                                    }}
                                />
                            );
                        })}
                    </MapContainer>

                    {/* Live Area Overlay */}
                    {isAddMode && (addMethod === 'click' || addMethod === 'coordinate') && draftPolygon.length >= 3 && (
                        <div className="absolute bottom-6 left-6 z-[1000] bg-white rounded-lg shadow-xl p-3 border border-gray-200">
                            <div className="flex items-center text-sm font-semibold text-gray-700 mb-1">
                                <Calculator className="w-4 h-4 mr-1 text-accent" /> Live Area Est.
                            </div>
                            <div className="text-xl font-bold text-gray-900">{currentDraftAreaAcres.toFixed(2)} <span className="text-sm font-normal text-gray-500">Acres</span></div>
                            <div className="text-xs text-gray-500">{currentDraftAreaSqm.toFixed(0)} Sq. Meters</div>
                        </div>
                    )}
                </div>

                {/* Add Land Sidebar */}
                {isAddMode && (
                    <div className="w-[400px] bg-white rounded-xl shadow-lg border border-gray-200 flex flex-col overflow-hidden animate-in slide-in-from-right-8 duration-300">
                        <div className="px-4 py-3 border-b flex justify-between items-center bg-gray-50">
                            <h3 className="font-semibold text-gray-900">{isEditMode ? 'Edit Land Properties' : 'Register New Land'}</h3>
                            <button onClick={cancelEditing} className="text-gray-400 hover:text-red-500">
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <div className="flex-1 overflow-y-auto p-4 space-y-5">
                            <div>
                                <label className="block text-sm font-medium text-gray-700">Property Name</label>
                                <input
                                    type="text"
                                    value={landName}
                                    onChange={e => setLandName(e.target.value)}
                                    className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-accent focus:ring-accent sm:text-sm border p-2 text-gray-900"
                                    placeholder="e.g., North Pasture"
                                />
                            </div>

                            <div className="flex items-center space-x-3 bg-blue-50/50 p-2 rounded border border-blue-100/50">
                                <input
                                    type="checkbox"
                                    id="irrigated_check"
                                    checked={isIrrigated}
                                    onChange={(e) => setIsIrrigated(e.target.checked)}
                                    className="h-4 w-4 text-accent border-gray-300 rounded focus:ring-accent"
                                />
                                <label htmlFor="irrigated_check" className="text-sm font-medium text-blue-900 cursor-pointer select-none">
                                    Land is Irrigated (Water Monitored)
                                </label>
                            </div>

                            {!isEditMode && (
                                <div>
                                    <label className="block text-sm font-medium text-gray-700">Optional Document</label>
                                    <p className="text-xs text-gray-400 mb-1">Attach a deed or map scan (PDF/Image).</p>
                                    <input
                                        type="file"
                                        onChange={e => setDocumentFile(e.target.files[0])}
                                        className="block w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-md file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100 border border-gray-200 rounded text-center cursor-pointer"
                                    />
                                </div>
                            )}

                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-2">Input Mode</label>
                                <div className="grid grid-cols-2 gap-1 border rounded-md overflow-hidden text-xs bg-gray-100 p-1">
                                    <button
                                        type="button"
                                        onClick={() => setAddMethod('click')}
                                        className={`py-1.5 font-medium rounded transition-colors ${addMethod === 'click' ? 'bg-white shadow text-accent' : 'text-gray-600 hover:bg-gray-200'}`}
                                    >
                                        Map Click
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setAddMethod('coordinate')}
                                        className={`py-1.5 font-medium rounded transition-colors ${addMethod === 'coordinate' ? 'bg-white shadow text-accent' : 'text-gray-600 hover:bg-gray-200'}`}
                                    >
                                        Lat/Lng List
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setAddMethod('manual')}
                                        className={`py-1.5 font-medium rounded transition-colors ${addMethod === 'manual' ? 'bg-white shadow text-accent' : 'text-gray-600 hover:bg-gray-200'}`}
                                    >
                                        Area Only
                                    </button>
                                </div>
                            </div>

                            {/* MODE 1: Map Click */}
                            {addMethod === 'click' && (
                                <div className="bg-blue-50 border border-blue-100 p-3 rounded-md animate-in fade-in duration-200">
                                    <div className="flex items-start text-sm text-blue-800">
                                        <Crosshair className="w-5 h-5 mr-2 shrink-0 mt-0.5" />
                                        <p>Click directly on the satellite map to place boundary pins. 3 points minimum.</p>
                                    </div>
                                    <div className="mt-3 flex justify-between items-center text-sm font-medium text-blue-900 border-t border-blue-200 pt-2">
                                        <span>Points Placed: {draftPolygon.length}</span>
                                        <button onClick={() => setDraftPolygon([])} className="text-red-600 hover:underline">Clear Points</button>
                                    </div>
                                </div>
                            )}

                            {/* MODE 2: Coordinate Array */}
                            {addMethod === 'coordinate' && (
                                <div className="space-y-3 animate-in fade-in duration-200">
                                    <div className="flex justify-between items-center border-b pb-1">
                                        <span className="text-sm font-medium text-gray-700">Boundary Points Array</span>
                                        <button onClick={() => setCoordArray([])} className="text-xs text-red-500 hover:underline">Clear All</button>
                                    </div>
                                    {coordArray.map((coord, idx) => (
                                        <div key={idx} className="flex space-x-2 items-center">
                                            <span className="text-xs font-mono text-gray-400 w-4 text-center">{idx + 1}</span>
                                            <input
                                                type="number" step="any" placeholder="Latitiude (Y)"
                                                value={coord.lat}
                                                onChange={e => {
                                                    const fresh = [...coordArray];
                                                    fresh[idx].lat = e.target.value;
                                                    setCoordArray(fresh);
                                                }}
                                                className="w-full border rounded p-1.5 text-sm"
                                            />
                                            <input
                                                type="number" step="any" placeholder="Longitude (X)"
                                                value={coord.lng}
                                                onChange={e => {
                                                    const fresh = [...coordArray];
                                                    fresh[idx].lng = e.target.value;
                                                    setCoordArray(fresh);
                                                }}
                                                className="w-full border rounded p-1.5 text-sm"
                                            />
                                            <button onClick={() => {
                                                const fresh = [...coordArray];
                                                fresh.splice(idx, 1);
                                                setCoordArray(fresh.length ? fresh : [{ lat: '', lng: '' }]);
                                            }} className="text-gray-400 hover:text-red-500">
                                                <Trash2 className="w-4 h-4" />
                                            </button>
                                        </div>
                                    ))}
                                    <button
                                        type="button"
                                        onClick={() => setCoordArray([...coordArray, { lat: '', lng: '' }])}
                                        className="text-xs font-semibold text-accent hover:text-blue-600 mt-2 block"
                                    >
                                        + Add Lat/Lng Row
                                    </button>
                                </div>
                            )}


                            {/* MODE 4: Manual Area (No Geo) */}
                            {addMethod === 'manual' && (
                                <div className="space-y-4 animate-in fade-in duration-200">
                                    <div className="bg-yellow-50 border border-yellow-100 p-3 rounded-md flex items-start text-sm text-yellow-800">
                                        <Info className="w-5 h-5 mr-2 shrink-0 mt-0.5" />
                                        <p>Warning: This will register the land record WITHOUT mapping it geographically.</p>
                                    </div>

                                    <div className="flex space-x-2">
                                        <div className="flex-1">
                                            <label className="text-xs text-gray-500">Total Area Value</label>
                                            <input
                                                type="number" step="any"
                                                value={manualArea} onChange={e => setManualArea(e.target.value)}
                                                className="w-full border rounded p-2 text-sm text-gray-900 font-medium font-mono"
                                                placeholder="e.g. 5.5"
                                            />
                                        </div>
                                        <div className="w-24">
                                            <label className="text-xs text-gray-500">Unit</label>
                                            <select
                                                value={manualAreaUnit} onChange={e => setManualAreaUnit(e.target.value)}
                                                className="w-full border rounded p-2 text-sm text-gray-700 bg-gray-50"
                                            >
                                                <option value="acres">Acres</option>
                                                <option value="sqm">Sq. Meters</option>
                                            </select>
                                        </div>
                                    </div>
                                </div>
                            )}
                        </div>

                        <div className="p-4 border-t bg-gray-50 flex items-center justify-between">
                            <button onClick={cancelEditing} className="text-sm text-gray-500 font-medium hover:text-gray-900 border px-3 py-2 rounded bg-white shadow-sm">Cancel</button>
                            <button
                                onClick={submitLand}
                                className={`${isEditMode ? 'bg-blue-600 hover:bg-blue-700' : 'bg-success hover:bg-green-600'} text-white font-medium py-2 px-6 rounded-md shadow flex space-x-2 transition-colors focus:ring-2 focus:ring-offset-2`}
                            >
                                <span>{isEditMode ? 'Submit Edit For Review' : 'Save Property'}</span>
                            </button>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
