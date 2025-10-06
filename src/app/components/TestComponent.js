'use client';
import React from 'react';

const TestComponent = () => {
  console.log('=== TEST COMPONENT CARGADO ===');
  
  return (
    <div className="p-4 bg-blue-100 border border-blue-300 rounded">
      <h1 className="text-xl font-bold text-blue-800">Componente de Prueba</h1>
      <p className="text-blue-600">Si puedes ver esto, el componente se está renderizando correctamente.</p>
      <button 
        onClick={() => {
          console.log('Botón clickeado');
          alert('Botón funcionando');
        }}
        className="mt-2 px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600"
      >
        Probar Console.log
      </button>
    </div>
  );
};

export default TestComponent;