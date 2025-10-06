// src/app/(app)/admin/equipos-ce/page.js
'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import axios from 'axios';
import Swal from 'sweetalert2';
import AuthGuard from '../../../components/AuthGuard';
import { Edit, X, Upload, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, Ban, CheckCircle } from 'lucide-react'; // Removed Trash2 from imports
import AdministracionSkeleton from '../../../components/skeletons/AdministracionSkeleton';
import Papa from 'papaparse';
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
    id: null, equipo: '', rut: '', nombre: '', cuenta_andes: '', desc_cargo: '', empresa: '',
    usuario_ce: '', clave_ce: '', observacion: '', tipo: 'PUBLICA', estado: true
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

    // const columnHeader = typeof column.columnDef.header === 'string' ? column.columnDef.header : column.id;

    return (
        <div className="relative w-full mt-1">
            <input
                ref={inputRef}
                type="text"
                value={inputValue}
                onChange={e => setInputValue(e.target.value)}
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


export default function EquipoCEPage() {
    const { hasPermission } = useAuth(); // Use the hasPermission hook
    const [registros, setRegistros] = useState([]);
    const [loading, setLoading] = useState(true);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [formData, setFormData] = useState(initialFormData);
    const [formMode, setFormMode] = useState('create');
    const [isBulkModalOpen, setIsBulkModalOpen] = useState(false);
    const [uploadFile, setUploadFile] = useState(null);
    const [isUploading, setIsUploading] = useState(false);
    const [kamsTeams, setKamsTeams] = useState([]); // Nuevo estado para los equipos de KAMs

    // TanStack Table states
    const [columnFilters, setColumnFilters] = useState([]);
    const [sorting, setSorting] = useState([]);
    const [globalFilter, setGlobalFilter] = useState(''); // Para la barra de búsqueda global
    const [pagination, setPagination] = useState({
        pageIndex: 0,
        pageSize: 10,
    });

    useEffect(() => {
        fetchRegistros();
        fetchKamsTeams(); // Cargar los equipos de KAMs al montar el componente
    }, []);

    useEffect(() => {
        if (isModalOpen || isBulkModalOpen) {
            document.body.style.overflow = 'hidden';
        } else {
            document.body.style.overflow = 'unset';
        }
        return () => {
            document.body.style.overflow = 'unset';
        };
    }, [isModalOpen, isBulkModalOpen]);

    const fetchRegistros = async () => {
        setLoading(true);
        try {
            const response = await axios.get('/api/admin/equipos-ce');
            // Ensure 'estado' is always a boolean
            const processedData = response.data.map(record => ({
                ...record,
                estado: Boolean(record.estado) // Convert to boolean
            }));
            setRegistros(processedData);
        } catch (error) {
            console.error('Error -->', error);
            Swal.fire('Error', 'No se pudieron cargar los registros.', 'error');
        } finally {
            setLoading(false);
        }
    };
    
    // Nueva función para obtener los equipos de los KAMs
    const fetchKamsTeams = async () => {
        try {
            const response = await axios.get('/api/admin/kams');
            // Extraer nombres de equipos únicos
            const uniqueTeams = Array.from(new Set(response.data.map(kam => kam.equipo).filter(Boolean))); // .filter(Boolean) para eliminar valores vacíos/nulos
            setKamsTeams(uniqueTeams);
        } catch (error) {
            console.error('Error -->', error);
            console.error('Error al obtener equipos de KAMs:', error);
            // No mostrar un error de Swal aquí para no ser intrusivo si solo es una lista de opciones
        }
    };

    const handleOpenModal = (mode, registro = null) => {
        setFormMode(mode);
        if (mode === 'edit' && registro) {
            setFormData(registro);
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
        try {
            if (formMode === 'create') {
                await axios.post('/api/admin/equipos-ce', formData);
                Swal.fire('¡Éxito!', 'Registro creado.', 'success');
            } else {
                await axios.put(`/api/admin/equipos-ce/${formData.id}`, formData);
                Swal.fire('¡Éxito!', 'Registro actualizado.', 'success');
            }
            fetchRegistros();
            handleCloseModal();
        } catch (error) {
            console.error('Error -->', error);
            Swal.fire('Error', error.response?.data?.message || 'Error al guardar el registro.', 'error');
        }
    };

    const handleBulkUploadClick = async () => {
        const result = await Swal.fire({
            title: '¿Estás seguro?',
            text: "Esta acción actualizará los registros existentes y añadirá los nuevos. ¿Deseas continuar?",
            icon: 'info',
            showCancelButton: true,
            confirmButtonColor: '#3085d6',
            cancelButtonColor: '#d33',
            confirmButtonText: 'Sí, continuar',
            cancelButtonText: 'Cancelar'
        });
        if (result.isConfirmed) {
            setIsBulkModalOpen(true);
        }
    };

    const handleFileChange = (event) => setUploadFile(event.target.files[0]);

    const handleProcessAndUpload = () => {
        if (!uploadFile) return Swal.fire('Error', 'Por favor, selecciona un archivo CSV.', 'error');
        setIsUploading(true);
        Papa.parse(uploadFile, {
            header: true, skipEmptyLines: true,
            complete: async (results) => {
                try {
                    const response = await axios.post('/api/admin/equipos-ce/bulk-upsert', { records: results.data });
                    Swal.fire('¡Éxito!', response.data.message, 'success');
                    setIsBulkModalOpen(false);
                    setUploadFile(null);
                    fetchRegistros();
                } catch (error) {
                    console.error('Error -->', error);
                    Swal.fire('Error en Carga', error.response?.data?.message || 'No se pudieron procesar los datos.', 'error');
                } finally {
                    setIsUploading(false);
                }
            },
            error: (err) => {
                setIsUploading(false);
                console.error('Error -->', err);
                Swal.fire('Error de Lectura', 'No se pudo leer el archivo CSV.', 'error');
            }
        });
    };

    // Function to toggle Equipo CE status (replaces direct delete from UI)
    const handleToggleEstado = async (registro) => {
        const nuevoEstado = !registro.estado;
        const accion = nuevoEstado ? 'habilitar' : 'deshabilitar';
        const result = await Swal.fire({
            title: `¿Estás seguro de ${accion} este registro?`,
            text: `Esta acción cambiará el estado del registro a "${nuevoEstado ? 'Activo' : 'Inactivo'}".`,
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: nuevoEstado ? '#22c55e' : '#dc2626', // Green for enable, red for disable
            cancelButtonColor: '#6b7280',
            confirmButtonText: `Sí, ${accion}`,
            cancelButtonText: 'Cancelar'
        });

        if (result.isConfirmed) {
            try {
                // Send PUT request to update the status
                await axios.put(`/api/admin/equipos-ce/${registro.id}`, { ...registro, estado: nuevoEstado });
                Swal.fire('¡Éxito!', `El registro ha sido ${accion === 'habilitar' ? 'habilitado' : 'deshabilitado'} correctamente.`, 'success');
                fetchRegistros(); // Refresh data
            } catch (error) {
                console.error('Error -->', error);
                Swal.fire('Error', error.response?.data?.message || 'No se pudo cambiar el estado del registro.', 'error');
            }
        }
    };

    // Removed handleHardDeleteEquipoCE function as per user request to remove delete buttons from UI


    // Definición de columnas para TanStack Table
    const columns = useMemo(() => [
        {
            accessorKey: 'equipo',
            header: ({ column }) => (
                <div className="flex flex-col">
                    <div onClick={column.getToggleSortingHandler()} className={column.getCanSort() ? "flex items-center gap-1 cursor-pointer select-none" : "flex items-center gap-1"}>
                        Equipo
                        {{
                            asc: ' 🔼',
                            desc: ' 🔽',
                        }[column.getIsSorted() ?? null]}
                    </div>
                    {/* El filtro de texto se renderizará aquí si la columna lo permite */}
                </div>
            ),
            cell: info => (
                <p className="font-medium text-gray-900 truncate" title={info.getValue()}>{info.getValue()}</p>
            ),
            size: 180,
            enableSorting: true,
            enableColumnFilter: true,
            filterFn: 'includesString',
        },
        {
            accessorKey: 'rut',
            header: ({ column }) => (
                <div className="flex flex-col">
                    <div onClick={column.getToggleSortingHandler()} className={column.getCanSort() ? "flex items-center gap-1 cursor-pointer select-none" : "flex items-center gap-1"}>
                        RUT
                        {{
                            asc: ' �',
                            desc: ' 🔽',
                        }[column.getIsSorted() ?? null]}
                    </div>
                    {/* El filtro de texto se renderizará aquí si la columna lo permite */}
                </div>
            ),
            cell: info => (
                <p className="text-sm text-gray-900 truncate" title={info.getValue()}>{info.getValue()}</p>
            ),
            size: 120,
            enableSorting: true,
            enableColumnFilter: true,
            filterFn: 'includesString',
        },
        {
            accessorKey: 'nombre',
            header: ({ column }) => (
                <div className="flex flex-col">
                    <div onClick={column.getToggleSortingHandler()} className={column.getCanSort() ? "flex items-center gap-1 cursor-pointer select-none" : "flex items-center gap-1"}>
                        Nombre
                        {{
                            asc: ' 🔼',
                            desc: ' 🔽',
                        }[column.getIsSorted() ?? null]}
                    </div>
                    {/* El filtro de texto se renderizará aquí si la columna lo permite */}
                </div>
            ),
            cell: info => (
                <p className="text-sm text-gray-900 truncate" title={info.getValue()}>{info.getValue()}</p>
            ),
            size: 200,
            enableSorting: true,
            enableColumnFilter: true,
            filterFn: 'includesString',
        },
        {
            accessorKey: 'tipo',
            header: ({ column }) => (
                <div className="flex flex-col">
                    <div onClick={column.getToggleSortingHandler()} className={column.getCanSort() ? "flex items-center gap-1 cursor-pointer select-none" : "flex items-center gap-1"}>
                        Tipo
                        {{
                            asc: ' 🔼',
                            desc: ' 🔽',
                        }[column.getIsSorted() ?? null]}
                    </div>
                    {/* El filtro de texto se renderizará aquí si la columna lo permite */}
                </div>
            ),
            cell: info => (
                <p className="text-sm text-gray-900">{info.getValue()}</p>
            ),
            size: 100,
            enableSorting: true,
            enableColumnFilter: true,
            filterFn: 'includesString',
        },
        {
            accessorKey: 'user_count',
            header: ({ column }) => (
                <div className="flex flex-col">
                    <div onClick={column.getToggleSortingHandler()} className={column.getCanSort() ? "flex items-center gap-1 cursor-pointer select-none" : "flex items-center gap-1"}>
                        Usuarios Asignados
                        {{
                            asc: ' 🔼',
                            desc: ' 🔽',
                        }[column.getIsSorted() ?? null]}
                    </div>
                </div>
            ),
            cell: info => (
                <p className="text-sm text-gray-900 text-center">{info.getValue()}</p>
            ),
            size: 150,
            enableSorting: true,
            enableColumnFilter: false,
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
                    {hasPermission('ADMINISTRACION_EQUIPOS_CE_EDIT') && (
                        <>
                            <button onClick={() => handleOpenModal('edit', row.original)} className="bg-yellow-500 hover:bg-yellow-600 text-white p-2 rounded-lg" title="Editar Registro">
                                <Edit size={16} />
                            </button>
                            {row.original.estado ? (
                                <button onClick={() => handleToggleEstado(row.original)} className="p-2 bg-red-600 text-white rounded-lg hover:bg-red-700" title="Deshabilitar Registro">
                                    <Ban size={16} />
                                </button>
                            ) : (
                                <button onClick={() => handleToggleEstado(row.original)} className="p-2 bg-green-600 text-white rounded-lg hover:bg-green-700" title="Habilitar Registro">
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
    ], [handleOpenModal, handleToggleEstado, hasPermission]); // Removed handleHardDeleteEquipoCE from dependencies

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
           {/* <div className="container mx-auto p-6 bg-gray-50 rounded-xl shadow-lg my-8 flex flex-col" style={{ height: 'calc(101vh - 10rem)' }}> */}
                <div className="flex flex-col md:flex-row justify-between items-center mb-4 gap-4">
                    <h1 className="text-4xl font-extrabold text-gray-900 self-start md:self-center">Gestión de Equipos CE</h1>
                    <div className="flex items-center gap-4 self-end md:self-center">
                        <input
                            type="text"
                            placeholder="Buscar en todos los campos..."
                            value={globalFilter ?? ''}
                            onChange={(e) => setGlobalFilter(e.target.value)}
                            className="w-full md:w-72 px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 text-gray-900"
                        />
                        {hasPermission('ADMINISTRACION_EQUIPOS_CE_CREATE') && (
                            <>
                                <button onClick={() => handleOpenModal('create')} className="bg-blue-700 hover:bg-blue-800 text-white font-bold py-2 px-5 rounded-lg shadow-md transition duration-300 whitespace-nowrap">
                                    Añadir Registro
                                </button>
                                <button onClick={handleBulkUploadClick} className="bg-green-600 hover:bg-green-700 text-white font-bold py-2 px-5 rounded-lg shadow-md flex items-center transition duration-300 whitespace-nowrap">
                                    <Upload size={16} className="mr-2"/> Carga Masiva
                                </button>
                            </>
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
                        <button onClick={() => table.setPageIndex(0)} disabled={!table.getCanPreviousPage()} className="p-2 rounded-md bg-gray-800 text-white hover:bg-gray-700 disabled:bg-gray-500 disabled:cursor-not-allowed" title="Primeira Páxina">
                            <ChevronsLeft size={16} />
                        </button>
                        <button onClick={() => table.previousPage()} disabled={!table.getCanPreviousPage()} className="p-2 rounded-md bg-gray-800 text-white hover:bg-gray-700 disabled:bg-gray-500 disabled:cursor-not-allowed" title="Páxina Anterior">
                            <ChevronLeft size={16} />
                        </button>
                        <span className="px-3 py-1 text-sm text-gray-700 self-center">
                            Páxina {table.getState().pagination.pageIndex + 1} de {table.getPageCount() > 0 ? table.getPageCount() : 1}
                        </span>
                        <button onClick={() => table.nextPage()} disabled={!table.getCanNextPage()} className="p-2 rounded-md bg-gray-800 text-white hover:bg-gray-700 disabled:bg-gray-500 disabled:cursor-not-allowed" title="Seguinte Páxina">
                            <ChevronRight size={16} />
                        </button>
                        <button onClick={() => table.setPageIndex(table.getPageCount() - 1)} disabled={!table.getCanNextPage()} className="p-2 rounded-md bg-gray-800 text-white hover:bg-gray-700 disabled:bg-gray-500 disabled:cursor-not-allowed" title="Última Páxina">
                            <ChevronsRight size={16} />
                        </button>
                    </div>
                </div>

                {isBulkModalOpen && (
                    <div className="fixed inset-0 bg-black/75 flex justify-center items-center z-50 p-4"> {/* Fondo translúcido */}
                        <div className="bg-white p-8 rounded-xl shadow-2xl max-w-lg w-full relative">
                            <div className="flex justify-between items-center mb-4">
                                <h2 className="text-3xl font-bold text-gray-900">Carga Masiva</h2>
                                <button onClick={() => setIsBulkModalOpen(false)} className="text-gray-400 hover:text-gray-600"><X size={24} /></button>
                            </div>
                            <p className="text-sm text-gray-600 mb-6">Selecciona un archivo CSV para actualizar y añadir registros.</p>
                            <div className="mb-6">
                                <label htmlFor="file-upload" className="block text-sm font-medium text-gray-900 mb-2">Archivo (.csv)</label>
                                <input type="file" id="file-upload" accept=".csv" onChange={handleFileChange} disabled={isUploading} className="block w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:font-semibold file:bg-indigo-50 file:text-indigo-700 hover:file:bg-indigo-100 disabled:opacity-50"/>
                            </div>
                            <div className="flex justify-end space-x-3 pt-4 border-t">
                                <button type="button" onClick={() => setIsBulkModalOpen(false)} disabled={isUploading} className="bg-gray-200 text-gray-800 px-4 py-2 rounded-md hover:bg-gray-300 disabled:opacity-50">Cancelar</button>
                                <button type="button" onClick={handleProcessAndUpload} disabled={!uploadFile || isUploading} className="bg-indigo-600 text-white px-4 py-2 rounded-md hover:bg-indigo-700 disabled:bg-gray-400">{isUploading ? 'Procesando...' : 'Subir y Procesar'}</button>
                            </div>
                        </div>
                    </div>
                )}
                
                {isModalOpen && (
                    <div className="fixed inset-0 bg-black/75 flex justify-center items-center z-50 p-4"> {/* Fondo translúcido */}
                        <div className="bg-white p-8 rounded-xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto relative">
                            <button onClick={handleCloseModal} className="absolute top-4 right-4 text-gray-400 hover:text-gray-600"><X size={24} /></button>
                            <h2 className="text-3xl font-bold mb-6 text-gray-900">{formMode === 'create' ? 'Añadir Registro' : 'Editar Registro'}</h2>
                            <form onSubmit={handleSubmit} className="space-y-4">
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    {/* Campo Equipo ahora es un SELECT */}
                                    <div>
                                        <label htmlFor="equipo" className="block text-sm font-medium text-gray-900">Equipo</label>
                                        <select
                                            name="equipo"
                                            value={formData.equipo || ''}
                                            onChange={handleChange}
                                            required
                                            className="text-gray-900 mt-1 block w-full px-3 py-2 border rounded-md"
                                        >
                                            <option value="">Seleccionar Equipo...</option>
                                            {kamsTeams.map((team) => (
                                                <option key={team} value={team}>
                                                    {team}
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                    <div><label htmlFor="rut" className="block text-sm font-medium text-gray-900">RUT</label><input type="text" name="rut" value={formData.rut || ''} onChange={handleChange} className="text-gray-900 mt-1 block w-full px-3 py-2 border rounded-md"/></div>
                                    <div><label htmlFor="nombre" className="block text-sm font-medium text-gray-900">Nombre</label><input type="text" name="nombre" value={formData.nombre || ''} onChange={handleChange} className="text-gray-900 mt-1 block w-full px-3 py-2 border rounded-md"/></div>
                                    <div><label htmlFor="cuenta_andes" className="block text-sm font-medium text-gray-900">Cuenta Andes</label><input type="text" name="cuenta_andes" value={formData.cuenta_andes || ''} onChange={handleChange} className="text-gray-900 mt-1 block w-full px-3 py-2 border rounded-md"/></div>
                                    <div><label htmlFor="desc_cargo" className="block text-sm font-medium text-gray-900">Descripción del Cargo</label><input type="text" name="desc_cargo" value={formData.desc_cargo || ''} onChange={handleChange} className="text-gray-900 mt-1 block w-full px-3 py-2 border rounded-md"/></div>
                                    <div><label htmlFor="empresa" className="block text-sm font-medium text-gray-900">Empresa</label><input type="text" name="empresa" value={formData.empresa || ''} onChange={handleChange} className="text-gray-900 mt-1 block w-full px-3 py-2 border rounded-md"/></div>
                                    <div><label htmlFor="usuario_ce" className="block text-sm font-medium text-gray-900">Usuario CE</label><input type="text" name="usuario_ce" value={formData.usuario_ce || ''} onChange={handleChange} className="text-gray-900 mt-1 block w-full px-3 py-2 border rounded-md"/></div>
                                    <div><label htmlFor="clave_ce" className="block text-sm font-medium text-gray-900">Clave CE</label><input type="text" name="clave_ce" value={formData.clave_ce || ''} onChange={handleChange} className="text-gray-900 mt-1 block w-full px-3 py-2 border rounded-md"/></div>
                                    <div><label htmlFor="tipo" className="block text-sm font-medium text-gray-900">Tipo</label><select name="tipo" value={formData.tipo} onChange={handleChange} className="text-gray-900 mt-1 block w-full px-3 py-2 border rounded-md"><option value="PUBLICA">PÚBLICA</option><option value="PRIVADA">PRIVADA</option></select></div>
                                </div>
                                <div><label htmlFor="observacion" className="block text-sm font-medium text-gray-900">Observación</label><textarea name="observacion" value={formData.observacion || ''} onChange={handleChange} rows="3" className="text-gray-900 mt-1 block w-full px-3 py-2 border rounded-md"></textarea></div>
                                <div className="flex items-center"><input type="checkbox" name="estado" checked={formData.estado} onChange={handleChange} id="estado" className="h-4 w-4 text-indigo-600 rounded" /><label htmlFor="estado" className="ml-2 block text-sm font-medium text-gray-900">Activo</label></div>
                                <div className="flex justify-end space-x-3 pt-4"><button type="button" onClick={handleCloseModal} className="bg-gray-200 text-gray-800 px-4 py-2 rounded-md hover:bg-gray-300">Cancelar</button><button type="submit" className="bg-indigo-600 text-white px-4 py-2 rounded-md hover:bg-indigo-700">Guardar</button></div>
                            </form>
                        </div>
                    </div>
                )}
            {/* </div> */}
        </AuthGuard>
    );
}
