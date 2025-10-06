import { NextResponse } from 'next/server';

export async function GET() {
    try {
        // Definir las columnas de la tabla planes con nombres correctos
        // ACTUALIZADO: Usando los nombres correctos según la estructura real de la tabla 'planes'
        const headers = [
            'nombre_plan',
            'precio_normal',
            'precio_nacional',
            'precio_promo',
            'ed',
            'promo_activo',
            'cuota',
            'estado',
            'proveedor',
            'cantidad_productos',
            'tipo_plan',
            'plan_contratar'
        ];

        // Crear datos de ejemplo para la plantilla
        const exampleData = [
            [
                'Plan Hogar 200MB',
                '29990',
                '27990',
                '24990',
                'hfc',
                '1',
                '12',
                '1',
                'vtr',
                '1',
                'residencial',
                'plan_hogar_200mb'
            ],
            [
                'Plan Empresarial 1GB',
                '89990',
                '79990',
                '69990',
                'ftth',
                '1',
                '24',
                '1',
                'movistar',
                '3',
                'empresarial',
                'plan_empresarial_1gb'
            ],
            [
                'Plan Híbrido 500MB',
                '54990',
                '49990',
                '44990',
                'hcf-ftth',
                '0',
                '18',
                '1',
                'entel',
                '2',
                'hibrido',
                'plan_hibrido_500mb'
            ]
        ];

        // Crear el contenido CSV
        let csvContent = headers.join(',') + '\n';
        
        // Agregar comentarios explicativos como filas comentadas
        csvContent += '# ========================================\n';
        csvContent += '# PLANTILLA PARA CARGA MASIVA DE PLANES\n';
        csvContent += '# ========================================\n';
        csvContent += '# \n';
        csvContent += '# INSTRUCCIONES IMPORTANTES:\n';
        csvContent += '# 1. Complete cada columna con la información correspondiente\n';
        csvContent += '# 2. Elimine todas las filas que comienzan con "#" antes de subir\n';
        csvContent += '# 3. Elimine las filas de ejemplo antes de subir\n';
        csvContent += '# 4. Mantenga el formato CSV (separado por comas)\n';
        csvContent += '# \n';
        csvContent += '# DESCRIPCIÓN DE CAMPOS:\n';
        csvContent += '# - nombre_plan: Nombre comercial del plan (ej: "Plan Hogar 200MB") [REQUERIDO]\n';
        csvContent += '# - precio_normal: Precio principal del plan (solo números, sin puntos) [REQUERIDO]\n';
        csvContent += '# - precio_nacional: Precio nacional/regular (solo números) [OPCIONAL]\n';
        csvContent += '# - precio_promo: Precio con descuento promocional (solo números) [OPCIONAL]\n';
        csvContent += '# - ed: Tipo de tecnología. Opciones válidas: hfc, ftth, hcf-ftth [REQUERIDO]\n';
        csvContent += '# - promo_activo: 1 = promoción activa, 0 = sin promoción [OPCIONAL, default: 0]\n';
        csvContent += '# - cuota: Cantidad de cuotas para el plan (número entero) [OPCIONAL]\n';
        csvContent += '# - estado: 1 = plan activo, 0 = plan inactivo [OPCIONAL, default: 1]\n';
        csvContent += '# - proveedor: Nombre de la empresa proveedora en minúsculas (ej: vtr, movistar, entel) [REQUERIDO]\n';
        csvContent += '# - cantidad_productos: Número de productos/servicios incluidos [REQUERIDO]\n';
        csvContent += '# - tipo_plan: Tipo de plan (ej: residencial, empresarial, hibrido) [OPCIONAL]\n';
        csvContent += '# - plan_contratar: Identificador del plan a contratar [OPCIONAL]\n';
        csvContent += '# \n';
        csvContent += '# EJEMPLOS DE DATOS (ELIMINAR ANTES DE SUBIR):\n';
        
        // Agregar datos de ejemplo
        exampleData.forEach(row => {
            csvContent += row.join(',') + '\n';
        });

        // Crear la respuesta con el archivo CSV
        const response = new NextResponse(csvContent, {
            status: 200,
            headers: {
                'Content-Type': 'text/csv; charset=utf-8',
                'Content-Disposition': 'attachment; filename="plantilla_planes.csv"',
                'Cache-Control': 'no-cache'
            }
        });

        return response;

    } catch (error) {
        console.error('Error al generar plantilla CSV:', error);
        return NextResponse.json(
            { 
                success: false, 
                message: 'Error interno del servidor al generar la plantilla CSV',
                error: error.message 
            },
            { status: 500 }
        );
    }
}