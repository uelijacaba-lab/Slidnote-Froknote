(function (root) {
  'use strict';

  function parseSmartTemplate(raw) {
    const source = String(raw || '');
    const vars = {};
    const params = [];
    const seen = Object.create(null);
    const re = /\[\[([a-zA-Z0-9_]+)(?:=(.*?))?\]\]/g;
    let m;
    while ((m = re.exec(source))) {
      const key = m[1];
      const defaultVal = m[2] ?? '';
      if (!seen[key]) {
        seen[key] = true;
        vars[key] = defaultVal;
        params.push({ key, defaultVal });
      }
    }
    const template = source.replaceAll(/\[\[([a-zA-Z0-9_]+)(?:=(.*?))?\]\]/g, '{$1}');
    return { template, vars, params };
  }

  function toSmartTemplate(block) {
    if (!block) return '';
    const vars = block.vars || {};
    return String(block.template || '').replace(/\{([a-zA-Z0-9_]+)\}/g, (match, key) => (
      Object.prototype.hasOwnProperty.call(vars, key) ? `[[${key}=${vars[key] ?? ''}]]` : match
    ));
  }

  function fillTemplate(block) {
    if (!block) return '';
    const vars = block.vars || {};
    return String(block.template || '').replace(/\{([a-zA-Z0-9_]+)\}/g, (match, key) => (
      Object.prototype.hasOwnProperty.call(vars, key) ? (vars[key] ?? '') : match
    ));
  }

  function indentText(text, spaces) {
    const padCount = Math.max(0, Number(spaces) || 0);
    if (!padCount) return String(text ?? '');
    const pad = ' '.repeat(padCount);
    return String(text ?? '')
      .split('\n')
      .map(line => (line.length ? pad + line : line))
      .join('\n');
  }

  function renderBlockOutput(block, options) {
    const opts = options || {};
    const baseIndent = Math.max(0, Number(opts.baseIndent) || 0);
    const stepSpaces = Math.max(1, Number(opts.stepSpaces) || 2);
    const blockLevel = Math.max(0, Math.min(6, Number(block && block.indent) || 0));
    const raw = fillTemplate(block);
    return indentText(raw, baseIndent + blockLevel * stepSpaces);
  }

  function renderSectionBlocks(blocks, options) {
    const opts = options || {};
    const joiner = opts.joiner !== undefined ? opts.joiner : '\n\n';
    const list = Array.isArray(blocks) ? blocks : [];
    const rendered = [];
    for (let i = 0; i < list.length; i++) {
      const b = list[i];
      if (!b || b.disabled) continue;
      rendered.push(renderBlockOutput(b, opts));
    }
    return rendered.join(joiner);
  }

  function getContrastInk(hex) {
    if (typeof hex !== 'string' || !hex.startsWith('#') || (hex.length !== 7 && hex.length !== 4)) {
      return '#ffffff';
    }
    const full = hex.length === 4
      ? '#' + hex[1] + hex[1] + hex[2] + hex[2] + hex[3] + hex[3]
      : hex;
    const r = parseInt(full.slice(1, 3), 16);
    const g = parseInt(full.slice(3, 5), 16);
    const b = parseInt(full.slice(5, 7), 16);
    if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return '#ffffff';
    const yiq = (r * 299 + g * 587 + b * 114) / 1000;
    return yiq >= 150 ? '#181614' : '#ffffff';
  }

  function buildFullBackup(appId, state) {
    return {
      schema: 'slidnote-froknote-backup-v1',
      app: appId,
      exportedAt: new Date().toISOString(),
      state: JSON.parse(JSON.stringify(state || {}))
    };
  }

  function validateFullBackup(payload, expectedAppId) {
    if (!payload || typeof payload !== 'object') {
      return { ok: false, error: 'Backup payload must be a JSON object.' };
    }
    if (payload.schema !== 'slidnote-froknote-backup-v1' || !payload.state || typeof payload.state !== 'object') {
      return { ok: false, error: 'Not a recognized full workspace backup.' };
    }
    if (expectedAppId && payload.app && payload.app !== expectedAppId) {
      return { ok: false, error: `Backup belongs to "${payload.app}", expected "${expectedAppId}".` };
    }
    if (!payload.state.projects || typeof payload.state.projects !== 'object') {
      return { ok: false, error: 'Backup is missing projects data.' };
    }
    return { ok: true, state: payload.state };
  }

  function buildPreviewConsoleScript() {
    return (
      '<script>' +
      '(function(){' +
      'function fmt(v){if(typeof v==="string")return v;if(v instanceof Error)return v.stack||v.message;try{return JSON.stringify(v);}catch(e){return String(v);}}' +
      'function send(level,args){try{window.parent.postMessage({__slidnoteConsole:true,level:level,text:Array.prototype.slice.call(args).map(fmt).join(" ")},"*");}catch(e){}}' +
      '["log","info","warn","error"].forEach(function(fn){var orig=console[fn];console[fn]=function(){send(fn,arguments);if(orig)return orig.apply(console,arguments);};});' +
      'window.addEventListener("error",function(ev){send("error",[ev.message+(ev.lineno?" (line "+ev.lineno+")":"")]);});' +
      'window.addEventListener("unhandledrejection",function(ev){send("error",["Unhandled Promise: "+fmt(ev.reason)]);});' +
      '})();' +
      '<\/script>'
    );
  }

  function injectSlidnotePreviewConsole(htmlDoc) {
    const doc = String(htmlDoc || '');
    const shim = buildPreviewConsoleScript();
    if (/<head[^>]*>/i.test(doc)) {
      return doc.replace(/<head[^>]*>/i, match => match + '\n' + shim);
    }
    return shim + '\n' + doc;
  }

  root.BuilderCore = {
    parseSmartTemplate,
    toSmartTemplate,
    fillTemplate,
    indentText,
    renderBlockOutput,
    renderSectionBlocks,
    getContrastInk,
    buildFullBackup,
    validateFullBackup,
    buildPreviewConsoleScript,
    injectSlidnotePreviewConsole
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
