// src/app/(app)/clientes/comercios/page.js
'use client';

import React, { useState, useEffect, useMemo,  useRef } from 'react';
import axios from 'axios';
import Swal from 'sweetalert2';
import AuthGuard from '../../../components/AuthGuard';
import { Edit, Ban, CheckCircle, X, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, Plus } from 'lucide-react';
import AdministracionSkeleton from '../../../components/skeletons/AdministracionSkeleton';
import { formatRut, validateRut } from '../../../../../lib/rutUtils';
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

// Importar el componente de mapa
import MapLocationSelector from '../../../../components/MapLocationSelector';

const initialFormData = {
    id: null, nombre_comercio: '', codigo_comercio: '', rut: '', contacto: '', 
    region: '', comuna: '', direccion: '', razon_social: '', giro: '', rubro: '', 
    email: '', telefono_alt: '', sitio_web: '', fecha_inicio: '', notas: '', 
    estado: true, ejecutivo_digi: '', banco: '', tipo_cuenta: '', numero_cuenta: '', 
    nombre_contacto: '', cargo_contacto: '', latitud: null, longitud: null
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

    // Effect to update internal input state when column filter changes externally
    useEffect(() => {
        if (!isInputFocusedRef.current) { // Only update if input is not currently focused by user
            setInputValue(columnFilterValue ?? '');
        }
    }, [columnFilterValue]);

    // Effect to apply filter after debounce
    const debouncedInputValue = useDebounce(inputValue, 500);

    useEffect(() => {
        // Only update the column filter if the debounced value is different
        // from the current column filter value to prevent unnecessary re-renders
        // and potential infinite loops if a column filter is set externally.
        if ((columnFilterValue ?? '') !== (debouncedInputValue ?? '')) {
            column.setFilterValue(debouncedInputValue);
        }
        // No need for focus management here as it complicates things.
        // The input maintains focus naturally if the user is typing.
    }, [debouncedInputValue, column, columnFilterValue]);


    //const columnHeader = typeof column.columnDef.header === 'string' ? column.columnDef.header : column.id;

    return (
        <div className="relative w-full">
            <input
                ref={inputRef}
                type="text"
                value={inputValue} // Controlled component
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
                        setInputValue(''); // Clear internal state immediately
                        column.setFilterValue(''); // Clear column filter immediately
                        // Focus on the input after clearing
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


export default function ComerciosPage() {
    const { hasPermission } = useAuth();
    const [comercios, setComercios] = useState([]);
    const [regionesComunas, setRegionesComunas] = useState([]);
    const [loading, setLoading] = useState(true);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [formData, setFormData] = useState(initialFormData);
    const [formMode, setFormMode] = useState('create');
    const [isLocationModalOpen, setIsLocationModalOpen] = useState(false);

    // TanStack Table states
    const [columnFilters, setColumnFilters] = useState([]);
    const [sorting, setSorting] = useState([]);
    const [globalFilter, setGlobalFilter] = useState('');
    const [pagination, setPagination] = useState({
        pageIndex: 0,
        pageSize: 10,
    });

    useEffect(() => {
        fetchInitialData();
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

    const fetchInitialData = async () => {
        setLoading(true);
        try {
            const [comerciosRes, regionesRes] = await Promise.all([
                axios.get('/api/clientes/comercios'),
                axios.get('/api/admin_clientes/regiones-comunas')
            ]);
            setComercios(comerciosRes.data);
            setRegionesComunas(regionesRes.data);
        } catch (error) {
            console.error('Error -->', error);
            Swal.fire('Error', 'No se pudieron cargar los datos iniciales.', 'error');
        } finally {
            setLoading(false);
        }
    };

    const uniqueRegions = useMemo(() => {
        if (!Array.isArray(regionesComunas)) return [];
        return Array.from(new Set(regionesComunas.map(rc => rc.region))).sort();
    }, [regionesComunas]);

    const availableComunas = useMemo(() => {
        if (!formData.region || !Array.isArray(regionesComunas)) return [];
        return regionesComunas.filter(rc => rc.region === formData.region).map(rc => rc.comuna).sort();
    }, [formData.region, regionesComunas]);

    const handleOpenModal = (mode, comercio = null) => {
        setFormMode(mode);
        setFormData(mode === 'edit' && comercio ? comercio : initialFormData);
        setIsModalOpen(true);
    };

    const handleCloseModal = () => setIsModalOpen(false);

    const handleOpenLocationModal = () => {
        console.log('handleOpenLocationModal called');
        console.log('formData.region:', formData.region);
        console.log('formData.comuna:', formData.comuna);
        console.log('formData.direccion:', formData.direccion);
        console.log('isLocationModalOpen before:', isLocationModalOpen);
        
        if (!formData.region || !formData.comuna || !formData.direccion) {
            console.log('Missing region, comuna or direccion, showing warning');
            Swal.fire('Atención', 'Debe seleccionar región, comuna y escribir una dirección antes de elegir la ubicación en el mapa.', 'warning');
            return;
        }
        
        console.log('Setting isLocationModalOpen to true');
        setIsLocationModalOpen(true);
        console.log('isLocationModalOpen after setState:', isLocationModalOpen);
    };

    const handleCloseLocationModal = () => setIsLocationModalOpen(false);

    const handleLocationSelect = (lat, lng) => {
        setFormData(prev => ({ ...prev, latitud: lat, longitud: lng }));
        setIsLocationModalOpen(false);
        Swal.fire('Éxito', 'Ubicación seleccionada correctamente.', 'success');
    };

    const handleChange = (e) => {
        const { name, value, type, checked } = e.target;
        let finalValue = type === 'checkbox' ? checked : value;

        if (name === 'rut') {
            finalValue = formatRut(value);
        } else if (name === 'nombre_comercio' || name === 'direccion' || name === 'contacto') {
            finalValue = value.toUpperCase();
        }

        const newFormData = { ...formData, [name]: finalValue };

        if(name === "region") {
            newFormData.comuna = '';
        }
        setFormData(newFormData);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!validateRut(formData.rut)) {
            return Swal.fire('Error', 'El RUT ingresado no es válido.', 'error');
        }
        try {
            if (formMode === 'create') {
                await axios.post('/api/clientes/comercios', formData);
                Swal.fire('¡Éxito!', 'Comercio creado.', 'success');
            } else {
                await axios.put(`/api/clientes/comercios/${formData.id}`, formData);
                Swal.fire('¡Éxito!', 'Comercio actualizado.', 'success');
            }
            fetchInitialData();
            handleCloseModal();
        } catch (error) {
            console.error('Error -->', error);
            Swal.fire('Error', error.response?.data?.message || 'Error al guardar el comercio.', 'error');
        }
    };

    const handleToggleEstado = async (comercio) => {
        const nuevoEstado = !comercio.estado;
        const accion = nuevoEstado ? 'habilitar' : 'deshabilitar';
        const result = await Swal.fire({
            title: `¿Estás seguro de ${accion} este comercio?`,
            text: `Esta acción cambiará el estado del comercio a "${nuevoEstado ? 'Activo' : 'Inactivo'}".`,
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: nuevoEstado ? '#22c55e' : '#dc2626',
            cancelButtonColor: '#6b7280',
            confirmButtonText: `Sí, ${accion}`,
            cancelButtonText: 'Cancelar'
        });

        if (result.isConfirmed) {
            try {
                // Se realiza la actualización del estado a través del mismo endpoint PUT
                await axios.put(`/api/clientes/comercios/${comercio.id}`, { ...comercio, estado: nuevoEstado });
                Swal.fire('Éxito', `El comercio ha sido ${accion === 'habilitar' ? 'habilitado' : 'deshabilitado'} correctamente.`, 'success');
                fetchInitialData();
            } catch (error) {
                console.error('Error -->', error);
                Swal.fire('Error', error.response?.data?.message || 'No se pudo cambiar el estado del comercio.', 'error');
            }
        }
    };

    // Definición de columnas para TanStack Table
    const columns = useMemo(() => [
        {
            accessorKey: 'nombre_comercio',
            header: 'Nombre Comercio',
            cell: info => (
                <p className="font-medium text-gray-900 truncate" title={info.getValue()}>{info.getValue()}</p>
            ),
            size: 200,
            enableSorting: true,
            enableColumnFilter: true,
            filterFn: 'includesString',
        },
        {
            accessorKey: 'codigo_comercio',
            header: 'Código',
            cell: info => (
                <p className="text-sm text-gray-700">{info.getValue() || '-'}</p>
            ),
            size: 100,
            enableSorting: true,
            enableColumnFilter: true,
            filterFn: 'includesString',
        },
        {
            accessorKey: 'rut',
            header: 'RUT',
            cell: info => (
                <p className="text-sm text-gray-900">{info.getValue()}</p>
            ),
            size: 120,
            enableSorting: true,
            enableColumnFilter: true,
            filterFn: 'includesString',
        },
        {
            accessorKey: 'razon_social',
            header: 'Razón Social',
            cell: info => (
                <p className="text-sm text-gray-700 truncate" title={info.getValue()}>{info.getValue() || '-'}</p>
            ),
            size: 180,
            enableSorting: true,
            enableColumnFilter: true,
            filterFn: 'includesString',
        },
        {
            accessorKey: 'giro',
            header: 'Giro',
            cell: info => (
                <p className="text-sm text-gray-700 truncate" title={info.getValue()}>{info.getValue() || '-'}</p>
            ),
            size: 150,
            enableSorting: true,
            enableColumnFilter: true,
            filterFn: 'includesString',
        },
        {
            accessorKey: 'email',
            header: 'Email',
            cell: info => (
                <p className="text-sm text-gray-700 truncate" title={info.getValue()}>{info.getValue() || '-'}</p>
            ),
            size: 180,
            enableSorting: true,
            enableColumnFilter: true,
            filterFn: 'includesString',
        },
        {
            accessorKey: 'contacto',
            header: 'Teléfono',
            cell: info => (
                <p className="text-sm text-gray-700">{info.getValue()}</p>
            ),
            size: 120,
            enableSorting: true,
            enableColumnFilter: true,
            filterFn: 'includesString',
        },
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
                <p className="text-sm text-gray-700">{info.getValue()}</p>
            ),
            size: 120,
            enableSorting: true,
            enableColumnFilter: true,
            filterFn: 'includesString',
        },
        {
            accessorKey: 'ejecutivo_digi',
            header: 'Ejecutivo',
            cell: info => (
                <p className="text-sm text-gray-700">{info.getValue() || '-'}</p>
            ),
            size: 120,
            enableSorting: true,
            enableColumnFilter: true,
            filterFn: 'includesString',
        },
        {
            accessorKey: 'documentos_count',
            header: 'Docs',
            cell: info => (
                <div className="flex justify-center">
                    <span className="px-2 py-1 text-xs bg-blue-100 text-blue-800 rounded-full">
                        {info.getValue() || 0}
                    </span>
                </div>
            ),
            size: 60,
            enableSorting: true,
            enableColumnFilter: false,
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
                    {hasPermission('CLIENTES_COMERCIOS_EDIT') && (
                        <>
                            <button onClick={() => handleOpenModal('edit', row.original)} className="bg-yellow-500 hover:bg-yellow-600 text-white p-2 rounded-lg" title="Editar Comercio">
                                <Edit size={16} />
                            </button>
                            {row.original.estado ? (
                                <button onClick={() => handleToggleEstado(row.original)} className="bg-red-600 hover:bg-red-700 text-white p-2 rounded-lg" title="Deshabilitar Comercio">
                                    <Ban size={16} />
                                </button>
                            ) : (
                                <button onClick={() => handleToggleEstado(row.original)} className="bg-green-600 hover:bg-green-700 text-white p-2 rounded-lg" title="Habilitar Comercio">
                                    <CheckCircle size={16} />
                                </button>
                            )}
                        </>
                    )}
                </div>
            ),
            size: 100,
            enableSorting: false,
            enableColumnFilter: false,
        },
    ], [handleOpenModal, handleToggleEstado, hasPermission]);

    const table = useReactTable({
        data: comercios,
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
            {/* <div className="container mx-auto p-6 bg-gray-50 rounded-xl shadow-lg my-8 flex flex-col" style={{ height: 'calc(101vh - 10rem)' }}> */}
                <div className="flex flex-col md:flex-row justify-between items-center mb-6 gap-4">
                    <h1 className="text-4xl font-extrabold text-gray-900 self-start md:self-center">Comercios</h1>
                    <div className="flex space-x-3 self-end md:self-center">
                        <input
                            type="text"
                            placeholder="Buscar en todos los campos..."
                            value={globalFilter ?? ''}
                            onChange={(e) => setGlobalFilter(e.target.value)}
                            className="w-full md:w-72 px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 text-gray-900"
                        />
                        {hasPermission('CLIENTES_COMERCIOS_CREATE') && (
                            <button onClick={() => handleOpenModal('create')} className="bg-blue-700 hover:bg-blue-800 text-white font-bold py-2 px-5 rounded-lg shadow-md transition duration-300">
                                Añadir Comercio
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
                                        <th key={header.id} colSpan={header.colSpan} className="px-5  text-center text-s font-bold text-gray-900 uppercase" style={{ width: header.getSize() }}>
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
                                        No se encontraron comercios.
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
                    <div className="fixed inset-0 bg-black/75 flex justify-center items-center z-50 p-4">
                        <div className="bg-white p-8 rounded-xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto relative">
                            <button onClick={handleCloseModal} className="absolute top-4 right-4 text-gray-400 hover:text-gray-600"><X size={24} /></button>
                            <h2 className="text-3xl font-bold mb-6 text-gray-900 text-center">{formMode === 'create' ? 'Añadir Comercio' : 'Editar Comercio'}</h2>
                            <form onSubmit={handleSubmit} className="space-y-4">
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div>
                                        <label htmlFor="nombre_comercio" className="block text-sm font-medium text-gray-900">Nombre del Comercio</label>
                                        <input type="text" id="nombre_comercio" name="nombre_comercio" value={formData.nombre_comercio} onChange={handleChange} required className="text-gray-900 mt-1 block w-full px-3 py-2 border rounded-md"/>
                                    </div>
                                    <div>
                                        <label htmlFor="rut" className="block text-sm font-medium text-gray-900">RUT</label>
                                        <input type="text" id="rut" name="rut" value={formData.rut} onChange={handleChange} required className="text-gray-900 mt-1 block w-full px-3 py-2 border rounded-md"/>
                                    </div>
                                    <div>
                                        <label htmlFor="contacto" className="block text-sm font-medium text-gray-900">Contacto</label>
                                        <input type="text" id="contacto" name="contacto" value={formData.contacto} onChange={handleChange} className="text-gray-900 mt-1 block w-full px-3 py-2 border rounded-md"/>
                                    </div>
                                    <div>
                                        <label htmlFor="region" className="block text-sm font-medium text-gray-900">Región</label>
                                        <select id="region" name="region" value={formData.region} onChange={handleChange} className="text-gray-900 mt-1 block w-full px-3 py-2 border rounded-md">
                                            <option value="">Seleccionar Región...</option>
                                            {uniqueRegions.map(region => <option key={region} value={region}>{region}</option>)}
                                        </select>
                                    </div>
                                    <div>
                                        <label htmlFor="comuna" className="block text-sm font-medium text-gray-900">Comuna</label>
                                        <select id="comuna" name="comuna" value={formData.comuna} onChange={handleChange} disabled={!formData.region} className="text-gray-900 mt-1 block w-full px-3 py-2 border rounded-md disabled:bg-gray-200">
                                            <option value="">Seleccionar Comuna...</option>
                                            {availableComunas.map(comuna => <option key={comuna} value={comuna}>{comuna}</option>)}
                                        </select>
                                    </div>
                                    <div>
                                        <label htmlFor="direccion" className="block text-sm font-medium text-gray-900">Dirección</label>
                                        <input type="text" id="direccion" name="direccion" value={formData.direccion} onChange={handleChange} className="text-gray-900 mt-1 block w-full px-3 py-2 border rounded-md"/>
                                    </div>
                                </div>
                                
                                {/* Sección de Ubicación */}
                                {formData.region && formData.comuna && (
                                    <div className="border-t pt-4">
                                        <h3 className="text-lg font-medium text-gray-900 mb-3">Ubicación en Mapa</h3>
                                        <div className="flex items-center space-x-4">
                                            <button
                                                type="button"
                                                onClick={handleOpenLocationModal}
                                                disabled={!formData.region || !formData.comuna || !formData.direccion}
                                                className={`px-4 py-2 rounded-md flex items-center space-x-2 transition-colors ${
                                                    formData.region && formData.comuna && formData.direccion
                                                        ? 'bg-green-600 hover:bg-green-700 text-white cursor-pointer'
                                                        : 'bg-gray-300 text-gray-500 cursor-not-allowed'
                                                }`}
                                            >
                                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                                                </svg>
                                                <span>Seleccionar Ubicación en Mapa</span>
                                            </button>
                                            {formData.latitud && formData.longitud && (
                                <div className="text-sm text-gray-600">
                                    <span className="font-medium">Coordenadas:</span> {typeof formData.latitud === 'number' ? formData.latitud.toFixed(6) : formData.latitud}, {typeof formData.longitud === 'number' ? formData.longitud.toFixed(6) : formData.longitud}
                                </div>
                            )}
                                        </div>
                                    </div>
                                )}
                                
                                <div className="grid grid-cols-1">
                                </div>
                                <div className="flex items-center">
                                    <input type="checkbox" name="estado" checked={formData.estado} onChange={handleChange} id="estado" className="h-4 w-4 text-indigo-600 rounded" />
                                    <label htmlFor="estado" className="ml-2 block text-sm font-medium text-gray-900">Activo</label>
                                </div>
                                <div className="flex justify-end space-x-3 pt-4">
                                    <button type="button" onClick={handleCloseModal} className="bg-gray-200 text-gray-800 px-4 py-2 rounded-md hover:bg-gray-300">Cancelar</button>
                                    <button type="submit" className="bg-indigo-600 text-white px-4 py-2 rounded-md hover:bg-indigo-700">Guardar</button>
                                </div>
                            </form>
                        </div>
                    </div>
                )}

                {/* Modal de Selección de Ubicación */}
                <MapLocationSelector 
                    isOpen={isLocationModalOpen}
                    onClose={handleCloseLocationModal}
                    region={formData.region}
                    comuna={formData.comuna}
                    direccion={formData.direccion}
                    onLocationSelect={handleLocationSelect}
                    initialLat={formData.latitud}
                    initialLng={formData.longitud}
                />
            {/* </div> */}
        </AuthGuard>
    );
}

// Los componentes de mapa ahora están en el archivo separado MapLocationSelector.js
