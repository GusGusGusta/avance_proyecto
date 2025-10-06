// pages/api/servicios/planes/index.js
import { getConnection } from '../../../../lib/db';
import { logActivity } from '../../../../lib/logger';
import jwt from 'jsonwebtoken';

export default async function handler(req, res) {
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

        if (req.method === 'GET') {
            await handleGet(req, res, connection, user_id, user_name, ip_address);
        } else if (req.method === 'POST') {
            await handlePost(req, res, connection, user_id, user_name, ip_address);
        } else if (req.method === 'PUT') {
            await handlePut(req, res, connection, user_id, user_name, ip_address);
        } else if (req.method === 'DELETE') {
            await handleDelete(req, res, connection, user_id, user_name, ip_address);
        } else {
            res.setHeader('Allow', ['GET', 'POST', 'PUT', 'DELETE']);
            return res.status(405).json({ message: `Método ${req.method} no permitido.` });
        }
    } catch (error) {
        console.error('Error en la API de Planes:', error);
        return res.status(500).json({ message: 'Error interno del servidor.' });
    } finally {
        if (connection) connection.end();
    }
}

// GET - Obtener todos los planes
async function handleGet(req, res, connection, user_id, user_name, ip_address) {
    try {
        const { tipo_plan } = req.query;
        
        let whereClause = '';
        let params = [];
        
        if (tipo_plan && ['hogar', 'movil'].includes(tipo_plan)) {
            whereClause = 'WHERE tipo_plan = ?';
            params.push(tipo_plan);
        }
        
        const [planes] = await connection.execute(
            `
            SELECT * FROM planes
            ${whereClause}
            ORDER BY tipo_plan, nombre_plan
            `,
            params
        );

        // Registrar actividad
        if (user_id && user_name) {
            await logActivity(user_id, user_name, 'read', 'PLANES', `Consultó lista de planes${tipo_plan ? ` (${tipo_plan})` : ''}`, ip_address);
        }

        return res.status(200).json(planes);
    } catch (error) {
        console.error('Error al obtener planes:', error);
        return res.status(500).json({ message: 'Error al obtener planes.' });
    }
}

// POST - Crear nuevo plan
async function handlePost(req, res, connection, user_id, user_name, ip_address) {
    try {
        const {
            tipo_plan,
            proveedor,
            cantidad_productos,
            plan_contratar,
            nombre_plan,
            // Campos de precio según la tabla real
            ed,
            precio_normal,
            precio_nacional,
            precio_promo,
            cuota,
            promo_activo,
            estado,
            fecha_limite,
            velocidad_subida,
            velocidad_bajada,
            streaming,
            canales_tv,
            decodificador,
            internet,
            plan_tv,
            plan_telefonico,
            minutos,
            mensajes,
            larga_distancia,
            roaming,
            redes_sociales,
            servicios_incluidos
        } = req.body;
        
        // Procesar campos de precio
        const precioNormalEntero = Math.round(parseFloat(precio_normal || 0));
        const precioNacionalEntero = precio_nacional ? Math.round(parseFloat(precio_nacional)) : null;
        const precioPromoEntero = promo_activo && precio_promo ? Math.round(parseFloat(precio_promo)) : null;
        const cuotaDecimal = promo_activo && cuota ? parseFloat(cuota) : null;

        if (!nombre_plan || !tipo_plan) {
            return res.status(400).json({ error: 'Nombre del plan y tipo de plan son requeridos.' });
        }

        if (!precioNormalEntero || precioNormalEntero <= 0) {
            return res.status(400).json({ error: 'El precio normal del plan es requerido y debe ser mayor a 0.' });
        }

        // Verificar si ya existe un plan con la misma combinación
        const [existingPlan] = await connection.execute(
            'SELECT id FROM planes WHERE tipo_plan = ? AND proveedor = ? AND nombre_plan = ? AND precio_normal = ?',
            [tipo_plan, proveedor, nombre_plan, precioNormalEntero]
        );

        if (existingPlan.length > 0) {
            return res.status(400).json({ 
                error: 'Ya existe un plan con la misma combinación de tipo, proveedor, nombre y precio normal.' 
            });
        }

        // Determinar qué servicios están incluidos
        const incluye_internet = servicios_incluidos?.internet || false;
        const incluye_tv = servicios_incluidos?.tv || false;
        const incluye_telefonia = servicios_incluidos?.telefono || false;

        // La verificación de duplicados ya se realizó arriba

        // Limpiar campos según servicios no seleccionados
        const finalData = {
            // Campos básicos
            tipo_plan,
            proveedor,
            cantidad_productos,
            plan_contratar,
            nombre_plan,
            ed: ed || null,
            // Campos de precio según tabla real
            precio_normal: precioNormalEntero,
            precio_nacional: precioNacionalEntero,
            precio_promo: precioPromoEntero,
            cuota: cuotaDecimal,
            promo_activo: promo_activo || false,
            estado,
            fecha_limite: fecha_limite || null,
            
            // Campos de internet (solo si está incluido)
            velocidad_subida: incluye_internet ? (velocidad_subida || null) : null,
            velocidad_bajada: incluye_internet ? (velocidad_bajada || null) : null,
            internet: incluye_internet ? (internet || null) : null,
            
            // Campos de TV (solo si está incluido)
            streaming: incluye_tv ? (streaming || null) : null,
            canales_tv: incluye_tv ? (canales_tv || null) : null,
            decodificador: incluye_tv ? (decodificador || false) : false,
            plan_tv: incluye_tv ? (plan_tv || null) : null,
            
            // Campos de telefonía (solo si está incluido)
            plan_telefonico: incluye_telefonia ? (plan_telefonico || null) : null,
            minutos: incluye_telefonia ? (minutos || null) : null,
            mensajes: incluye_telefonia ? (mensajes || null) : null,
            larga_distancia: incluye_telefonia ? (larga_distancia || false) : false,
            roaming: incluye_telefonia ? (roaming || false) : false,
            
            // Otros campos
            redes_sociales: redes_sociales || null,
            
            // Campos booleanos de servicios
            incluye_internet,
            incluye_tv,
            incluye_telefonia
        };

        await connection.execute(
            `
            INSERT INTO planes (
                tipo_plan,
                proveedor,
                cantidad_productos,
                plan_contratar,
                nombre_plan,
                ed,
                precio_normal,
                precio_nacional,
                precio_promo,
                cuota,
                promo_activo,
                estado,
                fecha_limite,
                velocidad_subida,
                velocidad_bajada,
                streaming,
                canales_tv,
                decodificador,
                internet,
                plan_tv,
                plan_telefonico,
                minutos,
                mensajes,
                larga_distancia,
                roaming,
                redes_sociales,
                incluye_internet,
                incluye_tv,
                incluye_telefonia
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            `,
            [
                finalData.tipo_plan,
                finalData.proveedor,
                finalData.cantidad_productos,
                finalData.plan_contratar,
                finalData.nombre_plan,
                finalData.ed,
                finalData.precio_normal,
                finalData.precio_nacional,
                finalData.precio_promo,
                finalData.cuota,
                finalData.promo_activo,
                finalData.estado,
                finalData.fecha_limite,
                finalData.velocidad_subida,
                finalData.velocidad_bajada,
                finalData.streaming,
                finalData.canales_tv,
                finalData.decodificador,
                finalData.internet,
                finalData.plan_tv,
                finalData.plan_telefonico,
                finalData.minutos,
                finalData.mensajes,
                finalData.larga_distancia,
                finalData.roaming,
                finalData.redes_sociales,
                finalData.incluye_internet,
                finalData.incluye_tv,
                finalData.incluye_telefonia
            ]
        );

        // Registrar actividad
        if (user_id && user_name) {
            await logActivity(user_id, user_name, 'create', 'PLANES', `Creó plan: ${nombre_plan} (${tipo_plan})`, ip_address);
        }

        return res.status(201).json({ message: 'Plan creado exitosamente.' });
    } catch (error) {
        console.error('Error al crear plan:', error);
        return res.status(500).json({ message: 'Error interno del servidor.' });
    }
}

// PUT - Actualizar plan
async function handlePut(req, res, connection, user_id, user_name, ip_address) {
    try {
        const { id } = req.query;
        const {
            tipo_plan,
            proveedor,
            cantidad_productos,
            plan_contratar,
            nombre_plan,
            // Campos de precio según la tabla real
            ed,
            precio_normal,
            precio_nacional,
            precio_promo,
            cuota,
            promo_activo,
            estado,
            fecha_limite,
            velocidad_subida,
            velocidad_bajada,
            streaming,
            canales_tv,
            decodificador,
            internet,
            plan_tv,
            plan_telefonico,
            minutos,
            mensajes,
            larga_distancia,
            roaming,
            redes_sociales,
            servicios_incluidos
        } = req.body;

        if (!id) {
            return res.status(400).json({ error: 'ID del plan es requerido para la actualización.' });
        }
        
        // Verificar si el plan existe
        const [existingPlan] = await connection.execute(
            'SELECT nombre_plan FROM planes WHERE id = ?',
            [id]
        );

        if (existingPlan.length === 0) {
            return res.status(404).json({ message: 'Plan no encontrado.' });
        }

        // Determinar qué servicios están incluidos
        const incluye_internet = servicios_incluidos?.internet || false;
        const incluye_tv = servicios_incluidos?.tv || false;
        const incluye_telefonia = servicios_incluidos?.telefono || false;

        // Procesar campos de precio
        const precioNormalEntero = Math.round(parseFloat(precio_normal || 0));
        const precioNacionalEntero = precio_nacional ? Math.round(parseFloat(precio_nacional)) : null;
        const precioPromoEntero = promo_activo && precio_promo ? Math.round(parseFloat(precio_promo)) : null;
        const cuotaDecimal = promo_activo && cuota ? parseFloat(cuota) : null;

        // Limpiar campos según servicios no seleccionados
        const finalData = {
            // Campos básicos
            tipo_plan,
            proveedor,
            cantidad_productos,
            plan_contratar,
            nombre_plan,
            ed: ed || null,
            // Campos de precio según tabla real
            precio_normal: precioNormalEntero,
            precio_nacional: precioNacionalEntero,
            precio_promo: precioPromoEntero,
            cuota: cuotaDecimal,
            promo_activo: promo_activo || false,
            estado,
            fecha_limite: fecha_limite || null,
            
            // Campos de internet (solo si está incluido)
            velocidad_subida: incluye_internet ? (velocidad_subida || null) : null,
            velocidad_bajada: incluye_internet ? (velocidad_bajada || null) : null,
            internet: incluye_internet ? (internet || null) : null,
            
            // Campos de TV (solo si está incluido)
            streaming: incluye_tv ? (streaming || null) : null,
            canales_tv: incluye_tv ? (canales_tv || null) : null,
            decodificador: incluye_tv ? (decodificador || false) : false,
            plan_tv: incluye_tv ? (plan_tv || null) : null,
            
            // Campos de telefonía (solo si está incluido)
            plan_telefonico: incluye_telefonia ? (plan_telefonico || null) : null,
            minutos: incluye_telefonia ? (minutos || null) : null,
            mensajes: incluye_telefonia ? (mensajes || null) : null,
            larga_distancia: incluye_telefonia ? (larga_distancia || false) : false,
            roaming: incluye_telefonia ? (roaming || false) : false,
            
            // Otros campos
            redes_sociales: redes_sociales || null,
            
            // Campos booleanos de servicios
            incluye_internet,
            incluye_tv,
            incluye_telefonia
        };

        await connection.execute(
            `
            UPDATE planes
            SET
                tipo_plan = ?,
                proveedor = ?,
                cantidad_productos = ?,
                plan_contratar = ?,
                nombre_plan = ?,
                ed = ?,
                precio_normal = ?,
                precio_nacional = ?,
                precio_promo = ?,
                cuota = ?,
                promo_activo = ?,
                estado = ?,
                fecha_limite = ?,
                velocidad_subida = ?,
                velocidad_bajada = ?,
                streaming = ?,
                canales_tv = ?,
                decodificador = ?,
                internet = ?,
                plan_tv = ?,
                plan_telefonico = ?,
                minutos = ?,
                mensajes = ?,
                larga_distancia = ?,
                roaming = ?,
                redes_sociales = ?,
                incluye_internet = ?,
                incluye_tv = ?,
                incluye_telefonia = ?
            WHERE id = ?
            `,
            [
                finalData.tipo_plan,
                finalData.proveedor,
                finalData.cantidad_productos,
                finalData.plan_contratar,
                finalData.nombre_plan,
                finalData.ed,
                finalData.precio_normal,
                finalData.precio_nacional,
                finalData.precio_promo,
                finalData.cuota,
                finalData.promo_activo,
                finalData.estado,
                finalData.fecha_limite,
                finalData.velocidad_subida,
                finalData.velocidad_bajada,
                finalData.streaming,
                finalData.canales_tv,
                finalData.decodificador,
                finalData.internet,
                finalData.plan_tv,
                finalData.plan_telefonico,
                finalData.minutos,
                finalData.mensajes,
                finalData.larga_distancia,
                finalData.roaming,
                finalData.redes_sociales,
                finalData.incluye_internet,
                finalData.incluye_tv,
                finalData.incluye_telefonia,
                id
            ]
        );

        // Registrar actividad
        if (user_id && user_name) {
            await logActivity(user_id, user_name, 'update', 'PLANES', `Actualizó plan: ${nombre_plan}`, ip_address);
        }

        return res.status(200).json({ message: 'Plan actualizado exitosamente.' });
    } catch (error) {
        console.error('Error al actualizar plan:', error);
        return res.status(500).json({ message: 'Error interno del servidor.' });
    }
}

// DELETE - Eliminar plan
async function handleDelete(req, res, connection, user_id, user_name, ip_address) {
    try {
        const { id } = req.query;

        if (!id) {
            return res.status(400).json({ error: 'ID del plan es requerido' });
        }

        // Verificar si el plan existe
        const [existingPlan] = await connection.execute(
            'SELECT nombre_plan, tipo_plan FROM planes WHERE id = ?',
            [id]
        );

        if (existingPlan.length === 0) {
            return res.status(404).json({ message: 'Plan no encontrado.' });
        }

        // Eliminar el plan
        await connection.execute('DELETE FROM planes WHERE id = ?', [id]);

        // Registrar actividad
        if (user_id && user_name) {
            await logActivity(user_id, user_name, 'delete', 'PLANES', `Eliminó plan: ${existingPlan[0].nombre_plan} (${existingPlan[0].tipo_plan})`, ip_address);
        }

        return res.status(200).json({ message: 'Plan eliminado exitosamente.' });
    } catch (error) {
        console.error('Error al eliminar plan:', error);
        return res.status(500).json({ message: 'Error al eliminar el plan.' });
    }
}
