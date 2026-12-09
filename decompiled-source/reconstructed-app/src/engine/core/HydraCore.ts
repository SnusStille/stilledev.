// @ts-nocheck
/**
 * ActiveTheory Hydra Core Architecture
 * Zero-allocation OOP system (Class, Inherit, Namespace, Events, Threading)
 */

import './Polyfills';

window.Class = function (_class, _type, _static) {
  const _this = this || window;
  const _name = _class.name || _class.toString().match(/function ?([^\(]+)/)[1];
  if (typeof _type == "function") {
    _static = _type;
    _type = null;
  }
  if (_type = (_type || "").toLowerCase()) {
    if (_type == "static") {
      _this[_name] = new _class();
    } else if (_type == "singleton") {
      _this[_name] = _class;
      (function () {
        let _instance;
        _this[_name].instance = function () {
          _instance ||= new _class(...arguments);
          return _instance;
        };
      })();
      if (_static) {
        _static();
      }
    }
  } else {
    _this[_name] = _class;
    if (_static) {
      _static();
    }
  }
  if (this && this !== window) {
    this[_name]._namespace = this.__namespace;
  }
};
window.Inherit = function (child, parent) {
  const args = [].slice.call(arguments, 2);
  parent.apply(child, args);
  const save = {};
  for (let method in child) {
    save[method] = child[method];
  }
  const addSuperMethods = () => {
    for (let method in save) {
      if (child[method] && child[method] !== save[method]) {
        if (method == "destroy" && !child.__element) {
          throw "Do not override destroy directly, use onDestroy :: " + child.constructor.toString();
        }
        let name = method;
        do {
          name = `_${name}`;
        } while (child[name]);
        child[name] = save[method];
      }
    }
  };
  if (child.__afterInitClass) {
    child.__afterInitClass.push(addSuperMethods);
  } else {
    defer(addSuperMethods);
  }
};
window.Namespace = function (obj) {
  if (typeof obj == "string") {
    window[obj] ||= {
      Class: Class,
      __namespace: obj
    };
  } else {
    obj.Class = Class;
    obj.__namespace = obj.constructor.name || obj.constructor.toString().match(/function ([^\(]+)/)[1];
  }
};
window.Global = {};
window.THREAD = false;
Class(function Hydra() {
  const _this = this;
  const _readyPromise = Promise.create();
  var _base;
  var _callbacks = [];
  function initLoad() {
    if (document && window) {
      if (window._NODE_) {
        return setTimeout(loaded, 1);
      } else if (window._AURA_) {
        if (window.Main) {
          return setTimeout(loaded, 1);
        } else {
          return setTimeout(initLoad, 1);
        }
      } else {
        if (document.readyState === "complete") {
          setTimeout(loaded, 1);
        } else {
          window.addEventListener("load", loaded, false);
        }
        return;
      }
    } else {
      return setTimeout(initLoad, 1);
    }
  }
  function loaded() {
    window.removeEventListener("load", loaded, false);
    if (window._HYDRA_BEFORE_READY) {
      let promise = window._HYDRA_BEFORE_READY;
      delete window._HYDRA_BEFORE_READY;
      return promise.then(loaded);
    }
    _this.LOCAL = (!window._BUILT_ || location.pathname.toLowerCase().includes("platform")) && (location.hostname.indexOf("local") > -1 || location.hostname.split(".")[0] == "10" || location.hostname.split(".")[0] == "192" || /atdev.online$/.test(location.hostname)) && (location.port == "" || location.port === "3000");
    _callbacks.forEach(cb => cb());
    _callbacks = null;
    _readyPromise.resolve();
    if (window.Main) {
      _readyPromise.then(() => Hydra.Main = new window.Main());
    }
  }
  this.HASH = window.location.hash.slice(1);
  this.LOCAL = !window._BUILT_ && (location.hostname.indexOf("local") > -1 || location.hostname.split(".")[0] == "10" || location.hostname.split(".")[0] == "192" || /atdev.online$/.test(location.hostname)) && (location.port == "" || location.port === "3000");
  initLoad();
  this.__triggerReady = function () {
    if (!_callbacks) {
      loaded();
    }
  };
  this.ready = function (callback) {
    if (!callback) {
      return _readyPromise;
    }
    if (_callbacks) {
      _callbacks.push(callback);
    } else {
      callback();
    }
  };
  this.absolutePath = function (path) {
    if (window.AURA) {
      return path;
    }
    let base = window.HYDRA_BASE_PATH ?? _base;
    if (base === undefined) {
      try {
        if (document.getElementsByTagName("base").length > 0) {
          var a = document.createElement("a");
          a.href = document.getElementsByTagName("base")[0].href;
          base = a.pathname;
          _base = base;
        }
      } catch (error) {
        _base = null;
      }
    }
    let pathname = base ?? location.pathname;
    if (pathname.includes("/index.html")) {
      pathname = pathname.replace("/index.html", "");
    }
    let port = Number(location.port) > 1000 ? `:${location.port}` : "";
    if (path.includes("http")) {
      return path;
    } else {
      return (location.protocol.length ? location.protocol + "//" : "") + (location.hostname + port + pathname + "/" + path).replace("//", "/");
    }
  };
}, "Static");
Class(function Utils() {
  var _queries = {};
  var _searchParams = new URLSearchParams(window.location.search);
  this.query = this.queryParams = function (key, value) {
    if (value !== undefined) {
      _queries[key] = value;
    }
    if (_queries[key] !== undefined) {
      return _queries[key];
    }
    if (_searchParams) {
      if ((value = _searchParams.get(key)) === "0") {
        value = 0;
      } else if (value === "false" || value === null) {
        value = false;
      } else if (value === "") {
        value = true;
      }
    } else {
      let escapedKey = encodeURIComponent(key).replace(/[\.\+\*]/g, "\\$&");
      if ((value = decodeURIComponent(window.location.search.replace(new RegExp(`^(?:.*?[&?]${escapedKey}(?:=([^&]*)|[&$]))?.*$`, "i"), "$1"))) == "0") {
        value = 0;
      } else if (value == "false") {
        value = false;
      } else if (!value.length) {
        value = new RegExp(`[&?]${escapedKey}(?:[&=]|$)`, "i").test(window.location.search);
      }
    }
    _queries[key] = value;
    return value;
  };
  this.addQuery = function (query, value) {
    if (_queries[query] === value) {
      return _queries[query];
    }
    let url = new URL(location.href);
    url.searchParams.set(query, value);
    _searchParams = url.searchParams;
    window.history.replaceState({}, document.title, url.toString());
    return _queries[query] = value;
  };
  this.removeQuery = function (query) {
    let url = new URL(location.href);
    url.searchParams.delete(query);
    _searchParams = url.searchParams;
    window.history.replaceState({}, document.title, url.toString());
    return delete _queries[query];
  };
  this.addQueryToPath = function (path, hash) {
    return [[path, _searchParams.toString()].filter(Boolean).join("?"), hash].filter(Boolean).join("#");
  };
  this.addParam = function (url, param, value) {
    let index = url.indexOf("?");
    let prefix = url.substring(0, index + 1);
    let suffix = url.substring(index + 1);
    let searchParams = new URLSearchParams(suffix);
    searchParams.append(param, value);
    return prefix + searchParams.toString();
  };
  this.removeParam = function (url, param) {
    let index = url.indexOf("?");
    let prefix = url.substring(0, index + 1);
    let suffix = url.substring(index + 1);
    let searchParams = new URLSearchParams(suffix);
    searchParams.delete(param);
    return prefix + searchParams.toString();
  };
  this.getConstructorName = function (obj) {
    if (obj) {
      obj.___constructorName ||= typeof obj == "function" ? obj.toString().match(/function ([^\(]+)/)?.[1] : obj.constructor.name || obj.constructor.toString().match(/function ([^\(]+)/)?.[1];
      return obj.___constructorName;
    } else {
      return obj;
    }
  };
  this.nullObject = function (object) {
    if (object && (object.destroy || object.div)) {
      for (var key in object) {
        if (typeof object[key] != "boolean" || key !== "deleted") {
          if (object[key] !== undefined) {
            object[key] = null;
          }
        }
      }
    }
    return null;
  };
  this.cloneObject = function (obj) {
    return JSON.parse(JSON.stringify(obj));
  };
  this.headsTails = function (n0, n1) {
    if (Math.random(0, 1)) {
      return n1;
    } else {
      return n0;
    }
  };
  this.mergeObject = function () {
    var obj = {};
    for (var index = 0; index < arguments.length; index++) {
      var o = arguments[index];
      for (var key in o) {
        obj[key] = o[key];
      }
    }
    return obj;
  };
  this.timestamp = this.uuid = function () {
    return Date.now() + "xx-4xx-yxx-xxx".replace(/[xy]/g, function (c) {
      let r = Math.random() * 16 | 0;
      return (c == "x" ? r : r & 3 | 8).toString(16);
    });
  };
  this.randomColor = function () {
    var color = "#" + Math.floor(Math.random() * 16777215).toString(16);
    if (color.length < 7) {
      color = this.randomColor();
    }
    return color;
  };
  this.numberWithCommas = function (num) {
    return num.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  };
  this.padInt = function (num, digits, isLimit) {
    if (isLimit) {
      num = Math.min(num, Math.pow(10, digits) - 1);
    }
    let str = Math.floor(num).toString();
    return Math.pow(10, Math.max(0, digits - str.length)).toString().slice(1) + str;
  };
  this.copyToClipboard = function (string) {
    try {
      var el = document.createElement("textarea");
      var range = document.createRange();
      el.contentEditable = true;
      el.readOnly = true;
      el.value = string;
      document.body.appendChild(el);
      el.select();
      range.selectNodeContents(el);
      var s = window.getSelection();
      s.removeAllRanges();
      s.addRange(range);
      el.setSelectionRange(0, string.length);
      document.execCommand("copy");
      document.body.removeChild(el);
      return true;
    } catch (error) {
      return false;
    }
  };
  this.stringList = function (items = [], limit = 0, options = {}) {
    if (items.length === 0) {
      return "";
    }
    let output = "";
    let printed = 0;
    if (typeof limit == "object") {
      options = limit;
      limit = 0;
    }
    options.oxford = options.oxford === true;
    options.more = options.more !== false && (options.more ? options.more : "more");
    options.and = options.and ? options.and : "&";
    options.comma = options.comma ? options.comma : ",";
    if (!isNaN(options.limit)) {
      limit = options.limit;
    }
    if (limit === 0) {
      limit = items.length;
    }
    do {
      output = `${output}${items.shift()}${options.comma} `;
      printed++;
    } while (items.length > 1 && printed + 1 < limit);
    output = output.trim();
    output = output.slice(0, output.length - 1);
    if (items.length === 1) {
      output = `${output}${options.oxford && printed > 1 ? options.comma : ""} ${options.and} ${items.shift()}`;
    } else if (items.length > 1 && options.more) {
      let more = `${items.length} ${options.more}`;
      output = `${output}${options.oxford && printed > 1 ? options.comma : ""} ${options.and} ${more}`;
    }
    return output;
  };
  this.debounce = function (callback, time = 100, data) {
    clearTimeout(callback.__interval);
    callback.__interval = Timer.create(_ => callback(data), time);
  };
}, "Static");
const Hydra = (window as any).Hydra2;
(window as any).Hydra = Hydra;
Class(function Render() {
  const _this = this;
  const _render = [];
  const _native = [];
  const _drawFrame = [];
  const _multipliers = [];
  let _renderIndex = null;
  let _nativeIndex = null;
  var _last = performance.now();
  var _localTSL = 0;
  var _elapsed = 0;
  var _capLast = 0;
  var _sampleRefreshRate = [];
  var _firstSample = false;
  var _saveRefreshRate = 60;
  var rAF = requestAnimationFrame;
  var _refreshScale = 1;
  var _canCap = 0;
  var _screenHash = getScreenHash();
  function render(tsl) {
    if (_last >= tsl) {
      if (!THREAD && !_this.isPaused) {
        rAF(render);
      }
      return;
    }
    if (_native.length) {
      let multiplier = 60 / _saveRefreshRate;
      for (_nativeIndex = _native.length - 1; _nativeIndex > -1; _nativeIndex--) {
        let callback = _native[_nativeIndex];
        try {
          callback(multiplier);
        } catch (error) {
          handleRenderCallbackError(callback, error);
        }
      }
      _nativeIndex = null;
    }
    if (_this.capFPS > 0 && ++_canCap > 31) {
      let delta = tsl - _capLast;
      _capLast = tsl;
      if ((_elapsed += delta) < 1000 / _this.capFPS) {
        if (!THREAD && !_this.isPaused) {
          rAF(render);
        }
        return;
      }
      _this.REFRESH_RATE = _this.capFPS;
      _this.HZ_MULTIPLIER = 60 / _this.REFRESH_RATE * _refreshScale;
      _elapsed = 0;
    }
    _this.timeScaleUniform.value = 1;
    if (_multipliers.length) {
      for (let index = 0; index < _multipliers.length; index++) {
        let obj = _multipliers[index];
        _this.timeScaleUniform.value *= obj.value;
      }
    }
    _this.DT = tsl - _last;
    _last = tsl;
    let delta = _this.DT * _this.timeScaleUniform.value;
    delta = Math.min(200, delta);
    if (_sampleRefreshRate && !_this.capFPS) {
      let fps = 1000 / _this.DT;
      _sampleRefreshRate.push(fps);
      if (_sampleRefreshRate.length > 30) {
        _sampleRefreshRate.sort((a, b) => a - b);
        let rate = _sampleRefreshRate[Math.round(_sampleRefreshRate.length / 2)];
        rate = _this.REFRESH_TABLE.reduce((prev, curr) => Math.abs(curr - rate) < Math.abs(prev - rate) ? curr : prev);
        _this.REFRESH_RATE = _saveRefreshRate = _firstSample ? Math.max(_this.REFRESH_RATE, rate) : rate;
        _this.HZ_MULTIPLIER = 60 / _this.REFRESH_RATE * _refreshScale;
        _sampleRefreshRate = null;
        _firstSample = true;
      }
    }
    _this.TIME = tsl;
    _this.DELTA = delta;
    if (_this.startFrame) {
      _this.startFrame(tsl, delta);
    }
    _localTSL += delta;
    _renderIndex = _render.length - 1;
    for (; _renderIndex >= 0; _renderIndex--) {
      var callback = _render[_renderIndex];
      if (callback) {
        try {
          if (callback.fps) {
            if (tsl - callback.last < 1000 / callback.fps) {
              continue;
            }
            callback(++callback.frame);
            callback.last = tsl;
            continue;
          }
          callback(tsl, delta);
        } catch (error) {
          handleRenderCallbackError(callback, error);
        }
      } else {
        _render.splice(_renderIndex, 1);
      }
    }
    _renderIndex = null;
    for (let index = _drawFrame.length - 1; index > -1; index--) {
      _drawFrame[index](tsl, delta);
    }
    if (_this.drawFrame) {
      _this.drawFrame(tsl, delta);
    }
    if (_this.endFrame) {
      _this.endFrame(tsl, delta);
    }
    if (!THREAD && !_this.isPaused) {
      rAF(render);
    }
  }
  function handleRenderCallbackError(callback, error) {
    if (Hydra.LOCAL) {
      throw error;
    }
    let evt = {
      callback: callback,
      error: error,
      preventStopRender: false
    };
    Events.emitter._fireEvent(_this.RENDER_CALLBACK_ERROR, evt);
    if (!evt.preventStopRender) {
      _this.stop(callback);
    }
  }
  function getScreenHash() {
    if (window.screen) {
      return `${window.screen.width}x${window.screen.height}.${window.screen.pixelDepth}`;
    } else {
      return "none";
    }
  }
  function checkMoveScreen() {
    var newScreen = getScreenHash();
    if (_screenHash !== newScreen) {
      _screenHash = newScreen;
      _sampleRefreshRate = null;
      _firstSample = false;
    }
  }
  this.timeScaleUniform = {
    value: 1,
    type: "f",
    ignoreUIL: true
  };
  this.REFRESH_TABLE = [30, 60, 72, 90, 100, 120, 144, 240];
  this.REFRESH_RATE = 60;
  this.HZ_MULTIPLIER = 1;
  this.RENDER_CALLBACK_ERROR = "render_callback_error";
  this.capFPS = null;
  if (!THREAD) {
    rAF(render);
    setInterval(_ => _sampleRefreshRate = [], 3000);
    setInterval(checkMoveScreen, 5000);
  }
  this.now = function () {
    return _localTSL;
  };
  this.setRefreshScale = function (scale) {
    _refreshScale = scale;
    _sampleRefreshRate = [];
  };
  this.start = function (callback, fps, native) {
    if (fps) {
      callback.fps = fps;
      callback.last = -Infinity;
      callback.frame = -1;
    }
    if (native) {
      if (!~_native.indexOf(callback)) {
        _native.unshift(callback);
        if (_nativeIndex !== null) {
          _nativeIndex += 1;
        }
      }
    } else if (!~_render.indexOf(callback)) {
      _render.unshift(callback);
      if (_renderIndex !== null) {
        _renderIndex += 1;
      }
    }
  };
  this.stop = function (callback) {
    let i = _render.indexOf(callback);
    if (i >= 0) {
      _render.splice(i, 1);
      if (_renderIndex !== null && i < _renderIndex) {
        _renderIndex -= 1;
      }
    }
    i = _native.indexOf(callback);
    if (i >= 0) {
      _native.splice(i, 1);
      if (_nativeIndex !== null && i < _nativeIndex) {
        _nativeIndex -= 1;
      }
    }
  };
  this.tick = function () {
    if (THREAD) {
      this.TIME = performance.now();
      render(this.TIME);
    }
  };
  this.forceRender = function (time) {
    this.TIME = time;
    render(this.TIME);
  };
  this.Worker = function (_callback, _budget = 4) {
    Inherit(this, Component);
    let _scope = this;
    let _elapsed = 0;
    function loop() {
      if (!_scope.dead) {
        while (_elapsed < _budget) {
          if (_scope.dead || _scope.paused) {
            return;
          }
          const start = performance.now();
          if (_callback) {
            _callback();
          }
          _elapsed += performance.now() - start;
        }
        _elapsed = 0;
      }
    }
    this.startRender(loop);
    this.stop = function () {
      this.dead = true;
      this.stopRender(loop);
    };
    this.pause = function () {
      this.paused = true;
      this.stopRender(loop);
    };
    this.resume = function () {
      this.paused = false;
      this.startRender(loop);
    };
    this.setCallback = function (cb) {
      _callback = cb;
    };
  };
  this.pause = function () {
    _this.isPaused = true;
  };
  this.resume = function () {
    if (_this.isPaused) {
      _this.isPaused = false;
      rAF(render);
    }
  };
  this.useRAF = function (raf) {
    _firstSample = null;
    _last = performance.now();
    (rAF = raf)(render);
  };
  this.onDrawFrame = function (cb) {
    _drawFrame.push(cb);
  };
  this.setTimeScale = function (v) {
    _this.timeScaleUniform.value = v;
  };
  this.getTimeScale = function () {
    return _this.timeScaleUniform.value;
  };
  this.createTimeMultiplier = function () {
    let obj = {
      value: 1
    };
    _multipliers.push(obj);
    return obj;
  };
  this.destroyTimeMultiplier = function (obj) {
    _multipliers.remove(obj);
  };
  this.tweenTimeScale = function (value, time, ease, delay) {
    return tween(_this.timeScaleUniform, {
      value: value
    }, time, ease, delay, null, null, true);
  };
  Object.defineProperty(_this, "FRAME_HZ_MULTIPLIER", {
    get: () => 60 / (1000 / _this.DELTA) * _refreshScale,
    enumerable: true
  });
}, "Static");
const Render = (window as any).Render2;
(window as any).Render = Render;
Class(function Timer() {
  const _this = this;
  const _callbacks = [];
  const _discard = [];
  const _deferA = [];
  const _deferB = [];
  var _defer = _deferA;
  var _deferNextTicks = [];
  function loop(target, delta) {
    for (let index = _discard.length - 1; index >= 0; index--) {
      let obj = _discard[index];
      obj.callback = null;
      _callbacks.remove(obj);
    }
    _discard.length &&= 0;
    for (let index = _callbacks.length - 1; index >= 0; index--) {
      let obj = _callbacks[index];
      if (obj) {
        if (obj.scaledTime) {
          obj.current += delta;
        } else {
          obj.current += Render.DT;
        }
        if (obj.current >= obj.time) {
          if (obj.callback) {
            obj.callback();
          }
          _discard.push(obj);
        }
      } else {
        _callbacks.remove(obj);
      }
    }
    for (let index = _defer.length - 1; index > -1; index--) {
      _defer[index]();
    }
    _defer.length = 0;
    _defer = _defer == _deferA ? _deferB : _deferA;
  }
  function handleDeferNextTick(event) {
    if (event != null && event.source === window && event.data === "_hydraDeferNextTick" && (event.stopPropagation(), _deferNextTicks.length > 0)) {
      _deferNextTicks.shift()();
    }
  }
  Render.start(loop);
  window.addEventListener("message", handleDeferNextTick, true);
  this.__clearTimeout = function (ref) {
    const obj = function find(ref) {
      for (let index = _callbacks.length - 1; index > -1; index--) {
        if (_callbacks[index].ref == ref) {
          return _callbacks[index];
        }
      }
    }(ref);
    return !!obj && (obj.callback = null, _callbacks.remove(obj), true);
  };
  this.create = function (callback, time, scaledTime) {
    if (window._NODE_) {
      return setTimeout(callback, time);
    }
    const obj = {
      time: Math.max(1, time || 1),
      current: 0,
      ref: Utils.timestamp(),
      callback: callback,
      scaledTime: scaledTime
    };
    _callbacks.unshift(obj);
    return obj.ref;
  };
  this.delayedCall = function (time) {
    let promise = Promise.create();
    _this.create(promise.resolve, time);
    return promise;
  };
  window.defer = this.defer = function (callback) {
    let promise;
    if (!callback) {
      promise = Promise.create();
      callback = promise.resolve;
    }
    (_defer == _deferA ? _deferB : _deferA).unshift(callback);
    return promise;
  };
  window.deferNextTick = this.deferNextTick = function (callback) {
    let promise;
    if (!callback) {
      promise = Promise.create();
      callback = promise.resolve;
    }
    _deferNextTicks.push(callback);
    callback.time = performance.now();
    window.postMessage("_hydraDeferNextTick", "*");
    return promise;
  };
}, "static");
let Events: any;
Class(function Events() {
  const _this = this;
  this.events = {};
  const _e = {};
  const _linked = [];
  let _emitter;
  this.events.sub = function (obj, evt, callback) {
    if (typeof obj != "object") {
      callback = evt;
      evt = obj;
      obj = null;
    }
    if (!obj) {
      Events.emitter._addEvent(evt, callback.resolve ? callback.resolve : callback, this);
      return callback;
    }
    let emitter = obj.events.emitter();
    emitter._addEvent(evt, callback.resolve ? callback.resolve : callback, this);
    emitter._saveLink(this);
    _linked.push(emitter);
    return callback;
  };
  this.events.wait = async function (obj, evt) {
    const promise = Promise.create();
    const args = [obj, evt, event => {
      _this.events.unsub(...args);
      promise.resolve(event);
    }];
    if (typeof obj != "object") {
      args.splice(1, 1);
    }
    _this.events.sub(...args);
    return promise;
  };
  this.events.unsub = function (obj, evt, callback) {
    if (typeof obj != "object") {
      callback = evt;
      evt = obj;
      obj = null;
    }
    if (!obj) {
      return Events.emitter._removeEvent(evt, callback.resolve ? callback.resolve : callback);
    }
    obj.events.emitter()._removeEvent(evt, callback.resolve ? callback.resolve : callback);
  };
  this.events.fire = function (evt, obj, isLocalOnly) {
    (obj = obj || _e).target = this;
    Events.emitter._check(evt);
    if ((!_emitter || !_emitter._fireEvent(evt, obj)) && !isLocalOnly) {
      Events.emitter._fireEvent(evt, obj);
    }
  };
  this.events.bubble = function (obj, evt) {
    _this.events.sub(obj, evt, event => _this.events.fire(evt, event));
  };
  this.events.destroy = function () {
    Events.emitter._destroyEvents(this);
    if (_linked) {
      _linked.forEach(emitter => emitter._destroyEvents(this));
    }
    if (_emitter && _emitter.links) {
      _emitter.links.forEach(obj => obj.events && obj.events._unlink(_emitter));
    }
    return null;
  };
  this.events.emitter = function () {
    _emitter ||= Events.emitter.createLocalEmitter();
    return _emitter;
  };
  this.events._unlink = function (emitter) {
    _linked.remove(emitter);
  };
}, () => {
  Events = (window as any).Events2;
  (window as any).Events = Events;
  Events.emitter = new function Emitter() {
    const prototype = Emitter.prototype;
    this.events = [];
    if (prototype._check !== undefined) {
      return;
    }
    prototype._check = function (evt) {
      if (evt === undefined) {
        throw "Undefined event";
      }
    };
    prototype._addEvent = function (evt, callback, object) {
      this._check(evt);
      this.events.push({
        evt: evt,
        object: object,
        callback: callback
      });
    };
    prototype._removeEvent = function (eventString, callback) {
      this._check(eventString);
      for (let index = this.events.length - 1; index >= 0; index--) {
        if (this.events[index].evt === eventString && this.events[index].callback === callback) {
          this._markForDeletion(index);
        }
      }
    };
    prototype._sweepEvents = function () {
      for (let index = 0; index < this.events.length; index++) {
        if (this.events[index].markedForDeletion) {
          delete this.events[index].markedForDeletion;
          this.events.splice(index, 1);
          --index;
        }
      }
    };
    prototype._markForDeletion = function (index) {
      this.events[index].markedForDeletion = true;
      if (!this._sweepScheduled) {
        this._sweepScheduled = true;
        defer(() => {
          this._sweepScheduled = false;
          this._sweepEvents();
        });
      }
    };
    prototype._fireEvent = function (eventString, obj) {
      if (this._check) {
        this._check(eventString);
      }
      obj = obj || _e;
      let called = false;
      for (let index = 0; index < this.events.length; index++) {
        let evt = this.events[index];
        if (evt.evt == eventString && !evt.markedForDeletion) {
          evt.callback(obj);
          called = true;
        }
      }
      return called;
    };
    prototype._destroyEvents = function (object) {
      for (var index = this.events.length - 1; index >= 0; index--) {
        if (this.events[index].object === object) {
          this._markForDeletion(index);
        }
      }
    };
    prototype._saveLink = function (obj) {
      this.links ||= [];
      if (!~this.links.indexOf(obj)) {
        this.links.push(obj);
      }
    };
    prototype.createLocalEmitter = function () {
      return new Emitter();
    };
  }();
  Events.broadcast = Events.emitter._fireEvent;
  Events.VISIBILITY = "hydra_visibility";
  Events.HASH_UPDATE = "hydra_hash_update";
  Events.COMPLETE = "hydra_complete";
  Events.PROGRESS = "hydra_progress";
  Events.CONNECTIVITY = "hydra_connectivity";
  Events.UPDATE = "hydra_update";
  Events.LOADED = "hydra_loaded";
  Events.END = "hydra_end";
  Events.FAIL = "hydra_fail";
  Events.SELECT = "hydra_select";
  Events.ERROR = "hydra_error";
  Events.READY = "hydra_ready";
  Events.RESIZE = "hydra_resize";
  Events.CLICK = "hydra_click";
  Events.HOVER = "hydra_hover";
  Events.MESSAGE = "hydra_message";
  Events.ORIENTATION = "orientation";
  Events.BACKGROUND = "background";
  Events.BACK = "hydra_back";
  Events.PREVIOUS = "hydra_previous";
  Events.NEXT = "hydra_next";
  Events.RELOAD = "hydra_reload";
  Events.UNLOAD = "hydra_unload";
  Events.FULLSCREEN = "hydra_fullscreen";
  Events.WEBGL_CONTEXT_LOSS = "hydra_webgl_context_loss";
  const _e = {};
  Hydra.ready(() => {
    let box;
    (function () {
      let _last;
      let _lastTime = performance.now();
      function onfocus() {
        Render.blurTime = -1;
        if (_last != "focus") {
          Events.emitter._fireEvent(Events.VISIBILITY, {
            type: "focus"
          });
        }
        _last = "focus";
      }
      function onblur() {
        Render.blurTime = Date.now();
        if (_last != "blur") {
          Events.emitter._fireEvent(Events.VISIBILITY, {
            type: "blur"
          });
        }
        _last = "blur";
      }
      Timer.create(function addVisibilityHandler() {
        let hidden;
        let eventName;
        [["msHidden", "msvisibilitychange"], ["webkitHidden", "webkitvisibilitychange"], ["hidden", "visibilitychange"]].forEach(deltaTime => {
          if (document[deltaTime[0]] !== undefined) {
            hidden = deltaTime[0];
            eventName = deltaTime[1];
          }
        });
        if (!eventName) {
          const root = Device.browser == "ie" ? document : window;
          root.onfocus = onfocus;
          root.onblur = onblur;
          return;
        }
        document.addEventListener(eventName, () => {
          const time = performance.now();
          if (time - _lastTime > 10) {
            if (document[hidden] === false) {
              onfocus();
            } else {
              onblur();
            }
          }
          _lastTime = time;
        });
      }, 250);
      window.addEventListener("online", _ => Events.emitter._fireEvent(Events.CONNECTIVITY, {
        online: true
      }));
      window.addEventListener("offline", _ => Events.emitter._fireEvent(Events.CONNECTIVITY, {
        online: false
      }));
      window.onbeforeunload = _ => {
        Events.emitter._fireEvent(Events.UNLOAD);
        return null;
      };
    })();
    window.Stage = window.Stage || {};
    if (Device.system.browser == "social" && Device.system.os == "ios") {
      box = document.createElement("div");
      box.style.position = "fixed";
      box.style.top = box.style.left = box.style.right = box.style.bottom = "0px";
      box.style.zIndex = "-1";
      box.style.opacity = "0";
      box.style.pointerEvents = "none";
      document.body.appendChild(box);
    }
    updateStage();
    let timer;
    let iosResize = Device.system.os === "ios";
    let html = !!iosResize && document.querySelector("html");
    let delay = iosResize ? 500 : 16;
    function updateStage() {
      if (box) {
        let bbox = box.getBoundingClientRect();
        Stage.width = bbox.width || window.innerWidth || document.body.clientWidth || document.documentElement.offsetWidth;
        Stage.height = bbox.height || window.innerHeight || document.body.clientHeight || document.documentElement.offsetHeight;
        document.body.parentElement.scrollTop = document.body.scrollTop = 0;
        document.documentElement.style.width = document.body.style.width = `${Stage.width}px`;
        document.documentElement.style.height = document.body.style.height = `${Stage.height}px`;
        Events.emitter._fireEvent(Events.RESIZE);
      } else {
        Stage.width = window.innerWidth || document.body.clientWidth || document.documentElement.offsetWidth;
        Stage.height = Stage.isNormalMobileScroll && Stage.div.offsetHeight || window.innerHeight || document.body.clientHeight || document.documentElement.offsetHeight;
      }
    }
    window.addEventListener("resize", function handleResize() {
      clearTimeout(timer);
      timer = setTimeout(_ => {
        updateStage();
        if (html && Math.min(window.screen.width, window.screen.height) !== Stage.height && !Mobile.isAllowNativeScroll) {
          html.scrollTop = -1;
        }
        Events.emitter._fireEvent(Events.RESIZE);
      }, delay);
    });
    window.onorientationchange = window.onresize;
    if (Device.system.browser == "social" && (Stage.height >= screen.height || Stage.width >= screen.width)) {
      setTimeout(updateStage, 1000);
    }
    defer(window.onresize);
  });
});
Class(function Device() {
  var vid;
  var _this = this;
  this.agent = navigator.userAgent.toLowerCase();
  this.detect = function (match) {
    return this.agent.includes(match);
  };
  this.touchCapable = !!navigator.maxTouchPoints;
  this.pixelRatio = window.devicePixelRatio;
  this.system = {};
  this.system.retina = window.devicePixelRatio > 1;
  this.system.webworker = window.Worker !== undefined;
  if (!window._NODE_) {
    this.system.geolocation = navigator.geolocation !== undefined;
  }
  if (!window._NODE_) {
    this.system.pushstate = window.history.pushState !== undefined;
  }
  this.system.webcam = !!navigator.getUserMedia || !!navigator.webkitGetUserMedia || !!navigator.mozGetUserMedia || !!navigator.mediaDevices;
  this.system.language = window.navigator.userLanguage || window.navigator.language;
  this.system.webaudio = window.AudioContext !== undefined;
  this.system.xr = {};
  this.system.detectXR = async function () {
    if (window.AURA) {
      _this.system.xr.vr = true;
      _this.system.xr.ar = true;
      return;
    }
    if (!navigator.xr) {
      _this.system.xr.vr = false;
      _this.system.xr.ar = false;
      return;
    }
    try {
      [_this.system.xr.vr, _this.system.xr.ar] = await Promise.all([navigator.xr.isSessionSupported("immersive-vr"), navigator.xr.isSessionSupported("immersive-ar")]);
    } catch (error) {}
    if (_this.system.os == "android") {
      if (!_this.detect("oculus")) {
        _this.system.xr.vr = false;
      }
    }
  };
  try {
    this.system.localStorage = window.localStorage !== undefined;
  } catch (error) {
    this.system.localStorage = false;
  }
  this.system.fullscreen = document.fullscreenEnabled || document.webkitFullscreenEnabled || document.mozFullScreenEnabled || document.msFullscreenEnabled;
  this.system.os = _this.detect(["ipad", "iphone", "ios"]) || function detectIpad() {
    let aspect = Math.max(screen.width, screen.height) / Math.min(screen.width, screen.height);
    return _this.detect("mac") && _this.touchCapable && Math.abs(aspect - 4 / 3) < Math.abs(aspect - 1.6);
  }() ? "ios" : _this.detect(["android", "kindle"]) ? "android" : _this.detect(["blackberry"]) ? "blackberry" : _this.detect(["mac os"]) ? "mac" : _this.detect(["windows", "iemobile"]) ? "windows" : _this.detect(["linux"]) ? "linux" : "unknown";
  this.system.version = function () {
    try {
      if (_this.system.os == "ios") {
        if (_this.agent.includes("intel mac")) {
          let split = _this.agent.split("version/")[1].split(" ")[0].split(".");
          return Number(split[0] + "." + split[1]);
        }
        var num = _this.agent.split("os ")[1].split("_");
        var main = num[0];
        var sub = num[1].split(" ")[0];
        return Number(main + "." + sub);
      }
      if (_this.system.os == "android") {
        var version = _this.agent.split("android ")[1].split(";")[0];
        if (version.length > 3) {
          version = version.slice(0, -2);
        }
        if (version.charAt(version.length - 1) == ".") {
          version = version.slice(0, -1);
        }
        return Number(version);
      }
      if (_this.system.os == "windows") {
        if (_this.agent.includes("rv:11")) {
          return 11;
        } else {
          return Number(_this.agent.split("windows phone ")[1].split(";")[0]);
        }
      }
    } catch (error) {}
    return -1;
  }();
  this.system.browser = _this.system.os == "ios" ? _this.detect(["twitter", "fbios", "instagram"]) ? "social" : _this.detect(["crios"]) ? "chrome" : _this.detect(["fxios"]) ? "firefox" : _this.detect(["safari"]) ? "safari" : "unknown" : _this.system.os == "android" ? _this.detect(["twitter", "fb", "facebook", "instagram"]) ? "social" : _this.detect(["chrome"]) ? "chrome" : _this.detect(["firefox"]) ? "firefox" : "browser" : _this.detect(["msie"]) || _this.detect(["trident"]) && _this.detect(["rv:"]) || _this.detect(["windows"]) && _this.detect(["edge"]) ? "ie" : _this.detect(["chrome"]) ? "chrome" : _this.detect(["safari"]) ? "safari" : _this.detect(["firefox"]) ? "firefox" : "unknown";
  this.system.browserVersion = function () {
    try {
      if (_this.system.browser == "chrome") {
        if (_this.detect("crios")) {
          return Number(_this.agent.split("crios/")[1].split(".")[0]);
        } else {
          return Number(_this.agent.split("chrome/")[1].split(".")[0]);
        }
      }
      if (_this.system.browser == "firefox") {
        return Number(_this.agent.split("firefox/")[1].split(".")[0]);
      }
      if (_this.system.browser == "safari") {
        return Number(_this.agent.split("version/")[1].split(".")[0].split(".")[0]);
      }
      if (_this.system.browser == "ie") {
        if (_this.detect(["msie"])) {
          return Number(_this.agent.split("msie ")[1].split(".")[0]);
        } else if (_this.detect(["rv:"])) {
          return Number(_this.agent.split("rv:")[1].split(".")[0]);
        } else {
          return Number(_this.agent.split("edge/")[1].split(".")[0]);
        }
      }
    } catch (error) {
      return -1;
    }
  }();
  this.mobile = !window._NODE_ && (!!("ontouchstart" in window) || !!("onpointerdown" in window)) && !!_this.system.os.includes(["ios", "android", "magicleap"]) && {};
  if (_this.detect("oculusbrowser")) {
    this.mobile = true;
  }
  if (_this.detect("quest")) {
    this.mobile = true;
  }
  if (this.mobile && this.detect(["windows"]) && !this.detect(["touch"])) {
    this.mobile = false;
  }
  if (this.mobile) {
    this.mobile.tablet = Math.max(window.screen ? screen.width : window.innerWidth, window.screen ? screen.height : window.innerHeight) > 1000;
    this.mobile.phone = !this.mobile.tablet;
    this.mobile.pwa = !!window.matchMedia && !!window.matchMedia("(display-mode: standalone)").matches || !!window.navigator.standalone;
    Hydra.ready(() => {
      _this.mobile.native = !!Mobile.NativeCore && !!Mobile.NativeCore.active || !!window._AURA_;
    });
  }
  this.media = {};
  this.media.audio = !!document.createElement("audio").canPlayType && (_this.detect(["firefox", "opera"]) ? "ogg" : "mp3");
  this.media.video = ((vid = document.createElement("video")).setAttribute("muted", true), vid.setAttribute("loop", true), vid.setAttribute("autoplay", true), vid.setAttribute("preload", true), vid.setAttribute("playsinline", true), vid.setAttribute("webkit-playsinline", true), vid.autoplay = true, vid.muted = true, vid.src = "data:video/mp4;base64,AAAAIGZ0eXBtcDQyAAACAG1wNDJpc28yYXZjMW1wNDEAAANObW9vdgAAAGxtdmhkAAAAAOA5QnjgOUJ4AAAD6AAAAEMAAQAAAQAAAAAAAAAAAAAAAAEAAAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAgAAAmt0cmFrAAAAXHRraGQAAAAD4DlCeOA5QngAAAABAAAAAAAAAEMAAAAAAAAAAAAAAAAAAAAAAAEAAAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAABAAAAAACAAAAAgAAAAAAAkZWR0cwAAABxlbHN0AAAAAAAAAAEAAABDAAAAAAABAAAAAAHjbWRpYQAAACBtZGhkAAAAAOA5QnjgOUJ4AAFfkAAAF3BVxAAAAAAALWhkbHIAAAAAAAAAAHZpZGUAAAAAAAAAAAAAAABWaWRlb0hhbmRsZXIAAAABjm1pbmYAAAAUdm1oZAAAAAEAAAAAAAAAAAAAACRkaW5mAAAAHGRyZWYAAAAAAAAAAQAAAAx1cmwgAAAAAQAAAU5zdGJsAAAAznN0c2QAAAAAAAAAAQAAAL5hdmMxAAAAAAAAAAEAAAAAAAAAAAAAAAAAAAAAACAAIABIAAAASAAAAAAAAAABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAGP//AAAAMWF2Y0MBTUAo/+EAGWdNQCjspLYC1BgYGQAAAwABAAK/IA8YMZYBAAVo6uEyyAAAABNjb2xybmNseAAGAAYABgAAAAAQcGFzcAAAAAEAAAABAAAAFGJ0cnQAAAAAAAF1IAABdSAAAAAYc3R0cwAAAAAAAAABAAAAAgAAC7gAAAAUc3RzcwAAAAAAAAABAAAAAQAAABxzdHNjAAAAAAAAAAEAAAABAAAAAgAAAAEAAAAcc3RzegAAAAAAAAAAAAAAAgAAAxAAAAAMAAAAFHN0Y28AAAAAAAAAAQAAA34AAABvdWR0YQAAAGdtZXRhAAAAAAAAACFoZGxyAAAAAAAAAABtZGlyYXBwbAAAAAAAAAAAAAAAADppbHN0AAAAMql0b28AAAAqZGF0YQAAAAEAAAAASGFuZEJyYWtlIDEuNi4xIDIwMjMwMTIyMDAAAAAIZnJlZQAAAyRtZGF0AAAC9AYF///w3EXpvebZSLeWLNgg2SPu73gyNjQgLSBjb3JlIDE2NCByMzEwMCBlZDBmN2E2IC0gSC4yNjQvTVBFRy00IEFWQyBjb2RlYyAtIENvcHlsZWZ0IDIwMDMtMjAyMiAtIGh0dHA6Ly93d3cudmlkZW9sYW4ub3JnL3gyNjQuaHRtbCAtIG9wdGlvbnM6IGNhYmFjPTEgcmVmPTIgZGVibG9jaz0xOjA6MCBhbmFseXNlPTB4MToweDExMSBtZT1oZXggc3VibWU9NiBwc3k9MSBwc3lfcmQ9MS4wMDowLjAwIG1peGVkX3JlZj0xIG1lX3JhbmdlPTE2IGNocm9tYV9tZT0xIHRyZWxsaXM9MSA4eDhkY3Q9MCBjcW09MCBkZWFkem9uZT0yMSwxMSBmYXN0X3Bza2lwPTEgY2hyb21hX3FwX29mZnNldD0tMiB0aHJlYWRzPTEgbG9va2FoZWFkX3RocmVhZHM9MSBzbGljZWRfdGhyZWFkcz0wIG5yPTAgZGVjaW1hdGU9MSBpbnRlcmxhY2VkPTAgYmx1cmF5X2NvbXBhdD0wIGNvbnN0cmFpbmVkX2ludHJhPTAgYmZyYW1lcz0zIGJfcHlyYW1pZD0yIGJfYWRhcHQ9MSBiX2JpYXM9MCBkaXJlY3Q9MSB3ZWlnaHRiPTEgb3Blbl9nb3A9MCB3ZWlnaHRwPTEga2V5aW50PTMwMCBrZXlpbnRfbWluPTMwIHNjZW5lY3V0PTQwIGludHJhX3JlZnJlc2g9MCByY19sb29rYWhlYWQ9MzAgcmM9Y3JmIG1idHJlZT0xIGNyZj0yMi4wIHFjb21wPTAuNjAgcXBtaW49MCBxcG1heD02OSBxcHN0ZXA9NCB2YnZfbWF4cmF0ZT0yMDAwMCB2YnZfYnVmc2l6ZT0yNTAwMCBjcmZfbWF4PTAuMCBuYWxfaHJkPW5vbmUgZmlsbGVyPTAgaXBfcmF0aW89MS40MCBhcT0xOjEuMDAAgAAAABRliIQAK//+9q78yyt0fpUs1YVPgQAAAAhBmiFsQn/+Vg==", vid.play(), vid.addEventListener("canplaythrough", _ => {
    if (vid.paused && _this.mobile) {
      _this.mobile.lowPowerMode = true;
    }
    setTimeout(_ => vid.pause(), 500);
  }), !!vid.canPlayType && (vid.canPlayType("video/webm;") ? "webm" : "mp4"));
  this.media.webrtc = !!window.webkitRTCPeerConnection || !!window.mozRTCPeerConnection || !!window.msRTCPeerConnection || !!window.oRTCPeerConnection || !!window.RTCPeerConnection;
  this.graphics = {};
  this.graphics.webgl = function () {
    let DISABLED = false;
    Object.defineProperty(_this.graphics, "webgl", {
      get: () => {
        if (DISABLED) {
          return false;
        }
        if (_this.graphics._webglContext) {
          return _this.graphics._webglContext;
        }
        try {
          const names = ["webgl2", "webgl", "experimental-webgl"];
          const canvas = document.createElement("canvas");
          let gl;
          canvas.addEventListener("webglcontextlost", () => Events.emitter._fireEvent(Events.WEBGL_CONTEXT_LOSS), false);
          for (let index = 0; index < names.length && (names[index] === "webgl2" && Utils.query("compat") || (gl = canvas.getContext(names[index]), !gl)); index++);
          if (gl.isContextLost()) {
            window.__WEBGL_CONTEXT_LOSS = true;
            DISABLED = true;
            return false;
          }
          let output = {
            gpu: "unknown"
          };
          output.renderer = gl.getParameter(gl.RENDERER).toLowerCase();
          output.version = gl.getParameter(gl.VERSION).toLowerCase();
          output.glsl = gl.getParameter(gl.SHADING_LANGUAGE_VERSION).toLowerCase();
          output.extensions = gl.getSupportedExtensions();
          output.webgl2 = output.version.includes(["webgl 2", "webgl2"]);
          output.canvas = canvas;
          output.context = gl;
          if (_this.system.browser === "firefox" && _this.system.browserVersion >= 92) {
            output.gpu = output.renderer;
          } else {
            let info = gl.getExtension("WEBGL_debug_renderer_info");
            if (info) {
              let gpu = info.UNMASKED_RENDERER_WEBGL;
              output.gpu = gl.getParameter(gpu).toLowerCase();
            }
          }
          output.detect = function (matches) {
            if (output.gpu && output.gpu.toLowerCase().includes(matches)) {
              return true;
            }
            if (output.version && output.version.toLowerCase().includes(matches)) {
              return true;
            }
            for (let index = 0; index < output.extensions.length; index++) {
              if (output.extensions[index].toLowerCase().includes(matches)) {
                return true;
              }
            }
            return false;
          };
          if (!output.webgl2 && !output.detect("instance") && !window.AURA) {
            DISABLED = true;
          }
          _this.graphics._webglContext = output;
          return output;
        } catch (error) {
          return false;
        }
      },
      set: v => {
        if (v === false) {
          DISABLED = true;
        }
      }
    });
  }();
  this.graphics.metal = function () {
    if (!window.Metal) {
      return false;
    }
    let output = {};
    output.gpu = Metal.device.getName().toLowerCase();
    output.detect = function (matches) {
      return output.gpu.includes(matches);
    };
    return output;
  }();
  this.graphics.gpu = function () {
    if (!_this.graphics.webgl && !_this.graphics.metal) {
      return false;
    }
    let output = {};
    ["metal", "webgl"].forEach(name => {
      if (_this.graphics[name] && !output.identifier) {
        output.detect = _this.graphics[name].detect;
        output.identifier = _this.graphics[name].gpu;
      }
    });
    return output;
  }();
  this.graphics.canvas = !!document.createElement("canvas").getContext;
  const checkForStyle = function () {
    let _tagDiv;
    return function (prop) {
      _tagDiv = _tagDiv || document.createElement("div");
      const vendors = ["Khtml", "ms", "O", "Moz", "Webkit"];
      if (prop in _tagDiv.style) {
        return true;
      }
      prop = prop.replace(/^[a-z]/, val => val.toUpperCase());
      for (let index = vendors.length - 1; index >= 0; index--) {
        if (vendors[index] + prop in _tagDiv.style) {
          return true;
        }
      }
      return false;
    };
  }();
  this.styles = {};
  this.styles.filter = checkForStyle("filter");
  this.styles.blendMode = checkForStyle("mix-blend-mode");
  this.tween = {};
  this.tween.transition = checkForStyle("transition");
  this.tween.css2d = checkForStyle("transform");
  this.tween.css3d = checkForStyle("perspective");
  this.social = _this.agent.includes("instagram") ? "instagram" : _this.agent.includes("fban") || _this.agent.includes("fbav") || _this.agent.includes("fbios") ? "facebook" : (_this.agent.includes("twitter") || !!document.referrer && !!document.referrer.includes("//t.co/")) && "twitter";
}, "Static");
Class(function Component() {
  if (this.initClass) {
    return;
  }
  Inherit(this, Events);
  const _this = this;
  const _setters = {};
  const _flags = {};
  const _timers = [];
  const _loops = [];
  var _onDestroy;
  var _appStateBindings;
  function defineSetter(_this, prop) {
    _setters[prop] = {};
    Object.defineProperty(_this, prop, {
      set: function (v) {
        if (_setters[prop] && _setters[prop].s) {
          _setters[prop].s.call(_this, v);
        }
        v = null;
      },
      get: function () {
        if (_setters[prop] && _setters[prop].g) {
          return _setters[prop].g.apply(_this);
        }
      }
    });
  }
  this.classes = {};
  this.findParent = function (type) {
    let p = _this.parent;
    while (p) {
      p._cachedName ||= Utils.getConstructorName(p);
      if (p._cachedName == type) {
        return p;
      }
      p = p.parent;
    }
  };
  this.set = function (prop, callback) {
    if (!_setters[prop]) {
      defineSetter(this, prop);
    }
    _setters[prop].s = callback;
  };
  this.get = function (prop, callback) {
    if (!_setters[prop]) {
      defineSetter(this, prop);
    }
    _setters[prop].g = callback;
  };
  this.isPlayground = function (name) {
    return typeof name == "boolean" && !!Global.PLAYGROUND || Global.PLAYGROUND && Global.PLAYGROUND == (name || Utils.getConstructorName(_this));
  };
  this.initClass = function (clss) {
    if (!clss) {
      console.trace();
      throw "unable to locate class";
    }
    if (clss.instance) {
      return clss.instance();
    }
    const args = [].slice.call(arguments, 1);
    const child = Object.create(clss.prototype);
    child.parent = this;
    child.__afterInitClass = [];
    clss.apply(child, args);
    if (child.destroy) {
      const id = Utils.timestamp();
      this.classes[id] = child;
      this.classes[id].__id = id;
    }
    if (child.element) {
      const last = arguments[arguments.length - 1];
      if (Array.isArray(last) && last.length == 1 && last[0] instanceof child.element.constructor) {
        last[0].add(child.element);
      } else if (this.element && this.element.add && last !== null) {
        this.element.add(child.element);
      }
    }
    if (child.group) {
      const last = arguments[arguments.length - 1];
      if (this.group && last !== null) {
        this.group.add(child.group);
      }
    }
    if (typeof Hydra != "undefined" && Hydra.LOCAL) {
      let key = Utils.getConstructorName(child);
      if (key) {
        if (!Component.HMR.has(key)) {
          Component.HMR.set(key, []);
        }
        Component.HMR.get(key).push({
          ref: child,
          args: args
        });
      }
    }
    child.__afterInitClass.forEach(callback => {
      callback();
    });
    delete child.__afterInitClass;
    return child;
  };
  this.delayedCall = function (callback, time, scaledTime) {
    const timer = Timer.create(() => {
      if (_this && _this.destroy && callback) {
        callback();
      }
    }, time, scaledTime);
    _timers.push(timer);
    if (_timers.length > 50) {
      _timers.shift();
    }
    return timer;
  };
  this.clearTimers = function () {
    for (let index = _timers.length - 1; index >= 0; index--) {
      clearTimeout(_timers[index]);
    }
    _timers.length = 0;
  };
  this.startRender = function (callback, fps, obj) {
    if (typeof fps != "number") {
      obj = fps;
      fps = undefined;
    }
    for (let index = 0; index < _loops.length; index++) {
      if (_loops[index].callback == callback) {
        return;
      }
    }
    let flagInvisible = _ => {
      if (!_this._invisible) {
        _this._invisible = true;
        if (_this.onInvisible) {
          _this.onInvisible();
        }
      }
    };
    let loop = (a, b, c, d) => {
      if (!_this.startRender) {
        return false;
      }
      let p = _this;
      while (p) {
        if (p.visible === false) {
          return flagInvisible();
        }
        if (p.group && p.group.visible === false) {
          return flagInvisible();
        }
        p = p.parent;
      }
      if (_this._invisible !== false) {
        _this._invisible = false;
        if (_this.onVisible) {
          _this.onVisible();
        }
      }
      try {
        callback(a, b, c, d);
      } catch (error) {
        let evt = {
          callback: callback,
          error: error,
          component: _this,
          preventStopRender: false
        };
        Events.emitter._fireEvent(Render.RENDER_CALLBACK_ERROR, evt);
        if (!evt.preventStopRender) {
          _this.stopRender(callback, obj);
        }
      }
      return true;
    };
    _loops.push({
      callback: callback,
      loop: loop,
      obj: obj
    });
    if (obj) {
      if (obj == RenderManager.NATIVE_FRAMERATE) {
        Render.start(loop, null, true);
      } else {
        RenderManager.schedule(loop, obj);
      }
    } else {
      Render.start(loop, fps);
    }
  };
  this.onResize = function (callback, callInitial = true) {
    if (callInitial) {
      callback();
    }
    this.events.sub(Events.RESIZE, callback);
  };
  this.stopRender = function (callback, obj) {
    for (let index = 0; index < _loops.length; index++) {
      if (_loops[index].callback == callback) {
        let loop = _loops[index].loop;
        if (obj) {
          RenderManager.unschedule(loop, obj);
        }
        Render.stop(loop);
        _loops.splice(index, 1);
      }
    }
  };
  this.clearRenders = function () {
    for (let index = 0; index < _loops.length; index++) {
      let {
        loop: loop,
        obj: obj
      } = _loops[index];
      if (obj) {
        RenderManager.unschedule(loop, obj);
      } else {
        Render.stop(loop);
      }
    }
    _loops.length = 0;
  };
  this.wait = function (object, key, callback) {
    const promise = Promise.create();
    let condition;
    let appState;
    if (typeof object == "string") {
      callback = key;
      key = object;
      object = _this;
    }
    if (key?.includes?.("/")) {
      appState = AppState;
    }
    if (object.isAppState) {
      appState = object;
    }
    if (typeof object == "number" && arguments.length === 1) {
      _this.delayedCall(promise.resolve, object);
      return promise;
    }
    if (typeof object == "function" && arguments.length === 1) {
      condition = object;
      object = _this;
    }
    if (typeof object == "function" && typeof callback == "string") {
      let _object = object;
      object = key;
      key = callback;
      callback = _object;
    }
    callback = callback || promise.resolve;
    if (!condition) {
      if (appState) {
        condition = () => !!appState.get(key);
      } else if (key?.charAt?.(0) === "!") {
        key = key.slice(1);
        condition = () => !object[key] && (typeof object.flag != "function" || !object.flag(key));
      } else {
        condition = () => !!object[key] || typeof object.flag == "function" && !!object.flag(key);
      }
    }
    if (condition()) {
      callback();
    } else {
      Render.start(function test() {
        if (!object || !_this.flag || object.destroy === null) {
          return Render.stop(test);
        }
        if (condition()) {
          callback();
          Render.stop(test);
        }
      });
    }
    return promise;
  };
  this.bindState = function (appState, key, ...rest) {
    if (appState.then) {
      return (async () => _this.bindState(await appState, key, ...rest))();
    }
    if (typeof appState == "object" && appState.constructor === Object && !appState.isAppState) {
      appState = AppState.createLocal(appState);
    }
    _appStateBindings ||= [];
    let binding = (appState._bind || appState.bind).bind(appState)(key, ...rest);
    _appStateBindings.push(binding);
    binding._bindOnDestroy(() => {
      _appStateBindings.remove(binding);
    });
    return binding;
  };
  this.flag = function (name, value, time) {
    if (value === undefined) {
      return _flags[name];
    }
    _flags[name] = value;
    if (time) {
      clearTimeout(_flags[name + "_timer"]);
      _flags[name + "_timer"] = this.delayedCall(() => {
        _flags[name] = !_flags[name];
      }, time);
    }
  };
  this.destroy = function () {
    if (this.removeDispatch) {
      this.removeDispatch();
    }
    if (this.onDestroy) {
      this.onDestroy();
    }
    if (this.fxDestroy) {
      this.fxDestroy();
    }
    if (_onDestroy) {
      _onDestroy.forEach(cb => cb());
      _onDestroy = null;
    }
    for (let id in this.classes) {
      var clss = this.classes[id];
      if (clss && clss.destroy) {
        clss.destroy();
      }
    }
    this.classes = null;
    if (Hydra.LOCAL) {
      let key = Utils.getConstructorName(this);
      let array = Component.HMR.get(key);
      if (array) {
        array.remove(this);
      }
    }
    if (this.clearRenders) {
      this.clearRenders();
    }
    if (this.clearTimers) {
      this.clearTimers();
    }
    if (this.element && window.GLUI && this.element instanceof GLUIObject) {
      this.element.remove();
    }
    this.events &&= this.events.destroy();
    if (this.parent && this.parent.__destroyChild) {
      this.parent.__destroyChild(this.__id);
    }
    if (_appStateBindings) {
      while (_appStateBindings.length > 0) {
        _appStateBindings[_appStateBindings.length - 1].destroy?.();
      }
    }
    return Utils.nullObject(this);
  };
  this._bindOnDestroy = function (cb) {
    _onDestroy ||= [];
    _onDestroy.push(cb);
  };
  this.__destroyChild = function (name) {
    delete this.classes[name];
  };
  this.navigate = function (route) {
    let p = _this.parent;
    while (p) {
      if (p.navigate) {
        p.navigate(route);
      }
      p = p.parent;
    }
  };
}, _ => {
  Component.HMR = new Map();
  Component.HMR_INSTANCE_RELOADED = "Component.HMR_INSTANCE_RELOADED";
});
Class(function Model() {
  Inherit(this, Component);
  Namespace(this);
  const _this = this;
  const _storage = {};
  const _requests = {};
  let _data = 0;
  let _triggered = 0;
  this.push = function (name, val) {
    _storage[name] = val;
  };
  this.pull = function (name) {
    return _storage[name];
  };
  this.waitForData = this.promiseData = function (num = 1) {
    _data += num;
  };
  this.fulfillData = this.resolveData = function () {
    _triggered++;
    if (_triggered == _data) {
      _this.dataReady = true;
    }
  };
  this.ready = function (callback) {
    let promise = Promise.create();
    if (callback) {
      promise.then(callback);
    }
    _this.wait(_this, "dataReady").then(promise.resolve);
    return promise;
  };
  this.initWithData = function (data) {
    _this.STATIC_DATA = data;
    for (var key in _this) {
      var model = _this[key];
      var init = false;
      for (var i in data) {
        if (i.toLowerCase().replace(/-/g, "") == key.toLowerCase()) {
          init = true;
          if (model.init) {
            model.init(data[i]);
          }
        }
      }
      if (!init && model.init) {
        model.init();
      }
    }
    if (_this.init) {
      _this.init(data);
    }
  };
  this.loadData = function (url, callback) {
    let promise = Promise.create();
    callback ||= promise.resolve;
    var _this = this;
    get(url + "?" + Utils.timestamp()).then(deltaTime => {
      defer(() => {
        _this.initWithData(deltaTime);
        callback(deltaTime);
      });
    });
    return promise;
  };
  this.handleRequest = function (type, callback) {
    _requests[type] = callback;
  };
  this.makeRequest = async function (type, data, mockData = {}) {
    if (typeof type == "function") {
      mockData = type;
      data = null;
      type = null;
    }
    if (typeof data == "function") {
      mockData = data;
      data = null;
    }
    if (typeof mockData == "function") {
      mockData = await mockData();
    }
    if (mockData?.reflow) {
      return mockData;
    }
    if (!_requests[type]) {
      console.warn(`Missing data handler for ${type} with mockData`, mockData);
      if (typeof mockData == "function") {
        mockData = mockData();
      }
      if (Array.isArray(mockData)) {
        return new StateArray(mockData);
      } else {
        return AppState.createLocal(mockData);
      }
    }
    let result = await _requests[type](data, mockData);
    if (!(result instanceof StateArray) && !result.createLocal) {
      throw `makeRequest ${type} must return either an AppState or StateArray`;
    }
    return result;
  };
  this.request = async function (type, data, mockData) {
    if (typeof type == "function") {
      mockData = type;
      data = null;
      type = null;
    }
    if (typeof data == "function") {
      mockData = data;
      data = null;
    }
    if (typeof mockData == "function") {
      mockData = await mockData();
    }
    if (mockData?.reflow) {
      return mockData;
    }
    if (!_requests[type]) {
      if (Array.isArray(mockData)) {
        return new StateArray(mockData);
      } else {
        return AppState.createLocal(mockData);
      }
    }
    let result = await _requests[type](data, mockData);
    if (Array.isArray(result)) {
      result = new StateArray(result);
    } else if (typeof result == "object") {
      result = AppState.createLocal(result);
    }
    if (!(result instanceof StateArray) && !result.createLocal) {
      throw `makeRequest ${type} must return either an AppState or StateArray`;
    }
    return result;
  };
});
Class(function Data() {
  Inherit(this, Model);
}, "static");
Class(function Modules() {
  const _modules = {};
  const _constructors = {};
  function exec() {
    for (let m in _modules) {
      for (let key in _modules[m]) {
        let module = _modules[m][key];
        if (!module._ready) {
          module._ready = true;
          if (module.exec) {
            module.exec();
          }
        }
      }
    }
  }
  defer(exec);
  this.Module = function (module) {
    let m = new module();
    let name = module.toString().slice(0, 100).match(/function ([^\(]+)/);
    if (name) {
      m._ready = true;
      name = name[1];
      _modules[name] = {
        index: m
      };
      _constructors[name] = module;
    } else {
      _modules[m.module] ||= {};
      _modules[m.module][m.path] = m;
    }
  };
  this.require = function (path) {
    let root;
    if (path.includes("/")) {
      root = path.split("/")[0];
      path = path.replace(root + "/", "");
    } else {
      root = path;
      path = "index";
    }
    return function requireModule(root, path) {
      let module = _modules[root];
      if (!module) {
        throw `Module ${root} not found`;
      }
      module = module[path];
      if (!module._ready) {
        module._ready = true;
        if (module.exec) {
          module.exec();
        }
      }
      return module;
    }(root, path).exports;
  };
  this.getConstructor = function (name) {
    return _constructors[name];
  };
  this.modulesReady = async function () {
    let modules = [...arguments].flat();
    await Promise.all(modules.map(name => Modules.moduleReady(name)));
  };
  this.moduleReady = function (name) {
    let promise = Promise.create();
    let check = function () {
      if (_modules[name]) {
        Render.stop(check);
        promise.resolve();
      }
    };
    Render.start(check);
    return promise;
  };
  window.Module = this.Module;
  if (!window._NODE_) {
    window.requireNative = window.require;
    window.require = this.require;
  }
}, "Static");
Class(function StateWrapper(_array) {
  const _this = this;
  Inherit(this, Component);
  this.bind = this.listen = function (key, callback) {
    _array.forEach(async obj => {
      await obj.wait("__ready");
      _this.bindState(obj.state, key, data => {
        callback({
          target: obj,
          data: data
        });
      });
    });
  };
});
Class(function StateInitializer(Class, _ref, _params, _stateRef) {
  Inherit(this, Component);
  const _this = this;
  var _initTime = Render.TIME;
  function parseState(state) {
    if (!state.includes("/")) {
      state = _this.parent.fragName + "/" + state;
    }
    return state;
  }
  function onInit(bool) {
    _initTime = Render.TIME;
    if (bool) {
      for (let key in _params) {
        if (_params[key].includes?.("#x#")) {
          _params[key] = _params[key].replace(/#x#/g, "");
        }
        if (_params[key].includes?.("_this.")) {
          _params[key] = _this.parent[_params[key].split("_this.")[1]];
        }
      }
      _this.parent[_ref] = _this.parent.initClass(Class, _params);
    } else {
      _this.parent[_ref] = _this.parent[_ref]?.destroy();
    }
  }
  async function onInit3D() {
    await _this.wait(Math.max(1000 - (Render.TIME - _initTime), 0));
    await _this.wait(_ => !!_this.parent[_ref]);
    let ref = _this.parent[_ref];
    if (ref.nuke) {
      await Initializer3D.uploadNuke(ref.nuke);
    }
    const group = ref.layout || ref.scene || ref.group || ref.element?.group;
    if (group) {
      await Initializer3D.uploadAllAsync(group);
    }
  }
  this.ref = _ref;
  (function () {
    if (!_stateRef.init) {
      throw "StateInitializer required init parameter";
    }
    if (_stateRef.init.includes?.("#x#")) {
      if (eval(_stateRef.init.replace(/#x#/g, ""))) {
        onInit(true);
      }
    } else if (_stateRef.init == "true" || _stateRef.init == 1) {
      onInit(true);
    } else {
      _this.bindState(AppState, parseState(_stateRef.init), onInit);
    }
    if (_stateRef.init3d) {
      _this.bindState(AppState, parseState(_stateRef.init3d), onInit3D);
    }
  })();
  this.force = function () {
    AppState.set(parseState(_stateRef.init), true);
  };
});
Class(function Initialization() {
  this.initSync = async function (obj) {
    await Initializer3D.uploadAll(obj);
  };
  this.initAsync = async function (obj) {
    await Initializer3D.uploadAllAsync(obj);
  };
});
Class(function FragUIHelper(_obj, _root) {
  Inherit(this, Component);
  const _this = this;
  const invalidDomAttrs = ["refname", "refname", "_innertext", "_type", "_placeholder"];
  const _createdObjs = new Map();
  function isLowerCase(str) {
    return str.charAt(0) == str.charAt(0).toLowerCase();
  }
  function isCustomComponentType(type) {
    return !isLowerCase(type) && type !== "UI" && type !== "GLObject" && type !== "glObject" && type !== "glObj" && type !== "GLText" && type !== "glText" && type !== "HydraObject";
  }
  function findStateObject(text) {
    return text.match(/\$(.*)\./)[1];
  }
  function getPropByString(obj, propString) {
    if (!propString) {
      return obj;
    }
    var props = propString.split(".");
    for (var index = 0, iLen = props.length - 1; index < iLen; index++) {
      var candidate = obj[props[index]];
      if (candidate === undefined) {
        break;
      }
      obj = candidate;
    }
    return obj[props[index]];
  }
  function parseTextBindings(text) {
    let binds = [];
    while (text.match(/\$(.*)\./)) {
      let match = text.match(/\$(.*)\./);
      let split = text.split(match[0]);
      split[0] = split[0] + "@[";
      split[1] = split[1].split(" ");
      let name = split[1][0];
      split[1][0] += "]";
      split[1] = split[1].join(" ");
      text = split.join("");
      binds.push(name);
    }
    return [binds, text];
  }
  function parseTextGlobalBindings(text) {
    let binds = [];
    while (text.match(/\$(\w*)\/(\w*)/)) {
      let match = text.match(/\$(\w*)\/(\w*)/);
      let split = text.split(match[0]);
      split[0] = split[0] + "@[";
      split[1] = split[1].split(" ");
      let name = match[0].slice(1).trim();
      split[1][0] = name;
      split[1][0] += "]";
      split[1] = split[1].join(" ");
      text = split.join("");
      binds.push(name);
    }
    return [binds, text];
  }
  function parseCSSTransformStr(obj) {
    let data = {};
    obj.split(",").forEach(param => {
      let [a, b] = param.split(":");
      a = a.trim();
      b = b.trim();
      if (!isNaN(b)) {
        b = Number(b);
      }
      data[a] = b;
    });
    return data;
  }
  function doConstructor(obj) {
    switch (obj._type) {
      case "UI":
        return _this.parent.element || _this.parent.getDOMElement?.();
      case "GLObject":
      case "glObject":
      case "glObj":
        if (obj.width && obj.height && obj.bg) {
          return $gl(Number(obj.width), Number(obj.height), obj.bg);
        } else {
          return $gl();
        }
      case "GLText":
      case "glText":
        if (obj._innerText.match?.(/\$(.*)\./)) {
          let {
            font: font,
            fontSize: fontSize,
            fontColor: fontColor,
            _innerText: _innerText,
            ...options
          } = obj;
          let $text = $glText(obj._innerText, obj.font, Number(obj.fontSize), {
            color: fontColor,
            ...options
          });
          let state = findStateObject(obj._innerText);
          let ref = state;
          const stateAsNumber = Number(ref);
          if (!isNaN(stateAsNumber)) {
            $obj.html(obj._innerText);
            return $glText(obj._innerText, obj.font, Number(obj.fontSize), {
              color: obj.fontColor,
              width: obj.width
            });
          }
          if (ref.includes(".")) {
            let split = state.split(".");
            ref = split[0];
            split.shift();
            state = split.join(".");
          }
          _this.wait(_this.parent, ref).then(_ => {
            let [binds, text] = parseTextBindings(obj._innerText);
            $text.setText(text);
            _this.parent.bindState(ref == state ? _this.parent[ref] : getPropByString(_this.parent[ref], state), binds, $text);
          });
          return $text;
        }
        if (obj._innerText.match?.(/\$(\w*)\/(\w*)/)) {
          let [binds, text] = parseTextGlobalBindings(obj._innerText);
          let {
            font: font,
            fontSize: fontSize,
            fontColor: fontColor,
            _innerText: _innerText,
            ...options
          } = obj;
          let $text = $glText(obj._innerText, obj.font, Number(obj.fontSize), {
            color: fontColor,
            ...options
          });
          _this.parent.bindState(AppState, binds, $text);
          return $text;
        }
        {
          let {
            font: font,
            fontSize: fontSize,
            fontColor: fontColor,
            _innerText: _innerText,
            ...options
          } = obj;
          return $glText(obj._innerText, obj.font, Number(obj.fontSize), {
            color: fontColor,
            ...options
          });
        }
      default:
        let $obj = $(obj.className || obj.refName || "h", obj._type != "HydraObject" ? obj._type : "div");
        if (obj.width && obj.height) {
          $obj.size(obj.width, obj.height);
        }
        if (obj.font) {
          $obj.fontStyle(obj.font, Number(obj.fontSize), obj.fontColor);
        }
        if (obj._innerText) {
          if (obj._innerText.match?.(/\$(.*)\./)) {
            let state = findStateObject(obj._innerText);
            let ref = state;
            const stateAsNumber = Number(ref);
            if (!isNaN(stateAsNumber)) {
              $obj.html(obj._innerText);
              return $obj;
            }
            if (ref.includes(".")) {
              let split = state.split(".");
              ref = split[0];
              split.shift();
              state = split.join(".");
            }
            _this.wait(_this.parent, ref).then(_ => {
              let [binds, text] = parseTextBindings(obj._innerText);
              $obj.html?.(text);
              _this.parent?.bindState(ref == state ? _this.parent[ref] : getPropByString(_this.parent[ref], state), binds, $obj);
            });
          } else if (obj._innerText.match?.(/\$(\w*)\/(\w*)/)) {
            let [binds, text] = parseTextGlobalBindings(obj._innerText);
            $obj.html(text);
            _this.parent.bindState(AppState, binds, $obj);
          } else {
            $obj.html(obj._innerText);
          }
        }
        return $obj;
    }
  }
  function applyValues(obj, $obj) {
    const callObjKeyVal = key => new Promise(resolve => {
      const applyValue = val => {
        if (!($obj instanceof GLUIObject) && !($obj instanceof GLUIText) || key !== "width" && key !== "height") {
          if (typeof $obj[key] == "function") {
            $obj[key](val);
          } else {
            if ($obj instanceof HydraObject && !invalidDomAttrs.includes(key.toLowerCase())) {
              if (key === "className") {
                if (typeof val != "string" || typeof $obj.div.className != "string") {
                  return;
                }
                $obj.classList().add(...val.split(/\s+/));
                if ($obj.div.className.includes("$")) {
                  $obj.div.classList.forEach(className => {
                    if (className.startsWith("$")) {
                      $obj.div.classList.remove(className);
                    }
                  });
                }
              } else {
                $obj.attr(FragUIHelper.SVG_ALIAS.get(key) || key, val);
              }
            }
            $obj[key] = val;
          }
        }
      };
      const callFn = async () => {
        let val = isNaN(obj[key]) ? obj[key] : Number(obj[key]);
        if (typeof val == "string") {
          if (val.match(/\$(.*)\./)) {
            let stateStr = findStateObject(val);
            let state = _this.parent[stateStr];
            if (!state) {
              await _this.wait(_this.parent, stateStr);
              state = _this.parent[stateStr];
            }
            if (state.then) {
              state = await state;
            }
            let [binds] = parseTextBindings(val);
            return _this.parent.bindState(state, binds, dataVal => applyValue(dataVal));
          }
          if (val.match(/\$(\w*)\/(\w*)/)) {
            let [binds] = parseTextGlobalBindings(val);
            return _this.parent.bindState(AppState, binds, dataVal => applyValue(dataVal));
          }
          if (val.startsWith("$") && val != "$element") {
            return applyValue(_this.parent[val.slice(1)]);
          }
        }
        applyValue(val);
      };
      if (_this.parent.__afterInitClass) {
        return _this.parent.__afterInitClass.push(() => resolve(callFn()));
      }
      resolve(callFn());
    });
    for (let key in obj) {
      if (key !== "_type" && key !== "refName" && key !== "children" && key !== "display") {
        if (key == "shader") {
          let shader = _this.initClass(Shader, obj[key], {
            tMap: {
              value: null
            }
          });
          if (window[shader.vsName]) {
            let mesh = $obj.mesh || {};
            mesh.shaderClass = _this.parent.initClass(window[shader.vsName], mesh, shader);
          }
          $obj.useShader(shader);
        }
        if (obj.width && obj.height && $obj.size) {
          $obj.size(isNaN(obj.width) ? obj.width : Number(obj.width), isNaN(obj.height) ? obj.height : Number(obj.height));
        }
        if (key == "css" || key == "transform") {
          $obj[key](parseCSSTransformStr(obj[key]));
        } else if (key == "onClick" || key == "onHover") {
          if ($obj.useShader) {
            _this.wait(_ => !!_this.parent[obj[key].slice(1)]).then(_ => {
              const interactHandle = _this.parent[obj[key].slice(1)];
              $obj["__interact" + key] = interactHandle;
            });
            _this.wait(_ => !!$obj.__interactonHover && !!$obj.__interactonClick).then(_ => {
              if ($obj.__interactonHover) {
                $obj.interact($obj.__interactonHover, $obj.__interactonClick, obj.seoLink, obj.seoText);
                delete $obj.__interactonClick;
                delete $obj.__interactonHover;
              }
            });
          } else {
            _this.wait(_ => !!_this.parent[obj[key].slice(1)]).then(_ => {
              const interactHandle = _this.parent[obj[key].slice(1)];
              let hoverFn = key === "onHover" ? interactHandle : null;
              let clickFn = key === "onClick" ? interactHandle : null;
              $obj.interact(hoverFn, clickFn, obj.seoLink, obj.seoText);
            });
          }
        } else if (typeof $obj[key] == "function") {
          if (key == "size") {
            let size = obj.size.split(",");
            size.map(x => Number(x));
            $obj.size(size[0], size[1]);
            continue;
          }
          if (obj[key] === 1) {
            obj[key] = undefined;
          }
          callObjKeyVal(key);
        } else {
          callObjKeyVal(key);
        }
      }
    }
  }
  function convertToUsableRef(str) {
    if (str.startsWith("$")) {
      str = str.slice(1);
    }
    let ref = str;
    let state = str;
    if (str.includes(".")) {
      let split = str.split(".");
      state = split[0];
      split.shift();
      ref = split.join(".");
    }
    return [state, ref];
  }
  function create(obj, parent, isDeferredPhase = false) {
    if (isCustomComponentType(obj._type)) {
      if (propsRequireDefer(obj)) {
        if (!isDeferredPhase) {
          obj._placeholder = document.createElement("span");
          (parent.element || parent)?.add(obj._placeholder);
          return;
        }
      } else if (isDeferredPhase) {
        return createChildren(obj, _createdObjs.get(obj), isDeferredPhase);
      }
      let params = {};
      let paramsState;
      for (let key in obj) {
        if (key !== "_type" && key !== "refName" && key !== "children" && key !== "display" && key !== "_placeholder" && key !== "conditional") {
          params[key] = obj[key];
          if (params[key].match?.(/\$(.*)\./)) {
            let [state, ref] = convertToUsableRef(params[key]);
            if (state == ref) {
              params[key] = _this.parent[state];
            } else if (_this.parent[state]?.isAppState && ref.indexOf(".") < 0) {
              let [binds, text] = parseTextBindings(params[key]);
              let binding = newValue => {
                if (paramsState) {
                  paramsState[key] = newValue;
                } else {
                  params[key] = newValue;
                }
              };
              binding._string = text;
              _this.parent.bindState(_this.parent[state], binds, binding);
            } else {
              params[key] = getPropByString(_this.parent[state], ref);
            }
          } else if (params[key].match?.(/\$(\w*)\/(\w*)/)) {
            let [binds, text] = parseTextGlobalBindings(params[key]);
            let binding = newValue => {
              if (paramsState) {
                paramsState[key] = newValue;
              } else {
                params[key] = newValue;
              }
            };
            binding._string = text;
            _this.parent.bindState(AppState, binds, binding);
          } else if (params[key].startsWith?.("$")) {
            let pk = params[key];
            let value = _this.parent[pk.slice(1)];
            if (value == null) {
              params["wait_" + key] = _this.wait(_this.parent, pk.slice(1)).then(_ => _this.parent[pk.slice(1)]);
              params[key] = undefined;
            } else {
              params[key] = value;
            }
          }
        }
      }
      if (obj._type == "ViewState") {
        params.__parent = parent;
      }
      let $obj = _this.parent.initClass(window[obj._type], paramsState = AppState.createLocal(params, true), isDeferredPhase ? null : [parent.element || parent]);
      if (isDeferredPhase) {
        if ($obj.element) {
          obj._placeholder.replaceWith($obj.element.div);
          const $parent = parent.element || parent;
          if ($parent) {
            $parent._children.push($obj.element);
            $obj.element._parent = $parent;
          }
          if ($obj.element.onMountedHook) {
            defer(_ => {
              $obj.element.onMountedHook();
              delete $obj.element.onMountedHook;
            });
          }
        } else {
          obj._placeholder.parentNode.removeChild(obj._placeholder);
        }
        delete obj._placeholder;
      }
      _this.parent[obj.refName] = $obj;
      _createdObjs.set(obj, $obj);
      createChildren(obj, $obj, isDeferredPhase);
      if (params.css) {
        $obj.element.css(parseCSSTransformStr(params.css));
      }
      return;
    }
    if (isDeferredPhase) {
      return createChildren(obj, _createdObjs.get(obj), isDeferredPhase);
    }
    let $obj = doConstructor(obj);
    if (obj.conditional !== undefined && _this.parent.state) {
      if (_this.parent.state.get(obj.conditional)) {
        $obj.show?.();
      } else {
        $obj.hide?.();
      }
      _this.bindState(_this.parent.state, obj.conditional, bool => {
        if (bool) {
          $obj.show?.();
        } else {
          $obj.hide?.();
        }
      });
    }
    if (obj.addTo) {
      let addTo = obj.addTo.includes(".") || obj.addTo == "Stage" ? eval(obj.addTo) : _this.parent.element;
      addTo.add($obj);
    } else if (parent) {
      parent.add($obj);
    }
    applyValues(obj, $obj);
    $obj?.transform?.();
    if (obj.refName) {
      _this.parent[obj.refName] = $obj;
    }
    _createdObjs.set(obj, $obj);
    createChildren(obj, $obj, isDeferredPhase);
  }
  async function createChildren(obj, $obj, isDeferredPhase = false) {
    obj.children.forEach(o => create(o, $obj, isDeferredPhase));
    if (!isDeferredPhase && obj === _obj && anyChildrenRequireDefer(obj)) {
      await defer();
      obj.children.forEach(o => create(o, $obj, true));
    }
    if (obj === _obj) {
      _createdObjs.clear();
    }
  }
  function propsRequireDefer(obj) {
    if (isCustomComponentType(obj._type)) {
      for (let key in obj) {
        if (key === "_type" || key === "refName" || key === "children" || key === "display" || key === "_placeholder") {
          continue;
        }
        let param = obj[key];
        if (param.startsWith?.("$")) {
          return true;
        }
      }
    }
    return false;
  }
  function anyChildrenRequireDefer(obj) {
    return obj.children.some(o => !!propsRequireDefer(o) || anyChildrenRequireDefer(o));
  }
  if (!_obj.addTo && _obj._type != "UI") {
    _obj.addTo = "$element";
  }
  if (_root) {
    applyValues(_root, _this.parent.element);
  }
  create(_obj);
}, _ => {
  FragUIHelper.SVG_ALIAS = new Map([["acceptCharset", "accept-charset"], ["htmlFor", "for"], ["httpEquiv", "http-equiv"], ["crossOrigin", "crossorigin"], ["accentHeight", "accent-height"], ["alignmentBaseline", "alignment-baseline"], ["arabicForm", "arabic-form"], ["baselineShift", "baseline-shift"], ["capHeight", "cap-height"], ["clipPath", "clip-path"], ["clipRule", "clip-rule"], ["colorInterpolation", "color-interpolation"], ["colorInterpolationFilters", "color-interpolation-filters"], ["colorProfile", "color-profile"], ["colorRendering", "color-rendering"], ["dominantBaseline", "dominant-baseline"], ["enableBackground", "enable-background"], ["fillOpacity", "fill-opacity"], ["fillRule", "fill-rule"], ["floodColor", "flood-color"], ["floodOpacity", "flood-opacity"], ["fontFamily", "font-family"], ["fontSize", "font-size"], ["fontSizeAdjust", "font-size-adjust"], ["fontStretch", "font-stretch"], ["fontStyle", "font-style"], ["fontVariant", "font-variant"], ["fontWeight", "font-weight"], ["glyphName", "glyph-name"], ["glyphOrientationHorizontal", "glyph-orientation-horizontal"], ["glyphOrientationVertical", "glyph-orientation-vertical"], ["horizAdvX", "horiz-adv-x"], ["horizOriginX", "horiz-origin-x"], ["imageRendering", "image-rendering"], ["letterSpacing", "letter-spacing"], ["lightingColor", "lighting-color"], ["markerEnd", "marker-end"], ["markerMid", "marker-mid"], ["markerStart", "marker-start"], ["overlinePosition", "overline-position"], ["overlineThickness", "overline-thickness"], ["paintOrder", "paint-order"], ["panose-1", "panose-1"], ["pointerEvents", "pointer-events"], ["renderingIntent", "rendering-intent"], ["shapeRendering", "shape-rendering"], ["stopColor", "stop-color"], ["stopOpacity", "stop-opacity"], ["strikethroughPosition", "strikethrough-position"], ["strikethroughThickness", "strikethrough-thickness"], ["strokeDasharray", "stroke-dasharray"], ["strokeDashoffset", "stroke-dashoffset"], ["strokeLinecap", "stroke-linecap"], ["strokeLinejoin", "stroke-linejoin"], ["strokeMiterlimit", "stroke-miterlimit"], ["strokeOpacity", "stroke-opacity"], ["strokeWidth", "stroke-width"], ["textAnchor", "text-anchor"], ["textDecoration", "text-decoration"], ["textRendering", "text-rendering"], ["transformOrigin", "transform-origin"], ["underlinePosition", "underline-position"], ["underlineThickness", "underline-thickness"], ["unicodeBidi", "unicode-bidi"], ["unicodeRange", "unicode-range"], ["unitsPerEm", "units-per-em"], ["vAlphabetic", "v-alphabetic"], ["vHanging", "v-hanging"], ["vIdeographic", "v-ideographic"], ["vMathematical", "v-mathematical"], ["vectorEffect", "vector-effect"], ["vertAdvY", "vert-adv-y"], ["vertOriginX", "vert-origin-x"], ["vertOriginY", "vert-origin-y"], ["wordSpacing", "word-spacing"], ["writingMode", "writing-mode"], ["xmlnsXlink", "xmlns:xlink"], ["xHeight", "x-height"]]);
});
Class(function XComponent() {
  const _this = this;
  var _state;
  function createState() {
    return _state || ((_state = AppState.createLocal())._bind = _state.bind, _state.bind = function (key, callback) {
      _this.bindState(_state, key, callback);
    }, _state.fire = function (key, value) {
      _state.set(key, value, true);
    }, AppState.set(_this.fragName + "/state", _state), _state);
  }
  _this.fragName = "overwritten in descendent";
  _this.contexts = "overwritten in descendent";
  _this.help = function () {
    console.groupCollapsed(`Fragment ${_this.fragName} Overview`);
    console.log(`Your context(s) are: ${_this.contexts}`);
    console.log("You have access to the following $ methods:");
    for (let key in _this) {
      if (key.charAt(0) != "_") {
        if (!key.includes(["flag", "initClass", "classes", "events", "parent", "findParent", "bindState"])) {
          console.log("$" + key);
        }
      }
    }
    console.groupEnd();
  };
  _this.set = function (key, value = Utils.uuid()) {
    if (!key.includes("/")) {
      key = _this.fragName + "/" + key;
    }
    AppState.set(key, value);
  };
  _this.fn = function (key, callback) {
    if (callback && typeof callback != "function") {
      throw "$fn requires callback to be a function";
    }
    if (!callback) {
      return _this.get(key);
    }
    _this.set(key, callback);
  };
  _this.fire = function (key, value = Utils.uuid()) {
    if (!key.includes("/")) {
      key = _this.fragName + "/" + key;
    }
    AppState.set(key, value, true);
  };
  _this.bind = _this.listen = function (key, callback, ref) {
    if (typeof ref == "function" && typeof callback == "string") {
      let rref = key;
      key = callback;
      callback = ref;
      ref = rref;
    }
    if (ref) {
      if (ref.state && ref.state.isAppState) {
        ref = ref.state;
      }
      if (ref.isAppState) {
        return _this.bindState(ref, key, callback);
      } else {
        return _this.events.sub(ref, key, callback);
      }
    } else if (key.startsWith("hydra_")) {
      return _this.events.sub(key, callback);
    } else {
      if (!key.includes("/")) {
        key = _this.fragName + "/" + key;
      }
      return _this.bindState(AppState, key, callback);
    }
  };
  _this.get = function (key, noPromise) {
    if (!key.includes("/")) {
      key = _this.fragName + "/" + key;
    }
    let value = AppState.get(key);
    if (value !== undefined || noPromise) {
      return value;
    }
    {
      let timer;
      let promise = Promise.create();
      const cb = _ => {
        value = AppState.get(key);
        if (value !== undefined) {
          clearTimeout(timer);
          promise.resolve(value);
          Render.stop(cb);
        }
      };
      Render.start(cb, 24);
      if (Hydra.LOCAL) {
        timer = _this.delayedCall(_ => {
          console.warn(`$get ${key} has timed out after 5 seconds`);
        }, 5000);
      }
      return promise;
    }
  };
  if (!_this.state) {
    Object.defineProperty(_this, "state", {
      set: function (v) {
        throw "Don't override state!";
      },
      get: function () {
        return createState();
      }
    });
  }
  this.createUIL = function () {
    let input = InputUIL.create.apply(this, arguments);
    let appState = AppState.createLocal();
    if (arguments[arguments.length - 1] == UIL.cms) {
      input.CMS = true;
    }
    let promise = Promise.create();
    appState.ready = _ => promise;
    input.onUpdate = key => {
      let val = input.get(key);
      if (!isNaN(val)) {
        val = Number(val);
      }
      appState.set(key, val);
      if (promise) {
        defer(_ => {
          promise?.resolve();
          promise = null;
        });
      }
    };
    return [input, appState];
  };
  this.requestData = Data.makeRequest;
  this.fulfillDataRequest = Data.request;
  this._bindOnDestroy(_ => {
    _state?.destroy?.();
    AppState.clearKeysMatching(_this.fragName + "/");
  });
  this.gl = window.$gl;
  this.glText = window.$glText;
  this.createState = createState;
  this.createFragment = this.initClass;
  _this.waitLayers = async _ => {
    if (_this.parent.layout?.getAllLayers) {
      _this.layers = await _this.parent.layout.getAllLayers();
    }
    if (_this.parent?.getAllLayers) {
      _this.layers = await _this.parent.getAllLayers();
    }
  };
});
Class(function DerivedState() {
  Inherit(this, Component);
  const _this = this;
  var _cb;
  var _map = {};
  function update() {
    let truthy = true;
    for (let key in _map) {
      if (!_map[key]) {
        truthy = false;
      }
    }
    _cb(truthy);
  }
  this.bind = function (callback) {
    _cb = callback;
  };
  this.truthy = function (state, key, validator) {
    if (typeof state == "string") {
      validator = key;
      key = state;
      state = null;
    }
    if (!key.includes("/") && !state) {
      key = _this.parent.fragName + "/" + key;
    }
    state = state || AppState;
    _this.bindState(state, key, bool => {
      _map[key] = validator != null ? validator && !!bool : !!bool;
      update();
    });
  };
  this.eq = function (state, key, statement) {
    if (typeof state == "string") {
      statement = key;
      key = state;
      state = null;
    }
    if (!key.includes("/") && !state) {
      key = _this.parent.fragName + "/" + key;
    }
    state = state || AppState;
    _this.bindState(state, key, val => {
      _map[key] = statement == val;
      update();
    });
  };
  this.neq = function (state, key, statement) {
    if (typeof state == "string") {
      statement = key;
      key = state;
      state = null;
    }
    if (!key.includes("/") && !state) {
      key = _this.parent.fragName + "/" + key;
    }
    state = state || AppState;
    _this.bindState(state, key, val => {
      _map[key] = statement != val;
      update();
    });
  };
});
Class(function LinkedList() {
  var prototype = LinkedList.prototype;
  this.length = 0;
  this.first = null;
  this.last = null;
  this.current = null;
  this.prev = null;
  if (typeof Symbol == "function") {
    this.prevKey = Symbol("prev");
    this.nextKey = Symbol("next");
  } else {
    this.prevKey = "__prev";
    this.nextKey = "__next";
  }
  if (prototype.push === undefined) {
    prototype.push = function (obj) {
      if (obj[this.nextKey]) {
        this.remove(obj);
      }
      if (this.first) {
        obj[this.nextKey] = this.first;
        obj[this.prevKey] = this.last;
        this.last[this.nextKey] = obj;
        this.last = obj;
      } else {
        this.first = obj;
        this.last = obj;
        obj[this.prevKey] = obj;
        obj[this.nextKey] = obj;
      }
      this.length++;
    };
    prototype.remove = function (obj) {
      if (obj && obj[this.nextKey]) {
        if (this.length <= 1) {
          this.empty();
        } else {
          if (obj == this.first) {
            this.first = obj[this.nextKey];
            this.last[this.nextKey] = this.first;
            this.first[this.prevKey] = this.last;
          } else if (obj == this.last) {
            this.last = obj[this.prevKey];
            this.last[this.nextKey] = this.first;
            this.first[this.prevKey] = this.last;
          } else {
            obj[this.prevKey][this.nextKey] = obj[this.nextKey];
            obj[this.nextKey][this.prevKey] = obj[this.prevKey];
          }
          this.length--;
        }
        obj[this.prevKey] = null;
        obj[this.nextKey] = null;
      }
    };
    prototype.empty = function () {
      this.first = null;
      this.last = null;
      this.current = null;
      this.prev = null;
      this.length = 0;
    };
    prototype.start = function () {
      this.current = this.first;
      this.prev = this.current;
      return this.current;
    };
    prototype.next = function () {
      if (this.current && (this.current = this.current[this.nextKey], this.length != 1 && this.prev[this.nextKey] != this.first)) {
        this.prev = this.current;
        return this.current;
      }
    };
    prototype.destroy = function () {
      Utils.nullObject(this);
      return null;
    };
  }
});
Class(function ObjectPool(_type, _number = 10) {
  var _pool = [];
  this.array = _pool;
  (function () {
    if (_type) {
      for (var index = 0; index < _number; index++) {
        _pool.push(new _type());
      }
    }
  })();
  this.get = function () {
    return _pool.shift() || (_type ? new _type() : null);
  };
  this.empty = function () {
    _pool.length = 0;
  };
  this.put = function (obj) {
    if (obj && !_pool.includes(obj)) {
      _pool.push(obj);
    }
  };
  this.insert = function (array) {
    if (array.push === undefined) {
      array = [array];
    }
    for (var index = 0; index < array.length; index++) {
      this.put(array[index]);
    }
  };
  this.length = function () {
    return _pool.length;
  };
  this.randomize = function () {
    let array = _pool;
    for (let index = array.length - 1; index > 0; index--) {
      const j = Math.floor(Math.random() * (index + 1));
      [array[index], array[j]] = [array[j], array[index]];
    }
  };
  this.destroy = function () {
    for (let index = _pool.length - 1; index >= 0; index--) {
      if (_pool[index].destroy) {
        _pool[index].destroy();
      }
    }
    return _pool = null;
  };
});
Class(function Gate() {
  var _list = [];
  var _map = {};
  this.create = function (name) {
    let promise = Promise.create();
    if (name) {
      _map[name] = promise;
    } else {
      _list.push(promise);
    }
  };
  this.open = function (name) {
    if (name) {
      _map[name] ||= Promise.create();
      _map[name].resolve();
    }
    let promise = _list.shift();
    if (promise) {
      promise.resolve();
    }
  };
  this.wait = function (name) {
    if (_list.length || name) {
      if (name) {
        _map[name] ||= Promise.create();
        return _map[name];
      } else {
        return _list[_list.length - 1] || Promise.resolve();
      }
    } else {
      return Promise.resolve();
    }
  };
}, "static");
Class(function Assets() {
  const _this = this;
  function AssetList(arr) {
    arr.__proto__ = AssetList.prototype;
    return arr;
  }
  this.__loaded = [];
  this.FLIPY = true;
  this.CDN = window.HYDRA_ASSETS_CDN ?? "";
  this.CORS = "anonymous";
  this.IMAGES = {};
  this.VIDEOS = {};
  this.AUDIOS = {};
  this.SDF = {};
  this.JSON = {
    push: function (prop, value) {
      this[prop] = value;
      Object.defineProperty(this, prop, {
        get: () => JSON.parse(JSON.stringify(value))
      });
    }
  };
  Object.defineProperty(this.JSON, "push", {
    enumerable: false,
    writable: true
  });
  this.SVG = {};
  AssetList.prototype = new Array();
  AssetList.prototype.filter = function (items) {
    for (let index = this.length - 1; index >= 0; index--) {
      if (!this[index].includes(items)) {
        this.splice(index, 1);
      }
    }
    return this;
  };
  AssetList.prototype.exclude = function (items) {
    for (let index = this.length - 1; index >= 0; index--) {
      if (this[index].includes(items)) {
        this.splice(index, 1);
      }
    }
    return this;
  };
  AssetList.prototype.prepend = function (prefix) {
    for (let index = this.length - 1; index >= 0; index--) {
      this[index] = prefix + this[index];
    }
    return this;
  };
  AssetList.prototype.append = function (suffix) {
    for (let index = this.length - 1; index >= 0; index--) {
      this[index] = this[index] + suffix;
    }
    return this;
  };
  this.list = function () {
    if (!window.ASSETS) {
      console.warn("ASSETS list not available");
    }
    return new AssetList(window.ASSETS.slice(0) || []);
  };
  this.BASE_PATH = window.HYDRA_ASSETS_BASE_PATH || "";
  this.getPath = function (path) {
    if (path.includes("~")) {
      return _this.BASE_PATH + path.replace("~", "");
    }
    if (path.includes("//")) {
      return path;
    }
    path = function parseResolution(path) {
      if (!window.ASSETS || !ASSETS.RES) {
        return path;
      }
      var res = ASSETS.RES[path];
      var ratio = Math.min(Device.pixelRatio, 3);
      if (!res) {
        return path;
      }
      if (!res["x" + ratio]) {
        return path;
      }
      var split = path.split("/");
      var file = split[split.length - 1];
      split = file.split(".");
      return path.replace(file, split[0] + "-" + ratio + "x." + split[1]);
    }(path);
    if (_this.replacementPaths) {
      for (let pathKey in _this.replacementPaths) {
        if (path.startsWith(pathKey)) {
          return path = path.replace(pathKey, _this.replacementPaths[pathKey]);
        }
      }
    }
    if (_this.dictionary) {
      for (let pathKey in _this.dictionary) {
        if (_this.dictionary[pathKey].includes(path.split("?")[0])) {
          return pathKey + path;
        }
      }
    }
    if (this.CDN && !~path.indexOf(this.CDN)) {
      path = this.CDN + path;
    }
    return path;
  };
  this.registerPathReplacement = function (path, replacedPath) {
    _this.replacementPaths ||= {};
    _this.replacementPaths[path] = replacedPath;
  };
  this.registerPath = function (path, assets) {
    _this.dictionary ||= {};
    _this.dictionary[path] = assets;
  };
  this.loadImage = function (path, isStore) {
    var img = new Image();
    img.crossOrigin = this.CORS;
    img.src = _this.getPath(path);
    img.loadPromise = function () {
      let promise = Promise.create();
      img.onload = promise.resolve;
      return promise;
    };
    if (isStore) {
      this.IMAGES[path] = img;
    }
    return img;
  };
  this.decodeImage = function (path, params, promise) {
    promise ||= Promise.create();
    let img = _this.loadImage(path);
    img.onload = () => promise.resolve(img);
    img.onerror = () => _this.decodeImage("assets/images/_scenelayout/uv.jpg", params, promise);
    return promise;
  };
  const _supportsWebP = function () {
    try {
      return document.createElement("canvas").toDataURL("image/webp").indexOf("data:image/webp") == 0;
    } catch (error) {
      return false;
    }
  }();
  this.supportsWebP = function () {
    return !!_supportsWebP;
  };
  this.perfImage = function (path) {
    let result = path;
    if (_this.supportsWebP() && path.includes([".jpg", ".png"])) {
      result = `${path.substring(0, path.lastIndexOf("."))}.webp`;
    }
    return result;
  };
}, "static");
Class(function AssetLoader(_assets, _callback, ASSETS = Assets) {
  Inherit(this, Events);
  const _this = this;
  let _total = _assets.length;
  let _loaded = 0;
  let _lastFiredPercent = 0;
  function loadAsset() {
    let path = _assets.splice(_assets.length - 1, 1)[0];
    const name = path.split("assets/").last().split(".")[0];
    const ext = path.split(".").last().split("?")[0].toLowerCase();
    let timeout = Timer.create(timedOut, AssetLoader.TIMEOUT, path);
    if (!Assets.preventCache && ~Assets.__loaded.indexOf(path)) {
      return loaded();
    }
    if (ext.includes(["jpg", "jpeg", "png", "gif"])) {
      let image = ASSETS.loadImage(path);
      if (image.complete) {
        return loaded();
      } else {
        image.onload = loaded;
        image.onerror = loaded;
        return;
      }
    }
    function loaded() {
      if (timeout) {
        clearTimeout(timeout);
      }
      increment();
      if (_assets.length) {
        loadAsset();
      }
    }
    if (ext.includes(["mp4", "webm"])) {
      fetch(path).then(async response => {
        let blob = await response.blob();
        Assets.VIDEOS[name] = URL.createObjectURL(blob);
        loaded();
      }).catch(error => {
        console.warn(error);
        loaded();
      });
    } else if (ext.includes(["mp3"])) {
      fetch(path).then(async response => {
        let blob = await response.blob();
        Assets.AUDIOS[name] = URL.createObjectURL(blob);
        loaded();
      }).catch(error => {
        console.warn(error);
        loaded();
      });
    } else {
      get(Assets.getPath(path), Assets.HEADERS).then(data => {
        Assets.__loaded.push(path);
        if (ext == "json") {
          ASSETS.JSON.push(name, data);
        }
        if (ext == "svg") {
          ASSETS.SVG[name] = data;
        }
        if (ext == "fnt") {
          ASSETS.SDF[name.split("/")[1]] = data;
        }
        if (ext == "js") {
          window.eval(data);
        }
        if (ext.includes(["fs", "vs", "glsl"]) && window.Shaders) {
          Shaders.parse(data, path);
        }
        loaded();
      }).catch(error => {
        console.warn(error);
        loaded();
      });
    }
  }
  function increment() {
    let percent = Math.max(_lastFiredPercent, Math.min(1, ++_loaded / _total));
    _this.events.fire(Events.PROGRESS, {
      percent: percent
    });
    _lastFiredPercent = percent;
    if (_loaded >= _total) {
      defer(complete);
    }
  }
  function complete() {
    if (!_this.completed) {
      _this.completed = true;
      defer(() => {
        if (_callback) {
          _callback();
        }
        _this.events.fire(Events.COMPLETE);
      });
    }
  }
  function timedOut(path) {
    console.warn("Asset timed out", path);
  }
  (function () {
    if (!Array.isArray(_assets)) {
      throw "AssetLoader requires array of assets to load";
    }
    _assets = _assets.slice(0).reverse();
    (function init() {
      if (!_assets.length) {
        return complete();
      }
      for (let index = 0; index < AssetLoader.SPLIT; index++) {
        if (_assets.length) {
          loadAsset();
        }
      }
    })();
  })();
  this.loadModules = function () {
    if (!window._BUILT_) {
      return;
    }
    this.add(1);
    let module = window._ES5_ ? "es5-modules" : "modules";
    let src = window._CACHE_ ? "assets/js/" + module + "." + window._CACHE_ + ".js" : "assets/js/" + module + ".js";
    src = Assets.getPath(src);
    let s = document.createElement("link");
    s.href = src;
    s.rel = "preload";
    s.as = "script";
    document.head.appendChild(s);
    s = document.createElement("script");
    s.src = src;
    s.async = true;
    document.head.appendChild(s);
    return AssetLoader.waitForLib("_MODULES_").then(_ => _this.trigger(1));
  };
  this.add = function (num) {
    _total += num || 1;
  };
  this.trigger = function (num) {
    for (let index = 0; index < (num || 1); index++) {
      increment();
    }
  };
}, () => {
  AssetLoader.SPLIT = 2;
  AssetLoader.TIMEOUT = 5000;
  AssetLoader.loadAllAssets = function (callback) {
    let promise = Promise.create();
    callback ||= promise.resolve;
    promise.loader = new AssetLoader(Assets.list(), () => {
      if (callback) {
        callback();
      }
      if (promise.loader && promise.loader.destroy) {
        promise.loader = promise.loader.destroy();
      }
    });
    return promise;
  };
  AssetLoader.loadAssets = function (list, callback) {
    let promise = Promise.create();
    callback ||= promise.resolve;
    promise.loader = new AssetLoader(list, () => {
      if (callback) {
        callback();
      }
      if (promise.loader && promise.loader.destroy) {
        promise.loader = promise.loader.destroy();
      }
    });
    return promise;
  };
  AssetLoader.waitForLib = function (name, callback) {
    let promise = Promise.create();
    callback ||= promise.resolve;
    Render.start(function check() {
      if (window[name]) {
        Render.stop(check);
        if (callback) {
          callback();
        }
      }
    });
    return promise;
  };
  AssetLoader.waitForModules = function () {
    return AssetLoader.waitForLib(window._BUILT_ ? "_MODULES_" : "zUtils3D");
  };
});
(function (event, t) {
  if (typeof exports == "object" && typeof module != "undefined") {
    t(exports);
  } else if (typeof define == "function" && define.amd) {
    define(["exports"], t);
  } else {
    t((event = event || self).goober = {});
  }
})(this, function (event) {
  let t = {
    data: ""
  };
  let n = event => typeof window != "undefined" ? ((event ? event.querySelector("#_goober") : window._goober) || Object.assign((event || document.head).appendChild(document.createElement("style")), {
    innerHTML: " ",
    id: "_goober"
  })).firstChild : event || t;
  let o = /(?:([A-Z0-9-%@]+) *:? *([^{;]+?);|([^;}{]*?) *{)|(})/gi;
  let r = /\/\*[^]*?\*\/|\s\s+|\n/g;
  let l = (event, t) => {
    let n;
    let o = "";
    let r = "";
    let a = "";
    for (let s in event) {
      let c = event[s];
      if (typeof c == "object") {
        n = t ? t.replace(/([^,])+/g, event => s.replace(/([^,])+/g, target => /&/.test(target) ? target.replace(/&/g, event) : event ? event + " " + target : target)) : s;
        r += s[0] == "@" ? s[1] == "f" ? l(c, s) : s + "{" + l(c, s[1] == "k" ? "" : t) + "}" : l(c, n);
      } else if (s[0] == "@" && s[1] == "i") {
        o = s + " " + c + ";";
      } else {
        s = s.replace(/[A-Z]/g, "-$&").toLowerCase();
        a += l.p ? l.p(s, c) : s + ":" + c + ";";
      }
    }
    if (a[0]) {
      n = t ? t + "{" + a + "}" : a;
      return o + n + r;
    } else {
      return o + r;
    }
  };
  let a = {};
  let s = event => {
    let t = "";
    for (let n in event) {
      t += n + (typeof event[n] == "object" ? s(event[n]) : event[n]);
    }
    return t;
  };
  let c = (event, t, n, c, i) => {
    let f = typeof event == "object" ? s(event) : event;
    let p = a[f] ||= (event => {
      let t = 0;
      let n = 11;
      while (t < event.length) {
        n = n * 101 + event.charCodeAt(t++) >>> 0;
      }
      return "go" + n;
    })(f);
    if (!a[p]) {
      let t = typeof event == "object" ? event : (event => {
        let t;
        let n = [{}];
        while (t = o.exec(event.replace(r, ""))) {
          if (t[4]) {
            n.shift();
          }
          if (t[3]) {
            n.unshift(n[0][t[3]] = n[0][t[3]] || {});
          } else if (!t[4]) {
            n[0][t[1]] = t[2];
          }
        }
        return n[0];
      })(event);
      a[p] = l(i ? {
        ["@keyframes " + p]: t
      } : t, n ? "" : "." + p);
    }
    ((event, t, n) => {
      if (t.data.indexOf(event) == -1) {
        t.data = n ? event + t.data : t.data + event;
      }
    })(a[p], t, c);
    return p;
  };
  function f(event) {
    let t = this || {};
    let o = event.call ? event(t.p) : event;
    return c(o.unshift ? o.raw ? ((event, t, n) => event.reduce((event, o, r) => {
      let a = t[r];
      if (a && a.call) {
        let e = a(n);
        let t = e && e.props && e.props.className || /^go/.test(e) && e;
        a = t ? "." + t : e && typeof e == "object" ? e.props ? "" : l(e, "") : e;
      }
      return event + o + (a == null ? "" : a);
    }, ""))(o, [].slice.call(arguments, 1), t.p) : o.reduce((event, n) => n ? Object.assign(event, n.call ? n(t.p) : n) : event, {}) : o, n(t.target), t.g, t.o, t.k);
  }
  let p;
  let d;
  let u;
  let g = f.bind({
    g: 1
  });
  let b = f.bind({
    k: 1
  });
  event.css = f;
  event.extractCss = event => {
    let t = n(event);
    let o = t.data;
    t.data = "";
    return o;
  };
  event.glob = g;
  event.keyframes = b;
  event.setup = function (event, t, n, o) {
    l.p = t;
    p = event;
    d = n;
    u = o;
  };
  event.styled = function (event, t) {
    let n = this || {};
    return function () {
      let o = arguments;
      function r(l, a) {
        let s = Object.assign({}, l);
        let c = s.className || r.className;
        n.p = Object.assign({
          theme: d && d()
        }, s);
        n.o = / *go\d+/.test(c);
        s.className = f.apply(n, o) + (c ? " " + c : "");
        if (t) {
          s.ref = a;
        }
        let i = s.as || event;
        if (u && i[0]) {
          u(s);
        }
        return p(i, s);
      }
      if (t) {
        return t(r);
      } else {
        return r;
      }
    };
  };
});
(function (i, n) {
  if (typeof exports == "object" && typeof module != "undefined") {
    n(exports);
  } else if (typeof define == "function" && define.amd) {
    define(["exports"], n);
  } else {
    n((i = i || self).gooberPrefixer = {});
  }
})(this, function (index) {
  var n = new Map([["align-self", "-ms-grid-row-align"], ["color-adjust", "-webkit-print-color-adjust"], ["column-gap", "grid-column-gap"], ["gap", "grid-gap"], ["grid-template-columns", "-ms-grid-columns"], ["grid-template-rows", "-ms-grid-rows"], ["justify-self", "-ms-grid-column-align"], ["margin-inline-end", "-webkit-margin-end"], ["margin-inline-start", "-webkit-margin-start"], ["overflow-wrap", "word-wrap"], ["padding-inline-end", "-webkit-padding-end"], ["padding-inline-start", "-webkit-padding-start"], ["row-gap", "grid-row-gap"], ["scroll-margin-bottom", "scroll-snap-margin-bottom"], ["scroll-margin-left", "scroll-snap-margin-left"], ["scroll-margin-right", "scroll-snap-margin-right"], ["scroll-margin-top", "scroll-snap-margin-top"], ["scroll-margin", "scroll-snap-margin"], ["text-combine-upright", "-ms-text-combine-horizontal"]]);
  index.prefix = function (i, r) {
    let t = "";
    const e = n.get(i);
    if (e) {
      t += `${e}:${r};`;
    }
    const o = function (index) {
      var n = /^(?:(text-(?:decoration$|e|or|si)|back(?:ground-cl|d|f)|box-d|(?:mask(?:$|-[ispro]|-cl)))|(tab-|column(?!-s)|text-align-l)|(ap)|(u|hy))/i.exec(index);
      if (n) {
        if (n[1]) {
          return 1;
        } else if (n[2]) {
          return 2;
        } else if (n[3]) {
          return 3;
        } else {
          return 5;
        }
      } else {
        return 0;
      }
    }(i);
    if (o & 1) {
      t += `-webkit-${i}:${r};`;
    }
    if (o & 2) {
      t += `-moz-${i}:${r};`;
    }
    if (o & 4) {
      t += `-ms-${i}:${r};`;
    }
    const a = function (i, n) {
      var r = /^(?:(pos)|(background-i)|((?:max-|min-)?(?:block-s|inl|he|widt))|(dis))/i.exec(i);
      if (r) {
        if (r[1]) {
          if (/^sti/i.test(n)) {
            return 1;
          } else {
            return 0;
          }
        } else if (r[2]) {
          if (/^image-/i.test(n)) {
            return 1;
          } else {
            return 0;
          }
        } else if (r[3]) {
          if (n[3] === "-") {
            return 2;
          } else {
            return 0;
          }
        } else if (/^(inline-)?grid$/i.test(n)) {
          return 4;
        } else {
          return 0;
        }
      } else {
        return 0;
      }
    }(i, r);
    if (a & 1) {
      t += `${i}:-webkit-${r};`;
    } else if (a & 2) {
      t += `${i}:-moz-${r};`;
    } else if (a & 4) {
      t += `${i}:-ms-${r};`;
    }
    t += `${i}:${r};`;
    return t;
  };
});
(function (event, o) {
  if (typeof exports == "object" && typeof module != "undefined") {
    o(exports, require("goober"));
  } else if (typeof define == "function" && define.amd) {
    define(["exports", "goober"], o);
  } else {
    o((event = event || self).gooberGlobal = {}, event.goober);
  }
})(this, function (event, o) {
  let n = o.css.bind({
    g: 1
  });
  event.createGlobalStyles = function () {
    const e = o.styled.call({
      g: 1
    }, "div").apply(null, arguments);
    return function (o) {
      e(o);
      return null;
    };
  };
  event.glob = n;
});
Hydra.ready(function () {
  window.__window = $(window);
  window.__document = $(document);
  window.__body = $(document.getElementsByTagName("body")[0]);
  window.Stage = window.Stage && window.Stage.style ? $(window.Stage) : __body.create("#Stage");
  if (window.HYDRA_MOBILE_SCROLL && Device.mobile) {
    Stage.isNormalMobileScroll = true;
    Stage.size("100%", "100vh");
    const resizeObserver = new ResizeObserver(entries => {
      let size = entries[0].contentRect || entries[0].contentBoxSize;
      Stage.width = size.width;
      Stage.height = size.height;
      resizeObserver.unobserve(Stage.div);
    });
    resizeObserver.observe(Stage.div);
  } else {
    Stage.size("100%");
  }
  Stage.__useFragment = true;
  Stage.width = window.innerWidth || document.body.clientWidth || document.documentElement.offsetWidth;
  Stage.height = Stage.isNormalMobileScroll && Stage.div.offsetHeight || window.innerHeight || document.body.clientHeight || document.documentElement.offsetHeight;
});
Class(function HydraCSS() {
  var _tag;
  var _obj;
  var _style;
  var _needsUpdate;
  var _this = this;
  function objToCSS(key) {
    var match = key.match(/[A-Z]/);
    var camelIndex = match ? match.index : null;
    if (camelIndex) {
      var start = key.slice(0, camelIndex);
      var end = key.slice(camelIndex);
      key = start + "-" + end.toLowerCase();
    }
    return key;
  }
  function setHTML() {
    _tag.innerHTML = _style;
    _needsUpdate = false;
  }
  Hydra.ready(function () {
    _obj = {};
    _style = "";
    (_tag = document.createElement("style")).type = "text/css";
    document.getElementsByTagName("head")[0].appendChild(_tag);
  });
  this._read = function () {
    return _style;
  };
  this._write = function (css) {
    _style = css;
    if (!_needsUpdate) {
      _needsUpdate = true;
      defer(setHTML);
    }
  };
  this.style = function (selector, obj = {}) {
    _obj[selector] ||= {};
    Object.assign(_obj[selector], obj);
    (function render() {
      var s = "";
      for (let selector in _obj) {
        let obj = _obj[selector];
        s += `${selector} {`;
        for (var key in obj) {
          var prop = objToCSS(key);
          var val = obj[key];
          if (typeof val != "string" && key != "opacity") {
            val += "px";
          }
          s += prop + ":" + val + "!important;";
        }
        s += "}";
      }
      _this._write(s);
    })();
  };
  this.get = function (selector, prop) {
    if (!_obj[selector]) {
      if (prop) {
        return null;
      } else {
        return {};
      }
    }
    let obj = Object.assign({}, _obj[selector]);
    if (prop) {
      return obj[prop];
    } else {
      return obj;
    }
  };
  this.textSize = function ($obj) {
    var $clone = $obj.clone();
    $clone.css({
      position: "relative",
      cssFloat: "left",
      styleFloat: "left",
      marginTop: -99999,
      width: "",
      height: ""
    });
    __body.addChild($clone);
    var width = $clone.div.offsetWidth;
    var height = $clone.div.offsetHeight;
    $clone.remove();
    return {
      width: width,
      height: height
    };
  };
  this.prefix = function (style) {
    if (_this.styles.vendor == "") {
      return style.charAt(0).toLowerCase() + style.slice(1);
    } else {
      return _this.styles.vendor + style;
    }
  };
  this._toCSS = objToCSS;
}, "Static");
Class(function HydraObject(_selector, _type, _exists, _useFragment) {
  this._children = new LinkedList();
  this._onDestroy;
  this.__useFragment = _useFragment;
  this._initSelector(_selector, _type, _exists);
}, () => {
  var prototype = HydraObject.prototype;
  const svgElements = ["svg", "path", "rect", "circle", "filter", "clippath", "clipPath", "ellipse", "image", "mask", "polygon", "g", "animate", "line", "linearGradient", "marker", "mpath", "polyline", "set", "stop", "text", "defs", "use"];
  prototype._initSelector = function (_selector, _type, _exists) {
    if (_selector && typeof _selector != "string") {
      this.div = _selector;
    } else {
      var first = _selector ? _selector.charAt(0) : null;
      var name = _selector ? _selector.slice(1) : null;
      if (first != "." && first != "#") {
        name = _selector;
        first = ".";
      }
      if (_exists) {
        if (first != "#") {
          throw "Hydra Selectors Require #ID";
        }
        this.div = document.getElementById(name);
      } else {
        this._type = _type || "div";
        if (svgElements.includes(this._type)) {
          this.div = document.createElementNS("http://www.w3.org/2000/svg", this._type);
          if (this._type === "svg") {
            this.div.setAttributeNS("http://www.w3.org/2000/xmlns/", "xmlns:xlink", "http://www.w3.org/1999/xlink");
          }
        } else {
          this.div = document.createElement(this._type);
        }
        if (first) {
          if (first === "#") {
            this.div.id = name;
          } else if (name !== "unnamed") {
            if (this.div.className.baseVal) {
              this.div.className.baseVal = name;
            } else {
              this.div.className = name;
            }
          }
        }
      }
    }
    this.div.hydraObject = this;
  };
  prototype.add = function (child, before = null) {
    this.div;
    var _this = this;
    function doInsertChild(childDiv) {
      if (before) {
        if (before.element && before.element instanceof HydraObject) {
          before = before.element.div;
        } else if (before.div) {
          before = before.div;
        } else if (!before.nodeName) {
          before = null;
        }
      }
      if (before && before.parentNode !== _this.div) {
        before = null;
      }
      _this.div.insertBefore(childDiv, before);
    }
    function insertChild(childDiv) {
      if (_this.__useFragment) {
        if (!_this._fragment) {
          _this._fragment = document.createDocumentFragment();
          defer(function () {
            if (!_this._fragment || !_this.div) {
              delete _this._fragment;
              return;
            }
            const hydraObjectsWithMountedHooks = Array.prototype.map.call(_this._fragment.childNodes, childDiv => childDiv.hydraObject).filter($child => $child?.onMountedHook);
            if (Array.prototype.every.call(_this._fragment.childNodes, childDiv => !childDiv._fragmentBefore)) {
              _this.div.appendChild(_this._fragment);
            } else {
              while (_this._fragment.childNodes.length) {
                childDiv = _this._fragment.childNodes[0];
                before = childDiv._fragmentBefore;
                delete childDiv._fragmentBefore;
                doInsertChild(childDiv);
              }
            }
            delete _this._fragment;
            defer(_ => {
              hydraObjectsWithMountedHooks.forEach($child => {
                $child.onMountedHook();
                delete $child.onMountedHook;
              });
            });
          });
        }
        _this._fragment.appendChild(childDiv);
        childDiv._fragmentBefore = before;
      } else {
        doInsertChild(childDiv);
        if (childDiv.hydraObject?.onMountedHook) {
          defer(_ => {
            if (childDiv.hydraObject?.onMountedHook) {
              childDiv.hydraObject.onMountedHook();
              delete childDiv.hydraObject.onMountedHook;
            }
          });
        }
      }
    }
    if (child.element && child.element instanceof HydraObject) {
      insertChild(child.element.div);
      this._children.push(child.element);
      child.element._parent = this;
      child.element.div.parentNode = this.div;
    } else if (child.div) {
      insertChild(child.div);
      this._children.push(child);
      child._parent = this;
      child.div.parentNode = this.div;
    } else if (child.nodeName) {
      insertChild(child);
      child.parentNode = this.div;
    }
    return this;
  };
  prototype.clone = function () {
    return $(this.div.cloneNode(true));
  };
  prototype.create = function (name, type) {
    var $obj = $(name, type);
    this.add($obj);
    return $obj;
  };
  prototype.empty = function () {
    for (var child = this._children.start(); child;) {
      var next = this._children.next();
      if (child && child.remove) {
        child.remove();
      }
      child = next;
    }
    this.div.innerHTML = "";
    return this;
  };
  prototype.parent = function () {
    return this._parent;
  };
  prototype.children = function (isHydraChildren = false) {
    let children = this.div.children ? this.div.children : this.div.childNodes;
    if (isHydraChildren) {
      children = [];
      for (var child = this._children.start(); child;) {
        if (child) {
          children.push(child);
          child = this._children.next();
        }
      }
    }
    return children;
  };
  prototype.removeChild = function (object, keep) {
    try {
      object.div.parentNode.removeChild(object.div);
    } catch (error) {}
    if (!keep) {
      this._children.remove(object);
    }
  };
  prototype.remove = function (param) {
    if (param) {
      console.warn("HydraObject.remove removes ITSELF from its parent. use removeChild instead");
    }
    if (this._onDestroy) {
      this._onDestroy.forEach(cb => cb());
    }
    this.removed = true;
    this.clearInteract();
    this.clearBind();
    var parent = this._parent;
    if (parent && !parent.removed && parent.removeChild) {
      parent.removeChild(this, true);
    }
    for (var child = this._children.start(); child;) {
      var next = this._children.next();
      if (child && child.remove) {
        child.remove();
      }
      child = next;
    }
    this._children.destroy();
    this.div.hydraObject = null;
    Utils.nullObject(this);
  };
  prototype.destroy = function () {
    this.remove();
  };
  prototype._bindOnDestroy = function (cb) {
    this._onDestroy ||= [];
    this._onDestroy.push(cb);
  };
  window.$ = function (selector, type, exists) {
    return new HydraObject(selector, type, exists);
  };
  $.fn = HydraObject.prototype;
});
(function () {
  const cursorLockIdProp = typeof Symbol == "function" ? Symbol("cursorLockId") : "_cursorLockId";
  $.fn.text = function (text) {
    if (text !== undefined) {
      if (this.__cacheText != text) {
        this.div.textContent = text;
      }
      this.__cacheText = text;
      return this;
    } else {
      return this.div.textContent;
    }
  };
  $.fn.html = function (text, force) {
    if (!text || text.includes("<") || force) {
      if (text !== undefined) {
        this.div.innerHTML = text;
        return this;
      } else {
        return this.div.innerHTML;
      }
    } else {
      return this.text(text);
    }
  };
  $.fn.hide = function () {
    this.div.style.display = "none";
    return this;
  };
  $.fn.show = function () {
    this.div.style.display = "";
    return this;
  };
  $.fn.visible = function () {
    this.div.style.visibility = "visible";
    return this;
  };
  $.fn.invisible = function () {
    this.div.style.visibility = "hidden";
    return this;
  };
  $.fn.setZ = function (z) {
    this.div.style.zIndex = z;
    return this;
  };
  $.fn.clearAlpha = function () {
    this.div.style.opacity = "";
    return this;
  };
  $.fn.size = function (width, height, noScale) {
    if (typeof width == "string") {
      if (height === undefined) {
        height = "100%";
      } else if (typeof height != "string") {
        height += "px";
      }
      this.div.style.width = width;
      this.div.style.height = height;
    } else {
      this.div.style.width = width + "px";
      this.div.style.height = height + "px";
      if (!noScale) {
        this.div.style.backgroundSize = width + "px " + height + "px";
      }
    }
    this.width = width;
    this.height = height;
    return this;
  };
  $.fn.mouseEnabled = function (bool) {
    this.div.style.pointerEvents = bool ? "auto" : "none";
    return this;
  };
  $.fn.fontStyle = function (family, size, color, style) {
    var font = {};
    if (family) {
      font.fontFamily = family;
    }
    if (size) {
      font.fontSize = size;
    }
    if (color) {
      font.color = color;
    }
    if (style) {
      font.fontStyle = style;
    }
    this.css(font);
    return this;
  };
  $.fn.font = function (font) {
    this.css("font", font);
    return this;
  };
  $.fn.bg = function (src, x, y, repeat) {
    if (src) {
      if (src.includes(".")) {
        src = Assets.getPath(src);
      }
      if (src.includes(".")) {
        this.div.style.backgroundImage = "url(" + src + ")";
      } else {
        this.div.style.backgroundColor = src;
      }
      if (x !== undefined) {
        x = typeof x == "number" ? x + "px" : x;
        y = typeof y == "number" ? y + "px" : y;
        this.div.style.backgroundPosition = x + " " + y;
      }
      if (repeat) {
        this.div.style.backgroundSize = "";
        this.div.style.backgroundRepeat = repeat;
      }
      if (x == "cover" || x == "contain") {
        this.div.style.backgroundSize = x;
        this.div.style.backgroundPosition = y !== undefined ? y + " " + repeat : "center";
      }
      return this;
    } else {
      return this;
    }
  };
  $.fn.svgMask = function (src) {
    if (src) {
      if (src.includes(".")) {
        src = Assets.getPath(src);
      }
      this.div.style.maskImage = `url(${src})`;
      this.div.style.webkitMaskImage = `url(${src})`;
      return this;
    } else {
      return this;
    }
  };
  $.fn.center = function (x, y, noPos) {
    var css = {};
    if (x === undefined) {
      css.left = "50%";
      css.top = "50%";
      css.marginLeft = -this.width / 2;
      css.marginTop = -this.height / 2;
    } else {
      if (x) {
        css.left = "50%";
        css.marginLeft = -this.width / 2;
      }
      if (y) {
        css.top = "50%";
        css.marginTop = -this.height / 2;
      }
    }
    if (noPos) {
      delete css.left;
      delete css.top;
    }
    this.css(css);
    return this;
  };
  $.fn.max = function (width, height) {
    let w;
    let h;
    if (width !== undefined) {
      w = typeof width == "number" ? width + "px" : width;
      this.div.style.maxWidth = w;
    }
    if (height !== undefined) {
      h = typeof height == "number" ? height + "px" : height;
      this.div.style.maxHeight = h;
    } else {
      h = w;
      this.div.style.maxHeight = h;
    }
    return this;
  };
  $.fn.min = function (width, height) {
    let w;
    let h;
    if (width !== undefined) {
      w = typeof width == "number" ? width + "px" : width;
      this.div.style.minWidth = w;
    }
    if (height !== undefined) {
      h = typeof height == "number" ? height + "px" : height;
      this.div.style.minHeight = h;
    } else {
      h = w;
      this.div.style.minHeight = h;
    }
    return this;
  };
  $.fn.flex = function (inline) {
    this.div.style.display = inline ? "inline-flex" : "flex";
    this.div.style.justifyContent = "center";
    this.div.style.alignItems = "center";
    this.div.classList.add("relative-children");
    return this;
  };
  $.fn.order = function (opts = {}) {
    let s = this.div.style;
    if (opts.flexWrap === "none") {
      opts.flexWrap = "nowrap";
    }
    if (opts.direction) {
      s.flexDirection = opts.direction;
    }
    if (opts.wrap) {
      s.flexWrap = opts.wrap;
    }
    if (opts.order) {
      s.order = opts.order;
    }
    return this;
  };
  $.fn.align = function (opts = {}) {
    let s = this.div.style;
    function flex(str, contentMode = false) {
      if (str === "start") {
        return "flex-start";
      } else if (str === "end") {
        return "flex-end";
      } else if (str === "between") {
        if (contentMode) {
          return "space-between";
        } else {
          return "flex-between";
        }
      } else if (str === "around") {
        if (contentMode) {
          return "space-around";
        } else {
          return "flex-around";
        }
      } else if (str === "none") {
        return "nowrap";
      } else {
        return str;
      }
    }
    if (opts.justify) {
      s.justifyContent = flex(opts.justify);
    }
    if (opts.items) {
      s.alignItems = flex(opts.items);
    }
    if (opts.self) {
      s.alignSelf = flex(opts.self);
    }
    if (opts.content) {
      s.alignContent = flex(opts.content, true);
    }
    return this;
  };
  $.fn.flexibility = function (opts = {}) {
    let s = this.div.style;
    if (opts.grow !== "undefined") {
      s.flexGrow = opts.grow;
    }
    if (opts.shrink !== "undefined") {
      s.flexGrow = opts.shrink;
    }
    if (opts.basis !== undefined) {
      s.flexBasis = typeof opts.basis == "number" ? opts.basis + "px" : opts.basis;
    }
    return this;
  };
  $.fn.mask = function (arg) {
    let maskPrefix = HydraCSS.styles.vendor === "Moz" ? "mask" : HydraCSS.prefix("Mask");
    this.div.style[maskPrefix] = (arg.includes(".") ? "url(" + arg + ")" : arg) + " no-repeat";
    this.div.style[maskPrefix + "Size"] = "contain";
    return this;
  };
  $.fn.blendMode = function (mode, bg) {
    if (bg) {
      this.div.style["background-blend-mode"] = mode;
    } else {
      this.div.style["mix-blend-mode"] = mode;
    }
    return this;
  };
  const DEFAULT_UNITS = {
    animationDelay: "ms",
    animationDuration: "ms",
    transitionDelay: "ms",
    transitionDuration: "ms",
    perspectiveOriginX: "%",
    perspectiveOriginY: "%",
    transformOrigin: "%",
    transformOriginX: "%",
    transformOriginY: "%",
    transformOriginZ: "%",
    rotate: "deg",
    animationIterationCount: false,
    borderImageSlice: false,
    borderImageWidth: false,
    columnCount: false,
    counterIncrement: false,
    counterReset: false,
    flex: false,
    flexGrow: false,
    flexShrink: false,
    fontSizeAdjust: false,
    fontWeight: false,
    lineHeight: false,
    navIndex: false,
    opacity: false,
    order: false,
    orphans: false,
    tabSize: false,
    widows: false,
    zIndex: false,
    scale: false
  };
  function clsxToVal(mix) {
    var k;
    var y;
    var str = "";
    if (typeof mix == "string" || typeof mix == "number") {
      str += mix;
    } else if (typeof mix == "object") {
      if (Array.isArray(mix)) {
        var len = mix.length;
        for (k = 0; k < len; k++) {
          if (mix[k] && (y = toVal(mix[k]))) {
            if (str) {
              str += " ";
            }
            str += y;
          }
        }
      } else {
        for (y in mix) {
          if (mix[y]) {
            if (str) {
              str += " ";
            }
            str += y;
          }
        }
      }
    }
    return str;
  }
  $.fn.css = function (obj, value) {
    if (typeof value == "boolean") {
      value = null;
    }
    if (typeof obj != "object") {
      if (value) {
        this.div.style[obj] = value;
        return this;
      }
      var style = this.div.style[obj];
      if (typeof style != "number") {
        if (!style) {
          return false;
        }
        if (style.includes("px")) {
          style = Number(style.slice(0, -2));
        }
        if (obj == "opacity") {
          style = isNaN(Number(this.div.style.opacity)) ? 1 : Number(this.div.style.opacity);
        }
      }
      style ||= 0;
      return style;
    }
    TweenManager._clearCSSTween(this);
    for (let type in obj) {
      let val = obj[type];
      if (typeof val == "string" || typeof val == "number") {
        if (typeof val == "number") {
          let unit = DEFAULT_UNITS[type];
          if (unit !== false) {
            val += unit || "px";
          }
        }
        if (type == "position" && val == "sticky" && Device.system.browser == "safari") {
          val = "-webkit-sticky";
        }
        this.div.style[type] = val;
      }
    }
    return this;
  };
  $.fn.transform = function (props) {
    if (Hydra.LOCAL && props && !this.__warningShown && !props._mathTween) {
      if (this.__lastTransform && performance.now() - this.__lastTransform < 20) {
        this.__warningCount = ++this.__warningCount || 1;
        props.__warningCount2 = ++props.__warningCount2 || 1;
        if (this.__warningCount > 10 && props.__warningCount2 !== this.__warningCount) {
          console.warn("Are you using .transform() in a loop? Avoid creating a new object {} every frame. Ex. assign .x = 1; and .transform();");
          console.log(this);
          this.__warningShown = true;
        }
      }
      this.__lastTransform = performance.now();
    }
    TweenManager._clearCSSTween(this);
    if (Device.tween.css2d) {
      if (props) {
        for (var key in props) {
          if (typeof props[key] == "number" || typeof props[key] == "string") {
            this[key] = props[key];
          }
        }
      } else {
        props = this;
      }
      var transformString = TweenManager._parseTransform(props);
      if (this.__transformCache != transformString) {
        this.div.style[HydraCSS.styles.vendorTransform] = transformString;
        this.__transformCache = transformString;
      }
    }
    return this;
  };
  $.fn.willChange = function (props) {
    if (typeof props == "boolean") {
      this._willChangeLock = props === true;
    } else if (this._willChangeLock) {
      return;
    }
    var string = typeof props == "string";
    if (this._willChange && !string || typeof props == "null") {
      this._willChange = false;
      this.div.style["will-change"] = "";
    } else {
      this._willChange = true;
      this.div.style["will-change"] = string ? props : HydraCSS.transformProperty + ", opacity";
    }
  };
  $.fn.backfaceVisibility = function (visible) {
    this.div.style[HydraCSS.prefix("BackfaceVisibility")] = visible ? "visible" : "hidden";
  };
  $.fn.enable3D = function (perspective, x, y) {
    if (Device.tween.css3d) {
      this.div.style[HydraCSS.prefix("TransformStyle")] = "preserve-3d";
      if (perspective) {
        this.div.style[HydraCSS.prefix("Perspective")] = perspective + "px";
      }
      if (x !== undefined) {
        x = typeof x == "number" ? x + "px" : x;
        y = typeof y == "number" ? y + "px" : y;
        this.div.style[HydraCSS.prefix("PerspectiveOrigin")] = x + " " + y;
      }
      return this;
    } else {
      return this;
    }
  };
  $.fn.disable3D = function () {
    this.div.style[HydraCSS.prefix("TransformStyle")] = "";
    this.div.style[HydraCSS.prefix("Perspective")] = "";
    return this;
  };
  $.fn.transformPoint = function (x, y, z) {
    var origin = "";
    if (x !== undefined) {
      origin += typeof x == "number" ? x + "px " : x + " ";
    }
    if (y !== undefined) {
      origin += typeof y == "number" ? y + "px " : y + " ";
    }
    if (z !== undefined) {
      origin += typeof z == "number" ? z + "px" : z;
    }
    this.div.style[HydraCSS.prefix("TransformOrigin")] = origin;
    return this;
  };
  $.fn.tween = function (props, time, ease, delay, callback, manual) {
    if (typeof delay == "boolean") {
      manual = delay;
      delay = 0;
      callback = null;
    } else if (typeof delay == "function") {
      callback = delay;
      delay = 0;
    }
    if (typeof callback == "boolean") {
      manual = callback;
      callback = null;
    }
    delay ||= 0;
    var usePromise = null;
    if (callback && callback instanceof Promise) {
      usePromise = callback;
      callback = callback.resolve;
    }
    var tween = TweenManager._detectTween(this, props, time, ease, delay, callback, manual);
    return usePromise || tween;
  };
  $.fn.clearTransform = function () {
    if (typeof this.x == "number") {
      this.x = 0;
    }
    if (typeof this.y == "number") {
      this.y = 0;
    }
    if (typeof this.z == "number") {
      this.z = 0;
    }
    if (typeof this.scale == "number") {
      this.scale = 1;
    }
    if (typeof this.scaleX == "number") {
      this.scaleX = 1;
    }
    if (typeof this.scaleY == "number") {
      this.scaleY = 1;
    }
    if (typeof this.rotation == "number") {
      this.rotation = 0;
    }
    if (typeof this.rotationX == "number") {
      this.rotationX = 0;
    }
    if (typeof this.rotationY == "number") {
      this.rotationY = 0;
    }
    if (typeof this.rotationZ == "number") {
      this.rotationZ = 0;
    }
    if (typeof this.skewX == "number") {
      this.skewX = 0;
    }
    if (typeof this.skewY == "number") {
      this.skewY = 0;
    }
    this.div.style[HydraCSS.styles.vendorTransform] = "";
    this.__transformCache = "";
    return this;
  };
  $.fn.clearTween = function () {
    if (this._cssTween) {
      this._cssTween.stop();
    }
    if (this._mathTween) {
      this._mathTween.stop();
    }
    return this;
  };
  $.fn.stopTween = function () {
    console.warn(".stopTween deprecated. use .clearTween instead");
    return this.clearTween();
  };
  $.fn.keypress = function (callback) {
    this.div.onkeypress = function (event) {
      (event = event || window.event).code = event.keyCode ? event.keyCode : event.charCode;
      if (callback) {
        callback(event);
      }
    };
  };
  $.fn.keydown = function (callback) {
    this.div.onkeydown = function (event) {
      (event = event || window.event).code = event.keyCode;
      if (callback) {
        callback(event);
      }
    };
  };
  $.fn.keyup = function (callback) {
    this.div.onkeyup = function (event) {
      (event = event || window.event).code = event.keyCode;
      if (callback) {
        callback(event);
      }
    };
  };
  $.fn.attr = function (attr, value) {
    if (typeof attr != "string") {
      return this;
    } else if (value === undefined) {
      return this.div.getAttribute(attr);
    } else {
      if (value === false || value === null) {
        this.div.removeAttribute(attr);
      } else {
        this.div.setAttribute(attr, value);
      }
      return this;
    }
  };
  $.fn.val = function (value) {
    if (value === undefined) {
      return this.div.value;
    } else {
      this.div.value = value;
      return this;
    }
  };
  $.fn.change = $.fn.onChange = function (callback) {
    var _this = this;
    this.div.onchange = this.div.onblur = function () {
      callback({
        object: _this,
        value: _this.div.value || ""
      });
    };
  };
  $.fn.svgSymbol = function (id, width, height) {
    var config = SVG.getSymbolConfig(id);
    var svgHTML = "<svg viewBox=\"0 0 " + config.width + " " + config.height + "\" width=\"" + width + "\" height=\"" + height + "\"><use xlink:href=\"#" + config.id + "\" x=\"0\" y=\"0\" /></svg>";
    this.html(svgHTML, true);
  };
  $.fn.svg = async function (url) {
    let promise = Promise.create();
    fetch(url).then(async resolve => {
      let svgHTML = await resolve.text();
      this.html(svgHTML, true);
      promise.resolve();
    });
    return promise;
  };
  $.fn.overflowScroll = function (dir) {
    var x = !!dir.x;
    var y = !!dir.y;
    var overflow = {};
    if (!x && !y || x && y) {
      overflow.overflow = "auto";
    }
    if (!x && y) {
      overflow.overflowY = "auto";
      overflow.overflowX = "hidden";
    }
    if (x && !y) {
      overflow.overflowX = "auto";
      overflow.overflowY = "hidden";
    }
    if (Device.mobile) {
      overflow["-webkit-overflow-scrolling"] = "touch";
      Mobile._addOverflowScroll(this);
    }
    return this.css(overflow);
  };
  $.fn.removeOverflowScroll = function () {
    this.css({
      overflow: "hidden",
      overflowX: "",
      overflowY: "",
      "-webkit-overflow-scrolling": ""
    });
    if (Device.mobile) {
      Mobile._removeOverflowScroll(this);
    }
    return this;
  };
  $.fn.accessible = function (type = "label", tabIndex = -1) {
    if (tabIndex > -1) {
      this.attr("tabindex", tabIndex);
    }
    switch (type) {
      case "label":
        this.attr("aria-label", this.div.textContent);
        break;
      case "hidden":
        this.attr("aria-hidden", true);
    }
    return this;
  };
  $.fn.tabIndex = function (tabIndex) {
    this.attr("tabindex", tabIndex);
    return this;
  };
  $.fn.createObserver = function (callback, {
    isViewport = false,
    ...options
  } = {}) {
    if (isViewport) {
      options.root = this.div;
    }
    const observer = this._observer = new IntersectionObserver(array => {
      array.forEach(entry => {
        entry.object = entry.target.hydraObject;
      });
      callback(array);
    }, options);
    this._bindOnDestroy(() => {
      observer.disconnect();
    });
    return this;
  };
  $.fn.observe = function (obj = this) {
    this._observer?.observe(obj.div);
    return this;
  };
  $.fn.unobserve = function (obj = this) {
    this._observer?.unobserve(obj.div);
    return this;
  };
  $.fn.cursor = function (cursor, lock) {
    if (!Device.mobile) {
      if (lock) {
        lock[cursorLockIdProp] ||= {};
        let id = lock[cursorLockIdProp];
        this.cursorLock ||= new Map();
        if (cursor == "auto") {
          this.cursorLock.delete(id);
        } else {
          this.cursorLock.set(id, cursor);
        }
      }
      if (this.cursorLock && cursor == "auto") {
        this.cursorLock.forEach(v => {
          cursor = v;
        });
      }
      this.css("cursor", cursor);
      return this;
    }
  };
  $.fn.classList = function () {
    return this.div.classList;
  };
  $.fn.clsx = function (...args) {
    var tmp;
    var x;
    for (var index = 0, str = "", len = args.length; index < len; index++) {
      if ((tmp = args[index]) && (x = clsxToVal(tmp))) {
        if (str) {
          str += " ";
        }
        str += x;
      }
    }
    this.div.classList.add(...str.split(" "));
    return this;
  };
  $.fn.goob = function (styles) {
    let _styles;
    _styles = typeof styles == "string" ? goober.css`${styles}` : goober.css(styles);
    this.goobClass = _styles;
    this.div.classList.add(_styles);
    return this;
  };
  $.fn.glob = function (styles) {
    let key = styles.replace("\n", "").slice(0, 100);
    goober.globbed ||= {};
    if (!goober.globbed[key]) {
      goober.glob(styles);
      goober.globbed[key] = 1;
    }
  };
  $.fn.href = function (str) {
    this.attr("href", str);
    return this;
  };
  $.fn.target = function (str) {
    this.attr("target", str);
    return this;
  };
  $.fn.ariaLabel = function (str) {
    this.attr("aria-label", str);
    return this;
  };
  $.fn.alt = function (str) {
    this.attr("alt", str);
    return this;
  };
  $.fn.src = function (str) {
    this.attr("src", str);
    return this;
  };
  $.fn.display = function (bool) {
    if (bool) {
      $this.show();
    } else {
      $this.hide();
    }
  };
  $.fn.type = function (str) {
    this.attr("type", str);
    return this;
  };
  $.fn.id = function (str) {
    this.attr("id", str);
    return this;
  };
  $.fn.htmlFor = function (str) {
    this.attr("for", str);
    return this;
  };
  $.fn.ariaLabelledBy = function (str) {
    this.attr("aria-labelledby", str);
    return this;
  };
  $.fn.checked = function (bool) {
    this.attr("checked", bool);
    return this;
  };
  $.fn.min = function (num) {
    this.attr("min", num);
    return this;
  };
  $.fn.max = function (num) {
    this.attr("max", num);
    return this;
  };
  $.fn.step = function (num) {
    this.attr("step", num);
    return this;
  };
  $.fn.value = function (any) {
    this.attr("value", any);
    return this;
  };
  $.fn.title = function (str) {
    this.attr("title", str);
    return this;
  };
  $.fn.minlength = function (num) {
    this.attr("minlength", num);
    return this;
  };
  $.fn.maxlength = function (num) {
    this.attr("maxlength", num);
    return this;
  };
  $.fn.rows = function (num) {
    this.attr("rows", num);
    return this;
  };
  $.fn.readonly = function (bool) {
    this.attr("readonly", bool);
    return this;
  };
})();
(function () {
  var windowsPointer = !!window.MSGesture;
  function translateEvent(evt) {
    if (windowsPointer) {
      switch (evt) {
        case "touchstart":
          return "pointerdown";
        case "touchmove":
          return "MSGestureChange";
        case "touchend":
          return "pointerup";
      }
    }
    return evt;
  }
  function convertTouchEvent(event) {
    var touchEvent = {
      x: 0,
      y: 0
    };
    if (event.windowsPointer) {
      return event;
    }
    if (!event) {
      return touchEvent;
    }
    if (event.touches || event.changedTouches) {
      if (event.touches.length) {
        touchEvent.x = event.touches[0].clientX;
        touchEvent.y = event.touches[0].clientY;
      } else {
        touchEvent.x = event.changedTouches[0].clientX;
        touchEvent.y = event.changedTouches[0].clientY;
      }
    } else {
      touchEvent.x = event.clientX;
      touchEvent.y = event.clientY;
    }
    if (Mobile.ScreenLock && Mobile.ScreenLock.isActive && Mobile.orientationSet && Mobile.orientation !== Mobile.orientationSet) {
      if (window.orientation == 90 || window.orientation === 0) {
        var x = touchEvent.y;
        touchEvent.y = touchEvent.x;
        touchEvent.x = Stage.width - x;
      }
      if (window.orientation == -90 || window.orientation === 180) {
        var y = touchEvent.x;
        touchEvent.x = touchEvent.y;
        touchEvent.y = Stage.height - y;
      }
    }
    return touchEvent;
  }
  function addSharedEventListener(_this, unique, evt, callback, fn, options) {
    _this._events = _this._events || {};
    let key = `${unique}_${evt}`;
    _this._events[key] = _this._events[key] || {
      options: options,
      destroy: addTrackedEventListener(_this, evt, fn, options),
      callbacks: []
    };
    _this._events[key].callbacks.push({
      callback: callback,
      target: _this.div
    });
  }
  function callSharedEventListenerCallbacks(_this, unique, evt, e) {
    let {
      callbacks: callbacks
    } = _this._events[`${unique}_${evt}`];
    for (let index = 0; index < callbacks.length; index++) {
      let {
        callback: callback,
        target: target
      } = callbacks[index];
      if (callback) {
        if (target == e.currentTarget) {
          callback(e);
        }
      }
    }
  }
  function addTrackedEventListener(_this, evt, callback, options) {
    evt = translateEvent(evt);
    _this._cleanups = _this._cleanups || new Set();
    let cleanup = () => {
      _this.div.removeEventListener(evt, callback, options);
      _this._cleanups.delete(cleanup);
    };
    _this._cleanups.add(cleanup);
    _this.div.addEventListener(evt, callback, options);
    return cleanup;
  }
  $.fn.click = function (callback) {
    var _this = this;
    addSharedEventListener(_this, "click", "click", callback, function click(event) {
      return !!_this.div && !Mouse._preventClicks && (event.object = _this.div.className == "hit" ? _this.parent() : _this, event.action = "click", callSharedEventListenerCallbacks(_this, "click", "click", event), void (Mouse.autoPreventClicks && Mouse.preventClicks()));
    }, true);
    this.div.style.cursor = "pointer";
    return this;
  };
  $.fn.hover = function (callback) {
    var _time;
    var _this = this;
    var _over = false;
    function hover(event) {
      if (!_this.div) {
        return false;
      }
      var time = performance.now();
      var original = event.toElement || event.relatedTarget;
      if (_time && time - _time < 5) {
        _time = time;
        return false;
      }
      _time = time;
      event.object = _this.div.className == "hit" ? _this.parent() : _this;
      switch (event.type) {
        case "mouseout":
        case "mouseleave":
          event.action = "out";
          break;
        default:
          event.action = "over";
      }
      if (_over) {
        if (Mouse._preventClicks) {
          return false;
        }
        if (event.action == "over") {
          return false;
        }
        if (event.action == "out" && isAChild(_this.div, original)) {
          return false;
        }
        _over = false;
      } else {
        if (event.action == "out") {
          return false;
        }
        _over = true;
      }
      callSharedEventListenerCallbacks(_this, "hover", "mouseover", event);
    }
    function isAChild(div, object) {
      var len = div.children.length - 1;
      for (var index = len; index > -1; index--) {
        if (object == div.children[index]) {
          return true;
        }
      }
      for (index = len; index > -1; index--) {
        if (isAChild(div.children[index], object)) {
          return true;
        }
      }
    }
    addSharedEventListener(_this, "hover", "mouseover", callback, hover, true);
    addSharedEventListener(_this, "hover", "mouseout", callback, hover, true);
    return this;
  };
  $.fn.press = function (callback) {
    var _this = this;
    function press(action, e) {
      if (!_this.div) {
        return false;
      }
      e.object = _this.div.className == "hit" ? _this.parent() : _this;
      e.action = action;
      if (callback) {
        callback(e);
      }
    }
    this.bind("touchstart", event => press("down", event), true);
    this.bind("touchend", event => press("up", event), true);
    return this;
  };
  $.fn.bind = function (evt, callback) {
    var _this = this;
    if (windowsPointer && this == __window) {
      return Stage.bind(evt, callback);
    }
    if (evt == "touchstart") {
      if (!Device.mobile) {
        if (Device.touchCapable) {
          this.bind("mousedown", callback);
        } else {
          evt = "mousedown";
        }
      }
    } else if (evt == "touchmove") {
      if (!Device.mobile) {
        if (Device.touchCapable) {
          this.bind("mousemove", callback);
        } else {
          evt = "mousemove";
        }
      }
      if (windowsPointer && !this.div.msGesture) {
        this.div.msGesture = new MSGesture();
        this.div.msGesture.target = this.div;
      }
    } else if (evt == "touchend") {
      if (!Device.mobile) {
        if (Device.touchCapable) {
          this.bind("mouseup", callback);
        } else {
          evt = "mouseup";
        }
      }
    }
    var target = this.div;
    addSharedEventListener(_this, "bind", evt, callback, function touchEvent(event) {
      if (windowsPointer && target.msGesture && evt == "touchstart") {
        target.msGesture.addPointer(event.pointerId);
      }
      if (!Device.mobile && evt == "touchstart") {
        event.preventDefault();
      }
      var touch = convertTouchEvent(event);
      if (windowsPointer) {
        var windowsEvt = event;
        (event = {}).preventDefault = () => windowsEvt.preventDefault();
        event.stopPropagation = () => windowsEvt.stopPropagation();
        event.x = Number(windowsEvt.clientX);
        event.y = Number(windowsEvt.clientY);
        event.target = windowsEvt.target;
        event.currentTarget = windowsEvt.currentTarget;
        event.path = [];
        for (var node = event.target; node;) {
          event.path.push(node);
          node = node.parentElement || null;
        }
        event.windowsPointer = true;
      } else {
        event.x = touch.x;
        event.y = touch.y;
      }
      callSharedEventListenerCallbacks(_this, "bind", evt, event);
    }, {
      capture: true,
      passive: false
    });
    return this;
  };
  $.fn.unbind = function (evt, callback) {
    if (windowsPointer && this == __window) {
      return Stage.unbind(evt, callback);
    } else {
      if (evt == "touchstart") {
        if (!Device.mobile) {
          if (Device.touchCapable) {
            this.unbind("mousedown", callback);
          } else {
            evt = "mousedown";
          }
        }
      } else if (evt == "touchmove") {
        if (!Device.mobile) {
          if (Device.touchCapable) {
            this.unbind("mousemove", callback);
          } else {
            evt = "mousemove";
          }
        }
      } else if (evt == "touchend") {
        if (!Device.mobile) {
          if (Device.touchCapable) {
            this.unbind("mouseup", callback);
          } else {
            evt = "mouseup";
          }
        }
      }
      (function removeSharedEventListener(_this, unique, evt, callback) {
        if (!_this._events) {
          return;
        }
        let key = `${unique}_${evt}`;
        let binding = _this._events[key];
        if (binding) {
          let {
            callbacks: callbacks
          } = binding;
          for (let index = 0; index < callbacks.length; index++) {
            if (callbacks[index].callback === callback) {
              callbacks.splice(index, 1);
              break;
            }
          }
          if (!callbacks.length) {
            binding.destroy();
            _this._events[key] = null;
          }
        }
      })(this, "bind", evt, callback);
      return this;
    }
  };
  $.fn.interact = function (overCallback, clickCallback, seoLink, seoText, zIndex, options) {
    const position = getComputedStyle(this.div).position;
    if (!position || position === "static") {
      this.css({
        position: "relative"
      });
    }
    if (!this.hit) {
      if (typeof arguments[arguments.length - 1] == "object") {
        options = arguments[arguments.length - 1];
        [overCallback, clickCallback, seoLink, seoText, zIndex] = Array.prototype.slice.call(arguments, 0, -1);
        if (options.overCallback) {
          overCallback = options.overCallback;
        }
        if (options.clickCallback) {
          clickCallback = options.clickCallback;
        }
        if (options.seoLink) {
          seoLink = options.seoLink;
        }
        if (options.seoText) {
          seoText = options.seoText;
        }
        if (options.zIndex) {
          zIndex = options.zIndex;
        }
      }
      options ||= {};
      this.hit = $(".hit", seoLink ? "a" : undefined);
      this.hit.css({
        width: "100%",
        height: "100%",
        zIndex: zIndex || 99999,
        top: 0,
        left: 0,
        position: "absolute"
      });
      this.add(this.hit);
      var _this = this;
      if (seoLink) {
        this.hit.attr("href", seoLink === "#" || seoLink.includes("mailto:") ? seoLink : Hydra.absolutePath(seoLink));
        this.hit.text(seoText || this.div.textContent);
        this.hit.css({
          fontSize: 0
        });
        this.hit.accessible();
        if (typeof overCallback == "function") {
          this.hit.div.onfocus = _ => overCallback({
            action: "over",
            object: this
          });
          this.hit.div.onblur = _ => overCallback({
            action: "out",
            object: this
          });
        }
        this.hit.div.onclick = event => {
          event.preventDefault();
          event.object = _this;
          event.action = "click";
          clicked(event);
        };
      }
      if (options.role) {
        this.hit.attr("role", options.role);
        if (options.role === "button") {
          this.hit.div.onkeydown = event => {
            switch (event.key) {
              case " ":
              case "Spacebar":
                event.preventDefault();
                event.stopPropagation();
                event.object = _this;
                event.action = "click";
                clicked(event);
            }
          };
        }
      }
    }
    let time = Render.TIME;
    function clicked(event) {
      if (clickCallback && Render.TIME - time > 250) {
        clickCallback(event);
      }
      time = Render.TIME;
    }
    if (Device.mobile) {
      this.hit.touchClick(overCallback, clicked);
    } else {
      this.hit.hover(overCallback).click(clicked);
    }
  };
  $.fn.clearInteract = function () {
    this.hit &&= this.hit.destroy();
  };
  $.fn.disableInteract = function () {
    if (this.hit) {
      this.hit.css({
        pointerEvents: "none"
      });
    }
  };
  $.fn.enableInteract = function () {
    if (this.hit) {
      this.hit.css({
        pointerEvents: "auto"
      });
    }
  };
  $.fn.clearBind = function () {
    if (this._cleanups) {
      this._cleanups.forEach(cleanup => cleanup());
      this._cleanups = null;
      this._events = null;
    }
  };
  $.fn.touchSwipe = function (callback, distance) {
    if (!window.addEventListener) {
      return this;
    }
    var _startX;
    var _startY;
    var _removeTouchMove;
    var _this = this;
    var _distance = distance || 75;
    var _moving = false;
    var _move = {};
    function touchMove(event) {
      if (!_this.div) {
        return false;
      }
      if (_moving) {
        var touch = convertTouchEvent(event);
        var dx = _startX - touch.x;
        var dy = _startY - touch.y;
        _move.direction = null;
        _move.moving = null;
        _move.x = null;
        _move.y = null;
        _move.evt = event;
        if (Math.abs(dx) >= _distance) {
          touchEnd();
          _move.direction = dx > 0 ? "left" : "right";
        } else if (Math.abs(dy) >= _distance) {
          touchEnd();
          _move.direction = dy > 0 ? "up" : "down";
        } else {
          _move.moving = true;
          _move.x = dx;
          _move.y = dy;
        }
        if (callback) {
          callback(_move, event);
        }
      }
    }
    function touchEnd(event) {
      if (!_this.div) {
        return false;
      }
      _startX = _startY = _moving = false;
      if (_removeTouchMove) {
        _removeTouchMove();
        _removeTouchMove = null;
      }
    }
    if (Device.mobile) {
      addTrackedEventListener(_this, "touchstart", function touchStart(event) {
        var touch = convertTouchEvent(event);
        if (!_this.div) {
          return false;
        }
        if (event.touches.length == 1) {
          _startX = touch.x;
          _startY = touch.y;
          _moving = true;
          _removeTouchMove = addTrackedEventListener(_this, "touchmove", touchMove, {
            passive: true
          });
        }
      }, {
        passive: true
      });
      addTrackedEventListener(_this, "touchend", touchEnd, {
        passive: true
      });
      addTrackedEventListener(_this, "touchcancel", touchEnd, {
        passive: true
      });
    }
    return this;
  };
  $.fn.touchClick = function (hover, click) {
    if (!window.addEventListener) {
      return this;
    }
    var _time;
    var _move;
    var _this = this;
    var _start = {};
    var _touch = {};
    function setTouch(event) {
      var touch = convertTouchEvent(event);
      event.touchX = touch.x;
      event.touchY = touch.y;
      _start.x = event.touchX;
      _start.y = event.touchY;
    }
    if (Device.mobile) {
      addTrackedEventListener(_this, "touchstart", function touchStart(event) {
        if (!_this.div) {
          return false;
        }
        _time = performance.now();
        event.action = "over";
        event.object = _this.div.className == "hit" ? _this.parent() : _this;
        setTouch(event);
        if (hover && !_move) {
          hover(event);
        }
      }, {
        passive: true
      });
      addTrackedEventListener(_this, "touchend", function touchEnd(event) {
        if (!_this.div) {
          return false;
        }
        var time = performance.now();
        _touch = convertTouchEvent(event);
        _move = function findDistance(p1, p2) {
          var dx = p2.x - p1.x;
          var dy = p2.y - p1.y;
          return Math.sqrt(dx * dx + dy * dy);
        }(_start, _touch) > 25;
        event.object = _this.div.className == "hit" ? _this.parent() : _this;
        setTouch(event);
        if (_time && time - _time < 750) {
          if (Mouse._preventClicks) {
            return false;
          }
          if (click && !_move) {
            true;
            event.action = "click";
            if (click && !_move) {
              click(event);
            }
            if (Mouse.autoPreventClicks) {
              Mouse.preventClicks();
            }
          }
        }
        if (hover) {
          event.action = "out";
          if (!Mouse._preventFire) {
            hover(event);
          }
        }
        _move = false;
      }, {
        passive: true
      });
    }
    return this;
  };
})();
Class(function Element(type = "div") {
  Inherit(this, Component);
  var name = Utils.getConstructorName(this);
  this.__element = true;
  this.element = $("." + name, type);
  this.element.__useFragment = true;
  this.destroy = function () {
    if (this.element && this.element.remove) {
      this.element = this.element.remove();
    }
    if (this._destroy) {
      this._destroy();
    }
  };
  this.querySelector = async function (selector) {
    await defer();
    if (Array.isArray(selector)) {
      let values = [];
      selector.forEach(s => {
        values.push($(this.element.div.querySelector(s)));
      });
      return values;
    }
    return $(this.element.div.querySelector(selector));
  };
  this.querySelectorAll = async function (selector) {
    await defer();
    let list = this.element.div.querySelectorAll(selector);
    let values = [];
    for (let index = 0; index < list.length; index++) {
      values.push($(list[index]));
    }
    return values;
  };
});
(() => {
  var ap = Object.create;
  var Et = Object.defineProperty;
  var sp = Object.defineProperties;
  var pp = Object.getOwnPropertyDescriptor;
  var lp = Object.getOwnPropertyDescriptors;
  var up = Object.getOwnPropertyNames;
  var ln = Object.getOwnPropertySymbols;
  var fp = Object.getPrototypeOf;
  var un = Object.prototype.hasOwnProperty;
  var cp = Object.prototype.propertyIsEnumerable;
  var lo = (event, t, r) => t in event ? Et(event, t, {
    enumerable: true,
    configurable: true,
    writable: true,
    value: r
  }) : event[t] = r;
  var _ = (event, t) => {
    for (var r in t ||= {}) {
      if (un.call(t, r)) {
        lo(event, r, t[r]);
      }
    }
    if (ln) {
      for (var r of ln(t)) {
        if (cp.call(t, r)) {
          lo(event, r, t[r]);
        }
      }
    }
    return event;
  };
  var V = (event, t) => sp(event, lp(t));
  var fn = event => Et(event, "__esModule", {
    value: true
  });
  var Kt = (event, t) => () => {
    if (!t) {
      event((t = {
        exports: {}
      }).exports, t);
    }
    return t.exports;
  };
  var uo = (event, t) => {
    fn(event);
    for (var r in t) {
      Et(event, r, {
        get: t[r],
        enumerable: true
      });
    }
  };
  var Gt = event => ((event, t, r) => {
    if (t && typeof t == "object" || typeof t == "function") {
      for (let o of up(t)) {
        if (!un.call(event, o) && o !== "default") {
          Et(event, o, {
            get: () => t[o],
            enumerable: !(r = pp(t, o)) || r.enumerable
          });
        }
      }
    }
    return event;
  })(fn(Et(event != null ? ap(fp(event)) : {}, "default", event && event.__esModule && "default" in event ? {
    get: () => event.default,
    enumerable: true
  } : {
    value: event,
    enumerable: true
  })), event);
  var d = (event, t, r) => {
    lo(event, typeof t != "symbol" ? t + "" : t, r);
    return r;
  };
  var fi = Kt((Ej, ui) => {
    ui.exports = function () {
      function e(target, r, o, n) {
        this.set(target, r, o, n);
      }
      e.prototype.set = function (target, r, o, n) {
        this._cx = target * 3;
        this._bx = (o - target) * 3 - this._cx;
        this._ax = 1 - this._cx - this._bx;
        this._cy = r * 3;
        this._by = (n - r) * 3 - this._cy;
        this._ay = 1 - this._cy - this._by;
      };
      e.epsilon = 0.000001;
      e.prototype._sampleCurveX = function (target) {
        return ((this._ax * target + this._bx) * target + this._cx) * target;
      };
      e.prototype._sampleCurveY = function (target) {
        return ((this._ay * target + this._by) * target + this._cy) * target;
      };
      e.prototype._sampleCurveDerivativeX = function (target) {
        return (this._ax * 3 * target + this._bx * 2) * target + this._cx;
      };
      e.prototype._solveCurveX = function (target, r) {
        var o;
        var n;
        var i;
        var a;
        var s;
        var l;
        i = undefined;
        a = undefined;
        s = undefined;
        l = undefined;
        o = undefined;
        n = undefined;
        s = target;
        n = 0;
        while (n < 8) {
          l = this._sampleCurveX(s) - target;
          if (Math.abs(l) < r) {
            return s;
          }
          o = this._sampleCurveDerivativeX(s);
          if (Math.abs(o) < r) {
            break;
          }
          s -= l / o;
          n++;
        }
        if ((s = target) < (i = 0)) {
          return i;
        }
        if (s > (a = 1)) {
          return a;
        }
        while (i < a) {
          l = this._sampleCurveX(s);
          if (Math.abs(l - target) < r) {
            return s;
          }
          if (target > l) {
            i = s;
          } else {
            a = s;
          }
          s = (a - i) * 0.5 + i;
        }
        return s;
      };
      e.prototype.solve = function (target, r) {
        return this._sampleCurveY(this._solveCurveX(target, r));
      };
      e.prototype.solveSimple = function (target) {
        return this._sampleCurveY(this._solveCurveX(target, 0.000001));
      };
      return e;
    }();
  });
  var ks = Kt((eO, Cs) => {
    var Lr;
    var No;
    Lr = [];
    No = [];
    Cs.exports = function Yh(event, t, r) {
      var o;
      var n;
      var i;
      var a;
      var s;
      var l;
      var p;
      var u;
      if (event === t) {
        return 0;
      }
      o = event.length;
      n = t.length;
      if (o === 0) {
        return n;
      }
      if (n === 0) {
        return o;
      }
      if (r) {
        event = event.toLowerCase();
        t = t.toLowerCase();
      }
      p = 0;
      while (p < o) {
        No[p] = event.charCodeAt(p);
        Lr[p] = ++p;
      }
      for (u = 0; u < n;) {
        i = t.charCodeAt(u);
        a = s = u++;
        p = -1;
        while (++p < o) {
          l = i === No[p] ? s : s + 1;
          s = Lr[p];
          Lr[p] = a = s > a ? l > a ? a + 1 : l : l > s ? s + 1 : l;
        }
      }
      return a;
    };
  });
  var Rs = Kt((tO, Es) => {
    var Ds = ks();
    Es.exports = function Xh() {
      var e;
      var t;
      var r;
      var o;
      var n;
      var i = 0;
      var a = arguments[0];
      var s = arguments[1];
      var l = s.length;
      var p = arguments[2];
      if (p) {
        o = p.threshold;
        n = p.ignoreCase;
      }
      if (o === undefined) {
        o = 0;
      }
      for (var u = 0; u < l; ++u) {
        if ((e = (t = n ? Ds(a, s[u], true) : Ds(a, s[u])) > a.length ? 1 - t / s[u].length : 1 - t / a.length) > i) {
          i = e;
          r = s[u];
        }
      }
      if (i >= o) {
        return r;
      } else {
        return null;
      }
    };
  });
  var qo = Kt((fw, zs) => {
    "use strict";

    zs.exports = function e(target, r) {
      if (target === r) {
        return true;
      }
      if (target && r && typeof target == "object" && typeof r == "object") {
        if (target.constructor !== r.constructor) {
          return false;
        }
        var o;
        var n;
        var i;
        if (Array.isArray(target)) {
          if ((o = target.length) != r.length) {
            return false;
          }
          for (n = o; n-- != 0;) {
            if (!e(target[n], r[n])) {
              return false;
            }
          }
          return true;
        }
        if (target.constructor === RegExp) {
          return target.source === r.source && target.flags === r.flags;
        }
        if (target.valueOf !== Object.prototype.valueOf) {
          return target.valueOf() === r.valueOf();
        }
        if (target.toString !== Object.prototype.toString) {
          return target.toString() === r.toString();
        }
        if ((o = (i = Object.keys(target)).length) !== Object.keys(r).length) {
          return false;
        }
        for (n = o; n-- != 0;) {
          if (!Object.prototype.hasOwnProperty.call(r, i[n])) {
            return false;
          }
        }
        for (n = o; n-- != 0;) {
          var a = i[n];
          if (!e(target[a], r[a])) {
            return false;
          }
        }
        return true;
      }
      return target != target && r != r;
    };
  });
  var pn = {};
  uo(pn, {
    createRafDriver: () => Ft,
    getProject: () => np,
    notify: () => pe,
    onChange: () => Rr,
    setCoreRafDriver: () => zr,
    types: () => Yr,
    val: () => ip
  });
  var sn = {};
  uo(sn, {
    createRafDriver: () => Ft,
    getProject: () => np,
    notify: () => pe,
    onChange: () => Rr,
    setCoreRafDriver: () => zr,
    types: () => Yr,
    val: () => ip
  });
  var $ = Array.isArray;
  var Ht = typeof window == "object" && window && window.Object === Object && window;
  var gp = typeof self == "object" && self && self.Object === Object && self;
  var N = Ht || gp || Function("return this")();
  var W = N.Symbol;
  var cn = Object.prototype;
  var Pp = cn.hasOwnProperty;
  var jp = cn.toString;
  var Rt = W ? W.toStringTag : undefined;
  var dn = function _p(event) {
    var t = Pp.call(event, Rt);
    var r = event[Rt];
    try {
      event[Rt] = undefined;
      var o = true;
    } catch (i) {}
    var n = jp.call(event);
    if (o) {
      if (t) {
        event[Rt] = r;
      } else {
        delete event[Rt];
      }
    }
    return n;
  };
  var Tp = Object.prototype.toString;
  var mn = function xp(event) {
    return Tp.call(event);
  };
  var hn = W ? W.toStringTag : undefined;
  var X = function Ap(event) {
    if (event == null) {
      if (event === undefined) {
        return "[object Undefined]";
      } else {
        return "[object Null]";
      }
    } else if (hn && hn in Object(event)) {
      return dn(event);
    } else {
      return mn(event);
    }
  };
  var B = function Op(event) {
    return event != null && typeof event == "object";
  };
  var Te = function Cp(event) {
    return typeof event == "symbol" || B(event) && X(event) == "[object Symbol]";
  };
  var kp = /\.|\[(?:[^[\]]*|(["'])(?:(?!\1)[^\\]|\\.)*?\1)\]/;
  var Dp = /^\w*$/;
  var et = function Ep(event, t) {
    if ($(event)) {
      return false;
    }
    var r = typeof event;
    return r == "number" || r == "symbol" || r == "boolean" || event == null || !!Te(event) || Dp.test(event) || !kp.test(event) || t != null && event in Object(t);
  };
  var M = function Rp(event) {
    var t = typeof event;
    return event != null && (t == "object" || t == "function");
  };
  var e;
  var Jt = function $p(event) {
    if (!M(event)) {
      return false;
    }
    var t = X(event);
    return t == "[object Function]" || t == "[object GeneratorFunction]" || t == "[object AsyncFunction]" || t == "[object Proxy]";
  };
  var Yt = N["__core-js_shared__"];
  var gn = (e = /[^.]+$/.exec(Yt && Yt.keys && Yt.keys.IE_PROTO || "")) ? "Symbol(src)_1." + e : "";
  var yn = function Fp(event) {
    return !!gn && gn in event;
  };
  var qp = Function.prototype.toString;
  var me = function zp(event) {
    if (event != null) {
      try {
        return qp.call(event);
      } catch (t) {}
      try {
        return event + "";
      } catch (t) {}
    }
    return "";
  };
  var Kp = /^\[object .+?Constructor\]$/;
  var Gp = Function.prototype;
  var Hp = Object.prototype;
  var Jp = Gp.toString;
  var Yp = Hp.hasOwnProperty;
  var Xp = RegExp("^" + Jp.call(Yp).replace(/[\\^$.*+?()[\]{}|]/g, "\\$&").replace(/hasOwnProperty|(function).*?(?=\\\()| for .+?(?=\\\])/g, "$1.*?") + "$");
  var bn = function Zp(event) {
    return !!M(event) && !yn(event) && (Jt(event) ? Xp : Kp).test(me(event));
  };
  var Pn = function Qp(event, t) {
    if (event == null) {
      return undefined;
    } else {
      return event[t];
    }
  };
  var K = function el(event, t) {
    var r = Pn(event, t);
    if (bn(r)) {
      return r;
    } else {
      return undefined;
    }
  };
  var he = K(Object, "create");
  var jn = function rl() {
    this.__data__ = he ? he(null) : {};
    this.size = 0;
  };
  var _n = function ol(event) {
    var t = this.has(event) && delete this.__data__[event];
    this.size -= t ? 1 : 0;
    return t;
  };
  var al = Object.prototype.hasOwnProperty;
  var vn = function sl(event) {
    var t = this.__data__;
    if (he) {
      var r = t[event];
      if (r === "__lodash_hash_undefined__") {
        return undefined;
      } else {
        return r;
      }
    }
    if (al.call(t, event)) {
      return t[event];
    } else {
      return undefined;
    }
  };
  var ll = Object.prototype.hasOwnProperty;
  var Tn = function ul(event) {
    var t = this.__data__;
    if (he) {
      return t[event] !== undefined;
    } else {
      return ll.call(t, event);
    }
  };
  var xn = function cl(event, t) {
    var r = this.__data__;
    this.size += this.has(event) ? 0 : 1;
    r[event] = he && t === undefined ? "__lodash_hash_undefined__" : t;
    return this;
  };
  function tt(event) {
    var t = -1;
    var r = event == null ? 0 : event.length;
    for (this.clear(); ++t < r;) {
      var o = event[t];
      this.set(o[0], o[1]);
    }
  }
  tt.prototype.clear = jn;
  tt.prototype.delete = _n;
  tt.prototype.get = vn;
  tt.prototype.has = Tn;
  tt.prototype.set = xn;
  var fo = tt;
  var Sn = function dl() {
    this.__data__ = [];
    this.size = 0;
  };
  var rt = function ml(event, t) {
    return event === t || event != event && t != t;
  };
  var xe = function hl(event, t) {
    for (var r = event.length; r--;) {
      if (rt(event[r][0], t)) {
        return r;
      }
    }
    return -1;
  };
  var yl = Array.prototype.splice;
  var In = function bl(event) {
    var t = this.__data__;
    var r = xe(t, event);
    return !(r < 0) && (r == t.length - 1 ? t.pop() : yl.call(t, r, 1), --this.size, true);
  };
  var An = function Pl(event) {
    var t = this.__data__;
    var r = xe(t, event);
    if (r < 0) {
      return undefined;
    } else {
      return t[r][1];
    }
  };
  var On = function jl(event) {
    return xe(this.__data__, event) > -1;
  };
  var wn = function _l(event, t) {
    var r = this.__data__;
    var o = xe(r, event);
    if (o < 0) {
      ++this.size;
      r.push([event, t]);
    } else {
      r[o][1] = t;
    }
    return this;
  };
  function ot(event) {
    var t = -1;
    var r = event == null ? 0 : event.length;
    for (this.clear(); ++t < r;) {
      var o = event[t];
      this.set(o[0], o[1]);
    }
  }
  ot.prototype.clear = Sn;
  ot.prototype.delete = In;
  ot.prototype.get = An;
  ot.prototype.has = On;
  ot.prototype.set = wn;
  var Se = ot;
  var Ie = K(N, "Map");
  var Cn = function Tl() {
    this.size = 0;
    this.__data__ = {
      hash: new fo(),
      map: new (Ie || Se)(),
      string: new fo()
    };
  };
  var kn = function xl(event) {
    var t = typeof event;
    if (t == "string" || t == "number" || t == "symbol" || t == "boolean") {
      return event !== "__proto__";
    } else {
      return event === null;
    }
  };
  var Ae = function Sl(event, t) {
    var r = event.__data__;
    if (kn(t)) {
      return r[typeof t == "string" ? "string" : "hash"];
    } else {
      return r.map;
    }
  };
  var Dn = function Il(event) {
    var t = Ae(this, event).delete(event);
    this.size -= t ? 1 : 0;
    return t;
  };
  var En = function Al(event) {
    return Ae(this, event).get(event);
  };
  var Rn = function Ol(event) {
    return Ae(this, event).has(event);
  };
  var Vn = function wl(event, t) {
    var r = Ae(this, event);
    var o = r.size;
    r.set(event, t);
    this.size += r.size == o ? 0 : 1;
    return this;
  };
  function nt(event) {
    var t = -1;
    var r = event == null ? 0 : event.length;
    for (this.clear(); ++t < r;) {
      var o = event[t];
      this.set(o[0], o[1]);
    }
  }
  nt.prototype.clear = Cn;
  nt.prototype.delete = Dn;
  nt.prototype.get = En;
  nt.prototype.has = Rn;
  nt.prototype.set = Vn;
  var Be = nt;
  function co(event, t) {
    if (typeof event != "function" || t != null && typeof t != "function") {
      throw new TypeError("Expected a function");
    }
    function r() {
      var o = arguments;
      var n = t ? t.apply(this, o) : o[0];
      var i = r.cache;
      if (i.has(n)) {
        return i.get(n);
      }
      var a = event.apply(this, o);
      r.cache = i.set(n, a) || i;
      return a;
    }
    r.cache = new (co.Cache || Be)();
    return r;
  }
  co.Cache = Be;
  var Nn = co;
  var Ln = function Dl(event) {
    var t = Nn(event, function (o) {
      if (r.size === 500) {
        r.clear();
      }
      return o;
    });
    var r = t.cache;
    return t;
  };
  var El = /[^.[\]]+|\[(?:(-?\d+(?:\.\d+)?)|(["'])((?:(?!\2)[^\\]|\\.)*?)\2)\]|(?=(?:\.|\[\])(?:\.|\[\]|$))/g;
  var Rl = /\\(\\)?/g;
  var Vl = Ln(function (event) {
    var t = [];
    if (event.charCodeAt(0) === 46) {
      t.push("");
    }
    event.replace(El, function (r, o, n, i) {
      t.push(n ? i.replace(Rl, "$1") : o || r);
    });
    return t;
  });
  var Mn = Vl;
  var $n = function Nl(event, t) {
    for (var r = -1, o = event == null ? 0 : event.length, n = Array(o); ++r < o;) {
      n[r] = t(event[r], r, event);
    }
    return n;
  };
  var Bn = W ? W.prototype : undefined;
  var Fn = Bn ? Bn.toString : undefined;
  var Xt = function Un(event) {
    if (typeof event == "string") {
      return event;
    }
    if ($(event)) {
      return $n(event, Un) + "";
    }
    if (Te(event)) {
      if (Fn) {
        return Fn.call(event);
      } else {
        return "";
      }
    }
    var t = event + "";
    if (t == "0" && 1 / event == -Infinity) {
      return "-0";
    } else {
      return t;
    }
  };
  var Zt = function Ml(event) {
    if (event == null) {
      return "";
    } else {
      return Xt(event);
    }
  };
  var Oe = function $l(event, t) {
    if ($(event)) {
      return event;
    } else if (et(event, t)) {
      return [event];
    } else {
      return Mn(Zt(event));
    }
  };
  var re = function Fl(event) {
    if (typeof event == "string" || Te(event)) {
      return event;
    }
    var t = event + "";
    if (t == "0" && 1 / event == -Infinity) {
      return "-0";
    } else {
      return t;
    }
  };
  var it = function Ul(event, t) {
    for (var r = 0, o = (t = Oe(t, event)).length; event != null && r < o;) {
      event = event[re(t[r++])];
    }
    if (r && r == o) {
      return event;
    } else {
      return undefined;
    }
  };
  var at = function ql(event, t, r) {
    var o = event == null ? undefined : it(event, t);
    if (o === undefined) {
      return r;
    } else {
      return o;
    }
  };
  var Qt = function zl(event, t) {
    return function (r) {
      return event(t(r));
    };
  };
  var st = Qt(Object.getPrototypeOf, Object);
  var Gl = Function.prototype;
  var Hl = Object.prototype;
  var qn = Gl.toString;
  var Jl = Hl.hasOwnProperty;
  var Yl = qn.call(Object);
  var Vt = function Xl(event) {
    if (!B(event) || X(event) != "[object Object]") {
      return false;
    }
    var t = st(event);
    if (t === null) {
      return true;
    }
    var r = Jl.call(t, "constructor") && t.constructor;
    return typeof r == "function" && r instanceof r && qn.call(r) == Yl;
  };
  var er = function Zl(event) {
    var t = event == null ? 0 : event.length;
    if (t) {
      return event[t - 1];
    } else {
      return undefined;
    }
  };
  var mo = new WeakMap();
  var zn = new WeakMap();
  var Wn = Symbol("pointerMeta");
  var Ql = {
    get(event, t) {
      if (t === Wn) {
        return mo.get(event);
      }
      let r = zn.get(event);
      if (!r) {
        r = new Map();
        zn.set(event, r);
      }
      let o = r.get(t);
      if (o !== undefined) {
        return o;
      }
      let n = mo.get(event);
      let i = Kn({
        root: n.root,
        path: [...n.path, t]
      });
      r.set(t, i);
      return i;
    }
  };
  var pt = event => event[Wn];
  var Z = event => {
    let {
      root: t,
      path: r
    } = pt(event);
    return {
      root: t,
      path: r
    };
  };
  function Kn(event) {
    let t = {
      root: event.root,
      path: event.path ?? []
    };
    let r = {};
    mo.set(r, t);
    return new Proxy(r, Ql);
  }
  var ge = Kn;
  var ae = event => event && !!pt(event);
  var tr = (event, t, r) => {
    if (t.length === 0) {
      return r(event);
    }
    if (Array.isArray(event)) {
      let [o, ...n] = t;
      o = parseInt(String(o), 10);
      if (isNaN(o)) {
        o = 0;
      }
      let i = event[o];
      let a = tr(i, n, r);
      if (i === a) {
        return event;
      }
      let s = [...event];
      s.splice(o, 1, a);
      return s;
    }
    if (typeof event == "object" && event !== null) {
      let [o, ...n] = t;
      let i = event[o];
      let a = tr(i, n, r);
      if (i === a) {
        return event;
      } else {
        return V(_({}, event), {
          [o]: a
        });
      }
    }
    {
      let [o, ...n] = t;
      return {
        [o]: tr(undefined, n, r)
      };
    }
  };
  var lt = class {
    constructor() {
      this._head = undefined;
    }
    peek() {
      return this._head && this._head.data;
    }
    pop() {
      let t = this._head;
      if (t) {
        this._head = t.next;
        return t.data;
      }
    }
    push(target) {
      let r = {
        next: this._head,
        data: target
      };
      this._head = r;
    }
  };
  function we(event) {
    return !!event && !!event.isPrism && event.isPrism === true;
  }
  function Gn() {
    let t = new lt();
    let r = () => {};
    return {
      type: "Dataverse_discoveryMechanism",
      startIgnoringDependencies: () => {
        t.push(r);
      },
      stopIgnoringDependencies: () => {
        if (t.peek() === r) {
          t.pop();
        }
      },
      reportResolutionStart: p => {
        let u = t.peek();
        if (u) {
          u(p);
        }
        t.push(r);
      },
      reportResolutionEnd: p => {
        t.pop();
      },
      pushCollector: p => {
        t.push(p);
      },
      popCollector: p => {
        if (t.peek() !== p) {
          throw new Error("Popped collector is not on top of the stack");
        }
        t.pop();
      }
    };
  }
  var {
    startIgnoringDependencies: ut,
    stopIgnoringDependencies: ft,
    reportResolutionEnd: Hn,
    reportResolutionStart: Jn,
    pushCollector: Yn,
    popCollector: Xn
  } = function eu() {
    let e = "__dataverse_discoveryMechanism_sharedStack";
    let t = typeof window != "undefined" || typeof window != "undefined" ? window : {};
    if (t) {
      let r = t[e];
      if (r && typeof r == "object" && r.type === "Dataverse_discoveryMechanism") {
        return r;
      }
      {
        let o = Gn();
        t[e] = o;
        return o;
      }
    }
    return Gn();
  }();
  var Zn = () => {};
  var Qn = class {
    constructor(target, r) {
      this._fn = target;
      this._prismInstance = r;
      this._didMarkDependentsAsStale = false;
      this._isFresh = false;
      this._cacheOfDendencyValues = new Map();
      this._dependents = new Set();
      this._dependencies = new Set();
      this._possiblyStaleDeps = new Set();
      this._scope = new rr(this);
      this._lastValue = undefined;
      this._forciblySetToStale = false;
      this._reactToDependencyGoingStale = target => {
        this._possiblyStaleDeps.add(target);
        this._markAsStale();
      };
      for (let o of this._dependencies) {
        o._addDependent(this._reactToDependencyGoingStale);
      }
      ut();
      this.getValue();
      ft();
    }
    get hasDependents() {
      return this._dependents.size > 0;
    }
    removeDependent(target) {
      this._dependents.delete(target);
    }
    addDependent(target) {
      this._dependents.add(target);
    }
    destroy() {
      for (let t of this._dependencies) {
        t._removeDependent(this._reactToDependencyGoingStale);
      }
      ti(this._scope);
    }
    getValue() {
      if (!this._isFresh) {
        let t = this._recalculate();
        this._lastValue = t;
        this._isFresh = true;
        this._didMarkDependentsAsStale = false;
        this._forciblySetToStale = false;
      }
      return this._lastValue;
    }
    _recalculate() {
      let t;
      if (!this._forciblySetToStale && this._possiblyStaleDeps.size > 0) {
        let n = false;
        ut();
        for (let i of this._possiblyStaleDeps) {
          if (this._cacheOfDendencyValues.get(i) !== i.getValue()) {
            n = true;
            break;
          }
        }
        ft();
        this._possiblyStaleDeps.clear();
        if (!n) {
          return this._lastValue;
        }
      }
      let r = new Set();
      this._cacheOfDendencyValues.clear();
      let o = n => {
        r.add(n);
        this._addDependency(n);
      };
      Yn(o);
      G.push(this._scope);
      try {
        t = this._fn();
      } catch (n) {
        console.error(n);
      } finally {
        if (G.pop() !== this._scope) {
          console.warn("The Prism hook stack has slipped. This is a bug.");
        }
      }
      Xn(o);
      for (let n of this._dependencies) {
        if (!r.has(n)) {
          this._removeDependency(n);
        }
      }
      this._dependencies = r;
      ut();
      for (let n of r) {
        this._cacheOfDendencyValues.set(n, n.getValue());
      }
      ft();
      return t;
    }
    forceStale() {
      this._forciblySetToStale = true;
      this._markAsStale();
    }
    _markAsStale() {
      if (!this._didMarkDependentsAsStale) {
        this._didMarkDependentsAsStale = true;
        this._isFresh = false;
        for (let t of this._dependents) {
          t(this._prismInstance);
        }
      }
    }
    _addDependency(target) {
      if (!this._dependencies.has(target)) {
        this._dependencies.add(target);
        target._addDependent(this._reactToDependencyGoingStale);
      }
    }
    _removeDependency(target) {
      if (this._dependencies.has(target)) {
        this._dependencies.delete(target);
        target._removeDependent(this._reactToDependencyGoingStale);
      }
    }
  };
  var tu = {};
  var ei = class {
    constructor(target) {
      this._fn = target;
      this.isPrism = true;
      this._state = {
        hot: false,
        handle: undefined
      };
    }
    get isHot() {
      return this._state.hot;
    }
    onChange(target, r, o = false) {
      let n = () => {
        target.onThisOrNextTick(a);
      };
      let i = tu;
      let a = () => {
        let l = this.getValue();
        if (l !== i) {
          i = l;
          r(l);
        }
      };
      this._addDependent(n);
      if (o) {
        i = this.getValue();
        r(i);
      }
      return () => {
        this._removeDependent(n);
        target.offThisOrNextTick(a);
        target.offNextTick(a);
      };
    }
    onStale(target) {
      let o = () => target();
      this._addDependent(o);
      return () => {
        this._removeDependent(o);
      };
    }
    keepHot() {
      return this.onStale(() => {});
    }
    _addDependent(target) {
      if (!this._state.hot) {
        this._goHot();
      }
      this._state.handle.addDependent(target);
    }
    _goHot() {
      let t = new Qn(this._fn, this);
      this._state = {
        hot: true,
        handle: t
      };
    }
    _removeDependent(target) {
      let r = this._state;
      if (!r.hot) {
        return;
      }
      let o = r.handle;
      o.removeDependent(target);
      if (!o.hasDependents) {
        this._state = {
          hot: false,
          handle: undefined
        };
        o.destroy();
      }
    }
    getValue() {
      Jn(this);
      let r;
      let t = this._state;
      r = t.hot ? t.handle.getValue() : function uu(event) {
        let r;
        let t = new nr();
        G.push(t);
        try {
          r = event();
        } catch (o) {
          console.error(o);
        } finally {
          if (G.pop() !== t) {
            console.warn("The Prism hook stack has slipped. This is a bug.");
          }
        }
        return r;
      }(this._fn);
      Hn(this);
      return r;
    }
  };
  var rr = class {
    constructor(target) {
      this._hotHandle = target;
      this._refs = new Map();
      this.isPrismScope = true;
      this.subs = {};
      this.effects = new Map();
      this.memos = new Map();
    }
    ref(target, r) {
      let o = this._refs.get(target);
      if (o !== undefined) {
        return o;
      }
      {
        let n = {
          current: r
        };
        this._refs.set(target, n);
        return n;
      }
    }
    effect(target, r, o) {
      let n = this.effects.get(target);
      if (n === undefined) {
        n = {
          cleanup: Zn,
          deps: undefined
        };
        this.effects.set(target, n);
      }
      if (ri(n.deps, o)) {
        n.cleanup();
        ut();
        n.cleanup = or(r, Zn).value;
        ft();
        n.deps = o;
      }
    }
    memo(target, r, o) {
      let n = this.memos.get(target);
      if (n === undefined) {
        n = {
          cachedValue: null,
          deps: undefined
        };
        this.memos.set(target, n);
      }
      if (ri(n.deps, o)) {
        ut();
        n.cachedValue = or(r, undefined).value;
        ft();
        n.deps = o;
      }
      return n.cachedValue;
    }
    state(target, r) {
      let {
        value: o,
        setValue: n
      } = this.memo("state/" + target, () => {
        let i = {
          current: r
        };
        return {
          value: i,
          setValue: s => {
            i.current = s;
            this._hotHandle.forceStale();
          }
        };
      }, []);
      return [o.current, n];
    }
    sub(target) {
      this.subs[target] ||= new rr(this._hotHandle);
      return this.subs[target];
    }
    cleanupEffects() {
      for (let t of this.effects.values()) {
        or(t.cleanup, undefined);
      }
      this.effects.clear();
    }
    source(target, r) {
      this.effect("$$source/blah", () => target(() => {
        this._hotHandle.forceStale();
      }), [target]);
      return r();
    }
  };
  function ti(event) {
    for (let t of Object.values(event.subs)) {
      ti(t);
    }
    event.cleanupEffects();
  }
  function or(event, t) {
    try {
      return {
        value: event(),
        ok: true
      };
    } catch (r) {
      setTimeout(function () {
        throw r;
      });
      return {
        value: t,
        ok: false
      };
    }
  }
  var G = new lt();
  function ri(event, t) {
    if (event === undefined || t === undefined) {
      return true;
    }
    let r = event.length;
    if (r !== t.length) {
      return true;
    }
    for (let o = 0; o < r; o++) {
      if (event[o] !== t[o]) {
        return true;
      }
    }
    return false;
  }
  function oi(event, t, r) {
    let o = G.peek();
    if (!o) {
      throw new Error("prism.memo() is called outside of a prism() call.");
    }
    return o.memo(event, t, r);
  }
  var se = event => new ei(event);
  var nr = class {
    effect(target, r, o) {
      console.warn("prism.effect() does not run in cold prisms");
    }
    memo(target, r, o) {
      return r();
    }
    state(target, r) {
      return [r, () => {}];
    }
    ref(target, r) {
      return {
        current: r
      };
    }
    sub(target) {
      return new nr();
    }
    source(target, r) {
      return r();
    }
  };
  se.ref = function ru(event, t) {
    let r = G.peek();
    if (!r) {
      throw new Error("prism.ref() is called outside of a prism() call.");
    }
    return r.ref(event, t);
  };
  se.effect = function ou(event, t, r) {
    let o = G.peek();
    if (!o) {
      throw new Error("prism.effect() is called outside of a prism() call.");
    }
    return o.effect(event, t, r);
  };
  se.memo = oi;
  se.ensurePrism = function iu() {
    if (!G.peek()) {
      throw new Error("The parent function is called outside of a prism() call.");
    }
  };
  se.state = function nu(event, t) {
    let r = G.peek();
    if (!r) {
      throw new Error("prism.state() is called outside of a prism() call.");
    }
    return r.state(event, t);
  };
  se.scope = function au(event, t) {
    let r = G.peek();
    if (!r) {
      throw new Error("prism.scope() is called outside of a prism() call.");
    }
    let o = r.sub(event);
    G.push(o);
    let n = or(t, undefined).value;
    G.pop();
    return n;
  };
  se.sub = function su(event, t, r) {
    return oi(event, () => se(t), r).getValue();
  };
  se.inPrism = function pu() {
    return !!G.peek();
  };
  se.source = function lu(event, t) {
    let r = G.peek();
    if (!r) {
      throw new Error("prism.source() is called outside of a prism() call.");
    }
    return r.source(event, t);
  };
  var Ce;
  var o;
  var g = se;
  (o = Ce ||= {})[o.Dict = 0] = "Dict";
  o[o.Array = 1] = "Array";
  o[o.Other = 2] = "Other";
  var go = event => Array.isArray(event) ? 1 : Vt(event) ? 0 : 2;
  var ni = (event, t, r = go(event)) => r === 0 && typeof t == "string" || r === 1 && fu(t) ? event[t] : undefined;
  var fu = event => {
    let t = typeof event == "number" ? event : parseInt(event, 10);
    return !isNaN(t) && t >= 0 && t < Infinity && (t | 0) === t;
  };
  var ir = class {
    constructor(target, r) {
      this._parent = target;
      this._path = r;
      this.children = new Map();
      this.identityChangeListeners = new Set();
    }
    addIdentityChangeListener(target) {
      this.identityChangeListeners.add(target);
    }
    removeIdentityChangeListener(target) {
      this.identityChangeListeners.delete(target);
      this._checkForGC();
    }
    removeChild(target) {
      this.children.delete(target);
      this._checkForGC();
    }
    getChild(target) {
      return this.children.get(target);
    }
    getOrCreateChild(target) {
      let r = this.children.get(target);
      if (!r) {
        r = r = new ir(this, this._path.concat([target]));
        this.children.set(target, r);
      }
      return r;
    }
    _checkForGC() {
      if (!(this.identityChangeListeners.size > 0) && !(this.children.size > 0)) {
        if (this._parent) {
          this._parent.removeChild(er(this._path));
        }
      }
    }
  };
  var I = class {
    constructor(target) {
      this.$$isPointerToPrismProvider = true;
      this.pointer = ge({
        root: this,
        path: []
      });
      this.prism = this.pointerToPrism(this.pointer);
      this._onPointerValueChange = (target, r) => {
        let {
          path: o
        } = Z(target);
        let n = this._getOrCreateScopeForPath(o);
        n.identityChangeListeners.add(r);
        return () => {
          n.identityChangeListeners.delete(r);
        };
      };
      this._currentState = target;
      this._rootScope = new ir(undefined, []);
    }
    set(target) {
      let r = this._currentState;
      this._currentState = target;
      this._checkUpdates(this._rootScope, r, target);
    }
    get() {
      return this._currentState;
    }
    getByPointer(target) {
      let r = ae(target) ? target : target(this.pointer);
      let o = Z(r).path;
      return this._getIn(o);
    }
    _getIn(target) {
      if (target.length === 0) {
        return this.get();
      } else {
        return at(this.get(), target);
      }
    }
    reduce(target) {
      this.set(target(this.get()));
    }
    reduceByPointer(target, r) {
      let o = ae(target) ? target : target(this.pointer);
      let n = Z(o).path;
      let i = function ho(event, t, r) {
        if (t.length === 0) {
          return r(event);
        } else {
          return tr(event, t, r);
        }
      }(this.get(), n, r);
      this.set(i);
    }
    setByPointer(target, r) {
      this.reduceByPointer(target, () => r);
    }
    _checkUpdates(target, r, o) {
      if (r === o) {
        return;
      }
      for (let a of target.identityChangeListeners) {
        a(o);
      }
      if (target.children.size === 0) {
        return;
      }
      let n = go(r);
      let i = go(o);
      if (n !== 2 || n !== i) {
        for (let [a, s] of target.children) {
          let l = ni(r, a, n);
          let p = ni(o, a, i);
          this._checkUpdates(s, l, p);
        }
      }
    }
    _getOrCreateScopeForPath(target) {
      let r = this._rootScope;
      for (let o of target) {
        r = r.getOrCreateChild(o);
      }
      return r;
    }
    pointerToPrism(target) {
      let {
        path: r
      } = Z(target);
      let o = index => this._onPointerValueChange(target, index);
      let n = () => this._getIn(r);
      return g(() => g.source(o, n));
    }
  };
  var ii = new WeakMap();
  var ke = event => {
    let t = pt(event);
    let r = ii.get(t);
    if (!r) {
      let o = t.root;
      if (!function cu(event) {
        return typeof event == "object" && event !== null && event.$$isPointerToPrismProvider === true;
      }(o)) {
        throw new Error("Cannot run pointerToPrism() on a pointer whose root is not an PointerToPrismProvider");
      }
      r = o.pointerToPrism(event);
      ii.set(t, r);
    }
    return r;
  };
  var j = event => ae(event) ? ke(event).getValue() : we(event) ? event.getValue() : event;
  var ct = class {
    constructor(target) {
      this._conf = target;
      this._ticking = false;
      this._dormant = true;
      this._numberOfDormantTicks = 0;
      this.__ticks = 0;
      this._scheduledForThisOrNextTick = new Set();
      this._scheduledForNextTick = new Set();
      this._timeAtCurrentTick = 0;
    }
    get dormant() {
      return this._dormant;
    }
    onThisOrNextTick(target) {
      this._scheduledForThisOrNextTick.add(target);
      if (this._dormant) {
        this._goActive();
      }
    }
    onNextTick(target) {
      this._scheduledForNextTick.add(target);
      if (this._dormant) {
        this._goActive();
      }
    }
    offThisOrNextTick(target) {
      this._scheduledForThisOrNextTick.delete(target);
    }
    offNextTick(target) {
      this._scheduledForNextTick.delete(target);
    }
    get time() {
      if (this._ticking) {
        return this._timeAtCurrentTick;
      } else {
        return performance.now();
      }
    }
    _goActive() {
      var t;
      var r;
      if (this._dormant) {
        this._dormant = false;
        if ((r = (t = this._conf) == null ? undefined : t.onActive) != null) {
          r.call(t);
        }
      }
    }
    _goDormant() {
      var t;
      var r;
      if (!this._dormant) {
        this._dormant = true;
        this._numberOfDormantTicks = 0;
        if ((r = (t = this._conf) == null ? undefined : t.onDormant) != null) {
          r.call(t);
        }
      }
    }
    tick(t = performance.now()) {
      this.__ticks++;
      if (!this._dormant && this._scheduledForNextTick.size === 0 && this._scheduledForThisOrNextTick.size === 0 && (this._numberOfDormantTicks++, this._numberOfDormantTicks >= 180)) {
        this._goDormant();
      } else {
        this._ticking = true;
        this._timeAtCurrentTick = t;
        for (let r of this._scheduledForNextTick) {
          this._scheduledForThisOrNextTick.add(r);
        }
        this._scheduledForNextTick.clear();
        this._tick(0);
        this._ticking = false;
      }
    }
    _tick(target) {
      let r = this.time;
      if (target > 10) {
        console.warn("_tick() recursing for 10 times");
      }
      if (target > 100) {
        throw new Error("Maximum recursion limit for _tick()");
      }
      let o = this._scheduledForThisOrNextTick;
      this._scheduledForThisOrNextTick = new Set();
      for (let n of o) {
        n(r);
      }
      if (this._scheduledForThisOrNextTick.size > 0) {
        return this._tick(target + 1);
      }
    }
  };
  var Fe = class {
    constructor(target) {
      this.$$isPointerToPrismProvider = true;
      this._currentPointerBox = new I(target);
      this.pointer = ge({
        root: this,
        path: []
      });
    }
    setPointer(target) {
      this._currentPointerBox.set(target);
    }
    pointerToPrism(target) {
      let {
        path: r
      } = pt(target);
      return g(() => {
        let o = this._currentPointerBox.prism.getValue();
        let n = r.reduce((i, a) => i[a], o);
        return j(n);
      });
    }
  };
  var mu = new class {
    constructor() {
      d(this, "atom", new I({
        projects: {}
      }));
    }
    add(target, r) {
      this.atom.setByPointer(o => o.projects[target], r);
    }
    get(target) {
      return this.atom.get().projects[target];
    }
    has(target) {
      return !!this.get(target);
    }
    remove(target) {
      this.atom.setByPointer(r => r.projects[target], undefined);
    }
  }();
  var Ue = mu;
  var si = new WeakMap();
  function T(event) {
    return si.get(event);
  }
  function ue(event, t) {
    si.set(event, t);
  }
  var ar = [];
  function sr(event, t) {
    if (t.length === 0) {
      return event;
    } else {
      return at(event, t);
    }
  }
  var De = class {
    constructor() {
      d(this, "_values", {});
    }
    get(target, r) {
      if (this.has(target)) {
        return this._values[target];
      }
      {
        let o = r();
        this._values[target] = o;
        return o;
      }
    }
    has(target) {
      return this._values.hasOwnProperty(target);
    }
  };
  var hu = function () {
    try {
      var e = K(Object, "defineProperty");
      e({}, "", {});
      return e;
    } catch (t) {}
  }();
  var yo = hu;
  var dt = function gu(event, t, r) {
    if (t == "__proto__" && yo) {
      yo(event, t, {
        configurable: true,
        enumerable: true,
        value: r,
        writable: true
      });
    } else {
      event[t] = r;
    }
  };
  var bu = Object.prototype.hasOwnProperty;
  var mt = function Pu(event, t, r) {
    var o = event[t];
    if (!bu.call(event, t) || !rt(o, r) || r === undefined && !(t in event)) {
      dt(event, t, r);
    }
  };
  var _u = /^(?:0|[1-9]\d*)$/;
  var ht = function vu(event, t) {
    var r = typeof event;
    return !!(t = t == null ? 9007199254740991 : t) && (r == "number" || r != "symbol" && _u.test(event)) && event > -1 && event % 1 == 0 && event < t;
  };
  var pi = function Tu(event, t, r, o) {
    if (!M(event)) {
      return event;
    }
    for (var n = -1, i = (t = Oe(t, event)).length, a = i - 1, s = event; s != null && ++n < i;) {
      var l = re(t[n]);
      var p = r;
      if (l === "__proto__" || l === "constructor" || l === "prototype") {
        return event;
      }
      if (n != a) {
        var u = s[l];
        if ((p = o ? o(u, l, s) : undefined) === undefined) {
          p = M(u) ? u : ht(t[n + 1]) ? [] : {};
        }
      }
      mt(s, l, p);
      s = s[l];
    }
    return event;
  };
  var li = function xu(event, t, r) {
    if (event == null) {
      return event;
    } else {
      return pi(event, t, r);
    }
  };
  var bo = new WeakMap();
  function jo(event) {
    if (bo.has(event)) {
      return bo.get(event);
    }
    let t = event.type === "compound" ? function Iu(event) {
      let t = {};
      for (let [r, o] of Object.entries(event.props)) {
        t[r] = jo(o);
      }
      return t;
    }(event) : event.type === "enum" ? function Su(event) {
      let t = {
        $case: event.defaultCase
      };
      for (let [r, o] of Object.entries(event.cases)) {
        t[r] = jo(o);
      }
      return t;
    }(event) : event.default;
    bo.set(event, t);
    return t;
  }
  var ci = Gt(fi());
  function _o(event, t, r) {
    return g(() => {
      let o = j(t);
      return g.memo("driver", () => o ? o.type === "BasicKeyframedTrack" ? function Ou(event, t, r) {
        return g(() => {
          let o = g.ref("state", {
            started: false
          });
          let n = o.current;
          let i = r.getValue();
          if (!n.started || i < n.validFrom || n.validTo <= i) {
            o.current = n = function wu(event, t, r) {
              let o = t.getValue();
              if (r.keyframes.length === 0) {
                return {
                  started: true,
                  validFrom: -Infinity,
                  validTo: Infinity,
                  der: di
                };
              }
              let n = 0;
              while (true) {
                let i = r.keyframes[n];
                if (!i) {
                  return qe.error;
                }
                let a = n === r.keyframes.length - 1;
                if (o < i.position) {
                  if (n === 0) {
                    return qe.beforeFirstKeyframe(i);
                  } else {
                    return qe.error;
                  }
                }
                if (i.position === o) {
                  if (a) {
                    return qe.lastKeyframe(i);
                  } else {
                    return qe.between(i, r.keyframes[n + 1], t);
                  }
                }
                if (n === r.keyframes.length - 1) {
                  return qe.lastKeyframe(i);
                }
                {
                  let s = n + 1;
                  if (r.keyframes[s].position <= o) {
                    n = s;
                    continue;
                  }
                  return qe.between(i, r.keyframes[n + 1], t);
                }
              }
            }(0, r, t);
          }
          return n.der.getValue();
        });
      }(0, o, r) : (event.logger.error("Track type not yet supported."), g(() => {})) : g(() => {}), [o]).getValue();
    });
  }
  var di = g(() => {});
  var qe = {
    beforeFirstKeyframe: event => ({
      started: true,
      validFrom: -Infinity,
      validTo: event.position,
      der: g(() => ({
        left: event.value,
        progression: 0
      }))
    }),
    lastKeyframe: event => ({
      started: true,
      validFrom: event.position,
      validTo: Infinity,
      der: g(() => ({
        left: event.value,
        progression: 0
      }))
    }),
    between(event, t, r) {
      if (!event.connectedRight) {
        return {
          started: true,
          validFrom: event.position,
          validTo: t.position,
          der: g(() => ({
            left: event.value,
            progression: 0
          }))
        };
      }
      let o = index => (index - event.position) / (t.position - event.position);
      if (!event.type || event.type === "bezier") {
        let i = new ci.default(event.handles[2], event.handles[3], t.handles[0], t.handles[1]);
        let a = g(() => {
          let s = o(r.getValue());
          let l = i.solveSimple(s);
          return {
            left: event.value,
            right: t.value,
            progression: l
          };
        });
        return {
          started: true,
          validFrom: event.position,
          validTo: t.position,
          der: a
        };
      }
      let n = g(() => {
        let i = o(r.getValue());
        let a = Math.floor(i);
        return {
          left: event.value,
          right: t.value,
          progression: a
        };
      });
      return {
        started: true,
        validFrom: event.position,
        validTo: t.position,
        der: n
      };
    },
    error: {
      started: true,
      validFrom: -Infinity,
      validTo: Infinity,
      der: di
    }
  };
  function gt(event, t, r) {
    let n = r.get(event);
    if (n && n.override === t) {
      return n.merged;
    }
    let i = _({}, event);
    for (let a of Object.keys(t)) {
      let s = t[a];
      let l = event[a];
      i[a] = typeof s == "object" && typeof l == "object" ? gt(l, s, r) : s === undefined ? l : s;
    }
    r.set(event, {
      override: t,
      merged: i
    });
    return i;
  }
  function ze(event, t) {
    let r = event;
    for (let o of t) {
      r = r[o];
    }
    return r;
  }
  var Cu = /\s/;
  var hi = function ku(event) {
    for (var t = event.length; t-- && Cu.test(event.charAt(t)););
    return t;
  };
  var Du = /^\s+/;
  var gi = function Eu(event) {
    return event && event.slice(0, hi(event) + 1).replace(Du, "");
  };
  var Ru = /^[-+]0x[0-9a-f]+$/i;
  var Vu = /^0b[01]+$/i;
  var Nu = /^0o[0-7]+$/i;
  var Lu = parseInt;
  var ye = function Mu(event) {
    if (typeof event == "number") {
      return event;
    }
    if (Te(event)) {
      return NaN;
    }
    if (M(event)) {
      var t = typeof event.valueOf == "function" ? event.valueOf() : event;
      event = M(t) ? t + "" : t;
    }
    if (typeof event != "string") {
      if (event === 0) {
        return event;
      } else {
        return +event;
      }
    }
    event = gi(event);
    var r = Vu.test(event);
    if (r || Nu.test(event)) {
      return Lu(event.slice(2), r ? 2 : 8);
    } else if (Ru.test(event)) {
      return NaN;
    } else {
      return +event;
    }
  };
  var Pi = function Bu(event) {
    if (event) {
      if ((event = ye(event)) === Infinity || event === -Infinity) {
        return (event < 0 ? -1 : 1) * 1.7976931348623157e+308;
      } else if (event == event) {
        return event;
      } else {
        return 0;
      }
    } else if (event === 0) {
      return event;
    } else {
      return 0;
    }
  };
  var pr = function Fu(event) {
    var t = Pi(event);
    var r = t % 1;
    if (t == t) {
      if (r) {
        return t - r;
      } else {
        return t;
      }
    } else {
      return 0;
    }
  };
  var ji = function Uu(event) {
    return event;
  };
  var lr = K(N, "WeakMap");
  var _i = Object.create;
  var zu = function () {
    function e() {}
    return function (target) {
      if (!M(target)) {
        return {};
      }
      if (_i) {
        return _i(target);
      }
      e.prototype = target;
      var r = new e();
      e.prototype = undefined;
      return r;
    };
  }();
  var vi = zu;
  var Ti = function Wu(event, t) {
    var r = -1;
    var o = event.length;
    for (t ||= Array(o); ++r < o;) {
      t[r] = event[r];
    }
    return t;
  };
  var xi = function Ku(event, t) {
    for (var r = -1, o = event == null ? 0 : event.length; ++r < o && t(event[r], r, event) !== false;);
    return event;
  };
  var Ee = function Gu(event, t, r, o) {
    var n = !r;
    r ||= {};
    for (var index = -1, a = t.length; ++index < a;) {
      var s = t[index];
      var l = o ? o(r[s], event[s], s, r, event) : undefined;
      if (l === undefined) {
        l = event[s];
      }
      if (n) {
        dt(r, s, l);
      } else {
        mt(r, s, l);
      }
    }
    return r;
  };
  var yt = function Ju(event) {
    return typeof event == "number" && event > -1 && event % 1 == 0 && event <= 9007199254740991;
  };
  var ur = function Yu(event) {
    return event != null && yt(event.length) && !Jt(event);
  };
  var Xu = Object.prototype;
  var bt = function Zu(event) {
    var t = event && event.constructor;
    return event === (typeof t == "function" && t.prototype || Xu);
  };
  var Si = function Qu(event, t) {
    for (var r = -1, o = Array(event); ++r < event;) {
      o[r] = t(r);
    }
    return o;
  };
  var vo = function tf(event) {
    return B(event) && X(event) == "[object Arguments]";
  };
  var Ii = Object.prototype;
  var rf = Ii.hasOwnProperty;
  var of = Ii.propertyIsEnumerable;
  var nf = vo(function () {
    return arguments;
  }()) ? vo : function (event) {
    return B(event) && rf.call(event, "callee") && !of.call(event, "callee");
  };
  var fr = nf;
  var Ai = function af() {
    return false;
  };
  var Oi = typeof exports == "object" && exports && !exports.nodeType && exports;
  var wi = Oi && typeof module == "object" && module && !module.nodeType && module;
  var Ci = wi && wi.exports === Oi ? N.Buffer : undefined;
  var We = (Ci ? Ci.isBuffer : undefined) || Ai;
  var E = {};
  E["[object Float32Array]"] = E["[object Float64Array]"] = E["[object Int8Array]"] = E["[object Int16Array]"] = E["[object Int32Array]"] = E["[object Uint8Array]"] = E["[object Uint8ClampedArray]"] = E["[object Uint16Array]"] = E["[object Uint32Array]"] = true;
  E["[object Arguments]"] = E["[object Array]"] = E["[object ArrayBuffer]"] = E["[object Boolean]"] = E["[object DataView]"] = E["[object Date]"] = E["[object Error]"] = E["[object Function]"] = E["[object Map]"] = E["[object Number]"] = E["[object Object]"] = E["[object RegExp]"] = E["[object Set]"] = E["[object String]"] = E["[object WeakMap]"] = false;
  var ki = function Rf(event) {
    return B(event) && yt(event.length) && !!E[X(event)];
  };
  var Pt = function Vf(event) {
    return function (target) {
      return event(target);
    };
  };
  var Di = typeof exports == "object" && exports && !exports.nodeType && exports;
  var Nt = Di && typeof module == "object" && module && !module.nodeType && module;
  var To = Nt && Nt.exports === Di && Ht.process;
  var be = function () {
    try {
      return Nt && Nt.require && Nt.require("util").types || To && To.binding && To.binding("util");
    } catch (t) {}
  }();
  var Ei = be && be.isTypedArray;
  var cr = Ei ? Pt(Ei) : ki;
  var Bf = Object.prototype.hasOwnProperty;
  var dr = function Ff(event, t) {
    var r = $(event);
    var o = !r && fr(event);
    var n = !r && !o && We(event);
    var i = !r && !o && !n && cr(event);
    var a = r || o || n || i;
    var s = a ? Si(event.length, String) : [];
    var l = s.length;
    for (var p in event) {
      if ((t || Bf.call(event, p)) && (!a || p != "length" && (!n || p != "offset" && p != "parent") && (!i || p != "buffer" && p != "byteLength" && p != "byteOffset") && !ht(p, l))) {
        s.push(p);
      }
    }
    return s;
  };
  var Ri = Qt(Object.keys, Object);
  var zf = Object.prototype.hasOwnProperty;
  var Vi = function Wf(event) {
    if (!bt(event)) {
      return Ri(event);
    }
    var t = [];
    for (var r in Object(event)) {
      if (zf.call(event, r) && r != "constructor") {
        t.push(r);
      }
    }
    return t;
  };
  var fe = function Kf(event) {
    if (ur(event)) {
      return dr(event);
    } else {
      return Vi(event);
    }
  };
  var Ni = function Gf(event) {
    var t = [];
    if (event != null) {
      for (var r in Object(event)) {
        t.push(r);
      }
    }
    return t;
  };
  var Jf = Object.prototype.hasOwnProperty;
  var Li = function Yf(event) {
    if (!M(event)) {
      return Ni(event);
    }
    var t = bt(event);
    var r = [];
    for (var o in event) {
      if (o != "constructor" || !t && !!Jf.call(event, o)) {
        r.push(o);
      }
    }
    return r;
  };
  var jt = function Xf(event) {
    if (ur(event)) {
      return dr(event, true);
    } else {
      return Li(event);
    }
  };
  var mr = function Zf(event, t) {
    for (var r = -1, o = t.length, n = event.length; ++r < o;) {
      event[n + r] = t[r];
    }
    return event;
  };
  var hr = function Qf(event, t, r) {
    var o = -1;
    var n = event.length;
    if (t < 0) {
      t = -t > n ? 0 : n + t;
    }
    if ((r = r > n ? n : r) < 0) {
      r += n;
    }
    n = t > r ? 0 : r - t >>> 0;
    t >>>= 0;
    var i = Array(n);
    for (; ++o < n;) {
      i[o] = event[o + t];
    }
    return i;
  };
  var Mi = function ec(event, t, r) {
    var o = event.length;
    r = r === undefined ? o : r;
    if (!t && r >= o) {
      return event;
    } else {
      return hr(event, t, r);
    }
  };
  var pc = RegExp("[\\u200d\\ud800-\\udfff\\u0300-\\u036f\\ufe20-\\ufe2f\\u20d0-\\u20ff\\ufe0e\\ufe0f]");
  var _t = function lc(event) {
    return pc.test(event);
  };
  var $i = function uc(event) {
    return event.split("");
  };
  var Bi = "\\ud800-\\udfff";
  var gc = "[" + Bi + "]";
  var xo = "[\\u0300-\\u036f\\ufe20-\\ufe2f\\u20d0-\\u20ff]";
  var So = "\\ud83c[\\udffb-\\udfff]";
  var Fi = "[^" + Bi + "]";
  var Ui = "(?:\\ud83c[\\udde6-\\uddff]){2}";
  var qi = "[\\ud800-\\udbff][\\udc00-\\udfff]";
  var zi = "(?:" + xo + "|" + So + ")?";
  var Wi = "[\\ufe0e\\ufe0f]?";
  var jc = Wi + zi + ("(?:\\u200d(?:" + [Fi, Ui, qi].join("|") + ")" + Wi + zi + ")*");
  var _c = "(?:" + [Fi + xo + "?", xo, Ui, qi, gc].join("|") + ")";
  var vc = RegExp(So + "(?=" + So + ")|" + _c + jc, "g");
  var Ki = function Tc(event) {
    return event.match(vc) || [];
  };
  var Gi = function xc(event) {
    if (_t(event)) {
      return Ki(event);
    } else {
      return $i(event);
    }
  };
  var Hi = function Sc(event, t, r) {
    if (event == event) {
      if (r !== undefined) {
        event = event <= r ? event : r;
      }
      if (t !== undefined) {
        event = event >= t ? event : t;
      }
    }
    return event;
  };
  var Lt = function Ic(event, t, r) {
    if (r === undefined) {
      r = t;
      t = undefined;
    }
    if (r !== undefined) {
      r = (r = ye(r)) == r ? r : 0;
    }
    if (t !== undefined) {
      t = (t = ye(t)) == t ? t : 0;
    }
    return Hi(ye(event), t, r);
  };
  var Ji = function Ac() {
    this.__data__ = new Se();
    this.size = 0;
  };
  var Yi = function Oc(event) {
    var t = this.__data__;
    var r = t.delete(event);
    this.size = t.size;
    return r;
  };
  var Xi = function wc(event) {
    return this.__data__.get(event);
  };
  var Zi = function Cc(event) {
    return this.__data__.has(event);
  };
  var Qi = function Dc(event, t) {
    var r = this.__data__;
    if (r instanceof Se) {
      var o = r.__data__;
      if (!Ie || o.length < 199) {
        o.push([event, t]);
        this.size = ++r.size;
        return this;
      }
      r = this.__data__ = new Be(o);
    }
    r.set(event, t);
    this.size = r.size;
    return this;
  };
  function vt(event) {
    var t = this.__data__ = new Se(event);
    this.size = t.size;
  }
  vt.prototype.clear = Ji;
  vt.prototype.delete = Yi;
  vt.prototype.get = Xi;
  vt.prototype.has = Zi;
  vt.prototype.set = Qi;
  var Re = vt;
  var ea = function Ec(event, t) {
    return event && Ee(t, fe(t), event);
  };
  var ta = function Rc(event, t) {
    return event && Ee(t, jt(t), event);
  };
  var ra = typeof exports == "object" && exports && !exports.nodeType && exports;
  var oa = ra && typeof module == "object" && module && !module.nodeType && module;
  var na = oa && oa.exports === ra ? N.Buffer : undefined;
  var ia = na ? na.allocUnsafe : undefined;
  var aa = function Nc(event, t) {
    if (t) {
      return event.slice();
    }
    var r = event.length;
    var o = ia ? ia(r) : new event.constructor(r);
    event.copy(o);
    return o;
  };
  var sa = function Lc(event, t) {
    for (var r = -1, o = event == null ? 0 : event.length, n = 0, i = []; ++r < o;) {
      var a = event[r];
      if (t(a, r, event)) {
        i[n++] = a;
      }
    }
    return i;
  };
  var gr = function Mc() {
    return [];
  };
  var Bc = Object.prototype.propertyIsEnumerable;
  var pa = Object.getOwnPropertySymbols;
  var Fc = pa ? function (event) {
    if (event == null) {
      return [];
    } else {
      event = Object(event);
      return sa(pa(event), function (target) {
        return Bc.call(event, target);
      });
    }
  } : gr;
  var Tt = Fc;
  var la = function Uc(event, t) {
    return Ee(event, Tt(event), t);
  };
  var zc = Object.getOwnPropertySymbols ? function (event) {
    var t = [];
    for (; event;) {
      mr(t, Tt(event));
      event = st(event);
    }
    return t;
  } : gr;
  var yr = zc;
  var ua = function Wc(event, t) {
    return Ee(event, yr(event), t);
  };
  var br = function Kc(event, t, r) {
    var o = t(event);
    if ($(event)) {
      return o;
    } else {
      return mr(o, r(event));
    }
  };
  var Mt = function Gc(event) {
    return br(event, fe, Tt);
  };
  var fa = function Hc(event) {
    return br(event, jt, yr);
  };
  var Pr = K(N, "DataView");
  var jr = K(N, "Promise");
  var _r = K(N, "Set");
  var ca = "[object Map]";
  var da = "[object Promise]";
  var ma = "[object Set]";
  var ha = "[object WeakMap]";
  var ga = "[object DataView]";
  var Qc = me(Pr);
  var ed = me(Ie);
  var td = me(jr);
  var rd = me(_r);
  var od = me(lr);
  var Ke = X;
  if (Pr && Ke(new Pr(new ArrayBuffer(1))) != ga || Ie && Ke(new Ie()) != ca || jr && Ke(jr.resolve()) != da || _r && Ke(new _r()) != ma || lr && Ke(new lr()) != ha) {
    Ke = function (event) {
      var t = X(event);
      var r = t == "[object Object]" ? event.constructor : undefined;
      var o = r ? me(r) : "";
      if (o) {
        switch (o) {
          case Qc:
            return ga;
          case ed:
            return ca;
          case td:
            return da;
          case rd:
            return ma;
          case od:
            return ha;
        }
      }
      return t;
    };
  }
  var Pe = Ke;
  var id = Object.prototype.hasOwnProperty;
  var ya = function ad(event) {
    var t = event.length;
    var r = new event.constructor(t);
    if (t && typeof event[0] == "string" && id.call(event, "index")) {
      r.index = event.index;
      r.input = event.input;
    }
    return r;
  };
  var xt = N.Uint8Array;
  var St = function pd(event) {
    var t = new event.constructor(event.byteLength);
    new xt(t).set(new xt(event));
    return t;
  };
  var ba = function ld(event, t) {
    var r = t ? St(event.buffer) : event.buffer;
    return new event.constructor(r, event.byteOffset, event.byteLength);
  };
  var ud = /\w*$/;
  var Pa = function fd(event) {
    var t = new event.constructor(event.source, ud.exec(event));
    t.lastIndex = event.lastIndex;
    return t;
  };
  var ja = W ? W.prototype : undefined;
  var _a = ja ? ja.valueOf : undefined;
  var va = function cd(event) {
    if (_a) {
      return Object(_a.call(event));
    } else {
      return {};
    }
  };
  var Ta = function dd(event, t) {
    var r = t ? St(event.buffer) : event.buffer;
    return new event.constructor(r, event.byteOffset, event.length);
  };
  var xa = function Ed(event, t, r) {
    var o = event.constructor;
    switch (t) {
      case "[object ArrayBuffer]":
        return St(event);
      case "[object Boolean]":
      case "[object Date]":
        return new o(+event);
      case "[object DataView]":
        return ba(event, r);
      case "[object Float32Array]":
      case "[object Float64Array]":
      case "[object Int8Array]":
      case "[object Int16Array]":
      case "[object Int32Array]":
      case "[object Uint8Array]":
      case "[object Uint8ClampedArray]":
      case "[object Uint16Array]":
      case "[object Uint32Array]":
        return Ta(event, r);
      case "[object Map]":
      case "[object Set]":
        return new o();
      case "[object Number]":
      case "[object String]":
        return new o(event);
      case "[object RegExp]":
        return Pa(event);
      case "[object Symbol]":
        return va(event);
    }
  };
  var Sa = function Rd(event) {
    if (typeof event.constructor != "function" || bt(event)) {
      return {};
    } else {
      return vi(st(event));
    }
  };
  var Ia = function Nd(event) {
    return B(event) && Pe(event) == "[object Map]";
  };
  var Aa = be && be.isMap;
  var Oa = Aa ? Pt(Aa) : Ia;
  var wa = function $d(event) {
    return B(event) && Pe(event) == "[object Set]";
  };
  var Ca = be && be.isSet;
  var ka = Ca ? Pt(Ca) : wa;
  var Da = "[object Arguments]";
  var Ea = "[object Function]";
  var Ra = "[object Object]";
  var C = {};
  C[Da] = C["[object Array]"] = C["[object ArrayBuffer]"] = C["[object DataView]"] = C["[object Boolean]"] = C["[object Date]"] = C["[object Float32Array]"] = C["[object Float64Array]"] = C["[object Int8Array]"] = C["[object Int16Array]"] = C["[object Int32Array]"] = C["[object Map]"] = C["[object Number]"] = C[Ra] = C["[object RegExp]"] = C["[object Set]"] = C["[object String]"] = C["[object Symbol]"] = C["[object Uint8Array]"] = C["[object Uint8ClampedArray]"] = C["[object Uint16Array]"] = C["[object Uint32Array]"] = true;
  C["[object Error]"] = C[Ea] = C["[object WeakMap]"] = false;
  var Va = function vr(event, t, r, o, n, i) {
    var a;
    var s = t & 1;
    var l = t & 2;
    var p = t & 4;
    if (r) {
      a = n ? r(event, o, n, i) : r(event);
    }
    if (a !== undefined) {
      return a;
    }
    if (!M(event)) {
      return event;
    }
    var u = $(event);
    if (u) {
      a = ya(event);
      if (!s) {
        return Ti(event, a);
      }
    } else {
      var c = Pe(event);
      var m = c == Ea || c == "[object GeneratorFunction]";
      if (We(event)) {
        return aa(event, s);
      }
      if (c == Ra || c == Da || m && !n) {
        a = l || m ? {} : Sa(event);
        if (!s) {
          if (l) {
            return ua(event, ta(a, event));
          } else {
            return la(event, ea(a, event));
          }
        }
      } else {
        if (!C[c]) {
          if (n) {
            return event;
          } else {
            return {};
          }
        }
        a = xa(event, c, s);
      }
    }
    i ||= new Re();
    var f = i.get(event);
    if (f) {
      return f;
    }
    i.set(event, a);
    if (ka(event)) {
      event.forEach(function (b) {
        a.add(vr(b, t, r, b, event, i));
      });
    } else if (Oa(event)) {
      event.forEach(function (b, P) {
        a.set(P, vr(b, t, r, P, event, i));
      });
    }
    var v = u ? undefined : (p ? l ? fa : Mt : l ? jt : fe)(event);
    xi(v || event, function (b, P) {
      if (v) {
        b = event[P = b];
      }
      mt(a, P, vr(b, t, r, P, event, i));
    });
    return a;
  };
  var Io = function hm(event) {
    return Va(event, 5);
  };
  var Na = function ym(event) {
    this.__data__.set(event, "__lodash_hash_undefined__");
    return this;
  };
  var La = function bm(event) {
    return this.__data__.has(event);
  };
  function Tr(event) {
    var t = -1;
    var r = event == null ? 0 : event.length;
    for (this.__data__ = new Be(); ++t < r;) {
      this.add(event[t]);
    }
  }
  Tr.prototype.add = Tr.prototype.push = Na;
  Tr.prototype.has = La;
  var Ma = Tr;
  var $a = function Pm(event, t) {
    for (var r = -1, o = event == null ? 0 : event.length; ++r < o;) {
      if (t(event[r], r, event)) {
        return true;
      }
    }
    return false;
  };
  var Ba = function jm(event, t) {
    return event.has(t);
  };
  var xr = function Tm(event, t, r, o, n, i) {
    var a = r & 1;
    var s = event.length;
    var l = t.length;
    if (s != l && (!a || !(l > s))) {
      return false;
    }
    var p = i.get(event);
    var u = i.get(t);
    if (p && u) {
      return p == t && u == event;
    }
    var c = -1;
    var m = true;
    var f = r & 2 ? new Ma() : undefined;
    i.set(event, t);
    i.set(t, event);
    while (++c < s) {
      var y = event[c];
      var v = t[c];
      if (o) {
        var b = a ? o(v, y, c, t, event, i) : o(y, v, c, event, t, i);
      }
      if (b !== undefined) {
        if (b) {
          continue;
        }
        m = false;
        break;
      }
      if (f) {
        if (!$a(t, function (P, x) {
          if (!Ba(f, x) && (y === P || n(y, P, r, o, i))) {
            return f.push(x);
          }
        })) {
          m = false;
          break;
        }
      } else if (y !== v && !n(y, v, r, o, i)) {
        m = false;
        break;
      }
    }
    i.delete(event);
    i.delete(t);
    return m;
  };
  var Fa = function xm(event) {
    var t = -1;
    var r = Array(event.size);
    event.forEach(function (o, n) {
      r[++t] = [n, o];
    });
    return r;
  };
  var Ua = function Sm(event) {
    var t = -1;
    var r = Array(event.size);
    event.forEach(function (o) {
      r[++t] = o;
    });
    return r;
  };
  var qa = W ? W.prototype : undefined;
  var Ao = qa ? qa.valueOf : undefined;
  var za = function $m(error, t, r, o, n, i, a) {
    switch (r) {
      case "[object DataView]":
        if (error.byteLength != t.byteLength || error.byteOffset != t.byteOffset) {
          return false;
        }
        error = error.buffer;
        t = t.buffer;
      case "[object ArrayBuffer]":
        return error.byteLength == t.byteLength && !!i(new xt(error), new xt(t));
      case "[object Boolean]":
      case "[object Date]":
      case "[object Number]":
        return rt(+error, +t);
      case "[object Error]":
        return error.name == t.name && error.message == t.message;
      case "[object RegExp]":
      case "[object String]":
        return error == t + "";
      case "[object Map]":
        var s = Fa;
      case "[object Set]":
        var l = o & 1;
        s ||= Ua;
        if (error.size != t.size && !l) {
          return false;
        }
        var p = a.get(error);
        if (p) {
          return p == t;
        }
        o |= 2;
        a.set(error, t);
        var u = xr(s(error), s(t), o, n, i, a);
        a.delete(error);
        return u;
      case "[object Symbol]":
        if (Ao) {
          return Ao.call(error) == Ao.call(t);
        }
    }
    return false;
  };
  var Um = Object.prototype.hasOwnProperty;
  var Wa = function qm(event, t, r, o, n, i) {
    var a = r & 1;
    var s = Mt(event);
    var l = s.length;
    if (l != Mt(t).length && !a) {
      return false;
    }
    for (var c = l; c--;) {
      var m = s[c];
      if (!(a ? m in t : Um.call(t, m))) {
        return false;
      }
    }
    var f = i.get(event);
    var y = i.get(t);
    if (f && y) {
      return f == t && y == event;
    }
    var v = true;
    i.set(event, t);
    i.set(t, event);
    var b = a;
    for (; ++c < l;) {
      var P = event[m = s[c]];
      var x = t[m];
      if (o) {
        var O = a ? o(x, P, m, t, event, i) : o(P, x, m, event, t, i);
      }
      if (!(O === undefined ? P === x || n(P, x, r, o, i) : O)) {
        v = false;
        break;
      }
      b ||= m == "constructor";
    }
    if (v && !b) {
      var U = event.constructor;
      var q = t.constructor;
      if (U != q && "constructor" in event && "constructor" in t && (typeof U != "function" || !(U instanceof U) || typeof q != "function" || !(q instanceof q))) {
        v = false;
      }
    }
    i.delete(event);
    i.delete(t);
    return v;
  };
  var Ka = "[object Arguments]";
  var Ga = "[object Array]";
  var Sr = "[object Object]";
  var Ha = Object.prototype.hasOwnProperty;
  var Ja = function Km(event, t, r, o, n, i) {
    var a = $(event);
    var s = $(t);
    var l = a ? Ga : Pe(event);
    var p = s ? Ga : Pe(t);
    var u = (l = l == Ka ? Sr : l) == Sr;
    var c = (p = p == Ka ? Sr : p) == Sr;
    var m = l == p;
    if (m && We(event)) {
      if (!We(t)) {
        return false;
      }
      a = true;
      u = false;
    }
    if (m && !u) {
      i ||= new Re();
      if (a || cr(event)) {
        return xr(event, t, r, o, n, i);
      } else {
        return za(event, t, l, r, o, n, i);
      }
    }
    if (!(r & 1)) {
      var f = u && Ha.call(event, "__wrapped__");
      var y = c && Ha.call(t, "__wrapped__");
      if (f || y) {
        var v = f ? event.value() : event;
        var b = y ? t.value() : t;
        i ||= new Re();
        return n(v, b, r, o, i);
      }
    }
    return !!m && (i ||= new Re(), Wa(event, t, r, o, n, i));
  };
  var Ir = function Ya(event, t, r, o, n) {
    return event === t || (event == null || t == null || !B(event) && !B(t) ? event != event && t != t : Ja(event, t, r, o, Ya, n));
  };
  var Xa = function Jm(event, t, r, o) {
    var n = r.length;
    var i = n;
    var a = !o;
    if (event == null) {
      return !i;
    }
    for (event = Object(event); n--;) {
      var s = r[n];
      if (a && s[2] ? s[1] !== event[s[0]] : !(s[0] in event)) {
        return false;
      }
    }
    while (++n < i) {
      var l = (s = r[n])[0];
      var p = event[l];
      var u = s[1];
      if (a && s[2]) {
        if (p === undefined && !(l in event)) {
          return false;
        }
      } else {
        var c = new Re();
        if (o) {
          var m = o(p, u, l, event, t, c);
        }
        if (!(m === undefined ? Ir(u, p, 3, o, c) : m)) {
          return false;
        }
      }
    }
    return true;
  };
  var Ar = function Ym(event) {
    return event == event && !M(event);
  };
  var Za = function Xm(event) {
    var t = fe(event);
    for (var r = t.length; r--;) {
      var o = t[r];
      var n = event[o];
      t[r] = [o, n, Ar(n)];
    }
    return t;
  };
  var Or = function Zm(event, t) {
    return function (r) {
      return r != null && r[event] === t && (t !== undefined || event in Object(r));
    };
  };
  var Qa = function Qm(event) {
    var t = Za(event);
    if (t.length == 1 && t[0][2]) {
      return Or(t[0][0], t[0][1]);
    } else {
      return function (r) {
        return r === event || Xa(r, event, t);
      };
    }
  };
  var es = function eh(event, t) {
    return event != null && t in Object(event);
  };
  var ts = function th(event, t, r) {
    for (var o = -1, n = (t = Oe(t, event)).length, i = false; ++o < n;) {
      var a = re(t[o]);
      if (!(i = event != null && r(event, a))) {
        break;
      }
      event = event[a];
    }
    if (i || ++o != n) {
      return i;
    } else {
      return !!(n = event == null ? 0 : event.length) && yt(n) && ht(a, n) && ($(event) || fr(event));
    }
  };
  var rs = function rh(event, t) {
    return event != null && ts(event, t, es);
  };
  var os = function ih(event, t) {
    if (et(event) && Ar(t)) {
      return Or(re(event), t);
    } else {
      return function (r) {
        var o = at(r, event);
        if (o === undefined && o === t) {
          return rs(r, event);
        } else {
          return Ir(t, o, 3);
        }
      };
    }
  };
  var wr = function ah(event) {
    return function (target) {
      if (target == null) {
        return undefined;
      } else {
        return target[event];
      }
    };
  };
  var ns = function sh(event) {
    return function (target) {
      return it(target, event);
    };
  };
  var is = function ph(event) {
    if (et(event)) {
      return wr(re(event));
    } else {
      return ns(event);
    }
  };
  var as = function lh(event) {
    if (typeof event == "function") {
      return event;
    } else if (event == null) {
      return ji;
    } else if (typeof event == "object") {
      if ($(event)) {
        return os(event[0], event[1]);
      } else {
        return Qa(event);
      }
    } else {
      return is(event);
    }
  };
  var ss = function uh(event) {
    return function (target, r, o) {
      var n = -1;
      var i = Object(target);
      var a = o(target);
      for (var s = a.length; s--;) {
        var l = a[event ? s : ++n];
        if (r(i[l], l, i) === false) {
          break;
        }
      }
      return target;
    };
  };
  var ps = ss();
  var ls = function ch(event, t) {
    return event && ps(event, t, fe);
  };
  function Cr() {
    return N.Date.now();
  }
  var hh = Math.max;
  var gh = Math.min;
  var Oo = function yh(event, t, r) {
    var o;
    var n;
    var i;
    var a;
    var s;
    var l;
    var p = 0;
    var u = false;
    var c = false;
    var m = true;
    if (typeof event != "function") {
      throw new TypeError("Expected a function");
    }
    function f(A) {
      var z = o;
      var J = n;
      o = n = undefined;
      p = A;
      return a = event.apply(J, z);
    }
    function b(A) {
      var z = A - l;
      return l === undefined || z >= t || z < 0 || c && A - p >= i;
    }
    function P() {
      var A = Cr();
      if (b(A)) {
        return x(A);
      }
      s = setTimeout(P, function v(A) {
        var le = t - (A - l);
        if (c) {
          return gh(le, i - (A - p));
        } else {
          return le;
        }
      }(A));
    }
    function x(A) {
      s = undefined;
      if (m && o) {
        return f(A);
      } else {
        o = n = undefined;
        return a;
      }
    }
    function q() {
      var A = Cr();
      var z = b(A);
      o = arguments;
      n = this;
      l = A;
      if (z) {
        if (s === undefined) {
          return function y(A) {
            p = A;
            s = setTimeout(P, t);
            if (u) {
              return f(A);
            } else {
              return a;
            }
          }(l);
        }
        if (c) {
          clearTimeout(s);
          s = setTimeout(P, t);
          return f(l);
        }
      }
      if (s === undefined) {
        s = setTimeout(P, t);
      }
      return a;
    }
    t = ye(t) || 0;
    if (M(r)) {
      u = !!r.leading;
      i = (c = "maxWait" in r) ? hh(ye(r.maxWait) || 0, t) : i;
      m = "trailing" in r ? !!r.trailing : m;
    }
    q.cancel = function O() {
      if (s !== undefined) {
        clearTimeout(s);
      }
      p = 0;
      o = l = n = s = undefined;
    };
    q.flush = function U() {
      if (s === undefined) {
        return a;
      } else {
        return x(Cr());
      }
    };
    return q;
  };
  var us = function bh(event, t) {
    if (t.length < 2) {
      return event;
    } else {
      return it(event, hr(t, 0, -1));
    }
  };
  var wo = function Ph(event) {
    return typeof event == "number" && event == pr(event);
  };
  var Co = function jh(event, t) {
    var r = {};
    t = as(t, 3);
    ls(event, function (o, n, i) {
      dt(r, n, t(o, n, i));
    });
    return r;
  };
  var fs = function _h(event, t) {
    t = Oe(t, event);
    return (event = us(event, t)) == null || delete event[re(er(t))];
  };
  var Th = Math.floor;
  var ko = function xh(event, t) {
    var r = "";
    if (!event || t < 1 || t > 9007199254740991) {
      return r;
    }
    do {
      if (t % 2) {
        r += event;
      }
      if (t = Th(t / 2)) {
        event += event;
      }
    } while (t);
    return r;
  };
  var cs = wr("length");
  var ds = "\\ud800-\\udfff";
  var kh = "[" + ds + "]";
  var Do = "[\\u0300-\\u036f\\ufe20-\\ufe2f\\u20d0-\\u20ff]";
  var Eo = "\\ud83c[\\udffb-\\udfff]";
  var ms = "[^" + ds + "]";
  var hs = "(?:\\ud83c[\\udde6-\\uddff]){2}";
  var gs = "[\\ud800-\\udbff][\\udc00-\\udfff]";
  var ys = "(?:" + Do + "|" + Eo + ")?";
  var bs = "[\\ufe0e\\ufe0f]?";
  var Vh = bs + ys + ("(?:\\u200d(?:" + [ms, hs, gs].join("|") + ")" + bs + ys + ")*");
  var Nh = "(?:" + [ms + Do + "?", Do, hs, gs, kh].join("|") + ")";
  var Ps = RegExp(Eo + "(?=" + Eo + ")|" + Nh + Vh, "g");
  var js = function Lh(event) {
    var t = Ps.lastIndex = 0;
    for (; Ps.test(event);) {
      ++t;
    }
    return t;
  };
  var kr = function Mh(event) {
    if (_t(event)) {
      return js(event);
    } else {
      return cs(event);
    }
  };
  var $h = Math.ceil;
  var _s = function Bh(event, t) {
    var r = (t = t === undefined ? " " : Xt(t)).length;
    if (r < 2) {
      if (r) {
        return ko(t, event);
      } else {
        return t;
      }
    }
    var o = ko(t, $h(event / kr(t)));
    if (_t(t)) {
      return Mi(Gi(o), 0, event).join("");
    } else {
      return o.slice(0, event);
    }
  };
  var Ge = function Fh(event, t, r) {
    event = Zt(event);
    var o = (t = pr(t)) ? kr(event) : 0;
    if (t && o < t) {
      return _s(t - o, r) + event;
    } else {
      return event;
    }
  };
  var Dr = function Uh(event, t) {
    return event == null || fs(event, t);
  };
  var Er = class {
    constructor(target) {
      d(this, "_cache", new De());
      d(this, "_keepHotUntapDebounce");
      ue(this, target);
    }
    get type() {
      return "Theatre_SheetObject_PublicAPI";
    }
    get props() {
      return T(this).propsP;
    }
    get sheet() {
      return T(this).sheet.publicApi;
    }
    get project() {
      return T(this).sheet.project.publicApi;
    }
    get address() {
      return _({}, T(this).address);
    }
    _valuesPrism() {
      return this._cache.get("_valuesPrism", () => {
        let t = T(this);
        return g(() => j(t.getValues().getValue()));
      });
    }
    onValuesChange(target, r) {
      return Rr(this._valuesPrism(), target, r);
    }
    get value() {
      let t = this._valuesPrism();
      if (!t.isHot) {
        if (this._keepHotUntapDebounce != null) {
          this._keepHotUntapDebounce.flush();
        }
        let r = t.keepHot();
        this._keepHotUntapDebounce = Oo(() => {
          r();
          this._keepHotUntapDebounce = undefined;
        }, 5000);
      }
      if (this._keepHotUntapDebounce) {
        this._keepHotUntapDebounce();
      }
      return t.getValue();
    }
    set initialValue(target) {
      T(this).setInitialValue(target);
    }
  };
  function It(event) {
    return event.type === "compound" || event.type === "enum";
  }
  function $t(event, t) {
    if (!event) {
      return;
    }
    let [r, ...o] = t;
    if (r === undefined) {
      return event;
    } else if (It(event)) {
      return $t(event.type === "enum" ? event.cases[r] : event.props[r], o);
    } else {
      return undefined;
    }
  }
  function Ts(event) {
    return !It(event);
  }
  var F;
  var R;
  var S;
  var n;
  var h;
  var f;
  var qh = function Ro(event) {
    let t = new WeakMap();
    return r => {
      if (!t.has(r)) {
        t.set(r, event(r));
      }
      return t.get(r);
    };
  }(event => {
    if (event.type === "enum") {
      throw new Error("Not implemented yet for enums");
    }
    for (let t in event.props) {
      let r = event.props[t];
      if (!It(r)) {
        return true;
      }
      if (qh(r)) {
        return true;
      }
    }
    return false;
  });
  var Vr = class {
    constructor(target, r, o) {
      this.sheet = target;
      this.template = r;
      this.nativeObject = o;
      d(this, "$$isPointerToPrismProvider", true);
      d(this, "address");
      d(this, "publicApi");
      d(this, "_initialValue", new I({}));
      d(this, "_cache", new De());
      d(this, "_logger");
      d(this, "_internalUtilCtx");
      this._logger = target._logger.named("SheetObject", r.address.objectKey);
      this._logger._trace("creating object");
      this._internalUtilCtx = {
        logger: this._logger.utilFor.internal()
      };
      this.address = V(_({}, r.address), {
        sheetInstanceId: target.address.sheetInstanceId
      });
      this.publicApi = new Er(this);
    }
    get type() {
      return "Theatre_SheetObject";
    }
    getValues() {
      return this._cache.get("getValues()", () => g(() => {
        let p;
        let n = gt(j(this.template.getDefaultValues()), j(this._initialValue.pointer), g.memo("withInitialCache", () => new WeakMap(), []));
        let l = gt(n, j(this.template.getStaticValues()), g.memo("withStatics", () => new WeakMap(), []));
        {
          let c = g.memo("seq", () => this.getSequencedValues(), []);
          let m = g.memo("withSeqsCache", () => new WeakMap(), []);
          p = j(j(c));
          l = gt(l, p, m);
        }
        return ((event, t) => {
          let r = g.memo(event, () => new I(t), []);
          r.set(t);
          return r;
        })("finalAtom", l).pointer;
      }));
    }
    getValueByPointer(target) {
      let r = j(this.getValues());
      let {
        path: o
      } = Z(target);
      return j(ze(r, o));
    }
    pointerToPrism(target) {
      let {
        path: r
      } = Z(target);
      return g(() => {
        let o = j(this.getValues());
        return j(ze(o, r));
      });
    }
    getSequencedValues() {
      return g(() => {
        let t = g.memo("tracksToProcess", () => this.template.getArrayOfValidSequenceTracks(), []);
        let r = j(t);
        let o = new I({});
        let n = j(this.template.configPointer);
        g.effect("processTracks", () => {
          let i = [];
          for (let {
            trackId: a,
            pathToProp: s
          } of r) {
            let l = this._trackIdToPrism(a);
            let p = $t(n, s);
            let u = p.deserializeAndSanitize;
            let c = p.interpolate;
            let m = () => {
              let y = l.getValue();
              if (!y) {
                return o.setByPointer(O => ze(O, s), undefined);
              }
              let v = u(y.left);
              let b = v === undefined ? p.default : v;
              if (y.right === undefined) {
                return o.setByPointer(O => ze(O, s), b);
              }
              let P = u(y.right);
              let x = P === undefined ? p.default : P;
              return o.setByPointer(O => ze(O, s), c(b, x, y.progression));
            };
            let f = l.onStale(m);
            m();
            i.push(f);
          }
          return () => {
            for (let a of i) {
              a();
            }
          };
        }, [n, ...r]);
        return o.pointer;
      });
    }
    _trackIdToPrism(target) {
      let r = this.template.project.pointers.historic.sheetsById[this.address.sheetId].sequence.tracksByObject[this.address.objectKey].trackData[target];
      let o = this.sheet.getSequence().positionPrism;
      return _o(this._internalUtilCtx, r, o);
    }
    get propsP() {
      return this._cache.get("propsP", () => ge({
        root: this,
        path: []
      }));
    }
    validateValue(target, r) {}
    setInitialValue(target) {
      this.validateValue(this.propsP, target);
      this._initialValue.set(target);
    }
  };
  function k(event) {
    return function (r, o) {
      return event(r, o());
    };
  }
  (function (o) {
    o[o.GENERAL = 1] = "GENERAL";
    o[o.TODO = 2] = "TODO";
    o[o.TROUBLESHOOTING = 4] = "TROUBLESHOOTING";
  })(F ||= {});
  (function (o) {
    o[o.INTERNAL = 8] = "INTERNAL";
    o[o.DEV = 16] = "DEV";
    o[o.PUBLIC = 32] = "PUBLIC";
  })(R ||= {});
  (n = S ||= {})[n.TRACE = 64] = "TRACE";
  n[n.DEBUG = 128] = "DEBUG";
  n[n.WARN = 256] = "WARN";
  n[n.ERROR = 512] = "ERROR";
  (f = h ||= {})[f.ERROR_PUBLIC = 545] = "ERROR_PUBLIC";
  f[f.ERROR_DEV = 529] = "ERROR_DEV";
  f[f._HMM = 524] = "_HMM";
  f[f._TODO = 522] = "_TODO";
  f[f._ERROR = 521] = "_ERROR";
  f[f.WARN_PUBLIC = 289] = "WARN_PUBLIC";
  f[f.WARN_DEV = 273] = "WARN_DEV";
  f[f._KAPOW = 268] = "_KAPOW";
  f[f._WARN = 265] = "_WARN";
  f[f.DEBUG_DEV = 145] = "DEBUG_DEV";
  f[f._DEBUG = 137] = "_DEBUG";
  f[f.TRACE_DEV = 81] = "TRACE_DEV";
  f[f._TRACE = 73] = "_TRACE";
  var Q = {
    _hmm: ee(524),
    _todo: ee(522),
    _error: ee(521),
    errorDev: ee(529),
    errorPublic: ee(545),
    _kapow: ee(268),
    _warn: ee(265),
    warnDev: ee(273),
    warnPublic: ee(289),
    _debug: ee(137),
    debugDev: ee(145),
    _trace: ee(73),
    traceDev: ee(81)
  };
  function ee(event) {
    return Object.freeze({
      audience: He(event, 8) ? "internal" : He(event, 16) ? "dev" : "public",
      category: He(event, 4) ? "troubleshooting" : He(event, 2) ? "todo" : "general",
      level: He(event, 512) ? 512 : He(event, 256) ? 256 : He(event, 128) ? 128 : 64
    });
  }
  function He(event, t) {
    return (event & t) === t;
  }
  function D(event, t) {
    return ((t & 32) == 32 || ((t & 16) == 16 ? event.dev : (t & 8) == 8 && event.internal)) && event.min <= t;
  }
  var je = {
    loggingConsoleStyle: true,
    loggerConsoleStyle: true,
    includes: Object.freeze({
      internal: false,
      dev: false,
      min: 256
    }),
    filtered: function () {},
    include: function () {
      return {};
    },
    create: null,
    creatExt: null,
    named(event, t, r) {
      return this.create({
        names: [...event.names, {
          name: t,
          key: r
        }]
      });
    },
    style: {
      bold: undefined,
      italic: undefined,
      cssMemo: new Map([["", ""]]),
      collapseOnRE: /[a-z- ]+/g,
      color: undefined,
      collapsed(event) {
        if (event.length < 5) {
          return event;
        }
        let t = event.replace(this.collapseOnRE, "");
        if (!this.cssMemo.has(t)) {
          this.cssMemo.set(t, this.css(event));
        }
        return t;
      },
      css(event) {
        var o;
        var i;
        var a;
        let t = this.cssMemo.get(event);
        if (t) {
          return t;
        }
        let r = `color:${((o = this.color) == null ? undefined : o.call(this, event)) ?? `hsl(${(event.charCodeAt(0) + event.charCodeAt(event.length - 1)) % 360}, 100%, 60%)`}`;
        if ((i = this.bold) == null ? undefined : i.test(event)) {
          r += ";font-weight:600";
        }
        if ((a = this.italic) == null ? undefined : a.test(event)) {
          r += ";font-style:italic";
        }
        this.cssMemo.set(event, r);
        return r;
      }
    }
  };
  function Bt(e = console, t = {}) {
    let r = V(_({}, je), {
      includes: _({}, je.includes)
    });
    let o = {
      styled: Kh.bind(r, e),
      noStyle: Hh.bind(r, e)
    };
    let n = Wh.bind(r);
    function i() {
      if (r.loggingConsoleStyle && r.loggerConsoleStyle) {
        return o.styled;
      } else {
        return o.noStyle;
      }
    }
    r.create = i();
    return {
      configureLogger(a) {
        if (a === "console") {
          r.loggerConsoleStyle = je.loggerConsoleStyle;
          r.create = i();
        } else if (a.type === "console") {
          r.loggerConsoleStyle = a.style ?? je.loggerConsoleStyle;
          r.create = i();
        } else if (a.type === "keyed") {
          r.creatExt = l => a.keyed(l.names);
          r.create = n;
        } else if (a.type === "named") {
          r.creatExt = zh.bind(null, a.named);
          r.create = n;
        }
      },
      configureLogging(a) {
        r.includes.dev = a.dev ?? je.includes.dev;
        r.includes.internal = a.internal ?? je.includes.internal;
        r.includes.min = a.min ?? je.includes.min;
        r.include = a.include ?? je.include;
        r.loggingConsoleStyle = a.consoleStyle ?? je.loggingConsoleStyle;
        r.create = i();
      },
      getLogger: () => r.create({
        names: []
      })
    };
  }
  function zh(event, t) {
    let r = [];
    for (let {
      name: o,
      key: n
    } of t.names) {
      r.push(n == null ? o : `${o} (${n})`);
    }
    return event(r);
  }
  function Wh(event) {
    let t = _(_({}, this.includes), this.include(event));
    let r = this.filtered;
    let o = this.named.bind(this, event);
    let n = this.creatExt(event);
    let i = D(t, 524);
    let a = D(t, 522);
    let s = D(t, 521);
    let l = D(t, 529);
    let p = D(t, 545);
    let u = D(t, 265);
    let c = D(t, 268);
    let m = D(t, 273);
    let f = D(t, 289);
    let y = D(t, 137);
    let v = D(t, 145);
    let b = D(t, 73);
    let P = D(t, 81);
    let x = i ? n.error.bind(n, Q._hmm) : r.bind(event, 524);
    let O = a ? n.error.bind(n, Q._todo) : r.bind(event, 522);
    let U = s ? n.error.bind(n, Q._error) : r.bind(event, 521);
    let q = l ? n.error.bind(n, Q.errorDev) : r.bind(event, 529);
    let A = p ? n.error.bind(n, Q.errorPublic) : r.bind(event, 545);
    let z = c ? n.warn.bind(n, Q._kapow) : r.bind(event, 268);
    let J = u ? n.warn.bind(n, Q._warn) : r.bind(event, 265);
    let le = m ? n.warn.bind(n, Q.warnDev) : r.bind(event, 273);
    let Ve = f ? n.warn.bind(n, Q.warnPublic) : r.bind(event, 273);
    let Ne = y ? n.debug.bind(n, Q._debug) : r.bind(event, 137);
    let Le = v ? n.debug.bind(n, Q.debugDev) : r.bind(event, 145);
    let Me = b ? n.trace.bind(n, Q._trace) : r.bind(event, 73);
    let $e = P ? n.trace.bind(n, Q.traceDev) : r.bind(event, 81);
    let L = {
      _hmm: x,
      _todo: O,
      _error: U,
      errorDev: q,
      errorPublic: A,
      _kapow: z,
      _warn: J,
      warnDev: le,
      warnPublic: Ve,
      _debug: Ne,
      debugDev: Le,
      _trace: Me,
      traceDev: $e,
      lazy: {
        _hmm: i ? k(x) : x,
        _todo: a ? k(O) : O,
        _error: s ? k(U) : U,
        errorDev: l ? k(q) : q,
        errorPublic: p ? k(A) : A,
        _kapow: c ? k(z) : z,
        _warn: u ? k(J) : J,
        warnDev: m ? k(le) : le,
        warnPublic: f ? k(Ve) : Ve,
        _debug: y ? k(Ne) : Ne,
        debugDev: v ? k(Le) : Le,
        _trace: b ? k(Me) : Me,
        traceDev: P ? k($e) : $e
      },
      named: o,
      utilFor: {
        internal: () => ({
          debug: L._debug,
          error: L._error,
          warn: L._warn,
          trace: L._trace,
          named: (Y, w) => L.named(Y, w).utilFor.internal()
        }),
        dev: () => ({
          debug: L.debugDev,
          error: L.errorDev,
          warn: L.warnDev,
          trace: L.traceDev,
          named: (Y, w) => L.named(Y, w).utilFor.dev()
        }),
        public: () => ({
          error: L.errorPublic,
          warn: L.warnPublic,
          debug(Y, w) {
            L._warn(`(public "debug" filtered out) ${Y}`, w);
          },
          trace(Y, w) {
            L._warn(`(public "trace" filtered out) ${Y}`, w);
          },
          named: (Y, w) => L.named(Y, w).utilFor.public()
        })
      }
    };
    return L;
  }
  function Kh(event, t) {
    let r = _(_({}, this.includes), this.include(t));
    let o = [];
    let n = "";
    for (let l = 0; l < t.names.length; l++) {
      let {
        name: p,
        key: u
      } = t.names[l];
      n += ` %c${p}`;
      o.push(this.style.css(p));
      if (u != null) {
        let c = `%c#${u}`;
        n += c;
        o.push(this.style.css(c));
      }
    }
    let i = this.filtered;
    let a = this.named.bind(this, t);
    let s = [n, ...o];
    return xs(i, t, r, event, s, function Gh(event) {
      let t = event.slice(0);
      for (let r = 1; r < t.length; r++) {
        t[r] += ";background-color:#e0005a;padding:2px;color:white";
      }
      return t;
    }(s), a);
  }
  function Hh(event, t) {
    let r = _(_({}, this.includes), this.include(t));
    let o = "";
    for (let s = 0; s < t.names.length; s++) {
      let {
        name: l,
        key: p
      } = t.names[s];
      o += ` ${l}`;
      if (p != null) {
        o += `#${p}`;
      }
    }
    let a = [o];
    return xs(this.filtered, t, r, event, a, a, this.named.bind(this, t));
  }
  function xs(event, t, r, o, n, i, a) {
    let s = D(r, 524);
    let l = D(r, 522);
    let p = D(r, 521);
    let u = D(r, 529);
    let c = D(r, 545);
    let m = D(r, 265);
    let f = D(r, 268);
    let y = D(r, 273);
    let v = D(r, 289);
    let b = D(r, 137);
    let P = D(r, 145);
    let x = D(r, 73);
    let O = D(r, 81);
    let U = s ? o.error.bind(o, ...n) : event.bind(t, 524);
    let q = l ? o.error.bind(o, ...n) : event.bind(t, 522);
    let A = p ? o.error.bind(o, ...n) : event.bind(t, 521);
    let z = u ? o.error.bind(o, ...n) : event.bind(t, 529);
    let J = c ? o.error.bind(o, ...n) : event.bind(t, 545);
    let le = f ? o.warn.bind(o, ...i) : event.bind(t, 268);
    let Ve = m ? o.warn.bind(o, ...n) : event.bind(t, 265);
    let Ne = y ? o.warn.bind(o, ...n) : event.bind(t, 273);
    let Le = v ? o.warn.bind(o, ...n) : event.bind(t, 273);
    let Me = b ? o.info.bind(o, ...n) : event.bind(t, 137);
    let $e = P ? o.info.bind(o, ...n) : event.bind(t, 145);
    let L = x ? o.debug.bind(o, ...n) : event.bind(t, 73);
    let Y = O ? o.debug.bind(o, ...n) : event.bind(t, 81);
    let w = {
      _hmm: U,
      _todo: q,
      _error: A,
      errorDev: z,
      errorPublic: J,
      _kapow: le,
      _warn: Ve,
      warnDev: Ne,
      warnPublic: Le,
      _debug: Me,
      debugDev: $e,
      _trace: L,
      traceDev: Y,
      lazy: {
        _hmm: s ? k(U) : U,
        _todo: l ? k(q) : q,
        _error: p ? k(A) : A,
        errorDev: u ? k(z) : z,
        errorPublic: c ? k(J) : J,
        _kapow: f ? k(le) : le,
        _warn: m ? k(Ve) : Ve,
        warnDev: y ? k(Ne) : Ne,
        warnPublic: v ? k(Le) : Le,
        _debug: b ? k(Me) : Me,
        debugDev: P ? k($e) : $e,
        _trace: x ? k(L) : L,
        traceDev: O ? k(Y) : Y
      },
      named: a,
      utilFor: {
        internal: () => ({
          debug: w._debug,
          error: w._error,
          warn: w._warn,
          trace: w._trace,
          named: (ce, de) => w.named(ce, de).utilFor.internal()
        }),
        dev: () => ({
          debug: w.debugDev,
          error: w.errorDev,
          warn: w.warnDev,
          trace: w.traceDev,
          named: (ce, de) => w.named(ce, de).utilFor.dev()
        }),
        public: () => ({
          error: w.errorPublic,
          warn: w.warnPublic,
          debug(ce, de) {
            w._warn(`(public "debug" filtered out) ${ce}`, de);
          },
          trace(ce, de) {
            w._warn(`(public "trace" filtered out) ${ce}`, de);
          },
          named: (ce, de) => w.named(ce, de).utilFor.public()
        })
      }
    };
    return w;
  }
  var Ss = Bt(console, {
    _debug: function () {},
    _error: function () {}
  });
  Ss.configureLogging({
    dev: true,
    min: S.TRACE
  });
  var At = Ss.getLogger().named("Theatre.js (default logger)").utilFor.dev();
  var Is = new WeakMap();
  function As(event, t, r) {
    for (let [o, n] of Object.entries(t.props)) {
      if (!It(n)) {
        let i = [...event, o];
        r.set(JSON.stringify(i), r.size);
        Os(i, n, r);
      }
    }
    for (let [o, n] of Object.entries(t.props)) {
      if (It(n)) {
        let i = [...event, o];
        r.set(JSON.stringify(i), r.size);
        Os(i, n, r);
      }
    }
  }
  function Os(event, t, r) {
    if (t.type === "compound") {
      As(event, t, r);
    } else {
      if (t.type === "enum") {
        throw new Error("Enums aren't supported yet");
      }
      r.set(JSON.stringify(event), r.size);
    }
  }
  function ws(event) {
    return typeof event == "object" && event !== null && Object.keys(event).length === 0;
  }
  var Nr = class {
    constructor(target, r, o, n, i) {
      this.sheetTemplate = target;
      d(this, "address");
      d(this, "type", "Theatre_SheetObjectTemplate");
      d(this, "_config");
      d(this, "_temp_actions_atom");
      d(this, "_cache", new De());
      d(this, "project");
      d(this, "pointerToSheetState");
      d(this, "pointerToStaticOverrides");
      this.address = V(_({}, target.address), {
        objectKey: r
      });
      this._config = new I(n);
      this._temp_actions_atom = new I(i);
      this.project = target.project;
      this.pointerToSheetState = this.sheetTemplate.project.pointers.historic.sheetsById[this.address.sheetId];
      this.pointerToStaticOverrides = this.pointerToSheetState.staticOverrides.byObject[this.address.objectKey];
    }
    get staticConfig() {
      return this._config.get();
    }
    get configPointer() {
      return this._config.pointer;
    }
    get _temp_actions() {
      return this._temp_actions_atom.get();
    }
    get _temp_actionsPointer() {
      return this._temp_actions_atom.pointer;
    }
    createInstance(target, r, o) {
      this._config.set(o);
      return new Vr(target, this, r);
    }
    reconfigure(target) {
      this._config.set(target);
    }
    _temp_setActions(target) {
      this._temp_actions_atom.set(target);
    }
    getDefaultValues() {
      return this._cache.get("getDefaultValues()", () => g(() => function Po(event) {
        return jo(event);
      }(j(this.configPointer))));
    }
    getStaticValues() {
      return this._cache.get("getStaticValues", () => g(() => {
        let t = j(this.pointerToStaticOverrides) ?? {};
        return j(this.configPointer).deserializeAndSanitize(t) || {};
      }));
    }
    getArrayOfValidSequenceTracks() {
      return this._cache.get("getArrayOfValidSequenceTracks", () => g(() => {
        let t = this.project.pointers.historic.sheetsById[this.address.sheetId];
        let r = j(t.sequence.tracksByObject[this.address.objectKey].trackIdByPropPath);
        if (!r) {
          return ar;
        }
        let o = [];
        if (!r) {
          return ar;
        }
        let n = j(this.configPointer);
        let i = Object.entries(r);
        for (let [s, l] of i) {
          let p = Jh(s);
          if (!p) {
            continue;
          }
          let u = $t(n, p);
          if (!!u && !!Ts(u)) {
            o.push({
              pathToProp: p,
              trackId: l
            });
          }
        }
        let a = function Vo(event) {
          let t = Is.get(event);
          if (t) {
            return t;
          }
          let r = new Map();
          Is.set(event, r);
          As([], event, r);
          return r;
        }(n);
        o.sort((s, l) => {
          let p = s.pathToProp;
          let u = l.pathToProp;
          if (a.get(JSON.stringify(p)) > a.get(JSON.stringify(u))) {
            return 1;
          } else {
            return -1;
          }
        });
        if (o.length === 0) {
          return ar;
        } else {
          return o;
        }
      }));
    }
    getMapOfValidSequenceTracks_forStudio() {
      return this._cache.get("getMapOfValidSequenceTracks_forStudio", () => g(() => {
        let t = j(this.getArrayOfValidSequenceTracks());
        let r = {};
        for (let {
          pathToProp: o,
          trackId: n
        } of t) {
          li(r, o, n);
        }
        return r;
      }));
    }
    getStaticButNotSequencedOverrides() {
      return this._cache.get("getStaticButNotSequencedOverrides", () => g(() => {
        let t = j(this.getStaticValues());
        let r = j(this.getArrayOfValidSequenceTracks());
        let o = Io(t);
        for (let {
          pathToProp: n
        } of r) {
          Dr(o, n);
          let i = n.slice(0, -1);
          while (i.length > 0) {
            if (!ws(sr(o, i))) {
              break;
            }
            Dr(o, i);
            i = i.slice(0, -1);
          }
        }
        if (!ws(o)) {
          return o;
        }
      }));
    }
    getDefaultsAtPointer(target) {
      let {
        path: r
      } = Z(target);
      return sr(this.getDefaultValues().getValue(), r);
    }
  };
  function Jh(event) {
    try {
      return JSON.parse(event);
    } catch (t) {
      At.warn(`property ${JSON.stringify(event)} cannot be parsed. Skipping.`);
      return;
    }
  }
  Gt(Rs());
  var Vs = class extends Error {};
  var oe = class extends Vs {};
  function ne() {
    let e;
    let t;
    let r = new Promise((n, i) => {
      e = a => {
        n(a);
        o.status = "resolved";
      };
      t = a => {
        i(a);
        o.status = "rejected";
      };
    });
    let o = {
      resolve: e,
      reject: t,
      promise: r,
      status: "pending"
    };
    return o;
  }
  var Ot = () => {};
  var Mr = class {
    constructor() {
      d(this, "_stopPlayCallback", Ot);
      d(this, "_state", new I({
        position: 0,
        playing: false
      }));
      d(this, "statePointer");
      this.statePointer = this._state.pointer;
    }
    destroy() {}
    pause() {
      this._stopPlayCallback();
      this.playing = false;
      this._stopPlayCallback = Ot;
    }
    gotoPosition(target) {
      this._updatePositionInState(target);
    }
    _updatePositionInState(target) {
      this._state.setByPointer(r => r.position, target);
    }
    getCurrentPosition() {
      return this._state.get().position;
    }
    get playing() {
      return this._state.get().playing;
    }
    set playing(target) {
      this._state.setByPointer(r => r.playing, target);
    }
    play(target, r, o, n, i) {
      if (this.playing) {
        this.pause();
      }
      this.playing = true;
      let a = r[1] - r[0];
      {
        let f = this.getCurrentPosition();
        if (f < r[0] || f > r[1]) {
          if (n === "normal" || n === "alternate") {
            this._updatePositionInState(r[0]);
          } else if (n === "reverse" || n === "alternateReverse") {
            this._updatePositionInState(r[1]);
          }
        } else if (n === "normal" || n === "alternate") {
          if (f === r[1]) {
            this._updatePositionInState(r[0]);
          }
        } else if (f === r[0]) {
          this._updatePositionInState(r[1]);
        }
      }
      let s = ne();
      let l = i.time;
      let p = a * target;
      let u = this.getCurrentPosition() - r[0];
      if (n === "reverse" || n === "alternateReverse") {
        u = r[1] - this.getCurrentPosition();
      }
      let c = f => {
        let v = Math.max(f - l, 0) / 1000;
        let b = Math.min(v * o + u, p);
        if (b !== p) {
          let P = Math.floor(b / a);
          let x = b / a % 1 * a;
          if (n !== "normal") {
            if (n === "reverse") {
              x = a - x;
            } else {
              let O = P % 2 == 0;
              if (n === "alternate") {
                if (!O) {
                  x = a - x;
                }
              } else if (O) {
                x = a - x;
              }
            }
          }
          this._updatePositionInState(x + r[0]);
          m();
        } else {
          if (n === "normal") {
            this._updatePositionInState(r[1]);
          } else if (n === "reverse") {
            this._updatePositionInState(r[0]);
          } else {
            let P = (target - 1) % 2 == 0;
            if (n === "alternate") {
              if (P) {
                this._updatePositionInState(r[1]);
              } else {
                this._updatePositionInState(r[0]);
              }
            } else if (P) {
              this._updatePositionInState(r[0]);
            } else {
              this._updatePositionInState(r[1]);
            }
          }
          this.playing = false;
          s.resolve(true);
        }
      };
      this._stopPlayCallback = () => {
        i.offThisOrNextTick(c);
        i.offNextTick(c);
        if (this.playing) {
          s.resolve(false);
        }
      };
      let m = () => i.onNextTick(c);
      i.onThisOrNextTick(c);
      return s.promise;
    }
    playDynamicRange(target, r) {
      if (this.playing) {
        this.pause();
      }
      this.playing = true;
      let o = ne();
      let n = target.keepHot();
      o.promise.then(n, n);
      let i = r.time;
      let a = l => {
        let p = Math.max(l - i, 0);
        i = l;
        let u = p / 1000;
        let c = this.getCurrentPosition();
        let m = target.getValue();
        if (c < m[0] || c > m[1]) {
          this.gotoPosition(m[0]);
        } else {
          let f = c + u;
          if (f > m[1]) {
            f = m[0] + (f - m[1]);
          }
          this.gotoPosition(f);
        }
        s();
      };
      this._stopPlayCallback = () => {
        r.offThisOrNextTick(a);
        r.offNextTick(a);
        o.resolve(false);
      };
      let s = () => r.onNextTick(a);
      r.onThisOrNextTick(a);
      return o.promise;
    }
  };
  var $r = "__TheatreJS_CoreBundle";
  var Br = event => (...t) => {
    var r;
    switch (event) {
      case "success":
      case "info":
        At.debug(t.slice(0, 2).join("\n"));
        break;
      case "warning":
        At.warn(t.slice(0, 2).join("\n"));
    }
    if (typeof window != "undefined") {
      if ((r = window.__TheatreJS_Notifications) == null) {
        return undefined;
      } else {
        return r.notify[event](...t);
      }
    } else {
      return undefined;
    }
  };
  var pe = {
    warning: Br("warning"),
    success: Br("success"),
    info: Br("info"),
    error: Br("error")
  };
  if (typeof window != "undefined") {
    window.addEventListener("error", error => {
      pe.error("An error occurred", `<pre>${error.message}</pre>\n\nSee **console** for details.`);
    });
    window.addEventListener("unhandledrejection", event => {
      pe.error("An error occurred", `<pre>${event.reason}</pre>\n\nSee **console** for details.`);
    });
  }
  var Ur;
  var Fr = class {
    constructor(target, r, o) {
      this._decodedBuffer = target;
      this._audioContext = r;
      this._nodeDestination = o;
      d(this, "_mainGain");
      d(this, "_state", new I({
        position: 0,
        playing: false
      }));
      d(this, "statePointer");
      d(this, "_stopPlayCallback", Ot);
      this.statePointer = this._state.pointer;
      this._mainGain = this._audioContext.createGain();
      this._mainGain.connect(this._nodeDestination);
    }
    playDynamicRange(target, r) {
      let o = ne();
      if (this._playing) {
        this.pause();
      }
      this._playing = true;
      let n;
      let i = () => {
        if (n != null) {
          n();
        }
        n = this._loopInRange(target.getValue(), r).stop;
      };
      let a = target.onStale(i);
      i();
      this._stopPlayCallback = () => {
        if (n != null) {
          n();
        }
        a();
        o.resolve(false);
      };
      return o.promise;
    }
    _loopInRange(target, r) {
      let n = this.getCurrentPosition();
      let i = target[1] - target[0];
      if (n < target[0] || n > target[1] || n === target[1]) {
        this._updatePositionInState(target[0]);
      }
      n = this.getCurrentPosition();
      let a = this._audioContext.createBufferSource();
      a.buffer = this._decodedBuffer;
      a.connect(this._mainGain);
      a.playbackRate.value = 1;
      a.loop = true;
      a.loopStart = target[0];
      a.loopEnd = target[1];
      let s = r.time;
      let l = n - target[0];
      a.start(0, n);
      let p = m => {
        let b = (Math.max(m - s, 0) / 1000 * 1 + l) / i % 1 * i;
        this._updatePositionInState(b + target[0]);
        u();
      };
      let u = () => r.onNextTick(p);
      r.onThisOrNextTick(p);
      return {
        stop: () => {
          a.stop();
          a.disconnect();
          r.offThisOrNextTick(p);
          r.offNextTick(p);
        }
      };
    }
    get _playing() {
      return this._state.get().playing;
    }
    set _playing(target) {
      this._state.setByPointer(r => r.playing, target);
    }
    destroy() {}
    pause() {
      this._stopPlayCallback();
      this._playing = false;
      this._stopPlayCallback = Ot;
    }
    gotoPosition(target) {
      this._updatePositionInState(target);
    }
    _updatePositionInState(target) {
      this._state.reduce(r => V(_({}, r), {
        position: target
      }));
    }
    getCurrentPosition() {
      return this._state.get().position;
    }
    play(target, r, o, n, i) {
      if (this._playing) {
        this.pause();
      }
      this._playing = true;
      let a = this.getCurrentPosition();
      let s = r[1] - r[0];
      if (n !== "normal") {
        throw new oe(`Audio-controlled sequences can only be played in the "normal" direction. '${n}' given.`);
      }
      if (a < r[0] || a > r[1] || a === r[1]) {
        this._updatePositionInState(r[0]);
      }
      a = this.getCurrentPosition();
      let l = ne();
      let p = this._audioContext.createBufferSource();
      p.buffer = this._decodedBuffer;
      p.connect(this._mainGain);
      p.playbackRate.value = o;
      if (target > 1000) {
        pe.warning("Can't play sequences with audio more than 1000 times", `The sequence will still play, but only 1000 times. The \`iterationCount: ${target}\` provided to \`sequence.play()\`\nis too high for a sequence with audio.\n\nTo fix this, either set \`iterationCount\` to a lower value, or remove the audio from the sequence.`, [{
          url: "https://www.theatrejs.com/docs/latest/manual/audio",
          title: "Using Audio"
        }, {
          url: "https://www.theatrejs.com/docs/latest/api/core#sequence.attachaudio",
          title: "Audio API"
        }]);
        target = 1000;
      }
      if (target > 1) {
        p.loop = true;
        p.loopStart = r[0];
        p.loopEnd = r[1];
      }
      let u = i.time;
      let c = a - r[0];
      let m = s * target;
      p.start(0, a, m - c);
      let f = b => {
        let x = Math.max(b - u, 0) / 1000;
        let O = Math.min(x * o + c, m);
        if (O !== m) {
          let U = O / s % 1 * s;
          this._updatePositionInState(U + r[0]);
          v();
        } else {
          this._updatePositionInState(r[1]);
          this._playing = false;
          y();
          l.resolve(true);
        }
      };
      let y = () => {
        p.stop();
        p.disconnect();
      };
      this._stopPlayCallback = () => {
        y();
        i.offThisOrNextTick(f);
        i.offNextTick(f);
        if (this._playing) {
          l.resolve(false);
        }
      };
      let v = () => i.onNextTick(f);
      i.onThisOrNextTick(f);
      return l.promise;
    }
  };
  var Ms = 0;
  function Ft(error) {
    let r = new ct({
      onActive() {
        var a;
        if ((a = error == null ? undefined : error.start) != null) {
          a.call(error);
        }
      },
      onDormant() {
        var a;
        if ((a = error == null ? undefined : error.stop) != null) {
          a.call(error);
        }
      }
    });
    let o = {
      tick: a => {
        r.tick(a);
      },
      id: Ms++,
      name: (error == null ? undefined : error.name) ?? `CustomRafDriver-${Ms}`,
      type: "Theatre_RafDriver_PublicAPI"
    };
    ue(o, {
      type: "Theatre_RafDriver_PrivateAPI",
      publicApi: o,
      ticker: r,
      start: error == null ? undefined : error.start,
      stop: error == null ? undefined : error.stop
    });
    return o;
  }
  function Lo() {
    if (!Ur) {
      zr(function eg() {
        let e = null;
        let o = Ft({
          name: "DefaultCoreRafDriver",
          start: () => {
            if (typeof window != "undefined") {
              let n = index => {
                o.tick(index);
                e = window.requestAnimationFrame(n);
              };
              e = window.requestAnimationFrame(n);
            } else {
              o.tick(0);
              setTimeout(() => o.tick(1), 0);
            }
          },
          stop: () => {
            if (typeof window != "undefined" && e !== null) {
              window.cancelAnimationFrame(e);
            }
          }
        });
        return o;
      }());
    }
    return Ur;
  }
  function qr() {
    return Lo().ticker;
  }
  function zr(event) {
    if (Ur) {
      throw new Error("`setCoreRafDriver()` is already called.");
    }
    Ur = T(event);
  }
  var Wr = class {
    get type() {
      return "Theatre_Sequence_PublicAPI";
    }
    constructor(target) {
      ue(this, target);
    }
    play(target) {
      let r = T(this);
      if (r._project.isReady()) {
        let o = (target == null ? undefined : target.rafDriver) ? T(target.rafDriver).ticker : qr();
        return r.play(target ?? {}, o);
      }
      {
        let o = ne();
        o.resolve(true);
        return o.promise;
      }
    }
    pause() {
      T(this).pause();
    }
    get position() {
      return T(this).position;
    }
    set position(target) {
      T(this).position = target;
    }
    async attachAudio(target) {
      let {
        audioContext: r,
        destinationNode: o,
        decodedBuffer: n,
        gainNode: i
      } = await async function tg(event) {
        function t() {
          if (event.audioContext) {
            return Promise.resolve(event.audioContext);
          }
          let p = new AudioContext();
          if (p.state === "running" || typeof window == "undefined") {
            return Promise.resolve(p);
          } else {
            return new Promise(u => {
              let c = () => {
                p.resume();
              };
              let m = ["mousedown", "keydown", "touchstart"];
              let f = {
                capture: true,
                passive: false
              };
              m.forEach(y => {
                window.addEventListener(y, c, f);
              });
              p.addEventListener("statechange", () => {
                if (p.state === "running") {
                  m.forEach(y => {
                    window.removeEventListener(y, c, f);
                  });
                  u(p);
                }
              });
            });
          }
        }
        async function r() {
          if (event.source instanceof AudioBuffer) {
            return event.source;
          }
          let u;
          let c;
          let f;
          let p = ne();
          if (typeof event.source != "string") {
            throw new Error("Error validating arguments to sequence.attachAudio(). args.source must either be a string or an instance of AudioBuffer.");
          }
          try {
            u = await fetch(event.source);
          } catch (y) {
            console.error(y);
            throw new Error(`Could not fetch '${event.source}'. Network error logged above.`);
          }
          try {
            c = await u.arrayBuffer();
          } catch (y) {
            console.error(y);
            throw new Error(`Could not read '${event.source}' as an arrayBuffer.`);
          }
          (await o).decodeAudioData(c, p.resolve, p.reject);
          try {
            f = await p.promise;
          } catch (y) {
            console.error(y);
            throw new Error(`Could not decode ${event.source} as an audio file.`);
          }
          return f;
        }
        let o = t();
        let n = r();
        let [i, a] = await Promise.all([o, n]);
        let s = event.destinationNode || i.destination;
        let l = i.createGain();
        l.connect(s);
        return {
          audioContext: i,
          decodedBuffer: a,
          gainNode: l,
          destinationNode: s
        };
      }(target);
      let a = new Fr(n, r, i);
      T(this).replacePlaybackController(a);
      return {
        audioContext: r,
        destinationNode: o,
        decodedBuffer: n,
        gainNode: i
      };
    }
    get pointer() {
      return T(this).pointer;
    }
  };
  var Kr = class {
    constructor(target, r, o, n, i) {
      this._project = target;
      this._sheet = r;
      this._lengthD = o;
      this._subUnitsPerUnitD = n;
      d(this, "address");
      d(this, "publicApi");
      d(this, "_playbackControllerBox");
      d(this, "_prismOfStatePointer");
      d(this, "_positionD");
      d(this, "_positionFormatterD");
      d(this, "_playableRangeD");
      d(this, "pointer", ge({
        root: this,
        path: []
      }));
      d(this, "$$isPointerToPrismProvider", true);
      d(this, "_logger");
      d(this, "closestGridPosition", target => {
        let o = 1 / this.subUnitsPerUnit;
        return parseFloat((Math.round(target / o) * o).toFixed(3));
      });
      this._logger = target._logger.named("Sheet", r.address.sheetId).named("Instance", r.address.sheetInstanceId);
      this.address = V(_({}, this._sheet.address), {
        sequenceName: "default"
      });
      this.publicApi = new Wr(this);
      this._playbackControllerBox = new I(i ?? new Mr());
      this._prismOfStatePointer = g(() => this._playbackControllerBox.prism.getValue().statePointer);
      this._positionD = g(() => {
        let a = this._prismOfStatePointer.getValue();
        return j(a.position);
      });
      this._positionFormatterD = g(() => {
        let a = j(this._subUnitsPerUnitD);
        return new $s(a);
      });
    }
    pointerToPrism(target) {
      let {
        path: r
      } = Z(target);
      if (r.length === 0) {
        return g(() => ({
          length: j(this.pointer.length),
          playing: j(this.pointer.playing),
          position: j(this.pointer.position)
        }));
      }
      if (r.length > 1) {
        return g(() => {});
      }
      let [o] = r;
      if (o === "length") {
        return this._lengthD;
      } else if (o === "position") {
        return this._positionD;
      } else {
        return g(o === "playing" ? () => j(this._prismOfStatePointer.getValue().playing) : () => {});
      }
    }
    get positionFormatter() {
      return this._positionFormatterD.getValue();
    }
    get prismOfStatePointer() {
      return this._prismOfStatePointer;
    }
    get length() {
      return this._lengthD.getValue();
    }
    get positionPrism() {
      return this._positionD;
    }
    get position() {
      return this._playbackControllerBox.get().getCurrentPosition();
    }
    get subUnitsPerUnit() {
      return this._subUnitsPerUnitD.getValue();
    }
    get positionSnappedToGrid() {
      return this.closestGridPosition(this.position);
    }
    set position(target) {
      let r = target;
      this.pause();
      if (r > this.length) {
        r = this.length;
      }
      let o = this.length;
      this._playbackControllerBox.get().gotoPosition(r > o ? o : r);
    }
    getDurationCold() {
      return this._lengthD.getValue();
    }
    get playing() {
      return j(this._playbackControllerBox.get().statePointer.playing);
    }
    _makeRangeFromSequenceTemplate() {
      return g(() => [0, j(this._lengthD)]);
    }
    playDynamicRange(target, r) {
      return this._playbackControllerBox.get().playDynamicRange(target, r);
    }
    async play(target, r) {
      let o = this.length;
      let n = target && target.range ? target.range : [0, o];
      let i = target && typeof target.iterationCount == "number" ? target.iterationCount : 1;
      let a = target && target.rate !== undefined ? target.rate : 1;
      let s = target && target.direction ? target.direction : "normal";
      return await this._play(i, [n[0], n[1]], a, s, r);
    }
    _play(target, r, o, n, i) {
      return this._playbackControllerBox.get().play(target, r, o, n, i);
    }
    pause() {
      this._playbackControllerBox.get().pause();
    }
    replacePlaybackController(target) {
      this.pause();
      let r = this._playbackControllerBox.get();
      this._playbackControllerBox.set(target);
      let o = r.getCurrentPosition();
      r.destroy();
      target.gotoPosition(o);
    }
  };
  var $s = class {
    constructor(target) {
      this._fps = target;
    }
    formatSubUnitForGrid(target) {
      let r = target % 1;
      let o = 1 / this._fps;
      return Math.round(r / o) + "f";
    }
    formatFullUnitForGrid(target) {
      let r = target;
      let o = "";
      if (r >= wt) {
        o += Math.floor(r / wt) + "h";
        r %= wt;
      }
      if (r >= Ye) {
        o += Math.floor(r / Ye) + "m";
        r %= Ye;
      }
      if (r >= Je) {
        o += Math.floor(r / Je) + "s";
        r %= Je;
      }
      let n = 1 / this._fps;
      if (r >= n) {
        o += Math.floor(r / n) + "f";
        r %= n;
      }
      if (o.length === 0) {
        return "0s";
      } else {
        return o;
      }
    }
    formatForPlayhead(target) {
      let r = target;
      let o = "";
      if (r >= wt) {
        let i = Math.floor(r / wt);
        o += Ge(i.toString(), 2, "0") + "h";
        r %= wt;
      }
      if (r >= Ye) {
        let i = Math.floor(r / Ye);
        o += Ge(i.toString(), 2, "0") + "m";
        r %= Ye;
      } else if (o.length > 0) {
        o += "00m";
      }
      if (r >= Je) {
        let i = Math.floor(r / Je);
        o += Ge(i.toString(), 2, "0") + "s";
        r %= Je;
      } else {
        o += "00s";
      }
      let n = 1 / this._fps;
      if (r >= n) {
        let i = Math.round(r / n);
        o += Ge(i.toString(), 2, "0") + "f";
        r %= n;
      } else if (r / n > 0.98) {
        o += Ge(1 .toString(), 2, "0") + "f";
        r %= n;
      } else {
        o += "00f";
      }
      if (o.length === 0) {
        return "00s00f";
      } else {
        return o;
      }
    }
    formatBasic(target) {
      return target.toFixed(2) + "s";
    }
  };
  var Je = 1;
  var Ye = Je * 60;
  var wt = Ye * 60;
  var Yr = {};
  function Gr(event, t) {
    if (event.length <= t) {
      return event;
    } else {
      return event.substr(0, t - 3) + "...";
    }
  }
  uo(Yr, {
    boolean: () => Fo,
    compound: () => Ut,
    image: () => sg,
    number: () => Bo,
    rgba: () => cg,
    string: () => Uo,
    stringLiteral: () => yg
  });
  var Ct = event => typeof event == "string" ? `string("${Gr(event, 10)}")` : typeof event == "number" ? `number(${Gr(String(event), 10)})` : event === null ? "null" : event === undefined ? "undefined" : typeof event == "boolean" ? String(event) : Array.isArray(event) ? "array" : typeof event == "object" ? "object" : "unknown";
  function Hr(event) {
    return V(_({}, event), {
      toString() {
        return function og(event, {
          removeAlphaIfOpaque: t = false
        } = {}) {
          let r = (event.a * 255 | 256).toString(16).slice(1);
          return `#${(event.r * 255 | 256).toString(16).slice(1) + (event.g * 255 | 256).toString(16).slice(1) + (event.b * 255 | 256).toString(16).slice(1) + (t && r === "ff" ? "" : r)}`;
        }(this, {
          removeAlphaIfOpaque: true
        });
      }
    });
  }
  function Bs(event) {
    function t(r) {
      if (r >= 0.0031308) {
        return r ** (1 / 2.4) * 1.055 - 0.055;
      } else {
        return r * 12.92;
      }
    }
    return function ng(event) {
      return Object.fromEntries(Object.entries(event).map(([t, r]) => [t, Lt(r, 0, 1)]));
    }({
      r: t(event.r),
      g: t(event.g),
      b: t(event.b),
      a: event.a
    });
  }
  function Mo(event) {
    function t(r) {
      if (r >= 0.04045) {
        return ((r + 0.055) / 1.055) ** 2.4;
      } else {
        return r / 12.92;
      }
    }
    return {
      r: t(event.r),
      g: t(event.g),
      b: t(event.b),
      a: event.a
    };
  }
  function $o(event) {
    let t = event.r * 0.4122214708 + event.g * 0.5363325363 + event.b * 0.0514459929;
    let r = event.r * 0.2119034982 + event.g * 0.6806995451 + event.b * 0.1073969566;
    let o = event.r * 0.0883024619 + event.g * 0.2817188376 + event.b * 0.6299787005;
    let n = Math.cbrt(t);
    let i = Math.cbrt(r);
    let a = Math.cbrt(o);
    return {
      L: n * 0.2104542553 + i * 0.793617785 - a * 0.0040720468,
      a: n * 1.9779984951 - i * 2.428592205 + a * 0.4505937099,
      b: n * 0.0259040371 + i * 0.7827717662 - a * 0.808675766,
      alpha: event.a
    };
  }
  var _e = Symbol("TheatrePropType_Basic");
  function Us(event) {
    return typeof event == "object" && !!event && event[_e] === "TheatrePropType";
  }
  function ig(event) {
    if (typeof event == "number") {
      return Bo(event);
    }
    if (typeof event == "boolean") {
      return Fo(event);
    }
    if (typeof event == "string") {
      return Uo(event);
    }
    if (typeof event == "object" && event) {
      if (Us(event)) {
        return event;
      }
      if (Vt(event)) {
        return Ut(event);
      }
      throw new oe(`This value is not a valid prop type: ${Ct(event)}`);
    }
    throw new oe(`This value is not a valid prop type: ${Ct(event)}`);
  }
  var Ut = (event, t = {}) => {
    let r = function qs(event) {
      let t = {};
      for (let r of Object.keys(event)) {
        let o = event[r];
        if (Us(o)) {
          t[r] = o;
        } else {
          t[r] = ig(o);
        }
      }
      return t;
    }(event);
    let o = new WeakMap();
    return {
      type: "compound",
      props: r,
      valueType: null,
      [_e]: "TheatrePropType",
      label: t.label,
      default: Co(r, index => index.default),
      deserializeAndSanitize: index => {
        if (typeof index != "object" || !index) {
          return;
        }
        if (o.has(index)) {
          return o.get(index);
        }
        let a = {};
        let s = false;
        for (let [l, p] of Object.entries(r)) {
          if (Object.prototype.hasOwnProperty.call(index, l)) {
            let u = p.deserializeAndSanitize(index[l]);
            if (u != null) {
              s = true;
              a[l] = u;
            }
          }
        }
        o.set(index, a);
        if (s) {
          return a;
        } else {
          return undefined;
        }
      }
    };
  };
  var sg = (event, t = {}) => ({
    type: "image",
    default: {
      type: "image",
      id: event
    },
    valueType: null,
    [_e]: "TheatrePropType",
    label: t.label,
    interpolate: (o, n, i) => {
      return {
        type: "image",
        id: (t.interpolate ?? Jr)(o.id, n.id, i)
      };
    },
    deserializeAndSanitize: pg
  });
  var pg = event => {
    if (!event) {
      return;
    }
    let t = true;
    if (typeof event.id != "string" && ![null, undefined].includes(event.id)) {
      t = false;
    }
    if (event.type !== "image") {
      t = false;
    }
    if (t) {
      return event;
    } else {
      return undefined;
    }
  };
  var Bo = (event, t = {}) => {
    return V(_({
      type: "number",
      valueType: 0,
      default: event,
      [_e]: "TheatrePropType"
    }, t || {}), {
      label: t.label,
      nudgeFn: t.nudgeFn ?? bg,
      nudgeMultiplier: typeof t.nudgeMultiplier == "number" ? t.nudgeMultiplier : undefined,
      interpolate: fg,
      deserializeAndSanitize: lg(t.range)
    });
  };
  var lg = event => event ? target => {
    if (typeof target == "number" && isFinite(target)) {
      return Lt(target, event[0], event[1]);
    }
  } : ug;
  var ug = event => typeof event == "number" && isFinite(event) ? event : undefined;
  var fg = (event, t, r) => event + r * (t - event);
  var cg = (e = {
    r: 0,
    g: 0,
    b: 0,
    a: 1
  }, t = {}) => {
    let r = {};
    for (let o of ["r", "g", "b", "a"]) {
      r[o] = Math.min(Math.max(e[o], 0), 1);
    }
    return {
      type: "rgba",
      valueType: null,
      default: Hr(r),
      [_e]: "TheatrePropType",
      label: t.label,
      interpolate: mg,
      deserializeAndSanitize: dg
    };
  };
  var dg = event => {
    if (!event) {
      return;
    }
    let t = true;
    for (let o of ["r", "g", "b", "a"]) {
      if (!Object.prototype.hasOwnProperty.call(event, o) || typeof event[o] != "number") {
        t = false;
      }
    }
    if (!t) {
      return;
    }
    let r = {};
    for (let o of ["r", "g", "b", "a"]) {
      r[o] = Math.min(Math.max(event[o], 0), 1);
    }
    return Hr(r);
  };
  var mg = (event, t, r) => {
    let o = $o(Mo(event));
    let n = $o(Mo(t));
    let a = Bs(function Fs(event) {
      let t = event.L + event.a * 0.3963377774 + event.b * 0.2158037573;
      let r = event.L - event.a * 0.1055613458 - event.b * 0.0638541728;
      let o = event.L - event.a * 0.0894841775 - event.b * 1.291485548;
      let n = t * t * t;
      let i = r * r * r;
      let a = o * o * o;
      return {
        r: n * 4.0767416621 - i * 3.3077115913 + a * 0.2309699292,
        g: n * -1.2684380046 + i * 2.6097574011 - a * 0.3413193965,
        b: n * -0.0041960863 - i * 0.7034186147 + a * 1.707614701,
        a: event.alpha
      };
    }({
      L: (1 - r) * o.L + r * n.L,
      a: (1 - r) * o.a + r * n.a,
      b: (1 - r) * o.b + r * n.b,
      alpha: (1 - r) * o.alpha + r * n.alpha
    }));
    return Hr(a);
  };
  var Fo = (event, t = {}) => {
    return {
      type: "boolean",
      default: event,
      valueType: null,
      [_e]: "TheatrePropType",
      label: t.label,
      interpolate: t.interpolate ?? Jr,
      deserializeAndSanitize: hg
    };
  };
  var hg = event => typeof event == "boolean" ? event : undefined;
  function Jr(event) {
    return event;
  }
  var Uo = (event, t = {}) => {
    return {
      type: "string",
      default: event,
      valueType: null,
      [_e]: "TheatrePropType",
      label: t.label,
      interpolate: t.interpolate ?? Jr,
      deserializeAndSanitize: gg
    };
  };
  function gg(event) {
    if (typeof event == "string") {
      return event;
    } else {
      return undefined;
    }
  }
  function yg(event, t, r = {}) {
    return {
      type: "stringLiteral",
      default: event,
      valuesAndLabels: _({}, t),
      [_e]: "TheatrePropType",
      valueType: null,
      as: r.as ?? "menu",
      label: r.label,
      interpolate: r.interpolate ?? Jr,
      deserializeAndSanitize(index) {
        if (typeof index == "string" && Object.prototype.hasOwnProperty.call(t, index)) {
          return index;
        }
      }
    };
  }
  var bg = ({
    config: e,
    deltaX: t,
    deltaFraction: r,
    magnitude: o
  }) => {
    let {
      range: n
    } = e;
    if (e.nudgeMultiplier || !n || n.includes(Infinity) || n.includes(-Infinity)) {
      return t * o * (e.nudgeMultiplier ?? 1);
    } else {
      return r * (n[1] - n[0]) * o;
    }
  };
  function qt(event, t) {
    let r = (event => event.replace(/^[\s\/]*/, "").replace(/[\s\/]*$/, "").replace(/\s*\/\s*/g, " / "))(event);
    return r;
  }
  Gt(qo());
  new WeakMap();
  var Xr = class {
    get type() {
      return "Theatre_Sheet_PublicAPI";
    }
    constructor(target) {
      ue(this, target);
    }
    object(target, r, o) {
      let n = T(this);
      let i = qt(target);
      let a = n.getObject(i);
      let l = o == null ? undefined : o.__actions__THIS_API_IS_UNSTABLE_AND_WILL_CHANGE_IN_THE_NEXT_VERSION;
      if (a) {
        if (l) {
          a.template._temp_setActions(l);
        }
        return a.publicApi;
      }
      {
        let p = Ut(r);
        return n.createObject(i, null, p, l).publicApi;
      }
    }
    get sequence() {
      return T(this).getSequence().publicApi;
    }
    get project() {
      return T(this).project.publicApi;
    }
    get address() {
      return _({}, T(this).address);
    }
    detachObject(target) {
      let r = T(this);
      let o = qt(target);
      if (!r.getObject(o)) {
        pe.warning(`Couldn't delete object "${o}"`, `There is no object with key "${o}".\n\nTo fix this, make sure you are calling \`sheet.deleteObject("${o}")\` with the correct key.`);
        console.warn(`Object key "${o}" does not exist.`);
        return;
      }
      r.deleteObject(o);
    }
  };
  var Zr = class {
    constructor(target, r) {
      this.template = target;
      this.instanceId = r;
      d(this, "_objects", new I({}));
      d(this, "_sequence");
      d(this, "address");
      d(this, "publicApi");
      d(this, "project");
      d(this, "objectsP", this._objects.pointer);
      d(this, "type", "Theatre_Sheet");
      d(this, "_logger");
      this._logger = target.project._logger.named("Sheet", r);
      this._logger._trace("creating sheet");
      this.project = target.project;
      this.address = V(_({}, target.address), {
        sheetInstanceId: this.instanceId
      });
      this.publicApi = new Xr(this);
    }
    createObject(target, r, o, n = {}) {
      let a = this.template.getObjectTemplate(target, r, o, n).createInstance(this, r, o);
      this._objects.setByPointer(s => s[target], a);
      return a;
    }
    getObject(target) {
      return this._objects.get()[target];
    }
    deleteObject(target) {
      this._objects.reduce(r => {
        let o = _({}, r);
        delete o[target];
        return o;
      });
    }
    getSequence() {
      if (!this._sequence) {
        let t = g(() => {
          let o = j(this.project.pointers.historic.sheetsById[this.address.sheetId].sequence.length);
          return _g(o);
        });
        let r = g(() => {
          let o = j(this.project.pointers.historic.sheetsById[this.address.sheetId].sequence.subUnitsPerUnit);
          return vg(o);
        });
        this._sequence = new Kr(this.template.project, this, t, r);
      }
      return this._sequence;
    }
  };
  var _g = event => typeof event == "number" && isFinite(event) && event > 0 ? event : 10;
  var vg = event => typeof event == "number" && wo(event) && event >= 1 && event <= 1000 ? event : 30;
  var Qr = class {
    constructor(target, r) {
      this.project = target;
      d(this, "type", "Theatre_SheetTemplate");
      d(this, "address");
      d(this, "_instances", new I({}));
      d(this, "instancesP", this._instances.pointer);
      d(this, "_objectTemplates", new I({}));
      d(this, "objectTemplatesP", this._objectTemplates.pointer);
      this.address = V(_({}, target.address), {
        sheetId: r
      });
    }
    getInstance(target) {
      let r = this._instances.get()[target];
      if (!r) {
        r = new Zr(this, target);
        this._instances.setByPointer(o => o[target], r);
      }
      return r;
    }
    getObjectTemplate(target, r, o, n) {
      let i = this._objectTemplates.get()[target];
      if (!i) {
        i = new Nr(this, target, r, o, n);
        this._objectTemplates.setByPointer(a => a[target], i);
      }
      return i;
    }
  };
  var Ws = event => new Promise(target => setTimeout(target, event));
  function ie(event) {
    for (var t = arguments.length, r = Array(t > 1 ? t - 1 : 0), o = 1; o < t; o++) {
      r[o - 1] = arguments[o];
    }
    throw Error("[Immer] minified error nr: " + event + (r.length ? " " + r.map(function (a) {
      return "'" + a + "'";
    }).join(",") : "") + ". Find the full error at: https://bit.ly/3cXEKWf");
  }
  function Xe(event) {
    return !!event && !!event[H];
  }
  function Ze(event) {
    return !!event && (function (target) {
      if (!target || typeof target != "object") {
        return false;
      }
      var r = Object.getPrototypeOf(target);
      if (r === null) {
        return true;
      }
      var o = Object.hasOwnProperty.call(r, "constructor") && r.constructor;
      return o === Object || typeof o == "function" && Function.toString.call(o) === kg;
    }(event) || Array.isArray(event) || !!event[rp] || !!event.constructor[rp] || Wo(event) || Ko(event));
  }
  function zt(event, t, r = false) {
    if (kt(event) === 0) {
      (r ? Object.keys : nn)(event).forEach(function (o) {
        if (!r || typeof o != "symbol") {
          t(o, event[o], event);
        }
      });
    } else {
      event.forEach(function (o, n) {
        return t(n, o, event);
      });
    }
  }
  function kt(event) {
    var t = event[H];
    if (t) {
      if (t.i > 3) {
        return t.i - 4;
      } else {
        return t.i;
      }
    } else if (Array.isArray(event)) {
      return 1;
    } else if (Wo(event)) {
      return 2;
    } else if (Ko(event)) {
      return 3;
    } else {
      return 0;
    }
  }
  function zo(event, t) {
    if (kt(event) === 2) {
      return event.has(t);
    } else {
      return Object.prototype.hasOwnProperty.call(event, t);
    }
  }
  function Gs(event, t, r) {
    var o = kt(event);
    if (o === 2) {
      event.set(t, r);
    } else if (o === 3) {
      event.delete(t);
      event.add(r);
    } else {
      event[t] = r;
    }
  }
  function Wo(event) {
    return wg && event instanceof Map;
  }
  function Ko(event) {
    return Cg && event instanceof Set;
  }
  function Qe(event) {
    return event.o || event.t;
  }
  function Go(event) {
    if (Array.isArray(event)) {
      return Array.prototype.slice.call(event);
    }
    var t = Dg(event);
    delete t[H];
    for (var r = nn(t), o = 0; o < r.length; o++) {
      var n = r[o];
      var i = t[n];
      if (i.writable === false) {
        i.writable = true;
        i.configurable = true;
      }
      if (i.get || i.set) {
        t[n] = {
          configurable: true,
          writable: true,
          enumerable: i.enumerable,
          value: event[n]
        };
      }
    }
    return Object.create(Object.getPrototypeOf(event), t);
  }
  function Ho(event, t = false) {
    if (!Jo(event) && !Xe(event) && !!Ze(event)) {
      if (kt(event) > 1) {
        event.set = event.add = event.clear = event.delete = Ig;
      }
      Object.freeze(event);
      if (t) {
        zt(event, function (r, o) {
          return Ho(o, true);
        }, true);
      }
    }
    return event;
  }
  function Ig() {
    ie(2);
  }
  function Jo(event) {
    return event == null || typeof event != "object" || Object.isFrozen(event);
  }
  function ve(event) {
    var t = Eg[event];
    if (!t) {
      ie(18, event);
    }
    return t;
  }
  function Hs() {
    return Wt;
  }
  function Yo(event, t) {
    if (t) {
      ve("Patches");
      event.u = [];
      event.s = [];
      event.v = t;
    }
  }
  function eo(event) {
    Xo(event);
    event.p.forEach(Ag);
    event.p = null;
  }
  function Xo(event) {
    if (event === Wt) {
      Wt = event.l;
    }
  }
  function Js(event) {
    return Wt = {
      p: [],
      l: Wt,
      h: event,
      m: true,
      _: 0
    };
  }
  function Ag(event) {
    var t = event[H];
    if (t.i === 0 || t.i === 1) {
      t.j();
    } else {
      t.O = true;
    }
  }
  function Zo(event, t) {
    t._ = t.p.length;
    var r = t.p[0];
    var o = event !== undefined && event !== r;
    if (!t.h.g) {
      ve("ES5").S(t, event, o);
    }
    if (o) {
      if (r[H].P) {
        eo(t);
        ie(4);
      }
      if (Ze(event)) {
        event = to(t, event);
        if (!t.l) {
          ro(t, event);
        }
      }
      if (t.u) {
        ve("Patches").M(r[H], event, t.u, t.s);
      }
    } else {
      event = to(t, r, []);
    }
    eo(t);
    if (t.u) {
      t.v(t.u, t.s);
    }
    if (event !== tp) {
      return event;
    } else {
      return undefined;
    }
  }
  function to(event, t, r) {
    if (Jo(t)) {
      return t;
    }
    var o = t[H];
    if (!o) {
      zt(t, function (i, a) {
        return Ys(event, o, t, i, a, r);
      }, true);
      return t;
    }
    if (o.A !== event) {
      return t;
    }
    if (!o.P) {
      ro(event, o.t, true);
      return o.t;
    }
    if (!o.I) {
      o.I = true;
      o.A._--;
      var n = o.i === 4 || o.i === 5 ? o.o = Go(o.k) : o.o;
      zt(o.i === 3 ? new Set(n) : n, function (i, a) {
        return Ys(event, o, n, i, a, r);
      });
      ro(event, n, false);
      if (r && event.u) {
        ve("Patches").R(o, r, event.u, event.s);
      }
    }
    return o.o;
  }
  function Ys(event, t, r, o, n, i) {
    if (Xe(n)) {
      var a = to(event, n, i && t && t.i !== 3 && !zo(t.D, o) ? i.concat(o) : undefined);
      Gs(r, o, a);
      if (!Xe(a)) {
        return;
      }
      event.m = false;
    }
    if (Ze(n) && !Jo(n)) {
      if (!event.h.F && event._ < 1) {
        return;
      }
      to(event, n);
      if (!t || !t.A.l) {
        ro(event, n);
      }
    }
  }
  function ro(event, t, r = false) {
    if (event.h.F && event.m) {
      Ho(t, r);
    }
  }
  function Qo(event, t) {
    var r = event[H];
    return (r ? Qe(r) : event)[t];
  }
  function Xs(event, t) {
    if (t in event) {
      for (var r = Object.getPrototypeOf(event); r;) {
        var o = Object.getOwnPropertyDescriptor(r, t);
        if (o) {
          return o;
        }
        r = Object.getPrototypeOf(r);
      }
    }
  }
  function en(event) {
    if (!event.P) {
      event.P = true;
      if (event.l) {
        en(event.l);
      }
    }
  }
  function tn(event) {
    event.o ||= Go(event.t);
  }
  function rn(event, t, r) {
    var o = Wo(t) ? ve("MapSet").N(t, r) : Ko(t) ? ve("MapSet").T(t, r) : event.g ? function (n, i) {
      var a = Array.isArray(n);
      var s = {
        i: a ? 1 : 0,
        A: i ? i.A : Hs(),
        P: false,
        I: false,
        D: {},
        l: i,
        t: n,
        k: null,
        o: null,
        j: null,
        C: false
      };
      var l = s;
      var p = oo;
      if (a) {
        l = [s];
        p = no;
      }
      var u = Proxy.revocable(l, p);
      var c = u.revoke;
      var m = u.proxy;
      s.k = m;
      s.j = c;
      return m;
    }(t, r) : ve("ES5").J(t, r);
    (r ? r.A : Hs()).p.push(o);
    return o;
  }
  function Og(event) {
    if (!Xe(event)) {
      ie(22, event);
    }
    return function t(r) {
      if (!Ze(r)) {
        return r;
      }
      var o;
      var n = r[H];
      var i = kt(r);
      if (n) {
        if (!n.P && (n.i < 4 || !ve("ES5").K(n))) {
          return n.t;
        }
        n.I = true;
        o = Zs(r, i);
        n.I = false;
      } else {
        o = Zs(r, i);
      }
      zt(o, function (a, s) {
        if (!n || function xg(event, t) {
          if (kt(event) === 2) {
            return event.get(t);
          } else {
            return event[t];
          }
        }(n.t, a) !== s) {
          Gs(o, a, t(s));
        }
      });
      if (i === 3) {
        return new Set(o);
      } else {
        return o;
      }
    }(event);
  }
  function Zs(event, t) {
    switch (t) {
      case 2:
        return new Map(event);
      case 3:
        return Array.from(event);
    }
    return Go(event);
  }
  var Qs;
  var Wt;
  var on = typeof Symbol != "undefined" && typeof Symbol("x") == "symbol";
  var wg = typeof Map != "undefined";
  var Cg = typeof Set != "undefined";
  var ep = typeof Proxy != "undefined" && Proxy.revocable !== undefined && typeof Reflect != "undefined";
  var tp = on ? Symbol.for("immer-nothing") : ((Qs = {})["immer-nothing"] = true, Qs);
  var rp = on ? Symbol.for("immer-draftable") : "__$immer_draftable";
  var H = on ? Symbol.for("immer-state") : "__$immer_state";
  if (typeof Symbol != "undefined") {
    Symbol.iterator;
  }
  var kg = "" + Object.prototype.constructor;
  var nn = typeof Reflect != "undefined" && Reflect.ownKeys ? Reflect.ownKeys : Object.getOwnPropertySymbols !== undefined ? function (event) {
    return Object.getOwnPropertyNames(event).concat(Object.getOwnPropertySymbols(event));
  } : Object.getOwnPropertyNames;
  var Dg = Object.getOwnPropertyDescriptors || function (event) {
    var t = {};
    nn(event).forEach(function (r) {
      t[r] = Object.getOwnPropertyDescriptor(event, r);
    });
    return t;
  };
  var Eg = {};
  var oo = {
    get: function (event, t) {
      if (t === H) {
        return event;
      }
      var r = Qe(event);
      if (!zo(r, t)) {
        return function (n, i, a) {
          var s;
          var l = Xs(i, a);
          if (l) {
            if ("value" in l) {
              return l.value;
            } else if ((s = l.get) === null || s === undefined) {
              return undefined;
            } else {
              return s.call(n.k);
            }
          } else {
            return undefined;
          }
        }(event, r, t);
      }
      var o = r[t];
      if (event.I || !Ze(o)) {
        return o;
      } else if (o === Qo(event.t, t)) {
        tn(event);
        return event.o[t] = rn(event.A.h, o, event);
      } else {
        return o;
      }
    },
    has: function (event, t) {
      return t in Qe(event);
    },
    ownKeys: function (event) {
      return Reflect.ownKeys(Qe(event));
    },
    set: function (event, t, r) {
      var o = Xs(Qe(event), t);
      if (o == null ? undefined : o.set) {
        o.set.call(event.k, r);
        return true;
      }
      if (!event.P) {
        var n = Qo(Qe(event), t);
        var i = n == null ? undefined : n[H];
        if (i && i.t === r) {
          event.o[t] = r;
          event.D[t] = false;
          return true;
        }
        if (function Sg(event, t) {
          if (event === t) {
            return event !== 0 || 1 / event == 1 / t;
          } else {
            return event != event && t != t;
          }
        }(r, n) && (r !== undefined || zo(event.t, t))) {
          return true;
        }
        tn(event);
        en(event);
      }
      return event.o[t] === r && typeof r != "number" && (r !== undefined || t in event.o) || (event.o[t] = r, event.D[t] = true, true);
    },
    deleteProperty: function (event, t) {
      if (Qo(event.t, t) !== undefined || t in event.t) {
        event.D[t] = false;
        tn(event);
        en(event);
      } else {
        delete event.D[t];
      }
      if (event.o) {
        delete event.o[t];
      }
      return true;
    },
    getOwnPropertyDescriptor: function (event, t) {
      var r = Qe(event);
      var o = Reflect.getOwnPropertyDescriptor(r, t);
      return o && {
        writable: true,
        configurable: event.i !== 1 || t !== "length",
        enumerable: o.enumerable,
        value: r[t]
      };
    },
    defineProperty: function () {
      ie(11);
    },
    getPrototypeOf: function (event) {
      return Object.getPrototypeOf(event.t);
    },
    setPrototypeOf: function () {
      ie(12);
    }
  };
  var no = {};
  zt(oo, function (event, t) {
    no[event] = function () {
      arguments[0] = arguments[0][0];
      return t.apply(this, arguments);
    };
  });
  no.deleteProperty = function (event, t) {
    return oo.deleteProperty.call(this, event[0], t);
  };
  no.set = function (event, t, r) {
    return oo.set.call(this, event[0], t, r, event[0]);
  };
  var Rg = function () {
    function e(r) {
      var o = this;
      this.g = ep;
      this.F = true;
      this.produce = function (n, i, a) {
        if (typeof n == "function" && typeof i != "function") {
          var s = i;
          i = n;
          var l = o;
          return function (f) {
            var y = this;
            if (f === undefined) {
              f = s;
            }
            for (var v = arguments.length, b = Array(v > 1 ? v - 1 : 0), P = 1; P < v; P++) {
              b[P - 1] = arguments[P];
            }
            return l.produce(f, function (x) {
              var O;
              return (O = i).call.apply(O, [y, x].concat(b));
            });
          };
        }
        var p;
        if (typeof i != "function") {
          ie(6);
        }
        if (a !== undefined && typeof a != "function") {
          ie(7);
        }
        if (Ze(n)) {
          var u = Js(o);
          var c = rn(o, n, undefined);
          var m = true;
          try {
            p = i(c);
            m = false;
          } finally {
            if (m) {
              eo(u);
            } else {
              Xo(u);
            }
          }
          if (typeof Promise != "undefined" && p instanceof Promise) {
            return p.then(function (f) {
              Yo(u, a);
              return Zo(f, u);
            }, function (f) {
              eo(u);
              throw f;
            });
          } else {
            Yo(u, a);
            return Zo(p, u);
          }
        }
        if (!n || typeof n != "object") {
          if ((p = i(n)) === tp) {
            return undefined;
          } else {
            if (p === undefined) {
              p = n;
            }
            if (o.F) {
              Ho(p, true);
            }
            return p;
          }
        }
        ie(21, n);
      };
      this.produceWithPatches = function (n, i) {
        if (typeof n == "function") {
          return function (l) {
            for (var p = arguments.length, u = Array(p > 1 ? p - 1 : 0), c = 1; c < p; c++) {
              u[c - 1] = arguments[c];
            }
            return o.produceWithPatches(l, function (m) {
              return n.apply(undefined, [m].concat(u));
            });
          };
        } else {
          return [o.produce(n, i, function (l, p) {
            a = l;
            s = p;
          }), a, s];
        }
        var a;
        var s;
      };
      if (typeof (r == null ? undefined : r.useProxies) == "boolean") {
        this.setUseProxies(r.useProxies);
      }
      if (typeof (r == null ? undefined : r.autoFreeze) == "boolean") {
        this.setAutoFreeze(r.autoFreeze);
      }
    }
    var t = e.prototype;
    t.createDraft = function (r) {
      if (!Ze(r)) {
        ie(8);
      }
      if (Xe(r)) {
        r = Og(r);
      }
      var o = Js(this);
      var n = rn(this, r, undefined);
      n[H].C = true;
      Xo(o);
      return n;
    };
    t.finishDraft = function (r, o) {
      var i = (r && r[H]).A;
      Yo(i, o);
      return Zo(undefined, i);
    };
    t.setAutoFreeze = function (r) {
      this.F = r;
    };
    t.setUseProxies = function (r) {
      if (r && !ep) {
        ie(20);
      }
      this.g = r;
    };
    t.applyPatches = function (r, o) {
      var n;
      for (n = o.length - 1; n >= 0; n--) {
        var i = o[n];
        if (i.path.length === 0 && i.op === "replace") {
          r = i.value;
          break;
        }
      }
      var a = ve("Patches").$;
      if (Xe(r)) {
        return a(r, o);
      } else {
        return this.produce(r, function (s) {
          return a(s, o.slice(n + 1));
        });
      }
    };
    return e;
  }();
  var te = new Rg();
  te.produce;
  te.produceWithPatches.bind(te);
  te.setAutoFreeze.bind(te);
  te.setUseProxies.bind(te);
  te.applyPatches.bind(te);
  te.createDraft.bind(te);
  te.finishDraft.bind(te);
  var Dt = {
    currentProjectStateDefinitionVersion: "0.4.0"
  };
  async function an(event, t, r) {
    await Ws(0);
    event.transaction(({
      drafts: o
    }) => {
      var u;
      let n = t.address.projectId;
      o.ephemeral.coreByProject[n] = {
        lastExportedObject: null,
        loadingState: {
          type: "loading"
        }
      };
      o.ahistoric.coreByProject[n] = {
        ahistoricStuff: ""
      };
      let p = (u = function Ks(event) {
        if (!Xe(event)) {
          ie(23, event);
        }
        return event[H].t;
      }(o.historic)) == null ? undefined : u.coreByProject[t.address.projectId];
      if (p) {
        if (r && p.revisionHistory.indexOf(r.revisionHistory[0]) == -1) {
          (function l(c) {
            o.ephemeral.coreByProject[n].loadingState = {
              type: "browserStateIsNotBasedOnDiskState",
              onDiskState: c
            };
          })(r);
        } else {
          (function s() {
            o.ephemeral.coreByProject[n].loadingState = {
              type: "loaded"
            };
          })();
        }
      } else if (r) {
        (function a(c) {
          o.ephemeral.coreByProject[n].loadingState = {
            type: "loaded"
          };
          o.historic.coreByProject[n] = c;
        })(r);
      } else {
        (function i() {
          o.ephemeral.coreByProject[n].loadingState = {
            type: "loaded"
          };
          o.historic.coreByProject[n] = {
            sheetsById: {},
            definitionVersion: Dt.currentProjectStateDefinitionVersion,
            revisionHistory: []
          };
        })();
      }
    });
  }
  function op() {}
  function io(event) {
    var i;
    let t = ((i = event == null ? undefined : event.logging) == null ? undefined : i.internal) ? event.logging.min ?? S.WARN : Infinity;
    let r = t <= S.DEBUG;
    let o = t <= S.ERROR;
    let n = Bt(undefined, {
      _debug: r ? console.debug.bind(console, "_coreLogger(TheatreInternalLogger) debug") : op,
      _error: o ? console.error.bind(console, "_coreLogger(TheatreInternalLogger) error") : op
    });
    if (event) {
      let {
        logger: s,
        logging: l
      } = event;
      if (s) {
        n.configureLogger(s);
      }
      if (l) {
        n.configureLogging(l);
      } else {
        n.configureLogging({
          dev: false
        });
      }
    }
    return n.getLogger().named("Theatre");
  }
  var ao = class {
    constructor(target, r = {}, o) {
      this.config = r;
      this.publicApi = o;
      d(this, "pointers");
      d(this, "_pointerProxies");
      d(this, "address");
      d(this, "_studioReadyDeferred");
      d(this, "_assetStorageReadyDeferred");
      d(this, "_readyPromise");
      d(this, "_sheetTemplates", new I({}));
      d(this, "sheetTemplatesP", this._sheetTemplates.pointer);
      d(this, "_studio");
      d(this, "assetStorage");
      d(this, "type", "Theatre_Project");
      d(this, "_logger");
      this._logger = io({
        logging: {
          dev: true
        }
      }).named("Project", target);
      this._logger.traceDev("creating project");
      this.address = {
        projectId: target
      };
      let n = new I({
        ahistoric: {
          ahistoricStuff: ""
        },
        historic: r.state ?? {
          sheetsById: {},
          definitionVersion: Dt.currentProjectStateDefinitionVersion,
          revisionHistory: []
        },
        ephemeral: {
          loadingState: {
            type: "loaded"
          },
          lastExportedObject: null
        }
      });
      this._assetStorageReadyDeferred = ne();
      this.assetStorage = {
        getAssetUrl: a => {
          var s;
          return `${(s = r.assets) == null ? undefined : s.baseUrl}/${a}`;
        },
        createAsset: () => {
          throw new Error("Please wait for Project.ready to use assets.");
        }
      };
      this._pointerProxies = {
        historic: new Fe(n.pointer.historic),
        ahistoric: new Fe(n.pointer.ahistoric),
        ephemeral: new Fe(n.pointer.ephemeral)
      };
      this.pointers = {
        historic: this._pointerProxies.historic.pointer,
        ahistoric: this._pointerProxies.ahistoric.pointer,
        ephemeral: this._pointerProxies.ephemeral.pointer
      };
      Ue.add(target, this);
      this._studioReadyDeferred = ne();
      this._readyPromise = Promise.all([this._studioReadyDeferred.promise, this._assetStorageReadyDeferred.promise]).then(() => {});
      if (r.state) {
        setTimeout(() => {
          if (!this._studio) {
            this._studioReadyDeferred.resolve(undefined);
            this._assetStorageReadyDeferred.resolve(undefined);
            this._logger._trace("ready deferred resolved with no state");
          }
        }, 0);
      } else if (typeof window == "undefined") {
        console.error(`Argument config.state in Theatre.getProject("${target}", config) is empty. You can safely ignore this message if you're developing a Next.js/Remix project in development mode. But if you are shipping to your end-users, then you need to set config.state, otherwise your project's state will be empty and nothing will animate. Learn more at https://www.theatrejs.com/docs/latest/manual/projects#state`);
      } else {
        setTimeout(() => {
          if (!this._studio) {
            throw new Error(`Argument config.state in Theatre.getProject("${target}", config) is empty. This is fine while you are using @theatre/core along with @theatre/studio. But since @theatre/studio is not loaded, the state of project "${target}" will be empty.\n\nTo fix this, you need to add @theatre/studio into the bundle and export the project's state. Learn how to do that at https://www.theatrejs.com/docs/latest/manual/projects#state\n`);
          }
        }, 1000);
      }
    }
    attachToStudio(target) {
      if (this._studio) {
        if (this._studio !== target) {
          throw new Error(`Project ${this.address.projectId} is already attached to studio ${this._studio.address.studioId}`);
        }
        console.warn(`Project ${this.address.projectId} is already attached to studio ${this._studio.address.studioId}`);
      } else {
        this._studio = target;
        target.initialized.then(async () => {
          var r;
          await an(target, this, this.config.state);
          this._pointerProxies.historic.setPointer(target.atomP.historic.coreByProject[this.address.projectId]);
          this._pointerProxies.ahistoric.setPointer(target.atomP.ahistoric.coreByProject[this.address.projectId]);
          this._pointerProxies.ephemeral.setPointer(target.atomP.ephemeral.coreByProject[this.address.projectId]);
          target.createAssetStorage(this, (r = this.config.assets) == null ? undefined : r.baseUrl).then(o => {
            this.assetStorage = o;
            this._assetStorageReadyDeferred.resolve(undefined);
          });
          this._studioReadyDeferred.resolve(undefined);
        });
      }
    }
    get isAttachedToStudio() {
      return !!this._studio;
    }
    get ready() {
      return this._readyPromise;
    }
    isReady() {
      return this._studioReadyDeferred.status === "resolved" && this._assetStorageReadyDeferred.status === "resolved";
    }
    getOrCreateSheet(target, r = "default") {
      let o = this._sheetTemplates.get()[target];
      if (!o) {
        o = new Qr(this, target);
        this._sheetTemplates.reduce(n => V(_({}, n), {
          [target]: o
        }));
      }
      return o.getInstance(r);
    }
    destroy() {
      if (this._studio) {
        console.warn(`Project ${this.address.projectId} is attached to studio ${this._studio.address.studioId} so will not be destroyed`);
      } else {
        Ue.remove(this.address.projectId);
      }
    }
  };
  var so = class {
    get type() {
      return "Theatre_Project_PublicAPI";
    }
    constructor(target, r = {}) {
      ue(this, new ao(target, r, this));
    }
    get ready() {
      return T(this).ready;
    }
    get isReady() {
      return T(this).isReady();
    }
    get address() {
      return _({}, T(this).address);
    }
    getAssetUrl(target) {
      if (this.isReady) {
        if (target.id) {
          return T(this).assetStorage.getAssetUrl(target.id);
        } else {
          return undefined;
        }
      }
      console.error("Calling `project.getAssetUrl()` before `project.ready` is resolved, will always return `undefined`. Either use `project.ready.then(() => project.getAssetUrl())` or `await project.ready` before calling `project.getAssetUrl()`.");
    }
    sheet(target, r = "default") {
      let o = qt(target);
      return T(this).getOrCreateSheet(o, r).publicApi;
    }
    destroy() {
      T(this).destroy();
    }
  };
  Gt(qo());
  function np(event, t = {}) {
    let r = Ue.get(event);
    if (r) {
      return r.publicApi;
    }
    let n = io().named("Project", event);
    if (t.state) {
      Lg(event, t.state);
      n._debug("deep validated config.state on disk");
    } else {
      n._debug("no config.state");
    }
    return new so(event, t);
  }
  var Lg = (event, t) => {
    ((event, t) => {
      if (Array.isArray(t) || t == null || t.definitionVersion !== Dt.currentProjectStateDefinitionVersion) {
        throw new oe(`Error validating conf.state in Theatre.getProject(${JSON.stringify(event)}, conf). The state seems to be formatted in a way that is unreadable to Theatre.js. Read more at https://www.theatrejs.com/docs/latest/manual/projects#state`);
      }
    })(event, t);
  };
  function Rr(event, t, r) {
    let o = r ? T(r).ticker : qr();
    if (ae(event)) {
      return ke(event).onChange(o, t, true);
    }
    if (we(event)) {
      return event.onChange(o, t, true);
    }
    throw new Error("Called onChange(p) where p is neither a pointer nor a prism.");
  }
  function ip(event) {
    if (ae(event)) {
      return ke(event).getValue();
    }
    throw new Error("Called val(p) where p is not a pointer.");
  }
  var po = class {
    constructor() {
      d(this, "_studio");
    }
    get type() {
      return "Theatre_CoreBundle";
    }
    get version() {
      return "0.6.1-dev.5";
    }
    getBitsForStudio(target, r) {
      if (this._studio) {
        throw new Error("@theatre/core is already attached to @theatre/studio");
      }
      this._studio = target;
      r({
        projectsP: Ue.atom.pointer.projects,
        privateAPI: T,
        coreExports: sn,
        getCoreRafDriver: Lo
      });
    }
  };
  (function Mg() {
    if (typeof window == "undefined") {
      return;
    }
    let e = window[$r];
    if (e !== undefined) {
      throw typeof e == "object" && e && typeof e.version == "string" ? new Error("It seems that the module '@theatre/core' is loaded more than once. This could have two possible causes:\n1. You might have two separate versions of Theatre.js in node_modules.\n2. Or this might be a bundling misconfiguration, in case you're using a bundler like Webpack/ESBuild/Rollup.\n\nNote that it **is okay** to import '@theatre/core' multiple times. But those imports should point to the same module.") : new Error(`The variable window.${$r} seems to be already set by a module other than @theatre/core.`);
    }
    let t = new po();
    window[$r] = t;
    let r = window.__TheatreJS_StudioBundle;
    if (r && r !== null && r.type === "Theatre_StudioBundle") {
      r.registerCoreBundle(t);
    }
  })();
  window.Theatre = {
    core: pn,
    get studio() {
      alert("Theatre.studio is only available in the core-and-studio.js bundle. You're using the core-only.min.js bundle.");
    }
  };
})();
Hydra.ready(() => {
  TweenManager.Transforms = ["scale", "scaleX", "scaleY", "x", "y", "z", "rotation", "rotationX", "rotationY", "rotationZ", "skewX", "skewY", "perspective"];
  TweenManager.CubicEases = [{
    name: "easeOutCubic",
    curve: "cubic-bezier(0.215, 0.610, 0.355, 1.000)"
  }, {
    name: "easeOutQuad",
    curve: "cubic-bezier(0.250, 0.460, 0.450, 0.940)"
  }, {
    name: "easeOutQuart",
    curve: "cubic-bezier(0.165, 0.840, 0.440, 1.000)"
  }, {
    name: "easeOutQuint",
    curve: "cubic-bezier(0.230, 1.000, 0.320, 1.000)"
  }, {
    name: "easeOutSine",
    curve: "cubic-bezier(0.390, 0.575, 0.565, 1.000)"
  }, {
    name: "easeOutExpo",
    curve: "cubic-bezier(0.190, 1.000, 0.220, 1.000)"
  }, {
    name: "easeOutCirc",
    curve: "cubic-bezier(0.075, 0.820, 0.165, 1.000)"
  }, {
    name: "easeOutBack",
    curve: "cubic-bezier(0.175, 0.885, 0.320, 1.275)"
  }, {
    name: "easeInCubic",
    curve: "cubic-bezier(0.550, 0.055, 0.675, 0.190)"
  }, {
    name: "easeInQuad",
    curve: "cubic-bezier(0.550, 0.085, 0.680, 0.530)"
  }, {
    name: "easeInQuart",
    curve: "cubic-bezier(0.895, 0.030, 0.685, 0.220)"
  }, {
    name: "easeInQuint",
    curve: "cubic-bezier(0.755, 0.050, 0.855, 0.060)"
  }, {
    name: "easeInSine",
    curve: "cubic-bezier(0.470, 0.000, 0.745, 0.715)"
  }, {
    name: "easeInCirc",
    curve: "cubic-bezier(0.600, 0.040, 0.980, 0.335)"
  }, {
    name: "easeInBack",
    curve: "cubic-bezier(0.600, -0.280, 0.735, 0.045)"
  }, {
    name: "easeInOutCubic",
    curve: "cubic-bezier(0.645, 0.045, 0.355, 1.000)"
  }, {
    name: "easeInOutQuad",
    curve: "cubic-bezier(0.455, 0.030, 0.515, 0.955)"
  }, {
    name: "easeInOutQuart",
    curve: "cubic-bezier(0.770, 0.000, 0.175, 1.000)"
  }, {
    name: "easeInOutQuint",
    curve: "cubic-bezier(0.860, 0.000, 0.070, 1.000)"
  }, {
    name: "easeInOutSine",
    curve: "cubic-bezier(0.445, 0.050, 0.550, 0.950)"
  }, {
    name: "easeInOutExpo",
    curve: "cubic-bezier(1.000, 0.000, 0.000, 1.000)"
  }, {
    name: "easeInOutCirc",
    curve: "cubic-bezier(0.785, 0.135, 0.150, 0.860)"
  }, {
    name: "easeInOutBack",
    curve: "cubic-bezier(0.680, -0.550, 0.265, 1.550)"
  }, {
    name: "easeInOut",
    curve: "cubic-bezier(.42,0,.58,1)"
  }, {
    name: "linear",
    curve: "linear"
  }];
  TweenManager.useCSSTrans = function (props, ease, object) {
    return !props.math && (typeof ease != "string" || !ease.includes(["Elastic", "Bounce"])) && !object.multiTween && !TweenManager._inspectEase(ease).path && !!Device.tween.transition;
  };
  TweenManager._detectTween = function (object, props, time, ease, delay, callback) {
    if (TweenManager.useCSSTrans(props, ease, object)) {
      return new CSSTransition(object, props, time, ease, delay, callback);
    } else {
      return new FrameTween(object, props, time, ease, delay, callback);
    }
  };
  TweenManager._parseTransform = function (props) {
    var unitRequiresCSSTween = ["%", "vw", "vh", "em"];
    var transforms = "";
    var translate = "";
    if (props.perspective > 0) {
      transforms += "perspective(" + props.perspective + "px)";
    }
    if (props.x !== undefined || props.y !== undefined || props.z !== undefined) {
      var x = props.x || 0;
      var y = props.y || 0;
      var z = props.z || 0;
      translate += x + (typeof props.x == "string" && props.x.includes(unitRequiresCSSTween) ? "" : "px") + ", ";
      translate += y + (typeof props.y == "string" && props.y.includes(unitRequiresCSSTween) ? "" : "px");
      if (Device.tween.css3d) {
        transforms += "translate3d(" + (translate += ", " + z + "px") + ")";
      } else {
        transforms += "translate(" + translate + ")";
      }
    }
    if (props.scale !== undefined) {
      transforms += "scale(" + props.scale + ")";
    } else {
      if (props.scaleX !== undefined) {
        transforms += "scaleX(" + props.scaleX + ")";
      }
      if (props.scaleY !== undefined) {
        transforms += "scaleY(" + props.scaleY + ")";
      }
    }
    if (props.rotation !== undefined) {
      transforms += "rotate(" + props.rotation + "deg)";
    }
    if (props.rotationX !== undefined) {
      transforms += "rotateX(" + props.rotationX + "deg)";
    }
    if (props.rotationY !== undefined) {
      transforms += "rotateY(" + props.rotationY + "deg)";
    }
    if (props.rotationZ !== undefined) {
      transforms += "rotateZ(" + props.rotationZ + "deg)";
    }
    if (props.skewX !== undefined) {
      transforms += "skewX(" + props.skewX + "deg)";
    }
    if (props.skewY !== undefined) {
      transforms += "skewY(" + props.skewY + "deg)";
    }
    return transforms;
  };
  TweenManager._clearCSSTween = function (obj) {
    if (obj && !obj._cssTween && obj.div._transition && !obj.persistTween) {
      obj.div.style[HydraCSS.styles.vendorTransition] = "";
      obj.div._transition = false;
      obj._cssTween = null;
    }
  };
  TweenManager._isTransform = function (key) {
    return TweenManager.Transforms.indexOf(key) > -1;
  };
  TweenManager._getAllTransforms = function (object) {
    var obj = {};
    for (var index = TweenManager.Transforms.length - 1; index > -1; index--) {
      var tf = TweenManager.Transforms[index];
      var val = object[tf];
      if (val !== 0 && (typeof val == "number" || typeof val == "string")) {
        obj[tf] = val;
      }
    }
    return obj;
  };
  const prefix = function () {
    let pre = "";
    let dom = "";
    try {
      var styles = window.getComputedStyle(document.documentElement, "");
      pre = (Array.prototype.slice.call(styles).join("").match(/-(moz|webkit|ms)-/) || styles.OLink === "" && ["", "o"])[1];
      dom = "WebKit|Moz|MS|O".match(new RegExp("(" + pre + ")", "i"))[1];
      return {
        unprefixed: Device.system.browser == "ie" && !Device.detect("msie 9"),
        dom: dom,
        lowercase: pre,
        css: "-" + pre + "-",
        js: (Device.system.browser == "ie" ? pre[0] : pre[0].toUpperCase()) + pre.substr(1)
      };
    } catch (error) {
      return {
        unprefixed: true,
        dom: "",
        lowercase: "",
        css: "",
        js: ""
      };
    }
  }();
  HydraCSS.styles = {};
  HydraCSS.styles.vendor = prefix.unprefixed ? "" : prefix.js;
  HydraCSS.styles.vendorTransition = HydraCSS.styles.vendor.length ? HydraCSS.styles.vendor + "Transition" : "transition";
  HydraCSS.styles.vendorTransform = HydraCSS.styles.vendor.length ? HydraCSS.styles.vendor + "Transform" : "transform";
  HydraCSS.vendor = prefix.css;
  HydraCSS.transformProperty = function () {
    switch (prefix.lowercase) {
      case "moz":
        return "-moz-transform";
      case "webkit":
        return "-webkit-transform";
      case "o":
        return "-o-transform";
      case "ms":
        return "-ms-transform";
      default:
        return "transform";
    }
  }();
  HydraCSS.tween = {};
  HydraCSS.tween.complete = prefix.unprefixed ? "transitionend" : prefix.lowercase + "TransitionEnd";
});
Class(function CSSTransition(_object, _props, _time, _ease, _delay, _callback) {
  const _this = this;
  let _transformProps;
  let _transitionProps;
  function killed() {
    return !_this || _this.kill || !_object || !_object.div;
  }
  function clearCSSTween() {
    if (!killed()) {
      _this.playing = false;
      _object._cssTween = null;
      _object.willChange(null);
      _object = _props = null;
      Utils.nullObject(_this);
    }
  }
  this.playing = true;
  (function () {
    if (typeof _time != "number") {
      throw "CSSTween Requires object, props, time, ease";
    }
    (function initProperties() {
      var transform = TweenManager._getAllTransforms(_object);
      var properties = [];
      for (var key in _props) {
        if (TweenManager._isTransform(key)) {
          transform.use = true;
          transform[key] = _props[key];
          delete _props[key];
        } else if (typeof _props[key] == "number" || key.includes(["-", "color"])) {
          properties.push(key);
        }
      }
      if (transform.use) {
        properties.push(HydraCSS.transformProperty);
        delete transform.use;
      }
      properties.map((prop, index) => {
        if (prop == "strokeDashoffset") {
          properties[index] = "stroke-dashoffset";
        }
      });
      _transformProps = transform;
      _transitionProps = properties;
    })();
    (async function initCSSTween(values) {
      if (killed()) {
        return;
      }
      if (_object._cssTween) {
        _object._cssTween.kill = true;
      }
      _object._cssTween = _this;
      _object.div._transition = true;
      var strings = function buildStrings(time, ease, delay) {
        var props = "";
        var str = "";
        for (var len = _transitionProps.length, i = 0; i < len; i++) {
          var transitionProp = _transitionProps[i];
          props += (props.length ? ", " : "") + transitionProp;
          str += (str.length ? ", " : "") + transitionProp + " " + time + "ms " + TweenManager._getEase(ease) + " " + delay + "ms";
        }
        return {
          props: props,
          transition: str
        };
      }(_time, _ease, _delay);
      _object.willChange(strings.props);
      var time = values ? values.time : _time;
      var delay = values ? values.delay : _delay;
      var props = values ? values.props : _props;
      var transformProps = values ? values.transform : _transformProps;
      var singleFrame = 1000 / Render.REFRESH_RATE;
      _this.time = _time;
      _this.delay = _delay;
      await Timer.delayedCall(singleFrame * 3);
      if (killed()) {
        return;
      }
      _object.div.style[HydraCSS.styles.vendorTransition] = strings.transition;
      _this.playing = true;
      if (Device.system.browser == "safari") {
        if (Device.system.browserVersion < 11) {
          await Timer.delayedCall(singleFrame);
        }
        if (killed()) {
          return;
        }
        _object.css(props);
        _object.transform(transformProps);
      } else {
        _object.css(props);
        _object.transform(transformProps);
      }
      Timer.create(function () {
        if (!killed()) {
          clearCSSTween();
          if (_callback) {
            _callback();
          }
          if (_this.completePromise) {
            _this.completePromise.resolve();
          }
        }
      }, time + delay);
    })();
  })();
  this.stop = function () {
    if (this.playing) {
      this.kill = true;
      this.playing = false;
      _object.div.style[HydraCSS.styles.vendorTransition] = "";
      _object.div._transition = false;
      _object.willChange(null);
      _object._cssTween = null;
      Utils.nullObject(this);
    }
  };
  this.onComplete = function (callback) {
    _callback = callback;
    return this;
  };
  this.promise = function () {
    _this.completePromise ||= Promise.create();
    return _this.completePromise;
  };
});
Class(function FrameTween(_object, _props, _time, _ease, _delay, _callback, _manual) {
  var _endValues;
  var _transformEnd;
  var _transformStart;
  var _startValues;
  var _isTransform;
  var _isCSS;
  var _transformProps;
  var _cssTween;
  var _transformTween;
  var _update;
  var _this = this;
  function copy(obj) {
    let newObj = {};
    for (let key in obj) {
      if (typeof obj[key] == "number") {
        newObj[key] = obj[key];
      }
    }
    return newObj;
  }
  function clear() {
    if (_object._cssTweens) {
      _object._cssTweens.remove(_this);
    }
    _this.playing = false;
    _object._cssTween = null;
    _object = _props = null;
  }
  function update() {
    if (!function killed() {
      return _this.kill || !_object || !_object.div || !_object.css;
    }()) {
      if (_isCSS) {
        _object.css(_props);
      }
      if (_isTransform) {
        if (_object.multiTween) {
          for (var key in _transformProps) {
            if (typeof _transformProps[key] == "number") {
              _object[key] = _transformProps[key];
            }
          }
          _object.transform();
        } else {
          _object.transform(_transformProps);
        }
      }
      if (_update) {
        _update();
      }
    }
  }
  function tweenComplete() {
    if (_this.playing) {
      clear();
      if (_callback) {
        _callback();
      }
      if (_this.completePromise) {
        _this.completePromise.resolve();
      }
    }
  }
  this.playing = true;
  _this.object = _object;
  _this.props = _props;
  _this.time = _time;
  _this.ease = _ease;
  _this.delay = _delay;
  defer(function () {
    if (_this.overrideValues) {
      let values = _this.overrideValues(_this, _object, _props, _time, _ease, _delay);
      if (values) {
        _this.props = _props = values.props || _props;
        _this.time = _time = values.time || _time;
        _this.ease = _ease = values.ease || _ease;
        _this.delay = _delay = values.delay || _delay;
      }
    }
    if (typeof _ease == "object") {
      _ease = "easeOutCubic";
    }
    if (_object && _props) {
      _this.object = _object;
      if (typeof _time != "number") {
        throw "FrameTween Requires object, props, time, ease";
      }
      (function initValues() {
        if (_props.math) {
          delete _props.math;
        }
        if (Device.tween.transition && _object.div && _object.div._transition) {
          _object.div.style[HydraCSS.styles.vendorTransition] = "";
          _object.div._transition = false;
        }
        _this.time = _time;
        _this.delay = _delay;
        _endValues = {};
        _transformEnd = {};
        _transformStart = {};
        _startValues = {};
        if (!_object.multiTween) {
          if (_props.x === undefined) {
            _props.x = _object.x;
          }
          if (_props.y === undefined) {
            _props.y = _object.y;
          }
          if (_props.z === undefined) {
            _props.z = _object.z;
          }
        }
        for (var key in _props) {
          if (key.includes(["damping", "spring"])) {
            _endValues[key] = _props[key];
            _transformEnd[key] = _props[key];
          } else if (TweenManager._isTransform(key)) {
            _isTransform = true;
            _transformStart[key] = _object[key] || (key == "scale" ? 1 : 0);
            _transformEnd[key] = _props[key];
          } else {
            _isCSS = true;
            var v = _props[key];
            if (typeof v == "string") {
              _object.div.style[key] = v;
            } else if (typeof v == "number") {
              _startValues[key] = _object.css ? Number(_object.css(key)) : 0;
              _endValues[key] = v;
            }
          }
        }
      })();
      (function startTween() {
        if (!!_object._cssTween && !_manual && !_object.multiTween) {
          _object._cssTween.kill = true;
        }
        _this.time = _time;
        _this.delay = _delay;
        if (_object.multiTween) {
          _object._cssTweens ||= [];
          _object._cssTweens.push(_this);
        }
        _object._cssTween = _this;
        _this.playing = true;
        _props = copy(_startValues);
        _transformProps = copy(_transformStart);
        if (_isCSS) {
          _cssTween = tween(_props, _endValues, _time, _ease, _delay, null, _manual).onUpdate(update).onComplete(tweenComplete);
        }
        if (_isTransform) {
          _transformTween = tween(_transformProps, _transformEnd, _time, _ease, _delay, null, _manual).onComplete(_isCSS ? null : tweenComplete).onUpdate(_isCSS ? null : update);
        }
      })();
    }
  });
  this.stop = function () {
    if (this.playing) {
      if (_cssTween && _cssTween.stop) {
        _cssTween.stop();
      }
      if (_transformTween && _transformTween.stop) {
        _transformTween.stop();
      }
      clear();
    }
  };
  this.interpolate = function (elapsed) {
    if (_cssTween) {
      _cssTween.interpolate(elapsed);
    }
    if (_transformTween) {
      _transformTween.interpolate(elapsed);
    }
    update();
  };
  this.getValues = function () {
    return {
      start: _startValues,
      transformStart: _transformStart,
      end: _endValues,
      transformEnd: _transformEnd
    };
  };
  this.setEase = function (ease) {
    if (_cssTween) {
      _cssTween.setEase(ease);
    }
    if (_transformTween) {
      _transformTween.setEase(ease);
    }
  };
  this.onUpdate = function () {
    return this;
  };
  this.onComplete = function (callback) {
    _callback = callback;
    return this;
  };
  this.promise = function () {
    _this.completePromise ||= Promise.create();
    return _this.completePromise;
  };
});


export default window.Hydra;
