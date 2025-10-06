// pages/api/administracion/comunas/index.js
import { getConnection } from '../../../../lib/db';

export default async function handler(req, res) {
    let connection;
    try {
        connection = await getConnection();
        
        if (req.method === 'GET') {
            const [rows] = await connection.execute('SELECT id, region, comuna, zona, tipo_validacion, estado FROM Regiones_Comunas ORDER BY region, comuna');
            
            // Agrupar por región
            const regionesComunas = {};
            rows.forEach(row => {
                if (!regionesComunas[row.region]) {
                    regionesComunas[row.region] = [];
                }
                regionesComunas[row.region].push(row.comuna);
            });
            
            res.status(200).json(regionesComunas);
        } else if (req.method === 'POST') {
            const { region, comuna, zona, tipo_validacion, estado } = req.body;
            
            if (!region || !comuna) {
                return res.status(400).json({ error: 'Región y comuna son obligatorios' });
            }
            
            const [result] = await connection.execute(
                'INSERT INTO Regiones_Comunas (region, comuna, zona, tipo_validacion, estado) VALUES (?, ?, ?, ?, ?)',
                [region, comuna, zona || '', tipo_validacion || 'ACTIVO', estado || 'ACTIVO']
            );
            
            res.status(201).json({ id: result.insertId, message: 'Comuna creada exitosamente' });
        } else {
            res.setHeader('Allow', ['GET', 'POST']);
            res.status(405).end(`Method ${req.method} Not Allowed`);
        }
    } catch (error) {
        console.error('Error en API de comunas:', error);
        res.status(500).json({ error: 'Error interno del servidor' });
    } finally {
        if (connection) {
            await connection.end();
        }
    }
}