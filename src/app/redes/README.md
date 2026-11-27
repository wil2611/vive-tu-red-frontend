# Visualizador de redes personales

`RedesVisualizer` se comparte entre `/redes` (con el menú del sitio) y
`/visualizador` (herramienta independiente). El formulario de referencia es
**Cuestionario de Redes Personales**, Anexo 3 de la propuesta de Vive Tu Red.

## Correspondencia con el cuestionario

- Información general conserva sexo, edad, institución, ocupación y programa al inicio.
- Se pueden agregar hasta 30 personas con nombre o apodo. Edad, sexo, tipo de relación, residencia y contexto universitario quedan disponibles como datos opcionales.
- La opción visible “Pariente” usa internamente el valor histórico `Familia`.
- Apoyos conserva las siete categorías A–G. Las preguntas originales se consultan en el mismo paso. Cada persona se confirma explícitamente, incluso sin selecciones.
- Conexiones conserva “Sí” (1) y “No” (0). `unknown` es “No lo sé”, una extensión de usabilidad: nunca se transforma en 0. Una clave ausente es una respuesta pendiente.
- El resultado es descriptivo: la cantidad de categorías no representa fuerza ni calidad de un vínculo.

## Navegación y apariencia

- Guardar apoyos avanza a la siguiente persona pendiente. Cuando no quedan apoyos por confirmar, lleva a conexiones si quedan pares pendientes o muestra la red directamente. Con dos contactos se muestra una sola pregunta sin selector.
- En el paso de personas, «Guardar y pasar a apoyos» agrega o actualiza la persona que se está editando antes de continuar.
- El foco acompaña el cambio de paso. Buscar una conexión pendiente lleva al primer control de esa relación.
- En conexiones se puede mostrar solo lo pendiente. El selector indica cuántos pares faltan por persona. Los nombres repetidos se distinguen por su número en la lista.
- La interfaz usa los colores del proyecto y distingue los vínculos directos de las conexiones entre contactos mediante líneas continuas y discontinuas.
- Los detalles de cada persona reciben el foco al abrirse. La gráfica permite ampliar hasta 500 % y consultar una lista alternativa.
- Al ampliar, la gráfica se centra en «Tú» o en el contacto seleccionado. «Ajustar vista» vuelve a la vista general.
- El resultado no se presenta como un quinto paso del cuestionario.
- Las relaciones entre contactos se curvan solo cuando el segmento pasaría a 38 px o menos del centro; el resto se conserva recto.
- Los nodos conservan su posición al filtrar. Seleccionar uno resalta sus conexiones confirmadas. El aro punteado marca apoyos aún sin confirmar.
- Cuantos más tipos de apoyo marcados tiene un contacto, más grande y más cerca de «Tú» aparece. El color y el icono muestran el tipo de relación.

## Estado y archivos

`network-model.ts` contiene el estado, pares simétricos por identificadores
estables, recuentos, validación de archivos y distribución gráfica. Las personas
sin apoyos también se dibujan. Las líneas hacia el centro representan contactos
registrados; solo las respuestas `yes` generan líneas entre contactos.

Al navegar con Atrás o Adelante dentro de la misma pestaña se conserva en
memoria el borrador sin guardar. Para conservarlo tras cerrar o recargar,
el usuario puede guardar un JSON
versionado y abrirlo posteriormente. La importación valida tamaño, versión,
campos, límites, identificadores y conexiones antes de reemplazar la red. El PNG
siempre incluye toda la red y la leyenda, independientemente del filtro visible.
Al abrir un JSON, el cuestionario retoma la primera sección pendiente o muestra
el resultado si la red está completa.

Los eventos de uso conservan el mecanismo existente. El evento `network_created`
se emite al abrir un resultado con las cuatro secciones revisadas, una vez por red.
No incluye nombres ni respuestas demográficas o de apoyo. El aviso de privacidad
distingue las respuestas locales de estas estadísticas.

## Verificación

Con Node 24 (o una versión que admita ejecutar TypeScript sin transformación):

```sh
node --test src/app/redes/network-model.test.mjs
npm run lint -- src/app/redes/RedesVisualizer.tsx src/app/redes/NetworkGraph.tsx src/app/redes/network-model.ts src/app/redes/redes.data.tsx
npm run build
```

Recorrido manual: datos generales → agregar contactos → confirmar apoyos (también
sin selecciones) → responder Sí/No/No lo sé → resultado → descargar PNG/JSON →
abrir JSON. Verificar cancelar/confirmar eliminación, reinicio y navegación con
una edición sin guardar. En móvil, probar pasos, acceso a la gráfica, filtros,
lista y zoom. La carga de archivos automatizada puede requerir permisos de la
extensión del navegador; no es un permiso requerido por la aplicación web.
