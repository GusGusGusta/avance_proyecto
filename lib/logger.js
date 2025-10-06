// lib/logger.js
// Archivo de utilidad para registrar actividades en la base de datos.

import { getConnection } from './db'; // Ajusta la ruta si es necesario para tu 'db.js'

/**
 * Registra una actividad en la tabla 'RegistroActividades'.
 * @param {number | null} userId - ID del usuario que realizó la acción. Usa null si no hay usuario logueado.
 * @param {string | null} userName - Nombre completo del usuario que realizó la acción. Usa null si no está disponible o no aplica.
 * @param {string} actionType - Tipo de acción (ej. 'LOGIN_SUCCESS', 'CREATE_USER', 'UPDATE_PROFILE', 'ERROR').
 * @param {string} module - Módulo o área del sistema donde ocurrió la acción (ej. 'AUTENTICACION', 'USUARIOS', 'CARGOS').
 * @param {string} description - Descripción detallada de la acción.
 * @param {string | null} ipAddress - Dirección IP desde donde se realizó la acción. Usa null si no está disponible.
 */
export async function logActivity(userId, userName, actionType, module, description, ipAddress = null) {
  let connection;
  try {
    connection = await getConnection();
    await connection.execute(
      `INSERT INTO RegistroActividades (user_id, user_name, timestamp, action_type, module, description, ip_address)
       VALUES (?, ?, CURRENT_TIMESTAMP, ?, ?, ?, ?)`,
      [userId, userName, actionType, module, description, ipAddress]
    );
  } catch (error) {
    // Es crucial que un fallo en el log no impida que la operación principal continúe.
    console.error('Error al registrar actividad en la tabla RegistroActividades:', error);
  } finally {
    if (connection) {
      connection.end();
    }
  }
}