// pages/api/admin/equipos-ce/[id].js
import { getConnection } from '../../../../lib/db';
import { logActivity } from '../../../../lib/logger'; // Import logActivity
import jwt from 'jsonwebtoken'; // Import jwt to get user info

export default async function handler(req, res) {
    const { id } = req.query;
    let connection;
    const ipAddress = req.headers['x-forwarded-for'] || req.connection.remoteAddress;
    let actingUserId = null;
    let actingUserName = null;

    // Get user info from token for logging
    const authToken = req.cookies.authToken;
    if (authToken) {
        try {
            const decoded = jwt.verify(authToken, process.env.JWT_SECRET);
            actingUserId = decoded.userId;
            actingUserName = decoded.userName || null;
        } catch (error) {
            console.warn('Invalid token for logging:', error);
        }
    }

    try {
        connection = await getConnection();
        if (req.method === 'PUT') {
            let { equipo, rut, nombre, cuenta_andes, desc_cargo, empresa, usuario_ce, clave_ce, observacion, tipo, estado } = req.body;
            
            if (equipo) equipo = equipo.toUpperCase();
            if (rut) rut = rut.toUpperCase();
            if (nombre) nombre = nombre.toUpperCase();
            if (empresa) empresa = empresa.toUpperCase();
            if (tipo) tipo = tipo.toUpperCase();

            const [result] = await connection.execute(
                `UPDATE Equipo_CE SET equipo = ?, rut = ?, nombre = ?, cuenta_andes = ?, desc_cargo = ?, empresa = ?, 
                 usuario_ce = ?, clave_ce = ?, observacion = ?, tipo = ?, estado = ? WHERE id = ?`,
                [equipo, rut, nombre, cuenta_andes, desc_cargo, empresa, usuario_ce, clave_ce, observacion, tipo, estado, id]
            );
            if (result.affectedRows === 0) {
                return res.status(404).json({ message: 'Registro no encontrado para actualizar.' });
            }
            // Log activity for update
            await logActivity(
                actingUserId,
                actingUserName,
                'UPDATE',
                'EQUIPOS_CE',
                `Registro de Equipo CE con ID ${id} (${nombre}) actualizado. Nuevo estado: ${estado ? 'Activo' : 'Inactivo'}.`,
                ipAddress
            );
            return res.status(200).json({ message: 'Registro actualizado exitosamente.' });
        } else if (req.method === 'DELETE') {
            const [result] = await connection.execute('DELETE FROM Equipo_CE WHERE id = ?', [id]);
            if (result.affectedRows === 0) {
                return res.status(404).json({ message: 'Registro de Equipo CE no encontrado para eliminar.' });
            }
            // Log activity for hard delete
            await logActivity(
                actingUserId,
                actingUserName,
                'DELETE',
                'EQUIPOS_CE',
                `Registro de Equipo CE con ID ${id} eliminado permanentemente.`,
                ipAddress
            );
            return res.status(200).json({ message: 'Registro de Equipo CE eliminado permanentemente.' });
        } else {
            res.setHeader('Allow', ['PUT', 'DELETE']);
            return res.status(405).json({ message: `Método ${req.method} no permitido.` });
        }
    } catch (error) {
        console.error('Error en la API de Equipo_CE por ID:', error);
        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({ message: 'El RUT de este registro ya existe.' });
        }
        return res.status(500).json({ message: 'Error interno del servidor.' });
    } finally {
        if (connection) connection.end();
    }
}
