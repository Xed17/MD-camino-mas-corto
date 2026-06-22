/**
 * app.js
 * Orquestador principal del Simulador de Rutas Más Cortas.
 *
 * Responsabilidades:
 *  - Inicializar Cytoscape.js y definir el estilo visual del grafo
 *  - Gestionar los modos de interacción (seleccionar, agregar nodo/arco, eliminar)
 *  - Sincronizar el modelo Grafo con el lienzo de Cytoscape
 *  - Mostrar modales, snackbars y resultados
 *  - Ejecutar Dijkstra o Floyd-Warshall y visualizar resultados con animación
 *  - Mantener la matriz de adyacencia actualizada en el panel inferior
 */

// ─── Estado global ────────────────────────────────────────────────────────────

/** Modelo de datos del grafo */
const grafo = new Grafo();

/** Instancia de Cytoscape */
let cy;

/** Modo de interacción actual: 'select' | 'add-node' | 'add-edge' | 'delete' */
let modo = 'select';

/** Estado de la arista en construcción */
let aristaOrigen = null;

/** Contador autoincremental para IDs de nodos */
let contadorNodos = 0;

/** Animación paso a paso */
let animacionTimeout = null;

/** Estado del reproductor paso a paso */
let reprPasos             = [];     // Array de pasos del algoritmo ejecutado
let reprIndice            = -1;     // Paso actual (-1 = no iniciado)
let reprTimer             = null;   // Timer del auto-play
let reprOrden             = [];     // Orden de nodos (para mapear índices a IDs)
let reprAlgoritmo         = '';     // 'dijkstra' | 'floyd'
let reprOrigenIdx         = -1;     // Índice del nodo origen (Dijkstra)
let reprFinalDistancias   = [];     // Distancias finales
let reprFinalPredecesores = [];     // Predecesores finales
let reprFinalRecorridos   = [];     // Recorridos finales
let reprAdyacenciaInicial = [];     // Matriz de adyacencia inicial

// ─── Inicialización ───────────────────────────────────────────────────────────

document.addEventListener('DOMContentLoaded', () => {
  inicializarCytoscape();
  vincularToolbar();
  vincularPanel();
  vincularReproductor();
  vincularTeclado();
  actualizarEstadoEjecutar();
});

function inicializarCytoscape() {
  cy = cytoscape({
    container: document.getElementById('cy'),
    elements: [],

    // Estilo MD3 Light
    style: [
      {
        selector: 'node',
        style: {
          'background-color':    '#ffffff', // Outlined: white fill
          'border-color':        '#6750a4', // Primary border
          'border-width':        3,
          'color':               '#6750a4', // Primary text color
          'label':               'data(label)',
          'text-valign':         'center',
          'text-halign':         'center',
          'font-family':         'Roboto, sans-serif',
          'font-size':           '15px',
          'font-weight':         'bold',
          'width':               44,
          'height':              44,
          'cursor':              'pointer',
        },
      },
      {
        selector: 'node:selected',
        style: {
          'border-color': '#7d5260', // Tertiary border
          'border-width': 4,
        },
      },
      {
        selector: 'node.origen',
        style: {
          'background-color': '#386a20', // Success filled
          'border-color':     '#386a20',
          'color':            '#ffffff', // White text
        },
      },
      {
        selector: 'node.en-ruta',
        style: {
          'background-color': '#6750a4', // Primary filled
          'border-color':     '#6750a4',
          'color':            '#ffffff', // White text
        },
      },
      {
        selector: 'node.visitado',
        style: {
          'background-color': '#ece6f0', // Surface Container High
          'border-color':     '#79747e', // Outline border
          'border-width':     2.5,
          'color':            '#49454f', // On-surface-variant text
        },
      },
      {
        selector: 'node.procesando',
        style: {
          'background-color': '#7d5260', // Tertiary filled
          'border-color':     '#7d5260',
          'border-width':     3,
          'color':            '#ffffff', // White text
        },
      },
      {
        selector: 'node.en-ruta-alt',
        style: {
          'background-color': '#ffffff', // Outlined alternative
          'border-color':     '#7d5260', // Tertiary outline
          'border-width':     3,
          'color':            '#7d5260', // Tertiary text color
        },
      },
      {
        selector: 'edge',
        style: {
          'line-color':            '#5a5760', // Darker gray for contrast
          'target-arrow-color':    '#5a5760',
          'target-arrow-shape':    'triangle',
          'curve-style':           'bezier',
          'width':                 2.5, // Thicker default edge
          'label':                 'data(label)',
          'font-family':           'Roboto Mono, monospace',
          'font-size':             '12px',
          'font-weight':           '500',
          'color':                 '#1d1b20', // High contrast text
          'text-background-color': '#fef7ff', // Clean background overlay
          'text-background-opacity': 1,
          'text-background-padding': '3px',
          'arrow-scale':           1.2,
        },
      },
      {
        selector: 'edge:selected',
        style: {
          'line-color':         '#7d5260', // Tertiary
          'target-arrow-color': '#7d5260',
        },
      },
      {
        selector: 'edge.en-ruta',
        style: {
          'line-color':         '#6750a4', // Primary path color
          'target-arrow-color': '#6750a4',
          'width':              4.5, // Very thick highlight
        },
      },
      {
        selector: 'edge.en-ruta-alt',
        style: {
          'line-color':         '#7d5260', // Tertiary path color
          'target-arrow-color': '#7d5260',
          'line-style':         'dashed',
          'width':              4,
        },
      },
      {
        selector: 'edge.relajada',
        style: {
          'line-color':         '#386a20', // Success
          'target-arrow-color': '#386a20',
          'width':              3.5, // Thicker relax highlight
        },
      },
    ],

    layout: { name: 'preset' },
    userZoomingEnabled: true,
    userPanningEnabled: true,
    boxSelectionEnabled: false,
    autoungrabify: false,
  });

  // Eventos del lienzo
  cy.on('tap', 'node', onTapNode);
  cy.on('tap', 'edge', onTapEdge);
  cy.on('dbltap', 'edge', onDblTapEdge);
  cy.on('tap', (e) => { if (e.target === cy) onTapFondo(e); });
  cy.on('cxttap', 'node', (e) => { if (modo === 'select') iniciarEliminar(e.target); });
  cy.on('cxttap', 'edge', (e) => { if (modo === 'select') iniciarEliminar(e.target); });
}

// ─── Modos de interacción ─────────────────────────────────────────────────────

function cambiarModo(nuevoModo) {
  modo = nuevoModo;
  aristaOrigen = null;

  // Actualizar clases activas en botones
  const modoMap = {
    'add-node': 'btn-add-node',
    'add-edge': 'btn-add-edge',
    'select':   'btn-select',
    'delete':   'btn-delete',
  };
  Object.values(modoMap).forEach((id) => document.getElementById(id)?.classList.remove('active'));
  if (modoMap[nuevoModo]) document.getElementById(modoMap[nuevoModo])?.classList.add('active');

  // Etiqueta en canvas
  const etiquetas = {
    'add-node': 'Modo: Agregar nodo  · Clic en lienzo',
    'add-edge': 'Modo: Agregar arco  · Clic en nodo origen',
    'select':   'Modo: Seleccionar / Mover  · Clic en arco para editar peso',
    'delete':   'Modo: Eliminar  · Clic en elemento',
  };
  document.getElementById('modo-label').textContent = etiquetas[nuevoModo] ?? '';

  // Cy arrastrable solo en modo select
  cy.nodes().grabify();
  if (nuevoModo !== 'select') cy.nodes().ungrabify();

  // Reset selección visual
  cy.elements().removeClass('seleccionado-origen');
}

// ─── Eventos del lienzo ───────────────────────────────────────────────────────

function onTapFondo(e) {
  if (modo !== 'add-node') return;

  const pos = e.position;
  const id  = `n${contadorNodos++}`;
  
  // Buscar el menor número natural (1, 2, 3...) no utilizado como etiqueta
  const etiquetasEnUso = new Set([...grafo.nodos.values()].map(n => n.label));
  let valLabel = 1;
  while (etiquetasEnUso.has(String(valLabel))) {
    valLabel++;
  }
  const lbl = String(valLabel);

  try {
    grafo.agregarNodo(id, lbl);
    cy.add({ group: 'nodes', data: { id, label: lbl }, position: { x: pos.x, y: pos.y } });
    actualizarSelectorNodos();
    actualizarMatriz();
    actualizarEstadoEjecutar();
    mostrarSnackbar(`Nodo ${lbl} agregado`);
  } catch (err) {
    mostrarSnackbar(err.message, true);
  }
}

function onTapNode(e) {
  const nodo = e.target;

  if (modo === 'delete') {
    iniciarEliminar(nodo);
    return;
  }

  if (modo === 'add-edge') {
    if (aristaOrigen === null) {
      // Primer clic: marcar origen
      aristaOrigen = nodo;
      nodo.addClass('seleccionado-origen');
      // Estilo temporal de selección
      nodo.style({ 'border-color': '#efb8c8', 'border-width': 3 });
      document.getElementById('modo-label').textContent =
        `Modo: Agregar arco  · Origen: ${nodo.data('label')} — Ahora clic en nodo destino`;
    } else {
      // Segundo clic: crear arista
      const origen  = aristaOrigen;
      const destino = nodo;
      const desde   = origen.id();
      const hasta   = destino.id();

      // Reset visual de origen
      origen.style({ 'border-color': null, 'border-width': null });
      aristaOrigen = null;
      document.getElementById('modo-label').textContent = 'Modo: Agregar arco  · Clic en nodo origen';

      if (desde === hasta) {
        mostrarSnackbar('No se permiten aristas reflexivas.', true);
        return;
      }

      // Verificar duplicado antes de pedir peso
      for (const a of grafo.aristas.values()) {
        if (a.origen === desde && a.destino === hasta) {
          mostrarSnackbar(`Ya existe una arista de ${origen.data('label')} → ${destino.data('label')}.`, true);
          return;
        }
      }

      pedirPeso(
        `Arista ${origen.data('label')} → ${destino.data('label')}`,
        (peso) => {
          const aid = `e${desde}_${hasta}`;
          try {
            grafo.agregarArista(aid, desde, hasta, peso);
            cy.add({
              group: 'edges',
              data: { id: aid, source: desde, target: hasta, label: String(peso) },
            });
            actualizarMatriz();
            mostrarSnackbar(`Arista ${origen.data('label')} → ${destino.data('label')} con peso ${peso}`);
          } catch (err) {
            mostrarSnackbar(err.message, true);
          }
        }
      );
    }
  }
}

function onTapEdge(e) {
  if (modo === 'delete') {
    iniciarEliminar(e.target);
  } else if (modo === 'select') {
    iniciarEditarArista(e.target);
  }
}

function onDblTapEdge(e) {
  if (modo === 'select') {
    iniciarEditarArista(e.target);
  }
}

function iniciarEditarArista(edge) {
  const aid = edge.id();
  const aristaInfo = grafo.aristas.get(aid);
  if (!aristaInfo) return;

  const labelOrigen = grafo.nodos.get(aristaInfo.origen)?.label ?? aristaInfo.origen;
  const labelDestino = grafo.nodos.get(aristaInfo.destino)?.label ?? aristaInfo.destino;

  pedirPeso(
    `Arista ${labelOrigen} → ${labelDestino}`,
    (nuevoPeso) => {
      try {
        grafo.actualizarPeso(aid, nuevoPeso);
        edge.data('label', String(nuevoPeso));
        
        limpiarResultados();
        actualizarMatriz();
        actualizarEstadoEjecutar();
        mostrarSnackbar(`Arista ${labelOrigen} → ${labelDestino} actualizada a peso ${nuevoPeso}`);
      } catch (err) {
        mostrarSnackbar(err.message, true);
      }
    },
    aristaInfo.peso
  );
}

function iniciarEliminar(elemento) {
  const id = elemento.id();
  try {
    if (elemento.isNode()) {
      grafo.eliminarNodo(id);
    } else {
      grafo.eliminarArista(id);
    }
    elemento.remove();
    limpiarResultados();
    actualizarSelectorNodos();
    actualizarMatriz();
    actualizarEstadoEjecutar();
    mostrarSnackbar('Elemento eliminado');
  } catch (err) {
    mostrarSnackbar(err.message, true);
  }
}

// ─── Toolbar ──────────────────────────────────────────────────────────────────

function vincularToolbar() {
  document.getElementById('btn-add-node').addEventListener('click', () => cambiarModo('add-node'));
  document.getElementById('btn-add-edge').addEventListener('click', () => cambiarModo('add-edge'));
  document.getElementById('btn-select').addEventListener('click',   () => cambiarModo('select'));
  document.getElementById('btn-delete').addEventListener('click',   () => cambiarModo('delete'));

  document.getElementById('btn-clear').addEventListener('click', () => {
    if (grafo.numNodos === 0) return;
    grafo.limpiar();
    cy.elements().remove();
    contadorNodos = 0;
    limpiarResultados();
    actualizarSelectorNodos();
    actualizarMatriz();
    actualizarEstadoEjecutar();
    mostrarSnackbar('Grafo limpiado');
  });

  document.getElementById('btn-ejemplo').addEventListener('click', () => {
    // 1. Limpiar todo
    grafo.limpiar();
    cy.elements().remove();
    contadorNodos = 8; // para evitar conflictos con n1-n7

    // 2. Nodos de ejemplo
    const nodos = [
      { id: 'n1', label: '1', pos: { x: 250, y: 80 } },
      { id: 'n2', label: '2', pos: { x: 150, y: 170 } },
      { id: 'n3', label: '3', pos: { x: 350, y: 170 } },
      { id: 'n4', label: '4', pos: { x: 250, y: 250 } },
      { id: 'n5', label: '5', pos: { x: 150, y: 330 } },
      { id: 'n6', label: '6', pos: { x: 350, y: 330 } },
      { id: 'n7', label: '7', pos: { x: 250, y: 420 } }
    ];

    nodos.forEach(n => {
      grafo.agregarNodo(n.id, n.label);
      cy.add({ group: 'nodes', data: { id: n.id, label: n.label }, position: n.pos });
    });

    // 3. Aristas de ejemplo
    const aristas = [
      { id: 'en1_n2', origen: 'n1', destino: 'n2', peso: 10 },
      { id: 'en1_n3', origen: 'n1', destino: 'n3', peso: 18 },
      { id: 'en2_n3', origen: 'n2', destino: 'n3', peso: 6 },
      { id: 'en2_n5', origen: 'n2', destino: 'n5', peso: 3 },
      { id: 'en3_n4', origen: 'n3', destino: 'n4', peso: 3 },
      { id: 'en4_n3', origen: 'n4', destino: 'n3', peso: 2 },
      { id: 'en3_n6', origen: 'n3', destino: 'n6', peso: 20 },
      { id: 'en4_n7', origen: 'n4', destino: 'n7', peso: 2 },
      { id: 'en5_n4', origen: 'n5', destino: 'n4', peso: 8 },
      { id: 'en5_n7', origen: 'n5', destino: 'n7', peso: 10 },
      { id: 'en7_n6', origen: 'n7', destino: 'n6', peso: 5 }
    ];

    aristas.forEach(a => {
      grafo.agregarArista(a.id, a.origen, a.destino, a.peso);
      cy.add({
        group: 'edges',
        data: { id: a.id, source: a.origen, target: a.destino, label: String(a.peso) }
      });
    });

    // 4. Actualizar UI
    limpiarResultados();
    actualizarSelectorNodos();
    actualizarMatriz();
    actualizarEstadoEjecutar();
    cy.fit(null, 50); // Ajustar el zoom para que se vea completo
    mostrarSnackbar('Grafo de ejemplo cargado');
  });
}

// ─── Panel de control ─────────────────────────────────────────────────────────

function vincularPanel() {
  const selAlg      = document.getElementById('sel-algoritmo');
  const btnEjecutar = document.getElementById('btn-ejecutar');
  const btnLimpiar  = document.getElementById('btn-limpiar-resultado');

  selAlg.addEventListener('change', () => {
    const esFloyd = selAlg.value === 'floyd';
    document.getElementById('destino-container').style.display = esFloyd ? 'block' : 'none';
    // Para Floyd el origen sigue siendo opcional/informativo
    document.querySelector('label[for="sel-origen"]').textContent =
      esFloyd ? 'Nodo origen (filtro opcional)' : 'Nodo origen';
    limpiarResultados();
    actualizarEstadoEjecutar();
  });

  document.getElementById('sel-origen').addEventListener('change', actualizarEstadoEjecutar);

  btnEjecutar.addEventListener('click', ejecutarAlgoritmo);

  btnLimpiar.addEventListener('click', () => {
    limpiarResultados();
    btnLimpiar.style.display = 'none';
  });
}

// ─── Teclado ──────────────────────────────────────────────────────────────────

function vincularTeclado() {
  document.addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return;
    const k = e.key.toLowerCase();
    if (k === 'n') cambiarModo('add-node');
    else if (k === 'e') cambiarModo('add-edge');
    else if (k === 's') cambiarModo('select');
    else if (k === 'delete' || k === 'backspace') {
      const sel = cy.$(':selected');
      if (sel.length) sel.forEach(iniciarEliminar);
    }
    else if (k === 'escape') {
      if (aristaOrigen) {
        aristaOrigen.style({ 'border-color': null, 'border-width': null });
        aristaOrigen = null;
        document.getElementById('modo-label').textContent = 'Modo: Agregar arco  · Clic en nodo origen';
      } else {
        cambiarModo('select');
      }
    }
  });
}

// ─── Selectores de nodos ──────────────────────────────────────────────────────

function actualizarSelectorNodos() {
  const selOrigen  = document.getElementById('sel-origen');
  const selDestino = document.getElementById('sel-destino');
  const valorOrigen  = selOrigen.value;
  const valorDestino = selDestino.value;

  // Limpiar y repoblar
  [selOrigen, selDestino].forEach((sel, i) => {
    sel.innerHTML = '';
    if (i === 0) sel.innerHTML = '<option value="">— Seleccionar —</option>';
    if (i === 1) sel.innerHTML = '<option value="">— Todos los pares —</option>';
  });

  for (const { id, label } of grafo.nodos.values()) {
    const opt1 = new Option(label, id);
    const opt2 = new Option(label, id);
    selOrigen.appendChild(opt1);
    selDestino.appendChild(opt2);
  }

  // Restaurar valor si sigue existiendo
  if ([...grafo.nodos.keys()].includes(valorOrigen))  selOrigen.value  = valorOrigen;
  if ([...grafo.nodos.keys()].includes(valorDestino)) selDestino.value = valorDestino;

  actualizarEstadoEjecutar();
}

function actualizarEstadoEjecutar() {
  const selAlg    = document.getElementById('sel-algoritmo');
  const selOrigen = document.getElementById('sel-origen');
  const btn       = document.getElementById('btn-ejecutar');

  const hayNodos     = grafo.numNodos >= 2;
  const hayAristas   = grafo.numAristas >= 1;
  const tieneOrigen  = selAlg.value === 'floyd' || selOrigen.value !== '';

  btn.disabled = !(hayNodos && hayAristas && tieneOrigen);
}

// ─── Ejecución de algoritmos ──────────────────────────────────────────────────

function ejecutarAlgoritmo() {
  const algoritmo = document.getElementById('sel-algoritmo').value;
  const origenId  = document.getElementById('sel-origen').value;
  const destinoId = document.getElementById('sel-destino').value;

  detenerAnimacion();
  limpiarResultados(false);

  const { matriz, orden } = grafo.obtenerMatriz();

  if (algoritmo === 'dijkstra') {
    ejecutarDijkstra(matriz, orden, origenId);
  } else {
    ejecutarFloyd(matriz, orden, origenId, destinoId);
  }

  document.getElementById('btn-limpiar-resultado').style.display = 'block';
}

function ejecutarDijkstra(matriz, orden, origenId) {
  const origenIdx = orden.indexOf(origenId);
  if (origenIdx === -1) { mostrarSnackbar('Nodo origen no encontrado.', true); return; }

  const t0 = performance.now();
  const { distancias, predecesores, pasos } = dijkstra(matriz, origenIdx);
  const t1 = performance.now();
  const tiempoMs = t1 - t0;

  const animarPasos = document.getElementById('chk-animacion').checked;
  if (animarPasos && pasos.length > 0) {
    reprFinalDistancias = distancias;
    reprFinalPredecesores = predecesores;
    document.getElementById('pasos-info').classList.add('visible');
    document.getElementById('pasos-texto').textContent = `${pasos.length} pasos en ${tiempoMs.toFixed(4)} ms`;
    iniciarReproductor(pasos, orden, 'dijkstra', origenIdx, matriz);
    return;
  }

  // Marcar nodo origen
  cy.getElementById(origenId).addClass('origen');

  // Resultados textuales
  mostrarResultadosDijkstra(distancias, predecesores, orden, origenIdx, origenId);

  // Mostrar pasos y tiempo
  document.getElementById('pasos-info').classList.add('visible');
  document.getElementById('pasos-texto').textContent = `${pasos.length} pasos en ${tiempoMs.toFixed(4)} ms`;

  // Animar la ruta final para todos los nodos alcanzables
  animarRutasDijkstra(distancias, predecesores, orden, origenIdx, origenId);
}

function ejecutarFloyd(matriz, orden, origenId, destinoId) {
  const t0 = performance.now();
  const { distancias, predecesores, recorridos, pasos } = floydWarshall(matriz);
  const t1 = performance.now();
  const tiempoMs = t1 - t0;

  const animarPasos = document.getElementById('chk-animacion').checked;
  if (animarPasos && pasos.length > 0) {
    reprFinalDistancias = distancias;
    reprFinalPredecesores = predecesores;
    reprFinalRecorridos = recorridos;
    document.getElementById('pasos-info').classList.add('visible');
    document.getElementById('pasos-texto').textContent = `${pasos.length} iteraciones en ${tiempoMs.toFixed(4)} ms`;
    iniciarReproductor(pasos, orden, 'floyd', -1, matriz);
    return;
  }

  // Resultados textuales
  mostrarResultadosFloyd(distancias, predecesores, orden, origenId, destinoId);
  mostrarMatricesFloyd(distancias, recorridos, orden);

  document.getElementById('pasos-info').classList.add('visible');
  document.getElementById('pasos-texto').textContent = `${pasos.length} iteraciones en ${tiempoMs.toFixed(4)} ms`;

  // Resaltar ruta si se eligió origen+destino
  if (origenId && destinoId && origenId !== destinoId) {
    const i = orden.indexOf(origenId);
    const j = orden.indexOf(destinoId);
    if (i !== -1 && j !== -1) {
      const ruta = reconstruirRutaFloyd(predecesores, i, j);
      if (ruta) resaltarRutaVisual(ruta, orden);
    }
  } else if (origenId) {
    // Resaltar todas las rutas desde el origen
    const i = orden.indexOf(origenId);
    if (i !== -1) {
      cy.getElementById(origenId).addClass('origen');
    }
  }
}

// ─── Visualización de resultados ─────────────────────────────────────────────

// ─── Visualización de resultados ─────────────────────────────────────────────

function mostrarResultadosDijkstra(distancias, predecesores, orden, origenIdx, origenId) {
  const contenedor = document.getElementById('resultados-container');
  const lista      = document.getElementById('resultados-lista');
  lista.innerHTML  = '';

  for (let j = 0; j < orden.length; j++) {
    if (j === origenIdx) continue;
    const destinoId = orden[j];
    const div = crearAcordeonDeCaminos(origenId, destinoId, distancias[j], orden);
    lista.appendChild(div);
  }

  contenedor.classList.add('visible');
}

function mostrarResultadosFloyd(distancias, predecesores, orden, origenId, destinoId) {
  const contenedor = document.getElementById('resultados-container');
  const lista      = document.getElementById('resultados-lista');
  lista.innerHTML  = '';

  const origenIdx  = orden.indexOf(origenId);
  const destinoIdx = orden.indexOf(destinoId);

  // Si hay origen y destino definidos, mostrar solo ese par
  if (origenId && destinoId && origenId !== destinoId && origenIdx !== -1 && destinoIdx !== -1) {
    const div = crearAcordeonDeCaminos(origenId, destinoId, distancias[origenIdx][destinoIdx], orden);
    lista.appendChild(div);

  } else if (origenId && origenIdx !== -1) {
    // Mostrar desde el origen a todos los demás
    for (let j = 0; j < orden.length; j++) {
      if (j === origenIdx) continue;
      const div = crearAcordeonDeCaminos(origenId, orden[j], distancias[origenIdx][j], orden);
      lista.appendChild(div);
    }

  } else {
    // Mostrar todos los pares (matriz completa en resultados)
    for (let i = 0; i < orden.length; i++) {
      for (let j = 0; j < orden.length; j++) {
        if (i === j) continue;
        const div = crearAcordeonDeCaminos(orden[i], orden[j], distancias[i][j], orden);
        lista.appendChild(div);
      }
    }
  }

  contenedor.classList.add('visible');
}

/**
 * Crea el elemento DOM de acordeón de caminos de origen a destino.
 * @param {string} origenId
 * @param {string} destinoId
 * @param {number} distFinal
 * @param {string[]} orden
 * @returns {HTMLElement}
 */
function crearAcordeonDeCaminos(origenId, destinoId, distFinal, orden) {
  const div = document.createElement('div');
  div.className = 'resultados-grupo';
  div.setAttribute('role', 'listitem');

  const lA = grafo.nodos.get(origenId)?.label ?? origenId;
  const lB = grafo.nodos.get(destinoId)?.label ?? destinoId;

  if (distFinal === Infinity) {
    div.innerHTML = `
      <div class="resultado-header">
        <span class="resultado-path-main" style="cursor:default; text-decoration:none;">${lA} → ${lB}</span>
        <span class="resultado-inf">Sin ruta</span>
      </div>
    `;
    return div;
  }

  const caminos = grafo.obtenerTodosLosCaminos(origenId, destinoId);

  if (caminos.length === 0) {
    div.innerHTML = `
      <div class="resultado-header">
        <span class="resultado-path-main" style="cursor:default; text-decoration:none;">${lA} → ${lB}</span>
        <span class="resultado-inf">Sin ruta</span>
      </div>
    `;
    return div;
  }

  // El primer camino es el más corto
  const shortest = caminos[0];
  const shortestLabels = shortest.path.map(id => grafo.nodos.get(id)?.label ?? id).join(' → ');

  // Contenido del header
  let toggleBtnHtml = '';
  if (caminos.length > 1) {
    toggleBtnHtml = `
      <button class="btn-toggle-paths" title="Ver caminos alternativos (${caminos.length - 1})">
        <span class="material-symbols-outlined" style="font-size:18px;">keyboard_arrow_down</span>
      </button>
    `;
  }

  let headerHtml = `
    <div class="resultado-header">
      <span class="resultado-path-main" title="Haga clic para resaltar este camino">${shortestLabels}</span>
      <span class="resultado-badge-corto">Más corto</span>
      <span class="resultado-costo-main">${shortest.cost}</span>
      ${toggleBtnHtml}
    </div>
  `;

  // Alternativos (colapsados por defecto)
  let altHtml = '';
  if (caminos.length > 1) {
    const altItems = caminos.slice(1).map((cam, idx) => {
      const labels = cam.path.map(id => grafo.nodos.get(id)?.label ?? id).join(' → ');
      return `
        <div class="alternativo-item" data-path-idx="${idx + 1}" title="Haga clic para resaltar este camino alternativo">
          <span class="alternativo-path">${labels}</span>
          <span class="alternativo-costo">Costo: ${cam.cost}</span>
        </div>
      `;
    }).join('');
    altHtml = `
      <div class="resultado-alternativos" style="display: none;">
        ${altItems}
      </div>
    `;
  }

  div.innerHTML = headerHtml + altHtml;

  // Eventos
  const mainPathEl = div.querySelector('.resultado-path-main');
  mainPathEl.addEventListener('click', () => {
    // Desmarcar todos los alternativos activos
    document.querySelectorAll('.alternativo-item').forEach(el => el.classList.remove('active'));
    const pathIndices = shortest.path.map(id => orden.indexOf(id));
    resaltarRutaVisual(pathIndices, orden);
  });

  const toggleBtn = div.querySelector('.btn-toggle-paths');
  if (toggleBtn) {
    toggleBtn.addEventListener('click', () => {
      const altContainer = div.querySelector('.resultado-alternativos');
      const icon = toggleBtn.querySelector('.material-symbols-outlined');
      if (altContainer.style.display === 'none') {
        altContainer.style.display = 'flex';
        icon.textContent = 'keyboard_arrow_up';
      } else {
        altContainer.style.display = 'none';
        icon.textContent = 'keyboard_arrow_down';
      }
    });
  }

  const altItems = div.querySelectorAll('.alternativo-item');
  altItems.forEach((item, index) => {
    item.addEventListener('click', () => {
      // Desmarcar todos los demás alternativos
      document.querySelectorAll('.alternativo-item').forEach(el => el.classList.remove('active'));
      item.classList.add('active');

      // Resaltar ruta alternativa seleccionada
      const selectedPath = caminos[index + 1].path;
      const selectedIndices = selectedPath.map(id => orden.indexOf(id));
      resaltarRutaVisualTemp(selectedIndices, orden);
    });
  });

  return div;
}

// ─── Animación visual de ruta ─────────────────────────────────────────────────

function animarRutasDijkstra(distancias, predecesores, orden, origenIdx, origenId) {
  // Recopilar todas las aristas de rutas óptimas
  const aristasEnRuta = new Set();
  const nodosEnRuta   = new Set([origenId]);

  for (let j = 0; j < orden.length; j++) {
    if (j === origenIdx || distancias[j] === Infinity) continue;
    const ruta = reconstruirRutaDijkstra(predecesores, origenIdx, j);
    if (!ruta) continue;
    for (let k = 0; k < ruta.length - 1; k++) {
      nodosEnRuta.add(orden[ruta[k]]);
      nodosEnRuta.add(orden[ruta[k + 1]]);
      aristasEnRuta.add(`e${orden[ruta[k]]}_${orden[ruta[k + 1]]}`);
    }
  }

  cy.batch(() => {
    nodosEnRuta.forEach((id) => { if (id !== origenId) cy.getElementById(id).addClass('en-ruta'); });
    aristasEnRuta.forEach((id) => cy.getElementById(id).addClass('en-ruta'));
  });
}

function resaltarRutaVisual(ruta, orden) {
  cy.elements().removeClass('en-ruta en-ruta-alt origen');
  cy.batch(() => {
    cy.getElementById(orden[ruta[0]]).addClass('origen');
    for (let k = 0; k < ruta.length - 1; k++) {
      const u = orden[ruta[k]];
      const v = orden[ruta[k + 1]];
      cy.getElementById(v).addClass('en-ruta');
      cy.getElementById(`e${u}_${v}`).addClass('en-ruta');
    }
  });
}

function resaltarRutaVisualTemp(ruta, orden) {
  cy.elements().removeClass('en-ruta en-ruta-alt origen');
  cy.batch(() => {
    cy.getElementById(orden[ruta[0]]).addClass('origen');
    for (let k = 0; k < ruta.length - 1; k++) {
      const u = orden[ruta[k]];
      const v = orden[ruta[k + 1]];
      cy.getElementById(v).addClass('en-ruta-alt');
      cy.getElementById(`e${u}_${v}`).addClass('en-ruta-alt');
    }
  });
}

function limpiarResultados(borrarUI = true) {
  cy.elements().removeClass('en-ruta en-ruta-alt origen visitado relajada seleccionado-origen procesando');
  if (borrarUI) {
    document.getElementById('resultados-container').classList.remove('visible');
    document.getElementById('resultados-lista').innerHTML = '';
    document.getElementById('pasos-info').classList.remove('visible');
    
    // Ocultar matrices de Floyd
    document.getElementById('floyd-matrices-section').style.display = 'none';
    document.getElementById('floyd-dist-tabla').querySelector('thead').innerHTML = '';
    document.getElementById('floyd-dist-tabla').querySelector('tbody').innerHTML = '';
    document.getElementById('floyd-recorridos-tabla').querySelector('thead').innerHTML = '';
    document.getElementById('floyd-recorridos-tabla').querySelector('tbody').innerHTML = '';

    // Ocultar reproductor
    reprDetener();
    document.getElementById('reproductor').style.display = 'none';
  }
  detenerAnimacion();
}

function detenerAnimacion() {
  if (animacionTimeout) { clearTimeout(animacionTimeout); animacionTimeout = null; }
  reprDetener();
}

// ─── Matriz de adyacencia ─────────────────────────────────────────────────────

function actualizarMatriz() {
  const tabla    = document.getElementById('matriz-tabla');
  const vacia    = document.getElementById('matriz-vacia');
  const { matriz, orden } = grafo.obtenerMatriz();
  const n = orden.length;

  if (n === 0) {
    tabla.querySelector('thead').innerHTML = '';
    tabla.querySelector('tbody').innerHTML = '';
    vacia.style.display = 'block';
    return;
  }

  vacia.style.display = 'none';

  // Encabezado
  const thead = tabla.querySelector('thead');
  thead.innerHTML = '<tr><th></th>' +
    orden.map((id) => `<th>${grafo.nodos.get(id)?.label ?? id}</th>`).join('') + '</tr>';

  // Filas
  const tbody = tabla.querySelector('tbody');
  tbody.innerHTML = orden.map((rid, i) => {
    const celdas = orden.map((cid, j) => {
      const val = matriz[i][j];
      let cls = '';
      let txt = val === Infinity ? '∞' : val;
      if (i === j)          { cls = 'celda-cero'; txt = '0'; }
      else if (val === Infinity) cls = 'celda-inf';
      return `<td class="${cls}">${txt}</td>`;
    }).join('');
    return `<tr><th>${grafo.nodos.get(rid)?.label ?? rid}</th>${celdas}</tr>`;
  }).join('');
}

// ─── Modal de peso ────────────────────────────────────────────────────────────

function pedirPeso(descripcion, callback, valorActual = '') {
  const overlay  = document.getElementById('modal-peso');
  const desc     = document.getElementById('modal-peso-desc');
  const input    = document.getElementById('input-peso');
  const btnOk    = document.getElementById('modal-peso-ok');
  const btnCanc  = document.getElementById('modal-peso-cancelar');

  desc.textContent = `Peso para: ${descripcion}`;
  input.value = valorActual;
  overlay.classList.add('open');
  setTimeout(() => {
    input.focus();
    if (typeof input.select === 'function') {
      input.select();
    }
  }, 150);

  const cerrar = () => {
    overlay.classList.remove('open');
    btnOk.removeEventListener('click', aceptar);
    btnCanc.removeEventListener('click', cancelar);
    input.removeEventListener('keydown', onKey);
  };

  const aceptar = () => {
    const v = parseFloat(input.value);
    if (isNaN(v) || v < 0) {
      input.style.borderColor = 'var(--md-sys-color-error)';
      input.focus();
      return;
    }
    input.style.borderColor = '';
    cerrar();
    callback(v);
  };

  const cancelar = () => cerrar();

  const onKey = (e) => {
    if (e.key === 'Enter')  aceptar();
    if (e.key === 'Escape') cancelar();
  };

  btnOk.addEventListener('click',   aceptar);
  btnCanc.addEventListener('click',  cancelar);
  input.addEventListener('keydown', onKey);
}

// ─── Snackbar ─────────────────────────────────────────────────────────────────

let snackTimer = null;

function mostrarSnackbar(msg, esError = false) {
  const sb = document.getElementById('snackbar');
  sb.textContent = msg;
  sb.style.background = esError ? 'var(--md-sys-color-error)' : '';
  sb.style.color      = esError ? 'var(--md-sys-color-on-error)' : '';
  sb.classList.add('show');
  if (snackTimer) clearTimeout(snackTimer);
  snackTimer = setTimeout(() => sb.classList.remove('show'), 2800);
}

// ─── Reproductor paso a paso ──────────────────────────────────────────────

function vincularReproductor() {
  document.getElementById('repr-play').addEventListener('click', reprTogglePlay);
  document.getElementById('repr-next').addEventListener('click', reprSiguiente);
  document.getElementById('repr-prev').addEventListener('click', reprAnterior);
  document.getElementById('repr-end').addEventListener('click',  reprSaltarAlFinal);
  document.getElementById('repr-slider').addEventListener('input', (e) => {
    reprDetener();
    reprIrAPaso(parseInt(e.target.value));
  });
  document.getElementById('repr-velocidad').addEventListener('change', () => {
    if (reprTimer) {
      reprTogglePlay();
      reprTogglePlay();
    }
  });
}

function iniciarReproductor(pasos, orden, algoritmo, origenIdx, matrizInicial) {
  reprPasos             = pasos;
  reprOrden             = orden;
  reprAlgoritmo         = algoritmo;
  reprOrigenIdx         = origenIdx;
  reprAdyacenciaInicial = matrizInicial ? matrizInicial.map(r => [...r]) : [];
  reprIndice            = -1;

  // Mostrar panel del reproductor
  document.getElementById('reproductor').style.display = 'block';
  document.getElementById('repr-slider').max = pasos.length - 1;
  document.getElementById('repr-slider').value = 0;
  actualizarContadorRepr();

  // Limpiar visual
  cy.elements().removeClass('en-ruta origen visitado relajada procesando');

  // Marcar origen en Dijkstra
  if (algoritmo === 'dijkstra' && origenIdx !== -1) {
    cy.getElementById(orden[origenIdx]).addClass('origen');
  }

  // Ir al paso 0
  reprIrAPaso(0);
}

function reprTogglePlay() {
  const icono = document.querySelector('#repr-play .material-symbols-outlined');
  if (reprTimer) {
    // Pausar
    clearInterval(reprTimer);
    reprTimer = null;
    icono.textContent = 'play_arrow';
  } else {
    // Reproducir
    if (reprIndice >= reprPasos.length - 1) reprIrAPaso(0);  // restart si terminó
    icono.textContent = 'pause';
    const velocidad = parseInt(document.getElementById('repr-velocidad').value);
    reprTimer = setInterval(() => {
      if (reprIndice >= reprPasos.length - 1) {
        reprDetener();
        return;
      }
      reprSiguiente();
    }, velocidad);
  }
}

function reprSiguiente() {
  if (reprIndice < reprPasos.length - 1) reprIrAPaso(reprIndice + 1);
}

function reprAnterior() {
  if (reprIndice > 0) reprIrAPaso(reprIndice - 1);
}

function reprSaltarAlFinal() {
  reprDetener();
  reprIrAPaso(reprPasos.length - 1);
}

function reprDetener() {
  if (reprTimer) { clearInterval(reprTimer); reprTimer = null; }
  const btnPlay = document.querySelector('#repr-play .material-symbols-outlined');
  if (btnPlay) btnPlay.textContent = 'play_arrow';
}

function reprIrAPaso(indice) {
  reprIndice = indice;
  document.getElementById('repr-slider').value = indice;
  actualizarContadorRepr();

  // Limpiar estilos del paso anterior y rutas alternativas
  cy.elements().removeClass('visitado procesando relajada en-ruta en-ruta-alt origen');

  // Restaurar origen en Dijkstra
  if (reprAlgoritmo === 'dijkstra' && reprOrigenIdx !== -1) {
    cy.getElementById(reprOrden[reprOrigenIdx]).addClass('origen');
  }

  const paso = reprPasos[indice];
  document.getElementById('repr-desc').textContent = paso.descripcion;

  if (reprAlgoritmo === 'dijkstra') {
    renderPasoDijkstra(paso);
    
    // Si es el último paso, mostrar resultados e iluminar las rutas óptimas
    if (indice === reprPasos.length - 1) {
      mostrarResultadosDijkstra(reprFinalDistancias, reprFinalPredecesores, reprOrden, reprOrigenIdx, reprOrden[reprOrigenIdx]);
      animarRutasDijkstra(reprFinalDistancias, reprFinalPredecesores, reprOrden, reprOrigenIdx, reprOrden[reprOrigenIdx]);
    } else {
      document.getElementById('resultados-container').classList.remove('visible');
    }
  } else {
    renderPasoFloyd(paso, indice);

    // Si es el último paso, mostrar resultados y resaltar ruta si hay filtros
    if (indice === reprPasos.length - 1) {
      const destinoId = document.getElementById('sel-destino').value;
      const origenId = document.getElementById('sel-origen').value;
      mostrarResultadosFloyd(reprFinalDistancias, reprFinalPredecesores, reprOrden, origenId, destinoId);
      mostrarMatricesFloyd(reprFinalDistancias, reprFinalRecorridos, reprOrden);
      
      if (origenId && destinoId && origenId !== destinoId) {
        const i = reprOrden.indexOf(origenId);
        const j = reprOrden.indexOf(destinoId);
        if (i !== -1 && j !== -1) {
          const ruta = reconstruirRutaFloyd(reprFinalPredecesores, i, j);
          if (ruta) resaltarRutaVisual(ruta, reprOrden);
        }
      } else if (origenId) {
        const i = reprOrden.indexOf(origenId);
        if (i !== -1) {
          cy.getElementById(origenId).addClass('origen');
        }
      }
    } else {
      document.getElementById('resultados-container').classList.remove('visible');
      document.getElementById('floyd-matrices-section').style.display = 'none';
    }
  }
}

function renderPasoDijkstra(paso) {
  cy.batch(() => {
    // Marcar nodos visitados
    paso.visitados.forEach((v, i) => {
      if (v) cy.getElementById(reprOrden[i]).addClass('visitado');
    });

    // Nodo actual = procesando
    if (paso.nodoActual !== -1 && paso.nodoActual !== null && paso.nodoActual !== undefined) {
      cy.getElementById(reprOrden[paso.nodoActual]).addClass('procesando');
    }

    // Arista relajada
    if (paso.aristaRelajada) {
      const [u, v] = paso.aristaRelajada;
      const edgeId = `e${reprOrden[u]}_${reprOrden[v]}`;
      cy.getElementById(edgeId).addClass('relajada');
    }
  });

  renderTablaDistanciasDijkstra(paso);
}

function renderPasoFloyd(paso, indice) {
  // Resaltar nodo k como "procesando"
  if (paso.k !== null && paso.k !== undefined) {
    cy.getElementById(reprOrden[paso.k]).addClass('procesando');
  }

  // Si es paso de mejora, resaltar arista i->j y nodos i, j
  if (paso.mejora && paso.i !== null && paso.j !== null) {
    const edgeId = `e${reprOrden[paso.i]}_${reprOrden[paso.j]}`;
    const edge = cy.getElementById(edgeId);
    if (edge.length) edge.addClass('relajada');

    cy.getElementById(reprOrden[paso.i]).addClass('visitado');
    cy.getElementById(reprOrden[paso.j]).addClass('visitado');
  }

  renderTablaDistanciasFloyd(indice);
}

function renderTablaDistanciasDijkstra(paso) {
  const tabla = document.getElementById('repr-distancias-tabla');

  // Header
  tabla.querySelector('thead').innerHTML = '<tr><th></th>' +
    reprOrden.map(id => `<th>${grafo.nodos.get(id)?.label ?? id}</th>`).join('') + '</tr>';

  // Fila única: distancias actuales
  const celdas = paso.distancias.map((d, j) => {
    const val = d === Infinity ? '∞' : d;
    let cls = '';
    if (j === paso.nodoActual)     cls = 'celda-actual';
    if (paso.aristaRelajada && j === paso.aristaRelajada[1]) cls = 'celda-mejorada';
    return `<td class="${cls}">${val}</td>`;
  }).join('');

  tabla.querySelector('tbody').innerHTML = `<tr><th>dist</th>${celdas}</tr>`;
}

function renderTablaDistanciasFloyd(indiceActual) {
  let snapshot = null;
  for (let s = indiceActual; s >= 0; s--) {
    if (reprPasos[s].snapshotDist) { snapshot = reprPasos[s].snapshotDist; break; }
  }
  if (!snapshot) {
    snapshot = reprAdyacenciaInicial;
  }
  if (!snapshot || snapshot.length === 0) return;

  const tabla = document.getElementById('repr-distancias-tabla');
  const paso = reprPasos[indiceActual];

  tabla.querySelector('thead').innerHTML = '<tr><th></th>' +
    reprOrden.map(id => `<th>${grafo.nodos.get(id)?.label ?? id}</th>`).join('') + '</tr>';

  tabla.querySelector('tbody').innerHTML = snapshot.map((fila, i) => {
    const celdas = fila.map((val, j) => {
      const txt = val === Infinity ? '∞' : val;
      let cls = '';
      if (paso.mejora && paso.i === i && paso.j === j) cls = 'celda-mejorada';
      if (i === j) cls = 'celda-cero';
      return `<td class="${cls}">${txt}</td>`;
    }).join('');
    return `<tr><th>${grafo.nodos.get(reprOrden[i])?.label ?? i}</th>${celdas}</tr>`;
  }).join('');
}

function actualizarContadorRepr() {
  document.getElementById('repr-contador').textContent =
    `${reprIndice + 1} / ${reprPasos.length}`;
}

/**
 * Renderiza las matrices de distancias y de recorridos de Floyd-Warshall.
 * @param {number[][]} distancias
 * @param {(number|null)[][]} recorridos
 * @param {string[]} orden
 */
function mostrarMatricesFloyd(distancias, recorridos, orden) {
  const seccion = document.getElementById('floyd-matrices-section');
  const distTabla = document.getElementById('floyd-dist-tabla');
  const recTabla = document.getElementById('floyd-recorridos-tabla');
  const n = orden.length;

  if (n === 0) {
    seccion.style.display = 'none';
    return;
  }

  // ─── Matriz de Distancias Mínimas ───
  // Encabezado
  const distThead = distTabla.querySelector('thead');
  distThead.innerHTML = '<tr><th></th>' +
    orden.map((id) => `<th>${grafo.nodos.get(id)?.label ?? id}</th>`).join('') + '</tr>';

  // Cuerpo
  const distTbody = distTabla.querySelector('tbody');
  distTbody.innerHTML = orden.map((rid, i) => {
    const celdas = orden.map((cid, j) => {
      const val = distancias[i][j];
      let cls = '';
      let txt = val === Infinity ? '∞' : val;
      if (i === j)          { cls = 'celda-cero'; txt = '0'; }
      else if (val === Infinity) cls = 'celda-inf';
      return `<td class="${cls}">${txt}</td>`;
    }).join('');
    return `<tr><th>${grafo.nodos.get(rid)?.label ?? rid}</th>${celdas}</tr>`;
  }).join('');

  // ─── Matriz de Recorridos (Next-hop) ───
  // Encabezado
  const recThead = recTabla.querySelector('thead');
  recThead.innerHTML = '<tr><th></th>' +
    orden.map((id) => `<th>${grafo.nodos.get(id)?.label ?? id}</th>`).join('') + '</tr>';

  // Cuerpo
  const recTbody = recTabla.querySelector('tbody');
  recTbody.innerHTML = orden.map((rid, i) => {
    const celdas = orden.map((cid, j) => {
      const nextIdx = recorridos[i][j];
      let cls = '';
      let txt = '—';
      if (nextIdx !== null && nextIdx !== undefined) {
        const nextId = orden[nextIdx];
        txt = grafo.nodos.get(nextId)?.label ?? nextId;
        if (i === j) cls = 'celda-cero';
      } else {
        cls = 'celda-inf';
      }
      return `<td class="${cls}">${txt}</td>`;
    }).join('');
    return `<tr><th>${grafo.nodos.get(rid)?.label ?? rid}</th>${celdas}</tr>`;
  }).join('');

  seccion.style.display = 'block';
}
