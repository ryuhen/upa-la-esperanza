# UPA La Esperanza

Simulador educativo 2D (vista superior) de gestión agropecuaria venezolana. El estudiante hereda una unidad de producción agrícola (UPA) en funcionamiento, con personal, animales, equipos e inventario, y debe sostenerla durante **15 a 20 ejercicios fiscales de 365 días** tomando decisiones de planificación, organización, dirección y control.

El juego está pensado para clases de administración, gerencia agropecuaria, producción animal o formación técnica. No requiere conexión a internet ni recursos externos: el mapa, los animales y el clima se dibujan de forma procedural sobre HTML5 Canvas.

**Versión pública para jugar en el navegador:** https://ryuhen.github.io/upa-la-esperanza/

---

## 1. Requisitos y ejecución

- **Node.js 20.19+** (recomendado 22 o superior) y npm.
- Navegador moderno de escritorio: Chrome, Edge, Firefox o Safari reciente.

```bash
cd granja-upa
npm install
npm run dev
```

Abre la dirección que muestra Vite (por defecto `http://localhost:5173`).

Para generar una versión estática:

```bash
npm run build     # compila TypeScript y genera dist/
npm run preview   # sirve dist/ localmente
```

El contenido de `dist/` puede publicarse en cualquier servidor estático (GitHub Pages, Netlify, un servidor escolar, etc.). No abras `dist/index.html` con doble clic: los módulos ES necesitan servirse por HTTP.

La compilación usa rutas relativas (`vite build --base=./`) para que el juego funcione tanto en la raíz de un dominio como en una subcarpeta de GitHub Pages. Cada push a `main` ejecuta `.github/workflows/deploy.yml`, que compila y publica `dist/` automáticamente.

---

## 2. Objetivo de la partida

Completar entre **15 y 20 ejercicios fiscales** con la UPA en pie y una gestión defendible. Cada ejercicio dura **365 días** y termina con un cierre contable, una evaluación del administrador y la apertura del siguiente período. La partida puede terminar antes si ocurre alguna de estas fallas:

- La caja cae por debajo de **-$1.500** (insolvencia).
- **Todo el personal** abandona la unidad.
- Se pierde **todo el rebaño bovino**.

Ganar la partida no equivale a obtener buena calificación: el reporte final evalúa cómo se llegó al cierre. La calificación conserva los umbrales **A ≥ 2.400**, **B ≥ 1.900**, **C ≥ 1.400** y **D < 1.400**.

### Ciclo fiscal

1. **Apertura:** el balance final del ejercicio anterior se convierte en balance inicial. Se conservan personal, nómina pendiente, maquinaria, inventario, deudas y patrimonio.
2. **Operación:** durante 365 días se compran insumos, se producen bienes, se atienden misiones y eventos, se paga nómina y se registra cada hecho por partida doble.
3. **Cierre:** se ajusta el inventario físico, se aplica depreciación anual del 10 % a los activos productivos y se cierran ingresos y gastos contra `resultados`.
4. **Evaluación:** la junta califica la gestión y entrega condecoración con bono, cheque o vale para pagar daños.
5. **Continuidad:** el resultado pasa a `ganancias_perdidas`, se archiva el libro completo y comienza el siguiente ejercicio.

### Ritmo del juego

| Concepto | Valor |
|---|---|
| 1 día de juego | 60 segundos reales a 1x |
| Ejercicio fiscal | 365 días (6 h a 1x, 1,5 h a 4x) |
| Partida completa | 15–20 ejercicios, sorteados al iniciar |
| Temporadas | Seca y lluviosa, alternadas durante el ejercicio |
| Intensidad climática | Moderada o agresiva, sorteada por temporada |
| Nómina | Cada 15 días |
| Cierre | Día 365 de cada ejercicio |
| Catástrofe | Hasta una por ejercicio, entre los días 25 y 345 |

Controles:

- **Espacio**: pausa / continuar.
- **1, 2, 4**: velocidad de simulación.
- **Clic en el mapa**: inspecciona un tile (cultivo, animal, suelo, instalación).
- **Botones del panel lateral**: comprar, asignar, priorizar, irrigar, rotar, mantener, reparar, pagar nómina, reunión y capacitación.

La pestaña de ayuda (botón **?**) pausa la partida y muestra las reglas. Al cerrarla, la simulación se reanuda.

---

## 3. Interfaz

La barra superior muestra el ejercicio actual, el día del ejercicio, la hora, estación, clima, caja, moral promedio, relación vecinal, indicadores ambientales (maleza y riesgo de serpientes) y estado de la nómina/cierre. El panel lateral tiene doce pestañas y admite desplazamiento horizontal:

| Pestaña | Para qué sirve |
|---|---|
| **Resumen** | KPIs, progreso, objetivos, alertas ambientales, misiones y últimas decisiones con su impacto. Es el tablero de control. |
| **Potreros** | Estado de pasto, humedad, maleza, lodo y sombra por zona. Permite irrigar y rotar el rebaño. |
| **Tareas** | Cola de trabajo con prioridad, requisito de cualificación, herramienta, vencimiento, responsable, avance y **éxito estimado**. Permite asignar la mejor opción o elegir un trabajador concreto para cada tarea. |
| **Misiones** | Compromisos y amenazas con plazo, barra de progreso, recompensa y penalidad. Las amenazas exigen un especialista concreto. |
| **Personal** | Cualificación, moral, estrés por calor/lluvia, **energía, hambre**, herramienta y protección de cada trabajador. Permite contratar, capacitar, dar de baja, **alimentar y enviar a descansar**. |
| **Insumos** | Inventario por lotes, vencimientos (FEFO) y compra de alimentos, medicinas, materiales, combustible y fibra. |
| **Campo** | Conuco, dieta del personal y plantas silvestres. Permite sembrar, cambiar la dieta, investigar plantas y pedir consejo a los vecinos. |
| **Equipos** | Integridad de la maquinaria, herramientas con durabilidad, forja, obras y equipación por trabajador. |
| **Comercio** | Préstamos bancarios y vecinales, ofertas de trueque, relación con la comunidad y apoyo a los vecinos. |
| **Nómina** | Sueldos, moral, pago de la nómina pendiente, reunión motivacional y práctica breve. |
| **Libros** | Contabilidad por partida doble: libro diario con columnas **Debe/Haber**, libro mayor con sumas y saldos, balance de comprobación, estado de resultados, indicadores, cierre fiscal y ejercicios archivados. |
| **Registro** | Bitácora cronológica, decisiones recientes y movimientos financieros. |

Cada decisión relevante muestra un aviso temporal con su efecto concreto sobre **caja, moral y riesgo**. El Registro conserva esas decisiones para el análisis posterior. Al seleccionar un tile aparece una tarjeta con su descripción, tareas pendientes y acciones contextuales.

---

## 4. Sistemas simulados

### Clima y ambiente

Cada temporada puede ser moderada o severa. La temporada seca trae calor, sequías y mayor riesgo de incendio; la lluviosa trae aguaceros, inundaciones y lodo. El pronóstico del día siguiente es visible en el Resumen, pero no es una garantía.

La humedad, la biomasa del pasto, la maleza, el lodo y la sombra evolucionan tile a tile. El pastoreo prolongado agota el potrero; el pisoteo y la lluvia generan lodazales; la sombra y el agua reducen el estrés animal.

El calor y la lluvia afectan el rendimiento y la moral del personal. Un sombrero reduce el estrés térmico; botas o capa protegen de la lluvia. Sin protección aumentan los incidentes, y el equipo de protección se desgasta hasta romperse. La maleza alta puede atraer fauna silvestre y aumentar el riesgo de serpientes; un **caney** da sombra al trabajo manual.

### Plantas y animales

- El pasto y el maíz crecen según luz, agua y fertilidad. El maíz maduro genera tareas de cosecha.
- Las vacas producen leche según salud, estrés, alimentación y disponibilidad de la ordeñadora.
- Los cerdos buscan sombra y lodo; las gallinas ponen huevos.
- Los animales enfermos, heridos o estresados generan tareas de atención y pueden morir si se ignoran.

Hay plantas silvestres cuyo uso no es evidente: fibra para cuerdas, hierbas medicinales, condimentos, verdura nutritiva, plantas que atraen serpientes y plantas repelentes. Se identifican investigándolas con el oficio adecuado (conuquero, veterinario, cocinero o jardinero) o preguntando a un vecino de confianza. Mientras sigan ocultas, el jugador no conoce su efecto.

### Tareas, capacidad y personal

Las tareas surgen del estado de la finca y de eventos: reparar cercas, fumigar, atender animales, desatascar el tractor, drenar lodazales, cosechar, combatir incendios, cazar un tigre, patrullar o retirar una serpiente. Cada tarea tiene prioridad, zona, costo eventual y avance.

- **Capacidad limitada:** solo **3 tareas** pueden ejecutarse al mismo tiempo y la finca admite hasta **8 trabajadores**. Un trabajador no puede hacer dos tareas a la vez.
- **Asignación manual:** el estudiante decide quién hace qué. La interfaz muestra el **éxito estimado** de cada candidato y permite asignar a un trabajador concreto; si nadie cumple los requisitos, lo indica.
- **Asignación automática:** los trabajadores libres toman la tarea de mayor prioridad. Es cómoda, pero puede no coincidir con la estrategia del equipo.
- **Cualificación:** atender animales exige veterinario; fumigar, exterminador; drenar, desatascar o reparar equipos, operador; cazar o patrullar, cazador o vigilante. El investigador de plantas depende de la especie.
- **Herramientas:** machete para desmalezar y cosechar; pala para drenar e incendios; martillo para cercas y equipos; fumigador para plagas. La durabilidad depende del material: madera, hierro o acero.
- **Formación:** solo los peones pueden especializarse en ordeño, operación, veterinaria o exterminio. Mientras estudian no hacen otras tareas; al graduarse suben habilidad y salario. Los especialistas estacionales se contratan y se pueden dar de baja para dejar de pagar su nómina.
- La destreza, la moral y el cansancio afectan la velocidad de ejecución.

### Energía, hambre y descanso

Cada trabajador tiene **energía** y **hambre** de 0 a 100. Trabajar y caminar gastan energía y aumentan el hambre; esperar recupera energía lentamente. El estado físico se ve en la pestaña Personal.

- **Agotamiento:** al llegar a cero de energía, el peón **obliga a descansar**: suelta la tarea (queda libre para otro) y se retira hasta recuperarse. También se puede enviar a descansar manualmente desde Personal.
- **Hambre:** una ración consume **1 verdura o 1 pescado** de la despensa. Si no hay, la comida se compra por **$9** y se registra como gasto de personal. El hambre alta reduce la velocidad y el éxito; el hambre extrema **impide trabajar** hasta que el peón coma.
- **Comer:** los botones **Comer** (por trabajador) y **Dar de comer a quien lo necesite** (toda la tripulación) sirven las raciones. El Resumen avisa cuando la despensa o la energía están en riesgo.
- La velocidad de una tarea depende de la habilidad, la moral, la energía y el hambre; por eso el **éxito estimado** que muestra la interfaz es una guía, no una garantía. Un fallo hace repetir parte del trabajo y baja la moral.
- **Éxito de tarea:** se calcula con habilidad, moral, energía, hambre, estrés climático, cualificación y herramienta. Varía entre un mínimo y un máximo; una tarea fallida no desaparece, solo retrocede y encarece el resultado.

### Inventario y costos

Los insumos se compran por lote y se consumen bajo **FEFO** (*First Expired, First Out*): primero vence, primero sale. Los lotes vencidos se convierten en merma. El precio de los alimentos varía con el mercado.

Toda compra, venta, reparación, nómina y pérdida queda registrada con **partida doble** (cargo y abono en cuentas distintas). La leche se vende al cierre del día si el camión está operativo; si no, se pierde y la merma queda asentada.

### Contabilidad por partida doble

La pestaña **Libros** permite auditar la gestión. Cada hecho económico genera un asiento con su fecha, concepto, categoría (compra, venta, tarea, nómina, misión, evento, merma, crédito, obra, forja, comercio, relación, catástrofe, cierre o evaluación) y sus líneas de **Debe** y **Haber**.

- **Libro diario:** cuaderno con columnas de **Debe** y **Haber**. Cada asiento muestra concepto, fecha, detalle, efecto en caja y todas sus líneas de cargo y abono; la suma del Debe siempre iguala la del Haber.
- **Libro mayor:** sumas y saldos por cuenta (`caja`, `inventario`, `activos`, cuentas por cobrar, ingresos operativos/misiones/otros, gastos operativos/personal/financieros, pérdidas, préstamos, cuentas por pagar, patrimonio, resultados y ganancias/pérdidas acumuladas).
- **Balance de comprobación:** total de cargos contra total de abonos. Si los libros cuadran, la diferencia es cero y la caja del mayor coincide con la caja real.
- **Estado de resultados:** ingresos, gastos y pérdidas, resultado preliminar y resultado del ejercicio.
- **Indicadores:** activo, pasivo, patrimonio, capital de trabajo, liquidez corriente, prueba ácida, endeudamiento, solvencia, margen neto, ROA, ROE y estado `solvente | ajustada | endeudada`.
- El asiento de apertura carga caja, inventario, rebaño y maquinaria contra patrimonio. Las pérdidas por robo, enfermedad, vencimiento o catástrofe van contra `perdidas` y dan de baja el activo correspondiente; las obras, forjas y compras de equipo se reconocen como `activos`.
- Al cerrar el ejercicio se ajusta el inventario físico, se deprecia un 10 % de los activos productivos, se cierran las cuentas de ingreso y gasto contra `resultados` y el saldo final se traslada a `ganancias_perdidas`.
- El libro completo se archiva por ejercicio. En **Libros** se puede abrir cada cierre y consultar su balance, sus indicadores, sus catástrofes, su veredicto y su libro diario.

### Catástrofes y evaluación del administrador

Cada ejercicio puede sufrir **una catástrofe** entre los días 25 y 345: terremoto, inundación, tsunami, huracán, invasión zombi, extraterrestres que roban vacas o dragón. Cada una daña inventario, animales, equipos, obras o cercas, crea tareas de respuesta y deja un asiento de pérdida.

Al cierre, la junta evalúa al administrador con una puntuación de 0 a 100:

- **Condecoración con bono:** gestión sobresaliente; el bono entra en caja como `otros_ingresos`.
- **Cheque de reconocimiento:** gestión aceptable; se deposita en caja.
- **Vale para pagar daños:** gestión deficiente; queda como `cuentas_por_pagar` y no entrega caja en el momento.

El nuevo ejercicio conserva la nómina pendiente, el inventario, la maquinaria y las deudas. El balance final se usa como balance inicial y el libro diario abre con un asiento de apertura por partida doble.

### Nómina y moral

La nómina se acumula cada 15 días. Pagarla a tiempo cuesta dinero, pero sostiene la moral; atrasarla ahorra caja hoy y deteriora el rendimiento, la producción y la permanencia del personal. La moral también sube con reuniones, dietas especiales y capacitaciones, y baja con el exceso de trabajo, el calor, la lluvia y los conflictos.

### Equipos, forja y obras

Tractor, bomba de agua, ordeñadora, camión y picadora tienen integridad y fallas. Mantener preventivamente es barato; reparar es más caro; reponer es la opción más costosa. Un equipo averiado bloquea la actividad asociada (por ejemplo, sin camión no se vende la leche del día).

El herrero forja herramientas y el albañil construye plaza, caney, casa, gallinero, jaulas y corral. Cada obra tiene costo, materiales y días de ejecución, y produce un efecto permanente sobre moral, producción, protección o eficiencia.

### Crédito, trueques y relación vecinal

El banco presta más dinero con mayor interés y vencimiento estricto; los vecinos prestan menos, con interés bajo y trato flexible. La relación vecinal mejora con apoyo y trueques, abarata compras, amplía el crédito local y puede producir regalos. Las ofertas de trueque se renuevan cada pocos días y deben compararse con el precio del pueblo.

### Misiones y amenazas

Las misiones del plan y los eventos proponen objetivos medibles: vender leche, completar tareas, reparar equipos, irrigar, atender animales, pagar nómina, resolver amenazas o identificar plantas. Cada misión tiene plazo, recompensa, penalidad y efecto sobre la moral. Las amenazas —tigre, cuatreros o serpiente— aparecen con su propio plazo y exigen contratar al especialista adecuado; si vencen, cuestan dinero, moral y, en algunos casos, animales.

### Eventos aleatorios

Dependiendo de la temporada, el clima y el estado de la finca pueden ocurrir: lluvias torrenciales, sequías, inundaciones, incendios, plagas, maleza, peleas de animales, fauna silvestre, cuatreros, robo de insumos, tractor atascado, enfermedades, floración/rebrote y aparición de animales peligrosos. Algunos eventos crean tareas; otros solo dejan daños o pérdidas que hay que detectar en el Resumen y el Registro.

---

## 5. Las cuatro funciones administrativas

| Función | Dónde se practica en el juego |
|---|---|
| **Planificar** | Leer el pronóstico, decidir si comprar alimento antes de la sequía, programar la rotación de potreros, prever la nómina y el mantenimiento, elegir prioridades y aceptar misiones alcanzables. |
| **Organizar** | Asignar tareas según capacidad, cualificación, herramienta y protección; administrar lotes FEFO; distribuir el rebaño; decidir qué obra, forja o equipo atender primero. |
| **Dirigir** | Pagar a tiempo, convocar reuniones, capacitar, elegir la dieta, **alimentar y dar descanso al personal**, contratar especialistas y dar de baja contratos temporales, gestionar la moral y comunicar prioridades. |
| **Controlar** | Comparar caja, producción y merma; revisar tareas vencidas, integridad de equipos, maleza, riesgo de serpientes, avance de misiones, deudas, **energía/hambre de la tripulación** y alertas; auditar los libros contables y usar el reporte final para explicar resultados. |

La tensión central es que **siempre hay algo que hacer** y los recursos son limitados: cada decisión compite con otra. El juego no premia la acción aislada, sino la coherencia entre lo que se planea, se organiza, se dirige y se controla. Una decisión barata hoy puede volverse cara mañana: ahorrar en protección, mantenimiento, capacitación o relación vecinal tiene consecuencias visibles.

---

## 6. Reporte final y calificación

Al completar los 15–20 ejercicios, o si la partida termina antes por insolvencia, abandono del personal o pérdida total del rebaño, se abre un reporte con:

- Calificación **A/B/C/D**, puntaje, ejercicio alcanzado y días transcurridos.
- Caja final, resultado del último ejercicio, situación financiera, prueba ácida, moral promedio, leche vendida, tareas, merma, incidentes, animales perdidos y nóminas atrasadas.
- **Evaluación final del administrador:** condecoraciones, cheques, vales, catástrofes y pérdida acumulada por catástrofes.
- **Estado financiero final:** activo, pasivo, patrimonio, capital de trabajo, liquidez, prueba ácida, endeudamiento, solvencia, margen neto, ROA, ROE y estado financiero.
- **Ejercicios archivados:** cada cierre con su resultado, su estado y su veredicto; el libro diario completo queda consultable en Libros.
- Indicadores operativos: misiones cumplidas/fallidas, ingresos y penalidades, amenazas resueltas, contrataciones, capacitaciones, obras, herramientas forjadas/rotas, cosechas de conuco, pesca, préstamos, intereses, deudas vencidas, trueques, ahorro, relación vecinal, plantas identificadas, incidentes por falta de protección, raciones servidas, comidas compradas, agotamientos y tareas fallidas.
- Lectura de la partida con observaciones automáticas (positivas y negativas).
- Gráfico de evolución de la caja del último ejercicio.

El puntaje conserva la fórmula original: caja final, leche vendida, tareas completadas, merma, moral, incidentes, atrasos de nómina, tareas pendientes y un bono por completar la partida. Los indicadores contables y operativos nuevos son informativos y no alteran esa fórmula. Umbrales actuales:

| Calificación | Puntaje |
|---|---|
| **A** | 2.400 o más |
| **B** | 1.900 – 2.399 |
| **C** | 1.400 – 1.899 |
| **D** | Menos de 1.400 |

El reporte es el insumo principal para el *post-mortem* en clase: no se discute solo “gané o perdí”, sino **qué decisiones explican el resultado**.

---

## 7. Guía de uso en el aula

Propuesta para una sesión de 90–120 minutos. Una partida completa de 15–20 ejercicios es larga; en clase conviene jugar uno o dos ejercicios, analizar el primer cierre y usar la consola docente para demostrar el reporte final.

1. **Contexto (10 min).** Presentar la UPA, el objetivo, el ciclo fiscal y las cuatro funciones administrativas. Entregar una hoja de registro de decisiones.
2. **Demostración (5 min).** Proyectar el mapa, abrir cada pestaña y mostrar una tarea, una compra, el pago de nómina y un asiento con Debe/Haber.
3. **Juego por equipos (40–50 min).** Equipos de 2–3 estudiantes, una laptop por equipo, velocidad 4x. Cada equipo designa un operador y un secretario que anota: ejercicio, día, decisión, costo y razón.
4. **Cierre individual (5 min).** Cada estudiante escribe las tres decisiones que más impactaron el resultado y una que repetiría o cambiaría.
5. **Post-mortem (20 min).** Proyectar 2–3 reportes o cierres de ejercicio. Comparar resultado, liquidez, deuda, merma, moral y nóminas atrasadas. Preguntar: ¿qué se planeó?, ¿qué se improvisó?, ¿qué señal de control se ignoró?, ¿qué haría sostenible la finca en el siguiente ejercicio?

Sugerencias de dinámica:

- **Partida guiada**: todo el grupo juega la misma partida proyectada; las decisiones se votan y el docente opera.
- **Competencia entre equipos**: misma versión y misma semilla si se desea comparación justa (ver sección 8).
- **Roles rotativos**: planificador, jefe de personal, responsable de inventario y controlador; cada 15 días cambian de rol.
- **Restricción pedagógica**: prohibido pagar la nómina en los primeros 15 días, o prohibido comprar insumos hasta el día 5, para forzar el análisis de consecuencias.
- **Cierre anticipado de demostración**: usar la consola de desarrollo para disparar una catástrofe o cerrar la partida sin esperar los 365 días.
- **Informe escrito**: cada equipo entrega un breve informe con diagnóstico, decisiones, resultados y recomendaciones.

Preguntas de discusión recomendadas:

1. ¿Qué alerta apareció primero y cuándo se atendió?
2. ¿Se priorizó la producción o la sostenibilidad? ¿Cómo se nota en el reporte?
3. ¿Qué costo tuvo ahorrar en mantenimiento, protección, capacitación o nómina?
4. ¿Qué decisiones fueron reactivas y cuáles preventivas?
5. ¿Qué indicador usaría para decidir la rotación del rebaño en el próximo ejercicio?
6. ¿Valió la pena contratar especialistas temporales o era mejor capacitar a un peón? ¿Cómo se refleja en el costo de personal?
7. ¿Qué misión aceptaron y cuál ignoraron? ¿La recompensa justificaba el riesgo de la penalidad?
8. ¿Qué planta silvestre investigaron primero y por qué? ¿Qué se pierde cuando no se conoce el campo?
9. ¿El crédito resolvió un problema real o solo trasladó la presión al futuro?
10. ¿Qué decisión mejoró la relación vecinal y qué efecto tuvo en precios, trueques o regalos?
11. ¿Cómo afectaron el hambre y el agotamiento a las tareas? ¿Se anticipó la compra de comida o se pagó la ración fuera de la finca?
12. ¿Qué muestra el balance de comprobación? ¿Sirve para detectar una pérdida que no pasó por caja?

---

## 8. Ajustes para el docente

Casi todo el balance está centralizado en archivos pequeños y legibles:

- `src/config.ts`: duración del día, `FISCAL_DAYS`, `MIN_EXERCISES`, `MAX_EXERCISES`, caja inicial, precios, insumos, equipos, trabajadores, cualificaciones, plantas, obras, herramientas, misiones, catástrofes, evaluación y **constantes de energía, hambre y éxito de tareas**.
- `src/game.ts`: reglas de producción, consumo, costos, tareas, capacidad, protección, crédito, relación vecinal, nómina, **energía/hambre, alimentación, descanso, éxito de tareas, cierre fiscal, catástrofes, evaluación y fórmula de puntaje**.
- `src/systems.ts`: asientos de partida doble, saldos, archivo de ejercicios e indicadores financieros.
- `src/missions.ts`: generación de misiones del plan y de eventos.
- `src/events.ts`: frecuencia y gravedad de los eventos aleatorios, incluidos tigres, cuatreros y serpientes.
- `src/map.ts`: tamaño del mapa, zonas, potreros, corrales y cultivos.
- `src/render.ts`: dibujo procedural, cámara y clima.

Para acortar la partida, reduce `MIN_EXERCISES`/`MAX_EXERCISES` o `FISCAL_DAYS`; para un día más rápido, reduce `DAY_SECONDS`; para más presión financiera, baja `START_CASH` o sube los sueldos. Si modificas la fórmula de puntaje en `endGame()`, revisa también los umbrales A/B/C/D y actualiza la tabla de este README. La fórmula de las versiones anteriores no debe cambiarse si se comparan resultados entre grupos.

En modo desarrollo (`npm run dev`) existe una consola de depuración disponible como `window.__UPA__` con `{ game, renderer, hud }`. Sirve para demostraciones y pruebas; **no está disponible en la compilación de producción**. Ejemplos:

```js
// Cerrar la partida de demostración
window.__UPA__.game.endGame('Demostración docente', true)

// Disparar una catástrofe concreta
window.__UPA__.game.triggerCatastrophe('terremoto')

// Inspeccionar el cierre más reciente
window.__UPA__.game.lastClose
```

---

## 9. Arquitectura y rendimiento

- **Vite + TypeScript + Canvas 2D**, sin dependencias de arte ni motores externos.
- Simulación de paso fijo (0,25 s de juego) independiente del render.
- Estado del mapa en arrays tipados; terreno y elementos estáticos se dibujan en canvases fuera de pantalla.
- Actualización visual por tiles “sucios” y partículas de clima en espacio de pantalla, no en coordenadas de mundo.
- HUD en DOM actualizado a baja frecuencia para no competir con el render; el panel activo se redibuja cada 0,6 s.
- El estado y la lógica están separados del dibujo: `Game` orquesta los sistemas; `Renderer` solo lee estado; `HUD` solo presenta y despacha acciones.
- El reporte guarda estadísticas operativas adicionales sin cambiar la fórmula de calificación.

Archivos principales:

```text
index.html          Estructura del HUD, pestañas, flash de decisiones y modales
src/main.ts         Arranque, bucle rAF, atajos, pausa por visibilidad y hook DEV
src/config.ts       Constantes, insumos, equipos, oficios, plantas, obras y misiones
src/types.ts        Tipos y enums compartidos
src/core.ts         RNG, formato y utilidades de tiempo
src/map.ts          Construcción del mapa, zonas y consultas de terreno
src/systems.ts      Clima, inventario FEFO, finanzas de partida doble, equipos y etiquetas
src/game.ts         Estado central, simulación, tareas, acciones y reporte
src/missions.ts     Misiones del plan y misiones disparadas por eventos
src/events.ts       Eventos aleatorios ponderados y amenazas con plazo
src/render.ts       Cámara, terreno, entidades, clima y dibujo procedural
src/ui.ts           Paneles, tarjetas, decisiones, libros contables, modales y acciones
src/style.css       Tema visual y diseño responsivo
```

---

## 10. Alcance y limitaciones

Este es un **prototipo educativo**, no un modelo agronómico validado. Simplifica la fisiología vegetal, la nutrición animal, los mercados y la dinámica laboral para que las decisiones sean legibles en una clase.

- Una sola finca y un solo escenario; no hay guardado/carga de partidas.
- Sin multijugador ni sincronización entre equipos.
- Diseñado para ratón y teclado en escritorio; el diseño se adapta a pantallas menores, pero no está optimizado para táctil.
- Los eventos y las catástrofes son probabilísticos: dos partidas pueden diferir aunque se tomen decisiones similares. Eso es parte del ejercicio, pero conviene discutirlo antes de comparar puntajes.
- Una partida completa de 15–20 ejercicios puede durar varias horas a 4x. Para el aula es preferible jugar por bloques de uno o dos ejercicios, usar la semilla común y comparar cierres parciales.
- La contabilidad es didáctica: usa cuentas agregadas y estimaciones de valor en libros para animales, obras y equipos, no un catálogo fiscal real.

Para una comparación justa entre equipos, se puede fijar la semilla en la creación de `Game` (por ejemplo, `new Game(0x5eed1234)` en `src/main.ts`) y usar la misma para todos. Si se deja sin argumento, cada partida usa una semilla distinta.

---

## 11. Solución de problemas

- **El puerto 5173 está ocupado**: Vite elegirá otro puerto; usa la URL que imprima en consola.
- **Error de versión de Node al instalar**: actualiza a Node 20.19+ o 22.12+.
- **La página queda en blanco**: revisa la consola del navegador; suele ser una extensión o un bloqueo de módulos. Sirve siempre por `npm run dev` o `npm run preview`, no con `file://`.
- **El juego se pausa solo**: al cambiar de pestaña o minimizar, la simulación se detiene para no perder días. Vuelve a la pestaña y continúa.
- **La partida terminó antes de tiempo**: revisa el Registro; probablemente hubo insolvencia, renuncias masivas o pérdida total del rebaño.
- **El juego se quedó en pausa al cerrar un ejercicio**: es intencional. Revisa el balance de cierre en el modal y pulsa **Continuar al ejercicio siguiente**.
- **El balance de comprobación no cuadra**: revisa el asiento señalado en Libros; la columna Debe debe igualar la columna Haber. En modo desarrollo puedes inspeccionar `window.__UPA__.game.finance.entries`.
- **Una catástrofe no aparece**: no ocurre en todos los ejercicios. La probabilidad es del 62 % por ejercicio y solo se sortea entre los días 25 y 345.
- **La partida es muy larga**: reduce `FISCAL_DAYS`, `MIN_EXERCISES` o `MAX_EXERCISES` para una demostración, o usa `window.__UPA__.game.endGame()` en desarrollo.

---

## 12. Referencias e inspiración

El archivo [`INSPIRACION.md`](INSPIRACION.md) resume proyectos públicos de GitHub revisados como referencia (simuladores de granja, juegos de gestión y proyectos educativos), con ideas priorizadas para evolucionar la UPA: histórico de precios, guardado local, objetivos escalonados, documentación de arquitectura y más.
