import { getConnection } from '../../../../../lib/db';
import { logActivity } from '../../../../../lib/logger';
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
            return await handleGet(req, res, connection, user_id, user_name, ip_address);
        } else {
            res.setHeader('Allow', ['GET']);
            return res.status(405).json({ message: 'Método no permitido.' });
        }
    } catch (error) {
        console.error('Error en la API de Chips del Paquete:', error);
        return res.status(500).json({ message: 'Error interno del servidor.' });
    } finally {
        if (connection) connection.end();
    }
}

// GET - Obtener todos los chips de un paquete específico
async function handleGet(req, res, connection, user_id, user_name, ip_address) {
    try {
        const { id } = req.query;
        
        if (!id) {
            return res.status(400).json({ message: 'ID del paquete es requerido.' });
        }
        
        // Verificar que el paquete existe
        const [paquete] = await connection.execute(
            'SELECT id, nombre_paquete FROM chip_paquetes WHERE id = ?',
            [id]
        );
        
        if (paquete.length === 0) {
            return res.status(404).json({ message: 'Paquete no encontrado.' });
        }
        
        // Obtener todos los chips del paquete
        const [chips] = await connection.execute(`
            SELECT 
                c.id,
                c.serie,
                c.estado_individual,
                c.fecha_registro,
                c.fecha_activacion,
                c.id_solicitud
            FROM chips c
            WHERE c.id_paquete = ?
            ORDER BY c.fecha_registro ASC
        `, [id]);
        
        // Registrar actividad
        if (user_id && user_name) {
            await logActivity(
                user_id,
                user_name,
                'READ',
                'PAQUETES',
                `Consultó chips del paquete ID: ${id}`,
                ip_address
            );
        }
        
        return res.status(200).json({
            paquete: paquete[0],
            chips: chips
        });
    } catch (error) {
        console.error('Error al obtener chips del paquete:', error);
        return res.status(500).json({ message: 'Error al obtener chips del paquete.' });
    }
}