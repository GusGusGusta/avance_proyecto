// pages/api/clientes/comercios/[id].js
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
    
    // --- LÍNEAS DE DEPURACIÓN AÑADIDAS ---
    console.log("Token de autenticación recibido:", token ? "Presente" : "Ausente");
    if (token) {
        try {
            const decodedToken = jwt.verify(token, process.env.JWT_SECRET);
            user_id = decodedToken.userId;
            user_name = decodedToken.userName;
            console.log("Token decodificado:", decodedToken);
        } catch (error) {
            console.error("Error al decodificar token para registro de actividad:", error.message);
        }
    }
    // -------------------------------------

    try {
        connection = await getConnection();

        if (req.method === 'PUT') {
            let { 
                nombre_comercio, rut, contacto, region, comuna, direccion, estado, 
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
                `UPDATE comercios SET 
                    nombre_comercio = ?, codigo_comercio = ?, rut = ?, contacto = ?, 
                    region = ?, comuna = ?, direccion = ?, razon_social = ?, giro = ?, 
                    rubro = ?, email = ?, telefono_alt = ?, sitio_web = ?, fecha_inicio = ?, 
                    notas = ?, estado = ?, ejecutivo_digi = ?, banco = ?, tipo_cuenta = ?, 
                    numero_cuenta = ?, nombre_contacto = ?, cargo_contacto = ?, 
                    latitud = ?, longitud = ?
                 WHERE id = ?`,
                [
                    nombre_comercio, codigo_comercio, rut, contacto, region, comuna, direccion,
                    razon_social, giro, rubro, email, telefono_alt, sitio_web, fecha_inicio,
                    notas, estado, ejecutivo_digi, banco, tipo_cuenta, numero_cuenta,
                    nombre_contacto, cargo_contacto, latitud, longitud, id
                ]
            );
            if (result.affectedRows === 0) {
                return res.status(404).json({ message: 'Comercio no encontrado para actualizar.' });
            }
            
            let logDescription = `Comercio actualizado: ${nombre_comercio}.`;
            if (req.body.hasOwnProperty('estado')) {
                 logDescription = `Estado de comercio actualizado a '${estado ? 'Activo' : 'Inactivo'}' para el comercio: ${nombre_comercio}.`;
            }
            
            await logActivity(user_id, user_name, 'UPDATE', 'COMERCIOS', logDescription, ip_address);

            // Si se proporcionaron coordenadas, actualizar o crear punto de interés en el mapa
            if (latitud && longitud) {
                try {
                    // Primero verificar si ya existe un punto de interés para este comercio
                    const existingPoiQuery = `
                        SELECT id FROM mapa_puntos_interes 
                        WHERE nombre = ? AND tipo_punto = 'comercio'
                    `;
                    
                    const [existingPoi] = await connection.execute(existingPoiQuery, [nombre_comercio]);
                    
                    if (existingPoi.length > 0) {
                        // Actualizar punto de interés existente
                        const updatePoiQuery = `
                            UPDATE mapa_puntos_interes SET
                                descripcion = ?, latitud = ?, longitud = ?, 
                                direccion = ?, region = ?, comuna = ?,
                                servicio = ?, zona = ?, tipo_validacion = ?, estado_solicitud = ?
                            WHERE id = ?
                        `;
                        
                        await connection.execute(updatePoiQuery, [
                            `Comercio: ${nombre_comercio}`,
                            latitud,
                            longitud,
                            direccion,
                            region,
                            comuna,
                            null, // servicio
                            null, // zona
                            null, // tipo_validacion
                            null, // estado_solicitud
                            existingPoi[0].id
                        ]);
                        console.log(`Punto de interés actualizado para comercio: ${nombre_comercio}`);
                    } else {
                        // Crear nuevo punto de interés
                        const insertPoiQuery = `
                            INSERT INTO mapa_puntos_interes (
                                nombre, descripcion, latitud, longitud, tipo_punto, icono, 
                                direccion, region, comuna, estado, servicio, zona, tipo_validacion, estado_solicitud
                            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                        `;
                        
                        await connection.execute(insertPoiQuery, [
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
                        ]);
                        console.log(`Punto de interés creado para comercio: ${nombre_comercio}`);
                    }
                } catch (poiError) {
                    console.error('Error al manejar punto de interés:', poiError);
                    // No fallar la actualización del comercio por errores en el punto de interés
                }
            }

            return res.status(200).json({ message: 'Comercio actualizado exitosamente.' });
        }

        else {
            res.setHeader('Allow', ['PUT']);
            return res.status(405).json({ message: `Método ${req.method} no permitido.` });
        }
    } catch (error) {
        console.error('Error en la API de Comercios por ID:', error);
        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({ message: 'El RUT de este comercio ya existe.' });
        }
        return res.status(500).json({ message: 'Error interno del servidor.' });
    } finally {
        if (connection) connection.end();
    }
}