'use client';

import React, { useState, useEffect } from 'react';
import DatePicker from 'react-datepicker';
import 'react-datepicker/dist/react-datepicker.css';
import { Search, FileText, Eye, Calendar, ChevronLeft, ChevronRight, X, User, Phone, MapPin, DollarSign, Building, Clock, CheckCircle, AlertCircle, XCircle, TrendingUp, BarChart3, PieChart, Download } from 'lucide-react';

export default function InfoContratosPage() {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [contracts, setContracts] = useState([]);
  const [filteredContracts, setFilteredContracts] = useState([]);
  const [selectedContract, setSelectedContract] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [statusMessage, setStatusMessage] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [filterType, setFilterType] = useState('all');
  const [dailyStats, setDailyStats] = useState({
    total: 0,
    recibidas: 0,
    enProceso: 0,
    terminadas: 0,
    montoTotal: 0,
    porTipo: {},
    tendencia: 0
  });
  const [weeklyStats, setWeeklyStats] = useState([]);

  // Cargar contratos del día
  const loadDailyContracts = async (date) => {
    setLoading(true);
    try {
      const dateStr = date.toISOString().split('T')[0];
      const response = await fetch(`/api/servicios/info_contratos?date=${dateStr}`);
      const data = await response.json();

      if (data.success) {
        // Incluir contratos de la fecha exacta Y solicitudes recibidas anteriores que no han cambiado de estado
        const relevantContracts = data.data.filter(contract => {
          const contractDate = new Date(contract.fecha_hora).toISOString().split('T')[0];
          
          // Incluir contratos de la fecha exacta
          if (contractDate === dateStr) {
            return true;
          }
          
          // Incluir solicitudes "solicitud_recibida" de fechas anteriores (solicitudes atrasadas)
          if (contract.estado_solicitud === 'solicitud_recibida' && contractDate < dateStr) {
            return true;
          }
          
          return false;
        });
        
        setContracts(relevantContracts);
        calculateDailyStats(relevantContracts);
      } else {
        setStatusMessage('Error al cargar los contratos');
      }
    } catch (error) {
      console.error('Error loading contracts:', error);
      setStatusMessage('Error al cargar los contratos');
    } finally {
      setLoading(false);
    }
  };

  // Cargar estadísticas semanales
  const loadWeeklyStats = async (date) => {
    try {
      const endDate = new Date(date);
      const startDate = new Date(date);
      startDate.setDate(endDate.getDate() - 6);
      
      const response = await fetch(`/api/servicios/info_contratos?start_date=${startDate.toISOString().split('T')[0]}&end_date=${endDate.toISOString().split('T')[0]}&weekly=true`);
      const data = await response.json();

      if (data.success && data.weeklyData) {
        setWeeklyStats(data.weeklyData);
      }
    } catch (error) {
      console.error('Error loading weekly stats:', error);
    }
  };

  // Calcular estadísticas diarias
  const calculateDailyStats = (contractsList) => {
    const total = contractsList.length;
    const recibidas = contractsList.filter(c => c.estado_solicitud === 'solicitud_recibida').length;
    const enProceso = contractsList.filter(c => c.estado_solicitud === 'procesando').length;
    const terminadas = contractsList.filter(c => c.estado_solicitud === 'terminada').length;
    const montoTotal = contractsList.reduce((sum, c) => sum + (parseFloat(c.monto_pago_cliente) || 0), 0);
    
    // Agrupar por tipo de servicio con cantidad y monto
    const porTipo = contractsList.reduce((acc, contract) => {
      const tipo = contract.tipo_servicio || 'Sin especificar';
      const monto = parseFloat(contract.monto_pago_cliente) || 0;
      if (!acc[tipo]) {
        acc[tipo] = { cantidad: 0, monto: 0 };
      }
      acc[tipo].cantidad += 1;
      acc[tipo].monto += monto;
      return acc;
    }, {});

    setDailyStats({
      total,
      recibidas,
      enProceso,
      terminadas,
      montoTotal,
      porTipo,
      tendencia: 0 // Se calculará con datos históricos
    });
  };

  // Filtrar contratos
  const filterContracts = () => {
    let filtered = [...contracts];

    if (searchTerm) {
      filtered = filtered.filter(contract => 
        contract.nombre_cliente?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        contract.rut_cliente?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        contract.id_solicitud?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        contract.plan_solicitado?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        contract.empresa_cliente?.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }

    if (filterType !== 'all') {
      filtered = filtered.filter(contract => contract.tipo_servicio === filterType);
    }

    setFilteredContracts(filtered);
  };

  // Navegación de fechas
  const navigateDate = (direction) => {
    const newDate = new Date(currentDate);
    newDate.setDate(currentDate.getDate() + direction);
    setCurrentDate(newDate);
    loadDailyContracts(newDate);
    loadWeeklyStats(newDate);
  };

  // Ir a hoy
  const goToToday = () => {
    const today = new Date();
    setCurrentDate(today);
    loadDailyContracts(today);
    loadWeeklyStats(today);
  };

  // Abrir modal
  const openModal = (contract) => {
    setSelectedContract(contract);
    setIsModalOpen(true);
  };

  // Cerrar modal
  const closeModal = () => {
    setIsModalOpen(false);
    setSelectedContract(null);
  };

  // Exportar datos
  const exportData = () => {
    const csvContent = "data:text/csv;charset=utf-8," + 
      "ID Solicitud,Fecha,Tipo Servicio,Cliente,RUT,Plan,Estado,Monto,Empresa\n" +
      filteredContracts.map(c => 
        `${c.id_solicitud},${new Date(c.fecha_hora).toLocaleDateString()},${c.tipo_servicio},${c.nombre_cliente},${c.rut_cliente},${c.plan_solicitado || ''},${c.estado_solicitud},${c.monto_pago_cliente || '0'},${c.empresa_cliente || ''}`
      ).join("\n");
    
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `contratos_${currentDate.toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Efectos
  useEffect(() => {
    loadDailyContracts(currentDate);
    loadWeeklyStats(currentDate);
  }, []);

  useEffect(() => {
    filterContracts();
  }, [contracts, searchTerm, filterType]);

  // Renderizar tarjeta de contrato
  const renderContractCard = (contract) => {
    const getStatusIcon = (status) => {
      switch (status) {
        case 'Recibida': return <AlertCircle className="w-4 h-4 text-red-500" />;
        case 'En Proceso': return <Clock className="w-4 h-4 text-yellow-500" />;
        case 'Terminada': return <CheckCircle className="w-4 h-4 text-green-500" />;
        default: return <XCircle className="w-4 h-4 text-gray-500" />;
      }
    };

    const getStatusColor = (status) => {
      switch (status) {
        case 'Recibida': return 'border-l-red-500 bg-red-50 hover:bg-red-100';
        case 'En Proceso': return 'border-l-yellow-500 bg-yellow-50 hover:bg-yellow-100';
        case 'Terminada': return 'border-l-green-500 bg-green-50 hover:bg-green-100';
        default: return 'border-l-gray-500 bg-gray-50 hover:bg-gray-100';
      }
    };
    
    return (
      <div
        key={contract.id}
        className={`p-4 rounded-lg border-l-4 cursor-pointer transition-all duration-200 shadow-sm hover:shadow-md ${getStatusColor(contract.estado_solicitud)}`}
        onClick={() => openModal(contract)}
      >
        <div className="flex justify-between items-start mb-3">
          <div className="flex items-center space-x-2">
            <FileText className="w-5 h-5 text-blue-600" />
            <span className="font-semibold text-gray-800">{contract.id_solicitud}</span>
          </div>
          <div className="flex items-center space-x-1">
            {getStatusIcon(contract.estado_solicitud)}
            <span className="text-xs font-medium text-gray-600">
              {contract.estado_solicitud}
            </span>
          </div>
        </div>
        
        <div className="space-y-2">
          <div className="flex items-center text-sm text-gray-700">
            <User className="w-4 h-4 mr-2 text-gray-500" />
            <span className="font-medium">{contract.nombre_cliente}</span>
          </div>
          
          <div className="flex items-center text-sm text-gray-600">
            <Building className="w-4 h-4 mr-2 text-gray-500" />
            <span>{contract.tipo_servicio}</span>
          </div>
          
          {contract.plan_solicitado && (
            <div className="text-sm text-gray-600">
              <span className="font-medium">Plan:</span> {contract.plan_solicitado}
            </div>
          )}
          
          {contract.monto_pago_cliente && (
            <div className="flex items-center text-sm text-green-600 font-medium">
              <DollarSign className="w-4 h-4 mr-1" />
              <span>${parseFloat(contract.monto_pago_cliente).toLocaleString()}</span>
            </div>
          )}
          
          <div className="text-xs text-gray-500 mt-2">
            {new Date(contract.fecha_hora).toLocaleDateString('es-ES', {
              day: '2-digit',
              month: '2-digit',
              year: 'numeric',
              hour: '2-digit',
              minute: '2-digit'
            })}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 px-4 py-8 text-black">
      <div className="container mx-auto px-6 py-8">
        {/* Header */}
        <div className="bg-white rounded-2xl shadow-xl border border-gray-200 mb-8 overflow-hidden">
          <div className="bg-gradient-to-r from-blue-600 to-blue-700 px-6 py-4">
            <div className="flex items-center space-x-4">
              <div className="p-3 bg-white/20 backdrop-blur-sm rounded-xl">
                <BarChart3 className="h-8 w-8 text-white" />
              </div>
              <div>
                <h1 className="text-3xl font-bold text-white">Dashboard de Contratos</h1>
                <p className="text-blue-100 mt-1">Análisis y seguimiento de contratos diarios</p>
              </div>
            </div>
          </div>
        </div>

        {/* Navegación de fecha */}
        <div className="bg-white rounded-2xl shadow-xl border border-gray-200 p-8 mb-8">
          <div className="flex flex-col lg:flex-row justify-between items-center">
            <div className="flex items-center space-x-6 mb-6 lg:mb-0">
              <div className="flex items-center space-x-3 bg-gray-50 rounded-xl p-3">
                <Calendar className="h-6 w-6 text-gray-500" />
                <DatePicker
                  selected={currentDate}
                  onChange={(date) => {
                    setCurrentDate(date);
                    loadDailyContracts(date);
                  }}
                  dateFormat="dd/MM/yyyy"
                  className="px-4 py-2 border-0 bg-transparent focus:ring-0 focus:outline-none text-sm font-medium text-gray-700"
                  placeholderText="Seleccionar fecha"
                />
              </div>
              <button
                onClick={goToToday}
                className="px-4 py-2 text-sm font-semibold text-blue-600 bg-blue-50 rounded-xl hover:bg-blue-100 transition-all duration-200 border border-blue-200"
              >
                Hoy
              </button>
            </div>
            
            <div className="flex space-x-4">
              <button
                onClick={goToToday}
                className="px-4 py-3 text-sm font-semibold text-blue-700 bg-gradient-to-r from-blue-50 to-blue-100 rounded-xl hover:from-blue-100 hover:to-blue-200 transition-all duration-200 border border-blue-200 shadow-sm"
              >
                Hoy
              </button>
              <button
                onClick={exportData}
                className="px-6 py-3 bg-gradient-to-r from-green-500 to-green-600 text-white rounded-xl hover:from-green-600 hover:to-green-700 transition-all duration-200 flex items-center space-x-2 shadow-lg hover:shadow-xl transform hover:-translate-y-1"
              >
                <Download className="w-4 h-4" />
                <span>Exportar</span>
              </button>
            </div>
          </div>
        </div>

        {/* Estadísticas principales compactas */}
        <div className="grid grid-cols-5 gap-6 mb-8">
          <div className="bg-gradient-to-br from-blue-500 to-blue-600 p-6 rounded-2xl shadow-lg hover:shadow-xl transition-all duration-300 transform hover:-translate-y-1">
            <p className="text-sm font-semibold text-blue-100 uppercase tracking-wide">Total</p>
            <p className="text-3xl font-bold text-white mt-2">{dailyStats.total}</p>
          </div>
          <div className="bg-gradient-to-br from-red-500 to-red-600 p-6 rounded-2xl shadow-lg hover:shadow-xl transition-all duration-300 transform hover:-translate-y-1">
            <div className="flex items-center justify-between mb-2">
              <p className="text-sm font-semibold text-red-100 uppercase tracking-wide">Recibidas</p>
              <AlertCircle className="w-6 h-6 text-red-100" />
            </div>
            <p className="text-3xl font-bold text-white">{dailyStats.recibidas}</p>
          </div>
          <div className="bg-gradient-to-br from-yellow-500 to-yellow-600 p-6 rounded-2xl shadow-lg hover:shadow-xl transition-all duration-300 transform hover:-translate-y-1">
            <div className="flex items-center justify-between mb-2">
              <p className="text-sm font-semibold text-yellow-100 uppercase tracking-wide">En Proceso</p>
              <Clock className="w-6 h-6 text-yellow-100" />
            </div>
            <p className="text-3xl font-bold text-white">{dailyStats.enProceso}</p>
          </div>
          <div className="bg-gradient-to-br from-green-500 to-green-600 p-6 rounded-2xl shadow-lg hover:shadow-xl transition-all duration-300 transform hover:-translate-y-1">
            <div className="flex items-center justify-between mb-2">
              <p className="text-sm font-semibold text-green-100 uppercase tracking-wide">Terminadas</p>
              <CheckCircle className="w-6 h-6 text-green-100" />
            </div>
            <p className="text-3xl font-bold text-white">{dailyStats.terminadas}</p>
          </div>
          <div className="bg-gradient-to-br from-purple-500 to-purple-600 p-6 rounded-2xl shadow-lg hover:shadow-xl transition-all duration-300 transform hover:-translate-y-1">
            <p className="text-sm font-semibold text-purple-100 uppercase tracking-wide">Monto Total</p>
            <p className="text-2xl font-bold text-white mt-2">${dailyStats.montoTotal?.toLocaleString()}</p>
          </div>
        </div>

        {/* Monto total y distribución por tipo */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-gray-800">Monto Total del Día</h3>
              <TrendingUp className="w-6 h-6 text-green-500" />
            </div>
            <div className="text-center">
              <p className="text-4xl font-bold text-green-600 mb-2">
                ${dailyStats.montoTotal.toLocaleString()}
              </p>
              <p className="text-gray-500 text-sm">Ingresos generados hoy</p>
            </div>
          </div>
          
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-gray-800">Distribución por Tipo</h3>
              <PieChart className="w-6 h-6 text-blue-500" />
            </div>
            <div className="space-y-3">
              {Object.entries(dailyStats.porTipo).map(([tipo, data]) => (
                <div key={tipo} className="flex justify-between items-center">
                  <span className="text-gray-600 text-sm font-medium">{tipo}</span>
                  <div className="flex items-center space-x-3">
                    <div className="w-20 bg-gray-200 rounded-full h-2">
                      <div 
                        className="bg-blue-500 h-2 rounded-full" 
                        style={{ width: `${(data.cantidad / dailyStats.total) * 100}%` }}
                      ></div>
                    </div>
                    <div className="text-right">
                      <span className="text-sm font-bold text-gray-800">{data.cantidad}</span>
                      <div className="text-xs text-green-600 font-semibold">
                        ${data.monto.toLocaleString()}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Filtros y búsqueda */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 mb-6">
          <div className="flex flex-col lg:flex-row justify-between items-center mb-4">
            <h3 className="text-lg font-semibold text-gray-800 mb-4 lg:mb-0">Contratos del Día</h3>
            
            <div className="flex flex-col sm:flex-row space-y-2 sm:space-y-0 sm:space-x-4">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
                <input
                  type="text"
                  placeholder="Buscar contratos..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-10 pr-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent w-80"
                />
              </div>
              
              <select
                value={filterType}
                onChange={(e) => setFilterType(e.target.value)}
                className="px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              >
                <option value="all">Todos los tipos</option>
                <option value="chip">Chip</option>
                <option value="internet">Internet</option>
                <option value="tv">TV</option>
                <option value="telefonia">Telefonía</option>
                <option value="combo">Combo</option>
                <option value="consulta">Consulta</option>
                <option value="movil">Móvil</option>
                <option value="hogar">Hogar</option>
              </select>
            </div>
          </div>
        </div>

        {/* Lista de contratos */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
          <div className="flex justify-between items-center mb-6">
            <h2 className="text-xl font-semibold text-gray-800">
              Contratos ({filteredContracts.length})
            </h2>
          </div>
          
          {loading ? (
            <div className="text-center py-12">
              <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
              <p className="text-gray-500 mt-4">Cargando contratos...</p>
            </div>
          ) : filteredContracts.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {filteredContracts.map(contract => renderContractCard(contract))}
            </div>
          ) : (
            <div className="text-center py-12">
              <XCircle className="w-16 h-16 text-gray-300 mx-auto mb-4" />
              <p className="text-gray-500 text-lg">No hay contratos para esta fecha</p>
              <p className="text-gray-400 text-sm">Los contratos del día aparecerán aquí</p>
            </div>
          )}
        </div>

        {/* Modal */}
        {isModalOpen && selectedContract && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-xl shadow-2xl max-w-4xl w-full max-h-[90vh] overflow-y-auto">
              <div className="p-6 border-b border-gray-200">
                <div className="flex justify-between items-center">
                  <h3 className="text-2xl font-bold text-gray-800 flex items-center">
                    <FileText className="w-6 h-6 mr-3 text-blue-600" />
                    Contrato {selectedContract.id_solicitud}
                  </h3>
                  <button
                    onClick={closeModal}
                    className="text-gray-400 hover:text-gray-600 transition-colors"
                  >
                    <X className="w-6 h-6" />
                  </button>
                </div>
              </div>

              <div className="p-6">
                {/* Información del contrato */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-6">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">ID Solicitud:</label>
                    <div className="p-3 bg-gray-50 rounded-lg border">{selectedContract.id_solicitud}</div>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Fecha/Hora:</label>
                    <div className="p-3 bg-gray-50 rounded-lg border">
                      {new Date(selectedContract.fecha_hora).toLocaleString('es-ES')}
                    </div>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Tipo de Servicio:</label>
                    <div className="p-3 bg-gray-50 rounded-lg border">{selectedContract.tipo_servicio}</div>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Estado:</label>
                    <div className="p-3 bg-gray-50 rounded-lg border">
                      <span className={`px-3 py-1 rounded-full text-sm font-medium ${
                        selectedContract.estado_solicitud === 'Recibida' ? 'bg-red-100 text-red-800' :
                        selectedContract.estado_solicitud === 'En Proceso' ? 'bg-yellow-100 text-yellow-800' :
                        'bg-green-100 text-green-800'
                      }`}>
                        {selectedContract.estado_solicitud}
                      </span>
                    </div>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">RUT Cliente:</label>
                    <div className="p-3 bg-gray-50 rounded-lg border">{selectedContract.rut_cliente}</div>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Nombre Cliente:</label>
                    <div className="p-3 bg-gray-50 rounded-lg border">{selectedContract.nombre_cliente}</div>
                  </div>
                  {selectedContract.numero_contacto_cliente && (
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">Contacto:</label>
                      <div className="p-3 bg-gray-50 rounded-lg border">{selectedContract.numero_contacto_cliente}</div>
                    </div>
                  )}
                  {selectedContract.plan_solicitado && (
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">Plan Solicitado:</label>
                      <div className="p-3 bg-gray-50 rounded-lg border">{selectedContract.plan_solicitado}</div>
                    </div>
                  )}
                  {selectedContract.monto_pago_cliente && (
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">Monto:</label>
                      <div className="p-3 bg-gray-50 rounded-lg border">${parseFloat(selectedContract.monto_pago_cliente).toLocaleString()}</div>
                    </div>
                  )}
                  {selectedContract.empresa_cliente && (
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">Empresa:</label>
                      <div className="p-3 bg-gray-50 rounded-lg border">{selectedContract.empresa_cliente}</div>
                    </div>
                  )}
                  {selectedContract.executive_assigned && (
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">Ejecutivo Asignado:</label>
                      <div className="p-3 bg-gray-50 rounded-lg border">{selectedContract.executive_assigned}</div>
                    </div>
                  )}
                  {selectedContract.direccion_cliente && (
                    <div className="md:col-span-2 lg:col-span-3">
                      <label className="block text-sm font-medium text-gray-700 mb-2">Dirección:</label>
                      <div className="p-3 bg-gray-50 rounded-lg border">{selectedContract.direccion_cliente}</div>
                    </div>
                  )}
                  {selectedContract.mensaje_original && (
                    <div className="md:col-span-2 lg:col-span-3">
                      <label className="block text-sm font-medium text-gray-700 mb-2">Mensaje Original:</label>
                      <div className="p-3 bg-gray-50 rounded-lg border min-h-[80px]">
                        {selectedContract.mensaje_original}
                      </div>
                    </div>
                  )}
                </div>

                {/* Botón cerrar */}
                <div className="flex justify-end pt-6 border-t border-gray-200">
                  <button
                    onClick={closeModal}
                    className="bg-gray-500 hover:bg-gray-600 text-white font-semibold py-2 px-6 rounded-lg transition-colors"
                  >
                    Cerrar
                  </button>
                </div>

                {/* Mensaje de estado */}
                {statusMessage && (
                  <div className="mt-4 p-4 text-center rounded-lg bg-blue-50 text-blue-700 border border-blue-200">
                    {statusMessage}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}