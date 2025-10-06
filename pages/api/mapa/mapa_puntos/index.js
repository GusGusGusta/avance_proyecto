import { query } from '../../../../lib/db';
import { logActivity } from '../../../../lib/logger';

export default async function handler(req, res) {
  try {
    if (req.method === 'GET') {
      // Obtener todos los puntos de interés
      const { region, comuna, tipo_punto, visible, servicio, zona } = req.query;
      
      let sql = `
        SELECT 
          id, 
          region, 
          comuna, 
          latitud, 
          longitud, 
          titulo, 
          descripcion, 
          rut_cliente,
          cliente,
          servicio,
          zona,
          tipo_validacion,
          estado_solicitud,
          tipo_punto, 
          color, 
          icono, 
          visible,
          id_solicitud,
          created_at,
          updated_at
        FROM mapa_puntos_interes 
        WHERE 1=1
      `;
      
      const params = [];
      
      // Filtros opcionales
      if (region) {
        sql += ' AND region = ?';
        params.push(region);
      }
      
      if (comuna) {
        sql += ' AND comuna = ?';
        params.push(comuna);
      }
      
      if (tipo_punto) {
        sql += ' AND tipo_punto = ?';
        params.push(tipo_punto);
      }
      
      // Manejar múltiples servicios
      if (servicio) {
        const servicios = Array.isArray(servicio) ? servicio : [servicio];
        if (servicios.length > 0) {
          const placeholders = servicios.map(() => '?').join(',');
          sql += ` AND servicio IN (${placeholders})`;
          params.push(...servicios);
        }
      }
      
      // Manejar múltiples estados de solicitud
      if (req.query.estado_solicitud) {
        const estados = Array.isArray(req.query.estado_solicitud) ? req.query.estado_solicitud : [req.query.estado_solicitud];
        if (estados.length > 0) {
          const placeholders = estados.map(() => '?').join(',');
          sql += ` AND estado_solicitud IN (${placeholders})`;
          params.push(...estados);
        }
      }
      
      if (zona) {
        sql += ' AND zona = ?';
        params.push(zona);
      }
      
      if (visible !== undefined) {
        sql += ' AND visible = ?';
        params.push(visible === 'true' ? 1 : 0);
      }
      
      sql += ' ORDER BY region, comuna, titulo';
      
      const puntos = await query(sql, params);
      
      // Convertir latitud y longitud a números para evitar errores de toFixed
      const puntosConvertidos = puntos.map(punto => ({
        ...punto,
        latitud: parseFloat(punto.latitud),
        longitud: parseFloat(punto.longitud)
      }));
      
      await logActivity(null, null, 'GET_POINTS', 'MAPA', `Puntos de interés obtenidos: ${puntos.length}`, req.headers['x-forwarded-for'] || req.connection.remoteAddress);
      return res.status(200).json(puntosConvertidos);
    } 
    
    else if (req.method === 'POST') {
      // Crear nuevo punto de interés
      const { 
        region, 
        comuna, 
        latitud, 
        longitud, 
        titulo, 
        descripcion = null,
        rut_cliente,
        cliente,
        servicio,
        zona,
        tipo_validacion,
        estado_solicitud = 'SOLICITADA',
        tipo_punto = 'cliente', 
        color = '#FF0000', 
        icono = 'marker', 
        visible = true,
        id_solicitud = null
      } = req.body;
      
      // Validaciones
      if (!region || !comuna || !latitud || !longitud || !titulo || !rut_cliente) {
        return res.status(400).json({ 
          error: 'Los campos region, comuna, latitud, longitud, titulo y rut_cliente son obligatorios' 
        });
      }
      
      if (isNaN(latitud) || isNaN(longitud)) {
        return res.status(400).json({ 
          error: 'Latitud y longitud deben ser números válidos' 
        });
      }
      
      if (latitud < -90 || latitud > 90) {
        return res.status(400).json({ 
          error: 'La latitud debe estar entre -90 y 90 grados' 
        });
      }
      
      if (longitud < -180 || longitud > 180) {
        return res.status(400).json({ 
          error: 'La longitud debe estar entre -180 y 180 grados' 
        });
      }
      
      if (titulo.length > 200) {
        return res.status(400).json({ 
          error: 'El título no puede exceder 200 caracteres' 
        });
      }
      
      // Validar tipo de punto
      const tiposValidos = ['cliente', 'comercial', 'residencial', 'industrial', 'educativo', 'salud', 'gobierno', 'otro'];
      if (!tiposValidos.includes(tipo_punto)) {
        return res.status(400).json({ 
          error: `Tipo de punto inválido. Debe ser uno de: ${tiposValidos.join(', ')}` 
        });
      }
      
      // Validar formato de color hexadecimal
      const colorRegex = /^#[0-9A-F]{6}$/i;
      if (!colorRegex.test(color)) {
        return res.status(400).json({ 
          error: 'El color debe estar en formato hexadecimal (#RRGGBB)' 
        });
      }
      
      const sql = `
        INSERT INTO mapa_puntos_interes 
        (region, comuna, latitud, longitud, titulo, descripcion, rut_cliente, cliente, servicio, zona, tipo_validacion, estado_solicitud, tipo_punto, color, icono, visible, id_solicitud) 
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `;
      
      const result = await query(sql, [
        region.toUpperCase(), 
        comuna.toUpperCase(), 
        latitud, 
        longitud, 
        titulo, 
        descripcion, 
        rut_cliente,
        cliente, 
        servicio, 
        zona, 
        tipo_validacion, 
        estado_solicitud, 
        tipo_punto, 
        color, 
        icono, 
        visible,
        id_solicitud
      ]);
      
      await logActivity(null, null, 'CREATE_POINT', 'MAPA', `Punto de interés creado: ${titulo} en ${comuna}, ${region}`, req.headers['x-forwarded-for'] || req.connection.remoteAddress);
      return res.status(201).json({ 
        message: 'Punto de interés creado exitosamente', 
        id: result.insertId 
      });
    } 
    
    else {
      res.setHeader('Allow', ['GET', 'POST']);
      return res.status(405).json({ error: `Método ${req.method} no permitido` });
    }
  } catch (error) {
    await logActivity(null, null, 'ERROR', 'MAPA', `Error en API mapa-puntos: ${error.message}`, req.headers['x-forwarded-for'] || req.connection.remoteAddress);
    
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({
        error: 'Ya existe un punto con esos datos'
      });
    }
    
    return res.status(500).json({ 
      error: 'Error interno del servidor' 
    });
  }
}