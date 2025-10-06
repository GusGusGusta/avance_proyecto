'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import axios from 'axios';
import Swal from 'sweetalert2';
import AuthGuard from '../../../components/AuthGuard';
import { Edit, X, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, User, Eye, Ban, CheckCircle } from 'lucide-react';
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

const initialFormData = {
    id: null,
    rut: '',
    nombre: '',
    email: '',
    contacto: '',
    region: '',
    comuna: '',
    cargo: 'conserje',
    estado: true,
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

export default function TrabajadoresPage() {
    const { hasPermission } = useAuth();
    const [trabajadores, setTrabajadores] = useState([]);
    const [regionesComunas, setRegionesComunas] = useState([]);
    const [loading, setLoading] = useState(true);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [isViewModalOpen, setIsViewModalOpen] = useState(false);
    const [selectedTrabajador, setSelectedTrabajador] = useState(null);
    const [formData, setFormData] = useState(initialFormData);
    const [formMode, setFormMode] = useState('create');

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
        if (isModalOpen || isViewModalOpen) {
            document.body.style.overflow = 'hidden';
        } else {
            document.body.style.overflow = 'unset';
        }
        return () => {
            document.body.style.overflow = 'unset';
        };
    }, [isModalOpen, isViewModalOpen]);

    const fetchInitialData = async () => {
        setLoading(true);
        try {
            const [trabajadoresRes, regionesRes] = await Promise.all([
                axios.get('/api/edificios/trabajadores'),
                axios.get('/api/admin_clientes/regiones-comunas')
            ]);
            setTrabajadores(trabajadoresRes.data);
            
            // Agrupar datos por región
            const groupedData = regionesRes.data.reduce((acc, item) => {
                const existingRegion = acc.find(r => r.region === item.region);
                if (existingRegion) {
                    existingRegion.comunas.push(item.comuna);
                } else {
                    acc.push({ region: item.region, comunas: [item.comuna] });
                }
                return acc;
            }, []);
            setRegionesComunas(groupedData);
        } catch (error) {
            console.error('Error -->', error);
            Swal.fire('Error', 'No se pudieron cargar los datos iniciales.', 'error');
        } finally {
            setLoading(false);
        }
    };

    const uniqueRegions = useMemo(() => {
        if (!Array.isArray(regionesComunas)) return [];
        return regionesComunas.map(rc => rc.region).sort();
    }, [regionesComunas]);

    const availableComunas = useMemo(() => {
        if (!formData.region || !Array.isArray(regionesComunas)) return [];
        const regionData = regionesComunas.find(rc => rc.region === formData.region);
        return regionData ? regionData.comunas.sort() : [];
    }, [formData.region, regionesComunas]);

    const handleOpenModal = (mode, trabajador = null) => {
        setFormMode(mode);
        setFormData(mode === 'edit' && trabajador ? {
            ...trabajador,
            rut: formatRut(trabajador.rut)
        } : initialFormData);
        setIsModalOpen(true);
    };

    const handleCloseModal = () => setIsModalOpen(false);

    const handleOpenViewModal = (trabajador) => {
        setSelectedTrabajador(trabajador);
        setIsViewModalOpen(true);
    };

    const handleCloseViewModal = () => {
        setIsViewModalOpen(false);
        setSelectedTrabajador(null);
    };

    const handleChange = (e) => {
        const { name, value, type, checked } = e.target;
        let finalValue = type === 'checkbox' ? checked : value;

        if (name === 'rut') {
            finalValue = formatRut(value);
        } else if (name === 'nombre' || name === 'region' || name === 'comuna') {
            finalValue = value.toUpperCase();
        }

        setFormData({ ...formData, [name]: finalValue });
    };

    const handleRegionChange = (e) => {
        const selectedRegion = e.target.value.toUpperCase();
        setFormData({
            ...formData,
            region: selectedRegion,
            comuna: '' // Reset comuna when region changes
        });
    };

    const handleComunaChange = (e) => {
        const selectedComuna = e.target.value.toUpperCase();
        setFormData({
            ...formData,
            comuna: selectedComuna
        });
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!validateRut(formData.rut)) {
            return Swal.fire('Error', 'El RUT ingresado no es válido.', 'error');
        }
        try {
            const cleanRut = formData.rut.replace(/[.-]/g, '');
            const payload = {
                ...formData,
                rut: cleanRut
            };

            if (formMode === 'create') {
                await axios.post('/api/edificios/trabajadores', payload);
                Swal.fire('¡Éxito!', 'Trabajador creado.', 'success');
            } else {
                await axios.put(`/api/edificios/trabajadores/${formData.id}`, payload);
                Swal.fire('¡Éxito!', 'Trabajador actualizado.', 'success');
            }
            fetchInitialData();
            handleCloseModal();
        } catch (error) {
            console.error('Error -->', error);
            Swal.fire('Error', error.response?.data?.message || 'Error al guardar el trabajador.', 'error');
        }
    };

    const handleToggleEstado = async (trabajador) => {
        const nuevoEstado = !trabajador.estado;
        const accion = nuevoEstado ? 'habilitar' : 'deshabilitar';
        const result = await Swal.fire({
            title: `¿Estás seguro de ${accion} este trabajador?`,
            text: `Esta acción cambiará el estado del trabajador a "${nuevoEstado ? 'Activo' : 'Inactivo'}".`,
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: nuevoEstado ? '#22c55e' : '#dc2626',
            cancelButtonColor: '#6b7280',
            confirmButtonText: `Sí, ${accion}`,
            cancelButtonText: 'Cancelar'
        });

        if (result.isConfirmed) {
            try {
                await axios.put(`/api/edificios/trabajadores/${trabajador.id}`, { ...trabajador, estado: nuevoEstado });
                Swal.fire('Éxito', `El trabajador ha sido ${accion === 'habilitar' ? 'habilitado' : 'deshabilitado'} correctamente.`, 'success');
                fetchInitialData();
            } catch (error) {
                console.error('Error -->', error);
                Swal.fire('Error', error.response?.data?.message || 'No se pudo cambiar el estado del trabajador.', 'error');
            }
        }
    };

    // Definición de columnas para TanStack Table
    const columns = useMemo(() => [
        {
            accessorKey: 'rut',
            header: 'RUT',
            cell: info => (
                <p className="font-medium text-gray-900">{formatRut(info.getValue())}</p>
            ),
            size: 120,
            enableSorting: true,
            enableColumnFilter: true,
            filterFn: 'includesString',
        },
        {
            accessorKey: 'nombre',
            header: 'Nombre',
            cell: info => (
                <p className="text-sm text-gray-900 truncate" title={info.getValue()}>{info.getValue()}</p>
            ),
            size: 200,
            enableSorting: true,
            enableColumnFilter: true,
            filterFn: 'includesString',
        },
        {
            accessorKey: 'email',
            header: 'Email',
            cell: info => (
                <p className="text-sm text-gray-700">{info.getValue()}</p>
            ),
            size: 180,
            enableSorting: true,
            enableColumnFilter: true,
            filterFn: 'includesString',
        },
        {
            accessorKey: 'contacto',
            header: 'Contacto',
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
            accessorKey: 'cargo',
            header: 'Cargo',
            cell: info => (
                <p className="text-sm text-gray-700">{info.getValue()}</p>
            ),
            size: 120,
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
                    <button onClick={() => handleOpenViewModal(row.original)} className="bg-blue-600 hover:bg-blue-700 text-white p-2 rounded-lg" title="Ver Trabajador">
                        <Eye size={16} />
                    </button>
                    {hasPermission('EDIFICIOS_TRABAJADORES_EDIT') && (
                        <>
                            <button onClick={() => handleOpenModal('edit', row.original)} className="bg-yellow-500 hover:bg-yellow-600 text-white p-2 rounded-lg" title="Editar Trabajador">
                                <Edit size={16} />
                            </button>
                            {row.original.estado ? (
                                <button onClick={() => handleToggleEstado(row.original)} className="bg-red-600 hover:bg-red-700 text-white p-2 rounded-lg" title="Deshabilitar Trabajador">
                                    <Ban size={16} />
                                </button>
                            ) : (
                                <button onClick={() => handleToggleEstado(row.original)} className="bg-green-600 hover:bg-green-700 text-white p-2 rounded-lg" title="Habilitar Trabajador">
                                    <CheckCircle size={16} />
                                </button>
                            )}
                        </>
                    )}
                </div>
            ),
            size: 150,
            enableSorting: false,
            enableColumnFilter: false,
        },
    ], [handleOpenModal, handleOpenViewModal, handleToggleEstado, hasPermission]);

    const table = useReactTable({
        data: trabajadores,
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
            <div className="flex flex-col md:flex-row justify-between items-center mb-6 gap-4">
                <h1 className="text-4xl font-extrabold text-gray-900 self-start md:self-center">Trabajadores</h1>
                <div className="flex space-x-3 self-end md:self-center">
                    <input
                        type="text"
                        placeholder="Buscar en todos los campos..."
                        value={table.getState().globalFilter ?? ''}
                        onChange={(e) => table.setGlobalFilter(e.target.value)}
                        className="w-full md:w-72 px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 text-gray-900"
                    />
                    {hasPermission('EDIFICIOS_TRABAJADORES_CREATE') && (
                        <button onClick={() => handleOpenModal('create')} className="bg-blue-700 hover:bg-blue-800 text-white font-bold py-2 px-5 rounded-lg shadow-md transition duration-300">
                            Añadir Trabajador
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
                                    No se encontraron trabajadores.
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
                        <button onClick={() => table.setPageIndex(0)} disabled={!table.getCanPreviousPage()} className="p-2 rounded-md bg-gray-800 text-white hover:bg-gray-700 disabled:bg-gray-500 disabled:cursor-not-allowed">
                            <ChevronsLeft size={16} />
                        </button>
                        <button onClick={() => table.previousPage()} disabled={!table.getCanPreviousPage()} className="p-2 rounded-md bg-gray-800 text-white hover:bg-gray-700 disabled:bg-gray-500 disabled:cursor-not-allowed">
                            <ChevronLeft size={16} />
                        </button>
                        <span className="px-3 py-1 text-sm text-gray-700 self-center">
                            Página {table.getState().pagination.pageIndex + 1} de {table.getPageCount() > 0 ? table.getPageCount() : 1}
                        </span>
                        <button onClick={() => table.nextPage()} disabled={!table.getCanNextPage()} className="p-2 rounded-md bg-gray-800 text-white hover:bg-gray-700 disabled:bg-gray-500 disabled:cursor-not-allowed">
                            <ChevronRight size={16} />
                        </button>
                        <button onClick={() => table.setPageIndex(table.getPageCount() - 1)} disabled={!table.getCanNextPage()} className="p-2 rounded-md bg-gray-800 text-white hover:bg-gray-700 disabled:bg-gray-500 disabled:cursor-not-allowed">
                            <ChevronsRight size={16} />
                        </button>
                    </div>
                </div>

            {/* Modal para crear/editar trabajador */}
            {isModalOpen && (
                <div 
                    className="fixed inset-0 flex items-center justify-center z-50 backdrop-blur-sm" 
                    style={{ backgroundColor: 'rgba(0, 0, 0, 0.3)' }} // Explicit semi-transparent background
                    onClick={handleCloseModal}
                >
                    <div className="bg-gray-50 p-8 rounded-2xl shadow-2xl max-w-3xl w-full max-h-[90vh] flex flex-col" onClick={(e) => e.stopPropagation()}>
                        <div className="flex justify-between items-center mb-2 border-b pb-2">
                            <h2 className="text-3xl font-bold text-gray-900">{formMode === 'create' ? 'Añadir Nuevo Trabajador' : 'Editar Trabajador'}</h2>
                            <button onClick={handleCloseModal} className="text-gray-400 hover:text-gray-600"><X size={28} /></button>
                        </div>
                        
                        {/* NEW SCROLLABLE CONTENT DIV */}
                        <div className="flex-1 overflow-y-auto pr-4 -mr-4"> {/* Apply scrolling here */}
                            <form onSubmit={handleSubmit}> {/* Form without overflow */}
                                <div className="p-6 border rounded-xl bg-white shadow-sm mb-6">
                                    <h3 className="text-lg font-semibold text-gray-900 flex items-center mb-4">
                                    <User size={20} className="mr-2 text-indigo-600"/>Datos del Trabajador
                                    </h3>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                                        <div>
                                            <label htmlFor="rut" className="block text-sm font-medium text-gray-900">RUT</label>
                                            <input type="text" id="rut" name="rut" value={formData.rut || ''} onChange={handleChange} className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm text-gray-900" required />
                                        </div>
                                        <div>
                                            <label htmlFor="nombre" className="block text-sm font-medium text-gray-900">Nombre</label>
                                            <input type="text" id="nombre" name="nombre" value={formData.nombre || ''} onChange={handleChange} className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm text-gray-900" required />
                                        </div>
                                        <div>
                                            <label htmlFor="email" className="block text-sm font-medium text-gray-900">Email</label>
                                            <input type="email" id="email" name="email" value={formData.email || ''} onChange={handleChange} className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm text-gray-900" />
                                        </div>
                                        <div>
                                            <label htmlFor="contacto" className="block text-sm font-medium text-gray-900">Contacto</label>
                                            <input type="text" id="contacto" name="contacto" value={formData.contacto || ''} onChange={handleChange} className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm text-gray-900" />
                                        </div>
                                        <div>
                                            <label htmlFor="region" className="block text-sm font-medium text-gray-900">Región</label>
                                            <select 
                                                id="region" 
                                                name="region" 
                                                value={formData.region || ''} 
                                                onChange={handleRegionChange} 
                                                className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm text-gray-900 bg-white focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 focus:outline-none" 
                                                style={{ zIndex: 10000, backgroundColor: '#ffffff', color: '#000000', border: '1px solid #d1d5db', position: 'relative', transform: 'translateZ(0)' }} 
                                                required
                                            >
                                                <option value="">Seleccionar región</option>
                                                {uniqueRegions.map(region => (
                                                    <option key={region} value={region}>{region}</option>
                                                ))}
                                            </select>
                                        </div>
                                        <div>
                                            <label htmlFor="comuna" className="block text-sm font-medium text-gray-900">Comuna</label>
                                            <select 
                                                id="comuna" 
                                                name="comuna" 
                                                value={formData.comuna || ''} 
                                                onChange={handleComunaChange} 
                                                className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm text-gray-900 bg-white focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 focus:outline-none" 
                                                style={{ zIndex: 10000, backgroundColor: '#ffffff', color: '#000000', border: '1px solid #d1d5db', position: 'relative', transform: 'translateZ(0)' }} 
                                                required
                                            >
                                                <option value="">Seleccionar comuna</option>
                                                {availableComunas.map(comuna => (
                                                    <option key={comuna} value={comuna}>{comuna}</option>
                                                ))}
                                            </select>
                                        </div>
                                        <div>
                                            <label htmlFor="cargo" className="block text-sm font-medium text-gray-900">Cargo</label>
                                            <select id="cargo" name="cargo" value={formData.cargo || 'conserje'} onChange={handleChange} className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm text-gray-900" required>
                                                <option value="conserje">Conserje</option>
                                                <option value="administrador">Administrador</option>
                                                <option value="supervisor">Supervisor</option>
                                                <option value="mantenimiento">Mantenimiento</option>
                                                <option value="seguridad">Seguridad</option>
                                            </select>
                                        </div>
                                    </div>
                                </div>
                            </form>
                        </div>
                        
                        {/* FORM BUTTONS - now outside the scrollable div */}
                        <div className="flex justify-between items-center mt-4 pt-4 border-t">
                            <label className="flex items-center">
                                <input type="checkbox" name="estado" checked={formData.estado} onChange={handleChange} id="estado" className="h-5 w-5 text-indigo-600 rounded focus:ring-indigo-500" />
                                <span className="ml-3 text-sm font-medium text-gray-900">Activo</span>
                            </label>
                            <div className="flex space-x-4">
                                <button type="button" onClick={handleCloseModal} className="bg-gray-200 text-gray-800 font-bold py-2 px-5 rounded-lg hover:bg-gray-300">Cancelar</button>
                                <button type="submit" onClick={handleSubmit} className="bg-indigo-600 text-white font-bold py-2 px-5 rounded-lg hover:bg-indigo-700">
                                    {formMode === 'create' ? 'Crear Trabajador' : 'Guardar Cambios'}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Modal para ver trabajador (similar changes for consistency) */}
            {isViewModalOpen && selectedTrabajador && (
                <div 
                    className="fixed inset-0 flex items-center justify-center z-50 backdrop-blur-sm" 
                    style={{ backgroundColor: 'rgba(0, 0, 0, 0.3)' }} // Explicit semi-transparent background
                    onClick={handleCloseViewModal}
                >
                    <div className="bg-gray-50 p-8 rounded-2xl shadow-2xl max-w-3xl w-full max-h-[90vh] flex flex-col" onClick={(e) => e.stopPropagation()}>
                        <div className="flex justify-between items-center mb-4 border-b pb-2">
                            <h2 className="text-3xl font-bold text-gray-900">Detalles del Trabajador</h2>
                            <button onClick={handleCloseViewModal} className="text-gray-400 hover:text-gray-600"><X size={28} /></button>
                        </div>
                        <div className="flex-1 overflow-y-auto pr-4 -mr-4 space-y-6">
                            <div className="p-6 border rounded-xl bg-white shadow-sm">
                                <h3 className="text-lg font-semibold text-gray-900 flex items-center mb-4">
                                    <User size={20} className="mr-2 text-indigo-600"/>Información Personal
                                </h3>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-sm font-medium text-gray-500">RUT</label>
                                        <p className="mt-1 text-sm text-gray-900">{formatRut(selectedTrabajador.rut)}</p>
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-gray-500">Nombre</label>
                                        <p className="mt-1 text-sm text-gray-900">{selectedTrabajador.nombre}</p>
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-gray-500">Email</label>
                                        <p className="mt-1 text-sm text-gray-900">{selectedTrabajador.email || 'No especificado'}</p>
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-gray-500">Contacto</label>
                                        <p className="mt-1 text-sm text-gray-900">{selectedTrabajador.contacto || 'No especificado'}</p>
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-gray-500">Región</label>
                                        <p className="mt-1 text-sm text-gray-900">{selectedTrabajador.region || 'No especificada'}</p>
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-gray-500">Comuna</label>
                                        <p className="mt-1 text-sm text-gray-900">{selectedTrabajador.comuna || 'No especificada'}</p>
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-gray-500">Cargo</label>
                                        <p className="mt-1 text-sm text-gray-900">{selectedTrabajador.cargo}</p>
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-gray-500">Estado</label>
                                        <span className={`inline-flex px-2 py-1 rounded-full text-xs font-medium ${
                                            selectedTrabajador.estado 
                                                ? 'bg-green-100 text-green-800' 
                                                : 'bg-red-100 text-red-800'
                                        }`}>
                                            {selectedTrabajador.estado ? 'Activo' : 'Inactivo'}
                                        </span>
                                    </div>
                                </div>
                            </div>
                        </div>
                        <div className="flex justify-end pt-4 border-t">
                            <button onClick={handleCloseViewModal} className="px-6 py-2 bg-gray-600 text-white rounded-md hover:bg-gray-700">
                                Cerrar
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </AuthGuard>
    );
}