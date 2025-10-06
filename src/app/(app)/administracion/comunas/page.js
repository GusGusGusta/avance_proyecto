// src/app/(app)/administracion/comunas/page.js
'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import axios from 'axios';
import Swal from 'sweetalert2';
import AuthGuard from '../../../components/AuthGuard';
import { Edit, X, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, CircleSlash2, CheckCircle2 } from 'lucide-react';
import AdministracionSkeleton from '../../../components/skeletons/AdministracionSkeleton';
import { useAuth } from '../../../context/AuthContext';
import dynamic from 'next/dynamic';

// Importar MapSelectorEmbedded dinámicamente para evitar problemas de SSR
const MapSelectorEmbedded = dynamic(() => import('../../../components/MapSelectorEmbedded'), {
    ssr: false,
    loading: () => <div className="h-96 bg-gray-100 rounded-lg flex items-center justify-center">Cargando mapa...</div>
});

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
    id: null, region: '', comuna: '', zona: '', tipo_validacion: '', estado: true,
    latitud: '', longitud: '', radio: 5000
};

// Opciones para los selects
const ZONA_OPTIONS = [
    { value: '', label: 'Seleccionar zona' },
    { value: 'DENTRO DE ZONA', label: 'Dentro de zona' },
    { value: 'FUERA DE ZONA', label: 'Fuera de zona' }
];

const TIPO_VALIDACION_OPTIONS = [
    { value: '', label: 'Seleccionar tipo' },
    { value: 'FACIAL', label: 'Facial' },
    { value: 'PREGUNTAS', label: 'Preguntas' }
];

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

    // Effect to update internal input state when column filter changes externally
    useEffect(() => {
        if (!isInputFocusedRef.current) {
            setInputValue(columnFilterValue ?? '');
        }
    }, [columnFilterValue]);

    // Effect to apply filter after debounce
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

export default function RegionesComunasPage() {
    const { hasPermission } = useAuth();
    const [registros, setRegistros] = useState([]);
    const [loading, setLoading] = useState(true);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [formData, setFormData] = useState(initialFormData);
    const [formMode, setFormMode] = useState('create');
    const [mapMarker, setMapMarker] = useState(null);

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
            const response = await axios.get('/api/admin_clientes/regiones-comunas');
            const fetchedRegistros = response.data;
            setRegistros(fetchedRegistros);
        } catch (error) {
            console.error('Error -->', error);
            Swal.fire('Error', 'No se pudieron cargar los registros.', 'error');
        } finally {
            setLoading(false);
        }
    };
    


    const handleOpenModal = (mode, registro = null) => {
        setFormMode(mode);
        if (mode === 'edit' && registro) {
            const formDataToSet = {
                ...registro,
                region: registro.region || '',
                comuna: registro.comuna || '',
                zona: registro.zona || '',
                tipo_validacion: registro.tipo_validacion || '',
                latitud: registro.latitud || '',
                longitud: registro.longitud || '',
                radio: registro.radio || 5000
            };
            setFormData(formDataToSet);
            // Establecer marcador en el mapa si hay coordenadas
            if (registro.latitud && registro.longitud) {
                setMapMarker({
                    latitude: parseFloat(registro.latitud),
                    longitude: parseFloat(registro.longitud)
                });
            } else {
                setMapMarker(null);
            }
        } else {
            setFormData(initialFormData);
            setMapMarker(null);
        }
        setIsModalOpen(true);
    };

    const handleCloseModal = () => {
        setIsModalOpen(false);
        setMapMarker(null);
    };

    const handleChange = (e) => {
        const { name, value, type, checked } = e.target;
        let finalValue = type === 'checkbox' ? checked : value;
        
        const uppercaseFields = ['region', 'comuna'];
        if (uppercaseFields.includes(name)) {
            finalValue = value.toUpperCase();
        }
        
        // Validaciones para campos numéricos
        if (name === 'latitud' && value !== '') {
            const lat = parseFloat(value);
            if (isNaN(lat) || lat < -90 || lat > 90) {
                return; // No actualizar si el valor no es válido
            }
            // Actualizar marcador del mapa
            if (formData.longitud) {
                setMapMarker({
                    latitude: lat,
                    longitude: parseFloat(formData.longitud)
                });
            }
        }
        
        if (name === 'longitud' && value !== '') {
            const lng = parseFloat(value);
            if (isNaN(lng) || lng < -180 || lng > 180) {
                return; // No actualizar si el valor no es válido
            }
            // Actualizar marcador del mapa
            if (formData.latitud) {
                setMapMarker({
                    latitude: parseFloat(formData.latitud),
                    longitude: lng
                });
            }
        }
        
        if (name === 'radio' && value !== '') {
            const r = parseInt(value);
            if (isNaN(r) || r < 100 || r > 50000) {
                return; // No actualizar si el valor no es válido
            }
        }
        
        setFormData(prev => ({
            ...prev,
            [name]: finalValue
        }));
    };

    // Función para manejar la selección de coordenadas desde el mapa
    const handleMapLocationSelect = (location) => {
        if (location && location.lat && location.lng) {
            const latitud = parseFloat(location.lat);
            const longitud = parseFloat(location.lng);
            
            setFormData(prev => ({
                ...prev,
                latitud: latitud.toString(),
                longitud: longitud.toString()
            }));
            
            setMapMarker({
                latitude: latitud,
                longitude: longitud
            });
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        try {
            if (formMode === 'create') {
                await axios.post('/api/admin_clientes/regiones-comunas', formData);
                Swal.fire('¡Éxito!', 'Registro creado.', 'success');
            } else {
                await axios.put(`/api/admin_clientes/regiones-comunas/${formData.id}`, formData);
                Swal.fire('¡Éxito!', 'Registro actualizado.', 'success');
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
                await axios.put(`/api/admin_clientes/regiones-comunas/${registro.id}`, { ...registro, estado: false });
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
                await axios.put(`/api/admin_clientes/regiones-comunas/${registro.id}`, { ...registro, estado: true });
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
            accessorKey: 'zona',
            header: 'Zona',
            cell: info => (
                <p className="text-sm text-gray-700">{info.getValue() || '-'}</p>
            ),
            size: 120,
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
                    {/* Botón Editar con validación de permiso */}
                    {hasPermission('ADMINISTRACION_COMUNAS_EDIT') && (
                        <button onClick={() => handleOpenModal('edit', row.original)} className="bg-yellow-500 hover:bg-yellow-600 text-white p-2 rounded-lg" title="Editar Registro">
                            <Edit size={16} />
                        </button>
                    )}
                    {/* Botón Deshabilitar (solo si está activo) */}
                    {Boolean(row.original.estado) === true && hasPermission('ADMINISTRACION_COMUNAS_EDIT') && (
                        <button onClick={() => handleDisable(row.original)} className="bg-red-600 hover:bg-red-700 text-white p-2 rounded-lg" title="Deshabilitar Registro">
                            <CircleSlash2 size={16} />
                        </button>
                    )}
                    {/* Botón Habilitar (solo si está inactivo) */}
                    {Boolean(row.original.estado) === false && hasPermission('ADMINISTRACION_COMUNAS_EDIT') && (
                        <button onClick={() => handleEnable(row.original)} className="bg-green-600 hover:bg-green-700 text-white p-2 rounded-lg" title="Habilitar Registro">
                            <CheckCircle2 size={16} />
                        </button>
                    )}
                </div>
            ),
            size: 100,
            enableSorting: false,
            enableColumnFilter: false,
        },
    ], [handleOpenModal, handleDisable, handleEnable, hasPermission]);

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
        initialState: {
            columnVisibility: {
                // Puedes ocultar columnas aquí si es necesario
            }
        },
    });

    if (loading) return <AdministracionSkeleton />;

    return (
        <AuthGuard>
            {/* <div className="container mx-auto p-6 bg-gray-50 rounded-xl shadow-lg my-8 flex flex-col" style={{ height: 'calc(105vh - 10rem)' }}> */}
               {/* <div className="container mx-auto p-6 bg-gray-50 rounded-xl shadow-lg my-8 flex flex-col" style={{ height: 'calc(105vh - 10rem)' }}> */}
                <div className="flex flex-col md:flex-row justify-between items-center mb-6 gap-4" >
                    <h1 className="text-4xl font-extrabold text-gray-900 self-start md:self-center ">Gestión de Regiones y Comunas</h1>
                    {/* Removed the status filter buttons as the status filter is now handled by the table column filter */}
                    <div className="flex space-x-3 self-end md:self-center">
                        <input
                            type="text"
                            placeholder="Buscar en todos los campos..."
                            value={globalFilter ?? ''}
                            onChange={(e) => setGlobalFilter(e.target.value)}
                            className="w-full md:w-72 px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 text-gray-900"
                        />
                        {/* Botón Añadir Registro con validación de permiso */}
                        {hasPermission('ADMINISTRACION_COMUNAS_CREATE') && (
                            <button onClick={() => handleOpenModal('create')} className="bg-blue-700 hover:bg-blue-800 text-white font-bold py-2 px-5 rounded-lg shadow-md transition duration-300">
                                Añadir Registro
                            </button>
                        )}
                    </div>
                </div>

                <div className="flex-grow overflow-x-auto bg-white rounded-xl shadow-md mt-2" style={{ height: 'calc(90vh - 10rem)' }}>
                    <table className="min-w-full divide-y divide-gray-200 table-fixed" style={{ width: table.getTotalSize() }}>
                        <thead className="bg-gray-100">
                            {table.getHeaderGroups().map(headerGroup => (
                                <tr key={headerGroup.id}>
                                    {headerGroup.headers.map(header => (
                                        <th key={header.id} colSpan={header.colSpan} className="px-5  text-center text-xs font-bold text-gray-900 uppercase" style={{ width: header.getSize() }}>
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
                        <div className="bg-white p-8 rounded-xl shadow-2xl max-w-6xl w-full max-h-[90vh] overflow-y-auto">
                            <h2 className="text-3xl font-bold mb-6 text-gray-900">{formMode === 'create' ? 'Añadir Registro' : 'Editar Registro'}</h2>
                            
                            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                                {/* Mapa - Columna Izquierda */}
                                <div className="space-y-4">
                                    <div>
                                        <h3 className="text-lg font-semibold text-gray-900 mb-2">Seleccionar Coordenadas</h3>
                                        <p className="text-sm text-gray-600 mb-4">Haz clic en el mapa para seleccionar las coordenadas de la comuna</p>
                                        <div className="h-96 border border-gray-300 rounded-lg overflow-hidden">
                                             <MapSelectorEmbedded
                                                 onLocationSelect={handleMapLocationSelect}
                                                 initialAddress={formData.latitud && formData.longitud ? `${formData.latitud}, ${formData.longitud}` : `${formData.comuna}, ${formData.region}`}
                                                 region={formData.region}
                                                 comuna={formData.comuna}
                                                 initialLatitude={formData.latitud}
                                                 initialLongitude={formData.longitud}
                                             />
                                         </div>
                                        {mapMarker && (
                                            <div className="mt-2 p-3 bg-green-50 border border-green-200 rounded-md">
                                                <p className="text-sm text-green-800">
                                                    <strong>Coordenadas seleccionadas:</strong><br/>
                                                    Latitud: {mapMarker.latitude.toFixed(8)}<br/>
                                                    Longitud: {mapMarker.longitude.toFixed(8)}
                                                </p>
                                            </div>
                                        )}
                                    </div>
                                </div>
                                
                                {/* Formulario - Columna Derecha */}
                                <div className="space-y-4">
                                    <form onSubmit={handleSubmit} className="space-y-4">
                                        <div>
                                            <label htmlFor="region" className="block text-sm font-medium text-gray-900">Región</label>
                                            <input type="text" name="region" value={formData.region} onChange={handleChange} required className="text-gray-900 mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500"/>
                                        </div>
                                        <div>
                                            <label htmlFor="comuna" className="block text-sm font-medium text-gray-900">Comuna</label>
                                            <input type="text" name="comuna" value={formData.comuna} onChange={handleChange} required className="text-gray-900 mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500"/>
                                        </div>
                                        <div>
                                            <label htmlFor="zona" className="block text-sm font-medium text-gray-900">Zona</label>
                                            <select name="zona" value={formData.zona} onChange={handleChange} className="text-gray-900 mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500">
                                                {ZONA_OPTIONS.map(option => (
                                                    <option key={option.value} value={option.value}>{option.label}</option>
                                                ))}
                                            </select>
                                        </div>
                                        <div>
                                            <label htmlFor="tipo_validacion" className="block text-sm font-medium text-gray-900">Tipo de Validación</label>
                                            <select name="tipo_validacion" value={formData.tipo_validacion} onChange={handleChange} className="text-gray-900 mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500">
                                                {TIPO_VALIDACION_OPTIONS.map(option => (
                                                    <option key={option.value} value={option.value}>{option.label}</option>
                                                ))}
                                            </select>
                                        </div>
                                        <div className="grid grid-cols-2 gap-4">
                                            <div>
                                                <label htmlFor="latitud" className="block text-sm font-medium text-gray-900">Latitud</label>
                                                <input type="number" step="0.00000001" name="latitud" value={formData.latitud} onChange={handleChange} placeholder="-33.4489" className="text-gray-900 mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500"/>
                                            </div>
                                            <div>
                                                <label htmlFor="longitud" className="block text-sm font-medium text-gray-900">Longitud</label>
                                                <input type="number" step="0.00000001" name="longitud" value={formData.longitud} onChange={handleChange} placeholder="-70.6693" className="text-gray-900 mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500"/>
                                            </div>
                                        </div>
                                        <div>
                                            <label htmlFor="radio" className="block text-sm font-medium text-gray-900">Radio de Cobertura (metros)</label>
                                            <input type="number" min="100" max="50000" name="radio" value={formData.radio} onChange={handleChange} placeholder="5000" className="text-gray-900 mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500"/>
                                        </div>
                                        <div className="flex items-center">
                                            <input type="checkbox" name="estado" checked={formData.estado} onChange={handleChange} id="estado" className="h-4 w-4 text-indigo-600 border-gray-300 rounded focus:ring-indigo-500" />
                                            <label htmlFor="estado" className="ml-2 block text-sm font-medium text-gray-900">Activo</label>
                                        </div>
                                        <div className="flex justify-end space-x-3 pt-4">
                                            <button type="button" onClick={handleCloseModal} className="bg-gray-200 text-gray-800 px-4 py-2 rounded-md hover:bg-gray-300">Cancelar</button>
                                            <button type="submit" className="bg-indigo-600 text-white px-4 py-2 rounded-md hover:bg-indigo-700">Guardar</button>
                                        </div>
                                    </form>
                                </div>
                            </div>
                        </div>
                    </div>
                )}
            {/* </div> */}
        </AuthGuard>
    );
}