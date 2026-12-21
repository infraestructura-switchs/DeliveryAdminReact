# CHASQUI Admin React

Administrador web con React, TypeScript y Vite. Incluye navegación por módulos, formularios, pedidos y mapas Leaflet. El backend aplica los permisos efectivos.

## Desarrollo local

Requisitos: Node.js 24, npm y Chrome para Playwright.

    npm ci
    npm run lint
    npm test
    npm run build
    npm run dev

Copiar .env.example a .env.local para ajustar la presentación. Las variables VITE son públicas. El servidor de desarrollo usa el proxy /api hacia 127.0.0.1:3000. Iniciar el backend NestJS de forma independiente. No conectar escrituras a datos reales.

## Pruebas

    npm run test:e2e

Playwright inicia Vite en el puerto 5173. Las pruebas usan respuestas sintéticas de API. Consultar e2e para los escenarios y las capturas de referencia. Las comparaciones visuales pueden depender del sistema operativo y de Chrome.

## Arquitectura

src/app contiene rutas y navegación, src/modules las pantallas, src/shared los componentes comunes y src/services los clientes HTTP. Los estilos mantienen CHASQUI V1.

## Alcance

La presentación de solo lectura ayuda a la interfaz. La seguridad depende del servidor. Las operaciones requieren sesión y permisos. Mantener deshabilitadas las integraciones externas en laboratorio.

## Comparación opcional con PHP

Dos pruebas diferenciales necesitan el repositorio backend junto a este checkout con el nombre DeliveryBackendNestJS, o la variable CHASQUI_BACKEND_DIR. Definir CHASQUI_PHP_REFERENCE como la ruta a una referencia PHP local de solo lectura y disponer de Docker y de la imagen PHP requerida en caché. Sin esa referencia las dos pruebas se omiten de forma explícita. El contenedor diferencial usa red deshabilitada y no descarga imágenes.

## Documentación

- docs/ARCHITECTURE.md
- docs/TESTING.md
