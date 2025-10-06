// pages/api/auth/register.js
// Esta es la ruta de la API para el registro de nuevos usuarios.

import { getConnection } from '@lib/db'; // Importa la función de conexión a la base de datos
import bcrypt from 'bcryptjs'; // Importa bcryptjs para el hash de contraseñas
import { logActivity } from '../../../lib/logger'; // Importa la función de log

export default async function handler(req, res) {
  // Solo permitimos solicitudes POST para el registro
  if (req.method !== 'POST') {
    res.setHeader('Allow', ['POST']);
    return res.status(405).end(`Method ${req.method} Not Allowed`);
  }

  let connection; // Declarar la variable de conexión fuera del try para asegurar que se cierre
  const ipAddress = req.headers['x-forwarded-for'] || req.connection.remoteAddress;
  let newUserId = null;
  let newUserName = null;

  try {
    // Obtener los datos del cuerpo de la solicitud
    const { rut, correo, password } = req.body;

    // Validar que los campos requeridos no estén vacíos
    if (!rut || !correo || !password) {
      await logActivity(null, null, 'REGISTER_FAILED', 'AUTENTICACION', `Intento de registro fallido: Datos obligatorios faltantes para ${correo || 'N/A'}.`, ipAddress);
      return res.status(400).json({ message: 'RUT, correo y contraseña son campos obligatorios.' });
    }

    // Hashear la contraseña antes de almacenarla en la base de datos por seguridad
    const hashedPassword = await bcrypt.hash(password, 10); // 10 es el costo del salt

    connection = await getConnection(); // Obtener una conexión a la base de datos
    await connection.beginTransaction(); // Iniciar una transacción para asegurar la atomicidad

    // 1. Insertar el nuevo usuario en la tabla Usuarios
    const [usuarioResult] = await connection.execute(
      `INSERT INTO Usuarios (rut, correo, password_hash, estado)
       VALUES (?, ?, ?, TRUE)`, // estado por defecto a TRUE (activo)
      [rut, correo, hashedPassword]
    );

    newUserId = usuarioResult.insertId;

    // Obtener IDs para Cargo y Perfil de Acceso por defecto (Ejecutivo)
    // Asegúrate de que 'Ejecutivo' exista en tus tablas Cargos y Perfil_Acceso
    // const [defaultCargoRows] = await connection.execute("SELECT id FROM Cargos WHERE nombre = 'Ejecutivo' LIMIT 1");
    // const defaultCargoId = defaultCargoRows[0]?.id || 99999;

    // const [defaultPerfilAccesoRows] = await connection.execute("SELECT id FROM Perfil_Acceso WHERE nombre = 'Ejecutivo' LIMIT 1");
    // const defaultPerfilAccesoId = defaultPerfilAccesoRows[0]?.id || 99999;

    // 2. Insertar un perfil básico en la tabla Perfiles para el nuevo usuario
    // Se usan valores predeterminados y '99999' para campos 'No aplica' en catálogos
    // y NULL para campos auto-referenciados que no tienen valor inicial.
    const defaultNombres = 'Nuevo';
    const defaultApellidos = 'Usuario';
    newUserName = `${defaultNombres} ${defaultApellidos}`;

    // const [perfilResult] = await connection.execute(
    //   `INSERT INTO Perfiles (user_id, rut, nombres, apellidos, fecha_nacimiento, fecha_ingreso,
    //     cargo_ID, equipo_ce_id, grupo_digi_id, kam_id,
    //     perfil_acceso_id, estado, fecha_creacion, supervisor_directo_id, jefe_zona_id
    //   ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, ?, ?)`,
    //   [
    //     newUserId,
    //     rut,
    //     defaultNombres, // Nombres predeterminados
    //     defaultApellidos, // Apellidos predeterminados
    //     null, // fecha_nacimiento (NULL por defecto)
    //     null, // fecha_ingreso (NULL por defecto)
    //     defaultCargoId,
    //     99999, // equipo_ce_id (No aplica)
    //     99999, // grupo_digi_id (No aplica)
    //     99999, // kam_id (No aplica)
    //     defaultPerfilAccesoId,
    //     true, // estado del perfil (activo por defecto)
    //     null, // supervisor_directo_id (NULL por defecto, ya que es auto-referenciado y no existe al crear)
    //     null  // jefe_zona_id (NULL por defecto, ya que es auto-referenciado y no existe al crear)
    //   ]
    // );

    await connection.commit(); // Confirmar la transacción

    await logActivity(newUserId, newUserName, 'CREATE_USER', 'USUARIOS', `Usuario y perfil registrados exitosamente: ${correo} (ID: ${newUserId}).`, ipAddress);
    // Enviar una respuesta de éxito
    res.status(201).json({ message: 'Usuario y perfil registrados exitosamente.', userId: newUserId });

  } catch (error) {
    if (connection) {
      await connection.rollback();
    }
    console.error('Error en el registro de usuario:', error);

    // Manejar errores específicos de duplicidad (por RUT o correo)
    if (error.code === 'ER_DUP_ENTRY') {
      let errorMessage = 'El RUT o correo electrónico ya están registrados.';
      if (error.message.includes('rut')) {
        errorMessage = 'El RUT ya está registrado.';
      } else if (error.message.includes('correo')) {
        errorMessage = 'El correo electrónico ya está registrado.';
      }
      await logActivity(newUserId, newUserName, 'REGISTER_FAILED', 'AUTENTICACION', `Intento de registro fallido para correo ${correo}. Causa: ${errorMessage}`, ipAddress);
      return res.status(409).json({ message: errorMessage }); // 409 Conflict
    }

    // Para otros errores, enviar un error genérico del servidor
    await logActivity(newUserId, newUserName, 'REGISTER_ERROR', 'AUTENTICACION', `Error interno del servidor durante el registro para correo ${correo}. Error: ${error.message}`, ipAddress);
    res.status(500).json({ message: 'Error interno del servidor al registrar usuario.' });
  } finally {
    // Asegurarse de que la conexión a la base de datos se cierre
    if (connection) {
      connection.end();
    }
  }
}




