// pages/api/clientes/comercios/index.js
import { getConnection } from '../../../../lib/db';
import { logActivity } from '../../../../lib/logger';
import jwt from 'jsonwebtoken';

export default async function handler(req, res) {
    let connection;
    const ip_address = req.headers['x-forwarded-for'] || req.connection.remoteAddress;

    let user_id = null;
    let user_name = null;

    // --- LÃNEAS DE DEPURACIÃ“N AÃ‘ADIDAS ---
    if (req.method === 'POST') {
        const token = req.cookies.authToken;
        console.log("Token de autenticación recibido (POST):", token ? "Presente" : "Ausente");
        if (token) {
            try {
                const decodedToken = jwt.verify(token, process.env.JWT_SECRET);
                user_id = decodedToken.userId;
                user_name = decodedToken.userName;
                console.log("Token decodificado (POST):", decodedToken);
            } catch (error) {
                console.error("Error al decodificar token para registro de actividad:", error.message);
            }
        }
    }
    // -------------------------------------
    
    try {
        connection = await getConnection();

        if (req.method === 'GET') {
            // Obtener comercios sin conteo de documentos (tabla comercios_documentos no existe)
            const [rows] = await connection.execute(`
                SELECT c.*, 
                       0 as documentos_count
                FROM comercios c
                ORDER BY c.nombre_comercio
            `);
            return res.status(200).json(rows);
        }

        else if (req.method === 'POST') {
            let { 
                nombre_comercio, rut, contacto, region, comuna, direccion, estado = true, 
                latitud, longitud, codigo_comercio, razon_social, giro, rubro, email, 
                telefono_alt, sitio_web, fecha_inicio, notas, ejecutivo_digi, banco, 
                tipo_cuenta, numero_cuenta, nombre_contacto, cargo_contacto 
            } = req.body;

            if (!rut || !nombre_comercio) {
                return res.status(400).json({ message: 'RUT y Nombre del Comercio son obligatorios.' });
            }

            if(nombre_comercio) nombre_comercio = nombre_comercio.toUpperCase();
            if(rut) rut = rut.toUpperCase();
            if(razon_social) razon_social = razon_social.toUpperCase();
            if(nombre_contacto) nombre_contacto = nombre_contacto.toUpperCase();

            const [result] = await connection.execute(
                `INSERT INTO comercios (
                    nombre_comercio, codigo_comercio, rut, contacto, region, comuna, direccion, 
                    razon_social, giro, rubro, email, telefono_alt, sitio_web, fecha_inicio, 
                    notas, estado, ejecutivo_digi, banco, tipo_cuenta, numero_cuenta, 
                    nombre_contacto, cargo_contacto, latitud, longitud
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                [
                    nombre_comercio, codigo_comercio, rut, contacto, region, comuna, direccion,
                    razon_social, giro, rubro, email, telefono_alt, sitio_web, fecha_inicio,
                    notas, estado, ejecutivo_digi, banco, tipo_cuenta, numero_cuenta,
                    nombre_contacto, cargo_contacto, latitud, longitud
                ]
            );

            await logActivity(user_id, user_name, 'CREATE_COMERCIO', 'CLIENTES', `Comercio creado: ${nombre_comercio}`, ip_address);

            // Si se proporcionaron coordenadas, crear punto de interés en el mapa
            if (latitud && longitud) {
                try {
                    await connection.execute(
                        `INSERT INTO mapa_puntos_interes (
                            nombre, descripcion, latitud, longitud, tipo_punto, icono, 
                            direccion, region, comuna, estado, servicio, zona, tipo_validacion, estado_solicitud
                        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                        [
                            nombre_comercio,
                            `Comercio: ${nombre_comercio}`,
                            latitud,
                            longitud,
                            'comercio',
                            'store',
                            direccion,
                            region,
                            comuna,
                            'activo',
                            null, // servicio
                            null, // zona
                            null, // tipo_validacion
                            null  // estado_solicitud
                        ]
                    );
                    console.log(`Punto de interés creado para comercio: ${nombre_comercio}`);
                } catch (poiError) {
                    console.error('Error al crear punto de interés:', poiError);
                    // No fallar la creación del comercio si falla el punto de interés
                }
            }

            return res.status(201).json({ message: 'Comercio creado exitosamente.', id: result.insertId });
        }

        else {
            res.setHeader('Allow', ['GET', 'POST']);
            return res.status(405).json({ message: `Método ${req.method} no permitido.` });
        }
    } catch (error) {
        console.error('Error en la API de Comercios:', error);
        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({ message: 'El RUT de este comercio ya existe.' });
        }
        return res.status(500).json({ message: 'Error interno del servidor.' });
    } finally {
        if (connection) connection.end();
    }
}


