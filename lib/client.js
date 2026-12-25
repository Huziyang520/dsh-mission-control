window.__ModuleLoader__.load({
  id: "dsh-mission-control",
  factory(require) {
    const module = { exports: {} };
    const exports = module.exports;
    (function (module, exports, require) {
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/client/index.js
var index_exports = {};
__export(index_exports, {
  apply: () => apply,
  inject: () => inject
});
module.exports = __toCommonJS(index_exports);
var import_react9 = require("react");

// src/client/permission-control.jsx
var import_react2 = require("react");
var import_react_dom = require("react-dom");

// src/client/api.js
var BASE = "/api/dsh-mission-control/";
function transportFailure(error) {
  if (error?.name === "AbortError") return { ok: false, code: "cancelled", message: "cancelled" };
  return { ok: false, code: "transport", message: String(error?.message ?? error) };
}
async function read(response) {
  let payload = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }
  if (payload && payload.ok === true) return { ok: true, value: payload.value ?? {} };
  if (payload && payload.ok === false) {
    return { ok: false, code: String(payload.code ?? "error"), message: String(payload.message ?? `HTTP ${response.status}`) };
  }
  return { ok: false, code: "http", message: `HTTP ${response.status}` };
}
async function request(method, path, body) {
  try {
    const init = { method, credentials: "same-origin", headers: {} };
    if (body !== void 0) {
      init.headers["content-type"] = "application/json";
      init.body = JSON.stringify(body);
    }
    return await read(await fetch(`${BASE}${path}`, init));
  } catch (error) {
    return transportFailure(error);
  }
}
var api = {
  getPrefs: () => request("GET", "prefs"),
  savePrefs: (patch) => request("POST", "prefs", patch),
  state: (sessionId) => request("GET", `state?sessionId=${encodeURIComponent(sessionId)}`),
  mode: (sessionId, payload) => request("POST", "mode", { sessionId, ...payload }),
  setTask: (sessionId, config) => request("POST", "task", { sessionId, config }),
  stopTask: (sessionId) => request("POST", "task/stop", { sessionId }),
  cancelTask: (sessionId) => request("POST", "task/cancel", { sessionId }),
  toggleTask: (sessionId, enabled) => request("POST", "task/toggle", { sessionId, enabled }),
  readInbox: (sessionId) => request("POST", "inbox/read", { sessionId }),
  clearInbox: (sessionId) => request("POST", "inbox/clear", { sessionId }),
  requestPlan: (sessionId, path, turn) => request("POST", "plan/request", { sessionId, path, turn }),
  executePlan: (sessionId, turn) => request("POST", "plan/execute", { sessionId, turn }),
  dismissPlan: (sessionId, turn) => request("POST", "plan/dismiss", { sessionId, turn })
};

// src/client/store.js
var import_react = require("react");
var snapshots = /* @__PURE__ */ new Map();
var listeners = /* @__PURE__ */ new Map();
var inflight = /* @__PURE__ */ new Map();
var pollTimers = /* @__PURE__ */ new Map();
function emit(sessionId) {
  const set = listeners.get(sessionId);
  if (!set) return;
  const value = snapshots.get(sessionId) ?? null;
  for (const listener of set) listener(value);
}
function setSnapshot(sessionId, value) {
  snapshots.set(sessionId, value);
  emit(sessionId);
}
function getSnapshot(sessionId) {
  return snapshots.get(sessionId) ?? null;
}
function applySnapshot(sessionId, value) {
  if (value && typeof value === "object") setSnapshot(sessionId, value);
}
async function refreshState(sessionId) {
  if (!sessionId) return null;
  if (inflight.has(sessionId)) return inflight.get(sessionId);
  const request2 = (async () => {
    const result = await api.state(sessionId);
    if (result.ok) setSnapshot(sessionId, result.value);
    return result;
  })().finally(() => {
    inflight.delete(sessionId);
  });
  inflight.set(sessionId, request2);
  return request2;
}
function subscribeState(sessionId, callback) {
  let set = listeners.get(sessionId);
  if (!set) {
    set = /* @__PURE__ */ new Set();
    listeners.set(sessionId, set);
  }
  set.add(callback);
  callback(getSnapshot(sessionId));
  void refreshState(sessionId);
  if (!pollTimers.has(sessionId)) {
    pollTimers.set(sessionId, setInterval(() => {
      void refreshState(sessionId);
    }, 1500));
  }
  return () => {
    const current = listeners.get(sessionId);
    if (!current) return;
    current.delete(callback);
    if (current.size === 0) {
      listeners.delete(sessionId);
      const timer = pollTimers.get(sessionId);
      if (timer !== void 0) clearInterval(timer);
      pollTimers.delete(sessionId);
    }
  };
}
function useMissionState(sessionId) {
  const [value, setValue] = (0, import_react.useState)(() => getSnapshot(sessionId));
  (0, import_react.useEffect)(() => subscribeState(sessionId, setValue), [sessionId]);
  return value;
}
var focusedSession = null;
var focusListeners = /* @__PURE__ */ new Set();
var NEW_CONVERSATION_SESSION = "__new_conversation__";
function setFocusedSession(sessionId) {
  if (focusedSession === sessionId) return;
  focusedSession = sessionId;
  for (const listener of focusListeners) listener(focusedSession);
}
function clearFocusedSession(sessionId) {
  if (focusedSession !== sessionId) return;
  focusedSession = null;
  for (const listener of focusListeners) listener(null);
}
function subscribeFocusedSession(callback) {
  focusListeners.add(callback);
  callback(focusedSession);
  return () => focusListeners.delete(callback);
}
function useFocusedSession() {
  const [value, setValue] = (0, import_react.useState)(focusedSession);
  (0, import_react.useEffect)(() => subscribeFocusedSession(setValue), []);
  return value;
}
function disposePolling() {
  for (const timer of pollTimers.values()) clearInterval(timer);
  pollTimers.clear();
  listeners.clear();
  snapshots.clear();
  inflight.clear();
}

// src/client/icons.jsx
var import_jsx_runtime = require("react/jsx-runtime");
function Svg({ size = 16, viewBox = "0 0 24 24", children, className, ...rest }) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
    "svg",
    {
      width: size,
      height: size,
      viewBox,
      fill: "none",
      stroke: "currentColor",
      strokeWidth: "1.8",
      strokeLinecap: "round",
      strokeLinejoin: "round",
      "aria-hidden": "true",
      className,
      ...rest,
      children
    }
  );
}
function MissionIcon(props) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Svg, { ...props, children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", { cx: "12", cy: "12", r: "8.2" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", { cx: "12", cy: "12", r: "4.5", opacity: ".6" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M12 12 18.2 5.8" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", { cx: "12", cy: "12", r: "1.4", fill: "currentColor", stroke: "none" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "m5.8 17.2 2.3 1.4", opacity: ".55" })
  ] });
}
function AnswerIcon(props) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Svg, { ...props, children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M5 5.5h14a1.5 1.5 0 0 1 1.5 1.5v7.5A1.5 1.5 0 0 1 19 16h-7.4L7 20v-4H5a1.5 1.5 0 0 1-1.5-1.5V7A1.5 1.5 0 0 1 5 5.5Z" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M8 10h8M8 13h5" })
  ] });
}
function PlanIcon(props) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Svg, { ...props, children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M7 3.5h10a1.5 1.5 0 0 1 1.5 1.5v14.5a1 1 0 0 1-1 1L12 18l-5.5 2.5a1 1 0 0 1-1-1V5A1.5 1.5 0 0 1 7 3.5Z" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M8.8 8.2h6.4M8.8 11.4h4.6" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "m15.8 14.2 1.4 1.4 2.4-2.5", opacity: ".7" })
  ] });
}
function EyeIcon(props) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Svg, { ...props, children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M2.5 12s3.4-6 9.5-6 9.5 6 9.5 6-3.4 6-9.5 6-9.5-6-9.5-6Z" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", { cx: "12", cy: "12", r: "2.7" })
  ] });
}
function EditIcon(props) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Svg, { ...props, children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M4 20h4l10.5-10.5a2.1 2.1 0 0 0-3-3L5 17v3Z" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "m14.5 6.5 3 3" })
  ] });
}
function ShieldIcon(props) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Svg, { ...props, children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M12 3 4.8 5.8v5.7c0 4.4 3 7.5 7.2 9.3 4.2-1.8 7.2-4.9 7.2-9.3V5.8L12 3Z" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "m9 12 2.1 2.1L15.2 10" })
  ] });
}
function SparkIcon(props) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Svg, { ...props, children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "m12 3 1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3Z" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "m19 15 .8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8L19 15Z" })
  ] });
}
function ChevronIcon(props) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Svg, { ...props, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "m7 9.5 5 5 5-5" }) });
}
function CheckIcon(props) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Svg, { ...props, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "m5 12.5 4.2 4.2L19 6.8" }) });
}
function CloseIcon(props) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Svg, { ...props, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "m6 6 12 12M18 6 6 18" }) });
}
function BellIcon(props) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Svg, { ...props, children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M6 16V10a6 6 0 0 1 12 0v6l1.5 2h-15L6 16Z" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M10 20.5h4" })
  ] });
}
function ClockIcon(props) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Svg, { ...props, children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", { cx: "12", cy: "12", r: "8.5" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M12 7.5V12l3 1.8" })
  ] });
}
function PlusIcon(props) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Svg, { ...props, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M12 5v14M5 12h14" }) });
}
function TrashIcon(props) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Svg, { ...props, children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M4.5 7h15M9.5 7V4.5h5V7M7 7l.8 12h8.4L17 7" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M10 10.5v5M14 10.5v5" })
  ] });
}

// src/client/permission-control.jsx
var import_jsx_runtime2 = require("react/jsx-runtime");
var FULL = "danger-full-access";
var AUTO = "auto";
var CUSTOM = ["answer-only", "plan-only"];
function labelFor(value, name, t) {
  if (value === "answer-only") return t("permission.answerOnly.name");
  if (value === "plan-only") return t("permission.planOnly.name");
  if (value === "read-only") return t("permission.readOnly.name");
  if (value === "workspace-write") return t("permission.workspaceWrite.name");
  if (value === FULL) return t("permission.fullAccess.name");
  if (value === AUTO) return t("permission.auto.name");
  return name || value || "";
}
function descriptionFor(value, option, t) {
  if (value === "answer-only") return t("permission.answerOnly.desc");
  if (value === "plan-only") return t("permission.planOnly.desc");
  if (typeof option?.description === "string" && option.description !== "") return option.description;
  if (value === "read-only") return t("permission.readOnly.desc");
  if (value === "workspace-write") return t("permission.workspaceWrite.desc");
  if (value === FULL) return t("permission.fullAccess.desc");
  if (value === AUTO) return t("permission.auto.desc");
  return "";
}
function ItemIcon({ value }) {
  if (value === "answer-only") return /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(AnswerIcon, { size: 17 });
  if (value === "plan-only") return /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(PlanIcon, { size: 17 });
  if (value === "read-only") return /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(EyeIcon, { size: 17 });
  if (value === "workspace-write") return /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(EditIcon, { size: 17 });
  if (value === FULL) return /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(ShieldIcon, { size: 17 });
  if (value === AUTO) return /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(SparkIcon, { size: 17 });
  return /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(ShieldIcon, { size: 17 });
}
function PermissionControl({ ctx, sessionId, locked, useProjection, t }) {
  const selection = useProjection("permissions");
  const mission = useMissionState(sessionId);
  const mode = mission?.mode;
  const customMode = mode === "answer-only" || mode === "plan-only" ? mode : null;
  const [catalog, setCatalog] = (0, import_react2.useState)(null);
  const [error, setError] = (0, import_react2.useState)(null);
  const [open, setOpen] = (0, import_react2.useState)(false);
  const [pos, setPos] = (0, import_react2.useState)(null);
  const [busy, setBusy] = (0, import_react2.useState)(null);
  const [confirmation, setConfirmation] = (0, import_react2.useState)(null);
  const [acknowledged, setAcknowledged] = (0, import_react2.useState)(false);
  const buttonRef = (0, import_react2.useRef)(null);
  const menuRef = (0, import_react2.useRef)(null);
  const loadCatalog = (0, import_react2.useCallback)(() => {
    let cancelled = false;
    try {
      Promise.resolve(ctx.remote.permissionPresets.catalog()).then((result) => {
        if (cancelled) return;
        if (result?.ok) setCatalog(result.value);
        else setError(result?.error?.message ?? "permission catalog unavailable");
      }).catch((reason) => {
        if (!cancelled) setError(String(reason?.message ?? reason));
      });
    } catch (reason) {
      setError(String(reason?.message ?? reason));
    }
    return () => {
      cancelled = true;
    };
  }, [ctx]);
  (0, import_react2.useEffect)(() => {
    const cancel = loadCatalog();
    let off;
    try {
      if (typeof ctx.remote?.$on === "function") off = ctx.remote.$on("permission-presets/catalog-changed", loadCatalog);
    } catch {
    }
    return () => {
      cancel();
      if (typeof off === "function") off();
    };
  }, [ctx, loadCatalog]);
  (0, import_react2.useEffect)(() => {
    if (!open) return void 0;
    const onPointer = (event) => {
      const target = event.target;
      if (buttonRef.current?.contains(target) || menuRef.current?.contains(target)) return;
      setOpen(false);
    };
    const onKey = (event) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointer, true);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer, true);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);
  (0, import_react2.useLayoutEffect)(() => {
    if (!open) return void 0;
    const place = () => {
      const rect = buttonRef.current?.getBoundingClientRect();
      if (!rect) return;
      const width = Math.min(340, window.innerWidth - 16);
      const left = Math.min(Math.max(8, rect.left), Math.max(8, window.innerWidth - width - 8));
      setPos({ left, bottom: Math.max(8, window.innerHeight - rect.top + 6), width });
    };
    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [open]);
  const options = catalog?.options ?? [];
  const currentValue = customMode ?? selection?.currentValue ?? "custom";
  const currentOption = options.find((option) => option.value === currentValue);
  const currentName = labelFor(currentValue, currentOption?.name ?? currentValue, t);
  if (selection === void 0 && customMode === null) return null;
  const pickCustom = async (value) => {
    if (busy) return;
    setBusy(value);
    setError(null);
    const result = await api.mode(sessionId, { mode: value });
    setBusy(null);
    if (result.ok) {
      applySnapshot(sessionId, result.value);
      void refreshState(sessionId);
      setOpen(false);
    } else {
      setError(t("permission.error", { message: result.message }));
    }
  };
  const pickBuiltin = async (value, confirmed = false) => {
    if (busy) return;
    setBusy(value);
    setError(null);
    const result = await api.mode(sessionId, confirmed ? { preset: value, confirmed: true } : { preset: value });
    setBusy(null);
    if (result.ok) {
      applySnapshot(sessionId, result.value);
      void refreshState(sessionId);
      setOpen(false);
    } else {
      setError(t("permission.error", { message: result.message }));
    }
  };
  const choose = (value) => {
    if (busy) return;
    if (CUSTOM.includes(value)) {
      void pickCustom(value);
      return;
    }
    if (!customMode && value === selection?.currentValue) {
      setOpen(false);
      return;
    }
    if (value === FULL || value === AUTO) {
      setOpen(false);
      setAcknowledged(false);
      setConfirmation(value);
      return;
    }
    void pickBuiltin(value);
  };
  const confirmCopy = confirmation === AUTO ? { title: t("permission.auto.confirmTitle"), description: t("permission.auto.confirmDescription") } : { title: t("permission.fullAccess.confirmTitle"), description: t("permission.fullAccess.confirmDescription") };
  const items = [];
  for (const option of options) {
    if (!CUSTOM.includes(option.value) && option.value !== "custom") items.push({ value: option.value, option });
  }
  for (const value of ["answer-only", "plan-only"]) {
    items.push({ value, custom: true });
  }
  const menu = open && pos && typeof document !== "undefined" ? (0, import_react_dom.createPortal)(
    /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)(
      "div",
      {
        ref: menuRef,
        className: "mc-root mc-perm-menu",
        role: "menu",
        "aria-label": t("permission.label"),
        style: { left: pos.left, bottom: pos.bottom, width: pos.width },
        children: [
          items.map((entry, index) => {
            const value = entry.value;
            const option = entry.option;
            const label = labelFor(value, option?.name ?? value, t);
            const desc = descriptionFor(value, option, t);
            const checked = currentValue === value;
            const badge = value === AUTO ? t("permission.autoBadge") : void 0;
            return /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { children: [
              /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)(
                "button",
                {
                  type: "button",
                  role: "menuitemradio",
                  "aria-checked": checked,
                  "data-custom": entry.custom ? "true" : void 0,
                  className: "mc-perm-item",
                  disabled: Boolean(busy) || locked,
                  onClick: () => choose(value),
                  children: [
                    /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { className: "mc-perm-item-icon", children: /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(ItemIcon, { value }) }),
                    /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("span", { className: "mc-perm-item-body", children: [
                      /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("span", { className: "mc-perm-item-title", children: [
                        label,
                        badge !== void 0 && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { className: "mc-perm-badge", children: badge })
                      ] }),
                      desc !== "" && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { className: "mc-perm-item-desc", children: desc })
                    ] }),
                    checked && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { className: "mc-perm-check", children: /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(CheckIcon, { size: 15 }) })
                  ]
                }
              ),
              entry.custom && index === options.filter((option2) => !CUSTOM.includes(option2.value) && option2.value !== "custom").length && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { className: "mc-perm-divider" })
            ] }, value);
          }),
          error !== null && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { className: "mc-perm-error", role: "status", children: error })
        ]
      }
    ),
    document.body
  ) : null;
  const modal = confirmation !== null && typeof document !== "undefined" ? (0, import_react_dom.createPortal)(
    /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { className: "mc-root mc-modal-backdrop", role: "presentation", onMouseDown: (event) => {
      if (event.target === event.currentTarget) setConfirmation(null);
    }, children: /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: "mc-modal", role: "dialog", "aria-modal": "true", "aria-labelledby": "mc-perm-confirm-title", children: [
      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("h3", { id: "mc-perm-confirm-title", children: confirmCopy.title }),
      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("p", { children: confirmCopy.description }),
      /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("label", { className: "mc-modal-check", children: [
        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("input", { type: "checkbox", checked: acknowledged, onChange: (event) => setAcknowledged(event.target.checked) }),
        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { children: t("permission.confirm.ack") })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: "mc-modal-actions", children: [
        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("button", { type: "button", className: "mc-btn", onClick: () => setConfirmation(null), children: t("permission.confirm.cancel") }),
        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(
          "button",
          {
            type: "button",
            className: "mc-btn mc-btn-primary",
            disabled: !acknowledged || Boolean(busy),
            onClick: () => {
              const value = confirmation;
              setConfirmation(null);
              void pickBuiltin(value, true);
            },
            children: t("permission.confirm.enable")
          }
        )
      ] })
    ] }) }),
    document.body
  ) : null;
  return /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)(import_jsx_runtime2.Fragment, { children: [
    /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)(
      "button",
      {
        ref: buttonRef,
        type: "button",
        className: `mc-root mc-perm-trigger${customMode ? " mc-custom" : ""}`,
        "aria-label": t("permission.triggerAria", { name: currentName }),
        "aria-haspopup": "menu",
        "aria-expanded": open,
        title: currentOption?.description ?? void 0,
        disabled: locked || Boolean(busy),
        onClick: () => {
          setError(null);
          setOpen(!open);
          if (!open) void loadCatalog();
        },
        children: [
          /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { className: "mc-perm-trigger-icon", children: /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(ItemIcon, { value: currentValue }) }),
          /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { className: "mc-perm-trigger-label", children: currentName }),
          /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { className: `mc-perm-chevron${open ? " mc-open" : ""}`, children: /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(ChevronIcon, { size: 14 }) })
        ]
      }
    ),
    menu,
    modal
  ] });
}

// src/client/mission-dock.jsx
var import_react5 = require("react");

// src/client/task-panel.jsx
var import_react4 = require("react");
var import_react_dom2 = require("react-dom");

// src/client/prefs.js
var import_react3 = require("react");
var cache = null;
var pending = null;
var listeners2 = /* @__PURE__ */ new Set();
function emit2() {
  for (const listener of listeners2) listener(cache);
}
function subscribePrefs(listener) {
  listeners2.add(listener);
  listener(cache);
  return () => listeners2.delete(listener);
}
async function loadPrefs(force = false) {
  if (cache !== null && !force) return cache;
  if (pending !== null) return pending;
  pending = (async () => {
    const result = await api.getPrefs();
    if (result.ok) {
      cache = { draft: null, drafts: {}, presets: [], inboxExpanded: false, ...result.value ?? {} };
      emit2();
    }
    return cache;
  })().finally(() => {
    pending = null;
  });
  return pending;
}
async function patchPrefs(patch) {
  const result = await api.savePrefs(patch);
  if (result.ok) {
    cache = { draft: null, drafts: {}, presets: [], inboxExpanded: false, ...result.value ?? {} };
    emit2();
  }
  return result;
}
function useMissionPrefs() {
  const [value, setValue] = (0, import_react3.useState)(cache);
  (0, import_react3.useEffect)(() => {
    const unsubscribe = subscribePrefs(setValue);
    void loadPrefs();
    return unsubscribe;
  }, []);
  return value;
}

// src/client/task-form.js
var DEFAULT_REMINDER_TEXT = "\u5F53\u524D\u4EFB\u52A1\u82B1\u8D39\u65F6\u95F4\u8F83\u957F\uFF0C\u6211\u7ED9\u4F60\u9884\u7559\u7684\u65F6\u95F4\u8FD8\u5269{remaining}\uFF0C\u8BF7\u5C3D\u5FEB\u5B8C\u6210\u3002";
var uid = 0;
function newId() {
  uid += 1;
  return `r${Date.now()}-${uid}`;
}
var PRESETS = [
  {
    id: "focus60",
    labelKey: "panel.preset.focus60",
    form: {
      limit: { enabled: true, mode: "duration", minutes: "60", at: "" },
      reminders: [{ id: "preset-focus", enabled: true, kind: "before-limit", minutes: "15", text: DEFAULT_REMINDER_TEXT }],
      end: { enabled: true, mode: "duration", minutes: "60", at: "" },
      report: { enabled: true, mode: "once", firstMinutes: "45", everyMinutes: "30" }
    }
  },
  {
    id: "sprint25",
    labelKey: "panel.preset.sprint25",
    form: {
      limit: { enabled: true, mode: "duration", minutes: "25", at: "" },
      reminders: [{ id: "preset-sprint", enabled: true, kind: "before-limit", minutes: "5", text: DEFAULT_REMINDER_TEXT }],
      end: { enabled: true, mode: "duration", minutes: "25", at: "" },
      report: { enabled: true, mode: "once", firstMinutes: "18", everyMinutes: "10" }
    }
  },
  {
    id: "report30",
    labelKey: "panel.preset.report30",
    form: {
      limit: { enabled: false, mode: "duration", minutes: "60", at: "" },
      reminders: [],
      end: { enabled: false, mode: "duration", minutes: "60", at: "" },
      report: { enabled: true, mode: "interval", firstMinutes: "30", everyMinutes: "30" }
    }
  }
];
function clonePreset(id = "focus60") {
  const preset = PRESETS.find((item) => item.id === id) ?? PRESETS[0];
  return { presetId: preset.id, ...structuredClone(preset.form) };
}
function defaultForm() {
  return clonePreset("focus60");
}
function emptyForm() {
  const form = defaultForm();
  form.presetId = null;
  form.limit.enabled = false;
  form.reminders = [];
  form.end.enabled = false;
  form.report.enabled = false;
  return form;
}
function presetForm(id) {
  return clonePreset(id);
}
function toLocalInput(ms) {
  if (typeof ms !== "number" || !Number.isFinite(ms)) return "";
  const d = new Date(ms);
  const pad = (value) => String(value).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
function localInputToMs(value) {
  if (typeof value !== "string" || value === "") return NaN;
  const parsed = new Date(value).getTime();
  return Number.isFinite(parsed) ? parsed : NaN;
}
function formFromConfig(config) {
  if (!config) return null;
  const form = defaultForm();
  form.presetId = null;
  if (config.limit) {
    form.limit = {
      enabled: true,
      mode: config.limit.mode,
      minutes: String(config.limit.minutes ?? 60),
      at: config.limit.mode === "deadline" ? toLocalInput(config.limit.at) : ""
    };
  } else {
    form.limit = { enabled: false, ...form.limit };
  }
  form.reminders = (config.reminders ?? []).map((reminder) => ({
    id: newId(),
    enabled: true,
    kind: reminder.kind,
    minutes: String(reminder.minutes),
    text: reminder.text
  }));
  if (config.end) {
    form.end = {
      enabled: true,
      mode: config.end.mode,
      minutes: String(config.end.minutes ?? 60),
      at: config.end.mode === "deadline" ? toLocalInput(config.end.at) : ""
    };
  } else {
    form.end = { enabled: false, ...form.end };
  }
  if (config.report) {
    form.report = {
      enabled: true,
      mode: config.report.mode,
      firstMinutes: String(config.report.firstMinutes),
      everyMinutes: String(config.report.everyMinutes ?? 30)
    };
  } else {
    form.report = { enabled: false, ...form.report };
  }
  return form;
}
function formToConfig(form) {
  const minutesOf = (value) => {
    const number = Number(value);
    return Number.isFinite(number) ? number : NaN;
  };
  const timeSpec = (part, label) => {
    if (!part.enabled) return { ok: true, value: null };
    if (part.mode === "duration") {
      const minutes = minutesOf(part.minutes);
      if (!Number.isFinite(minutes) || minutes <= 0) return { ok: false, message: `${label}\u9700\u8981\u586B\u5199\u5927\u4E8E 0 \u7684\u5206\u949F\u6570` };
      return { ok: true, value: { mode: "duration", minutes } };
    }
    const at = localInputToMs(part.at);
    if (!Number.isFinite(at)) return { ok: false, message: `${label}\u9700\u8981\u586B\u5199\u6709\u6548\u7684\u622A\u6B62\u65F6\u95F4` };
    return { ok: true, value: { mode: "deadline", at } };
  };
  const limit = timeSpec(form.limit, "\u4EFB\u52A1\u9650\u65F6");
  if (!limit.ok) return limit;
  const end = timeSpec(form.end, "\u5B9A\u65F6\u7ED3\u675F");
  if (!end.ok) return end;
  const reminders = [];
  for (const reminder of form.reminders) {
    if (reminder.enabled === false) continue;
    const minutes = minutesOf(reminder.minutes);
    if (!Number.isFinite(minutes) || minutes < 0) return { ok: false, message: "\u5B9A\u65F6\u63D0\u9192\u7684\u5206\u949F\u6570\u65E0\u6548" };
    const text = String(reminder.text ?? "").trim();
    if (text === "") return { ok: false, message: "\u5B9A\u65F6\u63D0\u9192\u5185\u5BB9\u4E0D\u80FD\u4E3A\u7A7A" };
    reminders.push({ kind: reminder.kind, minutes, text });
  }
  let report = null;
  if (form.report.enabled) {
    const firstMinutes = minutesOf(form.report.firstMinutes);
    if (!Number.isFinite(firstMinutes) || firstMinutes <= 0) return { ok: false, message: "\u9996\u6B21\u6C47\u62A5\u9700\u8981\u586B\u5199\u5927\u4E8E 0 \u7684\u5206\u949F\u6570" };
    if (form.report.mode === "interval") {
      const everyMinutes = minutesOf(form.report.everyMinutes);
      if (!Number.isFinite(everyMinutes) || everyMinutes <= 0) return { ok: false, message: "\u6BCF\u9694\u6C47\u62A5\u9700\u8981\u586B\u5199\u5927\u4E8E 0 \u7684\u5206\u949F\u6570" };
      report = { mode: "interval", firstMinutes, everyMinutes };
    } else {
      report = { mode: "once", firstMinutes };
    }
  }
  return { ok: true, config: { limit: limit.value, reminders, end: end.value, report } };
}
function addReminder(form) {
  return {
    ...form,
    reminders: [...form.reminders, { id: newId(), enabled: true, kind: "after-start", minutes: "30", text: "\u4EFB\u52A1\u5DF2\u8FDB\u884C{elapsed}\uFF0C\u8BF7\u52A0\u5FEB\u8FDB\u5EA6\u3002" }]
  };
}
function toPresetForm(form, now = Date.now()) {
  const clone = structuredClone(form);
  clone.presetId = null;
  for (const key of ["limit", "end"]) {
    const part = clone[key];
    if (!part.enabled) continue;
    if (part.mode === "deadline") {
      const at = localInputToMs(part.at);
      if (!Number.isFinite(at) || at <= now) return { ok: false, message: "\u5F53\u524D\u622A\u6B62\u65F6\u95F4\u5DF2\u8FC7\uFF0C\u65E0\u6CD5\u4FDD\u5B58\u4E3A\u9884\u8BBE" };
      part.mode = "duration";
      part.minutes = String(Math.max(1, Math.ceil((at - now) / 6e4)));
      part.at = "";
    }
  }
  const checked = formToConfig(clone);
  if (!checked.ok) return checked;
  return { ok: true, form: clone };
}

// src/client/task-panel.jsx
var import_jsx_runtime3 = require("react/jsx-runtime");
function initialForm(prefs, state, sessionId) {
  const perSession = prefs?.drafts && typeof prefs.drafts === "object" ? prefs.drafts[sessionId] : null;
  const draft = perSession ?? prefs?.draft;
  if (draft) {
    try {
      if (formToConfig(draft).ok) return draft;
    } catch {
    }
  }
  if (state?.task?.config) {
    try {
      const fromConfig = formFromConfig(state.task.config);
      if (fromConfig) return fromConfig;
    } catch {
    }
  }
  return defaultForm();
}
function validCustomPreset(preset) {
  if (!preset || typeof preset.id !== "string" || typeof preset.name !== "string" || !preset.name.trim()) return false;
  try {
    return preset.form && typeof preset.form === "object" && formToConfig(preset.form).ok;
  } catch {
    return false;
  }
}
function TimeSpecFields({ part, onChange, t, name }) {
  const disabled = !part.enabled;
  return /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "mc-field-row", style: { opacity: disabled ? 0.55 : 1 }, children: [
    /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("label", { className: "mc-radio", children: [
      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
        "input",
        {
          type: "radio",
          name,
          disabled,
          checked: part.mode === "duration",
          onChange: () => onChange({ ...part, mode: "duration" })
        }
      ),
      t("panel.duration")
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
      "input",
      {
        className: "mc-input",
        type: "number",
        min: "1",
        step: "1",
        disabled: disabled || part.mode !== "duration",
        "aria-label": t("panel.duration"),
        value: part.minutes,
        onChange: (event) => onChange({ ...part, minutes: event.target.value })
      }
    ),
    /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { children: t("panel.minutes") }),
    /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { style: { color: "var(--dsw-alias-label-secondary)" }, children: "\xB7" }),
    /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("label", { className: "mc-radio", children: [
      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
        "input",
        {
          type: "radio",
          name,
          disabled,
          checked: part.mode === "deadline",
          onChange: () => onChange({ ...part, mode: "deadline", at: part.at || toLocalInput(Date.now() + 30 * 6e4) })
        }
      ),
      t("panel.deadline")
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
      "input",
      {
        className: "mc-input",
        type: "datetime-local",
        disabled: disabled || part.mode !== "deadline",
        "aria-label": t("panel.deadline"),
        value: part.at,
        onChange: (event) => onChange({ ...part, at: event.target.value })
      }
    )
  ] });
}
function TaskPanel({ sessionId, state, t, anchorRect, onClose }) {
  const prefs = useMissionPrefs();
  const panelRef = (0, import_react4.useRef)(null);
  const dragRef = (0, import_react4.useRef)(null);
  const lastDrag = (0, import_react4.useRef)(null);
  const [form, setForm] = (0, import_react4.useState)(() => defaultForm());
  const [customPresets, setCustomPresets] = (0, import_react4.useState)([]);
  const [hydrated, setHydrated] = (0, import_react4.useState)(false);
  const [showPresetSave, setShowPresetSave] = (0, import_react4.useState)(false);
  const [presetName, setPresetName] = (0, import_react4.useState)("");
  const [presetFeedback, setPresetFeedback] = (0, import_react4.useState)(null);
  const [busy, setBusy] = (0, import_react4.useState)(false);
  const [feedback, setFeedback] = (0, import_react4.useState)(null);
  const [dragged, setDragged] = (0, import_react4.useState)(null);
  (0, import_react4.useEffect)(() => {
    if (hydrated || prefs === null) return;
    setForm(initialForm(prefs, state, sessionId));
    setCustomPresets((prefs.presets ?? []).filter(validCustomPreset));
    setHydrated(true);
  }, [prefs, hydrated, state, sessionId]);
  (0, import_react4.useEffect)(() => {
    if (!hydrated) return void 0;
    const timer = setTimeout(() => {
      void patchPrefs({ drafts: { [sessionId]: form } });
    }, 300);
    return () => clearTimeout(timer);
  }, [form, hydrated, sessionId]);
  (0, import_react4.useEffect)(() => {
    if (dragged === null && prefs?.panelPosition) setDragged(prefs.panelPosition);
  }, [prefs?.panelPosition, dragged]);
  (0, import_react4.useEffect)(() => {
    const onKey = (event) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);
  const patch = (updater) => {
    setForm((previous) => updater(previous));
  };
  const apply2 = async () => {
    if (busy) return;
    const built = formToConfig(form);
    if (!built.ok) {
      setFeedback({ kind: "bad", text: built.message });
      return;
    }
    setBusy(true);
    setFeedback(null);
    const result = await api.setTask(sessionId, built.config);
    setBusy(false);
    if (result.ok) {
      void patchPrefs({ drafts: { [sessionId]: form } });
      applySnapshot(sessionId, result.value);
      setFeedback({ kind: "ok", text: result.value.task === null ? t("panel.stopped") : result.value.task.phase === "armed" ? t("panel.appliedArmed") : t("panel.saved") });
      onClose();
    } else {
      setFeedback({ kind: "bad", text: t("panel.error", { message: result.message }) });
    }
  };
  const stop = async () => {
    if (busy) return;
    setBusy(true);
    setFeedback(null);
    const result = await api.stopTask(sessionId);
    setBusy(false);
    if (result.ok) {
      applySnapshot(sessionId, result.value);
      setFeedback({ kind: "ok", text: t("panel.stopped") });
    } else setFeedback({ kind: "bad", text: t("panel.error", { message: result.message }) });
  };
  const reset = () => {
    setForm(defaultForm());
    setFeedback(null);
  };
  const clearForm = () => {
    setForm(emptyForm());
    setFeedback(null);
  };
  const applyPreset = (id) => {
    const builtin = PRESETS.find((preset) => preset.id === id);
    if (builtin) {
      setForm(presetForm(id));
      setFeedback(null);
      return;
    }
    const custom = customPresets.find((preset) => preset.id === id);
    if (custom) {
      setForm({ ...structuredClone(custom.form), presetId: id });
      setFeedback(null);
    }
  };
  const beginPresetSave = () => {
    setPresetName(`\u6211\u7684\u9884\u8BBE ${customPresets.length + 1}`);
    setPresetFeedback(null);
    setShowPresetSave(true);
  };
  const savePreset = () => {
    const name = presetName.trim();
    if (name === "") {
      setPresetFeedback({ kind: "bad", text: t("panel.preset.nameRequired") });
      return;
    }
    const frozen = toPresetForm(form);
    if (!frozen.ok) {
      setPresetFeedback({ kind: "bad", text: frozen.message });
      return;
    }
    const preset = { id: `custom:${Date.now()}`, name: name.slice(0, 60), form: frozen.form };
    const next = [...customPresets, preset];
    setCustomPresets(next);
    setForm((previous) => ({ ...previous, presetId: preset.id }));
    setShowPresetSave(false);
    void patchPrefs({ presets: next }).then((result) => {
      setPresetFeedback(result.ok ? { kind: "ok", text: t("panel.preset.saveOk") } : { kind: "bad", text: t("panel.error", { message: result.message }) });
    });
  };
  const deletePreset = (id) => {
    const next = customPresets.filter((preset) => preset.id !== id);
    setCustomPresets(next);
    setForm((previous) => previous.presetId === id ? { ...previous, presetId: null } : previous);
    void patchPrefs({ presets: next }).then((result) => {
      if (!result.ok) setPresetFeedback({ kind: "bad", text: t("panel.error", { message: result.message }) });
    });
  };
  const updateSelectedPreset = () => {
    const current = customPresets.find((preset) => preset.id === form.presetId);
    if (!current) return;
    const frozen = toPresetForm(form);
    if (!frozen.ok) {
      setPresetFeedback({ kind: "bad", text: frozen.message });
      return;
    }
    const next = customPresets.map((preset) => preset.id === current.id ? { ...preset, form: frozen.form } : preset);
    setCustomPresets(next);
    setPresetFeedback({ kind: "ok", text: t("panel.preset.updated") });
    void patchPrefs({ presets: next }).then((result) => {
      if (!result.ok) setPresetFeedback({ kind: "bad", text: t("panel.error", { message: result.message }) });
    });
  };
  const selectedCustomPreset = customPresets.find((preset) => preset.id === form.presetId) ?? null;
  const startPanelDrag = (event) => {
    if (event.button !== 0) return;
    if (event.target && typeof event.target.closest === "function" && event.target.closest("button")) return;
    const panel2 = panelRef.current;
    if (!panel2) return;
    const rect = panel2.getBoundingClientRect();
    dragRef.current = { dx: event.clientX - rect.left, dy: event.clientY - rect.top, w: rect.width, h: rect.height };
    lastDrag.current = { x: rect.left, y: rect.top };
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
    }
    event.preventDefault();
  };
  const movePanelDrag = (event) => {
    if (!dragRef.current) return;
    const { dx, dy, w, h } = dragRef.current;
    const x = Math.min(Math.max(8, event.clientX - dx), Math.max(8, window.innerWidth - w - 8));
    const y = Math.min(Math.max(8, event.clientY - dy), Math.max(8, window.innerHeight - h - 8));
    lastDrag.current = { x, y };
    setDragged({ x, y });
  };
  const endPanelDrag = (event) => {
    if (!dragRef.current) return;
    dragRef.current = null;
    try {
      event.currentTarget.releasePointerCapture(event.pointerId);
    } catch {
    }
    if (lastDrag.current) void patchPrefs({ panelPosition: lastDrag.current });
  };
  const width = typeof window === "undefined" ? 720 : Math.min(760, window.innerWidth - 24);
  const left = typeof window === "undefined" ? 24 : Math.min(Math.max(12, anchorRect?.left ?? 24), window.innerWidth - width - 12);
  const bottom = typeof window === "undefined" ? 100 : Math.max(12, window.innerHeight - (anchorRect?.top ?? window.innerHeight - 100) + 8);
  const style = dragged ? {
    left: dragged.x,
    top: dragged.y,
    bottom: "auto",
    width,
    maxHeight: Math.min(700, Math.max(300, (typeof window === "undefined" ? 800 : window.innerHeight) - dragged.y - 16))
  } : { left, bottom, width, maxHeight: Math.min(700, Math.max(360, window.innerHeight - bottom - 16)) };
  const panel = /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { ref: panelRef, className: "mc-root mc-panel", role: "dialog", "aria-label": t("mc.configure"), style, children: [
    /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "mc-panel-head mc-panel-drag", onPointerDown: startPanelDrag, onPointerMove: movePanelDrag, onPointerUp: endPanelDrag, onPointerCancel: endPanelDrag, children: [
      /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "mc-panel-head-main", children: [
        /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("h3", { className: "mc-panel-title", children: [
          /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: "mc-plan-icon", children: /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(MissionIcon, { size: 18 }) }),
          t("mc.title"),
          " \xB7 ",
          t("mc.configure")
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("p", { className: "mc-panel-sub", children: t("panel.subtitle") })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("button", { type: "button", className: "mc-btn mc-btn-quiet mc-btn-icon", "aria-label": t("panel.close"), onClick: onClose, children: /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(CloseIcon, { size: 16 }) })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "mc-panel-scroll", children: [
      /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "mc-presets", children: [
        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: "mc-section-title", children: t("panel.presets") }),
        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
          "button",
          {
            type: "button",
            className: `mc-preset${form.presetId === null ? " mc-selected" : ""}`,
            onClick: () => {
              setForm((previous) => ({ ...previous, presetId: null }));
              setFeedback(null);
            },
            children: t("panel.preset.none")
          }
        ),
        PRESETS.map((preset) => /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
          "button",
          {
            type: "button",
            className: `mc-preset${form.presetId === preset.id ? " mc-selected" : ""}`,
            onClick: () => applyPreset(preset.id),
            children: t(preset.labelKey)
          },
          preset.id
        )),
        customPresets.map((preset) => /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("span", { className: `mc-preset-custom${form.presetId === preset.id ? " mc-selected" : ""}`, children: [
          /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("button", { type: "button", className: "mc-preset-main", onClick: () => applyPreset(preset.id), children: preset.name }),
          /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
            "button",
            {
              type: "button",
              className: "mc-preset-delete",
              "aria-label": `${t("panel.preset.delete")}\uFF1A${preset.name}`,
              onClick: () => deletePreset(preset.id),
              children: /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(CloseIcon, { size: 11 })
            }
          )
        ] }, preset.id)),
        /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("button", { type: "button", className: "mc-preset mc-preset-add", onClick: beginPresetSave, children: [
          /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(PlusIcon, { size: 11 }),
          t("panel.preset.add")
        ] })
      ] }),
      showPresetSave && /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "mc-preset-save", children: [
        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
          "input",
          {
            className: "mc-input",
            value: presetName,
            "aria-label": t("panel.preset.namePlaceholder"),
            placeholder: t("panel.preset.namePlaceholder"),
            onChange: (event) => {
              setPresetName(event.target.value);
              setPresetFeedback(null);
            }
          }
        ),
        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("button", { type: "button", className: "mc-btn mc-btn-primary", onClick: savePreset, children: t("panel.preset.save") }),
        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("button", { type: "button", className: "mc-btn", onClick: () => setShowPresetSave(false), children: t("panel.preset.cancel") }),
        presetFeedback && /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: `mc-feedback ${presetFeedback.kind === "ok" ? "mc-ok" : "mc-bad"}`, children: presetFeedback.text })
      ] }),
      !showPresetSave && presetFeedback && /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: `mc-feedback ${presetFeedback.kind === "ok" ? "mc-ok" : "mc-bad"}`, children: presetFeedback.text }),
      /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("section", { className: "mc-section", children: [
        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("div", { className: "mc-section-head", children: /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("label", { className: "mc-label-toggle", children: [
          /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
            "input",
            {
              type: "checkbox",
              checked: form.limit.enabled,
              onChange: (event) => patch((previous) => ({ ...previous, limit: { ...previous.limit, enabled: event.target.checked } }))
            }
          ),
          t("panel.limit.enable")
        ] }) }),
        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("p", { className: "mc-section-hint", children: t("panel.limit.hint") }),
        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
          TimeSpecFields,
          {
            part: form.limit,
            t,
            name: "mc-limit-time-mode",
            onChange: (limit) => patch((previous) => ({ ...previous, limit }))
          }
        )
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("section", { className: "mc-section", children: [
        /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "mc-section-head", children: [
          /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: "mc-section-title", children: t("panel.reminders.title") }),
          /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)(
            "button",
            {
              type: "button",
              className: "mc-btn mc-btn-quiet mc-btn-icon",
              style: { marginLeft: "auto" },
              onClick: () => setForm((previous) => addReminder(previous)),
              children: [
                /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(PlusIcon, { size: 14 }),
                t("panel.reminders.add")
              ]
            }
          )
        ] }),
        form.reminders.length === 0 && /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("div", { className: "mc-empty", children: t("panel.reminders.empty") }),
        form.reminders.map((reminder, index) => /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "mc-reminder-card", children: [
          /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "mc-reminder-top", children: [
            /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)(
              "select",
              {
                className: "mc-select",
                value: reminder.kind,
                onChange: (event) => patch((previous) => {
                  const reminders = previous.reminders.map((item, i) => i === index ? { ...item, kind: event.target.value } : item);
                  return { ...previous, reminders };
                }),
                children: [
                  /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("option", { value: "before-limit", children: t("panel.reminder.before-limit") }),
                  /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("option", { value: "after-limit", children: t("panel.reminder.after-limit") }),
                  /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("option", { value: "after-start", children: t("panel.reminder.after-start") })
                ]
              }
            ),
            /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
              "input",
              {
                className: "mc-input",
                type: "number",
                min: "0",
                step: "1",
                value: reminder.minutes,
                "aria-label": t("panel.reminder.minutes"),
                onChange: (event) => patch((previous) => ({ ...previous, reminders: previous.reminders.map((item, i) => i === index ? { ...item, minutes: event.target.value } : item) }))
              }
            ),
            /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { children: t("panel.reminder.minutes") }),
            /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
              "button",
              {
                type: "button",
                className: "mc-btn mc-btn-quiet mc-btn-icon mc-remove",
                "aria-label": t("panel.reminder.remove"),
                onClick: () => patch((previous) => ({ ...previous, reminders: previous.reminders.filter((_, i) => i !== index) })),
                children: /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(TrashIcon, { size: 14 })
              }
            )
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
            "textarea",
            {
              className: "mc-textarea",
              value: reminder.text,
              placeholder: t("panel.reminder.messagePlaceholder"),
              onChange: (event) => patch((previous) => ({ ...previous, reminders: previous.reminders.map((item, i) => i === index ? { ...item, text: event.target.value } : item) }))
            }
          )
        ] }, reminder.id ?? index))
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("section", { className: "mc-section", children: [
        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("div", { className: "mc-section-head", children: /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("label", { className: "mc-label-toggle", children: [
          /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
            "input",
            {
              type: "checkbox",
              checked: form.end.enabled,
              onChange: (event) => patch((previous) => ({ ...previous, end: { ...previous.end, enabled: event.target.checked } }))
            }
          ),
          t("panel.end.enable")
        ] }) }),
        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("p", { className: "mc-section-hint", children: t("panel.end.hint") }),
        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
          TimeSpecFields,
          {
            part: form.end,
            t,
            name: "mc-end-time-mode",
            onChange: (end) => patch((previous) => ({ ...previous, end }))
          }
        )
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("section", { className: "mc-section", children: [
        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("div", { className: "mc-section-head", children: /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("label", { className: "mc-label-toggle", children: [
          /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
            "input",
            {
              type: "checkbox",
              checked: form.report.enabled,
              onChange: (event) => patch((previous) => ({ ...previous, report: { ...previous.report, enabled: event.target.checked } }))
            }
          ),
          t("panel.report.enable")
        ] }) }),
        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("p", { className: "mc-section-hint", children: t("panel.report.hint") }),
        /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "mc-field-row", style: { opacity: form.report.enabled ? 1 : 0.55 }, children: [
          /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("label", { className: "mc-radio", children: [
            /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
              "input",
              {
                type: "radio",
                name: "report-mode",
                disabled: !form.report.enabled,
                checked: form.report.mode === "once",
                onChange: () => patch((previous) => ({ ...previous, report: { ...previous.report, mode: "once" } }))
              }
            ),
            t("panel.report.once")
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("label", { className: "mc-radio", children: [
            /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
              "input",
              {
                type: "radio",
                name: "report-mode",
                disabled: !form.report.enabled,
                checked: form.report.mode === "interval",
                onChange: () => patch((previous) => ({ ...previous, report: { ...previous.report, mode: "interval" } }))
              }
            ),
            t("panel.report.interval")
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { style: { marginLeft: 6 }, children: t("panel.report.first") }),
          /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
            "input",
            {
              className: "mc-input",
              type: "number",
              min: "1",
              step: "1",
              disabled: !form.report.enabled,
              value: form.report.firstMinutes,
              "aria-label": t("panel.report.first"),
              onChange: (event) => patch((previous) => ({ ...previous, report: { ...previous.report, firstMinutes: event.target.value } }))
            }
          ),
          /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { children: t("panel.minutes") }),
          form.report.mode === "interval" && /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)(import_jsx_runtime3.Fragment, { children: [
            /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("span", { children: [
              "\xB7 ",
              t("panel.report.every")
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
              "input",
              {
                className: "mc-input",
                type: "number",
                min: "1",
                step: "1",
                disabled: !form.report.enabled,
                value: form.report.everyMinutes,
                "aria-label": t("panel.report.every"),
                onChange: (event) => patch((previous) => ({ ...previous, report: { ...previous.report, everyMinutes: event.target.value } }))
              }
            ),
            /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { children: t("panel.minutes") })
          ] })
        ] })
      ] })
    ] }),
    selectedCustomPreset && /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "mc-preset-savebar", children: [
      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: "mc-preset-savebar-text", title: t("panel.preset.updateHint"), children: t("mc.preset.current", { name: selectedCustomPreset.name }) }),
      presetFeedback && /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: `mc-feedback ${presetFeedback.kind === "ok" ? "mc-ok" : "mc-bad"}`, role: "status", children: presetFeedback.text }),
      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("button", { type: "button", className: "mc-btn mc-btn-primary", onClick: updateSelectedPreset, children: t("panel.preset.update") })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "mc-panel-foot", children: [
      feedback !== null && /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: `mc-feedback ${feedback.kind === "ok" ? "mc-ok" : "mc-bad"}`, role: "status", children: feedback.text }),
      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: "mc-spacer" }),
      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: "mc-muted", children: t("panel.remember") }),
      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("button", { type: "button", className: "mc-btn mc-btn-quiet", disabled: busy, onClick: clearForm, children: t("panel.clear") }),
      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("button", { type: "button", className: "mc-btn mc-btn-quiet", disabled: busy, onClick: reset, children: t("panel.reset") }),
      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("button", { type: "button", className: "mc-btn mc-btn-danger", disabled: busy, onClick: stop, children: t("panel.stop") }),
      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("button", { type: "button", className: "mc-btn mc-btn-primary", disabled: busy, onClick: apply2, children: busy ? t("panel.applying") : t("panel.apply") })
    ] })
  ] });
  if (typeof document === "undefined") return panel;
  return (0, import_react_dom2.createPortal)(
    /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("div", { className: "mc-panel-backdrop", onPointerDown: (event) => {
      event.stopPropagation();
      if (event.target === event.currentTarget) onClose();
    }, children: panel }),
    document.body
  );
}

// src/client/dock-drag.js
function isDockDragEvent(currentTarget, target) {
  return Boolean(
    currentTarget && target && typeof currentTarget.contains === "function" && currentTarget.contains(target)
  );
}

// src/client/mission-dock.jsx
var import_jsx_runtime4 = require("react/jsx-runtime");
function useNow(interval = 1e3) {
  const [now, setNow] = (0, import_react5.useState)(() => Date.now());
  (0, import_react5.useEffect)(() => {
    const timer = setInterval(() => setNow(Date.now()), interval);
    return () => clearInterval(timer);
  }, [interval]);
  return now;
}
function spanText(ms) {
  const seconds = Math.max(0, Math.floor(Math.abs(ms) / 1e3));
  const h = Math.floor(seconds / 3600);
  const m = Math.floor(seconds % 3600 / 60);
  const s = seconds % 60;
  const pad = (value) => String(value).padStart(2, "0");
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
}
function minuteLabel(minutes) {
  const value = Number(minutes);
  if (!Number.isFinite(value)) return "";
  if (value >= 60 && value % 60 === 0) return `${value / 60}h`;
  return `${Number(value.toFixed(1))}m`;
}
function clockTime(at) {
  try {
    return new Date(at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  } catch {
    return "";
  }
}
function taskChips(task, t, now) {
  const chips = [];
  const config = task?.config;
  if (!config) return chips;
  if (config.limit) {
    const value = config.limit.mode === "duration" ? minuteLabel(config.limit.minutes) : clockTime(config.limit.at);
    chips.push({ key: "limit", text: t("mc.chip.limit", { value }) });
  }
  if (config.reminders?.length) chips.push({ key: "reminders", text: t("mc.chip.reminders", { count: config.reminders.length }) });
  if (config.end) {
    const value = config.end.mode === "duration" ? minuteLabel(config.end.minutes) : clockTime(config.end.at);
    chips.push({ key: "end", text: t("mc.chip.end", { value }) });
  }
  if (config.report) {
    const value = config.report.mode === "interval" ? `${minuteLabel(config.report.firstMinutes)} / ${minuteLabel(config.report.everyMinutes)}` : minuteLabel(config.report.firstMinutes);
    chips.push({ key: "report", text: t("mc.chip.report", { value }) });
  }
  if ((task.phase === "running" || task.phase === "paused") && task.deadlineAt != null) {
    const delta = task.deadlineAt - now;
    chips.push({
      key: "countdown",
      text: task.phase === "paused" ? t("mc.chip.paused") : delta >= 0 ? t("mc.countdown.remaining", { time: spanText(delta) }) : t("mc.countdown.overdue", { time: spanText(delta) }),
      tone: delta < 0 ? "error" : delta < 5 * 6e4 ? "warn" : "strong"
    });
  } else if ((task.phase === "running" || task.phase === "paused") && task.endAt != null) {
    const delta = task.endAt - now;
    chips.push({ key: "countdown", text: task.phase === "paused" ? t("mc.chip.paused") : delta >= 0 ? t("mc.countdown.toEnd", { time: spanText(delta) }) : t("mc.countdown.overdue", { time: spanText(delta) }), tone: delta < 0 ? "error" : "strong" });
  }
  const next = task.nextEvents?.[0];
  if (task.phase === "running" && next && chips.length < 4) {
    chips.push({ key: "next", text: t("mc.chip.next", { time: clockTime(next.at) }) });
  }
  return chips;
}
function readDockAnchor() {
  if (typeof document === "undefined" || typeof window === "undefined") return null;
  const flow = document.querySelector("[data-chat-flow]");
  let root = flow && typeof flow.closest === "function" ? flow.closest("[data-phase]") : null;
  if (!root) {
    const header = document.querySelector('[data-slot="conversation.header"]');
    root = header && typeof header.closest === "function" ? header.closest("[data-phase]") : null;
  }
  if (!root) root = document.querySelector('[data-phase="active"], [data-phase="hero"], [data-phase="settling"]');
  if (!root || typeof root.getBoundingClientRect !== "function") return null;
  const rect = root.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return null;
  const flowRect = flow && typeof flow.getBoundingClientRect === "function" ? flow.getBoundingClientRect() : null;
  const gutter = flowRect && flowRect.width > 0 ? Math.max(0, Math.floor(flowRect.left - rect.left)) : 0;
  return {
    left: Math.round(rect.left),
    bottom: Math.round(Math.max(0, window.innerHeight - rect.bottom)),
    gutter
  };
}
function sameAnchor(a, b) {
  return a === b || a !== null && b !== null && a.left === b.left && a.bottom === b.bottom && a.gutter === b.gutter;
}
function presetLabel(task, prefs, t) {
  if (!task?.config) return t("mc.preset.none");
  const matches = (form) => {
    try {
      const built = formToConfig(form);
      return built.ok && JSON.stringify(built.config) === JSON.stringify(task.config);
    } catch {
      return false;
    }
  };
  for (const preset of PRESETS) if (matches(preset.form)) return t(preset.labelKey);
  for (const preset of prefs?.presets ?? []) if (preset?.name && matches(preset.form)) return preset.name;
  return t("mc.preset.none");
}
function useDockAnchor(sessionId) {
  const [anchor, setAnchor] = (0, import_react5.useState)(() => readDockAnchor());
  (0, import_react5.useEffect)(() => {
    let observer = null;
    let observed = null;
    let timer = 0;
    const update = () => {
      const next = readDockAnchor();
      setAnchor((previous) => sameAnchor(previous, next) ? previous : next);
    };
    const attach = () => {
      const flow = document.querySelector("[data-chat-flow]");
      let root = flow && typeof flow.closest === "function" ? flow.closest("[data-phase]") : null;
      if (!root) {
        const header = document.querySelector('[data-slot="conversation.header"]');
        root = header && typeof header.closest === "function" ? header.closest("[data-phase]") : null;
      }
      if (root !== observed) {
        if (observer) observer.disconnect();
        observed = root;
        if (typeof ResizeObserver !== "undefined" && root) {
          observer = new ResizeObserver(update);
          observer.observe(root);
        }
      }
      update();
    };
    attach();
    timer = setInterval(attach, 500);
    window.addEventListener("resize", attach);
    return () => {
      clearInterval(timer);
      window.removeEventListener("resize", attach);
      if (observer) observer.disconnect();
    };
  }, [sessionId]);
  return anchor;
}
function MissionForSession({ sessionId, t }) {
  const state = useMissionState(sessionId);
  const prefs = useMissionPrefs();
  const now = useNow(1e3);
  const anchor = useDockAnchor(sessionId);
  const [open, setOpen] = (0, import_react5.useState)(false);
  const [anchorRect, setAnchorRect] = (0, import_react5.useState)(null);
  const [canceling, setCanceling] = (0, import_react5.useState)(false);
  const [cancelError, setCancelError] = (0, import_react5.useState)(null);
  const [toggling, setToggling] = (0, import_react5.useState)(false);
  const [toggleError, setToggleError] = (0, import_react5.useState)(null);
  const [dragBottom, setDragBottom] = (0, import_react5.useState)(null);
  const dragRef = (0, import_react5.useRef)(null);
  const dragMoved = (0, import_react5.useRef)(false);
  const lastDragBottom = (0, import_react5.useRef)(null);
  const close = (0, import_react5.useCallback)(() => setOpen(false), []);
  const task = state?.task ?? null;
  const phase = task?.phase ?? "idle";
  const statusKey = task ? `mc.status.${phase}` : "mc.status.idle";
  const chips = task ? taskChips(task, t, now) : [];
  const statusDot = ["running", "armed", "paused", "ended", "off"].includes(phase) ? `mc-${phase}` : "";
  const toneClass = (tone) => tone === "error" ? " mc-chip-error" : tone === "warn" ? " mc-chip-warn" : tone === "strong" ? " mc-chip-strong" : "";
  const expanded = prefs?.dockExpanded === true;
  const active = task?.phase === "running" || task?.phase === "paused";
  const switchOn = phase === "running" || phase === "paused" || phase === "armed";
  const canToggle = Boolean(task?.config);
  (0, import_react5.useEffect)(() => {
    if (dragBottom === null && typeof prefs?.dockBottom === "number") setDragBottom(prefs.dockBottom);
  }, [prefs?.dockBottom, dragBottom]);
  const setExpanded = (next) => {
    if (!next) setOpen(false);
    void patchPrefs({ dockExpanded: next });
  };
  const cancelTask = async () => {
    if (canceling) return;
    setCanceling(true);
    setCancelError(null);
    setToggleError(null);
    const result = await api.cancelTask(sessionId);
    setCanceling(false);
    if (result.ok) applySnapshot(sessionId, result.value);
    else setCancelError(result.message);
  };
  const toggleTask = async () => {
    if (toggling || !canToggle) return;
    setToggling(true);
    setToggleError(null);
    const result = await api.toggleTask(sessionId, !switchOn);
    setToggling(false);
    if (result.ok) applySnapshot(sessionId, result.value);
    else setToggleError(result.message);
  };
  const startDockDrag = (event) => {
    if (event.button !== 0) return;
    if (!isDockDragEvent(event.currentTarget, event.target)) return;
    const closest = (selector) => event.target && typeof event.target.closest === "function" ? event.target.closest(selector) : null;
    if (closest(".mc-switch")) return;
    if (closest(".mc-edge-open")) {
      dragMoved.current = false;
      return;
    }
    if (closest("button")) return;
    dragRef.current = { startY: event.clientY, startBottom: bottom };
    dragMoved.current = false;
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
    }
    event.preventDefault();
  };
  const moveDockDrag = (event) => {
    const drag = dragRef.current;
    if (!drag) return;
    const delta = drag.startY - event.clientY;
    if (Math.abs(delta) > 2) dragMoved.current = true;
    if (!dragMoved.current) return;
    const next = Math.min(Math.max(8, drag.startBottom + delta), Math.max(8, window.innerHeight - 60));
    lastDragBottom.current = next;
    setDragBottom(next);
  };
  const endDockDrag = (event) => {
    if (!dragRef.current) return;
    dragRef.current = null;
    try {
      event.currentTarget.releasePointerCapture(event.pointerId);
    } catch {
    }
    if (dragMoved.current && lastDragBottom.current !== null) void patchPrefs({ dockBottom: lastDragBottom.current });
  };
  if (anchor === null) return null;
  const cardWidth = anchor.gutter > 0 ? Math.max(120, Math.min(236, anchor.gutter - 4)) : 236;
  const bottom = dragBottom ?? anchor.bottom + 12;
  const dockStyle = { left: anchor.left, bottom };
  const summary = `${t("mc.title")} \xB7 ${t(statusKey)}`;
  const tip = `${summary} \u2014 ${t("mc.expand")}${chips[0] ? ` \xB7 ${chips[0].text}` : ""}`;
  return /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)(
    "div",
    {
      className: "mc-root mc-corner",
      style: dockStyle,
      onPointerDown: startDockDrag,
      onPointerMove: moveDockDrag,
      onPointerUp: endDockDrag,
      onPointerCancel: endDockDrag,
      children: [
        !expanded && /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "mc-edge-collapsed", "data-phase": phase, children: [
          /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)(
            "button",
            {
              type: "button",
              className: "mc-edge-open",
              "aria-label": `${t("mc.expand")} ${summary}`,
              "aria-expanded": false,
              title: tip,
              onClick: () => {
                if (dragMoved.current) {
                  dragMoved.current = false;
                  return;
                }
                setExpanded(true);
              },
              children: [
                /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { className: "mc-edge-icon", children: /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(MissionIcon, { size: 17 }) }),
                /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { className: `mc-status-dot mc-edge-dot ${statusDot}`, "aria-hidden": "true" })
              ]
            }
          ),
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(
            "button",
            {
              type: "button",
              role: "switch",
              "aria-checked": switchOn,
              "aria-label": t("mc.switch"),
              title: t("mc.switch"),
              className: `mc-switch${switchOn ? " mc-on" : ""}`,
              disabled: !canToggle || toggling,
              onClick: toggleTask,
              children: /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { className: "mc-switch-knob" })
            }
          )
        ] }),
        expanded && /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("section", { className: "mc-edge-card", style: { width: cardWidth }, "aria-label": t("mc.title"), children: [
          /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "mc-edge-head", children: [
            /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { className: "mc-brand-icon", children: /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(MissionIcon, { size: 15 }) }),
            /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { className: "mc-edge-title", children: t("mc.title") }),
            /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { className: `mc-status-dot ${statusDot}`, "aria-hidden": "true" }),
            /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(
              "button",
              {
                type: "button",
                role: "switch",
                "aria-checked": switchOn,
                "aria-label": t("mc.switch"),
                title: t("mc.switch"),
                className: `mc-switch${switchOn ? " mc-on" : ""}`,
                disabled: !canToggle || toggling,
                onClick: toggleTask,
                children: /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { className: "mc-switch-knob" })
              }
            ),
            /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)(
              "button",
              {
                type: "button",
                className: "mc-edge-collapse",
                "aria-label": t("mc.collapse"),
                title: t("mc.collapse"),
                onClick: () => setExpanded(false),
                children: [
                  /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { children: t("mc.collapse") }),
                  /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(ChevronIcon, { size: 12, className: "mc-edge-chev" })
                ]
              }
            )
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "mc-edge-body", children: [
            /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("div", { className: "mc-edge-status", children: t(statusKey) }),
            /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("div", { className: "mc-edge-preset", title: t("mc.preset.current", { name: presetLabel(task, prefs, t) }), children: t("mc.preset.current", { name: presetLabel(task, prefs, t) }) }),
            chips.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("div", { className: "mc-edge-chips", children: chips.map((chip) => /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { className: `mc-chip${toneClass(chip.tone)}`, children: chip.text }, chip.key)) }),
            task?.phase === "running" && task.limitHit && /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { className: "mc-chip mc-chip-error", children: t("mc.chip.limitHit") }),
            active && /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("button", { type: "button", className: "mc-edge-cancel", disabled: canceling, onClick: cancelTask, children: canceling ? t("mc.canceling") : t("mc.cancelTask") }),
            cancelError !== null && /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("div", { className: "mc-edge-error", role: "status", children: t("mc.cancelFailed", { message: cancelError }) }),
            toggleError !== null && /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("div", { className: "mc-edge-error", role: "status", children: t("mc.toggleFailed", { message: toggleError }) }),
            /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)(
              "button",
              {
                type: "button",
                className: `mc-trigger mc-edge-configure${open ? " mc-open" : ""}`,
                "aria-expanded": open,
                "aria-label": t("mc.configure"),
                title: t("mc.configure"),
                onClick: (event) => {
                  const rect = event.currentTarget.getBoundingClientRect();
                  setAnchorRect({ left: rect.left, top: rect.top, width: rect.width });
                  setOpen((value) => !value);
                },
                children: [
                  /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(ClockIcon, { size: 14 }),
                  /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { className: "mc-trigger-label", children: t("mc.configure") }),
                  /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(ChevronIcon, { size: 12 })
                ]
              }
            )
          ] })
        ] }),
        open && /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(TaskPanel, { sessionId, state, t, anchorRect, onClose: close })
      ]
    }
  );
}
function MissionDock({ t }) {
  const sessionId = useFocusedSession() ?? NEW_CONVERSATION_SESSION;
  return /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(MissionForSession, { sessionId, t }, sessionId);
}

// src/client/plan-dock.jsx
var import_react7 = require("react");

// src/client/plan-prompt.jsx
var import_react6 = require("react");
var import_jsx_runtime5 = require("react/jsx-runtime");
function PlanPrompt({ sessionId, turnNumber, state, t }) {
  const plan = (state?.plans ?? []).find((item) => item.turn === turnNumber) ?? null;
  const [path, setPath] = (0, import_react6.useState)(plan?.targetInput ?? state?.defaultPlanDir ?? "");
  const [busy, setBusy] = (0, import_react6.useState)(false);
  const [error, setError] = (0, import_react6.useState)(null);
  (0, import_react6.useEffect)(() => {
    if (!plan) return;
    if (plan.stage === "prompt" || plan.stage === "error") {
      setPath(plan.targetInput ?? state?.defaultPlanDir ?? "");
      setError(null);
    }
  }, [plan?.stage, plan?.updatedAt, sessionId, turnNumber]);
  if (!plan || !["prompt", "error", "ready", "generating"].includes(plan.stage)) return null;
  const apply2 = (result) => {
    if (result.ok) {
      applySnapshot(sessionId, result.value);
      setError(null);
    } else setError(result.message || String(result));
  };
  const generate = async () => {
    if (busy) return;
    if (path.trim() === "") {
      setError(t("plan.emptyPath"));
      return;
    }
    setBusy(true);
    setError(null);
    const result = await api.requestPlan(sessionId, path.trim(), turnNumber);
    setBusy(false);
    apply2(result);
  };
  const dismiss = async () => {
    if (busy) return;
    setBusy(true);
    const result = await api.dismissPlan(sessionId, turnNumber);
    setBusy(false);
    apply2(result);
  };
  const execute = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    const result = await api.executePlan(sessionId, turnNumber);
    setBusy(false);
    apply2(result);
  };
  if (plan.stage === "generating") {
    return /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("div", { className: "mc-plan mc-plan-generating", role: "status", "aria-live": "polite", children: [
      /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("div", { className: "mc-plan-top", children: [
        /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("span", { className: "mc-plan-icon", children: /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("span", { className: "mc-plan-dot" }) }),
        /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("span", { className: "mc-plan-lead", children: t("plan.generating") })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("div", { className: "mc-plan-note", children: t("plan.generatingHint") })
    ] });
  }
  if (plan.stage === "ready") {
    return /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("div", { className: "mc-plan mc-plan-ready", role: "status", children: [
      /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("div", { className: "mc-plan-top", children: [
        /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("span", { className: "mc-plan-icon", children: /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(CheckIcon, { size: 18 }) }),
        /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("span", { className: "mc-plan-path-text", children: [
          /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("strong", { children: t("plan.readyLead") }),
          " ",
          plan.path
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("div", { className: "mc-plan-actions", children: [
          /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("button", { type: "button", className: "mc-btn mc-btn-primary", disabled: busy, onClick: execute, children: t("plan.yes") }),
          /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("button", { type: "button", className: "mc-btn", disabled: busy, onClick: dismiss, children: t("plan.close") })
        ] })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("div", { className: "mc-plan-lead", children: t("plan.executePrompt") }),
      error !== null && /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("div", { className: "mc-plan-error-text", role: "status", children: error })
    ] });
  }
  if (plan.stage === "error") {
    return /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("div", { className: "mc-plan mc-plan-error", role: "status", children: [
      /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("div", { className: "mc-plan-top", children: [
        /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("span", { className: "mc-plan-icon", style: { color: "var(--dsw-alias-state-error-primary)" }, children: /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(CloseIcon, { size: 17 }) }),
        /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("span", { className: "mc-plan-error-text", children: [
          t("plan.errorLead"),
          plan.error || ""
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("div", { className: "mc-plan-actions", children: [
          /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("button", { type: "button", className: "mc-btn mc-btn-primary", disabled: busy, onClick: generate, children: t("plan.retry") }),
          /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("button", { type: "button", className: "mc-btn", disabled: busy, onClick: dismiss, children: t("plan.close") })
        ] })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("div", { className: "mc-plan-top", children: /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(
        "input",
        {
          className: `mc-plan-path${error !== null ? " mc-invalid" : ""}`,
          "aria-label": t("plan.pathAria"),
          value: path,
          onChange: (event) => {
            setPath(event.target.value);
            setError(null);
          },
          placeholder: state?.defaultPlanDir ?? ""
        }
      ) }),
      error !== null && /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("div", { className: "mc-plan-error-text", role: "status", children: error })
    ] });
  }
  return /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("div", { className: "mc-plan", role: "status", children: [
    /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("div", { className: "mc-plan-top", children: [
      /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("span", { className: "mc-plan-icon", children: /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(PlanIcon, { size: 18 }) }),
      /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("span", { className: "mc-plan-lead", children: t("plan.promptLead") }),
      /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(
        "input",
        {
          className: `mc-plan-path${error !== null ? " mc-invalid" : ""}`,
          "aria-label": t("plan.pathAria"),
          value: path,
          onChange: (event) => {
            setPath(event.target.value);
            setError(null);
          },
          placeholder: state?.defaultPlanDir ?? ""
        }
      ),
      /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("div", { className: "mc-plan-actions", children: [
        /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("button", { type: "button", className: "mc-btn mc-btn-primary", disabled: busy, onClick: generate, children: t("plan.yes") }),
        /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("button", { type: "button", className: "mc-btn", disabled: busy, onClick: dismiss, children: t("plan.close") })
      ] })
    ] }),
    error !== null && /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("div", { className: "mc-plan-error-text", role: "status", children: error })
  ] });
}

// src/client/plan-dock.jsx
var import_jsx_runtime6 = require("react/jsx-runtime");
function ComposerDock({ sessionId }) {
  const target = sessionId ?? NEW_CONVERSATION_SESSION;
  (0, import_react7.useEffect)(() => {
    setFocusedSession(target);
    return () => clearFocusedSession(target);
  }, [target]);
  return null;
}
function PlanTurnTail({ sessionId, turn, t }) {
  const state = useMissionState(sessionId);
  const turnNumber = typeof turn === "object" && turn !== null ? turn.turn : void 0;
  if (!state || !Number.isInteger(turnNumber)) return null;
  if (!(state.plans ?? []).some((plan) => plan.turn === turnNumber)) return null;
  return /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(PlanPrompt, { sessionId, turnNumber, state, t }, turnNumber);
}

// src/client/inbox.jsx
var import_react8 = require("react");
var import_jsx_runtime7 = require("react/jsx-runtime");
function receivedTime(ts) {
  try {
    return new Date(ts).toLocaleString([], { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" });
  } catch {
    return "";
  }
}
function InboxForSession({ sessionId, t }) {
  const state = useMissionState(sessionId);
  const prefs = useMissionPrefs();
  const expanded = Boolean(prefs?.inboxExpanded);
  const setExpanded = (value) => {
    void patchPrefs({ inboxExpanded: value });
  };
  const inbox = state?.inbox ?? [];
  const unread = inbox.filter((message) => !message.read).length;
  (0, import_react8.useEffect)(() => {
    if (!expanded || unread === 0) return;
    let alive = true;
    api.readInbox(sessionId).then((result) => {
      if (alive && result.ok) applySnapshot(sessionId, result.value);
    }).catch(() => {
    });
    return () => {
      alive = false;
    };
  }, [expanded, unread, sessionId]);
  const ordered = (0, import_react8.useMemo)(() => [...inbox].sort((left, right) => (right.ts ?? 0) - (left.ts ?? 0)), [inbox]);
  const clear = async () => {
    const result = await api.clearInbox(sessionId);
    if (result.ok) applySnapshot(sessionId, result.value);
  };
  if (!expanded) {
    return /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("div", { className: "mc-root mc-inbox", children: /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("button", { type: "button", className: "mc-inbox-pill", "aria-label": `${t("inbox.title")} ${inbox.length}`, "aria-expanded": "false", onClick: () => setExpanded(true), children: [
      /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("span", { className: "mc-plan-icon", children: /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(BellIcon, { size: 16 }) }),
      /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("span", { children: t("inbox.title") }),
      /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("span", { className: "mc-inbox-count", children: inbox.length === 0 ? t("inbox.emptyShort") : t("inbox.badge", { count: inbox.length }) }),
      unread > 0 && /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("span", { className: "mc-inbox-unread", children: t("inbox.unread", { count: unread }) })
    ] }) });
  }
  return /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("div", { className: "mc-root mc-inbox", children: /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("div", { className: "mc-inbox-panel", role: "region", "aria-label": t("inbox.title"), children: [
    /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("div", { className: "mc-inbox-head", children: [
      /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("span", { className: "mc-inbox-title", children: [
        /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(BellIcon, { size: 15 }),
        t("inbox.title")
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("span", { className: "mc-inbox-unread", children: unread > 0 ? t("inbox.unread", { count: unread }) : "" }),
      /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("span", { className: "mc-spacer" }),
      /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("button", { type: "button", className: "mc-btn mc-btn-quiet mc-btn-icon", "aria-label": t("inbox.collapse"), onClick: () => setExpanded(false), children: /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(CloseIcon, { size: 15 }) })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("div", { className: "mc-inbox-body", children: [
      inbox.length === 0 && /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("div", { className: "mc-inbox-empty", children: t("inbox.empty") }),
      ordered.map((message) => /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("article", { className: `mc-inbox-message${message.read ? "" : " mc-unread"}`, children: [
        /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("div", { className: "mc-inbox-meta", children: [
          /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("span", { className: "mc-inbox-tag", children: message.meta?.fallback ? t("inbox.fallbackTag") : message.title || t("inbox.reportTag") }),
          /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("span", { className: "mc-inbox-time", children: receivedTime(message.ts) })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("div", { className: "mc-inbox-text", children: message.text })
      ] }, message.id))
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("div", { className: "mc-inbox-foot", children: /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("button", { type: "button", className: "mc-btn mc-btn-quiet", onClick: clear, children: t("inbox.clear") }) })
  ] }) });
}
function InboxOverlay({ t }) {
  const sessionId = useFocusedSession();
  if (!sessionId) return null;
  return /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(InboxForSession, { sessionId, t }, sessionId);
}

// src/client/locales.js
var NS = "mission-control";
var zh = {
  "permission.label": "\u4F1A\u8BDD\u6743\u9650",
  "permission.triggerAria": "\u4F1A\u8BDD\u6743\u9650\uFF1A{name}",
  "permission.answerOnly.name": "\u4F18\u5148\u56DE\u7B54",
  "permission.answerOnly.desc": "\u53EA\u4F9D\u636E\u6B64\u524D\u8FDB\u5C55\u4F5C\u7B54\uFF0C\u5C3D\u91CF\u4E0D\u8FD0\u884C\u547D\u4EE4\uFF0C\u4E0D\u4E3B\u52A8\u7EE7\u7EED\u4EFB\u52A1",
  "permission.planOnly.name": "\u4F18\u5148Plan",
  "permission.planOnly.desc": "\u53EA\u8BFB\u89C4\u5212\uFF0C\u4E0D\u4FEE\u6539\u6587\u4EF6\uFF1B\u786E\u8BA4\u540E\u53EF\u751F\u6210\u53EF\u6267\u884C Plan \u6587\u4EF6",
  "permission.readOnly.name": "\u4EC5\u53EF\u67E5\u770B",
  "permission.workspaceWrite.name": "\u5DE5\u4F5C\u533A\u5185\u4FEE\u6539",
  "permission.fullAccess.name": "\u5B8C\u5168\u6743\u9650",
  "permission.auto.name": "\u81EA\u52A8\u5BA1\u67E5",
  "permission.readOnly.desc": "\u53EA\u8BFB\u67E5\u770B\u4E0E\u641C\u7D22\uFF0C\u4E0D\u4FEE\u6539\u6587\u4EF6\u3002",
  "permission.workspaceWrite.desc": "\u53EF\u5728\u5DE5\u4F5C\u533A\u5185\u4FEE\u6539\u6587\u4EF6\uFF1B\u8D8A\u754C\u64CD\u4F5C\u9700\u5BA1\u6279\u3002",
  "permission.fullAccess.desc": "\u53EF\u8BFB\u5199\u5DE5\u4F5C\u533A\u5916\u7684\u6587\u4EF6\uFF0C\u4E14\u4E0D\u518D\u9010\u6B21\u5BA1\u6279\u3002",
  "permission.auto.desc": "\u7531\u5B9E\u9A8C\u6027\u81EA\u52A8\u5BA1\u67E5\u5668\u9010\u6B21\u5BA1\u67E5\u5DE5\u5177\u8C03\u7528\u3002",
  "permission.autoBadge": "EXP",
  "permission.newBadge": "NEW",
  "permission.fullAccess.confirmTitle": "\u542F\u7528\u5B8C\u5168\u6743\u9650\uFF1F",
  "permission.fullAccess.confirmDescription": "\u5B8C\u5168\u6743\u9650\u5141\u8BB8 Agent \u8BFB\u53D6\u548C\u4FEE\u6539\u5DE5\u4F5C\u533A\u5916\u7684\u6587\u4EF6\uFF0C\u5E76\u8DF3\u8FC7\u9010\u6B21\u5BA1\u6279\u3002\u4EC5\u5728\u4F60\u4FE1\u4EFB\u5F53\u524D\u4EFB\u52A1\u4E0E\u4EE3\u7801\u5E93\u65F6\u4F7F\u7528\u3002",
  "permission.auto.confirmTitle": "\u542F\u7528\u81EA\u52A8\u5BA1\u67E5\uFF1F",
  "permission.auto.confirmDescription": "\u81EA\u52A8\u5BA1\u67E5\u662F\u5B9E\u9A8C\u6027\u529F\u80FD\uFF1A\u6BCF\u6B21\u5DE5\u5177\u8C03\u7528\u7531\u81EA\u52A8\u5BA1\u67E5\u5668\u5224\u65AD\uFF0C\u53EF\u80FD\u4ECD\u6709\u8BEF\u5224\u3002\u8BF7\u786E\u8BA4\u4F60\u4E86\u89E3\u98CE\u9669\u3002",
  "permission.confirm.ack": "\u6211\u5DF2\u4E86\u89E3\u4E0A\u8FF0\u98CE\u9669\uFF0C\u5E76\u613F\u610F\u7EE7\u7EED",
  "permission.confirm.enable": "\u786E\u8BA4\u542F\u7528",
  "permission.confirm.cancel": "\u53D6\u6D88",
  "permission.switching": "\u6B63\u5728\u5207\u6362\u2026",
  "permission.error": "\u5207\u6362\u5931\u8D25\uFF1A{message}",
  "permission.mode.answer-only": "\u4F18\u5148\u56DE\u7B54",
  "permission.mode.plan-only": "\u4F18\u5148Plan",
  "permission.mode.standard": "\u6807\u51C6",
  "mc.title": "\u4EFB\u52A1\u6307\u6325\u53F0",
  "mc.configure": "\u4EFB\u52A1\u8282\u594F",
  "mc.status.idle": "\u672A\u8BBE\u7F6E\u4EFB\u52A1\u8282\u594F",
  "mc.status.armed": "\u5DF2\u5C31\u7EEA \xB7 \u53D1\u9001\u6D88\u606F\u540E\u5F00\u59CB\u8BA1\u65F6",
  "mc.status.running": "\u6267\u884C\u4E2D",
  "mc.status.ended": "\u5DF2\u5230\u65F6\u7ED3\u675F",
  "mc.status.stopped": "\u672A\u542F\u52A8",
  "mc.status.paused": "\u5DF2\u6682\u505C \xB7 \u7EE7\u7EED\u540E\u6062\u590D\u8BA1\u65F6",
  "mc.status.off": "\u4EFB\u52A1\u8282\u594F\u5DF2\u5173\u95ED",
  "mc.switch": "\u4EFB\u52A1\u8282\u594F\u5F00\u5173",
  "mc.chip.paused": "\u8BA1\u65F6\u5DF2\u6682\u505C",
  "mc.expand": "\u5C55\u5F00",
  "mc.collapse": "\u6536\u8D77",
  "mc.cancelTask": "\u53D6\u6D88\u4EFB\u52A1",
  "mc.canceling": "\u6B63\u5728\u53D6\u6D88\u2026",
  "mc.cancelFailed": "\u53D6\u6D88\u5931\u8D25\uFF1A{message}",
  "mc.toggleFailed": "\u5207\u6362\u4EFB\u52A1\u8282\u594F\u5931\u8D25\uFF1A{message}",
  "mc.chip.limit": "\u9650\u65F6 {value}",
  "mc.chip.reminders": "\u63D0\u9192 {count} \u6761",
  "mc.chip.end": "\u5B9A\u65F6\u7ED3\u675F {value}",
  "mc.chip.endNoValue": "\u5B9A\u65F6\u7ED3\u675F",
  "mc.chip.report": "\u6C47\u62A5 {value}",
  "mc.chip.limitHit": "\u5DF2\u5230\u9650\u65F6",
  "mc.chip.next": "\u4E0B\u6B21 {time}",
  "mc.preset.current": "\u5F53\u524D\u9884\u8BBE\uFF1A{name}",
  "mc.preset.none": "\u65E0\u9884\u8BBE",
  "mc.countdown.remaining": "\u5269\u4F59 {time}",
  "mc.countdown.overdue": "\u5DF2\u8D85\u65F6 {time}",
  "mc.countdown.toEnd": "\u8DDD\u7ED3\u675F {time}",
  "mc.retryLabel": "\u91CD\u8BD5",
  "mc.excerpt": "\u2026",
  "plan.promptLead": "\u662F\u5426\u751F\u6210\u8BE6\u7EC6\u53EF\u6267\u884C Plan \u5230",
  "plan.pathAria": "Plan \u4FDD\u5B58\u8DEF\u5F84",
  "plan.yes": "\u662F",
  "plan.close": "\u5173\u95ED",
  "plan.sending": "\u6B63\u5728\u53D1\u9001\u751F\u6210\u8BF7\u6C42\u2026",
  "plan.generating": "\u6B63\u5728\u751F\u6210\u8BE6\u7EC6 Plan\u2026",
  "plan.generatingHint": "\u6A21\u578B\u5728\u5199\u8BE6\u7EC6 Plan\uFF0C\u5B8C\u6210\u540E\u4F1A\u5728\u8FD9\u91CC\u63D0\u793A\uFF1B\u65E0\u9700\u7B49\u5F85\u3002",
  "plan.readyLead": "Plan \u5DF2\u751F\u6210\uFF1A",
  "plan.executePrompt": "\u662F\u5426\u6309 Plan \u6267\u884C\uFF1F\uFF08\u4F60\u4E5F\u53EF\u4EE5\u5F00\u65B0\u4F1A\u8BDD\u6267\u884C\uFF09",
  "plan.errorLead": "Plan \u751F\u6210\u5931\u8D25\uFF1A",
  "plan.errorStage": "Plan \u751F\u6210\u672A\u5B8C\u6210\uFF1A",
  "plan.defaultPathMissing": "\uFF08\u5F53\u524D\u4F1A\u8BDD\u6CA1\u6709\u5DE5\u4F5C\u76EE\u5F55\uFF0C\u8BF7\u624B\u52A8\u8F93\u5165\u8DEF\u5F84\uFF09",
  "plan.emptyPath": "\u8DEF\u5F84\u65E0\u6548\uFF1A\u8BF7\u586B\u5199 Plan \u4FDD\u5B58\u8DEF\u5F84",
  "plan.requestSent": "\u5DF2\u53D1\u9001\u751F\u6210 Plan \u7684\u6D88\u606F",
  "plan.executed": "\u5DF2\u53D1\u9001\u6267\u884C\u6D88\u606F\uFF0C\u5DF2\u6062\u590D\u53EF\u5199\u6743\u9650\u3002",
  "plan.dismissed": "\u5DF2\u5173\u95ED",
  "plan.retry": "\u91CD\u8BD5",
  "plan.fileTag": "Plan \u6587\u4EF6",
  "panel.subtitle": "\u805A\u5408\u7BA1\u7406\uFF1A\u4EFB\u52A1\u9650\u65F6\u3001\u5B9A\u65F6\u63D0\u9192\u3001\u5B9A\u65F6\u7ED3\u675F\u3001\u5B9A\u65F6\u6C47\u62A5\u3002",
  "panel.presets": "\u57FA\u672C\u9884\u8BBE",
  "panel.preset.focus60": "\u4E13\u6CE8",
  "panel.preset.sprint25": "\u77ED\u4EFB\u52A1",
  "panel.preset.report30": "\u4EC5\u6C47\u62A5",
  "panel.preset.clear": "\u6E05\u7A7A",
  "panel.preset.none": "\u65E0\u9884\u8BBE\uFF08\u4E0D\u4FDD\u5B58\uFF09",
  "panel.clear": "\u6E05\u7A7A",
  "panel.preset.add": "\u65B0\u589E\u9884\u8BBE",
  "panel.preset.save": "\u4FDD\u5B58\u4E3A\u9884\u8BBE",
  "panel.preset.cancel": "\u53D6\u6D88",
  "panel.preset.namePlaceholder": "\u9884\u8BBE\u540D\u79F0",
  "panel.preset.delete": "\u5220\u9664\u9884\u8BBE",
  "panel.preset.saveOk": "\u5DF2\u4FDD\u5B58\u5230\u6211\u7684\u9884\u8BBE",
  "panel.preset.update": "\u4FDD\u5B58\u4FEE\u6539",
  "panel.preset.updateHint": "\u628A\u5F53\u524D\u6539\u52A8\u7684\u5B57\u6BB5\u5199\u56DE\u9009\u4E2D\u7684\u9884\u8BBE",
  "panel.preset.updated": "\u5DF2\u4FDD\u5B58\u4FEE\u6539",
  "panel.preset.nameRequired": "\u8BF7\u586B\u5199\u9884\u8BBE\u540D\u79F0",
  "panel.limit.title": "\u4EFB\u52A1\u9650\u65F6",
  "panel.limit.enable": "\u542F\u7528\u4EFB\u52A1\u9650\u65F6",
  "panel.limit.hint": "\u5230\u70B9\u4F1A\u63D0\u9192 Agent \u5E76\u5411\u7528\u6237\u9884\u8B66\uFF08\u53EA\u662F\u63D0\u9192\uFF0C\u4E0D\u662F\u786C\u6027\u7EA6\u675F\uFF09\u3002\u5148\u6309\u63D0\u793A\u8BCD\u5224\u96BE\u5EA6\uFF0C\u660E\u663E\u6765\u4E0D\u53CA\u65F6\u4F1A\u5728\u52A8\u624B\u524D\u76F4\u63A5\u63D0\u9192\u3002",
  "panel.duration": "\u6309\u65F6\u957F",
  "panel.deadline": "\u622A\u6B62\u65F6\u95F4",
  "panel.minutes": "\u5206\u949F",
  "panel.end.title": "\u4EFB\u52A1\u5B9A\u65F6\u7ED3\u675F",
  "panel.end.enable": "\u542F\u7528\u5B9A\u65F6\u7ED3\u675F",
  "panel.end.hint": "\u5230\u70B9\u76F4\u63A5\u7EC8\u6B62\u5F53\u524D\u4EFB\u52A1\uFF0C\u4E0D\u53D1\u6D88\u606F\u3001\u4E0D\u4FEE\u6539\u63D0\u793A\u8BCD\u3002",
  "panel.reminders.title": "\u4EFB\u52A1\u5B9A\u65F6\u63D0\u9192",
  "panel.reminders.add": "\u6DFB\u52A0\u63D0\u9192",
  "panel.reminders.empty": "\u8FD8\u6CA1\u6709\u63D0\u9192\u3002\u53EF\u6DFB\u52A0\u300C\u9650\u65F6\u524D\u300D\u300C\u9650\u65F6\u540E\u300D\u300C\u5F00\u59CB\u540E\u300D\u63D0\u9192\u3002",
  "panel.reminder.before-limit": "\u9650\u65F6\u524D",
  "panel.reminder.after-limit": "\u9650\u65F6\u540E",
  "panel.reminder.after-start": "\u5F00\u59CB\u540E",
  "panel.reminder.minutes": "\u5206\u949F",
  "panel.reminder.messagePlaceholder": "\u63D0\u9192\u5185\u5BB9\uFF0C\u53EF\u7528 {remaining} {over} {elapsed} {limit}",
  "panel.reminder.remove": "\u79FB\u9664",
  "panel.reminder.defaultText": "\u5F53\u524D\u4EFB\u52A1\u82B1\u8D39\u65F6\u95F4\u8F83\u957F\uFF0C\u6211\u7ED9\u4F60\u9884\u7559\u7684\u65F6\u95F4\u8FD8\u5269{remaining}\uFF0C\u8BF7\u5C3D\u5FEB\u5B8C\u6210\u3002",
  "panel.report.title": "\u4EFB\u52A1\u5B9A\u65F6\u6C47\u62A5",
  "panel.report.enable": "\u542F\u7528\u5B9A\u65F6\u6C47\u62A5",
  "panel.report.hint": "\u4E0D\u6253\u65AD\u4EFB\u52A1\uFF1A\u901A\u8FC7 mission_control_report \u5199\u5165\u53F3\u4E0B\u89D2\u5BF9\u8BDD\u6536\u4EF6\u7BB1\uFF0C\u968F\u540E\u7EE7\u7EED\u4EFB\u52A1\u3002",
  "panel.report.once": "\u4E00\u6B21",
  "panel.report.interval": "\u6BCF\u9694",
  "panel.report.first": "\u9996\u6B21\u6C47\u62A5",
  "panel.report.every": "\u6BCF\u9694",
  "panel.apply": "\u5E94\u7528",
  "panel.applying": "\u5E94\u7528\u4E2D\u2026",
  "panel.stop": "\u505C\u7528\u5E76\u6E05\u9664",
  "panel.reset": "\u91CD\u7F6E",
  "panel.remember": "\u4F1A\u8BB0\u4F4F\u4E0A\u6B21\u53D1\u9001\u524D\u7684\u9009\u62E9",
  "panel.saved": "\u5DF2\u5E94\u7528\u4EFB\u52A1\u8282\u594F",
  "panel.stopped": "\u5DF2\u505C\u7528\u4EFB\u52A1\u8282\u594F",
  "panel.appliedArmed": "\u5DF2\u5C31\u7EEA\uFF1A\u53D1\u9001\u6D88\u606F\u540E\u5F00\u59CB\u8BA1\u65F6",
  "panel.error": "\u5E94\u7528\u5931\u8D25\uFF1A{message}",
  "panel.close": "\u5173\u95ED\u8BBE\u7F6E",
  "panel.invalidNumber": "\u8BF7\u586B\u5199\u6709\u6548\u7684\u65F6\u95F4\u6570\u503C",
  "inbox.title": "\u5BF9\u8BDD\u6536\u4EF6\u7BB1",
  "inbox.badge": "{count}",
  "inbox.emptyShort": "\u7A7A",
  "inbox.unread": "{count} \u6761\u672A\u8BFB",
  "inbox.empty": "\u8FD8\u6CA1\u6709\u6C47\u62A5\u3002\u5B9A\u65F6\u6C47\u62A5\u4F1A\u51FA\u73B0\u5728\u8FD9\u91CC\u3002",
  "inbox.collapse": "\u6536\u8D77",
  "inbox.expand": "\u5C55\u5F00",
  "inbox.clear": "\u6E05\u7A7A",
  "inbox.markRead": "\u5168\u90E8\u5DF2\u8BFB",
  "inbox.reportTag": "\u8FDB\u5EA6\u6C47\u62A5",
  "inbox.fallbackTag": "\u8FDB\u5EA6\u6C47\u62A5 \xB7 \u81EA\u52A8\u6536\u5F55",
  "inbox.you": "\u6536\u4EF6\u7BB1"
};
var en = {
  "permission.label": "Session permissions",
  "permission.triggerAria": "Session permissions: {name}",
  "permission.answerOnly.name": "Answer first",
  "permission.answerOnly.desc": "Answer from prior progress only; avoid commands and never continue the task by yourself",
  "permission.planOnly.name": "Plan first",
  "permission.planOnly.desc": "Read-only planning; never modifies files; confirms an executable Plan file",
  "permission.readOnly.name": "Read only",
  "permission.workspaceWrite.name": "Workspace write",
  "permission.fullAccess.name": "Full access",
  "permission.auto.name": "Auto review",
  "permission.readOnly.desc": "Inspect only; no file changes.",
  "permission.workspaceWrite.desc": "Edit inside the workspace; wider actions need approval.",
  "permission.fullAccess.desc": "Read and write outside the workspace without per-call approval.",
  "permission.auto.desc": "An experimental reviewer checks every tool call.",
  "permission.autoBadge": "EXP",
  "permission.newBadge": "NEW",
  "permission.fullAccess.confirmTitle": "Enable full access?",
  "permission.fullAccess.confirmDescription": "Full access lets the agent read and change files outside the workspace and skips per-call approval. Use it only when you trust this task and codebase.",
  "permission.auto.confirmTitle": "Enable Auto review?",
  "permission.auto.confirmDescription": "Auto review is experimental: a reviewer judges every tool call and can still be wrong. Confirm that you understand the risk.",
  "permission.confirm.ack": "I understand the risk and want to continue",
  "permission.confirm.enable": "Enable",
  "permission.confirm.cancel": "Cancel",
  "permission.switching": "Switching\u2026",
  "permission.error": "Could not switch: {message}",
  "permission.mode.answer-only": "Answer first",
  "permission.mode.plan-only": "Plan first",
  "permission.mode.standard": "Standard",
  "mc.title": "Mission Control",
  "mc.configure": "Task rhythm",
  "mc.status.idle": "No task rhythm",
  "mc.status.armed": "Ready \xB7 timing starts with your next message",
  "mc.status.running": "Running",
  "mc.status.ended": "Ended on time",
  "mc.status.stopped": "Not started",
  "mc.status.paused": "Paused \xB7 resumes when you continue",
  "mc.status.off": "Task rhythm off",
  "mc.switch": "Task rhythm switch",
  "mc.chip.paused": "Timer paused",
  "mc.expand": "Expand",
  "mc.collapse": "Collapse",
  "mc.cancelTask": "Cancel task",
  "mc.canceling": "Cancelling\u2026",
  "mc.cancelFailed": "Cancel failed: {message}",
  "mc.toggleFailed": "Could not toggle the task rhythm: {message}",
  "mc.chip.limit": "Limit {value}",
  "mc.chip.reminders": "Reminders {count}",
  "mc.chip.end": "End {value}",
  "mc.chip.endNoValue": "Timed end",
  "mc.chip.report": "Report {value}",
  "mc.chip.limitHit": "Limit reached",
  "mc.chip.next": "Next {time}",
  "mc.preset.current": "Preset: {name}",
  "mc.preset.none": "No preset",
  "mc.countdown.remaining": "{time} left",
  "mc.countdown.overdue": "{time} over",
  "mc.countdown.toEnd": "{time} to end",
  "mc.retryLabel": "Retry",
  "mc.excerpt": "\u2026",
  "plan.promptLead": "Generate a detailed executable Plan into",
  "plan.pathAria": "Plan destination path",
  "plan.yes": "Yes",
  "plan.close": "Close",
  "plan.sending": "Sending the request\u2026",
  "plan.generating": "Writing the detailed Plan\u2026",
  "plan.generatingHint": "The model is writing; this spot will update when the file is ready.",
  "plan.readyLead": "Plan created:",
  "plan.executePrompt": "Execute this Plan? (You can also do it in a new session)",
  "plan.errorLead": "Plan generation failed: ",
  "plan.errorStage": "Plan generation did not finish: ",
  "plan.defaultPathMissing": " (This session has no working directory; type a path.)",
  "plan.emptyPath": "Invalid path: enter a destination for the Plan",
  "plan.requestSent": "Plan request sent",
  "plan.executed": "Execution message sent; write permission restored.",
  "plan.dismissed": "Closed",
  "plan.retry": "Retry",
  "plan.fileTag": "Plan file",
  "panel.subtitle": "One place for the time limit, reminders, timed end, and scheduled reports.",
  "panel.presets": "Presets",
  "panel.preset.focus60": "Focus",
  "panel.preset.sprint25": "Sprint",
  "panel.preset.report30": "Reports only",
  "panel.preset.clear": "Clear",
  "panel.preset.none": "No preset (not saved)",
  "panel.preset.add": "New preset",
  "panel.preset.save": "Save preset",
  "panel.preset.cancel": "Cancel",
  "panel.preset.namePlaceholder": "Preset name",
  "panel.preset.delete": "Delete preset",
  "panel.preset.saveOk": "Saved to My presets",
  "panel.preset.update": "Save changes",
  "panel.preset.updateHint": "Write the current edits back to the selected preset",
  "panel.preset.updated": "Changes saved",
  "panel.preset.nameRequired": "Enter a preset name",
  "panel.limit.title": "Task time limit",
  "panel.limit.enable": "Enable time limit",
  "panel.limit.hint": "A time-limit reminder, not a hard constraint. It first estimates difficulty from your prompt and warns before acting when it looks impossible.",
  "panel.duration": "Duration",
  "panel.deadline": "Deadline",
  "panel.minutes": "minutes",
  "panel.end.title": "Timed end",
  "panel.end.enable": "Enable timed end",
  "panel.end.hint": "Terminates the task at the selected time. No message, no prompt change.",
  "panel.reminders.title": "Timed reminders",
  "panel.reminders.add": "Add reminder",
  "panel.reminders.empty": "No reminders yet. Add one before the limit, after the limit, or after start.",
  "panel.reminder.before-limit": "Before limit",
  "panel.reminder.after-limit": "After limit",
  "panel.reminder.after-start": "After start",
  "panel.reminder.minutes": "min",
  "panel.reminder.messagePlaceholder": "Message; supports {remaining} {over} {elapsed} {limit}",
  "panel.reminder.remove": "Remove",
  "panel.reminder.defaultText": "This task is taking longer than planned. You have {remaining} left in your budget \u2014 please wrap up soon.",
  "panel.report.title": "Scheduled progress report",
  "panel.report.enable": "Enable scheduled reports",
  "panel.report.hint": "Does not interrupt the task: writes to the bottom-right inbox via mission_control_report, then continues.",
  "panel.report.once": "Once",
  "panel.report.interval": "Every",
  "panel.report.first": "First report",
  "panel.report.every": "every",
  "panel.apply": "Apply",
  "panel.applying": "Applying\u2026",
  "panel.stop": "Stop and clear",
  "panel.reset": "Reset",
  "panel.remember": "Remembers your last pre-send choices",
  "panel.saved": "Task rhythm applied",
  "panel.stopped": "Task rhythm cleared",
  "panel.appliedArmed": "Ready: timing starts with your next message",
  "panel.error": "Could not apply: {message}",
  "panel.close": "Close settings",
  "panel.invalidNumber": "Enter a valid number of minutes",
  "inbox.title": "Conversation inbox",
  "inbox.badge": "{count}",
  "inbox.emptyShort": "Empty",
  "inbox.unread": "{count} unread",
  "inbox.empty": "No reports yet. Scheduled reports will appear here.",
  "inbox.collapse": "Collapse",
  "inbox.expand": "Expand",
  "inbox.clear": "Clear",
  "inbox.markRead": "Mark all read",
  "inbox.reportTag": "Progress report",
  "inbox.fallbackTag": "Progress report \xB7 auto captured",
  "inbox.you": "Inbox"
};

// src/client/styles.js
var CSS = `
.mc-root, .mc-root * { box-sizing: border-box; }
.mc-root button, .mc-root input, .mc-root select, .mc-root textarea { font: inherit; }
.mc-root button { -webkit-tap-highlight-color: transparent; }
.mc-sr-only { position:absolute; width:1px; height:1px; padding:0; margin:-1px; overflow:hidden; clip:rect(0,0,0,0); white-space:nowrap; border:0; }

/* ---------- permission trigger and menu ---------- */
.mc-perm-trigger { display:inline-flex; align-items:center; gap:5px; min-width:0; max-width:230px; height:28px; padding:0 5px 0 10px; border:none; border-radius:8px; background:transparent; color:var(--dsw-alias-label-secondary); font-size:13px; line-height:20px; font-weight:500; cursor:pointer; }
.mc-perm-trigger:hover:not(:disabled) { background:var(--dsw-alias-bg-layer-2); }
.mc-perm-trigger:focus-visible { outline:2px solid var(--dsw-alias-brand-primary); outline-offset:1px; }
.mc-perm-trigger:disabled { color:var(--dsw-alias-label-secondary); opacity:.55; cursor:default; }
.mc-perm-trigger.mc-custom { color:var(--dsw-alias-label-primary); }
.mc-perm-trigger-icon { display:inline-flex; flex:0 0 auto; }
.mc-perm-trigger-label { min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.mc-perm-chevron { display:inline-flex; flex:0 0 auto; color:var(--dsw-alias-label-secondary); transition:transform 120ms ease; }
.mc-perm-chevron.mc-open { transform:rotate(180deg); }
.mc-perm-menu { position:fixed; z-index:10050; min-width:300px; width:340px; max-width:calc(100vw - 16px); max-height:min(70vh,560px); overflow:auto; padding:6px; border:1px solid var(--dsw-alias-border-l1); border-radius:14px; background:var(--dsw-alias-bg-overlay); box-shadow:0 16px 44px rgba(0,0,0,.32); color:var(--dsw-alias-label-primary); }
.mc-perm-menu-title { padding:6px 10px 4px; font-size:11px; font-weight:600; letter-spacing:.06em; text-transform:uppercase; color:var(--dsw-alias-label-secondary); }
.mc-perm-item { display:flex; align-items:flex-start; gap:10px; width:100%; padding:8px 10px; border:1px solid transparent; border-radius:10px; background:transparent; color:var(--dsw-alias-label-primary); text-align:left; cursor:pointer; }
.mc-perm-item:hover:not(:disabled), .mc-perm-item:focus-visible { background:var(--dsw-alias-bg-layer-2); outline:none; }
.mc-perm-item[aria-checked="true"] { border-color:var(--dsw-alias-border-l2); background:var(--dsw-alias-bg-layer-2); }
.mc-perm-item-icon { display:inline-flex; flex:0 0 auto; width:22px; height:22px; align-items:center; justify-content:center; color:var(--dsw-alias-label-secondary); }
.mc-perm-item[data-custom="true"] .mc-perm-item-icon { color:var(--dsw-alias-brand-primary); }
.mc-perm-item-body { flex:1; min-width:0; display:flex; flex-direction:column; gap:1px; }
.mc-perm-item-title { display:flex; align-items:center; gap:6px; font-size:13px; line-height:19px; font-weight:600; }
.mc-perm-item-desc { font-size:11px; line-height:16px; color:var(--dsw-alias-label-secondary); }
.mc-perm-badge { font-size:8px; line-height:11px; letter-spacing:.3px; font-weight:600; color:var(--dsw-alias-label-secondary); border:1px solid var(--dsw-alias-border-l1); border-radius:4px; padding:0 3px; }
.mc-perm-badge-new { color:var(--dsw-alias-brand-primary); border-color:var(--dsw-alias-brand-primary); }
.mc-perm-check { flex:0 0 auto; display:inline-flex; align-items:center; color:var(--dsw-alias-brand-primary); }
.mc-perm-divider { height:1px; margin:5px 8px; background:var(--dsw-alias-border-l1); }
.mc-perm-error { padding:4px 10px 6px; color:var(--dsw-alias-state-error-primary); font-size:11px; white-space:pre-wrap; }

/* ---------- shared buttons / modal ---------- */
.mc-btn { display:inline-flex; align-items:center; justify-content:center; gap:5px; min-height:29px; padding:0 10px; border:1px solid var(--dsw-alias-border-l1); border-radius:8px; background:var(--dsw-alias-bg-layer-1); color:var(--dsw-alias-label-primary); font-size:12px; line-height:18px; cursor:pointer; white-space:nowrap; }
.mc-btn:hover:not(:disabled) { background:var(--dsw-alias-bg-layer-2); }
.mc-btn:focus-visible { outline:2px solid var(--dsw-alias-brand-primary); outline-offset:1px; }
.mc-btn:disabled { opacity:.5; cursor:default; }
.mc-btn-primary { border-color:var(--dsw-alias-brand-primary); background:var(--dsw-alias-brand-primary); color:var(--dsw-alias-bg-base); font-weight:600; }
.mc-btn-primary:hover:not(:disabled) { filter:brightness(1.08); background:var(--dsw-alias-brand-primary); }
.mc-btn-danger { color:var(--dsw-alias-state-error-primary); }
.mc-btn-quiet { border-color:transparent; background:transparent; color:var(--dsw-alias-label-secondary); padding:0 6px; }
.mc-btn-icon { min-width:26px; padding:0 5px; }

.mc-modal-backdrop { position:fixed; inset:0; z-index:10070; display:flex; align-items:center; justify-content:center; padding:18px; background:rgba(0,0,0,.45); }
.mc-modal { width:min(440px,100%); border:1px solid var(--dsw-alias-border-l2); border-radius:16px; background:var(--dsw-alias-bg-overlay); color:var(--dsw-alias-label-primary); padding:18px; box-shadow:0 20px 70px rgba(0,0,0,.4); }
.mc-modal h3 { margin:0 0 8px; font-size:17px; }
.mc-modal p { margin:0 0 12px; font-size:13px; line-height:20px; color:var(--dsw-alias-label-secondary); }
.mc-modal-check { display:flex; align-items:flex-start; gap:8px; font-size:12px; line-height:18px; color:var(--dsw-alias-label-primary); margin:10px 0 16px; }
.mc-modal-actions { display:flex; justify-content:flex-end; gap:8px; }

/* ---------- mission dock ---------- */
.mc-dock { display:flex; flex-direction:column; gap:8px; width:100%; margin:0 auto 4px; color:var(--dsw-alias-label-primary); font-size:12px; line-height:18px; }
.mc-dock-pad { padding:0 4px; }
.mc-bar { display:flex; align-items:center; gap:6px; flex-wrap:wrap; min-height:30px; }
.mc-brand { display:inline-flex; align-items:center; gap:5px; color:var(--dsw-alias-label-secondary); font-size:11px; font-weight:700; letter-spacing:.04em; margin-right:2px; white-space:nowrap; }
.mc-brand .mc-brand-icon { display:inline-flex; color:var(--dsw-alias-brand-primary); }
.mc-status-dot { display:inline-block; width:7px; height:7px; border-radius:50%; background:var(--dsw-alias-state-idle-primary); flex:0 0 auto; }
.mc-status-dot.mc-running { background:var(--dsw-alias-state-success-primary); box-shadow:0 0 0 3px color-mix(in srgb, var(--dsw-alias-state-success-primary) 18%, transparent); }
.mc-status-dot.mc-armed { background:var(--dsw-alias-state-warn-primary); }
.mc-status-dot.mc-ended { background:var(--dsw-alias-label-secondary); }
.mc-status-text { color:var(--dsw-alias-label-secondary); font-size:11px; }
.mc-chip { display:inline-flex; align-items:center; gap:4px; border:1px solid var(--dsw-alias-border-l1); border-radius:999px; background:var(--dsw-alias-bg-layer-1); color:var(--dsw-alias-label-secondary); padding:1px 8px; font-size:10px; line-height:17px; white-space:nowrap; }
.mc-chip.mc-chip-strong { color:var(--dsw-alias-label-primary); border-color:var(--dsw-alias-border-l2); }
.mc-chip.mc-chip-warn { color:var(--dsw-alias-state-warn-primary); border-color:var(--dsw-alias-state-warn-primary); }
.mc-chip.mc-chip-error { color:var(--dsw-alias-state-error-primary); border-color:var(--dsw-alias-state-error-primary); }
.mc-spacer { flex:1 1 auto; }
.mc-trigger { display:inline-flex; align-items:center; gap:4px; height:26px; padding:0 8px; border:1px solid var(--dsw-alias-border-l1); border-radius:8px; background:var(--dsw-alias-bg-layer-1); color:var(--dsw-alias-label-secondary); font-size:11px; cursor:pointer; white-space:nowrap; }
.mc-trigger:hover, .mc-trigger:focus-visible { background:var(--dsw-alias-bg-layer-2); color:var(--dsw-alias-label-primary); outline:none; }
.mc-trigger.mc-open { border-color:var(--dsw-alias-brand-primary); color:var(--dsw-alias-label-primary); }

/* ---------- Plan prompt ---------- */
.mc-plan { border:1px solid var(--dsw-alias-border-l1); border-radius:14px; background:var(--dsw-alias-bg-layer-1); padding:10px 12px; display:flex; flex-direction:column; gap:7px; box-shadow:0 4px 18px rgba(0,0,0,.08); }
.mc-plan.mc-plan-ready { border-color:color-mix(in srgb, var(--dsw-alias-brand-primary) 60%, var(--dsw-alias-border-l1)); }
.mc-plan.mc-plan-error { border-color:var(--dsw-alias-state-error-primary); }
.mc-plan-top { display:flex; align-items:center; flex-wrap:wrap; gap:8px; }
.mc-plan-icon { display:inline-flex; color:var(--dsw-alias-brand-primary); flex:0 0 auto; }
.mc-plan-lead { font-weight:600; color:var(--dsw-alias-label-primary); }
.mc-plan-path { flex:1 1 240px; min-width:180px; height:28px; padding:0 8px; border:1px solid var(--dsw-alias-border-l1); border-radius:7px; background:var(--dsw-alias-bg-base); color:var(--dsw-alias-label-primary); font-size:12px; outline:none; }
.mc-plan-path:focus { border-color:var(--dsw-alias-brand-primary); box-shadow:0 0 0 2px color-mix(in srgb, var(--dsw-alias-brand-primary) 20%, transparent); }
.mc-plan-path.mc-invalid { border-color:var(--dsw-alias-state-error-primary); }
.mc-plan-actions { display:flex; align-items:center; gap:6px; margin-left:auto; }
.mc-plan-note { color:var(--dsw-alias-label-secondary); font-size:11px; }
.mc-plan-error-text { color:var(--dsw-alias-state-error-primary); font-size:12px; white-space:pre-wrap; }
.mc-plan-path-text { color:var(--dsw-alias-label-secondary); font-size:12px; overflow-wrap:anywhere; }
.mc-plan-path-text strong { color:var(--dsw-alias-label-primary); font-weight:600; }
.mc-plan-dot { display:inline-block; width:7px; height:7px; border-radius:50%; background:var(--dsw-alias-brand-primary); margin-right:5px; animation:mc-pulse 1.2s ease-in-out infinite; }
@keyframes mc-pulse { 0%,100% { opacity:.35; transform:scale(.8); } 50% { opacity:1; transform:scale(1.15); } }
@media (prefers-reduced-motion: reduce) { .mc-plan-dot { animation:none; } }

/* ---------- task rhythm panel ---------- */
.mc-panel { position:fixed; z-index:10040; display:flex; flex-direction:column; max-height:min(78vh, 700px); border:1px solid var(--dsw-alias-border-l2); border-radius:18px; background:var(--dsw-alias-bg-overlay); color:var(--dsw-alias-label-primary); box-shadow:0 22px 80px rgba(0,0,0,.38); overflow:hidden; }
.mc-panel-head { display:flex; align-items:flex-start; gap:8px; padding:15px 16px 11px; border-bottom:1px solid var(--dsw-alias-border-l1); }
.mc-panel-head-main { flex:1; min-width:0; }
.mc-panel-title { display:flex; align-items:center; gap:7px; font-size:15px; font-weight:700; margin:0; }
.mc-panel-title .mc-plan-icon { color:var(--dsw-alias-brand-primary); }
.mc-panel-sub { margin:4px 0 0; color:var(--dsw-alias-label-secondary); font-size:11px; line-height:16px; }
.mc-panel-scroll { padding:12px 16px 6px; overflow:auto; display:flex; flex-direction:column; gap:12px; }
.mc-presets { display:flex; flex-wrap:wrap; gap:5px; align-items:center; }
.mc-preset { padding:3px 9px; border:1px solid var(--dsw-alias-border-l1); border-radius:999px; background:var(--dsw-alias-bg-layer-1); color:var(--dsw-alias-label-secondary); font-size:11px; cursor:pointer; }
.mc-preset:hover { background:var(--dsw-alias-bg-layer-2); color:var(--dsw-alias-label-primary); }
.mc-preset.mc-selected { border-color:var(--dsw-alias-brand-primary); color:var(--dsw-alias-label-primary); }
.mc-section { border:1px solid var(--dsw-alias-border-l1); border-radius:12px; background:var(--dsw-alias-bg-layer-1); padding:10px 11px; display:flex; flex-direction:column; gap:8px; }
.mc-section-head { display:flex; align-items:center; gap:7px; }
.mc-section-title { font-size:12px; font-weight:700; color:var(--dsw-alias-label-primary); }
.mc-section-hint { font-size:11px; line-height:16px; color:var(--dsw-alias-label-secondary); margin:0; }
.mc-label-toggle { display:inline-flex; align-items:center; gap:5px; cursor:pointer; font-size:12px; font-weight:600; color:var(--dsw-alias-label-primary); }
.mc-label-toggle input { width:14px; height:14px; accent-color:var(--dsw-alias-brand-primary); margin:0; }
.mc-field-row { display:flex; align-items:center; gap:7px; flex-wrap:wrap; font-size:12px; }
.mc-radio { display:inline-flex; align-items:center; gap:4px; cursor:pointer; color:var(--dsw-alias-label-secondary); font-size:12px; }
.mc-radio input { accent-color:var(--dsw-alias-brand-primary); margin:0; width:13px; height:13px; }
.mc-input, .mc-select, .mc-textarea { border:1px solid var(--dsw-alias-border-l1); border-radius:6px; background:var(--dsw-alias-bg-base); color:var(--dsw-alias-label-primary); outline:none; }
.mc-input:focus, .mc-select:focus, .mc-textarea:focus { border-color:var(--dsw-alias-brand-primary); }
.mc-input, .mc-select { height:27px; padding:0 6px; font-size:12px; }
.mc-input[type="number"] { width:88px; }
.mc-reminder-top .mc-input[type="number"] { width:82px; }
.mc-input[type="datetime-local"] { color-scheme:dark; min-width:174px; }
:root[data-theme="light"] .mc-input[type="datetime-local"] { color-scheme:light; }
.mc-textarea { width:100%; min-height:32px; padding:5px 6px; resize:vertical; font-size:11px; line-height:16px; }
.mc-reminder-card { display:flex; flex-direction:column; gap:5px; border:1px dashed var(--dsw-alias-border-l1); border-radius:9px; padding:6px 7px; }
.mc-reminder-top { display:flex; align-items:center; gap:6px; flex-wrap:wrap; }
.mc-reminder-top .mc-input[type="number"] { width:58px; }
.mc-remove { margin-left:auto; }
.mc-empty { font-size:11px; color:var(--dsw-alias-label-secondary); padding:2px 0; }
.mc-panel-foot { display:flex; align-items:center; gap:8px; flex-wrap:wrap; padding:10px 16px 13px; border-top:1px solid var(--dsw-alias-border-l1); }
.mc-panel-foot .mc-muted { color:var(--dsw-alias-label-secondary); font-size:10px; }
.mc-feedback { font-size:11px; white-space:pre-wrap; }
.mc-feedback.mc-ok { color:var(--dsw-alias-state-success-primary); }
.mc-feedback.mc-bad { color:var(--dsw-alias-state-error-primary); }

/* ---------- bottom-right inbox ---------- */
.mc-inbox { position:fixed; right:18px; bottom:18px; z-index:10030; color:var(--dsw-alias-label-primary); font-size:12px; line-height:18px; max-width:min(380px,calc(100vw - 24px)); }
.mc-inbox-pill { display:inline-flex; align-items:center; gap:6px; height:34px; padding:0 11px; border:1px solid var(--dsw-alias-border-l2); border-radius:999px; background:var(--dsw-alias-bg-overlay); color:var(--dsw-alias-label-primary); box-shadow:0 8px 24px rgba(0,0,0,.24); cursor:pointer; font-size:12px; }
.mc-inbox-pill:hover { border-color:var(--dsw-alias-brand-primary); }
.mc-inbox-pill:focus-visible { outline:2px solid var(--dsw-alias-brand-primary); outline-offset:2px; }
.mc-inbox-pill .mc-plan-icon { color:var(--dsw-alias-brand-primary); }
.mc-inbox-count { display:inline-flex; align-items:center; justify-content:center; min-width:18px; height:18px; padding:0 5px; border-radius:999px; background:var(--dsw-alias-brand-primary); color:var(--dsw-alias-bg-base); font-size:10px; font-weight:700; }
.mc-inbox-panel { width:360px; max-width:100%; max-height:min(62vh,500px); display:flex; flex-direction:column; border:1px solid var(--dsw-alias-border-l2); border-radius:16px; background:var(--dsw-alias-bg-overlay); box-shadow:0 18px 60px rgba(0,0,0,.38); overflow:hidden; }
.mc-inbox-head { display:flex; align-items:center; gap:7px; padding:10px 12px; border-bottom:1px solid var(--dsw-alias-border-l1); }
.mc-inbox-head .mc-inbox-title { font-weight:700; font-size:12px; display:inline-flex; align-items:center; gap:5px; }
.mc-inbox-head .mc-inbox-title svg { color:var(--dsw-alias-brand-primary); }
.mc-inbox-unread { color:var(--dsw-alias-state-warn-primary); font-size:10px; }
.mc-inbox-body { overflow:auto; padding:4px 8px 8px; }
.mc-inbox-empty { padding:16px 10px; text-align:center; color:var(--dsw-alias-label-secondary); font-size:11px; }
.mc-inbox-message { border:1px solid transparent; border-left:2px solid transparent; border-radius:8px; padding:7px 7px 6px; margin-top:4px; background:var(--dsw-alias-bg-layer-1); }
.mc-inbox-message.mc-unread { border-left-color:var(--dsw-alias-brand-primary); }
.mc-inbox-meta { display:flex; align-items:center; gap:6px; margin-bottom:3px; color:var(--dsw-alias-label-secondary); font-size:10px; }
.mc-inbox-tag { color:var(--dsw-alias-label-primary); font-weight:600; }
.mc-inbox-time { margin-left:auto; white-space:nowrap; }
.mc-inbox-text { white-space:pre-wrap; overflow-wrap:anywhere; font-size:11px; line-height:17px; color:var(--dsw-alias-label-primary); }
.mc-inbox-foot { padding:6px 10px 10px; display:flex; gap:6px; align-items:center; justify-content:flex-end; border-top:1px solid var(--dsw-alias-border-l1); }

/* ---------- v1.1 DSH-native refinements ---------- */
.mc-btn { border:0; box-shadow:inset 0 0 0 .5px var(--dsw-alias-border-l3, var(--dsw-alias-border-l1)); background:transparent; border-radius:var(--dsw-radius-sm, 8px); }
.mc-btn:hover:not(:disabled) { background:var(--dsw-alias-interactive-bg-hover, var(--dsw-alias-bg-layer-2)); }
.mc-btn-primary { box-shadow:none; background:var(--dsw-alias-button-primary-fill, var(--dsw-alias-brand-primary)); color:var(--dsw-alias-label-primary-foreground, var(--dsw-alias-bg-base)); }
.mc-btn-primary:hover:not(:disabled) { background:var(--dsw-alias-button-primary-hover, var(--dsw-alias-brand-primary)); filter:none; }
.mc-btn.mc-btn-quiet { box-shadow:none; background:transparent; color:var(--dsw-alias-label-secondary); }
.mc-btn.mc-btn-quiet:hover:not(:disabled) { color:var(--dsw-alias-label-primary); }
.mc-modal-backdrop { background:var(--dsw-alias-bg-mask-1, rgba(0,0,0,.45)); backdrop-filter:var(--dsw-mask-blur, blur(2px)); }
.mc-modal { border:0; border-radius:var(--dsw-radius-panel, 16px); background:var(--dsw-alias-bg-layer-2, var(--dsw-alias-bg-overlay)); box-shadow:var(--dsw-elevation-prominent, 0 20px 70px rgba(0,0,0,.4)); padding:20px 20px 16px; }
.mc-modal h3 { font-size:16px; line-height:24px; font-weight:500; margin:0 0 8px; }
.mc-modal p { font-size:13px; line-height:20px; margin:0 0 12px; }
.mc-perm-menu { border:0; border-radius:var(--dsw-radius-lg, 14px); background:var(--dsw-menu-surface-fill, var(--dsw-alias-bg-overlay)); backdrop-filter:var(--dsw-menu-backdrop-filter, blur(14px)); box-shadow:var(--dsw-elevation-prominent, 0 16px 44px rgba(0,0,0,.32)); padding:4px; }
.mc-perm-item { border-radius:var(--dsw-radius-md, 10px); }
.mc-perm-item:hover:not(:disabled), .mc-perm-item:focus-visible { background:var(--dsw-alias-interactive-bg-hover, var(--dsw-alias-bg-layer-2)); }
.mc-perm-item[aria-checked="true"] { background:var(--dsw-alias-interactive-bg-hover, var(--dsw-alias-bg-layer-2)); border-color:transparent; }
.mc-panel { border:0; border-radius:var(--dsw-radius-panel, 18px); background:var(--dsw-alias-bg-layer-2, var(--dsw-alias-bg-overlay)); box-shadow:var(--dsw-elevation-prominent, 0 22px 80px rgba(0,0,0,.38)); }
.mc-panel-head { border-bottom:1px solid var(--dsw-alias-border-l1); }
.mc-panel-sub { font-size:12px; }
.mc-section { border:1px solid var(--dsw-alias-border-l1); background:var(--dsw-alias-bg-layer-1, var(--dsw-alias-bg-base)); border-radius:var(--dsw-radius-md, 12px); }
.mc-preset { min-height:24px; border:0; background:var(--dsw-alias-button-tool-bar-fill, var(--dsw-alias-bg-layer-1)); color:var(--dsw-alias-label-secondary); border-radius:999px; padding:0 10px; font-size:12px; }
.mc-preset:hover { background:var(--dsw-alias-button-tool-bar-hover, var(--dsw-alias-interactive-bg-hover, var(--dsw-alias-bg-layer-2))); color:var(--dsw-alias-label-primary); }
.mc-preset.mc-selected { color:var(--dsw-alias-label-primary); box-shadow:inset 0 0 0 1px var(--dsw-alias-brand-primary); background:var(--dsw-alias-interactive-bg-hover, var(--dsw-alias-bg-layer-2)); }
.mc-preset-add { display:inline-flex; align-items:center; gap:4px; background:transparent; box-shadow:inset 0 0 0 .5px var(--dsw-alias-border-l3, var(--dsw-alias-border-l1)); }
.mc-preset-custom { display:inline-flex; align-items:center; gap:1px; border-radius:999px; background:var(--dsw-alias-button-tool-bar-fill, var(--dsw-alias-bg-layer-1)); box-shadow:inset 0 0 0 .5px var(--dsw-alias-border-l1); }
.mc-preset-custom.mc-selected { box-shadow:inset 0 0 0 1px var(--dsw-alias-brand-primary); background:var(--dsw-alias-interactive-bg-hover, var(--dsw-alias-bg-layer-2)); }
.mc-preset-main { border:0; background:transparent; color:var(--dsw-alias-label-secondary); padding:3px 4px 3px 10px; font-size:12px; cursor:pointer; }
.mc-preset-custom.mc-selected .mc-preset-main { color:var(--dsw-alias-label-primary); }
.mc-preset-delete { border:0; background:transparent; color:var(--dsw-alias-label-secondary); width:21px; height:22px; display:inline-flex; align-items:center; justify-content:center; border-radius:999px; cursor:pointer; padding:0; }
.mc-preset-delete:hover { color:var(--dsw-alias-state-error-primary); background:var(--dsw-alias-interactive-bg-hover, var(--dsw-alias-bg-layer-2)); }
.mc-preset-save { display:flex; align-items:center; gap:6px; flex-wrap:wrap; }
.mc-preset-save .mc-input { flex:1 1 150px; min-width:120px; }
.mc-input, .mc-select, .mc-textarea { background:var(--dsw-alias-bg-base); border:1px solid var(--dsw-alias-border-l1); color:var(--dsw-alias-label-primary); border-radius:var(--dsw-radius-sm, 6px); }
.mc-input:focus, .mc-select:focus, .mc-textarea:focus { outline:none; box-shadow:0 0 0 2px color-mix(in srgb, var(--dsw-alias-brand-primary) 22%, transparent); }
.mc-plan { flex:1 0 100%; width:100%; border:1px solid var(--dsw-alias-border-l1); background:var(--dsw-alias-bg-layer-1, var(--dsw-alias-bg-base)); box-shadow:none; }
.mc-plan.mc-plan-ready { border-color:var(--dsw-alias-border-l2); }
.mc-corner { position:fixed; left:16px; bottom:16px; z-index:10030; max-width:min(640px, calc(100vw - 24px)); }
.mc-corner-pill { display:inline-flex; width:auto; max-width:100%; min-height:34px; gap:5px; flex-wrap:wrap; align-items:center; padding:4px 4px 4px 11px; border:1px solid var(--dsw-alias-border-l1); border-radius:999px; background:var(--dsw-alias-bg-overlay); box-shadow:var(--dsw-elevation-prominent, 0 8px 24px rgba(0,0,0,.16)); }
.mc-corner .mc-brand { font-size:12px; font-weight:600; letter-spacing:0; color:var(--dsw-alias-label-primary); margin-right:0; }
.mc-corner .mc-status-text { font-size:12px; }
.mc-corner .mc-chip { background:transparent; border-color:transparent; padding:0 2px; }
.mc-corner .mc-trigger { height:26px; border:0; border-radius:999px; background:var(--dsw-alias-button-tool-bar-fill, var(--dsw-alias-bg-layer-1)); padding:0 9px; color:var(--dsw-alias-label-secondary); }
.mc-corner .mc-trigger:hover, .mc-corner .mc-trigger:focus-visible { background:var(--dsw-alias-button-tool-bar-hover, var(--dsw-alias-interactive-bg-hover)); color:var(--dsw-alias-label-primary); }
.mc-corner .mc-trigger.mc-open { color:var(--dsw-alias-label-primary); box-shadow:inset 0 0 0 1px var(--dsw-alias-brand-primary); }

/* v1.2 vertical collapsible corner card + draggable panel */
.mc-corner { max-width:236px; }
.mc-corner-card { width:206px; max-width:calc(100vw - 24px); padding:4px; display:flex; flex-direction:column; gap:2px; border:1px solid var(--dsw-alias-border-l1); border-radius:14px; background:var(--dsw-alias-bg-overlay); box-shadow:var(--dsw-elevation-prominent, 0 8px 24px rgba(0,0,0,.16)); color:var(--dsw-alias-label-primary); }
.mc-corner-card.mc-collapsed { width:auto; min-width:160px; }
.mc-corner-head { display:flex; align-items:center; gap:4px; min-height:28px; padding:2px 3px 2px 5px; border-radius:9px; cursor:grab; user-select:none; touch-action:none; }
.mc-corner-head:active { cursor:grabbing; background:var(--dsw-alias-interactive-bg-hover, var(--dsw-alias-bg-layer-2)); }
.mc-corner-grip { color:var(--dsw-alias-label-secondary); font-size:12px; letter-spacing:-2px; opacity:.65; padding:0 1px; }
.mc-corner-title { font-size:12px; font-weight:600; white-space:nowrap; }
.mc-corner-toggle { margin-left:auto; width:23px; height:23px; display:inline-flex; align-items:center; justify-content:center; border:0; border-radius:7px; background:transparent; color:var(--dsw-alias-label-secondary); cursor:pointer; padding:0; }
.mc-corner-toggle:hover { background:var(--dsw-alias-interactive-bg-hover, var(--dsw-alias-bg-layer-2)); color:var(--dsw-alias-label-primary); }
.mc-corner-card.mc-collapsed .mc-corner-toggle svg { transform:rotate(-90deg); }
.mc-corner-body { display:flex; flex-direction:column; gap:4px; padding:1px 5px 5px; }
.mc-corner-status { font-size:11px; line-height:16px; color:var(--dsw-alias-label-secondary); }
.mc-corner-collapsed-status { padding:0 6px 4px 30px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
.mc-corner-chips { display:flex; flex-direction:column; align-items:flex-start; gap:2px; }
.mc-corner .mc-chip { background:transparent; border-color:transparent; padding:0; line-height:16px; }
.mc-corner .mc-trigger { width:100%; justify-content:center; margin-top:1px; }
.mc-status-dot.mc-paused { background:var(--dsw-alias-state-warn-primary); }
.mc-panel-backdrop { position:fixed; inset:0; z-index:10039; pointer-events:auto; background:transparent; }
.mc-panel-drag { cursor:grab; user-select:none; touch-action:none; }
.mc-panel-drag:active { cursor:grabbing; }
.mc-root { pointer-events:auto; }
.mc-panel, .mc-perm-menu, .mc-inbox, .mc-modal-backdrop { pointer-events:auto; }

/* ---------- v1.3 conversation-edge handle + polished task settings ---------- */

/* The dock lives on the Conversation column's own lower-left edge. The
   collapsed control is only a 32px icon handle in the quiet gutter beside the
   centered transcript \u2014 never a card over message text or a window corner. */
.mc-corner { position:fixed; left:auto; bottom:auto; width:max-content; max-width:none; z-index:10030; }
.mc-edge-trigger { position:relative; display:inline-flex; align-items:center; justify-content:center; width:32px; height:32px; padding:0; border:1px solid var(--dsw-alias-border-l2); border-left:0; border-radius:0 12px 12px 0; background:var(--dsw-alias-bg-overlay); color:var(--dsw-alias-label-secondary); box-shadow:3px 4px 14px rgba(0,0,0,.12); cursor:pointer; transition:background .12s ease, color .12s ease, border-color .12s ease, box-shadow .12s ease; }
.mc-edge-trigger:hover, .mc-edge-trigger:focus-visible { background:var(--dsw-alias-bg-layer-2, var(--dsw-alias-bg-overlay)); color:var(--dsw-alias-label-primary); box-shadow:4px 6px 20px rgba(0,0,0,.18); outline:none; }
.mc-edge-trigger:focus-visible { box-shadow:inset 0 0 0 2px var(--dsw-alias-brand-primary), 4px 6px 20px rgba(0,0,0,.18); }
.mc-edge-trigger[data-phase="running"] { color:var(--dsw-alias-state-success-primary); }
.mc-edge-trigger[data-phase="armed"], .mc-edge-trigger[data-phase="paused"] { color:var(--dsw-alias-state-warn-primary); }
.mc-edge-trigger .mc-edge-dot { position:absolute; top:4px; right:4px; width:7px; height:7px; box-shadow:0 0 0 2px var(--dsw-alias-bg-overlay); }
.mc-edge-icon { display:inline-flex; }
.mc-edge-collapsed { display:flex; align-items:center; gap:2px; height:32px; padding:0 5px 0 0; border:1px solid var(--dsw-alias-border-l2); border-left:0; border-radius:0 12px 12px 0; background:var(--dsw-alias-bg-overlay); color:var(--dsw-alias-label-secondary); box-shadow:3px 4px 14px rgba(0,0,0,.12); cursor:ns-resize; touch-action:none; user-select:none; }
.mc-edge-collapsed[data-phase="running"] .mc-edge-open { color:var(--dsw-alias-state-success-primary); }
.mc-edge-collapsed[data-phase="armed"] .mc-edge-open, .mc-edge-collapsed[data-phase="paused"] .mc-edge-open { color:var(--dsw-alias-state-warn-primary); }
.mc-edge-open { position:relative; display:inline-flex; align-items:center; justify-content:center; width:30px; height:30px; padding:0; border:0; border-radius:0; background:transparent; color:inherit; cursor:pointer; }
.mc-edge-collapsed .mc-edge-dot { position:absolute; top:4px; right:4px; box-shadow:0 0 0 2px var(--dsw-alias-bg-overlay); }
.mc-switch { position:relative; display:inline-flex; align-items:center; flex:0 0 auto; width:28px; height:16px; padding:0; border:0; border-radius:999px; background:var(--dsw-alias-border-l2); cursor:pointer; transition:background .12s ease; }
.mc-switch.mc-on { background:var(--dsw-alias-state-business-primary, var(--dsw-alias-brand-primary)); }
.mc-switch:disabled { opacity:.45; cursor:default; }
.mc-switch:focus-visible { outline:2px solid var(--dsw-alias-brand-primary); outline-offset:2px; }
.mc-switch-knob { position:absolute; top:2px; left:2px; width:12px; height:12px; border-radius:50%; background:var(--dsw-alias-bg-overlay); transition:transform .12s ease; }
.mc-switch.mc-on .mc-switch-knob { transform:translateX(12px); }
.mc-edge-head { cursor:ns-resize; touch-action:none; user-select:none; }
.mc-status-dot.mc-off { background:var(--dsw-alias-label-secondary); opacity:.45; }
.mc-edge-card { display:flex; flex-direction:column; border:1px solid var(--dsw-alias-border-l2); border-left:0; border-radius:0 16px 16px 0; background:var(--dsw-alias-bg-overlay); color:var(--dsw-alias-label-primary); box-shadow:5px 10px 30px rgba(0,0,0,.16); overflow:hidden; }
.mc-edge-head { display:flex; align-items:center; gap:6px; min-height:36px; padding:8px 8px 7px 12px; border-bottom:1px solid var(--dsw-alias-border-l1); }
.mc-edge-head .mc-brand-icon { display:inline-flex; flex:0 0 auto; color:var(--dsw-alias-brand-primary); }
.mc-edge-title { flex:1 1 auto; min-width:0; overflow:hidden; text-overflow:ellipsis; font-size:12.5px; font-weight:650; letter-spacing:.01em; white-space:nowrap; }
.mc-edge-head .mc-status-dot { margin-left:1px; flex:0 0 auto; }
.mc-edge-collapse { flex:0 0 auto; white-space:nowrap; margin-left:auto; display:inline-flex; align-items:center; gap:1px; padding:3px 4px 3px 6px; border:0; border-radius:6px; background:transparent; color:var(--dsw-alias-label-secondary); font-size:11px; line-height:18px; cursor:pointer; }
.mc-edge-collapse:hover, .mc-edge-collapse:focus-visible { background:var(--dsw-alias-interactive-bg-hover, var(--dsw-alias-bg-layer-2)); color:var(--dsw-alias-label-primary); outline:none; }
.mc-edge-chev { transform:rotate(180deg); }
.mc-edge-body { display:flex; flex-direction:column; gap:5px; padding:9px 12px 10px; }
.mc-edge-status { font-size:11.5px; line-height:16px; color:var(--dsw-alias-label-secondary); }
.mc-edge-preset { font-size:11.5px; line-height:16px; color:var(--dsw-alias-label-primary); font-weight:600; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
.mc-edge-chips { display:flex; flex-direction:column; align-items:flex-start; gap:2px; }
.mc-edge-chips .mc-chip { border-color:transparent; background:transparent; padding:0; line-height:16px; }
.mc-edge-card .mc-trigger { width:100%; justify-content:center; margin-top:2px; height:29px; border:1px solid var(--dsw-alias-border-l2); border-radius:8px; background:transparent; color:var(--dsw-alias-label-primary); box-shadow:none; }
.mc-edge-card .mc-trigger:hover, .mc-edge-card .mc-trigger:focus-visible { background:var(--dsw-alias-interactive-bg-hover, var(--dsw-alias-bg-layer-2)); color:var(--dsw-alias-label-primary); }
.mc-edge-card .mc-trigger.mc-open { border-color:var(--dsw-alias-brand-primary); box-shadow:none; }
.mc-edge-cancel { width:100%; height:29px; display:inline-flex; align-items:center; justify-content:center; border:1px solid color-mix(in srgb, var(--dsw-alias-state-error-primary) 45%, var(--dsw-alias-border-l2)); border-radius:8px; background:transparent; color:var(--dsw-alias-state-error-primary); font-size:12px; cursor:pointer; }
.mc-edge-cancel:hover:not(:disabled) { background:color-mix(in srgb, var(--dsw-alias-state-error-primary) 8%, transparent); }
.mc-edge-cancel:disabled { opacity:.55; cursor:default; }
.mc-edge-error { font-size:10.5px; line-height:15px; color:var(--dsw-alias-state-error-primary); overflow-wrap:anywhere; }

/* Preset pills: quiet outline chips instead of flat grey blocks. Selection is
   a brand ring + soft brand tint + a small dot, so the state reads at a glance. */
.mc-presets { gap:6px; }
.mc-presets > .mc-section-title { margin-right:2px; color:var(--dsw-alias-label-secondary); font-size:11px; font-weight:600; letter-spacing:.02em; }
.mc-preset { display:inline-flex; align-items:center; gap:5px; min-height:26px; height:26px; padding:0 11px; border:1px solid var(--dsw-alias-border-l2); border-radius:999px; background:transparent; color:var(--dsw-alias-label-secondary); font-size:12px; line-height:18px; cursor:pointer; transition:background .12s ease, border-color .12s ease, color .12s ease; }
.mc-preset:hover { border-color:var(--dsw-alias-border-l1); background:var(--dsw-alias-interactive-bg-hover, var(--dsw-alias-bg-layer-2)); color:var(--dsw-alias-label-primary); }
.mc-preset.mc-selected { border-color:var(--dsw-alias-brand-primary); background:color-mix(in srgb, var(--dsw-alias-brand-primary) 10%, transparent); color:var(--dsw-alias-label-primary); font-weight:600; }
.mc-preset.mc-selected::before { content:''; width:5px; height:5px; border-radius:50%; background:var(--dsw-alias-brand-primary); flex:0 0 auto; }
.mc-preset-add { border-style:dashed; background:transparent; color:var(--dsw-alias-label-secondary); font-weight:500; }
.mc-preset-custom { display:inline-flex; align-items:center; border:1px solid var(--dsw-alias-border-l2); border-radius:999px; background:transparent; box-shadow:none; }
.mc-preset-custom.mc-selected { border-color:var(--dsw-alias-brand-primary); background:color-mix(in srgb, var(--dsw-alias-brand-primary) 10%, transparent); box-shadow:none; }
.mc-preset-custom .mc-preset-main { display:inline-flex; align-items:center; height:24px; padding:0 2px 0 11px; color:var(--dsw-alias-label-secondary); font-size:12px; }
.mc-preset-custom.mc-selected .mc-preset-main { color:var(--dsw-alias-label-primary); font-weight:600; }
.mc-preset-custom .mc-preset-delete { width:22px; height:24px; }

/* Task settings controls: one quiet system \u2014 hairline cards, white fields with
   a clear focus ring, no blanket grey fills. */
.mc-section { border:1px solid var(--dsw-alias-border-l1); border-radius:12px; background:transparent; padding:11px 12px 12px; gap:8px; }
.mc-section-title { letter-spacing:.01em; }
.mc-section-hint { color:var(--dsw-alias-label-secondary); }
.mc-label-toggle { font-size:12.5px; }
.mc-input, .mc-select, .mc-textarea { border:1px solid var(--dsw-alias-border-l2); border-radius:8px; background:var(--dsw-alias-bg-base); transition:border-color .12s ease, box-shadow .12s ease; }
.mc-input:hover, .mc-select:hover, .mc-textarea:hover { border-color:var(--dsw-alias-border-l1); }
.mc-input, .mc-select { height:30px; padding:0 8px; }
.mc-input[type="number"] { width:68px; }
.mc-textarea { min-height:44px; padding:6px 8px; border-radius:8px; }
.mc-reminder-card { border:1px solid var(--dsw-alias-border-l1); border-radius:10px; padding:8px 9px; gap:6px; background:color-mix(in srgb, var(--dsw-alias-bg-base) 55%, transparent); }
.mc-reminder-top { gap:7px; }
.mc-empty { padding:4px 2px 2px; }
.mc-btn { border-radius:8px; font-weight:500; transition:background .12s ease, color .12s ease; }
.mc-btn-quiet { color:var(--dsw-alias-label-secondary); }
.mc-btn-quiet:hover:not(:disabled) { color:var(--dsw-alias-label-primary); }
.mc-panel-foot { padding:11px 16px 13px; background:color-mix(in srgb, var(--dsw-alias-bg-base) 30%, transparent); }
.mc-preset-savebar { display:flex; align-items:center; gap:10px; padding:10px 16px; border-top:1px solid var(--dsw-alias-border-l1); background:color-mix(in srgb, var(--dsw-alias-brand-primary) 8%, transparent); }
.mc-preset-savebar-text { flex:1; min-width:0; font-size:12px; font-weight:600; color:var(--dsw-alias-label-primary); overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.mc-feedback.mc-ok { color:var(--dsw-alias-state-success-primary); }
`;

// src/client/index.js
var inject = ["slots", "locale", "remote", "remote.permissionPresets"];
function apply(ctx) {
  ctx.effect(() => ctx.locale.register(NS, { zh, en }), "dsh-mission-control: dictionaries");
  try {
    window.localStorage.removeItem("dsh-mission-control:draft:v1");
    window.localStorage.removeItem("dsh-mission-control:inbox-expanded");
  } catch {
  }
  ctx.effect(() => {
    const tag = document.createElement("style");
    tag.dataset.plugin = "dsh-mission-control";
    tag.dataset.pluginCss = "dsh-mission-control/client.css";
    tag.textContent = CSS;
    document.head.appendChild(tag);
    return () => {
      tag.remove();
    };
  }, "dsh-mission-control: styles");
  const PermissionSlot = (props) => (0, import_react9.createElement)(PermissionControl, { ...props, ctx });
  const DockSlot = (props) => (0, import_react9.createElement)(ComposerDock, props);
  const InboxSlot = (props) => (0, import_react9.createElement)(InboxOverlay, props);
  ctx.slots.inject("conversation.input.permission", () => ctx.slots.register({
    name: "conversation.input.permission",
    priority: -100,
    locale: NS
  }, PermissionSlot));
  ctx.slots.inject("conversation.composer.dock", () => ctx.slots.register({
    name: "conversation.composer.dock",
    id: "dsh-mission-control",
    order: 5,
    locale: NS
  }, DockSlot));
  ctx.slots.inject("conversation.chat.turnTail", () => ctx.slots.register({
    name: "conversation.chat.turnTail",
    id: "dsh-mission-control-plan",
    order: 9,
    locale: NS
  }, PlanTurnTail));
  ctx.slots.inject("shell.overlay", () => ctx.slots.register({
    name: "shell.overlay",
    id: "dsh-mission-control-corner",
    order: 74,
    locale: NS
  }, MissionDock));
  ctx.slots.inject("shell.overlay", () => ctx.slots.register({
    name: "shell.overlay",
    id: "dsh-mission-control-inbox",
    order: 75,
    locale: NS
  }, InboxSlot));
  ctx.effect(() => () => {
    disposePolling();
  }, "dsh-mission-control: polling teardown");
}

    })(module, exports, require);
    return module.exports;
  },
});
