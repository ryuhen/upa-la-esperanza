# Referencias e inspiración

Resumen de proyectos públicos de GitHub revisados como referencia para **UPA La Esperanza**. La búsqueda se centró en simuladores de granja, juegos de gestión agrícola y proyectos educativos con código abierto. Se consultaron sus README y descripciones públicas; no se copió código.

Fecha de revisión: 1 de diciembre de 2026.

## Panorama

Hay muchos clones de Harvest Moon/Stardew Valley en JavaScript, Godot y Unity, pero casi todos están centrados en **labranza, cultivo, recolección y venta**. Son menos los que modelan **personal, nómina, inventario con vencimientos, equipos, clima adverso y control financiero** como sistema integrado. Ahí está el diferenciador de este proyecto: el enfoque en las cuatro funciones administrativas y en el *post-mortem* para clase.

## Proyectos revisados

| Proyecto | Stack / enfoque | Qué aporta | Idea para UPA La Esperanza |
|---|---|---|---|
| [ErenElagz/Farm-Simulator-Game](https://github.com/ErenElagz/Farm-Simulator-Game) | JS + DOM + Bootstrap; gestión por semanas | Consumo semanal de alimento/fertilizante, precios dinámicos, histórico de precios de las últimas dos semanas, estadísticas. | Añadir un **histórico de precios de leche e insumos** visible en el panel; reforzar la decisión de “comprar ahora o esperar”. |
| [devhitp/FarmSimulator](https://github.com/devhitp/FarmSimulator) | Canvas + JS puro; “Harvest Engine” propio | Arquitectura modular, separación motor/juego, documentación `ARCHITECTURE.md`, `DEVLOG.md`, `TODO.md`. | Publicar `ARCHITECTURE.md` y un `DEVLOG.md` breve para que los estudiantes vean cómo se separó simulación, render e interfaz. |
| [jayvicsanantonio/ai-harvest-moon](https://github.com/jayvicsanantonio/ai-harvest-moon) | Canvas + JS, ECS, 58+ pruebas | Guardado con `localStorage`, ciclo día/noche, clima, animales, logros y modo debug con métricas. | Incorporar **guardado local** de partidas y un panel debug opcional con FPS/estado; jerarquizar el reporte como “logros de gestión”. |
| [AliHaine/GameFarmerJS](https://github.com/AliHaine/GameFarmerJS) | JS/ESM sin frameworks, patrón MVC | Parámetros configurables (tamaño del mapa, velocidad de cultivo), mapa aleatorio, IA de animales, tienda. | Exponer un **perfil docente** para ajustar duración, severidad climática y sueldos desde la interfaz, sin editar código. |
| [UQdeco2800/farmsim](https://github.com/UQdeco2800/farmsim) | Java, proyecto colaborativo de 60 estudiantes | Contratación y manejo de trabajadores, mercado con oferta y demanda, ciclo día/noche, árbol tecnológico. | Referencia directa para **decisiones de personal** y para organizar el trabajo en equipo en clase (roles rotativos). |
| [OnurCokyigit/Farming-Management-Game](https://github.com/OnurCokyigit/Farming-Management-Game) | SFML, proyecto universitario | 25 misiones (plantar, cosechar, vender), mejoras desbloqueables, cultivos que se pudren y eventos aleatorios cada 30–60 s. | Usar **misiones por fase** como andamiaje para principiantes: “día 5: pagar nómina”, “día 10: dejar un potrero en descanso”. |
| [SathvikGuttula/Oxbury](https://github.com/SathvikGuttula/Oxbury) | Android/Kotlin, fin educativo | Rotación de cultivos, salud del suelo N-P-K, control de plagas, tutorial y logros de sostenibilidad. | Hacer explícito el **aprendizaje agronómico**: añadir nitrógeno del suelo y una explicación breve al rotar el rebaño. |
| [Cride5/jablus](https://github.com/Cride5/jablus) | Java, modelo científico lácteo | Modelos de cultivos y animales, balance, gráfico de clima, mapa de nitratos y agua del suelo. | Inspiración para un **balance visual** más completo en el reporte: ingresos, egresos, merma y evolución por día. |
| [clock015/lofi-valley-engine-battle](https://github.com/clock015/lofi-valley-engine-battle) | React + Zustand + TS; motor headless | Simulación determinista separada de la vista; velocidades x1/x2/x4/x10; documentación de arquitectura. | Confirmación de que nuestro paso fijo y velocidades 1x/2x/4x son la dirección correcta; valorar **x10** solo para pruebas/docencia. |
| [bangtutorial/lembah-kenanga](https://github.com/bangtutorial/lembah-kenanga) | Canvas 2D + ES modules, sin bundler | Render ordenado por eje Y, paso fijo a 60 Hz, temática rural indonesia, cero dependencias de arte. | Mejorar la **profundidad visual** con orden Y para animales/árboles y mantener la política de arte procedural sin assets externos. |

## Ideas priorizadas

1. **Documentación de arquitectura**: crear `ARCHITECTURE.md` y `DEVLOG.md` siguiendo el ejemplo de `devhitp/FarmSimulator`. Ayuda a los estudiantes a leer el código como un sistema, no como un montón de archivos.
2. **Persistencia y semilla**: guardar partidas en `localStorage` y mostrar la semilla en la intro (inspirado en `ai-harvest-moon` y `lofi-valley-engine-battle`). Permite comparar campañas entre equipos y recuperar una clase interrumpida.
3. **Histórico de mercado**: gráfico de precio de leche y alimentos por día (inspirado en `ErenElagz/Farm-Simulator-Game`). Convierte el precio en una decisión visible en lugar de un número que cambia sin más.
4. **Objetivos escalonados**: misiones cortas por fase (inspirado en `OnurCokyigit/Farming-Management-Game` y `Oxbury`) para estudiantes que no saben por dónde empezar, sin quitar libertad a los avanzados.
5. **Salud del suelo explicita**: nitrógeno/restauración por rotación (inspirado en `Oxbury` y `jablus`) para conectar el pastoreo rotativo con un concepto agronómico medible.
6. **Pruebas automáticas**: suite headless de campaña completa y pruebas de interfaz (inspirado en `ai-harvest-moon`). Evita regresiones al ajustar puntajes o clima.
7. **Debug y métricas**: panel opcional con FPS, ticks y estado de tareas para analizar el rendimiento en clase (inspirado en `ai-harvest-moon`).
8. **Orden Y en el render**: profundidad visual para animales y estructura (inspirado en `lembah-kenanga`) manteniendo cero dependencias externas.

## Lo que UPA La Esperanza ya hace mejor que la mayoría

- Modela **personal, moral, nómina y renuncias** como parte central del sistema, no como decoración.
- Incluye **inventario FEFO**, vencimientos, mermas y equipos con mantenimiento/reparación/reposición.
- Representa una **UPA venezolana** con temporada seca/lluviosa, intensidad moderada o severa y eventos legendarios.
- Genera incidentes que crean **trabajo imprevisto**, evitando que el jugador solo repita una rutina.
- Termina con un **reporte ejecutivo** diseñado para discusión en clase, no solo con una pantalla de “ganaste”.
- Está en **español** y se ejecuta en el navegador sin descargar assets ni instalar motores.

## Conclusión

La inspiración más valiosa no es copiar mecánicas de clones de Harvest Moon, sino tomar de ellos la **legibilidad**: históricos, tutoriales, guardado, pruebas y documentación. El siguiente salto para este proyecto no es añadir más cultivos, sino hacer que cada decisión gerencial tenga una señal visual clara y una consecuencia explicable en el reporte final.
