'use client';
import React, { useState, useEffect, useRef, useCallback } from 'react';
import Map, { Marker, NavigationControl } from 'react-map-gl/maplibre';
import 'maplibre-gl/dist/maplibre-gl.css';

const MapSelectorEmbedded = ({ 
  onLocationSelect, 
  initialAddress = '', 
  region = '', 
  comuna = '',
  initialLatitude = null,
  initialLongitude = null
}) => {
  const [viewState, setViewState] = useState({
    longitude: initialLongitude || -70.6693,
    latitude: initialLatitude || -33.4489,
    zoom: 16
  });
  const [marker, setMarker] = useState(null);
  const [searchAddress, setSearchAddress] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [selectedLocation, setSelectedLocation] = useState(null);
  const [selectedMapStyle, setSelectedMapStyle] = useState('osm');
  const mapRef = useRef();

  // Estilos de mapa disponibles (todos gratuitos)
  const mapStyles = {
    osm: {
      name: 'OpenStreetMap (Recomendado)',
      style: {
        version: 8,
        sources: {
          'osm-tiles': {
            type: 'raster',
            tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
            tileSize: 256,
            attribution: '© OpenStreetMap contributors'
          }
        },
        layers: [
          {
            id: 'osm-tiles',
            type: 'raster',
            source: 'osm-tiles'
          }
        ]
      }
    },
    carto: {
      name: 'CARTO Voyager',
      style: {
        version: 8,
        sources: {
          'carto-tiles': {
            type: 'raster',
            tiles: ['https://a.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}.png'],
            tileSize: 256,
            attribution: '© OpenStreetMap contributors, © CARTO'
          }
        },
        layers: [
          {
            id: 'carto-tiles',
            type: 'raster',
            source: 'carto-tiles'
          }
        ]
      }
    },
    cartodb: {
      name: 'CartoDB Positron (Claro)',
      style: {
        version: 8,
        sources: {
          'cartodb-tiles': {
            type: 'raster',
            tiles: ['https://a.basemaps.cartocdn.com/light_all/{z}/{x}/{y}.png'],
            tileSize: 256,
            attribution: '© OpenStreetMap contributors, © CARTO'
          }
        },
        layers: [
          {
            id: 'cartodb-tiles',
            type: 'raster',
            source: 'cartodb-tiles'
          }
        ]
      }
    }
  };

  // Establecer marcador inicial si hay coordenadas
  useEffect(() => {
    if (initialLatitude && initialLongitude) {
      const initialMarker = {
        longitude: parseFloat(initialLongitude),
        latitude: parseFloat(initialLatitude)
      };
      setMarker(initialMarker);
      setViewState(prev => ({
        ...prev,
        longitude: initialMarker.longitude,
        latitude: initialMarker.latitude,
        zoom: 16
      }));
    }
  }, [initialLatitude, initialLongitude]);

  // Buscar ubicación inicial
  useEffect(() => {
    let searchQuery = '';
    
    if (initialAddress && initialAddress.trim()) {
      searchQuery = `${initialAddress}, ${comuna}, ${region}, Chile`;
      setSearchAddress(initialAddress);
    } else if (region && comuna) {
      searchQuery = `${comuna}, ${region}, Chile`;
    } else {
      searchQuery = 'Santiago, Chile';
    }
    
    if (!initialLatitude && !initialLongitude) {
      searchLocation(searchQuery, true);
    }
  }, [initialAddress, region, comuna, initialLatitude, initialLongitude]);

  const searchLocation = async (query, isInitial = false) => {
    if (!query.trim()) return;
    
    setIsSearching(true);
    try {
      let searchQuery = query;
      if (!query.toLowerCase().includes('chile') && !isInitial) {
        searchQuery = `${query}, ${comuna}, ${region}, Chile`;
      }
      
      const response = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(searchQuery)}&limit=5&countrycodes=cl&addressdetails=1&extratags=1&namedetails=1&accept-language=es&dedupe=1`
      );
      const data = await response.json();
      
      if (data && data.length > 0) {
        const chileResults = data.filter(location => 
          location.address && 
          (location.address.country === 'Chile' || location.address.country_code === 'cl')
        );
        
        const location = chileResults.length > 0 ? chileResults[0] : data[0];
        const newPosition = {
          longitude: parseFloat(location.lon),
          latitude: parseFloat(location.lat)
        };
        
        setViewState(prev => ({
          ...prev,
          ...newPosition,
          zoom: 18
        }));
        
        setMarker(newPosition);
        
        if (!isInitial) {
          const locationData = processLocationData(location, newPosition.latitude, newPosition.longitude);
          setSelectedLocation(locationData);
          onLocationSelect(locationData);
        }
      }
    } catch (error) {
      console.error('Error en búsqueda:', error);
    } finally {
      setIsSearching(false);
    }
  };

  const processLocationData = (data, lat, lng) => {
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
        neighbourhood, 
        suburb, 
        city, 
        town, 
        village, 
        state, 
        region 
      } = data.address;
      
      addressComponents.number = house_number || '';
      addressComponents.street = road || '';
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
    
    return {
      lat,
      lng,
      address: specificAddress,
      details: data.address,
      components: addressComponents
    };
  };

  const handleMapClick = useCallback(async (event) => {
    const { lng, lat } = event.lngLat;
    
    setMarker({ longitude: lng, latitude: lat });
    
    try {
      const response = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=20&addressdetails=1&countrycodes=cl&extratags=1&namedetails=1&accept-language=es`
      );
      const data = await response.json();
      
      let locationData;
      if (data && data.display_name) {
        locationData = processLocationData(data, lat, lng);
      } else {
        locationData = {
          lat,
          lng,
          address: `Coordenadas: ${lat.toFixed(6)}, ${lng.toFixed(6)}`,
          details: null,
          components: {}
        };
      }
      
      setSelectedLocation(locationData);
      onLocationSelect(locationData);
    } catch (error) {
      console.error('Error en geocoding inverso:', error);
      const locationData = {
        lat,
        lng,
        address: `Coordenadas: ${lat.toFixed(6)}, ${lng.toFixed(6)}`,
        details: null,
        components: {}
      };
      setSelectedLocation(locationData);
      onLocationSelect(locationData);
    }
  }, [onLocationSelect]);

  return (
    <div className="w-full h-full flex flex-col">
      {/* Buscador */}
      <div className="mb-4">
        <div className="flex gap-2">
          <input
            type="text"
            value={searchAddress}
            onChange={(e) => setSearchAddress(e.target.value)}
            placeholder={comuna && region ? `Buscar dirección en ${comuna}, ${region}...` : 'Buscar dirección en Chile...'}
            className="flex-1 px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-500 text-black text-sm"
            onKeyPress={(e) => {
              if (e.key === 'Enter') {
                searchLocation(searchAddress);
              }
            }}
          />
          <button
            onClick={() => searchLocation(searchAddress)}
            disabled={isSearching}
            className="px-3 py-2 bg-blue-500 text-white rounded-md hover:bg-blue-600 disabled:opacity-50 text-sm"
          >
            {isSearching ? 'Buscando...' : 'Buscar'}
          </button>
        </div>
        <p className="text-xs text-gray-600 mt-1">
          Busca una dirección en Chile o haz clic en el mapa para seleccionar una ubicación
        </p>
      </div>

      {/* Selector de estilo de mapa */}
      <div className="mb-4">
        <label className="block text-sm font-medium text-gray-700 mb-1">
          Estilo de Mapa:
        </label>
        <select
          value={selectedMapStyle}
          onChange={(e) => setSelectedMapStyle(e.target.value)}
          className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-500 text-sm text-black"
        >
          {Object.entries(mapStyles).map(([key, style]) => (
            <option key={key} value={key}>
              {style.name}
            </option>
          ))}
        </select>
      </div>

      {/* Mapa */}
      <div className="flex-1 border border-gray-300 rounded-lg overflow-hidden" style={{ minHeight: '300px' }}>
        <Map
          ref={mapRef}
          {...viewState}
          onMove={evt => setViewState(evt.viewState)}
          onClick={handleMapClick}
          mapStyle={mapStyles[selectedMapStyle].style}
          style={{ width: '100%', height: '100%' }}
          maxZoom={20}
          minZoom={1}
        >
          <NavigationControl position="top-right" />
          
          {marker && (
            <Marker
              longitude={marker.longitude}
              latitude={marker.latitude}
              anchor="bottom"
            >
              <div className="w-6 h-6 bg-red-500 rounded-full border-2 border-white shadow-lg transform -translate-x-1/2 -translate-y-full">
                <div className="w-2 h-2 bg-white rounded-full absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2"></div>
              </div>
            </Marker>
          )}
        </Map>
      </div>

      {/* Información de ubicación seleccionada */}
      {selectedLocation && (
        <div className="mt-3 p-3 bg-gray-50 rounded-lg">
          <h4 className="font-semibold text-gray-800 mb-1 text-sm">Ubicación Seleccionada:</h4>
          <p className="text-xs text-gray-600">{selectedLocation.address}</p>
          <p className="text-xs text-gray-500 mt-1">
            Coordenadas: {selectedLocation.lat.toFixed(6)}, {selectedLocation.lng.toFixed(6)}
          </p>
          {selectedLocation.components?.number && (
            <p className="text-xs text-green-600 mt-1">
              ✓ Número de casa detectado: {selectedLocation.components.number}
            </p>
          )}
        </div>
      )}
    </div>
  );
};

export default MapSelectorEmbedded;