'use client';
import React, { useState } from 'react';
import dynamic from 'next/dynamic';

// Importar el MapSelectorMejorado dinámicamente para evitar problemas de SSR
const MapSelectorMejorado = dynamic(() => import('./MapSelectorMejorado'), {
  ssr: false,
  loading: () => <p>Cargando mapa...</p>
});

const EjemploMapaMejorado = () => {
  const [showMap, setShowMap] = useState(false);
  const [selectedLocation, setSelectedLocation] = useState(null);
  const [selectionHistory, setSelectionHistory] = useState([]);

  // Zonas personalizadas de ejemplo
  const zonasPersonalizadas = [
    {
      type: 'polygon',
      name: 'Zona Roja - Sin Cobertura',
      description: 'Área sin cobertura de fibra óptica',
      status: 'Sin Servicio',
      color: '#dc2626',
      borderColor: '#991b1b',
      opacity: 0.5,
      coordinates: [
        [-33.440, -70.680],
        [-33.445, -70.675],
        [-33.450, -70.680],
        [-33.445, -70.685]
      ]
    },
    {
      type: 'polygon',
      name: 'Zona Amarilla - Cobertura Limitada',
      description: 'Área con cobertura básica disponible',
      status: 'Servicio Básico',
      color: '#f59e0b',
      borderColor: '#d97706',
      opacity: 0.5,
      coordinates: [
        [-33.450, -70.670],
        [-33.455, -70.665],
        [-33.460, -70.670],
        [-33.455, -70.675]
      ]
    },
    {
      type: 'circle',
      name: 'Zona Verde - Cobertura Premium',
      description: 'Área con cobertura completa y alta velocidad',
      status: 'Servicio Premium',
      color: '#16a34a',
      borderColor: '#15803d',
      opacity: 0.5,
      center: [-33.460, -70.650],
      radius: 1000
    },
    {
      type: 'rectangle',
      name: 'Zona Comercial',
      description: 'Área comercial con servicios empresariales',
      status: 'Servicios Empresariales',
      color: '#2563eb',
      borderColor: '#1d4ed8',
      opacity: 0.4,
      bounds: [
        [-33.435, -70.665],
        [-33.430, -70.655]
      ]
    },
    {
      type: 'polygon',
      name: 'Zona Residencial Premium',
      description: 'Área residencial con todos los servicios',
      status: 'Todos los Servicios',
      color: '#7c3aed',
      borderColor: '#6d28d9',
      opacity: 0.4,
      coordinates: [
        [-33.465, -70.640],
        [-33.470, -70.635],
        [-33.475, -70.640],
        [-33.470, -70.645]
      ]
    }
  ];

  const handleLocationSelect = (location) => {
    setSelectedLocation(location);
    setSelectionHistory(prev => [...prev, {
      ...location,
      timestamp: new Date().toLocaleString()
    }]);
    console.log('Ubicación seleccionada:', location);
  };

  const clearHistory = () => {
    setSelectionHistory([]);
  };

  const getZoneColor = (status) => {
    switch (status) {
      case 'Sin Servicio': return 'text-red-600 bg-red-100';
      case 'Servicio Básico': return 'text-yellow-600 bg-yellow-100';
      case 'Servicio Premium': return 'text-green-600 bg-green-100';
      case 'Servicios Empresariales': return 'text-blue-600 bg-blue-100';
      case 'Todos los Servicios': return 'text-purple-600 bg-purple-100';
      default: return 'text-gray-600 bg-gray-100';
    }
  };

  return (
    <div className="p-6 max-w-7xl mx-auto">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900 mb-4">
          🗺️ Selector de Ubicación Avanzado
        </h1>
        <p className="text-gray-600 mb-6">
          Este componente permite diferentes formas de seleccionar ubicaciones en el mapa y muestra zonas coloreadas por sectores.
        </p>
        
        <button
          onClick={() => setShowMap(true)}
          className="px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-medium"
        >
          🗺️ Abrir Selector de Mapa
        </button>
      </div>

      {/* Información de zonas */}
      <div className="mb-8">
        <h2 className="text-2xl font-bold text-gray-900 mb-4">📍 Zonas de Cobertura</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {zonasPersonalizadas.map((zona, index) => (
            <div key={index} className="border border-gray-200 rounded-lg p-4 hover:shadow-md transition-shadow">
              <div className="flex items-center justify-between mb-2">
                <h3 className="font-bold text-gray-900">{zona.name}</h3>
                <span 
                  className="w-4 h-4 rounded-full border-2" 
                  style={{ 
                    backgroundColor: zona.color, 
                    borderColor: zona.borderColor 
                  }}
                ></span>
              </div>
              <p className="text-sm text-gray-600 mb-2">{zona.description}</p>
              <span className={`inline-block px-2 py-1 rounded-full text-xs font-medium ${getZoneColor(zona.status)}`}>
                {zona.status}
              </span>
              <div className="mt-2 text-xs text-gray-500">
                <strong>Tipo:</strong> {zona.type === 'polygon' ? 'Polígono' : zona.type === 'circle' ? 'Círculo' : 'Rectángulo'}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Ubicación seleccionada actual */}
      {selectedLocation && (
        <div className="mb-8">
          <h2 className="text-2xl font-bold text-gray-900 mb-4">📍 Selección Actual</h2>
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
            {selectedLocation.type === 'area' ? (
              <div>
                <h3 className="font-bold text-blue-800 mb-2">Área Seleccionada</h3>
                <p className="text-blue-700">
                  <strong>Tipo:</strong> {selectedLocation.area.type}
                </p>
                {selectedLocation.area.type === 'polygon' && (
                  <p className="text-blue-700">
                    <strong>Puntos:</strong> {selectedLocation.area.points.length}
                  </p>
                )}
                {selectedLocation.area.type === 'circle' && (
                  <p className="text-blue-700">
                    <strong>Centro:</strong> {selectedLocation.area.center[0].toFixed(6)}, {selectedLocation.area.center[1].toFixed(6)}<br/>
                    <strong>Radio:</strong> {selectedLocation.area.radius}m
                  </p>
                )}
              </div>
            ) : (
              <div>
                <h3 className="font-bold text-blue-800 mb-2">Punto Seleccionado</h3>
                <p className="text-blue-700">
                  <strong>Coordenadas:</strong> {selectedLocation.lat?.toFixed(6)}, {selectedLocation.lng?.toFixed(6)}
                </p>
                {selectedLocation.address && (
                  <p className="text-blue-700">
                    <strong>Dirección:</strong> {selectedLocation.address}
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Historial de selecciones */}
      {selectionHistory.length > 0 && (
        <div className="mb-8">
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-2xl font-bold text-gray-900">📋 Historial de Selecciones</h2>
            <button
              onClick={clearHistory}
              className="px-4 py-2 bg-red-500 text-white rounded-md hover:bg-red-600 text-sm"
            >
              🗑️ Limpiar Historial
            </button>
          </div>
          <div className="space-y-3">
            {selectionHistory.map((item, index) => (
              <div key={index} className="bg-gray-50 border border-gray-200 rounded-lg p-3">
                <div className="flex justify-between items-start">
                  <div className="flex-1">
                    {item.type === 'area' ? (
                      <div>
                        <span className="font-medium text-gray-900">Área {item.area.type}</span>
                        {item.area.type === 'circle' && (
                          <span className="text-gray-600 ml-2">
                            (Radio: {item.area.radius}m)
                          </span>
                        )}
                      </div>
                    ) : (
                      <div>
                        <span className="font-medium text-gray-900">
                          {item.lat?.toFixed(6)}, {item.lng?.toFixed(6)}
                        </span>
                        {item.address && (
                          <div className="text-sm text-gray-600 mt-1">
                            {item.address}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                  <span className="text-xs text-gray-500">
                    {item.timestamp}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Instrucciones */}
      <div className="bg-gray-50 border border-gray-200 rounded-lg p-6">
        <h2 className="text-xl font-bold text-gray-900 mb-4">📖 Instrucciones de Uso</h2>
        <div className="space-y-4 text-gray-700">
          <div>
            <h3 className="font-semibold text-gray-900">🎯 Modos de Selección:</h3>
            <ul className="list-disc list-inside mt-2 space-y-1">
              <li><strong>Punto Simple:</strong> Haz clic en el mapa para seleccionar una ubicación específica</li>
              <li><strong>Área Poligonal:</strong> Haz clic para agregar puntos, doble clic para finalizar el polígono</li>
              <li><strong>Área Circular:</strong> Haz clic para crear un círculo con radio predefinido</li>
              <li><strong>Área Rectangular:</strong> Haz clic para crear un rectángulo</li>
            </ul>
          </div>
          
          <div>
            <h3 className="font-semibold text-gray-900">🎨 Zonas Coloreadas:</h3>
            <ul className="list-disc list-inside mt-2 space-y-1">
              <li><strong>Zona Roja:</strong> Áreas sin cobertura o con problemas críticos</li>
              <li><strong>Zona Amarilla:</strong> Áreas con cobertura limitada o en desarrollo</li>
              <li><strong>Zona Verde:</strong> Áreas con cobertura completa y óptima</li>
              <li><strong>Zona Azul:</strong> Áreas comerciales con servicios especializados</li>
              <li><strong>Zona Morada:</strong> Áreas residenciales premium</li>
            </ul>
          </div>
          
          <div>
            <h3 className="font-semibold text-gray-900">🛠️ Personalización:</h3>
            <p className="mt-2">
              Puedes personalizar las zonas, colores, y comportamientos modificando las props del componente 
              <code className="bg-gray-200 px-2 py-1 rounded text-sm">MapSelectorMejorado</code>.
            </p>
          </div>
        </div>
      </div>

      {/* Modal del Mapa */}
      <MapSelectorMejorado
        isOpen={showMap}
        onClose={() => setShowMap(false)}
        onLocationSelect={handleLocationSelect}
        initialAddress=""
        region="Región Metropolitana"
        comuna="Santiago"
        showZones={true}
        customZones={zonasPersonalizadas}
      />
    </div>
  );
};

export default EjemploMapaMejorado;