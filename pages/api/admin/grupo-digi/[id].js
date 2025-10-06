// pages/api/admin/grupo-digi/[id].js
import { getConnection } from '../../../../lib/db';
import { logActivity } from '@/lib/logger'; // Import logActivity
import jwt from 'jsonwebtoken'; // Import jwt

export default async function handler(req, res) {
    const { id } = req.query;
    let connection;
    const ipAddress = req.headers['x-forwarded-for'] || req.connection.remoteAddress;
    let actingUserId = null;
    let actingUserName = null;

    // Obtener userId y userName del token si está logueado para acciones de PUT
    const authToken = req.cookies.authToken;
    if (authToken) {
        try {
            const decoded = jwt.verify(authToken, process.env.JWT_SECRET);
            actingUserId = decoded.userId;
            actingUserName = decoded.userName || null;
        } catch (error) {
            console.warn('Token de log inválido:', error);
        }
    }

    try {
        connection = await getConnection();

        if (req.method === 'PUT') {
            const { nombre, estado } = req.body;
            if (!nombre) {
                return res.status(400).json({ message: 'El nombre del grupo es obligatorio.' });
            }
            const [result] = await connection.execute(
                'UPDATE Grupo_Digi SET nombre = ?, estado = ? WHERE id = ?',
                [nombre, estado, id]
            );
            if (result.affectedRows === 0) {
                return res.status(404).json({ message: 'Grupo no encontrado para actualizar.' });
            }
            // Determinar el tipo de acción para el log
            const actionType = typeof estado === 'boolean' ? (estado ? 'ENABLE' : 'DISABLE') : 'UPDATE';
            const description = typeof estado === 'boolean' ? 
                `Grupo Digi con ID ${id} ${estado ? 'habilitado' : 'deshabilitado'}.` :
                `Grupo Digi con ID ${id} actualizado.`;

            // Registrar actividad de actualización o cambio de estado
            await logActivity(
                actingUserId,
                actingUserName,
                actionType,
                'GRUPO_DIGI',
                description,
                ipAddress
            );
            return res.status(200).json({ message: 'Grupo actualizado exitosamente.' });
        } 
        
        // Se elimina el método DELETE, ya no se permite la eliminación directa.
        // else if (req.method === 'DELETE') {
        //     // ... (código de eliminación anterior si existiera)
        // }
        
        else {
            res.setHeader('Allow', ['PUT']); // Solo PUT permitido para este endpoint
            return res.status(405).json({ message: `Método ${req.method} no permitido.` });
        }
    } catch (error) {
        console.error('Error en la API de Grupo_Digi por ID:', error);
        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({ message: 'El nombre de este grupo ya existe.' });
        }
        return res.status(500).json({ message: 'Error interno del servidor.' });
    } finally {
        if (connection) connection.end();
    }
}
