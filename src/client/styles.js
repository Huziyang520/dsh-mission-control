/** One stylesheet owned by the plugin and removed with it. Host theme tokens only. */
export const CSS = `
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
   centered transcript — never a card over message text or a window corner. */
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

/* Task settings controls: one quiet system — hairline cards, white fields with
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
`
