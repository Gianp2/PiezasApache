# Conector CAD de Apache — versión 3

## Inicio en Windows
1. Actualizar el repositorio (`git pull origin main`).
2. Cerrar la ventana del conector anterior. Ejecutar `connector/INICIAR_CONECTOR_WINDOWS.cmd` como usuario normal en la misma PC donde está instalado y licenciado SolidWorks. El script selecciona un SDK .NET 8, 9 o 10 de 64 bits disponible.
3. Mantener abierta la ventana. Abrir la aplicación y seleccionar **Cargar pieza**. Usar **Comprobar conexión**: debe indicar conector conectado y SolidWorks detectado. Chrome puede pedir permiso de acceso a la red local.
4. Si se usa una URL distinta a `http://localhost:3000`, `http://127.0.0.1:3000` o `https://piezasapache.vercel.app`, Sistemas debe configurar `LABEL_STUDIO_ALLOWED_ORIGINS` con la URL de origen exacta, sin ruta.

## Conversión y etiquetas
- SLDPRT / SLDASM: SolidWorks abre una copia de trabajo en solo lectura y exporta STEP. El navegador proyecta la geometría real y selecciona la orientación ortogonal predominante. Se puede elegir frontal, superior, lateral o isométrica. La silueta no representa detalles ocultos.
- SLDDRW: exportación PDF, con selector de página y recorte de la vista. Para dibujos con varias vistas, recortar la pieza deseada. Si la exportación PDF/STEP falla, se intenta PNG real de SolidWorks. Si la malla STEP no puede leerse, la aplicación solicita la alternativa PNG.
- El selector Representación permite alternar silueta / imagen real para un modelo. Las referencias opcionales se adjuntan en la ventana de carga. Mantener nombres originales; si existen versiones distintas con nombres idénticos, seleccionar solo la correcta. En importación masiva las otras piezas SolidWorks del lote se adjuntan a los dibujos o ensamblajes. El límite de la pieza junto con sus referencias es 100 MB.
- DWG y DXF binario: ODA File Converter, detectado en las carpetas de instalación habituales o configurado con la variable `ODA_CONVERTER_PATH`. DXF ASCII, SVG, PDF, imágenes comunes, STL, OBJ, STEP, IGES y BREP se procesan en el navegador.
- Si aparece un error, comprobar el conector, instalar el componente faltante, adjuntar referencias o revisar el archivo y usar **Reintentar archivo**. No se inventa una geometría ni se envían planos a un servidor externo.
- Archivos protegidos, dañados, de versiones posteriores a SolidWorks instalado, referencias no resueltas y formatos eDrawings u otros CAD propietarios pueden requerir exportación a STEP, DXF o PDF desde su programa original.

## Verificación en fábrica (pendiente)
Los tests web usan STEP/PDF de prueba, respuestas simuladas del conector, y un DWG real con DXF previamente convertido. No validan la automatización COM ni una licencia SolidWorks real. En un Windows con SolidWorks:
- Comprobar que `http://127.0.0.1:5187/health` devuelve versión 3.0.0.
- Cargar la pieza original que daba error, un ensamblaje con sus dependencias y un dibujo de varias hojas. Comparar la vista con SolidWorks, incluidos agujeros y recortes. Revisar avisos de apertura.
- Probar un DWG con ODA instalado y una etiqueta Apache 57 × 20 mm en la Zebra real. Validar márgenes y lectura de códigos.
- Probar un archivo dañado: debe aparecer un error, nunca una etiqueta con una geometría ficticia.

La búsqueda automática por código en la intranet de fábrica continúa pendiente de un mecanismo autorizado y documentado por Sistemas; el flujo de importación manual no requiere las credenciales de la intranet.
