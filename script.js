const STORAGE_CERTS_KEY = "portafolio_certificados_v4";
const STORAGE_SERVS_KEY = "portafolio_servicios_v1";
const SESSION_ADMIN_KEY = "portafolio_admin_desbloqueado_v1";
const ADMIN_PIN_SALT = "portafolio_ac_2026";
const CATEGORIAS_BASE = ["Finanzas", "Gestión", "Tecnología", "Marketing y diseño", "Idiomas", "General"];

const SERVICIOS_DEFAULT = [
  { nombre: "Inventarios y proveedores", detalle: "Orden del stock, control de proveedores y apoyo en sistemas ERP.", clave: "erp|pos" },
  { nombre: "Cuentas contables", detalle: "Libro diario, libro mayor y cuentas T para pymes.", clave: "contable" },
  { nombre: "Flujo de caja operativo", detalle: "Seguimiento de ingresos y egresos para anticipar las necesidades de caja.", clave: "contable" },
  { nombre: "Excel y bases de datos", detalle: "Planillas ordenadas, bases de datos y reportes en Excel.", clave: "excel" },
  { nombre: "Diseño con Canva", detalle: "Afiches, flujos de trabajo y presentaciones.", clave: "canva" },
  { nombre: "Marketing digital para pymes", detalle: "Análisis de planes de marketing para pequeñas empresas.", clave: "marketing" },
  { nombre: "Automatización con IA", detalle: "Prototipos y programas pequeños en Python con asistencia de IA.", clave: "python|ia|agente|automat" }
];

let certificados = [];
let servicios = [];
let versionArchivo = "";
let filtroActual = "Todos";
let chartCategorias = null;
let chartHoras = null;
let archivoJSON = null;
const pdfFaltantes = new Set();

// Elementos Admin / PIN
const bloqueoAdminEl = document.getElementById("bloqueo-admin");
const panelAdminEl = document.getElementById("panel-admin");
const formPinEl = document.getElementById("form-pin-admin");
const inputPinEl = document.getElementById("input-pin-admin");
const estadoPinEl = document.getElementById("estado-pin-msg");

// Elementos Certificados
const filtrosEl = document.getElementById("filtros-container");
const listaEl = document.getElementById("lista-certificados");
const formCert = document.getElementById("form-certificado");
const certIndex = document.getElementById("cert-index");
const certTitulo = document.getElementById("cert-titulo");
const certInst = document.getElementById("cert-institucion");
const certCat = document.getElementById("cert-categoria");
const certFecha = document.getElementById("cert-fecha");
const certHoras = document.getElementById("cert-horas");
const certArchivo = document.getElementById("cert-archivo");
const certResumen = document.getElementById("cert-resumen");
const btnGuardarCert = document.getElementById("btn-guardar-cert");
const btnCancelarCert = document.getElementById("btn-cancelar-edicion");
const estadoCertMsg = document.getElementById("estado-msg");

// Elementos Servicios
const formServ = document.getElementById("form-servicio");
const servIndex = document.getElementById("serv-index");
const servNombre = document.getElementById("serv-nombre");
const servClave = document.getElementById("serv-clave");
const servDetalle = document.getElementById("serv-detalle");
const btnGuardarServ = document.getElementById("btn-guardar-serv");
const btnCancelarServ = document.getElementById("btn-cancelar-serv");
const estadoServMsg = document.getElementById("estado-serv-msg");
const adminListaServs = document.getElementById("admin-lista-servicios");

let adminDesbloqueado = sessionStorage.getItem(SESSION_ADMIN_KEY) === "1";
let hashEsperadoPromise = null;

async function hashPin(pin) {
  const data = new TextEncoder().encode(`${ADMIN_PIN_SALT}:${pin}`);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function obtenerHashEsperado() {
  if (!hashEsperadoPromise) hashEsperadoPromise = hashPin("140497");
  return hashEsperadoPromise;
}

const esRutaAdmin = () => location.hash === "#gestor" || location.hash === "#admin";
const esGestor = () => esRutaAdmin() && adminDesbloqueado;

const PALETA = ["#16202a", "#b68d3e", "#1f5c4d", "#3c6e71", "#6c757d", "#8f6b24"];
const colorDe = (cat) => {
  const cats = [...new Set(certificados.map((c) => c.categoria || "General"))];
  const idx = cats.indexOf(cat || "General");
  return PALETA[(idx >= 0 ? idx : 0) % PALETA.length];
};

const CONTACTO = {
  correo: "adrianingenierias@outlook.cl",
  whatsapp: ""
};

const sinTildes = (t) => t.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
const correoOk = () => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(CONTACTO.correo);
const whatsappOk = () => /^\d{8,15}$/.test(CONTACTO.whatsapp);

function mailtoUrl(asunto, cuerpo) {
  return `mailto:${CONTACTO.correo}?subject=${encodeURIComponent(asunto)}&body=${encodeURIComponent(cuerpo)}`;
}

function compilarRegexServicio(clave) {
  const limpia = String(clave || "").trim();
  if (!limpia) return null;
  try {
    return new RegExp(limpia, "i");
  } catch (_) {
    const escapada = limpia.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp(escapada, "i");
  }
}

/* ---------- Limpieza ---------- */
const CP1252 = {
  "€": 128, "‚": 130, "ƒ": 131, "„": 132, "…": 133, "†": 134, "‡": 135, "ˆ": 136,
  "‰": 137, "Š": 138, "‹": 139, "Œ": 140, "Ž": 142, "‘": 145, "’": 146, "“": 147,
  "”": 148, "•": 149, "–": 150, "—": 151, "˜": 152, "™": 153, "š": 154, "›": 155,
  "œ": 156, "ž": 158, "Ÿ": 159
};

function arreglarMojibake(texto) {
  if (!/[ÂÃâ]/.test(texto)) return texto;
  try {
    const bytes = Uint8Array.from([...texto], (c) => {
      const n = CP1252[c] ?? c.charCodeAt(0);
      if (n > 255) throw new Error("no mojibake");
      return n;
    });
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch (_) {
    return texto;
  }
}

function limpiarTexto(valor) {
  if (typeof valor !== "string") return "";
  return arreglarMojibake(valor)
    .replace(/[\u0000-\u001F\u007F\uFFFD]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function escaparHtml(texto) {
  return limpiarTexto(String(texto ?? ""))
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function rutaSegura(ruta) {
  return /^certificados\/[^:?#]+\.pdf$/i.test(ruta) && !ruta.includes("..");
}

function normalizarCertificado(item) {
  const h = item.horas === null || item.horas === "" ? NaN : Number(item.horas);
  const archivo = limpiarTexto(item.archivo).slice(0, 240);
  return {
    titulo: limpiarTexto(item.titulo).slice(0, 120) || "Certificado sin título",
    institucion: limpiarTexto(item.institucion).slice(0, 120) || "Por revisar",
    categoria: limpiarTexto(item.categoria).slice(0, 40) || "General",
    resumen: limpiarTexto(item.resumen).slice(0, 260),
    fecha: limpiarTexto(String(item.fecha ?? "")).slice(0, 24),
    horas: Number.isFinite(h) ? Math.min(2000, Math.max(0, Math.round(h * 10) / 10)) : null,
    archivo: rutaSegura(archivo) ? archivo : ""
  };
}

function normalizarServicio(item) {
  return {
    nombre: limpiarTexto(item.nombre).slice(0, 80) || "Servicio sin nombre",
    detalle: limpiarTexto(item.detalle).slice(0, 240),
    clave: limpiarTexto(item.clave).slice(0, 80)
  };
}

/* ---------- Persistencia ---------- */
function leerServiciosGuardados() {
  try {
    const raw = localStorage.getItem(STORAGE_SERVS_KEY);
    if (!raw) return SERVICIOS_DEFAULT.map(normalizarServicio);
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length
      ? parsed.map(normalizarServicio)
      : SERVICIOS_DEFAULT.map(normalizarServicio);
  } catch (_) {
    return SERVICIOS_DEFAULT.map(normalizarServicio);
  }
}

function guardarServiciosLocal() {
  try {
    localStorage.setItem(STORAGE_SERVS_KEY, JSON.stringify(servicios));
  } catch (_) {}
}

async function leerArchivo() {
  const res = await fetch("./certificados.json", { cache: "no-store" });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = await res.json();
  const lista = Array.isArray(data) ? data : data.certificados;
  if (!Array.isArray(lista)) throw new Error("formato no válido");
  return {
    version: Array.isArray(data) ? "" : String(data.actualizado || ""),
    lista: lista.map(normalizarCertificado),
    servicios: Array.isArray(data.servicios) ? data.servicios.map(normalizarServicio) : null
  };
}

function leerBorrador() {
  try {
    const raw = localStorage.getItem(STORAGE_CERTS_KEY);
    if (!raw) return null;
    const obj = JSON.parse(raw);
    if (!obj || !Array.isArray(obj.lista)) throw new Error("borrador inválido");
    return { base: String(obj.base || ""), lista: obj.lista.map(normalizarCertificado), raw };
  } catch (_) {
    localStorage.removeItem(STORAGE_CERTS_KEY);
    return null;
  }
}

function guardarBorrador() {
  if (!esGestor()) return;
  try {
    localStorage.setItem(STORAGE_CERTS_KEY, JSON.stringify({ base: versionArchivo, lista: certificados }));
  } catch (_) {}
}

async function cargarDatos() {
  servicios = leerServiciosGuardados();
  let archivo = null;
  try {
    archivo = await leerArchivo();
  } catch (err) {
    listaEl.innerHTML = `<p>No se pudo leer certificados.json (${escaparHtml(err.message)}). Abre el sitio con Live Server.</p>`;
  }
  if (archivo) {
    versionArchivo = archivo.version;
    certificados = archivo.lista;
    if (!localStorage.getItem(STORAGE_SERVS_KEY) && archivo.servicios) {
      servicios = archivo.servicios;
    }
  }
  const borrador = esGestor() ? leerBorrador() : null;
  if (borrador && (!archivo || borrador.base === versionArchivo)) {
    certificados = borrador.lista;
  } else if (borrador) {
    localStorage.setItem(STORAGE_CERTS_KEY + "_respaldo", borrador.raw);
    localStorage.removeItem(STORAGE_CERTS_KEY);
  }
  refrescarTodo(false);
  verificarPdfs();
}

async function verificarPdfs() {
  pdfFaltantes.clear();
  if (!esGestor() || location.protocol === "file:") return;
  await Promise.all(certificados.map(async (c) => {
    if (!c.archivo) return;
    try {
      const r = await fetch(encodeURI(c.archivo), { method: "HEAD" });
      if (!r.ok) pdfFaltantes.add(c.archivo);
    } catch (_) {
      pdfFaltantes.add(c.archivo);
    }
  }));
  renderizarCertificados();
}

async function guardarJSON() {
  versionArchivo = new Date().toISOString();
  const payload = { version: 3, actualizado: versionArchivo, certificados, servicios };
  const texto = JSON.stringify(payload, null, 2);

  if ("showSaveFilePicker" in window) {
    try {
      if (!archivoJSON) {
        archivoJSON = await showSaveFilePicker({
          suggestedName: "certificados.json",
          types: [{ description: "JSON", accept: { "application/json": [".json"] } }]
        });
      }
      const w = await archivoJSON.createWritable();
      await w.write(texto);
      await w.close();
      guardarBorrador();
      guardarServiciosLocal();
      return mostrarEstado("Respaldo guardado en disco.");
    } catch (e) {
      if (e.name === "AbortError") return;
      archivoJSON = null;
    }
  }
  const url = URL.createObjectURL(new Blob([texto], { type: "application/json;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = "certificados.json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  guardarBorrador();
  guardarServiciosLocal();
  mostrarEstado("Respaldo JSON descargado.");
}

async function importarJSON(file) {
  try {
    const data = JSON.parse(await file.text());
    const lista = Array.isArray(data) ? data : data.certificados;
    if (!Array.isArray(lista)) throw new Error("JSON sin arreglo de certificados");
    certificados = lista.map(normalizarCertificado);
    if (Array.isArray(data.servicios)) {
      servicios = data.servicios.map(normalizarServicio);
      guardarServiciosLocal();
    }
    refrescarTodo(true);
    mostrarEstado(`Importados ${certificados.length} certificados.`);
  } catch (err) {
    mostrarEstado(`Error al importar: ${err.message}`);
  }
}

/* ---------- Renderizado ---------- */
function mostrarEstado(texto, destino = estadoCertMsg) {
  if (!destino) return;
  destino.textContent = texto;
  clearTimeout(destino._timer);
  destino._timer = setTimeout(() => { destino.textContent = ""; }, 4500);
}

function aplicarModo() {
  const enRuta = esRutaAdmin();
  const desbloqueado = enRuta && adminDesbloqueado;
  document.body.classList.toggle("modo-gestor", desbloqueado);
  if (bloqueoAdminEl) bloqueoAdminEl.hidden = !enRuta || desbloqueado;
  if (panelAdminEl) panelAdminEl.hidden = !desbloqueado;
}

function botonesContacto(servicio) {
  const msg = `Hola Adrián, me interesa tu servicio de ${servicio}.`;
  const asunto = `Consulta: ${servicio}`;
  const botones = [];

  if (whatsappOk()) {
    botones.push(`<a class="btn-contacto" href="https://wa.me/${CONTACTO.whatsapp}?text=${encodeURIComponent(msg)}" target="_blank" rel="noopener">WhatsApp</a>`);
  }
  if (correoOk()) {
    const cls = whatsappOk() ? " btn-contacto-sec" : "";
    botones.push(`<a class="btn-contacto${cls}" href="${mailtoUrl(asunto, msg)}">Correo</a>`);
  }
  return botones.join("");
}

function renderizarServicios() {
  const el = document.getElementById("lista-servicios");
  if (el) {
    el.innerHTML = servicios.map((s) => {
      const rx = compilarRegexServicio(s.clave);
      const resp = rx ? certificados.filter((c) => rx.test(sinTildes(`${c.titulo} ${c.institucion}`))) : [];
      const respaldo = resp.length
        ? `<details class="respaldo"><summary>Respaldado por ${resp.length} certificado${resp.length > 1 ? "s" : ""}</summary><ul>${resp.map((c) =>
            `<li>${c.archivo ? `<a href="${escaparHtml(encodeURI(c.archivo))}" target="_blank" rel="noopener">${escaparHtml(c.titulo)}</a>` : escaparHtml(c.titulo)}</li>`).join("")}</ul></details>`
        : `<p class="respaldo-vacio">Experiencia práctica, sin certificado asociado</p>`;
      return `<article class="servicio-card"><div><h3>${escaparHtml(s.nombre)}</h3><p>${escaparHtml(s.detalle)}</p></div>${respaldo}<div class="card-actions">${botonesContacto(s.nombre)}</div></article>`;
    }).join("");
  }

  if (adminListaServs && esGestor()) {
    adminListaServs.innerHTML = servicios.map((s, idx) => `
      <div class="admin-row">
        <div class="admin-row-info">
          <strong>${escaparHtml(s.nombre)}</strong>
          <small>${escaparHtml(s.detalle)}${s.clave ? ` · clave: ${escaparHtml(s.clave)}` : ""}</small>
        </div>
        <div class="card-actions">
          <button type="button" class="btn-editar" data-serv-edit="${idx}">Editar</button>
          <button type="button" class="btn-eliminar" data-serv-del="${idx}">Eliminar</button>
        </div>
      </div>`).join("");

    adminListaServs.querySelectorAll("[data-serv-edit]").forEach((b) =>
      b.addEventListener("click", () => cargarEdicionServicio(Number(b.dataset.servEdit)))
    );
    adminListaServs.querySelectorAll("[data-serv-del]").forEach((b) =>
      b.addEventListener("click", () => eliminarServicio(Number(b.dataset.servDel)))
    );
  }
}

function sincronizarCategoriasSelect() {
  if (!certCat) return;
  const todas = new Set([...CATEGORIAS_BASE, ...certificados.map((c) => c.categoria)]);
  const existentes = new Set([...certCat.options].map((o) => o.value));
  todas.forEach((c) => { if (!existentes.has(c)) certCat.add(new Option(c, c)); });
}

function actualizarResumen() {
  document.getElementById("total-certificados").textContent = certificados.length;
  const totalHoras = certificados.reduce((acc, c) => acc + (c.horas || 0), 0);
  document.getElementById("total-horas").textContent = Math.round(totalHoras * 10) / 10;
  document.getElementById("total-categorias").textContent =
    new Set(certificados.map((c) => c.categoria || "General")).size;
}

function renderizarFiltros() {
  if (!filtrosEl) return;
  const cats = ["Todos", ...new Set(certificados.map((c) => c.categoria || "General"))];
  if (!cats.includes(filtroActual)) filtroActual = "Todos";
  filtrosEl.innerHTML = cats.map((cat) => {
    const color = cat === "Todos" ? "#16202a" : colorDe(cat);
    return `<button type="button" class="btn-filtro ${cat === filtroActual ? "active" : ""}" style="--cat: ${color}" data-cat="${escaparHtml(cat)}">${escaparHtml(cat)}</button>`;
  }).join("");

  filtrosEl.querySelectorAll(".btn-filtro").forEach((btn) => {
    btn.addEventListener("click", () => {
      filtroActual = btn.dataset.cat;
      renderizarFiltros();
      renderizarCertificados();
    });
  });
}

function renderizarCertificados() {
  if (!listaEl) return;
  const visibles = certificados
    .map((item, idx) => ({ item, idx }))
    .filter(({ item }) => filtroActual === "Todos" || item.categoria === filtroActual);

  if (!visibles.length) {
    listaEl.innerHTML = "<p>No hay certificados en esta categoría.</p>";
    return;
  }

  listaEl.innerHTML = visibles.map(({ item, idx }) => {
    const color = colorDe(item.categoria);
    const faltaPdf = pdfFaltantes.has(item.archivo);
    const horasTexto = item.horas === null ? "Horas no declaradas" : `${item.horas} h`;
    const enlace = item.archivo
      ? `<a class="btn-ver" href="${escaparHtml(encodeURI(item.archivo))}" target="_blank" rel="noopener">Abrir PDF</a>`
      : "";
    const accionesGestor = esGestor()
      ? `<div class="card-actions" style="margin-top: 8px;">
           <button type="button" class="btn-editar" data-idx="${idx}">Editar</button>
           <button type="button" class="btn-eliminar" data-idx="${idx}">Eliminar</button>
         </div>`
      : "";

    return `
      <article class="cert-card" style="--cat: ${color}">
        <div>
          <span class="cert-badge" style="border-left: 4px solid ${color}">${escaparHtml(item.categoria)}</span>
          <h3>${escaparHtml(item.titulo)}</h3>
          <p class="cert-meta">${escaparHtml(item.institucion)}${item.fecha ? ` · ${escaparHtml(item.fecha)}` : ""} · ${horasTexto}</p>
          ${item.resumen ? `<p class="cert-resumen">${escaparHtml(item.resumen)}</p>` : ""}
          ${faltaPdf && esGestor() ? `<p class="pdf-faltante">Archivo no encontrado: ${escaparHtml(item.archivo)}</p>` : ""}
        </div>
        <div>${enlace}${accionesGestor}</div>
      </article>`;
  }).join("");

  if (esGestor()) {
    listaEl.querySelectorAll(".btn-editar").forEach((b) =>
      b.addEventListener("click", () => cargarEdicionCertificado(Number(b.dataset.idx)))
    );
    listaEl.querySelectorAll(".btn-eliminar").forEach((b) =>
      b.addEventListener("click", () => eliminarCertificado(Number(b.dataset.idx)))
    );
  }
}

function renderizarGraficos() {
  if (typeof Chart === "undefined") return;
  const conteo = {};
  const horas = {};
  certificados.forEach((c) => {
    const cat = c.categoria || "General";
    conteo[cat] = (conteo[cat] || 0) + 1;
    horas[cat] = (horas[cat] || 0) + (c.horas || 0);
  });
  const labels = Object.keys(conteo);
  const colors = labels.map(colorDe);

  chartCategorias?.destroy();
  chartHoras?.destroy();

  const ctxCat = document.getElementById("graficoCategorias");
  const ctxHrs = document.getElementById("graficoHoras");
  if (!ctxCat || !ctxHrs) return;

  chartCategorias = new Chart(ctxCat, {
    type: "doughnut",
    data: { labels, datasets: [{ data: labels.map((l) => conteo[l]), backgroundColor: colors }] },
    options: { responsive: true, maintainAspectRatio: false, plugins: { title: { display: true, text: "Certificados por área" } } }
  });

  chartHoras = new Chart(ctxHrs, {
    type: "bar",
    data: { labels, datasets: [{ label: "Horas", data: labels.map((l) => horas[l]), backgroundColor: colors }] },
    options: { responsive: true, maintainAspectRatio: false, plugins: { title: { display: true, text: "Horas declaradas por área" } } }
  });
}

function refrescarTodo(persistir = true) {
  if (persistir) {
    guardarBorrador();
    guardarServiciosLocal();
  }
  sincronizarCategoriasSelect();
  actualizarResumen();
  renderizarServicios();
  renderizarFiltros();
  renderizarCertificados();
  renderizarGraficos();
}

/* ---------- CRUD Certificados ---------- */
function limpiarFormCert() {
  if (!formCert) return;
  certIndex.value = "";
  formCert.reset();
  btnGuardarCert.textContent = "Agregar certificado";
  btnCancelarCert.hidden = true;
}

function cargarEdicionCertificado(idx) {
  const item = certificados[idx];
  if (!item || !formCert) return;
  certIndex.value = String(idx);
  certTitulo.value = item.titulo;
  certInst.value = item.institucion;
  sincronizarCategoriasSelect();
  certCat.value = item.categoria;
  certFecha.value = item.fecha;
  certHoras.value = item.horas === null ? "" : String(item.horas);
  certArchivo.value = item.archivo;
  certResumen.value = item.resumen;
  btnGuardarCert.textContent = "Guardar cambios";
  btnCancelarCert.hidden = false;
  panelAdminEl?.scrollIntoView({ behavior: "smooth", block: "start" });
}

function eliminarCertificado(idx) {
  const item = certificados[idx];
  if (!item || !confirm(`¿Eliminar certificado "${item.titulo}"?`)) return;
  certificados.splice(idx, 1);
  if (Number(certIndex.value) === idx) limpiarFormCert();
  refrescarTodo();
  mostrarEstado("Certificado eliminado.");
}

formCert?.addEventListener("submit", (e) => {
  e.preventDefault();
  const nuevo = normalizarCertificado({
    titulo: certTitulo.value,
    institucion: certInst.value,
    categoria: certCat.value,
    fecha: certFecha.value,
    horas: certHoras.value,
    archivo: certArchivo.value,
    resumen: certResumen.value
  });
  const idx = certIndex.value === "" ? -1 : Number(certIndex.value);
  if (idx >= 0 && certificados[idx]) {
    certificados[idx] = nuevo;
    mostrarEstado("Certificado actualizado.");
  } else {
    certificados.push(nuevo);
    mostrarEstado("Certificado agregado.");
  }
  limpiarFormCert();
  refrescarTodo();
});

btnCancelarCert?.addEventListener("click", limpiarFormCert);

/* ---------- CRUD Servicios ---------- */
function limpiarFormServ() {
  if (!formServ) return;
  servIndex.value = "";
  formServ.reset();
  btnGuardarServ.textContent = "Agregar servicio";
  btnCancelarServ.hidden = true;
}

function cargarEdicionServicio(idx) {
  const item = servicios[idx];
  if (!item || !formServ) return;
  servIndex.value = String(idx);
  servNombre.value = item.nombre;
  servClave.value = item.clave;
  servDetalle.value = item.detalle;
  btnGuardarServ.textContent = "Guardar cambios";
  btnCancelarServ.hidden = false;
  formServ.scrollIntoView({ behavior: "smooth", block: "start" });
}

function eliminarServicio(idx) {
  const item = servicios[idx];
  if (!item || !confirm(`¿Eliminar servicio "${item.nombre}"?`)) return;
  servicios.splice(idx, 1);
  if (Number(servIndex.value) === idx) limpiarFormServ();
  guardarServiciosLocal();
  renderizarServicios();
  mostrarEstado("Servicio eliminado.", estadoServMsg);
}

formServ?.addEventListener("submit", (e) => {
  e.preventDefault();
  const nuevo = normalizarServicio({
    nombre: servNombre.value,
    clave: servClave.value,
    detalle: servDetalle.value
  });
  const idx = servIndex.value === "" ? -1 : Number(servIndex.value);
  if (idx >= 0 && servicios[idx]) {
    servicios[idx] = nuevo;
    mostrarEstado("Servicio actualizado.", estadoServMsg);
  } else {
    servicios.push(nuevo);
    mostrarEstado("Servicio agregado.", estadoServMsg);
  }
  limpiarFormServ();
  guardarServiciosLocal();
  renderizarServicios();
});

btnCancelarServ?.addEventListener("click", limpiarFormServ);

/* ---------- PIN, pestañas y acciones globales ---------- */
formPinEl?.addEventListener("submit", async (e) => {
  e.preventDefault();
  const pin = (inputPinEl?.value || "").replace(/\s+/g, "");
  if (!/^\d{6}$/.test(pin)) {
    mostrarEstado("Ingresa un PIN numérico de 6 dígitos.", estadoPinEl);
    return;
  }

  const [actual, esperado] = await Promise.all([hashPin(pin), obtenerHashEsperado()]);
  if (actual !== esperado) {
    mostrarEstado("PIN incorrecto.", estadoPinEl);
    inputPinEl.value = "";
    inputPinEl.focus();
    return;
  }

  adminDesbloqueado = true;
  sessionStorage.setItem(SESSION_ADMIN_KEY, "1");
  inputPinEl.value = "";
  mostrarEstado("", estadoPinEl);
  aplicarModo();
  renderizarServicios();
  renderizarCertificados();
  verificarPdfs();
});

document.getElementById("btn-bloquear-admin")?.addEventListener("click", () => {
  adminDesbloqueado = false;
  sessionStorage.removeItem(SESSION_ADMIN_KEY);
  limpiarFormCert();
  limpiarFormServ();
  aplicarModo();
  renderizarServicios();
  renderizarCertificados();
});

document.querySelectorAll("[data-tab]").forEach((btn) => {
  btn.addEventListener("click", () => {
    const tab = btn.dataset.tab;
    document.querySelectorAll("[data-tab]").forEach((b) => {
      const activa = b.dataset.tab === tab;
      b.classList.toggle("active", activa);
      b.setAttribute("aria-selected", String(activa));
    });
    document.getElementById("admin-tab-certificados").hidden = tab !== "certificados";
    document.getElementById("admin-tab-servicios").hidden = tab !== "servicios";
  });
});

document.getElementById("btn-exportar-json")?.addEventListener("click", guardarJSON);
document.getElementById("input-importar-json")?.addEventListener("change", (e) => {
  const file = e.target.files?.[0];
  if (file) importarJSON(file);
  e.target.value = "";
});

document.getElementById("btn-restablecer")?.addEventListener("click", async () => {
  if (!confirm("¿Restablecer certificados y servicios desde el archivo local?")) return;
  localStorage.removeItem(STORAGE_CERTS_KEY);
  localStorage.removeItem(STORAGE_SERVS_KEY);
  archivoJSON = null;
  limpiarFormCert();
  limpiarFormServ();
  await cargarDatos();
  mostrarEstado("Restablecido desde disco.");
});

const ctaContacto = document.getElementById("cta-contacto");
if (ctaContacto && correoOk()) {
  ctaContacto.href = mailtoUrl(
    "Consulta profesional — Portafolio Adrián Cazor",
    "Hola Adrián, me gustaría conversar contigo desde tu portafolio."
  );
  ctaContacto.removeAttribute("target");
  ctaContacto.removeAttribute("rel");
}

window.addEventListener("hashchange", () => {
  aplicarModo();
  renderizarCertificados();
  renderizarServicios();
  verificarPdfs();
});

aplicarModo();
cargarDatos();