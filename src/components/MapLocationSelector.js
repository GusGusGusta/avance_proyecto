// src/components/MapLocationSelector.js
'use client';

import React, { useState, useEffect } from 'react';
import { CheckCircle, X } from 'lucide-react';

// Importaciones directas sin dynamic import para evitar problemas de chunk loading
let MapContainer, TileLayer, Marker, Popup, useMapEvents;

// Función para cargar Leaflet de manera segura
const loadLeaflet = async () => {
  if (typeof window === 'undefined') return false;
  
  try {
    // Cargar Leaflet CSS si no está cargado
    if (!document.querySelector('link[href*="leaflet.css"]')) {
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
      document.head.appendChild(link);
    }
    
    // Cargar Leaflet JS
    if (!window.L) {
      const leafletScript = document.createElement('script');
      leafletScript.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
      leafletScript.async = true;
      
      await new Promise((resolve, reject) => {
        leafletScript.onload = resolve;
        leafletScript.onerror = reject;
        document.head.appendChild(leafletScript);
      });
    }
    
    // Cargar react-leaflet de manera segura
    const reactLeaflet = await import('react-leaflet');
    MapContainer = reactLeaflet.MapContainer;
    TileLayer = reactLeaflet.TileLayer;
    Marker = reactLeaflet.Marker;
    Popup = reactLeaflet.Popup;
    useMapEvents = reactLeaflet.useMapEvents;
    
    return true;
  } catch (error) {
    console.error('Error cargando Leaflet:', error);
    return false;
  }
};

// Componente para manejar eventos del mapa
const MapEventHandler = ({ onMapClick }) => {
  useMapEvents({
    click: (e) => {
      onMapClick(e.latlng.lat, e.latlng.lng);
    },
  });
  return null;
};

// Coordenadas por región para Chile
const regionCoordinates = {
  'Arica y Parinacota': { lat: -18.4783, lng: -70.3126 },
  'Tarapacá': { lat: -20.2140, lng: -70.1522 },
  'Antofagasta': { lat: -23.6509, lng: -70.3975 },
  'Atacama': { lat: -27.3668, lng: -70.3323 },
  'Coquimbo': { lat: -29.9533, lng: -71.3436 },
  'Valparaíso': { lat: -33.0472, lng: -71.6127 },
  'Metropolitana de Santiago': { lat: -33.4489, lng: -70.6693 },
  'Libertador General Bernardo O\'Higgins': { lat: -34.5755, lng: -70.7624 },
  'Maule': { lat: -35.4264, lng: -71.6554 },
  'Ñuble': { lat: -36.6072, lng: -72.1025 },
  'Biobío': { lat: -37.4689, lng: -72.3527 },
  'La Araucanía': { lat: -38.9489, lng: -72.3311 },
  'Los Ríos': { lat: -39.8142, lng: -73.2459 },
  'Los Lagos': { lat: -41.4693, lng: -72.9424 },
  'Aysén del General Carlos Ibáñez del Campo': { lat: -45.5752, lng: -72.0662 },
  'Magallanes y de la Antártica Chilena': { lat: -53.1638, lng: -70.9171 }
};

export default function MapLocationSelector({ 
  isOpen, 
  onClose, 
  onLocationSelect, 
  region, 
  comuna, 
  direccion, 
  initialLat = null, 
  initialLng = null 
}) {
  const [isLibraryLoaded, setIsLibraryLoaded] = useState(false);
  const [isLoadingLibrary, setIsLoadingLibrary] = useState(true);
  const [mapCenter, setMapCenter] = useState([-33.4489, -70.6693]);
  const [selectedLocation, setSelectedLocation] = useState(null);
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState('');
  const [isConfirming, setIsConfirming] = useState(false);
  const [isSearchingLocation, setIsSearchingLocation] = useState(false);

  // Cargar Leaflet cuando el componente se monta
  useEffect(() => {
    if (isOpen) {
      loadLeaflet().then((loaded) => {
        setIsLibraryLoaded(loaded);
        setIsLoadingLibrary(false);
      });
    }
  }, [isOpen]);

  // Función para geocodificar direcciones
  const geocodeAddress = async (address) => {
    try {
      const encodedAddress = encodeURIComponent(address);
      const response = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&q=${encodedAddress}&limit=1&countrycodes=cl`
      );
      
      if (!response.ok) {
        throw new Error('Error en la respuesta del servicio de geocodificación');
      }
      
      const data = await response.json();
      
      if (data && data.length > 0) {
        return {
          lat: parseFloat(data[0].lat),
          lng: parseFloat(data[0].lon),
          display_name: data[0].display_name
        };
      }
      
      return null;
    } catch (error) {
      console.error('Error en geocodificación:', error);
      throw error;
    }
  };

  // Buscar ubicación automáticamente
  const searchLocationCoordinates = async (fullAddress) => {
    try {
      setIsSearchingLocation(true);
      const result = await geocodeAddress(fullAddress);
      
      if (result) {
        const newLocation = {
          lat: parseFloat(Number(result.lat).toFixed(6)),
          lng: parseFloat(Number(result.lng).toFixed(6))
        };
        
        setSelectedLocation(newLocation);
        setMapCenter([newLocation.lat, newLocation.lng]);
      } else {
        // Fallback a coordenadas aproximadas basadas en región
        const baseCoords = regionCoordinates[region] || { lat: -33.4489, lng: -70.6693 };
        
        const lat = baseCoords.lat + (Math.random() - 0.5) * 0.01;
        const lng = baseCoords.lng + (Math.random() - 0.5) * 0.01;
        
        const newLocation = {
          lat: parseFloat(Number(lat).toFixed(6)),
          lng: parseFloat(Number(lng).toFixed(6))
        };
        
        setSelectedLocation(newLocation);
        setMapCenter([newLocation.lat, newLocation.lng]);
      }
    } catch (error) {
      console.error('Error buscando ubicación:', error);
    } finally {
      setIsSearchingLocation(false);
    }
  };

  // Configurar ubicación inicial
  useEffect(() => {
    if (isLibraryLoaded && region && regionCoordinates[region]) {
      const coords = regionCoordinates[region];
      setMapCenter([coords.lat, coords.lng]);
      
      // Si hay coordenadas iniciales, usarlas
      if (initialLat && initialLng) {
        setSelectedLocation({ lat: initialLat, lng: initialLng });
        setMapCenter([initialLat, initialLng]);
      }
      // Si no hay coordenadas pero sí dirección completa, buscar
      else if (region && comuna && direccion) {
        const fullAddress = `${direccion}, ${comuna}, ${region}, Chile`;
        searchLocationCoordinates(fullAddress);
      }
      // Fallback a coordenadas de región
      else {
        setSelectedLocation(coords);
      }
    }
  }, [isLibraryLoaded, region, comuna, direccion, initialLat, initialLng]);

  const handleSearchLocation = async () => {
    setIsSearching(true);
    setSearchError('');
    
    try {
      const fullAddress = `${direccion}, ${comuna}, ${region}, Chile`;
      const result = await geocodeAddress(fullAddress);
      
      if (result) {
        setMapCenter([result.lat, result.lng]);
        setSelectedLocation({ lat: result.lat, lng: result.lng });
      } else {
        const coords = regionCoordinates[region] || { lat: -33.4489, lng: -70.6693 };
        setMapCenter([coords.lat, coords.lng]);
        setSelectedLocation({ lat: coords.lat, lng: coords.lng });
        setSearchError('Dirección específica no encontrada. Se muestra la ubicación aproximada de la región.');
      }
    } catch (error) {
      setSearchError('Error al buscar la ubicación. Intente nuevamente.');
      console.error('Error en búsqueda de ubicación:', error);
    } finally {
      setIsSearching(false);
    }
  };

  const handleMapClick = (lat, lng) => {
    if (isConfirming) return;
    
    const newLocation = {
      lat: parseFloat(Number(lat).toFixed(6)),
      lng: parseFloat(Number(lng).toFixed(6))
    };
    
    setSelectedLocation(newLocation);
  };

  const handleConfirmLocation = async () => {
    setIsConfirming(true);
    try {
      await new Promise(resolve => setTimeout(resolve, 500));
      onLocationSelect(selectedLocation.lat, selectedLocation.lng);
    } catch (error) {
      console.error('Error al confirmar ubicación:', error);
    } finally {
      setIsConfirming(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-4xl h-5/6 flex flex-col">
        {/* Header */}
        <div className="flex justify-between items-center p-6 border-b">
          <div>
            <h2 className="text-xl font-semibold text-gray-900">Seleccionar Ubicación en Mapa</h2>
            <p className="text-sm text-gray-600 mt-1">{region} - {comuna}</p>
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 transition-colors"
          >
            <X className="h-6 w-6" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 p-6">
          {isLoadingLibrary ? (
            <div className="w-full h-full flex items-center justify-center">
              <div className="text-center">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
                <p className="text-gray-600">Cargando librerías del mapa...</p>
              </div>
            </div>
          ) : !isLibraryLoaded ? (
            <div className="w-full h-full flex items-center justify-center">
              <div className="text-center">
                <p className="text-red-600 mb-4">Error al cargar el mapa</p>
                <button
                  onClick={() => {
                    setIsLoadingLibrary(true);
                    loadLeaflet().then((loaded) => {
                      setIsLibraryLoaded(loaded);
                      setIsLoadingLibrary(false);
                    });
                  }}
                  className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
                >
                  Reintentar
                </button>
              </div>
            </div>
          ) : isSearchingLocation ? (
            <div className="w-full h-full flex items-center justify-center">
              <div className="text-center">
                <div className="animate-pulse rounded-full h-12 w-12 bg-green-500 mx-auto mb-4"></div>
                <p className="text-gray-600">Buscando ubicación...</p>
                <p className="text-sm text-gray-500 mt-2">{direccion}, {comuna}</p>
              </div>
            </div>
          ) : (
            <div className="h-full flex flex-col">
              {/* Información de ubicación */}
              <div className="bg-blue-50 p-4 rounded-lg mb-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="font-medium text-blue-900">Ubicación a buscar:</h4>
                    <p className="text-blue-700">{direccion}, {comuna}, {region}</p>
                  </div>
                  {!isSearching && (
                    <button
                      onClick={handleSearchLocation}
                      className="px-3 py-1 bg-blue-600 text-white rounded text-sm hover:bg-blue-700"
                    >
                      Buscar
                    </button>
                  )}
                </div>
                {isSearching && (
                  <div className="mt-2 flex items-center text-blue-600">
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-600 mr-2"></div>
                    <span className="text-sm">Buscando ubicación...</span>
                  </div>
                )}
                {searchError && (
                  <div className="mt-2 text-red-600 text-sm">
                    {searchError}
                  </div>
                )}
              </div>

              {/* Área del mapa */}
              <div className="flex-1 relative h-96">
                <div className="h-full rounded-lg overflow-hidden">
                  <MapContainer 
                    center={mapCenter} 
                    zoom={13} 
                    style={{ height: '100%', width: '100%' }}
                    className="rounded-lg"
                  >
                    <TileLayer
                      url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                      attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                    />
                    <MapEventHandler onMapClick={handleMapClick} />
                    {selectedLocation && (
                      <Marker position={[selectedLocation.lat, selectedLocation.lng]}>
                        <Popup>
                          <div className="text-center">
                            <p className="font-medium">Ubicación seleccionada</p>
                            <p className="text-sm text-gray-600">{direccion}</p>
                            <p className="text-sm text-gray-600">{comuna}, {region}</p>
                            <p className="text-xs text-gray-500 mt-1">
                              {selectedLocation.lat && typeof selectedLocation.lat === 'number' ? selectedLocation.lat.toFixed(6) : selectedLocation.lat}, {selectedLocation.lng && typeof selectedLocation.lng === 'number' ? selectedLocation.lng.toFixed(6) : selectedLocation.lng}
                            </p>
                          </div>
                        </Popup>
                      </Marker>
                    )}
                  </MapContainer>
                </div>
              </div>

              {/* Botón de confirmación */}
              {selectedLocation && (
                <div className="mt-4 flex justify-center">
                  <button
                    onClick={handleConfirmLocation}
                    disabled={isConfirming}
                    className="px-6 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50 flex items-center space-x-2"
                  >
                    <CheckCircle className="h-4 w-4" />
                    <span>{isConfirming ? 'Confirmando...' : 'Confirmar Ubicación'}</span>
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex justify-end space-x-3 p-6 border-t">
          <button
            onClick={onClose}
            className="px-4 py-2 text-gray-700 bg-gray-200 rounded-lg hover:bg-gray-300 transition-colors"
          >
            Cancelar
          </button>
        </div>
      </div>
    </div>
  );
}