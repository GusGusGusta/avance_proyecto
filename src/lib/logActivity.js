// lib/logActivity.js
import { getConnection } from './db';

/**
 * Registra una actividad en la base de datos.
 * @param {object} logData - Datos de la actividad a registrar.
 * @param {number} logData.usuarioId - El ID del usuario que realiza la acción.
 * @param {string} logData.accion - El tipo de acción realizada (ej: 'Crear Comercio', 'Actualizar Comercio').
 * @param {string} logData.detalle - Detalles específicos de la acción.
 */
export async function logActivity({ usuarioId, accion, detalle }) {
    let connection;
    try {
        connection = await getConnection();
        await connection.execute(
            `INSERT INTO Actividades (usuarioId, accion, detalle) VALUES (?, ?, ?)`,
            [usuarioId, accion, detalle]
        );
    } catch (error) {
        console.error('Error al registrar la actividad:', error);
    } finally {
        if (connection) connection.release();
    }
}