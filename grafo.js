/**
 * grafo.js
 * Modelo de datos para un dígrafo ponderado.
 * Gestiona nodos, aristas dirigidas y la matriz de adyacencia (costos).
 */

const INFINITO = Infinity;

class Grafo {
  constructor() {
    /** @type {Map<string, {id: string, label: string}>} */
    this.nodos = new Map();

    /** @type {Map<string, {id: string, origen: string, destino: string, peso: number}>} */
    this.aristas = new Map();

    /** @type {string[]} Orden de IDs para indexar la matriz */
    this._orden = [];
  }

  // ─── Nodos ───────────────────────────────────────────────────────────────

  /**
   * Agrega un nodo al grafo.
   * @param {string} id  - Identificador único del nodo.
   * @param {string} label - Etiqueta visible (ej. "A", "1").
   */
  agregarNodo(id, label) {
    if (this.nodos.has(id)) throw new Error(`El nodo "${id}" ya existe.`);
    this.nodos.set(id, { id, label });
    this._orden.push(id);
  }

  /**
   * Elimina un nodo y todas sus aristas incidentes.
   * @param {string} id
   */
  eliminarNodo(id) {
    if (!this.nodos.has(id)) throw new Error(`El nodo "${id}" no existe.`);
    this.nodos.delete(id);
    this._orden = this._orden.filter((n) => n !== id);
    // Eliminar aristas que involucren el nodo
    for (const [aid, arista] of this.aristas) {
      if (arista.origen === id || arista.destino === id) {
        this.aristas.delete(aid);
      }
    }
  }

  // ─── Aristas ─────────────────────────────────────────────────────────────

  /**
   * Agrega una arista dirigida con peso.
   * @param {string} id     - Identificador único de la arista.
   * @param {string} origen
   * @param {string} destino
   * @param {number} peso   - Debe ser >= 0.
   */
  agregarArista(id, origen, destino, peso) {
    if (!this.nodos.has(origen))  throw new Error(`Nodo origen "${origen}" no existe.`);
    if (!this.nodos.has(destino)) throw new Error(`Nodo destino "${destino}" no existe.`);
    if (origen === destino)       throw new Error("No se permiten aristas reflexivas (self-loops).");
    if (peso < 0)                 throw new Error("El peso de una arista no puede ser negativo.");
    if (this.aristas.has(id))     throw new Error(`La arista "${id}" ya existe.`);

    // Verificar duplicado lógico (mismo origen→destino)
    for (const a of this.aristas.values()) {
      if (a.origen === origen && a.destino === destino) {
        throw new Error(`Ya existe una arista de "${origen}" a "${destino}".`);
      }
    }

    this.aristas.set(id, { id, origen, destino, peso });
  }

  /**
   * Elimina una arista.
   * @param {string} id
   */
  eliminarArista(id) {
    if (!this.aristas.has(id)) throw new Error(`La arista "${id}" no existe.`);
    this.aristas.delete(id);
  }

  /**
   * Actualiza el peso de una arista existente.
   * @param {string} id
   * @param {number} nuevoPeso
   */
  actualizarPeso(id, nuevoPeso) {
    if (!this.aristas.has(id)) throw new Error(`La arista "${id}" no existe.`);
    if (nuevoPeso < 0) throw new Error("El peso no puede ser negativo.");
    this.aristas.get(id).peso = nuevoPeso;
  }

  // ─── Matriz de adyacencia ────────────────────────────────────────────────

  /**
   * Construye y retorna la matriz de adyacencia (costos) actual.
   * M[i][j] = 0 si i === j
   * M[i][j] = peso si existe arista i→j
   * M[i][j] = Infinity si no existe arista
   *
   * @returns {{ matriz: number[][], orden: string[] }}
   */
  obtenerMatriz() {
    const orden = [...this._orden];
    const n = orden.length;
    const idx = new Map(orden.map((id, i) => [id, i]));

    // Inicializar con Infinity
    const matriz = Array.from({ length: n }, (_, i) =>
      Array.from({ length: n }, (_, j) => (i === j ? 0 : INFINITO))
    );

    for (const { origen, destino, peso } of this.aristas.values()) {
      const i = idx.get(origen);
      const j = idx.get(destino);
      if (i !== undefined && j !== undefined) {
        matriz[i][j] = peso;
      }
    }

    return { matriz, orden };
  }

  // ─── Utilidades ──────────────────────────────────────────────────────────

  /** Retorna el número de nodos. */
  get numNodos() { return this.nodos.size; }

  /** Retorna el número de aristas. */
  get numAristas() { return this.aristas.size; }

  /** Limpia todo el grafo. */
  limpiar() {
    this.nodos.clear();
    this.aristas.clear();
    this._orden = [];
  }

  /**
   * Verifica si existe un camino entre dos nodos (BFS).
   * @param {string} origen
   * @param {string} destino
   * @returns {boolean}
   */
  existeCamino(origen, destino) {
    if (!this.nodos.has(origen) || !this.nodos.has(destino)) return false;
    if (origen === destino) return true;

    const visitado = new Set();
    const cola = [origen];
    visitado.add(origen);

    while (cola.length > 0) {
      const actual = cola.shift();
      for (const { origen: o, destino: d } of this.aristas.values()) {
        if (o === actual && !visitado.has(d)) {
          if (d === destino) return true;
          visitado.add(d);
          cola.push(d);
        }
      }
    }
    return false;
  }

  /**
   * Encuentra todos los caminos simples (sin ciclos) entre un origen y un destino.
   * @param {string} origenId
   * @param {string} destinoId
   * @returns {Array<{path: string[], cost: number}>} Caminos ordenados por costo ascendente.
   */
  obtenerTodosLosCaminos(origenId, destinoId) {
    if (!this.nodos.has(origenId) || !this.nodos.has(destinoId)) return [];

    const caminos = [];
    const visitados = new Set();

    const dfs = (nodoActualId, pathActual, costoActual) => {
      if (nodoActualId === destinoId) {
        caminos.push({ path: [...pathActual], cost: costoActual });
        return;
      }

      visitados.add(nodoActualId);

      for (const arista of this.aristas.values()) {
        if (arista.origen === nodoActualId) {
          const sigId = arista.destino;
          if (!visitados.has(sigId)) {
            pathActual.push(sigId);
            dfs(sigId, pathActual, costoActual + arista.peso);
            pathActual.pop();
          }
        }
      }

      visitados.delete(nodoActualId);
    };

    dfs(origenId, [origenId], 0);

    // Ordenar caminos de menor a mayor costo
    caminos.sort((a, b) => a.cost - b.cost);
    return caminos;
  }
}
