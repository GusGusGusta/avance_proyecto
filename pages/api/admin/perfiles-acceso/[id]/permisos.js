// pages/api/admin/perfiles-acceso/[id]/permisos.js
import { getConnection } from '../../../../../lib/db';
import { logActivity } from '../../../../../lib/logger';
import jwt from 'jsonwebtoken';

export default async function handler(req, res) {
    const { id } = req.query; // id del perfil de acceso
    let connection;
    const ip_address = req.headers['x-forwarded-for'] || req.connection.remoteAddress;

    let user_id = null;
    let user_name = null;
    const token = req.cookies.authToken;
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
            // Obtener los IDs de los permisos asignados a un perfil específico
            const [rows] = await connection.execute(
                'SELECT permiso_id FROM Perfil_Acceso_Permisos WHERE perfil_acceso_id = ?',
                [id]
            );
            // Devuelve solo un array de IDs para que sea más fácil de manejar en el frontend
            return res.status(200).json(rows.map(row => row.permiso_id));
        } 
        // ✅ NUEVO MÉTODO PUT: Para actualizar todos los permisos de una vez
        else if (req.method === 'PUT') {
            const { permissionIds } = req.body; // Esperamos un array de IDs
            if (!Array.isArray(permissionIds)) {
                return res.status(400).json({ message: 'Se esperaba un array de IDs de permisos.' });
            }

            await connection.beginTransaction(); // Iniciar transacción para seguridad

            try {
                // 1. Borrar todos los permisos actuales del perfil
                await connection.execute('DELETE FROM Perfil_Acceso_Permisos WHERE perfil_acceso_id = ?', [id]);

                // 2. Insertar los nuevos permisos si la lista no está vacía
                if (permissionIds.length > 0) {
                    const values = permissionIds.map(permisoId => [id, permisoId]);
                    const insertQuery = 'INSERT INTO Perfil_Acceso_Permisos (perfil_acceso_id, permiso_id) VALUES ?';
                    await connection.query(insertQuery, [values]);
                }
                
                await connection.commit(); // Confirmar transacción

                // Log activity
                await logActivity(
                    user_id,
                    user_name,
                    'UPDATE_PERMISSIONS',
                    'PERFILES_ACCESO',
                    `Permisos actualizados para el perfil de acceso con ID ${id}. Total de permisos: ${permissionIds.length}.`,
                    ip_address
                );

                return res.status(200).json({ message: 'Permisos actualizados exitosamente.' });
            } catch (error) {
                await connection.rollback(); // Revertir en caso de error
                throw error; // Re-lanzar el error para que sea capturado por el bloque catch externo
            }

        }
        else {
            res.setHeader('Allow', ['GET', 'PUT']);
            return res.status(405).json({ message: `Método ${req.method} no permitido.` });
        }
    } catch (error) {
        console.error('Error en API de permisos de perfil:', error);
        return res.status(500).json({ message: 'Error interno del servidor.' });
    } finally {
        if (connection) connection.end();
    }
}
