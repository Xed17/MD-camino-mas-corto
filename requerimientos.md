# Proyecto: Simulador Web de Rutas Más Cortas en Grafos

Este proyecto consiste en el desarrollo de una aplicación web interactiva (Simulador) centrada en el estudio y aplicación de algoritmos para la ruta más corta en un grafo. La herramienta está diseñada para operar íntegramente en el lado del cliente (navegador web), permitiendo a los usuarios dibujar nodos y arcos de manera visual para resolver problemas de optimización de rutas.

---

## Objetivos del Proyecto

- Definir el concepto de camino o ruta más corta en un grafo computacional.

- Calcular el camino mínimo desde un vértice específico hacia el resto de los vértices.

- Determinar de manera programática si existe un camino válido entre cualquier par de vértices de un grafo.

- Resolver problemas propuestos a través de la implementación interactiva de soluciones haciendo uso de grafos.

- Implementar el algoritmo de Dijkstra en un entorno de desarrollo cliente.

- Implementar el algoritmo de Floyd-Warshall como método alternativo para la resolución de rutas óptimas.

---

## Introducción Teórica

Existen numerosos problemas de la vida real que se pueden formular matemáticamente en términos de grafos. Ejemplos de ello son encontrar las rutas de menor longitud entre dos puntos geográficos, calcular el camino más rápido en una red de transporte o planificar la llegada de un flujo máximo desde una fuente hacia una urbanización.

### El Camino Más Corto

Cuando se trabaja con grafos dirigidos que están etiquetados o ponderados con factores de peso no negativos, es frecuente buscar el camino más corto entre dos vértices. Esto significa encontrar la ruta que permita llegar desde un vértice origen a un vértice destino recorriendo la menor distancia o asumiendo el menor costo posible.

Para calcular este costo, los algoritmos utilizan una matriz de adyacencia etiquetada, también conocida como matriz de distancias o matriz de costos. En esta matriz se suele utilizar la siguiente notación matemática:

- $M[i,j]=0$ si $i=j$.

- Se asigna el costo o peso de la arista para ir del vértice i al vértice j.

- Se asigna un valor inalcanzable (por ejemplo, infinito o un número muy alto) si no existe un camino directo.

### Algoritmo de Dijkstra

Fue diseñado por el científico holandés Edsger Wybe Dijkstra en 1959. Es un algoritmo eficiente de complejidad $O(n^{2})$ (donde "n" es el número de vértices) que sirve para encontrar el camino de coste mínimo desde un nodo origen a todos los demás nodos del grafo.

Condiciones para aplicar Dijkstra:

- Las aristas deben tener un peso no negativo.

- El grafo debe ser obligatoriamente dirigido y ponderado.

---

## Análisis y Requerimientos del Simulador

El software deberá construirse como una interfaz gráfica intuitiva donde el usuario tenga control total sobre la topología del problema.

Los requerimientos funcionales principales son:

- **Construcción Visual:** El usuario debe poder agregar (dibujar) dinámicamente los nodos y arcos que forman el dígrafo al cual se le aplicarán los cálculos.

- **Selección de Origen:** Se debe preguntar al usuario cuál será el nodo inicial para determinar la ruta más corta hacia el resto de los nodos del dígrafo.

- **Elección de Algoritmo:** El sistema debe contar con un menú de opciones donde el usuario seleccione con qué método desea encontrar la ruta más corta.

- **Método A:** Algoritmo Dijkstra.

- **Método B:** Algoritmo Floyd-Warshall.

---

## Stack Tecnológico Seleccionado

Para garantizar la máxima interactividad, fluidez y compatibilidad sin requerir instalaciones por parte del usuario, el proyecto se construirá utilizando tecnologías web estándar (Frontend) operando en el lado del cliente (Client-side rendering).

| Tecnología                       | Rol en el Proyecto                                                                                                                                                    |
| -------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **HTML5 / CSS3**                 | Estructuración del diseño, paneles de menú y la capa visual general de la aplicación.                                                                                 |
| **Vanilla JavaScript (JS Puro)** | Lenguaje central para manejar la lógica del cliente, las matrices matemáticas, los eventos y el procesamiento de los algoritmos de Dijkstra y Floyd-Warshall.         |
| **Vis-Network / Cytoscape.js**   | Librería de renderizado a través de CDN. Se encargará exclusivamente del entorno gráfico (dibujar círculos, conectar flechas, gestionar físicas de arrastre y clics). |

---

## Arquitectura y Flujo de Trabajo

1. **Inicialización:** El navegador carga la estructura base (`index.html`), aplicando los estilos visuales (`estilos.css`) y montando un lienzo (Canvas) a través de la librería gráfica.
2. **Interacción de Entrada:** Mediante eventos capturados por JavaScript puro (`app.js`), el usuario hace clics en el lienzo para generar vértices y arrastra conexiones para formar arcos dirigidos.
3. **Captura de Pesos:** Por cada conexión creada, el sistema solicita al usuario asignar un valor numérico real (peso no negativo).
4. **Generación de Matriz:** En segundo plano, JavaScript construye y actualiza dinámicamente la matriz de adyacencia (costos).
5. **Ejecución del Motor Matemático:** A través de un menú lateral interactivo, el usuario establece su nodo de origen y selecciona su motor de resolución (Dijkstra o Floyd-Warshall).
6. **Respuesta Visual:** El algoritmo procesa la matriz en memoria, y envía instrucciones a la librería gráfica para destacar y colorear la ruta óptima directamente sobre el lienzo del usuario.
