// pages/api/edificios/trabajadores/index.js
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
            const { action, region, comuna, rut } = req.query;

            if (action === 'check-rut') {
                if (!rut) {
                    return res.status(400).json({ message: 'RUT es requerido para verificación.' });
                }
                
                const cleanRut = rut.replace(/[.-]/g, '').toUpperCase();
                // Buscar trabajador sin importar si está activo o inactivo
                const [rows] = await connection.execute(
                    'SELECT id, rut, nombre, email, contacto, cargo, region, comuna, estado FROM Trabajadores WHERE rut = ?',
                    [cleanRut]
                );
                
                if (rows.length > 0) {
                    return res.status(200).json({ exists: true, trabajador: rows[0] });
                } else {
                    return res.status(200).json({ exists: false });
                }
            }

            // Construir query base - mostrar todos los trabajadores
            let query = 'SELECT * FROM Trabajadores WHERE 1=1';
            let params = [];

            // Filtros opcionales
            if (region) {
                query += ' AND region = ?';
                params.push(region);
            }
            
            if (comuna) {
                query += ' AND comuna = ?';
                params.push(comuna);
            }

            query += ' ORDER BY nombre';

            const [rows] = await connection.execute(query, params);
            return res.status(200).json(rows);
        }

        else if (req.method === 'POST') {
            let { rut, nombre, email, contacto, region, comuna, cargo = 'trabajador', estado = true } = req.body;

        if (!rut || !nombre) {
            return res.status(400).json({ message: 'RUT y nombre son obligatorios.' });
        }

        // Validar cargo
        const cargosValidos = ['conserje', 'administrador', 'mayordomo'];
        if (!cargosValidos.includes(cargo)) {
            return res.status(400).json({ message: 'Cargo debe ser: conserje, administrador o mayordomo.' });
        }

            // Limpiar y convertir a mayúsculas
            if (nombre) nombre = nombre.toUpperCase();
            if (rut) rut = rut.replace(/[.-]/g, '').toUpperCase();
            if (email) email = email.toLowerCase();

            // Verificar si el RUT ya existe
            const [existingWorker] = await connection.execute(
                'SELECT id FROM Trabajadores WHERE rut = ? AND estado = TRUE',
                [rut]
            );

            if (existingWorker.length > 0) {
                return res.status(409).json({ message: 'Ya existe un trabajador con este RUT.' });
            }

            const [result] = await connection.execute(
                `INSERT INTO Trabajadores (rut, nombre, email, contacto, region, comuna, cargo, estado)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
                [rut, nombre, email, contacto, region, comuna, cargo, estado]
            );

            await logActivity(user_id, user_name, 'CREATE_TRABAJADOR', 'TRABAJADORES', `Trabajador creado: ${nombre} (${cargo})`, ip_address);

            return res.status(201).json({ message: 'Trabajador creado exitosamente.', id: result.insertId });
        }

        else {
            res.setHeader('Allow', ['GET', 'POST']);
            return res.status(405).json({ message: `Método ${req.method} no permitido.` });
        }
    } catch (error) {
        console.error('Error en la API de Trabajadores:', error);
        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({ message: 'Ya existe un trabajador con este RUT.' });
        }
        return res.status(500).json({ message: 'Error interno del servidor.' });
    } finally {
        if (connection) connection.end();
    }
}