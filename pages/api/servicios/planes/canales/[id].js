// pages/api/servicios/planes/canales/[id].js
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

        if (req.method === 'PUT') {
            await handlePut(req, res, connection, user_id, user_name, ip_address);
        } else {
            res.setHeader('Allow', ['PUT']);
            return res.status(405).json({ message: `Método ${req.method} no permitido.` });
        }
    } catch (error) {
        console.error('Error en la API de Canales [id]:', error);
        return res.status(500).json({ message: 'Error interno del servidor.' });
    } finally {
        if (connection) connection.end();
    }
}

// PUT - Actualizar canal específico
async function handlePut(req, res, connection, user_id, user_name, ip_address) {
    try {
        const { id } = req.query;
        const { nombre_canal, estado } = req.body;

        // Validaciones básicas
        if (!id) {
            return res.status(400).json({ message: 'ID del canal es requerido.' });
        }

        if (!nombre_canal) {
            return res.status(400).json({ message: 'Nombre del canal es requerido.' });
        }

        if (estado && !['activo', 'inactivo'].includes(estado)) {
            return res.status(400).json({ message: 'Estado debe ser "activo" o "inactivo".' });
        }

        // Verificar que el canal existe
        const [existingChannel] = await connection.execute(
            'SELECT * FROM canales_streaming WHERE id = ?',
            [id]
        );

        if (existingChannel.length === 0) {
            return res.status(404).json({ message: 'Canal no encontrado.' });
        }

        // Verificar si ya existe otro canal con el mismo nombre (excluyendo el actual)
        const [duplicateChannel] = await connection.execute(
            'SELECT id FROM canales_streaming WHERE nombre_canal = ? AND id != ?',
            [nombre_canal, id]
        );

        if (duplicateChannel.length > 0) {
            return res.status(409).json({ message: 'Ya existe otro canal con este nombre.' });
        }

        // Actualizar canal
        await connection.execute(
            'UPDATE canales_streaming SET nombre_canal = ?, estado = ? WHERE id = ?',
            [nombre_canal, estado || existingChannel[0].estado, id]
        );

        // Registrar actividad
        if (user_id && user_name) {
            await logActivity(user_id, user_name, 'update', 'CANALES', `Actualizó canal: ${nombre_canal}`, ip_address);
        }

        return res.status(200).json({ message: 'Canal actualizado exitosamente.' });
    } catch (error) {
        console.error('Error al actualizar canal:', error);
        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({ message: 'Ya existe otro canal con este nombre.' });
        }
        return res.status(500).json({ message: 'Error al actualizar canal.' });
    }
}