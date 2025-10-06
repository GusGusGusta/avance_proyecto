'use client';
import React, { useState, useEffect, useMemo } from 'react';
import dynamic from 'next/dynamic';
import axios from 'axios';
import { MapContainer, TileLayer, Circle, Popup, useMap } from 'react-leaflet';
import L from 'leaflet';
import { Map, Filter, BarChart3, Eye, Settings, Bug, Maximize2, Layers, EyeOff, X, ChevronDown, ChevronUp, Navigation, Funnel } from 'lucide-react';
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
  
  // Función para alternar pantalla completa
  const toggleFullscreen = () => {
    setIsFullscreen(!isFullscreen);
    setTimeout(() => setMapKey(prev => prev + 1), 150);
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
    
    return data;
  }, [regionesComunas, showOnlySelected, selectedRegion, selectedComuna]);

  // Elementos del mapa
  const mapElements = useMemo(() => {
    return filteredData.map((item, index) => {
      const comunaKey = item.comuna.toUpperCase();
      const coordenadas = COORDENADAS_COMUNAS[comunaKey];
      
      if (!coordenadas) {
        console.log(`Coordenadas no encontradas para: ${item.comuna}`);
        return null;
      }
      
      const colorInfo = selectedLayer === 'zones' 
        ? getColorByZone(item.zona)
        : getColorByValidation(item.tipo_validacion);
      
      return (
        <Circle
          key={`${item.id}-${index}`}
          center={coordenadas.center}
          radius={coordenadas.radius}
          pathOptions={{
            color: colorInfo.color,
            fillColor: colorInfo.color,
            fillOpacity: selectedLayer === 'zones' ? 0.15 : 0.12,
            weight: 2
          }}
        >
          <Popup>
            <div className="text-black p-2">
              <h3 className="font-bold text-lg mb-2">{item.comuna}</h3>
              <p><strong>Región:</strong> {item.region}</p>
              <p><strong>Zona:</strong> {item.zona || 'Sin datos'}%</p>
              <p><strong>Tipo Validación:</strong> {item.tipo_validacion || 'Sin datos'}</p>
              <p><strong>Estado:</strong> {item.estado ? 'Activo' : 'Inactivo'}</p>
              <p><strong>Clasificación:</strong> {colorInfo.name}</p>
            </div>
          </Popup>
        </Circle>
      );
    }).filter(Boolean);
  }, [filteredData, selectedLayer]);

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
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
          {/* Validación por Carnet */}
          <div className="bg-white rounded-lg shadow-lg p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Validación por Carnet</p>
                <p className="text-3xl font-bold text-gray-600">{stats.validacionCarnet}</p>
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
              </div>
              <div className="w-8 h-8 bg-gray-300 rounded-full"></div>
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
                {/* Selector de Capa */}
                <div className="flex items-center gap-2">
                  <label className="text-white text-sm font-medium">tipo de vista mapa:</label>
                  <select
                    value={selectedLayer}
                    onChange={(e) => setSelectedLayer(e.target.value)}
                    className="px-3 py-2 border border-white border-opacity-30 rounded-lg text-black focus:outline-none focus:ring-2 focus:ring-white focus:ring-opacity-50 bg-white bg-opacity-90 shadow-sm text-sm"
                  >
                    <option value="zones">Zonas por Porcentaje</option>
                    <option value="validations">Tipos de Validación</option>
                  </select>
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
          <div className={`${isFullscreen ? 'fixed inset-0 z-50 bg-white p-4' : 'relative'}`}>
            {isFullscreen && (
              <div className="flex justify-between items-center mb-4">
                <h2 className="text-2xl font-bold text-gray-900">Mapa Inteligente - Pantalla Completa</h2>
                <div className="flex items-center gap-4">
                  <button
                    onClick={() => setShowFilters(!showFilters)}
                    className="bg-blue-600 hover:bg-blue-700 text-white font-bold py-2 px-4 rounded-lg transition duration-300 flex items-center gap-2"
                  >
                    <Funnel size={16} />
                    Filtros
                  </button>
                  
                  {/* Selector de tipo de vista */}
                  <div className="flex items-center gap-2">
                    <label className="text-sm font-medium text-gray-700">Tipo de vista mapa:</label>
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
            
            <div className={`${isFullscreen ? (showFilters ? 'h-[calc(100vh-280px)]' : (selectedRegion || selectedComuna) ? 'h-[calc(100vh-180px)]' : 'h-[calc(100vh-140px)]') : 'h-96'} ${isFullscreen ? 'rounded-lg' : 'rounded-b-lg'} overflow-hidden shadow-lg border border-gray-200 relative`}>

              {typeof window !== 'undefined' && (
                <MapContainer
                  key={mapKey}
                  center={[-33.4489, -70.6693]}
                  zoom={6}
                  style={{ height: '100%', width: '100%' }}
                  className="z-10"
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
                  <div className="w-3 h-3 rounded-full" style={{backgroundColor: 'rgba(144, 238, 144, 0.8)'}}></div>
                  <span>Validación por Carnet/Documento</span>
                </li>
                <li className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full" style={{backgroundColor: 'rgba(100, 149, 237, 0.8)'}}></div>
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
    </div>
  );
};

export default EjemploMapaInteligente;