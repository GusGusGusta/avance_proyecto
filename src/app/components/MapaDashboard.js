'use client';
import React, { useState, useEffect, useRef } from 'react';
import { MapContainer, TileLayer, Circle, Marker, Popup } from 'react-leaflet';
import L from 'leaflet';
import { Map, BarChart3, Filter, Eye, RefreshCw } from 'lucide-react';

// Configurar iconos de Leaflet
if (typeof window !== 'undefined') {
  delete L.Icon.Default.prototype._getIconUrl;
  L.Icon.Default.mergeOptions({
    iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
    iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
    shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
  });
}

const MapaDashboard = () => {
  const [comunas, setComunas] = useState([]);
  const [puntos, setPuntos] = useState([]);
  const [loading, setLoading] = useState(false);
  const [filtros, setFiltros] = useState({
    region: '',
    comuna: '',
    zona: '',
    servicio: ['hogar', 'movil', 'pymes'], // Todos activos por defecto
    estado_solicitud: ['solicitada', 'procesando', 'finalizada', 'cancelada'], // Todos activos por defecto
    tipo_punto: '',
    visible: true
  });
  const [filtrosAnteriores, setFiltrosAnteriores] = useState(null);
  const [isInitialLoad, setIsInitialLoad] = useState(true);
  const [mostrarComunas, setMostrarComunas] = useState(true);
  const [mostrarPuntos, setMostrarPuntos] = useState(true);
  const [estadisticas, setEstadisticas] = useState({
    totalComunas: 0,
    totalPuntos: 0,
    zonasCriticas: 0,
    zonasOptimas: 0,
    servicios: { hogar: 0, movil: 0, pymes: 0 },
    estados: { solicitada: 0, procesando: 0, finalizada: 0, cancelada: 0 }
  });
  const [regiones, setRegiones] = useState([]);
  const [comunasDisponibles, setComunasDisponibles] = useState([]);
  const mapRef = useRef(null);

  // Función para obtener datos de comunas con filtrado dinámico
  const fetchComunas = React.useCallback(async () => {
    try {
      const params = new URLSearchParams();
      
      // Aplicar filtros dinámicos
      if (filtros.region) {
        params.append('region', filtros.region);
      }
      if (filtros.comuna) {
        params.append('comuna', filtros.comuna);
      }
      if (filtros.zona) {
        params.append('zona', filtros.zona);
      }
      
      const response = await fetch(`/api/mapa/mapa_comunas?${params}`);
      if (response.ok) {
        const data = await response.json();
        setComunas(data);
        
        // Calcular estadísticas de zonas
        const zonasCriticas = data.filter(c => {
          const zona = parseFloat(c.zona?.replace('%', '') || 0);
          return zona <= 40;
        }).length;
        
        const zonasOptimas = data.filter(c => {
          const zona = parseFloat(c.zona?.replace('%', '') || 0);
          return zona >= 61;
        }).length;
        
        setEstadisticas(prev => ({
          ...prev,
          totalComunas: data.length,
          zonasCriticas,
          zonasOptimas
        }));
      }
    } catch (error) {
      console.error('Error al cargar comunas:', error);
    }
  }, [filtros.region, filtros.comuna, filtros.zona]);

  // Función para obtener datos de puntos con filtrado dinámico
  const fetchPuntos = React.useCallback(async () => {
    try {
      const params = new URLSearchParams();
      
      // Aplicar filtros dinámicos
      if (filtros.region) {
        params.append('region', filtros.region);
      }
      if (filtros.comuna) {
        params.append('comuna', filtros.comuna);
      }
      
      // Filtros de servicios
      if (Array.isArray(filtros.servicio) && filtros.servicio.length > 0) {
        filtros.servicio.forEach(s => params.append('servicio', s));
      }
      
      // Filtros de tipo de punto
      if (filtros.tipo_punto) {
        params.append('tipo_punto', filtros.tipo_punto);
      }
      
      // Filtros de estado de solicitud
      if (Array.isArray(filtros.estado_solicitud) && filtros.estado_solicitud.length > 0) {
        filtros.estado_solicitud.forEach(e => params.append('estado_solicitud', e));
      }
      
      // Filtro de visibilidad
      params.append('visible', filtros.visible);
      
      const response = await fetch(`/api/mapa/mapa_puntos?${params}`);
      if (response.ok) {
        const data = await response.json();
        setPuntos(data);
        
        // Calcular estadísticas de servicios y estados
        const servicios = { hogar: 0, movil: 0, pymes: 0 };
        const estados = { solicitada: 0, procesando: 0, finalizada: 0, cancelada: 0 };
        
        data.forEach(punto => {
          if (punto.servicio) {
            const servicio = punto.servicio.toLowerCase();
            if (servicios.hasOwnProperty(servicio)) {
              servicios[servicio]++;
            }
          }
          if (punto.estado_solicitud) {
            const estado = punto.estado_solicitud.toLowerCase();
            if (estados.hasOwnProperty(estado)) {
              estados[estado]++;
            }
          }
        });
        
        setEstadisticas(prev => ({ 
          ...prev, 
          totalPuntos: data.length,
          servicios,
          estados
        }));
      }
    } catch (error) {
      console.error('Error al cargar puntos:', error);
    }
  }, [filtros.region, filtros.comuna, filtros.servicio, filtros.tipo_punto, filtros.estado_solicitud, filtros.visible]);

  // Función para cargar regiones y comunas desde la API correcta
  const fetchRegionesYComunas = React.useCallback(async () => {
    try {
      const response = await fetch('/api/administracion/comunas');
      if (response.ok) {
        const data = await response.json();
        const regionesUnicas = Object.keys(data).sort();
        setRegiones(regionesUnicas);
        
        // Si hay una región seleccionada, cargar sus comunas
        if (filtros.region && data[filtros.region]) {
          setComunasDisponibles(data[filtros.region].sort());
        }
      }
    } catch (error) {
      console.error('Error al cargar regiones y comunas:', error);
    }
  }, [filtros.region]);

  // Función para cargar comunas por región
  const fetchComunasByRegion = React.useCallback(async (region) => {
    try {
      const response = await fetch('/api/administracion/comunas');
      if (response.ok) {
        const data = await response.json();
        if (data[region]) {
          setComunasDisponibles(data[region].sort());
        } else {
          setComunasDisponibles([]);
        }
      }
    } catch (error) {
      console.error('Error al cargar comunas:', error);
      setComunasDisponibles([]);
    }
  }, []);

  // Cargar regiones y comunas al inicio
  useEffect(() => {
    fetchRegionesYComunas();
  }, [fetchRegionesYComunas]);

  // Función para cargar datos con debounce mejorado
  const cargarDatos = React.useCallback(
    async (filtrosActuales) => {
      // Solo mostrar loading si hay cambios significativos
      const hayCambiosSignificativos = !filtrosAnteriores || 
        filtrosAnteriores.region !== filtrosActuales.region ||
        filtrosAnteriores.comuna !== filtrosActuales.comuna;
      
      if (hayCambiosSignificativos && !isInitialLoad) {
        setLoading(true);
      }
      
      try {
        await Promise.all([fetchComunas(), fetchPuntos()]);
        
        setFiltrosAnteriores(filtrosActuales);
        if (isInitialLoad) {
          setIsInitialLoad(false);
        }
      } catch (error) {
        console.error('Error al cargar datos:', error);
      } finally {
        if (hayCambiosSignificativos && !isInitialLoad) {
           setLoading(false);
         }
      }
    },
    [isInitialLoad, filtrosAnteriores, fetchComunas, fetchPuntos]
  );

  // Cargar datos iniciales con debounce para evitar parpadeo
  useEffect(() => {
    const timeoutId = setTimeout(() => {
      cargarDatos(filtros);
    }, isInitialLoad ? 0 : 500); // Sin delay en carga inicial, 500ms para filtros

    return () => clearTimeout(timeoutId);
  }, [filtros, cargarDatos, isInitialLoad]);

  // Función para centrar el mapa en una ubicación
  const centerMapOnLocation = (lat, lng, zoom = 10) => {
    if (mapRef.current) {
      mapRef.current.setView([lat, lng], zoom);
    }
  };

  // Manejar cambio de región con centrado mejorado
  const handleRegionChange = async (region) => {
    setFiltros(prev => ({ ...prev, region, comuna: '' }));
    setComunasDisponibles([]);
    if (region) {
      await fetchComunasByRegion(region);
      
      // Centrar mapa en la región seleccionada usando datos reales
      try {
        const response = await fetch(`/api/mapa/mapa_comunas?region=${encodeURIComponent(region)}`);
        if (response.ok) {
          const comunasRegion = await response.json();
          
          if (comunasRegion.length > 0) {
            const latPromedio = comunasRegion.reduce((sum, c) => sum + parseFloat(c.latitud), 0) / comunasRegion.length;
            const lngPromedio = comunasRegion.reduce((sum, c) => sum + parseFloat(c.longitud), 0) / comunasRegion.length;
            centerMapOnLocation(latPromedio, lngPromedio, 8);
          }
        }
      } catch (error) {
        console.error('Error al centrar mapa en región:', error);
        // Fallback a coordenadas predefinidas
        const regionCoordinates = {
          'Región Metropolitana de Santiago': [-33.4489, -70.6693],
          'Región de Valparaíso': [-33.0472, -71.6127],
          'Región del Biobío': [-36.8201, -73.0444],
          'Región de La Araucanía': [-38.9489, -72.3311],
          'Región de Los Lagos': [-41.4693, -72.9424]
        };
        
        const coords = regionCoordinates[region];
        if (coords) {
          centerMapOnLocation(coords[0], coords[1], 8);
        }
      }
    } else {
      // Volver a vista general de Chile
      centerMapOnLocation(-33.4489, -70.6693, 6);
    }
  };

  // Manejar cambio de comuna con centrado mejorado
  const handleComunaChange = async (nuevaComuna) => {
    setFiltros(prev => ({
      ...prev,
      comuna: nuevaComuna
    }));
    
    // Centrar mapa en la comuna seleccionada
    if (nuevaComuna && filtros.region && mapRef.current) {
      try {
        const response = await fetch(`/api/mapa/mapa_comunas?region=${encodeURIComponent(filtros.region)}&comuna=${encodeURIComponent(nuevaComuna)}`);
        if (response.ok) {
          const comunaData = await response.json();
          
          if (comunaData.length > 0) {
            const comuna = comunaData[0];
            centerMapOnLocation(parseFloat(comuna.latitud), parseFloat(comuna.longitud), 12);
          }
        }
      } catch (error) {
        console.error('Error al centrar mapa en comuna:', error);
      }
    } else if (!nuevaComuna && filtros.region && mapRef.current) {
      // Si se deselecciona comuna, volver a centrar en la región
      handleRegionChange(filtros.region);
    }
  };

  // Función para obtener color por zona
  const getColorByZone = (zona) => {
    if (!zona) return 'rgba(200, 200, 200, 0.6)';
    
    const zonaNum = parseFloat(zona.toString().replace('%', ''));
    
    if (zonaNum <= 20) return 'rgba(255, 99, 99, 0.6)';
    if (zonaNum <= 40) return 'rgba(255, 165, 0, 0.6)';
    if (zonaNum <= 60) return 'rgba(255, 255, 99, 0.6)';
    if (zonaNum <= 80) return 'rgba(144, 238, 144, 0.6)';
    return 'rgba(50, 205, 50, 0.6)';
  };

  // Función para crear icono personalizado por servicio
  const createServiceIcon = (servicio, color) => {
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
  };

  const handleRefresh = () => {
    fetchComunas();
    fetchPuntos();
  };

  return (
    <div className="flex flex-col h-full overflow-hidden">
      {/* Cabecera */}
      <div className="bg-white border-b border-gray-200 px-6 py-4 flex-shrink-0">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-black flex items-center gap-2">
              <Map className="w-6 h-6 text-blue-600" />
              Dashboard Mapa
            </h1>
            <p className="text-sm text-gray-600 mt-1">Dashboard de visualización geográfica de servicios</p>
          </div>
          
          {/* Información estadística en la cabecera */}
          <div className="flex gap-3">
            <div className="bg-blue-50 px-3 py-2 rounded-lg text-center">
              <div className="text-lg font-bold text-blue-600">{estadisticas.totalComunas}</div>
              <div className="text-xs text-black">Comunas</div>
            </div>
            <div className="bg-green-50 px-3 py-2 rounded-lg text-center">
              <div className="text-lg font-bold text-green-600">{estadisticas.totalPuntos}</div>
              <div className="text-xs text-black">Puntos</div>
            </div>
            <div className="bg-red-50 px-3 py-2 rounded-lg text-center">
              <div className="text-lg font-bold text-red-600">{estadisticas.zonasCriticas}</div>
              <div className="text-xs text-black">Z. Críticas</div>
            </div>
            <div className="bg-emerald-50 px-3 py-2 rounded-lg text-center">
              <div className="text-lg font-bold text-emerald-600">{estadisticas.zonasOptimas}</div>
              <div className="text-xs text-black">Z. Óptimas</div>
            </div>
            
            {/* Conteos de servicios */}
            <div className="bg-purple-50 px-3 py-2 rounded-lg text-center">
              <div className="text-xs text-black mb-1">Servicios</div>
              <div className="flex gap-1 text-xs">
                <span className="text-purple-600 font-semibold">H:{estadisticas.servicios.hogar}</span>
                <span className="text-purple-600 font-semibold">M:{estadisticas.servicios.movil}</span>
                <span className="text-purple-600 font-semibold">P:{estadisticas.servicios.pymes}</span>
              </div>
            </div>
            
            {/* Conteos de estados */}
            <div className="bg-orange-50 px-3 py-2 rounded-lg text-center">
              <div className="text-xs text-black mb-1">Estados</div>
              <div className="flex gap-1 text-xs">
                <span className="text-orange-600 font-semibold">S:{estadisticas.estados.solicitud}</span>
                <span className="text-orange-600 font-semibold">P:{estadisticas.estados['en proceso']}</span>
                <span className="text-orange-600 font-semibold">F:{estadisticas.estados.finalizada}</span>
                <span className="text-orange-600 font-semibold">C:{estadisticas.estados.cancelada}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
      
      {/* Contenedor del mapa y panel */}
      <div className="flex flex-1 overflow-hidden">
        {/* Mapa */}
        <div className="flex-1 relative" style={{ maxWidth: 'calc(100% - 288px)' }}>
          <MapContainer
            center={[-33.4489, -70.6693]} // Santiago, Chile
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
          {mostrarComunas && comunas.map((comuna) => (
            <Circle
              key={`comuna-${comuna.id}`}
              center={[comuna.latitud, comuna.longitud]}
              radius={comuna.radio}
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
          {mostrarPuntos && puntos.map((punto) => (
            <Marker
              key={`punto-${punto.id}`}
              position={[punto.latitud, punto.longitud]}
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
      </div>

        {/* Panel lateral derecho */}
        <div className="w-72 bg-white border-l border-gray-200 flex flex-col" style={{ minWidth: '288px' }}>
          {/* Header del panel */}
          <div className="p-4 border-b border-gray-200 flex-shrink-0">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold flex items-center gap-2 text-black">
                <Filter className="w-5 h-5" />
                Controles
              </h2>
              <button
                onClick={handleRefresh}
                className="p-2 text-gray-600 hover:text-blue-600 hover:bg-blue-50 rounded"
                title="Actualizar datos"
              >
                <RefreshCw className="w-4 h-4" />
              </button>
            </div>
          </div>
          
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
                className="w-full px-3 py-2 border border-gray-300 rounded text-sm"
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
                className="w-full px-3 py-2 border border-gray-300 rounded text-sm"
                disabled={!filtros.region}
              >
                <option value="">Todas las comunas</option>
                {comunasDisponibles.map(comuna => (
                  <option key={comuna} value={comuna}>{comuna}</option>
                ))}
              </select>
            </div>
            
            <div>
              <label className="block text-sm font-medium mb-2 text-black">Servicios</label>
              <div className="space-y-2">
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
                    />
                    <span className="text-sm text-black capitalize">{servicio === 'movil' ? 'Móvil' : servicio === 'pymes' ? 'Pymes' : 'Hogar'}</span>
                  </label>
                ))}
              </div>
            </div>
            
            <div>
              <label className="block text-sm font-medium mb-1 text-black">Tipo de Punto</label>
              <select
                value={filtros.tipo_punto}
                onChange={(e) => setFiltros(prev => ({ ...prev, tipo_punto: e.target.value }))}
                className="w-full px-3 py-2 border border-gray-300 rounded text-sm"
              >
                <option value="">Todos los tipos</option>
                <option value="cliente">Cliente</option>
                <option value="comercial">Comercial</option>
                <option value="residencial">Residencial</option>
                <option value="industrial">Industrial</option>
              </select>
            </div>
            
            <div>
              <label className="block text-sm font-medium mb-2 text-black">Estados de Solicitud</label>
              <div className="space-y-2">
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
                    />
                    <span className="text-sm text-black capitalize">
                      {estado === 'procesando' ? 'En Proceso' : estado.charAt(0).toUpperCase() + estado.slice(1)}
                    </span>
                  </label>
                ))}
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
          
          <div className="space-y-2">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={mostrarComunas}
                onChange={(e) => setMostrarComunas(e.target.checked)}
                className="rounded"
              />
              <span className="text-sm text-black">Mostrar Comunas</span>
            </label>
            
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={mostrarPuntos}
                onChange={(e) => setMostrarPuntos(e.target.checked)}
                className="rounded"
              />
              <span className="text-sm text-black">Mostrar Puntos de Interés</span>
            </label>
          </div>
        </div>

          </div>
          
          {loading && (
            <div className="absolute inset-0 bg-white bg-opacity-90 flex items-center justify-center z-50">
              <div className="text-center bg-white p-4 rounded-lg shadow-lg">
                <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-blue-600" />
                <p className="text-black text-sm">Actualizando...</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default MapaDashboard;