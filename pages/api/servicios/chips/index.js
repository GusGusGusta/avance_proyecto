// pages/api/servicios/chips/index.js
import { getConnection } from '../../../../lib/db';
import { logActivity } from '../../../../lib/logger';
import jwt from 'jsonwebtoken';

export default async function handler(req, res) {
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

        if (req.method === 'GET') {
            await handleGet(req, res, connection, user_id, user_name, ip_address);
        } else {
            res.setHeader('Allow', ['GET']);
            return res.status(405).json({ message: `Método ${req.method} no permitido.` });
        }
    } catch (error) {
        console.error('Error en la API de Chips:', error);
        return res.status(500).json({ message: 'Error interno del servidor.' });
    } finally {
        if (connection) connection.end();
    }
}

async function handleGet(req, res, connection, user_id, user_name, ip_address) {
    try {
        const [chips] = await connection.execute(`
            SELECT 
                c.id,
                c.serie,
                c.estado_individual,
                c.fecha_registro,
                c.fecha_activacion,
                c.id_solicitud,
                cp.nombre_paquete,
                cp.propietario_asignado,
                cp.estado as estado_paquete
            FROM chips c
            LEFT JOIN chip_paquetes cp ON c.id_paquete = cp.id
            ORDER BY c.fecha_registro DESC
        `);
        
        // Registrar actividad
        if (user_id && user_name) {
            await logActivity(user_id, user_name, 'READ', 'CHIPS', `Consultó lista de chips (${chips.length} registros)`, ip_address);
        }
        
        return res.status(200).json(chips);
    } catch (error) {
        console.error('Error al obtener chips:', error);
        return res.status(500).json({ message: 'Error al obtener la lista de chips.' });
    }
}



