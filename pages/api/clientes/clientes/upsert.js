import { getConnection } from '../../../../lib/db';
import { logActivity } from '../../../../lib/logger';

export default async function handler(req, res) {
    let connection;
    
    if (req.method !== 'POST') {
        return res.status(405).json({ message: 'Método no permitido' });
    }

    try {
        connection = await getConnection();
        
        const {
            rut,
            nombre,
            telefono_contacto,
            email_contacto,
            nacimiento,
            sexo,
            region,
            comuna,
            direccion,
            numero_casa,
            depto_oficina_letra
        } = req.body;

        // Función para formatear fecha
        const formatDate = (dateInput) => {
            if (!dateInput) return null;
            
            // Si ya es una fecha en formato YYYY-MM-DD, devolverla tal como está
            if (typeof dateInput === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dateInput)) {
                return dateInput;
            }
            
            // Intentar convertir a objeto Date y formatear
            const date = new Date(dateInput);
            if (isNaN(date.getTime())) {
                return null; // Fecha inválida
            }
            
            // Formatear como YYYY-MM-DD
            const year = date.getFullYear();
            const month = String(date.getMonth() + 1).padStart(2, '0');
            const day = String(date.getDate()).padStart(2, '0');
            return `${year}-${month}-${day}`;
        };

        // Convertir undefined a null para todos los campos
        const cleanData = {
            rut: rut || null,
            nombre: nombre || null,
            telefono_contacto: telefono_contacto || null,
            email_contacto: email_contacto || null,
            nacimiento: formatDate(nacimiento),
            sexo: sexo || null,
            region: region || null,
            comuna: comuna || null,
            direccion: direccion || null,
            numero_casa: numero_casa || null,
            depto_oficina_letra: depto_oficina_letra || null
        };

        // Validaciones básicas
        if (!cleanData.rut || !cleanData.nombre) {
            return res.status(400).json({ message: 'RUT y nombre son obligatorios' });
        }

        // Verificar si el cliente ya existe
        const [existingClient] = await connection.execute(
            'SELECT id FROM Clientes WHERE rut = ?',
            [cleanData.rut]
        );

        let clienteId;
        let action;

        if (existingClient.length > 0) {
            // Actualizar cliente existente
            clienteId = existingClient[0].id;
            await connection.execute(
                `UPDATE Clientes SET 
                    nombre = ?, 
                    telefono_contacto = ?, 
                    email_contacto = ?, 
                    nacimiento = ?, 
                    sexo = ?, 
                    region = ?, 
                    comuna = ?, 
                    direccion = ?, 
                    numero_casa = ?, 
                    depto_oficina_letra = ? 
                WHERE id = ?`,
                [
                    cleanData.nombre,
                    cleanData.telefono_contacto,
                    cleanData.email_contacto,
                    cleanData.nacimiento,
                    cleanData.sexo,
                    cleanData.region,
                    cleanData.comuna,
                    cleanData.direccion,
                    cleanData.numero_casa,
                    cleanData.depto_oficina_letra,
                    clienteId
                ]
            );
            action = 'actualizado';
        } else {
            // Crear nuevo cliente
            const [result] = await connection.execute(
                `INSERT INTO Clientes (
                    rut, nombre, telefono_contacto, email_contacto, nacimiento,
                    sexo, region, comuna, direccion, numero_casa, depto_oficina_letra
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                [
                    cleanData.rut,
                    cleanData.nombre,
                    cleanData.telefono_contacto,
                    cleanData.email_contacto,
                    cleanData.nacimiento,
                    cleanData.sexo,
                    cleanData.region,
                    cleanData.comuna,
                    cleanData.direccion,
                    cleanData.numero_casa,
                    cleanData.depto_oficina_letra
                ]
            );
            clienteId = result.insertId;
            action = 'creado';
        }

        // Registrar actividad
        await logActivity(
            null,
            'sistema',
            action === 'creado' ? 'CREATE' : 'UPDATE',
            'Clientes',
            `Cliente ${action}: ${nombre} (${rut})`,
            req.headers['x-forwarded-for'] || req.connection.remoteAddress
        );

        res.status(200).json({
            success: true,
            message: `Cliente ${action} exitosamente`,
            clienteId,
            action
        });

    } catch (error) {
        console.error('Error en upsert de cliente:', error);
        res.status(500).json({
            message: 'Error interno del servidor',
            error: error.message
        });
    } finally {
        if (connection) connection.end();
    }
}