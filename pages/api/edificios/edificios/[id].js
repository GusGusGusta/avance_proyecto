// pages/api/edificios/edificios/[id].js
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
            let { nombre, email, contacto, region, comuna, direccion, pisos, estado, id_trabajador_1, id_trabajador_2, id_trabajador_3, latitud, longitud } = req.body;
            
            // Verificar si es solo un cambio de estado
            const isOnlyStateChange = Object.keys(req.body).length === 1 && req.body.hasOwnProperty('estado');
            
            // Solo validar campos obligatorios si no es solo un cambio de estado
            if (!isOnlyStateChange && (!nombre || !region || !comuna)) {
                return res.status(400).json({ message: 'Nombre, región y comuna son obligatorios.' });
            }

            // Convertir a mayúsculas
            if (nombre) nombre = nombre.toUpperCase();
            if (email) email = email.toLowerCase();

            // Solo validar trabajadores si no es solo un cambio de estado
            if (!isOnlyStateChange) {
                // Validar que los trabajadores existan (sin importar si están activos o inactivos)
                const trabajadores = [id_trabajador_1, id_trabajador_2, id_trabajador_3].filter(Boolean);
                
                if (trabajadores.length > 0) {
                    const placeholders = trabajadores.map(() => '?').join(',');
                    const [trabajadoresExistentes] = await connection.execute(
                        `SELECT id FROM Trabajadores WHERE id IN (${placeholders})`,
                        trabajadores
                    );
                    
                    if (trabajadoresExistentes.length !== trabajadores.length) {
                        return res.status(400).json({ message: 'Uno o más trabajadores no existen.' });
                    }
                }

                // Verificar que no se asigne el mismo trabajador a múltiples posiciones
                const trabajadoresUnicos = new Set(trabajadores);
                if (trabajadoresUnicos.size !== trabajadores.length) {
                    return res.status(400).json({ message: 'No se puede asignar el mismo trabajador a múltiples posiciones.' });
                }
            }

            let updateQuery;
            let updateParams;
            
            if (isOnlyStateChange) {
                // Solo actualizar el estado
                updateQuery = `UPDATE Edificios SET estado = ? WHERE id = ?`;
                updateParams = [estado, id];
            } else {
                // Actualización completa
                updateQuery = `UPDATE Edificios SET nombre = ?, email = ?, contacto = ?, region = ?, comuna = ?, direccion = ?, pisos = ?, estado = ?, id_trabajador_1 = ?, id_trabajador_2 = ?, id_trabajador_3 = ?, latitud = ?, longitud = ? WHERE id = ?`;
                updateParams = [nombre, email, contacto, region, comuna, direccion, pisos, estado, id_trabajador_1 || null, id_trabajador_2 || null, id_trabajador_3 || null, latitud || null, longitud || null, id];
            }
            
            const [result] = await connection.execute(updateQuery, updateParams);
            
            if (result.affectedRows === 0) {
                return res.status(404).json({ message: 'Edificio no encontrado para actualizar.' });
            }
            
            let logDescription;
            if (isOnlyStateChange) {
                // Obtener el nombre del edificio para el log
                const [edificioInfo] = await connection.execute(
                    'SELECT nombre FROM Edificios WHERE id = ?',
                    [id]
                );
                const nombreEdificio = edificioInfo[0]?.nombre || 'Desconocido';
                logDescription = `Estado de edificio actualizado a '${estado ? 'Activo' : 'Inactivo'}' para el edificio: ${nombreEdificio}.`;
            } else {
                logDescription = `Edificio actualizado: ${nombre}.`;
            }
            
            await logActivity(user_id, user_name, 'UPDATE_EDIFICIO', 'EDIFICIOS', logDescription, ip_address);

            return res.status(200).json({ message: 'Edificio actualizado exitosamente.' });
        }

        else if (req.method === 'DELETE') {
            // Soft delete - cambiar estado a false
            const [result] = await connection.execute(
                'UPDATE Edificios SET estado = FALSE WHERE id = ?',
                [id]
            );
            
            if (result.affectedRows === 0) {
                return res.status(404).json({ message: 'Edificio no encontrado para eliminar.' });
            }

            await logActivity(user_id, user_name, 'DELETE_EDIFICIO', 'EDIFICIOS', `Edificio eliminado con ID: ${id}`, ip_address);

            return res.status(200).json({ message: 'Edificio eliminado exitosamente.' });
        }

        else {
            res.setHeader('Allow', ['PUT', 'DELETE']);
            return res.status(405).json({ message: `Método ${req.method} no permitido.` });
        }
    } catch (error) {
        console.error('Error en la API de Edificios por ID:', error);
        return res.status(500).json({ message: 'Error interno del servidor.' });
    } finally {
        if (connection) connection.end();
    }
}