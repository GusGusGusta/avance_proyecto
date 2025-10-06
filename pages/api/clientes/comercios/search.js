// pages/api/clientes/comercios/search.js
import { getConnection } from '../../../../lib/db';
import { logActivity } from '../../../../lib/logger';
import jwt from 'jsonwebtoken';

export default async function handler(req, res) {
    if (req.method !== 'GET') {
        return res.status(405).json({ message: 'Método no permitido' });
    }

    const { q, region, comuna } = req.query;
    let connection;
    const ip_address = req.headers['x-forwarded-for'] || req.connection.remoteAddress;

    const token = req.cookies.authToken;
    let user_id = null;
    let user_name = null;

    if (token) {
        try {
            const decodedToken = jwt.verify(token, process.env.JWT_SECRET);
            user_id = decodedToken.userId;
            user_name = decodedToken.userName;
        } catch (error) {
            console.error("Error al decodificar token para registro de actividad:", error.message);
        }
    }

    try {
        connection = await getConnection();

        if (!q || q.length < 2) {
            return res.status(400).json({ message: 'La consulta debe tener al menos 2 caracteres' });
        }

        if (!region) {
            return res.status(400).json({ message: 'La región es requerida' });
        }

        // Corrected SQL Query: Removed the JOIN and directly use columns from 'comercios'
        let query = `
            SELECT
                id,
                nombre_comercio,
                rut,
                contacto,
                direccion,
                region,
                comuna
            FROM comercios
            WHERE region = ?
        `;

        let params = [region];

        if (comuna) {
            query += ` AND comuna = ?`;
            params.push(comuna);
        }

        query += ` AND (nombre_comercio LIKE ? OR rut LIKE ?)`;
        const searchTerm = `%${q}%`;
        params.push(searchTerm, searchTerm);

        query += ` ORDER BY nombre_comercio ASC LIMIT 10`;

        console.log("Executing SQL Query:", query);
        console.log("With parameters:", params);

        const [results] = await connection.execute(query, params);

        await logActivity(
            user_id,
            user_name,
            'SEARCH',
            'COMERCIOS',
            `Búsqueda: ${q}, Región: ${region}${comuna ? `, Comuna: ${comuna}` : ''}`,
            ip_address
        );

        res.status(200).json(results);
    } catch (error) {
        console.error('Error en búsqueda de comercios:', error);
        res.status(500).json({ message: 'Error interno del servidor.' });
    } finally {
        if (connection) connection.release();
    }
}



