// src/app/(app)/servicios/chip/page.js

'use client';

import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import axios from 'axios';
import Swal from 'sweetalert2';
import AuthGuard from '../../../components/AuthGuard';
import { X, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from 'lucide-react';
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
        const currentColumnFilterValue = column.getFilterValue();
        if (!isInputFocusedRef.current && (currentColumnFilterValue ?? '') !== inputValue) {
            setInputValue(currentColumnFilterValue ?? '');
        }
    }, [columnFilterValue, inputValue, column]);

    useEffect(() => {
        if ((column.getFilterValue() ?? '') !== debouncedInputValue) {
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
    }, [debouncedInputValue, column]);

    const columnHeader = typeof column.columnDef.header === 'string' ? column.columnDef.header : column.id;

    return (
        <div className="relative w-full">
            <input
                ref={inputRef}
                type="text"
                name="filter"
                value={inputValue}
                onChange={e => setInputValue(e.target.value)}
                onFocus={() => { isInputFocusedRef.current = true; }}
                onBlur={() => { isInputFocusedRef.current = false; }}
                placeholder={`Buscar ${columnHeader}...`}
                className="w-full pr-7 px-2 py-1 text-sm border border-gray-300 rounded-md shadow-sm text-gray-900 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                onClick={e => e.stopPropagation()}
            />
            {inputValue && (
                <button
                    onClick={(e) => {
                        e.stopPropagation();
                        setInputValue('');
                        column.setFilterValue(undefined);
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

export default function ChipPage() {

    const [chips, setChips] = useState([]);
    const [loading, setLoading] = useState(true);

    // TanStack Table states
    const [columnFilters, setColumnFilters] = useState([]);
    const [sorting, setSorting] = useState([]);
    const [globalFilter, setGlobalFilter] = useState('');
    const [pagination, setPagination] = useState({
        pageIndex: 0,
        pageSize: 10,
    });

    const fetchChips = useCallback(async () => {
        setLoading(true);
        try {
            const response = await axios.get('/api/servicios/chips');
            setChips(response.data);
        } catch (error) {
            console.error('Error al cargar chips:', error);
            Swal.fire('Error', 'No se pudieron cargar los chips.', 'error');
        } finally {
            setLoading(false);
        }
    }, []);

    const formatDate = (dateString) => {
        if (!dateString) return 'N/A';
        return new Date(dateString).toLocaleDateString('es-CL', {
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
            hour: '2-digit',
            minute: '2-digit'
        });
    };

    const getEstadoColor = (estado) => {
        switch (estado) {
            case 'ACTIVO':
                return 'bg-green-100 text-green-800';
            case 'ASIGNADO':
                return 'bg-blue-100 text-blue-800';
            case 'PROCESANDO':
                return 'bg-yellow-100 text-yellow-800';
            case 'INACTIVO':
            default:
                return 'bg-gray-100 text-gray-800';
        }
    };

    const columns = useMemo(() => [
        {
            accessorKey: 'serie',
            header: 'Serie',
            cell: info => (
                <p className="font-medium text-gray-900 truncate" title={info.getValue()}>{info.getValue()}</p>
            ),
            size: 150,
            enableSorting: true,
            enableColumnFilter: true,
            filterFn: 'includesString',
        },
        {
            accessorKey: 'estado_individual',
            header: 'Estado',
            cell: info => (
                <div className="flex justify-center">
                    <span className={`px-2 py-1 inline-flex text-xs leading-5 font-semibold rounded-full ${getEstadoColor(info.getValue())}`}>
                        {info.getValue()}
                    </span>
                </div>
            ),
            size: 120,
            enableSorting: true,
            enableColumnFilter: true,
            filterFn: (row, columnId, filterValue) => {
                if (filterValue === 'Todos') return true;
                return row.original.estado_individual === filterValue;
            },
        },
        {
            accessorKey: 'nombre_paquete',
            header: 'Paquete',
            cell: info => (
                <p className="text-sm text-gray-700">{info.getValue() || 'Sin asignar'}</p>
            ),
            size: 150,
            enableSorting: true,
            enableColumnFilter: true,
            filterFn: 'includesString',
        },
        {
            accessorKey: 'propietario_asignado',
            header: 'Propietario',
            cell: info => (
                <p className="text-sm text-gray-700">{info.getValue() || 'Sin asignar'}</p>
            ),
            size: 180,
            enableSorting: true,
            enableColumnFilter: true,
            filterFn: 'includesString',
        },
        {
            accessorKey: 'id_solicitud',
            header: 'ID Solicitud',
            cell: info => (
                <p className="text-sm text-gray-700">{info.getValue()}</p>
            ),
            size: 120,
            enableSorting: true,
            enableColumnFilter: true,
            filterFn: 'includesString',
        },
        {
            accessorKey: 'fecha_registro',
            header: 'Fecha Registro',
            cell: info => (
                <p className="text-sm text-gray-700">{formatDate(info.getValue())}</p>
            ),
            size: 150,
            enableSorting: true,
            enableColumnFilter: false,
        },
        {
            accessorKey: 'fecha_activacion',
            header: 'Fecha Activación',
            cell: info => (
                <p className="text-sm text-gray-700">{formatDate(info.getValue())}</p>
            ),
            size: 150,
            enableSorting: true,
            enableColumnFilter: false,
        },
    ], []);

    const table = useReactTable({
        data: chips,
        columns: columns,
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

    useEffect(() => {
        fetchChips();
    }, [fetchChips]);

    if (loading) return <AdministracionSkeleton />;

    return (
        <AuthGuard>
            <div className="flex flex-col md:flex-row justify-between items-center mb-6 gap-4">
                <h1 className="text-4xl font-extrabold text-gray-900 self-start md:self-center">Chips</h1>
                <div className="flex space-x-3 self-end md:self-center">
                    <input
                        type="text"
                        placeholder="Buscar en todos los campos..."
                        value={globalFilter ?? ''}
                        onChange={(e) => setGlobalFilter(e.target.value)}
                        className="w-full md:w-72 px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 text-gray-900"
                    />
                    <button 
                        onClick={fetchChips}
                        className="bg-blue-700 hover:bg-blue-800 text-white font-bold py-2 px-5 rounded-lg shadow-md transition duration-300"
                    >
                        Actualizar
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
                                            header.column.id === 'estado_individual' ? (
                                                <select
                                                    onChange={(e) => header.column.setFilterValue(e.target.value || undefined)}
                                                    value={(header.column.getFilterValue() ?? 'Todos')}
                                                    className="w-full px-2 py-1 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-indigo-500 text-gray-900"
                                                    onClick={e => e.stopPropagation()}
                                                >
                                                    <option value="Todos">Todos</option>
                                                    <option value="INACTIVO">Inactivo</option>
                                                    <option value="ASIGNADO">Asignado</option>
                                                    <option value="PROCESANDO">Procesando</option>
                                                    <option value="ACTIVO">Activo</option>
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
                                <td colSpan={table.getAllColumns().length} className="text-center py-4 text-gray-500">
                                    No se encontraron chips.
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
        </AuthGuard>
    );
}
