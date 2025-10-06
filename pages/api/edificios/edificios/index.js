// pages/api/edificios/edificios/index.js
import { getConnection } from '../../../../lib/db';
import { logActivity } from '../../../../lib/logger';
import jwt from 'jsonwebtoken';

export default async function handler(req, res) {
    let connection;
    const ip_address = req.headers['x-forwarded-for'] || req.connection.remoteAddress;

    let user_id = null;
    let user_name = null;

    // Autenticación para POST
    if (req.method === 'POST') {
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
    }
    
    try {
        connection = await getConnection();

        if (req.method === 'GET') {
            // Obtener edificios con información de trabajadores asignados
            const query = `
                SELECT e.*, 
                    t1.nombre as trabajador_1_nombre, 
                    t1.rut as trabajador_1_rut,
                    t1.email as trabajador_1_email,
                    t1.contacto as trabajador_1_contacto,
                    t1.cargo as trabajador_1_cargo,
                    t1.estado as trabajador_1_estado,
                    t2.nombre as trabajador_2_nombre, 
                    t2.rut as trabajador_2_rut,
                    t2.email as trabajador_2_email,
                    t2.contacto as trabajador_2_contacto,
                    t2.cargo as trabajador_2_cargo,
                    t2.estado as trabajador_2_estado,
                    t3.nombre as trabajador_3_nombre, 
                    t3.rut as trabajador_3_rut,
                    t3.email as trabajador_3_email,
                    t3.contacto as trabajador_3_contacto,
                    t3.cargo as trabajador_3_cargo,
                    t3.estado as trabajador_3_estado
                FROM Edificios e
                LEFT JOIN Trabajadores t1 ON e.id_trabajador_1 = t1.id
                LEFT JOIN Trabajadores t2 ON e.id_trabajador_2 = t2.id
                LEFT JOIN Trabajadores t3 ON e.id_trabajador_3 = t3.id
                ORDER BY e.nombre
            `;
            const [rows] = await connection.execute(query);
            return res.status(200).json(rows);
        }

        else if (req.method === 'POST') {
            let { nombre, email, contacto, region, comuna, direccion, pisos, estado = true, id_trabajador_1, id_trabajador_2, id_trabajador_3, latitud, longitud } = req.body;

            if (!nombre || !region || !comuna) {
                return res.status(400).json({ message: 'Nombre, región y comuna son obligatorios.' });
            }

            // Convertir a mayúsculas
            if (nombre) nombre = nombre.toUpperCase();
            if (email) email = email.toLowerCase();

            // Validar que los trabajadores existan y estén activos
            const trabajadores = [id_trabajador_1, id_trabajador_2, id_trabajador_3].filter(Boolean);
            if (trabajadores.length > 0) {
                const placeholders = trabajadores.map(() => '?').join(',');
                const [trabajadoresExistentes] = await connection.execute(
                    `SELECT id FROM Trabajadores WHERE id IN (${placeholders}) AND estado = TRUE`,
                    trabajadores
                );
                
                if (trabajadoresExistentes.length !== trabajadores.length) {
                    return res.status(400).json({ message: 'Uno o más trabajadores no existen o están inactivos.' });
                }
            }

            const [result] = await connection.execute(
                `INSERT INTO Edificios (nombre, email, contacto, region, comuna, direccion, pisos, estado, id_trabajador_1, id_trabajador_2, id_trabajador_3, latitud, longitud)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                [nombre, email, contacto, region, comuna, direccion, pisos, estado, id_trabajador_1 || null, id_trabajador_2 || null, id_trabajador_3 || null, latitud || null, longitud || null]
            );

            await logActivity(user_id, user_name, 'CREATE_EDIFICIO', 'EDIFICIOS', `Edificio creado: ${nombre}`, ip_address);

            return res.status(201).json({ message: 'Edificio creado exitosamente.', id: result.insertId });
        }

        else {
            res.setHeader('Allow', ['GET', 'POST']);
            return res.status(405).json({ message: `Método ${req.method} no permitido.` });
        }
    } catch (error) {
        console.error('Error en la API de Edificios:', error);
        return res.status(500).json({ message: 'Error interno del servidor.' });
    } finally {
        if (connection) connection.end();
    }
}
