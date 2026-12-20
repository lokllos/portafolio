// herramientas.js: calculadoras financieras referenciales. Todo corre en el navegador.
(() => {
  const grid = document.getElementById("herramientas-grid");
  if (!grid) return;

  const clp = new Intl.NumberFormat("es-CL", { style: "currency", currency: "CLP", maximumFractionDigits: 0 });
  const num = new Intl.NumberFormat("es-CL", { maximumFractionDigits: 1 });
  const error = (t) => `<p class="res-error">${t}</p>`;
  const charts = {};

  // campos: [id, etiqueta, valor de ejemplo, mínimo permitido]
  const HERRAMIENTAS = [
    {
      id: "equilibrio",
      titulo: "Punto de equilibrio",
      ayuda: "¿Cuántas unidades debes vender al mes para no perder dinero?",
      campos: [
        ["cf", "Costos fijos mensuales (CLP)", 1500000],
        ["p", "Precio de venta por unidad (CLP)", 8000],
        ["cv", "Costo variable por unidad (CLP)", 3500]
      ],
      calcular: ({ cf, p, cv }) => {
        if (p <= cv) return error("El precio de venta debe ser mayor que el costo variable.");
        const u = Math.ceil(cf / (p - cv));
        return `<p class="res-grande">${num.format(u)} unidades al mes</p>
                <p>Ventas necesarias: <strong>${clp.format(u * p)}</strong>. Cada unidad aporta ${clp.format(p - cv)} para cubrir los costos fijos.</p>`;
      }
    },
    {
      id: "rotacion",
      titulo: "Rotación de inventario",
      ayuda: "¿Cuántas veces se renueva tu stock y cuántos días tarda en venderse?",
      campos: [
        ["cvta", "Costo de ventas del período (CLP)", 12000000],
        ["ii", "Inventario inicial (CLP)", 2500000],
        ["ifi", "Inventario final (CLP)", 3100000],
        ["d", "Días del período", 365]
      ],
      calcular: ({ cvta, ii, ifi, d }) => {
        const prom = (ii + ifi) / 2;
        if (prom <= 0 || cvta <= 0 || d <= 0) return error("Ingresa valores mayores que cero.");
        const r = cvta / prom;
        return `<p class="res-grande">${num.format(r)} veces</p>
                <p>Tu inventario se renueva ${num.format(r)} veces en el período: dura en promedio <strong>${num.format(d / r)} días</strong> antes de venderse.</p>`;
      }
    },
    {
      id: "flujo",
      titulo: "Flujo de caja a 6 meses",
      ayuda: "¿Te alcanza la caja los próximos meses?",
      campos: [
        ["si", "Saldo inicial (CLP)", 1000000],
        ["ing", "Ingresos del primer mes (CLP)", 3500000],
        ["egr", "Egresos mensuales (CLP)", 3200000],
        ["g", "Crecimiento mensual de ingresos (%)", 2, -50]
      ],
      grafico: true,
      calcular: ({ si, ing, egr, g }) => {
        const serie = [];
        let saldo = si;
        for (let m = 0; m < 6; m++) {
          saldo += ing * Math.pow(1 + g / 100, m) - egr;
          serie.push(Math.round(saldo));
        }
        const neg = serie.findIndex((s) => s < 0);
        const msg = neg >= 0
          ? `<p class="res-error">En el mes ${neg + 1} el saldo queda negativo: hay que financiarlo o reducir egresos.</p>`
          : `<p>La caja se mantiene positiva y al mes 6 llegas a <strong>${clp.format(serie[5])}</strong>.</p>`;
        return { html: `<p class="res-grande">${clp.format(serie[5])} al mes 6</p>${msg}`, serie };
      }
    }
  ];

  grid.innerHTML = HERRAMIENTAS.map((h) => `
    <article class="herramienta-card" aria-labelledby="h-${h.id}">
      <h3 id="h-${h.id}">${h.titulo}</h3>
      <p class="ayuda">${h.ayuda}</p>
      <div class="campos">
        ${h.campos.map(([id, etiqueta, valor, min = 0]) => `
          <label class="field"><span>${etiqueta}</span>
            <input type="number" inputmode="decimal" min="${min}" step="any" id="${h.id}-${id}" value="${valor}">
          </label>`).join("")}
      </div>
      ${h.grafico ? `<div class="chart-mini"><canvas id="${h.id}-chart" role="img" aria-label="Saldo proyectado a 6 meses"></canvas></div>` : ""}
      <div class="resultado" id="${h.id}-res" aria-live="polite"></div>
    </article>`).join("");

  function leer(h) {
    const v = {};
    h.campos.forEach(([id, , , min = 0]) => {
      const n = parseFloat(document.getElementById(`${h.id}-${id}`).value);
      v[id] = Math.min(1e12, Math.max(min, Number.isFinite(n) ? n : 0));
    });
    return v;
  }

  function actualizar(h) {
    const r = h.calcular(leer(h));
    document.getElementById(`${h.id}-res`).innerHTML = typeof r === "string" ? r : r.html;
    const chart = charts[h.id];
    if (chart && r.serie) {
      chart.data.datasets[0].data = r.serie;
      chart.update();
    }
  }

  HERRAMIENTAS.forEach((h) => {
    if (h.grafico && typeof Chart !== "undefined") {
      charts[h.id] = new Chart(document.getElementById(`${h.id}-chart`), {
        type: "line",
        data: {
          labels: ["Mes 1", "Mes 2", "Mes 3", "Mes 4", "Mes 5", "Mes 6"],
          datasets: [{ data: [], borderColor: "#1f5c4d", backgroundColor: "rgba(31,92,77,0.12)", fill: true, tension: 0.25 }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { display: false }, tooltip: { callbacks: { label: (c) => clp.format(c.parsed.y) } } },
          scales: { y: { ticks: { callback: (v) => clp.format(v) } } }
        }
      });
    }
    h.campos.forEach(([id]) => document.getElementById(`${h.id}-${id}`).addEventListener("input", () => actualizar(h)));
    actualizar(h);
  });
})();