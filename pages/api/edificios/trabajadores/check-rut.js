// pages/api/edificios/trabajadores/check-rut.js
import { getConnection } from '../../../../lib/db';

export default async function handler(req, res) {
    if (req.method !== 'GET') {
        res.setHeader('Allow', ['GET']);
        return res.status(405).json({ message: `Método ${req.method} no permitido.` });
    }

    const { rut } = req.query;

    if (!rut) {
        return res.status(400).json({ message: 'RUT es requerido.' });
    }

    let connection;
    
    try {
        connection = await getConnection();
        
        const [rows] = await connection.execute(
            'SELECT COUNT(*) as count FROM Trabajadores WHERE rut = ? AND estado = TRUE',
            [rut.toUpperCase()]
        );
        
        return res.status(200).json({ exists: rows[0].count > 0 });
    } catch (error) {
        console.error('Error al verificar RUT:', error);
        return res.status(500).json({ message: 'Error interno del servidor.' });
    } finally {
        if (connection) connection.end();
    }
}