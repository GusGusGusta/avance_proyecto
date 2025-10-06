// pages/api/clientes/clientes/check-rut.js
import { getConnection } from '../../../../lib/db';

export default async function handler(req, res) {
    if (req.method !== 'GET') {
        res.setHeader('Allow', ['GET']);
        return res.status(405).json({ message: `Método ${req.method} no permitido.` });
    }

    const { rut } = req.query;
    let connection;

    if (!rut) {
        return res.status(400).json({ message: 'RUT es obligatorio.' });
    }

    try {
        connection = await getConnection();
        const [rows] = await connection.execute(
            'SELECT id, rut, nombre, telefono_contacto, email_contacto, nacimiento, sexo, region, comuna, direccion, numero_casa, depto_oficina_letra FROM Clientes WHERE rut = ? AND estado = TRUE',
            [rut]
        );

        if (rows.length > 0) {
            return res.status(200).json({ exists: true, cliente: rows[0] });
        } else {
            return res.status(200).json({ exists: false });
        }
    } catch (error) {
        console.error('Error al verificar RUT de cliente:', error);
        return res.status(500).json({ message: 'Error interno del servidor al verificar RUT.' });
    } finally {
        if (connection) connection.end();
    }
}
