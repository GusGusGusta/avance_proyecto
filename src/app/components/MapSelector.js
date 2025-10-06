'use client';
import React, { useState, useEffect, useRef } from 'react';
import { MapContainer, TileLayer, Marker, Popup, useMapEvents } from 'react-leaflet';
import L from 'leaflet';

// Fix for default markers in react-leaflet
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
});

// Componente para manejar clicks en el mapa
function LocationMarker({ position, setPosition, onLocationSelect }) {
  useMapEvents({
    click(e) {
      const newPosition = [e.latlng.lat, e.latlng.lng];
      setPosition(newPosition);
      
      // Hacer geocoding inverso para obtener la dirección (restringido a Chile con máxima precisión)
      fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${e.latlng.lat}&lon=${e.latlng.lng}&zoom=20&addressdetails=1&countrycodes=cl&extratags=1&namedetails=1&accept-language=es`)
        .then(response => response.json())
        .then(data => {
          if (data && data.display_name) {
            // Construir dirección más específica y estructurada
            let specificAddress = data.display_name;
            let addressComponents = {
              street: '',
              number: '',
              neighborhood: '',
              city: '',
              region: ''
            };
            
            if (data.address) {
              const { 
                house_number, 
                road, 
                street, 
                neighbourhood, 
                suburb, 
                city, 
                town, 
                village, 
                state, 
                region 
              } = data.address;
              
              // Extraer componentes de dirección
              addressComponents.number = house_number || '';
              addressComponents.street = road || street || '';
              addressComponents.neighborhood = neighbourhood || suburb || '';
              addressComponents.city = city || town || village || '';
              addressComponents.region = state || region || '';
              
              // Construir dirección estructurada
              if (addressComponents.street) {
                specificAddress = addressComponents.street;
                if (addressComponents.number) {
                  specificAddress += ` ${addressComponents.number}`;
                }
                if (addressComponents.neighborhood) {
                  specificAddress += `, ${addressComponents.neighborhood}`;
                }
                if (addressComponents.city) {
                  specificAddress += `, ${addressComponents.city}`;
                }
                if (addressComponents.region) {
                  specificAddress += `, ${addressComponents.region}`;
                }
              }
            }
            
            onLocationSelect({
              lat: e.latlng.lat,
              lng: e.latlng.lng,
              address: specificAddress,
              details: data.address,
              components: addressComponents
            });
          }
        })
        .catch(error => {
          console.error('Error en geocoding inverso:', error);
          onLocationSelect({
            lat: e.latlng.lat,
            lng: e.latlng.lng,
            address: `Coordenadas: ${e.latlng.lat.toFixed(6)}, ${e.latlng.lng.toFixed(6)}`,
            details: null
          });
        });
    },
  });

  return position === null ? null : (
    <Marker position={position}>
      <Popup>
        Ubicación seleccionada<br />
        Lat: {position[0].toFixed(6)}<br />
        Lng: {position[1].toFixed(6)}
      </Popup>
    </Marker>
  );
}

const MapSelector = ({ 
  isOpen, 
  onClose, 
  onLocationSelect, 
  initialAddress = '', 
  region = '', 
  comuna = '' 
}) => {
  const [position, setPosition] = useState(null);
  const [mapCenter, setMapCenter] = useState([-33.4489, -70.6693]); // Santiago por defecto
  const [searchAddress, setSearchAddress] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [selectedLocation, setSelectedLocation] = useState(null);
  const [selectedMapProvider, setSelectedMapProvider] = useState('carto');
  const mapRef = useRef();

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

  // Buscar ubicación inicial cuando se abre el modal
  useEffect(() => {
    if (isOpen) {
      let searchQuery = '';
      
      if (initialAddress && initialAddress.trim()) {
        // Si hay dirección inicial, buscar esa dirección en la comuna y región específica
        searchQuery = `${initialAddress}, ${comuna}, ${region}, Chile`;
      } else if (region && comuna) {
        // Si no hay dirección pero sí región y comuna, buscar la comuna
        searchQuery = `${comuna}, ${region}, Chile`;
      } else {
        // Por defecto, centrar en Santiago
        searchQuery = 'Santiago, Chile';
      }
      
      // Establecer la dirección en el campo de búsqueda si hay dirección inicial
      if (initialAddress && initialAddress.trim()) {
        setSearchAddress(initialAddress);
      }
      
      searchLocation(searchQuery, true);
    }
  }, [isOpen, initialAddress, region, comuna]);

  const searchLocation = async (query, isInitial = false) => {
    if (!query.trim()) return;
    
    setIsSearching(true);
    try {
      // Construir query mejorada para búsquedas en Chile
      let searchQuery = query;
      if (!query.toLowerCase().includes('chile') && !isInitial) {
        searchQuery = `${query}, ${comuna}, ${region}, Chile`;
      }
      
      const response = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(searchQuery)}&limit=5&countrycodes=cl&addressdetails=1&extratags=1&namedetails=1&accept-language=es&dedupe=1`
      );
      const data = await response.json();
      
      if (data && data.length > 0) {
        // Filtrar resultados que estén en Chile
        const chileResults = data.filter(location => 
          location.address && 
          (location.address.country === 'Chile' || location.address.country_code === 'cl')
        );
        
        const location = chileResults.length > 0 ? chileResults[0] : data[0];
        const newPosition = [parseFloat(location.lat), parseFloat(location.lon)];
        setPosition(newPosition);
        setMapCenter(newPosition);
        
        if (!isInitial) {
          // Construir dirección más específica y estructurada para búsquedas
          let specificAddress = location.display_name;
          let addressComponents = {
            street: '',
            number: '',
            neighborhood: '',
            city: '',
            region: ''
          };
          
          if (location.address) {
            const { 
              house_number, 
              road, 
              street, 
              neighbourhood, 
              suburb, 
              city, 
              town, 
              village, 
              state, 
              region 
            } = location.address;
            
            // Extraer componentes de dirección
            addressComponents.number = house_number || '';
            addressComponents.street = road || street || '';
            addressComponents.neighborhood = neighbourhood || suburb || '';
            addressComponents.city = city || town || village || '';
            addressComponents.region = state || region || '';
            
            // Construir dirección estructurada
            if (addressComponents.street) {
              specificAddress = addressComponents.street;
              if (addressComponents.number) {
                specificAddress += ` ${addressComponents.number}`;
              }
              if (addressComponents.neighborhood) {
                specificAddress += `, ${addressComponents.neighborhood}`;
              }
              if (addressComponents.city) {
                specificAddress += `, ${addressComponents.city}`;
              }
              if (addressComponents.region) {
                specificAddress += `, ${addressComponents.region}`;
              }
            }
          }
          
          setSelectedLocation({
            lat: parseFloat(location.lat),
            lng: parseFloat(location.lon),
            address: specificAddress,
            details: location.address,
            components: addressComponents
          });
        }
      } else {
        if (!isInitial) {
          alert('No se encontró la ubicación en Chile. Intenta con una dirección más específica.');
        }
      }
    } catch (error) {
      console.error('Error en búsqueda:', error);
      if (!isInitial) {
        alert('Error al buscar la ubicación.');
      }
    } finally {
      setIsSearching(false);
    }
  };

  const handleLocationSelect = (locationData) => {
    setSelectedLocation(locationData);
  };

  const handleConfirm = () => {
    if (selectedLocation) {
      onLocationSelect(selectedLocation);
      onClose();
    }
  };

  const handleClose = () => {
    setPosition(null);
    setSelectedLocation(null);
    setSearchAddress('');
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg p-6 w-full max-w-4xl h-5/6 flex flex-col">
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-xl font-bold text-gray-800">Seleccionar Ubicación</h2>
          <button
            onClick={handleClose}
            className="text-gray-500 hover:text-gray-700 text-2xl"
          >
            ×
          </button>
        </div>
        
        {/* Buscador */}
        <div className="mb-4">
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
          <p className="text-sm text-gray-600 mt-1">
            Busca una dirección en Chile o haz clic en el mapa para seleccionar una ubicación
          </p>
        </div>

        {/* Selector de proveedor de mapa */}
        <div className="mb-4">
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Tipo de Mapa:
          </label>
          <select
            value={selectedMapProvider}
            onChange={(e) => setSelectedMapProvider(e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-500 text-sm"
          >
            {Object.entries(mapProviders).map(([key, provider]) => (
              <option key={key} value={key}>
                {provider.name}
              </option>
            ))}
          </select>
          <p className="text-xs text-gray-500 mt-1">
            {selectedMapProvider === 'carto' && 'Mapa recomendado con mejor detalle de calles y numeración'}
            {selectedMapProvider === 'osm' && 'Mapa estándar de OpenStreetMap'}
            {selectedMapProvider === 'cartodb' && 'Mapa claro ideal para ver detalles de direcciones'}
            {selectedMapProvider === 'satellite' && 'Vista satelital para identificar edificios y estructuras'}
          </p>
        </div>

        {/* Mapa */}
        <div className="flex-1 border border-gray-300 rounded-lg overflow-hidden">
          <MapContainer
            center={mapCenter}
            zoom={18}
            style={{ height: '100%', width: '100%' }}
            ref={mapRef}
            key={`${mapCenter[0]}-${mapCenter[1]}-${selectedMapProvider}`}
          >
            {/* Proveedor de mapa dinámico */}
            <TileLayer
              attribution={mapProviders[selectedMapProvider].attribution}
              url={mapProviders[selectedMapProvider].url}
              subdomains={mapProviders[selectedMapProvider].subdomains}
              maxZoom={mapProviders[selectedMapProvider].maxZoom}
              key={selectedMapProvider}
            />
            <LocationMarker 
              position={position} 
              setPosition={setPosition} 
              onLocationSelect={handleLocationSelect}
            />
          </MapContainer>
        </div>

        {/* Información de ubicación seleccionada */}
        {selectedLocation && (
          <div className="mt-4 p-3 bg-gray-50 rounded-lg">
            <h3 className="font-semibold text-gray-800 mb-2">Ubicación Seleccionada:</h3>
            <p className="text-sm text-gray-600">{selectedLocation.address}</p>
            <p className="text-xs text-gray-500 mt-1">
              Coordenadas: {selectedLocation.lat.toFixed(6)}, {selectedLocation.lng.toFixed(6)}
            </p>
          </div>
        )}

        {/* Botones */}
        <div className="flex justify-end gap-3 mt-4">
          <button
            onClick={handleClose}
            className="px-4 py-2 text-gray-600 border border-gray-300 rounded-md hover:bg-gray-50"
          >
            Cancelar
          </button>
          <button
            onClick={handleConfirm}
            disabled={!selectedLocation}
            className="px-4 py-2 bg-blue-500 text-white rounded-md hover:bg-blue-600 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Confirmar Ubicación
          </button>
        </div>
      </div>
    </div>
  );
};

export default MapSelector;