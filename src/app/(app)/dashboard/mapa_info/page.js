'use client';

import { useState, useEffect } from 'react';
import { Map, Plus, Edit, Trash2, Search, Filter, MapPin, Info } from 'lucide-react';

export default function MapaInfoPage() {
  const [ubicaciones, setUbicaciones] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingUbicacion, setEditingUbicacion] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterRegion, setFilterRegion] = useState('');
  const [regiones, setRegiones] = useState([]);
  
  const [formData, setFormData] = useState({
    comuna: '',
    region: '',
    zona_porcentaje: '',
    tipo_validacion: '',
    estado: 'Activo',
    clasificacion: '',
    num_clientes: '',
    tipos_servicios: '',
    latitud: '',
    longitud: '',
    observaciones: ''
  });

  useEffect(() => {
    fetchUbicaciones();
    fetchRegiones();
  }, []);

  const fetchUbicaciones = async () => {
    try {
      const response = await fetch('/api/admin/mapa_info');
      if (response.ok) {
        const data = await response.json();
        setUbicaciones(data);
      }
    } catch (error) {
      console.error('Error fetching ubicaciones:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchRegiones = async () => {
    try {
      const response = await fetch('/api/admin_clientes/regiones-comunas');
      if (response.ok) {
        const data = await response.json();
        const uniqueRegiones = [...new Set(data.map(item => item.region))];
        setRegiones(uniqueRegiones);
      }
    } catch (error) {
      console.error('Error fetching regiones:', error);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const url = editingUbicacion 
        ? `/api/admin/mapa_info/${editingUbicacion.id}`
        : '/api/admin/mapa_info';
      
      const method = editingUbicacion ? 'PUT' : 'POST';
      
      const response = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(formData),
      });

      if (response.ok) {
        fetchUbicaciones();
        setShowModal(false);
        setEditingUbicacion(null);
        setFormData({
          comuna: '',
          region: '',
          zona_porcentaje: '',
          tipo_validacion: '',
          estado: 'Activo',
          clasificacion: '',
          num_clientes: '',
          tipos_servicios: '',
          latitud: '',
          longitud: '',
          observaciones: ''
        });
      }
    } catch (error) {
      console.error('Error saving ubicacion:', error);
    }
  };

  const handleEdit = (ubicacion) => {
    setEditingUbicacion(ubicacion);
    setFormData({
      comuna: ubicacion.comuna || '',
      region: ubicacion.region || '',
      zona_porcentaje: ubicacion.zona_porcentaje || '',
      tipo_validacion: ubicacion.tipo_validacion || '',
      estado: ubicacion.estado || 'Activo',
      clasificacion: ubicacion.clasificacion || '',
      num_clientes: ubicacion.num_clientes || '',
      tipos_servicios: ubicacion.tipos_servicios || '',
      latitud: ubicacion.latitud || '',
      longitud: ubicacion.longitud || '',
      observaciones: ubicacion.observaciones || ''
    });
    setShowModal(true);
  };

  const handleDelete = async (id) => {
    if (confirm('¿Estás seguro de que quieres eliminar esta ubicación?')) {
      try {
        const response = await fetch(`/api/admin/mapa_info/${id}`, {
          method: 'DELETE',
        });
        if (response.ok) {
          fetchUbicaciones();
        }
      } catch (error) {
        console.error('Error deleting ubicacion:', error);
      }
    }
  };

  const filteredUbicaciones = ubicaciones.filter(ubicacion => {
    const matchesSearch = ubicacion.comuna?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         ubicacion.region?.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesRegion = !filterRegion || ubicacion.region === filterRegion;
    return matchesSearch && matchesRegion;
  });

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="p-6">
      {/* Header */}
      <div className="bg-gradient-to-r from-blue-600 to-purple-600 rounded-lg p-6 mb-6 text-white">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Map size={32} />
            <div>
              <h1 className="text-3xl font-bold">Información del Mapa</h1>
              <p className="text-blue-100">Administra la información de ubicaciones del mapa inteligente</p>
            </div>
          </div>
          <button
            onClick={() => {
              setEditingUbicacion(null);
              setFormData({
                comuna: '',
                region: '',
                zona_porcentaje: '',
                tipo_validacion: '',
                estado: 'Activo',
                clasificacion: '',
                num_clientes: '',
                tipos_servicios: '',
                latitud: '',
                longitud: '',
                observaciones: ''
              });
              setShowModal(true);
            }}
            className="bg-white text-blue-600 hover:bg-blue-50 font-bold py-3 px-6 rounded-lg transition duration-300 flex items-center gap-2"
          >
            <Plus size={20} />
            Nueva Ubicación
          </button>
        </div>
      </div>

      {/* Filtros */}
      <div className="bg-white rounded-lg shadow-lg p-6 mb-6">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={20} />
            <input
              type="text"
              placeholder="Buscar por comuna o región..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <div className="relative">
            <Filter className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={20} />
            <select
              value={filterRegion}
              onChange={(e) => setFilterRegion(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 appearance-none"
            >
              <option value="">Todas las regiones</option>
              {regiones.map((region) => (
                <option key={region} value={region}>{region}</option>
              ))}
            </select>
          </div>
          <div className="flex items-center gap-2">
            <Info size={20} className="text-blue-600" />
            <span className="text-sm text-gray-600">
              Total: {filteredUbicaciones.length} ubicaciones
            </span>
          </div>
        </div>
      </div>

      {/* Tabla */}
      <div className="bg-white rounded-lg shadow-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Comuna</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Región</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Zona %</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Validación</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Estado</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Clientes</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Acciones</th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {filteredUbicaciones.map((ubicacion) => (
                <tr key={ubicacion.id} className="hover:bg-gray-50">
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="flex items-center">
                      <MapPin size={16} className="text-blue-600 mr-2" />
                      <span className="text-sm font-medium text-gray-900">{ubicacion.comuna}</span>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{ubicacion.region}</td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{ubicacion.zona_porcentaje || 'Sin datos'}</td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{ubicacion.tipo_validacion || 'Sin datos'}</td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                      ubicacion.estado === 'Activo' 
                        ? 'bg-green-100 text-green-800' 
                        : 'bg-red-100 text-red-800'
                    }`}>
                      {ubicacion.estado}
                    </span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{ubicacion.num_clientes || '0'}</td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                    <div className="flex gap-2">
                      <button
                        onClick={() => handleEdit(ubicacion)}
                        className="text-blue-600 hover:text-blue-900 p-1 rounded"
                      >
                        <Edit size={16} />
                      </button>
                      <button
                        onClick={() => handleDelete(ubicacion.id)}
                        className="text-red-600 hover:text-red-900 p-1 rounded"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <h2 className="text-2xl font-bold mb-6">
              {editingUbicacion ? 'Editar Ubicación' : 'Nueva Ubicación'}
            </h2>
            
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Comuna *</label>
                  <input
                    type="text"
                    required
                    value={formData.comuna}
                    onChange={(e) => setFormData({...formData, comuna: e.target.value})}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Región *</label>
                  <select
                    required
                    value={formData.region}
                    onChange={(e) => setFormData({...formData, region: e.target.value})}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="">Seleccionar región</option>
                    {regiones.map((region) => (
                      <option key={region} value={region}>{region}</option>
                    ))}
                  </select>
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Zona Porcentaje</label>
                  <input
                    type="text"
                    value={formData.zona_porcentaje}
                    onChange={(e) => setFormData({...formData, zona_porcentaje: e.target.value})}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder="ej: 85%"
                  />
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Tipo Validación</label>
                  <select
                    value={formData.tipo_validacion}
                    onChange={(e) => setFormData({...formData, tipo_validacion: e.target.value})}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="">Seleccionar tipo</option>
                    <option value="Validación por Cédula">Validación por Cédula</option>
                    <option value="Validación Facial">Validación Facial</option>
                    <option value="Sin Validación">Sin Validación</option>
                  </select>
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Estado</label>
                  <select
                    value={formData.estado}
                    onChange={(e) => setFormData({...formData, estado: e.target.value})}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="Activo">Activo</option>
                    <option value="Inactivo">Inactivo</option>
                  </select>
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Clasificación</label>
                  <input
                    type="text"
                    value={formData.clasificacion}
                    onChange={(e) => setFormData({...formData, clasificacion: e.target.value})}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder="ej: Zona Crítica, Zona Óptima"
                  />
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Número de Clientes</label>
                  <input
                    type="number"
                    value={formData.num_clientes}
                    onChange={(e) => setFormData({...formData, num_clientes: e.target.value})}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Tipos de Servicios</label>
                  <input
                    type="text"
                    value={formData.tipos_servicios}
                    onChange={(e) => setFormData({...formData, tipos_servicios: e.target.value})}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder="ej: Internet, Telefonía, TV"
                  />
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Latitud</label>
                  <input
                    type="number"
                    step="any"
                    value={formData.latitud}
                    onChange={(e) => setFormData({...formData, latitud: e.target.value})}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Longitud</label>
                  <input
                    type="number"
                    step="any"
                    value={formData.longitud}
                    onChange={(e) => setFormData({...formData, longitud: e.target.value})}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Observaciones</label>
                <textarea
                  value={formData.observaciones}
                  onChange={(e) => setFormData({...formData, observaciones: e.target.value})}
                  rows={3}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="Información adicional sobre la ubicación..."
                />
              </div>
              
              <div className="flex justify-end gap-4 pt-4">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-6 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 transition duration-300"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition duration-300"
                >
                  {editingUbicacion ? 'Actualizar' : 'Crear'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}