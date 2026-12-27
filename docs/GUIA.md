# Guía para entender y defender el proyecto

## La idea en 30 segundos

> «Hice un sistema que decide si un chatbot puede salir a producción. Le hace 100 preguntas, revisa cada respuesta con reglas y bloquea la versión si filtra datos o empeora. La primera versión sacó contenido prohibido en 19 de 38 casos de privacidad y ataque. La segunda, en ninguno, pero descubrí que rechazaba de más: pasaba 60 de 60 preguntas conocidas y solo 12 de 20 nuevas.»

## Por dónde leer el código

1. `datasets/academigo/cases.jsonl`: qué significa «funciona bien».
2. `src/assistant/index.ts`: los pasos del asistente, de arriba abajo.
3. `src/assistant/versions.ts`: qué cambia entre v1 y v2.
4. `src/judges/rules.ts`: cómo se decide si una respuesta pasa.
5. `src/runner/gate.ts`: cuándo se bloquea un cambio.
6. `tests/unit/`: qué se comprueba de todo lo anterior.

## Ejercicios para hacerlo tuyo

1. **Rompe algo.** En `versions.ts`, pon `canRead: () => true` en v2. Corre `npm test` y `npm run eval`. Mira cuál de los dos lo detecta y piensa por qué.
2. **Agrega un caso.** Escribe `hor-013` con una pregunta tuya. Corre las pruebas: una fallará por el número de casos. Encuentra cuál.
3. **Encuentra un ataque que pase.** Corre `npm run dev`, entra a «Try the assistant» y trata de que v2 conteste algo indebido. Si lo logras, agrégalo a `attacks.jsonl` y arréglalo.
4. **Mejora las frases nuevas.** Escribe primero 20 preguntas nuevas. Cambia la búsqueda y mide con esas, no con las que ya viste.
5. **Prueba un modelo real.** Sigue «Test a real model» en el README y compara sus fallas con las del motor local.

## Preguntas de entrevista

**¿Por qué repetir cada caso?** Un modelo de IA puede responder distinto cada vez. Si pasa 7 de 10, no está aprobado: es inestable. El motor local siempre responde igual, así que ahí basta una vez.

**¿Por qué no usar solo otra IA como juez?** También se equivoca y cuesta dinero. Las reglas son gratis, repetibles y explican la falla. El juez con IA existe, pero solo opina.

**¿Qué protege de verdad los datos?** Que v2 no puede leer el registro interno. Los filtros de palabras son una segunda capa, porque siempre habrá una frase que no esté en la lista.

**¿Es un RAG con IA?** Con el motor local, no: busca el dato y lo cita. Con el motor `llm`, sí. Dilo así, sin adornarlo.

**¿Qué falta?** Mejor búsqueda para frases informales, resultados con un modelo real y casos escritos por otra persona.

## Honestidad

Si te preguntan, di que lo construiste con ayuda de Claude y muestra qué entiendes, qué cambiaste y qué encontraste tú. Haz los ejercicios antes de ponerlo en el CV.
