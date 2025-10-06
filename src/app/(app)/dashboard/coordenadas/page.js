'use client';

import { useState, useEffect, useMemo } from 'react';
import { Map, Save, RotateCcw, Search, Edit3, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, AlertCircle } from 'lucide-react';
import {
  useReactTable,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  flexRender,
  createColumnHelper,
} from '@tanstack/react-table';

const CoordenadasAdmin = () => {
  const [coordenadas, setCoordenadas] = useState([]);
  const [editandoComuna, setEditandoComuna] = useState(null);
  const [cambiosRealizados, setCambiosRealizados] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(null);
  const [sorting, setSorting] = useState([]);
  const [columnFilters, setColumnFilters] = useState([]);
  const [globalFilter, setGlobalFilter] = useState('');
  const [pagination, setPagination] = useState({
    pageIndex: 0,
    pageSize: 10,
  });
  const [cambiosPendientes, setCambiosPendientes] = useState({});

  // Cargar coordenadas al inicializar
  useEffect(() => {
    cargarCoordenadas();
  }, []);

  const cargarCoordenadas = async () => {
    try {
      setCargando(true);
      setError(null);
      const response = await fetch('/api/admin/coordenadas/combined');
      if (!response.ok) {
        throw new Error('Error al cargar las coordenadas');
      }
      const data = await response.json();
      setCoordenadas(data);
    } catch (error) {
      console.error('Error loading coordinates:', error);
      setError('Error al cargar las coordenadas. Por favor, intenta nuevamente.');
    } finally {
      setCargando(false);
    }
  };



  // Preparar datos para la tabla
  const data = useMemo(() => {
    return coordenadas.map(item => {
      const cambios = cambiosPendientes[item.id] || {};
      return {
        ...item,
        latitud: cambios.latitud !== undefined ? cambios.latitud : item.latitud,
        longitud: cambios.longitud !== undefined ? cambios.longitud : item.longitud,
        radio: cambios.radio !== undefined ? cambios.radio : item.radio,
        tieneCambios: Object.keys(cambios).length > 0
      };
    });
  }, [coordenadas, cambiosPendientes]);

  // Definir columnas
  const columnHelper = createColumnHelper();
  const columns = useMemo(() => [
    columnHelper.accessor('region', {
      header: 'Región',
      cell: info => (
        <div className="text-sm font-medium text-gray-900">{info.getValue()}</div>
      ),
    }),
    columnHelper.accessor('comuna', {
      header: 'Comuna',
      cell: info => (
        <div className="text-sm font-medium text-gray-900">{info.getValue()}</div>
      ),
    }),
    columnHelper.accessor('zona', {
      header: 'Zona',
      cell: info => (
        <div className="text-sm text-gray-600">
          <span className={`px-2 py-1 rounded-full text-xs ${
            info.getValue() === 'Dentro de zona' 
              ? 'bg-green-100 text-green-800' 
              : info.getValue() === 'Fuera de zona'
              ? 'bg-red-100 text-red-800'
              : 'bg-gray-100 text-gray-800'
          }`}>
            {info.getValue() || 'Sin definir'}
          </span>
        </div>
      ),
    }),
    columnHelper.accessor('tipo_validacion', {
      header: 'Tipo Validación',
      cell: info => (
        <div className="text-sm text-gray-600">
          <span className={`px-2 py-1 rounded-full text-xs ${
            info.getValue() === 'facial' 
              ? 'bg-blue-100 text-blue-800' 
              : info.getValue() === 'preguntas'
              ? 'bg-purple-100 text-purple-800'
              : 'bg-gray-100 text-gray-800'
          }`}>
            {info.getValue() || 'Sin definir'}
          </span>
        </div>
      ),
    }),
    columnHelper.accessor('latitud', {
      header: 'Latitud',
      cell: info => {
        const itemId = info.row.original.id;
        const tieneCambios = info.row.original.tieneCambios;
        return editandoComuna === itemId ? (
          <input
            type="number"
            step="0.000001"
            value={info.getValue()}
            onChange={(e) => handleCoordenadaChange(itemId, 'latitud', parseFloat(e.target.value))}
            className="w-28 px-2 py-1 text-sm border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500 text-gray-900"
          />
        ) : (
          <div className={`text-sm ${tieneCambios ? 'text-blue-600 font-medium' : 'text-gray-900'}`}>
            {parseFloat(info.getValue()).toFixed(6)}
          </div>
        );
      },
    }),
    columnHelper.accessor('longitud', {
      header: 'Longitud',
      cell: info => {
        const itemId = info.row.original.id;
        const tieneCambios = info.row.original.tieneCambios;
        return editandoComuna === itemId ? (
          <input
            type="number"
            step="0.000001"
            value={info.getValue()}
            onChange={(e) => handleCoordenadaChange(itemId, 'longitud', parseFloat(e.target.value))}
            className="w-28 px-2 py-1 text-sm border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500 text-gray-900"
          />
        ) : (
          <div className={`text-sm ${tieneCambios ? 'text-blue-600 font-medium' : 'text-gray-900'}`}>
            {parseFloat(info.getValue()).toFixed(6)}
          </div>
        );
      },
    }),
    columnHelper.accessor('radio', {
      header: 'Radio (metros)',
      cell: info => {
        const itemId = info.row.original.id;
        const tieneCambios = info.row.original.tieneCambios;
        return editandoComuna === itemId ? (
          <input
            type="number"
            step="100"
            value={info.getValue()}
            onChange={(e) => handleCoordenadaChange(itemId, 'radio', parseInt(e.target.value))}
            className="w-24 px-2 py-1 text-sm border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500 text-gray-900"
          />
        ) : (
          <div className={`text-sm ${tieneCambios ? 'text-blue-600 font-medium' : 'text-gray-900'}`}>
            {parseInt(info.getValue()).toLocaleString()}
          </div>
        );
      },
    }),
    columnHelper.display({
      id: 'acciones',
      header: 'Acciones',
      cell: info => {
        const itemId = info.row.original.id;
        const tieneCambios = info.row.original.tieneCambios;
        return (
          <div className="flex gap-2">
            <button
              onClick={() => toggleEdicion(itemId)}
              className={`inline-flex items-center gap-1 px-3 py-1 rounded text-sm transition-colors ${
                editandoComuna === itemId
                  ? 'bg-green-100 text-green-700 hover:bg-green-200'
                  : 'bg-blue-100 text-blue-700 hover:bg-blue-200'
              }`}
            >
              <Edit3 size={14} />
              {editandoComuna === itemId ? 'Confirmar' : 'Editar'}
            </button>
            {tieneCambios && (
              <button
                onClick={() => descartarCambios(itemId)}
                className="inline-flex items-center gap-1 px-2 py-1 rounded text-sm bg-red-100 text-red-700 hover:bg-red-200 transition-colors"
              >
                <RotateCcw size={12} />
              </button>
            )}
          </div>
        );
      },
    }),
  ], [editandoComuna, cambiosPendientes]);

  // Configurar tabla
  const table = useReactTable({
    data,
    columns,
    state: {
      sorting,
      columnFilters,
      globalFilter,
      pagination,
    },
    onSortingChange: setSorting,
    onColumnFiltersChange: setColumnFilters,
    onGlobalFilterChange: setGlobalFilter,
    onPaginationChange: setPagination,
    getCoreRowModel: getCoreRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    getSortedRowModel: getSortedRowModel(),
    debugTable: false,
  });

  // Manejar cambios en coordenadas
  const handleCoordenadaChange = (itemId, campo, valor) => {
    setCambiosPendientes(prev => ({
      ...prev,
      [itemId]: {
        ...prev[itemId],
        [campo]: valor
      }
    }));
    setCambiosRealizados(true);
  };

  // Toggle edición
  const toggleEdicion = (itemId) => {
    if (editandoComuna === itemId) {
      // Confirmar cambios
      setEditandoComuna(null);
    } else {
      setEditandoComuna(itemId);
    }
  };

  // Descartar cambios de un item específico
  const descartarCambios = (itemId) => {
    setCambiosPendientes(prev => {
      const newChanges = { ...prev };
      delete newChanges[itemId];
      return newChanges;
    });
    
    // Si no hay más cambios pendientes, actualizar el estado
    if (Object.keys(cambiosPendientes).length === 1) {
      setCambiosRealizados(false);
    }
  };

  // Guardar cambios
  const guardarCambios = async () => {
    setGuardando(true);
    try {
      const cambiosArray = Object.entries(cambiosPendientes);
      let errores = [];
      let exitosos = 0;
      
      for (const [itemId, cambios] of cambiosArray) {
        const item = coordenadas.find(c => c.id == itemId);
        if (!item) continue;
        
        try {
          const response = await fetch('/api/admin/coordenadas/update', {
            method: 'PUT',
            headers: {
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              comuna: item.comuna,
              latitud: cambios.latitud !== undefined ? cambios.latitud : item.latitud,
              longitud: cambios.longitud !== undefined ? cambios.longitud : item.longitud,
              radio: cambios.radio !== undefined ? cambios.radio : item.radio,
            }),
          });
          
          if (!response.ok) {
            const errorData = await response.json();
            errores.push(`${item.comuna}: ${errorData.error}`);
          } else {
            exitosos++;
          }
        } catch (error) {
          errores.push(`${item.comuna}: Error de conexión`);
        }
      }
      
      if (errores.length === 0) {
        alert(`Todos los cambios se guardaron exitosamente (${exitosos} comunas actualizadas).`);
        setCambiosPendientes({});
        setCambiosRealizados(false);
        setEditandoComuna(null);
        // Recargar datos
        await cargarCoordenadas();
      } else {
        alert(`Se guardaron ${exitosos} cambios exitosamente.\n\nErrores:\n${errores.join('\n')}`);
      }
    } catch (error) {
      console.error('Error al guardar:', error);
      alert('Error general al guardar los cambios');
    } finally {
      setGuardando(false);
    }
  };

  // Resetear todos los cambios
  const resetearCambios = () => {
    setCambiosPendientes({});
    setCambiosRealizados(false);
    setEditandoComuna(null);
  };

  if (cargando) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Cargando coordenadas...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <AlertCircle className="h-12 w-12 text-red-600 mx-auto mb-4" />
          <p className="text-red-600 mb-4">{error}</p>
          <button
            onClick={cargarCoordenadas}
            className="bg-blue-600 hover:bg-blue-700 text-white font-bold py-2 px-4 rounded-lg transition duration-300"
          >
            Reintentar
          </button>
        </div>
      </div>
    );
  }


  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="bg-white rounded-lg shadow-lg p-6 mb-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Map className="text-blue-600" size={32} />
              <div>
                <h1 className="text-3xl font-bold text-gray-900">Administración de Coordenadas</h1>
                <p className="text-gray-600">Gestiona las coordenadas y radios de las comunas</p>
              </div>
            </div>
            <div className="flex gap-3">
              {cambiosRealizados && (
                <button
                  onClick={resetearCambios}
                  className="bg-gray-500 hover:bg-gray-600 text-white font-bold py-2 px-4 rounded-lg transition duration-300 flex items-center gap-2"
                >
                  <RotateCcw size={16} />
                  Resetear
                </button>
              )}
              <button
                onClick={guardarCambios}
                disabled={!cambiosRealizados || guardando}
                className={`font-bold py-2 px-4 rounded-lg transition duration-300 flex items-center gap-2 ${
                  cambiosRealizados && !guardando
                    ? 'bg-green-600 hover:bg-green-700 text-white'
                    : 'bg-gray-300 text-gray-500 cursor-not-allowed'
                }`}
              >
                <Save size={16} />
                {guardando ? 'Guardando...' : 'Guardar Cambios'}
              </button>
            </div>
          </div>
        </div>

        {/* Filtros */}
        <div className="bg-white rounded-lg shadow-lg p-6 mb-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Buscar Comuna</label>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={16} />
                <input
                  type="text"
                  value={globalFilter ?? ''}
                  onChange={(e) => setGlobalFilter(e.target.value)}
                  placeholder="Nombre de la comuna..."
                  className="w-full pl-10 pr-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900"
                />
              </div>
            </div>
            <div className="flex items-end">
              <button
                onClick={() => {
                  setGlobalFilter('');
                  setColumnFilters([]);
                }}
                className="bg-red-600 hover:bg-red-700 text-white font-bold py-2 px-4 rounded-lg transition duration-300 flex items-center gap-2"
                style={{ visibility: (globalFilter || columnFilters.length > 0) ? 'visible' : 'visible' }}
              >
                🗑️ Limpiar Filtros
              </button>
            </div>
            <div className="flex items-end">
              <div className="text-sm text-gray-600">
                <p>Total comunas: {table.getPreFilteredRowModel().rows.length}</p>
                <p>Filtradas: {table.getFilteredRowModel().rows.length}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Tabla de Coordenadas */}
        <div className="bg-white rounded-lg shadow-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                {table.getHeaderGroups().map(headerGroup => (
                  <tr key={headerGroup.id}>
                    {headerGroup.headers.map(header => (
                      <th
                        key={header.id}
                        className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider cursor-pointer select-none"
                        onClick={header.column.getToggleSortingHandler()}
                      >
                        <div className="flex items-center gap-2">
                          {flexRender(header.column.columnDef.header, header.getContext())}
                          {{
                            asc: ' 🔼',
                            desc: ' 🔽',
                          }[header.column.getIsSorted()] ?? null}
                        </div>
                      </th>
                    ))}
                  </tr>
                ))}
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {table.getRowModel().rows.map(row => (
                  <tr 
                    key={row.id} 
                    className={editandoComuna === row.original.comuna ? 'bg-blue-50' : 'hover:bg-gray-50'}
                  >
                    {row.getVisibleCells().map(cell => (
                      <td key={cell.id} className="px-6 py-4 whitespace-nowrap">
                        {flexRender(cell.column.columnDef.cell, cell.getContext())}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          
          {/* Paginación */}
          <div className="bg-white px-4 py-3 flex items-center justify-between border-t border-gray-200 sm:px-6">
            <div className="flex-1 flex justify-between sm:hidden">
              <button
                onClick={() => table.previousPage()}
                disabled={!table.getCanPreviousPage()}
                className="relative inline-flex items-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Anterior
              </button>
              <button
                onClick={() => table.nextPage()}
                disabled={!table.getCanNextPage()}
                className="ml-3 relative inline-flex items-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Siguiente
              </button>
            </div>
            <div className="hidden sm:flex-1 sm:flex sm:items-center sm:justify-between">
              <div className="flex items-center gap-2">
                <span className="text-sm text-gray-700">
                  Mostrando{' '}
                  <span className="font-medium">
                    {table.getState().pagination.pageIndex * table.getState().pagination.pageSize + 1}
                  </span>{' '}
                  a{' '}
                  <span className="font-medium">
                    {Math.min(
                      (table.getState().pagination.pageIndex + 1) * table.getState().pagination.pageSize,
                      table.getFilteredRowModel().rows.length
                    )}
                  </span>{' '}
                  de{' '}
                  <span className="font-medium">{table.getFilteredRowModel().rows.length}</span>{' '}
                  resultados
                </span>
                <select
                   value={table.getState().pagination.pageSize}
                   onChange={e => {
                     table.setPageSize(Number(e.target.value));
                   }}
                   className="ml-2 border border-gray-300 rounded px-2 py-1 text-sm text-gray-900"
                 >
                   {[10, 20, 30, 40, 50].map(pageSize => (
                     <option key={`pagesize-${pageSize}`} value={pageSize}>
                       Mostrar {pageSize}
                     </option>
                   ))}
                 </select>
              </div>
              <div>
                <nav className="relative z-0 inline-flex rounded-md shadow-sm -space-x-px" aria-label="Pagination">
                  <button
                    onClick={() => table.setPageIndex(0)}
                    disabled={!table.getCanPreviousPage()}
                    className="relative inline-flex items-center px-2 py-2 rounded-l-md border border-gray-300 bg-white text-sm font-medium text-gray-500 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <ChevronsLeft className="h-5 w-5" />
                  </button>
                  <button
                    onClick={() => table.previousPage()}
                    disabled={!table.getCanPreviousPage()}
                    className="relative inline-flex items-center px-2 py-2 border border-gray-300 bg-white text-sm font-medium text-gray-500 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <ChevronLeft className="h-5 w-5" />
                  </button>
                  <span className="relative inline-flex items-center px-4 py-2 border border-gray-300 bg-white text-sm font-medium text-gray-700">
                    Página {table.getState().pagination.pageIndex + 1} de {table.getPageCount()}
                  </span>
                  <button
                    onClick={() => table.nextPage()}
                    disabled={!table.getCanNextPage()}
                    className="relative inline-flex items-center px-2 py-2 border border-gray-300 bg-white text-sm font-medium text-gray-500 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <ChevronRight className="h-5 w-5" />
                  </button>
                  <button
                    onClick={() => table.setPageIndex(table.getPageCount() - 1)}
                    disabled={!table.getCanNextPage()}
                    className="relative inline-flex items-center px-2 py-2 rounded-r-md border border-gray-300 bg-white text-sm font-medium text-gray-500 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <ChevronsRight className="h-5 w-5" />
                  </button>
                </nav>
              </div>
            </div>
          </div>
        </div>

        {/* Información adicional */}
        <div className="bg-white rounded-lg shadow-lg p-6 mt-6">
          <h3 className="text-lg font-bold text-gray-900 mb-4">Información</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <h4 className="font-semibold text-gray-800 mb-2">Coordenadas:</h4>
              <ul className="space-y-1 text-sm text-gray-600">
                <li>• Latitud: Coordenada norte-sur (-90 a 90)</li>
                <li>• Longitud: Coordenada este-oeste (-180 a 180)</li>
                <li>• Para Chile: Latitud ~-17 a -56, Longitud ~-66 a -75</li>
              </ul>
            </div>
            <div>
              <h4 className="font-semibold text-gray-800 mb-2">Radio:</h4>
              <ul className="space-y-1 text-sm text-gray-600">
                <li>• Medido en metros</li>
                <li>• Determina el área de cobertura en el mapa</li>
                <li>• Ajustar según el tamaño territorial de la comuna</li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CoordenadasAdmin;