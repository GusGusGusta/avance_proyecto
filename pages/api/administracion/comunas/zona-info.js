// pages/api/administracion/comunas/zona-info.js
import { getConnection } from '../../../../lib/db';

export default async function handler(req, res) {
    let connection;
    try {
        connection = await getConnection();
        
        if (req.method === 'GET') {
            const { region, comuna } = req.query;
            
            if (!region || !comuna) {
                return res.status(400).json({ error: 'Región y comuna son obligatorios' });
            }
            
            // Buscar información de zona y tipo_validación
            const [rows] = await connection.execute(
                'SELECT zona, tipo_validacion FROM Regiones_Comunas WHERE region = ? AND comuna = ? LIMIT 1',
                [region, comuna]
            );
            
            if (rows.length === 0) {
                return res.status(404).json({ 
                    error: 'No se encontró información para esta región y comuna',
                    zona: null,
                    tipo_validacion: null
                });
            }
            
            const info = rows[0];
            res.status(200).json({
                zona: info.zona,
                tipo_validacion: info.tipo_validacion,
                success: true
            });
        } else {
            res.setHeader('Allow', ['GET']);
            res.status(405).end(`Method ${req.method} Not Allowed`);
        }
    } catch (error) {
        console.error('Error en API de zona-info:', error);
        res.status(500).json({ error: 'Error interno del servidor' });
    } finally {
        if (connection) {
            await connection.end();
        }
    }
}