'use client';
import React, { useState, useEffect, useMemo } from 'react';
import axios from 'axios';
import { MapContainer, TileLayer, Circle, Popup, useMap, Marker, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import { Map, BarChart3, Settings, Bug, Maximize2, X, Navigation, Funnel, MapPin, Plus, Edit, Trash2 } from 'lucide-react';
import { COORDENADAS_COMUNAS, COORDENADAS_REGIONES } from './coordenadas';
import { formatRut, validateRut } from '../../../lib/rutUtils';

// Configurar iconos de Leaflet
if (typeof window !== 'undefined') {
  delete L.Icon.Default.prototype._getIconUrl;
  L.Icon.Default.mergeOptions({
    iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
    iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
    shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
  });
}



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
    return { color: 'rgba(147, 51, 234, 0.8)', name: 'Validación por Carnet' }; // Lila
  } else if (tipo.includes('facial') || tipo.includes('rostro')) {
    return { color: 'rgba(6, 182, 212, 0.8)', name: 'Validación Facial' }; // Celeste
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

// Componente para manejar clics en el mapa
const MapClickHandler = ({ isAddingPoint, onMapClick }) => {
  useMapEvents({
    click: (e) => {
      if (isAddingPoint) {
        const { lat, lng } = e.latlng;
        onMapClick(lat, lng);
      }
    },
  });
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
            <small>Lat: ${latitude ? latitude.toFixed(6) : 'N/A'}, Lng: ${longitude ? longitude.toFixed(6) : 'N/A'}</small>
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
          if (window.toggleFullscreen) {
            window.toggleFullscreen();
          }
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

  const [mapKey, setMapKey] = useState(0); // Key para forzar re-render del mapa
  const [showFilters, setShowFilters] = useState(false);
  
  // Estados para administración de comunas y puntos de interés
  const [showComunasAdmin, setShowComunasAdmin] = useState(false);
  const [showPuntosAdmin, setShowPuntosAdmin] = useState(false);
  const [puntosInteres, setPuntosInteres] = useState([]);
  const [isAddingPoint, setIsAddingPoint] = useState(false);
  const [newPointData, setNewPointData] = useState(null);
  const [showPointModal, setShowPointModal] = useState(false);
  const [comunasCoordenadasDB, setComunasCoordenadasDB] = useState([]);

  const [showEditComunaModal, setShowEditComunaModal] = useState(false);
  const [editingComuna, setEditingComuna] = useState(null);
  const [showEditPointModal, setShowEditPointModal] = useState(false);
  const [editingPoint, setEditingPoint] = useState(null);
  
  // Estados para filtros de visualización
  const [showPuntosInteres, setShowPuntosInteres] = useState(true);
  const [showZonas, setShowZonas] = useState(true);
  const [showTiposValidacion, setShowTiposValidacion] = useState(true);
  
  // Estados para RUT y cliente
  const [rutCliente, setRutCliente] = useState('');
  const [nombreCliente, setNombreCliente] = useState('');
  const [clienteEncontrado, setClienteEncontrado] = useState(false);
  
  // Función para alternar pantalla completa
  const toggleFullscreen = () => {
    setIsFullscreen(!isFullscreen);
    setMapKey(prev => prev + 1);
  };
  
  // Función para manejar cambio de RUT
  const handleRutChange = async (e) => {
    const value = e.target.value;
    const formattedRut = formatRut(value);
    setRutCliente(formattedRut);
    
    // Si el RUT es válido, buscar el cliente
    if (validateRut(formattedRut)) {
      try {
        const response = await axios.get(`/api/clientes/clientes/check-rut?rut=${formattedRut}`);
        if (response.data.exists) {
          setNombreCliente(response.data.cliente.nombre);
          setClienteEncontrado(true);
        } else {
          setNombreCliente('');
          setClienteEncontrado(false);
        }
      } catch (error) {
        console.error('Error buscando cliente:', error);
        setNombreCliente('');
        setClienteEncontrado(false);
      }
    } else {
      setNombreCliente('');
      setClienteEncontrado(false);
    }
  };
  
  // Función para limpiar datos del cliente al cerrar modal
  const clearClienteData = () => {
    setRutCliente('');
    setNombreCliente('');
    setClienteEncontrado(false);
  };
  
  // Función para cargar puntos de interés
  const loadPuntosInteres = async () => {
    try {
      const response = await axios.get('/api/admin/mapa-puntos-interes');
      setPuntosInteres(response.data);
    } catch (error) {
      console.error('Error cargando puntos de interés:', error);
    }
  };
  
  // Función para cargar comunas desde la base de datos
  const loadComunasCoordenadasDB = async () => {
    try {
      const response = await axios.get('/api/admin_clientes/regiones-comunas');
      setComunasCoordenadasDB(response.data);
    } catch (error) {
      console.error('Error cargando comunas coordenadas:', error);
    }
  };
  
  // Función para actualizar comuna
  const handleUpdateComuna = async (comunaData) => {
    try {
      await axios.put(`/api/admin_clientes/regiones-comunas/${comunaData.id}`, comunaData);
      loadComunasCoordenadasDB();
      setShowEditComunaModal(false);
      setEditingComuna(null);
    } catch (error) {
      console.error('Error actualizando comuna:', error);
      alert('Error al actualizar la comuna');
    }
  };
  
  // Función para eliminar comuna
  const handleDeleteComuna = async (comunaId) => {
    if (confirm('¿Estás seguro de que quieres eliminar esta comuna?')) {
      try {
        await axios.delete(`/api/admin_clientes/regiones-comunas/${comunaId}`);
        loadComunasCoordenadasDB();
      } catch (error) {
        console.error('Error eliminando comuna:', error);
        alert('Error al eliminar la comuna');
      }
    }
  };
  
  // Función para crear nueva comuna
  const handleCreateComuna = async (comunaData) => {
    try {
      await axios.post('/api/admin_clientes/regiones-comunas', comunaData);
      loadComunasCoordenadasDB();
      setShowEditComunaModal(false);
    } catch (error) {
      console.error('Error creando comuna:', error);
      alert('Error al crear la comuna');
    }
  };
  
  // Función para agregar punto de interés
  const handleAddPoint = async (pointData) => {
    try {
      // Agregar datos del cliente al punto
      const pointWithClient = {
        ...pointData,
        cliente: nombreCliente || pointData.cliente,
        rut_cliente: rutCliente
      };
      
      await axios.post('/api/admin/mapa-puntos-interes', pointWithClient);
      loadPuntosInteres();
      setShowPointModal(false);
      setNewPointData(null);
      setIsAddingPoint(false);
      clearClienteData();
    } catch (error) {
      console.error('Error agregando punto de interés:', error);
      alert('Error al agregar el punto de interés');
    }
  };
  
  // Función para eliminar punto de interés
  const handleDeletePoint = async (pointId) => {
    if (confirm('¿Estás seguro de que quieres eliminar este punto de interés?')) {
      try {
        await axios.delete(`/api/admin/mapa-puntos-interes/${pointId}`);
        loadPuntosInteres();
      } catch (error) {
        console.error('Error eliminando punto de interés:', error);
        alert('Error al eliminar el punto de interés');
      }
    }
  };

  // Función para editar punto de interés
  const handleEditPoint = (point) => {
    setEditingPoint(point);
    setShowEditPointModal(true);
  };

  // Función para actualizar punto de interés
  const handleUpdatePoint = async (pointData) => {
    try {
      await axios.put(`/api/admin/mapa-puntos-interes/${pointData.id}`, pointData);
      loadPuntosInteres();
      setShowEditPointModal(false);
      setEditingPoint(null);
      alert('Punto de interés actualizado exitosamente');
    } catch (error) {
      console.error('Error actualizando punto de interés:', error);
      alert('Error al actualizar el punto de interés');
    }
  };
  
  // Función para manejar clics en el mapa
  const handleMapClick = (lat, lng) => {
    try {
      if (isAddingPoint) {
        // Buscar la comuna más cercana usando distancia geográfica real (Haversine)
        let closestComuna = null;
        let minDistance = Infinity;
        
        if (comunasCoordenadasDB && comunasCoordenadasDB.length > 0) {
          comunasCoordenadasDB.forEach(item => {
            if (item && item.latitud !== null && item.longitud !== null && 
                typeof item.latitud === 'number' && typeof item.longitud === 'number') {
              // Calcular distancia usando fórmula de Haversine para mayor precisión
              const R = 6371; // Radio de la Tierra en km
              const dLat = (lat - item.latitud) * Math.PI / 180;
              const dLng = (lng - item.longitud) * Math.PI / 180;
              const a = Math.sin(dLat/2) * Math.sin(dLat/2) +
                       Math.cos(item.latitud * Math.PI / 180) * Math.cos(lat * Math.PI / 180) *
                       Math.sin(dLng/2) * Math.sin(dLng/2);
              const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
              const distance = R * c; // Distancia en km
              
              // También verificar si el punto está dentro del radio de la comuna
              const radiusKm = (item.radio || 1000) / 1000; // Convertir metros a km
              
              if (distance <= radiusKm && distance < minDistance) {
                minDistance = distance;
                closestComuna = item;
              }
            }
          });
          
          // Si no se encontró ninguna comuna dentro del radio, buscar la más cercana
          if (!closestComuna) {
            comunasCoordenadasDB.forEach(item => {
              if (item && item.latitud !== null && item.longitud !== null && 
                  typeof item.latitud === 'number' && typeof item.longitud === 'number') {
                const R = 6371;
                const dLat = (lat - item.latitud) * Math.PI / 180;
                const dLng = (lng - item.longitud) * Math.PI / 180;
                const a = Math.sin(dLat/2) * Math.sin(dLat/2) +
                         Math.cos(item.latitud * Math.PI / 180) * Math.cos(lat * Math.PI / 180) *
                         Math.sin(dLng/2) * Math.sin(dLng/2);
                const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
                const distance = R * c;
                
                if (distance < minDistance) {
                  minDistance = distance;
                  closestComuna = item;
                }
              }
            });
          }
        }
        
        setNewPointData({
          latitud: lat,
          longitud: lng,
          region: closestComuna?.region || '',
          comuna: closestComuna?.comuna || '',
          zona: closestComuna?.zona || 'Sin datos',
          tipo_validacion: closestComuna?.tipo_validacion || 'Sin datos',
          estado: 'Activo',
          clasificacion: 'Sin Datos',
          cliente: '',
          servicio: ''
        });
        setShowPointModal(true);
      }
    } catch (error) {
      console.error('Error en handleMapClick:', error);
    }
  };
  
  // Función para manejar clics en círculos de comunas
  const handleComunaClick = (comunaData) => {
    // Contar clientes en esta comuna
    const clientesEnComuna = puntosInteres.filter(
      punto => punto.comuna === comunaData.comuna && punto.region === comunaData.region
    ).length;
    
    setSelectedComunaData({
      ...comunaData,
      clientesCount: clientesEnComuna
    });
    // Ya no abrimos modal, la información se mostrará en el popup del mapa
  };
  
  // Hacer la función disponible globalmente para el componente GPS
  useEffect(() => {
    window.toggleFullscreen = toggleFullscreen;
    return () => {
      delete window.toggleFullscreen;
    };
  }, [isFullscreen]);
  const [stats, setStats] = useState({
    totalComunas: 0,
    zonasRojas: 0,
    zonasAmarillas: 0,
    zonasVerdes: 0,
    sinDatos: 0,
    validacionCarnet: 0,
    validacionFacial: 0,
    sinValidacion: 0,
    puntosCarnet: 0,
    puntosFacial: 0,
    puntosSinValidacion: 0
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
    
    return data;
  }, [regionesComunas, showOnlySelected, selectedRegion, selectedComuna]);

  // Elementos del mapa
  const mapElements = useMemo(() => {
    const elements = [];
    
    // Agregar elementos específicos para tipos de validación (z-index más alto)
    if (showTiposValidacion) {
      const validacionCircles = comunasCoordenadasDB.filter((comunaDB) => {
        // Validar que las coordenadas no sean null
        if (!comunaDB || comunaDB.latitud === null || comunaDB.longitud === null || 
            typeof comunaDB.latitud !== 'number' || typeof comunaDB.longitud !== 'number') {
          return false;
        }
        
        const comunaData = filteredData.find(item => 
          item.comuna.toLowerCase() === comunaDB.comuna.toLowerCase() && 
          item.region.toLowerCase() === comunaDB.region.toLowerCase()
        );
        const tipoValidacion = comunaData?.tipo_validacion || comunaDB.tipo_validacion;
        return tipoValidacion && tipoValidacion !== '';
      }).map((comunaDB, index) => {
        const comunaData = filteredData.find(item => 
          item.comuna.toLowerCase() === comunaDB.comuna.toLowerCase() && 
          item.region.toLowerCase() === comunaDB.region.toLowerCase()
        );
        
        const colorInfo = getColorByValidation(comunaData?.tipo_validacion || comunaDB.tipo_validacion);
      
        return (
          <Circle
            key={`validacion-${comunaDB.id}-${index}`}
            center={[comunaDB.latitud, comunaDB.longitud]}
            radius={comunaDB.radio * 0.8}
            pathOptions={{
              color: colorInfo.color,
              fillColor: colorInfo.color,
              fillOpacity: 0.05,
              weight: 1,
              opacity: 0.3,
              zIndex: 200
            }}
            eventHandlers={{
              click: () => {
                if (!isAddingPoint) {
                  handleComunaClick({
                    ...comunaDB,
                    zona: comunaData?.zona || comunaDB.zona,
                    tipo_validacion: comunaData?.tipo_validacion || comunaDB.tipo_validacion
                  });
                }
              }
            }}
          >
            <Popup>
              <div className="text-black p-3 min-w-[280px]">
                <h3 className="font-bold text-xl mb-2">{comunaDB.comuna}</h3>
                <p className="text-gray-600 mb-3">Región: {comunaDB.region}</p>
                <div className="mb-3">
                  <p className="text-sm text-gray-600">Tipo Validación:</p>
                  <p className="font-semibold text-lg" style={{color: colorInfo.color}}>{comunaData?.tipo_validacion || comunaDB.tipo_validacion}</p>
                </div>
              </div>
            </Popup>
          </Circle>
        );
      }).filter(Boolean);
      
      elements.push(...validacionCircles);
    }
    
    // Agregar círculos de comunas desde la base de datos (solo si showZonas está activado)
    if (showZonas) {
      const comunaCircles = comunasCoordenadasDB.filter((comunaDB) => {
        // Validar que las coordenadas no sean null
        return comunaDB && comunaDB.latitud !== null && comunaDB.longitud !== null && 
               typeof comunaDB.latitud === 'number' && typeof comunaDB.longitud === 'number';
      }).map((comunaDB, index) => {
        // Buscar datos adicionales de la comuna en filteredData
        const comunaData = filteredData.find(item => 
          item.comuna.toLowerCase() === comunaDB.comuna.toLowerCase() && 
          item.region.toLowerCase() === comunaDB.region.toLowerCase()
        );
        
        const colorInfo = selectedLayer === 'zones' 
          ? getColorByZone(comunaData?.zona || comunaDB.zona)
          : getColorByValidation(comunaData?.tipo_validacion || comunaDB.tipo_validacion);
      
      return (
          <Circle
            key={`comuna-db-${comunaDB.id}-${index}`}
            center={[comunaDB.latitud, comunaDB.longitud]}
            radius={comunaDB.radio}
            pathOptions={{
              color: colorInfo.color,
              fillColor: colorInfo.color,
              fillOpacity: selectedLayer === 'zones' ? 0.03 : 0.02,
              weight: 1,
              opacity: 0.2,
              zIndex: showTiposValidacion ? 100 : 50
            }}
          eventHandlers={{
            click: () => {
              if (!isAddingPoint) {
                handleComunaClick({
                  ...comunaDB,
                  zona: comunaData?.zona || comunaDB.zona,
                  tipo_validacion: comunaData?.tipo_validacion || comunaDB.tipo_validacion
                });
              }
            }
          }}
        >
          <Popup>
            <div className="text-black p-3 min-w-[280px]">
              <h3 className="font-bold text-xl mb-2">{comunaDB.comuna}</h3>
              <p className="text-gray-600 mb-3">Región: {comunaDB.region}</p>
              
              <div className="grid grid-cols-2 gap-3 mb-3">
                <div>
                  <p className="text-sm text-gray-600">Zona:</p>
                  <p className="font-semibold">{comunaData?.zona || comunaDB.zona || 'Sin datos'}%</p>
                </div>
                <div>
                  <p className="text-sm text-gray-600">Tipo Validación:</p>
                  <p className="font-semibold">{comunaData?.tipo_validacion || comunaDB.tipo_validacion || 'Sin datos'}</p>
                </div>
              </div>
              
              <div className="mb-3">
                <p className="text-sm text-gray-600">Clientes:</p>
                <p className="font-semibold text-blue-600">{puntosInteres.filter(punto => punto.comuna === comunaDB.comuna && punto.region === comunaDB.region).length} puntos de interés</p>
              </div>
              
              <div className="text-xs text-gray-500 mb-3">
                <p>Coordenadas: {comunaDB.latitud ? comunaDB.latitud.toFixed(6) : 'N/A'}, {comunaDB.longitud ? comunaDB.longitud.toFixed(6) : 'N/A'}</p>
                <p>Radio: {comunaDB.radio} metros</p>
              </div>
              
              <div className="flex gap-2">
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setEditingComuna(comunaDB);
                    setShowEditComunaModal(true);
                  }}
                  className="bg-blue-500 hover:bg-blue-600 text-white px-3 py-1 rounded text-xs flex-1"
                >
                  Editar Comuna
                </button>
              </div>
            </div>
          </Popup>
        </Circle>
      );
      }).filter(Boolean);
      
      elements.push(...comunaCircles);
    }
    
    // Agregar puntos de interés (solo si showPuntosInteres está activado)
    if (showPuntosInteres && puntosInteres && puntosInteres.length > 0) {
      const filteredPuntos = puntosInteres.filter(punto => {
        const regionMatch = !selectedRegion || punto.region === selectedRegion;
        const comunaMatch = !selectedComuna || punto.comuna === selectedComuna;
        
        // Validar que las coordenadas no sean null
        const hasValidCoordinates = punto && punto.latitud !== null && punto.longitud !== null && 
                                   typeof punto.latitud === 'number' && typeof punto.longitud === 'number';
        
        return regionMatch && comunaMatch && punto.visible && hasValidCoordinates;
      });
      
      const puntoMarkers = filteredPuntos.map((punto, index) => (
        <Marker
          key={`punto-${punto.id}-${index}`}
          position={[punto.latitud, punto.longitud]}
          zIndexOffset={10}
        >
          <Popup>
            <div className="text-black p-4 min-w-[420px] bg-white rounded-lg shadow-lg">
              <h3 className="font-bold text-lg mb-4 text-blue-700 border-b pb-2">{punto.titulo}</h3>
              
              <div className="grid grid-cols-3 gap-4 mb-4">
                <div className="bg-gray-50 p-2 rounded">
                  <p className="text-gray-600 text-xs font-medium mb-1">Comuna:</p>
                  <p className="font-semibold text-sm">{punto.comuna}</p>
                </div>
                <div className="bg-gray-50 p-2 rounded">
                  <p className="text-gray-600 text-xs font-medium mb-1">Cliente:</p>
                  <p className="font-semibold text-sm">{punto.cliente || 'Sin datos'}</p>
                </div>
                <div className="bg-gray-50 p-2 rounded">
                  <p className="text-gray-600 text-xs font-medium mb-1">Servicio:</p>
                  <p className="font-semibold text-sm">{punto.servicio || 'Sin datos'}</p>
                </div>
                <div className="bg-gray-50 p-2 rounded">
                  <p className="text-gray-600 text-xs font-medium mb-1">Zona:</p>
                  <p className="font-semibold text-sm">{punto.zona || 'Sin datos'}%</p>
                </div>
                <div className="bg-gray-50 p-2 rounded">
                  <p className="text-gray-600 text-xs font-medium mb-1">Validación:</p>
                  <p className="font-semibold text-sm">{punto.tipo_validacion || 'Sin datos'}</p>
                </div>
                <div className="bg-gray-50 p-2 rounded">
                  <p className="text-gray-600 text-xs font-medium mb-1">Estado:</p>
                  <span className={`px-2 py-1 rounded text-sm font-semibold ${
                    punto.estado === 'Activo' ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
                  }`}>
                    {punto.estado || 'Sin datos'}
                  </span>
                </div>
              </div>
              
              <div className="mb-4 bg-blue-50 p-3 rounded">
                <p className="text-gray-600 text-sm font-medium mb-2">Coordenadas:</p>
                <p className="font-mono text-sm bg-white p-2 rounded border">
                  {punto.latitud ? punto.latitud.toFixed(6) : 'N/A'}, {punto.longitud ? punto.longitud.toFixed(6) : 'N/A'}
                </p>
              </div>
              
              {punto.descripcion && (
                <div className="mb-4 bg-yellow-50 p-3 rounded">
                  <p className="text-gray-600 text-sm font-medium mb-2">Descripción:</p>
                  <p className="text-sm">{punto.descripcion}</p>
                </div>
              )}
              
              <div className="flex gap-2 pt-3 border-t border-gray-200">
                <button
                  onClick={() => handleEditPoint(punto)}
                  className="bg-blue-500 hover:bg-blue-600 text-white px-3 py-2 rounded text-sm flex items-center gap-2 flex-1 transition-colors"
                >
                  <Edit size={14} />
                  Editar
                </button>
                <button
                  onClick={() => handleDeletePoint(punto.id)}
                  className="bg-red-500 hover:bg-red-600 text-white px-3 py-2 rounded text-sm flex items-center gap-2 flex-1 transition-colors"
                >
                  <Trash2 size={14} />
                  Eliminar
                </button>
              </div>
            </div>
          </Popup>
        </Marker>
      ));
      
      elements.push(...puntoMarkers);
    }
    
    return elements;
  }, [filteredData, puntosInteres, selectedRegion, selectedComuna, selectedLayer, comunasCoordenadasDB, showPuntosInteres, showZonas, showTiposValidacion]);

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
          sinValidacion: 0,
          puntosCarnet: 0,
          puntosFacial: 0,
          puntosSinValidacion: 0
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
        
        // Calcular estadísticas de puntos de interés por tipo de validación
        if (puntosInteres && puntosInteres.length > 0) {
          puntosInteres.forEach(punto => {
            if (punto.tipo_validacion) {
              const tipo = punto.tipo_validacion.toLowerCase();
              if (tipo.includes('carnet') || tipo.includes('cedula') || tipo.includes('documento')) {
                newStats.puntosCarnet++;
              } else if (tipo.includes('facial') || tipo.includes('biometric') || tipo.includes('rostro')) {
                newStats.puntosFacial++;
              } else {
                newStats.puntosSinValidacion++;
              }
            } else {
              newStats.puntosSinValidacion++;
            }
          });
        }
        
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
    loadPuntosInteres();
    loadComunasCoordenadasDB();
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
        {/* Header */}
        <div className="bg-white rounded-lg shadow-lg p-6 mb-6">
          <div className="flex items-center gap-3 mb-4">
            <Map className="text-blue-600" size={32} />
            <h1 className="text-3xl font-bold text-gray-900">Mapa Inteligente de Zonas y Validaciones</h1>
          </div>
          <p className="text-gray-600 text-lg">
            Visualiza las zonas de cobertura por porcentaje y tipos de validación en un mapa interactivo.
          </p>
        </div>



        {/* Estadísticas */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-6">
          {/* Total Comunas */}
          <div className="bg-white rounded-lg shadow-lg p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Total Comunas</p>
                <p className="text-3xl font-bold text-gray-900">{stats.totalComunas}</p>
              </div>
              <BarChart3 className="text-blue-600" size={32} />
            </div>
          </div>

          {/* Zonas Críticas */}
          <div className="bg-white rounded-lg shadow-lg p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Zonas Críticas</p>
                <p className="text-3xl font-bold text-red-600">{stats.zonasRojas}</p>
                <p className="text-xs text-gray-500">0-20% cobertura</p>
              </div>
              <div className="w-8 h-8 bg-red-500 rounded-full"></div>
            </div>
          </div>

          {/* Zonas Limitadas */}
          <div className="bg-white rounded-lg shadow-lg p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Zonas Limitadas</p>
                <p className="text-3xl font-bold text-yellow-600">{stats.zonasAmarillas}</p>
                <p className="text-xs text-gray-500">21-50% cobertura</p>
              </div>
              <div className="w-8 h-8 bg-yellow-500 rounded-full"></div>
            </div>
          </div>

          {/* Zonas Óptimas */}
          <div className="bg-white rounded-lg shadow-lg p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Zonas Óptimas</p>
                <p className="text-3xl font-bold text-green-600">{stats.zonasVerdes}</p>
                <p className="text-xs text-gray-500">51-100% cobertura</p>
              </div>
              <div className="w-8 h-8 bg-green-500 rounded-full"></div>
            </div>
          </div>
        </div>

        {/* Estadísticas de Validación */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-6">
          {/* Validación por Carnet */}
          <div className="bg-white rounded-lg shadow-lg p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Validación por Carnet</p>
                <p className="text-3xl font-bold text-gray-600">{stats.validacionCarnet}</p>
                <p className="text-xs text-gray-500">{stats.puntosCarnet} puntos de interés</p>
              </div>
              <div className="w-8 h-8 bg-gray-500 rounded-full"></div>
            </div>
          </div>

          {/* Validación Facial */}
          <div className="bg-white rounded-lg shadow-lg p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Validación Facial</p>
                <p className="text-3xl font-bold text-cyan-600">{stats.validacionFacial}</p>
                <p className="text-xs text-gray-500">{stats.puntosFacial} puntos de interés</p>
              </div>
              <div className="w-8 h-8 bg-cyan-500 rounded-full"></div>
            </div>
          </div>

          {/* Sin Validación */}
          <div className="bg-white rounded-lg shadow-lg p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Sin Validación</p>
                <p className="text-3xl font-bold text-gray-400">{stats.sinValidacion}</p>
                <p className="text-xs text-gray-500">{stats.puntosSinValidacion} puntos de interés</p>
              </div>
              <div className="w-8 h-8 bg-gray-300 rounded-full"></div>
            </div>
          </div>

          {/* Total Puntos de Interés */}
          <div className="bg-white rounded-lg shadow-lg p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Total Puntos de Interés</p>
                <p className="text-3xl font-bold text-blue-600">{puntosInteres.length}</p>
                <p className="text-xs text-gray-500">En toda la plataforma</p>
              </div>
              <div className="w-8 h-8 bg-blue-500 rounded-full flex items-center justify-center">
                <MapPin className="text-white" size={16} />
              </div>
            </div>
          </div>
        </div>



        {/* Controles del Mapa Integrado */}
        <div className="bg-white rounded-lg shadow-lg p-6 mb-6">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
            <h3 className="text-xl font-bold text-gray-900 flex items-center gap-2">
              <Map size={24} className="text-blue-600" />
              Mapa Inteligente Integrado
            </h3>
            
            <div className="flex gap-2">
              <button
                onClick={() => {
                  const newAddingState = !isAddingPoint;
                  setIsAddingPoint(newAddingState);
                  if (newAddingState) {
                    // Al activar modo agregar punto, desactivar zonas y validaciones
                    setShowZonas(false);
                    setShowTiposValidacion(false);
                  }
                }}
                className={`${isAddingPoint ? 'bg-green-600 hover:bg-green-700' : 'bg-blue-600 hover:bg-blue-700'} text-white font-bold py-2 px-4 rounded-lg shadow transition duration-300 flex items-center gap-2`}
              >
                <MapPin size={16} />
                {isAddingPoint ? 'Cancelar Punto' : 'Agregar Punto'}
              </button>
              
              <button
                onClick={() => setShowPuntosAdmin(true)}
                className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-2 px-4 rounded-lg shadow transition duration-300 flex items-center gap-2"
              >
                <Edit size={16} />
                Administrar Puntos
              </button>
              
              <button
                onClick={() => setShowComunasAdmin(true)}
                className="bg-teal-600 hover:bg-teal-700 text-white font-bold py-2 px-4 rounded-lg shadow transition duration-300 flex items-center gap-2"
              >
                <MapPin size={16} />
                Administrar Comunas
              </button>
              
              <button
                onClick={() => {
                  setEditingComuna(null);
                  setShowEditComunaModal(true);
                }}
                className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-2 px-4 rounded-lg shadow transition duration-300 flex items-center gap-2"
              >
                <Plus size={16} />
                Nueva Comuna
              </button>
              
              <button
                onClick={() => setShowDebug(true)}
                className="bg-orange-600 hover:bg-orange-700 text-white font-bold py-2 px-4 rounded-lg shadow transition duration-300 flex items-center gap-2"
              >
                <Bug size={16} />
                Debug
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

          {/* Header del Mapa */}
          <div className="bg-gradient-to-r from-blue-600 to-purple-600 rounded-t-lg p-4 shadow-lg">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 bg-white bg-opacity-20 rounded-lg flex items-center justify-center">
                  <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-1.447-.894L15 4m0 13V4m0 0L9 7" />
                  </svg>
                </div>
                <h3 className="text-xl font-bold text-white">Mapa Inteligente</h3>
              </div>
              
              <div className="flex flex-wrap items-center gap-3">
                {/* Checkboxes de visualización */}
                <div className="flex items-center gap-4">
                  <label className="text-white text-sm font-medium">Mostrar:</label>
                  <label className="flex items-center gap-1 text-white text-xs">
                    <input
                      type="checkbox"
                      checked={showPuntosInteres}
                      onChange={(e) => setShowPuntosInteres(e.target.checked)}
                      className="rounded border-white border-opacity-30 bg-white bg-opacity-20 text-blue-600 focus:ring-white focus:ring-opacity-50"
                    />
                    Puntos de Interés
                  </label>
                  <label className="flex items-center gap-1 text-white text-xs">
                    <input
                      type="checkbox"
                      checked={showZonas}
                      onChange={(e) => setShowZonas(e.target.checked)}
                      className="rounded border-white border-opacity-30 bg-white bg-opacity-20 text-blue-600 focus:ring-white focus:ring-opacity-50"
                    />
                    Zonas de Cobertura
                  </label>
                  <label className="flex items-center gap-1 text-white text-xs">
                    <input
                      type="checkbox"
                      checked={showTiposValidacion}
                      onChange={(e) => setShowTiposValidacion(e.target.checked)}
                      className="rounded border-white border-opacity-30 bg-white bg-opacity-20 text-blue-600 focus:ring-white focus:ring-opacity-50"
                    />
                    Tipos de Validación
                  </label>
                </div>
                
                {/* Selector de Tipo de Mapa */}
                <div className="flex items-center gap-2">
                  <label className="text-white text-sm font-medium">Mapa:</label>
                  <select
                    value={mapType}
                    onChange={(e) => setMapType(e.target.value)}
                    className="px-3 py-2 border border-white border-opacity-30 rounded-lg text-black focus:outline-none focus:ring-2 focus:ring-white focus:ring-opacity-50 bg-white bg-opacity-90 shadow-sm text-sm"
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
              <div className="mt-4 pt-4 border-t border-white border-opacity-20">
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-white mb-2">Región:</label>
                    <select
                      value={selectedRegion}
                      onChange={(e) => handleRegionChange(e.target.value)}
                      className="w-full px-3 py-2 border border-white border-opacity-30 rounded-lg text-black focus:outline-none focus:ring-2 focus:ring-white focus:ring-opacity-50 bg-white bg-opacity-90 shadow-sm text-sm"
                    >
                      <option value="">Todas las regiones</option>
                      {regiones.map((region) => (
                        <option key={region} value={region}>{region}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-white mb-2">Comuna:</label>
                    <select
                      value={selectedComuna}
                      onChange={(e) => setSelectedComuna(e.target.value)}
                      className="w-full px-3 py-2 border border-white border-opacity-30 rounded-lg text-black focus:outline-none focus:ring-2 focus:ring-white focus:ring-opacity-50 bg-white bg-opacity-90 shadow-sm text-sm"
                      disabled={!selectedRegion}
                    >
                      <option value="">Todas las comunas</option>
                      {comunasFiltradas.map((comuna) => (
                        <option key={comuna} value={comuna}>{comuna}</option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Mapa */}
          {/* Mensaje de modo agregar punto */}
            {isAddingPoint && (
              <div className="bg-blue-100 border border-blue-400 text-blue-700 px-4 py-3 rounded mb-4">
                <strong>Modo Agregar Punto:</strong> Haz clic en cualquier lugar del mapa para agregar un punto de interés.
              </div>
            )}
            
            <div className={`${isFullscreen ? 'fixed inset-0 z-50 bg-white p-4' : 'relative'}`}>
            {isFullscreen && (
              <div className="flex justify-between items-center mb-4">
                <h2 className="text-2xl font-bold text-gray-900">Mapa Inteligente - Pantalla Completa</h2>
                <div className="flex items-center gap-4">
                  <button
                    onClick={() => {
                      setIsAddingPoint(!isAddingPoint);
                      if (isAddingPoint) {
                        setShowZonas(true);
                        setShowTiposValidacion(true);
                        setSelectedLayer('');
                      } else {
                        setShowZonas(false);
                        setShowTiposValidacion(false);
                        setSelectedLayer('');
                      }
                    }}
                    className={`${isAddingPoint ? 'bg-red-600 hover:bg-red-700' : 'bg-green-600 hover:bg-green-700'} text-white font-bold py-1 px-3 rounded-lg transition duration-300 flex items-center gap-2 text-sm`}
                  >
                    <Plus size={16} />
                    {isAddingPoint ? 'Cancelar' : 'Agregar Punto de Interés'}
                  </button>
                  <button
                    onClick={() => setShowFilters(!showFilters)}
                    className="bg-blue-600 hover:bg-blue-700 text-white font-bold py-2 px-4 rounded-lg transition duration-300 flex items-center gap-2"
                  >
                    <Funnel size={16} />
                    Filtros
                  </button>
                  
                  {/* Checkboxes de tipo de vista */}
                  <div className="flex items-center gap-4">
                    <label className="flex items-center gap-1 text-gray-700 text-sm">
                      <input
                        type="checkbox"
                        checked={selectedLayer === 'zones'}
                        onChange={(e) => setSelectedLayer(e.target.checked ? 'zones' : '')}
                        className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                      />
                      Zonas por Porcentaje
                    </label>
                    <label className="flex items-center gap-1 text-gray-700 text-sm">
                      <input
                        type="checkbox"
                        checked={selectedLayer === 'validation'}
                        onChange={(e) => setSelectedLayer(e.target.checked ? 'validation' : '')}
                        className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                      />
                      Tipos de Validación
                    </label>
                  </div>
                  
                  {/* Selector de tipo de mapa */}
                  <div className="flex items-center gap-2">
                    <label className="text-sm font-medium text-gray-700">Mapa:</label>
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
                </div>
              </div>
            )}
            
            {/* Mini panel de filtros activos en pantalla completa */}
            {isFullscreen && (selectedRegion || selectedComuna) && (
              <div className="bg-blue-50 border border-blue-200 p-2 rounded-lg mb-2 flex items-center gap-4 text-sm">
                <span className="font-medium text-blue-800">Filtros activos:</span>
                {selectedRegion && (
                  <span className="bg-blue-100 text-blue-800 px-2 py-1 rounded-md flex items-center gap-1">
                    📍 {selectedRegion}
                    <button
                      onClick={() => handleRegionChange('')}
                      className="text-blue-600 hover:text-blue-800 ml-1"
                    >
                      ×
                    </button>
                  </span>
                )}
                {selectedComuna && (
                  <span className="bg-green-100 text-green-800 px-2 py-1 rounded-md flex items-center gap-1">
                    🏘️ {selectedComuna}
                    <button
                      onClick={() => setSelectedComuna('')}
                      className="text-green-600 hover:text-green-800 ml-1"
                    >
                      ×
                    </button>
                  </span>
                )}
              </div>
            )}
            
            {/* Filtros expandidos en pantalla completa */}
            {isFullscreen && showFilters && (
              <div className="bg-gray-50 border border-gray-200 p-4 rounded-lg mb-4">
                {/* Checkboxes de visualización */}
                <div className="mb-4">
                  <label className="block text-sm font-medium text-black mb-2">Mostrar en el mapa:</label>
                  <div className="flex flex-wrap gap-4">
                    <label className="flex items-center gap-2 text-black text-sm">
                      <input
                        type="checkbox"
                        checked={showPuntosInteres}
                        onChange={(e) => setShowPuntosInteres(e.target.checked)}
                        className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                      />
                      Puntos de Interés
                    </label>
                    <label className="flex items-center gap-2 text-black text-sm">
                      <input
                        type="checkbox"
                        checked={showZonas}
                        onChange={(e) => setShowZonas(e.target.checked)}
                        className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                      />
                      Zonas de Cobertura
                    </label>
                    <label className="flex items-center gap-2 text-black text-sm">
                      <input
                        type="checkbox"
                        checked={showTiposValidacion}
                        onChange={(e) => setShowTiposValidacion(e.target.checked)}
                        className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                      />
                      Tipos de Validación
                    </label>
                  </div>
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-black mb-2">Región:</label>
                    <select
                      value={selectedRegion}
                      onChange={(e) => handleRegionChange(e.target.value)}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg text-black focus:outline-none focus:ring-2 focus:ring-blue-500"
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
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg text-black focus:outline-none focus:ring-2 focus:ring-blue-500"
                      disabled={!selectedRegion}
                    >
                      <option value="">Todas las comunas</option>
                      {comunasFiltradas.map((comuna) => (
                        <option key={comuna} value={comuna}>{comuna}</option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>
            )}
            
            <div className={`${isFullscreen ? (showFilters ? 'h-[calc(100vh-280px)]' : (selectedRegion || selectedComuna) ? 'h-[calc(100vh-180px)]' : 'h-[calc(100vh-140px)]') : 'h-[500px]'} ${isFullscreen ? 'rounded-lg' : 'rounded-b-lg'} overflow-hidden shadow-lg border border-gray-200 relative ${isAddingPoint ? 'cursor-crosshair' : ''}`}>

              {typeof window !== 'undefined' && (
                <MapContainer
                  key={mapKey}
                  center={[-33.4489, -70.6693]}
                  zoom={6}
                  style={{ height: '100%', width: '100%', cursor: isAddingPoint ? 'url("data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' width=\'24\' height=\'24\' viewBox=\'0 0 24 24\' fill=\'%23ff0000\'%3E%3Cpath d=\'M12 2 L12 10 L8 14 L12 22 L16 14 L12 10 Z\' stroke=\'%23000\' stroke-width=\'1\'/%3E%3Ccircle cx=\'12\' cy=\'12\' r=\'2\' fill=\'%23fff\' stroke=\'%23000\' stroke-width=\'1\'/%3E%3C/svg%3E") 12 12, crosshair' : 'grab' }}
                  className="z-10"
                >
                  <TileLayer
                    url={mapTypes[mapType].url}
                    attribution={mapTypes[mapType].attribution}
                  />
                  <MapController region={selectedRegion} comuna={selectedComuna} isFullscreen={isFullscreen} />
                  <MapClickHandler isAddingPoint={isAddingPoint} onMapClick={handleMapClick} />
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
                        <div className="w-3 h-3 rounded-full" style={{backgroundColor: 'rgba(147, 51, 234, 0.8)'}}></div>
                        <span className="text-xs text-black">Carnet</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="w-3 h-3 rounded-full" style={{backgroundColor: 'rgba(6, 182, 212, 0.8)'}}></div>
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

        {/* Información adicional */}
        <div className="bg-white rounded-lg shadow-lg p-6 mt-6">
          <h3 className="text-lg font-bold text-gray-900 mb-4">Información del Mapa</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <h4 className="font-semibold text-gray-800 mb-2">Zonas por Porcentaje:</h4>
              <ul className="space-y-1 text-sm text-gray-600">
                <li className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full" style={{backgroundColor: 'rgba(255, 99, 99, 0.8)'}}></div>
                  <span>Zona Crítica: 0-20% de cobertura</span>
                </li>
                <li className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full" style={{backgroundColor: 'rgba(255, 165, 0, 0.8)'}}></div>
                  <span>Zona Limitada: 21-40% de cobertura</span>
                </li>
                <li className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full" style={{backgroundColor: 'rgba(255, 255, 99, 0.8)'}}></div>
                  <span>Zona Óptima: 41-60% de cobertura</span>
                </li>
                <li className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full" style={{backgroundColor: 'rgba(144, 238, 144, 0.8)'}}></div>
                  <span>Zona Ideal: 61-80% de cobertura</span>
                </li>
                <li className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full" style={{backgroundColor: 'rgba(50, 205, 50, 0.8)'}}></div>
                  <span>Zona Excelente: 81-100% de cobertura</span>
                </li>
                <li className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full" style={{backgroundColor: 'rgba(200, 200, 200, 0.8)'}}></div>
                  <span>Sin Datos: Información no disponible</span>
                </li>
              </ul>
            </div>
            <div>
              <h4 className="font-semibold text-gray-800 mb-2">Tipos de Validación:</h4>
              <ul className="space-y-1 text-sm text-gray-600">
                <li className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full" style={{backgroundColor: 'rgba(147, 51, 234, 0.8)'}}></div>
                  <span>Validación por Carnet/Documento</span>
                </li>
                <li className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full" style={{backgroundColor: 'rgba(6, 182, 212, 0.8)'}}></div>
                  <span>Validación Facial/Biométrica</span>
                </li>
                <li className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full" style={{backgroundColor: 'rgba(200, 200, 200, 0.8)'}}></div>
                  <span>Sin Validación Definida</span>
                </li>
              </ul>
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
      
      {/* Modal para agregar punto de interés */}
      {showPointModal && newPointData && (
        <div className="fixed inset-0 bg-black bg-opacity-30 backdrop-blur-sm flex items-center justify-center z-50" onClick={() => { setShowPointModal(false); setNewPointData(null); setIsAddingPoint(false); clearClienteData(); }}>
          <div className="bg-white bg-opacity-95 backdrop-blur-md rounded-lg p-6 w-full max-w-4xl mx-4 text-black" onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-bold">Agregar Punto de Interés</h3>
              <button
                onClick={() => {
                  setShowPointModal(false);
                  setNewPointData(null);
                  setIsAddingPoint(false);
                  clearClienteData();
                }}
                className="text-gray-500 hover:text-gray-700"
              >
                <X size={24} />
              </button>
            </div>
            <form onSubmit={(e) => {
              e.preventDefault();
              const formData = new FormData(e.target);
              const pointData = {
                region: formData.get('region'),
                comuna: formData.get('comuna'),
                latitud: newPointData.latitud,
                longitud: newPointData.longitud,
                titulo: formData.get('titulo'),
                descripcion: formData.get('descripcion'),
                tipo_punto: formData.get('tipo_punto'),
                color: formData.get('color'),
                cliente: formData.get('cliente'),
                servicio: formData.get('servicio'),
                zona: formData.get('zona'),
                tipo_validacion: formData.get('tipo_validacion'),
                estado: formData.get('estado'),
                clasificacion: formData.get('clasificacion'),
                visible: true
              };
              handleAddPoint(pointData);
            }}>
              <div className="space-y-4">
                <div className="grid grid-cols-3 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Título *</label>
                    <input
                      type="text"
                      name="titulo"
                      required
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                      placeholder="Nombre del punto de interés"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Región</label>
                    <input
                      type="text"
                      name="region"
                      value={newPointData?.region || ''}
                      onChange={(e) => setNewPointData(prev => ({ ...prev, region: e.target.value }))}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                      placeholder="Región"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Comuna</label>
                    <input
                      type="text"
                      name="comuna"
                      value={newPointData?.comuna || ''}
                      onChange={(e) => setNewPointData(prev => ({ ...prev, comuna: e.target.value }))}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                      placeholder="Comuna"
                    />
                  </div>
                </div>
                
                <div className="grid grid-cols-3 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">RUT Cliente</label>
                    <input
                      type="text"
                      name="rut_cliente"
                      value={rutCliente}
                      onChange={handleRutChange}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                      placeholder="12.345.678-9"
                    />
                    {rutCliente && (
                      <p className={`text-xs mt-1 ${
                        validateRut(rutCliente)
                          ? 'text-green-600'
                          : 'text-red-600'
                      }`}>
                        {validateRut(rutCliente)
                          ? '✓ RUT válido'
                          : '✗ RUT inválido'
                        }
                      </p>
                    )}
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Nombre Cliente</label>
                    <input
                      type="text"
                      name="cliente"
                      value={nombreCliente}
                      onChange={(e) => setNombreCliente(e.target.value)}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                      placeholder="Nombre del cliente"
                      readOnly={clienteEncontrado}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Servicio</label>
                    <input
                      type="text"
                      name="servicio"
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                      placeholder="Tipo de servicio"
                    />
                  </div>
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Descripción</label>
                  <textarea
                    name="descripcion"
                    rows={2}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder="Descripción del punto de interés"
                  />
                </div>
                
                <div className="grid grid-cols-3 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Zona (%)</label>
                    <input
                      type="text"
                      name="zona"
                      defaultValue={newPointData.zona}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                      placeholder="75"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Tipo Validación</label>
                    <select
                      name="tipo_validacion"
                      defaultValue={newPointData.tipo_validacion}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      <option value="Sin datos">Sin datos</option>
                      <option value="Carnet">Carnet</option>
                      <option value="Facial">Facial</option>
                      <option value="Sin validación">Sin validación</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Estado</label>
                    <select
                      name="estado"
                      defaultValue={newPointData.estado}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      <option value="Activo">Activo</option>
                      <option value="Inactivo">Inactivo</option>
                    </select>
                  </div>
                </div>
                
                <div className="grid grid-cols-3 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Clasificación</label>
                    <select
                      name="clasificacion"
                      defaultValue={newPointData.clasificacion}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      <option value="Sin Datos">Sin Datos</option>
                      <option value="Crítico">Crítico</option>
                      <option value="Limitado">Limitado</option>
                      <option value="Óptimo">Óptimo</option>
                      <option value="Ideal">Ideal</option>
                      <option value="Excelente">Excelente</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Tipo de Punto</label>
                    <select
                      name="tipo_punto"
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      <option value="comercial">Comercial</option>
                      <option value="residencial">Residencial</option>
                      <option value="industrial">Industrial</option>
                      <option value="educativo">Educativo</option>
                      <option value="salud">Salud</option>
                      <option value="gobierno">Gobierno</option>
                      <option value="otro">Otro</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Color</label>
                    <input
                      type="color"
                      name="color"
                      defaultValue="#FF0000"
                      className="w-full h-10 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                </div>
                
                <div className="text-sm text-gray-600">
                  <p><strong>Coordenadas:</strong> {newPointData.latitud ? newPointData.latitud.toFixed(6) : 'N/A'}, {newPointData.longitud ? newPointData.longitud.toFixed(6) : 'N/A'}</p>
                </div>
              </div>
              
              <div className="flex justify-end gap-2 mt-6">
                <button
                  type="button"
                  onClick={() => {
                    setShowPointModal(false);
                    setNewPointData(null);
                    setIsAddingPoint(false);
                    clearClienteData();
                  }}
                  className="px-4 py-2 text-gray-600 border border-gray-300 rounded-md hover:bg-gray-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
                >
                  Agregar Punto
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      
      {/* Modal para administrar puntos de interés */}
      {showPuntosAdmin && (
        <div className="fixed inset-0 bg-black bg-opacity-30 backdrop-blur-sm flex items-center justify-center z-50" onClick={() => setShowPuntosAdmin(false)}>
          <div className="bg-white bg-opacity-95 backdrop-blur-md rounded-lg p-6 w-full max-w-6xl mx-4 max-h-[95vh] overflow-hidden text-black" onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-bold">Administrar Puntos de Interés</h3>
              <button
                onClick={() => setShowPuntosAdmin(false)}
                className="text-gray-500 hover:text-gray-700"
              >
                <X size={24} />
              </button>
            </div>
            
            <div className="overflow-auto max-h-[75vh]">
              <table className="w-full border-collapse border border-gray-300">
                <thead>
                  <tr className="bg-gray-50">
                    <th className="border border-gray-300 px-4 py-2 text-left">Título</th>
                    <th className="border border-gray-300 px-4 py-2 text-left">Comuna</th>
                    <th className="border border-gray-300 px-4 py-2 text-left">Cliente</th>
                    <th className="border border-gray-300 px-4 py-2 text-left">Servicio</th>
                    <th className="border border-gray-300 px-4 py-2 text-left">Zona</th>
                    <th className="border border-gray-300 px-4 py-2 text-left">Validación</th>
                    <th className="border border-gray-300 px-4 py-2 text-left">Estado</th>
                    <th className="border border-gray-300 px-4 py-2 text-left">Coordenadas</th>
                    <th className="border border-gray-300 px-4 py-2 text-left">Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {puntosInteres.map((punto) => (
                    <tr key={punto.id}>
                      <td className="border border-gray-300 px-4 py-2">{punto.titulo}</td>
                      <td className="border border-gray-300 px-4 py-2">{punto.comuna}</td>
                      <td className="border border-gray-300 px-4 py-2">{punto.cliente || 'Sin datos'}</td>
                      <td className="border border-gray-300 px-4 py-2">{punto.servicio || 'Sin datos'}</td>
                      <td className="border border-gray-300 px-4 py-2">{punto.zona || 'Sin datos'}%</td>
                      <td className="border border-gray-300 px-4 py-2">{punto.tipo_validacion || 'Sin datos'}</td>
                      <td className="border border-gray-300 px-4 py-2">
                        <span className={`px-2 py-1 rounded text-xs ${
                          punto.estado === 'Activo' ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
                        }`}>
                          {punto.estado || 'Sin datos'}
                        </span>
                      </td>
                      <td className="border border-gray-300 px-4 py-2">
                        {punto.latitud ? punto.latitud.toFixed(4) : 'N/A'}, {punto.longitud ? punto.longitud.toFixed(4) : 'N/A'}
                      </td>
                      <td className="border border-gray-300 px-4 py-2">
                        <div className="flex gap-2">
                          <button
                            onClick={() => handleEditPoint(punto)}
                            className="bg-blue-500 hover:bg-blue-600 text-white px-2 py-1 rounded text-xs flex items-center gap-1"
                          >
                            <Edit size={12} />
                            Editar
                          </button>
                          <button
                            onClick={() => handleDeletePoint(punto.id)}
                            className="bg-red-500 hover:bg-red-600 text-white px-2 py-1 rounded text-xs flex items-center gap-1"
                          >
                            <Trash2 size={12} />
                            Eliminar
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              
              {puntosInteres.length === 0 && (
                <div className="text-center py-8 text-gray-500">
                  No hay puntos de interés registrados.
                </div>
              )}
            </div>
          </div>
        </div>
      )}
      
      {/* Modal de información de comuna eliminado - ahora se muestra en popup del mapa */}
      
      {/* Modal para administrar comunas */}
      {showComunasAdmin && (
        <div className="fixed inset-0 bg-black bg-opacity-30 backdrop-blur-sm flex items-center justify-center z-50" onClick={() => setShowComunasAdmin(false)}>
          <div className="bg-white bg-opacity-95 backdrop-blur-md rounded-lg p-6 w-full max-w-6xl mx-4 max-h-[90vh] overflow-y-auto text-black" onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-bold">Administrar Comunas</h3>
              <button
                onClick={() => setShowComunasAdmin(false)}
                className="text-gray-500 hover:text-gray-700"
              >
                <X size={24} />
              </button>
            </div>
            
            <div className="overflow-x-auto">
              <table className="w-full border-collapse border border-gray-300">
                <thead>
                  <tr className="bg-gray-50">
                    <th className="border border-gray-300 px-4 py-2 text-left">Comuna</th>
                    <th className="border border-gray-300 px-4 py-2 text-left">Región</th>
                    <th className="border border-gray-300 px-4 py-2 text-left">Zona</th>
                    <th className="border border-gray-300 px-4 py-2 text-left">Validación</th>
                    <th className="border border-gray-300 px-4 py-2 text-left">Coordenadas</th>
                    <th className="border border-gray-300 px-4 py-2 text-left">Radio</th>
                    <th className="border border-gray-300 px-4 py-2 text-left">Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {comunasCoordenadasDB.map((comuna) => (
                    <tr key={comuna.id}>
                      <td className="border border-gray-300 px-4 py-2">{comuna.comuna}</td>
                      <td className="border border-gray-300 px-4 py-2">{comuna.region}</td>
                      <td className="border border-gray-300 px-4 py-2">{comuna.zona || 'Sin datos'}%</td>
                      <td className="border border-gray-300 px-4 py-2">{comuna.tipo_validacion || 'Sin datos'}</td>
                      <td className="border border-gray-300 px-4 py-2">
                        {comuna.latitud ? comuna.latitud.toFixed(4) : 'N/A'}, {comuna.longitud ? comuna.longitud.toFixed(4) : 'N/A'}
                      </td>
                      <td className="border border-gray-300 px-4 py-2">{comuna.radio}m</td>
                      <td className="border border-gray-300 px-4 py-2">
                        <div className="flex gap-2">
                          <button
                            onClick={() => {
                              setEditingComuna(comuna);
                              setShowEditComunaModal(true);
                            }}
                            className="bg-blue-500 hover:bg-blue-600 text-white px-2 py-1 rounded text-xs flex items-center gap-1"
                          >
                            <Edit size={12} />
                            Editar
                          </button>
                          <button
                            onClick={() => handleDeleteComuna(comuna.id)}
                            className="bg-red-500 hover:bg-red-600 text-white px-2 py-1 rounded text-xs flex items-center gap-1"
                          >
                            <Trash2 size={12} />
                            Eliminar
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              
              {comunasCoordenadasDB.length === 0 && (
                <div className="text-center py-8 text-gray-500">
                  No hay comunas registradas en la base de datos.
                </div>
              )}
            </div>
          </div>
        </div>
      )}
      
      {/* Modal para editar/crear comuna */}
      {showEditComunaModal && (
        <div className="fixed inset-0 bg-black bg-opacity-30 backdrop-blur-sm flex items-center justify-center z-50" onClick={() => { setShowEditComunaModal(false); setEditingComuna(null); }}>
          <div className="bg-white bg-opacity-95 backdrop-blur-md rounded-lg p-6 w-full max-w-md mx-4 text-black" onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-bold">
                {editingComuna ? 'Editar Comuna' : 'Nueva Comuna'}
              </h3>
              <button
                onClick={() => {
                  setShowEditComunaModal(false);
                  setEditingComuna(null);
                }}
                className="text-gray-500 hover:text-gray-700"
              >
                <X size={24} />
              </button>
            </div>
            
            <form onSubmit={(e) => {
              e.preventDefault();
              const formData = new FormData(e.target);
              const comunaData = {
                region: formData.get('region'),
                comuna: formData.get('comuna'),
                latitud: parseFloat(formData.get('latitud')),
                longitud: parseFloat(formData.get('longitud')),
                radio: parseInt(formData.get('radio')),
                zona: formData.get('zona'),
                tipo_validacion: formData.get('tipo_validacion'),
                estado: formData.get('estado')
              };
              
              if (editingComuna) {
                handleUpdateComuna({ ...comunaData, id: editingComuna.id });
              } else {
                handleCreateComuna(comunaData);
              }
            }}>
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Región *</label>
                    <input
                      type="text"
                      name="region"
                      required
                      defaultValue={editingComuna?.region || ''}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                      placeholder="Región"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Comuna *</label>
                    <input
                      type="text"
                      name="comuna"
                      required
                      defaultValue={editingComuna?.comuna || ''}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                      placeholder="Comuna"
                    />
                  </div>
                </div>
                
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Latitud *</label>
                    <input
                      type="number"
                      name="latitud"
                      step="any"
                      required
                      defaultValue={editingComuna?.latitud || ''}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                      placeholder="-33.4489"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Longitud *</label>
                    <input
                      type="number"
                      name="longitud"
                      step="any"
                      required
                      defaultValue={editingComuna?.longitud || ''}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                      placeholder="-70.6693"
                    />
                  </div>
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Radio (metros) *</label>
                  <input
                    type="number"
                    name="radio"
                    required
                    min="100"
                    max="50000"
                    defaultValue={editingComuna?.radio || '5000'}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder="5000"
                  />
                </div>
                
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Zona (%)</label>
                    <input
                      type="text"
                      name="zona"
                      defaultValue={editingComuna?.zona || ''}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                      placeholder="75"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Tipo Validación</label>
                    <select
                      name="tipo_validacion"
                      defaultValue={editingComuna?.tipo_validacion || ''}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      <option value="">Sin datos</option>
                      <option value="Carnet">Carnet</option>
                      <option value="Facial">Facial</option>
                      <option value="Sin validación">Sin validación</option>
                    </select>
                  </div>
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Estado</label>
                  <select
                    name="estado"
                    defaultValue={editingComuna?.estado || 'Activo'}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="Activo">Activo</option>
                    <option value="Inactivo">Inactivo</option>
                  </select>
                </div>
              </div>
              
              <div className="flex justify-end gap-2 mt-6">
                <button
                  type="button"
                  onClick={() => {
                    setShowEditComunaModal(false);
                    setEditingComuna(null);
                  }}
                  className="px-4 py-2 text-gray-600 border border-gray-300 rounded-md hover:bg-gray-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
                >
                  {editingComuna ? 'Actualizar' : 'Crear'} Comuna
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      
      {/* Modal para editar punto de interés */}
      {showEditPointModal && editingPoint && (
        <div className="fixed inset-0 bg-black bg-opacity-30 backdrop-blur-sm flex items-center justify-center z-50" onClick={() => { setShowEditPointModal(false); setEditingPoint(null); }}>
          <div className="bg-white bg-opacity-95 backdrop-blur-md rounded-lg p-6 w-full max-w-4xl mx-4 text-black max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-bold">Editar Punto de Interés</h3>
              <button
                onClick={() => {
                  setShowEditPointModal(false);
                  setEditingPoint(null);
                }}
                className="text-gray-500 hover:text-gray-700"
              >
                <X size={24} />
              </button>
            </div>
            
            <form onSubmit={(e) => {
              e.preventDefault();
              const formData = new FormData(e.target);
              const pointData = {
                id: editingPoint.id,
                titulo: formData.get('titulo'),
                region: editingPoint.region, // Región fija
                comuna: editingPoint.comuna, // Comuna fija
                latitud: editingPoint.latitud, // Coordenadas fijas
                longitud: editingPoint.longitud, // Coordenadas fijas
                descripcion: formData.get('descripcion'),
                cliente: formData.get('cliente'),
                servicio: formData.get('servicio'),
                zona: formData.get('zona'),
                tipo_validacion: formData.get('tipo_validacion'),
                estado: formData.get('estado'),
                clasificacion: formData.get('clasificacion'),
                tipo_punto: formData.get('tipo_punto'),
                color: formData.get('color'),
                visible: true
              };
              handleUpdatePoint(pointData);
            }}>
              <div className="space-y-3">
                <div className="grid grid-cols-3 gap-4">
                  <div className="col-span-2">
                    <label className="block text-sm font-medium text-gray-700 mb-1">Título *</label>
                    <input
                      type="text"
                      name="titulo"
                      required
                      defaultValue={editingPoint.titulo}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                      placeholder="Nombre del punto de interés"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Color</label>
                    <input
                      type="color"
                      name="color"
                      defaultValue={editingPoint.color || '#FF0000'}
                      className="w-full h-10 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                </div>
                
                <div className="grid grid-cols-3 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Región</label>
                    <input
                      type="text"
                      value={editingPoint.region}
                      disabled
                      className="w-full px-3 py-2 border border-gray-300 rounded-md bg-gray-100 text-gray-600"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Comuna</label>
                    <input
                      type="text"
                      value={editingPoint.comuna}
                      disabled
                      className="w-full px-3 py-2 border border-gray-300 rounded-md bg-gray-100 text-gray-600"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Estado</label>
                    <select
                      name="estado"
                      defaultValue={editingPoint.estado}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      <option value="Activo">Activo</option>
                      <option value="Inactivo">Inactivo</option>
                    </select>
                  </div>
                </div>
                
                <div className="grid grid-cols-3 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Cliente</label>
                    <input
                      type="text"
                      name="cliente"
                      defaultValue={editingPoint.cliente}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                      placeholder="Nombre del cliente"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Servicio</label>
                    <input
                      type="text"
                      name="servicio"
                      defaultValue={editingPoint.servicio}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                      placeholder="Tipo de servicio"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Zona (%)</label>
                    <input
                      type="text"
                      name="zona"
                      defaultValue={editingPoint.zona}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                      placeholder="75"
                    />
                  </div>
                </div>
                
                <div className="grid grid-cols-3 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Tipo Validación</label>
                    <select
                      name="tipo_validacion"
                      defaultValue={editingPoint.tipo_validacion}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      <option value="">Sin datos</option>
                      <option value="Carnet">Carnet</option>
                      <option value="Facial">Facial</option>
                      <option value="Sin validación">Sin validación</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Clasificación</label>
                    <select
                      name="clasificacion"
                      defaultValue={editingPoint.clasificacion}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      <option value="normal">Normal</option>
                      <option value="importante">Importante</option>
                      <option value="critico">Crítico</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Tipo de Punto</label>
                    <select
                      name="tipo_punto"
                      defaultValue={editingPoint.tipo_punto}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      <option value="cliente">Cliente</option>
                      <option value="servicio">Servicio</option>
                      <option value="infraestructura">Infraestructura</option>
                      <option value="otro">Otro</option>
                    </select>
                  </div>
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Descripción</label>
                  <textarea
                    name="descripcion"
                    rows="2"
                    defaultValue={editingPoint.descripcion}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder="Descripción del punto de interés"
                  />
                </div>
                
                <div className="text-xs text-gray-500">
                  <p>Coordenadas: {editingPoint.latitud?.toFixed(6)}, {editingPoint.longitud?.toFixed(6)}</p>
                  <p className="text-orange-600">Nota: La región, comuna y coordenadas no se pueden modificar</p>
                </div>
              </div>
              
              <div className="flex justify-end gap-2 mt-6">
                <button
                  type="button"
                  onClick={() => {
                    setShowEditPointModal(false);
                    setEditingPoint(null);
                  }}
                  className="px-4 py-2 text-gray-600 border border-gray-300 rounded-md hover:bg-gray-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
                >
                  Actualizar Punto
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default EjemploMapaInteligente;