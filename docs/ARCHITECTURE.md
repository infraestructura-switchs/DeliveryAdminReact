# Arquitectura

React y TypeScript organizan la aplicación por módulos de negocio. El enrutador protege la navegación según la sesión recibida. Los componentes compartidos presentan tablas, formularios, estados y confirmaciones bajo CHASQUI V1.

Los servicios HTTP usan rutas relativas /api. Vite dirige esas solicitudes al backend local durante desarrollo. La autorización definitiva y la persistencia pertenecen al servidor.

## Contratos

Los tipos de src/services describen las respuestas consumidas. La definición vigente de cada ruta reside en el controlador NestJS correspondiente. Los mapas utilizan teselas locales en el laboratorio y conservan la atribución cartográfica.

## Límites

El indicador de solo lectura de la interfaz no sustituye los controles del servidor. Las acciones pendientes de contrato deben permanecer deshabilitadas. Los recursos de prueba no deben contener información personal.
