(function (root) {
  const SVG_NS = "http://www.w3.org/2000/svg";
  const WEIGHT_LIMITS = { min: 30, max: 250 };
  const RANGE_DAYS = {
    "7d": 7,
    "30d": 30,
    all: null,
  };

  function round1(value) {
    return Math.round(value * 10) / 10;
  }

  function isValidISODate(dateStr) {
    if (typeof dateStr !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
      return false;
    }
    const [year, month, day] = dateStr.split("-").map(Number);
    const check = new Date(Date.UTC(year, month - 1, day));
    return (
      check.getUTCFullYear() === year &&
      check.getUTCMonth() === month - 1 &&
      check.getUTCDate() === day
    );
  }

  function parseUtcDayNumber(dateStr) {
    const [year, month, day] = dateStr.split("-").map(Number);
    return Math.floor(Date.UTC(year, month - 1, day) / 86400000);
  }

  function validateWeightEntry(dateStr, weightValue) {
    if (!isValidISODate(dateStr)) {
      return "errorWeightDateInvalid";
    }
    if (
      typeof weightValue !== "number" ||
      !Number.isFinite(weightValue) ||
      weightValue < WEIGHT_LIMITS.min ||
      weightValue > WEIGHT_LIMITS.max
    ) {
      return "errorWeightRange";
    }
    return "";
  }

  function sanitizeWeightsMap(rawMap) {
    if (!rawMap || typeof rawMap !== "object") return {};
    const clean = {};
    for (const [dateKey, rawVal] of Object.entries(rawMap)) {
      const weight = typeof rawVal === "number" ? round1(rawVal) : Number.NaN;
      if (validateWeightEntry(dateKey, weight) === "") {
        clean[dateKey] = weight;
      }
    }
    return clean;
  }

  function getSortedWeightEntries(weightsByDate) {
    return Object.entries(sanitizeWeightsMap(weightsByDate))
      .sort(([dateA], [dateB]) => (dateA < dateB ? -1 : dateA > dateB ? 1 : 0))
      .map(([date, weight]) => ({ date, weight }));
  }

  function filterWeightEntriesByRange(sortedEntries, rangeKey, anchorDate) {
    const windowDays = Object.prototype.hasOwnProperty.call(RANGE_DAYS, rangeKey)
      ? RANGE_DAYS[rangeKey]
      : null;

    if (!windowDays || sortedEntries.length === 0) {
      return sortedEntries.slice();
    }

    const latestEntryDate = sortedEntries[sortedEntries.length - 1].date;
    const referenceDate =
      isValidISODate(anchorDate) && anchorDate > latestEntryDate ? anchorDate : latestEntryDate;
    const cutoffDay = parseUtcDayNumber(referenceDate) - (windowDays - 1);

    return sortedEntries.filter((entry) => parseUtcDayNumber(entry.date) >= cutoffDay);
  }

  function summarizeWeightEntries(entries) {
    if (!entries || entries.length === 0) {
      return { count: 0, latest: null, average: null, change: null, min: null, max: null };
    }
    let sum = 0;
    let min = entries[0].weight;
    let max = entries[0].weight;
    for (const entry of entries) {
      sum += entry.weight;
      if (entry.weight < min) min = entry.weight;
      if (entry.weight > max) max = entry.weight;
    }
    const first = entries[0].weight;
    const latest = entries[entries.length - 1].weight;
    return {
      count: entries.length,
      latest: round1(latest),
      average: round1(sum / entries.length),
      change: entries.length >= 2 ? round1(latest - first) : null,
      min: round1(min),
      max: round1(max),
    };
  }

  function buildChartGeometry(entries, width = 380, height = 210) {
    const pad = { top: 20, right: 16, bottom: 32, left: 42 };
    const plotWidth = width - pad.left - pad.right;
    const plotHeight = height - pad.top - pad.bottom;

    if (!entries || entries.length === 0) {
      return null;
    }

    let rawMin = entries[0].weight;
    let rawMax = entries[0].weight;
    for (const entry of entries) {
      if (entry.weight < rawMin) rawMin = entry.weight;
      if (entry.weight > rawMax) rawMax = entry.weight;
    }

    let paddedMin;
    let paddedMax;
    if (rawMax - rawMin < 1) {
      const center = (rawMin + rawMax) / 2;
      paddedMin = Math.max(0, center - 1.5);
      paddedMax = center + 1.5;
    } else {
      const margin = (rawMax - rawMin) * 0.15;
      paddedMin = Math.max(0, rawMin - margin);
      paddedMax = rawMax + margin;
    }

    const ySpan = paddedMax - paddedMin;
    const yTicks = [];
    for (let i = 0; i <= 4; i += 1) {
      const value = round1(paddedMin + (ySpan * i) / 4);
      const y = round1(pad.top + plotHeight - ((value - paddedMin) / ySpan) * plotHeight);
      yTicks.push({ value, y });
    }

    const dayNumbers = entries.map((entry) => parseUtcDayNumber(entry.date));
    const minDay = dayNumbers[0];
    const maxDay = dayNumbers[dayNumbers.length - 1];
    const daySpan = maxDay - minDay;

    const points = entries.map((entry, index) => {
      const x =
        daySpan === 0
          ? round1(pad.left + plotWidth / 2)
          : round1(pad.left + ((dayNumbers[index] - minDay) / daySpan) * plotWidth);
      const y = round1(pad.top + plotHeight - ((entry.weight - paddedMin) / ySpan) * plotHeight);
      return { date: entry.date, weight: entry.weight, x, y };
    });

    const xLabels = [];
    if (points.length === 1) {
      xLabels.push({ x: points[0].x, text: points[0].date.slice(5) });
    } else {
      const maxLabels = Math.min(5, points.length);
      const chosenIndices = new Set([0, points.length - 1]);
      for (let i = 1; i < maxLabels - 1; i += 1) {
        chosenIndices.add(Math.round((i * (points.length - 1)) / (maxLabels - 1)));
      }
      const sortedIndices = Array.from(chosenIndices).sort((a, b) => a - b);
      let lastX = -Infinity;
      for (let i = 0; i < sortedIndices.length; i += 1) {
        const pt = points[sortedIndices[i]];
        const isLast = i === sortedIndices.length - 1;
        if (pt.x - lastX >= 48 || isLast) {
          if (isLast && pt.x - lastX < 48 && xLabels.length > 1) {
            xLabels.pop();
          }
          xLabels.push({ x: pt.x, text: pt.date.slice(5) });
          lastX = pt.x;
        }
      }
    }

    const linePath = points
      .map((pt, idx) => `${idx === 0 ? "M" : "L"} ${pt.x} ${pt.y}`)
      .join(" ");
    const bottomY = round1(pad.top + plotHeight);
    const areaPath =
      points.length >= 2
        ? `M ${points[0].x} ${bottomY} ${points
            .map((pt) => `L ${pt.x} ${pt.y}`)
            .join(" ")} L ${points[points.length - 1].x} ${bottomY} Z`
        : "";

    return {
      width,
      height,
      pad,
      bottomY,
      yTicks,
      xLabels,
      points,
      linePath,
      areaPath,
    };
  }

  function createSvgElement(doc, tag, attrs = {}) {
    const el = doc.createElementNS(SVG_NS, tag);
    for (const [key, val] of Object.entries(attrs)) {
      el.setAttribute(key, String(val));
    }
    return el;
  }

  function renderWeightChartSvg(doc, container, entries, options = {}) {
    container.replaceChildren();
    const geometry = buildChartGeometry(entries);
    if (!geometry) return null;

    const { ariaLabel = "Weight trend chart", unit = "kg", onPointSelect } = options;
    const svg = createSvgElement(doc, "svg", {
      viewBox: `0 0 ${geometry.width} ${geometry.height}`,
      class: "weight-chart-svg",
      role: "img",
      "aria-label": ariaLabel,
    });

    const defs = createSvgElement(doc, "defs");
    const grad = createSvgElement(doc, "linearGradient", {
      id: "weight-area-gradient",
      x1: "0",
      y1: "0",
      x2: "0",
      y2: "1",
    });
    grad.appendChild(
      createSvgElement(doc, "stop", { offset: "0%", "stop-color": "#1f7a55", "stop-opacity": "0.22" })
    );
    grad.appendChild(
      createSvgElement(doc, "stop", { offset: "100%", "stop-color": "#1f7a55", "stop-opacity": "0.0" })
    );
    defs.appendChild(grad);
    svg.appendChild(defs);

    const xEnd = geometry.width - geometry.pad.right;
    for (const tick of geometry.yTicks) {
      svg.appendChild(
        createSvgElement(doc, "line", {
          x1: geometry.pad.left,
          y1: tick.y,
          x2: xEnd,
          y2: tick.y,
          class: "chart-grid-line",
        })
      );
      const label = createSvgElement(doc, "text", {
        x: geometry.pad.left - 8,
        y: tick.y + 4,
        "text-anchor": "end",
        class: "chart-axis-text",
      });
      label.textContent = tick.value.toFixed(1);
      svg.appendChild(label);
    }

    for (const xLabel of geometry.xLabels) {
      const label = createSvgElement(doc, "text", {
        x: xLabel.x,
        y: geometry.bottomY + 20,
        "text-anchor": "middle",
        class: "chart-axis-text",
      });
      label.textContent = xLabel.text;
      svg.appendChild(label);
    }

    if (geometry.areaPath) {
      svg.appendChild(
        createSvgElement(doc, "path", {
          d: geometry.areaPath,
          fill: "url(#weight-area-gradient)",
        })
      );
    }

    if (geometry.points.length >= 2) {
      svg.appendChild(
        createSvgElement(doc, "path", {
          d: geometry.linePath,
          fill: "none",
          class: "chart-trend-line",
        })
      );
    }

    for (const pt of geometry.points) {
      const dot = createSvgElement(doc, "circle", {
        cx: pt.x,
        cy: pt.y,
        r: geometry.points.length === 1 ? 6 : 4.5,
        class: "chart-point",
        tabindex: "0",
        "data-weight-date": pt.date,
      });
      const title = createSvgElement(doc, "title");
      title.textContent = `${pt.date}: ${pt.weight.toFixed(1)} ${unit}`;
      dot.appendChild(title);

      if (typeof onPointSelect === "function") {
        dot.addEventListener("click", () => onPointSelect(pt));
      }
      svg.appendChild(dot);
    }

    if (geometry.points.length === 1) {
      const pt = geometry.points[0];
      const badge = createSvgElement(doc, "text", {
        x: pt.x,
        y: pt.y - 12,
        "text-anchor": "middle",
        class: "chart-single-label",
      });
      badge.textContent = `${pt.weight.toFixed(1)} ${unit}`;
      svg.appendChild(badge);
    }

    container.appendChild(svg);
    return geometry;
  }

  root.CalorieWeight = {
    WEIGHT_LIMITS,
    round1,
    isValidISODate,
    validateWeightEntry,
    sanitizeWeightsMap,
    getSortedWeightEntries,
    filterWeightEntriesByRange,
    summarizeWeightEntries,
    buildChartGeometry,
    renderWeightChartSvg,
  };
})(typeof globalThis !== "undefined" ? globalThis : window);
