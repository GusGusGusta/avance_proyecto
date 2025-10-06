// src/app/components/skeletons/TableSkeleton.tsx

const Shimmer = () => (
  <div className="animate-pulse">
    <div className="h-4 bg-gray-300 rounded w-full"></div>
  </div>
);

export default function TableSkeleton() {
  return (
    <div className="container mx-auto p-6 bg-gray-50 rounded-xl shadow-lg my-8">
        {/* Cabecera de la página (Título y Botón) */}
        <div className="flex justify-between items-center mb-8">
            <div className="h-10 w-1/3 bg-gray-300 rounded animate-pulse"></div>
            <div className="h-12 w-48 bg-gray-300 rounded-xl animate-pulse"></div>
        </div>

        {/* Tabla */}
        <div className="overflow-x-auto bg-white rounded-xl shadow-md">
            <table className="min-w-full">
                <thead className="bg-gray-100">
                <tr>
                    <th className="py-3 px-4 h-6 bg-gray-200 rounded-tl-xl"></th>
                    <th className="py-3 px-4 h-6 bg-gray-200"></th>
                    <th className="py-3 px-4 h-6 bg-gray-200"></th>
                    <th className="py-3 px-4 h-6 bg-gray-200"></th>
                    <th className="py-3 px-4 h-6 bg-gray-200"></th>
                    <th className="py-3 px-4 h-6 bg-gray-200"></th>
                    <th className="py-3 px-4 h-6 bg-gray-200 rounded-tr-xl"></th>
                </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                {Array.from({ length: 8 }).map((_, index) => (
                    <tr key={index}>
                    <td className="whitespace-nowrap px-4 py-4"><Shimmer /></td>
                    <td className="whitespace-nowrap px-4 py-4"><Shimmer /></td>
                    <td className="whitespace-nowrap px-4 py-4"><Shimmer /></td>
                    <td className="whitespace-nowrap px-4 py-4"><Shimmer /></td>
                    <td className="whitespace-nowrap px-4 py-4"><Shimmer /></td>
                    <td className="whitespace-nowrap px-4 py-4"><Shimmer /></td>
                    <td className="whitespace-nowrap px-4 py-4"><Shimmer /></td>
                    </tr>
                ))}
                </tbody>
            </table>
        </div>
    </div>
  );
}