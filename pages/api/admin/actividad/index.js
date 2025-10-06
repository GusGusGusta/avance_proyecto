// pages/api/admin/actividad/index.js
import { getConnection } from '../../../../lib/db';

export default async function handler(req, res) {
    let connection;
    try {
        connection = await getConnection();
        if (req.method === 'GET') {
            // Puedes añadir filtros, paginación y orden aquí según tus necesidades
            const [rows] = await connection.execute('SELECT * FROM RegistroActividades ORDER BY timestamp DESC LIMIT 100');
            return res.status(200).json(rows);
        } else {
            res.setHeader('Allow', ['GET']);
            return res.status(405).json({ message: `Método ${req.method} no permitido.` });
        }
    } catch (error) {
        console.error('Error en la API de RegistroActividades:', error);
        return res.status(500).json({ message: 'Error interno del servidor.' });
    } finally {
        if (connection) connection.end();
    }
}



