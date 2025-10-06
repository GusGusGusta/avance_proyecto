import { query } from '../../../../lib/db';
import { logActivity } from '../../../../lib/logger';

export default async function handler(req, res) {
  try {
    if (req.method === 'GET') {
      // Obtener todas las comunas con sus coordenadas
      const { region, comuna, estado } = req.query;
      
      let sql = 'SELECT * FROM mapa_comunas_coordenadas WHERE 1=1';
      const params = [];
      
      if (region) {
        sql += ' AND region = ?';
        params.push(region);
      }
      
      if (comuna) {
        sql += ' AND comuna LIKE ?';
        params.push(`%${comuna}%`);
      }
      
      if (estado !== undefined) {
        sql += ' AND estado = ?';
        params.push(estado === 'true' ? 1 : 0);
      }
      
      sql += ' ORDER BY region, comuna';
      
      const comunas = await query(sql, params);
      
      // Convertir latitud y longitud a números para evitar errores de toFixed
      const comunasConvertidas = comunas.map(comuna => ({
        ...comuna,
        latitud: parseFloat(comuna.latitud),
        longitud: parseFloat(comuna.longitud),
        radio: parseInt(comuna.radio)
      }));
      
      await logActivity(null, null, 'GET_COMUNAS', 'MAPA_ADMIN', `Comunas coordenadas obtenidas: ${comunas.length}`, req.headers['x-forwarded-for'] || req.connection.remoteAddress);
      return res.status(200).json(comunasConvertidas);
      
    } else if (req.method === 'POST') {
      // Crear nueva comuna con coordenadas
      const {
        region,
        comuna,
        latitud,
        longitud,
        radio = 3000,
        zona,
        tipo_validacion,
        estado = true
      } = req.body;
      
      // Validaciones
      if (!region || !comuna || !latitud || !longitud) {
        return res.status(400).json({
          error: 'Los campos region, comuna, latitud y longitud son obligatorios'
        });
      }
      
      // Validar tipos de datos
      if (typeof latitud !== 'number' || typeof longitud !== 'number') {
        return res.status(400).json({
          error: 'Latitud y longitud deben ser números'
        });
      }
      
      // Validar rangos de coordenadas (Chile)
      if (latitud < -56 || latitud > -17 || longitud < -110 || longitud > -66) {
        return res.status(400).json({
          error: 'Las coordenadas están fuera del rango válido para Chile'
        });
      }
      
      // Validar radio
      if (radio < 500 || radio > 50000) {
        return res.status(400).json({
          error: 'El radio debe estar entre 500 y 50000 metros'
        });
      }
      
      const sql = `
        INSERT INTO mapa_comunas_coordenadas 
        (region, comuna, latitud, longitud, radio, zona, tipo_validacion, estado)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `;
      
      const result = await query(sql, [
        region,
        comuna.toUpperCase(),
        latitud,
        longitud,
        radio,
        zona,
        tipo_validacion,
        estado
      ]);
      
      await logActivity(null, null, 'CREATE_COMUNA', 'MAPA_ADMIN', `Comuna creada: ${comuna} en ${region}`, req.headers['x-forwarded-for'] || req.connection.remoteAddress);
      
      return res.status(201).json({
        id: result.insertId,
        message: 'Comuna creada exitosamente'
      });
      
    } else {
      res.setHeader('Allow', ['GET', 'POST']);
      return res.status(405).json({ error: 'Método no permitido' });
    }
    
  } catch (error) {
    await logActivity(null, null, 'ERROR', 'MAPA_ADMIN', `Error en API mapa-comunas-coordenadas: ${error.message}`, req.headers['x-forwarded-for'] || req.connection.remoteAddress);
    
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({
        error: 'Ya existe una comuna con ese nombre en la región especificada'
      });
    }
    
    return res.status(500).json({
      error: 'Error interno del servidor'
    });
  }
}