// pages/api/admin/mapa-comunas/index.js
import { getConnection } from '../../../../lib/db';
import { logActivity } from '../../../../lib/logger';

export default async function handler(req, res) {
    let connection;
    try {
        connection = await getConnection();
        
        if (req.method === 'GET') {
            // Obtener todas las comunas con sus coordenadas
            const [rows] = await connection.execute(`
                SELECT 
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
                ORDER BY region, comuna
            `);
            
            await logActivity('system', 'Sistema', 'consulta', 'mapa-comunas', `Consultadas ${rows.length} comunas del mapa`, req.ip || 'unknown');
            return res.status(200).json(rows);
        } 
        
        else if (req.method === 'POST') {
            // Crear nueva comuna con coordenadas
            const { 
                region, 
                comuna, 
                latitud, 
                longitud, 
                radio = 3000, 
                zona = null, 
                tipo_validacion = null, 
                estado = true 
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
            
            try {
                const [result] = await connection.execute(
                    `INSERT INTO mapa_comunas_coordenadas 
                     (region, comuna, latitud, longitud, radio, zona, tipo_validacion, estado) 
                     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
                    [region.toUpperCase(), comuna.toUpperCase(), latitud, longitud, radio, zona, tipo_validacion, estado]
                );
                
                await logActivity('system', 'Sistema', 'creacion', 'mapa-comunas', `Nueva comuna creada: ${comuna}, ${region} - ID: ${result.insertId}`, req.ip || 'unknown');
                return res.status(201).json({ 
                    message: 'Comuna creada exitosamente.', 
                    id: result.insertId 
                });
            } catch (dbError) {
                if (dbError.code === 'ER_DUP_ENTRY') {
                    return res.status(409).json({ 
                        message: 'Ya existe una comuna con ese nombre en la región especificada.' 
                    });
                }
                throw dbError;
            }
        } 
        
        else {
            res.setHeader('Allow', ['GET', 'POST']);
            return res.status(405).json({ message: `Método ${req.method} no permitido.` });
        }
    } catch (error) {
        await logActivity('system', 'Sistema', 'error', 'mapa-comunas', `Error en la API de mapa-comunas: ${error.message}`, req.ip || 'unknown');
        return res.status(500).json({ message: 'Error interno del servidor.' });
    } finally {
        if (connection) connection.end();
    }
}