import React, { useState, useEffect, useContext } from 'react';
import { AuthContext } from '../contexts/AuthContext';
import api from '../utils/api';
import { Users, Percent, UserPlus, ShieldAlert, X, Map as MapIcon } from 'lucide-react';
import { MapContainer, TileLayer, GeoJSON } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';

export default function LandDetailsPopup({ landId, onClose }) {
    const { activeFamily, user } = useContext(AuthContext);

    const [land, setLand] = useState(null);
    const [members, setMembers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    // Transfer State
    const [showTransferMode, setShowTransferMode] = useState(false);
    const [transferTo, setTransferTo] = useState('');
    const [transferPercent, setTransferPercent] = useState('');

    const fetchData = async () => {
        if (!activeFamily) return;
        try {
            setLoading(true);
            const [landRes, memRes] = await Promise.all([
                api.get(`/lands/${activeFamily.id}/${landId}`),
                api.get(`/families/${activeFamily.id}/members`)
            ]);
            setLand(landRes.data);
            setMembers(memRes.data);
        } catch (err) {
            setError(err.response?.data?.detail || "Failed to load land details");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchData();
    }, [activeFamily, landId]);

    const handleTransfer = async (e) => {
        e.preventDefault();
        try {
            // Find the primary owner to transfer from (highest ownership)
            let primaryOwnerId = user?.id; // default to self for Members
            if (land.ownerships.length > 0) {
                // Determine original owner (highest % or first)
                const sortedOwners = [...land.ownerships].sort((a, b) => b.ownership_percentage - a.ownership_percentage);
                primaryOwnerId = sortedOwners[0].user_id;
            }

            // Members can only transfer their own equity
            const myMembership = members.find(m => m.user_id === user?.id);
            if (myMembership?.role === 'Member') {
                primaryOwnerId = user?.id;
            }

            await api.post(`/lands/${activeFamily.id}/${landId}/transfer`, {
                from_user_id: primaryOwnerId,
                to_user_id: transferTo,
                percentage_to_transfer: parseFloat(transferPercent)
            });
            setShowTransferMode(false);
            setTransferTo('');
            setTransferPercent('');
            alert("Transfer successful!");
            fetchData();
        } catch (err) {
            alert(err.response?.data?.detail || "Transfer Failed");
        }
    };

    if (loading) return (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center p-4 z-50">
            <div className="bg-white p-8 rounded-lg shadow-xl text-center text-gray-500">Loading Land Portfolio...</div>
        </div>
    );
    if (error) return (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center p-4 z-50">
            <div className="bg-white p-8 rounded-lg shadow-xl text-center text-red-500">
                <p>{error}</p>
                <button onClick={onClose} className="mt-4 px-4 py-2 bg-gray-200 text-gray-800 rounded">Close</button>
            </div>
        </div>
    );
    if (!land) return null;

    const myMembership = members.find(m => m.user_id === user?.id);
    const canTransfer = myMembership?.role === 'Admin' || myMembership?.role === 'Member';

    return (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center p-4 z-50 overflow-y-auto">
            <div className="bg-white rounded-2xl shadow-2xl w-full max-w-5xl my-8 relative overflow-hidden flex flex-col max-h-[90vh]">
                <button onClick={onClose} className="absolute top-4 right-4 z-10 bg-black/50 hover:bg-black/70 text-white rounded-full p-2 transition">
                    <X size={20} />
                </button>

                <div className="overflow-y-auto flex-1 pb-8">
                    <div className="h-48 relative bg-gray-100 border-b border-gray-200">
                        {/* Mini Map Preview */}
                        {land.geometry ? (
                            <MapContainer
                                center={[land.centroid_lat || 20, land.centroid_lng || 0]}
                                zoom={16}
                                style={{ height: '100%', width: '100%', zIndex: 0 }}
                                dragging={false}
                                zoomControl={false}
                                scrollWheelZoom={false}
                            >
                                <TileLayer
                                    url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
                                />
                                <GeoJSON data={land.geometry} style={{ color: '#10b981', weight: 3, fillOpacity: 0.4 }} />
                            </MapContainer>
                        ) : (
                            <div className="h-full flex items-center justify-center text-gray-400">
                                <MapIcon size={48} className="opacity-20" />
                            </div>
                        )}
                        <div className="absolute bottom-0 left-0 w-full bg-gradient-to-t from-black/60 to-transparent p-6 pt-12">
                            <div className="flex justify-between items-end">
                                <div>
                                    <h1 className="text-3xl font-bold text-white drop-shadow-md">{land.name}</h1>
                                    <p className="text-gray-200 font-medium flex items-center mt-1 drop-shadow">
                                        <ShieldAlert className="w-4 h-4 mr-1 opacity-80" />
                                        Status: <span className="ml-1 text-white">{land.status}</span>
                                        <span className="mx-2 opacity-50">•</span>
                                        {land.is_irrigated ? 'Irrigated' : 'Dry'} Land
                                    </p>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x border-b">
                        <div className="p-6 flex flex-col items-center justify-center text-center bg-gray-50/50">
                            <div className="text-sm text-gray-500 font-semibold mb-1 uppercase tracking-wider text-accent">Area (Acres)</div>
                            <div className="text-3xl font-extrabold text-gray-900">{land.metrics?.acres?.toFixed(2) || '0.00'}</div>
                        </div>
                        <div className="p-6 flex flex-col items-center justify-center text-center bg-gray-50/50">
                            <div className="text-sm text-gray-500 font-semibold mb-1 uppercase tracking-wider text-accent">Area (Sq Meters)</div>
                            <div className="text-3xl font-extrabold text-gray-900">{land.metrics?.sqm?.toFixed(0) || '0'}</div>
                        </div>
                        <div className="p-6 flex flex-col items-center justify-center text-center bg-gray-50/50">
                            <div className="text-sm text-gray-500 font-semibold mb-1 uppercase tracking-wider text-accent">Area (Guntas)</div>
                            <div className="text-3xl font-extrabold text-gray-900">{land.metrics?.gunthas?.toFixed(2) || '0.00'}</div>
                        </div>
                    </div>

                    <div className="p-6 md:p-8">
                        <div className="flex justify-between items-end mb-6 border-b pb-4">
                            <div>
                                <h2 className="text-xl font-bold text-gray-900 flex items-center">
                                    <Users className="w-5 h-5 mr-2 text-gray-400" />
                                    Ownership Equity Cap Table
                                </h2>
                                <p className="text-sm text-gray-500 mt-1">Complete breakdown of authorized equity holders for this parcel.</p>
                            </div>
                            {canTransfer && (
                                <button
                                    onClick={() => setShowTransferMode(!showTransferMode)}
                                    className="bg-white border-2 border-accent text-accent hover:bg-accent hover:text-white px-4 py-2 rounded-md text-sm font-semibold transition-colors flex items-center shadow-sm"
                                >
                                    <Percent className="w-4 h-4 mr-1" /> Transfer \%
                                </button>
                            )}
                        </div>

                        {showTransferMode && (
                            <form onSubmit={handleTransfer} className="bg-blue-50/50 border border-blue-100 p-5 rounded-xl mb-8 shadow-inner animate-in slide-in-from-top-4 duration-300">
                                <h3 className="font-bold text-blue-900 mb-3 flex items-center">
                                    <UserPlus className="w-4 h-4 mr-2" /> Share Transfer Protocol
                                </h3>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-xs font-semibold text-blue-800 uppercase tracking-wider mb-1">Transfer To</label>
                                        <select
                                            className="w-full border-blue-200 rounded-md py-2 px-3 text-sm focus:ring-accent focus:border-accent"
                                            value={transferTo} onChange={e => setTransferTo(e.target.value)} required
                                        >
                                            <option value="">Select receiving member...</option>
                                            {members.map(m => (
                                                <option key={m.user_id} value={m.user_id}>
                                                    {m.full_name || m.user_email || m.user_phone}
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                    <div className="flex items-end space-x-3">
                                        <div className="flex-1">
                                            <label className="block text-xs font-semibold text-blue-800 uppercase tracking-wider mb-1">% Amount</label>
                                            <input
                                                type="number" step="any" min="0.01" max="100"
                                                className="w-full border-blue-200 rounded-md py-2 px-3 text-sm focus:ring-accent focus:border-accent"
                                                value={transferPercent} onChange={e => setTransferPercent(e.target.value)} required
                                            />
                                        </div>
                                        <button type="submit" className="bg-accent hover:bg-blue-600 text-white font-medium py-2 px-4 rounded-md shadow-sm transition-colors text-sm h-[38px]">
                                            Execute
                                        </button>
                                    </div>
                                </div>
                                <p className="text-xs text-blue-600 mt-2">
                                    * The source owner of the property will automatically be deducted.
                                </p>
                            </form>
                        )}

                        {land.ownerships.length === 0 ? (
                            <div className="text-center py-12 bg-gray-50 rounded-lg border border-dashed border-gray-200">
                                <p className="text-gray-500 font-medium">No verified ownership records found.</p>
                            </div>
                        ) : (
                            <div className="overflow-x-auto rounded-lg border border-gray-200 shadow-sm">
                                <table className="min-w-full divide-y divide-gray-200">
                                    <thead className="bg-gray-50">
                                        <tr>
                                            <th scope="col" className="px-6 py-3 text-left text-xs font-bold text-gray-500 uppercase tracking-wider">Owner Name</th>
                                            <th scope="col" className="px-6 py-3 text-left text-xs font-bold text-gray-500 uppercase tracking-wider">Contact Identifier</th>
                                            <th scope="col" className="px-6 py-3 text-left text-xs font-bold text-gray-500 uppercase tracking-wider">Equity %</th>
                                            <th scope="col" className="px-6 py-3 text-center text-xs font-bold text-gray-500 uppercase tracking-wider">Status</th>
                                        </tr>
                                    </thead>
                                    <tbody className="bg-white divide-y divide-gray-200">
                                        {land.ownerships.map((owner, idx) => (
                                            <tr key={idx} className="hover:bg-gray-50 transition-colors">
                                                <td className="px-6 py-4 whitespace-nowrap">
                                                    <div className="flex items-center">
                                                        <div className="h-8 w-8 rounded-full bg-accent/10 flex items-center justify-center text-accent font-bold">
                                                            {owner.full_name?.charAt(0) || '?'}
                                                        </div>
                                                        <div className="ml-3">
                                                            <div className="text-sm font-semibold text-gray-900">{owner.full_name || 'N/A'}</div>
                                                            {owner.user_id === user?.id && (
                                                                <div className="text-xs text-accent font-medium mt-0.5 border border-accent/20 bg-accent/5 px-1.5 py-0.5 rounded-sm inline-block">You</div>
                                                            )}
                                                        </div>
                                                    </div>
                                                </td>
                                                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 font-mono">
                                                    {owner.phone || owner.email || 'N/A'}
                                                </td>
                                                <td className="px-6 py-4 whitespace-nowrap">
                                                    <div className="flex items-center">
                                                        <span className="text-lg font-bold text-gray-900 mr-2">{owner.ownership_percentage.toFixed(2)}%</span>
                                                        <div className="w-24 bg-gray-200 rounded-full h-2 shadow-inner">
                                                            <div className="bg-accent h-2 rounded-full" style={{ width: `${Math.min(100, owner.ownership_percentage)}%` }}></div>
                                                        </div>
                                                    </div>
                                                </td>
                                                <td className="px-6 py-4 whitespace-nowrap text-center">
                                                    <span className={`px-2 py-1 inline-flex text-xs leading-5 font-semibold rounded-full ${owner.status === 'Active' ? 'bg-green-100 text-green-800' : 'bg-yellow-100 text-yellow-800'}`}>
                                                        {owner.status}
                                                    </span>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}
