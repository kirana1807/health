(() => {
  const STORAGE_KEYS = {
    readings: "pulsetrack_readings_v1",
    unit: "pulsetrack_temp_unit_v1",
    habits: "pulsetrack_habits_v1",
  };

  const WATER_GOAL = 8;
  const STEPS_GOAL = 8000;

  let readings = [];
  let tempUnit = "C";
  let activeMetric = "hr";
  let habits = { date: todayKey(), water: 0, steps: 0 };

  const els = {
    unitC: document.getElementById("unit-c"),
    unitF: document.getElementById("unit-f"),
    exportCsvBtn: document.getElementById("export-csv-btn"),
    resetSampleBtn: document.getElementById("reset-sample-btn"),
    lastUpdatedLabel: document.getElementById("last-updated-label"),

    valHr: document.getElementById("val-hr"),
    badgeHr: document.getElementById("badge-hr"),
    valBp: document.getElementById("val-bp"),
    badgeBp: document.getElementById("badge-bp"),
    valSpo2: document.getElementById("val-spo2"),
    badgeSpo2: document.getElementById("badge-spo2"),
    valTemp: document.getElementById("val-temp"),
    badgeTemp: document.getElementById("badge-temp"),
    unitTempLabel: document.getElementById("unit-temp-label"),
    rangeTempLabel: document.getElementById("range-temp-label"),
    formTempUnit: document.getElementById("form-temp-unit"),

    form: document.getElementById("vitals-form"),
    inputHr: document.getElementById("input-hr"),
    inputSpo2: document.getElementById("input-spo2"),
    inputSys: document.getElementById("input-sys"),
    inputDia: document.getElementById("input-dia"),
    inputTemp: document.getElementById("input-temp"),
    inputTime: document.getElementById("input-time"),
    inputNote: document.getElementById("input-note"),
    formFeedback: document.getElementById("form-feedback"),

    chartTabs: document.querySelectorAll(".tab-btn"),
    chartSvg: document.getElementById("trend-chart"),
    chartTooltip: document.getElementById("chart-tooltip"),
    chartEmpty: document.getElementById("chart-empty"),

    todayDateLabel: document.getElementById("today-date-label"),
    waterReadout: document.getElementById("water-readout"),
    waterProgress: document.getElementById("water-progress"),
    waterMinus: document.getElementById("water-minus"),
    waterPlus: document.getElementById("water-plus"),
    stepsReadout: document.getElementById("steps-readout"),
    stepsProgress: document.getElementById("steps-progress"),
    stepsInput: document.getElementById("steps-input"),
    stepsSaveBtn: document.getElementById("steps-save-btn"),

    historySearch: document.getElementById("history-search"),
    historyFilter: document.getElementById("history-filter"),
    historyTbody: document.getElementById("history-tbody"),
    historyEmpty: document.getElementById("history-empty"),
  };

  function todayKey() {
    const d = new Date();
    const pad = (n) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }

  function toDatetimeLocalValue(date) {
    const pad = (n) => String(n).padStart(2, "0");
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
  }

  function formatTemp(tempC, unit = tempUnit) {
    const value = unit === "F" ? (tempC * 9) / 5 + 32 : tempC;
    return value.toFixed(1);
  }

  function toCelsius(value, unit = tempUnit) {
    return unit === "F" ? ((value - 32) * 5) / 9 : value;
  }

  function formatTimestamp(isoString) {
    const d = new Date(isoString);
    return d.toLocaleString(undefined, {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  }

  function buildSampleReadings() {
    const now = Date.now();
    const day = 24 * 60 * 60 * 1000;
    const samples = [
      { offsetDays: 6, hr: 74, sys: 121, dia: 79, spo2: 98, tempC: 36.6, note: "Morning check" },
      { offsetDays: 5, hr: 71, sys: 118, dia: 76, spo2: 99, tempC: 36.5, note: "Resting after breakfast" },
      { offsetDays: 4, hr: 78, sys: 124, dia: 81, spo2: 97, tempC: 36.8, note: "Post-commute" },
      { offsetDays: 3, hr: 69, sys: 116, dia: 74, spo2: 99, tempC: 36.4, note: "Evening relaxation" },
      { offsetDays: 2, hr: 75, sys: 119, dia: 77, spo2: 98, tempC: 36.7, note: "Midday baseline" },
      { offsetDays: 1, hr: 82, sys: 126, dia: 82, spo2: 97, tempC: 36.9, note: "After brisk walk" },
      { offsetDays: 0.1, hr: 72, sys: 117, dia: 75, spo2: 98, tempC: 36.6, note: "Morning resting" },
    ];
    return samples.map((s, idx) => ({
      id: `sample-${idx}-${now}`,
      timestamp: new Date(now - s.offsetDays * day).toISOString(),
      hr: s.hr,
      sys: s.sys,
      dia: s.dia,
      spo2: s.spo2,
      tempC: s.tempC,
      note: s.note,
    }));
  }

  /* Clinical reference classifications */
  function classifyHeartRate(hr) {
    if (hr < 50 || hr > 110) return { label: hr < 50 ? "Low" : "High", level: "alert" };
    if (hr < 60 || hr > 100) return { label: "Borderline", level: "warn" };
    return { label: "Normal", level: "ok" };
  }

  function classifyBloodPressure(sys, dia) {
    if (sys >= 140 || dia >= 90 || sys < 90 || dia < 60) {
      return { label: sys < 90 || dia < 60 ? "Low" : "High", level: "alert" };
    }
    if (sys >= 120 || dia >= 80) {
      return { label: "Elevated", level: "warn" };
    }
    return { label: "Normal", level: "ok" };
  }

  function classifySpo2(spo2) {
    if (spo2 < 92) return { label: "Low", level: "alert" };
    if (spo2 < 95) return { label: "Borderline", level: "warn" };
    return { label: "Normal", level: "ok" };
  }

  function classifyTempC(tempC) {
    if (tempC >= 38.0 || tempC < 35.5) {
      return { label: tempC >= 38.0 ? "Fever" : "Low", level: "alert" };
    }
    if (tempC > 37.2 || tempC < 36.1) {
      return { label: "Borderline", level: "warn" };
    }
    return { label: "Normal", level: "ok" };
  }

  function overallReadingStatus(r) {
    const checks = [
      classifyHeartRate(r.hr),
      classifyBloodPressure(r.sys, r.dia),
      classifySpo2(r.spo2),
      classifyTempC(r.tempC),
    ];
    if (checks.some((c) => c.level === "alert")) return { label: "Attention", level: "alert" };
    if (checks.some((c) => c.level === "warn")) return { label: "Watch", level: "warn" };
    return { label: "Normal", level: "ok" };
  }

  function applyBadge(el, status) {
    el.textContent = status.label;
    el.className = `status-badge ${status.level}`;
  }

  /* Persistence */
  function loadState() {
    const savedUnit = localStorage.getItem(STORAGE_KEYS.unit);
    if (savedUnit === "C" || savedUnit === "F") tempUnit = savedUnit;

    try {
      const rawReadings = localStorage.getItem(STORAGE_KEYS.readings);
      if (rawReadings) {
        const parsed = JSON.parse(rawReadings);
        if (Array.isArray(parsed)) readings = parsed;
      } else {
        readings = buildSampleReadings();
        saveReadings();
      }
    } catch {
      readings = buildSampleReadings();
    }

    try {
      const rawHabits = localStorage.getItem(STORAGE_KEYS.habits);
      if (rawHabits) {
        const parsed = JSON.parse(rawHabits);
        if (parsed && parsed.date === todayKey()) {
          habits = parsed;
        } else {
          saveHabits();
        }
      } else {
        habits = { date: todayKey(), water: 3, steps: 3200 };
        saveHabits();
      }
    } catch {
      habits = { date: todayKey(), water: 0, steps: 0 };
    }
  }

  function saveReadings() {
    localStorage.setItem(STORAGE_KEYS.readings, JSON.stringify(readings));
  }

  function saveHabits() {
    localStorage.setItem(STORAGE_KEYS.habits, JSON.stringify(habits));
  }

  function sortedReadingsDesc() {
    return [...readings].sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
  }

  function sortedReadingsAsc() {
    return [...readings].sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));
  }

  /* Rendering */
  function renderUnitControls() {
    els.unitC.classList.toggle("active", tempUnit === "C");
    els.unitF.classList.toggle("active", tempUnit === "F");
    const symbol = tempUnit === "C" ? "°C" : "°F";
    els.unitTempLabel.textContent = symbol;
    els.formTempUnit.textContent = symbol;
    els.rangeTempLabel.textContent =
      tempUnit === "C" ? "Normal: 36.1–37.2 °C" : "Normal: 97.0–99.0 °F";

    if (tempUnit === "C") {
      els.inputTemp.min = "33";
      els.inputTemp.max = "43";
      els.inputTemp.placeholder = "36.6";
    } else {
      els.inputTemp.min = "91";
      els.inputTemp.max = "109";
      els.inputTemp.placeholder = "97.9";
    }
  }

  function renderSummaryCards() {
    const latest = sortedReadingsDesc()[0];
    if (!latest) {
      els.lastUpdatedLabel.textContent = "No readings yet";
      els.valHr.textContent = "—";
      els.valBp.textContent = "—";
      els.valSpo2.textContent = "—";
      els.valTemp.textContent = "—";
      [els.badgeHr, els.badgeBp, els.badgeSpo2, els.badgeTemp].forEach((b) => {
        b.textContent = "—";
        b.className = "status-badge";
      });
      return;
    }

    els.lastUpdatedLabel.textContent = `Updated ${formatTimestamp(latest.timestamp)}`;
    els.valHr.textContent = String(latest.hr);
    applyBadge(els.badgeHr, classifyHeartRate(latest.hr));

    els.valBp.textContent = `${latest.sys}/${latest.dia}`;
    applyBadge(els.badgeBp, classifyBloodPressure(latest.sys, latest.dia));

    els.valSpo2.textContent = String(latest.spo2);
    applyBadge(els.badgeSpo2, classifySpo2(latest.spo2));

    els.valTemp.textContent = formatTemp(latest.tempC);
    applyBadge(els.badgeTemp, classifyTempC(latest.tempC));
  }

  function renderHabits() {
    els.todayDateLabel.textContent = new Date().toLocaleDateString(undefined, {
      weekday: "short",
      month: "short",
      day: "numeric",
    });
    const waterPct = Math.min(100, Math.round((habits.water / WATER_GOAL) * 100));
    els.waterReadout.textContent = `${habits.water} / ${WATER_GOAL} glasses`;
    els.waterProgress.style.width = `${waterPct}%`;

    const stepsPct = Math.min(100, Math.round((habits.steps / STEPS_GOAL) * 100));
    els.stepsReadout.textContent = `${habits.steps.toLocaleString()} / ${STEPS_GOAL.toLocaleString()}`;
    els.stepsProgress.style.width = `${stepsPct}%`;
  }

  function renderHistoryTable() {
    const query = els.historySearch.value.trim().toLowerCase();
    const filter = els.historyFilter.value;

    const filtered = sortedReadingsDesc().filter((r) => {
      const status = overallReadingStatus(r);
      if (filter === "normal" && status.level !== "ok") return false;
      if (filter === "attention" && status.level === "ok") return false;
      if (query && !(r.note || "").toLowerCase().includes(query)) return false;
      return true;
    });

    els.historyTbody.replaceChildren();
    els.historyEmpty.hidden = filtered.length > 0;

    for (const r of filtered) {
      const tr = document.createElement("tr");
      const status = overallReadingStatus(r);

      const cells = [
        formatTimestamp(r.timestamp),
        `${r.hr} bpm`,
        `${r.sys}/${r.dia} mmHg`,
        `${r.spo2}%`,
        `${formatTemp(r.tempC)} °${tempUnit}`,
      ];

      for (const text of cells) {
        const td = document.createElement("td");
        td.textContent = text;
        tr.appendChild(td);
      }

      const statusTd = document.createElement("td");
      const badge = document.createElement("span");
      applyBadge(badge, status);
      statusTd.appendChild(badge);
      tr.appendChild(statusTd);

      const noteTd = document.createElement("td");
      noteTd.className = "note-cell";
      noteTd.textContent = r.note || "—";
      tr.appendChild(noteTd);

      const actionTd = document.createElement("td");
      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "delete-btn";
      delBtn.textContent = "Delete";
      delBtn.setAttribute("aria-label", `Delete reading from ${formatTimestamp(r.timestamp)}`);
      delBtn.addEventListener("click", () => {
        readings = readings.filter((item) => item.id !== r.id);
        saveReadings();
        renderAll();
      });
      actionTd.appendChild(delBtn);
      tr.appendChild(actionTd);

      els.historyTbody.appendChild(tr);
    }
  }

  function svgEl(tag, attrs = {}) {
    const el = document.createElementNS("http://www.w3.org/2000/svg", tag);
    for (const [k, v] of Object.entries(attrs)) {
      el.setAttribute(k, String(v));
    }
    return el;
  }

  function renderChart() {
    const svg = els.chartSvg;
    svg.replaceChildren();
    els.chartTooltip.hidden = true;

    const data = sortedReadingsAsc().slice(-14);
    if (data.length < 2) {
      els.chartEmpty.hidden = false;
      return;
    }
    els.chartEmpty.hidden = true;

    const W = 640;
    const H = 240;
    const pad = { top: 22, right: 20, bottom: 32, left: 44 };
    const plotW = W - pad.left - pad.right;
    const plotH = H - pad.top - pad.bottom;

    const seriesConfigs = {
      hr: [
        {
          name: "Heart Rate",
          color: "#0f766e",
          unit: "bpm",
          getValue: (r) => r.hr,
        },
      ],
      bp: [
        {
          name: "Systolic",
          color: "#e11d48",
          unit: "mmHg",
          getValue: (r) => r.sys,
        },
        {
          name: "Diastolic",
          color: "#0284c7",
          unit: "mmHg",
          getValue: (r) => r.dia,
        },
      ],
      spo2: [
        {
          name: "SpO₂",
          color: "#0284c7",
          unit: "%",
          getValue: (r) => r.spo2,
        },
      ],
      temp: [
        {
          name: "Temperature",
          color: "#d97706",
          unit: `°${tempUnit}`,
          getValue: (r) => Number(formatTemp(r.tempC)),
        },
      ],
    };

    const seriesList = seriesConfigs[activeMetric];
    const allValues = seriesList.flatMap((s) => data.map((r) => s.getValue(r)));
    let minVal = Math.min(...allValues);
    let maxVal = Math.max(...allValues);
    const span = Math.max(maxVal - minVal, activeMetric === "temp" ? 1 : 6);
    minVal = minVal - span * 0.15;
    maxVal = maxVal + span * 0.15;

    const xAt = (idx) => pad.left + (idx / (data.length - 1)) * plotW;
    const yAt = (val) => pad.top + ((maxVal - val) / (maxVal - minVal)) * plotH;

    // Horizontal grid & Y labels
    const ticks = 4;
    for (let i = 0; i <= ticks; i++) {
      const ratio = i / ticks;
      const val = maxVal - ratio * (maxVal - minVal);
      const y = pad.top + ratio * plotH;

      svg.appendChild(
        svgEl("line", {
          x1: pad.left,
          y1: y,
          x2: W - pad.right,
          y2: y,
          stroke: "#e2e8f0",
          "stroke-dasharray": "3 3",
        })
      );

      const label = svgEl("text", {
        x: pad.left - 8,
        y: y + 4,
        "text-anchor": "end",
        "font-size": "11",
        fill: "#64748b",
      });
      label.textContent = activeMetric === "temp" ? val.toFixed(1) : Math.round(val);
      svg.appendChild(label);
    }

    // X-axis first, middle, last labels
    const labelIndices = Array.from(new Set([0, Math.floor((data.length - 1) / 2), data.length - 1]));
    for (const idx of labelIndices) {
      const d = new Date(data[idx].timestamp);
      const lbl = svgEl("text", {
        x: xAt(idx),
        y: H - 8,
        "text-anchor": idx === 0 ? "start" : idx === data.length - 1 ? "end" : "middle",
        "font-size": "11",
        fill: "#64748b",
      });
      lbl.textContent = d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
      svg.appendChild(lbl);
    }

    // Legend for multi-series (BP)
    if (seriesList.length > 1) {
      seriesList.forEach((s, idx) => {
        const lx = pad.left + idx * 95;
        svg.appendChild(svgEl("circle", { cx: lx + 5, cy: 10, r: 4, fill: s.color }));
        const lt = svgEl("text", { x: lx + 14, y: 14, "font-size": "11", fill: "#475569" });
        lt.textContent = s.name;
        svg.appendChild(lt);
      });
    }

    // Series paths + points
    for (const s of seriesList) {
      const pts = data.map((r, idx) => `${xAt(idx).toFixed(1)},${yAt(s.getValue(r)).toFixed(1)}`);
      svg.appendChild(
        svgEl("polyline", {
          fill: "none",
          stroke: s.color,
          "stroke-width": "2.6",
          "stroke-linecap": "round",
          "stroke-linejoin": "round",
          points: pts.join(" "),
        })
      );

      data.forEach((r, idx) => {
        const cx = xAt(idx);
        const cy = yAt(s.getValue(r));
        const dot = svgEl("circle", {
          cx,
          cy,
          r: 4.5,
          fill: "#ffffff",
          stroke: s.color,
          "stroke-width": "2.5",
          style: "cursor: pointer",
        });

        dot.addEventListener("mouseenter", () => {
          const valStr = activeMetric === "bp" ? `${r.sys}/${r.dia} mmHg` : `${s.getValue(r)} ${s.unit}`;
          els.chartTooltip.textContent = `${formatTimestamp(r.timestamp)} • ${valStr}`;
          els.chartTooltip.hidden = false;
          const rect = svg.getBoundingClientRect();
          const leftPx = (cx / W) * rect.width;
          const topPx = (cy / H) * rect.height;
          els.chartTooltip.style.left = `${Math.min(rect.width - 170, Math.max(8, leftPx - 60))}px`;
          els.chartTooltip.style.top = `${Math.max(4, topPx - 36)}px`;
        });

        dot.addEventListener("mouseleave", () => {
          els.chartTooltip.hidden = true;
        });

        svg.appendChild(dot);
      });
    }
  }

  function renderAll() {
    renderUnitControls();
    renderSummaryCards();
    renderChart();
    renderHabits();
    renderHistoryTable();
  }

  /* Event Handlers */
  function setUnit(unit) {
    tempUnit = unit;
    localStorage.setItem(STORAGE_KEYS.unit, unit);
    renderAll();
  }

  function showFormMessage(msg, isSuccess = false) {
    els.formFeedback.textContent = msg;
    els.formFeedback.className = `form-feedback${isSuccess ? " success" : ""}`;
  }

  function handleFormSubmit(e) {
    e.preventDefault();
    const hr = Number(els.inputHr.value);
    const spo2 = Number(els.inputSpo2.value);
    const sys = Number(els.inputSys.value);
    const dia = Number(els.inputDia.value);
    const rawTemp = Number(els.inputTemp.value);
    const timeVal = els.inputTime.value;
    const note = els.inputNote.value.trim();

    if (!Number.isFinite(hr) || hr < 30 || hr > 220) {
      return showFormMessage("Enter a valid heart rate between 30 and 220 bpm.");
    }
    if (!Number.isFinite(spo2) || spo2 < 70 || spo2 > 100) {
      return showFormMessage("Enter a valid SpO₂ between 70% and 100%.");
    }
    if (!Number.isFinite(sys) || sys < 60 || sys > 250 || !Number.isFinite(dia) || dia < 40 || dia > 150 || dia >= sys) {
      return showFormMessage("Enter valid blood pressure values (Systolic > Diastolic).");
    }

    const tempC = Number(toCelsius(rawTemp).toFixed(2));
    if (!Number.isFinite(rawTemp) || tempC < 33 || tempC > 43) {
      return showFormMessage(`Enter a realistic body temperature in °${tempUnit}.`);
    }

    const parsedDate = timeVal ? new Date(timeVal) : new Date();
    if (Number.isNaN(parsedDate.getTime())) {
      return showFormMessage("Please select a valid date and time.");
    }

    readings.push({
      id: `r-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      timestamp: parsedDate.toISOString(),
      hr: Math.round(hr),
      sys: Math.round(sys),
      dia: Math.round(dia),
      spo2: Math.round(spo2),
      tempC,
      note,
    });

    saveReadings();
    els.form.reset();
    els.inputTime.value = toDatetimeLocalValue(new Date());
    showFormMessage("Reading saved.", true);
    renderAll();
  }

  function exportCsv() {
    const header = ["Timestamp", "Heart Rate (bpm)", "Systolic (mmHg)", "Diastolic (mmHg)", "SpO2 (%)", `Temp (°${tempUnit})`, "Status", "Note"];
    const escapeCell = (v) => `"${String(v).replace(/"/g, '""')}"`;

    const rows = sortedReadingsDesc().map((r) => [
      r.timestamp,
      r.hr,
      r.sys,
      r.dia,
      r.spo2,
      formatTemp(r.tempC),
      overallReadingStatus(r).label,
      r.note || "",
    ]);

    const csv = [header, ...rows].map((row) => row.map(escapeCell).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `pulsetrack-vitals-${todayKey()}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  function bindEvents() {
    els.unitC.addEventListener("click", () => setUnit("C"));
    els.unitF.addEventListener("click", () => setUnit("F"));
    els.exportCsvBtn.addEventListener("click", exportCsv);

    els.resetSampleBtn.addEventListener("click", () => {
      readings = buildSampleReadings();
      saveReadings();
      showFormMessage("Demo readings restored.", true);
      renderAll();
    });

    els.form.addEventListener("submit", handleFormSubmit);

    els.chartTabs.forEach((btn) => {
      btn.addEventListener("click", () => {
        activeMetric = btn.dataset.metric;
        els.chartTabs.forEach((b) => {
          const isActive = b === btn;
          b.classList.toggle("active", isActive);
          b.setAttribute("aria-selected", String(isActive));
        });
        renderChart();
      });
    });

    els.waterMinus.addEventListener("click", () => {
      habits.water = Math.max(0, habits.water - 1);
      saveHabits();
      renderHabits();
    });

    els.waterPlus.addEventListener("click", () => {
      habits.water = Math.min(20, habits.water + 1);
      saveHabits();
      renderHabits();
    });

    els.stepsSaveBtn.addEventListener("click", () => {
      const raw = els.stepsInput.value.trim();
      if (!raw) return;
      const val = Number(raw);
      if (!Number.isFinite(val) || val < 0) return;
      habits.steps = Math.round(val);
      els.stepsInput.value = "";
      saveHabits();
      renderHabits();
    });

    els.historySearch.addEventListener("input", renderHistoryTable);
    els.historyFilter.addEventListener("change", renderHistoryTable);
  }

  function init() {
    loadState();
    els.inputTime.value = toDatetimeLocalValue(new Date());
    bindEvents();
    renderAll();
  }

  init();
})();
