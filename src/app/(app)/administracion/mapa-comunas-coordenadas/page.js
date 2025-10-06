// src/app/(app)/administracion/mapa-comunas-coordenadas/page.js
'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import axios from 'axios';
import Swal from 'sweetalert2';
import AuthGuard from '../../../components/AuthGuard';
import { Edit, X, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, CircleSlash2, CheckCircle2 } from 'lucide-react';
import AdministracionSkeleton from '../../../components/skeletons/AdministracionSkeleton';
import { useAuth } from '../../../context/AuthContext';

// TanStack Table imports
import {
    useReactTable,
    getCoreRowModel,
    getSortedRowModel,
    getFilteredRowModel,
    getPaginationRowModel,
    flexRender,
} from '@tanstack/react-table';

const initialFormData = {
    id: null,
    region: '',
    comuna: '',
    latitud: '',
    longitud: '',
    radio: '',
    zona: '',
    tipo_validacion: '',
    estado: true
};

// Custom Hook para Debounce
function useDebounce(value, delay) {
    const [debouncedValue, setDebouncedValue] = useState(value);
    useEffect(() => {
        const handler = setTimeout(() => {
            setDebouncedValue(value);
        }, delay);
        return () => {
            clearTimeout(handler);
        };
    }, [value, delay]);
    return debouncedValue;
}

// Helper component for column filters
const Filter = React.memo(function Filter({ column }) {
    const columnFilterValue = column.getFilterValue();
    const [inputValue, setInputValue] = useState(columnFilterValue ?? '');
    const inputRef = useRef(null);
    const isInputFocusedRef = useRef(false);

    useEffect(() => {
        if (!isInputFocusedRef.current) {
            setInputValue(columnFilterValue ?? '');
        }
    }, [columnFilterValue]);

    const debouncedInputValue = useDebounce(inputValue, 500);

    useEffect(() => {
        if ((columnFilterValue ?? '') !== (debouncedInputValue ?? '')) {
            column.setFilterValue(debouncedInputValue);
        }
    }, [debouncedInputValue, column, columnFilterValue]);

    return (
        <div className="relative w-full">
            <input
                ref={inputRef}
                type="text"
                value={inputValue}
                onChange={e => {
                    setInputValue(e.target.value);
                }}
                onFocus={() => { isInputFocusedRef.current = true; }}
                onBlur={() => { isInputFocusedRef.current = false; }}
                placeholder={`Buscar...`}
                className="w-full pr-7 px-2 py-1 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-indigo-500 text-gray-900"
                onClick={e => e.stopPropagation()}
            />
            {inputValue && (
                <button
                    onClick={(e) => {
                        e.stopPropagation();
                        setInputValue('');
                        column.setFilterValue('');
                        if (inputRef.current) {
                            inputRef.current.focus();
                        }
                    }}
                    className="absolute inset-y-0 right-0 pr-2 flex items-center text-gray-500 hover:text-gray-700"
                    title="Limpiar filtro"
                >
                    <X size={14} />
                </button>
            )}
        </div>
    );
});

export default function MapaComunasCoordenadasPage() {
    const { hasPermission } = useAuth();
    const [registros, setRegistros] = useState([]);
    const [loading, setLoading] = useState(true);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [formData, setFormData] = useState(initialFormData);
    const [formMode, setFormMode] = useState('create');
    const [regiones, setRegiones] = useState([]);
    const [comunas, setComunas] = useState([]);

    // TanStack Table states
    const [columnFilters, setColumnFilters] = useState([]);
    const [sorting, setSorting] = useState([]);
    const [globalFilter, setGlobalFilter] = useState('');
    const [pagination, setPagination] = useState({
        pageIndex: 0,
        pageSize: 10,
    });

    useEffect(() => {
        fetchRegistros();
        fetchRegiones();
    }, []);

    useEffect(() => {
        if (isModalOpen) {
            document.body.style.overflow = 'hidden';
        } else {
            document.body.style.overflow = 'unset';
        }
        return () => {
            document.body.style.overflow = 'unset';
        };
    }, [isModalOpen]);

    const fetchRegistros = async () => {
        setLoading(true);
        try {
            const response = await axios.get('/api/admin/mapa-comunas-coordenadas');
            setRegistros(response.data);
        } catch (error) {
            console.error('Error -->', error);
            Swal.fire('Error', 'No se pudieron cargar los registros.', 'error');
        } finally {
            setLoading(false);
        }
    };

    const fetchRegiones = async () => {
        try {
            const response = await axios.get('/api/admin_clientes/regiones-comunas');
            const data = response.data;
            const regionesUnicas = [...new Set(data.map(item => item.region))].sort();
            setRegiones(regionesUnicas);
        } catch (error) {
            console.error('Error al cargar regiones:', error);
        }
    };

    const fetchComunasByRegion = async (region) => {
        try {
            const response = await axios.get(`/api/admin_clientes/regiones-comunas?region=${region}`);
            const comunasData = response.data.map(item => item.comuna).sort();
            setComunas(comunasData);
        } catch (error) {
            console.error('Error al cargar comunas:', error);
        }
    };

    const handleOpenModal = (mode, registro = null) => {
        setFormMode(mode);
        if (mode === 'edit' && registro) {
            setFormData({
                ...registro,
                latitud: registro.latitud?.toString() || '',
                longitud: registro.longitud?.toString() || '',
                radio: registro.radio?.toString() || ''
            });
            if (registro.region) {
                fetchComunasByRegion(registro.region);
            }
        } else {
            setFormData(initialFormData);
            setComunas([]);
        }
        setIsModalOpen(true);
    };

    const handleCloseModal = () => setIsModalOpen(false);

    const handleChange = (e) => {
        const { name, value, type, checked } = e.target;
        let finalValue = type === 'checkbox' ? checked : value;
        
        if (name === 'region') {
            setFormData(prev => ({ ...prev, region: value, comuna: '' }));
            setComunas([]);
            if (value) {
                fetchComunasByRegion(value);
            }
            return;
        }
        
        setFormData(prev => ({
            ...prev,
            [name]: finalValue
        }));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        
        // Validaciones
        const lat = parseFloat(formData.latitud);
        const lng = parseFloat(formData.longitud);
        const radio = parseFloat(formData.radio);
        
        if (isNaN(lat) || lat < -90 || lat > 90) {
            Swal.fire('Error', 'La latitud debe ser un número entre -90 y 90', 'error');
            return;
        }
        
        if (isNaN(lng) || lng < -180 || lng > 180) {
            Swal.fire('Error', 'La longitud debe ser un número entre -180 y 180', 'error');
            return;
        }
        
        if (isNaN(radio) || radio <= 0) {
            Swal.fire('Error', 'El radio debe ser un número mayor a 0', 'error');
            return;
        }
        
        try {
            const dataToSend = {
                ...formData,
                latitud: lat,
                longitud: lng,
                radio: radio
            };
            
            if (formMode === 'create') {
                await axios.post('/api/admin/mapa-comunas-coordenadas', dataToSend);
                Swal.fire('¡Éxito!', 'Comuna creada.', 'success');
            } else {
                await axios.put(`/api/admin/mapa-comunas-coordenadas/${formData.id}`, dataToSend);
                Swal.fire('¡Éxito!', 'Comuna actualizada.', 'success');
            }
            fetchRegistros();
            handleCloseModal();
        } catch (error) {
            console.error('Error -->', error);
            Swal.fire('Error', error.response?.data?.message || 'Error al guardar el registro.', 'error');
        }
    };

    const handleDisable = async (registro) => {
        const result = await Swal.fire({
            title: '¿Estás seguro?',
            text: "Esta acción cambiará el estado del registro a 'Inactivo'.",
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#d33',
            cancelButtonColor: '#3085d6',
            confirmButtonText: 'Sí, deshabilitar',
            cancelButtonText: 'Cancelar'
        });
        if (result.isConfirmed) {
            try {
                await axios.put(`/api/admin/mapa-comunas-coordenadas/${registro.id}`, { ...registro, estado: false });
                Swal.fire('¡Deshabilitado!', 'El registro ha sido deshabilitado.', 'success');
                fetchRegistros();
            } catch (error) {
                console.error('Error -->', error);
                Swal.fire('Error', error.response?.data?.message || 'No se pudo deshabilitar el registro.', 'error');
            }
        }
    };

    const handleEnable = async (registro) => {
        const result = await Swal.fire({
            title: '¿Estás seguro?',
            text: "Esta acción cambiará el estado del registro a 'Activo'.",
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#3085d6',
            cancelButtonColor: '#d33',
            confirmButtonText: 'Sí, habilitar',
            cancelButtonText: 'Cancelar'
        });
        if (result.isConfirmed) {
            try {
                await axios.put(`/api/admin/mapa-comunas-coordenadas/${registro.id}`, { ...registro, estado: true });
                Swal.fire('¡Habilitado!', 'El registro ha sido habilitado.', 'success');
                fetchRegistros();
            } catch (error) {
                console.error('Error -->', error);
                Swal.fire('Error', error.response?.data?.message || 'No se pudo habilitar el registro.', 'error');
            }
        }
    };

    // Definición de columnas para TanStack Table
    const columns = useMemo(() => [
        {
            accessorKey: 'region',
            header: 'Región',
            cell: info => (
                <p className="text-sm text-gray-700">{info.getValue()}</p>
            ),
            size: 120,
            enableSorting: true,
            enableColumnFilter: true,
            filterFn: 'includesString',
        },
        {
            accessorKey: 'comuna',
            header: 'Comuna',
            cell: info => (
                <p className="font-medium text-gray-900">{info.getValue()}</p>
            ),
            size: 150,
            enableSorting: true,
            enableColumnFilter: true,
            filterFn: 'includesString',
        },
        {
            accessorKey: 'latitud',
            header: 'Latitud',
            cell: info => (
                <p className="text-sm text-gray-700">{parseFloat(info.getValue()).toFixed(6)}</p>
            ),
            size: 100,
            enableSorting: true,
            enableColumnFilter: false,
        },
        {
            accessorKey: 'longitud',
            header: 'Longitud',
            cell: info => (
                <p className="text-sm text-gray-700">{parseFloat(info.getValue()).toFixed(6)}</p>
            ),
            size: 100,
            enableSorting: true,
            enableColumnFilter: false,
        },
        {
            accessorKey: 'radio',
            header: 'Radio (m)',
            cell: info => (
                <p className="text-sm text-gray-700">{info.getValue()?.toLocaleString()}</p>
            ),
            size: 100,
            enableSorting: true,
            enableColumnFilter: false,
        },
        {
            accessorKey: 'zona',
            header: 'Zona (%)',
            cell: info => (
                <p className="text-sm text-gray-700">{info.getValue() || '-'}</p>
            ),
            size: 100,
            enableSorting: true,
            enableColumnFilter: true,
            filterFn: 'includesString',
        },
        {
            accessorKey: 'tipo_validacion',
            header: 'Tipo Validación',
            cell: info => (
                <p className="text-sm text-gray-700">{info.getValue() || '-'}</p>
            ),
            size: 150,
            enableSorting: true,
            enableColumnFilter: true,
            filterFn: 'includesString',
        },
        {
            accessorKey: 'estado',
            header: 'Estado',
            cell: info => (
                <div className="flex justify-center">
                    <span className={`px-2 py-1 inline-flex text-xs leading-5 font-semibold rounded-full ${info.getValue() ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}`}>
                        {info.getValue() ? 'Activo' : 'Inactivo'}
                    </span>
                </div>
            ),
            size: 100,
            enableSorting: true,
            enableColumnFilter: true,
            filterFn: (row, columnId, filterValue) => {
                if (filterValue === 'Todos') return true;
                const statusText = row.original.estado ? 'Activo' : 'Inactivo';
                return statusText === filterValue;
            },
        },
        {
            id: 'acciones',
            header: 'Acciones',
            cell: ({ row }) => (
                <div className="flex justify-center space-x-2">
                    <button onClick={() => handleOpenModal('edit', row.original)} className="bg-yellow-500 hover:bg-yellow-600 text-white p-2 rounded-lg" title="Editar Registro">
                        <Edit size={16} />
                    </button>
                    {Boolean(row.original.estado) === true && (
                        <button onClick={() => handleDisable(row.original)} className="bg-red-600 hover:bg-red-700 text-white p-2 rounded-lg" title="Deshabilitar Registro">
                            <CircleSlash2 size={16} />
                        </button>
                    )}
                    {Boolean(row.original.estado) === false && (
                        <button onClick={() => handleEnable(row.original)} className="bg-green-600 hover:bg-green-700 text-white p-2 rounded-lg" title="Habilitar Registro">
                            <CheckCircle2 size={16} />
                        </button>
                    )}
                </div>
            ),
            size: 120,
            enableSorting: false,
            enableColumnFilter: false,
        },
    ], [handleOpenModal, handleDisable, handleEnable]);

    const table = useReactTable({
        data: registros,
        columns,
        state: {
            columnFilters,
            sorting,
            globalFilter,
            pagination,
        },
        onColumnFiltersChange: setColumnFilters,
        onSortingChange: setSorting,
        onGlobalFilterChange: setGlobalFilter,
        onPaginationChange: setPagination,
        getCoreRowModel: getCoreRowModel(),
        getFilteredRowModel: getFilteredRowModel(),
        getSortedRowModel: getSortedRowModel(),
        getPaginationRowModel: getPaginationRowModel(),
        manualPagination: false,
        manualFiltering: false,
        manualSorting: false,
    });

    if (loading) return <AdministracionSkeleton />;

    return (
        <AuthGuard>
            <div className="flex flex-col md:flex-row justify-between items-center mb-6 gap-4">
                <h1 className="text-4xl font-extrabold text-gray-900 self-start md:self-center">Gestión de Comunas y Coordenadas</h1>
                <div className="flex space-x-3 self-end md:self-center">
                    <input
                        type="text"
                        placeholder="Buscar en todos los campos..."
                        value={globalFilter ?? ''}
                        onChange={(e) => setGlobalFilter(e.target.value)}
                        className="w-full md:w-72 px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 text-gray-900"
                    />
                    <button onClick={() => handleOpenModal('create')} className="bg-blue-700 hover:bg-blue-800 text-white font-bold py-2 px-5 rounded-lg shadow-md transition duration-300">
                        Añadir Comuna
                    </button>
                </div>
            </div>

            <div className="flex-grow overflow-x-auto bg-white rounded-xl shadow-md mt-2" style={{ height: 'calc(90vh - 10rem)' }}>
                <table className="min-w-full divide-y divide-gray-200 table-fixed" style={{ width: table.getTotalSize() }}>
                    <thead className="bg-gray-100">
                        {table.getHeaderGroups().map(headerGroup => (
                            <tr key={headerGroup.id}>
                                {headerGroup.headers.map(header => (
                                    <th key={header.id} colSpan={header.colSpan} className="px-5 text-center text-xs font-bold text-gray-900 uppercase" style={{ width: header.getSize() }}>
                                        {header.isPlaceholder ? null : (
                                            <div className="flex items-center gap-1 cursor-pointer select-none" onClick={header.column.getToggleSortingHandler()}>
                                                {flexRender(header.column.columnDef.header, header.getContext())}
                                                {{ asc: '🔼', desc: '🔽' }[header.column.getIsSorted() ?? null]}
                                            </div>
                                        )}
                                    </th>
                                ))}
                            </tr>
                        ))}
                        {table.getHeaderGroups().map(headerGroup => (
                            <tr key={`${headerGroup.id}-filters`}>
                                {headerGroup.headers.map(header => (
                                    <th key={`${header.id}-filter`} colSpan={header.colSpan} className="py-2 px-4 text-left text-xs font-semibold text-gray-600 uppercase" style={{ width: header.getSize() }}>
                                        {header.column.getCanFilter() && (
                                            header.id === 'estado' ? (
                                                <select
                                                    onChange={e => header.column.setFilterValue(e.target.value || undefined)}
                                                    value={(header.column.getFilterValue() ?? 'Todos')}
                                                    className="w-full px-2 py-1 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-indigo-500 text-gray-900"
                                                    onClick={e => e.stopPropagation()}
                                                >
                                                    <option value="Todos">Todos</option>
                                                    <option value="Activo">Activo</option>
                                                    <option value="Inactivo">Inactivo</option>
                                                </select>
                                            ) : (
                                                <Filter column={header.column} />
                                            )
                                        )}
                                    </th>
                                ))}
                            </tr>
                        ))}
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                        {table.getRowModel().rows.map(row => (
                            <tr key={row.id} className="hover:bg-gray-50">
                                {row.getVisibleCells().map(cell => (
                                    <td key={cell.id} className="py-2 px-4 text-sm text-gray-900 font-medium truncate" style={{ width: cell.column.getSize() }}>
                                        {flexRender(cell.column.columnDef.cell, cell.getContext())}
                                    </td>
                                ))}
                            </tr>
                        ))}
                        {table.getRowModel().rows.length === 0 && (
                            <tr>
                                <td colSpan={columns.length} className="text-center py-4 text-gray-500">
                                    No se encontraron registros.
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>

            <div className="flex flex-col sm:flex-row justify-between items-center mt-4 p-3 border-t border-gray-200 bg-gray-50 rounded-b-2xl">
                <div className="flex items-center gap-2 mb-2 sm:mb-0">
                    <span className="text-sm text-gray-700">Registros por página:</span>
                    <select
                        value={table.getState().pagination.pageSize}
                        onChange={e => { table.setPageSize(Number(e.target.value)); }}
                        className="px-2 py-1 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-indigo-500 text-gray-900"
                    >
                        {[10, 15, 20, 25, 50].map(pageSize => (
                            <option key={pageSize} value={pageSize}>{pageSize}</option>
                        ))}
                    </select>
                </div>
                <span className="text-sm text-gray-700 mb-2 sm:mb-0">
                    Mostrando {table.getRowModel().rows.length > 0 ? table.getState().pagination.pageIndex * table.getState().pagination.pageSize + 1 : 0} a {Math.min((table.getState().pagination.pageIndex + 1) * table.getState().pagination.pageSize, table.getFilteredRowModel().rows.length)} de {table.getFilteredRowModel().rows.length} registros
                </span>
                <div className="flex space-x-2">
                    <button onClick={() => table.setPageIndex(0)} disabled={!table.getCanPreviousPage()} className="p-2 rounded-md bg-gray-800 text-white hover:bg-gray-700 disabled:bg-gray-500 disabled:cursor-not-allowed" title="Primera Página">
                        <ChevronsLeft size={16} />
                    </button>
                    <button onClick={() => table.previousPage()} disabled={!table.getCanPreviousPage()} className="p-2 rounded-md bg-gray-800 text-white hover:bg-gray-700 disabled:bg-gray-500 disabled:cursor-not-allowed" title="Página Anterior">
                        <ChevronLeft size={16} />
                    </button>
                    <span className="px-3 py-1 text-sm text-gray-700 self-center">
                        Página {table.getState().pagination.pageIndex + 1} de {table.getPageCount() > 0 ? table.getPageCount() : 1}
                    </span>
                    <button onClick={() => table.nextPage()} disabled={!table.getCanNextPage()} className="p-2 rounded-md bg-gray-800 text-white hover:bg-gray-700 disabled:bg-gray-500 disabled:cursor-not-allowed" title="Siguiente Página">
                        <ChevronRight size={16} />
                    </button>
                    <button onClick={() => table.setPageIndex(table.getPageCount() - 1)} disabled={!table.getCanNextPage()} className="p-2 rounded-md bg-gray-800 text-white hover:bg-gray-700 disabled:bg-gray-500 disabled:cursor-not-allowed" title="Última Página">
                        <ChevronsRight size={16} />
                    </button>
                </div>
            </div>

            {isModalOpen && (
                <div className="fixed inset-0 bg-gray-800 bg-opacity-75 flex justify-center items-center z-50 p-4">
                    <div className="bg-white p-8 rounded-xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
                        <h2 className="text-3xl font-bold mb-6 text-gray-900">{formMode === 'create' ? 'Añadir Comuna' : 'Editar Comuna'}</h2>
                        <form onSubmit={handleSubmit} className="space-y-4">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div>
                                    <label htmlFor="region" className="block text-sm font-medium text-gray-900">Región *</label>
                                    <select name="region" value={formData.region} onChange={handleChange} required className="text-gray-900 mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500">
                                        <option value="">Seleccionar región</option>
                                        {regiones.map(region => (
                                            <option key={region} value={region}>{region}</option>
                                        ))}
                                    </select>
                                </div>
                                <div>
                                    <label htmlFor="comuna" className="block text-sm font-medium text-gray-900">Comuna *</label>
                                    <select name="comuna" value={formData.comuna} onChange={handleChange} required disabled={!formData.region} className="text-gray-900 mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 disabled:bg-gray-100">
                                        <option value="">Seleccionar comuna</option>
                                        {comunas.map(comuna => (
                                            <option key={comuna} value={comuna}>{comuna}</option>
                                        ))}
                                    </select>
                                </div>
                                <div>
                                    <label htmlFor="latitud" className="block text-sm font-medium text-gray-900">Latitud *</label>
                                    <input type="number" step="any" name="latitud" value={formData.latitud} onChange={handleChange} required className="text-gray-900 mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500"/>
                                </div>
                                <div>
                                    <label htmlFor="longitud" className="block text-sm font-medium text-gray-900">Longitud *</label>
                                    <input type="number" step="any" name="longitud" value={formData.longitud} onChange={handleChange} required className="text-gray-900 mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500"/>
                                </div>
                                <div>
                                    <label htmlFor="radio" className="block text-sm font-medium text-gray-900">Radio (metros) *</label>
                                    <input type="number" name="radio" value={formData.radio} onChange={handleChange} required min="1" className="text-gray-900 mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500"/>
                                </div>
                                <div>
                                    <label htmlFor="zona" className="block text-sm font-medium text-gray-900">Zona (%)</label>
                                    <input type="text" name="zona" value={formData.zona} onChange={handleChange} placeholder="Ej: 75%" className="text-gray-900 mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500"/>
                                </div>
                                <div>
                                    <label htmlFor="tipo_validacion" className="block text-sm font-medium text-gray-900">Tipo de Validación</label>
                                    <input type="text" name="tipo_validacion" value={formData.tipo_validacion} onChange={handleChange} placeholder="Opcional" className="text-gray-900 mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500"/>
                                </div>
                                <div className="flex items-center">
                                    <input type="checkbox" name="estado" checked={formData.estado} onChange={handleChange} id="estado" className="h-4 w-4 text-indigo-600 border-gray-300 rounded focus:ring-indigo-500" />
                                    <label htmlFor="estado" className="ml-2 block text-sm font-medium text-gray-900">Activo</label>
                                </div>
                            </div>
                            <div className="flex justify-end space-x-3 pt-4">
                                <button type="button" onClick={handleCloseModal} className="bg-gray-200 text-gray-800 px-4 py-2 rounded-md hover:bg-gray-300">Cancelar</button>
                                <button type="submit" className="bg-indigo-600 text-white px-4 py-2 rounded-md hover:bg-indigo-700">Guardar</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </AuthGuard>
    );
}