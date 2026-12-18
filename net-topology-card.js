// Netzwerk-Topologie-Karte für Home Assistant – Version 1.1.0
// https://github.com/strom3110/netzwerk-topologie
const NTC_VERSION = "1.1.0";
class NetTopologyCard extends HTMLElement {
  setConfig(c) {
    if (!c.groups) throw new Error("groups fehlt");
    this._c = c;
    this._key = null;
    this._edit = null;
    this._dlg = null;
    if (!this.shadowRoot) {
      this.attachShadow({ mode: "open" });
      this.shadowRoot.addEventListener("click", ev => this._onClick(ev));
      this.shadowRoot.addEventListener("change", ev => {
        const t = ev.composedPath()[0];
        if (t && t.id === "f-range") { this._range = t.value; this._render(); }
        if (t && t.id === "f-nsrc" && this._dlg) {
          const r = this.shadowRoot, st = this._h.states[t.value];
          this._dlg.data = Object.assign({}, this._dlg.data, { entity: t.value || undefined });
          if (st) {
            const nm = st.attributes.friendly_name || t.value, ic = this._guessIcon(nm);
            r.getElementById("f-nname").value = nm; r.getElementById("f-nip").value = st.attributes.ip || ""; r.getElementById("f-nicon").value = ic;
            const ty = r.getElementById("f-ntype"); if ([...ty.options].some(o => o.value === ic)) ty.value = ic;
          }
        }
        if (t && (t.id === "f-ntype" || t.id === "f-nicon" || t.id === "f-nsrc") && this._dlg) {
          const r = this.shadowRoot, w = r.getElementById("w-nports"), ic = (r.getElementById("f-nicon") || {}).value;
          if (w) { w.style.display = this._swIcon(ic) ? "" : "none"; const p = r.getElementById("f-nports"); if (this._swIcon(ic) && !+p.value) p.value = ic === "mdi:switch" ? 8 : 4; }
        }
        if (t && t.id === "f-nip" && this._dlg) {
          const r = this.shadowRoot, st = Object.values(this._h.states).find(s => s.entity_id.startsWith("device_tracker.") && s.attributes.ip === t.value.trim());
          const src = r.getElementById("f-nsrc");
          if (st && src && [...src.options].some(o => o.value === st.entity_id)) {
            src.value = st.entity_id; this._dlg.data = Object.assign({}, this._dlg.data, { entity: st.entity_id });
            const nn = r.getElementById("f-nname"); if (!nn.value) nn.value = st.attributes.friendly_name || st.entity_id;
          }
        }
        if (t && t.name === "kind") { const dl = this.shadowRoot.querySelector(".dlg"); if (dl) dl.classList.toggle("man", t.value === "man"); }
        if (t && t.id === "f-range-txt") { const r = this._normNet(t.value); if (r) { this._range = r; this._render(); } }
        if (t && t.id === "f-net" && this._edit) {
          const r = this._normNet(t.value);
          if (r) this._edit.network = r; else delete this._edit.network;
          this._range = r; this._render();
        }
      });
    }
    if (!this._ro && window.ResizeObserver) { this._ro = new ResizeObserver(() => this._drawLinks()); this._ro.observe(this); }
    if (this._h) this._render();
  }
  getCardSize() { return 12; }
  getGridOptions() { return { columns: "full", rows: "auto" }; }
  _ids() {
    const c = this._c, ids = [];
    if (c.router) ids.push(c.router.wan, c.router.ext_ip, c.router.down, c.router.up);
    c.groups.forEach(g => (g.devices || []).forEach(d => ids.push(typeof d === "string" ? d : d.entity)));
    return ids.filter(Boolean);
  }
  set hass(h) {
    this._h = h;
    if (this._edit) return;
    const key = this._ids().map(i => { const s = h.states[i]; return s ? s.state + (s.attributes.ip || "") : "x"; }).join("|");
    if (key === this._key) return;
    this._key = key;
    this._render();
  }
  _st(id) { return this._h.states[id]; }
  _val(id, unit) {
    const s = id && this._st(id);
    if (!s) return "–";
    return s.state + (unit !== undefined ? unit : (s.attributes.unit_of_measurement ? " " + s.attributes.unit_of_measurement : ""));
  }
  _more(id) {
    const e = new Event("hass-more-info", { bubbles: true, composed: true });
    e.detail = { entityId: id };
    this.dispatchEvent(e);
  }
  _esc(t) { return String(t == null ? "" : t).replace(/[&<>"]/g, m => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[m])); }
  _fname(id) { const s = this._h && this._h.states[id]; return (s && s.attributes.friendly_name) || id; }

  /* ---------- Klicks (Anzeige + Bearbeiten) ---------- */
  _onClick(ev) {
    const path = ev.composedPath();
    const a = path.find(el => el.getAttribute && el.getAttribute("data-a"));
    if (!a) return;
    ev.stopPropagation();
    const act = a.getAttribute("data-a");
    const gi = +a.getAttribute("data-g"), di = +a.getAttribute("data-d");
    const E = this._edit;
    switch (act) {
      case "edit":
        this._edit = JSON.parse(JSON.stringify(this._c));
        this._edit.groups.forEach(g => g.devices = (g.devices || []).map(d => typeof d === "string" ? { entity: d } : d));
        this._edit.nodes = (this._edit.nodes || []).map(n => Object.assign({ links: [] }, n));
        this._edit.chain = this._edit.chain || [];
        this._edit.router = this._edit.router || {};
        this._err = "";
        this._scan = false;
        this._range = null;
        break;
      case "cancel": this._edit = null; this._dlg = null; this._key = null; break;
      case "save": this._save(); return;
      case "add-grp": this._dlg = { kind: "grp", gi: -1, data: { name: "", icon: "mdi:lan", color: "#3f51b5" } }; break;
      case "edit-grp": this._dlg = { kind: "grp", gi, data: E.groups[gi] }; break;
      case "del-grp": { const gn = E.groups[gi].name; E.groups.splice(gi, 1); E.nodes.forEach(n => n.links = n.links.filter(l => l !== gn)); break; }
      case "port-add": this._dlg = { kind: "node", ni: -1, data: { name: "", icon: a.getAttribute("data-p") === "fon" ? "mdi:phone-classic" : a.getAttribute("data-p") === "usb" ? "mdi:nas" : "mdi:television", color: "#8bc34a", links: [], parent: a.getAttribute("data-p") || undefined, port: +a.getAttribute("data-port") } }; break;
      case "add-node": this._dlg = { kind: "node", ni: -1, data: { name: "", icon: "mdi:television", color: "#8bc34a", links: [] } }; break;
      case "edit-node": this._dlg = { kind: "node", ni: +a.getAttribute("data-n"), data: E.nodes[+a.getAttribute("data-n")] }; break;
      case "del-node": E.nodes.splice(+a.getAttribute("data-n"), 1); break;
      case "shift-node": { const x = E.nodes[+a.getAttribute("data-n")], k = a.getAttribute("data-ax") === "y" ? "shiftY" : "shift"; const v = Math.max(k === "shiftY" ? -20 : -40, Math.min(k === "shiftY" ? 40 : 40, (x[k] || 0) + +a.getAttribute("data-d"))); if (v) x[k] = v; else delete x[k]; break; }
      case "edit-router": this._dlg = { kind: "router", data: E.router }; break;
      case "add-sw": this._dlg = { kind: "sw", si: -1, data: { name: "", sub: "", ports: 8 } }; break;
      case "edit-sw": this._dlg = { kind: "sw", si: +a.getAttribute("data-s"), data: E.chain[+a.getAttribute("data-s")] }; break;
      case "del-sw": {
        const si = +a.getAttribute("data-s");
        E.chain.splice(si, 1);
        [...E.groups, ...E.nodes].forEach(x => {
          const m = /^sw:(\d+)$/.exec(x.parent || "");
          if (!m) return;
          const k = +m[1];
          if (k === si || si === 0) delete x.parent; else if (k > si) x.parent = "sw:" + (k - 1);
        });
        break;
      }
      case "add-view": this._dlg = { kind: "view", data: { name: "", net: "" } }; break;
      case "up": if (gi > 0) E.groups.splice(gi - 1, 0, E.groups.splice(gi, 1)[0]); break;
      case "down": if (gi < E.groups.length - 1) E.groups.splice(gi + 1, 0, E.groups.splice(gi, 1)[0]); break;
      case "add-dev": this._dlg = { kind: "dev", gi, di: -1, data: { entity: "", name: "" } }; break;
      case "edit-dev": this._dlg = { kind: "dev", gi, di, data: E.groups[gi].devices[di] }; break;
      case "del-dev": E.groups[gi].devices.splice(di, 1); break;
      case "dlg-cancel": this._dlg = null; break;
      case "dlg-ok": if (!this._dlgOk()) return; break;
      case "scan": this._scan = !this._scan; if (this._scan) this._loadDisabled(); break;
      case "enable": this._enable(a.getAttribute("data-e")); return;
      case "pick-net": E.network = a.getAttribute("data-r"); this._range = E.network; break;
      case "detect": {
        const rs = this._ranges();
        this._detectMsg = rs.length ? "" : "Keine Geräte mit IP-Adresse gefunden. Bitte den Bereich von Hand eintragen oder zuerst die FRITZ!Box-Integration einrichten.";
        if (rs.length && !E.network) { E.network = rs.slice().sort((x, y) => y.n - x.n)[0].r; this._range = E.network; }
        break;
      }
      case "scan-add": {
        const ent = a.getAttribute("data-e");
        const sel = this.shadowRoot.querySelector(`select[data-e="${ent}"]`);
        if (sel && sel.value === "n") {
          this._scanG = "n";
          const st = this._h.states[ent] || { attributes: {} }, nm = st.attributes.friendly_name || ent, l = nm.toLowerCase();
          const guess = this._guessIcon(l);
          this._dlg = { kind: "node", ni: -1, data: { name: nm, icon: guess, color: "#8bc34a", ip: st.attributes.ip || "", entity: ent, links: [] } };
          break;
        }
        const tg = sel ? +sel.value : 0;
        this._scanG = tg;
        E.groups[tg].devices.push({ entity: ent });
        break;
      }
      default: return;
    }
    this._render();
  }
  _f(id) { const el = this.shadowRoot.getElementById(id); return el ? el.value.trim() : ""; }
  _dlgOk() {
    const d = this._dlg, E = this._edit, errEl = this.shadowRoot.getElementById("derr");
    if (d.kind === "dev") {
      const tg = +this._f("f-group");
      const kr = this.shadowRoot.querySelector('input[name="kind"]:checked');
      let dev;
      if (kr && kr.value === "man") {
        const name = this._f("f-mname"), ip = this._f("f-mip"), sub = this._f("f-msub");
        if (!name) { errEl.textContent = "Bitte einen Namen eingeben, z. B. Switch Garage."; return false; }
        if (ip && !/^[\w.-]+$/.test(ip)) { errEl.textContent = "Die IP-Adresse sieht nicht richtig aus (z. B. 192.168.188.30). Feld leer lassen, wenn das Gerät keine hat."; return false; }
        dev = { manual: true, name, icon: this._f("f-micon") || "mdi:switch" };
        if (sub) dev.sub = sub;
        if (ip) dev.ip = ip;
      } else {
        const entity = this._f("f-entity"), name = this._f("f-name");
        if (!entity) { errEl.textContent = "Bitte eine Entität auswählen."; return false; }
        if (!this._h.states[entity]) { errEl.textContent = `„${entity}“ gibt es nicht. Bitte aus der Liste wählen.`; return false; }
        dev = { entity }; if (name) dev.name = name;
      }
      if (d.di >= 0) E.groups[d.gi].devices.splice(d.di, 1);
      if (d.di >= 0 && tg === d.gi) E.groups[tg].devices.splice(d.di, 0, dev);
      else E.groups[tg].devices.push(dev);
    } else if (d.kind === "router") {
      const name = this._f("f-rname"), ip = this._f("f-rip");
      if (!name) { errEl.textContent = "Bitte einen Namen eingeben, z. B. FRITZ!Box 7590."; return false; }
      E.router.name = name; if (ip) E.router.ip = ip; else delete E.router.ip;
      { const rp = parseInt(this._f("f-rports"), 10); if (rp >= 0 && rp !== 4) E.router.ports = Math.min(12, rp); else delete E.router.ports; }
      { const fp = parseInt(this._f("f-rfon"), 10); if (fp >= 0 && fp !== 2) E.router.fon = Math.min(4, fp); else delete E.router.fon; }
      { const up = parseInt(this._f("f-rusb"), 10); if (up >= 0 && up !== 2) E.router.usb = Math.min(4, up); else delete E.router.usb; }
      { const lc = this._f("f-lcolor"); if (lc && lc !== "#03a9f4") E.line_color = lc; else delete E.line_color; }
    } else if (d.kind === "sw") {
      const name = this._f("f-sname"), sub = this._f("f-ssub"), ports = Math.max(0, Math.min(48, parseInt(this._f("f-sports"), 10) || 0));
      if (!name) { errEl.textContent = "Bitte einen Namen eingeben, z. B. Switch 1."; return false; }
      const sw = Object.assign({}, d.si >= 0 ? E.chain[d.si] : { icon: "mdi:switch" }, { name, sub });
      if (ports) sw.ports = ports; else delete sw.ports;
      this._rackSave(sw);
      if (d.si >= 0) E.chain[d.si] = sw; else E.chain.push(sw);
    } else if (d.kind === "view") {
      const name = this._f("f-vwname"), net = this._normNet(this._f("f-vwnet"));
      if (!name) { errEl.textContent = "Bitte einen Namen eingeben, z. B. Gastnetz."; return false; }
      if (this._f("f-vwnet") && !net) { errEl.textContent = "Der IP-Bereich sieht nicht richtig aus, z. B. 192.168.179."; return false; }
      this._dlg = null;
      this._newView = { name, net };
      this._save();
      return false;
    } else if (d.kind === "node") {
      const name = this._f("f-nname"), ip = this._f("f-nip"), sub = this._f("f-nsub");
      if (!name) { errEl.textContent = "Bitte einen Namen eingeben, z. B. Switch Keller."; return false; }
      if (ip && !/^[\w.-]+$/.test(ip)) { errEl.textContent = "Die IP-Adresse sieht nicht richtig aus. Feld leer lassen, wenn das Gerät keine hat."; return false; }
      const links = [...this.shadowRoot.querySelectorAll(".f-link:checked")].map(x => E.groups[+x.value].name);
      const n = { name, icon: this._f("f-nicon") || "mdi:switch", color: this._f("f-ncolor") || "#8bc34a", links };
      { const src = this._f("f-nsrc"); if (src) n.entity = src; }
      if (sub) n.sub = sub;
      if (ip) n.ip = ip;
      { const pv = this._f("f-parent"); if (pv) n.parent = pv; }
      { const pt = parseInt(this._f("f-port"), 10); if (pt > 0) n.port = pt; }
      this._rackSave(n);
      { const np = parseInt(this._f("f-nports"), 10); if (np > 0 && this._swIcon(n.icon)) n.ports = np; }
      if (d.ni >= 0 && E.nodes[d.ni].name !== name) [...E.groups, ...E.nodes].forEach(x => { if (x.parent === "n:" + E.nodes[d.ni].name) x.parent = "n:" + name; });
      if (d.ni >= 0) ["shift", "shiftY"].forEach(k => { if (E.nodes[d.ni][k]) n[k] = E.nodes[d.ni][k]; });
      if (d.ni >= 0) E.nodes[d.ni] = n; else E.nodes.push(n);
    } else {
      const name = this._f("f-gname");
      if (!name) { errEl.textContent = "Bitte einen Namen eingeben."; return false; }
      const g = d.gi >= 0 ? E.groups[d.gi] : { devices: [] };
      if (g.name && g.name !== name) E.nodes.forEach(n => n.links = n.links.map(l => l === g.name ? name : l));
      g.name = name;
      g.icon = this._f("f-icon") || "mdi:lan";
      g.color = this._f("f-color") || "#3f51b5";
      { const gl = this._f("f-gline"); if (gl && gl !== "#8bc34a") g.line = gl; else delete g.line; }
      const sub = this._f("f-subnet"); if (sub) g.subnet = sub; else delete g.subnet;
      const vn = this._f("f-vname"), vs = this._f("f-vsub");
      if (vn) g.via = { name: vn, sub: vs, icon: (g.via && g.via.icon) || "mdi:switch" }; else delete g.via;
      { const pv = this._f("f-parent"); if (pv) g.parent = pv; else delete g.parent; }
      { const pt = parseInt(this._f("f-port"), 10); if (pt > 0) g.port = pt; else delete g.port; }
      this._rackSave(g);
      if (d.gi < 0) E.groups.push(g);
    }
    this._dlg = null;
    return true;
  }
  _replaceCard(o, cfg, match) {
    if (Array.isArray(o)) {
      for (let i = 0; i < o.length; i++) {
        if (o[i] && o[i].type === "custom:net-topology-card" && match(o[i])) { o[i] = Object.assign({}, o[i], cfg); if (!cfg.network) delete o[i].network; if (!cfg.line_color) delete o[i].line_color; return true; }
        if (o[i] && typeof o[i] === "object" && this._replaceCard(o[i], cfg, match)) return true;
      }
    } else if (o && typeof o === "object") {
      for (const k of Object.keys(o)) if (o[k] && typeof o[k] === "object" && this._replaceCard(o[k], cfg, match)) return true;
    }
    return false;
  }
  async _save() {
    const btn = this.shadowRoot.querySelector('[data-a="save"]');
    if (btn) { btn.disabled = true; btn.textContent = "Speichere…"; }
    try {
      const seg = location.pathname.split("/")[1];
      const url_path = seg === "lovelace" ? null : seg;
      const full = await this._h.callWS({ type: "lovelace/config", url_path });
      const cfg = JSON.parse(JSON.stringify(this._edit));
      cfg.groups.forEach(g => g.devices = g.devices.map(d => d.name ? d : { entity: d.entity }));
      const orig = JSON.stringify(this._c), net = this._c.network || "";
      if (!this._replaceCard(full, cfg, x => JSON.stringify(x) === orig) &&
          !this._replaceCard(full, cfg, x => (x.network || "") === net))
        throw new Error("Karte im Dashboard nicht gefunden.");
      let goto = null;
      if (this._newView) {
        const nv = this._newView, used = new Set((full.views || []).map(v => v.path));
        let slug = this._slug(nv.name), k = 2; while (used.has(slug)) slug = this._slug(nv.name) + "-" + k++;
        const card = { type: "custom:net-topology-card", grid_options: { columns: "full", rows: "auto" }, router: JSON.parse(JSON.stringify(cfg.router || {})), chain: [], groups: [], nodes: [] };
        if (nv.net) card.network = nv.net;
        full.views = full.views || [];
        full.views.push({ title: nv.name, path: slug, icon: "mdi:lan", type: "sections", max_columns: 4,
          sections: [{ type: "grid", column_span: 4, cards: [{ type: "heading", heading: nv.name + (nv.net ? " " + nv.net + ".x" : ""), heading_style: "title", icon: "mdi:lan" }, card] }] });
        goto = "/" + location.pathname.split("/")[1] + "/" + slug;
      }
      await this._h.callWS({ type: "lovelace/config/save", url_path, config: full });
      if (goto) { history.pushState(null, "", goto); window.dispatchEvent(new CustomEvent("location-changed")); }
      this._c = Object.assign({}, this._c, cfg); if (!cfg.network) delete this._c.network;
      this._edit = null; this._key = null;
    } catch (e) {
      this._err = "Speichern fehlgeschlagen: " + (e.message || e.code || e);
    }
    this._newView = null;
    this._render();
  }

  /* ---------- Bearbeiten-Ansicht ---------- */
  _renderEdit() {
    const E = this._edit;
    const grp = E.groups.map((g, gi) => {
      const info = [g.via ? "über " + g.via.name + (g.via.sub ? " (" + g.via.sub + ")" : "") : "", g.subnet || ""].filter(Boolean).join(" · ");
      const devs = g.devices.map((d, di) => `<div class="er">
          <ha-icon icon="${this._esc(d.manual ? (d.icon || "mdi:switch") : "mdi:devices")}"></ha-icon>
          <div class="et"><div>${this._esc(d.name || this._fname(d.entity))}</div><small>${this._esc(d.manual ? ["Eigenes Gerät", d.sub, d.ip].filter(Boolean).join(" · ") : d.entity)}</small></div>
          <ha-icon class="btn" icon="mdi:pencil" title="Bearbeiten" data-a="edit-dev" data-g="${gi}" data-d="${di}"></ha-icon>
          <ha-icon class="btn del" icon="mdi:delete" title="Entfernen" data-a="del-dev" data-g="${gi}" data-d="${di}"></ha-icon>
        </div>`).join("");
      return `<div class="eg" style="--gc:${this._esc(g.color || "var(--primary-color)")}">
        <div class="egh">
          <ha-icon class="gi" icon="${this._esc(g.icon || "mdi:lan")}"></ha-icon>
          <div class="et"><b>${this._esc(g.name)}</b><small>${this._esc(info)}</small></div>
          <ha-icon class="btn" icon="mdi:arrow-up" title="Nach oben" data-a="up" data-g="${gi}"></ha-icon>
          <ha-icon class="btn" icon="mdi:arrow-down" title="Nach unten" data-a="down" data-g="${gi}"></ha-icon>
          <ha-icon class="btn" icon="mdi:pencil" title="Gruppe bearbeiten" data-a="edit-grp" data-g="${gi}"></ha-icon>
          <ha-icon class="btn del" icon="mdi:delete" title="Gruppe entfernen" data-a="del-grp" data-g="${gi}"></ha-icon>
        </div>
        ${devs || '<div class="empty">Noch keine Geräte</div>'}
        <button class="add" data-a="add-dev" data-g="${gi}">+ Gerät hinzufügen</button>
      </div>`;
    }).join("");
    return `<ha-card class="edit">
      <div class="eh"><ha-icon icon="mdi:sitemap"></ha-icon><b>Netzwerk-Topologie bearbeiten</b><span class="sp"></span>
        <button data-a="scan"><ha-icon icon="mdi:radar" style="--mdc-icon-size:18px;vertical-align:-3px"></ha-icon> Geräte suchen</button>
        <button data-a="cancel">Abbrechen</button><button class="pri" data-a="save">Speichern</button></div>
      ${this._err ? `<div class="err">${this._esc(this._err)}</div>` : ""}
      ${this._scan ? this._renderScan() : ""}
      ${this._renderNet()}
      ${this._renderTopEdit()}
      ${this._renderNodesEdit()}
      <div class="egrid">${grp}</div>
      <button class="add big" data-a="add-grp">+ Gruppe hinzufügen</button>
      ${this._dlg ? this._renderDlg() : ""}
    </ha-card>`;
  }
  async _loadDisabled() {
    try {
      const list = await this._h.callWS({ type: "config/entity_registry/list" });
      this._disabled = list.filter(e => e.entity_id.startsWith("device_tracker.") && e.disabled_by);
    } catch (e) { this._disabled = []; }
    if (this._edit && this._scan && !this._dlg) this._render();
  }
  async _enable(id) {
    try {
      await this._h.callWS({ type: "config/entity_registry/update", entity_id: id, disabled_by: null });
      this._enabled = (this._enabled || new Set()); this._enabled.add(id);
    } catch (e) { this._err = "Aktivieren fehlgeschlagen: " + (e.message || e.code || e); }
    this._render();
  }
  _normNet(v) {
    const p = String(v || "").trim().replace(/\/\d+$/, "").replace(/\.(x|\*|0)?$/i, "").split(".").filter(x => x !== "");
    if (p.length < 1 || p.length > 3 || p.some(x => !/^\d{1,3}$/.test(x) || +x > 255)) return "";
    return p.join(".");
  }
  _ranges() {
    const all = Object.keys(this._h.states).filter(i => i.startsWith("device_tracker.")).map(i => this._h.states[i]).filter(s => s && s.attributes && s.attributes.ip);
    const m = {};
    all.forEach(s => { const r = s.attributes.ip.split(".").slice(0, 3).join("."); m[r] = (m[r] || 0) + 1; });
    return Object.keys(m).sort((a, b) => this._ipNum(a) - this._ipNum(b)).map(r => ({ r, n: m[r] }));
  }
  _renderNet() {
    const E = this._edit, rs = this._ranges();
    const chips = rs.map(x => `<button class="chip ${x.r === E.network ? "sel" : ""}" data-a="pick-net" data-r="${this._esc(x.r)}">${this._esc(x.r)}.x · ${x.n}</button>`).join("");
    return `<div class="net">
      <label for="f-net">IP-Bereich dieser Ansicht</label>
      <input id="f-net" list="nets" value="${this._esc(E.network || "")}" placeholder="z. B. 192.168.188 (leer = alle)">
      <datalist id="nets">${rs.map(x => `<option value="${this._esc(x.r)}">`).join("")}</datalist>
      <button data-a="detect"><ha-icon icon="mdi:magnify-scan" style="--mdc-icon-size:18px;vertical-align:-3px"></ha-icon> Automatisch ermitteln</button>
      <div class="nhint">${rs.length ? "Gefunden (zum Übernehmen antippen): " + chips : (this._detectMsg ? this._esc(this._detectMsg) : "Noch keine Bereiche bekannt. Von Hand eintragen, z. B. 192.168.188.")}</div>
    </div>`;
  }
  _ipNum(ip) { return (ip || "").split(".").reduce((n, p) => n * 256 + (+p || 0), 0); }
  _renderScan() {
    const used = new Set(); this._edit.groups.forEach(g => g.devices.forEach(x => used.add(x.entity)));
    (this._edit.nodes || []).forEach(n => n.entity && used.add(n.entity));
    const all = Object.values(this._h.states).filter(s => s.entity_id.startsWith("device_tracker.") && s.attributes.ip);
    const ranges = this._ranges().map(x => x.r);
    if (this._range == null) this._range = this._edit.network || "";
    if (this._range && !ranges.includes(this._range)) ranges.push(this._range);
    const rg = this._range;
    const ropts = `<option value="">Alle Bereiche</option>` + ranges.map(r => `<option value="${this._esc(r)}" ${r === rg ? "selected" : ""}>${this._esc(r)}.x (${all.filter(s => s.attributes.ip.startsWith(r + ".")).length} Geräte)</option>`).join("");
    const found = all
      .filter(s => !used.has(s.entity_id) && (!rg || s.attributes.ip.startsWith(rg + ".")))
      .sort((a, b) => this._ipNum(a.attributes.ip) - this._ipNum(b.attributes.ip));
    const sg = this._scanG === "n" ? "n" : this._scanG != null && this._scanG < this._edit.groups.length ? this._scanG : 0;
    const gopts = `<option value="n" ${sg === "n" ? "selected" : ""}>Einzelnes Gerät (Switch-Port wählen …)</option>` + (this._edit.groups.length ? `<optgroup label="In Gruppe">${this._edit.groups.map((g, i) => `<option value="${i}" ${i === sg ? "selected" : ""}>${this._esc(g.name)}</option>`).join("")}</optgroup>` : "");
    const rows = found.map(s => {
      const cls = s.state === "home" ? "on" : (s.state === "not_home" ? "off" : "na");
      const id = s.entity_id;
      return `<div class="er sr ${cls}"><span class="dot"></span>
        <div class="et"><div>${this._esc(s.attributes.friendly_name || id)}</div><small>${this._esc(s.attributes.ip)}${s.attributes.mac ? " · " + this._esc(s.attributes.mac) : ""} · ${this._esc(id)}</small></div>
        <select data-e="${this._esc(id)}">${gopts}</select>
        <button class="pri sm" data-a="scan-add" data-e="${this._esc(id)}">Hinzufügen</button></div>`;
    }).join("");
    const dis = (this._disabled || []).map(e => {
      const dev = this._h.devices && this._h.devices[e.device_id];
      const name = e.name || (dev && (dev.name_by_user || dev.name)) || e.original_name || e.entity_id;
      const done = this._enabled && this._enabled.has(e.entity_id);
      return `<div class="er sr na"><span class="dot" style="background:#9e9e9e"></span>
        <div class="et"><div>${this._esc(name)}</div><small>deaktiviert · ${this._esc(e.entity_id)}</small></div>
        ${done ? '<small class="ok">aktiviert, erscheint in ca. 30 s oben (Liste neu öffnen)</small>' : `<button class="sm" data-a="enable" data-e="${this._esc(e.entity_id)}">Aktivieren</button>`}</div>`;
    }).join("");
    const disBlock = dis ? `<div class="shint" style="margin-top:12px"><b>Von der FRITZ!Box gefunden, aber in Home Assistant deaktiviert (${this._disabled.length}).</b> Neue Geräte legt die FRITZ!Box-Integration deaktiviert an. Nach dem Aktivieren erscheinen sie mit IP in der Liste oben.</div>${dis}` : "";
    return `<div class="scan"><div class="sh"><ha-icon icon="mdi:radar"></ha-icon><b>Gefundene Geräte, die noch fehlen (${found.length})</b><span class="sp"></span><ha-icon class="btn" icon="mdi:close" title="Schließen" data-a="scan"></ha-icon></div>
      <div class="rsel"><label for="f-range">IP-Bereich</label><select id="f-range">${ropts}</select><input id="f-range-txt" placeholder="oder eintippen, z. B. 10.0.0" style="width:170px"></div>
      <div class="shint">Quelle: alle Geräte, die die FRITZ!Box im Netz kennt (mit IP-Adresse), sortiert nach IP. Grün = gerade online.</div>
      ${rows || '<div class="empty">Keine neuen Geräte gefunden. Alle Geräte mit IP-Adresse sind schon eingetragen.</div>'}${disBlock}</div>`;
  }
  _renderTopEdit() {
    const E = this._edit, r = E.router;
    const kids = (key, depth) => depth > 5 ? "" : E.nodes.map((n, ni) => ({ n, ni })).filter(o => this._isSw(o.n) && (o.n.parent || "") === key).map(({ n, ni }) => `<div class="swbox">
        <div class="er"><ha-icon icon="${this._esc(n.icon || "mdi:switch")}" style="color:${this._esc(n.color || "#8bc34a")};opacity:1"></ha-icon>
        <div class="et"><div>${this._esc(n.name)}</div><small>${this._esc(["Switch" + (this._portTxt(n, E) ? " an " + this._portTxt(n, E) : ""), (n.ports || 8) + " Ports", n.sub].filter(Boolean).join(" · "))}</small></div>
        ${this._shb(n, ni)}
        <ha-icon class="btn" icon="mdi:pencil" title="Bearbeiten" data-a="edit-node" data-n="${ni}"></ha-icon>
        <ha-icon class="btn del" icon="mdi:delete" title="Entfernen" data-a="del-node" data-n="${ni}"></ha-icon></div>
        ${this._portPanel("n:" + n.name, n.ports || 8, "Port")}${kids("n:" + n.name, depth + 1)}</div>`).join("");
    const sw = E.chain.map((n, si) => `<div class="swbox">
      <div class="er"><ha-icon icon="${this._esc(n.icon || "mdi:switch")}" style="color:#8bc34a;opacity:1"></ha-icon>
        <div class="et"><div>${this._esc(n.name || "Switch")}</div><small>${this._esc([si ? "" : "trägt den Bus", n.sub, n.ports ? n.ports + " Ports" : "", this._rackTxt(n)].filter(Boolean).join(" · ") || "Switch")}</small></div>
        <ha-icon class="btn" icon="mdi:pencil" title="Bearbeiten" data-a="edit-sw" data-s="${si}"></ha-icon>
        <ha-icon class="btn del" icon="mdi:delete" title="Entfernen" data-a="del-sw" data-s="${si}"></ha-icon></div>
      ${this._portPanel(si ? "sw:" + si : "", n.ports || 0, "Port")}${kids(si ? "sw:" + si : "", 0)}</div>`).join("");
    return `<div class="top-ed"><div class="egh"><ha-icon icon="mdi:router-wireless" style="color:var(--primary-color)"></ha-icon><div class="et"><b>Oben: Router und Switches</b><small>Tippe auf einen freien Port (+), um dort ein Gerät anzuschließen, oder auf ein belegtes, um es zu bearbeiten.</small></div>
        <button class="sm" data-a="add-view"><ha-icon icon="mdi:tab-plus" style="--mdc-icon-size:16px;vertical-align:-3px"></ha-icon> Neue Topologie-Ansicht</button></div>
      <div class="swbox rt"><div class="er"><ha-icon icon="mdi:router-wireless" style="color:var(--primary-color);opacity:1"></ha-icon>
        <div class="et"><div>${this._esc(r.name || "Router")}</div><small>${this._esc(r.ip || "Router")}</small></div>
        <ha-icon class="btn" icon="mdi:pencil" title="Router bearbeiten" data-a="edit-router"></ha-icon></div>
      ${this._portPanel("router", r.ports ?? 4, "LAN")}${this._portPanel("fon", r.fon ?? 2, "FON")}${this._portPanel("usb", r.usb ?? 2, "USB")}${kids("router", 0)}</div>
      ${sw}<button class="add" data-a="add-sw">+ Switch hinzufügen</button></div>`;
  }
  _swIcon(ic) { return ic === "mdi:switch" || ic === "mdi:router-wireless" || ic === "mdi:router-network"; }
  _isSw(n) { return !!n && (this._swIcon(n.icon) || n.ports > 0); }
  _parentSel(v) {
    const ch = (this._edit && this._edit.chain) || [];
    const nsw = ((this._edit && this._edit.nodes) || []).filter(n => n !== v && n.name && n.name !== v.name && this._isSw(n));
    const o = (val, txt) => `<option value="${val}" ${(v.parent || "") === val ? "selected" : ""}>${this._esc(txt)}</option>`;
    return `<div class="row"><label class="grow">Angeschlossen an<select id="f-parent">${o("", ch[0] ? "an " + (ch[0].name || "Switch 1") + " (Bus)" : "am Bus")}${o("router", "an der FRITZ!Box (LAN)")}${o("fon", "an der FRITZ!Box (Telefon FON)")}${o("usb", "an der FRITZ!Box (USB, z. B. NAS)")}${ch.slice(1).map((c, i) => o("sw:" + (i + 1), "an " + (c.name || "Switch " + (i + 2)))).join("")}${nsw.map(n => o("n:" + this._esc(n.name), "an " + n.name)).join("")}</select></label>
      <label>Port <small>(optional)</small><input id="f-port" type="number" min="1" max="52" value="${this._esc(v.port || "")}" placeholder="z. B. 3" style="width:90px"></label></div>${this._rackRow(v)}`;
  }
  _rackRow(v) {
    return `<div class="row"><label class="grow">Über Rack / Patchfeld <small>(optional, von Hand)</small><input id="f-rack" list="racks" value="${this._esc(v.rack || "")}" placeholder="z. B. Rack 1"><datalist id="racks">${[...new Set([...((this._edit && this._edit.nodes) || []), ...((this._edit && this._edit.groups) || []), ...((this._edit && this._edit.chain) || [])].map(x => x.rack).filter(Boolean))].map(r => `<option value="${this._esc(r)}"></option>`).join("")}</datalist></label>
      <label>Rack-Port<input id="f-rport" type="number" min="1" value="${this._esc(v.rport || "")}" placeholder="z. B. 12" style="width:90px"></label></div>`;
  }
  _shb(n, ni) {
    const b = (ic, t, ax, d) => `<ha-icon class="btn" icon="mdi:chevron-${ic}" title="Im Bild nach ${t} schieben" data-a="shift-node" data-n="${ni}" data-ax="${ax}" data-d="${d}"></ha-icon>`;
    const v = s => s ? (s > 0 ? "+" : "") + s : "·";
    return `<span class="shb" title="Position im Bild">${b("left", "links", "x", -1)}<small>${v(n.shift)}</small>${b("right", "rechts", "x", 1)}${b("up", "oben", "y", -1)}<small>${v(n.shiftY)}</small>${b("down", "unten", "y", 1)}</span>`;
  }
  _rackSave(x) {
    const r = this._f("f-rack"), p = parseInt(this._f("f-rport"), 10);
    if (r) x.rack = r; else delete x.rack;
    if (r && p > 0) x.rport = p; else delete x.rport;
  }
  _rackTxt(x) { return x.rack ? "über " + x.rack + (x.rport ? " Port " + x.rport : "") : ""; }
  _guessIcon(l) {
    l = String(l || "").toLowerCase();
    const g = [[/tv|fernseh|bravia|samsung|lg-|webos/, "mdi:television"], [/drucker|print|brother|epson|canon|hp-|laserjet/, "mdi:printer"], [/cam|kamera|reolink|hikvision|dahua/, "mdi:cctv"],
            [/laptop|notebook|book/, "mdi:laptop"], [/pc|desktop|rechner/, "mdi:desktop-tower-monitor"], [/repeater/, "mdi:wifi-plus"], [/switch/, "mdi:switch"], [/nas|synology|qnap|server/, "mdi:nas"],
            [/wechselrichter|inverter|fronius|sma|huawei|kostal|growatt|solar/, "mdi:solar-power-variant"], [/heizung|viessmann|vaillant|buderus|waermepumpe|wärmepumpe/, "mdi:radiator"],
            [/fax/, "mdi:fax"], [/telefon|phone|fon|gigaset/, "mdi:phone-classic"], [/playstation|xbox|nintendo|ps[45]/, "mdi:controller"], [/shelly|tasmota|esp|homematic|hue|smart|tuya|sonoff/, "mdi:home-automation"]]
            .find(([re]) => re.test(l));
    return g ? g[1] : "mdi:devices";
  }
  _portPanel(parent, count, lbl) {
    const E = this._edit, items = [];
    E.groups.forEach((g, gi) => items.push({ x: g, a: `data-a="edit-grp" data-g="${gi}"` }));
    E.nodes.forEach((n, ni) => items.push({ x: n, a: `data-a="edit-node" data-n="${ni}"` }));
    const at = items.filter(o => (o.x.parent || "") === parent && o.x.port);
    const chips = Array.from({ length: count }, (_, p) => {
      const o = at.find(o => +o.x.port === p + 1);
      if (o) { const col = /^#[0-9a-f]{6}$/i.test(o.x.line || o.x.color || "") ? (o.x.line || o.x.color) : "#ff9800";
        return `<span class="pc u" style="--pcc:${col}" ${o.a} title="${lbl} ${p + 1}: ${this._esc(o.x.name)} (bearbeiten)"><b>${p + 1}</b>${this._esc(o.x.name)}</span>`; }
      return `<span class="pc" data-a="port-add" data-p="${parent}" data-port="${p + 1}" title="${lbl} ${p + 1}: frei, Gerät hier anschließen"><b>${p + 1}</b>+</span>`;
    }).join("");
    const extra = items.filter(o => (o.x.parent || "") === parent && !o.x.port && o.x.devices === undefined && parent !== "")
      .map(o => `<span class="pc u" style="--pcc:#9e9e9e" ${o.a} title="ohne Port, antippen zum Bearbeiten"><b>?</b>${this._esc(o.x.name)}</span>`).join("");
    return count > 0 ? `<div class="pp"><small>${lbl}:</small>${chips}${extra}</div>` : "";
  }
  static get TYPES() { return [["TV","mdi:television"],["PC","mdi:desktop-tower-monitor"],["Switch","mdi:switch"],["FRITZ!Box / Router","mdi:router-wireless"],["Laptop","mdi:laptop"],["Repeater","mdi:wifi-plus"],["Access Point","mdi:access-point"],["Kamera","mdi:cctv"],["Drucker","mdi:printer"],["Smart Home","mdi:home-automation"],["Bildschirm","mdi:monitor"],["Heizung","mdi:radiator"],["Wechselrichter","mdi:solar-power-variant"],["NAS / Speicher","mdi:nas"],["USB-Festplatte","mdi:harddisk"],["Server","mdi:server"],["Spielkonsole","mdi:controller"],["Telefon","mdi:phone-classic"],["Fax","mdi:fax"],["IP-Telefon","mdi:phone-voip"],["Mediaplayer","mdi:cast-connected"],["Wallbox","mdi:ev-station"],["Sonstiges","mdi:devices"]]; }
  _portTxt(x, c) { const a = this._portTxt0(x, c), b = this._rackTxt(x); return a && b ? a + " · " + b : a || (b ? b.slice(5) : ""); }
  _portTxt0(x, c) {
    if (!x.port && !x.parent) return "";
    const ch = c.chain || [], r = c.router || {};
    let dev = "";
    if (x.parent === "router" || x.parent === "fon" || x.parent === "usb") dev = r.name || "Router";
    else if (/^sw:\d+$/.test(x.parent || "")) dev = (ch[+x.parent.slice(3)] || {}).name || "Switch";
    else if (/^n:/.test(x.parent || "")) dev = x.parent.slice(2);
    else if (x.port) dev = (ch[0] || {}).name || "Switch";
    if (!dev) return "";
    return dev + (x.port ? (x.parent === "usb" ? " · USB " : x.parent === "fon" ? " · FON " : x.parent === "router" ? " · LAN " : " · Port ") + x.port : "");
  }
  _slug(t) { return (String(t).toLowerCase().replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "ansicht"); }
  _renderNodesEdit() {
    const E = this._edit;
    const rows = E.nodes.map((n, ni) => `<div class="er">
        <ha-icon icon="${this._esc(n.icon || "mdi:switch")}" style="color:${this._esc(n.color || "#8bc34a")};opacity:1"></ha-icon>
        <div class="et"><div>${this._esc(n.name)}</div><small>${this._esc([this._portTxt(n, E) && "an " + this._portTxt(n, E), n.sub, n.ip].filter(Boolean).join(" · "))}${n.links.length ? " · verbunden mit: " + this._esc(n.links.join(", ")) : ""}</small></div>
        ${this._shb(n, ni)}
        <ha-icon class="btn" icon="mdi:pencil" title="Bearbeiten" data-a="edit-node" data-n="${ni}"></ha-icon>
        <ha-icon class="btn del" icon="mdi:delete" title="Entfernen" data-a="del-node" data-n="${ni}"></ha-icon></div>`).join("");
    return `<div class="nodes-ed"><div class="egh"><ha-icon icon="mdi:switch" style="color:#8bc34a"></ha-icon><div class="et"><b>Einzelne Geräte</b><small>TV, PC, Kamera, Switch … direkt an einem Switch-Port oder der FRITZ!Box</small></div></div>
      ${rows}<button class="add" data-a="add-node">+ Gerät hinzufügen</button></div>`;
  }
  _drawLinks() {
    const root = this.shadowRoot, svg = root && root.querySelector("svg.links");
    if (!svg) return;
    const card = svg.parentElement, cr = card.getBoundingClientRect();
    const grid = root.querySelector(".grid");
    if (!cr.width || !grid) { svg.innerHTML = ""; return; }
    root.querySelectorAll(".xnode, .grp, .tcol").forEach(e => {
      const sx = parseFloat(e.style.getPropertyValue("--sx")); if (!sx) return;
      e.style.left = sx + "px"; const r = e.getBoundingClientRect();
      const d = r.left < cr.left + 4 ? cr.left + 4 - r.left : r.right > cr.right - 4 ? cr.right - 4 - r.right : 0;
      if (d) e.style.left = (sx + d) + "px";
    });
    const cells = [...grid.children].map(e => e.getBoundingClientRect());
    let out = "";
    const busEl = root.querySelector(".bus");
    if (busEl) {
      // Bus nur so lang wie nötig: von der Einspeisung bis zur äußersten Gruppe der ersten Reihe
      busEl.style.margin = "0";
      const br = busEl.getBoundingClientRect(), ftop = Math.min(...cells.map(c => c.top));
      const feeds = [...grid.children].filter((el, i) => !el.classList.contains("linked") && Math.abs(cells[i].top - ftop) < 3)
        .map((el, i) => { const r = el.getBoundingClientRect(); return r.left + r.width / 2; });
      const sw = [...root.querySelectorAll(".node.side")].map(x => x.getBoundingClientRect());
      let src = cr.left + cr.width / 2;
      if (sw.length) src = new Set(sw.map(r => Math.round(r.top))).size > 1 ? Math.min(...sw.map(r => r.left)) - 9 : sw[0].left + sw[0].width / 2;
      const a = Math.min(src, ...feeds) - 1.5, b = Math.max(src, ...feeds) + 1.5;
      busEl.style.margin = `0 ${Math.max(0, br.right - b)}px 0 ${Math.max(0, a - br.left)}px`;
      if (!feeds.length) busEl.style.opacity = "0"; else busEl.style.opacity = "";
    }
    root.querySelectorAll("[data-node]").forEach((nEl, ni) => {
      const nr = nEl.getBoundingClientRect(), color = nEl.getAttribute("data-color") || "#8bc34a";
      const x0 = nr.left + nr.width / 2 - cr.left, y0 = nr.bottom - cr.top;
      JSON.parse(nEl.getAttribute("data-links") || "[]").forEach(gix => {
        const g = root.querySelector(`.grp[data-gix="${gix}"]`);
        if (!g) return;
        const gr = g.getBoundingClientRect();
        const gl = gr.left - cr.left, gt = gr.top - cr.top;
        const rowBottom = Math.max(...cells.filter(c => Math.abs(c.top - nr.top) < 3).map(c => c.bottom)) - cr.top;
        const yh = rowBottom + 9 + (ni % 4) * 4;
        const xg = gl - 7 - (ni % 3) * 3;
        const d = `M${x0} ${y0}V${yh}H${xg}V${gt + 18}H${gl}`;
        out += `<path d="${d}" stroke="${this._esc(color)}"/>`;
      });
    });
    root.querySelectorAll("[data-np]").forEach((el, k) => {
      const pp = [...root.querySelectorAll("[data-nname]")].find(x => x.getAttribute("data-nname") === el.getAttribute("data-np"));
      const pEl = pp && pp.closest(".xnode, .grp");
      if (!pEl) return;
      const pr = pEl.getBoundingClientRect(), er = el.getBoundingClientRect();
      const px = pr.left + pr.width / 2 - cr.left, pb = pr.bottom - cr.top, gl = er.left - cr.left, et = er.top - cr.top;
      const ym = pb + 6 + (k % 4) * 3, xg = gl - 7 - (k % 3) * 3, lc = el.getAttribute("data-lc") || "#8bc34a";
      const own = el.querySelector("[data-nname]"), kr = own && [...pEl.querySelectorAll("[data-kid]")].find(x => x.getAttribute("data-kid") === own.getAttribute("data-nname"));
      if (kr) {
        const rr = kr.getBoundingClientRect(), ry = rr.top + rr.height / 2 - cr.top, ec = er.left + er.width / 2 - cr.left;
        const left = ec < px, x0 = (left ? rr.left : rr.right) - cr.left, xo = (left ? pr.left - 10 - (k % 3) * 4 : pr.right + 10 + (k % 3) * 4) - cr.left;
        const below = er.top > rr.bottom;
        const out1 = left ? ec < xo : ec > xo;
        if (below && out1) out += `<path d="M${x0} ${ry}H${ec}V${et}" stroke="${lc}" style="opacity:.85"/>`;
        else if (below) out += `<path d="M${x0} ${ry}H${xo}V${Math.max(pb + 8, et - 12)}H${ec}V${et}" stroke="${lc}" style="opacity:.85"/>`;
        else { const gap = left ? pr.left - er.right : er.left - pr.right, xm = gap > 8 ? (left ? (pr.left + er.right) / 2 : (pr.right + er.left) / 2) - cr.left : xo, yo = et - 12 - (k % 3) * 3;
          out += `<path d="M${x0} ${ry}H${xm}V${yo}H${ec}V${et}" stroke="${lc}" style="opacity:.85"/>`; }
        return;
      }
      if (cr.width <= 900 && er.top > pr.bottom + 30) {
        const gx = Math.max(3, Math.min(pr.left, er.left) - cr.left - 6 - (k % 3) * 3), yt = et + 18 + (k % 3) * 3;
        out += `<path d="M${pr.left - cr.left} ${pb - 16}H${gx}V${yt}H${gl}" stroke="${lc}" style="opacity:.85"/>`;
        return;
      }
      if (er.top > pr.bottom + 4) { const yh = et - 12; out += `<path d="M${px} ${pb}V${yh}H${er.left + er.width / 2 - cr.left}V${et}" stroke="${lc}" style="opacity:.8"/>`; }
      else if (Math.abs(er.top - pr.top) < 4 && er.left > pr.right) { const y = pr.top + Math.min(pr.height, er.height) / 2 - cr.top; out += `<path d="M${pr.right - cr.left} ${y}H${gl}" stroke="${lc}"/>`; }
      else out += `<path d="M${px} ${pb}V${ym}H${xg}V${et + 18}H${gl}" stroke="${lc}"/>`;
    });
    const sides = [...root.querySelectorAll(".node.side")];
    if (sides.length) {
      const rs = sides.map(e => e.getBoundingClientRect());
      const xs = rs.map(r => r.left + r.width / 2 - cr.left);
      const tops = [...new Set(rs.map(r => Math.round(r.top)))].sort((a, b) => a - b);
      const ln = d => `<path d="${d}" stroke="var(--lc)" style="opacity:.6"/>`;
      const bus = root.querySelector(".bus");
      const multi = tops.length > 1, xt0 = Math.min(...rs.map(r => r.left)) - cr.left - 9;
      const rowEnd = Math.max(...rs.map(r => r.bottom)) - cr.top;
      if (tops.length === 1) {
        const yb = tops[0] - cr.top - 13;
        out += ln(`M${Math.min(...xs, cr.width / 2)} ${yb}H${Math.max(...xs, cr.width / 2)}`);
        if (bus) out += ln(`M${xs[0]} ${rs[0].bottom - cr.top}V${bus.getBoundingClientRect().top - cr.top}`);
      } else {
        // mehrere Reihen: senkrechte Leitung links, je Reihe eine Querleitung
        const xt = xt0;
        const ys = tops.map(t => t - cr.top - 13);
        tops.forEach((t, k) => {
          const rx = xs.filter((x, i) => Math.round(rs[i].top) === t);
          if (k === 0) rx.push(cr.width / 2);
          out += ln(`M${xt} ${ys[k]}H${Math.max(...rx)}`);
        });
        const yEnd = bus ? bus.getBoundingClientRect().top - cr.top : ys[ys.length - 1];
        out += ln(`M${xt} ${ys[0]}V${yEnd}`);
      }
      root.querySelectorAll("[data-swp]").forEach((el, k) => {
        const sEl = root.querySelector(`.node.side[data-sw="${el.getAttribute("data-swp")}"]`);
        if (!sEl) return;
        const sr = sEl.getBoundingClientRect(), er = el.getBoundingClientRect();
        const sx = sr.left + sr.width / 2 - cr.left, sb = sr.bottom - cr.top;
        const gl = er.left - cr.left, et = er.top - cr.top, xc = er.left + er.width / 2 - cr.left;
        const slc = el.getAttribute("data-lc") || "#8bc34a";
        const row1 = Math.abs(er.top - Math.min(...cells.map(c => c.top))) < 30;
        const ym = sb + 4 + (+el.getAttribute("data-swp") % 5) * 4 + (k % 3) * 3, xg = gl - 7 - (k % 3) * 3;
        if (multi) {
          const xl = xt0 - 4 - (k % 3) * 3, yl = rowEnd + 5 + (k % 3) * 3;
          out += `<path d="M${sx} ${sb}V${ym}H${xl}V${yl}H${row1 ? xc : xg}V${row1 ? et : et + 18}${row1 ? "" : "H" + gl}" stroke="${slc}"/>`;
        } else out += `<path d="M${sx} ${sb}V${ym}H${row1 ? xc : xg}V${row1 ? et : et + 18}${row1 ? "" : "H" + gl}" stroke="${slc}"/>`;
      });
    }
    const rt = root.querySelector(".node.router");
    if (rt) {
      const rr = rt.getBoundingClientRect(), rx = rr.right - cr.left, ry = rr.top + rr.height / 2 - cr.top;
      this._trunk = 0;
      root.querySelectorAll("[data-rp]").forEach((el, k) => {
        const er = el.getBoundingClientRect();
        const et = er.top - cr.top, xc = er.left + er.width / 2 - cr.left;
        const sy = parseFloat(getComputedStyle(el).getPropertyValue("--sy")) || 0;
        if (er.top < rr.bottom - 6 && er.bottom > rr.top + 6 && (er.left > rr.right || er.right < rr.left)) {
          const y = (Math.max(er.top, rr.top) + Math.min(er.bottom, rr.bottom)) / 2 - cr.top, rgt = er.left > rr.right;
          out += `<path d="M${(rgt ? rr.right : rr.left) - cr.left} ${y}H${(rgt ? er.left : er.right) - cr.left}" stroke="${el.getAttribute("data-lc") || "var(--lc)"}" style="opacity:.85"/>`;
          return;
        }
        const firstRow = Math.abs(er.top - sy - Math.min(...cells.map(c => c.top))) < 3;
        const blk = [...root.querySelectorAll(".node.side, .stats")].map(x => x.getBoundingClientRect().right - cr.left);
        const xr = firstRow ? Math.min(cr.width - 6, Math.max(rx + 18, ...blk.map(v => v + 14), xc + 0) + k * 4) : cr.width - 6 - k * 4;
        const tp = root.querySelector(".top");
        if (firstRow && !root.querySelector(".node.sw") && tp) {
          const tb = tp.getBoundingClientRect().bottom - cr.top, yh = et - sy - 14;
          if (!this._trunk) { this._trunk = 1; out += `<path d="M${cr.width / 2} ${tb}V${yh + 1.5}" stroke="var(--lc)" style="opacity:.6"/>`; }
          out += `<path d="M${cr.width / 2} ${yh}H${xc}V${et}" stroke="var(--lc)" style="opacity:.6"/>`;
        } else
        out += `<path d="M${rx} ${ry}H${xr}V${et - 7 - (k % 3) * 3}H${xc}V${et}" stroke="${el.getAttribute("data-lc") || "var(--lc)"}" stroke-dasharray="7 5" style="opacity:.85"/>`;
      });
    }
    svg.innerHTML = out;
  }
  _renderDlg() {
    const d = this._dlg, v = d.data;
    let body, title;
    if (d.kind === "dev") {
      title = d.di >= 0 ? "Gerät bearbeiten" : "Gerät hinzufügen";
      const used = new Set(); this._edit.groups.forEach(g => g.devices.forEach(x => used.add(x.entity)));
      const opts = Object.keys(this._h.states).filter(i => i.startsWith("device_tracker.")).sort()
        .map(i => `<option value="${this._esc(i)}">${this._esc(this._fname(i))}${used.has(i) ? " (schon eingetragen)" : ""}</option>`).join("");
      const gopts = this._edit.groups.map((g, i) => `<option value="${i}" ${i === d.gi ? "selected" : ""}>${this._esc(g.name)}</option>`).join("");
      const man = !!v.manual;
      body = `<div class="seg"><label><input type="radio" name="kind" value="ha" ${man ? "" : "checked"}> Gerät aus Home Assistant</label>
          <label><input type="radio" name="kind" value="man" ${man ? "checked" : ""}> Eigenes Gerät ohne IP (z. B. Switch)</label></div>
        <div class="k-ha"><label>Gerät (Entität)<input id="f-entity" list="ents" value="${this._esc(man ? "" : v.entity)}" placeholder="Tippen zum Suchen, z. B. drucker"></label>
          <datalist id="ents">${opts}</datalist>
          <label>Anzeigename <small>(leer = Name aus Home Assistant)</small><input id="f-name" value="${this._esc(man ? "" : (v.name || ""))}"></label></div>
        <div class="k-man"><label>Name<input id="f-mname" value="${this._esc(man ? v.name : "")}" placeholder="z. B. Switch Garage"></label>
          <div class="row"><label class="grow">Icon<input id="f-micon" value="${this._esc((man && v.icon) || "mdi:switch")}" placeholder="mdi:switch"></label>
            <label class="grow">Info <small>(optional)</small><input id="f-msub" value="${this._esc((man && v.sub) || "")}" placeholder="z. B. 8 Port, Keller"></label></div>
          <label>IP-Adresse <small>(optional, falls doch vorhanden)</small><input id="f-mip" value="${this._esc((man && v.ip) || "")}" placeholder="leer lassen"></label></div>
        <label>Gruppe<select id="f-group">${gopts}</select></label>`;
    } else if (d.kind === "router") {
      title = "Router bearbeiten";
      body = `<label>Name<input id="f-rname" value="${this._esc(v.name || "")}" placeholder="z. B. FRITZ!Box 7590"></label>
        <div class="row"><label class="grow">Adresse <small>(optional)</small><input id="f-rip" value="${this._esc(v.ip || "")}" placeholder="z. B. fritz.box oder 192.168.188.1"></label>
          <label>LAN-Ports <small>(0 = keine)</small><input id="f-rports" type="number" min="0" max="12" value="${this._esc(v.ports ?? 4)}" style="width:90px"></label>
          <label>Telefon (FON) <small>(RJ11/TAE)</small><input id="f-rfon" type="number" min="0" max="4" value="${this._esc(v.fon ?? 2)}" style="width:90px"></label>
          <label>USB <small>(z. B. NAS)</small><input id="f-rusb" type="number" min="0" max="4" value="${this._esc(v.usb ?? 2)}" style="width:90px"></label></div>
        <label>Farbe der Netzwerk-Linien <small>(Bus und Hauptlinien)</small><input id="f-lcolor" type="color" value="${this._esc(/^#[0-9a-f]{6}$/i.test(this._edit.line_color || "") ? this._edit.line_color : "#03a9f4")}"></label>
        <small>Die Werte für Internet, Download und Upload bleiben wie eingerichtet.</small>`;
    } else if (d.kind === "sw") {
      title = d.si >= 0 ? "Switch bearbeiten" : "Switch hinzufügen";
      body = `<label>Name<input id="f-sname" value="${this._esc(v.name || "")}" placeholder="z. B. Switch 1 Datenverteiler"></label>
        <div class="row"><label class="grow">Info <small>(optional)</small><input id="f-ssub" value="${this._esc(v.sub || "")}" placeholder="z. B. 24 Port, Keller"></label>
          <label>Ports <small>(0 = keine)</small><input id="f-sports" type="number" min="0" max="48" value="${this._esc(v.ports || 0)}" style="width:80px"></label></div>
        ${this._rackRow(v)}
        <small>Alle Switches stehen nebeneinander unter dem Router. Am ersten hängt der Bus mit den Gruppen. Gruppen und Geräte hängst du über „Anschluss“ an einen anderen Switch.</small>`;
    } else if (d.kind === "view") {
      title = "Neue Topologie-Ansicht";
      const rs = this._ranges();
      body = `<label>Name<input id="f-vwname" placeholder="z. B. Gastnetz"></label>
        <label>IP-Bereich <small>(optional)</small><input id="f-vwnet" list="vwnets" placeholder="z. B. 192.168.179"></label>
        <datalist id="vwnets">${rs.map(x => `<option value="${this._esc(x.r)}">`).join("")}</datalist>
        <small>Legt im Dashboard einen neuen Reiter mit eigener Topologie an (Router wird übernommen, Gruppen sind leer). Deine Änderungen hier werden dabei mitgespeichert.</small>`;
    } else if (d.kind === "node") {
      title = d.ni >= 0 ? "Gerät bearbeiten" : "Gerät hinzufügen";
      const cbs = this._edit.groups.map((g, i) => `<label class="cb"><input type="checkbox" class="f-link" value="${i}" ${(v.links || []).includes(g.name) ? "checked" : ""}> ${this._esc(g.name)}</label>`).join("");
      const tsel = this.constructor.TYPES.map(([t, ic]) => `<option value="${ic}" ${v.icon === ic ? "selected" : ""}>${t}</option>`).join("");
      const usedE = new Set(); this._edit.groups.forEach(g => g.devices.forEach(x => usedE.add(x.entity))); this._edit.nodes.forEach(n => n !== v && n.entity && usedE.add(n.entity));
      const srcs = Object.values(this._h.states).filter(s => s.entity_id.startsWith("device_tracker.") && s.attributes.ip && !usedE.has(s.entity_id))
        .sort((a, b) => this._ipNum(a.attributes.ip) - this._ipNum(b.attributes.ip))
        .map(s => `<option value="${this._esc(s.entity_id)}" ${v.entity === s.entity_id ? "selected" : ""}>${this._esc(s.attributes.ip)} · ${this._esc(s.attributes.friendly_name || s.entity_id)}${s.state === "home" ? " ●" : ""}</option>`).join("");
      body = `<label>Aus Gerätesuche übernehmen <small>(optional, von der FRITZ!Box gefunden)</small><select id="f-nsrc"><option value="">– nicht übernehmen, Gerät von Hand eintragen –</option>${srcs}</select></label>
        <label>Gerätetyp<select id="f-ntype" onchange="const d=this.getRootNode();d.getElementById('f-nicon').value=this.value;const n=d.getElementById('f-nname');if(!n.value)n.value=this.options[this.selectedIndex].text">${tsel}</select></label>
        <label>Name<input id="f-nname" value="${this._esc(v.name)}" placeholder="z. B. TV Wohnzimmer"></label>
        <div class="row"><label class="grow">Icon <small>(passt sich dem Typ an)</small><input id="f-nicon" value="${this._esc(v.icon || "mdi:switch")}" placeholder="mdi:switch"></label>
          <label>Linienfarbe<input id="f-ncolor" type="color" value="${this._esc(/^#[0-9a-f]{6}$/i.test(v.color || "") ? v.color : "#8bc34a")}"></label></div>
        <div class="row"><label id="w-nports" style="${this._swIcon(v.icon) ? "" : "display:none"}">Ports <small>(bei Switch)</small><input id="f-nports" type="number" min="0" max="52" value="${this._esc(v.ports || (this._swIcon(v.icon) ? (v.icon === "mdi:switch" ? 8 : 4) : 0))}" style="width:80px"></label><label class="grow">Info <small>(optional)</small><input id="f-nsub" value="${this._esc(v.sub || "")}" placeholder="z. B. 16 Port, Keller"></label>
          <label class="grow">IP <small>(optional)</small><input id="f-nip" list="nips" value="${this._esc(v.ip || "")}" placeholder="auswählen oder eintippen"></label></div>
        <datalist id="nips">${Object.values(this._h.states).filter(s => s.entity_id.startsWith("device_tracker.") && s.attributes.ip).sort((a, b) => this._ipNum(a.attributes.ip) - this._ipNum(b.attributes.ip)).map(s => `<option value="${this._esc(s.attributes.ip)}">${this._esc(s.attributes.friendly_name || s.entity_id)}</option>`).join("")}</datalist>
        ${this._parentSel(v)}
        <div class="lbl">Zusätzlich mit Linie verbinden zu <small>(optional)</small>:</div><div class="cbs">${cbs || '<small>Noch keine Gruppen vorhanden.</small>'}</div>`;
    } else {
      title = d.gi >= 0 ? "Gruppe bearbeiten" : "Gruppe hinzufügen";
      const via = v.via || {};
      body = `<label>Name<input id="f-gname" value="${this._esc(v.name)}" placeholder="z. B. UV Garage"></label>
        <div class="row"><label class="grow">Icon<input id="f-icon" value="${this._esc(v.icon || "mdi:lan")}" placeholder="mdi:lan"></label>
          <label>Farbe<input id="f-color" type="color" value="${this._esc(/^#[0-9a-f]{6}$/i.test(v.color || "") ? v.color : "#3f51b5")}"></label>
          <label>Linienfarbe<input id="f-gline" type="color" value="${this._esc(/^#[0-9a-f]{6}$/i.test(v.line || "") ? v.line : "#8bc34a")}"></label></div>
        <label>Beschreibung <small>(optional, z. B. „direkt an Switch 1“)</small><input id="f-subnet" value="${this._esc(v.subnet || "")}"></label>
        <div class="row"><label class="grow">Eigener Switch <small>(optional)</small><input id="f-vname" value="${this._esc(via.name || "")}" placeholder="z. B. Switch UV Garage"></label>
          <label class="grow">Switch-Info<input id="f-vsub" value="${this._esc(via.sub || "")}" placeholder="z. B. 8 Port"></label></div>
        ${this._parentSel(v)}`;
    }
    return `<div class="ov"><div class="dlg ${d.kind === "dev" && v.manual ? "man" : ""}"><h3>${title}</h3>${body}<div id="derr" class="err"></div>
      <div class="da"><button data-a="dlg-cancel">Abbrechen</button><button class="pri" data-a="dlg-ok">OK</button></div></div></div>`;
  }
  _editCss() {
    return `
.edit{padding:16px;position:relative}
.eh{display:flex;align-items:center;gap:10px;margin-bottom:12px;flex-wrap:wrap}
.eh b{font-size:18px}.sp{flex:1}
button{font:inherit;font-size:14px;padding:7px 14px;border-radius:8px;border:1px solid var(--divider-color);background:var(--card-background-color);color:var(--primary-text-color);cursor:pointer}
button.pri{background:var(--primary-color);color:var(--text-primary-color,#fff);border-color:var(--primary-color)}
button:disabled{opacity:.6}
.egrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:12px}
.eg{border:1px solid var(--divider-color);border-left:4px solid var(--gc);border-radius:12px;padding:8px 10px}
.egh,.er{display:flex;align-items:center;gap:8px}
.egh{padding:4px 0 8px;border-bottom:1px solid var(--divider-color);margin-bottom:4px}
.gi{color:var(--gc)}
.et{flex:1;min-width:0}.et small{display:block;opacity:.65;font-size:11px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.er{padding:5px 0}.er>ha-icon:first-child{opacity:.6;--mdc-icon-size:20px}
.btn{cursor:pointer;opacity:.6;--mdc-icon-size:20px;padding:3px;border-radius:50%}
.btn:hover{opacity:1;background:var(--secondary-background-color)}
.btn.del:hover{color:var(--error-color,#f44336)}
.empty{font-size:12px;opacity:.6;padding:6px 0}
.add{margin-top:6px;border:none;background:none;color:var(--primary-color);padding:6px 0;font-weight:500}
.add.big{margin-top:14px;font-size:15px}
.err{color:var(--error-color,#f44336);font-size:13px;margin:6px 0}
.ov{position:fixed;inset:0;background:rgba(0,0,0,.45);display:flex;align-items:center;justify-content:center;z-index:10}
.dlg{background:var(--card-background-color);border-radius:16px;padding:20px;width:min(440px,92vw);box-shadow:0 8px 30px rgba(0,0,0,.4)}
.dlg h3{margin:0 0 14px}
.dlg label{display:flex;flex-direction:column;gap:4px;font-size:13px;margin-bottom:12px}
.dlg label small{opacity:.65}
.dlg input,.dlg select{font:inherit;font-size:14px;padding:8px 10px;border-radius:8px;border:1px solid var(--divider-color);background:var(--secondary-background-color);color:var(--primary-text-color)}
.dlg input[type=color]{padding:2px;height:38px;width:60px}
.scan{border:2px dashed var(--primary-color);border-radius:12px;padding:10px 12px;margin-bottom:14px}
.sh{display:flex;align-items:center;gap:8px}.sh>ha-icon:first-child{color:var(--primary-color)}
.shint{font-size:12px;opacity:.7;margin:4px 0 6px}
.sr{border-top:1px solid var(--divider-color)}
.sr select{font:inherit;font-size:13px;padding:5px 6px;border-radius:8px;border:1px solid var(--divider-color);background:var(--secondary-background-color);color:var(--primary-text-color);max-width:150px}
button.sm{padding:5px 10px;font-size:13px}
.rsel{display:flex;align-items:center;gap:10px;margin:8px 0 2px;font-size:14px}
.net{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin:0 0 14px;padding:10px 12px;border-radius:12px;background:var(--secondary-background-color)}
.net label{font-size:14px;font-weight:500}
.net input,.rsel input{font:inherit;font-size:14px;padding:6px 8px;border-radius:8px;border:1px solid var(--divider-color);background:var(--card-background-color);color:var(--primary-text-color);width:220px}
.nhint{flex-basis:100%;font-size:12px;opacity:.8}
.chip{padding:2px 10px;font-size:12px;border-radius:12px;margin:2px 2px}
.chip.sel{background:var(--primary-color);color:var(--text-primary-color,#fff);border-color:var(--primary-color)}
.rsel select{font:inherit;font-size:14px;padding:6px 8px;border-radius:8px;border:1px solid var(--divider-color);background:var(--secondary-background-color);color:var(--primary-text-color)}
.ok{color:var(--success-color,#4caf50);max-width:180px;text-align:right}
.dot{width:10px;height:10px;border-radius:50%;flex:none;background:#f44336}
.sr.on .dot{background:#4caf50;box-shadow:0 0 6px #4caf50}.sr.off .dot{background:#9e9e9e}
.pp{display:flex;flex-wrap:wrap;align-items:center;gap:4px;margin:0 0 8px 32px}.pp small{opacity:.7;margin-right:2px}
.pc{display:inline-flex;align-items:center;gap:4px;font-size:11px;padding:2px 7px 2px 2px;border-radius:10px;border:1px dashed var(--divider-color);cursor:pointer;opacity:.75}
.pc b{display:inline-block;min-width:16px;text-align:center;border-radius:8px;background:var(--secondary-background-color);font-size:10px;padding:1px 3px}
.pc.u{border:1px solid var(--pcc);opacity:1;background:color-mix(in srgb,var(--pcc) 15%,transparent)}.pc.u b{background:var(--pcc);color:#fff}
.pc:hover{opacity:1;border-color:var(--primary-color)}
.swbox{border:1px solid color-mix(in srgb,#8bc34a 55%,transparent);border-radius:10px;padding:2px 10px 4px;margin:8px 0}.swbox.rt{border-color:color-mix(in srgb,var(--primary-color) 55%,transparent)}
.swbox .swbox{margin-left:18px}
.xnode .ports{grid-template-columns:repeat(8,8px);gap:2px;width:auto;margin-left:4px}.xnode .ports i{width:8px;height:6px}
.top-ed{border:1px dashed var(--primary-color);border-radius:12px;padding:8px 10px;margin-bottom:14px}
.top-ed .egh button{white-space:nowrap}
.nodes-ed{border:1px dashed #8bc34a;border-radius:12px;padding:8px 10px;margin-bottom:14px}
.lbl{font-size:13px;margin-bottom:4px}
.cbs{display:flex;flex-wrap:wrap;gap:4px 14px;margin-bottom:12px;max-height:160px;overflow:auto}
.dlg label.cb{flex-direction:row;align-items:center;gap:6px;margin:0;font-size:13px}
.seg{display:flex;flex-direction:column;gap:4px;margin-bottom:12px;padding:8px 10px;border-radius:10px;background:var(--secondary-background-color)}
.dlg .seg label{flex-direction:row;align-items:center;gap:8px;margin:0;font-size:14px}
.dlg .k-man{display:none}.dlg.man .k-man{display:block}.dlg.man .k-ha{display:none}
.row{display:flex;gap:10px}.grow{flex:1;min-width:0}.dlg .grow input{width:100%;box-sizing:border-box}
.da{display:flex;justify-content:flex-end;gap:8px;margin-top:6px}
.editbtn{position:absolute;top:10px;right:10px;cursor:pointer;opacity:.5;--mdc-icon-size:22px;padding:6px;border-radius:50%}
.editbtn:hover{opacity:1;background:var(--secondary-background-color)}`;
  }

  _render() {
    if (!this._h) return;
    if (this._edit) {
      this.shadowRoot.innerHTML = `<style>:host{display:block}${this._editCss()}</style>${this._renderEdit()}`;
      const first = this.shadowRoot.querySelector(".dlg input");
      if (first) first.focus();
      return;
    }
    const c = this._c, r = c.router || {};
    let on = 0, all = 0;
    const nodes0 = c.nodes || [], nodes = [], seen = new Set();
    const addN = (n, d) => { if (seen.has(n) || d > 6) return; seen.add(n); nodes.push(n); nodes0.filter(m => m.parent === "n:" + n.name).forEach(m => addN(m, d + 1)); };
    nodes0.filter(n => !/^n:/.test(n.parent || "") || !nodes0.some(m => "n:" + m.name === n.parent)).forEach(n => addN(n, 0));
    nodes0.forEach(n => addN(n, 0));
    const side = (c.chain || []).slice(1);
    const used = {};
    [...(c.groups || []), ...nodes].forEach(x => {
      if (!x.port) return;
      const si = /^n:/.test(x.parent || "") ? x.parent : x.parent === "usb" ? "u" : x.parent === "fon" ? "f" : x.parent === "router" ? "r" : /^sw:\d+$/.test(x.parent || "") ? +x.parent.slice(3) : 0;
      used[si + ":" + x.port] = { n: x.name, c: /^#[0-9a-f]{6}$/i.test(x.line || x.color || "") ? (x.line || x.color) : "#ff9800" };
    });
    const swHtml = (n, cls, i) => `<div class="node sw ${cls}" data-sw="${i}"><ha-icon icon="${this._esc(n.icon || "mdi:switch")}"></ha-icon><div><div class="nt">${this._esc(n.name || "Switch")}</div><div class="ns">${this._esc([n.sub, this._rackTxt(n)].filter(Boolean).join(" · "))}</div></div>${n.ports ? `<div class="ports">${Array.from({length: Math.min(48, n.ports)}, (_, p) => { const u = used[i + ":" + (p + 1)]; return u ? `<i class="u" style="background:${this._esc(u.c)}" title="Port ${p + 1}: ${this._esc(u.n)}">${p + 1}</i>` : `<i title="Port ${p + 1}: frei"></i>`; }).join("")}</div>` : ""}</div>`;
    const pAttr0 = x => x.parent === "usb" ? "data-rp" : /^n:/.test(x.parent || "") && nodes.some(n => n !== x && "n:" + n.name === x.parent) ? `data-np="${this._esc(x.parent.slice(2))}"` : (x.parent === "router" || x.parent === "fon") ? "data-rp" : (/^sw:\d+$/.test(x.parent || "") && side.length >= +x.parent.slice(3) ? `data-swp="${+x.parent.slice(3)}"` : "");
    const pAttr = x => { const a = pAttr0(x), lc = x.line || (x.links ? x.color : ""); return a && /^#[0-9a-f]{6}$/i.test(lc || "") ? `${a} data-lc="${lc}"` : a; };
    const gidx = name => c.groups.findIndex(g => g.name === name);
    const linked = new Set(); nodes.forEach(n => (n.links || []).forEach(l => { const i = gidx(l); if (i >= 0) linked.add(i); }));
    const groups = c.groups.map((g, gix) => {
      const devs = (g.devices || []).map(d => {
        if (typeof d === "object" && d.manual) {
          return `<div class="dev man" ${d.ip ? `data-dev="" data-ip="${this._esc(d.ip)}" title="http://${this._esc(d.ip)} öffnen"` : ""}>
            <ha-icon class="mi" icon="${this._esc(d.icon || "mdi:switch")}"></ha-icon><div class="dt"><div class="dn">${this._esc(d.name)}</div><div class="ip">${this._esc([d.sub, d.ip].filter(Boolean).join(" · ") || "ohne IP")}${d.ip ? ' <span class="lnk">↗</span>' : ""}</div></div></div>`;
        }
        const id = typeof d === "string" ? d : d.entity;
        const s = this._st(id);
        const name = (typeof d === "object" && d.name) || (s && s.attributes.friendly_name) || id;
        const ip = (s && s.attributes.ip) || "";
        const st = s ? s.state : "unavailable";
        const cls = st === "home" ? "on" : (st === "not_home" ? "off" : "na");
        all++; if (cls === "on") on++;
        return `<div class="dev ${cls}" data-dev="${this._esc(id)}" data-ip="${this._esc(ip)}" title="${this._esc(ip ? "http://" + ip + " öffnen" : "")}${this._esc((s && s.attributes.mac) ? " · MAC " + s.attributes.mac : "")}">
          <span class="dot"></span><div class="dt"><div class="dn">${this._esc(name)}</div><div class="ip">${this._esc(ip || "—")}${ip ? ' <span class="lnk">↗</span>' : ""}</div></div><ha-icon class="info" icon="mdi:information-outline" data-info="${this._esc(id)}"></ha-icon></div>`;
      }).join("");
      const gon = (g.devices || []).filter(d => { const s = this._st(typeof d === "string" ? d : d.entity); return s && s.state === "home"; }).length;
      return `<div class="grp ${linked.has(gix) || pAttr(g) ? "linked" : ""}" ${pAttr(g)} data-gix="${gix}" style="--gc:${g.color || "var(--primary-color)"}">
        <div class="gh"><ha-icon icon="${g.icon || "mdi:lan"}"></ha-icon><span>${this._esc(g.name)}</span><span class="cnt">${gon}/${(g.devices || []).filter(d => !(d && d.manual)).length}</span></div>
        ${this._portTxt(g, c) ? `<div class="pt"><ha-icon icon="mdi:ethernet"></ha-icon>${this._esc(this._portTxt(g, c))}</div>` : ""}
        ${g.subnet ? `<div class="sub">${this._esc(g.subnet)}</div>` : ""}
        ${g.via ? `<div class="via"><ha-icon icon="${g.via.icon || "mdi:switch"}"></ha-icon><div><div class="vn">${this._esc(g.via.name || "Switch")}</div><div class="vs">${this._esc(g.via.sub || "")}</div></div></div><div class="vline"></div>` : ""}
        <div class="devs">${devs}</div></div>`;
    }).join("");
    const colOf = x => /^#[0-9a-f]{6}$/i.test(x.color || "") ? x.color : "#8bc34a";
    const kidsOf = n => nodes0.filter(m => m !== n && m.parent === "n:" + n.name).sort((a, b) => (a.port || 99) - (b.port || 99));
    const strip = n => `<div class="ports" data-nname="${this._esc(n.name)}">${Array.from({length: Math.min(48, n.ports || 8)}, (_, p) => { const u = used["n:" + n.name + ":" + (p + 1)]; return u ? `<i class="u" style="background:${this._esc(u.c)}" title="Port ${p + 1}: ${this._esc(u.n)}">${p + 1}</i>` : `<i title="Port ${p + 1}: frei"></i>`; }).join("")}</div>`;
    let bon = 0, ball = 0;
    const devRow = m => {
      const s = m.entity && this._st(m.entity), cls = s ? (s.state === "home" ? "on" : s.state === "not_home" ? "off" : "na") : "";
      if (s) { all++; ball++; if (cls === "on") { on++; bon++; } }
      return `<div class="dev man ${cls}" style="border-left-color:${this._esc(colOf(m))}" ${m.ip ? `data-dev="" data-ip="${this._esc(m.ip)}" title="http://${this._esc(m.ip)} öffnen"` : ""}>
        ${s ? '<span class="dot"></span>' : ""}<ha-icon class="mi" icon="${this._esc(m.icon || "mdi:devices")}" style="color:${this._esc(colOf(m))}"></ha-icon><div class="dt"><div class="dn">${this._esc(m.name)}</div><div class="ip">${this._esc([m.port ? "Port " + m.port : "", this._rackTxt(m), m.sub, m.ip].filter(Boolean).join(" · ") || "—")}${m.ip ? ' <span class="lnk">↗</span>' : ""}</div></div></div>`;
    };
    const swInner = (n, d) => kidsOf(n).map(m => this._isSw(m) && d === 0
      ? `<div class="dev man" data-kid="${this._esc(m.name)}" style="border-left-color:${this._esc(colOf(m))}"><ha-icon class="mi" icon="${this._esc(m.icon || "mdi:switch")}" style="color:${this._esc(colOf(m))}"></ha-icon><div class="dt"><div class="dn">${this._esc(m.name)}</div><div class="ip">${this._esc([m.port ? "Port " + m.port : "", this._rackTxt(m), "eigener Kasten darunter ↓"].filter(Boolean).join(" · "))}</div></div></div>`
      : this._isSw(m) && d < 5
      ? `<div class="via" style="border-color:${this._esc(colOf(m))};flex-wrap:wrap"><ha-icon icon="${this._esc(m.icon || "mdi:switch")}" style="color:${this._esc(colOf(m))}"></ha-icon><div><div class="vn">${this._esc(m.name)}</div><div class="vs">${this._esc([m.port ? "Port " + m.port : "", this._rackTxt(m), (m.ports || 8) + " Port", m.sub].filter(Boolean).join(" · "))}</div></div>${strip(m)}</div><div class="vline" style="background:${this._esc(colOf(m))}"></div><div class="devs sub">${swInner(m, d + 1) || '<div class="empty">noch nichts angeschlossen</div>'}</div>`
      : devRow(m)).join("");
    const shSt = n => (n.shift ? `position:relative;left:${(+n.shift || 0) * 60}px;--sx:${(+n.shift || 0) * 60};` : "") + (n.shiftY ? `margin-top:${(+n.shiftY || 0) * 30}px;--sy:${(+n.shiftY || 0) * 30};` : "");
    const swBox = (n, noSh) => { bon = 0; ball = 0; const inner = swInner(n, 0);
      return `<div class="grp swg ${pAttr(n) ? "linked" : ""}" ${pAttr(n)} data-node data-color="${this._esc(colOf(n))}" data-links="${this._esc(JSON.stringify((n.links || []).map(gidx).filter(i => i >= 0)))}" style="${noSh ? "" : shSt(n)}--gc:${this._esc(colOf(n))}">
        <div class="gh"><ha-icon icon="${this._esc(n.icon || "mdi:switch")}"></ha-icon><span>${this._esc(n.name)}</span><span class="cnt">${ball ? bon + "/" + ball : (n.ports || 8) + " Port"}</span></div>
        ${this._portTxt(n, c) ? `<div class="pt"><ha-icon icon="mdi:ethernet"></ha-icon>${this._esc(this._portTxt(n, c))}</div>` : ""}${strip(n)}
        <div class="devs">${inner || '<div class="empty">Noch nichts angeschlossen. Im Bearbeiten-Modus auf einen Port tippen.</div>'}</div></div>`; };
    const topN = nodes.filter(n => !(/^n:/.test(n.parent || "") && nodes0.some(m => m !== n && "n:" + m.name === n.parent)));
    const swTree = (n, d) => { const ks = kidsOf(n).filter(m => this._isSw(m)); const tree = ks.length && d < 5; const box = swBox(n, tree);
      return tree ? `<div class="tcol ${pAttr(n) ? "linked" : ""}" style="${shSt(n)}">${box}<div class="tkids">${ks.map(k => swTree(k, d + 1)).join("")}</div></div>` : box; };
    const xnodeHtml = n => `<div class="xnode ${pAttr(n) ? "linked" : ""}" ${pAttr(n)} data-node data-color="${this._esc(n.color || "#8bc34a")}" data-links="${this._esc(JSON.stringify((n.links || []).map(gidx).filter(i => i >= 0)))}" style="${shSt(n)}--nc:${this._esc(n.color || "#8bc34a")}" ${n.ip ? `data-dev="" data-ip="${this._esc(n.ip)}" title="http://${this._esc(n.ip)} öffnen"` : ""}>
    <ha-icon icon="${this._esc(n.icon || "mdi:switch")}"></ha-icon><div><div class="vn">${this._esc(n.name)}</div><div class="vs">${this._esc([n.sub, n.ip].filter(Boolean).join(" · "))}</div>${this._portTxt(n, c) ? `<div class="pt"><ha-icon icon="mdi:ethernet"></ha-icon>${this._esc(this._portTxt(n, c))}</div>` : ""}</div>${this._isSw(n) ? `<div class="ports" data-nname="${this._esc(n.name)}">${Array.from({length: Math.min(48, n.ports || 8)}, (_, p) => { const u = used["n:" + n.name + ":" + (p + 1)]; return u ? `<i class="u" style="background:${this._esc(u.c)}" title="Port ${p + 1}: ${this._esc(u.n)}">${p + 1}</i>` : `<i title="Port ${p + 1}: frei"></i>`; }).join("")}</div>` : ""}</div>`;
    const inTree = n => this._isSw(n) || ["router", "fon", "usb"].includes(n.parent);
    const topSw = topN.filter(inTree);
    const nodeHtml = (topSw.length ? `<div class="trees ${topSw.every(n => pAttr(n)) ? "linked" : ""}">${topSw.map(n => this._isSw(n) ? swTree(n, 0) : xnodeHtml(n)).join("")}</div>` : "") + topN.filter(n => !inTree(n)).map(xnodeHtml).join("");
    const wanOk = r.wan && this._st(r.wan) && ["on", "Connected"].includes(this._st(r.wan).state);
    const admin = this._h.user && this._h.user.is_admin;
    this.shadowRoot.innerHTML = `
<style>
:host{display:block}
ha-card{padding:16px;overflow:hidden;position:relative}
.links{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;overflow:visible}
.links path{fill:none;stroke-width:3;opacity:.75;stroke-linejoin:round}
.xnode{position:relative;align-self:start;display:flex;align-items:center;gap:8px;padding:8px 12px;margin-top:22px;border-radius:12px;border:2px solid var(--nc);background:var(--secondary-background-color)}
.xnode[data-ip]{cursor:pointer}
.xnode ha-icon{color:var(--nc);--mdc-icon-size:22px}
.xnode::before{content:"";position:absolute;top:-26px;left:50%;width:3px;height:22px;background:var(--lc);opacity:.6}
.grp.linked::before,.xnode.linked::before{display:none}
.top{display:flex;flex-direction:column;align-items:center}
.node{display:flex;align-items:center;gap:12px;padding:10px 16px;border-radius:16px;background:var(--secondary-background-color);border:2px solid var(--divider-color);min-width:240px;cursor:pointer}
.node ha-icon{--mdc-icon-size:34px}
.node.inet ha-icon{color:${wanOk ? "var(--success-color,#4caf50)" : "var(--error-color,#f44336)"}}
.node.router{border-color:var(--primary-color);flex-wrap:wrap;justify-content:center}
.rports{display:flex;gap:4px;width:100%;justify-content:center}
.rports i{display:block;width:24px;height:13px;border-radius:3px;background:var(--primary-color);opacity:.3;font-style:normal;font-size:9px;line-height:13px;text-align:center;color:#fff;font-weight:600}
.rports i.u{opacity:1;box-shadow:0 0 0 1px rgba(0,0,0,.25)}
.rports i.fon{width:28px;height:13px;border-radius:7px;background:#795548}
.rports i.usb{width:34px;height:13px;border-radius:3px;background:#607d8b;font-size:8px}
.rports .fsep{width:1px;height:13px;background:var(--divider-color);margin:0 4px}
.node.router ha-icon{color:var(--primary-color)}
.node.sw{border-color:#8bc34a;flex-wrap:wrap;justify-content:center;cursor:default}
.srow{display:flex;justify-content:center;align-items:flex-start;gap:28px 14px;margin-top:12px;flex-wrap:wrap;max-width:100%;padding-left:24px;box-sizing:border-box}
.srow .node.side{position:relative;min-width:0;padding:8px 12px;gap:8px}
.srow .node.side::before{content:"";position:absolute;top:-14px;left:50%;width:3px;height:12px;background:var(--lc);opacity:.6}
.srow .node.side .ports{grid-template-columns:repeat(8,8px);gap:2px}.srow .node.side .ports i{width:8px;height:6px}
.srow .node.side ha-icon{--mdc-icon-size:26px}
.sgap{height:22px}
.node.sw ha-icon{color:#8bc34a}
.ports{display:grid;grid-template-columns:repeat(12,10px);gap:3px;width:100%;justify-content:center}
.ports i{display:block;width:10px;height:8px;border-radius:2px;background:#8bc34a;opacity:.35;font-style:normal;font-size:0;line-height:8px;text-align:center;color:#fff}
.ports i.u{opacity:1;box-shadow:0 0 0 1px rgba(0,0,0,.25)}
.pt{display:flex;align-items:center;gap:4px;font-size:11px;opacity:.85;margin:2px 0 4px;white-space:nowrap}.pt ha-icon{--mdc-icon-size:14px}
.nt{font-weight:600}.ns{font-size:12px;opacity:.75}
.vl{width:3px;height:22px;background:linear-gradient(var(--lc),var(--lc));opacity:.6}
.stats{display:flex;gap:8px;flex-wrap:wrap;justify-content:center;margin:8px 0 0}
.pill{font-size:12px;padding:3px 10px;border-radius:12px;background:var(--secondary-background-color)}
.bus{position:relative;margin:0 4%;height:3px;background:var(--lc);opacity:.6;border-radius:2px}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,280px));justify-content:center;gap:14px;margin-top:0}
.grp{position:relative;border-radius:14px;border:1px solid var(--divider-color);border-top:4px solid var(--gc);padding:10px;margin-top:22px;background:var(--card-background-color)}
.grp::before{content:"";position:absolute;top:-26px;left:50%;width:3px;height:22px;background:var(--lc);opacity:.6}
.gh{display:flex;align-items:center;gap:8px;font-weight:600}
.gh ha-icon{color:var(--gc);--mdc-icon-size:22px}
.cnt{margin-left:auto;font-size:12px;font-weight:500;padding:1px 8px;border-radius:10px;background:var(--secondary-background-color)}
.sub{font-size:11px;opacity:.7;margin:2px 0 0 30px}
.via{display:flex;align-items:center;gap:8px;margin-top:8px;padding:6px 10px;border-radius:10px;border:2px solid #8bc34a;background:var(--secondary-background-color)}
.via ha-icon{color:#8bc34a;--mdc-icon-size:22px}
.vn{font-size:13px;font-weight:600}.vs{font-size:11px;opacity:.75}
.vline{width:3px;height:10px;margin:0 auto;background:#8bc34a;opacity:.7}
.swg .ports{grid-template-columns:repeat(12,9px);gap:2px;margin:6px 0 2px}.swg .ports i{width:9px;height:7px}
.via .ports{grid-template-columns:repeat(8,7px);gap:2px;width:auto;margin-left:auto}.via .ports i{width:7px;height:5px}
.devs.sub{margin:0 0 4px 10px;padding-left:8px;border-left:2px dashed var(--divider-color)}
.swg .dev .dot{flex:none}
.shb{display:inline-flex;align-items:center;gap:0}.shb small{min-width:18px;text-align:center;opacity:.7;font-size:11px}
.trees{grid-column:1/-1;display:flex;flex-wrap:wrap;gap:14px;justify-content:center;align-items:flex-start;margin-top:22px}
.trees .grp{width:280px;max-width:100%;box-sizing:border-box}
.trees>.grp,.tcol>.grp,.trees>.xnode{margin-top:0}.trees>.xnode{min-width:200px}
.tcol{display:flex;flex-direction:column;align-items:center}
.tkids{display:flex;gap:14px;justify-content:center;align-items:flex-start}
.tkids>.grp,.tkids>.tcol{margin-top:22px}
:host{container-type:inline-size}
@container (max-width: 900px){
  ha-card{padding:10px}
  [style*="--sx"]{left:0!important}
  [style*="--sy"]{margin-top:0!important;--sy:0!important}
  .node{min-width:0;max-width:100%;box-sizing:border-box}
  .xnode{min-width:0}
  .trees{flex-direction:column;flex-wrap:nowrap;align-items:stretch}
  .tcol{align-items:stretch}
  .tkids{flex-direction:column;align-items:stretch;padding-left:22px}
  .tkids>.grp,.tkids>.tcol{margin-top:18px}
}
@container (max-width: 620px){
  .grid{grid-template-columns:minmax(0,1fr)}
  .grp{width:auto}
}
.empty{font-size:12px;opacity:.6;padding:4px 2px}
.devs{display:flex;flex-direction:column;gap:6px;margin-top:8px}
.dev{display:flex;align-items:center;gap:8px;padding:6px 8px;border-radius:10px;background:var(--secondary-background-color);cursor:pointer;border-left:3px solid transparent}
.dev:hover{filter:brightness(1.15)}
.dot{width:10px;height:10px;border-radius:50%;flex:none}
.on .dot{background:#4caf50;box-shadow:0 0 6px #4caf50}.on{border-left-color:#4caf50}
.dev.man{border-left-color:#8bc34a;cursor:default}.dev.man[data-ip]{cursor:pointer}
.mi{color:#8bc34a;--mdc-icon-size:18px;flex:none}
.off .dot{background:#9e9e9e}.off{opacity:.6}
.na .dot{background:#f44336}.na{opacity:.6}
.dt{flex:1;min-width:0}
.info{--mdc-icon-size:18px;opacity:.55;flex:none;padding:2px}
.info:hover{opacity:1}
.lnk{opacity:.6}
.dn{font-size:13px;line-height:1.2}.ip{font-size:11px;opacity:.75;font-family:monospace}
.sum{text-align:center;font-size:12px;opacity:.8;margin-top:6px}
.editbtn{position:absolute;top:10px;right:10px;cursor:pointer;opacity:.5;--mdc-icon-size:22px;padding:6px;border-radius:50%}
.editbtn:hover{opacity:1;background:var(--secondary-background-color)}
</style>
<ha-card style="--lc:${/^#[0-9a-f]{6}$/i.test(c.line_color || "") ? c.line_color : "var(--primary-color)"}">
  ${admin ? '<ha-icon class="editbtn" icon="mdi:pencil" title="Geräte und Gruppen bearbeiten" data-a="edit"></ha-icon>' : ""}
  <div class="top">
    <div class="node inet" data-id="${this._esc(r.wan || "")}"><ha-icon icon="mdi:web"></ha-icon><div><div class="nt">Internet</div><div class="ns">${this._esc(r.ext_ip ? this._val(r.ext_ip, "") : "")}</div></div></div>
    <div class="vl"></div>
    <div class="node router" data-id="${this._esc(r.entity || r.wan || "")}"><ha-icon icon="mdi:router-wireless"></ha-icon><div><div class="nt">${this._esc(r.name || "Router")}</div><div class="ns">${this._esc(r.ip || "")}</div></div>${(r.ports ?? 4) > 0 ? `<div class="rports">${Array.from({length: Math.min(12, r.ports ?? 4)}, (_, p) => { const u = used["r:" + (p + 1)]; return `<i class="${u ? "u" : ""}" ${u ? `style="background:${this._esc(u.c)}"` : ""} title="LAN ${p + 1}: ${u ? this._esc(u.n) : "frei"}">${p + 1}</i>`; }).join("")}${(r.fon ?? 2) > 0 ? `<b class="fsep"></b>${Array.from({length: Math.min(4, r.fon ?? 2)}, (_, p) => { const u = used["f:" + (p + 1)]; return `<i class="fon ${u ? "u" : ""}" ${u ? `style="background:${this._esc(u.c)}"` : ""} title="FON ${p + 1} (Telefon, RJ11/TAE): ${u ? this._esc(u.n) : "frei"}">☎${p + 1}</i>`; }).join("")}` : ""}${(r.usb ?? 2) > 0 ? `<b class="fsep"></b>${Array.from({length: Math.min(4, r.usb ?? 2)}, (_, p) => { const u = used["u:" + (p + 1)]; return `<i class="usb ${u ? "u" : ""}" ${u ? `style="background:${this._esc(u.c)}"` : ""} title="USB ${p + 1}: ${u ? this._esc(u.n) : "frei"}">USB${p + 1}</i>`; }).join("")}` : ""}</div>` : ""}</div>
    <div class="stats">
      ${r.down ? `<span class="pill">⬇ ${this._esc(this._val(r.down))}</span>` : ""}
      ${r.up ? `<span class="pill">⬆ ${this._esc(this._val(r.up))}</span>` : ""}
      ${c.network ? `<span class="pill">🌐 ${this._esc(c.network)}.x</span>` : ""}
      <span class="pill">🟢 ${on} / ${all} online</span>
    </div>
    ${side.length ? `<div class="vl"></div><div class="srow">${(c.chain || []).map((n, i) => swHtml(n, "side", i)).join("")}</div><div class="sgap"></div>`
      : `${(c.chain || []).map(n => `<div class="vl"></div>${swHtml(n, "", 0)}`).join("")}<div class="vl"></div>`}
  </div>
  <div class="bus"></div>
  <div class="grid">${nodeHtml}${groups}</div>
  <svg class="links"></svg>
</ha-card>`;
    this.shadowRoot.querySelectorAll("[data-id]").forEach(el => {
      const id = el.getAttribute("data-id");
      if (id) el.addEventListener("click", () => this._more(id));
    });
    this.shadowRoot.querySelectorAll("[data-info]").forEach(el => {
      el.addEventListener("click", ev => { ev.stopPropagation(); this._more(el.getAttribute("data-info")); });
    });
    this.shadowRoot.querySelectorAll("[data-dev]").forEach(el => {
      el.addEventListener("click", () => {
        const ip = el.getAttribute("data-ip");
        if (ip) window.open("http://" + ip, "_blank", "noopener");
        else this._more(el.getAttribute("data-dev"));
      });
    });
    (window.requestAnimationFrame || setTimeout)(() => this._drawLinks());
  }
}
customElements.define("net-topology-card", NetTopologyCard);
window.customCards = window.customCards || [];
console.info("%c NETZWERK-TOPOLOGIE %c " + NTC_VERSION + " ", "color:#fff;background:#03a9f4;font-weight:700", "color:#03a9f4;background:#fff");
window.customCards.push({ type: "net-topology-card", name: "Netzwerk-Topologie", description: "Router, Mesh und Geräte mit IP und Status" });
