'use client';
import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import dynamic from 'next/dynamic';
import { Map, BarChart3, Filter, Eye, RefreshCw } from 'lucide-react';
import AuthGuard from '../../../components/AuthGuard';

// Importar componentes de mapa dinámicamente para evitar SSR
const MapContainer = dynamic(() => import('react-leaflet').then(mod => mod.MapContainer), { ssr: false });
const TileLayer = dynamic(() => import('react-leaflet').then(mod => mod.TileLayer), { ssr: false });
const Circle = dynamic(() => import('react-leaflet').then(mod => mod.Circle), { ssr: false });
const Marker = dynamic(() => import('react-leaflet').then(mod => mod.Marker), { ssr: false });
const Popup = dynamic(() => import('react-leaflet').then(mod => mod.Popup), { ssr: false });

// Loading component para mostrar mientras carga el mapa
const MapLoading = () => (
  <div className="flex-1 bg-gray-100 flex items-center justify-center">
    <div className="text-center">
      <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
      <p className="text-gray-600">Cargando mapa...</p>
    </div>
  </div>
);

// Componente principal del mapa
const MapaPage = () => {
  // Estados principales
  const [filtros, setFiltros] = useState({
    region: '',
    comuna: '',
    servicio: ['hogar', 'movil', 'pymes'],
    estado_solicitud: ['solicitada', 'procesando', 'finalizada', 'cancelada'],
    tipo_validacion: ['facial', 'preguntas'],
    tipo_punto: '',
    fecha_desde: '',
    fecha_hasta: '',
    mes_rapido: ''
  });

  const [mostrarComunas, setMostrarComunas] = useState(true);
  const [mostrarPuntos, setMostrarPuntos] = useState(true);
  const [isClient, setIsClient] = useState(false);
  
  // Datos originales (cargados una sola vez)
  const [todasLasComunas, setTodasLasComunas] = useState([]);
  const [todosLosPuntos, setTodosLosPuntos] = useState([]);
  const [regiones, setRegiones] = useState([]);
  const [comunasDisponibles, setComunasDisponibles] = useState([]);
  const [regionesComunas, setRegionesComunas] = useState({});
  
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  
  const mapRef = useRef(null);
  
  // Cargar todos los datos una sola vez al inicio
  const cargarTodosLosDatos = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    
    try {
      // Cargar regiones y comunas
      const regionesResponse = await fetch('/api/administracion/comunas');
      if (regionesResponse.ok) {
        const regionesData = await regionesResponse.json();
        const regionesUnicas = Object.keys(regionesData).sort();
        setRegiones(regionesUnicas);
        setRegionesComunas(regionesData);
      }
      
      // Cargar TODAS las comunas sin filtros
      const comunasResponse = await fetch('/api/admin_clientes/regiones-comunas');
      if (comunasResponse.ok) {
        const comunasData = await comunasResponse.json();
        setTodasLasComunas(comunasData);
      }
      
      // Cargar TODOS los puntos sin filtros
      const puntosResponse = await fetch('/api/mapa/mapa_puntos');
      if (puntosResponse.ok) {
        const puntosData = await puntosResponse.json();
        setTodosLosPuntos(puntosData);
      }
      
    } catch (error) {
      console.error('Error al cargar datos:', error);
      setError('Error al cargar los datos del mapa');
    } finally {
      setIsLoading(false);
    }
  }, []);
  
  // Filtrar datos en el frontend (sin llamadas a API)
  const comunasFiltradas = useMemo(() => {
    return todasLasComunas.filter(comuna => {
      if (filtros.region && comuna.region !== filtros.region) return false;
      if (filtros.comuna && comuna.comuna !== filtros.comuna) return false;
      
      // Filtro por tipo de validación
      if (filtros.tipo_validacion.length > 0) {
        const tipoValidacionComuna = comuna.tipo_validacion?.toLowerCase();
        if (!tipoValidacionComuna || !filtros.tipo_validacion.includes(tipoValidacionComuna)) return false;
      }
      
      return true;
    });
  }, [todasLasComunas, filtros.region, filtros.comuna, filtros.tipo_validacion]);
  
  const puntosFiltrados = useMemo(() => {
    return todosLosPuntos.filter(punto => {
      if (filtros.region && punto.region !== filtros.region) return false;
      if (filtros.comuna && punto.comuna !== filtros.comuna) return false;
      
      if (filtros.servicio.length > 0) {
        const serviciosPunto = punto.tipos_servicios ? punto.tipos_servicios.toLowerCase().split(',').map(s => s.trim()) : [punto.servicio?.toLowerCase()];
        const tieneServicio = filtros.servicio.some(s => serviciosPunto.includes(s));
        if (!tieneServicio) return false;
      }
      
      if (filtros.tipo_punto && punto.tipo_punto !== filtros.tipo_punto) return false;
      
      if (filtros.estado_solicitud.length > 0) {
        const estadoPunto = punto.estado_solicitud?.toLowerCase();
        // Mapear 'activo' a 'solicitada' para compatibilidad
        const estadoMapeado = estadoPunto === 'activo' ? 'solicitada' : estadoPunto;
        if (!filtros.estado_solicitud.includes(estadoMapeado)) return false;
      }
      
      // Filtro por fechas
      if (filtros.fecha_desde || filtros.fecha_hasta) {
        const fechaCreacion = punto.created_at ? new Date(punto.created_at) : null;
        if (!fechaCreacion) return false;
        
        const fechaCreacionStr = fechaCreacion.toISOString().split('T')[0];
        
        if (filtros.fecha_desde && fechaCreacionStr < filtros.fecha_desde) return false;
        if (filtros.fecha_hasta && fechaCreacionStr > filtros.fecha_hasta) return false;
      }
      
      return true;
    });
  }, [todosLosPuntos, filtros]);
  
  // Estadísticas calculadas basadas en datos filtrados
  const estadisticas = useMemo(() => {
    const zonasCriticas = comunasFiltradas.filter(c => {
      const zona = parseFloat(c.porcentaje_cobertura?.replace('%', '') || 0);
      return zona <= 40;
    }).length;
    
    const zonasOptimas = comunasFiltradas.filter(c => {
      const zona = parseFloat(c.porcentaje_cobertura?.replace('%', '') || 0);
      return zona >= 61;
    }).length;
    
    const servicios = { hogar: 0, movil: 0, pymes: 0 };
    const estados = { solicitada: 0, procesando: 0, finalizada: 0, cancelada: 0 };
    
    puntosFiltrados.forEach(punto => {
      if (punto.tipos_servicios) {
        const serviciosPunto = punto.tipos_servicios.toLowerCase().split(',').map(s => s.trim());
        serviciosPunto.forEach(servicio => {
          if (servicios.hasOwnProperty(servicio)) {
            servicios[servicio]++;
          }
        });
      } else if (punto.servicio) {
        const servicio = punto.servicio.toLowerCase();
        if (servicios.hasOwnProperty(servicio)) {
          servicios[servicio]++;
        }
      }
      
      if (punto.estado_solicitud) {
        const estado = punto.estado_solicitud.toLowerCase();
        // Mapear 'activo' a 'solicitada' para compatibilidad
        const estadoMapeado = estado === 'activo' ? 'solicitada' : estado;
        if (estados.hasOwnProperty(estadoMapeado)) {
          estados[estadoMapeado]++;
        }
      }
    });
    
    return {
      totalComunas: comunasFiltradas.length,
      totalPuntos: puntosFiltrados.length,
      zonasCriticas,
      zonasOptimas,
      servicios,
      estados
    };
  }, [comunasFiltradas, puntosFiltrados]);





  // Función para obtener color por zona
  const getColorByZone = useCallback((zona) => {
    if (!zona) return 'rgba(200, 200, 200, 0.6)';
    
    const zonaNum = parseFloat(zona.toString().replace('%', ''));
    
    if (zonaNum <= 20) return 'rgba(255, 99, 99, 0.6)';
    if (zonaNum <= 40) return 'rgba(255, 165, 0, 0.6)';
    if (zonaNum <= 60) return 'rgba(255, 255, 99, 0.6)';
    if (zonaNum <= 80) return 'rgba(144, 238, 144, 0.6)';
    return 'rgba(50, 205, 50, 0.6)';
  }, []);
  
  // Función para centrar el mapa
  const centerMapOnLocation = useCallback((lat, lng, zoom = 10) => {
    if (mapRef.current) {
      mapRef.current.setView([lat, lng], zoom);
    }
  }, []);

  // Función para cargar comunas por región (solo actualiza el estado local)
  const actualizarComunasDisponibles = useCallback((region) => {
    if (region && regionesComunas[region]) {
      setComunasDisponibles(regionesComunas[region].sort());
    } else {
      setComunasDisponibles([]);
    }
  }, [regionesComunas]);
  
  // Manejar cambio de región (sin llamadas a API)
  const handleRegionChange = useCallback((region) => {
    setFiltros(prev => ({ ...prev, region, comuna: '' }));
    actualizarComunasDisponibles(region);
    
    // Centrar mapa en la región usando datos ya cargados
    if (region && todasLasComunas.length > 0) {
      const comunasRegion = todasLasComunas.filter(c => 
        c.region === region && 
        c.latitud != null && 
        c.longitud != null && 
        !isNaN(parseFloat(c.latitud)) && 
        !isNaN(parseFloat(c.longitud))
      );
      if (comunasRegion.length > 0) {
        const latPromedio = comunasRegion.reduce((sum, c) => sum + parseFloat(c.latitud), 0) / comunasRegion.length;
        const lngPromedio = comunasRegion.reduce((sum, c) => sum + parseFloat(c.longitud), 0) / comunasRegion.length;
        centerMapOnLocation(latPromedio, lngPromedio, 8);
      }
    } else {
      centerMapOnLocation(-33.4489, -70.6693, 6);
    }
  }, [todasLasComunas, actualizarComunasDisponibles, centerMapOnLocation]);
  
  // Manejar cambio de comuna (sin llamadas a API)
  const handleComunaChange = useCallback((nuevaComuna) => {
    setFiltros(prev => ({ ...prev, comuna: nuevaComuna }));
    
    if (nuevaComuna && filtros.region && todasLasComunas.length > 0) {
      const comuna = todasLasComunas.find(c => 
        c.region === filtros.region && 
        c.comuna === nuevaComuna &&
        c.latitud != null && 
        c.longitud != null && 
        !isNaN(parseFloat(c.latitud)) && 
        !isNaN(parseFloat(c.longitud))
      );
      if (comuna) {
        centerMapOnLocation(parseFloat(comuna.latitud), parseFloat(comuna.longitud), 12);
      }
    } else if (!nuevaComuna && filtros.region) {
      handleRegionChange(filtros.region);
    }
  }, [filtros.region, todasLasComunas, centerMapOnLocation, handleRegionChange]);

  // Función para crear iconos personalizados
  const createServiceIcon = useCallback((servicio, color) => {
    let iconHtml = '';
    
    switch (servicio?.toLowerCase()) {
      case 'hogar':
        iconHtml = `
          <div style="background-color: ${color}; width: 24px; height: 24px; border-radius: 4px; border: 2px solid white; box-shadow: 0 2px 4px rgba(0,0,0,0.3); display: flex; align-items: center; justify-content: center;">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="white">
              <path d="M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z"/>
            </svg>
          </div>
        `;
        break;
      case 'movil':
      case 'móvil':
        iconHtml = `
          <div style="background-color: ${color}; width: 24px; height: 24px; border-radius: 4px; border: 2px solid white; box-shadow: 0 2px 4px rgba(0,0,0,0.3); display: flex; align-items: center; justify-content: center;">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="white">
              <path d="M17 2H7c-1.1 0-2 .9-2 2v16c0 1.1.9 2 2 2h10c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm0 14H7V6h10v10z"/>
            </svg>
          </div>
        `;
        break;
      case 'pymes':
        iconHtml = `
          <div style="background-color: ${color}; width: 24px; height: 24px; border-radius: 4px; border: 2px solid white; box-shadow: 0 2px 4px rgba(0,0,0,0.3); display: flex; align-items: center; justify-content: center;">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="white">
              <path d="M12 7V3H2v18h20V7H12zM6 19H4v-2h2v2zm0-4H4v-2h2v2zm0-4H4V9h2v2zm0-4H4V5h2v2zm4 12H8v-2h2v2zm0-4H8v-2h2v2zm0-4H8V9h2v2zm0-4H8V5h2v2zm10 12h-8v-2h2v-2h-2v-2h2v-2h-2V9h8v10zm-2-8h-2v2h2v-2zm0 4h-2v2h2v-2z"/>
            </svg>
          </div>
        `;
        break;
      default:
        iconHtml = `
          <div style="background-color: ${color}; width: 20px; height: 20px; border-radius: 50%; border: 2px solid white; box-shadow: 0 2px 4px rgba(0,0,0,0.3);"></div>
        `;
    }
    
    return L.divIcon({
      className: 'custom-marker',
      html: iconHtml,
      iconSize: [24, 24],
      iconAnchor: [12, 12]
    });
  }, []);

  // Funciones para convertir formatos de fecha
  const convertToDisplayFormat = (dateString) => {
    if (!dateString) return '';
    // Si ya está en formato DD-MM-YYYY, devolverlo tal como está
    if (dateString.includes('-') && dateString.split('-')[0].length === 2) {
      return dateString;
    }
    // Si está en formato YYYY-MM-DD, convertir a DD-MM-YYYY
    const [year, month, day] = dateString.split('-');
    return `${day}-${month}-${year}`;
  };

  const convertToInputFormat = (dateString) => {
    if (!dateString) return '';
    // Si está en formato DD-MM-YYYY, convertir a YYYY-MM-DD
    if (dateString.includes('-') && dateString.split('-')[0].length === 2) {
      const [day, month, year] = dateString.split('-');
      return `${year}-${month}-${day}`;
    }
    // Si ya está en formato YYYY-MM-DD, devolverlo tal como está
    return dateString;
  };

  // Función para manejar búsqueda rápida por mes
  const handleMesRapidoChange = useCallback((e) => {
    const mes = e.target.value;
    setFiltros(prev => ({ ...prev, mes_rapido: mes }));
    
    if (mes) {
      const año = new Date().getFullYear();
      const fechaInicio = `01-${mes}-${año}`;
      const ultimoDiaDelMes = new Date(año, parseInt(mes), 0).getDate();
      const fechaFin = `${ultimoDiaDelMes.toString().padStart(2, '0')}-${mes}-${año}`;
      
      setFiltros(prev => ({
        ...prev,
        fecha_desde: fechaInicio,
        fecha_hasta: fechaFin,
        mes_rapido: mes
      }));
    }
  }, []);

  // Función para refrescar datos (recargar todo desde el servidor)
  const handleRefresh = useCallback(() => {
    cargarTodosLosDatos();
  }, [cargarTodosLosDatos]);

  // Inicialización del cliente
  useEffect(() => {
    setIsClient(true);
  }, []);

  // Inicialización de datos solo en el cliente
  useEffect(() => {
    if (isClient) {
      // Configurar iconos de Leaflet solo en el cliente
      const L = require('leaflet');
      require('leaflet/dist/leaflet.css');
      
      delete L.Icon.Default.prototype._getIconUrl;
      L.Icon.Default.mergeOptions({
        iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
        iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
        shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
      });
      
      cargarTodosLosDatos();
    }
  }, [isClient, cargarTodosLosDatos]);

  // Efecto para actualizar comunas disponibles cuando cambian los datos o la región
  useEffect(() => {
    if (filtros.region) {
      actualizarComunasDisponibles(filtros.region);
    }
  }, [filtros.region, regionesComunas, actualizarComunasDisponibles]);

  return (
    <AuthGuard>
      <div className="flex flex-col h-screen overflow-hidden">
        {/* Cabecera - Todo en una sola fila horizontal */}
        <div className="bg-white border-b border-gray-200 px-6 py-4 flex-shrink-0">
          <div className="flex items-center justify-between gap-4">
            {/* Título y subtítulo */}
            <div className="flex-shrink-0">
              <h1 className="text-xl font-bold text-black flex items-center gap-2">
                <Map className="w-5 h-5 text-blue-600" />
                Dashboard Mapa
              </h1>
              <p className="text-xs text-gray-600">Dashboard de visualización geográfica de servicios</p>
            </div>
            
            {/* Estadísticas en el centro */}
            <div className="flex items-center gap-3 flex-1 justify-center">
              <div className="bg-blue-50 px-2 py-1 rounded text-center">
                <div className="text-sm font-bold text-blue-600">{estadisticas.totalComunas}</div>
                <div className="text-xs text-black">Comunas</div>
              </div>
              <div className="bg-green-50 px-2 py-1 rounded text-center">
                <div className="text-sm font-bold text-green-600">{estadisticas.totalPuntos}</div>
                <div className="text-xs text-black">Puntos</div>
              </div>
              <div className="bg-red-50 px-2 py-1 rounded text-center">
                <div className="text-sm font-bold text-red-600">{estadisticas.zonasCriticas}</div>
                <div className="text-xs text-black">Z. Críticas</div>
              </div>
              <div className="bg-emerald-50 px-2 py-1 rounded text-center">
                <div className="text-sm font-bold text-emerald-600">{estadisticas.zonasOptimas}</div>
                <div className="text-xs text-black">Z. Óptimas</div>
              </div>
              <div className="bg-purple-50 px-2 py-1 rounded text-center">
                <div className="text-xs text-black mb-1">Servicios</div>
                <div className="flex gap-1 text-xs">
                  <span className="text-purple-600 font-semibold">H:{estadisticas.servicios.hogar}</span>
                  <span className="text-purple-600 font-semibold">M:{estadisticas.servicios.movil}</span>
                  <span className="text-purple-600 font-semibold">P:{estadisticas.servicios.pymes}</span>
                </div>
              </div>
              <div className="bg-orange-50 px-2 py-1 rounded text-center">
                <div className="text-xs text-black mb-1">Estados</div>
                <div className="flex gap-1 text-xs">
                  <span className="text-orange-600 font-semibold">S:{estadisticas.estados.solicitada}</span>
                  <span className="text-orange-600 font-semibold">P:{estadisticas.estados.procesando}</span>
                  <span className="text-orange-600 font-semibold">F:{estadisticas.estados.finalizada}</span>
                  <span className="text-orange-600 font-semibold">C:{estadisticas.estados.cancelada}</span>
                </div>
              </div>
            </div>
            
            {/* Controles y botón refrescar */}
            <div className="flex items-center gap-3 flex-shrink-0">
              <h2 className="text-sm font-bold flex items-center gap-1 text-black">
                <Filter className="w-4 h-4" />
                Controles
              </h2>
              <button
                onClick={handleRefresh}
                className="bg-blue-500 hover:bg-blue-600 disabled:bg-blue-300 text-white px-3 py-1.5 rounded-lg transition-colors duration-200 flex items-center gap-2 text-sm"
                disabled={isLoading}
              >
                <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
                {isLoading ? 'Actualizando...' : 'Refrescar'}
              </button>
            </div>
          </div>
        </div>
        
        {/* Contenedor del mapa y panel */}
        <div className="flex flex-1 overflow-hidden">
          {/* Mapa */}
          <div className="flex-1 relative" style={{ maxWidth: 'calc(100% - 288px)' }}>
            {!isClient ? (
              <MapLoading />
            ) : (
              <MapContainer
              center={[-33.4489, -70.6693]}
              zoom={6}
              style={{ height: '85vh', width: '100%' }}
              ref={mapRef}
              zoomControl={false}
            >
              {/* Leyenda en la esquina inferior izquierda */}
              <div className="absolute bottom-4 left-4 bg-white bg-opacity-95 p-3 rounded-lg shadow-lg z-[1000] max-w-xs">
                <h3 className="font-semibold mb-2 flex items-center gap-2 text-black text-sm">
                  <BarChart3 className="w-4 h-4" />
                  Leyenda de Zonas
                </h3>
                <div className="space-y-1 text-xs">
                  <div className="flex items-center gap-2">
                    <div className="w-3 h-3 rounded" style={{ backgroundColor: 'rgba(255, 99, 99, 0.6)' }}></div>
                    <span className="text-black">Crítica (0-20%)</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="w-3 h-3 rounded" style={{ backgroundColor: 'rgba(255, 165, 0, 0.6)' }}></div>
                    <span className="text-black">Limitada (21-40%)</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="w-3 h-3 rounded" style={{ backgroundColor: 'rgba(255, 255, 99, 0.6)' }}></div>
                    <span className="text-black">Moderada (41-60%)</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="w-3 h-3 rounded" style={{ backgroundColor: 'rgba(144, 238, 144, 0.6)' }}></div>
                    <span className="text-black">Buena (61-80%)</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="w-3 h-3 rounded" style={{ backgroundColor: 'rgba(50, 205, 50, 0.6)' }}></div>
                    <span className="text-black">Excelente (81-100%)</span>
                  </div>
                </div>
              </div>
              
              <TileLayer
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
              />
              
              {/* Círculos de comunas */}
              {mostrarComunas && comunasFiltradas
                .filter(comuna => 
                  comuna.latitud != null && 
                  comuna.longitud != null && 
                  !isNaN(parseFloat(comuna.latitud)) && 
                  !isNaN(parseFloat(comuna.longitud))
                )
                .map((comuna) => (
                <Circle
                  key={`comuna-${comuna.id}`}
                  center={[parseFloat(comuna.latitud), parseFloat(comuna.longitud)]}
                  radius={comuna.radio || 1000}
                  pathOptions={{
                    color: getColorByZone(comuna.zona),
                    fillColor: getColorByZone(comuna.zona),
                    fillOpacity: 0.3,
                    weight: 2
                  }}
                >
                  <Popup>
                    <div className="p-2">
                      <h3 className="font-bold text-lg">{comuna.comuna}</h3>
                      <p><strong>Región:</strong> {comuna.region}</p>
                      <p><strong>Zona:</strong> {comuna.zona || 'Sin datos'}%</p>
                      <p><strong>Radio:</strong> {comuna.radio}m</p>
                      <p><strong>Tipo Validación:</strong> {comuna.tipo_validacion || 'N/A'}</p>
                    </div>
                  </Popup>
                </Circle>
              ))}
              
              {/* Marcadores de puntos de interés */}
              {mostrarPuntos && puntosFiltrados
                .filter(punto => 
                  punto.latitud != null && 
                  punto.longitud != null && 
                  !isNaN(parseFloat(punto.latitud)) && 
                  !isNaN(parseFloat(punto.longitud))
                )
                .map((punto) => (
                <Marker
                  key={`punto-${punto.id}`}
                  position={[parseFloat(punto.latitud), parseFloat(punto.longitud)]}
                  icon={createServiceIcon(punto.servicio, punto.color)}
                >
                  <Popup>
                    <div className="p-2">
                      <h3 className="font-bold text-lg">{punto.titulo}</h3>
                      <p><strong>Cliente:</strong> {punto.cliente || 'N/A'}</p>
                      <p><strong>RUT:</strong> {punto.rut_cliente}</p>
                      <p><strong>Servicio:</strong> {punto.servicio || 'N/A'}</p>
                      <p><strong>Comuna:</strong> {punto.comuna}</p>
                      <p><strong>Región:</strong> {punto.region}</p>
                      <p><strong>Estado:</strong> {punto.estado_solicitud}</p>
                      {punto.descripcion && (
                        <p><strong>Descripción:</strong> {punto.descripcion}</p>
                      )}
                    </div>
                  </Popup>
                </Marker>
              ))}
            </MapContainer>
            )}
          </div>

          {/* Panel lateral derecho */}
          <div className="w-72 bg-white border-l border-gray-200 flex flex-col" style={{ minWidth: '288px', maxHeight: '83vh' }}>
            {/* Header del panel */}
            
            
            {/* Contenido con scroll */}
            <div className="flex-1 overflow-y-auto">
              {/* Filtros */}
              <div className="p-4 border-b border-gray-200">
                <h3 className="font-semibold mb-3 flex items-center gap-2 text-black">
                  <Filter className="w-4 h-4" />
                  Filtros
                </h3>
                
                <div className="space-y-3">
                  <div>
                    <label className="block text-sm font-medium mb-1 text-black">Región</label>
                    <select
                      value={filtros.region}
                      onChange={(e) => handleRegionChange(e.target.value)}
                      className="text-black w-full px-3 py-2 border border-gray-300 rounded text-sm"
                      disabled={isLoading}
                    >
                      <option value="">Todas las regiones</option>
                      {regiones.map(region => (
                        <option key={region} value={region}>{region}</option>
                      ))}
                    </select>
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium mb-1 text-black">Comuna</label>
                    <select
                      value={filtros.comuna}
                      onChange={(e) => handleComunaChange(e.target.value)}
                      className="text-black w-full px-3 py-2 border border-gray-300 rounded text-sm"
                      disabled={!filtros.region || isLoading}
                    >
                      <option value="">Todas las comunas</option>
                      {comunasDisponibles.map(comuna => (
                        <option key={comuna} value={comuna}>{comuna}</option>
                      ))}
                    </select>
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium mb-2 text-black">Servicios</label>
                    <div className="grid grid-cols-3 gap-2">
                      {['hogar', 'movil', 'pymes'].map(servicio => (
                        <label key={servicio} className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={filtros.servicio.includes(servicio)}
                            onChange={(e) => {
                              if (e.target.checked) {
                                setFiltros(prev => ({
                                  ...prev,
                                  servicio: [...prev.servicio, servicio]
                                }));
                              } else {
                                setFiltros(prev => ({
                                  ...prev,
                                  servicio: prev.servicio.filter(s => s !== servicio)
                                }));
                              }
                            }}
                            className="rounded"
                            disabled={isLoading}
                          />
                          <span className="text-sm text-black capitalize">
                            {servicio === 'movil' ? 'Móvil' : servicio === 'pymes' ? 'Pymes' : 'Hogar'}
                          </span>
                        </label>
                      ))}
                    </div>
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium mb-2 text-black">Tipo de Validación</label>
                    <div className="grid grid-cols-2 gap-2">
                      {['facial', 'preguntas'].map(tipo => (
                        <label key={tipo} className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={filtros.tipo_validacion.includes(tipo)}
                            onChange={(e) => {
                              if (e.target.checked) {
                                setFiltros(prev => ({
                                  ...prev,
                                  tipo_validacion: [...prev.tipo_validacion, tipo]
                                }));
                              } else {
                                setFiltros(prev => ({
                                  ...prev,
                                  tipo_validacion: prev.tipo_validacion.filter(t => t !== tipo)
                                }));
                              }
                            }}
                            className="rounded"
                            disabled={isLoading}
                          />
                          <span className="text-sm text-black capitalize">
                            {tipo === 'facial' ? 'Facial' : 'Preguntas'}
                          </span>
                        </label>
                      ))}
                    </div>
                  </div>
                  
                  {/* <div>
                    <label className="block text-sm font-medium mb-1 text-black">Tipo de Punto</label>
                    <select
                      value={filtros.tipo_punto}
                      onChange={(e) => setFiltros(prev => ({ ...prev, tipo_punto: e.target.value }))}
                      className="text-black w-full px-3 py-2 border border-gray-300 rounded text-sm"
                      disabled={isLoading}
                    >
                      <option value="">Todos los tipos</option>
                      <option value="cliente">Cliente</option>
                      <option value="comercial">Comercial</option>
                      <option value="residencial">Residencial</option>
                      <option value="industrial">Industrial</option>
                    </select>
                  </div> */}
                  
                  <div>
                    <label className="block text-sm font-medium mb-2 text-black">Estados de Solicitud</label>
                    <div className="grid grid-cols-2 gap-2">
                      {['solicitada', 'procesando', 'finalizada', 'cancelada'].map(estado => (
                        <label key={estado} className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={filtros.estado_solicitud.includes(estado)}
                            onChange={(e) => {
                              if (e.target.checked) {
                                setFiltros(prev => ({
                                  ...prev,
                                  estado_solicitud: [...prev.estado_solicitud, estado]
                                }));
                              } else {
                                setFiltros(prev => ({
                                  ...prev,
                                  estado_solicitud: prev.estado_solicitud.filter(s => s !== estado)
                                }));
                              }
                            }}
                            className="rounded"
                            disabled={isLoading}
                          />
                          <span className="text-sm text-black capitalize">
                            {estado === 'procesando' ? 'En Proceso' : estado.charAt(0).toUpperCase() + estado.slice(1)}
                          </span>
                        </label>
                      ))}
                    </div>
                  </div>
                  
                  {/* Filtro de fechas */}
                  <div>
                    <label className="block text-sm font-medium mb-2 text-black">Filtro por Fecha</label>
                    <div className="space-y-2">
                      <div>
                        <label className="block text-xs text-gray-600 mb-1">Fecha Desde</label>
                        <input
                          type="date"
                          value={convertToInputFormat(filtros.fecha_desde)}
                          onChange={(e) => setFiltros(prev => ({ ...prev, fecha_desde: convertToDisplayFormat(e.target.value) }))}
                          className="text-black w-full px-2 py-1.5 border border-gray-300 rounded text-sm"
                          disabled={isLoading}
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-gray-600 mb-1">Fecha Hasta</label>
                        <input
                          type="date"
                          value={convertToInputFormat(filtros.fecha_hasta)}
                          onChange={(e) => setFiltros(prev => ({ ...prev, fecha_hasta: convertToDisplayFormat(e.target.value) }))}
                          className="text-black w-full px-2 py-1.5 border border-gray-300 rounded text-sm"
                          disabled={isLoading}
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-gray-600 mb-1">Búsqueda Rápida por Mes</label>
                        <select
                          value={filtros.mes_rapido}
                          onChange={handleMesRapidoChange}
                          className="text-black w-full px-2 py-1.5 border border-gray-300 rounded text-sm"
                          disabled={isLoading}
                        >
                          <option value="">Seleccionar mes...</option>
                          <option value="01">Enero</option>
                          <option value="02">Febrero</option>
                          <option value="03">Marzo</option>
                          <option value="04">Abril</option>
                          <option value="05">Mayo</option>
                          <option value="06">Junio</option>
                          <option value="07">Julio</option>
                          <option value="08">Agosto</option>
                          <option value="09">Septiembre</option>
                          <option value="10">Octubre</option>
                          <option value="11">Noviembre</option>
                          <option value="12">Diciembre</option>
                        </select>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Controles de visualización */}
              <div className="p-4 border-b border-gray-200">
                <h3 className="font-semibold mb-3 flex items-center gap-2 text-black">
                  <Eye className="w-4 h-4" />
                  Visualización
                </h3>
                
                <div className="grid grid-cols-2 gap-2">
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={mostrarComunas}
                      onChange={(e) => setMostrarComunas(e.target.checked)}
                      className="rounded"
                      disabled={isLoading}
                    />
                    <span className="text-sm text-black">Comunas</span>
                  </label>
                  
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={mostrarPuntos}
                      onChange={(e) => setMostrarPuntos(e.target.checked)}
                      className="rounded"
                      disabled={isLoading}
                    />
                    <span className="text-sm text-black">Puntos</span>
                  </label>
                </div>
              </div>

              {/* Enlaces de administración */}
              <div className="p-4">
                <h3 className="font-semibold mb-3 flex items-center gap-2 text-black">
                  <Map className="w-4 h-4" />
                  Administración
                </h3>
                
                <div className="grid grid-cols-2 gap-2">
                  <a
                    href="/administracion/mapa-puntos-interes"
                    className="block w-full text-left px-3 py-2 text-sm text-blue-600 hover:bg-blue-50 rounded transition-colors"
                  >
                    Puntos
                  </a>
                  <a
                    href="/administracion/mapa-comunas-coordenadas"
                    className="block w-full text-left px-3 py-2 text-sm text-blue-600 hover:bg-blue-50 rounded transition-colors"
                  >
                    Zonas
                  </a>
                </div>
              </div>
            </div>
            
            {/* Indicador de carga */}
            {isLoading && (
              <div className="absolute inset-0 bg-white bg-opacity-90 flex items-center justify-center z-50">
                <div className="text-center bg-white p-4 rounded-lg shadow-lg">
                  <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-blue-600" />
                  <p className="text-black text-sm">Actualizando...</p>
                </div>
              </div>
            )}
          </div>
        </div>
        
        {/* Mensaje de error */}
        {error && (
          <div className="fixed bottom-4 right-4 bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded z-50">
            <span className="block sm:inline">{error}</span>
            <button
              onClick={() => setError(null)}
              className="float-right pl-4 text-red-500 hover:text-red-700"
            >
              ×
            </button>
          </div>
        )}
      </div>
    </AuthGuard>
  );
};

export default MapaPage;