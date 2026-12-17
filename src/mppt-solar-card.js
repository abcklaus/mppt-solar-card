/*
 * MPPT Solar Card – Lovelace-Karte für Home Assistant
 * Zeigt Solarstrom, -spannung, -leistung, Ladestrom zur Batterie und
 * die Temperatur eines MPPT-Ladereglers sowie optional den Batterie-SoC an.
 */

const CARD_VERSION = "__VERSION__";

const DEFAULTS = {
  name: "MPPT Solar Charger",
  temp_warning: 50,
  temp_critical: 65,
};

// Fallback-Nachkommastellen, falls die Entität keine display_precision hat
const PRECISION = {
  pv_power: 0,
  pv_voltage: 1,
  pv_current: 1,
  battery_current: 1,
  battery_soc: 0,
  temperature: 1,
};

// SoC bis einschließlich dieses Werts wird rot dargestellt
const SOC_LOW = 20;

const LABELS = {
  de: {
    pv_power: "Leistung",
    pv_voltage: "Spannung",
    pv_current: "Strom",
    battery_current: "Ladestrom",
    battery_soc: "Ladezustand",
    temperature: "Temperatur",
    solar: "Solarpanel",
    controller: "Laderegler",
    battery: "Batterie",
    charging: "lädt",
    discharging: "entlädt",
    idle: "kein Ladestrom",
    unavailable: "nicht verfügbar",
    calculated: "berechnet",
    warning: "erhöht",
    critical: "zu heiß",
  },
  en: {
    pv_power: "Power",
    pv_voltage: "Voltage",
    pv_current: "Current",
    battery_current: "Charge current",
    battery_soc: "State of charge",
    temperature: "Temperature",
    solar: "Solar panel",
    controller: "Controller",
    battery: "Battery",
    charging: "charging",
    discharging: "discharging",
    idle: "no charge current",
    unavailable: "unavailable",
    calculated: "calculated",
    warning: "elevated",
    critical: "too hot",
  },
};

// Innenfläche der Batterie für die SoC-Füllung
const SOC_BOX = { x: 326, y: 59, w: 52, h: 67 };

// Zeile „Spannung · Strom“ unter der Solarleistung: Mitte und Abstand zum Trenner
const PV_SUB = { x: 104, gap: 5 };

// Flache Darstellung: Solarpanel → Laderegler → Batterie, Werte an den Kabeln
const DIAGRAM = `
  <svg class="diagram" viewBox="0 0 400 210" role="group">
    <!-- Kabel (liegen hinter dem Gerät) -->
    <g class="wire solar" aria-hidden="true">
      <path class="base" d="M52 92 V160 H156 V130"/>
      <path class="dash" d="M52 92 V160 H156 V130"/>
    </g>
    <g class="wire battery" aria-hidden="true">
      <path class="base" d="M244 130 V160 H352 V130"/>
      <path class="dash" d="M244 130 V160 H352 V130"/>
    </g>

    <!-- Werte am Solarkabel: Leistung, Spannung und Strom sind je ein eigener Button -->
    <g class="reading solar">
      <text x="104" y="184" class="r-main pv-p-btn" data-key="pv_power" tabindex="0" role="button"><title></title><tspan class="pv-p">—</tspan></text>
      <text x="${PV_SUB.x}" y="201" class="r-sub pv-v" data-key="pv_voltage" tabindex="0" role="button"></text>
      <text x="${PV_SUB.x}" y="201" class="r-sub pv-sep" aria-hidden="true">·</text>
      <text x="${PV_SUB.x}" y="201" class="r-sub pv-i" data-key="pv_current" tabindex="0" role="button"></text>
    </g>

    <!-- Werte am Batteriekabel -->
    <g class="reading battery" data-key="battery_current" tabindex="0" role="button">
      <title></title>
      <text x="298" y="184" class="r-main"><tspan class="bat-i">—</tspan></text>
      <text x="298" y="201" class="r-sub"><tspan class="bat-state"></tspan></text>
    </g>

    <!-- Solarpanel (Klickziel für die Maus; per Tastatur über die Werte erreichbar) -->
    <g class="panel" data-key="pv_power" aria-hidden="true">
      <rect x="14" y="38" width="76" height="52" rx="4"/>
      <path d="M33 38 V90 M52 38 V90 M71 38 V90 M14 64 H90"/>
      <text x="52" y="26" class="caption">{solar}</text>
    </g>

    <!-- Laderegler -->
    <g class="device">
      <rect class="flange" x="116" y="44" width="168" height="80" rx="6"/>
      <circle class="hole" cx="122" cy="84" r="3"/>
      <circle class="hole" cx="278" cy="84" r="3"/>
      <rect class="body" x="128" y="20" width="144" height="122" rx="10"/>
      <path class="front" d="M128 98 H272 V132 a10 10 0 0 1 -10 10 H138 a10 10 0 0 1 -10 -10 Z"/>
      <text x="140" y="44" class="brand" aria-hidden="true">MPPT</text>
      <g class="temp" data-key="temperature" tabindex="0" role="button">
        <title></title>
        <rect class="pill" x="136" y="60" width="68" height="25" rx="12.5"/>
        <text x="170" y="77.5" class="temp-text">—</text>
      </g>
      <rect class="led led-pv" x="212" y="66" width="9" height="14" rx="2"/>
      <rect class="led led-bat" x="228" y="66" width="9" height="14" rx="2"/>
      <rect class="led led-status" x="244" y="66" width="9" height="14" rx="2"/>
      <circle class="term solar" cx="146" cy="114" r="7"/>
      <circle class="term solar" cx="166" cy="114" r="7"/>
      <circle class="term battery" cx="234" cy="114" r="7"/>
      <circle class="term battery" cx="254" cy="114" r="7"/>
      <g aria-hidden="true">
        <text x="146" y="134" class="pol">+</text>
        <text x="166" y="134" class="pol">−</text>
        <text x="234" y="134" class="pol">−</text>
        <text x="254" y="134" class="pol">+</text>
        <text x="200" y="12" class="caption controller">{controller}</text>
      </g>
    </g>

    <!-- Batterie -->
    <g class="batt" data-key="battery_current" tabindex="0" role="button">
      <title></title>
      <rect class="cap" x="331" y="48" width="10" height="7" rx="1"/>
      <rect class="cap" x="363" y="48" width="10" height="7" rx="1"/>
      <rect class="case" x="322" y="55" width="60" height="75" rx="6"/>
      <rect class="soc-fill" x="${SOC_BOX.x}" y="${SOC_BOX.y + SOC_BOX.h}" width="${SOC_BOX.w}" height="0" rx="3"/>
      <path class="bolt" d="M356 68 L342 95 H352 L348 117 L363 88 H353 Z"/>
      <path class="bolt-small" d="M355 63 L346 76 H352 L349 86 L358 72 H352 Z"/>
      <text x="352" y="106" class="soc-text"></text>
      <text x="352" y="26" class="caption">{battery}</text>
    </g>
  </svg>`;

class MpptSolarCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._config = undefined;
    this._hass = undefined;
  }

  static getConfigElement() {
    return document.createElement("mppt-solar-card-editor");
  }

  static getStubConfig(hass) {
    const sensors = Object.keys(hass?.states || {}).filter((id) => id.startsWith("sensor."));
    const find = (...words) =>
      sensors.find((id) => words.every((w) => id.includes(w))) || "";
    return {
      name: DEFAULTS.name,
      pv_power: find("pv", "power") || find("solar", "power"),
      pv_voltage: find("pv", "voltage") || find("solar", "voltage"),
      pv_current: find("pv", "current") || find("solar", "current"),
      battery_current: find("battery", "current") || find("charge", "current"),
      // kein "battery…level"-Fallback: das trifft die Akku-Sensoren der HA-Companion-App
      battery_soc: find("battery", "soc"),
      temperature: find("mppt", "temp") || find("controller", "temp"),
    };
  }

  setConfig(config) {
    if (!config) throw new Error("Ungültige Konfiguration");
    this._config = { ...DEFAULTS, ...config };
    this._build();
    if (this._hass) this._update();
  }

  set hass(hass) {
    const langChanged = this._lang && this._lang !== this._langOf(hass);
    this._hass = hass;
    if (!this._config) return;
    if (langChanged || !this._lang) this._build();
    this._update();
  }

  getCardSize() {
    return 4;
  }

  getGridOptions() {
    return { columns: 12, min_columns: 6, rows: "auto" };
  }

  // ---------------------------------------------------------------- helpers

  _langOf(hass) {
    return (hass?.locale?.language || hass?.language || "de").slice(0, 2);
  }

  _t(key) {
    return (LABELS[this._lang] || LABELS.en)[key] ?? LABELS.en[key] ?? key;
  }

  _read(key) {
    const entityId = this._config[key];
    if (!entityId) return null;
    const stateObj = this._hass?.states?.[entityId];
    if (!stateObj) return { entityId, unavailable: true, value: null };
    const parsed = parseFloat(stateObj.state);
    const value = Number.isFinite(parsed) ? parsed : null;
    const precision =
      this._hass?.entities?.[entityId]?.display_precision ?? PRECISION[key] ?? 1;
    return {
      entityId,
      stateObj,
      value,
      unavailable: value === null,
      unit: stateObj.attributes.unit_of_measurement || "",
      precision,
    };
  }

  _format(value, precision) {
    if (value === null || value === undefined) return "—";
    const locale = this._hass?.locale?.language || this._hass?.language || "de";
    const cacheKey = `${locale}|${precision}`;
    this._formatters ??= new Map();
    let fmt = this._formatters.get(cacheKey);
    if (!fmt) {
      fmt = new Intl.NumberFormat(locale, {
        minimumFractionDigits: precision,
        maximumFractionDigits: precision,
      });
      this._formatters.set(cacheKey, fmt);
    }
    return fmt.format(value);
  }

  _moreInfo(entityId) {
    if (!entityId) return;
    const ev = new Event("hass-more-info", { bubbles: true, composed: true });
    ev.detail = { entityId };
    this.dispatchEvent(ev);
  }

  // ---------------------------------------------------------------- render

  _build() {
    const c = this._config;
    this._lang = this._langOf(this._hass);
    const diagram = DIAGRAM.replace(/\{(\w+)\}/g, (_, k) => escapeHtml(this._t(k)));

    this.shadowRoot.innerHTML = `
      <style>${STYLES}</style>
      <ha-card>
        ${c.name ? `<div class="header">${escapeHtml(c.name)}</div>` : ""}
        ${diagram}
      </ha-card>`;

    // Elemente einmal suchen, _update schreibt nur noch hinein
    const svg = this.shadowRoot.querySelector(".diagram");
    svg.setAttribute("aria-label", c.name || DEFAULTS.name);
    const $ = (sel) => svg.querySelector(sel);
    this._els = {
      svg,
      pvPBtn: $(".pv-p-btn"), pvP: $(".pv-p"), pvV: $(".pv-v"), pvI: $(".pv-i"), pvSep: $(".pv-sep"),
      panel: $(".panel"),
      batI: $(".bat-i"), batState: $(".bat-state"), batReading: $(".reading.battery"),
      temp: $(".temp"), tempText: $(".temp-text"),
      batt: $(".batt"), socText: $(".soc-text"), socFill: $(".soc-fill"),
      pvWire: $(".wire.solar"), batWire: $(".wire.battery"),
      ledPv: $(".led-pv"), ledBat: $(".led-bat"), ledStatus: $(".led-status"),
    };

    // Ein Listener für alle Werte: das innerste Element mit data-key gewinnt.
    // _update setzt data-key so, dass es immer auf die zu öffnende Entität zeigt.
    const open = (target) => {
      const el = target.closest?.("[data-key]");
      if (el) this._moreInfo(this._config[el.dataset.key]);
    };
    svg.addEventListener("click", (e) => open(e.target));
    svg.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        open(e.target);
      }
    });
  }

  /** Schreibt einen formatierten Wert in ein SVG-Textelement. Gibt zurück, ob er konfiguriert ist. */
  _setText(el, data, { value, unit, precision, prefix = "" } = {}) {
    const configured = data !== null || value !== undefined;
    el.classList.toggle("hidden", !configured);
    if (!configured) return false;
    const unavailable = value === undefined && data.unavailable;
    el.classList.toggle("unavailable", unavailable);
    if (unavailable) {
      el.textContent = "—";
    } else {
      const u = unit ?? data.unit;
      const num = this._format(value ?? data.value, precision ?? data.precision);
      el.textContent = `${prefix}${num}${u ? ` ${u}` : ""}`;
    }
    return true;
  }

  _update() {
    const e = this._els;
    if (!e) return;
    const c = this._config;
    const pvP = this._read("pv_power");
    const pvV = this._read("pv_voltage");
    const pvI = this._read("pv_current");
    const batI = this._read("battery_current");
    const soc = this._read("battery_soc");
    const temp = this._read("temperature");

    /** Setzt Tooltip (falls vorhanden) und Screenreader-Namen eines Buttons. */
    const setButton = (el, title, ...values) => {
      const tip = el.querySelector("title");
      if (tip) tip.textContent = title;
      const value = values.filter(Boolean).join(", ");
      el.setAttribute("aria-label", value ? `${title}: ${value}` : title);
    };

    // ---- Solarkabel: Leistung (Sensor oder U × I), darunter U · I
    const calculated = !pvP && pvV?.value != null && pvI?.value != null;
    let power = pvP?.value ?? null;
    let hasP;
    if (calculated) {
      power = pvV.value * pvI.value;
      hasP = this._setText(e.pvP, null, { value: power, unit: "W", precision: 0, prefix: "≈ " });
    } else {
      hasP = this._setText(e.pvP, pvP);
    }
    e.pvPBtn.classList.toggle("hidden", !hasP);
    // Ohne Leistungssensor öffnet ein Klick die Spannung
    const pvKey = c.pv_power ? "pv_power" : "pv_voltage";
    e.pvPBtn.dataset.key = pvKey;
    e.panel.dataset.key = pvKey;
    setButton(e.pvPBtn, this._t("pv_power") + (calculated ? ` (${this._t("calculated")})` : ""),
      e.pvP.textContent);

    // U und I sind eigene Textelemente (einzeln fokussierbar): beide da → links/rechts
    // vom Trenner, sonst das vorhandene mittig
    const hasV = this._setText(e.pvV, pvV);
    const hasI = this._setText(e.pvI, pvI);
    const both = hasV && hasI;
    e.pvSep.classList.toggle("hidden", !both);
    const place = (el, anchor, dx) => {
      el.style.textAnchor = both ? anchor : "middle";
      el.setAttribute("x", PV_SUB.x + (both ? dx : 0));
    };
    place(e.pvV, "end", -PV_SUB.gap);
    place(e.pvI, "start", PV_SUB.gap);
    setButton(e.pvV, this._t("pv_voltage"), e.pvV.textContent);
    setButton(e.pvI, this._t("pv_current"), e.pvI.textContent);

    // ---- Batteriekabel: Ladestrom und Status
    const ib = batI?.value ?? null;
    const charging = ib !== null && ib > 0.05;
    const discharging = ib !== null && ib < -0.05;
    this._setText(e.batI, batI);
    const batState = batI?.unavailable ? "unavailable"
      : ib === null ? null
      : charging ? "charging"
      : discharging ? "discharging"
      : "idle";
    e.batState.textContent = batState ? this._t(batState) : "";
    e.batReading.classList.toggle("hidden", !batI);
    setButton(e.batReading, this._t("battery_current"), e.batI.textContent, e.batState.textContent);

    // ---- Laderegler: Temperatur mit Schwellwerten
    let tempLevel = "ok";
    if (temp?.value != null) {
      if (temp.value >= Number(c.temp_critical)) tempLevel = "critical";
      else if (temp.value >= Number(c.temp_warning)) tempLevel = "warning";
    }
    this._setText(e.tempText, temp);
    e.temp.classList.toggle("hidden", !temp);
    setButton(e.temp, this._t("temperature") + (tempLevel === "ok" ? "" : ` – ${this._t(tempLevel)}`),
      e.tempText.textContent);
    e.temp.dataset.level = tempLevel;

    // ---- Batterie: SoC als Füllstand und Prozentwert
    const battKey = soc ? "battery_soc" : "battery_current";
    e.batt.dataset.key = battKey;
    e.batt.classList.toggle("has-soc", !!soc);
    this._setText(e.socText, soc);
    setButton(e.batt, this._t(battKey), soc ? e.socText.textContent : batI && e.batI.textContent);
    const fillH = (SOC_BOX.h * clamp(soc?.value ?? 0, 0, 100)) / 100;
    e.socFill.setAttribute("y", (SOC_BOX.y + SOC_BOX.h - fillH).toFixed(1));
    e.socFill.setAttribute("height", fillH.toFixed(1));
    e.batt.classList.toggle("low", soc?.value != null && soc.value <= SOC_LOW);
    e.batt.classList.toggle("charging", charging);

    // ---- Energiefluss und LEDs
    const solarActive = power !== null && power > 1;
    const speed = (ratio) => `${(3 - clamp(ratio, 0, 1) * 2.4).toFixed(2)}s`;
    e.pvWire.classList.toggle("active", solarActive);
    e.pvWire.style.setProperty("--speed", speed((power || 0) / (Number(c.max_power) || 500)));
    e.batWire.classList.toggle("active", charging || discharging);
    e.batWire.classList.toggle("reverse", discharging);
    e.batWire.style.setProperty("--speed", speed(Math.abs(ib || 0) / (Number(c.max_current) || 40)));
    e.ledPv.classList.toggle("on", solarActive);
    e.ledBat.classList.toggle("on", charging || discharging);
    e.ledStatus.dataset.level = tempLevel;
  }
}

// -------------------------------------------------------------------- editor

const EDITOR_SCHEMA = [
  { name: "name", selector: { text: {} } },
  { name: "pv_power", selector: { entity: { domain: "sensor" } } },
  { name: "pv_voltage", selector: { entity: { domain: "sensor" } } },
  { name: "pv_current", selector: { entity: { domain: "sensor" } } },
  { name: "battery_current", selector: { entity: { domain: "sensor" } } },
  { name: "battery_soc", selector: { entity: { domain: "sensor" } } },
  { name: "temperature", selector: { entity: { domain: "sensor" } } },
  {
    type: "grid",
    name: "",
    schema: [
      { name: "temp_warning", selector: { number: { min: 0, max: 120, unit_of_measurement: "°C", mode: "box" } } },
      { name: "temp_critical", selector: { number: { min: 0, max: 120, unit_of_measurement: "°C", mode: "box" } } },
      { name: "max_power", selector: { number: { min: 1, max: 10000, unit_of_measurement: "W", mode: "box" } } },
      { name: "max_current", selector: { number: { min: 1, max: 200, unit_of_measurement: "A", mode: "box" } } },
    ],
  },
];

const EDITOR_LABELS = {
  name: "Titel",
  pv_power: "Leistung Solarpanel (optional, sonst U × I)",
  pv_voltage: "Spannung Solarpanel",
  pv_current: "Strom Solarpanel",
  battery_current: "Strom Richtung Batterie",
  battery_soc: "Ladezustand Batterie (SoC, optional)",
  temperature: "Temperatur Laderegler",
  temp_warning: "Warnung ab",
  temp_critical: "Kritisch ab",
  max_power: "Max. Solarleistung (Animation)",
  max_current: "Max. Ladestrom (Animation)",
};

class MpptSolarCardEditor extends HTMLElement {
  setConfig(config) {
    this._config = { ...DEFAULTS, ...config };
    this._render();
  }

  set hass(hass) {
    this._hass = hass;
    if (this._form) this._form.hass = hass;
  }

  _render() {
    if (!this._form) {
      this._form = document.createElement("ha-form");
      this._form.computeLabel = (s) => EDITOR_LABELS[s.name] ?? s.name;
      this._form.addEventListener("value-changed", (ev) => {
        const config = { ...ev.detail.value };
        // leere Felder nicht in die YAML schreiben
        Object.keys(config).forEach((k) => {
          if (config[k] === "" || config[k] === undefined) delete config[k];
        });
        this.dispatchEvent(
          new CustomEvent("config-changed", { detail: { config }, bubbles: true, composed: true })
        );
      });
      this.appendChild(this._form);
    }
    this._form.hass = this._hass;
    this._form.schema = EDITOR_SCHEMA;
    this._form.data = this._config;
  }
}

// -------------------------------------------------------------------- styles

const STYLES = `
  :host {
    /* per card-mod überschreibbar */
    --mppt-solar: #f2a900;
    --mppt-battery: #2f8fdd;
    --mppt-controller: #7cb342;
    --mppt-warn: var(--warning-color, #ff8a00);
    --mppt-crit: var(--error-color, #db4437);
    --mppt-muted: var(--divider-color, rgba(127,127,127,0.3));
  }
  ha-card { overflow: hidden; padding-bottom: 12px; }
  .header {
    padding: 16px 16px 0; font-size: 1.25em; font-weight: 500;
    color: var(--primary-text-color);
  }

  /* ---- Grafik ---- */
  .diagram { display: block; width: 100%; max-width: 480px; margin: 8px auto 0; padding: 0 12px; box-sizing: border-box; }
  .diagram [data-key] { cursor: pointer; }
  .diagram [tabindex]:focus { outline: none; }
  .diagram [tabindex]:focus-visible { outline: 2px solid var(--primary-color); outline-offset: 2px; border-radius: 4px; }
  .diagram .hidden { display: none; }
  .caption { font-size: 12px; font-weight: 600; text-anchor: middle; }
  .panel .caption { fill: var(--mppt-solar); }
  .batt .caption { fill: var(--mppt-battery); }
  .caption.controller { fill: var(--secondary-text-color); font-weight: 500; }
  .panel rect { fill: color-mix(in srgb, var(--mppt-solar) 22%, transparent); stroke: var(--mppt-solar); stroke-width: 2.5; }
  .panel path { stroke: var(--mppt-solar); stroke-width: 1.5; fill: none; opacity: .7; }
  .flange { fill: #5f6368; }
  .hole { fill: var(--card-background-color, #fff); }
  .body { fill: var(--mppt-controller); }
  .front { fill: rgba(0,0,0,.14); }
  .brand { fill: #fff; font-size: 14px; font-weight: 800; font-style: italic; }
  .pill { fill: rgba(0,0,0,.28); transition: fill .3s; }
  .temp[data-level="warning"] .pill { fill: var(--mppt-warn); }
  .temp[data-level="critical"] .pill { fill: var(--mppt-crit); }
  .temp-text { fill: #fff; font-size: 13px; font-weight: 700; text-anchor: middle; font-variant-numeric: tabular-nums; }
  .led { fill: rgba(0,0,0,.35); transition: fill .3s; }
  .led-pv.on { fill: var(--mppt-solar); }
  .led-bat.on { fill: var(--mppt-battery); }
  .led-status { fill: #c5f29a; }
  .led-status[data-level="warning"] { fill: var(--mppt-warn); }
  .led-status[data-level="critical"] { fill: var(--mppt-crit); animation: blink 1s steps(2) infinite; }
  .term { fill: rgba(0,0,0,.25); stroke-width: 3; }
  .term.solar { stroke: var(--mppt-solar); }
  .term.battery { stroke: var(--mppt-battery); }
  .pol { fill: #fff; font-size: 11px; font-weight: 700; text-anchor: middle; }
  .case { fill: color-mix(in srgb, var(--mppt-battery) 18%, transparent); stroke: var(--mppt-battery); stroke-width: 2.5; }
  .cap { fill: var(--mppt-battery); }
  .bolt { fill: var(--mppt-battery); opacity: 0; transition: opacity .3s; }
  .batt.charging:not(.has-soc) .bolt { opacity: 1; }
  .bolt-small, .soc-fill { display: none; }
  .batt.has-soc .soc-fill { display: inline; }
  .batt.has-soc.charging .bolt-small { display: inline; fill: var(--primary-text-color); }
  .soc-fill { fill: color-mix(in srgb, var(--mppt-battery) 55%, transparent); transition: y .6s, height .6s, fill .3s; }
  .batt.low .soc-fill { fill: color-mix(in srgb, var(--mppt-crit) 60%, transparent); }
  .soc-text { fill: var(--primary-text-color); font-size: 15px; font-weight: 700; text-anchor: middle; font-variant-numeric: tabular-nums; }
  .r-main { fill: var(--primary-text-color); font-size: 17px; font-weight: 700; text-anchor: middle; font-variant-numeric: tabular-nums; }
  .r-sub { fill: var(--secondary-text-color); font-size: 11px; text-anchor: middle; font-variant-numeric: tabular-nums; }
  .diagram .unavailable { fill: var(--disabled-text-color, #999); }
  .wire path { fill: none; stroke-width: 3.5; stroke-linejoin: round; stroke-linecap: round; }
  .wire .base { stroke: var(--mppt-muted); }
  .wire.active.solar .base { stroke: color-mix(in srgb, var(--mppt-solar) 35%, transparent); }
  .wire.active.battery .base { stroke: color-mix(in srgb, var(--mppt-battery) 35%, transparent); }
  .wire .dash { opacity: 0; stroke-dasharray: 3 11; }
  .wire.active .dash { opacity: 1; animation: flow var(--speed, 2s) linear infinite; }
  .wire.solar .dash { stroke: var(--mppt-solar); }
  .wire.battery .dash { stroke: var(--mppt-battery); }
  .wire.reverse .dash { animation-direction: reverse; }
  @keyframes flow { to { stroke-dashoffset: -14; } }
  @keyframes blink { 50% { fill: transparent; } }
  @media (prefers-reduced-motion: reduce) {
    .wire.active .dash { animation: none; stroke-dasharray: none; }
  }
`;

function clamp(v, lo, hi) {
  return Math.min(Math.max(v, lo), hi);
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
}

// -------------------------------------------------------------------- register

if (!customElements.get("mppt-solar-card")) {
  customElements.define("mppt-solar-card", MpptSolarCard);
}
if (!customElements.get("mppt-solar-card-editor")) {
  customElements.define("mppt-solar-card-editor", MpptSolarCardEditor);
}

window.customCards = window.customCards || [];
if (!window.customCards.some((c) => c.type === "mppt-solar-card")) {
  window.customCards.push({
    type: "mppt-solar-card",
    name: "MPPT Solar Card",
    description: "Leistungsdaten eines MPPT-Solarladereglers (Solar U/I/P, Ladestrom, Temperatur, Batterie-SoC).",
    preview: true,
    documentationURL: "https://github.com/abcklaus/mppt-solar-card",
  });
}

console.info(
  `%c MPPT-SOLAR-CARD %c v${CARD_VERSION} `,
  "color:#fff;background:#7cb342;font-weight:700;",
  "color:#7cb342;background:#fff;font-weight:700;"
);
