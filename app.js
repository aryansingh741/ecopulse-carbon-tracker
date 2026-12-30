const STORAGE_KEY = "ecopulse_entries_v1";
const GOAL_KEY = "ecopulse_goal_v1";

const FACTORS = {
  electricity: { label: "Electricity", unit: "kWh", factor: 0.82 },
  petrol: { label: "Petrol Commute", unit: "km", factor: 0.19 },
  bus: { label: "Public Bus", unit: "km", factor: 0.08 },
  water: { label: "Water Usage", unit: "liters", factor: 0.0003 },
  waste: { label: "Waste", unit: "kg", factor: 0.58 },
  meals: { label: "Heavy Meals", unit: "meals", factor: 2.5 },
};

function getDemoEntries() {
  const daysAgo = (n) => {
    const d = new Date();
    d.setDate(d.getDate() - n);
    return d.toISOString().slice(0, 10);
  };
  return [
    { id: crypto.randomUUID(), date: daysAgo(0), category: "electricity", zone: "Hostel Room", amount: 7.5, note: "Laptop, fan, and evening AC" },
    { id: crypto.randomUUID(), date: daysAgo(1), category: "petrol", zone: "Daily Commute", amount: 18, note: "Round trip to campus" },
    { id: crypto.randomUUID(), date: daysAgo(1), category: "meals", zone: "Campus Canteen", amount: 2, note: "Lunch and dinner" },
    { id: crypto.randomUUID(), date: daysAgo(2), category: "electricity", zone: "Computer Lab", amount: 11.2, note: "Project simulation run" },
    { id: crypto.randomUUID(), date: daysAgo(3), category: "bus", zone: "Daily Commute", amount: 24, note: "Switched to city bus" },
    { id: crypto.randomUUID(), date: daysAgo(4), category: "waste", zone: "Hostel Room", amount: 1.8, note: "Packaging waste" },
    { id: crypto.randomUUID(), date: daysAgo(5), category: "water", zone: "Hostel Room", amount: 145, note: "Daily usage estimate" },
    { id: crypto.randomUUID(), date: daysAgo(6), category: "electricity", zone: "Academic Block", amount: 6.0, note: "Study hall session" },
  ];
}

let entries = loadEntries();
let monthlyGoal = Number(localStorage.getItem(GOAL_KEY)) || 180;

function loadEntries() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const demo = getDemoEntries();
      localStorage.setItem(STORAGE_KEY, JSON.stringify(demo));
      return demo;
    }
    return JSON.parse(raw);
  } catch {
    return getDemoEntries();
  }
}

function saveEntries() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
}

function calcCo2(entry) {
  const f = FACTORS[entry.category]?.factor ?? 0;
  return entry.amount * f;
}

function showToast(msg) {
  const el = document.getElementById("toast");
  el.textContent = msg;
  el.classList.add("show");
  setTimeout(() => el.classList.remove("show"), 2600);
}

function formatNum(n, digits = 1) {
  return Number(n).toFixed(digits);
}

function switchView(view) {
  document.querySelectorAll(".view").forEach((v) => v.classList.remove("active"));
  document.querySelectorAll(".nav-btn").forEach((b) => b.classList.remove("active"));
  document.getElementById(`view-${view}`).classList.add("active");
  document.querySelector(`[data-view="${view}"]`).classList.add("active");
  const titles = {
    dashboard: "Sustainability Dashboard",
    log: "Log Daily Resource Usage",
    history: "Activity History & Audit",
    tips: "Smart Reduction Insights",
  };
  document.getElementById("viewTitle").textContent = titles[view];
}

function renderDashboard() {
  const total = entries.reduce((sum, e) => sum + calcCo2(e), 0);
  const elec = entries
    .filter((e) => e.category === "electricity")
    .reduce((sum, e) => sum + calcCo2(e), 0);

  const byCat = {};
  entries.forEach((e) => {
    byCat[e.category] = (byCat[e.category] || 0) + calcCo2(e);
  });

  const sortedCats = Object.entries(byCat).sort((a, b) => b[1] - a[1]);
  const top = sortedCats[0];
  const pct = Math.min((total / monthlyGoal) * 100, 100);
  const rawPct = (total / monthlyGoal) * 100;

  document.getElementById("kpiTotal").textContent = `${formatNum(total)} kg`;
  document.getElementById("kpiGoalPct").textContent = `${formatNum(rawPct, 0)}% of ${monthlyGoal} kg goal`;
  document.getElementById("kpiElectricity").textContent = `${formatNum(elec)} kg`;
  document.getElementById("kpiTopCategory").textContent = top ? FACTORS[top[0]].label : "—";
  document.getElementById("kpiTopShare").textContent = top
    ? `${formatNum((top[1] / (total || 1)) * 100, 0)}% of total emissions`
    : "Log entries to analyze";
  document.getElementById("kpiTrees").textContent = formatNum(total / 21, 1);

  const fill = document.getElementById("goalProgressFill");
  const pill = document.getElementById("statusPill");
  document.getElementById("goalProgressText").textContent = `${formatNum(total)} / ${monthlyGoal} kg CO₂e`;
  fill.style.width = `${pct}%`;
  fill.classList.remove("warn", "danger");
  pill.classList.remove("warn", "danger");

  if (rawPct >= 100) {
    fill.classList.add("danger");
    pill.classList.add("danger");
    pill.textContent = "Over Budget";
  } else if (rawPct >= 75) {
    fill.classList.add("warn");
    pill.classList.add("warn");
    pill.textContent = "Approaching Limit";
  } else {
    pill.textContent = "Goal On Track";
  }

  renderCategoryChart(sortedCats);
  renderTrendChart();
}

function renderCategoryChart(sortedCats) {
  const box = document.getElementById("categoryChart");
  if (!sortedCats.length) {
    box.innerHTML = `<p class="muted">No entries yet. Log usage to generate breakdown.</p>`;
    return;
  }
  const maxVal = sortedCats[0][1] || 1;
  box.innerHTML = sortedCats
    .map(([cat, val]) => {
      const width = Math.max((val / maxVal) * 100, 4);
      return `
        <div class="bar-row">
          <span>${FACTORS[cat].label}</span>
          <div class="bar-track"><div class="bar-fill" style="width:${width}%"></div></div>
          <span class="bar-val">${formatNum(val)} kg</span>
        </div>
      `;
    })
    .join("");
}

function renderTrendChart() {
  const box = document.getElementById("trendChart");
  const byDate = {};
  entries.forEach((e) => {
    byDate[e.date] = (byDate[e.date] || 0) + calcCo2(e);
  });
  const points = Object.entries(byDate)
    .sort((a, b) => a[0].localeCompare(b[0]))
    .slice(-7);

  if (!points.length) {
    box.innerHTML = `<p class="muted">No daily trend available yet.</p>`;
    return;
  }

  const maxY = Math.max(...points.map((p) => p[1]), 1);
  const w = 440;
  const h = 190;
  const pad = 28;
  const stepX = points.length > 1 ? (w - pad * 2) / (points.length - 1) : 0;

  const coords = points.map(([, val], i) => {
    const x = pad + i * stepX;
    const y = h - pad - (val / maxY) * (h - pad * 2);
    return { x, y, val, label: points[i][0].slice(5) };
  });

  const polyline = coords.map((c) => `${c.x},${c.y}`).join(" ");
  const area = `${coords[0].x},${h - pad} ${polyline} ${coords[coords.length - 1].x},${h - pad}`;

  box.innerHTML = `
    <svg viewBox="0 0 ${w} ${h}" width="100%" height="200" role="img" aria-label="Daily CO2e trend line chart">
      <defs>
        <linearGradient id="ecoGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#22c55e" stop-opacity="0.38" />
          <stop offset="100%" stop-color="#22c55e" stop-opacity="0.02" />
        </linearGradient>
      </defs>
      <polygon points="${area}" fill="url(#ecoGrad)" />
      <polyline points="${polyline}" fill="none" stroke="#4ade80" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" />
      ${coords
        .map(
          (c) => `
          <circle cx="${c.x}" cy="${c.y}" r="4.5" fill="#0b1116" stroke="#4ade80" stroke-width="2.5" />
          <text x="${c.x}" y="${c.y - 10}" fill="#cbd5e1" font-size="10" text-anchor="middle">${formatNum(c.val, 1)}</text>
          <text x="${c.x}" y="${h - 8}" fill="#8fa6b5" font-size="10" text-anchor="middle">${c.label}</text>
        `
        )
        .join("")}
    </svg>
  `;
}

function renderHistory() {
  const filter = document.getElementById("filterCategory").value;
  const tbody = document.getElementById("historyBody");
  const rows = entries
    .filter((e) => filter === "all" || e.category === filter)
    .sort((a, b) => b.date.localeCompare(a.date));

  if (!rows.length) {
    tbody.innerHTML = `<tr><td colspan="7" class="muted">No matching entries found.</td></tr>`;
    return;
  }

  tbody.innerHTML = rows
    .map(
      (e) => `
      <tr>
        <td>${e.date}</td>
        <td>${FACTORS[e.category].label}</td>
        <td>${escapeHtml(e.zone)}</td>
        <td>${e.amount} ${FACTORS[e.category].unit}</td>
        <td><strong>${formatNum(calcCo2(e), 2)}</strong></td>
        <td class="muted">${escapeHtml(e.note || "—")}</td>
        <td><button class="delete-btn" data-del="${e.id}">Delete</button></td>
      </tr>
    `
    )
    .join("");
}

function renderInsights() {
  const container = document.getElementById("insightsList");
  const byCat = {};
  entries.forEach((e) => {
    byCat[e.category] = (byCat[e.category] || 0) + calcCo2(e);
  });
  const total = Object.values(byCat).reduce((a, b) => a + b, 0);
  const insights = [];

  if ((byCat.electricity || 0) > 10) {
    const save = byCat.electricity * 0.15;
    insights.push({
      type: "warn",
      title: "High Electricity Contribution",
      text: `Power usage accounts for ${formatNum(byCat.electricity)} kg CO₂e. Setting laptops to eco-sleep and raising AC thermostat by 2°C can cut ~${formatNum(save)} kg CO₂e (~15%).`,
    });
  }
  if ((byCat.petrol || 0) > 2) {
    const potential = (byCat.petrol / 0.19) * (0.19 - 0.08);
    insights.push({
      type: "warn",
      title: "Commute Optimization Opportunity",
      text: `Shifting your logged petrol trips to public bus transit could save ${formatNum(potential)} kg CO₂e (a 58% drop per kilometer).`,
    });
  }
  if (total > monthlyGoal * 0.75) {
    insights.push({
      type: "warn",
      title: "Approaching Monthly Carbon Budget",
      text: `You have consumed ${formatNum((total / monthlyGoal) * 100, 0)}% of your ${monthlyGoal} kg goal. Audit Computer Lab and Hostel peak hours this week.`,
    });
  }
  insights.push({
    type: "ok",
    title: "Track & Benchmark Weekly",
    text: "Students who log electricity and commute habits weekly typically reduce campus footprint by 12–18% within one semester.",
  });
  insights.push({
    type: "ok",
    title: "Offset Equivalency",
    text: `Your current ${formatNum(total)} kg CO₂e footprint equals the absorption capacity of ${formatNum(total / 21, 1)} mature trees over a year.`,
  });

  container.innerHTML = insights
    .map(
      (i) => `
      <div class="insight-card ${i.type === "warn" ? "warn" : ""}">
        <h4>${i.title}</h4>
        <p>${i.text}</p>
      </div>
    `
    )
    .join("");
}

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

function updateLiveEstimate() {
  const cat = document.getElementById("entryCategory").value;
  const amt = Number(document.getElementById("entryAmount").value) || 0;
  document.getElementById("amountLabel").firstChild.textContent = `Amount (${FACTORS[cat].unit}) `;
  document.getElementById("liveEstimate").textContent = `${formatNum(amt * FACTORS[cat].factor, 2)} kg CO₂e`;
}

function exportCsv() {
  const header = "Date,Category,Zone,Amount,Unit,CO2e_kg,Notes\n";
  const rows = entries
    .map((e) =>
      [e.date, FACTORS[e.category].label, e.zone, e.amount, FACTORS[e.category].unit, calcCo2(e).toFixed(3), `"${(e.note || "").replace(/"/g, '""')}"`].join(",")
    )
    .join("\n");
  const blob = new Blob([header + rows], { type: "text/csv" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "ecopulse_carbon_report.csv";
  a.click();
  URL.revokeObjectURL(url);
  showToast("CSV report exported!");
}

function refreshAll() {
  renderDashboard();
  renderHistory();
  renderInsights();
}

// Event Wiring
document.querySelectorAll(".nav-btn").forEach((btn) =>
  btn.addEventListener("click", () => switchView(btn.dataset.view))
);

document.getElementById("entryCategory").addEventListener("change", updateLiveEstimate);
document.getElementById("entryAmount").addEventListener("input", updateLiveEstimate);
document.getElementById("filterCategory").addEventListener("change", renderHistory);

document.getElementById("usageForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const entry = {
    id: crypto.randomUUID(),
    date: document.getElementById("entryDate").value,
    category: document.getElementById("entryCategory").value,
    zone: document.getElementById("entryZone").value,
    amount: Number(document.getElementById("entryAmount").value),
    note: document.getElementById("entryNote").value.trim(),
  };
  entries.push(entry);
  saveEntries();
  e.target.reset();
  document.getElementById("entryDate").value = new Date().toISOString().slice(0, 10);
  updateLiveEstimate();
  refreshAll();
  showToast(`Logged ${formatNum(calcCo2(entry), 2)} kg CO₂e`);
});

document.getElementById("historyBody").addEventListener("click", (e) => {
  const id = e.target.dataset.del;
  if (!id) return;
  entries = entries.filter((item) => item.id !== id);
  saveEntries();
  refreshAll();
  showToast("Entry deleted");
});

document.getElementById("saveGoalBtn").addEventListener("click", () => {
  const val = Number(document.getElementById("monthlyGoal").value);
  if (val >= 10) {
    monthlyGoal = val;
    localStorage.setItem(GOAL_KEY, String(monthlyGoal));
    refreshAll();
    showToast(`Monthly goal set to ${monthlyGoal} kg CO₂e`);
  }
});

document.getElementById("clearAllBtn").addEventListener("click", () => {
  entries = [];
  saveEntries();
  refreshAll();
  showToast("All entries cleared");
});

document.getElementById("seedDemoBtn").addEventListener("click", () => {
  entries = getDemoEntries();
  saveEntries();
  refreshAll();
  showToast("Demo dataset restored");
});

document.getElementById("exportCsvBtn").addEventListener("click", exportCsv);

// Init
document.getElementById("monthlyGoal").value = monthlyGoal;
document.getElementById("entryDate").value = new Date().toISOString().slice(0, 10);
updateLiveEstimate();
refreshAll();
