import { getConnection } from '../../../../lib/db';

// Coordenadas predefinidas de comunas chilenas
const COORDENADAS_COMUNAS = {
  'ALTO HOSPICIO': { center: [-20.2640, -70.1011], radius: 4000 },
  'ANTOFAGASTA': { center: [-23.6509, -70.3975], radius: 7000 },
  'SANTIAGO': { center: [-33.4489, -70.6693], radius: 8000 },
  'EL MONTE': { center: [-33.6833, -71.0167], radius: 3000 },
  'VALPARAÍSO': { center: [-33.0472, -71.6127], radius: 6000 },
  'CONCEPCIÓN': { center: [-36.8201, -73.0444], radius: 7000 },
  'LA SERENA': { center: [-29.9027, -71.2519], radius: 5000 },
  'TEMUCO': { center: [-38.7359, -72.5904], radius: 5000 },
  'PUERTO MONTT': { center: [-41.4693, -72.9424], radius: 6000 },
  'IQUIQUE': { center: [-20.2208, -70.1431], radius: 5000 },
  'ARICA': { center: [-18.4783, -70.3126], radius: 4000 },
  'CALAMA': { center: [-22.4667, -68.9333], radius: 4000 },
  'COPIAPÓ': { center: [-27.3665, -70.3316], radius: 3000 },
  'OVALLE': { center: [-30.5955, -71.1991], radius: 3000 },
  'VIÑA DEL MAR': { center: [-33.0153, -71.5500], radius: 5000 },
  'RANCAGUA': { center: [-34.1708, -70.7394], radius: 4000 },
  'TALCA': { center: [-35.4264, -71.6554], radius: 4000 },
  'CHILLÁN': { center: [-36.6085, -72.1034], radius: 3000 },
  'VALDIVIA': { center: [-39.8142, -73.2459], radius: 4000 },
  'OSORNO': { center: [-40.5736, -73.1341], radius: 4000 },
  'COYHAIQUE': { center: [-45.5752, -72.0662], radius: 3000 },
  'PUNTA ARENAS': { center: [-53.1638, -70.9171], radius: 5000 },
  'PUENTE ALTO': { center: [-33.6167, -70.5833], radius: 4000 },
  'MAIPÚ': { center: [-33.5167, -70.7667], radius: 4000 },
  'LAS CONDES': { center: [-33.4167, -70.5333], radius: 3000 },
  'PROVIDENCIA': { center: [-33.4333, -70.6167], radius: 2000 },
  'ÑUÑOA': { center: [-33.4500, -70.6000], radius: 2000 },
  'LA FLORIDA': { center: [-33.5167, -70.5833], radius: 3000 },
  'PEÑALOLÉN': { center: [-33.4833, -70.5333], radius: 3000 },
  'SAN MIGUEL': { center: [-33.4833, -70.6500], radius: 2000 },
  'QUILICURA': { center: [-33.3667, -70.7333], radius: 3000 },
  'PUDAHUEL': { center: [-33.4500, -70.7667], radius: 4000 },
  'CERRILLOS': { center: [-33.5000, -70.7167], radius: 2000 },
  'ESTACIÓN CENTRAL': { center: [-33.4667, -70.6833], radius: 2000 },
  'INDEPENDENCIA': { center: [-33.4167, -70.6667], radius: 2000 },
  'RECOLETA': { center: [-33.4167, -70.6500], radius: 2000 },
  'HUECHURABA': { center: [-33.3833, -70.6333], radius: 3000 },
  'VITACURA': { center: [-33.3833, -70.5667], radius: 3000 },
  'LO BARNECHEA': { center: [-33.3500, -70.5167], radius: 4000 },
  'MACUL': { center: [-33.4833, -70.6000], radius: 2000 },
  'SAN JOAQUÍN': { center: [-33.5000, -70.6333], radius: 2000 },
  'LA GRANJA': { center: [-33.5333, -70.6167], radius: 2000 },
  'SAN RAMÓN': { center: [-33.5333, -70.6500], radius: 2000 },
  'LA PINTANA': { center: [-33.5833, -70.6333], radius: 3000 },
  'EL BOSQUE': { center: [-33.5667, -70.6667], radius: 2000 },
  'PEDRO AGUIRRE CERDA': { center: [-33.5000, -70.6833], radius: 2000 },
  'LO ESPEJO': { center: [-33.5167, -70.7000], radius: 2000 },
  'SAN BERNARDO': { center: [-33.5833, -70.7000], radius: 4000 },
  'CALERA DE TANGO': { center: [-33.6167, -70.7833], radius: 2000 },
  'BUIN': { center: [-33.7333, -70.7333], radius: 3000 },
  'PAINE': { center: [-33.8167, -70.7333], radius: 3000 },
  'MELIPILLA': { center: [-33.6833, -71.2167], radius: 3000 },
  'TALAGANTE': { center: [-33.6667, -70.9333], radius: 2000 },
  'PEÑAFLOR': { center: [-33.6167, -70.8833], radius: 2000 },
  'PADRE HURTADO': { center: [-33.5667, -70.8333], radius: 2000 },
  'CURACAVÍ': { center: [-33.4000, -71.1333], radius: 2000 },
  'LAMPA': { center: [-33.2833, -70.8833], radius: 3000 },
  'TIL TIL': { center: [-33.0833, -70.9333], radius: 2000 },
  'COLINA': { center: [-33.2000, -70.6833], radius: 3000 },
  'PIRQUE': { center: [-33.6667, -70.5833], radius: 2000 },
  'SAN JOSÉ DE MAIPO': { center: [-33.6333, -70.3500], radius: 4000 }
};

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', ['GET']);
    return res.status(405).json({ error: `Method ${req.method} Not Allowed` });
  }

  let connection;
  try {
    connection = await getConnection();
    
    // Obtener todas las regiones y comunas
    const [regionesComunas] = await connection.execute(
      'SELECT id, region, comuna, zona, tipo_validacion, estado FROM Regiones_Comunas WHERE estado = 1 ORDER BY region, comuna'
    );

    // Obtener coordenadas existentes en mapa_info
    const [mapaInfo] = await connection.execute(
      'SELECT comuna, latitud, longitud, radio_circunferencia FROM mapa_info'
    );

    // Crear un mapa de coordenadas existentes
    const coordenadasExistentes = {};
    mapaInfo.forEach(info => {
      coordenadasExistentes[info.comuna.toUpperCase()] = {
        latitud: info.latitud,
        longitud: info.longitud,
        radio: info.radio_circunferencia
      };
    });

    // Combinar datos
    const coordenadasCombinadas = regionesComunas.map(item => {
      const comunaUpper = item.comuna.toUpperCase();
      
      // Buscar coordenadas en mapa_info primero, luego en coordenadas predefinidas
      let coordenadas = coordenadasExistentes[comunaUpper];
      
      if (!coordenadas && COORDENADAS_COMUNAS[comunaUpper]) {
        coordenadas = {
          latitud: COORDENADAS_COMUNAS[comunaUpper].center[0],
          longitud: COORDENADAS_COMUNAS[comunaUpper].center[1],
          radio: COORDENADAS_COMUNAS[comunaUpper].radius
        };
      }
      
      // Si no hay coordenadas, usar valores por defecto
      if (!coordenadas) {
        coordenadas = {
          latitud: -33.4489, // Santiago por defecto
          longitud: -70.6693,
          radio: 3000
        };
      }

      return {
        id: item.id,
        region: item.region,
        comuna: item.comuna,
        zona: item.zona,
        tipo_validacion: item.tipo_validacion,
        estado: item.estado,
        latitud: coordenadas.latitud,
        longitud: coordenadas.longitud,
        radio: coordenadas.radio,
        tiene_coordenadas_personalizadas: !!coordenadasExistentes[comunaUpper]
      };
    });

    res.status(200).json(coordenadasCombinadas);

  } catch (error) {
    console.error('Error fetching combined coordinates:', error);
    res.status(500).json({ error: 'Error interno del servidor' });
  } finally {
    if (connection) {
      await connection.release();
    }
  }
}