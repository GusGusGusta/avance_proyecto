'use client';
import React, { useState, useRef } from 'react';
import { MapContainer, TileLayer, Marker, Popup, useMapEvents, Polygon, Circle, Rectangle } from 'react-leaflet';
import L from 'leaflet';

// Fix para marcadores por defecto en react-leaflet
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
});

// Iconos personalizados para diferentes tipos de selección
const createCustomIcon = (color) => {
  return L.divIcon({
    className: 'custom-div-icon',
    html: `<div style="background-color: ${color}; width: 20px; height: 20px; border-radius: 50%; border: 2px solid white; box-shadow: 0 2px 4px rgba(0,0,0,0.3);"></div>`,
    iconSize: [20, 20],
    iconAnchor: [10, 10]
  });
};

// Componente para manejar diferentes tipos de selección
function LocationSelector({ 
  selectionMode, 
  setPosition, 
  onLocationSelect, 
  selectedArea, 
  setSelectedArea 
}) {
  const [isDrawing, setIsDrawing] = useState(false);
  const [drawingPoints, setDrawingPoints] = useState([]);

  useMapEvents({
    click(e) {
      const newPosition = [e.latlng.lat, e.latlng.lng];
      
      switch (selectionMode) {
        case 'point':
          // Selección de punto simple (comportamiento original)
          setPosition(newPosition);
          handleGeocoding(e.latlng.lat, e.latlng.lng);
          break;
          
        case 'area':
          // Selección de área poligonal
          if (!isDrawing) {
            setIsDrawing(true);
            setDrawingPoints([newPosition]);
          } else {
            setDrawingPoints(prev => [...prev, newPosition]);
          }
          break;
          
        case 'circle':
          // Selección de área circular
          if (!selectedArea) {
            setSelectedArea({
              type: 'circle',
              center: newPosition,
              radius: 500 // Radio por defecto en metros
            });
          }
          break;
          
        case 'rectangle':
          // Selección de área rectangular
          if (!selectedArea) {
            setSelectedArea({
              type: 'rectangle',
              bounds: [
                [newPosition[0] - 0.005, newPosition[1] - 0.005],
                [newPosition[0] + 0.005, newPosition[1] + 0.005]
              ]
            });
          }
          break;
      }
    },
    
    dblclick() {
      if (selectionMode === 'area' && isDrawing && drawingPoints.length >= 3) {
        // Finalizar dibujo de polígono con doble click
        setIsDrawing(false);
        setSelectedArea({
          type: 'polygon',
          points: drawingPoints
        });
        setDrawingPoints([]);
      }
    }
  });

  const handleGeocoding = async (lat, lng) => {
    try {
      const response = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=20&addressdetails=1&countrycodes=cl&extratags=1&namedetails=1&accept-language=es`
      );
      const data = await response.json();
      
      if (data && data.display_name) {
        onLocationSelect({
          lat,
          lng,
          address: data.display_name,
          details: data.address
        });
      }
    } catch (error) {
      console.error('Error en geocoding:', error);
    }
  };

  return null;
}

// Componente para mostrar zonas coloreadas (sectores)
function ColoredZones({ zones }) {
  return (
    <>
      {zones.map((zone, index) => {
        switch (zone.type) {
          case 'polygon':
            return (
              <Polygon
                key={index}
                positions={zone.coordinates}
                pathOptions={{
                  color: zone.borderColor || zone.color,
                  fillColor: zone.color,
                  fillOpacity: zone.opacity || 0.3,
                  weight: 2
                }}
              >
                <Popup>
                  <div>
                    <h3 className="font-bold">{zone.name}</h3>
                    <p>{zone.description}</p>
                    {zone.status && (
                      <p className="text-sm">
                        <strong>Estado:</strong> {zone.status}
                      </p>
                    )}
                  </div>
                </Popup>
              </Polygon>
            );
            
          case 'circle':
            return (
              <Circle
                key={index}
                center={zone.center}
                radius={zone.radius}
                pathOptions={{
                  color: zone.borderColor || zone.color,
                  fillColor: zone.color,
                  fillOpacity: zone.opacity || 0.3,
                  weight: 2
                }}
              >
                <Popup>
                  <div>
                    <h3 className="font-bold">{zone.name}</h3>
                    <p>{zone.description}</p>
                    <p className="text-sm">
                      <strong>Radio:</strong> {zone.radius}m
                    </p>
                  </div>
                </Popup>
              </Circle>
            );
            
          case 'rectangle':
            return (
              <Rectangle
                key={index}
                bounds={zone.bounds}
                pathOptions={{
                  color: zone.borderColor || zone.color,
                  fillColor: zone.color,
                  fillOpacity: zone.opacity || 0.3,
                  weight: 2
                }}
              >
                <Popup>
                  <div>
                    <h3 className="font-bold">{zone.name}</h3>
                    <p>{zone.description}</p>
                  </div>
                </Popup>
              </Rectangle>
            );
            
          default:
            return null;
        }
      })}
    </>
  );
}

const MapSelectorMejorado = ({ 
  isOpen, 
  onClose, 
  onLocationSelect, 
  region = '', 
  comuna = '',
  showZones = true,
  customZones = []
}) => {

  const [mapCenter, setMapCenter] = useState([-33.4489, -70.6693]); // Santiago por defecto
  const [searchAddress, setSearchAddress] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [selectedLocation, setSelectedLocation] = useState(null);
  const [selectedMapProvider, setSelectedMapProvider] = useState('carto');
  const [selectionMode, setSelectionMode] = useState('point'); // 'point', 'area', 'circle', 'rectangle'
  const [selectedArea, setSelectedArea] = useState(null);
  const [position, setPosition] = useState(null);
  const mapRef = useRef();

  // Zonas de ejemplo (sectores rojos, amarillos y verdes)
  const defaultZones = [
    {
      type: 'polygon',
      name: 'Zona Roja - Alto Riesgo',
      description: 'Área con alta congestión de red',
      status: 'Crítico',
      color: '#ff4444',
      borderColor: '#cc0000',
      opacity: 0.4,
      coordinates: [
        [-33.440, -70.680],
        [-33.445, -70.675],
        [-33.450, -70.680],
        [-33.445, -70.685]
      ]
    },
    {
      type: 'polygon',
      name: 'Zona Amarilla - Riesgo Medio',
      description: 'Área con congestión moderada',
      status: 'Precaución',
      color: '#ffaa00',
      borderColor: '#ff8800',
      opacity: 0.4,
      coordinates: [
        [-33.450, -70.670],
        [-33.455, -70.665],
        [-33.460, -70.670],
        [-33.455, -70.675]
      ]
    },
    {
      type: 'circle',
      name: 'Zona Verde - Óptima',
      description: 'Área con excelente cobertura',
      status: 'Óptimo',
      color: '#44ff44',
      borderColor: '#00cc00',
      opacity: 0.4,
      center: [-33.460, -70.650],
      radius: 800
    },
    {
      type: 'rectangle',
      name: 'Zona Comercial',
      description: 'Área de alta demanda comercial',
      status: 'Monitoreo',
      color: '#4444ff',
      borderColor: '#0000cc',
      opacity: 0.3,
      bounds: [
        [-33.435, -70.665],
        [-33.430, -70.655]
      ]
    }
  ];

  const zones = customZones.length > 0 ? customZones : defaultZones;

  // Proveedores de mapas disponibles
  const mapProviders = {
    carto: {
      name: 'CARTO Voyager (Recomendado)',
      url: 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png',
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors | &copy; <a href="https://carto.com/">CARTO</a>',
      subdomains: 'abcd',
      maxZoom: 20
    },
    osm: {
      name: 'OpenStreetMap Estándar',
      url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      subdomains: 'abc',
      maxZoom: 19
    },
    cartodb: {
      name: 'CartoDB Positron (Claro)',
      url: 'https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png',
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors | &copy; <a href="https://carto.com/">CARTO</a>',
      subdomains: 'abcd',
      maxZoom: 20
    },
    satellite: {
      name: 'Esri Satellite (Vista Aérea)',
      url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
      attribution: '&copy; <a href="https://www.esri.com/">Esri</a> | &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      subdomains: '',
      maxZoom: 19
    }
  };

  // Buscar ubicación
  const searchLocation = async (query, isInitial = false) => {
    if (!query.trim()) return;
    
    setIsSearching(true);
    try {
      const response = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(query)}&countrycodes=cl&limit=1&addressdetails=1&accept-language=es`
      );
      const data = await response.json();
      
      if (data && data.length > 0) {
        const location = data[0];
        const newCenter = [parseFloat(location.lat), parseFloat(location.lon)];
        setMapCenter(newCenter);
        
        if (!isInitial) {
          setPosition(newCenter);
          setSelectedLocation({
            lat: parseFloat(location.lat),
            lng: parseFloat(location.lon),
            address: location.display_name,
            details: location.address
          });
        }
      }
    } catch (error) {
      console.error('Error en búsqueda:', error);
    } finally {
      setIsSearching(false);
    }
  };

  // Limpiar selección
  const clearSelection = () => {
    setPosition(null);
    setSelectedLocation(null);
    setSelectedArea(null);
  };

  // Confirmar selección
  const handleConfirm = () => {
    if (selectedLocation) {
      onLocationSelect(selectedLocation);
      onClose();
    } else if (selectedArea) {
      onLocationSelect({
        type: 'area',
        area: selectedArea
      });
      onClose();
    }
  };

  // Cerrar modal
  const handleClose = () => {
    clearSelection();
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg p-6 w-full max-w-6xl h-5/6 flex flex-col">
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-xl font-bold text-gray-800">Selector de Ubicación Avanzado</h2>
          <button
            onClick={handleClose}
            className="text-gray-500 hover:text-gray-700 text-2xl"
          >
            ×
          </button>
        </div>
        
        {/* Controles superiores */}
        <div className="mb-4 space-y-4">
          {/* Buscador */}
          <div className="flex gap-2">
            <input
              type="text"
              value={searchAddress}
              onChange={(e) => setSearchAddress(e.target.value)}
              placeholder={comuna && region ? `Buscar dirección en ${comuna}, ${region}...` : 'Buscar dirección en Chile...'}
              className="flex-1 px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-500"
              onKeyPress={(e) => {
                if (e.key === 'Enter') {
                  searchLocation(searchAddress);
                }
              }}
            />
            <button
              onClick={() => searchLocation(searchAddress)}
              disabled={isSearching}
              className="px-4 py-2 bg-blue-500 text-white rounded-md hover:bg-blue-600 disabled:opacity-50"
            >
              {isSearching ? 'Buscando...' : 'Buscar'}
            </button>
          </div>

          {/* Controles de selección */}
          <div className="flex flex-wrap gap-4 items-center">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Modo de Selección:
              </label>
              <select
                value={selectionMode}
                onChange={(e) => {
                  setSelectionMode(e.target.value);
                  clearSelection();
                }}
                className="px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-500"
              >
                <option value="point">📍 Punto Simple</option>
                <option value="area">🔺 Área Poligonal</option>
                <option value="circle">⭕ Área Circular</option>
                <option value="rectangle">⬜ Área Rectangular</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Tipo de Mapa:
              </label>
              <select
                value={selectedMapProvider}
                onChange={(e) => setSelectedMapProvider(e.target.value)}
                className="px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-500"
              >
                {Object.entries(mapProviders).map(([key, provider]) => (
                  <option key={key} value={key}>
                    {provider.name}
                  </option>
                ))}
              </select>
            </div>

            <button
              onClick={clearSelection}
              className="px-4 py-2 bg-gray-500 text-white rounded-md hover:bg-gray-600"
            >
              🗑️ Limpiar
            </button>
          </div>

          {/* Instrucciones */}
          <div className="text-sm text-gray-600 bg-gray-50 p-3 rounded-md">
            {selectionMode === 'point' && '📍 Haz clic en el mapa para seleccionar un punto'}
            {selectionMode === 'area' && '🔺 Haz clic para agregar puntos al polígono. Doble clic para finalizar'}
            {selectionMode === 'circle' && '⭕ Haz clic en el mapa para crear un área circular'}
            {selectionMode === 'rectangle' && '⬜ Haz clic en el mapa para crear un área rectangular'}
          </div>
        </div>

        {/* Mapa */}
        <div className="flex-1 border border-gray-300 rounded-lg overflow-hidden">
          <MapContainer
            ref={mapRef}
            center={mapCenter}
            zoom={16}
            style={{ height: '100%', width: '100%' }}
            key={`${selectedMapProvider}-${mapCenter[0]}-${mapCenter[1]}`}
          >
            <TileLayer
              url={mapProviders[selectedMapProvider].url}
              attribution={mapProviders[selectedMapProvider].attribution}
              subdomains={mapProviders[selectedMapProvider].subdomains}
              maxZoom={mapProviders[selectedMapProvider].maxZoom}
            />
            
            {/* Componente de selección */}
            <LocationSelector
              selectionMode={selectionMode}
              position={position}
              setPosition={setPosition}
              onLocationSelect={setSelectedLocation}
              selectedArea={selectedArea}
              setSelectedArea={setSelectedArea}
            />
            
            {/* Mostrar zonas coloreadas */}
            {showZones && <ColoredZones zones={zones} />}
            
            {/* Marcador de punto seleccionado */}
            {position && selectionMode === 'point' && (
              <Marker 
                position={position} 
                icon={createCustomIcon('#ff6b6b')}
              >
                <Popup>
                  <div>
                    <h3 className="font-bold">Ubicación Seleccionada</h3>
                    <p className="text-sm">
                      Lat: {position[0].toFixed(6)}<br/>
                      Lng: {position[1].toFixed(6)}
                    </p>
                    {selectedLocation && (
                      <p className="text-sm mt-2">
                        {selectedLocation.address}
                      </p>
                    )}
                  </div>
                </Popup>
              </Marker>
            )}
            
            {/* Mostrar área seleccionada */}
            {selectedArea && (
              <>
                {selectedArea.type === 'polygon' && (
                  <Polygon
                    positions={selectedArea.points}
                    pathOptions={{
                      color: '#ff6b6b',
                      fillColor: '#ff6b6b',
                      fillOpacity: 0.3,
                      weight: 3
                    }}
                  >
                    <Popup>
                      <div>
                        <h3 className="font-bold">Área Seleccionada</h3>
                        <p className="text-sm">Polígono con {selectedArea.points.length} puntos</p>
                      </div>
                    </Popup>
                  </Polygon>
                )}
                
                {selectedArea.type === 'circle' && (
                  <Circle
                    center={selectedArea.center}
                    radius={selectedArea.radius}
                    pathOptions={{
                      color: '#ff6b6b',
                      fillColor: '#ff6b6b',
                      fillOpacity: 0.3,
                      weight: 3
                    }}
                  >
                    <Popup>
                      <div>
                        <h3 className="font-bold">Área Circular</h3>
                        <p className="text-sm">Radio: {selectedArea.radius}m</p>
                      </div>
                    </Popup>
                  </Circle>
                )}
                
                {selectedArea.type === 'rectangle' && (
                  <Rectangle
                    bounds={selectedArea.bounds}
                    pathOptions={{
                      color: '#ff6b6b',
                      fillColor: '#ff6b6b',
                      fillOpacity: 0.3,
                      weight: 3
                    }}
                  >
                    <Popup>
                      <div>
                        <h3 className="font-bold">Área Rectangular</h3>
                        <p className="text-sm">Rectángulo seleccionado</p>
                      </div>
                    </Popup>
                  </Rectangle>
                )}
              </>
            )}
          </MapContainer>
        </div>

        {/* Información de selección */}
        {(selectedLocation || selectedArea) && (
          <div className="mt-4 p-3 bg-blue-50 border border-blue-200 rounded-md">
            <h3 className="font-bold text-blue-800 mb-2">Selección Actual:</h3>
            {selectedLocation && (
              <div className="text-sm text-blue-700">
                <p><strong>Coordenadas:</strong> {selectedLocation.lat.toFixed(6)}, {selectedLocation.lng.toFixed(6)}</p>
                <p><strong>Dirección:</strong> {selectedLocation.address}</p>
              </div>
            )}
            {selectedArea && (
              <div className="text-sm text-blue-700">
                <p><strong>Tipo:</strong> {selectedArea.type}</p>
                {selectedArea.type === 'polygon' && (
                  <p><strong>Puntos:</strong> {selectedArea.points.length}</p>
                )}
                {selectedArea.type === 'circle' && (
                  <p><strong>Radio:</strong> {selectedArea.radius}m</p>
                )}
              </div>
            )}
          </div>
        )}

        {/* Botones de acción */}
        <div className="flex justify-end gap-2 mt-4">
          <button
            onClick={handleClose}
            className="px-4 py-2 bg-gray-500 text-white rounded-md hover:bg-gray-600"
          >
            Cancelar
          </button>
          <button
            onClick={handleConfirm}
            disabled={!selectedLocation && !selectedArea}
            className="px-4 py-2 bg-blue-500 text-white rounded-md hover:bg-blue-600 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Confirmar Selección
          </button>
        </div>
      </div>
    </div>
  );
};

export default MapSelectorMejorado;