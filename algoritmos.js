/**
 * algoritmos.js
 * Implementaciones puras (sin dependencias de UI) de:
 *   - Dijkstra       O(n²) con matriz de adyacencia
 *   - Floyd-Warshall O(n³) con matriz de adyacencia
 *
 * Ambas funciones retornan estructuras con pasos intermedios
 * para permitir animación paso a paso en la UI.
 */

const INF = Infinity;

// ─── Dijkstra ────────────────────────────────────────────────────────────────

/**
 * Algoritmo de Dijkstra desde un nodo origen.
 *
 * @param {number[][]} matriz  - Matriz de adyacencia n×n (0 en diagonal, INF si no hay arista).
 * @param {number}     origenIdx - Índice del nodo origen en la matriz.
 * @returns {{
 *   distancias: number[],
 *   predecesores: (number|null)[],
 *   pasos: Array<{
 *     visitados: boolean[],
 *     distancias: number[],
 *     nodoActual: number,
 *     descripcion: string
 *   }>
 * }}
 */
function dijkstra(matriz, origenIdx) {
  const n = matriz.length;
  const distancias  = Array(n).fill(INF);
  const predecesores = Array(n).fill(null);
  const visitado    = Array(n).fill(false);
  const pasos       = [];

  distancias[origenIdx] = 0;

  for (let iter = 0; iter < n; iter++) {
    // Elegir el nodo no visitado con menor distancia tentativa
    let u = -1;
    for (let i = 0; i < n; i++) {
      if (!visitado[i] && (u === -1 || distancias[i] < distancias[u])) {
        u = i;
      }
    }

    if (u === -1 || distancias[u] === INF) break; // Nodos inalcanzables restantes

    visitado[u] = true;

    pasos.push({
      visitados:   [...visitado],
      distancias:  [...distancias],
      predecesores: [...predecesores],
      nodoActual:  u,
      descripcion: `Visitar nodo ${u} · distancia actual: ${distancias[u]}`,
    });

    // Relajar aristas salientes de u
    for (let v = 0; v < n; v++) {
      if (!visitado[v] && matriz[u][v] !== INF) {
        const nuevaDist = distancias[u] + matriz[u][v];
        if (nuevaDist < distancias[v]) {
          distancias[v]   = nuevaDist;
          predecesores[v] = u;

          pasos.push({
            visitados:    [...visitado],
            distancias:   [...distancias],
            predecesores: [...predecesores],
            nodoActual:   u,
            aristaRelajada: [u, v],
            descripcion:  `Relajar arista ${u}→${v}: nueva distancia ${nuevaDist}`,
          });
        }
      }
    }
  }

  return { distancias, predecesores, pasos };
}

// ─── Floyd-Warshall ──────────────────────────────────────────────────────────

/**
 * Algoritmo de Floyd-Warshall: rutas mínimas entre todos los pares.
 *
 * @param {number[][]} matriz - Matriz de adyacencia n×n.
 * @returns {{
 *   distancias: number[][],
 *   predecesores: (number|null)[][],
 *   pasos: Array<{
 *     k: number,
 *     i: number,
 *     j: number,
 *     mejora: boolean,
 *     descripcion: string
 *   }>
 * }}
 */
function floydWarshall(matriz) {
  const n = matriz.length;

  // Clonar la matriz inicial como punto de partida
  const dist = matriz.map((fila) => [...fila]);
  const pred = Array.from({ length: n }, (_, i) =>
    Array.from({ length: n }, (_, j) => (matriz[i][j] !== INF && i !== j ? i : null))
  );
  const next = Array.from({ length: n }, (_, i) =>
    Array.from({ length: n }, (_, j) => (matriz[i][j] !== INF || i === j ? j : null))
  );
  const pasos = [];

  for (let k = 0; k < n; k++) {
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        if (dist[i][k] === INF || dist[k][j] === INF) continue;
        const nueva = dist[i][k] + dist[k][j];
        if (nueva < dist[i][j]) {
          dist[i][j] = nueva;
          pred[i][j] = pred[k][j];
          next[i][j] = next[i][k];
          pasos.push({
            k, i, j,
            mejora: true,
            nuevaDistancia: nueva,
            descripcion: `k=${k}: dist[${i}][${j}] mejorada a ${nueva} (via ${k})`,
          });
        }
      }
    }
    pasos.push({
      k, i: null, j: null,
      mejora: false,
      descripcion: `Iteración con nodo intermedio k=${k} completada.`,
      snapshotDist: dist.map((r) => [...r]),
      snapshotNext: next.map((r) => [...r]),
    });
  }

  return { distancias: dist, predecesores: pred, recorridos: next, pasos };
}

// ─── Utilidades de reconstrucción ────────────────────────────────────────────

/**
 * Reconstruye la ruta desde el origen hasta el destino usando el vector de predecesores de Dijkstra.
 * @param {(number|null)[]} predecesores
 * @param {number} origenIdx
 * @param {number} destinoIdx
 * @returns {number[] | null} Array de índices del camino, o null si no existe.
 */
function reconstruirRutaDijkstra(predecesores, origenIdx, destinoIdx) {
  if (predecesores[destinoIdx] === null && destinoIdx !== origenIdx) return null;

  const ruta = [];
  let actual = destinoIdx;
  while (actual !== null) {
    ruta.unshift(actual);
    if (actual === origenIdx) break;
    actual = predecesores[actual];
    if (actual === undefined) return null; // ciclo o error
  }
  return ruta[0] === origenIdx ? ruta : null;
}

/**
 * Reconstruye la ruta entre i y j usando la matriz de predecesores de Floyd-Warshall.
 * @param {(number|null)[][]} pred
 * @param {number} i - Índice de origen.
 * @param {number} j - Índice de destino.
 * @returns {number[] | null}
 */
function reconstruirRutaFloyd(pred, i, j) {
  if (pred[i][j] === null && i !== j) return null;

  const ruta = [j];
  let actual = j;
  const visitados = new Set([j]);

  while (actual !== i) {
    actual = pred[i][actual];
    if (actual === null || actual === undefined) return null;
    if (visitados.has(actual)) return null; // Ciclo detectado
    visitados.add(actual);
    ruta.unshift(actual);
  }

  return ruta;
}
