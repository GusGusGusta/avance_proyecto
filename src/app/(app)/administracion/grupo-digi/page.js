// src/app/(app)/admin/grupo-digi/page.js
'use client';

import React, { useState, useEffect, useMemo,  useRef } from 'react'; // Added React import
import axios from 'axios';
import Swal from 'sweetalert2';
import AuthGuard from '../../../components/AuthGuard';
import { Edit, X, Ban, CheckCircle, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from 'lucide-react'; // Added Ban and CheckCircle
import AdministracionSkeleton from '../../../components/skeletons/AdministracionSkeleton';
import { useAuth } from '../../../context/AuthContext'; // Import useAuth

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
    nombre: '',
    estado: true
};

// Custom Hook para Debounce (copiado de otros archivos para consistencia)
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

// Helper component for column filters (copiado de otros archivos para consistencia)
const Filter = React.memo(function Filter({ column }) { // Added React import here
    const columnFilterValue = column.getFilterValue();
    const [inputValue, setInputValue] = useState(columnFilterValue ?? '');
    const debouncedInputValue = useDebounce(inputValue, 500);
    const inputRef = useRef(null);
    const isInputFocusedRef = useRef(false);

    useEffect(() => {
        if ((columnFilterValue ?? '') !== (inputValue ?? '')) {
            setInputValue(columnFilterValue ?? '');
        }
    }, [columnFilterValue]);

    useEffect(() => {
        if ((columnFilterValue ?? '') !== (debouncedInputValue ?? '')) {
            column.setFilterValue(debouncedInputValue);
            if (isInputFocusedRef.current && inputRef.current) {
                requestAnimationFrame(() => {
                    if (inputRef.current) {
                        inputRef.current.focus();
                        const val = inputRef.current.value;
                        inputRef.current.setSelectionRange(val.length, val.length);
                    }
                });
            }
        }
    }, [debouncedInputValue, column, columnFilterValue]);

    const columnHeader = typeof column.columnDef.header === 'string' ? column.columnDef.header : column.id;

    return (
        <div className="relative w-full mt-1">
            <input
                ref={inputRef}
                type="text"
                value={inputValue}
                onChange={e => setInputValue(e.target.value)}
                onFocus={() => { isInputFocusedRef.current = true; }}
                onBlur={() => { isInputFocusedRef.current = false; }}
                placeholder={`Buscar ${columnHeader}...`}
                className="w-full pr-7 px-2 py-1 text-sm border border-gray-300 rounded-md shadow-sm text-gray-900"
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


export default function GruposDigiPage() {
    const { hasPermission } = useAuth(); // Use the hasPermission hook
    const [grupos, setGrupos] = useState([]);
    const [loading, setLoading] = useState(true);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [formData, setFormData] = useState(initialFormData);
    const [formMode, setFormMode] = useState('create');

    // TanStack Table states
    const [columnFilters, setColumnFilters] = useState([]);
    const [sorting, setSorting] = useState([]);
    const [pagination, setPagination] = useState({ pageIndex: 0, pageSize: 10 });
    const [globalFilter, setGlobalFilter] = useState(''); // Estado para el buscador global

    useEffect(() => {
        fetchGrupos();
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

    const fetchGrupos = async () => {
        setLoading(true);
        try {
            const response = await axios.get('/api/admin/grupo-digi');
            setGrupos(response.data);
        } catch (error) {
            console.error('Error -->', error);
            Swal.fire('Error', 'No se pudieron cargar los Grupos Digi.', 'error');
        } finally {
            setLoading(false);
        }
    };
    
    const handleOpenModal = (mode, grupo = null) => {
        setFormMode(mode);
        if (mode === 'edit' && grupo) {
            setFormData({ id: grupo.id, nombre: grupo.nombre, estado: grupo.estado });
        } else {
            setFormData(initialFormData);
        }
        setIsModalOpen(true);
    };

    const handleCloseModal = () => setIsModalOpen(false);

    const handleChange = (e) => {
        const { name, value, type, checked } = e.target;
        setFormData(prev => ({ ...prev, [name]: type === 'checkbox' ? checked : value }));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        Swal.fire({
            title: formMode === 'create' ? 'Creando Grupo Digi...' : 'Actualizando Grupo Digi...',
            html: 'Por favor, espere.',
            didOpen: () => { Swal.showLoading(); },
            allowOutsideClick: false,
        });
        try {
            if (formMode === 'create') {
                await axios.post('/api/admin/grupo-digi', formData);
                Swal.fire('¡Éxito!', 'Grupo Digi creado.', 'success');
            } else {
                await axios.put(`/api/admin/grupo-digi/${formData.id}`, formData);
                Swal.fire('¡Éxito!', 'Grupo Digi actualizado.', 'success');
            }
            fetchGrupos();
            handleCloseModal();
        } catch (error) {
            console.error('Error -->', error);
            Swal.fire('Error', error.response?.data?.message || 'Error al guardar el grupo.', 'error');
        }
    };

    const handleToggleEstado = async (grupo) => {
        const nuevoEstado = !grupo.estado;
        const accion = nuevoEstado ? 'habilitar' : 'deshabilitar';
        const result = await Swal.fire({
            title: `¿Estás seguro de ${accion} este grupo?`,
            text: `Esta acción cambiará el estado del grupo a "${nuevoEstado ? 'Activo' : 'Inactivo'}".`,
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: nuevoEstado ? '#22c55e' : '#dc2626', // Green for enable, red for disable
            cancelButtonColor: '#6b7280',
            confirmButtonText: `Sí, ${accion}`,
            cancelButtonText: 'Cancelar'
        });

        if (result.isConfirmed) {
            try {
                // Send PUT request to update the state
                await axios.put(`/api/admin/grupo-digi/${grupo.id}`, { ...grupo, estado: nuevoEstado });
                Swal.fire('¡Éxito!', `El grupo ha sido ${accion === 'habilitar' ? 'habilitado' : 'deshabilitado'} correctamente.`, 'success');
                fetchGrupos(); // Refresh data
            } catch (error) {
                console.error('Error -->', error);
                Swal.fire('Error', error.response?.data?.message || 'No se pudo cambiar el estado del grupo.', 'error');
            }
        }
    };

    const columns = useMemo(() => [
        {
            accessorKey: 'nombre',
            header: ({ column }) => (
                <div className="flex flex-col">
                    <span onClick={column.getToggleSortingHandler()} className={column.getCanSort() ? "flex items-center gap-1 cursor-pointer select-none" : "flex items-center gap-1"}>
                        Nombre
                        {{ asc: ' 🔼', desc: ' 🔽' }[column.getIsSorted() ?? null]}
                    </span>
                    {column.getCanFilter() ? <Filter column={column} /> : null}
                </div>
            ),
            cell: info => <span className="font-medium text-gray-900">{info.getValue()}</span>,
            size: 400, // Ajustado para dar más espacio
        },
        {
            accessorKey: 'estado',
            header: ({ column }) => (
                <div className="flex flex-col">
                    <span onClick={column.getToggleSortingHandler()} className={column.getCanSort() ? "flex items-center gap-1 cursor-pointer select-none" : "flex items-center gap-1"}>
                        Estado
                        {{ asc: ' ▲', desc: ' ▼' }[column.getIsSorted() ?? null]}
                    </span>
                    {column.getCanFilter() ? (
                        <select
                            onChange={e => column.setFilterValue(e.target.value || undefined)}
                            value={(column.getFilterValue() ?? 'Todos')}
                            className="w-full mt-1 px-2 py-1 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-indigo-500 text-gray-900"
                            onClick={e => e.stopPropagation()}
                        >
                            <option value="Todos">Todos</option>
                            <option value="Activo">Activo</option>
                            <option value="Inactivo">Inactivo</option>
                        </select>
                    ) : null}
                </div>
            ),
            cell: info => (
                <div className="flex justify-center">
                    <span className={`px-2 py-1 inline-flex text-xs leading-5 font-semibold rounded-full ${info.getValue() ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}`}>
                        {info.getValue() ? 'Activo' : 'Inactivo'}
                    </span>
                </div>
            ),
            filterFn: (row, columnId, filterValue) => {
                if (filterValue === 'Todos') return true;
                const statusText = row.original.estado ? 'Activo' : 'Inactivo';
                return statusText === filterValue;
            },
            size: 150, // Ajustado
        },
        {
            id: 'acciones',
            header: 'Acciones',
            cell: ({ row }) => (
                <div className="flex justify-center space-x-2">
                    {hasPermission('ADMINISTRACION_GRUPO_DIGI_EDIT') && (
                        <>
                            <button onClick={() => handleOpenModal('edit', row.original)} className="bg-yellow-500 hover:bg-yellow-600 text-white p-2 rounded-lg" title="Editar Grupo">
                                <Edit size={16} />
                            </button>
                            {/* Botones Habilitar/Deshabilitar con validación de permiso */}
                            {row.original.estado ? (
                                <button onClick={() => handleToggleEstado(row.original)} className="bg-red-600 hover:bg-red-700 text-white p-2 rounded-lg" title="Deshabilitar Grupo">
                                    <Ban size={16} />
                                </button>
                            ) : (
                                <button onClick={() => handleToggleEstado(row.original)} className="bg-green-600 hover:bg-green-700 text-white p-2 rounded-lg" title="Habilitar Grupo">
                                    <CheckCircle size={16} />
                                </button>
                            )}
                        </>
                    )}
                </div>
            ),
            enableSorting: false,
            enableColumnFilter: false,
            size: 150, // Ajustado
        },
    ], [handleOpenModal, handleToggleEstado, hasPermission]);

    const table = useReactTable({
        data: grupos,
        columns,
        state: {
            columnFilters,
            sorting,
            pagination,
            globalFilter,
        },
        onColumnFiltersChange: setColumnFilters,
        onSortingChange: setSorting,
        onPaginationChange: setPagination,
        onGlobalFilterChange: setGlobalFilter,
        getCoreRowModel: getCoreRowModel(),
        getFilteredRowModel: getFilteredRowModel(),
        getSortedRowModel: getSortedRowModel(),
        getPaginationRowModel: getPaginationRowModel(),
        manualPagination: false, // Set to false for client-side pagination
        manualFiltering: false, // Set to false for client-side filtering
        manualSorting: false, // Set to false for client-side sorting
    });


    if (loading) return <AdministracionSkeleton />;

    return (
        <AuthGuard>
            {/* <div className="container mx-auto p-6 bg-gray-50 rounded-xl shadow-lg my-8 flex flex-col" style={{ height: 'calc(101vh - 10rem)' }}> */}
                <div className="flex flex-col md:flex-row justify-between items-center mb-6 gap-4">
                    <h1 className="text-4xl font-extrabold text-gray-900 self-start md:self-center">Gestión de Grupos Digi</h1>
                    <div className="flex space-x-3 self-end md:self-center">
                        <input
                            type="text"
                            placeholder="Buscar en todos los campos..."
                            value={globalFilter ?? ''}
                            onChange={(e) => setGlobalFilter(e.target.value)}
                            className="w-full md:w-72 px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 text-gray-900"
                        />
                        {hasPermission('ADMINISTRACION_GRUPO_DIGI_CREATE') && (
                            <button
                                onClick={() => handleOpenModal('create')}
                                className="bg-blue-700 hover:bg-blue-800 text-white font-bold py-2 px-5 rounded-lg shadow-md transition duration-300 whitespace-nowrap">
                                Añadir Grupo
                            </button>
                        )}
                    </div>
                </div>
                
                <div className="flex-grow overflow-x-auto bg-white rounded-xl shadow-md mt-2"style={{ height: 'calc(90vh - 10rem)' }}>
                    <table className="min-w-full divide-y divide-gray-200 table-fixed" style={{ width: table.getTotalSize() }}>
                        <thead className="bg-gray-100">
                            {table.getHeaderGroups().map(headerGroup => (
                                <tr key={headerGroup.id}>
                                    {headerGroup.headers.map(header => (
                                        <th key={header.id} colSpan={header.colSpan} className="py-3 px-4 text-left text-xs font-semibold text-gray-600 uppercase" style={{ width: header.getSize() }}>
                                            {header.isPlaceholder ? null : (
                                                flexRender(header.column.columnDef.header, header.getContext())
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
                                        No se encontraron grupos Digi.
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

                {isModalOpen && (
                    <div className="fixed inset-0 bg-black/75 flex justify-center items-center z-50 p-4">
                        <div className="bg-gray-50 p-8 rounded-2xl shadow-2xl max-w-md w-full relative"> {/* Adjusted styling */}
                            <button onClick={handleCloseModal} className="absolute top-4 right-4 text-gray-400 hover:text-gray-600"><X size={24} /></button>
                            <h2 className="text-3xl font-bold mb-6 text-gray-900">{formMode === 'create' ? 'Añadir Grupo' : 'Editar Grupo'}</h2>
                            <form onSubmit={handleSubmit} className="space-y-4">
                                <div>
                                    <label htmlFor="nombre" className="block text-sm font-medium text-gray-900">Nombre del Grupo</label>
                                    <input type="text" id="nombre" name="nombre" value={formData.nombre} onChange={handleChange} required className="text-gray-900 mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500"/>
                                </div>
                                <div className="flex items-center">
                                    <input type="checkbox" name="estado" checked={formData.estado} onChange={handleChange} id="estado" className="h-4 w-4 text-indigo-600 border-gray-300 rounded focus:ring-indigo-500" />
                                    <label htmlFor="estado" className="ml-2 block text-sm font-medium text-gray-900">Activo</label>
                                </div>
                                <div className="flex justify-end space-x-3 pt-4 border-t mt-4">
                                    <button type="button" onClick={handleCloseModal} className="bg-gray-200 text-gray-800 px-4 py-2 rounded-md hover:bg-gray-300">Cancelar</button>
                                    <button type="submit" className="bg-indigo-600 text-white px-4 py-2 rounded-md hover:bg-indigo-700">Guardar</button>
                                </div>
                            </form>
                        </div>
                    </div>
                )}
            {/* </div> */}
        </AuthGuard>
    );
}
