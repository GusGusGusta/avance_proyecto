// pages/api/edificios/trabajadores/[id].js
import { getConnection } from '../../../../lib/db';
import { logActivity } from '../../../../lib/logger';
import jwt from 'jsonwebtoken';

export default async function handler(req, res) {
    const { id } = req.query;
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
            let { rut, nombre, email, contacto, region, comuna, cargo, estado } = req.body;
            
            if (!rut || !nombre) {
                return res.status(400).json({ message: 'RUT y nombre son obligatorios.' });
            }

            // Validar cargo
            const cargosValidos = ['conserje', 'administrador', 'mayordomo'];
            if (cargo && !cargosValidos.includes(cargo)) {
                return res.status(400).json({ message: 'Cargo debe ser: conserje, administrador o mayordomo.' });
            }

            // Convertir a mayúsculas
            if (nombre) nombre = nombre.toUpperCase();
            if (rut) rut = rut.toUpperCase();
            if (email) email = email.toLowerCase();

            // Verificar si el RUT ya existe en otro trabajador
            const [existingWorker] = await connection.execute(
                'SELECT id FROM Trabajadores WHERE rut = ? AND id != ? AND estado = TRUE',
                [rut, id]
            );

            if (existingWorker.length > 0) {
                return res.status(409).json({ message: 'Ya existe otro trabajador con este RUT.' });
            }

            const [result] = await connection.execute(
                `UPDATE Trabajadores SET rut = ?, nombre = ?, email = ?, contacto = ?, region = ?, comuna = ?, cargo = ?, estado = ?
                 WHERE id = ?`,
                [rut, nombre, email, contacto, region, comuna, cargo, estado, id]
            );
            
            if (result.affectedRows === 0) {
                return res.status(404).json({ message: 'Trabajador no encontrado para actualizar.' });
            }
            
            let logDescription = `Trabajador actualizado: ${nombre} (${cargo}).`;
            if (req.body.hasOwnProperty('estado')) {
                logDescription = `Estado de trabajador actualizado a '${estado ? 'Activo' : 'Inactivo'}' para: ${nombre}.`;
            }
            
            await logActivity(user_id, user_name, 'UPDATE_TRABAJADOR', 'TRABAJADORES', logDescription, ip_address);

            return res.status(200).json({ message: 'Trabajador actualizado exitosamente.' });
        }

        else if (req.method === 'DELETE') {
            // Verificar si el trabajador está asignado a algún edificio
            const [edificiosAsignados] = await connection.execute(
                'SELECT id, nombre FROM Edificios WHERE (id_trabajador_1 = ? OR id_trabajador_2 = ? OR id_trabajador_3 = ?) AND estado = TRUE',
                [id, id, id]
            );

            if (edificiosAsignados.length > 0) {
                const nombresEdificios = edificiosAsignados.map(e => e.nombre).join(', ');
                return res.status(400).json({ 
                    message: `No se puede eliminar el trabajador porque está asignado a los siguientes edificios: ${nombresEdificios}. Primero debe desasignarlo de todos los edificios.` 
                });
            }

            // Soft delete - cambiar estado a false
            const [result] = await connection.execute(
                'UPDATE Trabajadores SET estado = FALSE WHERE id = ?',
                [id]
            );
            
            if (result.affectedRows === 0) {
                return res.status(404).json({ message: 'Trabajador no encontrado para eliminar.' });
            }

            await logActivity(user_id, user_name, 'DELETE_TRABAJADOR', 'TRABAJADORES', `Trabajador eliminado con ID: ${id}`, ip_address);

            return res.status(200).json({ message: 'Trabajador eliminado exitosamente.' });
        }

        else if (req.method === 'PATCH') {
            // Para cambios de estado únicamente
            const { estado } = req.body;
            
            if (typeof estado !== 'boolean') {
                return res.status(400).json({ message: 'Estado debe ser un valor booleano.' });
            }

            // Permitir cambio de estado independientemente de las asignaciones
            // Los trabajadores pueden estar inactivos temporalmente mientras están asignados

            const [result] = await connection.execute(
                'UPDATE Trabajadores SET estado = ? WHERE id = ?',
                [estado, id]
            );
            
            if (result.affectedRows === 0) {
                return res.status(404).json({ message: 'Trabajador no encontrado.' });
            }

            await logActivity(user_id, user_name, 'PATCH_TRABAJADOR', 'TRABAJADORES', `Estado de trabajador cambiado a '${estado ? 'Activo' : 'Inactivo'}' para ID: ${id}`, ip_address);

            return res.status(200).json({ message: 'Estado del trabajador actualizado exitosamente.' });
        }

        else {
            res.setHeader('Allow', ['PUT', 'DELETE', 'PATCH']);
            return res.status(405).json({ message: `Método ${req.method} no permitido.` });
        }
    } catch (error) {
        console.error('Error en la API de Trabajadores por ID:', error);
        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({ message: 'Ya existe un trabajador con este RUT.' });
        }
        return res.status(500).json({ message: 'Error interno del servidor.' });
    } finally {
        if (connection) connection.end();
    }
}