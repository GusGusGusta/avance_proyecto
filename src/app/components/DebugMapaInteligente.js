'use client';
import React, { useState, useEffect } from 'react';
import axios from 'axios';

// Componente de depuración para verificar datos del mapa
const DebugMapaInteligente = ({ isOpen, onClose }) => {
  const [regionesComunas, setRegionesComunas] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        const response = await axios.get('/api/admin_clientes/regiones-comunas');
        console.log('Datos recibidos:', response.data);
        setRegionesComunas(response.data);
        setError(null);
      } catch (error) {
        console.error('Error al cargar datos:', error);
        setError(error.message);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, []);

  // Función para limpiar zona y obtener color
  const getColorByZone = (zona) => {
    if (!zona || zona === '' || zona === null) {
      return { color: '#dc2626', name: 'Sin Datos', value: 'N/A' };
    }
    
    const cleanZona = String(zona).replace('%', '').trim();
    const percentage = parseFloat(cleanZona);
    
    if (isNaN(percentage)) {
      return { color: '#dc2626', name: 'Sin Datos', value: zona };
    }
    
    if (percentage >= 0 && percentage <= 20) {
      return { color: '#dc2626', name: 'Zona Crítica (0-20%)', value: percentage };
    } else if (percentage >= 21 && percentage <= 50) {
      return { color: '#f59e0b', name: 'Zona Limitada (21-50%)', value: percentage };
    } else if (percentage >= 51 && percentage <= 100) {
      return { color: '#10b981', name: 'Zona Óptima (51-100%)', value: percentage };
    } else {
      return { color: '#dc2626', name: 'Fuera de Rango', value: percentage };
    }
  };

  // Función para obtener color por validación
  const getColorByValidation = (tipoValidacion) => {
    if (!tipoValidacion || tipoValidacion === '' || tipoValidacion === null) {
      return { color: '#6b7280', name: 'Sin Validación' };
    }
    
    const tipo = tipoValidacion.toLowerCase();
    
    if (tipo.includes('carnet') || tipo.includes('cedula') || tipo.includes('documento')) {
      return { color: '#6b7280', name: 'Validación por Carnet' };
    } else if (tipo.includes('facial') || tipo.includes('biometric') || tipo.includes('rostro')) {
      return { color: '#06b6d4', name: 'Validación Facial' };
    } else {
      return { color: '#6b7280', name: 'Otro Tipo' };
    }
  };

  if (loading) {
    return (
      <div className="p-6 bg-white rounded-lg shadow-lg">
        <h2 className="text-xl font-bold mb-4 text-black">🔍 Debug Mapa Inteligente</h2>
        <p className="text-black">Cargando datos...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-6 bg-white rounded-lg shadow-lg">
        <h2 className="text-xl font-bold mb-4 text-red-600">❌ Error en Debug</h2>
        <p className="text-red-600">Error: {error}</p>
      </div>
    );
  }

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-lg max-w-6xl w-full max-h-[90vh] overflow-y-auto">
        <div className="sticky top-0 bg-white border-b border-gray-200 p-4 flex justify-between items-center">
          <h2 className="text-2xl font-bold text-black">🔍 Debug Mapa Inteligente</h2>
          <button
            onClick={onClose}
            className="text-gray-500 hover:text-gray-700 text-2xl font-bold"
          >
            ×
          </button>
        </div>
        <div className="p-6">
      
      <div className="mb-6">
        <h3 className="text-lg font-semibold mb-3 text-black">📊 Resumen de Datos</h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-blue-50 p-4 rounded-lg">
            <p className="text-sm text-gray-600">Total de Registros</p>
            <p className="text-2xl font-bold text-blue-600">{regionesComunas.length}</p>
          </div>
          <div className="bg-green-50 p-4 rounded-lg">
            <p className="text-sm text-gray-600">Registros Activos</p>
            <p className="text-2xl font-bold text-green-600">
              {regionesComunas.filter(item => item.estado === true || item.estado === 1).length}
            </p>
          </div>
          <div className="bg-yellow-50 p-4 rounded-lg">
            <p className="text-sm text-gray-600">Con Datos de Zona</p>
            <p className="text-2xl font-bold text-yellow-600">
              {regionesComunas.filter(item => item.zona && item.zona !== '').length}
            </p>
          </div>
        </div>
      </div>

      <div className="mb-6">
        <h3 className="text-lg font-semibold mb-3 text-black">🎨 Análisis de Colores por Zona</h3>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {['Crítica (0-20%)', 'Limitada (21-50%)', 'Óptima (51-100%)', 'Sin Datos'].map((categoria, index) => {
            const colores = ['#dc2626', '#f59e0b', '#10b981', '#dc2626'];
            let count = 0;
            
            if (index === 0) {
              count = regionesComunas.filter(item => {
                const cleanZona = String(item.zona || '').replace('%', '').trim();
                const zona = parseFloat(cleanZona);
                return !isNaN(zona) && zona >= 0 && zona <= 20;
              }).length;
            } else if (index === 1) {
              count = regionesComunas.filter(item => {
                const cleanZona = String(item.zona || '').replace('%', '').trim();
                const zona = parseFloat(cleanZona);
                return !isNaN(zona) && zona >= 21 && zona <= 50;
              }).length;
            } else if (index === 2) {
              count = regionesComunas.filter(item => {
                const cleanZona = String(item.zona || '').replace('%', '').trim();
                const zona = parseFloat(cleanZona);
                return !isNaN(zona) && zona >= 51 && zona <= 100;
              }).length;
            } else {
              count = regionesComunas.filter(item => {
                const cleanZona = String(item.zona || '').replace('%', '').trim();
                const zona = parseFloat(cleanZona);
                return isNaN(zona) || !item.zona;
              }).length;
            }
            
            return (
              <div key={categoria} className="bg-gray-50 p-4 rounded-lg">
                <div className="flex items-center mb-2">
                  <div 
                    className="w-4 h-4 rounded mr-2" 
                    style={{ backgroundColor: colores[index] }}
                  ></div>
                  <p className="text-sm text-gray-600">{categoria}</p>
                </div>
                <p className="text-xl font-bold text-black">{count}</p>
              </div>
            );
          })}
        </div>
      </div>

      <div className="mb-6">
        <h3 className="text-lg font-semibold mb-3 text-black">🔐 Análisis de Validaciones</h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {['Carnet', 'Facial', 'Sin Validación'].map((tipo, index) => {
            const colores = ['#6b7280', '#06b6d4', '#6b7280'];
            let count = 0;
            
            if (index === 0) {
              count = regionesComunas.filter(item => {
                const tipoVal = (item.tipo_validacion || '').toLowerCase();
                return tipoVal.includes('carnet') || tipoVal.includes('cedula') || tipoVal.includes('documento');
              }).length;
            } else if (index === 1) {
              count = regionesComunas.filter(item => {
                const tipoVal = (item.tipo_validacion || '').toLowerCase();
                return tipoVal.includes('facial') || tipoVal.includes('biometric') || tipoVal.includes('rostro');
              }).length;
            } else {
              count = regionesComunas.filter(item => {
                return !item.tipo_validacion || item.tipo_validacion === '';
              }).length;
            }
            
            return (
              <div key={tipo} className="bg-gray-50 p-4 rounded-lg">
                <div className="flex items-center mb-2">
                  <div 
                    className="w-4 h-4 rounded mr-2" 
                    style={{ backgroundColor: colores[index] }}
                  ></div>
                  <p className="text-sm text-gray-600">Validación {tipo}</p>
                </div>
                <p className="text-xl font-bold text-black">{count}</p>
              </div>
            );
          })}
        </div>
      </div>

      <div className="mb-6">
        <h3 className="text-lg font-semibold mb-3 text-black">📋 Muestra de Datos (Primeros 5 registros)</h3>
        <div className="overflow-x-auto">
          <table className="min-w-full bg-white border border-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-4 py-2 text-left text-black border-b">ID</th>
                <th className="px-4 py-2 text-left text-black border-b">Región</th>
                <th className="px-4 py-2 text-left text-black border-b">Comuna</th>
                <th className="px-4 py-2 text-left text-black border-b">Zona Original</th>
                <th className="px-4 py-2 text-left text-black border-b">Zona Procesada</th>
                <th className="px-4 py-2 text-left text-black border-b">Validación</th>
                <th className="px-4 py-2 text-left text-black border-b">Color Zona</th>
                <th className="px-4 py-2 text-left text-black border-b">Color Validación</th>
                <th className="px-4 py-2 text-left text-black border-b">Estado</th>
              </tr>
            </thead>
            <tbody>
              {regionesComunas.slice(0, 5).map((item, index) => {
                const colorZona = getColorByZone(item.zona);
                const colorValidacion = getColorByValidation(item.tipo_validacion);
                
                return (
                  <tr key={item.id || index} className={index % 2 === 0 ? 'bg-gray-50' : 'bg-white'}>
                    <td className="px-4 py-2 text-black border-b">{item.id}</td>
                    <td className="px-4 py-2 text-black border-b text-xs">{item.region}</td>
                    <td className="px-4 py-2 text-black border-b">{item.comuna}</td>
                    <td className="px-4 py-2 text-black border-b">{item.zona || 'N/A'}</td>
                    <td className="px-4 py-2 text-black border-b">{colorZona.value}</td>
                    <td className="px-4 py-2 text-black border-b">{item.tipo_validacion || 'N/A'}</td>
                    <td className="px-4 py-2 border-b">
                      <div className="flex items-center">
                        <div 
                          className="w-4 h-4 rounded mr-2" 
                          style={{ backgroundColor: colorZona.color }}
                        ></div>
                        <span className="text-xs text-black">{colorZona.name}</span>
                      </div>
                    </td>
                    <td className="px-4 py-2 border-b">
                      <div className="flex items-center">
                        <div 
                          className="w-4 h-4 rounded mr-2" 
                          style={{ backgroundColor: colorValidacion.color }}
                        ></div>
                        <span className="text-xs text-black">{colorValidacion.name}</span>
                      </div>
                    </td>
                    <td className="px-4 py-2 text-black border-b">
                      <span className={`px-2 py-1 rounded text-xs ${
                        item.estado ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
                      }`}>
                        {item.estado ? 'Activo' : 'Inactivo'}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <div className="bg-blue-50 p-4 rounded-lg">
        <h4 className="font-semibold text-blue-800 mb-2">💡 Información de Depuración</h4>
        <ul className="text-sm text-blue-700 space-y-1">
          <li>• Los datos se obtienen de: <code>/api/admin_clientes/regiones-comunas</code></li>
          <li>• Se procesan valores con '%' automáticamente (ej: '85%' → 85)</li>
          <li>• Validaciones reconocidas: CARNET, FACIAL, CEDULA, DOCUMENTO, BIOMETRIC, ROSTRO</li>
          <li>• Solo se muestran registros con estado activo en el mapa</li>
          <li>• Las coordenadas deben estar definidas en COORDENADAS_COMUNAS</li>
        </ul>
      </div>
        </div>
      </div>
    </div>
  );
};

export default DebugMapaInteligente;