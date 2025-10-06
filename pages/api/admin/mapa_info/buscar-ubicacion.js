import { query } from '../../../../lib/db';
import { logActivity } from '../../../../lib/logger';

// Función para calcular la distancia entre dos puntos usando la fórmula de Haversine
function calcularDistancia(lat1, lon1, lat2, lon2) {
  const R = 6371; // Radio de la Tierra en kilómetros
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = 
    Math.sin(dLat/2) * Math.sin(dLat/2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * 
    Math.sin(dLon/2) * Math.sin(dLon/2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
  const distancia = R * c * 1000; // Convertir a metros
  return distancia;
}

// Función para obtener información de comuna basada en coordenadas
async function obtenerInfoComuna(lat, lng) {
  try {
    // Primero buscar en mapa_info si hay datos específicos para esas coordenadas
    const ubicacionesConDatos = await query(`
      SELECT *, 
        SQRT(POW(69.1 * (latitud - ?), 2) + POW(69.1 * (? - longitud) * COS(latitud / 57.3), 2)) AS distancia
      FROM mapa_info 
      WHERE latitud IS NOT NULL AND longitud IS NOT NULL
      ORDER BY distancia ASC
      LIMIT 1
    `, [lat, lng]);

    if (ubicacionesConDatos.length > 0 && ubicacionesConDatos[0].distancia < 5) {
      // Si hay una ubicación muy cercana (menos de 5 km), usar esa información
      return ubicacionesConDatos[0];
    }

    // Si no hay datos específicos, buscar la comuna más cercana usando coordenadas predefinidas
    const COORDENADAS_COMUNAS = {
      'ALTO HOSPICIO': { center: [-20.2640, -70.1011], region: 'Región de Tarapacá' },
      'ANTOFAGASTA': { center: [-23.6509, -70.3975], region: 'Región de Antofagasta' },
      'SANTIAGO': { center: [-33.4489, -70.6693], region: 'Región Metropolitana de Santiago' },
      'EL MONTE': { center: [-33.6833, -71.0167], region: 'Región Metropolitana de Santiago' },
      'VALPARAÍSO': { center: [-33.0472, -71.6127], region: 'Región de Valparaíso' },
      'CONCEPCIÓN': { center: [-36.8201, -73.0444], region: 'Región del Biobío' },
      'LA SERENA': { center: [-29.9027, -71.2519], region: 'Región de Coquimbo' },
      'TEMUCO': { center: [-38.7359, -72.5904], region: 'Región de La Araucanía' },
      'PUERTO MONTT': { center: [-41.4693, -72.9424], region: 'Región de Los Lagos' },
      'IQUIQUE': { center: [-20.2208, -70.1431], region: 'Región de Tarapacá' },
      'ARICA': { center: [-18.4783, -70.3126], region: 'Región de Arica y Parinacota' },
      'CALAMA': { center: [-22.4667, -68.9333], region: 'Región de Antofagasta' },
      'COPIAPÓ': { center: [-27.3665, -70.3316], region: 'Región de Atacama' },
      'OVALLE': { center: [-30.5955, -71.1991], region: 'Región de Coquimbo' },
      'VIÑA DEL MAR': { center: [-33.0153, -71.5500], region: 'Región de Valparaíso' },
      'RANCAGUA': { center: [-34.1708, -70.7394], region: 'Región del Libertador General Bernardo O\'Higgins' },
      'TALCA': { center: [-35.4264, -71.6554], region: 'Región del Maule' },
      'CHILLÁN': { center: [-36.6085, -72.1034], region: 'Región de Ñuble' },
      'VALDIVIA': { center: [-39.8142, -73.2459], region: 'Región de Los Ríos' },
      'OSORNO': { center: [-40.5736, -73.1341], region: 'Región de Los Lagos' },
      'COYHAIQUE': { center: [-45.5752, -72.0662], region: 'Región Aysén del General Carlos Ibáñez del Campo' },
      'PUNTA ARENAS': { center: [-53.1638, -70.9171], region: 'Región de Magallanes y de la Antártica Chilena' }
    };

    let comunaMasCercana = null;
    let distanciaMinima = Infinity;

    for (const [comuna, datos] of Object.entries(COORDENADAS_COMUNAS)) {
      const distancia = calcularDistancia(lat, lng, datos.center[0], datos.center[1]);
      if (distancia < distanciaMinima) {
        distanciaMinima = distancia;
        comunaMasCercana = {
          comuna: comuna,
          region: datos.region,
          latitud: datos.center[0],
          longitud: datos.center[1],
          distancia: distancia
        };
      }
    }

    if (comunaMasCercana) {
      // Buscar si existe información en mapa_info para esta comuna
      const infoExistente = await query(`
        SELECT * FROM mapa_info 
        WHERE UPPER(comuna) = ? AND UPPER(region) = ?
      `, [comunaMasCercana.comuna, comunaMasCercana.region.toUpperCase()]);

      if (infoExistente.length > 0) {
        return {
          ...infoExistente[0],
          distancia: comunaMasCercana.distancia,
          coordenadas_click: { lat, lng }
        };
      } else {
        // Crear registro base con información mínima
        return {
          comuna: comunaMasCercana.comuna,
          region: comunaMasCercana.region,
          zona_porcentaje: null,
          tipo_validacion: null,
          estado: 'Activo',
          clasificacion: 'Sin Datos',
          num_clientes: null,
          tipos_servicios: null,
          latitud: lat,
          longitud: lng,
          observaciones: null,
          radio_circunferencia: 1000,
          distancia: comunaMasCercana.distancia,
          coordenadas_click: { lat, lng },
          isNewPoint: true
        };
      }
    }

    return null;
  } catch (error) {
    console.error('Error al obtener información de comuna:', error);
    return null;
  }
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { lat, lng } = req.body;

    if (!lat || !lng) {
      return res.status(400).json({ error: 'Latitud y longitud son requeridas' });
    }

    const informacion = await obtenerInfoComuna(parseFloat(lat), parseFloat(lng));

    if (!informacion) {
      return res.status(404).json({ 
        error: 'No se pudo determinar la ubicación',
        data: {
          comuna: 'Ubicación Desconocida',
          region: 'Sin determinar',
          zona_porcentaje: null,
          tipo_validacion: null,
          estado: 'Sin datos',
          clasificacion: 'Sin Datos',
          num_clientes: null,
          tipos_servicios: null,
          latitud: lat,
          longitud: lng,
          observaciones: 'Ubicación fuera del área de cobertura conocida',
          radio_circunferencia: 1000,
          coordenadas_click: { lat, lng },
          isNewPoint: true
        }
      });
    }

    await logActivity('mapa_info', 'search', { lat, lng, comuna: informacion.comuna });
    
    res.status(200).json({
      success: true,
      data: informacion
    });
  } catch (error) {
    console.error('Error en búsqueda de ubicación:', error);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
}