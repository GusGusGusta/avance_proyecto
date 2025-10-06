// pages/api/clientes/bulk-upload.js
import { getConnection } from '../../../../lib/db';

// âœ… AÃ‘ADIR ESTE BLOQUE DE CONFIGURACIÃ“N
// Aumenta el límite del tamaño del cuerpo de la solicitud para esta ruta.
export const config = {
  api: {
    bodyParser: {
      sizeLimit: '10mb',
    },
  },
};

export default async function handler(req, res) {
    if (req.method !== 'POST') {
        return res.status(405).json({ message: 'Método no permitido' });
    }

    let connection;
    try {
        const { clients } = req.body;

        if (!Array.isArray(clients) || clients.length === 0) {
            return res.status(400).json({ message: 'No se recibieron datos de clientes o el formato es incorrecto.' });
        }

        connection = await getConnection();
        
        const [existingRutsRows] = await connection.execute('SELECT rut FROM Clientes');
        const existingRuts = new Set(existingRutsRows.map(row => row.rut));

        const newClients = clients.filter(client => client.rut && !existingRuts.has(client.rut));
        const skippedCount = clients.length - newClients.length;

        if (newClients.length === 0) {
            return res.status(200).json({ 
                message: `Proceso completado. No se añadieron nuevos clientes. Se omitieron ${skippedCount} duplicados o con RUT inválido.` 
            });
        }
        
        await connection.beginTransaction();

        const toNull = (value) => (value === 'NULL' || value === '') ? null : value;
        
        const values = newClients.map(client => [
            client.rut,
            client.nombre,
            toNull(client.telefono_contacto),
            toNull(client.email_contacto),
            toNull(client.nacimiento),
            toNull(client.sexo),
            toNull(client.region),
            toNull(client.comuna),
            toNull(client.direccion),
            true 
        ]);

        const query = `INSERT INTO Clientes (rut, nombre, telefono_contacto, email_contacto, nacimiento, sexo, region, comuna, direccion, estado) VALUES ?`;
        
        await connection.query(query, [values]);

        await connection.commit();

        return res.status(201).json({ 
            message: `Carga completada. Se añadieron ${newClients.length} nuevos clientes y se omitieron ${skippedCount} duplicados.` 
        });

    } catch (error) {
        if (connection) await connection.rollback();
        console.error('Error en la carga masiva:', error);
        
        return res.status(500).json({ message: error.message || 'Error interno del servidor durante la carga masiva.' });
    } finally {
        if (connection) connection.end();
    }
}



