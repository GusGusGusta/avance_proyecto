// pages/api/admin/mapa-comunas/[id].js
import { getConnection } from '../../../../lib/db';
import { logActivity } from '../../../../lib/logger';

export default async function handler(req, res) {
    const { id } = req.query;
    let connection;
    
    try {
        connection = await getConnection();
        
        if (req.method === 'GET') {
            // Obtener una comuna específica
            const [rows] = await connection.execute(
                `SELECT 
                    id, 
                    region, 
                    comuna, 
                    latitud, 
                    longitud, 
                    radio, 
                    zona, 
                    tipo_validacion, 
                    estado,
                    fecha_creacion,
                    fecha_actualizacion
                FROM mapa_comunas_coordenadas 
                WHERE id = ?`,
                [id]
            );
            
            if (rows.length === 0) {
                return res.status(404).json({ message: 'Comuna no encontrada.' });
            }
            
            return res.status(200).json(rows[0]);
        }
        
        else if (req.method === 'PUT') {
            // Actualizar comuna
            const { 
                region, 
                comuna, 
                latitud, 
                longitud, 
                radio, 
                zona, 
                tipo_validacion, 
                estado 
            } = req.body;
            
            // Validaciones
            if (!region || !comuna || !latitud || !longitud) {
                return res.status(400).json({ 
                    message: 'La región, comuna, latitud y longitud son obligatorias.' 
                });
            }
            
            if (isNaN(latitud) || isNaN(longitud) || isNaN(radio)) {
                return res.status(400).json({ 
                    message: 'Latitud, longitud y radio deben ser números válidos.' 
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
            
            if (radio < 100 || radio > 50000) {
                return res.status(400).json({ 
                    message: 'El radio debe estar entre 100 y 50000 metros.' 
                });
            }
            
            // Verificar que la comuna existe
            const [existingRows] = await connection.execute(
                'SELECT id FROM mapa_comunas_coordenadas WHERE id = ?',
                [id]
            );
            
            if (existingRows.length === 0) {
                return res.status(404).json({ message: 'Comuna no encontrada.' });
            }
            
            try {
                const [result] = await connection.execute(
                    `UPDATE mapa_comunas_coordenadas 
                     SET region = ?, comuna = ?, latitud = ?, longitud = ?, radio = ?, 
                         zona = ?, tipo_validacion = ?, estado = ?
                     WHERE id = ?`,
                    [region.toUpperCase(), comuna.toUpperCase(), latitud, longitud, radio, zona, tipo_validacion, estado, id]
                );
                
                if (result.affectedRows === 0) {
                    return res.status(404).json({ message: 'Comuna no encontrada.' });
                }
                
                await logActivity('system', 'Sistema', 'actualizacion', 'mapa-comunas', `Comuna actualizada: ID ${id} - ${comuna}, ${region}`, req.ip || 'unknown');
                return res.status(200).json({ message: 'Comuna actualizada exitosamente.' });
            } catch (dbError) {
                if (dbError.code === 'ER_DUP_ENTRY') {
                    return res.status(409).json({ 
                        message: 'Ya existe una comuna con ese nombre en la región especificada.' 
                    });
                }
                throw dbError;
            }
        }
        
        else if (req.method === 'DELETE') {
            // Eliminar comuna
            const [result] = await connection.execute(
                'DELETE FROM mapa_comunas_coordenadas WHERE id = ?',
                [id]
            );
            
            if (result.affectedRows === 0) {
                return res.status(404).json({ message: 'Comuna no encontrada.' });
            }
            
            await logActivity('system', 'Sistema', 'eliminacion', 'mapa-comunas', `Comuna eliminada: ID ${id}`, req.ip || 'unknown');
            return res.status(200).json({ message: 'Comuna eliminada exitosamente.' });
        }
        
        else {
            res.setHeader('Allow', ['GET', 'PUT', 'DELETE']);
            return res.status(405).json({ message: `Método ${req.method} no permitido.` });
        }
    } catch (error) {
        await logActivity('system', 'Sistema', 'error', 'mapa-comunas', `Error en la API de mapa-comunas/[id]: ${error.message}`, req.ip || 'unknown');
        return res.status(500).json({ message: 'Error interno del servidor.' });
    } finally {
        if (connection) connection.end();
    }
}