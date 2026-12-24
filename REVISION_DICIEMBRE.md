# Label Studio Industrial — actualización CAD y editor

## Uso
1. Abrí la aplicación. En la biblioteca vacía debe aparecer el inicio, sin ejemplos.
2. Cargá un plano. Confirmá el código extraído del nombre, la vista y la plantilla.
3. Si el plano contiene una hoja, elegí **Recortar vista de la pieza** y arrastrá sobre una vista. Este paso conserva la geometría vectorial cuando el archivo es vectorial. Para CAD con capas, ocultá cotas y textos antes de recortar. Para PDF elegí la página; para 3D elegí la orientación.
4. Generá la etiqueta. En el editor, la vista se ajusta a la pantalla; podés usar **Capas del plano**, **Recortar vista** o **Ajustar imagen**. Activá **Herramientas avanzadas** para editar tamaños físicos, elementos y distribuciones.
5. Seleccioná la plantilla, revisá la etiqueta e imprimí, o exportá a PDF, PNG o ZPL. La nueva plantilla Apache tiene 57 × 20 mm, código arriba y dibujo centrado. Se preservan las plantillas existentes en las instalaciones anteriores.

## Compatibilidad
| Formato | Lectura | Condición |
|---|---|---|
| DXF ASCII | Directa: líneas, polilíneas/bulges, bloques INSERT, círculos, arcos, elipses y splines no racionales con nudos válidos | Algunas entidades 3D, splines racionales y proxies pueden requerir exportación a 2D. |
| DWG, DXF binario | Conector Windows + ODA File Converter | Configurar ODA_CONVERTER_PATH. La web no crea geometría si el conversor falla. |
| SVG | Directa, archivo saneado | Revisar estilos complejos y elementos externos. |
| PDF | Directa (página seleccionada, contrastada y recortable) | Se rasteriza; en una hoja con varias vistas hay que recortar la vista deseada. |
| PNG, JPEG, BMP, WebP, GIF | Directa según decodificación de navegador | GIF: vista capturada, no animación. Recortar o ajustar contraste cuando sea necesario. |
| STL, OBJ | Mallas reales; proyección de silueta frontal, superior, lateral o isométrica | OBJ triangulado/cuadriláteros; no incluye materiales externos. |
| STEP/STP, IGES/IGS, BREP | OpenCascade WASM bajo demanda en un worker; silueta de la malla real | El modelo puede demandar más memoria; límite de 500.000 triángulos. No es un plano acotado. |
| SLDPRT, SLDASM, SLDDRW | Conector Windows con SolidWorks instalado | Debe poder abrir el documento y sus referencias. Si el ensamblaje/dibujo requiere referencias no disponibles, se rechaza la conversión. |

No se puede garantizar reconocer cualquier extensión o elegir automáticamente una pieza entre varias vistas superpuestas. El archivo original no se reemplaza y la aplicación no inventa geometría. La proyección 3D permite ver la silueta, pero no muestra aristas o detalles ocultos.

## Validación
- `npm ci`, `npm run lint`, `npm run build`.
- `npm run test:cad`: detección de cabeceras, errores, capas y mallas.
- `npx playwright install chromium` y `npm run dev`, luego `npm run test:browser`: flujo de captura, editor, recortes, render térmico, PDF, imágenes y modelos reales incluidos como archivos de prueba por occt-import-js.
- Se probó el DWG real facilitado por el usuario de forma local: cabecera AC1018 y conversión puntual por LibreDWG para validar que el parser procesa líneas y curvas. No se incluye dicho archivo en el repositorio ni se agrega LibreDWG a la aplicación. El servicio Windows ODA/SolidWorks debe probarse físicamente en la fábrica.
- Se verificó el editor en Chromium a 1440 × 900 y 390 × 844.
- El ZPL contiene una imagen térmica de toda la etiqueta a los DPI escogidos, en vez de comandos de texto separados, para que coincida con la composición exportada. Para 57 × 20 mm/203 DPI son 456 × 160 puntos. Antes de imprimir en volumen, probar una etiqueta real y la lectura de códigos de barras con el equipo Zebra.

## Privacidad
Procesamiento de planos en el navegador o en el conector loopback local. Los formatos originales binarios no se suben a un servidor remoto. La biblioteca guarda geometría normalizada y fuentes necesarias para editar en el almacenamiento local. Para respaldar, usar la exportación de la biblioteca.
