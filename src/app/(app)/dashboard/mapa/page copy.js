'use client';
import React from 'react';
import AuthGuard from '../../../components/AuthGuard';
import EjemploMapaInteligente from '../../../components/EjemploMapaInteligente';

const EjemploMapaPage = () => {
  return (
    <AuthGuard>
      <EjemploMapaInteligente />
    </AuthGuard>
  );
};

export default EjemploMapaPage;