'use client';
import React, { useState, useEffect, useMemo } from 'react';
import dynamic from 'next/dynamic';
import axios from 'axios';
import { MapContainer, TileLayer, Circle, Popup, useMap } from 'react-leaflet';
import L from 'leaflet';
import { Map, Filter, BarChart3, Eye, Settings, Bug, Maximize2, Layers, EyeOff, X, ChevronDown, ChevronUp, Navigation, Funnel, Edit3 } from 'lucide-react';
import { COORDENADAS_COMUNAS, COORDENADAS_REGIONES } from './coordenadas';

// Configurar iconos de Leaflet
if (typeof window !== 'undefined') {
  delete L.Icon.Default.prototype._getIconUrl;
  L.Icon.Default.mergeOptions({
    iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
    iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
    shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
  });
}

// Importar DebugMapaInteligente dinámicamente
const DebugMapaInteligente = dynamic(() => import('./DebugMapaInteligente'), {
  ssr: false,
  loading: () => <div className="text-center p-4">Cargando debug...</div>
});

// Importar DiagnosticoMapa dinámicamente
const DiagnosticoMapa = dynamic(() => import('./DiagnosticoMapa'), {
  ssr: false,
  loading: () => <div className="text-center p-4">Cargando diagnóstico...</div>
});

// Funciones de colores
const getColorByZone = (zona) => {
  if (zona === null || zona === undefined || zona === '') {
    return { color: 'rgba(200, 200, 200, 0.8)', name: 'Sin Datos' };
  }
  
  const zonaLimpia = zona.toString().replace('%', '').trim();
  const zonaNum = parseFloat(zonaLimpia);
  
  if (isNaN(zonaNum)) {
    return { color: 'rgba(200, 200, 200, 0.8)', name: 'Sin Datos' };
  }
  
  if (zonaNum >= 0 && zonaNum <= 20) {
    return { color: 'rgba(255, 99, 99, 0.8)', name: 'Zona Crítica (0-20%)' };
  } else if (zonaNum >= 21 && zonaNum <= 40) {
    return { color: 'rgba(255, 165, 0, 0.8)', name: 'Zona Limitada (21-40%)' };
  } else if (zonaNum >= 41 && zonaNum <= 60) {
    return { color: 'rgba(255, 255, 99, 0.8)', name: 'Zona Óptima (41-60%)' };
  } else if (zonaNum >= 61 && zonaNum <= 80) {
    return { color: 'rgba(144, 238, 144, 0.8)', name: 'Zona Ideal (61-80%)' };
  } else if (zonaNum >= 81 && zonaNum <= 100) {
    return { color: 'rgba(50, 205, 50, 0.8)', name: 'Zona Excelente (81-100%)' };
  } else {
    return { color: 'rgba(200, 200, 200, 0.8)', name: 'Sin Datos' };
  }
};

const getColorByValidation = (tipoValidacion) => {
  if (!tipoValidacion || tipoValidacion === '') {
    return { color: 'rgba(200, 200, 200, 0.8)', name: 'Sin Validación' };
  }
  
  const tipo = tipoValidacion.toString().toLowerCase();
  if (tipo.includes('carnet') || tipo.includes('cedula')) {
    return { color: 'rgba(144, 238, 144, 0.8)', name: 'Validación por Carnet' };
  } else if (tipo.includes('facial') || tipo.includes('rostro')) {
    return { color: 'rgba(100, 149, 237, 0.8)', name: 'Validación Facial' };
  } else {
    return { color: 'rgba(200, 200, 200, 0.8)', name: 'Otro Tipo de Validación' };
  }
};

// Componente para controlar la vista del mapa
const MapController = ({ region, comuna, isFullscreen }) => {
  const map = useMap();
  
  useEffect(() => {
    if (comuna && COORDENADAS_COMUNAS[comuna.toUpperCase()]) {
      const coords = COORDENADAS_COMUNAS[comuna.toUpperCase()];
      map.setView(coords.center, 12);
    } else if (region && COORDENADAS_REGIONES[region.toUpperCase()]) {
      const coords = COORDENADAS_REGIONES[region.toUpperCase()];
      map.setView(coords.center, coords.zoom);
    }
  }, [map, region, comuna]);
  
  // Efecto para redimensionar el mapa cuando cambie el modo pantalla completa
  useEffect(() => {
    const timer = setTimeout(() => {
      map.invalidateSize();
    }, 100);
    
    // Segundo timer para asegurar el redimensionamiento
    const timer2 = setTimeout(() => {
      map.invalidateSize();
    }, 300);
    
    return () => {
      clearTimeout(timer);
      clearTimeout(timer2);
    };
  }, [map, isFullscreen]);
  
  return null;
};

// Componente para el botón GPS que debe estar dentro del MapContainer
const GPSButton = ({ isFullscreen }) => {
  const map = useMap();
  const [isLocating, setIsLocating] = useState(false);
  
  const handleGPSClick = () => {
    if (!map) {
      alert('El mapa no está disponible.');
      return;
    }
    
    if (!navigator.geolocation) {
      alert('La geolocalización no está soportada por este navegador.');
      return;
    }

    setIsLocating(true);
    let marker = null;
    
    const cleanup = () => {
      setIsLocating(false);
    };
    
    const showLocation = (latitude, longitude, accuracy) => {
      console.log(`📍 Ubicación obtenida: ${latitude}, ${longitude} (±${accuracy}m)`);
      
      // Limpiar marcador anterior
      if (marker && map.hasLayer(marker)) {
        map.removeLayer(marker);
      }
      
      // Centrar mapa con zoom fijo
      map.setView([latitude, longitude], 17);
      
      // Crear solo el marcador (sin círculo)
      marker = L.marker([latitude, longitude])
        .addTo(map)
        .bindPopup(`
          <div class="text-center">
            <strong>📍 Tu ubicación actual</strong><br>
            <span style="color: #28a745;">Precisión: ±${Math.round(accuracy)} metros</span><br>
            <small>Lat: ${latitude.toFixed(6)}, Lng: ${longitude.toFixed(6)}</small>
          </div>
        `)
        .openPopup();
      
      cleanup();
      console.log(`✅ Ubicación mostrada correctamente`);
    };
    
    const handleSuccess = (position) => {
      const { latitude, longitude, accuracy } = position.coords;
      console.log(`📍 GPS obtenido: ${latitude}, ${longitude}, precisión: ${accuracy}m`);
      showLocation(latitude, longitude, accuracy || 1000);
    };
    
    const handleError = (error) => {
      cleanup();
      console.error('❌ Error GPS:', error);
      
      let message = '❌ No se pudo obtener tu ubicación.\n\n';
      
      if (error.code === 1) {
        message += '🔒 Permisos denegados.\n';
        message += '• Ve a configuración del navegador\n';
        message += '• Permite ubicación para esta página\n';
        message += '• Recarga la página';
      } else if (error.code === 2) {
        message += '📡 Señal no disponible.\n';
        message += '• Verifica tu conexión a internet\n';
        message += '• Activa el GPS en tu dispositivo\n';
        message += '• Intenta desde exterior si estás en interior';
      } else if (error.code === 3) {
        message += '⏱️ Tiempo de espera agotado.\n';
        message += '• Tu conexión puede ser lenta\n';
        message += '• Intenta nuevamente\n';
        message += '• Verifica que el GPS esté activado';
      } else {
        message += '🔧 Error técnico del sistema GPS.';
      }
      
      alert(message);
    };
    
    console.log('🚀 Iniciando GPS simple...');
    
    // Configuración optimizada para mejor compatibilidad
    const options = {
      enableHighAccuracy: true,
      timeout: 20000, // 20 segundos
      maximumAge: 30000 // 30 segundos de cache
    };
    
    console.log('🔍 Solicitando ubicación GPS...');
    navigator.geolocation.getCurrentPosition(
      handleSuccess,
      handleError,
      options
    );
  };
  
  return (
    <div className="absolute bottom-4 right-4 z-[1000] flex flex-col gap-2">
      {/* Botón GPS */}
      <button
        onClick={handleGPSClick}
        disabled={isLocating}
        className={`px-3 py-2 rounded-lg font-medium transition-all duration-300 flex items-center gap-2 shadow-lg border border-gray-300 ${
          isLocating
            ? 'bg-gray-400 cursor-not-allowed text-white'
            : 'bg-green-600 hover:bg-green-700 text-white'
        }`}
        title="Ubicación GPS de alta precisión"
        style={{ zIndex: 1000 }}
      >
        <Navigation size={14} className={isLocating ? 'animate-spin' : ''} />
        {isLocating ? 'Ubicando...' : 'GPS HD'}
      </button>
      
      {/* Botón de pantalla completa */}
      <button
        onClick={() => {
          // Necesitamos acceder a las funciones del componente padre
          window.toggleFullscreen && window.toggleFullscreen();
        }}
        className={`px-3 py-2 rounded-lg font-medium transition-all duration-300 flex items-center gap-2 shadow-lg border border-gray-300 ${
          isFullscreen
            ? 'bg-red-600 hover:bg-red-700 text-white'
            : 'bg-blue-600 hover:bg-blue-700 text-white'
        }`}
        style={{ zIndex: 1000 }}
      >
        <Maximize2 size={14} />
        {isFullscreen ? 'Salir' : 'Pantalla Completa'}
      </button>
    </div>
  );
};

// Componente para el formulario de edición de ubicación
const EditLocationForm = ({ location, onSave, onCancel }) => {
  const [availableRegions] = useState([
    'Región de Arica y Parinacota', 'Región de Tarapacá', 'Región de Antofagasta',
    'Región de Atacama', 'Región de Coquimbo', 'Región de Valparaíso',
    'Región Metropolitana de Santiago', 'Región del Libertador General Bernardo O\'Higgins',
    'Región del Maule', 'Región de Ñuble', 'Región del Biobío',
    'Región de La Araucanía', 'Región de Los Ríos', 'Región de Los Lagos',
    'Región Aysén del General Carlos Ibáñez del Campo', 'Región de Magallanes y de la Antártica Chilena'
  ]);

  const [formData, setFormData] = useState({
    comuna: location.comuna || '',
    region: location.region || '',
    zona_porcentaje: location.mapaInfo?.zona_porcentaje || location.zona || '',
    tipo_validacion: location.mapaInfo?.tipo_validacion || location.tipo_validacion || '',
    estado: location.mapaInfo?.estado || (location.estado ? 'Activo' : 'Inactivo'),
    clasificacion: '',
    num_clientes: location.mapaInfo?.num_clientes || '',
    servicios: {
      internet: false,
      telefono: false,
      tv: false,
      movil: false
    },
    latitud: location.mapaInfo?.latitud || location.latitud || '',
    longitud: location.mapaInfo?.longitud || location.longitud || '',
    radio_circunferencia: location.mapaInfo?.radio_circunferencia || 1000,
    observaciones: location.mapaInfo?.observaciones || ''
  });

  // Función para clasificación automática basada en porcentaje
  const getClasificacionAutomatica = (porcentaje) => {
    const num = parseInt(porcentaje);
    if (num >= 0 && num <= 20) return 'Crítica';
    if (num >= 21 && num <= 40) return 'Limitada';
    if (num >= 41 && num <= 60) return 'Óptima';
    if (num >= 61 && num <= 80) return 'Ideal';
    if (num >= 81 && num <= 100) return 'Excelente';
    return 'Sin clasificar';
  };

  // Actualizar clasificación cuando cambia el porcentaje
  useEffect(() => {
    if (formData.zona_porcentaje) {
      const nuevaClasificacion = getClasificacionAutomatica(formData.zona_porcentaje);
      setFormData(prev => ({
        ...prev,
        clasificacion: nuevaClasificacion
      }));
    }
  }, [formData.zona_porcentaje]);

  // Inicializar servicios desde tipos_servicios existente
  useEffect(() => {
    if (location.mapaInfo?.tipos_servicios) {
      const serviciosTexto = location.mapaInfo.tipos_servicios.toLowerCase();
      setFormData(prev => ({
        ...prev,
        servicios: {
          internet: serviciosTexto.includes('internet'),
          telefono: serviciosTexto.includes('telefono') || serviciosTexto.includes('telefonía'),
          tv: serviciosTexto.includes('tv') || serviciosTexto.includes('televisión'),
          movil: serviciosTexto.includes('movil') || serviciosTexto.includes('móvil')
        }
      }));
    }
  }, [location]);

  const handleSubmit = (e) => {
    e.preventDefault();
    
    // Convertir servicios seleccionados a texto
    const serviciosSeleccionados = Object.entries(formData.servicios)
      .filter(([_, selected]) => selected)
      .map(([servicio, _]) => {
        const nombres = {
          internet: 'Internet',
          telefono: 'Telefonía',
          tv: 'TV',
          movil: 'Móvil'
        };
        return nombres[servicio];
      })
      .join(', ');

    const dataToSave = {
      ...formData,
      tipos_servicios: serviciosSeleccionados,
      clasificacion: formData.clasificacion
    };
    
    delete dataToSave.servicios; // Remover el objeto servicios ya que se convirtió a texto
    onSave(dataToSave);
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleServiceChange = (servicio) => {
    setFormData(prev => ({
      ...prev,
      servicios: {
        ...prev.servicios,
        [servicio]: !prev.servicios[servicio]
      }
    }));
  };

  const isNewPoint = location.isNewPoint;
  const title = isNewPoint ? `Agregar Punto de Interés - ${location.comuna}` : `Editar Información - ${location.comuna}`;

  return (
    <div className="max-h-[80vh] overflow-y-auto">
      <h3 className="text-lg font-bold mb-4 text-black">{title}</h3>
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Región y Comuna */}
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Región</label>
            {isNewPoint ? (
              <select
                name="region"
                value={formData.region}
                onChange={handleChange}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900"
                required
              >
                <option value="">Seleccionar región...</option>
                {availableRegions.map(region => (
                  <option key={region} value={region}>{region}</option>
                ))}
              </select>
            ) : (
              <input
                type="text"
                value={formData.region}
                className="w-full px-3 py-2 border border-gray-300 rounded-md bg-gray-100 text-gray-900"
                readOnly
              />
            )}
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Comuna</label>
            <input
              type="text"
              value={formData.comuna}
              className="w-full px-3 py-2 border border-gray-300 rounded-md bg-gray-100 text-gray-900"
              readOnly
            />
          </div>
        </div>
        
        {/* Zona y Validación */}
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Zona % (0-100)</label>
            <input
              type="number"
              name="zona_porcentaje"
              value={formData.zona_porcentaje}
              onChange={handleChange}
              min="0"
              max="100"
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900"
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Tipo Validación</label>
            <select
              name="tipo_validacion"
              value={formData.tipo_validacion}
              onChange={handleChange}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900"
              required
            >
              <option value="">Seleccionar...</option>
              <option value="carnet">Carnet</option>
              <option value="facial">Facial</option>
            </select>
          </div>
        </div>
        
        {/* Estado y Clasificación */}
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Estado</label>
            <select
              name="estado"
              value={formData.estado}
              onChange={handleChange}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900"
            >
              <option value="Activo">Activo</option>
              <option value="Inactivo">Inactivo</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Clasificación (Automática)</label>
            <input
              type="text"
              value={formData.clasificacion}
              className="w-full px-3 py-2 border border-gray-300 rounded-md bg-gray-100 text-gray-900"
              readOnly
            />
          </div>
        </div>
        
        {/* Número de Clientes y Radio de Circunferencia */}
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Cantidad de Clientes en la Zona</label>
            <input
              type="number"
              name="num_clientes"
              value={formData.num_clientes}
              onChange={handleChange}
              min="0"
              placeholder="Número de clientes"
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Radio Circunferencia (metros)</label>
            <input
              type="number"
              name="radio_circunferencia"
              value={formData.radio_circunferencia}
              onChange={handleChange}
              min="100"
              max="10000"
              placeholder="Radio en metros"
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900"
            />
          </div>
        </div>
        
        {/* Coordenadas */}
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Latitud</label>
            <input
              type="number"
              name="latitud"
              value={formData.latitud}
              onChange={handleChange}
              step="0.000001"
              placeholder="Latitud"
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900"
              readOnly={!isNewPoint}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Longitud</label>
            <input
              type="number"
              name="longitud"
              value={formData.longitud}
              onChange={handleChange}
              step="0.000001"
              placeholder="Longitud"
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900"
              readOnly={!isNewPoint}
            />
          </div>
        </div>
        
        {/* Tipos de Servicios con Checkboxes */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">Tipos de Servicios</label>
          <div className="grid grid-cols-2 gap-3">
            <label className="flex items-center space-x-2 cursor-pointer">
              <input
                type="checkbox"
                checked={formData.servicios.internet}
                onChange={() => handleServiceChange('internet')}
                className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
              />
              <span className="text-sm text-gray-700">Internet</span>
            </label>
            <label className="flex items-center space-x-2 cursor-pointer">
              <input
                type="checkbox"
                checked={formData.servicios.telefono}
                onChange={() => handleServiceChange('telefono')}
                className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
              />
              <span className="text-sm text-gray-700">Telefonía</span>
            </label>
            <label className="flex items-center space-x-2 cursor-pointer">
              <input
                type="checkbox"
                checked={formData.servicios.tv}
                onChange={() => handleServiceChange('tv')}
                className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
              />
              <span className="text-sm text-gray-700">TV</span>
            </label>
            <label className="flex items-center space-x-2 cursor-pointer">
              <input
                type="checkbox"
                checked={formData.servicios.movil}
                onChange={() => handleServiceChange('movil')}
                className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
              />
              <span className="text-sm text-gray-700">Móvil</span>
            </label>
          </div>
        </div>
        
        {/* Observaciones */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Observaciones</label>
          <textarea
            name="observaciones"
            value={formData.observaciones}
            onChange={handleChange}
            rows="3"
            placeholder="Observaciones adicionales..."
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900"
          />
        </div>
        
        {/* Botones */}
        <div className="flex gap-3 pt-4">
          <button
            type="submit"
            className="flex-1 bg-blue-500 text-white py-2 px-4 rounded-md hover:bg-blue-600 transition-colors"
          >
            {isNewPoint ? 'Agregar Punto' : 'Guardar Cambios'}
          </button>
          <button
            type="button"
            onClick={onCancel}
            className="flex-1 bg-gray-500 text-white py-2 px-4 rounded-md hover:bg-gray-600 transition-colors"
          >
            Cancelar
          </button>
        </div>
      </form>
    </div>
  );
};

const EjemploMapaInteligente = () => {
  console.log('=== COMPONENTE EJEMPLO MAPA INTELIGENTE INICIADO ===');
  
  const [showDebug, setShowDebug] = useState(false);
  const [showDiagnostico, setShowDiagnostico] = useState(false);
  const [regionesComunas, setRegionesComunas] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedRegion, setSelectedRegion] = useState('');
  const [selectedComuna, setSelectedComuna] = useState('');
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [selectedLayer, setSelectedLayer] = useState('zones');
  const [mapType, setMapType] = useState('street');
  const [showOnlySelected, setShowOnlySelected] = useState(false);
  const [mapKey, setMapKey] = useState(0); // Key para forzar re-render del mapa
  const [showFilters, setShowFilters] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [editingLocation, setEditingLocation] = useState(null);
  const [mapaInfoData, setMapaInfoData] = useState([]);
  
  // Estados para filtros de puntos de interés
  const [filtroServicio, setFiltroServicio] = useState('');
  const [filtroTipoPunto, setFiltroTipoPunto] = useState('');
  const [filtroEstado, setFiltroEstado] = useState('');
  
  // Función para alternar pantalla completa
  const toggleFullscreen = () => {
    const newFullscreenState = !isFullscreen;
    setIsFullscreen(newFullscreenState);
    
    // Bloquear/desbloquear scroll del body
    if (newFullscreenState) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'auto';
    }
    
    setTimeout(() => setMapKey(prev => prev + 1), 150);
  };
  
  // Hacer las funciones disponibles globalmente
  useEffect(() => {
    window.toggleFullscreen = toggleFullscreen;
    window.handleLocationAction = (id, comuna, region, hasData) => {
      const item = regionesComunas.find(r => r.id == id);
      const mapaInfo = mapaInfoData.find(info => 
        info.comuna.toLowerCase() === comuna.toLowerCase() && 
        info.region.toLowerCase() === region.toLowerCase()
      );
      handleEditLocation({...item, mapaInfo, hasData});
    };
    return () => {
      delete window.toggleFullscreen;
      delete window.handleLocationAction;
      // Restaurar scroll al desmontar el componente
      document.body.style.overflow = 'auto';
    };
  }, [isFullscreen, regionesComunas, mapaInfoData]);
  
  // Limpiar el estilo del body al desmontar el componente
  useEffect(() => {
    return () => {
      document.body.style.overflow = 'auto';
    };
  }, []);
  const [stats, setStats] = useState({
    totalComunas: 0,
    zonasRojas: 0,
    zonasAmarillas: 0,
    zonasVerdes: 0,
    sinDatos: 0,
    validacionCarnet: 0,
    validacionFacial: 0,
    sinValidacion: 0
  });

  // Configuración de tipos de mapa
  const mapTypes = {
    street: {
      name: '🗺️ Calles',
      url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
      attribution: '© OpenStreetMap contributors'
    },
    satellite: {
      name: '🛰️ Satélite',
      url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
      attribution: '© Esri, Maxar, GeoEye, Earthstar Geographics'
    },
    terrain: {
      name: '🏔️ Terreno',
      url: 'https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png',
      attribution: '© OpenTopoMap contributors'
    },
    dark: {
      name: '🌙 Oscuro',
      url: 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png',
      attribution: '© CARTO'
    },
    watercolor: {
      name: '🎨 Acuarela',
      url: 'https://stamen-tiles-{s}.a.ssl.fastly.net/watercolor/{z}/{x}/{y}.jpg',
      attribution: '© Stamen Design, © OpenStreetMap contributors'
    },
    topo: {
      name: '🗻 Topográfico',
      url: 'https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png',
      attribution: '© OpenTopoMap contributors'
    },
    light: {
      name: '☀️ Claro',
      url: 'https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png',
      attribution: '© CARTO'
    },
    voyager: {
      name: '🧭 Voyager',
      url: 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png',
      attribution: '© CARTO'
    }
  };

  // Importaciones dinámicas para los componentes del mapa
  const [DebugMapaInteligente, setDebugMapaInteligente] = useState(null);
  const [DiagnosticoMapa, setDiagnosticoMapa] = useState(null);

  useEffect(() => {
    const loadComponents = async () => {
      try {
        const [debugModule, diagnosticoModule] = await Promise.all([
          import('./DebugMapaInteligente'),
          import('./DiagnosticoMapa')
        ]);
        
        setDebugMapaInteligente(() => debugModule.default);
        setDiagnosticoMapa(() => diagnosticoModule.default);
      } catch (error) {
        console.error('Error loading map components:', error);
      }
    };

    loadComponents();
  }, []);

  // Obtener regiones únicas
  const regiones = useMemo(() => {
    return [...new Set(regionesComunas.map(item => item.region))].sort();
  }, [regionesComunas]);
  console.log('Regiones calculadas:', regiones);

  // Filtrar datos según selección
  const filteredData = useMemo(() => {
    let data = regionesComunas.filter(item => item.estado === true || item.estado === 1);
    
    if (showOnlySelected && (selectedRegion || selectedComuna)) {
      data = data.filter(item => {
        const matchRegion = !selectedRegion || item.region === selectedRegion;
        const matchComuna = !selectedComuna || item.comuna === selectedComuna;
        return matchRegion && matchComuna;
      });
    }
    
    // Aplicar filtros de puntos de interés
    if (filtroServicio || filtroTipoPunto || filtroEstado) {
      data = data.filter(item => {
        const mapaInfo = mapaInfoData.find(info => 
          info.comuna.toLowerCase() === item.comuna.toLowerCase() && 
          info.region.toLowerCase() === item.region.toLowerCase()
        );
        
        // Filtro por servicio
        const servicioMatch = !filtroServicio || 
          (mapaInfo?.tipos_servicios && mapaInfo.tipos_servicios.toLowerCase().includes(filtroServicio.toLowerCase()));
        
        // Filtro por tipo de punto
        const tipoPuntoMatch = !filtroTipoPunto || 
          (mapaInfo?.tipos_servicios && mapaInfo.tipos_servicios.toLowerCase().includes(filtroTipoPunto.toLowerCase()));
        
        // Filtro por estado
        const estadoMatch = !filtroEstado || 
          (mapaInfo?.estado && mapaInfo.estado.toLowerCase().includes(filtroEstado.toLowerCase()));
        
        return servicioMatch && tipoPuntoMatch && estadoMatch;
      });
    }
    
    return data;
  }, [regionesComunas, showOnlySelected, selectedRegion, selectedComuna, filtroServicio, filtroTipoPunto, filtroEstado, mapaInfoData]);

  // Elementos del mapa
  const mapElements = useMemo(() => {
    return filteredData.map((item, index) => {
      const comunaKey = item.comuna.toUpperCase();
      const coordenadas = COORDENADAS_COMUNAS[comunaKey];
      
      if (!coordenadas) {
        console.log(`Coordenadas no encontradas para: ${item.comuna}`);
        return null;
      }
      
      // Buscar información adicional en mapaInfoData
      const mapaInfo = mapaInfoData.find(info => 
        info.comuna.toLowerCase() === item.comuna.toLowerCase() && 
        info.region.toLowerCase() === item.region.toLowerCase()
      );
      
      const colorInfo = selectedLayer === 'zones' 
        ? getColorByZone(mapaInfo?.zona_porcentaje || item.zona)
        : getColorByValidation(mapaInfo?.tipo_validacion || item.tipo_validacion);
      
      // Usar radio personalizado si está disponible, sino usar 1000 por defecto
      const radius = mapaInfo?.radio_circunferencia || 1000;
      
      return (
        <Circle
          key={`circle-${item.id}-${item.comuna}-${item.region}`}
          center={coordenadas.center}
          radius={radius}
          pathOptions={{
            color: colorInfo.color,
            fillColor: colorInfo.color,
            fillOpacity: selectedLayer === 'zones' ? 0.15 : 0.12,
            weight: 2
          }}
          eventHandlers={{
            click: () => {
              // Mostrar popup con información al hacer click
              const hasData = mapaInfo && (mapaInfo.zona_porcentaje || mapaInfo.tipo_validacion || mapaInfo.num_clientes);
              const popupContent = `
                <div class="text-black p-3 min-w-[280px]">
                  <h3 class="font-bold text-lg mb-3">${item.comuna}</h3>
                  <div class="space-y-1 mb-3">
                    <p><strong>Región:</strong> ${item.region}</p>
                    <p><strong>Zona:</strong> ${mapaInfo?.zona_porcentaje || item.zona || 'Sin datos'}%</p>
                    <p><strong>Tipo Validación:</strong> ${mapaInfo?.tipo_validacion || item.tipo_validacion || 'Sin datos'}</p>
                    <p><strong>Estado:</strong> ${mapaInfo?.estado || (item.estado ? 'Activo' : 'Inactivo')}</p>
                    <p><strong>Clasificación:</strong> ${mapaInfo?.clasificacion || colorInfo.name}</p>
                    <p><strong>N° Clientes:</strong> ${mapaInfo?.num_clientes || 'Sin datos'}</p>
                    <p><strong>Tipos de Servicios:</strong> ${mapaInfo?.tipos_servicios || 'Sin datos'}</p>
                    <p><strong>Radio Circunferencia:</strong> ${radius}m</p>
                    ${mapaInfo?.observaciones ? `<p><strong>Observaciones:</strong> ${mapaInfo.observaciones}</p>` : ''}
                  </div>
                  <div class="flex gap-2">
                    ${hasData ? `<button
                      onclick="window.handleLocationAction('${item.id}', '${item.comuna}', '${item.region}', ${hasData})"
                      class="px-3 py-1 bg-blue-500 hover:bg-blue-600 text-white text-sm rounded transition-colors"
                    >
                      Editar
                    </button>` : ''}
                    <button
                      onclick="if(window.currentMap && window.currentMap.closePopup) window.currentMap.closePopup();"
                      class="px-3 py-1 bg-red-500 hover:bg-red-600 text-white text-sm rounded transition-colors"
                    >
                      Cerrar
                    </button>
                  </div>
                </div>
              `;
              
              // Crear popup temporal
              if (window.currentMap) {
                const popup = L.popup()
                  .setLatLng(coordenadas.center)
                  .setContent(popupContent)
                  .openOn(window.currentMap);
              }
            }
          }}
        />
      );
    }).filter(Boolean);
  }, [filteredData, selectedLayer, mapaInfoData]);

  // Cargar datos al montar el componente
  useEffect(() => {
    console.log('useEffect ejecutándose...');
    const fetchData = async () => {
      try {
        console.log('Iniciando carga de datos desde API...');
        setLoading(true);
        
        // Llamar a la API real
        const response = await axios.get('/api/admin_clientes/regiones-comunas');
        const data = response.data;
        
        console.log('Datos cargados desde API:', data);
        setRegionesComunas(data);
        console.log('Estado regionesComunas actualizado con datos de API');
        
        // Calcular estadísticas
        const newStats = {
          totalComunas: 0, // Se calculará después
          zonasRojas: 0,
          zonasAmarillas: 0,
          zonasVerdes: 0,
          sinDatos: 0,
          validacionCarnet: 0,
          validacionFacial: 0,
          sinValidacion: 0
        };
        
        let zonasConDatos = 0;
        
        data.forEach((item, index) => {
          console.log(`Procesando item ${index}:`, {
            id: item.id,
            zona: item.zona,
            tipo_validacion: item.tipo_validacion,
            estado: item.estado
          });
          
          // Solo procesar registros activos (estado = 1)
          if (item.estado === 1 || item.estado === '1' || item.estado === 'activo') {
            console.log(`Item ${index} es activo, procesando...`);
            
            // Estadísticas de zonas - manejar valores null
            if (item.zona === null || item.zona === undefined || item.zona === '') {
              console.log(`Item ${index}: Sin datos de zona`);
              newStats.sinDatos++;
            } else {
              // Limpiar el símbolo % antes de parsear
              const zonaLimpia = item.zona.toString().replace('%', '').trim();
              const zona = parseFloat(zonaLimpia);
              console.log(`Item ${index}: Zona original='${item.zona}', limpia='${zonaLimpia}', parseada=${zona}`);
              
              if (isNaN(zona)) {
                console.log(`Item ${index}: Zona no es número válido`);
                newStats.sinDatos++;
              } else {
                zonasConDatos++;
                if (zona >= 0 && zona <= 20) {
                  console.log(`Item ${index}: Zona crítica (${zona})`);
                  newStats.zonasRojas++;
                } else if (zona >= 21 && zona <= 50) {
                  console.log(`Item ${index}: Zona limitada (${zona})`);
                  newStats.zonasAmarillas++;
                } else if (zona >= 51 && zona <= 100) {
                  console.log(`Item ${index}: Zona óptima (${zona})`);
                  newStats.zonasVerdes++;
                } else {
                  console.log(`Item ${index}: Zona fuera de rango (${zona})`);
                  newStats.sinDatos++;
                }
              }
            }
            
            // Estadísticas de validación - manejar valores null
            if (item.tipo_validacion === null || item.tipo_validacion === undefined || item.tipo_validacion === '') {
              console.log(`Item ${index}: Sin validación`);
              newStats.sinValidacion++;
            } else {
              const tipo = item.tipo_validacion.toLowerCase();
              console.log(`Item ${index}: Tipo validación='${item.tipo_validacion}', lowercase='${tipo}'`);
              if (tipo.includes('carnet') || tipo.includes('cedula') || tipo.includes('documento')) {
                console.log(`Item ${index}: Validación por carnet`);
                newStats.validacionCarnet++;
              } else if (tipo.includes('facial') || tipo.includes('biometric') || tipo.includes('rostro')) {
                console.log(`Item ${index}: Validación facial`);
                newStats.validacionFacial++;
              } else {
                console.log(`Item ${index}: Otro tipo de validación`);
                newStats.sinValidacion++;
              }
            }
          } else {
            console.log(`Item ${index}: No es activo (estado=${item.estado})`);
          }
        });
        
        // Contar solo registros activos para el total
        const registrosActivos = data.filter(item => item.estado === 1 || item.estado === '1' || item.estado === 'activo');
        newStats.totalComunas = registrosActivos.length;
        
        console.log('Estadísticas calculadas:', {
          ...newStats,
          totalRegistros: data.length,
          zonasConDatos: zonasConDatos,
          totalCalculado: newStats.zonasRojas + newStats.zonasAmarillas + newStats.zonasVerdes + newStats.sinDatos
        });
        setStats(newStats);
        console.log('Datos cargados exitosamente, estableciendo loading = false');
      } catch (error) {
        console.error('Error al cargar datos:', error);
        console.error('Detalles del error:', error.message, error.stack);
      } finally {
        console.log('Finalizando carga, estableciendo loading = false');
        setLoading(false);
      }
    };

    fetchData();
  }, []);

  // Obtener comunas filtradas por región
  const comunasFiltradas = selectedRegion 
    ? [...new Set(regionesComunas
        .filter(item => item.region === selectedRegion)
        .map(item => item.comuna))].sort()
    : [];
  console.log('Comunas filtradas para región', selectedRegion, ':', comunasFiltradas);

  const handleRegionChange = (region) => {
    setSelectedRegion(region);
    setSelectedComuna(''); // Reset comuna when region changes
  };

  // Función para manejar la edición de ubicaciones
  const handleEditLocation = (item) => {
    setEditingLocation({...item, isNewPoint: item.hasData === false});
    setShowEditModal(true);
  };

  // Función global para manejar acciones de ubicación desde popups
  useEffect(() => {
    window.handleLocationAction = (id, comuna, region, hasData) => {
      const item = {
        id: id,
        comuna: comuna,
        region: region,
        hasData: hasData
      };
      handleEditLocation(item);
    };
    
    // Función global para manejar acciones desde clicks en el mapa
    window.handleMapLocationAction = (comuna, region, lat, lng, id) => {
      const item = {
        id: id !== 'null' ? id : null,
        comuna: comuna,
        region: region,
        latitud: lat,
        longitud: lng,
        hasData: id !== 'null',
        isNewPoint: id === 'null'
      };
      handleEditLocation(item);
    };
    
    return () => {
      delete window.handleLocationAction;
      delete window.handleMapLocationAction;
    };
  }, []);

  // Función para cargar datos de mapa_info
  const fetchMapaInfo = async () => {
    try {
      const response = await axios.get('/api/admin/mapa_info');
      setMapaInfoData(response.data);
    } catch (error) {
      console.error('Error al cargar datos de mapa_info:', error);
    }
  };

  // Función para guardar cambios en mapa_info
  const saveLocationInfo = async (locationData) => {
    try {
      const response = await axios.post('/api/admin/mapa_info', locationData);
      if (response.status === 201) {
        await fetchMapaInfo(); // Recargar datos
        setShowEditModal(false);
        setEditingLocation(null);
        alert('Información guardada exitosamente');
      }
    } catch (error) {
      console.error('Error al guardar información:', error);
      alert('Error al guardar la información');
    }
  };

  // Cargar datos de mapa_info al montar el componente
  useEffect(() => {
    fetchMapaInfo();
  }, []);

  console.log('Estado actual - loading:', loading, 'regionesComunas.length:', regionesComunas.length);
  
  if (loading) {
    console.log('Mostrando pantalla de carga...');
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Cargando datos del mapa inteligente...</p>
          <div className="mt-4 text-sm text-gray-500">
            <div>Estado: {loading ? 'Cargando' : 'Completado'}</div>
            <div>Datos cargados: {regionesComunas.length}</div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <div className="max-w-7xl mx-auto">
        {/* Controles del Mapa Integrado */}
        <div className="bg-white rounded-lg shadow-lg p-6 mb-6">
          {/* Estadísticas */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-6">
            {/* Total Comunas */}
            <div className="bg-white rounded-lg shadow-lg p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-black">Total Comunas</p>
                  <p className="text-3xl font-bold text-black">{stats.totalComunas}</p>
                </div>
                <BarChart3 className="text-blue-600" size={32} />
              </div>
            </div>

            {/* Zonas Críticas */}
            <div className="bg-white rounded-lg shadow-lg p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-black">Zonas Críticas</p>
                  <p className="text-3xl font-bold text-red-600">{stats.zonasRojas}</p>
                  <p className="text-xs text-black">0-20% cobertura</p>
                </div>
                <div className="w-8 h-8 bg-red-500 rounded-full"></div>
              </div>
            </div>

            {/* Zonas Limitadas */}
            <div className="bg-white rounded-lg shadow-lg p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-black">Zonas Limitadas</p>
                  <p className="text-3xl font-bold text-yellow-600">{stats.zonasAmarillas}</p>
                  <p className="text-xs text-black">21-50% cobertura</p>
                </div>
                <div className="w-8 h-8 bg-yellow-500 rounded-full"></div>
              </div>
            </div>

            {/* Zonas Óptimas */}
            <div className="bg-white rounded-lg shadow-lg p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-black">Zonas Óptimas</p>
                  <p className="text-3xl font-bold text-green-600">{stats.zonasVerdes}</p>
                  <p className="text-xs text-black">51-100% cobertura</p>
                </div>
                <div className="w-8 h-8 bg-green-500 rounded-full"></div>
              </div>
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
            <h3 className="text-xl font-bold text-black flex items-center gap-2">
              <Map size={24} className="text-blue-600" />
              Mapa Inteligente Integrado
            </h3>
            
            <div className="flex gap-2">
                <button
                  onClick={() => window.open('/dashboard/coordenadas', '_blank')}
                  className="bg-blue-600 hover:bg-blue-700 text-white font-bold py-2 px-4 rounded-lg shadow transition duration-300 flex items-center gap-2"
                >
                  <Edit3 size={16} />
                  Administrar Coordenadas
                </button>
                <button
                  onClick={() => window.open('/dashboard/mapa_info', '_blank')}
                  className="bg-green-600 hover:bg-green-700 text-white font-bold py-2 px-4 rounded-lg shadow transition duration-300 flex items-center gap-2"
                >
                  <Map size={16} />
                  Administrar Puntos
                </button>
                <button
                  onClick={() => setShowDiagnostico(true)}
                  className="bg-purple-600 hover:bg-purple-700 text-white font-bold py-2 px-4 rounded-lg shadow transition duration-300 flex items-center gap-2"
                >
                  <Settings size={16} />
                  Diagnóstico
                </button>
              </div>
          </div>

          {/* Controles del mapa sin header azul */}
          <div className="mb-4">
            <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
              <div className="flex items-center gap-3">
                <h3 className="text-xl font-bold text-black">Mapa Inteligente</h3>
              </div>
              
              <div className="flex flex-wrap items-center gap-3">
                {/* Selector de Capa */}
                <div className="flex items-center gap-2">
                  <label className="text-black text-sm font-medium">Tipo de vista:</label>
                  <select
                    value={selectedLayer}
                    onChange={(e) => setSelectedLayer(e.target.value)}
                    className="px-3 py-2 border border-gray-300 rounded-lg text-black focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white shadow-sm text-sm"
                  >
                    <option value="zones">Zonas por Porcentaje</option>
                    <option value="validations">Tipos de Validación</option>
                  </select>
                </div>
                
                {/* Selector de Tipo de Mapa */}
                <div className="flex items-center gap-2">
                  <label className="text-black text-sm font-medium">Mapa:</label>
                  <select
                    value={mapType}
                    onChange={(e) => setMapType(e.target.value)}
                    className="px-3 py-2 border border-gray-300 rounded-lg text-black focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white shadow-sm text-sm"
                  >
                    {Object.entries(mapTypes).map(([key, type]) => (
                      <option key={key} value={key}>{type.name}</option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
            
            {/* Filtros siempre visibles en vista normal */}
            {!isFullscreen && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end mb-4">
                <div>
                  <label className="block text-sm font-medium text-black mb-2">Región:</label>
                  <select
                    value={selectedRegion}
                    onChange={(e) => handleRegionChange(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-black focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white shadow-sm text-sm"
                  >
                    <option value="">Todas las regiones</option>
                    {regiones.map((region) => (
                      <option key={region} value={region}>{region}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-black mb-2">Comuna:</label>
                  <select
                    value={selectedComuna}
                    onChange={(e) => setSelectedComuna(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-black focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white shadow-sm text-sm"
                    disabled={!selectedRegion}
                  >
                    <option value="">Todas las comunas</option>
                    {comunasFiltradas.map((comuna) => (
                      <option key={comuna} value={comuna}>{comuna}</option>
                    ))}
                  </select>
                </div>
                <div className="flex justify-end">
                  <button
                    onClick={() => {
                      setSelectedRegion('');
                      setSelectedComuna('');
                    }}
                    className="bg-red-600 hover:bg-red-700 text-white font-bold py-2 px-4 rounded-lg transition duration-300 flex items-center gap-2 text-sm"
                  >
                    🗑️ Limpiar Filtros
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Mapa */}
          <div className={`${isFullscreen ? 'fixed inset-0 z-50 bg-white p-4' : 'relative'}`}>
            {isFullscreen && (
              <div className="flex justify-between items-center mb-4">
                <h2 className="text-2xl font-bold text-black">Mapa Inteligente - Pantalla Completa</h2>
                <div className="flex items-center gap-4 flex-wrap">
                  {/* Selector de tipo de vista */}
                  <div className="flex items-center gap-2">
                    <label className="text-sm font-medium text-black">Tipo de vista mapa:</label>
                    <select
                      value={selectedLayer}
                      onChange={(e) => setSelectedLayer(e.target.value)}
                      className="px-3 py-2 border border-gray-300 rounded-lg text-black focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                    >
                      <option value="zones">Zonas por Porcentaje</option>
                      <option value="validation">Tipos de Validación</option>
                    </select>
                  </div>
                  
                  {/* Selector de tipo de mapa */}
                  <div className="flex items-center gap-2">
                    <label className="text-sm font-medium text-black">Mapa:</label>
                    <select
                      value={mapType}
                      onChange={(e) => setMapType(e.target.value)}
                      className="px-3 py-2 border border-gray-300 rounded-lg text-black focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                    >
                      {Object.entries(mapTypes).map(([key, type]) => (
                        <option key={key} value={key}>{type.name}</option>
                      ))}
                    </select>
                  </div>
                  
                  {/* Filtros de región y comuna */}
                  <div className="flex items-center gap-2">
                    <label className="text-sm font-medium text-black">Región:</label>
                    <select
                      value={selectedRegion}
                      onChange={(e) => handleRegionChange(e.target.value)}
                      className="px-3 py-2 border border-gray-300 rounded-lg text-black focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                    >
                      <option value="">Todas las regiones</option>
                      {regiones.map((region) => (
                        <option key={region} value={region}>{region}</option>
                      ))}
                    </select>
                  </div>
                  
                  <div className="flex items-center gap-2">
                    <label className="text-sm font-medium text-black">Comuna:</label>
                    <select
                      value={selectedComuna}
                      onChange={(e) => setSelectedComuna(e.target.value)}
                      className="px-3 py-2 border border-gray-300 rounded-lg text-black focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                      disabled={!selectedRegion}
                    >
                      <option value="">Todas las comunas</option>
                      {comunasFiltradas.map((comuna) => (
                        <option key={comuna} value={comuna}>{comuna}</option>
                      ))}
                    </select>
                  </div>
                  
                  {/* Botón limpiar filtros */}
                  <button
                    onClick={() => {
                      setSelectedRegion('');
                      setSelectedComuna('');
                    }}
                    className="bg-red-600 hover:bg-red-700 text-white font-bold py-2 px-4 rounded-lg transition duration-300 flex items-center gap-2"
                  >
                    🗑️ Limpiar Filtros
                  </button>
                  
                  {/* Separador */}
                  <div className="w-full border-t border-gray-300 my-4"></div>
                  
                  {/* Filtros de Puntos de Interés */}
                  <div className="w-full">
                    <h4 className="text-sm font-bold text-black mb-3">Filtros de Puntos de Interés</h4>
                    <div className="flex flex-wrap items-center gap-3">
                      {/* Filtro por Servicio */}
                      <div className="flex items-center gap-2">
                        <label className="text-sm font-medium text-black">Servicio:</label>
                        <select
                          value={filtroServicio}
                          onChange={(e) => setFiltroServicio(e.target.value)}
                          className="px-3 py-2 border border-gray-300 rounded-lg text-black focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                        >
                          <option value="">Todos</option>
                          <option value="hogar">Hogar</option>
                          <option value="movil">Móvil</option>
                        </select>
                      </div>
                      
                      {/* Filtro por Tipo de Punto */}
                      <div className="flex items-center gap-2">
                        <label className="text-sm font-medium text-black">Tipo Punto:</label>
                        <select
                          value={filtroTipoPunto}
                          onChange={(e) => setFiltroTipoPunto(e.target.value)}
                          className="px-3 py-2 border border-gray-300 rounded-lg text-black focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                        >
                          <option value="">Todos</option>
                          <option value="tv">TV</option>
                          <option value="internet">Internet</option>
                          <option value="telefono">Teléfono</option>
                        </select>
                      </div>
                      
                      {/* Filtro por Estado */}
                      <div className="flex items-center gap-2">
                        <label className="text-sm font-medium text-black">Estado:</label>
                        <select
                          value={filtroEstado}
                          onChange={(e) => setFiltroEstado(e.target.value)}
                          className="px-3 py-2 border border-gray-300 rounded-lg text-black focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                        >
                          <option value="">Todos</option>
                          <option value="solicitud">Solicitud</option>
                          <option value="procesando">Procesando</option>
                          <option value="finalizado">Finalizado</option>
                          <option value="cancelado">Cancelado</option>
                        </select>
                      </div>
                      
                      {/* Botón limpiar filtros de puntos de interés */}
                      <button
                        onClick={() => {
                          setFiltroServicio('');
                          setFiltroTipoPunto('');
                          setFiltroEstado('');
                        }}
                        className="bg-orange-600 hover:bg-orange-700 text-white font-bold py-2 px-4 rounded-lg transition duration-300 flex items-center gap-2"
                      >
                        🗑️ Limpiar Filtros PI
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}
            

            
            <div className={`${isFullscreen ? 'h-[calc(100vh-140px)]' : 'h-96'} ${isFullscreen ? 'rounded-lg' : 'rounded-b-lg'} overflow-hidden shadow-lg border border-gray-200 relative`}>

              {typeof window !== 'undefined' && (
                <MapContainer
                  key={mapKey}
                  center={[-33.4489, -70.6693]}
                  zoom={6}
                  style={{ height: '100%', width: '100%' }}
                  className="z-10"
                  whenCreated={(mapInstance) => {
                    window.currentMap = mapInstance;
                    
                    // Agregar event listener para clicks en el mapa
                    mapInstance.on('click', async (e) => {
                      const { lat, lng } = e.latlng;
                      
                      try {
                        // Buscar información de ubicación basada en las coordenadas
                        const response = await fetch('/api/admin/mapa_info/buscar-ubicacion', {
                          method: 'POST',
                          headers: {
                            'Content-Type': 'application/json',
                          },
                          body: JSON.stringify({ latitud: lat, longitud: lng })
                        });
                        
                        if (response.ok) {
                          const locationData = await response.json();
                          
                          // Mostrar popup con información de la ubicación
                          const popupContent = `
                            <div class="text-black p-3 min-w-[280px]">
                              <h3 class="font-bold text-lg mb-3">${locationData.comuna}</h3>
                              <div class="space-y-1 mb-3">
                                <p><strong>Región:</strong> ${locationData.region}</p>
                                <p><strong>Zona:</strong> ${locationData.zona_porcentaje || 'Sin datos'}%</p>
                                <p><strong>Tipo Validación:</strong> ${locationData.tipo_validacion || 'Sin datos'}</p>
                                <p><strong>Estado:</strong> ${locationData.estado || 'Activo'}</p>
                                <p><strong>Clasificación:</strong> ${locationData.clasificacion || 'Sin Datos'}</p>
                                <p><strong>N° Clientes:</strong> ${locationData.num_clientes || 'Sin datos'}</p>
                                <p><strong>Tipos de Servicios:</strong> ${locationData.tipos_servicios || 'Sin datos'}</p>
                                <p><strong>Coordenadas:</strong> ${lat.toFixed(6)}, ${lng.toFixed(6)}</p>
                                ${locationData.observaciones ? `<p><strong>Observaciones:</strong> ${locationData.observaciones}</p>` : ''}
                              </div>
                              <div class="flex gap-2">
                                ${locationData.id ? `<button
                                  onclick="window.handleMapLocationAction('${locationData.comuna}', '${locationData.region}', ${lat}, ${lng}, ${locationData.id || 'null'})"
                                  class="px-3 py-1 bg-blue-500 hover:bg-blue-600 text-white text-sm rounded transition-colors"
                                >
                                  Editar Información
                                </button>` : ''}
                                <button
                                  onclick="if(window.currentMap && window.currentMap.closePopup) window.currentMap.closePopup();"
                                  class="px-3 py-1 bg-red-500 hover:bg-red-600 text-white text-sm rounded transition-colors"
                                >
                                  Cerrar
                                </button>
                              </div>
                            </div>
                          `;
                          
                          // Crear popup en la ubicación clickeada
                          const popup = L.popup()
                            .setLatLng([lat, lng])
                            .setContent(popupContent)
                            .openOn(mapInstance);
                        } else {
                          console.error('Error al buscar información de ubicación');
                        }
                      } catch (error) {
                        console.error('Error al buscar información de ubicación:', error);
                      }
                    });
                  }}
                >
                  <TileLayer
                    url={mapTypes[mapType].url}
                    attribution={mapTypes[mapType].attribution}
                  />
                  <MapController region={selectedRegion} comuna={selectedComuna} isFullscreen={isFullscreen} />
                  <GPSButton isFullscreen={isFullscreen} />
                  {mapElements}
                </MapContainer>
              )}
              
              {/* Leyenda dentro del mapa */}
              <div className="absolute bottom-4 left-4 bg-white bg-opacity-95 backdrop-blur-sm p-3 rounded-lg shadow-lg border border-gray-200 z-30">
                <h4 className="text-xs font-bold text-black mb-2">
                  {selectedLayer === 'zones' ? 'Zonas' : 'Validaciones'}
                </h4>
                <div className="space-y-1">
                  {selectedLayer === 'zones' ? (
                    <>
                      <div className="flex items-center gap-2">
                        <div className="w-3 h-3 rounded-full" style={{backgroundColor: 'rgba(255, 99, 99, 0.8)'}}></div>
                        <span className="text-xs text-black">Crítica (0-20%)</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="w-3 h-3 rounded-full" style={{backgroundColor: 'rgba(255, 165, 0, 0.8)'}}></div>
                        <span className="text-xs text-black">Limitada (21-40%)</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="w-3 h-3 rounded-full" style={{backgroundColor: 'rgba(255, 255, 99, 0.8)'}}></div>
                        <span className="text-xs text-black">Óptima (41-60%)</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="w-3 h-3 rounded-full" style={{backgroundColor: 'rgba(144, 238, 144, 0.8)'}}></div>
                        <span className="text-xs text-black">Ideal (61-80%)</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="w-3 h-3 rounded-full" style={{backgroundColor: 'rgba(50, 205, 50, 0.8)'}}></div>
                        <span className="text-xs text-black">Excelente (81-100%)</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="w-3 h-3 rounded-full" style={{backgroundColor: 'rgba(200, 200, 200, 0.8)'}}></div>
                        <span className="text-xs text-black">Sin datos</span>
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="flex items-center gap-2">
                        <div className="w-3 h-3 rounded-full" style={{backgroundColor: 'rgba(144, 238, 144, 0.8)'}}></div>
                        <span className="text-xs text-black">Carnet</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="w-3 h-3 rounded-full" style={{backgroundColor: 'rgba(100, 149, 237, 0.8)'}}></div>
                        <span className="text-xs text-black">Facial</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="w-3 h-3 rounded-full" style={{backgroundColor: 'rgba(200, 200, 200, 0.8)'}}></div>
                        <span className="text-xs text-black">Sin validación</span>
                      </div>
                    </>
                  )}
                </div>
              </div>
              

            </div>
          </div>


        </div>


      </div>


      
      {/* Componente de Debug */}
      {DebugMapaInteligente && (
        <DebugMapaInteligente
          isOpen={showDebug}
          onClose={() => setShowDebug(false)}
          selectedRegion={selectedRegion}
          selectedComuna={selectedComuna}
        />
      )}
      
      {/* Componente de Diagnóstico */}
      {DiagnosticoMapa && (
        <DiagnosticoMapa
          isOpen={showDiagnostico}
          onClose={() => setShowDiagnostico(false)}
        />
      )}
      
      {/* Modal de Edición de Ubicación */}
      {showEditModal && editingLocation && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg p-6 w-full max-w-2xl max-h-[90vh] overflow-hidden relative">
            <button
              onClick={() => {
                setShowEditModal(false);
                setEditingLocation(null);
              }}
              className="absolute top-4 right-4 text-gray-400 hover:text-gray-600 z-10"
            >
              <X size={24} />
            </button>
            <EditLocationForm
              location={editingLocation}
              onSave={saveLocationInfo}
              onCancel={() => {
                setShowEditModal(false);
                setEditingLocation(null);
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
};

export default EjemploMapaInteligente;