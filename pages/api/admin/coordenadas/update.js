import { getConnection } from '../../../../lib/db';
import { logActivity } from '../../../../lib/logger';

export default async function handler(req, res) {
  if (req.method !== 'PUT') {
    res.setHeader('Allow', ['PUT']);
    return res.status(405).json({ error: `Method ${req.method} Not Allowed` });
  }

  let connection;
  try {
    connection = await getConnection();
    const { comuna, latitud, longitud, radio } = req.body;

    if (!comuna || latitud === undefined || longitud === undefined || !radio) {
      return res.status(400).json({ 
        error: 'Comuna, latitud, longitud y radio son requeridos' 
      });
    }

    // Validar rangos de coordenadas para Chile
    if (latitud < -56 || latitud > -17) {
      return res.status(400).json({ 
        error: 'Latitud fuera del rango válido para Chile (-56 a -17)' 
      });
    }

    if (longitud < -75 || longitud > -66) {
      return res.status(400).json({ 
        error: 'Longitud fuera del rango válido para Chile (-75 a -66)' 
      });
    }

    if (radio < 500 || radio > 50000) {
      return res.status(400).json({ 
        error: 'Radio debe estar entre 500 y 50,000 metros' 
      });
    }

    // Verificar si existe en mapa_info
    const [existingRows] = await connection.execute(
      'SELECT id FROM mapa_info WHERE UPPER(comuna) = UPPER(?)',
      [comuna]
    );

    if (existingRows.length > 0) {
      // Actualizar registro existente
      await connection.execute(
        'UPDATE mapa_info SET latitud = ?, longitud = ?, radio_circunferencia = ?, updated_at = NOW() WHERE id = ?',
        [latitud, longitud, radio, existingRows[0].id]
      );
    } else {
      // Obtener información de región desde Regiones_Comunas
      const [regionRows] = await connection.execute(
        'SELECT region, zona, tipo_validacion FROM Regiones_Comunas WHERE UPPER(comuna) = UPPER(?)',
        [comuna]
      );

      const regionInfo = regionRows.length > 0 ? regionRows[0] : {
        region: 'Sin asignar',
        zona: null,
        tipo_validacion: null
      };

      // Crear nuevo registro
      await connection.execute(
        'INSERT INTO mapa_info (comuna, region, latitud, longitud, radio_circunferencia, zona_porcentaje, tipo_validacion, estado, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, "Activo", NOW(), NOW())',
        [comuna, regionInfo.region, latitud, longitud, radio, regionInfo.zona, regionInfo.tipo_validacion]
      );
    }

    await logActivity('coordenadas', 'update_coordinates', {
      comuna,
      latitud,
      longitud,
      radio
    });

    res.status(200).json({ 
      message: 'Coordenadas actualizadas exitosamente',
      data: { comuna, latitud, longitud, radio }
    });

  } catch (error) {
    console.error('Error updating coordinates:', error);
    res.status(500).json({ error: 'Error interno del servidor' });
  } finally {
    if (connection) {
      await connection.end();
    }
  }
}