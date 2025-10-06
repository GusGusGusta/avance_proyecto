// pages/api/admin/users/[id].js
import { getConnection } from '@/lib/db';
import bcrypt from 'bcryptjs';
import { logActivity } from '@/lib/logger';
import jwt from 'jsonwebtoken';

export default async function handler(req, res) {
  const { id } = req.query;
  let connection;
  const ipAddress = req.headers['x-forwarded-for'] || req.connection.remoteAddress;
  let actingUserId = null;
  let actingUserName = null;

  const authToken = req.cookies.authToken;
  if (authToken) {
    try {
      const decoded = jwt.verify(authToken, process.env.JWT_SECRET);
      actingUserId = decoded.userId;
      actingUserName = decoded.userName || null;
    } catch (error) { console.warn('Token de log inválido:', error); }
  }

  try {
    connection = await getConnection();

    let targetUserName = `ID: ${id}`;
    const [profileRows] = await connection.execute('SELECT nombres, apellidos FROM Perfiles WHERE user_id = ?', [id]);
    if (profileRows.length > 0) {
        targetUserName = `${profileRows[0].nombres || ''} ${profileRows[0].apellidos || ''}`.trim();
        if (!targetUserName) targetUserName = `ID: ${id}`;
    }

    if (req.method === 'PUT') {
        await connection.beginTransaction();

        const { newPassword, currentPassword, context, user_estado, ...restOfBody } = req.body;

        let updatePerformed = false;
        let logMessages = [];

        // 1. Lógica de contraseña (sin cambios)
        if (newPassword && newPassword.length > 0) {
            if (context === 'self-service') {
                if (!currentPassword || currentPassword.length === 0) {
                    await connection.rollback();
                    return res.status(400).json({ message: 'Debe proporcionar su contraseña actual para cambiarla.' });
                }
                const [userRows] = await connection.execute('SELECT password_hash FROM Usuarios WHERE id = ?', [id]);
                if (userRows.length === 0) {
                    await connection.rollback();
                    return res.status(404).json({ message: 'Usuario no encontrado.' });
                }
                const passwordMatch = await bcrypt.compare(currentPassword, userRows[0].password_hash);
                if (!passwordMatch) {
                    await connection.rollback();
                    return res.status(403).json({ message: 'La contraseña actual es incorrecta.' });
                }
            }
            const hashedPassword = await bcrypt.hash(newPassword, 10);
            await connection.execute('UPDATE Usuarios SET password_hash = ? WHERE id = ?', [hashedPassword, id]);
            logMessages.push({ actionType: 'UPDATE_PASSWORD', module: 'USUARIOS', description: `Contraseña de usuario ${targetUserName} actualizada.` });
            updatePerformed = true;
        }
        
        // 2. Lógica de estado de usuario
        if (typeof user_estado === 'boolean') {
             const [currentUserStatus] = await connection.execute('SELECT estado FROM Usuarios WHERE id = ?', [id]);
            if (currentUserStatus.length > 0 && currentUserStatus[0].estado !== user_estado) {
                await connection.execute('UPDATE Usuarios SET estado = ? WHERE id = ?', [user_estado, id]);
                logMessages.push({ actionType: 'UPDATE_STATUS', module: 'USUARIOS', description: `Estado de usuario ${targetUserName} cambiado a ${user_estado ? 'Activo' : 'Inactivo'}.` });
                updatePerformed = true;
            }
        }

        // 3. Lógica de actualización de perfil (CORREGIDA)
        const profileData = restOfBody;
        const allowedProfileFields = ['nombres', 'apellidos', 'fecha_nacimiento', 'fecha_ingreso', 'region', 'comuna', 'imagen_url', 'cargo_ID', 'equipo_ce_id', 'grupo_digi_id', 'kam_id', 'perfil_acceso_id', 'supervisor_directo_id', 'jefe_zona_id'];
        
        let profileUpdateFields = [];
        let profileUpdateValues = [];

        // Itera sobre los campos permitidos y los añade a la consulta si existen en los datos recibidos
        allowedProfileFields.forEach(field => {
            if (profileData[field] !== undefined) {
                profileUpdateFields.push(`${field} = ?`);
                profileUpdateValues.push(profileData[field] || null);
            }
        });
        
        if (profileUpdateFields.length > 0) {
            await connection.execute(
                `UPDATE Perfiles SET ${profileUpdateFields.join(', ')} WHERE user_id = ?`,
                [...profileUpdateValues, id]
            );
            logMessages.push({ actionType: 'UPDATE_PROFILE', module: 'USUARIOS', description: `Perfil de usuario ${targetUserName} actualizado.` });
            updatePerformed = true;
        }

        if (!updatePerformed) {
            await connection.rollback();
            return res.status(400).json({ message: 'No se proporcionaron datos para actualizar.' });
        }

        await connection.commit();

        for (const log of logMessages) {
            try {
                await logActivity(actingUserId, actingUserName, log.actionType, log.module, log.description, ipAddress);
            } catch (logError) {
                console.error(`Error al registrar actividad (${log.actionType}):`, logError);
            }
        }

        return res.status(200).json({ message: 'Perfil actualizado exitosamente.' });
    } else if (req.method === 'DELETE') {
        await connection.beginTransaction();
        try {
            const [result] = await connection.execute('UPDATE Usuarios SET estado = FALSE WHERE id = ?', [id]);
            if (result.affectedRows === 0) {
                await connection.rollback();
                return res.status(404).json({ message: 'Usuario no encontrado para desactivar.' });
            }
            await connection.commit();
            try {
                await logActivity(actingUserId, actingUserName, 'DEACTIVATE_USER', 'USUARIOS', `Usuario ${targetUserName} desactivado.`, ipAddress);
            } catch (logError) {
                console.error('Error al registrar actividad de desactivación:', logError);
            }
            return res.status(200).json({ message: 'Usuario desactivado exitosamente.' });
        } catch (error) {
            await connection.rollback();
            console.error('Error al desactivar usuario:', error);
            return res.status(500).json({ message: 'Error interno del servidor al desactivar usuario.' });
        }
    } else {
        res.setHeader('Allow', ['PUT', 'DELETE']);
        return res.status(405).end(`Method ${req.method} Not Allowed`);
    }
  } catch (error) {
    if (connection) await connection.rollback();
    console.error('Error en API de usuario por ID:', error);
    if (error.code === 'ER_DUP_ENTRY') {
        return res.status(409).json({ message: 'El RUT o correo ya existen.' });
    }
    return res.status(500).json({ message: 'Error interno del servidor.' });
  } finally {
    if (connection) connection.end();
  }
}