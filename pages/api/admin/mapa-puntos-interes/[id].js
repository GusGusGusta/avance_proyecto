// pages/api/admin/mapa-puntos-interes/[id].js
import { getConnection } from '../../../../lib/db';
import { logActivity } from '../../../../lib/logger';

export default async function handler(req, res) {
    const { id } = req.query;
    let connection;
    
    try {
        connection = await getConnection();
        
        if (req.method === 'GET') {
            // Obtener un punto de interés específico
            const [rows] = await connection.execute(
                `SELECT 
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
                    fecha_creacion,
                    fecha_actualizacion,
                    creado_por
                FROM mapa_puntos_interes 
                WHERE id = ?`,
                [id]
            );
            
            if (rows.length === 0) {
                return res.status(404).json({ message: 'Punto de interés no encontrado.' });
            }
            
            return res.status(200).json(rows[0]);
        }
        
        else if (req.method === 'PUT') {
            // Actualizar punto de interés
            const { 
                region, 
                comuna, 
                latitud, 
                longitud, 
                titulo, 
                descripcion, 
                cliente,
                servicio,
                zona,
                tipo_validacion,
                estado,
                clasificacion,
                tipo_punto, 
                color, 
                icono, 
                visible 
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
            
            // Verificar que el punto de interés existe
            const [existingRows] = await connection.execute(
                'SELECT id FROM mapa_puntos_interes WHERE id = ?',
                [id]
            );
            
            if (existingRows.length === 0) {
                return res.status(404).json({ message: 'Punto de interés no encontrado.' });
            }
            
            const [result] = await connection.execute(
                `UPDATE mapa_puntos_interes 
                 SET region = ?, comuna = ?, latitud = ?, longitud = ?, titulo = ?, 
                     descripcion = ?, cliente = ?, servicio = ?, zona = ?, tipo_validacion = ?,
                     estado = ?, clasificacion = ?, tipo_punto = ?, color = ?, icono = ?, visible = ?
                 WHERE id = ?`,
                [region.toUpperCase(), comuna.toUpperCase(), latitud, longitud, titulo, descripcion, cliente, servicio, zona, tipo_validacion, estado, clasificacion, tipo_punto, color, icono, visible, id]
            );
            
            if (result.affectedRows === 0) {
                return res.status(404).json({ message: 'Punto de interés no encontrado.' });
            }
            
            await logActivity(null, null, 'UPDATE_POINT', 'MAPA_ADMIN', `Punto de interés actualizado: ID ${id} - ${titulo}`, req.headers['x-forwarded-for'] || req.connection.remoteAddress);
            return res.status(200).json({ message: 'Punto de interés actualizado exitosamente.' });
        }
        
        else if (req.method === 'DELETE') {
            // Eliminar punto de interés
            const [result] = await connection.execute(
                'DELETE FROM mapa_puntos_interes WHERE id = ?',
                [id]
            );
            
            if (result.affectedRows === 0) {
                return res.status(404).json({ message: 'Punto de interés no encontrado.' });
            }
            
            await logActivity(null, null, 'DELETE_POINT', 'MAPA_ADMIN', `Punto de interés eliminado: ID ${id}`, req.headers['x-forwarded-for'] || req.connection.remoteAddress);
            return res.status(200).json({ message: 'Punto de interés eliminado exitosamente.' });
        }
        
        else {
            res.setHeader('Allow', ['GET', 'PUT', 'DELETE']);
            return res.status(405).json({ message: `Método ${req.method} no permitido.` });
        }
    } catch (error) {
        await logActivity(null, null, 'ERROR', 'MAPA_ADMIN', `Error en API mapa-puntos-interes/[id]: ${error.message}`, req.headers['x-forwarded-for'] || req.connection.remoteAddress);
        return res.status(500).json({ message: 'Error interno del servidor.' });
    } finally {
        if (connection) connection.end();
    }
}