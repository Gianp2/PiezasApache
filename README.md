# Label Studio Industrial · Apache

Aplicación local/web para cargar piezas CAD, preparar vistas térmicas y generar etiquetas. Consultá [la guía del conector SolidWorks y DWG](INTEGRACION_SOLIDWORKS.md).

```
npm ci
npm run dev
```

Para archivos SolidWorks y DWG, iniciá también el conector de Windows en la PC de fábrica. El editor permite elegir plantilla, revisar la pieza, recortar el dibujo, ajustar la etiqueta y exportar PDF, PNG o ZPL. El proyecto no contiene planos privados de fábrica.

Pruebas web: `npm run lint`, `npm run test:cad`, `npm run build`; con Chromium y el servidor iniciado, `npm run test:browser`.
