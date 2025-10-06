import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';

export async function POST(request) {
  try {
    const { geoJsonData } = await request.json();
    
    if (!geoJsonData || !geoJsonData.features) {
      return NextResponse.json(
        { error: 'Datos GeoJSON inválidos' },
        { status: 400 }
      );
    }
    
    // Ruta del archivo GeoJSON en el directorio public
    const filePath = path.join(process.cwd(), 'public', 'Comunas_de_Chile.geojson');
    
    // Crear backup del archivo original
    const backupPath = path.join(process.cwd(), 'public', `Comunas_de_Chile_backup_${Date.now()}.geojson`);
    
    try {
      // Crear backup si el archivo existe
      if (fs.existsSync(filePath)) {
        fs.copyFileSync(filePath, backupPath);
        console.log('✅ Backup creado:', backupPath);
      }
    } catch (backupError) {
      console.warn('⚠️ No se pudo crear backup:', backupError.message);
    }
    
    // Escribir el nuevo archivo GeoJSON
    const geoJsonString = JSON.stringify(geoJsonData, null, 2);
    fs.writeFileSync(filePath, geoJsonString, 'utf8');
    
    // Obtener estadísticas del archivo
    const stats = fs.statSync(filePath);
    
    console.log('💾 Archivo GeoJSON actualizado exitosamente');
    console.log('📊 Tamaño:', (stats.size / 1024).toFixed(2), 'KB');
    console.log('🗺️ Comunas:', geoJsonData.features.length);
    
    return NextResponse.json({
      success: true,
      message: 'Archivo GeoJSON actualizado exitosamente',
      stats: {
        size: stats.size,
        features: geoJsonData.features.length,
        lastModified: stats.mtime
      }
    });
    
  } catch (error) {
    console.error('❌ Error al guardar archivo GeoJSON:', error);
    
    return NextResponse.json(
      { 
        error: 'Error interno del servidor al guardar archivo',
        details: error.message 
      },
      { status: 500 }
    );
  }
}

// Método GET para verificar el estado del archivo
export async function GET() {
  try {
    const filePath = path.join(process.cwd(), 'public', 'Comunas_de_Chile.geojson');
    
    if (!fs.existsSync(filePath)) {
      return NextResponse.json(
        { error: 'Archivo GeoJSON no encontrado' },
        { status: 404 }
      );
    }
    
    const stats = fs.statSync(filePath);
    
    return NextResponse.json({
      exists: true,
      size: stats.size,
      lastModified: stats.mtime,
      sizeKB: (stats.size / 1024).toFixed(2)
    });
    
  } catch (error) {
    console.error('❌ Error al verificar archivo GeoJSON:', error);
    
    return NextResponse.json(
      { 
        error: 'Error al verificar archivo',
        details: error.message 
      },
      { status: 500 }
    );
  }
}