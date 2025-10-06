// pages/api/contrataciones/solicitud/index.js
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
            // Obtener todas las solicitudes de contratación
            const query = `
                SELECT * FROM contrataciones_hogar 
                ORDER BY marca_temporal DESC
            `;
            const [rows] = await connection.execute(query);
            return res.status(200).json(rows);
        }

        else if (req.method === 'POST') {
            console.log('🔍 [DEBUG] Iniciando creación de solicitud');
            console.log('🔍 [DEBUG] Datos recibidos:', JSON.stringify(req.body, null, 2));
            
            const {
                rut_cliente,
                cantidad_productos_vendidos,
                velocidad_internet,
                plan_tv,
                plan_telefonia,
                marca_temporal,
                direccion_correo,
                nombre_cliente,
                email_cliente,
                celular_contacto,
                telefono_secundario,
                comuna,
                direccion_completa,
                numero_casa,
                depto_oficina_letra,
                region_venta,
                canales_premium,
                portabilidad_numero_fijo,
                plan_contratar,
                estado,
                // Nuevos campos requeridos
                tipo_validacion,
                hfc_fibra_optica,
                decodificadores_adicionales,
                extensor_wifi,
                valor_oferta,
                foto_carnet_frente,
                foto_carnet_reverso,
                boleta_luz,
                vendedor,
                supervisor,
                zona_venta,
                jefe_zonal,
                mes_venta,
                zona,
                id_plan
            } = req.body;

            console.log('🔍 [DEBUG] Campos extraídos del body');
            console.log('🔍 [DEBUG] Usuario autenticado:', { user_id, user_name });

            // Validar campos obligatorios
            const camposObligatorios = {
                rut_cliente,
                cantidad_productos_vendidos,
                nombre_cliente,
                celular_contacto,
                comuna,
                direccion_completa,
                region_venta,
                plan_contratar
            };
            
            console.log('🔍 [DEBUG] Validando campos obligatorios:', camposObligatorios);
            
            const camposFaltantes = [];
            Object.entries(camposObligatorios).forEach(([campo, valor]) => {
                if (!valor) {
                    camposFaltantes.push(campo);
                }
            });
            
            if (camposFaltantes.length > 0) {
                console.log('❌ [ERROR] Campos obligatorios faltantes:', camposFaltantes);
                return res.status(400).json({ 
                    message: `Faltan campos obligatorios: ${camposFaltantes.join(', ')}`,
                    camposFaltantes
                });
            }
            
            console.log('✅ [DEBUG] Validación de campos obligatorios exitosa');

            // Generar ID único para la solicitud
            const id_solicitud = `SOL-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
            console.log('🔍 [DEBUG] ID de solicitud generado:', id_solicitud);

            // Preparar valores para la inserción
            const valoresInsercion = [
                id_solicitud,
                rut_cliente,
                cantidad_productos_vendidos,
                velocidad_internet || '',
                plan_tv || '',
                plan_telefonia || '',
                marca_temporal,
                direccion_correo || '',
                nombre_cliente,
                email_cliente || '',
                celular_contacto,
                telefono_secundario || 'no aplica',
                comuna,
                direccion_completa,
                numero_casa || '',
                depto_oficina_letra || '',
                region_venta,
                canales_premium || '',
                portabilidad_numero_fijo || '',
                plan_contratar,
                estado || 'PENDIENTE BACK',
                req.body.creado_por || user_id || null,
                tipo_validacion || null,
                hfc_fibra_optica || null,
                decodificadores_adicionales || 0,
                extensor_wifi || 0,
                valor_oferta || null,
                foto_carnet_frente || null,
                foto_carnet_reverso || null,
                boleta_luz || null,
                vendedor || user_id || null,
                supervisor || null,
                zona_venta || null,
                jefe_zonal || null,
                mes_venta || null,
                zona || null,
                id_plan || null
            ];
            
            console.log('🔍 [DEBUG] Valores preparados para inserción:', valoresInsercion.length, 'valores');
            console.log('🔍 [DEBUG] Valores detallados:', valoresInsercion);

            // Insertar todos los campos incluyendo los nuevos requeridos
            console.log('🔍 [DEBUG] Ejecutando INSERT en contrataciones_hogar...');
            const [result] = await connection.execute(
                `INSERT INTO contrataciones_hogar (
                    id_solicitud,
                    rut_cliente,
                    cantidad_productos_vendidos,
                    velocidad_internet,
                    plan_tv,
                    plan_telefonia,
                    marca_temporal,
                    direccion_correo,
                    nombre_cliente,
                    email_cliente,
                    celular_contacto,
                    telefono_secundario,
                    comuna,
                    direccion_completa,
                    numero_casa,
                    depto_oficina_letra,
                    region_venta,
                    canales_premium,
                    portabilidad_numero_fijo,
                    plan_contratar,
                    estado,
                    creado_por,
                    tipo_validacion,
                    hfc_fibra_optica,
                    decodificadores_adicionales,
                    extensor_wifi,
                    valor_oferta,
                    foto_carnet_frente,
                    foto_carnet_reverso,
                    boleta_luz,
                    vendedor,
                    supervisor,
                    zona_venta,
                    jefe_zonal,
                    mes_venta,
                    zona,
                    id_plan
                ) VALUES (
                    ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?
                )`,
                valoresInsercion
            );
            
            console.log('✅ [DEBUG] INSERT exitoso en contrataciones_hogar');
            console.log('🔍 [DEBUG] Resultado de la inserción:', {
                insertId: result.insertId,
                affectedRows: result.affectedRows
            });

            // Registrar en control_contrataciones_hogar
            console.log('🔍 [DEBUG] Registrando en control_contrataciones_hogar...');
            const id_control = `ctrl_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
            
            const valoresControl = [
                id_control,
                result.insertId,
                user_id || 0,
                user_name || 'Sistema',
                'Usuario',
                'creacion',
                null,
                estado || 'PENDIENTE BACK',
                'Solicitud de contratación creada'
            ];
            
            console.log('🔍 [DEBUG] Valores para control:', valoresControl);
            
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
                    observaciones,
                    fecha_hora_accion
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())`,
                valoresControl
            );
            
            console.log('✅ [DEBUG] Registro en control_contrataciones_hogar exitoso');

            if (user_id && user_name) {
                console.log('🔍 [DEBUG] Registrando actividad del usuario...');
                await logActivity(user_id, user_name, 'CREATE_SOLICITUD_CONTRATACION', 'CONTRATACIONES_HOGAR', `Solicitud creada: ${id_solicitud}`, ip_address);
                console.log('✅ [DEBUG] Actividad del usuario registrada');
            }

            console.log('🎉 [DEBUG] Solicitud creada exitosamente - Enviando respuesta');
            return res.status(201).json({ 
                message: 'Solicitud de contratación creada exitosamente.', 
                id: result.insertId,
                id_solicitud: id_solicitud,
                debug: {
                    timestamp: new Date().toISOString(),
                    user_id,
                    user_name
                }
            });
        }

        else {
            res.setHeader('Allow', ['GET', 'POST']);
            return res.status(405).json({ message: `Método ${req.method} no permitido.` });
        }

    } catch (error) {
        console.error('❌ [ERROR] Error en API de solicitudes de contratación:', error);
        console.error('❌ [ERROR] Stack trace:', error.stack);
        console.error('❌ [ERROR] SQL State:', error.sqlState);
        console.error('❌ [ERROR] SQL Message:', error.sqlMessage);
        console.error('❌ [ERROR] Error Code:', error.code);
        
        // Información adicional para debugging
        const errorInfo = {
            message: error.message,
            code: error.code,
            sqlState: error.sqlState,
            sqlMessage: error.sqlMessage,
            timestamp: new Date().toISOString(),
            method: req.method,
            url: req.url
        };
        
        console.error('❌ [ERROR] Información completa del error:', JSON.stringify(errorInfo, null, 2));
        
        return res.status(500).json({ 
            message: 'Error interno del servidor.',
            error: process.env.NODE_ENV === 'development' ? errorInfo : undefined
        });
    } finally {
        if (connection) {
            await connection.end();
        }
    }
}