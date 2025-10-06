// pages/api/admin/mapa-puntos-interes/index.js
import { getConnection } from '../../../../lib/db';
import { logActivity } from '../../../../lib/logger';

export default async function handler(req, res) {
    let connection;
    try {
        connection = await getConnection();
        
        if (req.method === 'GET') {
            // Obtener todos los puntos de interés
            const { region, comuna, tipo_punto, visible } = req.query;
            
            let query = `
                SELECT 
                    id, 
                    region, 
                    comuna, 
                    latitud, 
                    longitud, 
                    titulo, 
                    descripcion, 
                    tipo_punto, 
                    color, 
                    icono, 
                    visible,
                    created_at as fecha_creacion,
                    updated_at as fecha_actualizacion,
                    cliente as creado_por
                FROM mapa_puntos_interes 
                WHERE 1=1
            `;
            
            const params = [];
            
            // Filtros opcionales
            if (region) {
                query += ' AND region = ?';
                params.push(region);
            }
            
            if (comuna) {
                query += ' AND comuna = ?';
                params.push(comuna);
            }
            
            if (tipo_punto) {
                query += ' AND tipo_punto = ?';
                params.push(tipo_punto);
            }
            
            if (visible !== undefined) {
                query += ' AND visible = ?';
                params.push(visible === 'true');
            }
            
            query += ' ORDER BY region, comuna, titulo';
            
            const [rows] = await connection.execute(query, params);
            
            // Convertir latitud y longitud a números para evitar errores de toFixed
            const puntosConvertidos = rows.map(punto => ({
                ...punto,
                latitud: parseFloat(punto.latitud),
                longitud: parseFloat(punto.longitud)
            }));
            
            await logActivity(null, null, 'GET_POINTS', 'MAPA_ADMIN', `Puntos de interés obtenidos: ${rows.length}`, req.headers['x-forwarded-for'] || req.connection.remoteAddress);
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
                cliente,
                servicio,
                zona,
                tipo_validacion,
                estado = 'Activo',
                clasificacion = 'Sin Datos', 
                tipo_punto = 'cliente', 
                color = '#FF0000', 
                icono = 'marker', 
                visible = true,
                creado_por = null
            } = req.body;
            
            // Validaciones
            if (!region || !comuna || !latitud || !longitud || !titulo) {
                return res.status(400).json({ 
                    message: 'La región, comuna, latitud, longitud y título son obligatorios.' 
                });
            }
            
            if (isNaN(latitud) || isNaN(longitud)) {
                return res.status(400).json({ 
                    message: 'Latitud y longitud deben ser números válidos.' 
                });
            }
            
            if (latitud < -90 || latitud > 90) {
                return res.status(400).json({ 
                    message: 'La latitud debe estar entre -90 y 90 grados.' 
                });
            }
            
            if (longitud < -180 || longitud > 180) {
                return res.status(400).json({ 
                    message: 'La longitud debe estar entre -180 y 180 grados.' 
                });
            }
            
            if (titulo.length > 200) {
                return res.status(400).json({ 
                    message: 'El título no puede exceder 200 caracteres.' 
                });
            }
            
            // Validar tipo de punto
            const tiposValidos = ['comercial', 'residencial', 'industrial', 'educativo', 'salud', 'gobierno', 'otro'];
            if (!tiposValidos.includes(tipo_punto)) {
                return res.status(400).json({ 
                    message: `Tipo de punto inválido. Debe ser uno de: ${tiposValidos.join(', ')}` 
                });
            }
            
            // Validar formato de color hexadecimal
            const colorRegex = /^#[0-9A-F]{6}$/i;
            if (!colorRegex.test(color)) {
                return res.status(400).json({ 
                    message: 'El color debe estar en formato hexadecimal (#RRGGBB).' 
                });
            }
            
            const [result] = await connection.execute(
                `INSERT INTO mapa_puntos_interes 
                 (region, comuna, latitud, longitud, titulo, descripcion, cliente, servicio, zona, tipo_validacion, estado, clasificacion, tipo_punto, color, icono, visible, creado_por) 
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                [region.toUpperCase(), comuna.toUpperCase(), latitud, longitud, titulo, descripcion, cliente, servicio, zona, tipo_validacion, estado, clasificacion, tipo_punto, color, icono, visible, creado_por]
            );
            
            await logActivity(creado_por, null, 'CREATE_POINT', 'MAPA_ADMIN', `Punto de interés creado: ${titulo} en ${comuna}, ${region}`, req.headers['x-forwarded-for'] || req.connection.remoteAddress);
            return res.status(201).json({ 
                message: 'Punto de interés creado exitosamente.', 
                id: result.insertId 
            });
        } 
        
        else {
            res.setHeader('Allow', ['GET', 'POST']);
            return res.status(405).json({ message: `Método ${req.method} no permitido.` });
        }
    } catch (error) {
        await logActivity(null, null, 'ERROR', 'MAPA_ADMIN', `Error en API: ${error.message}`, req.headers['x-forwarded-for'] || req.connection.remoteAddress);
        return res.status(500).json({ message: 'Error interno del servidor.' });
    } finally {
        if (connection) connection.end();
    }
}