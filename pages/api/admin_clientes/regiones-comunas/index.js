// pages/api/admin_clientes/regiones-comunas/index.js
import { getConnection } from '../../../../lib/db';

export default async function handler(req, res) {
    let connection;
    try {
        connection = await getConnection();
        
        if (req.method === 'GET') {
            const [rows] = await connection.execute('SELECT id, region, comuna, zona, tipo_validacion, estado, latitud, longitud, radio, created_at, updated_at FROM Regiones_Comunas ORDER BY region, comuna');
            return res.status(200).json(rows);
        } 
        
        else if (req.method === 'POST') {
            const { region, comuna, zona, tipo_validacion, estado = true, latitud, longitud, radio = 5000 } = req.body;
            if (!region || !comuna) {
                return res.status(400).json({ message: 'La región y la comuna son obligatorias.' });
            }
            
            // Validar coordenadas si se proporcionan
            if (latitud !== undefined && latitud !== null && latitud !== '') {
                const lat = parseFloat(latitud);
                if (isNaN(lat) || lat < -90 || lat > 90) {
                    return res.status(400).json({ message: 'La latitud debe ser un número válido entre -90 y 90.' });
                }
            }
            
            if (longitud !== undefined && longitud !== null && longitud !== '') {
                const lng = parseFloat(longitud);
                if (isNaN(lng) || lng < -180 || lng > 180) {
                    return res.status(400).json({ message: 'La longitud debe ser un número válido entre -180 y 180.' });
                }
            }
            
            if (radio !== undefined && radio !== null && radio !== '') {
                const r = parseInt(radio);
                if (isNaN(r) || r < 100 || r > 50000) {
                    return res.status(400).json({ message: 'El radio debe ser un número válido entre 100 y 50000 metros.' });
                }
            }
            
            const [result] = await connection.execute(
                'INSERT INTO Regiones_Comunas (region, comuna, zona, tipo_validacion, estado, latitud, longitud, radio) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
                [
                    region, 
                    comuna, 
                    zona || null, 
                    tipo_validacion || null, 
                    estado,
                    latitud && latitud !== '' ? parseFloat(latitud) : null,
                    longitud && longitud !== '' ? parseFloat(longitud) : null,
                    radio && radio !== '' ? parseInt(radio) : 5000
                ]
            );
            return res.status(201).json({ message: 'Registro creado exitosamente.', id: result.insertId });
        } 
        
        else {
            res.setHeader('Allow', ['GET', 'POST']);
            return res.status(405).json({ message: `Método ${req.method} no permitido.` });
        }
    } catch (error) {
        console.error('Error en la API de Regiones y Comunas:', error);
        return res.status(500).json({ message: 'Error interno del servidor.' });
    } finally {
        if (connection) connection.end();
    }
}



