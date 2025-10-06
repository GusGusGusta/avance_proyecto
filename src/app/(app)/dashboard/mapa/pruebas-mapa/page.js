'use client';

import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import dynamic from 'next/dynamic';
import AuthGuard from '../../../../components/AuthGuard';

// Importar componentes de mapa dinámicamente para evitar SSR
const MapContainer = dynamic(() => import('react-leaflet').then(mod => mod.MapContainer), { ssr: false });
const TileLayer = dynamic(() => import('react-leaflet').then(mod => mod.TileLayer), { ssr: false });
const GeoJSON = dynamic(() => import('react-leaflet').then(mod => mod.GeoJSON), { ssr: false });
const Circle = dynamic(() => import('react-leaflet').then(mod => mod.Circle), { ssr: false });
const Marker = dynamic(() => import('react-leaflet').then(mod => mod.Marker), { ssr: false });
const Popup = dynamic(() => import('react-leaflet').then(mod => mod.Popup), { ssr: false });
const Polyline = dynamic(() => import('react-leaflet').then(mod => mod.Polyline), { ssr: false });
import { 
  MapPin, 
  Filter, 
  RefreshCw, 
  Eye, 
  Edit3, 
  X, 
  Save, 
  Layers, 
  BarChart3,
  Trash2,
  Plus
} from 'lucide-react';

// Loading component para mostrar mientras carga el mapa
const MapLoading = () => (
  <div className="flex-1 bg-gray-100 flex items-center justify-center">
    <div className="text-center">
      <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
      <p className="text-gray-600">Cargando mapa...</p>
    </div>
  </div>
);

const PruebasMapaPage = () => {
  // Estados principales
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const [isClient, setIsClient] = useState(false);
  const mapRef = useRef(null);
  
  // Estados de datos
  const [geoJsonData, setGeoJsonData] = useState(null);
  const [todasLasComunas, setTodasLasComunas] = useState([]);
  const [todosLosPuntos, setTodosLosPuntos] = useState([]);
  const [regiones, setRegiones] = useState([]);
  const [regionesComunas, setRegionesComunas] = useState({});
  const [comunasDisponibles, setComunasDisponibles] = useState([]);
  
  // Estados de filtros
  const [filtros, setFiltros] = useState({
    region: '',
    comuna: '',
    tipo_validacion: [],
    servicio: [],
    estado_solicitud: [],
    fecha_desde: '',
    fecha_hasta: '',
    mes_rapido: ''
  });
  
  // Estados de visualización
  const [mostrarComunas, setMostrarComunas] = useState(true);
  const [mostrarPuntos, setMostrarPuntos] = useState(true);
  const [mostrarLimitaciones, setMostrarLimitaciones] = useState(true);
  
  // Estados de edición - SIMPLIFICADOS
  const [modoEdicion, setModoEdicion] = useState(false);
  const [comunaSeleccionada, setComunaSeleccionada] = useState(null);
  const [poligonoEditando, setPoligonoEditando] = useState(null);
  const [verticesEditables, setVerticesEditables] = useState([]);
  const [cambiosPendientes, setCambiosPendientes] = useState(false);
  const [coordenadasOriginales, setCoordenadasOriginales] = useState(null);
  const [verticeArrastrando, setVerticeArrastrando] = useState(null);
  const [lineaPreview, setLineaPreview] = useState(null);
  
  // Estados para edición avanzada
  const [verticesSeleccionados, setVerticesSeleccionados] = useState(new Set());
  const [modoSeleccionMultiple, setModoSeleccionMultiple] = useState(false);
  const [arrastreGrupal, setArrastreGrupal] = useState(false);
  const [puntoInicialArrastre, setPuntoInicialArrastre] = useState(null);
  
  // Referencias para optimización y control de arrastre
  const debounceTimeoutRef = useRef(null);
  const lastUpdateTimeRef = useRef(0);
  const arrastreActivoRef = useRef(false);
  const verticeArrastrandoRef = useRef(null);
  
  // Estados de control de renderizado
  const [forceRender, setForceRender] = useState(0);
  
  // Función para limpiar caché del GeoJSON
  const limpiarCacheGeoJSON = useCallback(() => {
    try {
      localStorage.removeItem('geojson_comunas_optimizado');
      localStorage.removeItem('geojson_comunas_optimizado_timestamp');
      localStorage.removeItem('geojson_version');
      console.log('🧹 Caché del GeoJSON limpiado');
      alert('✅ Caché limpiado. La próxima carga será desde el servidor.');
    } catch (error) {
      console.error('❌ Error al limpiar caché:', error);
      alert('❌ Error al limpiar caché: ' + error.message);
    }
  }, []);
  
  // Función para calcular distancia de un punto a un segmento de línea
  const calcularDistanciaPuntoASegmento = useCallback((punto, p1, p2) => {
    const [px, py] = punto;
    const [x1, y1] = p1;
    const [x2, y2] = p2;
    
    const A = px - x1;
    const B = py - y1;
    const C = x2 - x1;
    const D = y2 - y1;
    
    const dot = A * C + B * D;
    const lenSq = C * C + D * D;
    
    if (lenSq === 0) {
      // p1 y p2 son el mismo punto
      return Math.sqrt(A * A + B * B);
    }
    
    let param = dot / lenSq;
    
    let xx, yy;
    
    if (param < 0) {
      xx = x1;
      yy = y1;
    } else if (param > 1) {
      xx = x2;
      yy = y2;
    } else {
      xx = x1 + param * C;
      yy = y1 + param * D;
    }
    
    const dx = px - xx;
    const dy = py - yy;
    return Math.sqrt(dx * dx + dy * dy);
  }, []);
  
  // Función para filtrar y limpiar propiedades del GeoJSON
  const filtrarPropiedadesGeoJSON = useCallback((geoData) => {
    if (!geoData || !geoData.features) return geoData;
    
    console.log('🧹 Limpiando GeoJSON - Propiedades originales:', Object.keys(geoData.features[0]?.properties || {}));
    
    const geoDataLimpio = {
      type: geoData.type,
      features: geoData.features.map(feature => ({
        type: feature.type,
        properties: {
          // Solo mantener las propiedades esenciales
          comuna: feature.properties.comuna || feature.properties.NOM_COMUNA || feature.properties.COMUNA,
          region: feature.properties.region || feature.properties.REGION,
          region_nombre: feature.properties.region_1 || feature.properties.REGION_1,
          // Mantener un ID único para identificación
          id: feature.properties.FID || feature.properties.id || feature.properties.ine
        },
        geometry: feature.geometry // Mantener geometría completa
      }))
    };
    
    // Calcular reducción de tamaño
    const originalSize = JSON.stringify(geoData).length;
    const cleanSize = JSON.stringify(geoDataLimpio).length;
    const reduction = ((originalSize - cleanSize) / originalSize * 100).toFixed(1);
    
    console.log(`✨ GeoJSON optimizado - Reducción: ${reduction}% (${originalSize} → ${cleanSize} caracteres)`);
    
    return geoDataLimpio;
  }, []);

  // Función para cargar archivo GeoJSON con caché optimizado y manejo mejorado de errores
  const cargarGeoJSON = useCallback(async (reintentos = 3, forzarRecarga = false) => {
    const CACHE_KEY = 'geojson_comunas_optimizado';
    const CACHE_VERSION_KEY = 'geojson_version';
    const CACHE_EXPIRY_HOURS = 24; // Caché válido por 24 horas
    
    // Intentar cargar desde caché primero (si no se fuerza recarga)
    if (!forzarRecarga) {
      try {
        const cachedData = localStorage.getItem(CACHE_KEY);
        const cachedVersion = localStorage.getItem(CACHE_VERSION_KEY);
        const cacheTime = localStorage.getItem(CACHE_KEY + '_timestamp');
        
        if (cachedData && cacheTime) {
          const hoursElapsed = (Date.now() - parseInt(cacheTime)) / (1000 * 60 * 60);
          
          if (hoursElapsed < CACHE_EXPIRY_HOURS) {
            console.log('📦 Cargando GeoJSON desde caché local (válido por', (CACHE_EXPIRY_HOURS - hoursElapsed).toFixed(1), 'horas más)');
            const geoDataCacheado = JSON.parse(cachedData);
            setGeoJsonData(geoDataCacheado);
            console.log('⚡ GeoJSON cargado desde caché:', geoDataCacheado.features.length, 'comunas');
            return;
          } else {
            console.log('⏰ Caché expirado, cargando desde servidor...');
          }
        }
      } catch (cacheError) {
        console.warn('⚠️ Error al leer caché, cargando desde servidor:', cacheError.message);
      }
    }
    
    // Cargar desde servidor
    for (let intento = 1; intento <= reintentos; intento++) {
      try {
        console.log(`🌐 Cargando archivo GeoJSON desde servidor... (intento ${intento}/${reintentos})`);
        
        // Agregar timestamp para evitar problemas de caché del navegador
        const timestamp = new Date().getTime();
        const url = `/Comunas_de_Chile.geojson?t=${timestamp}`;
        
        const response = await fetch(url, {
          method: 'GET',
          cache: 'no-cache',
          headers: {
            'Cache-Control': 'no-cache, no-store, must-revalidate',
            'Pragma': 'no-cache',
            'Expires': '0'
          }
        });
        
        if (response.ok) {
          const geoData = await response.json();
          if (geoData && geoData.features && Array.isArray(geoData.features)) {
            // Filtrar y limpiar el GeoJSON antes de guardarlo
            const geoDataLimpio = filtrarPropiedadesGeoJSON(geoData);
            
            // Guardar en caché para futuras cargas
            try {
              localStorage.setItem(CACHE_KEY, JSON.stringify(geoDataLimpio));
              localStorage.setItem(CACHE_KEY + '_timestamp', Date.now().toString());
              localStorage.setItem(CACHE_VERSION_KEY, '1.0');
              console.log('💾 GeoJSON guardado en caché local');
            } catch (storageError) {
              console.warn('⚠️ No se pudo guardar en caché (posible límite de almacenamiento):', storageError.message);
            }
            
            setGeoJsonData(geoDataLimpio);
            console.log('✅ GeoJSON cargado y optimizado exitosamente:', geoDataLimpio.features.length, 'comunas');
            return; // Éxito, salir de la función
          } else {
            throw new Error('Formato de GeoJSON inválido');
          }
        } else {
          throw new Error(`Error HTTP: ${response.status} - ${response.statusText}`);
        }
      } catch (error) {
        console.error(`❌ Error en intento ${intento}:`, error.message);
        
        if (intento === reintentos) {
          // Último intento fallido - intentar cargar desde caché como fallback
          try {
            const cachedData = localStorage.getItem(CACHE_KEY);
            if (cachedData) {
              console.log('🆘 Cargando desde caché como fallback...');
              const geoDataCacheado = JSON.parse(cachedData);
              setGeoJsonData(geoDataCacheado);
              console.log('⚡ GeoJSON cargado desde caché (fallback):', geoDataCacheado.features.length, 'comunas');
              return;
            }
          } catch (fallbackError) {
            console.error('❌ También falló el fallback de caché:', fallbackError.message);
          }
          
          console.error('🚨 Todos los intentos de carga fallaron');
          setError(`Error al cargar archivo GeoJSON después de ${reintentos} intentos: ${error.message}`);
        } else {
          // Esperar antes del siguiente intento
          console.log(`⏳ Esperando antes del siguiente intento...`);
          await new Promise(resolve => setTimeout(resolve, 1000 * intento));
        }
      }
    }
  }, [filtrarPropiedadesGeoJSON]);
  
  // Función para forzar recarga del GeoJSON
  const forzarRecargaGeoJSON = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      await cargarGeoJSON(3, true); // Forzar recarga
      alert('✅ GeoJSON recargado desde el servidor');
    } catch (error) {
      console.error('❌ Error al forzar recarga:', error);
      setError('Error al recargar GeoJSON: ' + error.message);
    } finally {
      setIsLoading(false);
    }
  }, [cargarGeoJSON]);
  
  // Función para cargar todos los datos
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
      
      // Cargar todas las comunas
      const comunasResponse = await fetch('/api/admin_clientes/regiones-comunas');
      if (comunasResponse.ok) {
        const comunasData = await comunasResponse.json();
        setTodasLasComunas(comunasData);
      }
      
      // Cargar todos los puntos
      const puntosResponse = await fetch('/api/mapa/mapa_puntos');
      if (puntosResponse.ok) {
        const puntosData = await puntosResponse.json();
        setTodosLosPuntos(puntosData);
      }
      
      // Cargar GeoJSON
      await cargarGeoJSON();
      
    } catch (error) {
      console.error('Error al cargar datos:', error);
      setError('Error al cargar los datos del mapa');
    } finally {
      setIsLoading(false);
    }
  }, [cargarGeoJSON]);
  
  // Función para crear vértices editables
  const crearVerticesEditables = useCallback((feature) => {
    if (!feature || !feature.geometry) return [];
    
    const vertices = [];
    const coords = feature.geometry.coordinates[0]; // Asumiendo Polygon
    
    coords.forEach((coord, index) => {
      if (index < coords.length - 1) { // Excluir el último punto (duplicado del primero)
        vertices.push({
          id: `vertex-${index}`,
          position: [coord[1], coord[0]], // [lat, lng]
          index: index,
          isVertex: true
        });
      }
    });
    
    return vertices;
  }, []);
  
  // Función para crear puntos de inserción en los bordes
  const crearPuntosInsercion = useCallback((feature) => {
    if (!feature || !feature.geometry) return [];
    
    const puntosInsercion = [];
    const coords = feature.geometry.coordinates[0];
    
    for (let i = 0; i < coords.length - 1; i++) {
      const current = coords[i];
      const next = coords[i + 1] || coords[0];
      
      // Calcular punto medio
      const midLat = (current[1] + next[1]) / 2;
      const midLng = (current[0] + next[0]) / 2;
      
      puntosInsercion.push({
        id: `insert-${i}`,
        position: [midLat, midLng],
        insertIndex: i + 1,
        isInsertPoint: true
      });
    }
    
    return puntosInsercion;
  }, []);
  
  // Función de auto-guardado automático
  const guardarCambiosAutomatico = useCallback(async (poligonoActualizado = null) => {
    const poligono = poligonoActualizado || poligonoEditando;
    if (!poligono) return;
    
    try {
      console.log('💾 Auto-guardando cambios para:', poligono.properties.comuna || poligono.properties.NOM_COMUNA);
      
      // Actualizar el GeoJSON principal
      const geoJsonActualizado = {
        ...geoJsonData,
        features: geoJsonData.features.map(feature => {
          const comunaActual = feature.properties.comuna || feature.properties.NOM_COMUNA;
          const comunaEditando = poligono.properties.comuna || poligono.properties.NOM_COMUNA;
          
          if (comunaActual === comunaEditando) {
            return poligono;
          }
          return feature;
        })
      };
      
      // Actualizar estado local
      setGeoJsonData(geoJsonActualizado);
      
      // Guardar en archivo JSON
      const response = await fetch('/api/mapa/guardar-geojson', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          geoJsonData: geoJsonActualizado
        })
      });
      
      if (response.ok) {
        console.log('✅ Auto-guardado exitoso');
        // Actualizar coordenadas originales para evitar conflictos
        setCoordenadasOriginales(JSON.parse(JSON.stringify(poligono.geometry.coordinates)));
      } else {
        console.warn('⚠️ Error en auto-guardado, manteniendo cambios locales');
      }
      
    } catch (error) {
      console.error('❌ Error en auto-guardado:', error);
      // Mantener cambios locales aunque falle el guardado
    }
  }, [poligonoEditando, geoJsonData]);
  
  // Función para eliminar vértice
  const eliminarVertice = useCallback((vertexIndex) => {
    if (!poligonoEditando || verticesEditables.length <= 3) {
      alert('Un polígono debe tener al menos 3 vértices');
      return;
    }
    
    const coords = [...poligonoEditando.geometry.coordinates[0]];
    coords.splice(vertexIndex, 1);
    
    // Actualizar el polígono
    const nuevoPoligono = {
      ...poligonoEditando,
      geometry: {
        ...poligonoEditando.geometry,
        coordinates: [coords]
      }
    };
    
    setPoligonoEditando(nuevoPoligono);
    setVerticesEditables(crearVerticesEditables(nuevoPoligono));
    setCambiosPendientes(true);
    
    // Auto-guardar cambios inmediatamente
    guardarCambiosAutomatico(nuevoPoligono);
    
    console.log('✅ Vértice eliminado en índice:', vertexIndex, '- Auto-guardando...');
  }, [poligonoEditando, verticesEditables, crearVerticesEditables, guardarCambiosAutomatico]);
  
  // Función para agregar vértice
  const agregarVertice = useCallback((insertIndex, position) => {
    if (!poligonoEditando) return;
    
    const coords = [...poligonoEditando.geometry.coordinates[0]];
    const newCoord = [position[1], position[0]]; // [lng, lat] para GeoJSON
    
    coords.splice(insertIndex, 0, newCoord);
    
    // Actualizar el polígono
    const nuevoPoligono = {
      ...poligonoEditando,
      geometry: {
        ...poligonoEditando.geometry,
        coordinates: [coords]
      }
    };
    
    setPoligonoEditando(nuevoPoligono);
    setVerticesEditables(crearVerticesEditables(nuevoPoligono));
    setCambiosPendientes(true);
    
    // Auto-guardar cambios inmediatamente
    guardarCambiosAutomatico(nuevoPoligono);
    
    console.log('✅ Vértice agregado en índice:', insertIndex, '- Auto-guardando...');
  }, [poligonoEditando, crearVerticesEditables, guardarCambiosAutomatico]);
  
  // Función para mover vértice con optimización de rendimiento
  const moverVertice = useCallback((vertexIndex, newPosition) => {
    if (!poligonoEditando) return;
    
    // Verificar que el arrastre esté activo y sea el vértice correcto
    if (!arrastreActivoRef.current || verticeArrastrandoRef.current !== vertexIndex) {
      console.log('⚠️ Movimiento ignorado - arrastre no activo o vértice incorrecto');
      return;
    }
    
    const coords = [...poligonoEditando.geometry.coordinates[0]];
    
    if (arrastreGrupal && verticesSeleccionados.size > 1 && puntoInicialArrastre) {
      // Calcular el desplazamiento
      const deltaLat = newPosition[0] - puntoInicialArrastre[0];
      const deltaLng = newPosition[1] - puntoInicialArrastre[1];
      
      // Mover todos los vértices seleccionados
      verticesSeleccionados.forEach(vIndex => {
        if (vIndex < coords.length - 1) {
          const coordActual = coords[vIndex];
          coords[vIndex] = [
            coordActual[0] + deltaLng,
            coordActual[1] + deltaLat
          ];
        }
      });
    } else {
      // Mover solo el vértice actual
      coords[vertexIndex] = [newPosition[1], newPosition[0]]; // [lng, lat]
    }
    
    // Si es el primer vértice, también actualizar el último (que es el mismo)
    if (vertexIndex === 0) {
      coords[coords.length - 1] = coords[0];
    }
    
    const nuevoPoligono = {
      ...poligonoEditando,
      geometry: {
        ...poligonoEditando.geometry,
        coordinates: [coords]
      }
    };
    
    // Actualización instantánea del polígono y línea preview
    setPoligonoEditando(nuevoPoligono);
    setLineaPreview(coords.slice(0, -1).map(coord => [coord[1], coord[0]]));
    
    // Marcar cambios pendientes inmediatamente para auto-guardado
    setCambiosPendientes(true);
    
    // Auto-guardar con debounce para evitar múltiples llamadas
    if (debounceTimeoutRef.current) {
      clearTimeout(debounceTimeoutRef.current);
    }
    
    debounceTimeoutRef.current = setTimeout(() => {
      guardarCambiosAutomatico(nuevoPoligono);
    }, 500); // Auto-guardar después de 500ms de inactividad
  }, [poligonoEditando, arrastreGrupal, verticesSeleccionados, puntoInicialArrastre]);
  

  
  // Función para iniciar arrastre de vértice
  const iniciarArrastre = useCallback((vertexIndex, event) => {
    console.log('🟠 Iniciando arrastre del vértice:', vertexIndex);
    
    // Prevenir propagación de eventos para evitar conflictos
    if (event && event.originalEvent) {
      event.originalEvent.preventDefault();
      event.originalEvent.stopPropagation();
      event.originalEvent.stopImmediatePropagation();
    }
    
    // Establecer estado persistente de arrastre
    arrastreActivoRef.current = true;
    verticeArrastrandoRef.current = vertexIndex;
    setVerticeArrastrando(vertexIndex);
    
    // Si Ctrl está presionado, activar selección múltiple
    if (event && (event.originalEvent?.ctrlKey || event.originalEvent?.metaKey)) {
      setModoSeleccionMultiple(true);
      const nuevosSeleccionados = new Set(verticesSeleccionados);
      if (nuevosSeleccionados.has(vertexIndex)) {
        nuevosSeleccionados.delete(vertexIndex);
      } else {
        nuevosSeleccionados.add(vertexIndex);
      }
      setVerticesSeleccionados(nuevosSeleccionados);
    } else if (verticesSeleccionados.size > 1 && verticesSeleccionados.has(vertexIndex)) {
      // Si hay múltiples vértices seleccionados y se arrastra uno de ellos
      setArrastreGrupal(true);
      setPuntoInicialArrastre(verticesEditables[vertexIndex]?.position);
    } else {
      // Arrastre individual normal
      setVerticesSeleccionados(new Set([vertexIndex]));
      setModoSeleccionMultiple(false);
    }
    
    if (poligonoEditando) {
      const coords = poligonoEditando.geometry.coordinates[0];
      setLineaPreview(coords.map(coord => [coord[1], coord[0]]));
    }
  }, [poligonoEditando, verticesSeleccionados, verticesEditables]);
  
  // Función para finalizar arrastre
  const finalizarArrastre = useCallback(() => {
    const verticeIndex = verticeArrastrandoRef.current;
    console.log('🔴 Finalizando arrastre del vértice:', verticeIndex);
    
    // Limpiar estado persistente de arrastre
    arrastreActivoRef.current = false;
    verticeArrastrandoRef.current = null;
    
    // Actualizar vértices editables al finalizar el arrastre
    if (poligonoEditando) {
      const coords = poligonoEditando.geometry.coordinates[0];
      const nuevosVertices = coords.slice(0, -1).map((coord, i) => ({
        id: `vertex-${i}`,
        index: i,
        position: [coord[1], coord[0]],
        isVertex: true
      }));
      setVerticesEditables(nuevosVertices);
      
      // Forzar auto-guardado final si hay cambios pendientes
      if (cambiosPendientes) {
        console.log('💾 Guardado final después del arrastre');
        guardarCambiosAutomatico(poligonoEditando);
      }
    }
    
    setVerticeArrastrando(null);
    setLineaPreview(null);
    setArrastreGrupal(false);
    setPuntoInicialArrastre(null);
    
    // IMPORTANTE: NO cerrar la edición, mantener el modo activo
    console.log('✅ Arrastre finalizado - Modo edición permanece activo');
  }, [poligonoEditando, cambiosPendientes, guardarCambiosAutomatico]);
  
  // Función para seleccionar comuna para edición
  const seleccionarComunaParaEdicion = useCallback((feature) => {
    console.log('Seleccionando comuna para edición:', feature.properties.NOM_COMUNA);
    
    // Guardar coordenadas originales para poder cancelar
    setCoordenadasOriginales(JSON.parse(JSON.stringify(feature.geometry.coordinates)));
    
    // Establecer la comuna y polígono en edición
    setComunaSeleccionada(feature);
    setPoligonoEditando(feature);
    
    // Crear vértices editables
    const vertices = crearVerticesEditables(feature);
    setVerticesEditables(vertices);
    
    setCambiosPendientes(false);
  }, [crearVerticesEditables]);
  
  // Función para cancelar edición
  const cancelarEdicion = useCallback(() => {
    console.log('Cancelando edición');
    
    // Limpiar timeouts pendientes
    if (debounceTimeoutRef.current) {
      clearTimeout(debounceTimeoutRef.current);
      debounceTimeoutRef.current = null;
    }
    
    // Restaurar coordenadas originales si hay cambios pendientes
    if (cambiosPendientes && coordenadasOriginales && poligonoEditando) {
      const poligonoRestaurado = {
        ...poligonoEditando,
        geometry: {
          ...poligonoEditando.geometry,
          coordinates: coordenadasOriginales
        }
      };
      setPoligonoEditando(poligonoRestaurado);
    }
    
    // Limpiar estados de edición
    setComunaSeleccionada(null);
    setPoligonoEditando(null);
    setVerticesEditables([]);
    setCambiosPendientes(false);
    setCoordenadasOriginales(null);
    setModoEdicion(false);
    setVerticeArrastrando(null);
    setLineaPreview(null);
    
    // Forzar re-render
    setForceRender(prev => prev + 1);
  }, [cambiosPendientes, coordenadasOriginales, poligonoEditando]);
  
  // Función para guardar cambios con auto-guardado al archivo JSON
  const guardarCambios = useCallback(async () => {
    if (!poligonoEditando || !cambiosPendientes) {
      console.log('No hay cambios para guardar');
      return;
    }
    
    try {
      console.log('💾 Guardando cambios para:', poligonoEditando.properties.comuna || poligonoEditando.properties.NOM_COMUNA);
      
      // Actualizar el GeoJSON principal
      const geoJsonActualizado = {
        ...geoJsonData,
        features: geoJsonData.features.map(feature => {
          const comunaActual = feature.properties.comuna || feature.properties.NOM_COMUNA;
          const comunaEditando = poligonoEditando.properties.comuna || poligonoEditando.properties.NOM_COMUNA;
          
          if (comunaActual === comunaEditando) {
            return poligonoEditando;
          }
          return feature;
        })
      };
      
      // Actualizar estado local primero
      setGeoJsonData(geoJsonActualizado);
      setCambiosPendientes(false);
      setCoordenadasOriginales(JSON.parse(JSON.stringify(poligonoEditando.geometry.coordinates)));
      
      // Auto-guardar al archivo JSON
      console.log('🔄 Guardando cambios en archivo JSON...');
      
      const response = await fetch('/api/mapa/guardar-geojson', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          geoJsonData: geoJsonActualizado
        })
      });
      
      if (response.ok) {
        const result = await response.json();
        console.log('✅ Archivo JSON actualizado exitosamente:', result.stats);
        alert(`✅ Cambios guardados exitosamente\n📊 Tamaño: ${(result.stats.size / 1024).toFixed(2)} KB\n🗺️ Comunas: ${result.stats.features}`);
      } else {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Error al guardar en archivo');
      }
      
    } catch (error) {
      console.error('❌ Error al guardar cambios:', error);
      
      // Si falla el guardado del archivo, mostrar advertencia pero mantener cambios locales
      if (error.message.includes('archivo')) {
        alert(`⚠️ Cambios guardados localmente pero no se pudo actualizar el archivo JSON:\n${error.message}\n\nLos cambios se mantendrán en esta sesión.`);
      } else {
        alert('❌ Error al guardar cambios: ' + error.message);
        // Revertir cambios locales si hay error general
        setCambiosPendientes(true);
      }
    }
  }, [poligonoEditando, cambiosPendientes, geoJsonData]);
  
  // Estilo para polígonos
  const geoJsonStyle = useCallback((feature) => {
    const isSelected = comunaSeleccionada && 
      feature.properties.NOM_COMUNA === comunaSeleccionada.properties.NOM_COMUNA;
    
    if (!modoEdicion) {
      // Modo normal: bordes azules
      return {
        fillColor: 'transparent',
        weight: 2,
        opacity: 0.8,
        color: '#3b82f6',
        fillOpacity: 0
      };
    } else {
      if (isSelected) {
        // Comuna seleccionada: borde rojo grueso
        return {
          fillColor: 'transparent',
          weight: 4,
          opacity: 1,
          color: '#ef4444',
          fillOpacity: 0
        };
      } else {
        // Otras comunas: bordes azules sutiles
        return {
          fillColor: 'transparent',
          weight: 1,
          opacity: 0.4,
          color: '#3b82f6',
          fillOpacity: 0
        };
      }
    }
  }, [modoEdicion, comunaSeleccionada]);
  
  // Función para manejar eventos en polígonos
  const onEachFeature = useCallback((feature, layer) => {
    const nombreComuna = feature.properties.NOM_COMUNA || feature.properties.COMUNA;
    const nombreRegion = feature.properties.NOM_REGION || feature.properties.REGION;
    
    if (nombreComuna) {
      layer.bindPopup(`
        <div>
          <h3 style="margin: 0 0 8px 0; font-weight: bold;">${nombreComuna}</h3>
          <p style="margin: 0;"><strong>Región:</strong> ${nombreRegion || 'Sin información'}</p>
          ${modoEdicion ? '<p style="margin: 4px 0 0 0; font-size: 12px; color: #ef4444;">Haz clic para seleccionar y editar</p>' : ''}
        </div>
      `);
    }
    
    // Limpiar eventos existentes
    layer.off('click');
    
    // Agregar evento de clic para selección en modo edición
    if (modoEdicion) {
      layer.on('click', (e) => {
        e.originalEvent.stopPropagation();
        seleccionarComunaParaEdicion(feature);
      });
    }
  }, [modoEdicion, seleccionarComunaParaEdicion]);
  
  // Componente para renderizar vértices editables
  const VerticesEditables = () => {
    if (!modoEdicion || !comunaSeleccionada || verticesEditables.length === 0) {
      return null;
    }
    
    const puntosInsercion = crearPuntosInsercion(poligonoEditando);
    
    return (
      <>
        {/* Línea de preview durante edición */}
        {lineaPreview && (
          <Polyline
            positions={lineaPreview}
            pathOptions={{
              color: '#fbbf24',
              weight: 3,
              opacity: 0.8,
              dashArray: '10, 5'
            }}
          />
        )}
        
        {/* Vértices existentes */}
        {verticesEditables.map((vertex) => {
          const isBeingDragged = verticeArrastrando === vertex.index;
          const isActiveDrag = arrastreActivoRef.current && verticeArrastrandoRef.current === vertex.index;
          const isSelected = verticesSeleccionados.has(vertex.index);
          const isMultipleSelected = verticesSeleccionados.size > 1;
          
          // Determinar color y tamaño basado en estado con feedback visual mejorado
          let backgroundColor = '#ef4444'; // Rojo por defecto
          let size = 12;
          let borderColor = 'white';
          let borderWidth = 2;
          let animation = '';
          let transform = 'scale(1)';
          
          if (isBeingDragged || isActiveDrag) {
            backgroundColor = '#dc2626'; // Rojo brillante cuando se arrastra
            size = 18; // más grande para mejor visibilidad
            borderColor = '#fbbf24'; // borde dorado
            borderWidth = 3;
            animation = 'pulse-drag 0.8s infinite';
            transform = 'scale(1.2)';
          } else if (isSelected && isMultipleSelected) {
            backgroundColor = '#8b5cf6'; // Púrpura para selección múltiple
            size = 14;
            borderColor = '#a855f7';
            transform = 'scale(1.1)';
          } else if (isSelected) {
            backgroundColor = '#3b82f6'; // Azul para seleccionado individual
            size = 13;
            borderColor = '#60a5fa';
            transform = 'scale(1.05)';
          }
          
          return (
            <Marker
              key={vertex.id}
              position={vertex.position}
              icon={L.divIcon({
                className: 'vertex-marker',
                html: `<div style="
                  width: ${size}px; 
                  height: ${size}px; 
                  background-color: ${backgroundColor}; 
                  border: ${borderWidth}px solid ${borderColor}; 
                  border-radius: 50%; 
                  cursor: pointer;
                  box-shadow: 0 3px 6px rgba(0,0,0,0.4);
                  transition: all 0.2s ease;
                  transform: ${transform};
                  z-index: ${isBeingDragged || isActiveDrag ? '1000' : '100'};
                  ${animation ? `animation: ${animation};` : ''}
                "></div>
                <style>
                  @keyframes pulse-selected {
                    0% { box-shadow: 0 2px 4px rgba(0,0,0,0.3); }
                    50% { box-shadow: 0 4px 8px rgba(251, 191, 36, 0.6); }
                    100% { box-shadow: 0 2px 4px rgba(0,0,0,0.3); }
                  }
                  @keyframes pulse-drag {
                    0% { 
                      transform: scale(1.2); 
                      box-shadow: 0 3px 6px rgba(220, 38, 38, 0.6); 
                    }
                    50% { 
                      transform: scale(1.4); 
                      box-shadow: 0 6px 12px rgba(220, 38, 38, 0.8); 
                    }
                    100% { 
                      transform: scale(1.2); 
                      box-shadow: 0 3px 6px rgba(220, 38, 38, 0.6); 
                    }
                  }
                </style>`,
                iconSize: [size, size],
                iconAnchor: [size/2, size/2]
              })}
              eventHandlers={{
                click: (e) => {
                  // Prevenir propagación para evitar conflictos
                  if (e && e.originalEvent) {
                    e.originalEvent.preventDefault();
                    e.originalEvent.stopPropagation();
                    e.originalEvent.stopImmediatePropagation();
                  }
                  
                  // Solo permitir click si no estamos arrastrando
                  if (verticeArrastrando !== null || arrastreActivoRef.current) {
                    console.log('🚫 Click ignorado - arrastre activo');
                    return;
                  }
                  
                  if (e.originalEvent?.ctrlKey || e.originalEvent?.metaKey) {
                    // Ctrl+Click para selección múltiple
                    const nuevosSeleccionados = new Set(verticesSeleccionados);
                    if (nuevosSeleccionados.has(vertex.index)) {
                      nuevosSeleccionados.delete(vertex.index);
                    } else {
                      nuevosSeleccionados.add(vertex.index);
                    }
                    setVerticesSeleccionados(nuevosSeleccionados);
                    setModoSeleccionMultiple(nuevosSeleccionados.size > 1);
                    console.log('🔵 Selección múltiple actualizada:', nuevosSeleccionados.size, 'vértices');
                  } else {
                    // Click normal para eliminar
                    console.log('🗑️ Eliminando vértice:', vertex.index);
                    eliminarVertice(vertex.index);
                  }
                },
                mousedown: (e) => {
                  // Prevenir propagación en mousedown para evitar conflictos
                  if (e && e.originalEvent) {
                    e.originalEvent.preventDefault();
                    e.originalEvent.stopPropagation();
                    e.originalEvent.stopImmediatePropagation();
                  }
                },
                dragstart: (e) => {
                  // Prevenir propagación completa
                  if (e && e.originalEvent) {
                    e.originalEvent.preventDefault();
                    e.originalEvent.stopPropagation();
                    e.originalEvent.stopImmediatePropagation();
                  }
                  
                  console.log('🟠 Evento dragstart para vértice:', vertex.index);
                  iniciarArrastre(vertex.index, e);
                },
                drag: (e) => {
                  // Prevenir propagación completa
                  if (e && e.originalEvent) {
                    e.originalEvent.preventDefault();
                    e.originalEvent.stopPropagation();
                    e.originalEvent.stopImmediatePropagation();
                  }
                  
                  // Solo procesar si el arrastre está activo
                  if (!arrastreActivoRef.current || verticeArrastrandoRef.current !== vertex.index) {
                    return;
                  }
                  
                  const newPos = e.target.getLatLng();
                  moverVertice(vertex.index, [newPos.lat, newPos.lng]);
                },
                dragend: (e) => {
                  // Prevenir propagación completa
                  if (e && e.originalEvent) {
                    e.originalEvent.preventDefault();
                    e.originalEvent.stopPropagation();
                    e.originalEvent.stopImmediatePropagation();
                  }
                  
                  console.log('🔴 Evento dragend para vértice:', vertex.index);
                  finalizarArrastre();
                }
              }}
              draggable={true}
            >
              <Popup>
                <div>
                  <p><strong>Vértice {vertex.index + 1}</strong></p>
                  {isSelected && isMultipleSelected && (
                    <p className="text-purple-600 font-medium">🟣 Seleccionado (múltiple)</p>
                  )}
                  {isSelected && !isMultipleSelected && (
                    <p className="text-blue-600 font-medium">🔵 Seleccionado</p>
                  )}
                  <p>🖱️ Arrastra para mover</p>
                  <p>🗑️ Clic para eliminar</p>
                  <p>⌨️ Ctrl+Clic para selección múltiple</p>
                  <p className="text-xs text-gray-500 mt-1">Lat: {vertex.position[0].toFixed(6)}</p>
                  <p className="text-xs text-gray-500">Lng: {vertex.position[1].toFixed(6)}</p>
                </div>
              </Popup>
            </Marker>
          );
        })}
        
        {/* Puntos de inserción (verdes, para agregar) */}
        {!verticeArrastrando && puntosInsercion.map((punto) => (
          <Marker
            key={punto.id}
            position={punto.position}
            icon={L.divIcon({
              className: 'insert-marker',
              html: `<div style="
                width: 10px; 
                height: 10px; 
                background-color: #22c55e; 
                border: 2px solid white; 
                border-radius: 50%; 
                cursor: pointer;
                box-shadow: 0 2px 4px rgba(0,0,0,0.3);
                animation: pulse 2s infinite;
              "></div>
              <style>
                @keyframes pulse {
                  0% { transform: scale(1); opacity: 1; }
                  50% { transform: scale(1.2); opacity: 0.7; }
                  100% { transform: scale(1); opacity: 1; }
                }
              </style>`,
              iconSize: [10, 10],
              iconAnchor: [5, 5]
            })}
            eventHandlers={{
              click: () => agregarVertice(punto.insertIndex, punto.position)
            }}
          >
            <Popup>
              <div>
                <p><strong>➕ Agregar vértice</strong></p>
                <p>Clic para insertar nuevo punto</p>
                <p className="text-xs text-gray-500 mt-1">Entre vértices {punto.insertIndex} y {punto.insertIndex + 1}</p>
              </div>
            </Popup>
          </Marker>
        ))}
      </>
    );
  };
  
  // Datos filtrados
  const comunasFiltradas = useMemo(() => {
    return todasLasComunas.filter(comuna => {
      if (filtros.region && comuna.region !== filtros.region) return false;
      if (filtros.comuna && comuna.comuna !== filtros.comuna) return false;
      return true;
    });
  }, [todasLasComunas, filtros]);
  
  const puntosFiltrados = useMemo(() => {
    return todosLosPuntos.filter(punto => {
      if (filtros.region && punto.region !== filtros.region) return false;
      if (filtros.comuna && punto.comuna !== filtros.comuna) return false;
      return true;
    });
  }, [todosLosPuntos, filtros]);
  
  // Estadísticas
  const estadisticas = useMemo(() => {
    return {
      totalComunas: comunasFiltradas.length,
      totalPuntos: puntosFiltrados.length,
      comunasConGeoJSON: geoJsonData ? geoJsonData.features.length : 0
    };
  }, [comunasFiltradas, puntosFiltrados, geoJsonData]);
  
  // Función para centrar el mapa
  const centerMapOnLocation = useCallback((lat, lng, zoom = 10) => {
    if (mapRef.current) {
      mapRef.current.setView([lat, lng], zoom);
    }
  }, []);
  
  // Manejar cambio de región
  const handleRegionChange = useCallback((region) => {
    setFiltros(prev => ({ ...prev, region, comuna: '' }));
    
    if (region && regionesComunas[region]) {
      setComunasDisponibles(regionesComunas[region].sort());
    } else {
      setComunasDisponibles([]);
    }
  }, [regionesComunas]);
  
  // Función para refrescar datos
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
      require('leaflet-draw/dist/leaflet.draw.css');
      require('leaflet-draw');
      
      delete L.Icon.Default.prototype._getIconUrl;
      L.Icon.Default.mergeOptions({
        iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
        iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
        shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
      });
      
      cargarTodosLosDatos();
    }
  }, [isClient, cargarTodosLosDatos]);
  
  // Cleanup al desmontar el componente
  useEffect(() => {
    return () => {
      if (debounceTimeoutRef.current) {
        clearTimeout(debounceTimeoutRef.current);
      }
    };
  }, []);
  
  return (
    <AuthGuard>
      <div className="flex flex-col h-screen overflow-hidden">
        {/* Cabecera */}
        <div className="bg-white border-b border-gray-200 px-6 py-4 flex-shrink-0">
          <div className="flex items-center justify-between gap-4">
            <div className="flex-shrink-0">
              <h1 className="text-xl font-bold text-black flex items-center gap-2">
                <MapPin className="w-5 h-5 text-blue-600" />
                Editor de Límites Comunales
              </h1>
              <p className="text-xs text-gray-600">Sistema simplificado para editar límites de comunas</p>
            </div>
            
            <div className="flex items-center gap-3 flex-1 justify-center">
              <div className="bg-blue-50 px-2 py-1 rounded text-center">
                <div className="text-sm font-bold text-blue-600">{estadisticas.totalComunas}</div>
                <div className="text-xs text-black">Comunas</div>
              </div>
              <div className="bg-green-50 px-2 py-1 rounded text-center">
                <div className="text-sm font-bold text-green-600">{estadisticas.totalPuntos}</div>
                <div className="text-xs text-black">Puntos</div>
              </div>
              <div className="bg-purple-50 px-2 py-1 rounded text-center">
                <div className="text-sm font-bold text-purple-600">{estadisticas.comunasConGeoJSON}</div>
                <div className="text-xs text-black">Con Límites</div>
              </div>
            </div>
            
            <div className="flex items-center gap-3 flex-shrink-0">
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
        
        {/* Mensaje de error */}
        {error && (
          <div className="bg-red-50 border-l-4 border-red-400 p-4 mx-6 mb-4">
            <div className="flex">
              <div className="ml-3">
                <p className="text-sm text-red-700">
                  <strong>❌ Error:</strong> {error}
                </p>
              </div>
              <div className="ml-auto pl-3">
                <button
                  onClick={() => setError(null)}
                  className="text-red-500 hover:text-red-700"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        )}
        
        {/* Mensaje de éxito para tiles */}
        {!error && geoJsonData && (
          <div className="bg-green-50 border-l-4 border-green-400 p-2 mx-6 mb-2">
            <p className="text-xs text-green-700">
              ✅ Mapa cargado correctamente con tiles optimizados de CartoDB
            </p>
          </div>
        )}
        
        {/* Indicador de estado de edición */}
        {modoEdicion && (
          <div className="bg-blue-50 border-l-4 border-blue-400 p-2 mx-6 mb-2">
            <p className="text-xs text-blue-700">
              🔧 Modo edición activo - {comunaSeleccionada ? `Editando: ${comunaSeleccionada.properties.NOM_COMUNA}` : 'Selecciona una comuna para editar'}
            </p>
          </div>
        )}
        
        {/* Contenedor del mapa y panel */}
        <div className="flex flex-1 overflow-hidden">
          {/* Mapa */}
          <div className="flex-1 relative">
            {!isClient ? (
              <MapLoading />
            ) : (
              <MapContainer
              center={[-33.4489, -70.6693]}
              zoom={6}
              style={{ height: '100%', width: '100%' }}
              ref={mapRef}
            >
              <TileLayer
                url="https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png"
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>'
                subdomains="abcd"
                maxZoom={20}
              />
              
              {/* Polígonos del GeoJSON */}
              {mostrarLimitaciones && geoJsonData && (
                <GeoJSON
                  key={`geojson-${forceRender}-${modoEdicion ? 'edit' : 'view'}`}
                  data={poligonoEditando ? {
                    ...geoJsonData,
                    features: geoJsonData.features.map(f => 
                      f.properties.NOM_COMUNA === poligonoEditando.properties.NOM_COMUNA ? poligonoEditando : f
                    )
                  } : geoJsonData}
                  style={geoJsonStyle}
                  onEachFeature={onEachFeature}
                />
              )}
              
              {/* Línea editable interactiva para agregar vértices */}
              {modoEdicion && comunaSeleccionada && poligonoEditando && (
                <Polyline
                  positions={poligonoEditando.geometry.coordinates[0].slice(0, -1).map(coord => [coord[1], coord[0]])}
                  pathOptions={{
                    color: '#f59e0b',
                    weight: 6,
                    opacity: 0.7,
                    interactive: true
                  }}
                  eventHandlers={{
                    click: (e) => {
                      const { lat, lng } = e.latlng;
                      const coords = poligonoEditando.geometry.coordinates[0];
                      
                      // Encontrar el segmento más cercano para insertar el nuevo vértice
                      let mejorIndice = 0;
                      let menorDistancia = Infinity;
                      
                      for (let i = 0; i < coords.length - 1; i++) {
                        const p1 = [coords[i][1], coords[i][0]];
                        const p2 = [coords[i + 1][1], coords[i + 1][0]];
                        
                        // Calcular distancia del punto al segmento
                        const distancia = calcularDistanciaPuntoASegmento([lat, lng], p1, p2);
                        
                        if (distancia < menorDistancia) {
                          menorDistancia = distancia;
                          mejorIndice = i + 1;
                        }
                      }
                      
                      agregarVertice(mejorIndice, [lat, lng]);
                    }
                  }}
                />
              )}
              
              {/* Vértices editables */}
              <VerticesEditables />
              
              {/* Círculos de comunas */}
              {mostrarComunas && comunasFiltradas
                .filter(comuna => 
                  comuna.latitud != null && 
                  comuna.longitud != null && 
                  !isNaN(parseFloat(comuna.latitud)) && 
                  !isNaN(parseFloat(comuna.longitud))
                )
                .map((comuna, index) => (
                  <Circle
                    key={`comuna-${index}`}
                    center={[parseFloat(comuna.latitud), parseFloat(comuna.longitud)]}
                    radius={parseFloat(comuna.poblacion) || 5000}
                    pathOptions={{
                      color: '#3b82f6',
                      fillColor: '#3b82f6',
                      fillOpacity: 0.3,
                      weight: 2
                    }}
                  >
                    <Popup>
                      <div>
                        <h3 style={{ margin: '0 0 8px 0', fontWeight: 'bold' }}>{comuna.comuna}</h3>
                        <p style={{ margin: '0' }}><strong>Región:</strong> {comuna.region}</p>
                        <p style={{ margin: '4px 0 0 0' }}><strong>Población:</strong> {comuna.poblacion?.toLocaleString() || 'N/A'}</p>
                      </div>
                    </Popup>
                  </Circle>
                ))
              }
            </MapContainer>
            )}
          </div>
          
          {/* Panel lateral */}
          <div className="w-80 bg-white border-l border-gray-200 flex flex-col overflow-hidden">
            <div className="p-4 border-b border-gray-200 flex-shrink-0">
              <h2 className="text-lg font-bold text-black flex items-center gap-2">
                <Edit3 className="w-5 h-5" />
                Editor de Límites
              </h2>
            </div>
            
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {/* Controles de edición */}
              <div className="space-y-3">
                <h3 className="font-semibold text-black text-sm">Modo de Edición</h3>
                
                {!modoEdicion ? (
                  <button
                    onClick={() => setModoEdicion(true)}
                    className="w-full px-4 py-3 bg-blue-500 text-white rounded-lg font-medium hover:bg-blue-600 transition-colors flex items-center gap-2 justify-center"
                  >
                    <Edit3 className="w-4 h-4" />
                    Activar Edición
                  </button>
                ) : (
                  <div className="space-y-3">
                    <div className="bg-blue-50 p-3 rounded border border-blue-200">
                      <p className="text-sm text-blue-800 font-medium mb-2">🔧 Modo Edición Activo</p>
                      <p className="text-xs text-blue-700">Haz clic en una comuna para seleccionarla y editarla</p>
                    </div>
                    
                    {comunaSeleccionada && (
                      <div className="bg-green-50 p-3 rounded border border-green-200">
                        <p className="text-sm text-green-800 font-medium mb-2">✅ Comuna Seleccionada</p>
                        <p className="text-xs text-green-700 font-medium">{comunaSeleccionada.properties.NOM_COMUNA}</p>
                        
                        {/* Información de selección múltiple */}
                        {verticesSeleccionados.size > 1 && (
                          <div className="mt-2 bg-purple-100 p-2 rounded border border-purple-200">
                            <p className="text-xs text-purple-800 font-medium">🟣 Selección Múltiple Activa</p>
                            <p className="text-xs text-purple-700">{verticesSeleccionados.size} vértices seleccionados</p>
                            <button
                              onClick={() => {
                                setVerticesSeleccionados(new Set());
                                setModoSeleccionMultiple(false);
                              }}
                              className="mt-1 px-2 py-1 bg-purple-500 text-white text-xs rounded hover:bg-purple-600 transition-colors"
                            >
                              Limpiar Selección
                            </button>
                          </div>
                        )}
                        
                        <div className="mt-3 space-y-2">
                          <div className="text-xs text-gray-600">
                            <p className="mb-1"><span className="inline-block w-3 h-3 bg-red-500 rounded-full mr-2"></span>🔴 Vértices rojos: Arrastra para mover, clic para eliminar</p>
                            <p className="mb-1"><span className="inline-block w-3 h-3 bg-blue-500 rounded-full mr-2"></span>🔵 Vértices azules: Seleccionados individualmente</p>
                            <p className="mb-1"><span className="inline-block w-3 h-3 bg-purple-500 rounded-full mr-2"></span>🟣 Vértices púrpura: Selección múltiple</p>
                            <p className="mb-1"><span className="inline-block w-3 h-3 bg-green-500 rounded-full mr-2"></span>🟢 Puntos verdes: Clic para agregar nuevo vértice</p>
                            <p className="mb-1"><span className="inline-block w-3 h-3 bg-yellow-500 rounded-full mr-2"></span>🟡 Línea amarilla: Preview en tiempo real</p>
                            <p className="mb-1"><span className="inline-block w-3 h-3 bg-orange-500 rounded-full mr-2"></span>🟠 Línea naranja: Clic para agregar vértices</p>
                            <p className="mb-1 text-blue-600">⌨️ Ctrl+Clic: Selección múltiple</p>
                            <p className="mb-1 text-green-600">🖱️ Arrastra múltiples: Mover en grupo</p>
                            {verticeArrastrando !== null && (
                              <p className="text-orange-600 font-medium">🔄 Arrastrando vértice {verticeArrastrando + 1}...</p>
                            )}
                            {arrastreGrupal && (
                              <p className="text-purple-600 font-medium">🔄 Arrastrando {verticesSeleccionados.size} vértices...</p>
                            )}
                          </div>
                        </div>
                      </div>
                    )}
                    
                    {cambiosPendientes && (
                      <div className="space-y-2">
                        <button
                          onClick={guardarCambios}
                          className="w-full px-4 py-2 bg-green-500 text-white rounded-lg font-medium hover:bg-green-600 transition-colors flex items-center gap-2 justify-center"
                        >
                          <Save className="w-4 h-4" />
                          Guardar Cambios
                        </button>
                        <button
                          onClick={cancelarEdicion}
                          className="w-full px-4 py-2 bg-gray-500 text-white rounded-lg font-medium hover:bg-gray-600 transition-colors flex items-center gap-2 justify-center"
                        >
                          <X className="w-4 h-4" />
                          Cancelar
                        </button>
                      </div>
                    )}
                    
                    {!cambiosPendientes && (
                      <button
                        onClick={cancelarEdicion}
                        className="w-full px-4 py-2 bg-red-500 text-white rounded-lg font-medium hover:bg-red-600 transition-colors flex items-center gap-2 justify-center"
                      >
                        <X className="w-4 h-4" />
                        Salir de Edición
                      </button>
                    )}
                  </div>
                )}
              </div>
              
              {/* Gestión de Caché y Optimización */}
              <div className="space-y-3">
                <h3 className="font-semibold text-black text-sm">🚀 Optimización</h3>
                
                <div className="bg-gray-50 p-3 rounded border border-gray-200">
                  <p className="text-xs text-gray-700 mb-3">
                    💾 El GeoJSON se guarda en caché local para cargas más rápidas
                  </p>
                  
                  <div className="space-y-2">
                    <button
                      onClick={forzarRecargaGeoJSON}
                      disabled={isLoading}
                      className="w-full px-3 py-2 bg-blue-500 text-white rounded text-xs font-medium hover:bg-blue-600 transition-colors flex items-center gap-2 justify-center disabled:bg-blue-300"
                    >
                      <RefreshCw className={`w-3 h-3 ${isLoading ? 'animate-spin' : ''}`} />
                      {isLoading ? 'Recargando...' : 'Recargar desde Servidor'}
                    </button>
                    
                    <button
                      onClick={limpiarCacheGeoJSON}
                      className="w-full px-3 py-2 bg-orange-500 text-white rounded text-xs font-medium hover:bg-orange-600 transition-colors flex items-center gap-2 justify-center"
                    >
                      <Trash2 className="w-3 h-3" />
                      Limpiar Caché
                    </button>
                  </div>
                  
                  <div className="mt-3 text-xs text-gray-600">
                    <p>📊 Datos optimizados: Solo propiedades esenciales</p>
                    <p>⚡ Caché válido por 24 horas</p>
                    <p>💾 Auto-guardado en archivo JSON</p>
                  </div>
                </div>
              </div>
              
              {/* Controles de visualización */}
              <div className="space-y-3">
                <h3 className="font-semibold text-black text-sm flex items-center gap-2">
                  <Eye className="w-4 h-4" />
                  Visualización
                </h3>
                
                <div className="space-y-2">
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={mostrarLimitaciones}
                      onChange={(e) => setMostrarLimitaciones(e.target.checked)}
                      className="rounded"
                    />
                    <span className="text-sm text-black">Mostrar límites comunales</span>
                  </label>
                  
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={mostrarComunas}
                      onChange={(e) => setMostrarComunas(e.target.checked)}
                      className="rounded"
                    />
                    <span className="text-sm text-black">Mostrar comunas</span>
                  </label>
                </div>
              </div>
              
              {/* Filtros */}
              <div className="space-y-3">
                <h3 className="font-semibold text-black text-sm flex items-center gap-2">
                  <Filter className="w-4 h-4" />
                  Filtros
                </h3>
                
                <div>
                  <label className="block text-sm font-medium text-black mb-1">Región</label>
                  <select
                    value={filtros.region}
                    onChange={(e) => handleRegionChange(e.target.value)}
                    className="w-full p-2 border border-gray-300 rounded-lg text-sm text-black"
                  >
                    <option value="">Todas las regiones</option>
                    {regiones.map(region => (
                      <option key={region} value={region}>{region}</option>
                    ))}
                  </select>
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-black mb-1">Comuna</label>
                  <select
                    value={filtros.comuna}
                    onChange={(e) => setFiltros(prev => ({ ...prev, comuna: e.target.value }))}
                    className="w-full p-2 border border-gray-300 rounded-lg text-sm text-black"
                    disabled={!filtros.region}
                  >
                    <option value="">Todas las comunas</option>
                    {comunasDisponibles.map(comuna => (
                      <option key={comuna} value={comuna}>{comuna}</option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
            
            {/* Enlaces administrativos */}
            <div className="p-4 border-t border-gray-200 flex-shrink-0">
              <div className="space-y-2">
                <a
                  href="/dashboard/mapa"
                  className="block w-full bg-gray-500 hover:bg-gray-600 text-white px-3 py-2 rounded-lg transition-colors duration-200 text-center text-sm"
                >
                  Volver al Mapa Original
                </a>
              </div>
            </div>
          </div>
        </div>
      </div>
    </AuthGuard>
  );
};

export default PruebasMapaPage;