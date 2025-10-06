// src/app/(app)/admin/kams/page.js
'use client';

import React, { useState, useEffect, useMemo,  useRef } from 'react';
import axios from 'axios';
import Swal from 'sweetalert2';
import AuthGuard from '../../../components/AuthGuard';
import { Edit, X, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, Ban, CheckCircle } from 'lucide-react'; // Removed Trash2 from imports

// TanStack Table imports
import {
    useReactTable,
    getCoreRowModel,
    getSortedRowModel,
    getFilteredRowModel,
    getPaginationRowModel,
    flexRender,
} from '@tanstack/react-table';

// Import the skeleton component
import AdministracionSkeleton from '../../../components/skeletons/AdministracionSkeleton';
import { useAuth } from '../../../context/AuthContext'; // Import useAuth

const initialFormData = {
    id: null,
    nombre: '', // Nombre del KAM, que representa la región seleccionada para lógica interna
    comuna: '', // Comuna seleccionada para lógica interna
    equipo: '', // Nuevo campo 'equipo'
    correo: '',
    numero: '',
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


export default function KamsPage() {
    const { hasPermission } = useAuth(); // Use the hasPermission hook
    const [kams, setKams] = useState([]);
    const [loading, setLoading] = useState(true);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [formData, setFormData] = useState(initialFormData);
    const [formMode, setFormMode] = useState('create');
    const [regionesComunasData, setRegionesComunasData] = useState([]); // Almacena toda la data de regiones y comunas
    const [isEquipoEditable, setIsEquipoEditable] = useState(false); // Estado para permitir edición manual del equipo

    // TanStack Table states
    const [columnFilters, setColumnFilters] = useState([]);
    const [sorting, setSorting] = useState([]);
    const [globalFilter, setGlobalFilter] = useState(''); // Para la barra de búsqueda global
    const [pagination, setPagination] = useState({
        pageIndex: 0,
        pageSize: 10,
    });

    useEffect(() => {
        fetchKams();
        fetchRegionesComunas();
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

    const fetchKams = async () => {
        setLoading(true);
        try {
            const response = await axios.get('/api/admin/kams');
            // Ensure 'estado' is always a boolean
            const processedData = response.data.map(kam => ({
                ...kam,
                estado: Boolean(kam.estado) // Convert to boolean
            }));
            setKams(processedData);
        } catch (error) {
            console.error('Error al obtener KAMs:', error);
            Swal.fire('Error', 'No se pudieron cargar los KAMs.', 'error');
        } finally {
            setLoading(false);
        }
    };

    const fetchRegionesComunas = async () => {
        try {
            const response = await axios.get('/api/admin_clientes/regiones-comunas');
            setRegionesComunasData(response.data);
        } catch (error) {
            console.error('Error al obtener regiones y comunas:', error);
            Swal.fire('Error', 'No se pudieron cargar las regiones y comunas.', 'error');
        }
    };

    const uniqueRegions = useMemo(() => {
        return Array.from(new Set(regionesComunasData.map(item => item.region))).sort();
    }, [regionesComunasData]);

    const availableComunas = useMemo(() => {
        if (!formData.nombre) return [];
        const comunas = regionesComunasData
            .filter(item => item.region === formData.nombre)
            .map(item => item.comuna);
        return Array.from(new Set(comunas)).sort();
    }, [formData.nombre, regionesComunasData]);

    const handleChange = (e) => {
        const { name, value, type, checked } = e.target;
        
        let newFormData = {
            ...formData,
            [name]: type === 'checkbox' ? checked : value
        };

        if (name === 'nombre') { // Si cambia la región (campo `nombre` del KAM)
            newFormData.comuna = ''; // Resetea la comuna
            // Si la región cambia, el equipo se reseteará para ser determinado por la nueva comuna
            if (!isEquipoEditable) { 
                newFormData.equipo = ''; 
            }
        } else if (name === 'comuna') { // Si cambia la comuna
            if (!isEquipoEditable) { 
                // Genera el nombre del equipo basado en la comuna
                newFormData.equipo = 'DIGISALE ' + value.toUpperCase(); 
            }
        }
        setFormData(newFormData);
    };

    const handleOpenModal = (mode, kam = null) => {
        setFormMode(mode);
        setIsEquipoEditable(false); 

        if (mode === 'edit' && kam) {
            setFormData({
                id: kam.id,
                nombre: kam.nombre, 
                comuna: '', // Comuna no se guarda en KAM, así que se deja en blanco al editar
                equipo: kam.equipo || '', // Cargar el valor de 'equipo'
                correo: kam.correo || '',
                numero: kam.numero || '',
                estado: kam.estado
            });
        } else {
            setFormData(initialFormData);
        }
        setIsModalOpen(true);
    };

    const handleCloseModal = () => {
        setIsModalOpen(false);
        setIsEquipoEditable(false); 
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        try {
            if (formMode === 'create') {
                // Para la creación, se envía todo el formData.
                // Incluir 'equipo' en el envío para POST
                await axios.post('/api/admin/kams', formData);
                Swal.fire('¡Éxito!', 'KAM creado exitosamente.', 'success');
            } else {
                // Para la actualización (PUT), solo enviamos los campos que realmente existen en la tabla KAM.
                // Asegurarse de incluir 'equipo' en los campos a enviar para PUT
                const { id, nombre, equipo, correo, numero, estado } = formData; 
                await axios.put(`/api/admin/kams/${id}`, { nombre, equipo, correo, numero, estado }); // Solo estos campos se envían
                Swal.fire('¡Éxito!', 'KAM actualizado exitosamente.', 'success');
            }
            fetchKams();
            handleCloseModal();
        } catch (error) {
            console.error('Error al guardar KAM:', error.response ? error.response.data : error.message);
            Swal.fire('Error', error.response?.data?.message || 'Error al guardar el KAM.', 'error');
        }
    };

    // New function to toggle KAM status
    const handleToggleEstado = async (kam) => {
        const nuevoEstado = !kam.estado;
        const accion = nuevoEstado ? 'habilitar' : 'deshabilitar';
        const result = await Swal.fire({
            title: `¿Estás seguro de ${accion} este KAM?`,
            text: `Esta acción cambiará el estado del KAM a "${nuevoEstado ? 'Activo' : 'Inactivo'}".`,
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: nuevoEstado ? '#22c55e' : '#dc2626', // Green for enable, red for disable
            cancelButtonColor: '#6b7280',
            confirmButtonText: `Sí, ${accion}`,
            cancelButtonText: 'Cancelar'
        });

        if (result.isConfirmed) {
            try {
                // Send PUT request with only the necessary data for status update
                await axios.put(`/api/admin/kams/${kam.id}`, { ...kam, estado: nuevoEstado });
                Swal.fire('¡Éxito!', `El KAM ha sido ${accion === 'habilitar' ? 'habilitado' : 'deshabilitado'} correctamente.`, 'success');
                fetchKams(); // Refresh data
            } catch (error) {
                console.error('Error -->', error);
                Swal.fire('Error', error.response?.data?.message || 'No se pudo cambiar el estado del KAM.', 'error');
            }
        }
    };

    // Definición de columnas para TanStack Table
    const columns = useMemo(() => [
        {
            accessorKey: 'nombre',
            header: ({ column }) => (
                <div className="flex flex-col">
                    <div onClick={column.getToggleSortingHandler()} className={column.getCanSort() ? "flex items-center gap-1 cursor-pointer select-none" : "flex items-center gap-1"}>
                        Región (Nombre KAM)
                        {{
                            asc: ' 🔼',
                            desc: ' �',
                        }[column.getIsSorted() ?? null]}
                    </div>
                    {/* El filtro de texto se renderizará aquí si la columna lo permite */}
                </div>
            ),
            cell: info => (
                <p className="font-medium text-gray-900">{info.getValue()}</p>
            ),
            size: 200,
            enableSorting: true,
            enableColumnFilter: true,
            filterFn: 'includesString',
        },
        {
            accessorKey: 'equipo',
            header: ({ column }) => (
                <div className="flex flex-col">
                    <div onClick={column.getToggleSortingHandler()} className={column.getCanSort() ? "flex items-center gap-1 cursor-pointer select-none" : "flex items-center gap-1"}>
                        Equipo
                        {{
                            asc: ' 🔼', // Corrected typo
                            desc: ' 🔽',
                        }[column.getIsSorted() ?? null]}
                    </div>
                    {/* El filtro de texto se renderizará aquí si la columna lo permite */}
                </div>
            ),
            cell: info => (
                <p className="text-sm text-gray-700">{info.getValue()}</p>
            ),
            size: 200,
            enableSorting: true,
            enableColumnFilter: true,
            filterFn: 'includesString',
        },
        {
            accessorKey: 'correo',
            header: ({ column }) => (
                <div className="flex flex-col">
                    <div onClick={column.getToggleSortingHandler()} className={column.getCanSort() ? "flex items-center gap-1 cursor-pointer select-none" : "flex items-center gap-1"}>
                        Correo
                        {{
                            asc: ' 🔼',
                            desc: ' 🔽',
                        }[column.getIsSorted() ?? null]}
                    </div>
                    {/* El filtro de texto se renderizará aquí si la columna lo permite */}
                </div>
            ),
            cell: info => (
                <p className="text-sm text-gray-700">{info.getValue()}</p>
            ),
            size: 200,
            enableSorting: true,
            enableColumnFilter: true,
            filterFn: 'includesString',
        },
        {
            accessorKey: 'numero',
            header: ({ column }) => (
                <div className="flex flex-col">
                    <div onClick={column.getToggleSortingHandler()} className={column.getCanSort() ? "flex items-center gap-1 cursor-pointer select-none" : "flex items-center gap-1"}>
                        Número
                        {{
                            asc: ' 🔼',
                            desc: ' 🔽',
                        }[column.getIsSorted() ?? null]}
                    </div>
                    {/* El filtro de texto se renderizará aquí si la columna lo permite */}
                </div>
            ),
            cell: info => (
                <p className="text-sm text-gray-700">{info.getValue()}</p>
            ),
            size: 150,
            enableSorting: true,
            enableColumnFilter: true,
            filterFn: 'includesString',
        },
        {
            accessorKey: 'estado',
            header: ({ column }) => (
                <div className="flex flex-col">
                    <div onClick={column.getToggleSortingHandler()} className={column.getCanSort() ? "flex items-center gap-1 cursor-pointer select-none" : "flex items-center gap-1"}>
                        Estado
                        {{
                            asc: ' 🔼',
                            desc: ' 🔽',
                        }[column.getIsSorted() ?? null]}
                    </div>
                </div>
            ),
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
                    {hasPermission('ADMINISTRACION_KAMS_EDIT') && (
                        <>
                            <button onClick={() => handleOpenModal('edit', row.original)} className="bg-yellow-500 hover:bg-yellow-600 text-white p-2 rounded-lg" title="Editar KAM">
                                <Edit size={16} />
                            </button>
                            {row.original.estado ? (
                                <button onClick={() => handleToggleEstado(row.original)} className="p-2 bg-red-600 text-white rounded-lg hover:bg-red-700" title="Deshabilitar KAM">
                                    <Ban size={16} />
                                </button>
                            ) : (
                                <button onClick={() => handleToggleEstado(row.original)} className="p-2 bg-green-600 text-white rounded-lg hover:bg-green-700" title="Habilitar KAM">
                                    <CheckCircle size={16} />
                                </button>
                            )}
                        </>
                    )}
                    {/* The permanent delete button (Trash2) is intentionally removed from the UI as per user request.
                        The API endpoint for hard delete remains available for other system uses if needed. */}
                </div>
            ),
            size: 100, // Adjusted as the Trash2 button is removed
            enableSorting: false,
            enableColumnFilter: false,
        },
    ], [handleOpenModal, handleToggleEstado, hasPermission]); // Removed handleHardDeleteKam from dependencies

    const table = useReactTable({
        data: kams,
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
        manualPagination: false, // Set to true if you implement server-side pagination
        manualFiltering: false, // Set to true if you implement server-side filtering
        manualSorting: false, // Set to true if you implement server-side sorting
        initialState: {
            columnVisibility: {
                // You can hide columns here if needed
            }
        },
    });

    if (loading) return <AdministracionSkeleton />;

    return (
        <AuthGuard>
            {/* <div className="container mx-auto p-6 bg-gray-50 rounded-xl shadow-lg my-8 flex flex-col" style={{ height: 'calc(101vh - 10rem)' }}> */}
                <div className="flex flex-col md:flex-row justify-between items-center mb-4 gap-4">
                    <h1 className="text-4xl font-extrabold text-gray-900 self-start md:self-center">Gestión de KAMs</h1>
                    <div className="flex items-center gap-4 self-end md:self-center">
                        <input
                            type="text"
                            placeholder="Buscar en todos los campos..."
                            value={globalFilter ?? ''}
                            onChange={(e) => setGlobalFilter(e.target.value)}
                            className="w-full md:w-72 px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 text-gray-900"
                        />
                        {hasPermission('ADMINISTRACION_KAMS_CREATE') && (
                            <button
                                onClick={() => handleOpenModal('create')}
                                className="bg-blue-700 hover:bg-blue-800 text-white font-bold py-2 px-5 rounded-lg shadow-md transition duration-300 whitespace-nowrap"
                            >
                                Añadir KAM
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
                                                <div className="flex flex-col">
                                                    <div onClick={header.column.getToggleSortingHandler()} className={header.column.getCanSort() ? "flex items-center gap-1 cursor-pointer select-none" : "flex items-center gap-1"}>
                                                        {flexRender(header.column.columnDef.header, header.getContext())}
                                                        {{ asc: '🔼', desc: '🔽' }[header.column.getIsSorted() ?? null]}
                                                    </div>
                                                    {header.column.getCanFilter() && (
                                                        header.id === 'estado' ? (
                                                            <select
                                                                onChange={e => header.column.setFilterValue(e.target.value || undefined)}
                                                                value={(header.column.getFilterValue() ?? 'Todos')}
                                                                className="w-full mt-1 px-2 py-1 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-indigo-500 text-gray-900"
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
                                                </div>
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
                                        No se encontraron KAMs.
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
                    <div className="fixed inset-0 bg-black/75 flex justify-center items-center z-50 p-4"> {/* Fondo translúcido */}
                        <div className="bg-white p-8 rounded-xl shadow-2xl max-w-md w-full relative">
                            <button onClick={handleCloseModal} className="absolute top-4 right-4 text-gray-400 hover:text-gray-600"><X size={24} /></button>
                            <h2 className="text-3xl font-bold mb-8 text-gray-900 text-center">{formMode === 'create' ? 'Añadir Nuevo KAM' : 'Editar KAM'}</h2>
                            <form onSubmit={handleSubmit} className="space-y-4">
                                <div>
                                    <label htmlFor="nombre" className="block text-sm font-medium text-gray-900">Región:</label>
                                    <select
                                        id="nombre"
                                        name="nombre"
                                        value={formData.nombre}
                                        onChange={handleChange}
                                        required
                                        className="text-gray-900 mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm"
                                    >
                                        <option value="">Seleccionar Región...</option>
                                        {uniqueRegions.map((region) => (
                                            <option key={region} value={region}>
                                                {region}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                                
                                <div>
                                    <label htmlFor="comuna" className="block text-sm font-medium text-gray-900">Comuna:</label>
                                    <select
                                        id="comuna"
                                        name="comuna"
                                        value={formData.comuna}
                                        onChange={handleChange}
                                        disabled={!formData.nombre}
                                        required
                                        className="text-gray-900 mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm disabled:bg-gray-200"
                                    >
                                        <option value="">Seleccionar Comuna...</option>
                                        {availableComunas.map((comuna) => (
                                            <option key={comuna} value={comuna}>
                                                {comuna}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                                
                                <div>
                                    <label htmlFor="equipo" className="block text-sm font-medium text-gray-900">Equipo:</label>
                                    <div className="flex items-center space-x-2">
                                        <input
                                            type="text"
                                            id="equipo"
                                            name="equipo"
                                            value={formData.equipo}
                                            onChange={handleChange}
                                            readOnly={!isEquipoEditable}
                                            className={`mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm ${!isEquipoEditable ? 'bg-gray-100 cursor-not-allowed text-gray-400' : 'bg-white text-gray-900'}`}
                                        />
                                        <button
                                            type="button"
                                            onClick={() => setIsEquipoEditable(!isEquipoEditable)}
                                            className="p-2 rounded-md hover:bg-gray-200 text-gray-600"
                                            title={isEquipoEditable ? 'Bloquear edición automática' : 'Permitir edición manual'}
                                        >
                                            {/* Changed Trash2 to Edit for better semantic meaning of toggling editability */}
                                            {isEquipoEditable ? <Ban size={18} /> : <Edit size={18} />} 
                                        </button>
                                    </div>
                                </div>
                                <div>
                                    <label htmlFor="correo" className="block text-sm font-medium text-gray-900">Correo (opcional):</label>
                                    <input type="email" id="correo" name="correo" value={formData.correo} onChange={handleChange} className="text-gray-900 mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm"/>
                                </div>
                                <div>
                                    <label htmlFor="numero" className="block text-sm font-medium text-gray-900">Número (opcional):</label>
                                    <input type="text" id="numero" name="numero" value={formData.numero} onChange={handleChange} className="text-gray-900 mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm"/>
                                </div>
                                
                                {formMode === 'edit' && (
                                    <div className="flex items-center pt-2">
                                        <input type="checkbox" name="estado" checked={formData.estado} onChange={handleChange} id="estado" className="h-4 w-4 text-indigo-600 border-gray-300 rounded focus:ring-indigo-500" />
                                        <label htmlFor="estado" className="ml-2 block text-sm font-medium text-gray-900">Activo</label>
                                    </div>
                                )}

                                <div className="flex justify-end space-x-3 pt-4 border-t mt-4">
                                    <button type="button" onClick={handleCloseModal} className="bg-gray-200 text-gray-800 font-bold px-4 py-2 rounded-md hover:bg-gray-300">Cancelar</button>
                                    <button type="submit" className="bg-indigo-600 text-white font-bold py-2 px-4 rounded-md hover:bg-indigo-700">
                                        {formMode === 'create' ? 'Crear KAM' : 'Guardar Cambios'}
                                    </button>
                                </div>
                            </form>
                        </div>
                    </div>
                )}
            {/* </div> */}
        </AuthGuard>
    );
}
