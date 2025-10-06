// pages/api/contrataciones/hogar/index.js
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
            // Obtener todas las contrataciones de hogar
            const query = `
                SELECT * FROM contrataciones_hogar 
                ORDER BY fecha_creacion DESC
            `;
            const [rows] = await connection.execute(query);
            return res.status(200).json(rows);
        }

        else if (req.method === 'POST') {
            const {
                rut_cliente,
                cantidad_productos_vendidos,
                velocidad_internet,
                plan_tv,
                plan_telefonia,
                direccion_correo,
                nombre_cliente,
                email_cliente,
                celular_contacto,
                telefono_secundario,
                comuna,
                direccion_completa,
                depto_oficina_letra,
                region_venta,
                canales_premium,
                portabilidad_numero_fijo,
                plan_contratar,
                proveedor,
                id_plan,
                estado,
                creado_por
            } = req.body;

            // Validar campos obligatorios
            if (!rut_cliente || !cantidad_productos_vendidos || !nombre_cliente || !celular_contacto || !comuna || !direccion_completa || !region_venta || !plan_contratar || !proveedor || !id_plan) {
                return res.status(400).json({ message: 'Faltan campos obligatorios.' });
            }

            // Generar ID único para la contratación
            const id_solicitud = `HOGAR-${Date.now()}-${Math.floor(Math.random() * 1000)}`;

            // Insertar en contrataciones_hogar
            const [result] = await connection.execute(
                `INSERT INTO contrataciones_hogar (
                    id_solicitud,
                    rut_cliente,
                    nombre_cliente,
                    email_cliente,
                    celular_contacto,
                    telefono_secundario,
                    direccion_correo,
                    region_venta,
                    comuna,
                    direccion_completa,
                    depto_oficina_letra,
                    proveedor,
                    id_plan,
                    plan_contratar,
                    velocidad_internet,
                    plan_tv,
                    plan_telefonia,
                    cantidad_productos_vendidos,
                    canales_premium,
                    portabilidad_numero_fijo,
                    estado,
                    creado_por,
                    fecha_creacion
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())`,
                [
                    id_solicitud,
                    rut_cliente,
                    nombre_cliente,
                    email_cliente || null,
                    celular_contacto,
                    telefono_secundario || null,
                    direccion_correo || null,
                    region_venta,
                    comuna,
                    direccion_completa,
                    depto_oficina_letra || null,
                    proveedor,
                    id_plan,
                    plan_contratar,
                    velocidad_internet || null,
                    plan_tv || null,
                    plan_telefonia || null,
                    cantidad_productos_vendidos,
                    canales_premium || null,
                    portabilidad_numero_fijo || null,
                    estado || 'PENDIENTE BACK',
                    creado_por || user_id || 2
                ]
            );

            // Crear registro inicial en control_contrataciones_hogar
            await connection.execute(
                `INSERT INTO control_contrataciones_hogar (
                    id_control_estado,
                    id_contratacion_hogar,
                    id_usuario_accion,
                    nombre_usuario_accion,
                    perfil_usuario_accion,
                    tipo_accion,
                    estado_anterior,
                    estado_nuevo,
                    observaciones
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                [
                    `control_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
                    result.insertId,
                    creado_por,
                    'Sistema',
                    'SISTEMA',
                    'creacion',
                    null,
                    estado || 'PENDIENTE BACK',
                    'Contratación creada'
                ]
            );

            // Log de actividad
            if (user_id) {
                await logActivity(
                    user_id,
                    user_name,
                    'CREATE_CONTRATACION',
                    'CONTRATACIONES_HOGAR',
                    `Contratación creada: ${id_solicitud} para cliente ${nombre_cliente} (${rut_cliente})`,
                    ip_address
                );
            }

            return res.status(201).json({
                message: 'Contratación de hogar creada exitosamente',
                id_solicitud,
                id: result.insertId
            });
        }

        else {
            res.setHeader('Allow', ['GET', 'POST']);
            return res.status(405).json({ message: `Método ${req.method} no permitido` });
        }

    } catch (error) {
        console.error('Error en API contrataciones hogar:', error);
        return res.status(500).json({ 
            message: 'Error interno del servidor',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        });
    } finally {
        if (connection) {
            await connection.end();
        }
    }
}