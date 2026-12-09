// @ts-nocheck
/**
 * ActiveTheory Hydra DOM & Reactive Templating Engine
 * StateBinding, TemplateHTML, TemplateCSS, DOMAttribute
 */

import '../core/HydraCore';

class DOMAttribute {
  constructor({
    name: name,
    value: value,
    belongsTo: belongsTo,
    bindingLookup: bindingLookup
  }) {
    this.name = name;
    this.value = value;
    this.belongsTo = belongsTo;
    this.bindingLookup = bindingLookup;
  }
}
class TemplateRoot {
  constructor(string, values) {
    this.string = string;
    this.values = values;
  }
  consolidate() {
    let template = this.string;
    const consolidatedValues = {};
    for (const [marker, value] of Object.entries(this.values)) {
      if (value instanceof TemplateHTML) {
        const [innerTemplate, innerValues] = value.consolidate();
        template = template.replace(marker, innerTemplate);
        Object.assign(consolidatedValues, innerValues);
      } else if (Array.isArray(value)) {
        let childTemplate = "";
        for (let k = 0; k < value.length; k++) {
          const [innerString, innerValue] = value[k].consolidate();
          childTemplate += innerString;
          Object.assign(consolidatedValues, innerValue);
        }
        template = template.replace(marker, childTemplate);
      } else {
        consolidatedValues[marker] = value;
      }
    }
    return [template, consolidatedValues];
  }
  modifyMarkers(template, config, dataMarkers, bindings) {
    let count = 0;
    return template.replace(/@([a-z]+)="\{\{(hydra-[0-9]+)\}\}"/g, function (_, event, marker) {
      const dataMarker = "data-attach-event-" + count++;
      dataMarkers.push(dataMarker);
      return `${dataMarker}="${event}|${marker}"`;
    }).replace(/\{\{hydra-[0-9]+\}\}/g, function (marker) {
      if (config[marker] && config[marker].state) {
        bindings.push({
          lookup: marker.trim()
        });
        return marker;
      }
      if (config[marker]["@style"]) {
        const styles = config[marker]["@style"];
        if (!styles || typeof styles != "object") {
          console.error("@style must contain an object");
          return;
        }
        let styleString = "";
        Object.keys(styles).forEach(prop => {
          const kebabProp = prop.replace(/([a-z0-9]|(?=[A-Z]))([A-Z])/g, "$1-$2").toLowerCase();
          styleString += `${kebabProp}: ${styles[prop]};\n`;
        });
        return styleString;
      }
      return config[marker];
    });
  }
}
class TemplateHTML extends TemplateRoot {
  constructor(string, values) {
    super(string, values);
  }
  inflate(root, cssElement) {
    let [template, config] = this.consolidate();
    let dataMarkers = [];
    let nestedComponents = [];
    let bindings = new LinkedList();
    let scrollTop = root.firstChild?.scrollTop;
    const t = this.modifyMarkers(template, config, dataMarkers, bindings);
    while (root.firstChild) {
      root.removeChild(root.firstChild);
    }
    if (root.flatBindings) {
      root.flatBindings.forEach(b => b.destroy());
    }
    root.flatBindings = [];
    let fragment = document.createDocumentFragment();
    let newNode = DOMTemplate.parser.parseFromString(t, "text/html");
    let els = newNode.body.firstChild.querySelectorAll("*");
    let length = els.length;
    fragment.appendChild(newNode.body.firstChild);
    if (cssElement) {
      fragment.appendChild(cssElement);
    }
    for (let index = length - 1; index > -1; index--) {
      let el = els[index];
      if (~el.tagName.indexOf("-")) {
        nestedComponents.push(el);
      }
      let innerText = el.innerText;
      let innerHTML = el.innerHTML;
      let attributes = [...el.attributes].map(a => ({
        name: a.name,
        value: a.value
      }));
      if (~innerHTML.indexOf("<")) {
        continue;
      }
      let binding = bindings.start();
      while (binding) {
        let bindingLookup = binding.lookup;
        attributes.forEach(attr => {
          if (~attr?.value?.indexOf(bindingLookup)) {
            let obj = config[bindingLookup];
            const attrObject = new DOMAttribute({
              name: attr.name,
              value: el.getAttribute(attr.name),
              belongsTo: el,
              bindingLookup: bindingLookup
            });
            root.flatBindings.push(obj.state.bind(obj.key, attrObject));
          }
        });
        if (~innerText.indexOf(bindingLookup)) {
          let obj = config[bindingLookup];
          if (~innerText.indexOf("@[")) {
            el.innerText = innerText.replace(bindingLookup, obj.key);
          }
          root.flatBindings.push(obj.state.bind(obj.key, el));
        }
        binding = bindings.next();
      }
    }
    root.appendChild(fragment);
    dataMarkers.forEach(dataMarker => {
      const element = root.querySelector(`[${dataMarker}]`);
      const dataEvent = element.getAttribute(dataMarker);
      const [event, marker] = dataEvent.split("|");
      element.removeAttribute(dataMarker);
      element.addEventListener(`${event}`, config[`{{${marker}}}`]);
    });
    defer(() => {
      nestedComponents.forEach(template => {
        const className = template.tagName.toLowerCase().replace(/(^\w|-\w)/g, str => str.replace(/-/, "").toUpperCase());
        $(`#${template.id}`, className, true).add(new window[className]());
      });
    });
    if (scrollTop) {
      root.firstChild.scrollTop = scrollTop;
    }
  }
}
class TemplateCSS extends TemplateRoot {
  constructor(string, values) {
    super(string, values);
  }
  inflate(root) {
    let [template, config] = this.consolidate();
    let bindings = new LinkedList();
    let element = document.createElement("style");
    element.innerHTML = this.modifyMarkers(template, config, [], bindings);
    return element;
  }
}
function styleMap(object) {
  return Object.keys(object).map(key => object[key] ? key : "").join(" ");
}
(function () {
  let markerID = 0;
  function makeMarker() {
    return `{{hydra-${markerID++}}}`;
  }
  function html(strings, ...values) {
    const config = {};
    let string = "";
    for (let index = 0; index < strings.length - 1; index++) {
      const marker = makeMarker();
      string += strings[index];
      string += marker;
      config[marker] = values[index];
    }
    string += strings[strings.length - 1];
    return new TemplateHTML(string, config);
  }
  function css(strings, ...values) {
    const config = {};
    let string = "";
    for (let index = 0; index < strings.length - 1; index++) {
      const marker = makeMarker();
      string += strings[index];
      string += marker;
      config[marker] = values[index];
    }
    string += strings[strings.length - 1];
    return new TemplateCSS(string, config);
  }
  Class(function DOMTemplate() {
    Inherit(this, Element);
    const _this = this;
    this.data = [];
    if (Hydra.LOCAL && window.UILSocket) {
      let name = Utils.getConstructorName(_this);
      _this.events.sub(UILSocket.JS_FILE, event => {
        if (event.file.includes(name)) {
          DOMTemplate.updateGlobalStyles();
          _this.update();
        }
      });
    }
    function update() {
      let cssContent;
      if (_this.dynamicStyle) {
        cssContent = _this.dynamicStyle(css).inflate(_this.element.div);
      }
      _this.render?.(html).inflate?.(_this.element.div, cssContent);
      _this.postRender?.();
    }
    this.update = function () {
      DOMTemplate.clearScheduled(update);
      DOMTemplate.schedule(update);
    };
    this.render = function (html) {
      throw new Error("render() needs to be overwritten.");
    };
    this.setSourceData = function (data) {
      _this.data = data;
      this.update();
      _this.events.sub(data, Events.UPDATE, this.update);
    };
    _this.update();
  }, _ => {
    DOMTemplate.parser = new DOMParser();
    const queue = [];
    const worker = new Render.Worker(_ => {
      let callback = queue.shift();
      if (callback) {
        callback();
      } else {
        worker.pause();
      }
    }, 2);
    var _css;
    worker.pause();
    DOMTemplate.schedule = function (callback) {
      queue.push(callback);
      worker.resume();
    };
    DOMTemplate.clearScheduled = function (callback) {
      for (let index = 0; index < queue.length; index++) {
        if (queue[index] == callback) {
          return queue.splice(index, 1);
        }
      }
    };
    DOMTemplate.updateGlobalStyles = function () {
      Utils.debounce(async _ => {
        let css = await get(Assets.getPath("assets/css/style-scss.css"));
        _css ||= $(document.head).create("DOMTemplate-hotload", "style");
        _css.div.innerHTML = css;
      }, 20);
    };
  });
})();
Class(function Interaction(_object) {
  Inherit(this, Events);
  const _this = this;
  var _touchId;
  var _velocity = [];
  var _moved = 0;
  var _time = performance.now();
  function Vec2() {
    this.x = 0;
    this.y = 0;
    this.length = function () {
      return Math.sqrt(this.x * this.x + this.y * this.y);
    };
  }
  var _vec2Pool = new ObjectPool(Vec2, 10);
  let _distance;
  let _timeDown;
  let _timeMove;
  function loop() {
    if (_moved++ > 10) {
      _this.velocity.x = _this.velocity.y = 0;
      _this.delta.x = _this.delta.y = 0;
    }
  }
  function down(event) {
    const hitCondition = !!_this.hitReturn && event.target.className == "hit" && event.target.hydraObject != _object;
    if (_this.isTouching && !_this.multiTouch && _touchId !== null && event.touches) {
      for (let index = 0; index < event.touches.length; ++index) {
        if (event.touches[index].identifier === _touchId) {
          return;
        }
      }
      _touchId = null;
      _this.isTouching = false;
    }
    if (_this.isTouching && !_this.multiTouch || hitCondition || Interaction.hitIsBound(event.target, _object)) {
      return;
    }
    _this.isTouching = true;
    let x = event.x;
    let y = event.y;
    if (event.changedTouches && !_touchId) {
      x = event.changedTouches[0].clientX;
      y = event.changedTouches[0].clientY;
      _touchId = event.changedTouches[0].identifier;
    }
    if (event.touches && typeof event.touches[0].force == "number") {
      event.force = event.touches[0].force;
    }
    event.x = _this.x = x;
    event.y = _this.y = y;
    _this.hold.x = _this.last.x = x;
    _this.hold.y = _this.last.y = y;
    _this.delta.x = _this.move.x = _this.velocity.x = 0;
    _this.delta.y = _this.move.y = _this.velocity.y = 0;
    _distance = 0;
    _this.events.fire(Interaction.START, event, true);
    _timeDown = _timeMove = Render.TIME;
  }
  function move(event) {
    if (!_this.isTouching && !_this.unlocked) {
      return;
    }
    let now = performance.now();
    if (now - _time < 16) {
      return;
    }
    _time = now;
    let x = event.x;
    let y = event.y;
    if (event.touches) {
      for (let index = 0; index < event.touches.length; index++) {
        let touch = event.touches[index];
        if (touch.identifier == _touchId) {
          x = touch.clientX;
          y = touch.clientY;
        }
      }
    }
    if (_this.isTouching) {
      _this.move.x = x - _this.hold.x;
      _this.move.y = y - _this.hold.y;
    }
    if (event.touches && typeof event.touches[0].force == "number") {
      event.force = event.touches[0].force;
    }
    event.x = _this.x = x;
    event.y = _this.y = y;
    _this.delta.x = x - _this.last.x;
    _this.delta.y = y - _this.last.y;
    _this.last.x = x;
    _this.last.y = y;
    _moved = 0;
    _distance += _this.delta.length();
    let delta = Render.TIME - (_timeMove || Render.TIME);
    _timeMove = Render.TIME;
    if (delta > 0.01) {
      let velocity = _vec2Pool.get();
      velocity.x = Math.abs(_this.delta.x) / delta;
      velocity.y = Math.abs(_this.delta.y) / delta;
      _velocity.push(velocity);
      if (_velocity.length > 5) {
        _vec2Pool.put(_velocity.shift());
      }
    }
    _this.velocity.x = _this.velocity.y = 0;
    for (let index = 0; index < _velocity.length; index++) {
      _this.velocity.x += _velocity[index].x;
      _this.velocity.y += _velocity[index].y;
    }
    _this.velocity.x /= _velocity.length;
    _this.velocity.y /= _velocity.length;
    _this.velocity.x = _this.velocity.x || 0;
    _this.velocity.y = _this.velocity.y || 0;
    _this.events.fire(Interaction.MOVE, event, true);
    if (_this.isTouching) {
      _this.events.fire(Interaction.DRAG, event, true);
    }
  }
  function up(event) {
    if (event && event.changedTouches && event.touches.length) {
      let someTouchIdentified = false;
      for (let index = 0; index < event.changedTouches.length; index++) {
        if (event.changedTouches[index].identifier === _touchId) {
          someTouchIdentified = true;
        }
      }
      if (!someTouchIdentified) {
        return;
      }
    }
    if (!_this.isTouching && !_this.unlocked) {
      return;
    }
    _this.isTouching = false;
    _this.move.x = 0;
    _this.move.y = 0;
    if (Math.max(0.001, Render.TIME - (_timeMove || Render.TIME)) >= 40) {
      _this.delta.x = 0;
      _this.delta.y = 0;
    }
    if (_distance < 20 && Render.TIME - _timeDown < 1000 && !event.isLeaveEvent) {
      _this.events.fire(Interaction.CLICK, event, true);
    }
    _this.events.fire(Interaction.END, event, true);
    _touchId = null;
    if (Device.mobile) {
      _this.velocity.x = _this.velocity.y = 0;
    }
  }
  function leave() {
    if (!_this.ignoreLeave) {
      _this.delta.x = 0;
      _this.delta.y = 0;
      up({
        isLeaveEvent: true
      });
    }
  }
  this.x = 0;
  this.y = 0;
  this.hold = new Vec2();
  this.last = new Vec2();
  this.delta = new Vec2();
  this.move = new Vec2();
  this.velocity = new Vec2();
  this.hitReturn = true;
  (function () {
    if (!_object instanceof HydraObject) {
      throw "Interaction.Input requires a HydraObject";
    }
    (function addHandlers() {
      if (_object == Stage || _object == __window) {
        Interaction.bind("touchstart", down);
      } else {
        _object.bind("touchstart", down);
        Interaction.bindObject(_object);
      }
      Interaction.bind("touchmove", move);
      Interaction.bind("touchend", up);
      Interaction.bind("leave", leave);
    })();
    Render.start(loop);
  })();
  this.onDestroy = function () {
    Interaction.unbind("touchstart", down);
    Interaction.unbind("touchmove", move);
    Interaction.unbind("touchend", up);
    Render.stop(loop);
    Interaction.unbindObject(_object);
    if (_object && _object.unbind) {
      _object.unbind("touchstart", down);
    }
  };
}, () => {
  Namespace(Interaction);
  Interaction.CLICK = "interaction_click";
  Interaction.START = "interaction_start";
  Interaction.MOVE = "interaction_move";
  Interaction.DRAG = "interaction_drag";
  Interaction.END = "interaction_end";
  const _objects = [];
  const _events = {
    touchstart: [],
    touchmove: [],
    touchend: [],
    leave: []
  };
  function touchMove(event) {
    _events.touchmove.forEach(c => c(event));
  }
  function touchStart(event) {
    _events.touchstart.forEach(c => c(event));
  }
  function touchEnd(event) {
    _events.touchend.forEach(c => c(event));
  }
  function leave(event) {
    event.leave = true;
    _events.leave.forEach(c => c(event));
  }
  Hydra.ready(async () => {
    await defer();
    __window.bind("touchstart", touchStart);
    __window.bind("touchmove", touchMove);
    __window.bind("touchend", touchEnd);
    __window.bind("touchcancel", touchEnd);
    __window.bind("contextmenu", touchEnd);
    __window.bind("mouseleave", leave);
    __window.bind("mouseout", leave);
  });
  Interaction.bind = function (evt, callback) {
    _events[evt].push(callback);
  };
  Interaction.unbind = function (evt, callback) {
    _events[evt].remove(callback);
  };
  Interaction.bindObject = function (obj) {
    _objects.push(obj);
  };
  Interaction.unbindObject = function (obj) {
    _objects.remove(obj);
  };
  Interaction.hitIsBound = function (element, boundObj) {
    let obj = element.hydraObject;
    if (!obj) {
      return false;
    }
    while (obj) {
      if (obj != boundObj && _objects.includes(obj)) {
        return true;
      }
      obj = obj._parent;
    }
    return false;
  };
});
Class(function Mouse() {
  Inherit(this, Events);
  const _this = this;
  this.x = 0;
  this.y = 0;
  this.normal = {
    x: 0,
    y: 0
  };
  this.tilt = {
    x: 0,
    y: 0
  };
  this.inverseNormal = {
    x: 0,
    y: 0
  };
  this.resetOnRelease = false;
  const _offset = {
    x: 0,
    y: 0
  };
  function init() {
    _this.x = Stage.width / 2;
    _this.y = Stage.height / 2;
    defer(_ => {
      if (_this.resetOnRelease && Device.mobile) {
        _this.x = Stage.width / 2;
        _this.y = Stage.height / 2;
      }
    });
    _this.input = new Interaction(__window);
    _this.input.unlocked = true;
    _this.events.sub(_this.input, Interaction.START, start);
    _this.events.sub(_this.input, Interaction.MOVE, update);
    _this.events.sub(_this.input, Interaction.END, end);
    _this.hold = _this.input.hold;
    _this.last = _this.input.last;
    _this.delta = _this.input.delta;
    _this.move = _this.input.move;
    _this.velocity = _this.input.velocity;
    defer(() => {
      _this.events.sub(Events.RESIZE, resize);
      resize();
    });
  }
  function start(event) {
    _this.down = true;
    update(event);
  }
  function update(event) {
    if (_this.force) {
      event = _this.force;
    }
    _this.x = event.x;
    _this.y = event.y;
    if (Stage.width && Stage.height) {
      _this.normal.x = event.x / Stage.width - _offset.x;
      _this.normal.y = event.y / Stage.height - _offset.y;
      _this.tilt.x = _this.normal.x * 2 - 1;
      _this.tilt.y = 1 - _this.normal.y * 2;
      _this.inverseNormal.x = _this.normal.x;
      _this.inverseNormal.y = 1 - _this.normal.y;
    }
  }
  function end(event) {
    _this.down = false;
    if (Device.mobile && _this.resetOnRelease) {
      update({
        x: Stage.width / 2,
        y: Stage.height / 2
      });
    }
  }
  function resize() {
    if (Stage.css("top")) {
      _offset.y = Stage.css("top") / Stage.height;
    }
    if (Stage.css("left")) {
      _offset.x = Stage.css("left") / Stage.width;
    }
  }
  Hydra.ready(init);
  _this.update = update;
}, "Static");
Class(function Keyboard() {
  Inherit(this, Component);
  var _this = this;
  function addListeners() {
    __window.keydown(keydown);
    __window.keyup(keyup);
    __window.keypress(keypress);
    window.addEventListener("focus", onFocus);
  }
  function keydown(event) {
    if (!_this.pressing.includes(event.key)) {
      _this.pressing.push(event.key);
    }
    _this.events.fire(_this.DOWN, event);
    if (_this.pressing.length == 2 && _this.pressing.includes("Meta") && _this.pressing.includes("Shift")) {
      _this.pressing.length = 0;
    }
  }
  function keyup(event) {
    _this.pressing.remove(event.key);
    _this.events.fire(_this.UP, event);
  }
  function keypress(event) {
    _this.events.fire(_this.PRESS, event);
  }
  function onFocus() {
    _this.pressing.length = 0;
  }
  this.pressing = [];
  _this.DOWN = "keyboard_down";
  _this.PRESS = "keyboard_press";
  _this.UP = "keyboard_up";
  Hydra.ready(addListeners);
}, "static");
Class(function Mobile() {
  Inherit(this, Component);
  Namespace(this);
  const _this = this;
  var $html;
  var $featureDetects;
  var _is100vh = false;
  function preventNativeScroll(event) {
    if (_this.isAllowNativeScroll) {
      return;
    }
    let target = event.target;
    if (target.closest("label, input, textarea, select, a, button, [contenteditable]")) {
      return;
    }
    let prevent = target.hydraObject;
    while (target.parentNode && prevent) {
      if (target._scrollParent) {
        prevent = false;
      }
      target = target.parentNode;
    }
    if (prevent) {
      event.preventDefault();
    }
  }
  function resize() {
    updateOrientation();
    checkResizeRefresh();
    updateMobileFullscreen();
    if (!_this.isAllowNativeScroll) {
      document.body.scrollTop = 0;
    }
  }
  function updateOrientation() {
    _this.orientation = Stage.width > Stage.height ? "landscape" : "portrait";
    if (_this.orientationSet && (window.Fullscreen?.isOpen || Device.mobile?.pwa) && window.screen && window.screen.orientation) {
      window.screen.orientation.lock(_this.orientationSet);
    }
  }
  Hydra.ready(() => {
    if (Device.mobile) {
      if (Stage.isNormalMobileScroll) {
        _this.isAllowNativeScroll = true;
        _this.isPreventResizeReload = false;
      }
      (function initFeatureDetects() {
        $featureDetects = __body.create("feature-detects");
      })();
      (function addHandlers() {
        _this.events.sub(Events.RESIZE, resize);
        if (!Device.mobile.native && !Stage.isNormalMobileScroll) {
          window.addEventListener("touchstart", preventNativeScroll, {
            passive: false
          });
        }
      })();
      if (Device.mobile?.phone && !Device.mobile.native && !Stage.isNormalMobileScroll) {
        $html = $(document.documentElement);
        let ios = Device.system.browser === "safari";
        if (ios) {
          $html.div.classList.add("ios");
        } else {
          $html.div.classList.add("mob");
        }
        _is100vh = true;
        if (ios) {
          __body.css({
            height: "100%"
          }).div.scrollTop = 0;
        }
        updateMobileFullscreen();
      }
      if (Device.mobile.native) {
        Stage.css({
          width: "100vw",
          height: "100vh"
        });
      }
    }
  });
  const checkResizeRefresh = function () {
    let _lastWidth;
    return function () {
      if (!_this.isPreventResizeReload) {
        if (_lastWidth != Stage.width) {
          _lastWidth = Stage.width;
          if (Device.system.os === "ios" || Device.system.os == "android" && Device.system.version >= 7) {
            if (!!Device.mobile.tablet && !(Math.max(Stage.width, Stage.height) > 800)) {
              window.location.reload();
            }
          }
        }
      }
    };
  }();
  function updateMobileFullscreen() {
    if (!Stage.isNormalMobileScroll && $html) {
      let vh100 = $featureDetects.div.offsetHeight;
      if ($html.div.offsetHeight !== Stage.height) {
        if (Stage.height === vh100) {
          $html.css({
            height: ""
          });
          Stage.css({
            height: "100%"
          });
          _is100vh = true;
        } else {
          $html.css({
            height: Stage.height
          });
          Stage.css({
            height: Stage.height
          });
          _is100vh = false;
        }
      } else if (!_is100vh && Stage.height === vh100) {
        $html.css({
          height: ""
        });
        Stage.css({
          height: "100%"
        });
        _is100vh = true;
      }
    }
  }
  this.vibrate = function (duration) {
    if (navigator.vibrate) {
      navigator.vibrate(duration);
    }
  };
  this.fullscreen = function () {
    if (Device.mobile && !Device.mobile.native && !Device.mobile.pwa && !Dev.emulator) {
      if (!window.Fullscreen) {
        throw "Mobile.fullscreen requires Fullscreen module";
      }
      if (Device.system.os === "android" && !Device.detect("oculus")) {
        __window.bind("touchend", () => {
          Fullscreen.open();
        });
        if (_this.ScreenLock && _this.ScreenLock.isActive) {
          window.onresize();
        }
      }
    }
  };
  this.setOrientation = function (orientation, isForce) {
    if (_this.System && _this.NativeCore.active) {
      return _this.System.orientation = _this.System[orientation.toUpperCase()];
    }
    _this.orientationSet = orientation;
    updateOrientation();
    if (isForce) {
      if (!_this.ScreenLock) {
        throw "Mobile.setOrientation isForce argument requires ScreenLock module";
      }
      if (orientation === "any") {
        _this.ScreenLock.unlock();
      } else {
        _this.ScreenLock.lock();
      }
    }
  };
  this.isKeyboardOpen = function () {
    return Device.mobile && document.activeElement.tagName.toLowerCase().includes(["textarea", "input"]);
  };
  this.allowNativeScroll = function (enabled = true) {
    _this.isAllowNativeScroll = enabled;
    let action = enabled ? "unset" : "";
    [$(document.documentElement), __body, Stage].forEach($el => $el.css({
      touchAction: action,
      MSContentZooming: action,
      MSTouchAction: action
    }));
  };
  this.preventResizeReload = function () {
    _this.isPreventResizeReload = true;
  };
  this._addOverflowScroll = function ($obj) {
    $obj.div._scrollParent = true;
    if (!Device.mobile.native) {
      $obj.div._preventEvent = function (event) {
        event.stopPropagation();
      };
      $obj.bind("touchmove", $obj.div._preventEvent);
    }
  };
  this._removeOverflowScroll = function ($obj) {
    $obj.unbind("touchmove", $obj.div._preventEvent);
  };
  this.get("phone", () => {
    throw "Mobile.phone is removed. Use Device.mobile.phone";
  });
  this.get("tablet", () => {
    throw "Mobile.tablet is removed. Use Device.mobile.tablet";
  });
  this.get("os", () => {
    throw "Mobile.os is removed. Use Device.system.os";
  });
  (function () {
    var _props = ["--safe-area-inset-top", "--safe-area-inset-right", "--safe-area-inset-bottom", "--safe-area-inset-left"];
    function getSafeAreaInset(index) {
      if (!$featureDetects) {
        return 0;
      }
      let style = getComputedStyle($featureDetects.div);
      return parseInt(style.getPropertyValue(_props[index])) || 0;
    }
    _this.getSafeAreaInsets = () => _props.map((_, i) => getSafeAreaInset(i));
    _this.getSafeAreaInsetTop = () => getSafeAreaInset(0);
    _this.getSafeAreaInsetRight = () => getSafeAreaInset(1);
    _this.getSafeAreaInsetBottom = () => getSafeAreaInset(2);
    _this.getSafeAreaInsetLeft = () => getSafeAreaInset(3);
  })();
}, "Static");
Class(function PushState(_isHash) {
  Inherit(this, Component);
  const _this = this;
  let _store;
  let _useInternal;
  let _root = "";
  function getState() {
    if (_useInternal) {
      return new String(_store);
    } else if (_isHash) {
      return String(window.location.hash.slice(3));
    } else {
      return (_root !== "/" && _root !== "" ? location.pathname.split(_root)[1] : location.pathname.slice(1)) || "";
    }
  }
  function handleStateChange(state, forced) {
    if (state === _store && !forced) {
      return;
    }
    if (_this.flag("isInitializingUseInternal")) {
      return;
    }
    if (_this.isLocked && !forced) {
      if (!_store) {
        return;
      }
      if (!_useInternal) {
        if (_isHash) {
          window.location.hash = "!/" + _store;
        } else {
          window.history.pushState(null, null, Utils.addQueryToPath(_root + _store));
        }
      }
      return;
    }
    let prevValue = _store;
    _store = state;
    _this.events.fire(Events.UPDATE, {
      prevValue: prevValue,
      value: state,
      split: state.split("/")
    });
    _this.onStateUpdate?.({
      prevValue: prevValue,
      value: state,
      split: state.split("/")
    });
  }
  if (typeof _isHash != "boolean") {
    _isHash = Hydra.LOCAL || !Device.system.pushstate;
  }
  this.isLocked = false;
  _this.flag("isNotBlocked", true);
  (function addHandlers() {
    if (_isHash) {
      return window.addEventListener("hashchange", () => handleStateChange(getState()), false);
    }
    window.onpopstate = history.onpushstate = () => handleStateChange(getState());
  })();
  _store = getState();
  _this.flag("isInitializing", true);
  deferNextTick(() => {
    _this.flag("isInitializing", false);
  });
  this.getState = this._getState = function () {
    if (Device.mobile.native) {
      return Storage.get("app_state") || "";
    } else {
      return getState();
    }
  };
  this.setRoot = function (root) {
    _root = root.charAt(0) === "/" ? root : "/" + root;
  };
  this.setState = this._setState = async function (state, forced) {
    if (state.charAt(0) == "/") {
      state = state.slice(1);
    }
    _this.events.fire(PushState.SET_STATE);
    await _this.wait("isNotBlocked");
    if (Device.mobile.native) {
      Storage.set("app_state", state);
    }
    if (state !== _store || forced) {
      if (_useInternal) {
        _store = state;
      } else if (_isHash) {
        window.location.hash = "!/" + state;
      } else {
        window.history.pushState(null, null, Utils.addQueryToPath(_root + state));
      }
      if (_this.fireChangeWhenSet) {
        handleStateChange(getState(), forced);
      }
      _store = state;
      return true;
    }
  };
  this.enableBlocker = function () {
    _this.flag("isNotBlocked", false);
  };
  this.disableBlocker = function () {
    _this.flag("isNotBlocked", true);
  };
  this.replaceState = function (state) {
    if (state !== _store) {
      if (_useInternal) {
        _store = state;
      } else if (_isHash) {
        window.location.hash = "!/" + state;
      } else {
        window.history.replaceState(null, null, Utils.addQueryToPath(_root + state));
      }
      if (_this.fireChangeWhenSet) {
        handleStateChange(getState(), true);
      } else {
        _store = state;
      }
    }
  };
  this.setTitle = function (title) {
    document.title = title;
  };
  this.lock = function () {
    this.isLocked = true;
    _this.events.fire(PushState.LOCK);
  };
  this.unlock = function () {
    this.isLocked = false;
    _this.events.fire(PushState.UNLOCK);
  };
  this.useHash = function () {
    _isHash = true;
  };
  this.useInternal = function () {
    if (_this.flag("isInitializing") && _store !== "") {
      _this.flag("isInitializingUseInternal", true);
      _this.replaceState("");
      deferNextTick(() => {
        _this.flag("isInitializingUseInternal", false);
      });
    }
    _useInternal = true;
  };
}, _ => {
  PushState.SET_STATE = "push_state_set_state";
  PushState.LOCK = "push_state_lock";
  PushState.UNLOCK = "push_state_unlock";
});
Class(function Router(_isHash, _rootPath) {
  Inherit(this, PushState, _isHash);
  const _this = this;
  var _debounce;
  var _prevView;
  var _nextView;
  var _404Route;
  var _prevRoute;
  var _callbacks = [];
  var _routesFlattened = [];
  function matchRoute(path) {
    let params;
    const matchedRoute = _routesFlattened.find(route => {
      const result = route.matcher.exec({
        pathname: `/${path}`
      });
      return !!result && !!result.pathname && (params = result.pathname.groups, true);
    });
    return !!matchedRoute && {
      ...matchedRoute.route,
      params: params
    };
  }
  function handleState(event) {
    let value = event?.value;
    let isInit = false;
    if (!value) {
      isInit = true;
      value = _this.getState();
    }
    if (_this.virtualRoutes) {
      return AppState.set("Router/state", String(value), isInit && !value);
    }
    let route = null;
    let cb = null;
    _this.lock();
    _callbacks.forEach(callback => {
      if (!route) {
        route = matchRoute(value);
        cb = callback;
      }
    });
    if (route && route.redirect) {
      let redirectedRoute = matchRoute(route.redirect);
      if (redirectedRoute) {
        if (route.updateURL) {
          _this.unlock();
          _this.setState(route.redirect);
          return;
        }
        route = redirectedRoute;
      }
    }
    if (!route) {
      value = "404";
      route = _404Route;
    }
    AppState.set("Router/state", String(value));
    AppState.set("Router/route", route);
    (async function doRoute(route, path, callback) {
      _nextView = route?.view;
      if (_nextView?.charAt?.(0) == "$") {
        let ref = _nextView.slice(1);
        if (_this[ref]) {
          _nextView = _this[ref];
        } else {
          for (let key in _this.classes) {
            let obj = _this.classes[key];
            if (obj.ref == ref) {
              obj.force();
            }
            _nextView = _this[ref];
          }
        }
        if (_nextView) {
          _nextView.visible = true;
        }
      }
      let params = null;
      await callback?.(_prevView, _nextView, path, route.params, route);
      await _nextView?.onRouteChange?.({
        params: params,
        path: path,
        name: route.name,
        children: route.children,
        meta: route.meta
      });
      _prevView = _nextView;
      AppState.set("Router/previous", _prevRoute?.path);
      AppState.set("Router/previousRoute", _prevRoute);
      _this.currentRoute = {
        ...route,
        params: params
      };
      _this.unlock();
      _prevRoute = route;
    })(route, value, cb);
  }
  function handleInstanceReloaded({
    oldInstance: oldInstance,
    newInstance: newInstance
  }) {
    if (_prevView === oldInstance) {
      _prevView = newInstance;
    }
  }
  function addChildrenRoutes(element, parentPath) {
    if (element.children && element.children.length) {
      element.children.forEach(child => {
        const path = `${parentPath}/${child.path}`;
        _routesFlattened.push({
          path: `${parentPath}/${child.path}`,
          route: child,
          matcher: new URLPattern({
            pathname: path
          })
        });
        addChildrenRoutes(child, path);
      });
    }
  }
  _this.currentRoute = null;
  _this.fireChangeWhenSet = true;
  (function setRootPath(val) {
    let rootPath;
    rootPath = typeof _rootPath == "string" ? _rootPath : Hydra.LOCAL ? "" : "/";
    _this.setRoot(rootPath);
  })();
  (function initEvents() {
    _this.events.sub(_this, Events.UPDATE, handleState);
    _this.events.sub(Component.HMR_INSTANCE_RELOADED, handleInstanceReloaded);
  })();
  this._initFragRoutes = function (array) {
    array.forEach(obj => {
      obj.view &&= _this[obj.view.slice(1)];
      if (obj.lazyView) {
        obj.view = obj.lazyView;
      }
    });
    this.registerRoutes(_this.onRouteChange, array);
  };
  this.registerRoutes = function (callback, list) {
    list.forEach(element => {
      if (element.path.startsWith("/")) {
        throw new Error("router paths should not start with /");
      }
      if (element.redirect && element.redirect.startsWith("/")) {
        throw new Error("redirect paths must not start with /");
      }
      const path = `/${element.path}`;
      _routesFlattened.push({
        path: path,
        route: element,
        matcher: new URLPattern({
          pathname: path
        })
      });
      addChildrenRoutes(element, path);
      if (element.path === "404") {
        _404Route = element;
      }
    });
    if (!_404Route) {
      throw new Error("Error: no 404 route defined.  Please define a route whos path is \"404\" ");
    }
    _callbacks.push(callback);
    clearTimeout(_debounce);
    _debounce = _this.delayedCall(handleState, 1);
  };
  this.navigate = function (path) {
    if (!_this.isLocked) {
      if (path.startsWith("/")) {
        path = path.substring(1);
      }
      Utils.debounce(() => {
        _this.setState(path);
      }, 10);
    }
  };
  this.replace = function (path) {
    if (path.startsWith("/")) {
      path = path.substring(1);
    }
    Utils.debounce(() => {
      _this.replaceState(path);
    }, 10);
  };
});
(() => {
  "use strict";

  var t = /[$_\p{ID_Start}]/u;
  var e = /[$_\u200C\u200D\p{ID_Continue}]/u;
  function n(target, e) {
    return (e ? /^[\x00-\xFF]*$/ : /^[\x00-\x7F]*$/).test(target);
  }
  function s(s, r = false) {
    const i = [];
    let a = 0;
    while (a < s.length) {
      const o = s[a];
      const h = function (target) {
        if (!r) {
          throw new TypeError(target);
        }
        i.push({
          type: "INVALID_CHAR",
          index: a,
          value: s[a++]
        });
      };
      if (o !== "*") {
        if (o !== "+" && o !== "?") {
          if (o !== "\\") {
            if (o !== "{") {
              if (o !== "}") {
                if (o !== ":") {
                  if (o !== "(") {
                    i.push({
                      type: "CHAR",
                      index: a,
                      value: s[a++]
                    });
                  } else {
                    let t = 1;
                    let e = "";
                    let r = a + 1;
                    let o = false;
                    if (s[r] === "?") {
                      h(`Pattern cannot start with "?" at ${r}`);
                      continue;
                    }
                    while (r < s.length) {
                      if (!n(s[r], false)) {
                        h(`Invalid character '${s[r]}' at ${r}.`);
                        o = true;
                        break;
                      }
                      if (s[r] !== "\\") {
                        if (s[r] === ")") {
                          t--;
                          if (t === 0) {
                            r++;
                            break;
                          }
                        } else if (s[r] === "(" && (t++, s[r + 1] !== "?")) {
                          h(`Capturing groups are not allowed at ${r}`);
                          o = true;
                          break;
                        }
                        e += s[r++];
                      } else {
                        e += s[r++] + s[r++];
                      }
                    }
                    if (o) {
                      continue;
                    }
                    if (t) {
                      h(`Unbalanced pattern at ${a}`);
                      continue;
                    }
                    if (!e) {
                      h(`Missing pattern at ${a}`);
                      continue;
                    }
                    i.push({
                      type: "PATTERN",
                      index: a,
                      value: e
                    });
                    a = r;
                  }
                } else {
                  let n = "";
                  let r = a + 1;
                  while (r < s.length) {
                    const i = s.substr(r, 1);
                    if ((r !== a + 1 || !t.test(i)) && (r === a + 1 || !e.test(i))) {
                      break;
                    }
                    n += s[r++];
                  }
                  if (!n) {
                    h(`Missing parameter name at ${a}`);
                    continue;
                  }
                  i.push({
                    type: "NAME",
                    index: a,
                    value: n
                  });
                  a = r;
                }
              } else {
                i.push({
                  type: "CLOSE",
                  index: a,
                  value: s[a++]
                });
              }
            } else {
              i.push({
                type: "OPEN",
                index: a,
                value: s[a++]
              });
            }
          } else {
            i.push({
              type: "ESCAPED_CHAR",
              index: a++,
              value: s[a++]
            });
          }
        } else {
          i.push({
            type: "MODIFIER",
            index: a,
            value: s[a++]
          });
        }
      } else {
        i.push({
          type: "ASTERISK",
          index: a,
          value: s[a++]
        });
      }
    }
    i.push({
      type: "END",
      index: a,
      value: ""
    });
    return i;
  }
  function r(target, e = {}) {
    const n = s(target);
    const {
      prefixes: r = "./"
    } = e;
    const a = `[^${i(e.delimiter || "/#?")}]+?`;
    const o = [];
    let h = 0;
    let p = 0;
    let c = "";
    let u = new Set();
    const f = target => {
      if (p < n.length && n[p].type === target) {
        return n[p++].value;
      }
    };
    const l = () => f("MODIFIER") || f("ASTERISK");
    const m = target => {
      const e = f(target);
      if (e !== undefined) {
        return e;
      }
      const {
        type: s,
        index: r
      } = n[p];
      throw new TypeError(`Unexpected ${s} at ${r}, expected ${target}`);
    };
    const d = () => {
      let t;
      let e = "";
      while (t = f("CHAR") || f("ESCAPED_CHAR")) {
        e += t;
      }
      return e;
    };
    const g = e.encodePart || (target => target);
    while (p < n.length) {
      const t = f("CHAR");
      const e = f("NAME");
      let n = f("PATTERN");
      if (!e && !n && !!f("ASTERISK")) {
        n = ".*";
      }
      if (e || n) {
        let s = t || "";
        if (r.indexOf(s) === -1) {
          c += s;
          s = "";
        }
        if (c) {
          o.push(g(c));
          c = "";
        }
        const i = e || h++;
        if (u.has(i)) {
          throw new TypeError(`Duplicate name '${i}'.`);
        }
        u.add(i);
        o.push({
          name: i,
          prefix: g(s),
          suffix: "",
          pattern: n || a,
          modifier: l() || ""
        });
        continue;
      }
      const s = t || f("ESCAPED_CHAR");
      if (s) {
        c += s;
      } else if (f("OPEN")) {
        const t = d();
        const e = f("NAME") || "";
        let n = f("PATTERN") || "";
        if (!e && !n && !!f("ASTERISK")) {
          n = ".*";
        }
        const s = d();
        m("CLOSE");
        const r = l() || "";
        if (!e && !n && !r) {
          c += t;
          continue;
        }
        if (!e && !n && !t) {
          continue;
        }
        if (c) {
          o.push(g(c));
          c = "";
        }
        o.push({
          name: e || (n ? h++ : ""),
          pattern: e && !n ? a : n,
          prefix: g(t),
          suffix: g(s),
          modifier: r
        });
      } else {
        if (c) {
          o.push(g(c));
          c = "";
        }
        m("END");
      }
    }
    return o;
  }
  function i(target) {
    return target.replace(/([.+*?^${}()[\]|/\\])/g, "\\$1");
  }
  function a(target) {
    if (target && target.sensitive) {
      return "u";
    } else {
      return "ui";
    }
  }
  function o(target, e, n = {}) {
    const {
      strict: s = false,
      start: r = true,
      end: o = true,
      encode: h = target => target
    } = n;
    const p = `[${i(n.endsWith || "")}]|$`;
    const c = `[${i(n.delimiter || "/#?")}]`;
    let u = r ? "^" : "";
    for (const n of target) {
      if (typeof n == "string") {
        u += i(h(n));
      } else {
        const t = i(h(n.prefix));
        const s = i(h(n.suffix));
        if (n.pattern) {
          if (e) {
            e.push(n);
          }
          if (t || s) {
            if (n.modifier === "+" || n.modifier === "*") {
              const e = n.modifier === "*" ? "?" : "";
              u += `(?:${t}((?:${n.pattern})(?:${s}${t}(?:${n.pattern}))*)${s})${e}`;
            } else {
              u += `(?:${t}(${n.pattern})${s})${n.modifier}`;
            }
          } else if (n.modifier === "+" || n.modifier === "*") {
            u += `((?:${n.pattern})${n.modifier})`;
          } else {
            u += `(${n.pattern})${n.modifier}`;
          }
        } else {
          u += `(?:${t}${s})${n.modifier}`;
        }
      }
    }
    if (o) {
      if (!s) {
        u += `${c}?`;
      }
      u += n.endsWith ? `(?=${p})` : "$";
    } else {
      const e = target[target.length - 1];
      const n = typeof e == "string" ? c.indexOf(e[e.length - 1]) > -1 : e === undefined;
      if (!s) {
        u += `(?:${c}(?=${p}))?`;
      }
      if (!n) {
        u += `(?=${c}|${p})`;
      }
    }
    return new RegExp(u, a(n));
  }
  function h(target, e, n) {
    if (target instanceof RegExp) {
      return function (target, e) {
        if (!e) {
          return target;
        }
        const n = /\((?:\?<(.*?)>)?(?!\?)/g;
        let s = 0;
        let r = n.exec(target.source);
        while (r) {
          e.push({
            name: r[1] || s++,
            prefix: "",
            suffix: "",
            modifier: "",
            pattern: ""
          });
          r = n.exec(target.source);
        }
        return target;
      }(target, e);
    } else if (Array.isArray(target)) {
      return function (target, e, n) {
        const s = target.map(target => h(target, e, n).source);
        return new RegExp(`(?:${s.join("|")})`, a(n));
      }(target, e, n);
    } else {
      return function (target, e, n) {
        return o(r(target, n), e, n);
      }(target, e, n);
    }
  }
  var p = {
    delimiter: "",
    prefixes: "",
    sensitive: true,
    strict: true
  };
  var c = {
    delimiter: ".",
    prefixes: "",
    sensitive: true,
    strict: true
  };
  var u = {
    delimiter: "/",
    prefixes: "/",
    sensitive: true,
    strict: true
  };
  function f(target, e) {
    if (target.startsWith(e)) {
      return target.substring(e.length, target.length);
    } else {
      return target;
    }
  }
  function l(target) {
    return !!target && !(target.length < 2) && (target[0] === "[" || (target[0] === "\\" || target[0] === "{") && target[1] === "[");
  }
  var m = ["ftp", "file", "http", "https", "ws", "wss"];
  function d(target) {
    if (!target) {
      return true;
    }
    for (const e of m) {
      if (target.test(e)) {
        return true;
      }
    }
    return false;
  }
  function g(target) {
    switch (target) {
      case "ws":
      case "http":
        return "80";
      case "wws":
      case "https":
        return "443";
      case "ftp":
        return "21";
      default:
        return "";
    }
  }
  function x(target) {
    if (target === "") {
      return target;
    }
    if (/^[-+.A-Za-z0-9]*$/.test(target)) {
      return target.toLowerCase();
    }
    throw new TypeError(`Invalid protocol '${target}'.`);
  }
  function S(target) {
    if (target === "") {
      return target;
    }
    const e = new URL("https://example.com");
    e.username = target;
    return e.username;
  }
  function w(target) {
    if (target === "") {
      return target;
    }
    const e = new URL("https://example.com");
    e.password = target;
    return e.password;
  }
  function k(target) {
    if (target === "") {
      return target;
    }
    if (/[\t\n\r #%/:<>?@[\]^\\|]/g.test(target)) {
      throw new TypeError(`Invalid hostname '${target}'`);
    }
    const e = new URL("https://example.com");
    e.hostname = target;
    return e.hostname;
  }
  function y(target) {
    if (target === "") {
      return target;
    }
    if (/[^0-9a-fA-F[\]:]/g.test(target)) {
      throw new TypeError(`Invalid IPv6 hostname '${target}'`);
    }
    return target.toLowerCase();
  }
  function P(target) {
    if (target === "") {
      return target;
    }
    if (/^[0-9]*$/.test(target) && parseInt(target) <= 65535) {
      return target;
    }
    throw new TypeError(`Invalid port '${target}'.`);
  }
  function R(target) {
    if (target === "") {
      return target;
    }
    const e = new URL("https://example.com");
    e.pathname = target[0] !== "/" ? "/-" + target : target;
    if (target[0] !== "/") {
      return e.pathname.substring(2, e.pathname.length);
    } else {
      return e.pathname;
    }
  }
  function b(target) {
    if (target === "") {
      return target;
    } else {
      return new URL(`data:${target}`).pathname;
    }
  }
  function $(target) {
    if (target === "") {
      return target;
    }
    const e = new URL("https://example.com");
    e.search = target;
    return e.search.substring(1, e.search.length);
  }
  function I(target) {
    if (target === "") {
      return target;
    }
    const e = new URL("https://example.com");
    e.hash = target;
    return e.hash.substring(1, e.hash.length);
  }
  var C = ["protocol", "username", "password", "hostname", "port", "pathname", "search", "hash"];
  var E = "*";
  function L(target, e) {
    if (typeof target != "string") {
      throw new TypeError("parameter 1 is not of type 'string'.");
    }
    const n = new URL(target, e);
    return {
      protocol: n.protocol.substring(0, n.protocol.length - 1),
      username: n.username,
      password: n.password,
      hostname: n.hostname,
      port: n.port,
      pathname: n.pathname,
      search: n.search != "" ? n.search.substring(1, n.search.length) : undefined,
      hash: n.hash != "" ? n.hash.substring(1, n.hash.length) : undefined
    };
  }
  function v(target, e, n) {
    let s;
    if (typeof e.baseURL == "string") {
      try {
        s = new URL(e.baseURL);
        target.protocol = s.protocol ? s.protocol.substring(0, s.protocol.length - 1) : "";
        target.username = s.username;
        target.password = s.password;
        target.hostname = s.hostname;
        target.port = s.port;
        target.pathname = s.pathname;
        target.search = s.search ? s.search.substring(1, s.search.length) : "";
        target.hash = s.hash ? s.hash.substring(1, s.hash.length) : "";
      } catch {
        throw new TypeError(`invalid baseURL '${e.baseURL}'.`);
      }
    }
    if (typeof e.protocol == "string") {
      target.protocol = function (target, e) {
        var n;
        target = (n = target).endsWith(":") ? n.substr(0, n.length - 1) : n;
        if (e || target === "") {
          return target;
        } else {
          return x(target);
        }
      }(e.protocol, n);
    }
    if (typeof e.username == "string") {
      target.username = function (target, e) {
        if (e || target === "") {
          return target;
        }
        const n = new URL("https://example.com");
        n.username = target;
        return n.username;
      }(e.username, n);
    }
    if (typeof e.password == "string") {
      target.password = function (target, e) {
        if (e || target === "") {
          return target;
        }
        const n = new URL("https://example.com");
        n.password = target;
        return n.password;
      }(e.password, n);
    }
    if (typeof e.hostname == "string") {
      target.hostname = function (target, e) {
        if (e || target === "") {
          return target;
        } else if (l(target)) {
          return y(target);
        } else {
          return k(target);
        }
      }(e.hostname, n);
    }
    if (typeof e.port == "string") {
      target.port = function (target, e, n) {
        if (g(e) === target) {
          target = "";
        }
        if (n || target === "") {
          return target;
        } else {
          return P(target);
        }
      }(e.port, target.protocol, n);
    }
    if (typeof e.pathname == "string") {
      target.pathname = e.pathname;
      if (s && !function (target, e) {
        return !!target.length && (target[0] === "/" || !!e && !(target.length < 2) && (target[0] == "\\" || target[0] == "{") && target[1] == "/");
      }(target.pathname, n)) {
        const e = s.pathname.lastIndexOf("/");
        if (e >= 0) {
          target.pathname = s.pathname.substring(0, e + 1) + target.pathname;
        }
      }
      target.pathname = function (target, e, n) {
        if (n || target === "") {
          return target;
        }
        if (e && !m.includes(e)) {
          return new URL(`${e}:${target}`).pathname;
        }
        const s = target[0] == "/";
        target = new URL(s ? target : "/-" + target, "https://example.com").pathname;
        if (!s) {
          target = target.substring(2, target.length);
        }
        return target;
      }(target.pathname, target.protocol, n);
    }
    if (typeof e.search == "string") {
      target.search = function (target, e) {
        target = f(target, "?");
        if (e || target === "") {
          return target;
        }
        const n = new URL("https://example.com");
        n.search = target;
        if (n.search) {
          return n.search.substring(1, n.search.length);
        } else {
          return "";
        }
      }(e.search, n);
    }
    if (typeof e.hash == "string") {
      target.hash = function (target, e) {
        target = f(target, "#");
        if (e || target === "") {
          return target;
        }
        const n = new URL("https://example.com");
        n.hash = target;
        if (n.hash) {
          return n.hash.substring(1, n.hash.length);
        } else {
          return "";
        }
      }(e.hash, n);
    }
    return target;
  }
  function A(target) {
    return target.replace(/([+*?:{}()\\])/g, "\\$1");
  }
  function T(target, e) {
    const n = `[^${s = e.delimiter || "/#?", s.replace(/([.+*?^${}()[\]|/\\])/g, "\\$1")}]+?`;
    var s;
    const r = /[$_\u200C\u200D\p{ID_Continue}]/u;
    let i = "";
    for (let s = 0; s < target.length; ++s) {
      const a = target[s];
      const o = s > 0 ? target[s - 1] : null;
      const h = s < target.length - 1 ? target[s + 1] : null;
      if (typeof a == "string") {
        i += A(a);
        continue;
      }
      if (a.pattern === "") {
        if (a.modifier === "") {
          i += A(a.prefix);
          continue;
        }
        i += `{${A(a.prefix)}}${a.modifier}`;
        continue;
      }
      const p = typeof a.name != "number";
      const c = e.prefixes !== undefined ? e.prefixes : "./";
      let u = a.suffix !== "" || a.prefix !== "" && (a.prefix.length !== 1 || !c.includes(a.prefix));
      if (!u && p && a.pattern === n && a.modifier === "" && h && !h.prefix && !h.suffix) {
        if (typeof h == "string") {
          const t = h.length > 0 ? h[0] : "";
          u = r.test(t);
        } else {
          u = typeof h.name == "number";
        }
      }
      if (!u && a.prefix === "" && o && typeof o == "string" && o.length > 0) {
        const t = o[o.length - 1];
        u = c.includes(t);
      }
      if (u) {
        i += "{";
      }
      i += A(a.prefix);
      if (p) {
        i += `:${a.name}`;
      }
      if (a.pattern === ".*") {
        if (p || o && typeof o != "string" && !o.modifier && !u && a.prefix === "") {
          i += "(.*)";
        } else {
          i += "*";
        }
      } else if (a.pattern === n) {
        if (!p) {
          i += `(${n})`;
        }
      } else {
        i += `(${a.pattern})`;
      }
      if (a.pattern === n && p && a.suffix !== "" && r.test(a.suffix[0])) {
        i += "\\";
      }
      i += A(a.suffix);
      if (u) {
        i += "}";
      }
      i += a.modifier;
    }
    return i;
  }
  var U = class {
    constructor(t = {}, e) {
      this.regexp = {};
      this.keys = {};
      this.component_pattern = {};
      try {
        if (typeof t == "string") {
          const n = new class {
            constructor(target) {
              this.tokenList = [];
              this.internalResult = {};
              this.tokenIndex = 0;
              this.tokenIncrement = 1;
              this.componentStart = 0;
              this.state = 0;
              this.groupDepth = 0;
              this.hostnameIPv6BracketDepth = 0;
              this.shouldTreatAsStandardURL = false;
              this.input = target;
            }
            get result() {
              return this.internalResult;
            }
            parse() {
              for (this.tokenList = s(this.input, true); this.tokenIndex < this.tokenList.length; this.tokenIndex += this.tokenIncrement) {
                this.tokenIncrement = 1;
                if (this.tokenList[this.tokenIndex].type === "END") {
                  if (this.state === 0) {
                    this.rewind();
                    if (this.isHashPrefix()) {
                      this.changeState(9, 1);
                    } else if (this.isSearchPrefix()) {
                      this.changeState(8, 1);
                      this.internalResult.hash = "";
                    } else {
                      this.changeState(7, 0);
                      this.internalResult.search = "";
                      this.internalResult.hash = "";
                    }
                    continue;
                  }
                  if (this.state === 2) {
                    this.rewindAndSetState(5);
                    continue;
                  }
                  this.changeState(10, 0);
                  break;
                }
                if (this.groupDepth > 0) {
                  if (!this.isGroupClose()) {
                    continue;
                  }
                  this.groupDepth -= 1;
                }
                if (this.isGroupOpen()) {
                  this.groupDepth += 1;
                } else {
                  switch (this.state) {
                    case 0:
                      if (this.isProtocolSuffix()) {
                        this.internalResult.username = "";
                        this.internalResult.password = "";
                        this.internalResult.hostname = "";
                        this.internalResult.port = "";
                        this.internalResult.pathname = "";
                        this.internalResult.search = "";
                        this.internalResult.hash = "";
                        this.rewindAndSetState(1);
                      }
                      break;
                    case 1:
                      if (this.isProtocolSuffix()) {
                        this.computeShouldTreatAsStandardURL();
                        let t = 7;
                        let e = 1;
                        if (this.shouldTreatAsStandardURL) {
                          this.internalResult.pathname = "/";
                        }
                        if (this.nextIsAuthoritySlashes()) {
                          t = 2;
                          e = 3;
                        } else if (this.shouldTreatAsStandardURL) {
                          t = 2;
                        }
                        this.changeState(t, e);
                      }
                      break;
                    case 2:
                      if (this.isIdentityTerminator()) {
                        this.rewindAndSetState(3);
                      } else if (this.isPathnameStart() || this.isSearchPrefix() || this.isHashPrefix()) {
                        this.rewindAndSetState(5);
                      }
                      break;
                    case 3:
                      if (this.isPasswordPrefix()) {
                        this.changeState(4, 1);
                      } else if (this.isIdentityTerminator()) {
                        this.changeState(5, 1);
                      }
                      break;
                    case 4:
                      if (this.isIdentityTerminator()) {
                        this.changeState(5, 1);
                      }
                      break;
                    case 5:
                      if (this.isIPv6Open()) {
                        this.hostnameIPv6BracketDepth += 1;
                      } else if (this.isIPv6Close()) {
                        this.hostnameIPv6BracketDepth -= 1;
                      }
                      if (this.isPortPrefix() && !this.hostnameIPv6BracketDepth) {
                        this.changeState(6, 1);
                      } else if (this.isPathnameStart()) {
                        this.changeState(7, 0);
                      } else if (this.isSearchPrefix()) {
                        this.changeState(8, 1);
                      } else if (this.isHashPrefix()) {
                        this.changeState(9, 1);
                      }
                      break;
                    case 6:
                      if (this.isPathnameStart()) {
                        this.changeState(7, 0);
                      } else if (this.isSearchPrefix()) {
                        this.changeState(8, 1);
                      } else if (this.isHashPrefix()) {
                        this.changeState(9, 1);
                      }
                      break;
                    case 7:
                      if (this.isSearchPrefix()) {
                        this.changeState(8, 1);
                      } else if (this.isHashPrefix()) {
                        this.changeState(9, 1);
                      }
                      break;
                    case 8:
                      if (this.isHashPrefix()) {
                        this.changeState(9, 1);
                      }
                  }
                }
              }
            }
            changeState(target, e) {
              switch (this.state) {
                case 0:
                case 2:
                case 10:
                  break;
                case 1:
                  this.internalResult.protocol = this.makeComponentString();
                  break;
                case 3:
                  this.internalResult.username = this.makeComponentString();
                  break;
                case 4:
                  this.internalResult.password = this.makeComponentString();
                  break;
                case 5:
                  this.internalResult.hostname = this.makeComponentString();
                  break;
                case 6:
                  this.internalResult.port = this.makeComponentString();
                  break;
                case 7:
                  this.internalResult.pathname = this.makeComponentString();
                  break;
                case 8:
                  this.internalResult.search = this.makeComponentString();
                  break;
                case 9:
                  this.internalResult.hash = this.makeComponentString();
              }
              this.changeStateWithoutSettingComponent(target, e);
            }
            changeStateWithoutSettingComponent(target, e) {
              this.state = target;
              this.componentStart = this.tokenIndex + e;
              this.tokenIndex += e;
              this.tokenIncrement = 0;
            }
            rewind() {
              this.tokenIndex = this.componentStart;
              this.tokenIncrement = 0;
            }
            rewindAndSetState(target) {
              this.rewind();
              this.state = target;
            }
            safeToken(target) {
              if (target < 0) {
                target = this.tokenList.length - target;
              }
              if (target < this.tokenList.length) {
                return this.tokenList[target];
              } else {
                return this.tokenList[this.tokenList.length - 1];
              }
            }
            isNonSpecialPatternChar(target, e) {
              const n = this.safeToken(target);
              return n.value === e && (n.type === "CHAR" || n.type === "ESCAPED_CHAR" || n.type === "INVALID_CHAR");
            }
            isProtocolSuffix() {
              return this.isNonSpecialPatternChar(this.tokenIndex, ":");
            }
            nextIsAuthoritySlashes() {
              return this.isNonSpecialPatternChar(this.tokenIndex + 1, "/") && this.isNonSpecialPatternChar(this.tokenIndex + 2, "/");
            }
            isIdentityTerminator() {
              return this.isNonSpecialPatternChar(this.tokenIndex, "@");
            }
            isPasswordPrefix() {
              return this.isNonSpecialPatternChar(this.tokenIndex, ":");
            }
            isPortPrefix() {
              return this.isNonSpecialPatternChar(this.tokenIndex, ":");
            }
            isPathnameStart() {
              return this.isNonSpecialPatternChar(this.tokenIndex, "/");
            }
            isSearchPrefix() {
              if (this.isNonSpecialPatternChar(this.tokenIndex, "?")) {
                return true;
              }
              if (this.tokenList[this.tokenIndex].value !== "?") {
                return false;
              }
              const t = this.safeToken(this.tokenIndex - 1);
              return t.type !== "NAME" && t.type !== "PATTERN" && t.type !== "CLOSE" && t.type !== "ASTERISK";
            }
            isHashPrefix() {
              return this.isNonSpecialPatternChar(this.tokenIndex, "#");
            }
            isGroupOpen() {
              return this.tokenList[this.tokenIndex].type == "OPEN";
            }
            isGroupClose() {
              return this.tokenList[this.tokenIndex].type == "CLOSE";
            }
            isIPv6Open() {
              return this.isNonSpecialPatternChar(this.tokenIndex, "[");
            }
            isIPv6Close() {
              return this.isNonSpecialPatternChar(this.tokenIndex, "]");
            }
            makeComponentString() {
              const t = this.tokenList[this.tokenIndex];
              const e = this.safeToken(this.componentStart).index;
              return this.input.substring(e, t.index);
            }
            computeShouldTreatAsStandardURL() {
              const t = {};
              Object.assign(t, p);
              t.encodePart = x;
              const e = h(this.makeComponentString(), undefined, t);
              this.shouldTreatAsStandardURL = d(e);
            }
          }(t);
          n.parse();
          t = n.result;
          if (e) {
            if (typeof e != "string") {
              throw new TypeError("'baseURL' parameter is not of type 'string'.");
            }
            t.baseURL = e;
          } else if (typeof t.protocol != "string") {
            throw new TypeError("A base URL must be provided for a relative constructor string.");
          }
        } else if (e) {
          throw new TypeError("parameter 1 is not of type 'string'.");
        }
        if (!t || typeof t != "object") {
          throw new TypeError("parameter 1 is not of type 'string' and cannot convert to dictionary.");
        }
        const n = {
          pathname: E,
          protocol: E,
          username: E,
          password: E,
          hostname: E,
          port: E,
          search: E,
          hash: E
        };
        let i;
        this.pattern = v(n, t, true);
        if (g(this.pattern.protocol) === this.pattern.port) {
          this.pattern.port = "";
        }
        for (i of C) {
          if (!(i in this.pattern)) {
            continue;
          }
          const t = {};
          const e = this.pattern[i];
          this.keys[i] = [];
          switch (i) {
            case "protocol":
              Object.assign(t, p);
              t.encodePart = x;
              break;
            case "username":
              Object.assign(t, p);
              t.encodePart = S;
              break;
            case "password":
              Object.assign(t, p);
              t.encodePart = w;
              break;
            case "hostname":
              Object.assign(t, c);
              if (l(e)) {
                t.encodePart = y;
              } else {
                t.encodePart = k;
              }
              break;
            case "port":
              Object.assign(t, p);
              t.encodePart = P;
              break;
            case "pathname":
              if (d(this.regexp.protocol)) {
                Object.assign(t, u);
                t.encodePart = R;
              } else {
                Object.assign(t, p);
                t.encodePart = b;
              }
              break;
            case "search":
              Object.assign(t, p);
              t.encodePart = $;
              break;
            case "hash":
              Object.assign(t, p);
              t.encodePart = I;
          }
          try {
            const n = r(e, t);
            this.regexp[i] = o(n, this.keys[i], t);
            this.component_pattern[i] = T(n, t);
          } catch {
            throw new TypeError(`invalid ${i} pattern '${this.pattern[i]}'.`);
          }
        }
      } catch (t) {
        throw new TypeError(`Failed to construct 'URLPattern': ${t.message}`);
      }
    }
    test(t = {}, e) {
      let n;
      let s = {
        pathname: "",
        protocol: "",
        username: "",
        password: "",
        hostname: "",
        port: "",
        search: "",
        hash: ""
      };
      if (typeof t != "string" && e) {
        throw new TypeError("parameter 1 is not of type 'string'.");
      }
      if (t === undefined) {
        return false;
      }
      try {
        s = v(s, typeof t == "object" ? t : L(t, e), false);
      } catch (t) {
        return false;
      }
      for (n in this.pattern) {
        if (!this.regexp[n].exec(s[n])) {
          return false;
        }
      }
      return true;
    }
    exec(t = {}, e) {
      let n = {
        pathname: "",
        protocol: "",
        username: "",
        password: "",
        hostname: "",
        port: "",
        search: "",
        hash: ""
      };
      if (typeof t != "string" && e) {
        throw new TypeError("parameter 1 is not of type 'string'.");
      }
      if (t === undefined) {
        return;
      }
      try {
        n = v(n, typeof t == "object" ? t : L(t, e), false);
      } catch (t) {
        return null;
      }
      let s;
      let r = {
        inputs: e ? [t, e] : [t]
      };
      for (s in this.pattern) {
        let t = this.regexp[s].exec(n[s]);
        if (!t) {
          return null;
        }
        let e = {};
        for (let [n, r] of this.keys[s].entries()) {
          if (typeof r.name == "string" || typeof r.name == "number") {
            let s = t[n + 1];
            e[r.name] = s;
          }
        }
        r[s] = {
          input: n[s] || "",
          groups: e
        };
      }
      return r;
    }
    get protocol() {
      return this.component_pattern.protocol;
    }
    get username() {
      return this.component_pattern.username;
    }
    get password() {
      return this.component_pattern.password;
    }
    get hostname() {
      return this.component_pattern.hostname;
    }
    get port() {
      return this.component_pattern.port;
    }
    get pathname() {
      return this.component_pattern.pathname;
    }
    get search() {
      return this.component_pattern.search;
    }
    get hash() {
      return this.component_pattern.hash;
    }
  };
  globalThis.URLPattern ||= U;
  window.URLPattern = U;
})();
{
  var iGLUI;
  Class(function AppState(_default) {
    this.map = new Map();
    this.bindings = new Map();
    if (_default) {
      this.setAll(_default);
    }
    const prototype = AppState.prototype;
    if (prototype.set === undefined) {
      prototype.set = function (key, value, force) {
        if (this.readonly) {
          return console.warn("This AppState is locked and can not make changes");
        }
        this.map.set(key, value);
        if (this.onUpdate) {
          this.onUpdate(key, value);
        }
        let array = this.bindings.get(key);
        if (array) {
          let len = array.length;
          for (let index = 0; index < len; index++) {
            let b = array[index];
            if (b && b.update) {
              b.update(key, value, force);
            } else {
              array.splice(index, 1);
              index -= 1;
              len = array.length;
            }
          }
        }
      };
      prototype.get = function (key) {
        return this.map.get(key);
      };
      prototype.getMap = function () {
        return this.map;
      };
      prototype.toJSON = function () {
        return Object.fromEntries(this.map);
      };
      prototype.bind = function (keys, ...rest) {
        const _this = this;
        if (!rest.length) {
          return {
            state: _this,
            key: keys
          };
        }
        if (!Array.isArray(keys)) {
          keys = [keys];
        }
        const obj = rest.length === 1 ? rest[0] : rest;
        let binding = new StateBinding(keys, obj, this);
        keys.forEach(key => {
          if (_this.bindings.has(key)) {
            _this.bindings.get(key).push(binding);
          } else {
            _this.bindings.set(key, [binding]);
          }
          let value = _this.map.get(key);
          if (value !== undefined) {
            binding.update(key, value);
          }
        });
        return binding;
      };
      prototype.createLocal = function (obj, fixProps) {
        if (fixProps) {
          for (let key in obj) {
            let val = obj[key];
            if (val === "true") {
              obj[key] = true;
            }
            if (val === "false") {
              obj[key] = false;
            }
            if (!isNaN(val)) {
              obj[key] = Number(val);
            }
          }
        }
        let appState = new AppState(obj);
        return new Proxy(appState, {
          set: (target, property = "", value) => {
            if (property.includes(["origin", "onUpdate"])) {
              appState[property] = value;
            } else {
              appState.set(property, value);
            }
            return true;
          },
          get: (target, property) => target[property] ? target[property] : appState.get(property)
        });
      };
      prototype.setAll = function (obj) {
        const _this = this;
        for (let key in obj) {
          _this.set(key, obj[key]);
        }
      };
      prototype.lock = function () {
        this.readonly = true;
      };
      prototype.unlock = function () {
        this.readonly = false;
      };
      prototype.clearKeysMatching = function (str) {
        let keys = this.map.keys();
        for (let key of keys) {
          if (key.startsWith(str)) {
            this.map.delete(key);
          }
        }
      };
      prototype.isAppState = true;
    }
  }, "static");
  class StateBinding {
    constructor(_keys, _obj, _ref) {
      this._keys = _keys;
      this._obj = _obj;
      this._string = "";
      this._oldValue = "";
      this._type = "";
      this._bindingLookup = "";
      this._onDestroy;
      this._ref = _ref;
      if (iGLUI === undefined) {
        iGLUI = !!window.GLUI;
      }
      if (_obj instanceof HTMLElement) {
        if (_obj.nodeName == "INPUT") {
          this._string = _obj.value;
        } else {
          this._string = _obj.innerText;
        }
        this._type = "HTMLElement";
      } else if (_obj instanceof DOMAttribute) {
        this._string = _obj.value;
        this._name = _obj.name;
        this._belongsTo = _obj.belongsTo;
        this._bindingLookup = _obj.bindingLookup;
        this._type = "DOMAttribute";
      } else if (typeof Sprite == "function" && _obj instanceof Sprite) {
        this._string = _obj.id;
        this._type = "Sprite";
      } else if (_obj instanceof HydraObject) {
        if (_obj._type == "input") {
          this._string = _obj.val();
        } else {
          this._string = _obj.text();
        }
        this._type = "HydraObject";
      } else if (iGLUI && _obj instanceof GLUIText) {
        this._string = _obj.getTextString();
        this._type = "GLUIText";
      } else {
        if (_obj.createLocal) {
          this._type = "appState";
        }
        if (_obj.onStateChange) {
          this._type = "class";
        }
        if (typeof _obj == "function") {
          this._type = "function";
        }
        if (Array.isArray(_obj) && _obj.every(el => typeof el == "function")) {
          this._type = "piped";
          const lastFunctionInChain = this._obj.pop();
          this._operators = this._obj;
          this._obj = lastFunctionInChain;
          this._count = 0;
        }
      }
    }
    parse(key, value) {
      if (!this._string || !this._string.includes("@[")) {
        return value;
      }
      const _this = this;
      let string = this._string;
      this._keys.forEach(key => {
        string = string.replace(`@[${key}]`, _this._ref.get(key));
      });
      return string;
    }
    async operateOnValue(value) {
      return await this._operators.reduce(async (prev, fn) => {
        const prevResolved = await prev;
        return (await fn)(prevResolved, this._count++, this);
      }, value);
    }
    update(key, value, force) {
      let newValue = this.parse(key, value);
      if (newValue === this._oldValue && (!value || !value.push) && !force) {
        return;
      }
      let oldValue = this._oldValue;
      this._oldValue = newValue;
      try {
        switch (this._type) {
          case "HTMLElement":
            if (this._obj._type == "input") {
              this._obj.value = newValue;
            } else {
              this._obj.innerText = newValue;
            }
            break;
          case "DOMAttribute":
            this._obj.belongsTo.setAttribute(this._obj.name, this._obj.value.replace(this._obj.bindingLookup, newValue));
            break;
          case "Sprite":
            this._obj.id = newValue;
            break;
          case "HydraObject":
            if (this._obj._type == "input") {
              this._obj.val(newValue);
            } else {
              this._obj.text(newValue);
            }
            break;
          case "GLUIText":
            this._obj.setText(newValue);
            break;
          case "function":
            this._obj(value, oldValue);
            break;
          case "piped":
            this.operateOnValue(value).then(val => this._obj(val), reject => null);
            break;
          case "class":
            this._obj.onStateChange(value);
            break;
          case "appState":
            this._obj.set(key, value);
        }
      } catch (err) {
        console.error("AppState binding failed to execute. You should probably be using _this.bindState instead");
        console.error(err);
        throw err;
      }
      return true;
    }
    _bindOnDestroy(cb) {
      this._onDestroy ||= [];
      this._onDestroy.push(cb);
    }
    destroy() {
      if (this._onDestroy) {
        this._onDestroy.forEach(cb => cb());
      }
      this._keys.forEach(key => {
        let array = this._ref.bindings.get(key);
        if (array) {
          for (let index = 0; index < array.length; index++) {
            if (array[index] === this) {
              array.splice(index, 1);
              index -= 1;
            }
          }
        }
      });
      Utils.nullObject(this);
    }
  }
  window.StateBinding = StateBinding;
}
Class(function AppStateOperators(_default) {
  Inherit(this, Component);
  this.map = fn => value => fn(value);
  this.tap = fn => value => {
    fn(value);
    return value;
  };
  this.filter = fn => (value, emittedCount) => fn(value, emittedCount) ? value : Promise.reject();
  this.skip = skipCount => this.filter((_, emittedCount) => skipCount <= emittedCount);
  this.untilDestroyed = ctx => {
    let checked = false;
    return (value, _, binding) => {
      if (!checked) {
        checked = true;
        ctx._bindOnDestroy(_ => {
          if (Hydra.LOCAL) {
            console.log("binding destroyed ");
          }
          binding.destroy?.();
        });
      }
      return value;
    };
  };
}, "static");
Class(function AppStore() {
  const _this = this;
  this.state = AppState.createLocal();
  const _mutations = {};
  const _actions = {};
  let _subscribers = [];
  let _actionSubscribers = [];
  function registerMutation(type, handler) {
    (_mutations[type] ||= []).push(function wrappedMutationHandler(payload) {
      handler.call(_this, _this.state, payload);
    });
  }
  function registerAction(type, handler) {
    (_actions[type] ||= []).push(function wrappedActionHandler(payload) {
      let res = handler.call(_this, {
        dispatch: _this.dispatch,
        commit: _this.commit,
        state: _this.state,
        rootState: _this.state
      }, payload);
      if (!function isPromise(val) {
        return val && typeof val.then == "function";
      }(res)) {
        res = Promise.resolve(res);
      }
      return res;
    });
  }
  function genericSubscribe(fn, subscribers, options) {
    if (subscribers.indexOf(fn) < 0) {
      if (options && options.prepend) {
        subscribers.unshift(fn);
      } else {
        subscribers.push(fn);
      }
    }
    return () => {
      const i = subscribers.indexOf(fn);
      if (i > -1) {
        subscribers.splice(i, 1);
      }
    };
  }
  this.createAppStore = function (_params) {
    (function setInitState(_params) {
      const {
        state: state
      } = _params;
      for (let key in state) {
        _this.state.set(key, state[key]);
      }
    })(_params);
    (function mapMutations(_params) {
      const {
        mutations: mutations
      } = _params;
      for (let key in mutations) {
        registerMutation(key, mutations[key]);
      }
    })(_params);
    (function mapActions(_params) {
      const {
        actions: actions
      } = _params;
      for (let key in actions) {
        registerAction(key, actions[key]);
      }
    })(_params);
  };
  this.commit = function (type, payload) {
    const mutation = {
      type: type,
      payload: payload
    };
    const entry = _mutations[type];
    if (entry) {
      entry.forEach(function commitIterator(handler) {
        handler(payload);
      });
      _subscribers.slice().forEach(sub => sub(mutation, this.state));
    } else if (Hydra.LOCAL) {
      console.error(`Error: no mutation for type ${type}`);
    }
  };
  this.dispatch = function (type, payload) {
    const action = {
      type: type,
      payload: payload
    };
    const entry = _actions[type];
    if (!entry) {
      if (Hydra.LOCAL) {
        console.error(`Error: no action for type ${type}`);
      }
    }
    try {
      _actionSubscribers.slice().filter(sub => sub.before).forEach(sub => sub.before(action, _this.state));
    } catch (error) {
      if (Hydra.LOCAL) {
        console.warn("Error in before action subscribers: ");
        console.error(error);
      }
    }
    const result = entry.length > 1 ? Promise.all(entry.map(handler => handler(payload))) : entry[0](payload);
    return new Promise((resolve, reject) => {
      result.then(resolve => {
        try {
          _actionSubscribers.filter(sub => sub.after).forEach(sub => sub.after(action, _this.state));
        } catch (error) {
          if (Hydra.LOCAL) {
            console.warn("Error in after action subscribers: ");
            console.error(error);
          }
        }
        resolve(resolve);
      }, error => {
        try {
          _actionSubscribers.filter(sub => sub.error).forEach(sub => sub.error(action, _this.state, error));
        } catch (error) {
          if (Hydra.LOCAL) {
            console.warn("Error in error action subscribers: ");
            console.error(error);
          }
        }
        reject(error);
      });
    });
  };
  this.subscribeAction = function (key, fn, options) {
    let subs = {};
    if (typeof fn == "function") {
      subs.before = function subscriberEmptyBeforeWrapper(action) {
        if (action.type === key) {
          fn(action);
        }
      };
    } else {
      if (fn.before) {
        subs.before = function subscriberBeforeWrapper(action) {
          if (action.type === key) {
            fn.before(action);
          }
        };
      }
      if (fn.after) {
        subs.after = function subscriberAfterWrapper(action) {
          if (action.type === key) {
            fn.after(action);
          }
        };
      }
    }
    return genericSubscribe(subs, _actionSubscribers, options);
  };
  this.subscribe = function (key, fn, options) {
    return genericSubscribe(function subscriberWrapper(mutation) {
      if (mutation.type === key) {
        fn(mutation);
      }
    }, _subscribers, options);
  };
  this.bind = this.state.bind;
  this.map = this.state.map;
  this.bindings = this.state.bindings;
  this.watch = this.state.bind;
  this.get = this.state.get;
});
Class(function StateArray(_src = [], _filterFn = null) {
  Inherit(this, Events);
  const _this = this;
  var _data = [];
  function wrap(obj) {
    if (typeof obj != "object" || Array.isArray(obj)) {
      throw "StateArray entries must be {objects}!";
    }
    obj._uid ||= Utils.uuid();
    if (obj.createLocal) {
      return obj;
    }
    let state = AppState.createLocal(obj);
    state.origin = obj;
    return state;
  }
  Object.defineProperty(_this, "length", {
    get: function () {
      return _data.length;
    }
  });
  this.setFilter = function (fn, refresh = true) {
    _filterFn = fn;
    if (refresh) {
      this.refresh(_data.filter(fn));
    }
  };
  this.push = function (obj) {
    if (_filterFn && !_filterFn(obj)) {
      return;
    }
    let state = wrap(obj);
    _data.push(state);
    (function setInterfaceAtIndex(index) {
      if (_this[index] === undefined) {
        Object.defineProperty(_this, index, {
          set: function (v) {
            for (let key in v) {
              _data[index].set(key, v[key]);
            }
          },
          get: function () {
            return _data[index];
          }
        });
      }
    })(_data.length - 1);
    _this.events.fire(Events.UPDATE, {
      type: "add",
      state: state
    });
    return state;
  };
  this.remove = function (obj) {
    for (let index = 0; index < _data.length; index++) {
      let state = _data[index];
      if (state.origin === obj || state === obj) {
        _data.splice(index, 1);
        _this.events.fire(Events.UPDATE, {
          type: "remove",
          state: state
        }, true);
      }
    }
  };
  this.update = async function (obj) {
    var _found = false;
    for (let index = 0; index < _data.length; index++) {
      var state = _data[index];
      if (state.origin._uid === obj._uid || state._uid === obj._uid) {
        await state.setAll(obj);
        _this.events.fire(Events.UPDATE, {
          type: "modify",
          state: state,
          index: index
        });
        return _found = true;
      }
    }
    return _found;
  };
  this.forEach = function (cb) {
    _data.forEach(function (...args) {
      return cb.apply(this, args);
    });
  };
  this.find = function (cb) {
    return _data.find(function (...args) {
      return cb.apply(this, args);
    });
  };
  this.insertAtIdx = function (idx, obj) {
    if (!obj._uid) {
      obj = wrap(obj);
    }
    if (!_data[Math.abs(idx)]) {
      throw "There is no item at index " + idx + " in this StateArray";
    }
    _data.splice(idx, 0, obj);
    const newData = _data.filter(() => true);
    this.refresh(newData);
  };
  this.map = function (cb) {
    let array = [];
    _data.forEach(function (...args) {
      return array.push(cb.apply(this, args));
    });
    return array;
  };
  this.find = function (cb) {
    return _data.find(function (...args) {
      return cb.apply(this, args);
    });
  };
  this.toJSON = function () {
    let array = [];
    _data.forEach(appState => {
      array.push(appState.toJSON());
    });
    return array;
  };
  this.getMap = function () {
    let array = [];
    _data.forEach(appState => {
      array.push(appState.getMap());
    });
    return array;
  };
  this.indexOf = function (obj) {
    for (let index = 0; index < _data.length; index++) {
      let state = _data[index];
      if (state.origin === obj || state === obj) {
        return index;
      }
    }
  };
  this.refresh = function (array) {
    if (!Array.isArray(array) && !(array instanceof StateArray)) {
      array = [array];
    }
    _this.events.fire(StateArray.REFRESH, {
      type: "refresh"
    }, true);
    let i = _data.length;
    while (i--) {
      let state = _data.pop();
      _this.events.fire(Events.UPDATE, {
        type: "remove",
        state: state
      }, true);
    }
    _data.length = 0;
    array.forEach(_this.push);
  };
  this.sort = function (cb) {
    let array = [];
    _data.forEach(deltaTime => array.push(deltaTime));
    array.sort(cb);
    _this.refresh(array);
  };
  this.includes = function (obj) {
    return this.indexOf(obj) > -1;
  };
  this.reflow = function () {
    this.refresh(_data.map(deltaTime => deltaTime.origin));
  };
  if (!Array.isArray(_src)) {
    throw "StateArray can only take an array as a parameter";
  }
  _src.forEach(_this.push);
}, _ => {
  StateArray.REFRESH = "state_array_refresh";
});
Class(function ViewState(ViewClass, ...rest) {
  Inherit(this, Component);
  const _this = this;
  var _stateArray;
  var _params;
  var _dynamicViewClass;
  var _callbacks = {};
  var _bindings = [];
  var _removals = [];
  if (typeof ViewClass == "object" && ViewClass.view) {
    ViewClass = (_params = ViewClass).view;
    rest = [_params];
    delete _params.view;
    _this.listen = function (key, callback) {
      _bindings.push(key);
      _callbacks[key] = callback;
    };
    _this.onAddView = _params.onAddView;
    _this.onRemoveView = _params.onRemoveView;
  }
  if (typeof ViewClass == "function" && _this.parent.contexts) {
    _dynamicViewClass = true;
  }
  if (typeof ViewClass == "string") {
    ViewClass = window[ViewClass];
  }
  var _instances = this.views = [];
  function remove(data) {
    _this.animating = true;
    for (let index = 0; index < _instances.length; index++) {
      let inst = _instances[index];
      if (data == inst.data) {
        let promise = _this.onRemoveView?.(inst, index) || inst.onRemoveView?.(index);
        if (promise && promise.then) {
          _removals.push(promise);
          if (!_this.disableAutoDestroy) {
            promise.then(_ => inst.destroy?.());
          }
        }
        _instances.splice(index, 1);
        if (_instances.length === 0) {
          _this.onEmpty?.();
        }
        if ((!promise || !promise.then) && !_this.disableAutoDestroy && !!inst.destroy) {
          inst.destroy();
        }
        break;
      }
    }
    ViewState.clearScheduled(data, _this);
    if (_removals.length) {
      let removals = _removals.slice();
      Promise.all(removals).then(_ => {
        removals.forEach(removal => {
          _removals.remove(removal);
        });
        if (_removals.length === 0) {
          _this.animating = false;
        }
      });
    }
  }
  async function dataUpdate(event) {
    switch (event.type) {
      case "add":
        while (_removals.length) {
          await Promise.all(_removals);
        }
        if (_this.dataFilter(event.state)) {
          ViewState.schedule(_this, _dynamicViewClass ? ViewClass(event.state) : ViewClass, event.state, _stateArray.indexOf(event.state), rest);
        }
        break;
      case "remove":
        remove(event.state);
        break;
      case "modify":
        if (_this.dataFilter(event.state)) {
          (function update(data, index) {
            var _exists = false;
            for (let index = 0; index < _instances.length; index++) {
              let inst = _instances[index];
              if (data._uid === inst.data._uid) {
                _this.onUpdateView?.(_instances[index], index);
                _exists = true;
                return;
              }
            }
            if (!_exists) {
              ViewState.schedule(_this, _dynamicViewClass ? ViewClass(data) : ViewClass, data, _stateArray.indexOf(data));
            }
          })(event.state, event.index);
        } else {
          remove(event.state);
        }
    }
  }
  this.hmr = function (view) {
    for (ViewClass = window[view]; _instances.length;) {
      remove(_instances[0].data);
    }
    this.setSourceData(_stateArray);
  };
  this.setSourceData = function (array) {
    if (!!Array.isArray(array) && !(array instanceof StateArray)) {
      array = new StateArray(array);
    }
    if (!(array instanceof StateArray) && !Array.isArray(array)) {
      throw "ViewState::setSourceData must be instance of StateArray";
    }
    _stateArray = _this.stateArray = array;
    _this.events.sub(array, Events.UPDATE, dataUpdate);
    array.forEach(state => {
      if (_this.dataFilter(state)) {
        ViewState.schedule(_this, _dynamicViewClass ? ViewClass(state) : ViewClass, state, _stateArray.indexOf(state), rest);
      }
    });
  };
  this.dataFilter = function (data) {
    return true;
  };
  this.onInitialize = function (instance) {
    let unfilteredIndex = _stateArray.indexOf(instance.data);
    let filteredIndex = -1;
    for (let index = 0; index < _instances.length; ++index) {
      let data = _instances[index].data;
      if (_stateArray.indexOf(data) > unfilteredIndex) {
        filteredIndex = index;
        break;
      }
    }
    if (filteredIndex < 0) {
      filteredIndex = _instances.length;
    }
    if (instance.element && _this.parent.element && _this.parent.element.add) {
      let before = null;
      if (filteredIndex < _instances.length && _instances[filteredIndex].element) {
        before = _instances[filteredIndex];
      }
      _this.parent.element.add(instance.element, before);
    }
    _instances.splice(filteredIndex, 0, instance);
    if (_this.listen && instance.state) {
      _bindings.forEach(key => {
        _this.bindState(instance.state, key, data => {
          _callbacks[key]?.({
            target: instance,
            data: data
          });
        });
      });
    }
    if (_params?.__parent) {
      _params.__parent.add(instance);
    }
    if (instance.group || instance.mesh) {
      _this.parent.group?.add(instance.group || instance.mesh);
    }
    _this.onAddView?.(instance, filteredIndex);
  };
  if (_params?.data) {
    this.setSourceData(_params.data);
  }
  if (_params?.wait_data) {
    _params.wait_data.then(data => {
      _params.data = data;
      _this.setSourceData(data);
    });
  }
}, _ => {
  const queue = [];
  const worker = new Render.Worker(_ => {
    let obj = queue.shift();
    if (obj) {
      let {
        ref: ref,
        ViewClass: ViewClass,
        data: data,
        index: index,
        additionalArgs: additionalArgs
      } = obj;
      if (!ref.initClass) {
        return;
      }
      let args = [];
      additionalArgs.forEach(arg => {
        args.push(...arg);
      });
      let inst = ref.initClass(ViewClass, data, index, ...args, null);
      inst.data = data;
      ref.onInitialize(inst);
    } else {
      worker.pause();
    }
  }, 2);
  worker.pause();
  ViewState.clearScheduled = function (data, ref) {
    for (let index = 0; index < queue.length; index++) {
      let obj = queue[index];
      if (obj.data === data && obj.ref == ref) {
        return queue.splice(index, 1);
      }
    }
  };
  ViewState.schedule = function (ref, ViewClass, data, index, ...rest) {
    if (ref.initClass) {
      queue.push({
        ref: ref,
        ViewClass: ViewClass,
        data: data,
        index: index,
        additionalArgs: rest
      });
      worker.resume();
    }
  };
});
Class(function ViewStateElement() {
  this.viewStateElement = true;
});
Class(function StateComponent() {
  const _this = this;
  let _mutationsUnsubscribers = [];
  let _actionsUnsubscribers = [];
  this.unsubscribeMutations = function () {
    _mutationsUnsubscribers.forEach(u => u());
  };
  this.unsubscribeActions = function () {
    _actionsUnsubscribers.forEach(u => u());
  };
  this.unsubscribeAll = function () {
    _this.unsubscribeMutations();
    _this.unsubscribeActions();
  };
  this.subscribeMutation = function (store, type, fn) {
    _mutationsUnsubscribers.push(store.subscribe(type, fn));
  };
  this.subscribeAction = function (store, type, fn) {
    _actionsUnsubscribers.push(store.subscribeAction(type, fn));
  };
  this.commit = function (store, type, payload) {
    store.commit(type, payload);
  };
  this.dispatch = async function (store, type, payload) {
    await store.dispatch(type, payload);
  };
  this.getState = function (store, key) {
    return store.get(key);
  };
  this.watch = function (store, key, fn, callInitial = true) {
    let hasCalled = false;
    const callback = params => {
      if (hasCalled || callInitial) {
        fn(params);
      } else {
        hasCalled = true;
      }
    };
    if (_this.bindState) {
      return _this.bindState(store, key, callback);
    } else {
      return store.watch(key, callback);
    }
  };
  this.bind = this.watch;
  if (typeof this._bindOnDestroy == "function") {
    this._bindOnDestroy(() => {
      _this.unsubscribeAll();
    });
  }
});
Class(function Dev() {
  const _this = this;
  let _inter;
  let _timerName;
  function handleRenderCallbackError(info) {
    if (window.RemoteLogger) {
      Events.emitter._removeEvent(Render.RENDER_CALLBACK_ERROR, handleRenderCallbackError);
      return;
    }
    let {
      callback: callback,
      error: error
    } = info;
    console.error("Error in render callback", callback, error);
  }
  Events.emitter._addEvent(Render.RENDER_CALLBACK_ERROR, handleRenderCallbackError);
  this.emulator = Device.mobile && navigator.platform && navigator.platform.toLowerCase().includes(["mac", "windows"]);
  this.expose = function (name, val, force) {
    if (Hydra.LOCAL || force) {
      window[name] = val;
    }
  };
  this.unsupported = function (needsAlert) {
    if (needsAlert) {
      alert("Hi! This build is not yet ready for this device, things may not work as expected. Refer to build schedule for when this device will be supported.");
    }
  };
  this.checkForLeaks = function (flag, array) {
    if (window.AURA) {
      return;
    }
    let exceptions = ["_ga", "_typeface_js", "_xdc_", "_babelPolyfill", "$jscomp", "_sentryDebugIds", "_injected"];
    if (window.HYDRA_LEAKS_EXCEPTIONS) {
      exceptions = exceptions.concat(window.HYDRA_LEAKS_EXCEPTIONS);
    }
    function matchArray(prop) {
      if (!array) {
        return false;
      }
      for (var index = 0; index < array.length; index++) {
        if (prop.includes(array[index])) {
          return true;
        }
      }
      return false;
    }
    clearInterval(_inter);
    if (flag) {
      _inter = setInterval(function () {
        for (var prop in window) {
          if (!prop.includes("webkit")) {
            var obj;
            try {
              obj = window[prop];
            } catch (error) {}
            if (obj && typeof obj != "function" && prop.length > 2) {
              if (prop.includes(exceptions) || matchArray(prop)) {
                continue;
              }
              var char1 = prop.charAt(0);
              var char2 = prop.charAt(1);
              if ((char1 == "_" || char1 == "$") && char2 !== char2.toUpperCase()) {
                console.log(window[prop]);
                throw "Hydra Warning:: " + prop + " leaking into global scope";
              }
            }
          }
        }
      }, 1000);
    }
  };
  this.startTimer = function (name) {
    _timerName = name || "Timer";
    if (console.time && !window._NODE_) {
      console.time(_timerName);
    } else {
      _timer = performance.now();
    }
  };
  this.stopTimer = function () {
    if (console.time && !window._NODE_) {
      console.timeEnd(_timerName);
    } else {
      console.log("Render " + _timerName + ": " + (performance.now() - _timer));
    }
  };
  this.writeFile = function (file, data) {
    let promise = Promise.create();
    let protocol = location.protocol;
    let port = protocol === "https:" ? ":8018" : ":8017";
    let url = protocol + "//" + location.hostname + port + (_this.filesPath || location.pathname) + file;
    post(url, data, {
      headers: {
        "content-type": "text/plain"
      }
    }).then(event => {
      if (event != "OK") {
        console.warn(`Unable to write to ${file}`);
        promise.reject();
      } else {
        promise.resolve();
      }
    });
    return promise;
  };
  this.execUILScript = async function (name, data) {
    if (!Hydra.LOCAL) {
      return;
    }
    let url = `${location.protocol}//${location.hostname}:8017${_this.pathName || location.pathname}/uil/${name}`;
    let response = await post(url, data, {
      headers: {
        "Content-Type": "text/plain"
      }
    });
    if (response === "ERROR" || response.success === false) {
      throw response;
    }
    return response;
  };
  this.auditCompressedTextures = function () {
    let compressedKeys = [];
    let changes = 0;
    UILStorage.getKeys().forEach(key => {
      let element = UILStorage.get(key);
      if (typeof element == "string") {
        let json;
        try {
          json = JSON.parse(element);
          if (json.src) {
            if (json.compressed === true) {
              console.warn(`The texture ${json.src} is a ktx1 asset. Please convert it to ktx2.`);
            } else if (json.compressed === "ktx2") {
              compressedKeys.push({
                key: key,
                src: json.src.split("?")[0]
              });
            }
          }
        } catch (error) {}
      }
    });
    UILStorage.getKeys().forEach(key => {
      let element = UILStorage.get(key);
      if (typeof element == "string") {
        let json;
        try {
          json = JSON.parse(element);
          if (json.src && compressedKeys.find(el => json.src.split("?")[0] === el.src.split("?")[0]) && json.compressed !== "ktx2") {
            changes++;
            console.log(`Changed ${json.src.split("?")[0]} in ${key} to use ktx2 compression.`);
            UILStorage.set(key, JSON.stringify({
              ...json,
              src: json.src.split("?")[0],
              compressed: "ktx2"
            }));
            _this.events.fire(UILControlImage.AUDIT);
          }
        } catch (error) {}
      }
    });
    if (changes) {
      console.warn("Changes to UIL from auditCompressedTextures will not be saved until saving UIL and refreshing. Use Cmd+S or Ctrl+S to save and refresh any open SceneLayouts.");
    } else {
      console.log("auditCompressedTextures did not find any textures that had instances using both uncompressed and compressed versions.");
    }
  };
  if (Hydra.LOCAL) {
    _this.checkForLeaks(true);
  }
}, "static");
Class(function Service() {
  Inherit(this, Component);
  var _sw;
  var _this = this;
  function getSWAssets() {
    if (!window.ASSETS.SW || _this.cached) {
      return [];
    }
    var assets = window.ASSETS.SW;
    assets.forEach((asset, i) => {
      if (asset.includes(".js")) {
        asset = assets[i].replace(".js", ".js?" + window._CACHE_);
      }
    });
    return assets;
  }
  function handleRegistration(event) {}
  function handleReady(event) {
    _this.isReady = true;
    _this.events.fire(Events.READY, event, true);
    _sw = navigator.serviceWorker.controller;
    (function checkCache() {
      if (Storage.get("service_cache") != window._CACHE_) {
        _this.post("clearCache");
      }
    })();
  }
  function handleError(event) {
    if (event) {
      _this.events.fire(Events.ERROR, event, true);
      _this.active = false;
    }
  }
  function handleMessage(event) {
    var data = event.data;
    if (data.evt) {
      _this.events.fire(data.evt, data);
    }
  }
  this.active = false;
  this.ready = false;
  this.cached = false;
  this.offline = false;
  this.disabled = false;
  this.ready = function () {
    return this.wait(this, "isReady");
  };
  this.init = function () {
    Hydra.ready(() => {
      if (!!("serviceWorker" in navigator) && (!Hydra.LOCAL || location.port != "") && !window.process && !_this.disabled) {
        (function initWorker() {
          _this.active = true;
          navigator.serviceWorker.register(`${window._SW_PATH_ ? window._SW_PATH_ : ""}sw.js`).then(handleRegistration).then(handleReady).then(handleError);
        })();
      }
    });
  };
  this.cache = function (assets = []) {
    assets = Array.from(assets);
    if (_this.active) {
      _this.wait(_this, "ready", function () {
        _this.post("upload", {
          assets: assets,
          cdn: Assets.CDN,
          hostname: location.hostname,
          sw: getSWAssets(),
          offline: _this.offline
        });
        Storage.set("service_cache", window._CACHE_);
        _this.cached = true;
      });
    }
  };
  this.post = function (fn, data = {}) {
    if (!_this.active) {
      return;
    }
    _this.wait(_this, "ready", function () {
      let mc = new MessageChannel();
      mc.port1.onmessage = handleMessage;
      data.fn = fn;
      if (_sw) {
        _sw.postMessage(data, [mc.port2]);
      }
    });
  };
}, "static");
Class(function Storage() {
  var _storage;
  var _this = this;
  var _sessionData = {};
  function cookie(key, value, expires) {
    var options;
    if (arguments.length > 1 && (value === null || typeof value != "object")) {
      (options = {}).path = "/";
      options.expires = expires || 1;
      if (value === null) {
        options.expires = -1;
      }
      if (typeof options.expires == "number") {
        var days = options.expires;
        var t = options.expires = new Date();
        t.setDate(t.getDate() + days);
      }
      return document.cookie = [encodeURIComponent(key), "=", options.raw ? String(value) : encodeURIComponent(String(value)), options.expires ? "; expires=" + options.expires.toUTCString() : "", options.path ? "; path=" + options.path : "", options.domain ? "; domain=" + options.domain : "", options.secure ? "; secure" : ""].join("");
    }
    var result;
    var decode = (options = value || {}).raw ? function (s) {
      return s;
    } : decodeURIComponent;
    if (result = new RegExp("(?:^|; )" + encodeURIComponent(key) + "=([^;]*)").exec(document.cookie)) {
      return decode(result[1]);
    } else {
      return null;
    }
  }
  this.noTracking = false;
  (function testStorage() {
    try {
      if (window.localStorage) {
        try {
          window.localStorage.test = 1;
          window.localStorage.removeItem("test");
          _storage = true;
        } catch (error) {
          _storage = false;
        }
      } else {
        _storage = false;
      }
    } catch (error) {
      _storage = false;
    }
  })();
  this.setCookie = function (key, value, expires) {
    cookie(key, value, expires);
  };
  this.getCookie = function (key) {
    return cookie(key);
  };
  this.set = function (key, value) {
    if (_this.noTracking) {
      _sessionData[key] = value;
    } else {
      if (value != null && typeof value == "object") {
        value = JSON.stringify(value);
      }
      if (_storage) {
        if (value === null) {
          window.localStorage.removeItem(key);
        } else {
          window.localStorage[key] = value;
        }
      } else {
        cookie(key, value, 365);
      }
    }
  };
  this.get = function (key) {
    if (_this.noTracking) {
      return _sessionData[key];
    }
    var val;
    var char0;
    if (val = _storage ? window.localStorage[key] : cookie(key)) {
      if (val.charAt) {
        char0 = val.charAt(0);
      }
      if (char0 == "{" || char0 == "[") {
        val = JSON.parse(val);
      }
      if (val == "true" || val == "false") {
        val = val == "true";
      }
    }
    return val;
  };
}, "Static");
Class(function Thread(_class) {
  Inherit(this, Component);
  var _this = this;
  var _worker;
  var _callbacks;
  var _path;
  var _mvc;
  var _msg = {};
  const IGNORE_START = "/*!hydra-thread-ignore*/";
  const IGNORE_END = "/*!end-hydra-thread-ignore*/";
  function init() {
    let file = window._ES5_ ? "/hydra-thread-es5.js" : "/hydra-thread.js";
    _callbacks = {};
    _worker = new Worker(Thread.PATH + file);
  }
  function importClasses() {
    importClass(Utils);
    importClass(Component);
    importClass(Events);
    importClass(_class, true);
    importES5();
  }
  function importClass(_class, scoped) {
    if (_class) {
      var code;
      var namespace;
      if (scoped) {
        code = (code = _class.toString().replace("{", "!!!")).split("!!!")[1];
        let ignores = [];
        while (true) {
          let startIndex = code.indexOf(IGNORE_START);
          if (startIndex < 0) {
            break;
          }
          let endIndex = code.indexOf(IGNORE_END);
          if (endIndex < 0) {
            endIndex = code.length;
          }
          ignores.push(code.substring(startIndex, endIndex));
          code = code.substring(0, startIndex) + code.substring(endIndex);
        }
        while (code.includes("this.")) {
          var name = code.slice(code.indexOf("this.")).split("this.")[1].split(/\s*=/)[0];
          code = code.replace("this", "self");
          createMethod(name);
        }
        code = (code = code.slice(0, -1)).replace(/_self/g, "_this");
        let index = 0;
        ignores.forEach(ignored => {
          let endIndex = code.indexOf(IGNORE_END, index);
          code = code.substring(0, endIndex) + ignored + code.substring(endIndex);
          index = endIndex + ignored.length + IGNORE_END.length;
        });
      } else if (typeof _class != "function") {
        if ((code = _class.constructor.toString()).includes("[native")) {
          return;
        }
        namespace = _class._namespace ? _class._namespace + "." : "";
        code = namespace + "Class(" + code + ", \"static\");";
      } else {
        namespace = _class._namespace ? _class._namespace + "." : "";
        code = namespace + "Class(" + _class.toString() + ");";
      }
      if (Hydra.LOCAL) {
        code += `\n//# sourceURL=hydra-thread/${Utils.getConstructorName(_class)}.js`;
      }
      _worker.postMessage({
        code: code
      });
    }
  }
  function createMethod(name) {
    _this[name] = function (message = {}, callback, buffer) {
      let promise;
      if (Array.isArray(callback)) {
        buffer = callback;
        callback = undefined;
      }
      if (Array.isArray(buffer)) {
        (message = {
          msg: message,
          transfer: true
        }).buffer = buffer;
      }
      if (callback === undefined) {
        promise = Promise.create();
        callback = promise.resolve;
      }
      _this.send(name, message, callback);
      return promise;
    };
  }
  function importES5() {
    if (window._ES5_) {
      ["_createSuper", "_isNativeReflectConstruct"].forEach(name => {
        let code = window[name].toString();
        if (!code.includes("[native")) {
          _worker.postMessage({
            code: code
          });
        }
      });
      _worker.postMessage({
        code: "function _getPrototypeOf(o){_getPrototypeOf=Object.setPrototypeOf?Object.getPrototypeOf:function _getPrototypeOf(o){return o.__proto__||Object.getPrototypeOf(o);};return _getPrototypeOf(o);}"
      });
    }
  }
  function addListeners() {
    _worker.addEventListener("message", workerMessage);
  }
  function workerMessage(event) {
    if (event.data.console) {
      console.log(event.data.message);
    } else if (event.data.id) {
      if (callback = _callbacks[event.data.id]) {
        callback(event.data.message);
      }
      delete _callbacks[event.data.id];
    } else if (event.data.emit) {
      if (callback = _callbacks[event.data.evt]) {
        callback(event.data.msg);
      }
    } else {
      var callback;
      if (callback = _callbacks.transfer) {
        callback(event.data);
      }
    }
  }
  init();
  importClasses();
  addListeners();
  this.on = function (evt, callback) {
    _callbacks[evt] = callback;
  };
  this.off = function (evt) {
    delete _callbacks[evt];
  };
  this.loadFunction = function () {
    let names = [];
    for (var index = 0; index < arguments.length; index++) {
      split = undefined;
      name = undefined;
      split = (code = (code = (code = arguments[index]).toString()).replace("(", "!!!")).split("!!!");
      name = split[0].split(" ")[1];
      code = "self." + name + " = function(" + split[1];
      if (Hydra.LOCAL) {
        code += `\n//# sourceURL=hydra-thread/function/${name}.js`;
      }
      _worker.postMessage({
        code: code
      });
      createMethod(name);
      names.push(name);
    }
    var code;
    var split;
    var name;
    return names;
  };
  this.importScript = function (path) {
    _worker.postMessage({
      path: Thread.absolutePath(path),
      importScript: true
    });
  };
  this.importCode = function (code) {
    _worker.postMessage({
      code: code
    });
  };
  this.importClass = function () {
    for (var index = 0; index < arguments.length; index++) {
      importClass(arguments[index]);
    }
  };
  this.importModules = this.importModule = function () {
    for (var index = 0; index < arguments.length; index++) {
      let code = Modules.getConstructor(arguments[index]).toString();
      _worker.postMessage({
        code: `Module(${code})`
      });
    }
  };
  this.importES6Class = function (name) {
    if (window._ES5_) {
      let Class = window[name];
      let base = Class.toString();
      let proto = [];
      let sup;
      let matches = /(_this\w+)\s*=\s*(_super\w+)\.call/g.exec(base);
      if (matches) {
        let superVar = matches[2];
        let superConstructor = Object.getPrototypeOf(Class);
        if (!superConstructor.toString().includes("[native")) {
          let superName = Utils.getConstructorName(superConstructor);
          sup = `_inherits(${name}, ${superName}); var ${superVar} = _createSuper(${name});`;
        }
      }
      Object.getOwnPropertyNames(Class.prototype).forEach(fn => {
        if (fn != "constructor" && Class.prototype[fn]) {
          proto.push({
            key: fn,
            string: Class.prototype[fn].toString()
          });
        }
      });
      _worker.postMessage({
        es5: base,
        name: name,
        proto: proto,
        sup: sup
      });
    } else {
      let es6 = `(${eval(name)})`;
      if (Hydra.LOCAL) {
        es6 += `\n//# sourceURL=hydra-thread/${name}.js`;
      }
      _worker.postMessage({
        es6: es6,
        name: name
      });
    }
  };
  this.send = function (name, message, callback) {
    if (typeof name == "string") {
      (message = message || {}).fn = name;
    } else {
      callback = message;
      message = name;
    }
    if (Thread.UNIQUE_ID > 999999) {
      Thread.UNIQUE_ID = 1;
    }
    var id = Thread.UNIQUE_ID++;
    if (callback) {
      _callbacks[id] = callback;
    }
    if (message.transfer) {
      message.msg.id = id;
      message.msg.fn = message.fn;
      message.msg.transfer = true;
      _worker.postMessage(message.msg, message.buffer);
    } else {
      _msg.message = message;
      _msg.id = id;
      _worker.postMessage(_msg);
    }
  };
  this.onDestroy = function () {
    if (_worker.terminate) {
      _worker.terminate();
    }
  };
}, () => {
  var _shared;
  Thread.PATH = window._THREAD_PATH_ || "assets/js/hydra";
  Thread.UNIQUE_ID = 1;
  Thread.absolutePath = Hydra.absolutePath;
  Thread.cluster = function () {
    return new function () {
      let index = 0;
      let array = [];
      this.push = function (thread) {
        array.push(thread);
      };
      this.get = function () {
        let thread = array[index];
        index++;
        if (index >= array.length) {
          index = 0;
        }
        return thread;
      };
      this.array = array;
    }();
  };
  Thread.upload = function (...args) {
    let name;
    Thread.shared();
    for (let index = 0; index < _shared.array.length; index++) {
      name = _shared.array[index].loadFunction(...args);
    }
    return name;
  };
  Thread.uploadClass = function (...args) {
    let name;
    Thread.shared();
    for (let index = 0; index < _shared.array.length; index++) {
      name = _shared.array[index].importClass(...args);
    }
    return name;
  };
  Thread.shared = function (list) {
    if (!_shared) {
      _shared = Thread.cluster();
      let hardware = navigator.hardwareConcurrency || 4;
      let count = Math.max(Math.min(hardware, 8), 4);
      for (let index = 0; index < count; index++) {
        _shared.push(new Thread());
      }
    }
    if (list) {
      return _shared;
    } else {
      return _shared.get();
    }
  };
});
Class(function TweenManager() {
  Namespace(this);
  var _this = this;
  var _tweens = [];
  function updateTweens(time, dt) {
    for (let index = _tweens.length - 1; index >= 0; index--) {
      let tween = _tweens[index];
      if (tween.update) {
        tween.update(dt);
      } else {
        _this._removeMathTween(tween);
      }
    }
  }
  function findEase(name) {
    var eases = _this.CubicEases;
    for (var index = eases.length - 1; index > -1; index--) {
      if (eases[index].name == name) {
        return eases[index];
      }
    }
    return false;
  }
  this.CubicEases = [];
  Render.start(updateTweens);
  this._addMathTween = function (tween) {
    _tweens.push(tween);
  };
  this._removeMathTween = function (tween) {
    _tweens.remove(tween);
  };
  this._getEase = function (name, values) {
    var ease = findEase(name);
    return !!ease && (values ? ease.path ? ease.path.solve : ease.values : ease.curve);
  };
  this._inspectEase = function (name) {
    return findEase(name);
  };
  this.tween = function (object, props, time, ease, delay, complete, isManual, scaledTime) {
    if (typeof delay != "number") {
      update = complete;
      complete = delay;
      delay = 0;
    }
    const tween = new MathTween(object, props, time, ease, delay, complete, isManual, scaledTime);
    let usePromise = null;
    if (complete && complete instanceof Promise) {
      usePromise = complete;
      complete = complete.resolve;
    }
    return usePromise || tween;
  };
  this.clearTween = function (object) {
    if (object._mathTween && object._mathTween.stop) {
      object._mathTween.stop();
    }
    if (object._mathTweens) {
      for (var tweens = object._mathTweens, i = 0; i < tweens.length; i++) {
        var tw = tweens[i];
        if (tw && tw.stop) {
          tw.stop();
        }
      }
      object._mathTweens = null;
    }
  };
  this.addCustomEase = function (ease) {
    var add = true;
    if (typeof ease != "object" || !ease.name || !ease.curve) {
      throw "TweenManager :: addCustomEase requires {name, curve}";
    }
    for (var index = _this.CubicEases.length - 1; index > -1; index--) {
      if (ease.name == _this.CubicEases[index].name) {
        add = false;
      }
    }
    if (add) {
      if (ease.curve.charAt(0).toLowerCase() == "m") {
        if (!window.EasingPath) {
          throw "Using custom eases requires easingpath module";
        }
        ease.path = new EasingPath(ease.curve);
      } else {
        ease.values = function stringToValues(str) {
          for (var values = str.split("(")[1].slice(0, -1).split(","), i = 0; i < values.length; i++) {
            values[i] = parseFloat(values[i]);
          }
          return values;
        }(ease.curve);
      }
      _this.CubicEases.push(ease);
    }
    return ease;
  };
  Math.interpolate = function (start, end, alpha, ease) {
    const fn = _this.Interpolation.convertEase(ease);
    return Math.mix(start, end, typeof fn == "function" ? fn(alpha) : _this.Interpolation.solve(fn, alpha));
  };
  window.tween = this.tween;
  window.clearTween = this.clearTween;
}, "Static");
TweenManager.Class(function Interpolation() {
  const _this = this;
  function calculateBezier(aT, aA1, aA2) {
    return ((A(aA1, aA2) * aT + B(aA1, aA2)) * aT + C(aA1)) * aT;
  }
  function A(aA1, aA2) {
    return 1 - aA2 * 3 + aA1 * 3;
  }
  function B(aA1, aA2) {
    return aA2 * 3 - aA1 * 6;
  }
  function C(aA1) {
    return aA1 * 3;
  }
  this.convertEase = function (ease) {
    var fn = function () {
      switch (ease) {
        case "easeInQuad":
          return TweenManager.Interpolation.Quad.In;
        case "easeInCubic":
          return TweenManager.Interpolation.Cubic.In;
        case "easeInQuart":
          return TweenManager.Interpolation.Quart.In;
        case "easeInQuint":
          return TweenManager.Interpolation.Quint.In;
        case "easeInSine":
          return TweenManager.Interpolation.Sine.In;
        case "easeInExpo":
          return TweenManager.Interpolation.Expo.In;
        case "easeInCirc":
          return TweenManager.Interpolation.Circ.In;
        case "easeInElastic":
          return TweenManager.Interpolation.Elastic.In;
        case "easeInBack":
          return TweenManager.Interpolation.Back.In;
        case "easeInBounce":
          return TweenManager.Interpolation.Bounce.In;
        case "easeOutQuad":
          return TweenManager.Interpolation.Quad.Out;
        case "easeOutCubic":
          return TweenManager.Interpolation.Cubic.Out;
        case "easeOutQuart":
          return TweenManager.Interpolation.Quart.Out;
        case "easeOutQuint":
          return TweenManager.Interpolation.Quint.Out;
        case "easeOutSine":
          return TweenManager.Interpolation.Sine.Out;
        case "easeOutExpo":
          return TweenManager.Interpolation.Expo.Out;
        case "easeOutCirc":
          return TweenManager.Interpolation.Circ.Out;
        case "easeOutElastic":
          return TweenManager.Interpolation.Elastic.Out;
        case "easeOutBack":
          return TweenManager.Interpolation.Back.Out;
        case "easeOutBounce":
          return TweenManager.Interpolation.Bounce.Out;
        case "easeInOutQuad":
          return TweenManager.Interpolation.Quad.InOut;
        case "easeInOutCubic":
          return TweenManager.Interpolation.Cubic.InOut;
        case "easeInOutQuart":
          return TweenManager.Interpolation.Quart.InOut;
        case "easeInOutQuint":
          return TweenManager.Interpolation.Quint.InOut;
        case "easeInOutSine":
          return TweenManager.Interpolation.Sine.InOut;
        case "easeInOutExpo":
          return TweenManager.Interpolation.Expo.InOut;
        case "easeInOutCirc":
          return TweenManager.Interpolation.Circ.InOut;
        case "easeInOutElastic":
          return TweenManager.Interpolation.Elastic.InOut;
        case "easeInOutBack":
          return TweenManager.Interpolation.Back.InOut;
        case "easeInOutBounce":
          return TweenManager.Interpolation.Bounce.InOut;
        case "linear":
          return TweenManager.Interpolation.Linear.None;
      }
    }();
    if (!fn) {
      var curve = TweenManager._getEase(ease, true);
      fn = curve || TweenManager.Interpolation.Cubic.Out;
    }
    return fn;
  };
  this.solve = function (values, elapsed) {
    if (values[0] == values[1] && values[2] == values[3]) {
      return elapsed;
    } else {
      return calculateBezier(function getTForX(aX, mX1, mX2) {
        var aT;
        var aA1;
        var aA2;
        var aGuessT = aX;
        for (var index = 0; index < 4; index++) {
          aT = aGuessT;
          var currentSlope = A(aA1 = mX1, aA2 = mX2) * 3 * aT * aT + B(aA1, aA2) * 2 * aT + C(aA1);
          if (currentSlope == 0) {
            return aGuessT;
          }
          aGuessT -= (calculateBezier(aGuessT, mX1, mX2) - aX) / currentSlope;
        }
        return aGuessT;
      }(elapsed, values[0], values[2]), values[1], values[3]);
    }
  };
  this.Linear = {
    None: function (k) {
      return k;
    }
  };
  this.Quad = {
    In: function (k) {
      return k * k;
    },
    Out: function (k) {
      return k * (2 - k);
    },
    InOut: function (k) {
      if ((k *= 2) < 1) {
        return k * 0.5 * k;
      } else {
        return (--k * (k - 2) - 1) * -0.5;
      }
    }
  };
  this.Cubic = {
    In: function (k) {
      return k * k * k;
    },
    Out: function (k) {
      return --k * k * k + 1;
    },
    InOut: function (k) {
      if ((k *= 2) < 1) {
        return k * 0.5 * k * k;
      } else {
        return ((k -= 2) * k * k + 2) * 0.5;
      }
    }
  };
  this.Quart = {
    In: function (k) {
      return k * k * k * k;
    },
    Out: function (k) {
      return 1 - --k * k * k * k;
    },
    InOut: function (k) {
      if ((k *= 2) < 1) {
        return k * 0.5 * k * k * k;
      } else {
        return ((k -= 2) * k * k * k - 2) * -0.5;
      }
    }
  };
  this.Quint = {
    In: function (k) {
      return k * k * k * k * k;
    },
    Out: function (k) {
      return --k * k * k * k * k + 1;
    },
    InOut: function (k) {
      if ((k *= 2) < 1) {
        return k * 0.5 * k * k * k * k;
      } else {
        return ((k -= 2) * k * k * k * k + 2) * 0.5;
      }
    }
  };
  this.Sine = {
    In: function (k) {
      return 1 - Math.cos(k * Math.PI / 2);
    },
    Out: function (k) {
      return Math.sin(k * Math.PI / 2);
    },
    InOut: function (k) {
      return (1 - Math.cos(Math.PI * k)) * 0.5;
    }
  };
  this.Expo = {
    In: function (k) {
      if (k === 0) {
        return 0;
      } else {
        return Math.pow(1024, k - 1);
      }
    },
    Out: function (k) {
      if (k === 1) {
        return 1;
      } else {
        return 1 - Math.pow(2, k * -10);
      }
    },
    InOut: function (k) {
      if (k === 0) {
        return 0;
      } else if (k === 1) {
        return 1;
      } else if ((k *= 2) < 1) {
        return Math.pow(1024, k - 1) * 0.5;
      } else {
        return (2 - Math.pow(2, (k - 1) * -10)) * 0.5;
      }
    }
  };
  this.Circ = {
    In: function (k) {
      return 1 - Math.sqrt(1 - k * k);
    },
    Out: function (k) {
      return Math.sqrt(1 - --k * k);
    },
    InOut: function (k) {
      if ((k *= 2) < 1) {
        return (Math.sqrt(1 - k * k) - 1) * -0.5;
      } else {
        return (Math.sqrt(1 - (k -= 2) * k) + 1) * 0.5;
      }
    }
  };
  this.Elastic = {
    In: function (k, a = 1, p = 0.4) {
      var s;
      if (k === 0) {
        return 0;
      } else if (k === 1) {
        return 1;
      } else {
        if (!a || a < 1) {
          a = 1;
          s = p / 4;
        } else {
          s = p * Math.asin(1 / a) / (Math.PI * 2);
        }
        return -a * Math.pow(2, (k -= 1) * 10) * Math.sin((k - s) * (Math.PI * 2) / p);
      }
    },
    Out: function (k, a = 1, p = 0.4) {
      var s;
      if (k === 0) {
        return 0;
      } else if (k === 1) {
        return 1;
      } else {
        if (!a || a < 1) {
          a = 1;
          s = p / 4;
        } else {
          s = p * Math.asin(1 / a) / (Math.PI * 2);
        }
        return a * Math.pow(2, k * -10) * Math.sin((k - s) * (Math.PI * 2) / p) + 1;
      }
    },
    InOut: function (k, a = 1, p = 0.4) {
      var s;
      if (k === 0) {
        return 0;
      } else if (k === 1) {
        return 1;
      } else {
        if (!a || a < 1) {
          a = 1;
          s = p / 4;
        } else {
          s = p * Math.asin(1 / a) / (Math.PI * 2);
        }
        if ((k *= 2) < 1) {
          return a * Math.pow(2, (k -= 1) * 10) * Math.sin((k - s) * (Math.PI * 2) / p) * -0.5;
        } else {
          return a * Math.pow(2, (k -= 1) * -10) * Math.sin((k - s) * (Math.PI * 2) / p) * 0.5 + 1;
        }
      }
    }
  };
  this.Back = {
    In: function (k) {
      var s = 1.70158;
      return k * k * ((s + 1) * k - s);
    },
    Out: function (k) {
      var s = 1.70158;
      return --k * k * ((s + 1) * k + s) + 1;
    },
    InOut: function (k) {
      var s = 2.5949095;
      if ((k *= 2) < 1) {
        return k * k * ((s + 1) * k - s) * 0.5;
      } else {
        return ((k -= 2) * k * ((s + 1) * k + s) + 2) * 0.5;
      }
    }
  };
  this.Bounce = {
    In: function (k) {
      return 1 - _this.Bounce.Out(1 - k);
    },
    Out: function (k) {
      if (k < 1 / 2.75) {
        return k * 7.5625 * k;
      } else if (k < 2 / 2.75) {
        return (k -= 1.5 / 2.75) * 7.5625 * k + 0.75;
      } else if (k < 2.5 / 2.75) {
        return (k -= 2.25 / 2.75) * 7.5625 * k + 0.9375;
      } else {
        return (k -= 2.625 / 2.75) * 7.5625 * k + 0.984375;
      }
    },
    InOut: function (k) {
      if (k < 0.5) {
        return _this.Bounce.In(k * 2) * 0.5;
      } else {
        return _this.Bounce.Out(k * 2 - 1) * 0.5 + 0.5;
      }
    }
  };
}, "Static");
Class(function MathTween(_object, _props, _time, _ease, _delay, _callback, _manual, _scaledTime) {
  var _startTime;
  var _startValues;
  var _endValues;
  var _easeFunction;
  var _paused;
  var _newEase;
  var _spring;
  var _damping;
  var _update;
  var _currentTime;
  var _this = this;
  var _elapsed = 0;
  function clear() {
    if (!_object && !_props) {
      return false;
    }
    _object._mathTween = null;
    TweenManager._removeMathTween(_this);
    Utils.nullObject(_this);
    if (_object._mathTweens) {
      _object._mathTweens.remove(_this._tweenWrapper);
    }
  }
  _this.object = _object;
  _this.props = _props;
  _this.time = _time;
  _this.ease = _ease;
  _this.delay = _delay;
  defer(function () {
    if (!_this.stopped) {
      if (_this.overrideValues) {
        let values = _this.overrideValues(_this, _object, _props, _time, _ease, _delay);
        if (values) {
          _this.props = _props = values.props || _props;
          _this.time = _time = values.time || _time;
          _this.ease = _ease = values.ease || _ease;
          _this.delay = _delay = values.delay || _delay;
        }
      }
      if (_object && _props) {
        _this.object = _object;
        if (typeof _time != "number") {
          throw "MathTween Requires object, props, time, ease";
        }
        (function start() {
          if (!_object.multiTween && !!_object._mathTween && !_manual) {
            TweenManager.clearTween(_object);
          }
          if (!_manual) {
            TweenManager._addMathTween(_this);
          }
          _this.time = _time;
          _this.delay = _delay;
          let propString = function getPropString() {
            let string = "";
            for (let key in _props) {
              if (typeof _props[key] == "number") {
                string += key + " ";
              }
            }
            return string;
          }();
          _object._mathTween = _this;
          if (_object.multiTween) {
            _object._mathTweens ||= [];
            _object._mathTweens.forEach(target => {
              if (target.props == propString) {
                target.tween.stop();
              }
            });
            _this._tweenWrapper = {
              props: propString,
              tween: _this
            };
            _object._mathTweens.push(_this._tweenWrapper);
          }
          _ease ||= "linear";
          if (typeof _ease == "string") {
            _ease = TweenManager.Interpolation.convertEase(_ease);
            _easeFunction = typeof _ease == "function";
          }
          _startTime = _scaledTime ? Render.now() : performance.now();
          _currentTime = _startTime;
          _startTime += _delay;
          _endValues = _props;
          _startValues = {};
          if (_props.spring) {
            _spring = _props.spring;
          }
          if (_props.damping) {
            _damping = _props.damping;
          }
          _this.startValues = _startValues;
          for (var prop in _endValues) {
            if (typeof _object[prop] == "number") {
              _startValues[prop] = _object[prop];
            }
          }
        })();
      }
    }
  });
  this.update = function (deltaTime) {
    if (_paused) {
      return;
    }
    if ((_currentTime += _scaledTime ? deltaTime : Render.DT) < _startTime) {
      return;
    }
    _elapsed = (_elapsed = (_currentTime - _startTime) / _time) > 1 ? 1 : _elapsed;
    let delta = this.interpolate(_elapsed);
    if (_update) {
      _update(delta);
    }
    if (_elapsed == 1) {
      if (_callback) {
        _callback();
      }
      if (_this.completePromise) {
        _this.completePromise.resolve();
      }
      clear();
    }
  };
  this.pause = function () {
    _paused = true;
  };
  this.resume = function () {
    _paused = false;
  };
  this.stop = function () {
    _this.stopped = true;
    clear();
    return null;
  };
  this.setEase = function (ease) {
    if (_newEase != ease) {
      _newEase = ease;
      _ease = TweenManager.Interpolation.convertEase(ease);
      _easeFunction = typeof _ease == "function";
    }
  };
  this.getValues = function () {
    return {
      start: _startValues,
      end: _endValues
    };
  };
  this.interpolate = function (elapsed) {
    var delta = _easeFunction ? _ease(elapsed, _spring, _damping) : TweenManager.Interpolation.solve(_ease, elapsed);
    for (var prop in _startValues) {
      if (typeof _startValues[prop] == "number" && typeof _endValues[prop] == "number") {
        var start = _startValues[prop];
        var end = _endValues[prop];
        _object[prop] = start + (end - start) * delta;
      }
    }
    return delta;
  };
  this.onUpdate = function (callback) {
    _update = callback;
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
  this.setElapsed = function (elapsed) {
    _startTime = performance.now();
    _currentTime = _startTime + _time * elapsed;
  };
});
Class(function TweenTimeline() {
  Inherit(this, Component);
  const _this = this;
  let _tween;
  let _total = 0;
  const _tweens = [];
  function calculate() {
    _tweens.sort(function (a, b) {
      const ta = a.time + a.delay;
      return b.time + b.delay - ta;
    });
    const first = _tweens[0];
    _total = first.time + first.delay;
  }
  function loop() {
    let time = _this.elapsed * _total;
    for (let index = _tweens.length - 1; index > -1; index--) {
      let t = _tweens[index];
      let relativeTime = time - t.delay;
      let elapsed = Math.clamp(relativeTime / t.time, 0, 1);
      t.interpolate(elapsed);
    }
    _this.events.fire(Events.UPDATE, _this, true);
  }
  this.elapsed = 0;
  this.get("timeRemaining", () => _total - _this.elapsed * _total);
  this.add = function (object, props, time, ease, delay = 0) {
    let tween;
    if (object instanceof MathTween || object instanceof FrameTween) {
      props = object.props;
      time = object.time;
      ease = object.ease;
      delay = object.delay;
      object = object.object;
    }
    tween = object instanceof HydraObject ? new FrameTween(object, props, time, ease, delay, null, true) : new MathTween(object, props, time, ease, delay, null, true);
    _tweens.push(tween);
    defer(calculate);
    return tween;
  };
  this.tween = function (to, time, ease, delay, callback) {
    _this.clearTween();
    _tween = tween(_this, {
      elapsed: to
    }, time, ease, delay).onUpdate(loop).onComplete(callback);
    return _tween;
  };
  this.clearTween = function () {
    if (_tween && _tween.stop) {
      _tween.stop();
    }
  };
  this.start = function () {
    _this.startRender(loop);
  };
  this.stop = function () {
    _this.stopRender(loop);
  };
  this.update = function () {
    loop();
  };
  this.seek = function (elapsed) {
    _this.elapsed = elapsed;
    loop();
  };
  this.onDestroy = function () {
    _this.clearTween();
    Render.stop(loop);
    for (var index = 0; index < _tweens.length; index++) {
      _tweens[index].stop();
    }
  };
});
Class(function CMSData() {
  Inherit(this, Model);
  const _this = this;
  const _data = {};
  const dataVersion = window.PROD ? "latest" : "dev";
  let _workPages = new StateArray();
  let _workData = [];
  let _lastRoute = "";
  (async () => {
    await Hydra.ready();
    await _this.createBigJson();
    Data.handleRequest("workItems", (data, mockData) => _workPages.length ? _workPages : new StateArray(mockData()));
    _this.flag("isReady", true);
  })();
  AppState.bind("Router/state", val => {
    if (val.includes("work/")) {
      let slug = val.replace("work/", "");
      let project = _workData.find(elem => elem.perma === slug);
      if (project) {
        if (!_workPages.includes(project)) {
          _workPages.remove(_workPages[_workPages.length - 1]);
          _workPages.insertAtIdx(0, project);
        }
      }
    } else if (val === "work" && !_lastRoute) {
      _this.delayedCall(_ => _workPages.reflow(), 400);
    }
    _lastRoute = val;
  });
  let response = {};
  AppState.bind("CMSData/slug", ({
    slug: slug,
    message: message
  }) => {
    let project = _workData.find(elem => elem.perma === slug);
    if (project) {
      response = {
        ...project,
        body: message,
        ai: true
      };
      AppState.set("ViewController/navigate", `work/${slug}`);
    }
  });
  AppState.bind("CMSData/readyForResponse", _ => {
    if (response.body) {
      AppState.set("WorkDetailContent/updateText", response, true);
      response = {};
    }
  });
  _this.filter = function (tag) {
    _workPages.refresh(_workData.filter(element => element.tags.includes(tag)).shuffle().slice(0, 14));
  };
  _this.showProjects = function (projects) {
    _workPages.refresh(_workData.filter(element => projects.includes(element.perma)).slice(0, 14));
  };
  _this.cleanup = function (data) {
    const {
      id: id,
      createdAt: createdAt,
      updatedAt: updatedAt,
      globalType: globalType,
      ...cleaned
    } = data;
    return cleaned;
  };
  _this.reshape = function (data, index) {
    let dateString = `${new Date(data.completionDate).getFullYear()}\n${data.clientName}\n${data.tags.toLowerCase()}`;
    if (!data.uiColor && Hydra.LOCAL) {
      console.log("Color Missing", data.name);
    }
    return {
      seo: data.name,
      title: data.name,
      subhead: data.description,
      priority: data.priority,
      color: data.uiColor || "dddddd",
      date: dateString,
      projectLogo: data.projectLogo,
      clientName: data.clientName,
      body: data.description,
      perma: data.slug,
      caseStudyURL: data.caseStudyURL,
      projectURL: data.projectURL,
      videoURL: data.video.url,
      thumbnailURL: data.video.thumbnail,
      tags: data.tags.toLowerCase(),
      index: index
    };
  };
  _this.createBigJson = async function () {
    const pages = ["metadata", "contact", "projects"];
    window.CMS_DATA = window.CMS_DATA || {};
    for await (const key of pages) {
      if (window.CMS_DATA[key]) {
        _data[key] = window.CMS_DATA[key];
        continue;
      }
      const data = await get(`https://storage.googleapis.com/activetheory-v6.appspot.com/cms/${key}-${dataVersion}.json?v=CMS_DATA_${Date.now()}`).catch(error => console.log(error));
      if (data) {
        if (key === "projects") {
          _workData = data.map((page, index) => _this.reshape(page, index)).sort((a, b) => a.priority - b.priority);
          window.CMS_DATA.projects = _workData;
          _workPages.refresh([..._workData.slice(0, 14).shuffle()]);
          const workids = Utils.query("workids");
          if (workids && Utils.query("roomqr")) {
            const ids = workids.split(",");
            const newList = [];
            ids.forEach(id => {
              const match = _workData.find(item => item.index === parseInt(id));
              if (match) {
                newList.push(match);
              }
            });
            _workPages.refresh(newList);
          }
          _this.workPages = _workPages;
        } else {
          window.CMS_DATA[key] = _this.cleanup(data);
          _data[key] = data;
        }
      }
    }
  };
  _this.ready = async function () {
    await _this.wait("isReady");
  };
}, "static");
window.ASSETS = ["assets/shaders/compiled.vs"];
ASSETS.SW = ["assets/js/app.1780406240914.js"];
window.UIL_ASSETS_GEOMETRIES = [{
  filename: "hexgrid/hexagon.bin",
  bytes: 617,
  lastChange: "2026-06-02T13:16:42.018Z"
}, {
  filename: "hexgrid/hexagon.json",
  bytes: 12997,
  lastChange: "2026-06-02T13:16:42.018Z"
}, {
  filename: "hexgrid/hexagon_bottomhalf.bin",
  bytes: 541,
  lastChange: "2026-06-02T13:16:42.018Z"
}, {
  filename: "hexgrid/hexagon_bottomhalf.json",
  bytes: 10080,
  lastChange: "2026-06-02T13:16:42.018Z"
}, {
  filename: "hexgrid/hexagon_full.bin",
  bytes: 623,
  lastChange: "2026-06-02T13:16:42.018Z"
}, {
  filename: "hexgrid/hexagon_full.json",
  bytes: 13125,
  lastChange: "2026-06-02T13:16:42.018Z"
}, {
  filename: "hexgrid/hexagon_gem.bin",
  bytes: 501,
  lastChange: "2026-06-02T13:16:42.018Z"
}, {
  filename: "hexgrid/hexagon_gem.json",
  bytes: 10116,
  lastChange: "2026-06-02T13:16:42.018Z"
}, {
  filename: "hexgrid/hexagon_lefthalf.bin",
  bytes: 514,
  lastChange: "2026-06-02T13:16:42.018Z"
}, {
  filename: "hexgrid/hexagon_lefthalf.json",
  bytes: 8106,
  lastChange: "2026-06-02T13:16:42.019Z"
}, {
  filename: "hexgrid/hexagon_nobevel_hard.bin",
  bytes: 409,
  lastChange: "2026-06-02T13:16:42.019Z"
}, {
  filename: "hexgrid/hexagon_nobevel_hard.json",
  bytes: 5472,
  lastChange: "2026-06-02T13:16:42.019Z"
}, {
  filename: "hexgrid/hexagon_nobevel_med.bin",
  bytes: 409,
  lastChange: "2026-06-02T13:16:42.019Z"
}, {
  filename: "hexgrid/hexagon_nobevel_med.json",
  bytes: 5671,
  lastChange: "2026-06-02T13:16:42.019Z"
}, {
  filename: "hexgrid/hexagon_nobevel_soft.bin",
  bytes: 415,
  lastChange: "2026-06-02T13:16:42.019Z"
}, {
  filename: "hexgrid/hexagon_nobevel_soft.json",
  bytes: 6643,
  lastChange: "2026-06-02T13:16:42.019Z"
}, {
  filename: "hexgrid/hexagon_righthalf.bin",
  bytes: 536,
  lastChange: "2026-06-02T13:16:42.019Z"
}, {
  filename: "hexgrid/hexagon_righthalf.json",
  bytes: 8118,
  lastChange: "2026-06-02T13:16:42.019Z"
}, {
  filename: "hexgrid/hexagon_tophalf.bin",
  bytes: 590,
  lastChange: "2026-06-02T13:16:42.019Z"
}, {
  filename: "hexgrid/hexagon_tophalf.json",
  bytes: 10028,
  lastChange: "2026-06-02T13:16:42.019Z"
}, {
  filename: "home/jellyfish.bin",
  bytes: 24517,
  lastChange: "2026-06-02T13:16:42.020Z"
}, {
  filename: "home/jellyfish.json",
  bytes: 1774016,
  lastChange: "2026-06-02T13:16:42.026Z"
}, {
  filename: "home/logo.json",
  bytes: 147442,
  lastChange: "2026-06-02T13:16:42.026Z"
}, {
  filename: "jellyfish/bulb3.json",
  bytes: 7081,
  lastChange: "2026-06-02T13:16:42.026Z"
}, {
  filename: "logo/AT_logo.bin",
  bytes: 15200,
  lastChange: "2026-06-02T13:16:42.027Z"
}, {
  filename: "logo/AT_logo.json",
  bytes: 1669699,
  lastChange: "2026-06-02T13:16:42.029Z"
}, {
  filename: "logo/AT_logo2.bin",
  bytes: 11676,
  lastChange: "2026-06-02T13:16:42.029Z"
}, {
  filename: "logo_animation/A_logo_base.bin",
  bytes: 7579,
  lastChange: "2026-06-02T13:16:42.029Z"
}, {
  filename: "logo_animation/A_logo_base.json",
  bytes: 576458,
  lastChange: "2026-06-02T13:16:42.030Z"
}, {
  filename: "logo_animation/A_logoanimation_N.json",
  bytes: 3860753,
  lastChange: "2026-06-02T13:16:42.036Z"
}, {
  filename: "logo_animation/A_logoanimation_P.json",
  bytes: 3874374,
  lastChange: "2026-06-02T13:16:42.042Z"
}, {
  filename: "logo_animation/A_logorest.json",
  bytes: 181383,
  lastChange: "2026-06-02T13:16:42.043Z"
}, {
  filename: "logo_animation/ring_logo_base.bin",
  bytes: 6504,
  lastChange: "2026-06-02T13:16:42.043Z"
}, {
  filename: "logo_animation/ring_logo_base.json",
  bytes: 533092,
  lastChange: "2026-06-02T13:16:42.044Z"
}, {
  filename: "logo_animation/ring_logoanimation_N.json",
  bytes: 2851800,
  lastChange: "2026-06-02T13:16:42.048Z"
}, {
  filename: "logo_animation/ring_logoanimation_P.json",
  bytes: 2822277,
  lastChange: "2026-06-02T13:16:42.052Z"
}, {
  filename: "logo_animation/ring_logorest.json",
  bytes: 131395,
  lastChange: "2026-06-02T13:16:42.053Z"
}, {
  filename: "panels/2x1.bin",
  bytes: 500,
  lastChange: "2026-06-02T13:16:42.053Z"
}, {
  filename: "panels/2x1.json",
  bytes: 10344,
  lastChange: "2026-06-02T13:16:42.054Z"
}, {
  filename: "panels/2x2.bin",
  bytes: 470,
  lastChange: "2026-06-02T13:16:42.054Z"
}, {
  filename: "panels/2x2.json",
  bytes: 10529,
  lastChange: "2026-06-02T13:16:42.054Z"
}, {
  filename: "panels/2x3.bin",
  bytes: 484,
  lastChange: "2026-06-02T13:16:42.054Z"
}, {
  filename: "panels/2x3.json",
  bytes: 10517,
  lastChange: "2026-06-02T13:16:42.054Z"
}, {
  filename: "panels/2x4.bin",
  bytes: 481,
  lastChange: "2026-06-02T13:16:42.054Z"
}, {
  filename: "panels/2x4.json",
  bytes: 10290,
  lastChange: "2026-06-02T13:16:42.054Z"
}, {
  filename: "panels/3x1.bin",
  bytes: 493,
  lastChange: "2026-06-02T13:16:42.054Z"
}, {
  filename: "panels/3x1.json",
  bytes: 10319,
  lastChange: "2026-06-02T13:16:42.054Z"
}, {
  filename: "panels/3x4.bin",
  bytes: 481,
  lastChange: "2026-06-02T13:16:42.054Z"
}, {
  filename: "panels/3x4.json",
  bytes: 10632,
  lastChange: "2026-06-02T13:16:42.054Z"
}, {
  filename: "panels/5x2.bin",
  bytes: 485,
  lastChange: "2026-06-02T13:16:42.054Z"
}, {
  filename: "panels/5x2.json",
  bytes: 10587,
  lastChange: "2026-06-02T13:16:42.054Z"
}, {
  filename: "panels/5x3.bin",
  bytes: 485,
  lastChange: "2026-06-02T13:16:42.054Z"
}, {
  filename: "panels/5x3.json",
  bytes: 10325,
  lastChange: "2026-06-02T13:16:42.054Z"
}, {
  filename: "particles/at_logo.bin",
  bytes: 2609,
  lastChange: "2026-06-02T13:16:42.055Z"
}, {
  filename: "particles/flower_spine-1024.bin",
  bytes: 7319229,
  lastChange: "2026-06-02T13:16:42.064Z"
}, {
  filename: "particles/flower_spine-128.bin",
  bytes: 133260,
  lastChange: "2026-06-02T13:16:42.064Z"
}, {
  filename: "particles/flower_spine-256.bin",
  bytes: 488380,
  lastChange: "2026-06-02T13:16:42.065Z"
}, {
  filename: "particles/flower_spine-512.bin",
  bytes: 1873490,
  lastChange: "2026-06-02T13:16:42.068Z"
}, {
  filename: "particles/forest-1024.bin",
  bytes: 3083106,
  lastChange: "2026-06-02T13:16:42.073Z"
}, {
  filename: "particles/forest-128.bin",
  bytes: 117132,
  lastChange: "2026-06-02T13:16:42.073Z"
}, {
  filename: "particles/forest-256.bin",
  bytes: 401817,
  lastChange: "2026-06-02T13:16:42.074Z"
}, {
  filename: "particles/forest-512.bin",
  bytes: 876944,
  lastChange: "2026-06-02T13:16:42.076Z"
}, {
  filename: "particles/tree-128.bin",
  bytes: 820400,
  lastChange: "2026-06-02T13:16:42.078Z"
}, {
  filename: "particles/tree-256.bin",
  bytes: 1572720,
  lastChange: "2026-06-02T13:16:42.082Z"
}, {
  filename: "room/bush.bin",
  bytes: 32724,
  lastChange: "2026-06-02T13:16:42.083Z"
}, {
  filename: "room/bush.json",
  bytes: 1008539,
  lastChange: "2026-06-02T13:16:42.084Z"
}, {
  filename: "room/bush_instances.bin",
  bytes: 1038,
  lastChange: "2026-06-02T13:16:42.084Z"
}, {
  filename: "room/bush_instances.json",
  bytes: 4405,
  lastChange: "2026-06-02T13:16:42.085Z"
}, {
  filename: "room/caustic_plane.bin",
  bytes: 288,
  lastChange: "2026-06-02T13:16:42.085Z"
}, {
  filename: "room/caustic_plane.json",
  bytes: 733,
  lastChange: "2026-06-02T13:16:42.085Z"
}, {
  filename: "room/floor.bin",
  bytes: 353,
  lastChange: "2026-06-02T13:16:42.085Z"
}, {
  filename: "room/floor.json",
  bytes: 571,
  lastChange: "2026-06-02T13:16:42.085Z"
}, {
  filename: "room/glass.bin",
  bytes: 1214,
  lastChange: "2026-06-02T13:16:42.085Z"
}, {
  filename: "room/glass.json",
  bytes: 69091,
  lastChange: "2026-06-02T13:16:42.085Z"
}, {
  filename: "room/land.bin",
  bytes: 11931,
  lastChange: "2026-06-02T13:16:42.085Z"
}, {
  filename: "room/land.json",
  bytes: 858677,
  lastChange: "2026-06-02T13:16:42.088Z"
}, {
  filename: "room/light.bin",
  bytes: 343,
  lastChange: "2026-06-02T13:16:42.088Z"
}, {
  filename: "room/light.json",
  bytes: 2438,
  lastChange: "2026-06-02T13:16:42.089Z"
}, {
  filename: "room/prop.bin",
  bytes: 1584,
  lastChange: "2026-06-02T13:16:42.089Z"
}, {
  filename: "room/prop.json",
  bytes: 113864,
  lastChange: "2026-06-02T13:16:42.089Z"
}, {
  filename: "room/walls.bin",
  bytes: 437,
  lastChange: "2026-06-02T13:16:42.089Z"
}, {
  filename: "room/walls.json",
  bytes: 2827,
  lastChange: "2026-06-02T13:16:42.089Z"
}, {
  filename: "spine/spine.bin",
  bytes: 15117,
  lastChange: "2026-06-02T13:16:42.089Z"
}, {
  filename: "spine/spine.json",
  bytes: 1446457,
  lastChange: "2026-06-02T13:16:42.091Z"
}, {
  filename: "tree_room/cables.bin",
  bytes: 87527,
  lastChange: "2026-06-02T13:16:42.092Z"
}, {
  filename: "tree_room/cables.json",
  bytes: 5747844,
  lastChange: "2026-06-02T13:16:42.109Z"
}, {
  filename: "tree_room/mask.bin",
  bytes: 1663,
  lastChange: "2026-06-02T13:16:42.109Z"
}, {
  filename: "tree_room/mask.json",
  bytes: 76236,
  lastChange: "2026-06-02T13:16:42.110Z"
}, {
  filename: "tree_room/pillars.bin",
  bytes: 3278,
  lastChange: "2026-06-02T13:16:42.110Z"
}, {
  filename: "tree_room/pillars.json",
  bytes: 177901,
  lastChange: "2026-06-02T13:16:42.110Z"
}, {
  filename: "tree_room/rock_L.bin",
  bytes: 5004,
  lastChange: "2026-06-02T13:16:42.110Z"
}, {
  filename: "tree_room/rock_L.json",
  bytes: 277142,
  lastChange: "2026-06-02T13:16:42.111Z"
}, {
  filename: "tree_room/rock_R.bin",
  bytes: 12253,
  lastChange: "2026-06-02T13:16:42.112Z"
}, {
  filename: "tree_room/rock_R.json",
  bytes: 950266,
  lastChange: "2026-06-02T13:16:42.115Z"
}, {
  filename: "tree_room/rocky_soil.bin",
  bytes: 68637,
  lastChange: "2026-06-02T13:16:42.115Z"
}, {
  filename: "tree_room/rocky_soil.json",
  bytes: 6397432,
  lastChange: "2026-06-02T13:16:42.134Z"
}, {
  filename: "tree_room/sand.bin",
  bytes: 6714,
  lastChange: "2026-06-02T13:16:42.135Z"
}, {
  filename: "tree_room/sand.json",
  bytes: 531248,
  lastChange: "2026-06-02T13:16:42.136Z"
}, {
  filename: "tree_room/structure.bin",
  bytes: 145133,
  lastChange: "2026-06-02T13:16:42.137Z"
}, {
  filename: "tree_room/structure.json",
  bytes: 13120879,
  lastChange: "2026-06-02T13:16:42.176Z"
}, {
  filename: "tree_room/tree.bin",
  bytes: 555893,
  lastChange: "2026-06-02T13:16:42.179Z"
}, {
  filename: "tree_room/tree.json",
  bytes: 33329808,
  lastChange: "2026-06-02T13:16:42.282Z"
}, {
  filename: "tree_room/treePCv3-128.bin",
  bytes: 83020,
  lastChange: "2026-06-02T13:16:42.283Z"
}, {
  filename: "tree_room/treePCv3-128.json",
  bytes: 1226047,
  lastChange: "2026-06-02T13:16:42.289Z"
}, {
  filename: "tree_room/treePCv3-256.bin",
  bytes: 309738,
  lastChange: "2026-06-02T13:16:42.289Z"
}, {
  filename: "tree_room/treePCv3-256.json",
  bytes: 4900620,
  lastChange: "2026-06-02T13:16:42.309Z"
}, {
  filename: "tree_room/tree_leaves.bin",
  bytes: 119158,
  lastChange: "2026-06-02T13:16:42.310Z"
}, {
  filename: "tree_room/tree_leaves.json",
  bytes: 3188740,
  lastChange: "2026-06-02T13:16:42.323Z"
}, {
  filename: "tree_room/tree_trunk.bin",
  bytes: 240352,
  lastChange: "2026-06-02T13:16:42.324Z"
}, {
  filename: "tree_room/tree_trunk.json",
  bytes: 20659103,
  lastChange: "2026-06-02T13:16:42.387Z"
}, {
  filename: "tree_room/walls.bin",
  bytes: 7394,
  lastChange: "2026-06-02T13:16:42.388Z"
}, {
  filename: "tree_room/walls.json",
  bytes: 634977,
  lastChange: "2026-06-02T13:16:42.389Z"
}, {
  filename: "tree_room/water.bin",
  bytes: 279,
  lastChange: "2026-06-02T13:16:42.389Z"
}, {
  filename: "tree_room/water.json",
  bytes: 490,
  lastChange: "2026-06-02T13:16:42.390Z"
}, {
  filename: "work/chainlink.bin",
  bytes: 5774,
  lastChange: "2026-06-02T13:16:42.390Z"
}, {
  filename: "work/chainlink.json",
  bytes: 472723,
  lastChange: "2026-06-02T13:16:42.391Z"
}, {
  filename: "work/cube.bin",
  bytes: 2067,
  lastChange: "2026-06-02T13:16:42.391Z"
}, {
  filename: "work/cube.json",
  bytes: 130520,
  lastChange: "2026-06-02T13:16:42.392Z"
}, {
  filename: "work/spline_animation_test_v04-SPLINES.json",
  bytes: 223521,
  lastChange: "2026-06-02T13:16:42.393Z"
}, {
  filename: "work/splines_anim4-SPLINES.json",
  bytes: 41076,
  lastChange: "2026-06-02T13:16:42.393Z"
}, {
  filename: "work/splines_anim5-SPLINES.json",
  bytes: 41052,
  lastChange: "2026-06-02T13:16:42.393Z"
}, {
  filename: "work/swirlSplines-SPLINES.json",
  bytes: 54038,
  lastChange: "2026-06-02T13:16:42.394Z"
}, {
  filename: "work/swirl_12-SPLINES.json",
  bytes: 510918,
  lastChange: "2026-06-02T13:16:42.396Z"
}];
window.UIL_ASSETS_TEXTURES = [{
  filename: "_lighting/arealights.json",
  bytes: 307348,
  lastChange: "2026-06-02T13:16:42.398Z"
}, {
  filename: "_lightvolume/light-mask.jpg",
  bytes: 5236,
  lastChange: "2026-06-02T13:16:42.398Z"
}, {
  filename: "_lightvolume/light.jpg",
  bytes: 17350,
  lastChange: "2026-06-02T13:16:42.399Z"
}, {
  filename: "_scenelayout/black.jpg",
  bytes: 1129,
  lastChange: "2026-06-02T13:16:42.399Z"
}, {
  filename: "_scenelayout/empty_mro.jpg",
  bytes: 1110,
  lastChange: "2026-06-02T13:16:42.399Z"
}, {
  filename: "_scenelayout/empty_mro.ktx2",
  bytes: 492,
  lastChange: "2026-06-02T13:16:42.399Z"
}, {
  filename: "_scenelayout/empty_normal.ktx2",
  bytes: 493,
  lastChange: "2026-06-02T13:16:42.399Z"
}, {
  filename: "_scenelayout/empty_normal.png",
  bytes: 95,
  lastChange: "2026-06-02T13:16:42.399Z"
}, {
  filename: "_scenelayout/invert.cube",
  bytes: 288,
  lastChange: "2026-06-02T13:16:42.399Z"
}, {
  filename: "_scenelayout/mask.jpg",
  bytes: 1129,
  lastChange: "2026-06-02T13:16:42.399Z"
}, {
  filename: "_scenelayout/uv.jpg",
  bytes: 17100,
  lastChange: "2026-06-02T13:16:42.399Z"
}, {
  filename: "_temp/Star 2.png",
  bytes: 442,
  lastChange: "2026-06-02T13:16:42.399Z"
}, {
  filename: "_temp/arrow.png",
  bytes: 697,
  lastChange: "2026-06-02T13:16:42.400Z"
}, {
  filename: "_temp/contact.jpg",
  bytes: 639238,
  lastChange: "2026-06-02T13:16:42.402Z"
}, {
  filename: "_temp/globe.png",
  bytes: 293996,
  lastChange: "2026-06-02T13:16:42.404Z"
}, {
  filename: "_temp/star.png",
  bytes: 790,
  lastChange: "2026-06-02T13:16:42.404Z"
}, {
  filename: "lab.jpg",
  bytes: 179503,
  lastChange: "2026-06-02T13:16:42.405Z"
}, {
  filename: "particle/matcap3.ktx2",
  bytes: 1951,
  lastChange: "2026-06-02T13:16:42.405Z"
}, {
  filename: "particle/matcap3.png",
  bytes: 6734,
  lastChange: "2026-06-02T13:16:42.406Z"
}, {
  filename: "pbr/alien_cracked_2_basecolor.ktx2",
  bytes: 55172,
  lastChange: "2026-06-02T13:16:42.406Z"
}, {
  filename: "pbr/alien_cracked_2_basecolor.png",
  bytes: 239528,
  lastChange: "2026-06-02T13:16:42.406Z"
}, {
  filename: "pbr/alien_cracked_2_mro.png",
  bytes: 223502,
  lastChange: "2026-06-02T13:16:42.407Z"
}, {
  filename: "pbr/alien_cracked_2_normal.png",
  bytes: 251872,
  lastChange: "2026-06-02T13:16:42.407Z"
}, {
  filename: "pbr/black.png",
  bytes: 82,
  lastChange: "2026-06-02T13:16:42.407Z"
}, {
  filename: "pbr/cargo_mro.png",
  bytes: 142067,
  lastChange: "2026-06-02T13:16:42.408Z"
}, {
  filename: "pbr/cargo_normal.png",
  bytes: 137308,
  lastChange: "2026-06-02T13:16:42.408Z"
}, {
  filename: "pbr/cliffs_BaseColor.png",
  bytes: 232168,
  lastChange: "2026-06-02T13:16:42.409Z"
}, {
  filename: "pbr/cliffs_MRO.ktx2",
  bytes: 40978,
  lastChange: "2026-06-02T13:16:42.409Z"
}, {
  filename: "pbr/cliffs_MRO.png",
  bytes: 186154,
  lastChange: "2026-06-02T13:16:42.410Z"
}, {
  filename: "pbr/cliffs_Normal.png",
  bytes: 208758,
  lastChange: "2026-06-02T13:16:42.410Z"
}, {
  filename: "pbr/clovers_BaseColor.png",
  bytes: 249856,
  lastChange: "2026-06-02T13:16:42.411Z"
}, {
  filename: "pbr/clovers_MRO.png",
  bytes: 202798,
  lastChange: "2026-06-02T13:16:42.411Z"
}, {
  filename: "pbr/clovers_Normal.png",
  bytes: 258195,
  lastChange: "2026-06-02T13:16:42.412Z"
}, {
  filename: "pbr/corsica_beach-diffuse-RGBM.png",
  bytes: 90672,
  lastChange: "2026-06-02T13:16:42.412Z"
}, {
  filename: "pbr/corsica_beach-specular-RGBM.png",
  bytes: 732570,
  lastChange: "2026-06-02T13:16:42.414Z"
}, {
  filename: "pbr/cracked_ice_basecolor.ktx2",
  bytes: 51750,
  lastChange: "2026-06-02T13:16:42.414Z"
}, {
  filename: "pbr/cracked_ice_basecolor.png",
  bytes: 223486,
  lastChange: "2026-06-02T13:16:42.415Z"
}, {
  filename: "pbr/cracked_ice_mro.png",
  bytes: 177606,
  lastChange: "2026-06-02T13:16:42.415Z"
}, {
  filename: "pbr/cracked_ice_normal.png",
  bytes: 175958,
  lastChange: "2026-06-02T13:16:42.415Z"
}, {
  filename: "pbr/damaged_road_basecolor.png",
  bytes: 203669,
  lastChange: "2026-06-02T13:16:42.416Z"
}, {
  filename: "pbr/damaged_road_mro.ktx2",
  bytes: 51105,
  lastChange: "2026-06-02T13:16:42.416Z"
}, {
  filename: "pbr/damaged_road_mro.png",
  bytes: 233703,
  lastChange: "2026-06-02T13:16:42.417Z"
}, {
  filename: "pbr/damaged_road_normal.ktx2",
  bytes: 44387,
  lastChange: "2026-06-02T13:16:42.417Z"
}, {
  filename: "pbr/damaged_road_normal.png",
  bytes: 2082201,
  lastChange: "2026-06-02T13:16:42.427Z"
}, {
  filename: "pbr/damaged_road_roughness.jpg",
  bytes: 76284,
  lastChange: "2026-06-02T13:16:42.428Z"
}, {
  filename: "pbr/desert_bedrock_basecolor.png",
  bytes: 238535,
  lastChange: "2026-06-02T13:16:42.428Z"
}, {
  filename: "pbr/desert_bedrock_mro.png",
  bytes: 232044,
  lastChange: "2026-06-02T13:16:42.429Z"
}, {
  filename: "pbr/desert_bedrock_normal.png",
  bytes: 229622,
  lastChange: "2026-06-02T13:16:42.429Z"
}, {
  filename: "pbr/dune_BaseColor.png",
  bytes: 240977,
  lastChange: "2026-06-02T13:16:42.430Z"
}, {
  filename: "pbr/dune_MRO.png",
  bytes: 179187,
  lastChange: "2026-06-02T13:16:42.430Z"
}, {
  filename: "pbr/dune_Normal.png",
  bytes: 218905,
  lastChange: "2026-06-02T13:16:42.431Z"
}, {
  filename: "pbr/gold_leaf_basecolor.png",
  bytes: 183040,
  lastChange: "2026-06-02T13:16:42.431Z"
}, {
  filename: "pbr/gold_leaf_mro.png",
  bytes: 8012,
  lastChange: "2026-06-02T13:16:42.431Z"
}, {
  filename: "pbr/gold_leaf_normal.png",
  bytes: 424192,
  lastChange: "2026-06-02T13:16:42.434Z"
}, {
  filename: "pbr/gold_leaf_normal.png.out",
  bytes: 0,
  lastChange: "2026-06-02T13:16:42.434Z"
}, {
  filename: "pbr/gold_ore_basecolor.png",
  bytes: 643561,
  lastChange: "2026-06-02T13:16:42.437Z"
}, {
  filename: "pbr/gold_ore_mro.png",
  bytes: 544875,
  lastChange: "2026-06-02T13:16:42.439Z"
}, {
  filename: "pbr/gold_ore_normal.png",
  bytes: 654667,
  lastChange: "2026-06-02T13:16:42.440Z"
}, {
  filename: "pbr/grey.png",
  bytes: 70,
  lastChange: "2026-06-02T13:16:42.440Z"
}, {
  filename: "pbr/heatshield_BaseColor.png",
  bytes: 422118,
  lastChange: "2026-06-02T13:16:42.443Z"
}, {
  filename: "pbr/heatshield_MRO.png",
  bytes: 256069,
  lastChange: "2026-06-02T13:16:42.445Z"
}, {
  filename: "pbr/heatshield_Normal.png",
  bytes: 205978,
  lastChange: "2026-06-02T13:16:42.446Z"
}, {
  filename: "pbr/jungle_soil_basecolor.png",
  bytes: 482615,
  lastChange: "2026-06-02T13:16:42.449Z"
}, {
  filename: "pbr/jungle_soil_mro.png",
  bytes: 567617,
  lastChange: "2026-06-02T13:16:42.450Z"
}, {
  filename: "pbr/jungle_soil_normal.ktx2",
  bytes: 54644,
  lastChange: "2026-06-02T13:16:42.451Z"
}, {
  filename: "pbr/jungle_soil_normal.png",
  bytes: 571380,
  lastChange: "2026-06-02T13:16:42.452Z"
}, {
  filename: "pbr/lut.png",
  bytes: 16623,
  lastChange: "2026-06-02T13:16:42.452Z"
}, {
  filename: "pbr/maple_parquet_basecolor.png",
  bytes: 455585,
  lastChange: "2026-06-02T13:16:42.455Z"
}, {
  filename: "pbr/maple_parquet_mro.png",
  bytes: 342840,
  lastChange: "2026-06-02T13:16:42.457Z"
}, {
  filename: "pbr/maple_parquet_normal.png",
  bytes: 307514,
  lastChange: "2026-06-02T13:16:42.459Z"
}, {
  filename: "pbr/mud_basecolor.png",
  bytes: 456327,
  lastChange: "2026-06-02T13:16:42.462Z"
}, {
  filename: "pbr/mud_mro.png",
  bytes: 304742,
  lastChange: "2026-06-02T13:16:42.463Z"
}, {
  filename: "pbr/mud_normal.png",
  bytes: 625607,
  lastChange: "2026-06-02T13:16:42.465Z"
}, {
  filename: "pbr/paddedfabric_BaseColor.png",
  bytes: 227230,
  lastChange: "2026-06-02T13:16:42.466Z"
}, {
  filename: "pbr/paddedfabric_MRO.png",
  bytes: 234588,
  lastChange: "2026-06-02T13:16:42.468Z"
}, {
  filename: "pbr/paddedfabric_Normal.png",
  bytes: 375760,
  lastChange: "2026-06-02T13:16:42.470Z"
}, {
  filename: "pbr/spacepanel_BaseColor.png",
  bytes: 414971,
  lastChange: "2026-06-02T13:16:42.473Z"
}, {
  filename: "pbr/spacepanel_MRO.png",
  bytes: 374776,
  lastChange: "2026-06-02T13:16:42.475Z"
}, {
  filename: "pbr/spacepanel_Normal.png",
  bytes: 188130,
  lastChange: "2026-06-02T13:16:42.476Z"
}, {
  filename: "pbr/spacetiles_BaseColor.png",
  bytes: 386128,
  lastChange: "2026-06-02T13:16:42.478Z"
}, {
  filename: "pbr/spacetiles_MRO.png",
  bytes: 293440,
  lastChange: "2026-06-02T13:16:42.480Z"
}, {
  filename: "pbr/spacetiles_Normal.png",
  bytes: 239662,
  lastChange: "2026-06-02T13:16:42.482Z"
}, {
  filename: "pbr/stylized_grass_BaseColor.png",
  bytes: 372121,
  lastChange: "2026-06-02T13:16:42.484Z"
}, {
  filename: "pbr/stylized_grass_MRO.png",
  bytes: 159043,
  lastChange: "2026-06-02T13:16:42.485Z"
}, {
  filename: "pbr/stylized_grass_Normal.png",
  bytes: 297734,
  lastChange: "2026-06-02T13:16:42.487Z"
}, {
  filename: "pbr/teracotta_basecolor.png",
  bytes: 415564,
  lastChange: "2026-06-02T13:16:42.489Z"
}, {
  filename: "pbr/teracotta_mro.png",
  bytes: 351049,
  lastChange: "2026-06-02T13:16:42.491Z"
}, {
  filename: "pbr/teracotta_normal.png",
  bytes: 406126,
  lastChange: "2026-06-02T13:16:42.493Z"
}, {
  filename: "pbr/tomoco_2-diffuse-sRGB.png",
  bytes: 1996,
  lastChange: "2026-06-02T13:16:42.494Z"
}, {
  filename: "pbr/tomoco_2-specular-sRGB.png",
  bytes: 67278,
  lastChange: "2026-06-02T13:16:42.494Z"
}, {
  filename: "pbr/tomoco_studio-diffuse-RGBM.png",
  bytes: 3613,
  lastChange: "2026-06-02T13:16:42.494Z"
}, {
  filename: "pbr/tomoco_studio-specular-RGBM.png",
  bytes: 93991,
  lastChange: "2026-06-02T13:16:42.495Z"
}, {
  filename: "pbr/wet_paint_basecolor.png",
  bytes: 90754,
  lastChange: "2026-06-02T13:16:42.496Z"
}, {
  filename: "pbr/wet_paint_mro.png",
  bytes: 174228,
  lastChange: "2026-06-02T13:16:42.497Z"
}, {
  filename: "pbr/wet_paint_normal.png",
  bytes: 366403,
  lastChange: "2026-06-02T13:16:42.499Z"
}, {
  filename: "pbr/wood_parquet_basecolor.png",
  bytes: 601896,
  lastChange: "2026-06-02T13:16:42.502Z"
}, {
  filename: "pbr/wood_parquet_mro.png",
  bytes: 200927,
  lastChange: "2026-06-02T13:16:42.503Z"
}, {
  filename: "pbr/wood_parquet_normal.png",
  bytes: 324009,
  lastChange: "2026-06-02T13:16:42.505Z"
}, {
  filename: "pbr/woodplanks_basecolor.png",
  bytes: 336445,
  lastChange: "2026-06-02T13:16:42.507Z"
}, {
  filename: "pbr/woodplanks_mro.png",
  bytes: 351315,
  lastChange: "2026-06-02T13:16:42.510Z"
}, {
  filename: "pbr/woodplanks_normal.ktx2",
  bytes: 39899,
  lastChange: "2026-06-02T13:16:42.510Z"
}, {
  filename: "pbr/woodplanks_normal.png",
  bytes: 316381,
  lastChange: "2026-06-02T13:16:42.511Z"
}, {
  filename: "room/1234.ktx2",
  bytes: 77280,
  lastChange: "2026-06-02T13:16:42.512Z"
}, {
  filename: "room/1234.png",
  bytes: 585845,
  lastChange: "2026-06-02T13:16:42.513Z"
}, {
  filename: "room/Landscape_default_Basecolor.jpg",
  bytes: 525754,
  lastChange: "2026-06-02T13:16:42.514Z"
}, {
  filename: "room/Landscape_default_Basecolor.ktx2",
  bytes: 168665,
  lastChange: "2026-06-02T13:16:42.515Z"
}, {
  filename: "room/Landscape_default_MRO.jpg",
  bytes: 254829,
  lastChange: "2026-06-02T13:16:42.515Z"
}, {
  filename: "room/Landscape_default_MRO.ktx2",
  bytes: 150616,
  lastChange: "2026-06-02T13:16:42.516Z"
}, {
  filename: "room/Landscape_default_Normal.jpg",
  bytes: 496544,
  lastChange: "2026-06-02T13:16:42.517Z"
}, {
  filename: "room/Landscape_default_Normal.ktx2",
  bytes: 169600,
  lastChange: "2026-06-02T13:16:42.518Z"
}, {
  filename: "room/caustic.jpg",
  bytes: 114975,
  lastChange: "2026-06-02T13:16:42.518Z"
}, {
  filename: "room/concrete-polished-normal.jpg",
  bytes: 14094,
  lastChange: "2026-06-02T13:16:42.518Z"
}, {
  filename: "room/concrete-polished-normal.ktx2",
  bytes: 3861,
  lastChange: "2026-06-02T13:16:42.518Z"
}, {
  filename: "room/concrete_light_mro.jpg",
  bytes: 147650,
  lastChange: "2026-06-02T13:16:42.519Z"
}, {
  filename: "room/concrete_light_mro.ktx2",
  bytes: 30851,
  lastChange: "2026-06-02T13:16:42.519Z"
}, {
  filename: "room/damaged_road_normal.jpg",
  bytes: 219612,
  lastChange: "2026-06-02T13:16:42.519Z"
}, {
  filename: "room/floor-lightbounce.jpg",
  bytes: 11996,
  lastChange: "2026-06-02T13:16:42.520Z"
}, {
  filename: "room/floor-lightbounce.ktx2",
  bytes: 13045,
  lastChange: "2026-06-02T13:16:42.520Z"
}, {
  filename: "room/floor_DefaultMaterial_MRO.png",
  bytes: 16903,
  lastChange: "2026-06-02T13:16:42.520Z"
}, {
  filename: "room/floor_DefaultMaterial_Normal.png",
  bytes: 1671655,
  lastChange: "2026-06-02T13:16:42.523Z"
}, {
  filename: "room/floor_diffuse.jpg",
  bytes: 189007,
  lastChange: "2026-06-02T13:16:42.523Z"
}, {
  filename: "room/floor_lightmap.jpg",
  bytes: 149858,
  lastChange: "2026-06-02T13:16:42.523Z"
}, {
  filename: "room/floor_lightmap_bw.jpg",
  bytes: 241016,
  lastChange: "2026-06-02T13:16:42.524Z"
}, {
  filename: "room/floor_lightmap_bw2.jpg",
  bytes: 157668,
  lastChange: "2026-06-02T13:16:42.525Z"
}, {
  filename: "room/land_lightmap_bw.jpg",
  bytes: 242943,
  lastChange: "2026-06-02T13:16:42.525Z"
}, {
  filename: "room/landscape_lightmap.jpg",
  bytes: 64051,
  lastChange: "2026-06-02T13:16:42.525Z"
}, {
  filename: "room/landscape_lightmap2.jpg",
  bytes: 225561,
  lastChange: "2026-06-02T13:16:42.526Z"
}, {
  filename: "room/matcap-test.jpg",
  bytes: 51288,
  lastChange: "2026-06-02T13:16:42.526Z"
}, {
  filename: "room/matcap-test.ktx2",
  bytes: 44610,
  lastChange: "2026-06-02T13:16:42.526Z"
}, {
  filename: "room/matcap.jpg",
  bytes: 6517,
  lastChange: "2026-06-02T13:16:42.527Z"
}, {
  filename: "room/pano-ATv6-1700435330543-diffuse-sRGB.ktx2",
  bytes: 1905,
  lastChange: "2026-06-02T13:16:42.527Z"
}, {
  filename: "room/pano-ATv6-1700435330543-diffuse-sRGB.png",
  bytes: 6782,
  lastChange: "2026-06-02T13:16:42.527Z"
}, {
  filename: "room/pano-ATv6-1700435330543-specular-sRGB.png",
  bytes: 77951,
  lastChange: "2026-06-02T13:16:42.527Z"
}, {
  filename: "room/pano-ATv6-1700435330543.jpg",
  bytes: 37436,
  lastChange: "2026-06-02T13:16:42.528Z"
}, {
  filename: "room/pano-ATv6-1700435330543.ktx2",
  bytes: 26680,
  lastChange: "2026-06-02T13:16:42.528Z"
}, {
  filename: "room/prop_lightmap.jpg",
  bytes: 73853,
  lastChange: "2026-06-02T13:16:42.528Z"
}, {
  filename: "room/prop_lightmap.ktx2",
  bytes: 32813,
  lastChange: "2026-06-02T13:16:42.528Z"
}, {
  filename: "room/room_AO.jpg",
  bytes: 138730,
  lastChange: "2026-06-02T13:16:42.529Z"
}, {
  filename: "room/room_combined.jpg",
  bytes: 241713,
  lastChange: "2026-06-02T13:16:42.530Z"
}, {
  filename: "room/room_combined.ktx2",
  bytes: 157955,
  lastChange: "2026-06-02T13:16:42.531Z"
}, {
  filename: "room/room_lightmap_bw.jpg",
  bytes: 258637,
  lastChange: "2026-06-02T13:16:42.531Z"
}, {
  filename: "room/tomoco_studio-diffuse-sRGB.ktx2",
  bytes: 5328,
  lastChange: "2026-06-02T13:16:42.531Z"
}, {
  filename: "room/tomoco_studio-diffuse-sRGB.png",
  bytes: 37012,
  lastChange: "2026-06-02T13:16:42.532Z"
}, {
  filename: "room/tomoco_studio-specular-RGBM.ktx2",
  bytes: 99008,
  lastChange: "2026-06-02T13:16:42.532Z"
}, {
  filename: "room/tomoco_studio-specular-RGBM.png",
  bytes: 811559,
  lastChange: "2026-06-02T13:16:42.534Z"
}, {
  filename: "room/wall-bouncelight.jpg",
  bytes: 12054,
  lastChange: "2026-06-02T13:16:42.534Z"
}, {
  filename: "room/wall-bouncelight.ktx2",
  bytes: 14297,
  lastChange: "2026-06-02T13:16:42.534Z"
}, {
  filename: "room/walls_default_MRO.png",
  bytes: 3351861,
  lastChange: "2026-06-02T13:16:42.539Z"
}, {
  filename: "room/walls_diffuse.jpg",
  bytes: 137675,
  lastChange: "2026-06-02T13:16:42.540Z"
}, {
  filename: "room/walls_lightmap.jpg",
  bytes: 324921,
  lastChange: "2026-06-02T13:16:42.540Z"
}, {
  filename: "tree_room/4141-normal.jpg",
  bytes: 170168,
  lastChange: "2026-06-02T13:16:42.541Z"
}, {
  filename: "tree_room/4141-normal.ktx2",
  bytes: 62662,
  lastChange: "2026-06-02T13:16:42.541Z"
}, {
  filename: "tree_room/CABLES___CyclesBake_COMBINED.jpg",
  bytes: 209206,
  lastChange: "2026-06-02T13:16:42.542Z"
}, {
  filename: "tree_room/CABLES___CyclesBake_COMBINED.ktx2",
  bytes: 100626,
  lastChange: "2026-06-02T13:16:42.542Z"
}, {
  filename: "tree_room/CABLES___PBR_AT_MRO.jpg",
  bytes: 78098,
  lastChange: "2026-06-02T13:16:42.543Z"
}, {
  filename: "tree_room/CABLES___PBR_AT_MRO.ktx2",
  bytes: 28218,
  lastChange: "2026-06-02T13:16:42.543Z"
}, {
  filename: "tree_room/CABLES___PBR_Normal.jpg",
  bytes: 465819,
  lastChange: "2026-06-02T13:16:42.546Z"
}, {
  filename: "tree_room/CABLES___PBR_Normal.ktx2",
  bytes: 131543,
  lastChange: "2026-06-02T13:16:42.546Z"
}, {
  filename: "tree_room/PILLARS___CyclesBake_COMBINED.jpg",
  bytes: 61535,
  lastChange: "2026-06-02T13:16:42.546Z"
}, {
  filename: "tree_room/PILLARS___CyclesBake_COMBINED.ktx2",
  bytes: 48879,
  lastChange: "2026-06-02T13:16:42.547Z"
}, {
  filename: "tree_room/PILLARS___PBR_AT_MRO.jpg",
  bytes: 178004,
  lastChange: "2026-06-02T13:16:42.548Z"
}, {
  filename: "tree_room/PILLARS___PBR_AT_MRO.ktx2",
  bytes: 67994,
  lastChange: "2026-06-02T13:16:42.548Z"
}, {
  filename: "tree_room/PILLARS___PBR_Normal.jpg",
  bytes: 257549,
  lastChange: "2026-06-02T13:16:42.549Z"
}, {
  filename: "tree_room/PILLARS___PBR_Normal.ktx2",
  bytes: 79488,
  lastChange: "2026-06-02T13:16:42.550Z"
}, {
  filename: "tree_room/ROCKY_SOIL___CyclesBake_COMBINED.jpg",
  bytes: 62986,
  lastChange: "2026-06-02T13:16:42.550Z"
}, {
  filename: "tree_room/ROCKY_SOIL___CyclesBake_COMBINED.ktx2",
  bytes: 38157,
  lastChange: "2026-06-02T13:16:42.550Z"
}, {
  filename: "tree_room/ROCKY_SOIL___PBR_AT_MRO.jpg",
  bytes: 216252,
  lastChange: "2026-06-02T13:16:42.551Z"
}, {
  filename: "tree_room/ROCKY_SOIL___PBR_AT_MRO.ktx2",
  bytes: 62877,
  lastChange: "2026-06-02T13:16:42.552Z"
}, {
  filename: "tree_room/ROCKY_SOIL___PBR_Normal.jpg",
  bytes: 1058996,
  lastChange: "2026-06-02T13:16:42.555Z"
}, {
  filename: "tree_room/ROCKY_SOIL___PBR_Normal.ktx2",
  bytes: 174547,
  lastChange: "2026-06-02T13:16:42.556Z"
}, {
  filename: "tree_room/ROCK_L___CyclesBake_COMBINED.jpg",
  bytes: 42346,
  lastChange: "2026-06-02T13:16:42.556Z"
}, {
  filename: "tree_room/ROCK_L___CyclesBake_COMBINED.ktx2",
  bytes: 27408,
  lastChange: "2026-06-02T13:16:42.556Z"
}, {
  filename: "tree_room/ROCK_L___PBR_AT_MRO.jpg",
  bytes: 135135,
  lastChange: "2026-06-02T13:16:42.557Z"
}, {
  filename: "tree_room/ROCK_L___PBR_AT_MRO.ktx2",
  bytes: 48823,
  lastChange: "2026-06-02T13:16:42.557Z"
}, {
  filename: "tree_room/ROCK_L___PBR_Normal.jpg",
  bytes: 613631,
  lastChange: "2026-06-02T13:16:42.560Z"
}, {
  filename: "tree_room/ROCK_L___PBR_Normal.ktx2",
  bytes: 138030,
  lastChange: "2026-06-02T13:16:42.561Z"
}, {
  filename: "tree_room/ROCK_R___CyclesBake_COMBINED.jpg",
  bytes: 85092,
  lastChange: "2026-06-02T13:16:42.561Z"
}, {
  filename: "tree_room/ROCK_R___CyclesBake_COMBINED.ktx2",
  bytes: 50354,
  lastChange: "2026-06-02T13:16:42.561Z"
}, {
  filename: "tree_room/ROCK_R___PBR_AT_MRO.jpg",
  bytes: 141576,
  lastChange: "2026-06-02T13:16:42.562Z"
}, {
  filename: "tree_room/ROCK_R___PBR_AT_MRO.ktx2",
  bytes: 44004,
  lastChange: "2026-06-02T13:16:42.562Z"
}, {
  filename: "tree_room/ROCK_R___PBR_Normal.jpg",
  bytes: 570241,
  lastChange: "2026-06-02T13:16:42.565Z"
}, {
  filename: "tree_room/ROCK_R___PBR_Normal.ktx2",
  bytes: 162237,
  lastChange: "2026-06-02T13:16:42.565Z"
}, {
  filename: "tree_room/SAND___CyclesBake_COMBINED.jpg",
  bytes: 68097,
  lastChange: "2026-06-02T13:16:42.566Z"
}, {
  filename: "tree_room/SAND___CyclesBake_COMBINED.ktx2",
  bytes: 48609,
  lastChange: "2026-06-02T13:16:42.566Z"
}, {
  filename: "tree_room/SAND___PBR_AT_MRO.jpg",
  bytes: 44115,
  lastChange: "2026-06-02T13:16:42.566Z"
}, {
  filename: "tree_room/SAND___PBR_AT_MRO.ktx2",
  bytes: 19974,
  lastChange: "2026-06-02T13:16:42.567Z"
}, {
  filename: "tree_room/SAND___PBR_Normal.jpg",
  bytes: 466738,
  lastChange: "2026-06-02T13:16:42.569Z"
}, {
  filename: "tree_room/SAND___PBR_Normal.ktx2",
  bytes: 126734,
  lastChange: "2026-06-02T13:16:42.569Z"
}, {
  filename: "tree_room/STRUCTURE___CyclesBake_COMBINED.jpg",
  bytes: 276219,
  lastChange: "2026-06-02T13:16:42.570Z"
}, {
  filename: "tree_room/STRUCTURE___CyclesBake_COMBINED.ktx2",
  bytes: 128224,
  lastChange: "2026-06-02T13:16:42.571Z"
}, {
  filename: "tree_room/STRUCTURE___PBR_AT_MRO.jpg",
  bytes: 370630,
  lastChange: "2026-06-02T13:16:42.573Z"
}, {
  filename: "tree_room/STRUCTURE___PBR_AT_MRO.ktx2",
  bytes: 106212,
  lastChange: "2026-06-02T13:16:42.573Z"
}, {
  filename: "tree_room/STRUCTURE___PBR_Normal.jpg",
  bytes: 95808,
  lastChange: "2026-06-02T13:16:42.574Z"
}, {
  filename: "tree_room/STRUCTURE___PBR_Normal.ktx2",
  bytes: 45357,
  lastChange: "2026-06-02T13:16:42.574Z"
}, {
  filename: "tree_room/TREE___CyclesBake_COMBINED.jpg",
  bytes: 13416,
  lastChange: "2026-06-02T13:16:42.575Z"
}, {
  filename: "tree_room/TREE___PBR_Normal.jpg",
  bytes: 14144,
  lastChange: "2026-06-02T13:16:42.575Z"
}, {
  filename: "tree_room/TREE_leaves___CyclesBake_COMBINED.jpg",
  bytes: 700192,
  lastChange: "2026-06-02T13:16:42.576Z"
}, {
  filename: "tree_room/TREE_leaves___PBR_AT_MRO.jpg",
  bytes: 1020148,
  lastChange: "2026-06-02T13:16:42.580Z"
}, {
  filename: "tree_room/TREE_leaves___PBR_Alpha.jpg",
  bytes: 785473,
  lastChange: "2026-06-02T13:16:42.583Z"
}, {
  filename: "tree_room/TREE_trunk_branches___CyclesBake_COMBINED.jpg",
  bytes: 366174,
  lastChange: "2026-06-02T13:16:42.584Z"
}, {
  filename: "tree_room/TREE_trunk_branches___PBR_AT_MRO.jpg",
  bytes: 1078760,
  lastChange: "2026-06-02T13:16:42.586Z"
}, {
  filename: "tree_room/WALLS_CEILING___CyclesBake_COMBINED.jpg",
  bytes: 95813,
  lastChange: "2026-06-02T13:16:42.587Z"
}, {
  filename: "tree_room/WALLS_CEILING___CyclesBake_COMBINED.ktx2",
  bytes: 57497,
  lastChange: "2026-06-02T13:16:42.587Z"
}, {
  filename: "tree_room/WALLS_CEILING___PBR_AT_MRO.jpg",
  bytes: 20199,
  lastChange: "2026-06-02T13:16:42.587Z"
}, {
  filename: "tree_room/WALLS_CEILING___PBR_AT_MRO.ktx2",
  bytes: 2578,
  lastChange: "2026-06-02T13:16:42.587Z"
}, {
  filename: "tree_room/WALLS_CEILING___PBR_Normal.jpg",
  bytes: 84456,
  lastChange: "2026-06-02T13:16:42.588Z"
}, {
  filename: "tree_room/WALLS_CEILING___PBR_Normal.ktx2",
  bytes: 32846,
  lastChange: "2026-06-02T13:16:42.588Z"
}, {
  filename: "tree_room/blck.jpg",
  bytes: 1131,
  lastChange: "2026-06-02T13:16:42.588Z"
}, {
  filename: "tree_room/matcap_tree_room.jpg",
  bytes: 90331,
  lastChange: "2026-06-02T13:16:42.588Z"
}, {
  filename: "tree_room/matcap_tree_room.png",
  bytes: 465123,
  lastChange: "2026-06-02T13:16:42.589Z"
}, {
  filename: "tree_room/waternormals.jpg",
  bytes: 26768,
  lastChange: "2026-06-02T13:16:42.590Z"
}, {
  filename: "ui/arrow.png",
  bytes: 697,
  lastChange: "2026-06-02T13:16:42.590Z"
}, {
  filename: "ui/at-labrds.jpg",
  bytes: 12913,
  lastChange: "2026-06-02T13:16:42.590Z"
}, {
  filename: "ui/close.svg",
  bytes: 766,
  lastChange: "2026-06-02T13:16:42.590Z"
}, {
  filename: "ui/fb.png",
  bytes: 330,
  lastChange: "2026-06-02T13:16:42.590Z"
}, {
  filename: "ui/globe.png",
  bytes: 128953,
  lastChange: "2026-06-02T13:16:42.591Z"
}, {
  filename: "ui/ig.png",
  bytes: 5024,
  lastChange: "2026-06-02T13:16:42.591Z"
}, {
  filename: "ui/in.png",
  bytes: 2886,
  lastChange: "2026-06-02T13:16:42.591Z"
}, {
  filename: "ui/star.png",
  bytes: 790,
  lastChange: "2026-06-02T13:16:42.591Z"
}, {
  filename: "ui/tw.png",
  bytes: 4965,
  lastChange: "2026-06-02T13:16:42.591Z"
}, {
  filename: "unsupported-bg.jpg",
  bytes: 196572,
  lastChange: "2026-06-02T13:16:42.592Z"
}, {
  filename: "work/env1.jpg",
  bytes: 21655,
  lastChange: "2026-06-02T13:16:42.592Z"
}, {
  filename: "work/env1.ktx2",
  bytes: 21416,
  lastChange: "2026-06-02T13:16:42.593Z"
}, {
  filename: "work/ewnv0.jpg",
  bytes: 33874,
  lastChange: "2026-06-02T13:16:42.593Z"
}, {
  filename: "work/frostednormal.jpg",
  bytes: 12487,
  lastChange: "2026-06-02T13:16:42.593Z"
}, {
  filename: "work/frostednormal.png",
  bytes: 1268607,
  lastChange: "2026-06-02T13:16:42.595Z"
}, {
  filename: "work/test.jpg",
  bytes: 48571,
  lastChange: "2026-06-02T13:16:42.595Z"
}, {
  filename: "work/test.ktx2",
  bytes: 22568,
  lastChange: "2026-06-02T13:16:42.595Z"
}];
Class(function Antimatter(_num, _config, _renderer = World.RENDERER, _pointData = null) {
  Inherit(this, AntimatterFBO);
  var _geometry;
  var _this = this;
  var _drawLimit = _num;
  var _size = function findSize() {
    if (_config.pot) {
      return Math.pow(2, Math.ceil(Math.log(Math.sqrt(_num)) / Math.log(2)));
    } else {
      return Math.ceil(Math.sqrt(_num));
    }
  }();
  async function createBuffer() {
    let {
      geometry: geometry,
      vertices: vertices,
      attribs: attribs,
      usedDepth: usedDepth
    } = await AntimatterUtil.createBufferArray(_size, _num, _config, _pointData);
    _this.vertices = _this.cloneVertices ? vertices.clone() : vertices;
    (_geometry = geometry.clone(true)).drawRange.end = _drawLimit;
    _this.vertices.geometry = _geometry;
    _this.attribs = _this.random = attribs;
    _this.textureUsedDepth = usedDepth;
    _this.init(_geometry, _renderer, _size);
  }
  defer(createBuffer);
  this.createFloatArray = function (components = 3) {
    return new Float32Array(_size * _size * components);
  };
  this.createFloatArrayAsync = async function (components = 3, freshCopy) {
    let {
      array: array
    } = await AntimatterUtil.createFloatArray(_size * _size * components, freshCopy);
    return array;
  };
  this.ready = function (callback) {
    return _this.wait(_this, "vertices");
  };
  this.useShader = function (vs, fs, params) {
    if (typeof fs == "object") {
      params = fs;
      fs = null;
    }
    this.vertexShader = vs;
    this.fragmentShader = fs || vs;
    this.uniforms = params;
  };
  this.createMesh = this.getMesh = function () {
    let shader = _this.createShader(_this.fragmentShader || "AntimatterBasicFrag");
    _this.mesh = new Points(_geometry, shader);
    _this.mesh.frustumCulled = false;
    _this.shader = shader;
    _this.geometry = _geometry;
    return _this.mesh;
  };
  this.createShader = function (fs) {
    let uniforms = _this.uniforms || {};
    const nuke = function findNuke() {
      let p = _this.parent;
      while (p) {
        if (p.nuke) {
          return p.nuke;
        }
        p = p.parent;
      }
      for (p = _this.parent; p;) {
        if (p.nuke) {
          return p.nuke;
        }
        p = p.group ? p.group._parent : p.parent || p._parent;
      }
      return World.NUKE;
    }();
    _this._nuke = nuke;
    let obj = {
      tPos: {
        type: "t",
        value: _this.vertices.texture,
        ignoreUIL: true
      },
      tPrevPos: {
        type: "t",
        value: _this.vertices.texture,
        ignoreUIL: true
      },
      uDPR: {
        value: nuke?.dpr || 1,
        ignoreUIL: true
      }
    };
    for (let key in uniforms) {
      obj[key] = uniforms[key];
    }
    let shader = new Shader(_this.vertexShader || "AntimatterPosition", fs, obj);
    let vs = shader.vertexShader;
    if (vs && !vs.includes("uniform sampler2D tPos")) {
      let split = vs.split("__ACTIVE_THEORY_LIGHTS__");
      let defined = "uniform sampler2D tPos;";
      shader.vertexShader = split[0] + "\n" + defined + "\n__ACTIVE_THEORY_LIGHTS__\n" + split[1];
    }
    shader._parentnuke = nuke;
    return shader;
  };
  this.getLookupArray = function () {
    return new Float32Array(_this.vertices.geometry.attributes.position.array);
  };
  this.getRandomArray = function () {
    return _geometry.attributes.random.array;
  };
  this.overrideShader = function (original) {
    let shader = original.clone();
    shader._parentnuke = _this._nuke;
    original.copyUniformsTo(shader);
    shader.uniforms.tPos = {
      type: "t",
      value: _this.vertices.texture,
      ignoreUIL: true
    };
    shader.uniforms.tPrevPos = {
      type: "t",
      value: _this.vertices.texture,
      ignoreUIL: true
    };
    shader.uniforms.uDPR = {
      value: shader?._parentnuke?.dpr || 1,
      ignoreUIL: true
    };
    _this.shader = shader;
    _this.mesh.shader = shader;
  };
  this.upload = async function (needsMesh) {
    _this.preventRender = true;
    _geometry.distributeBufferData = true;
    await _this.ready();
    await _this.vertices.uploadAsync();
    await defer();
    await _this.random.uploadAsync();
    await defer();
    if (_this.mesh && needsMesh) {
      _this.mesh.upload();
      await _geometry.uploadBuffersAsync();
    }
    for (let key in _this.shader.uniforms) {
      let uniform = _this.shader.uniforms[key];
      if (uniform.value) {
        if (uniform.value.uploadAsync) {
          await uniform.value.uploadAsync();
        } else if (uniform.value.upload) {
          uniform.value.upload();
          await defer();
        }
      }
    }
    await _this.wait(100);
    for (let index = 0; index < _this.passes.length; index++) {
      await _this.passes[index].upload();
    }
    _this.preventRender = false;
  };
  this.uploadSync = async function (needsMesh) {
    await _this.ready();
    if (_this.customClass && _this.customClass.loaded) {
      await _this.customClass.loaded();
    }
    for (let index = 0; index < 4; index++) {
      _this.update();
    }
  };
  this.get("particleCount", _ => _num);
  this.get("textureSize", _ => _size);
  this.get("powerOf2", _ => Math.pow(2, Math.ceil(Math.log(Math.sqrt(_num)) / Math.log(2))));
});
Class(function AntimatterAttribute(_data, _components) {
  Inherit(this, Component);
  var _this = this;
  var _size = Math.sqrt(_data.length / (_components || 3));
  this.size = _size;
  this.count = _size * _size;
  this.buffer = _data;
  this.texture = new DataTexture(_data, _size, _size, _components == 4 ? Texture.RGBAFormat : Texture.RGBFormat, Texture.FLOAT);
  this.set("needsUpdate", function () {
    if (_this.texture) {
      _this.texture.needsUpdate = true;
    }
  });
  this.bufferData = function (data, components) {
    _this.buffer = data;
    if (components != _components) {
      _this.texture.destroy();
      _this.texture = new DataTexture(data, _size, _size, components == 4 ? Texture.RGBAFormat : Texture.RGBFormat, Texture.FLOAT);
    } else {
      _this.texture.data = data;
      _this.texture.needsUpdate = true;
    }
    _components = components;
    _data = data;
  };
  this.upload = function () {
    _this.texture.upload();
  };
  this.uploadAsync = function () {
    _this.texture.distributeTextureData = true;
    _this.texture.upload();
    return _this.texture.uploadAsync();
  };
  this.clone = function () {
    return new AntimatterAttribute(_data, _components);
  };
  this.onDestroy = function () {
    if (_this.texture && _this.texture.destroy) {
      _this.texture.destroy();
    }
  };
});
Class(function AntimatterFBO() {
  var _this;
  var _gpuGeom;
  var _renderer;
  var _size;
  var _prevRT;
  var _scene;
  var _mesh;
  var _camera;
  var _copy;
  var _geometry;
  Inherit(this, Component);
  var _output = {
    type: "t",
    value: null,
    ignoreUIL: true
  };
  var _prevOutput = {
    type: "t",
    value: null,
    ignoreUIL: true
  };
  function copy(input, output) {
    if (!World.RENDERER.blit(input, output)) {
      _copy.visible = true;
      _mesh.visible = false;
      _copy.shader.uniforms.tMap.value = input;
      _renderer.renderSingle(_copy, _camera, output);
      _copy.visible = false;
      _mesh.visible = true;
    }
  }
  this.passes = [];
  this.init = function (geometry, renderer, size) {
    _this = this;
    _gpuGeom = geometry.attributes.position.array;
    _renderer = renderer;
    _size = size;
    (function initPasses() {
      _camera = World.CAMERA;
      _geometry = World.QUAD;
      _scene = new Scene();
      (_mesh = new Mesh(_geometry, null)).frustumCulled = false;
      _mesh.noMatrices = true;
      _mesh.transient = true;
      _scene.add(_mesh);
      let copyShader = AntimatterFBO.getCopyShader();
      (_copy = new Mesh(_geometry, copyShader)).noMatrices = true;
      _scene.add(_copy);
      _copy.visible = false;
    })();
  };
  this.getGPUGeom = function () {
    return _gpuGeom;
  };
  this.addPass = function (pass, index) {
    _this = this;
    if (!pass.init) {
      pass.initialize(_size);
    }
    if (typeof index != "number") {
      _this.passes.push(pass);
    } else {
      _this.passes.splice(index, 0, pass);
    }
  };
  this.findPass = function (name) {
    _this = this;
    for (var index = 0; index < _this.passes.length; index++) {
      var pass = _this.passes[index];
      if (pass.name == name) {
        return pass;
      }
    }
  };
  this.removePass = function (pass) {
    _this = this;
    if (typeof pass == "number") {
      _this.passes.splice(pass);
    } else {
      _this.passes.remove(pass);
    }
  };
  this.update = function () {
    if ((_this = this).mesh && !_this.preventRender) {
      var output = _output.value || _this.vertices.texture;
      if (_this.storeVelocity) {
        if (_prevRT) {
          copy(_output.value, _prevRT);
          _prevOutput.value = _prevRT;
        } else {
          _prevOutput.value = output;
          (_prevRT = _this.passes[0].getRT(0).clone()).upload();
        }
      }
      for (var index = 0; index < _this.passes.length; index++) {
        var pass = _this.passes[index];
        var needsInit = !pass.init;
        var firstRender = !pass.first;
        if (needsInit) {
          pass.initialize(_size);
        }
        pass.first = true;
        _mesh.shader = pass.shader;
        _mesh.shader.uniforms.tInput.value = firstRender ? _this.vertices.texture : pass.output;
        if (!pass.ready) {
          _mesh.shader.uniforms.tInput.value = _this.vertices.texture;
        }
        var rt = firstRender ? pass.getRT(0) : pass.getWrite();
        output = pass.output;
        _renderer.renderSingle(_scene.children[0], _camera, rt);
        copy(rt, output);
        pass.swap();
      }
      if (output) {
        _output.value = output;
        _this.mesh.shader.uniforms.tPos.value = _output.value;
        _this.mesh.shader.uniforms.tPrevPos.value = _prevOutput.value;
        _this.mesh.shader.uniforms.uDPR.value = _this.mesh?.shader?._parentnuke?.dpr || 1;
      }
    }
  };
  this.onDestroy = function () {
    if (_this.vertices && _this.vertices.destroy) {
      _this.vertices.destroy();
    }
    if (_this.attribs && _this.attribs.destroy) {
      _this.attribs.destroy();
    }
    _this.passes.forEach(function (pass) {
      pass.first = false;
      if (!_this.persistPasses) {
        if (pass && pass.destroy) {
          pass.destroy();
        }
      }
    });
    _this.mesh.destroy();
  };
  this.getOutput = function () {
    return _output;
  };
  this.getPrevOutput = function () {
    return _prevOutput;
  };
}, function () {
  var _shader;
  AntimatterFBO.getCopyShader = function () {
    if (!_shader) {
      (_shader = new Shader("ScreenQuad")).addUniforms({
        tMap: {
          type: "t",
          value: null
        }
      });
      _shader._attachmentData = {
        format: Texture.RGBAFormat,
        type: Texture.FLOAT,
        attachments: 1
      };
    }
    return _shader;
  };
});
Class(function AntimatterPass(_shader, _uni, _clone) {
  var _this = this;
  this.UILPrefix = "am_" + _shader;
  const _uniforms = {
    tInput: {
      type: "t",
      value: null,
      ignoreUIL: true
    },
    fSize: {
      type: "f",
      value: 64,
      ignoreUIL: true
    }
  };
  var _rts = [];
  var _read = 0;
  var _write = 0;
  function prepareShader(code, type) {
    if (type == "vs") {
      return code;
    }
    let header = ["uniform sampler2D tInput;", "uniform float fSize;", "varying vec2 vUv;", Shaders.getShader("antimatter.glsl")].join("\n");
    let mainAt = code.indexOf("void main()");
    let before = code.slice(0, mainAt);
    let after = code.slice(mainAt);
    code = before + header + after;
    if (_this.onCreateShader) {
      code = _this.onCreateShader(code);
    }
    return code;
  }
  function initRT(size) {
    var type = Device.system.os == "ios" && Renderer.type == Render.WEBGL1 ? Texture.HALF_FLOAT : Texture.FLOAT;
    var parameters = {
      minFilter: Texture.NEAREST,
      magFilter: Texture.NEAREST,
      format: Texture.RGBAFormat,
      type: type
    };
    var rt = new RenderTarget(size, size, parameters);
    rt.texture.generateMipmaps = false;
    return rt;
  }
  this.uniforms = _uniforms;
  this.output = initRT(64);
  this.name = _shader;
  this.id = Utils.timestamp();
  this.ready = false;
  (function () {
    if (_uni) {
      if (_uni.unique) {
        _this.UILPrefix += "_" + _uni.unique.replace("/", "_");
        delete _uni.unique;
      }
      if (_uni.customCompile) {
        _this.customCompile = _uni.customCompile || "";
        delete _uni.customCompile;
      }
      for (var key in _uni) {
        _uniforms[key] = _uni[key];
      }
    }
  })();
  this.addInput = function (name, attribute) {
    var uniform = typeof attribute != "object" || attribute.height || typeof attribute.type != "string" ? attribute instanceof AntimatterAttribute ? {
      type: "t",
      value: attribute.texture,
      ignoreUIL: true
    } : attribute instanceof AntimatterPass ? {
      type: "t",
      value: attribute.output,
      ignoreUIL: true
    } : {
      type: "t",
      value: attribute,
      ignoreUIL: true
    } : attribute;
    let lookup = UILStorage.parse(_this.UILPrefix + name);
    if (lookup) {
      uniform.value = lookup.value;
    }
    let uniforms = _shader && _shader.uniforms ? _shader.uniforms : _uniforms;
    uniforms[name] = uniform;
    uniform.ignoreUIL = true;
    return uniforms[name];
  };
  this.addUniforms = function (object) {
    let uniforms = _shader && _shader.uniforms ? _shader.uniforms : _uniforms;
    for (let key in object) {
      let uniform = object[key];
      let lookup = UILStorage.parse(_this.UILPrefix + key);
      if (lookup) {
        if (Array.isArray(lookup.value)) {
          switch (lookup.value.length) {
            case 2:
              lookup.value = new Vector2().fromArray(lookup.value);
              break;
            case 3:
              lookup.value = new Vector3().fromArray(lookup.value);
              break;
            case 4:
              lookup.value = new Vector4().fromArray(lookup.value);
          }
        }
        uniform.value = lookup.value;
      }
      uniforms[key] = uniform;
    }
  };
  this.getRT = function (index) {
    return _rts[index];
  };
  this.getRead = function () {
    return _rts[_read];
  };
  this.getWrite = function () {
    return _rts[_write];
  };
  this.setRead = function (index) {
    _read = index;
  };
  this.setWrite = function (index) {
    _write = index;
  };
  this.swap = function () {
    if (++_write > 2) {
      _write = 0;
      _this.ready = true;
    }
    if (++_read > 2) {
      if (_this.onInit) {
        _this.onInit();
        _this.onInit = null;
      }
      _read = 0;
    }
  };
  this.initialize = function (size) {
    if (!_this.init) {
      _this.init = true;
      for (var index = 0; index < 3; index++) {
        _rts.push(initRT(size));
      }
      _this.output.setSize(size, size);
      if (!(_shader instanceof Shader)) {
        (_shader = new Shader("AntimatterPass", _shader, {
          customCompile: _this.customCompile
        }))._attachmentData = {
          format: Texture.RGBAFormat,
          type: Texture.FLOAT,
          attachments: 1
        };
        _shader.preCompile = prepareShader;
        _shader.addUniforms(_uniforms);
        _this.uniforms = _shader.uniforms;
        _shader.UILPrefix = _this.UILPrefix;
        _shader.id = Utils.timestamp();
      }
      _this.shader = _shader;
      _shader.uniforms.fSize.value = size;
    }
  };
  this.setUniform = function (key, value) {
    _uniforms[key] ||= {
      value: value
    };
    _uniforms[key].value = value;
    if (_shader && _shader.uniforms) {
      _shader.uniforms[key].value = value;
    }
  };
  this.getUniform = function (key) {
    if (_shader && _shader.uniforms) {
      return _shader.uniforms[key].value;
    } else {
      return null;
    }
  };
  this.tween = function (key, value, time, ease, delay, callback, update) {
    return tween(_shader.uniforms[key], {
      value: value
    }, time, ease, delay, callback, update);
  };
  this.clone = function () {
    return new AntimatterPass(_shader, _uni);
  };
  this.destroy = function () {
    _rts.forEach(function (rt) {
      if (rt && rt.destroy) {
        rt.destroy();
      }
    });
  };
  this.upload = async function () {
    _shader.upload();
    await defer();
    for (let index = 0; index < _rts.length; index++) {
      _rts[index].upload();
      await defer();
    }
    for (let key in _shader.uniforms) {
      let uniform = _shader.uniforms[key];
      if (uniform.value) {
        if (uniform.value.uploadAsync) {
          await uniform.value.uploadAsync();
        } else if (uniform.value.upload) {
          uniform.value.upload();
          await defer();
        }
      }
    }
  };
});
Class(function AntimatterSpawn(_proton, _group, _input) {
  Inherit(this, Component);
  const _this = this;
  var _life;
  var _pass;
  var _velocity;
  var _color;
  var _index = -1;
  var _total = _proton.particleCount;
  var _releasedA = [];
  var _releasedB = [];
  var _temp0 = [];
  var _temp1 = [];
  var _temp2 = [];
  var _vec = new Vector3();
  function loop() {
    let count = _releasedA.length;
    for (let index = count - 1; index > -1; index--) {
      let index = _releasedA[index];
      _life.buffer[index * 4 + 0] = 0;
    }
    _releasedA.length = 0;
    if (count) {
      _life.needsUpdate = true;
    }
    let hold = _releasedA;
    _releasedA = _releasedB;
    _releasedB = hold;
  }
  (async function () {
    await async function initPass() {
      let [lifeBuffer, velocityBuffer] = await Promise.all([_proton.antimatter.createFloatArrayAsync(4, true), _proton.antimatter.createFloatArrayAsync(3, true)]);
      _life = _this.initClass(AntimatterAttribute, lifeBuffer, 4);
      _velocity = _this.initClass(AntimatterAttribute, velocityBuffer, 3);
      _pass = _this.initClass(AntimatterPass, "AntimatterSpawn", {
        unique: _input.prefix,
        uMaxCount: _proton.behavior.uniforms.uMaxCount,
        tAttribs: _proton.behavior.uniforms.tAttribs,
        tLife: {
          value: _life,
          ignoreUIL: true
        },
        uSetup: {
          value: 1,
          ignoreUIL: true
        },
        decay: {
          value: 1
        },
        HZ: {
          value: Render.HZ_MULTIPLIER,
          ignoreUIL: true
        },
        decayRandom: {
          value: new Vector2(1, 1)
        }
      });
      ShaderUIL.add(_pass, _group).setLabel("Life Shader");
      _pass.onInit = _ => {
        _pass.setUniform("uSetup", 0);
        _this.canEmit = true;
      };
      _proton.behavior.addInput("tSpawn", _pass);
      _proton.behavior.addInput("tVelocity", _velocity);
      _proton.shader.addUniforms({
        tLife: {
          value: _pass.output
        }
      });
      _proton.antimatter.addPass(_pass, 0);
      _this.lifeOutput = _pass.output;
    }();
    _this.startRender(loop);
  })();
  this.emit = function (position, velocity, color) {
    if (!_this.canEmit) {
      return;
    }
    if (velocity && position.length != velocity.length) {
      throw "Position and velocity need to be the same length";
    }
    if (color && position.length != color.length) {
      throw "Position and color need to be the same length";
    }
    let count = position.length / 3;
    for (let index = 0; index < count; index++) {
      let index = ++_index;
      if (_index >= _total) {
        _index = -1;
      }
      _life.buffer[index * 4 + 0] = 1;
      _life.buffer[index * 4 + 1] = position[index * 3 + 0];
      _life.buffer[index * 4 + 2] = position[index * 3 + 1];
      _life.buffer[index * 4 + 3] = position[index * 3 + 2];
      if (velocity) {
        _velocity.buffer[index * 3 + 0] = velocity[index * 3 + 0];
        _velocity.buffer[index * 3 + 1] = velocity[index * 3 + 1];
        _velocity.buffer[index * 3 + 2] = velocity[index * 3 + 2];
      }
      if (color && _color) {
        _color.buffer[index * 3 + 0] = color[index * 3 + 0];
        _color.buffer[index * 3 + 1] = color[index * 3 + 1];
        _color.buffer[index * 3 + 2] = color[index * 3 + 2];
      }
      _releasedB.push(index);
    }
    _life.needsUpdate = true;
    if (velocity) {
      _velocity.needsUpdate = true;
    }
    if (color && _color) {
      _color.needsUpdate = true;
    }
  };
  this.release = function (pos, count = 1, radius = 0, velocity, color) {
    if (!_this.canEmit) {
      return;
    }
    let positions = _temp0;
    let velocities = velocity ? _temp1 : null;
    let colors = color ? _temp2 : null;
    let radX = Array.isArray(radius) ? radius[0] : radius;
    let radY = Array.isArray(radius) ? radius[1] : radius;
    let radZ = Array.isArray(radius) ? radius[2] : radius;
    for (let index = 0; index < count; index++) {
      if (pos.spherical) {
        _vec.set(Math.random(-1, 1, 4), Math.random(-1, 1, 4), Math.random(-1, 1, 4)).normalize().multiplyScalar(radX);
        positions[index * 3 + 0] = pos.x + _vec.x;
        positions[index * 3 + 1] = pos.y + _vec.y;
        positions[index * 3 + 2] = pos.z + _vec.z;
      } else {
        positions[index * 3 + 0] = pos.x + Math.random(-1, 1, 4) * radX;
        positions[index * 3 + 1] = pos.y + Math.random(-1, 1, 4) * radY;
        positions[index * 3 + 2] = pos.z + Math.random(-1, 1, 4) * radZ;
      }
      if (velocities) {
        velocities[index * 3 + 0] = velocity.x;
        velocities[index * 3 + 1] = velocity.y;
        velocities[index * 3 + 2] = velocity.z;
      }
      if (colors) {
        colors[index * 3 + 0] = color.r;
        colors[index * 3 + 1] = color.g;
        colors[index * 3 + 2] = color.b;
      }
    }
    _this.emit(positions, velocities, colors);
    _temp0.length = 0;
    _temp1.length = 0;
    _temp2.length = 0;
  };
  this.upload = async function () {
    await _life?.uploadAsync();
    await _velocity?.uploadAsync();
  };
  this.useColor = async function (shader) {
    let colorBuffer = await _proton.antimatter.createFloatArrayAsync(3, true);
    _color = _this.initClass(AntimatterAttribute, colorBuffer, 3);
    shader ||= _proton.shader;
    shader.addUniforms({
      tColor: {
        value: _color
      }
    });
    _proton.behavior.addInput("tColor", _color);
  };
  this.applyToShader = function (shader) {
    shader.uniforms.tLife = _proton.shader.uniforms.tLife;
    if (_velocity) {
      shader.uniforms.tVelocity = {
        value: _velocity
      };
    }
    if (_color) {
      shader.uniforms.tColor = {
        value: _color
      };
    }
  };
  this.ready = function () {
    return this.wait("canEmit");
  };
  this.get("total", _ => _total);
  this.get("index", _ => _index);
  this.set("index", index => _index = index);
});
Class(function AntimatterUtil() {
  Inherit(this, Component);
  var _thread;
  var _this = this;
  var _promises = {};
  function createBufferArrayAntimatter(event, id) {
    let size = event.size;
    let num = event.num;
    let position = new Float32Array(size * size * 3);
    if (window.NativeUtils) {
      NativeUtils.fillBufferUV(position, num, size);
    } else {
      let h = 0.5 / size;
      for (let index = 0; index < num; index++) {
        position[index * 3 + 0] = h + index % size / size;
        position[index * 3 + 1] = h + Math.floor(index / size) / size;
        position[index * 3 + 2] = index;
      }
    }
    let {
      w: w,
      h: h,
      d: d
    } = event.dimensions;
    let usedDepth = num / (size * size);
    let grid = w[0] == 0 && w[1] == 0 && h[0] == 0 && h[1] == 0;
    var vertices = new Float32Array(size * size * 4);
    if (window.NativeUtils) {
      if (grid) {
        NativeUtils.fillBufferGrid(vertices, num, size, usedDepth);
      } else {
        NativeUtils.fillBufferRange(vertices, num, w[0], w[1], h[0], h[1], d[0], d[1]);
      }
    } else {
      for (let index = 0; index < num; index++) {
        if (event.pointData != null) {
          vertices[index * 4 + 0] = event.pointData.positions[index * 3 + 0];
          vertices[index * 4 + 1] = event.pointData.positions[index * 3 + 1];
          vertices[index * 4 + 2] = event.pointData.positions[index * 3 + 2];
        } else if (grid) {
          vertices[index * 4 + 0] = Math.range(index % size, 0, size, -1, 1);
          vertices[index * 4 + 1] = Math.range(index / size, size * usedDepth * usedDepth, 0, -1, 1);
        } else {
          vertices[index * 4 + 0] = Math.random(w[0], w[1], 10);
          vertices[index * 4 + 1] = Math.random(h[0], h[1], 10);
          vertices[index * 4 + 2] = Math.random(d[0], d[1], 10);
        }
        vertices[index * 4 + 3] = 1;
      }
    }
    var attribs = new Float32Array(size * size * 4);
    if (event.pointData != null && event.pointData.random) {
      for (let index = 0; index < num; index++) {
        attribs[index * 4 + 0] = event.pointData.random[index * 4 + 0];
        attribs[index * 4 + 1] = event.pointData.random[index * 4 + 1];
        attribs[index * 4 + 2] = event.pointData.random[index * 4 + 2];
        attribs[index * 4 + 3] = event.pointData.random[index * 4 + 3];
      }
    } else if (window.NativeUtils) {
      NativeUtils.fillBufferRandom(attribs, attribs.length);
    } else {
      for (let index = 0; index < num; index++) {
        attribs[index * 4 + 0] = Math.random(0, 1, 10);
        attribs[index * 4 + 1] = Math.random(0, 1, 10);
        attribs[index * 4 + 2] = Math.random(0, 1, 10);
        attribs[index * 4 + 3] = Math.random(0, 1, 10);
      }
    }
    resolve({
      geometry: position,
      vertices: vertices,
      attribs: attribs,
      usedDepth: usedDepth
    }, id, [position.buffer, vertices.buffer, attribs.buffer]);
  }
  function createFloatArrayAntimatter({
    size: size
  }, id) {
    let array = new Float32Array(size);
    resolve({
      array: array
    }, id, [array.buffer]);
  }
  this.cache = true;
  this.createBufferArray = function (size, num, config = {}, _pointData = null) {
    let key;
    if (!_thread) {
      (function initThread() {
        _thread = true;
        Thread.upload(createBufferArrayAntimatter);
        Thread.upload(createFloatArrayAntimatter);
      })();
    }
    if (_this.cache && (key = `buffer_${JSON.stringify(config)}_${size}_${num}`, _promises[key])) {
      return _promises[key];
    }
    let promise = Promise.create();
    if (key) {
      _promises[key] = promise;
    }
    let buffers = [];
    if (_pointData?.positions.buffer) {
      buffers.push(_pointData?.positions.buffer);
    }
    Thread.shared().createBufferArrayAntimatter({
      size: size,
      num: num,
      dimensions: config,
      pointData: _pointData
    }, buffers).then(data => {
      data.attribs = new AntimatterAttribute(data.attribs, 4);
      data.vertices = new AntimatterAttribute(data.vertices, 4);
      let geometry = data.geometry;
      data.geometry = new Geometry();
      data.geometry.addAttribute("position", new GeometryAttribute(geometry, 3));
      data.geometry.addAttribute("random", new GeometryAttribute(data.attribs.buffer, 4));
      promise.resolve(data);
    });
    return promise;
  };
  this.createFloatArray = function (size, freshCopy) {
    if (freshCopy || !_this.cache) {
      return Thread.shared().createFloatArrayAntimatter({
        size: size
      });
    }
    if (_promises[`float_size${size}`]) {
      return _promises[`float_size${size}`];
    }
    return _promises[`float_size${size}`] = Thread.shared().createFloatArrayAntimatter({
      size: size
    });
  };
}, "static");
Class(function Audio3D(_options) {
  Inherit(this, Component);
  const _this = this;
  var _bindingLabel;
  const _config = require("Audio3DConfig");
  function onVisibility(event) {
    if (!_this.context || !GlobalAudio3D.blurs) {
      return;
    }
    let hasFocus = event.type === "focus";
    _this.context.visibilityMuted = !hasFocus;
    if (_this.context.playing || _this.flag("wasPlaying")) {
      if (hasFocus) {
        _this.flag("wasPlaying", false);
        _this.context.play();
      } else {
        _this.flag("wasPlaying", true);
        _this.context.pause();
      }
    }
  }
  (function initContext() {
    _options ||= {};
    if (GlobalAudio3D.native) {
      if (window._al) {
        _this.context = _this.initClass(Audio3DALBuffer);
      }
      if (window.AVFSound) {
        _this.context = _this.initClass(Audio3DNBuffer, "AVF");
      }
      if (window.MPAudio) {
        if (_options.stream) {
          _this.context = _this.initClass(Audio3DNBuffer, "MP");
        } else {
          _this.context = _this.initClass(Audio3DNBuffer, "GVR");
        }
      }
    } else if (_options.fallback || GlobalAudio3D.fallback) {
      _this.context = _this.initClass(Audio3DFallback);
    } else if (_options.positional && GlobalAudio3D.resonanceAudio) {
      _this.context = _this.initClass(Audio3DResonanceAudio);
    } else if (_options.simpleBuffer && Device.system.browser !== "ie") {
      _this.context = _this.initClass(Audio3DWASimpleBuffer);
    } else if (_options.stream !== true && Device.system.browser !== "ie") {
      _this.context = _this.initClass(Audio3DWABuffer);
    } else {
      _this.context = _this.initClass(Audio3DWAStream);
    }
  })();
  (function initInterface() {
    for (let command of _config.commands) {
      _this[command] = _this.context[command];
    }
    for (let setter of _config.setters) {
      _this.set(setter, event => {
        if (_this.context) {
          _this.context[setter] = event;
        }
      });
    }
    for (let getter of _config.getters) {
      _this.get(getter, _ => {
        if (_this.context) {
          return _this.context[getter];
        }
      });
    }
  })();
  (function addHandlers() {
    _this.events.sub(_this.context, Events.END, event => _this.events.fire(Events.END, event));
    _this.events.sub(_this.context, Events.LOADED, event => _this.events.fire(Events.LOADED, event));
    _this.events.sub(Events.VISIBILITY, onVisibility);
  })();
  (function initOptions() {
    if (_options) {
      for (let option in _options) {
        if (_config.setters.includes(option)) {
          _this.context[option] = _options[option];
        }
      }
      if (_options.label) {
        _bindingLabel = GlobalAudio3D.getLabelState(_options.label).bind("mute", async bool => {
          if (!_this.context) {
            return _bindingLabel.destroy();
          }
          _this.context.muted = bool;
        });
      }
    }
  })();
  this.tween = function () {
    return tween(_this, ...arguments);
  };
  this.clone = function () {
    return new Audio3D(_options);
  };
  this.onDestroy = function () {
    _this.context.unload();
    _bindingLabel?.destroy?.();
  };
});
Class(function Audio3DLayer(...args) {
  Inherit(this, Component);
  const _this = this;
  var _group;
  var _input;
  var _mesh;
  var _audio3D;
  var _config;
  var _key;
  var _autoplay;
  var _volume = {
    value: 0
  };
  var _captionsSetup = typeof CaptionsController != "undefined";
  async function fadeIn() {
    if (!_this.flag("init")) {
      await _this.wait("init");
    }
    let captionsPath = _config.get("captions");
    if (_captionsSetup && captionsPath && _config.get("enableCaptions")) {
      await async function loadCaptions(path) {
        await CaptionsController.instance().load(path);
      }(captionsPath);
    }
    let delay = _config.getNumber("delay");
    if (delay) {
      await _this.wait(delay);
    }
    _audio3D.play();
    if (_captionsSetup && captionsPath && _config.get("enableCaptions")) {
      toggleCaptions(true);
    }
    if (_config.getNumber("fadeInTime") != 0) {
      _volume.value = 0;
      _audio3D.volume = 0;
      let volumeTween = tween(_volume, {
        value: _config.getNumber("volume")
      }, _config.getNumber("fadeInTime"), "easeOutExpo");
      volumeTween.onUpdate(() => {
        _audio3D.volume = _volume.value;
      });
      await volumeTween.promise();
    }
  }
  async function fadeOut() {
    if (!_this.flag("init")) {
      await _this.wait("init");
    }
    if (_captionsSetup && _config.get("captions") && _config.get("enableCaptions")) {
      toggleCaptions(false);
    }
    if (_config.getNumber("fadeOutTime") != 0) {
      _volume.value = _config.getNumber("volume");
      let volumeTween = tween(_volume, {
        value: 0
      }, _config.getNumber("fadeOutTime"), "easeOutExpo", 0);
      volumeTween.onUpdate(() => {
        _audio3D.volume = _volume.value;
      });
      volumeTween.onComplete(() => {
        if (!_audio3D.context || !_audio3D.context.stream || !(Audio3DWA.getActiveStreamCount(_audio3D.context.stream) > 1)) {
          _audio3D.pause();
        }
      });
      await volumeTween.promise();
    } else {
      if (_audio3D.context && _audio3D.context.stream && Audio3DWA.getActiveStreamCount(_audio3D.context.stream) > 1) {
        return;
      }
      _audio3D.pause();
    }
  }
  function toggleCaptions(bool = false) {
    if (bool) {
      CaptionsController.instance().start();
    } else {
      CaptionsController.instance().stop();
    }
  }
  (function parseArgs() {
    args.forEach(arg => {
      switch (Utils.getConstructorName(arg)) {
        case "InputUILConfig":
          _input = arg;
          break;
        case "UILFolder":
          _group = arg;
          break;
        case "Mesh":
          _mesh = arg;
          _this.parent = _mesh;
          if (_mesh.audioCount) {
            _mesh.audioCount++;
          } else {
            _mesh.audioCount = 1;
          }
          if (!_mesh.findSound) {
            _mesh.shader.visible = false;
            _mesh.findSound = async function (key) {
              if (!Array.isArray(_mesh.scriptClass)) {
                return _mesh.scriptClass;
              }
              for (let scriptClass of _mesh.scriptClass) {
                if ((await scriptClass.key) == key) {
                  return scriptClass;
                }
              }
            };
          }
      }
    });
    _this.visible = _input.get("visible");
  })();
  (function initConfig() {
    let config = InputUIL.create(_input.prefix + "audio3dLayer" + (_mesh ? _mesh.audioCount : ""), _group);
    config.add("path").add("key").add("label").addToggle("autoplay", false).addToggle("loop", false).addToggle("stream", false).addToggle("positional", false).addNumber("volume", 1).addNumber("rolloff", 1).addNumber("fadeInTime", 0).addNumber("fadeOutTime", 0).addNumber("delay", 0).addNumber("gain", 1).setLabel("Audio");
    config.addButton("preview", {
      label: "Preview",
      actions: [{
        title: "Play",
        callback: fadeIn
      }, {
        title: "Stop",
        callback: fadeOut
      }]
    });
    if (_captionsSetup) {
      config.add("captions").addToggle("enableCaptions", false);
    }
    config.onUpdate = key => {
      if (_audio3D) {
        switch (key) {
          case "autoplay":
          case "loop":
            _audio3D[key] = _config.get(key);
            break;
          case "volume":
          case "rolloff":
          case "gain":
            _audio3D[key] = _config.getNumber(key);
        }
      }
    };
    _config = config;
  })();
  (async function initAudio() {
    if (!GlobalAudio3D.initialized) {
      await GlobalAudio3D.interacted;
    }
    _key = _config.get("key");
    _autoplay = _config.get("autoplay");
    let path = Assets.getPath(_config.get("path"));
    if (path) {
      _audio3D = _this.initClass(Audio3D, {
        src: path,
        autoplay: false,
        volume: _config.getNumber("volume"),
        loop: _config.get("loop"),
        stream: _config.get("stream"),
        positional: _config.get("positional"),
        label: _config.get("label"),
        rolloff: _config.getNumber("rolloff")
      });
      let gain = _config.get("gain");
      if (typeof gain == "string") {
        gain = Number(gain);
      }
      if (isFinite(gain)) {
        _audio3D.gain = gain;
      }
      if (_mesh) {
        _mesh.add(_audio3D.group);
      }
      _this.flag("init", true);
    }
  })();
  _this.startRender(() => {});
  this.get("audio", () => _audio3D);
  this.play = async function () {
    await fadeIn();
  };
  this.stop = async function () {
    await fadeOut();
  };
  this.get("key", async () => {
    await _this.wait("init");
    return _key;
  });
  _this.set("volume", volume => {
    _audio3D.volume = volume;
  });
  _this.set("rolloff", rolloff => {
    _audio3D.rolloff = rolloff;
  });
  this.onVisible = async function () {
    if (!_this.flag("init")) {
      await _this.wait("init");
    }
    if (_audio3D && _autoplay) {
      await fadeIn();
    }
  };
  this.onInvisible = async function () {
    if (!_this.flag("init")) {
      await _this.wait("init");
    }
    if (_audio3D) {
      await fadeOut();
    }
  };
  this.onDestroy = function () {
    if (_audio3D) {
      fadeOut();
    }
  };
});
Class(function GlobalAudio3D() {
  Inherit(this, Component);
  const _this = this;
  var _volume = 1;
  var _muted = false;
  var _blurs = true;
  var _playbackRate = 1;
  var _poolSize = 1;
  var _interacted = Promise.create();
  var _labelStates = {};
  function initInteraction(event) {
    if (!_this.initialized) {
      if (event && event.preventDefault) {
        event.preventDefault();
      }
      document.removeEventListener(Device.mobile ? "touchend" : "mouseup", initInteraction, {
        passive: false
      });
      if (typeof XRDeviceManager != "undefined") {
        _this.events.unsub(XRDeviceManager.SESSION_START, initInteraction);
      }
      Audio3DWA.createPool(_poolSize);
      _this.initialized = true;
      _this.events.fire(Events.READY);
      _interacted.resolve();
    }
  }
  this.native = false;
  this.TRANSPARENT = 0;
  this.ACOUSTIC_CEILING_TILES = 1;
  this.BRICK_BARE = 2;
  this.BRICK_PAINTED = 3;
  this.CONCRETE_BLOCK_COARSE = 4;
  this.CONCRETE_BLOCK_PAINTED = 5;
  this.CURTAIN_HEAVY = 6;
  this.FIBER_GLASS_INSULATION = 7;
  this.GLASS_THICK = 8;
  this.GLASS_THIN = 9;
  this.GRASS = 10;
  this.LINOLEUM_ON_CONCRETE = 11;
  this.MARBLE = 12;
  this.METAL = 13;
  this.PARQUET_ON_CONCRETE = 14;
  this.PLASTER_ROUGH = 15;
  this.PLASTER_SMOOTH = 16;
  this.PLYWOOD_PANEL = 17;
  this.POLISHED_CONCRETE_OR_TILE = 18;
  this.SHEET_ROCK = 19;
  this.WATER_OR_ICE_SURFACE = 20;
  this.WOOD_CEILING = 21;
  this.WOOD_PANEL = 22;
  this.LOW = 0;
  this.MED = 1;
  this.HIGH = 2;
  this.RESONANCE_AUDIO = "resonance_audio";
  this.quality = this.HIGH;
  (async function () {
    await defer();
    if (window.AURA) {
      (function initNative() {
        _this.native = true;
        if (window._al) {
          Audio3DAL.init();
        }
        _this.initialized = true;
        _interacted.resolve();
      })();
    }
    (function initDebug() {
      if (Hydra.LOCAL && Utils.query("audioDebug")) {
        AudioNode.prototype.connect = (func = AudioNode.prototype.connect, function () {
          var target = arguments[0];
          (this.outputs ||= []).push(arguments[0]);
          (target.inputs ||= []).push(this);
          return func.apply(this, arguments);
        });
      }
      var func;
    })();
  })();
  this.set("volume", v => {
    _volume = v;
    _this.events.fire(Events.UPDATE, {
      volume: _volume
    });
  });
  this.get("volume", _ => _volume);
  this.set("muted", v => {
    _muted = v;
    _this.events.fire(Events.UPDATE, {
      muted: _muted
    });
  });
  this.get("muted", _ => _muted);
  this.set("blurs", v => {
    _blurs = v;
    _this.events.fire(Events.UPDATE, {
      blurs: _blurs
    });
  });
  this.get("blurs", _ => _blurs);
  this.set("playbackRate", v => {
    _playbackRate = v;
    _this.events.fire(Events.UPDATE, {
      playbackRate: _playbackRate
    });
  });
  this.get("playbackRate", _ => _playbackRate);
  this.get("pool", _ => _poolSize);
  this.set("pool", n => {
    _poolSize = n;
  });
  this.get("interacted", _ => _interacted);
  this.get("fallback", _ => false);
  this.setup = function (type = "default") {
    if (Utils.query("muted") && Hydra.LOCAL) {
      _muted = true;
    }
    if (Device.mobile) {
      _this.events.sub(Mouse.input, Interaction.CLICK, initInteraction);
    } else {
      document.addEventListener(Device.mobile ? "touchend" : "mouseup", initInteraction, {
        passive: false
      });
    }
    if (typeof XRDeviceManager != "undefined") {
      _this.events.sub(XRDeviceManager.SESSION_START, initInteraction);
    }
    if (type == "resonance_audio" && !_this.native && !_this.fallback) {
      _this.resonanceAudio = true;
      AssetLoader.loadAssets(["assets/js/lib/_resonance/resonance-audio.min.js"]);
    }
  };
  this.ready = function () {
    return _this.wait(_this, "initialized");
  };
  this.enableRoom = function (bool) {
    if (window.GVRAudio) {
      GVRAudio.enableRoom(bool);
    }
  };
  this.setRoomProperties = function (x, y, z, wall, ceiling, floor) {
    if (window.GVRAudio) {
      GVRAudio.setRoomProperties(x, y, z, wall, ceiling, floor);
    }
  };
  this.setRoomReverbAdjustments = function (gain, time, brightness) {
    if (window.GVRAudio) {
      GVRAudio.setRoomReverbAdjustments(gain, time, brightness);
    }
  };
  this.muteLabel = function (label) {
    _this.getLabelState(label).set("mute", true);
  };
  this.unmuteLabel = function (label) {
    _this.getLabelState(label).set("mute", false);
  };
  this.getLabelState = function (label) {
    _labelStates[label] ||= AppState.createLocal();
    return _labelStates[label];
  };
}, "static");
Class(function SFXController() {
  Inherit(this, Component);
  const _this = this;
  const POOL_SIZE = 1;
  var _pool;
  var _srcMap = {};
  var _preloaded = {};
  var _activeSounds = {};
  function init() {
    (function initPool() {
      _pool = _this.initClass(ObjectPool);
      let sfx = [];
      while (sfx.length < POOL_SIZE) {
        sfx.push(generate());
      }
      _pool.insert(sfx);
    })();
    defer(() => {
      let wasMuted = _this.muted;
      _this.initialized = true;
      if (wasMuted !== _this.muted) {
        _this.events.fire(_this.muted ? SFXController.AUDIO_MUTED : SFXController.AUDIO_UNMUTED);
      }
    });
  }
  function generate() {
    return _this.initClass(Audio3D, {
      simpleBuffer: true
    });
  }
  function handleToggle() {
    let nextMuted = !GlobalAudio3D.muted;
    if (!_this.initialized) {
      nextMuted = false;
    }
    if (nextMuted !== GlobalAudio3D.muted) {
      GlobalAudio3D.muted = nextMuted;
    }
    if (_this.initialized) {
      _this.events.fire(nextMuted ? SFXController.AUDIO_MUTED : SFXController.AUDIO_UNMUTED);
    }
  }
  function handlePlayRequest({
    name: name,
    ...options
  }) {
    _this.play(name, options);
  }
  function handleStopRequest({
    name: name,
    ...options
  }) {
    _this.stop(name, options);
  }
  (async function () {
    let muted = Storage.get("muted") === true;
    if (muted !== GlobalAudio3D.muted) {
      GlobalAudio3D.muted = muted;
    }
    if (GlobalAudio3D.initialized) {
      init();
    } else {
      _this.events.sub(GlobalAudio3D, Events.READY, init);
    }
    (function addListeners() {
      _this.events.sub(SFXController.TOGGLE_AUDIO, handleToggle);
      _this.events.sub(SFXController.PLAY_SFX, handlePlayRequest);
      _this.events.sub(SFXController.STOP_SFX, handleStopRequest);
    })();
  })();
  this.registerSounds = function (srcMap) {
    _srcMap = {
      ..._srcMap,
      ...srcMap
    };
    Object.keys(_srcMap).forEach(name => {
      _activeSounds[name] = [];
    });
  };
  this.registerSound = function (name, src) {
    _srcMap[name] = src;
    _activeSounds[name] = [];
  };
  this.preload = async function (name) {
    let src = _srcMap[name];
    if (!src) {
      return console.warn(`missing sound '${name}'`);
    }
    let sound = _preloaded[name];
    sound ||= _preloaded[name] = generate();
    sound.src = src;
    return sound.load();
  };
  this.play = async function (name, options = {}) {
    if (!_this.initialized) {
      _this.delayedCall(_ => {
        _this.initialized = true;
      }, 1000);
      return;
    }
    let sound;
    let preloaded = _preloaded[name];
    if (preloaded) {
      if (_activeSounds[name].includes(preloaded)) {
        preloaded = undefined;
      } else {
        sound = preloaded;
      }
    }
    if (!sound) {
      let src = _srcMap[name];
      if (!src) {
        return console.warn(`missing sound '${name}'`);
      }
      sound = _pool.get();
      if (sound === null) {
        sound = generate();
      }
      sound.src = src;
    }
    if (options.onBeforePlay) {
      if ((await options.onBeforePlay(sound)) === false) {
        if (!preloaded) {
          _pool.put(sound);
        }
        return;
      }
    }
    _activeSounds[name].push(sound);
    let promise = Promise.create();
    _this.events.sub(sound, Events.END, function onSoundEnd() {
      _this.events.unsub(sound, Events.END, onSoundEnd);
      if (!preloaded) {
        _pool.put(sound);
      }
      _activeSounds[name].remove(sound);
      promise.resolve();
    });
    sound.play();
    return promise;
  };
  _this.stop = function (name) {
    let sound = _activeSounds[name][0];
    if (sound) {
      sound.stop();
    }
  };
  _this.muted = false;
  _this.get("preloaded", () => _preloaded);
  _this.get("activeSounds", () => _activeSounds);
}, "singleton", () => {
  SFXController.AUDIO_MUTED = "sfx_muted";
  SFXController.AUDIO_UNMUTED = "sfx_unmuted";
  SFXController.TOGGLE_AUDIO = "sfx_toggle_mute";
  SFXController.PLAY_SFX = "SFXAssetsController.PLAY_SFX";
  SFXController.STOP_SFX = "SFXAssetsController.STOP_SFX";
});
Module(function Audio3DConfig() {
  this.exports = {
    getters: ["playbackRate", "loop", "autoplay", "volume", "rolloff", "preload", "visibilityMuted", "selfDestruct", "src", "frequency", "group", "duration", "currentTime", "activity", "playing", "filter", "panner", "delay", "progress", "reverb", "gain", "sourceWidth", "directivitySharpness", "directivityAlpha"],
    setters: ["playbackRate", "loop", "autoplay", "volume", "rolloff", "preload", "visibilityMuted", "selfDestruct", "src", "gain", "sourceWidth", "directivitySharpness", "directivityAlpha"],
    commands: ["play", "pause", "stop", "seek", "load", "unload", "convolve"]
  };
});
Module(function Audio3DSilence() {
  this.exports = "data:audio/mpeg;base64,//uQxAAAAAAAAAAAAAAAAAAAAAAASW5mbwAAAA8AAAADAAAGhgBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVWqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqr///////////////////////////////////////////8AAAA5TEFNRTMuOThyAc0AAAAAAAAAABSAJAiqQgAAgAAABobxtI73AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA//uQxAACFEII9ACZ/sJZwWEoEb8w/////N//////JcxjHjf+7/v/H2PzCCFAiDtGeyBCIx7bJJ1mmEEMy6g8mm2c8nrGABB4h2Mkmn//4z/73u773R5qHHu/j/w7Kxkzh5lWRWdsifCkNAnY9Zc1HvDAhjhSHdFkHFzLmabt/AQxSg2wwzLhHIJOBnAWwVY4zrhIYhhc2kvhYDfQ4hDi2Gmh5KyFn8EcGIrHAngNgIwVIEMf5bzbAiTRoAD///8z/KVhkkWEle6IX+d/z4fvH3BShK1e5kmjkCMoxVmXhd4ROlTKo3iipasvTilY21q19ta30/v/0/idPX1v8PNxJL6ramnOVsdvMv2akO0iSYIzdJFirtzWXCZicS9vHqvSKyqm5XJBdqBwPxyfJdykhWTZ0G0ZyTZGpLKxsNwwoRhsx3tZfhwmeOBVISm3impAC/IT/8hP/EKEM1KMdVdVKM2rHV4x7HVXZvbVVKN/qq8CiV9VL9jjH/6l6qf7MBCjZmOqsAibjcP+qqqv0oxqpa/NVW286hPo1nz2L/h8+jXt//uSxCmDU2IK/ECN98KKtE5IYzNoCfbw+u9i5r8PoadUMFPKqWL4LK3T/LCraMSHGkW4bpLXR/E6LlHOVQxmslKVJ8IULktMN06N0FKCpHCoYsjC4F+Z0NVqdNFoGSTjSiyjzLdnZ2fNqTi2eHKONONKLMPMKLONKLMPQRJGlFxZRoKcJFAYEeIFiRQkUWUeYfef//Ko04soswso40UJAgMw8wosososy0EalnZyjQUGBRQGIFggOWUacWUeYmuadrZziQKKEgQsQLAhQkUJAgMQDghltLO1onp0cpkNInSFMqlYeSEJ5AHsqFdOwy1DA2sRmRJKxdKRfLhfLw5BzUxBTUUzLjk4LjJVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjk4LjJVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVf/7ksRRA8AAAaQAAAAgAAA0gAAABFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVU=";
});
Class(function Audio3DBase() {
  Inherit(this, Object3D);
  const _this = this;
  var _quaternion;
  var _euler;
  var _position = new Vector3();
  this.audioPosition = function () {
    return _position = _this.group._parent ? _this.group.getWorldPosition() : Audio3DWA.getCamera().getWorldPosition();
  };
  this.audioPositionInverse = function () {
    _position = _this.audioPosition();
    if (_this.group._parent) {
      _position.applyMatrix4(Audio3DWA.getCamera().matrixWorldInverse);
    }
    return _position;
  };
  this.audioOrientationInverse = function () {
    if (!_quaternion) {
      _quaternion = new Quaternion();
      _euler = new Euler();
    }
    if (_this.group.parent) {
      _this.group.getWorldQuaternion(_quaternion);
      _euler.setFromQuaternion(_quaternion);
    } else {
      _euler.set(0, 0, 0);
    }
    return _euler;
  };
  this.listenerPosition = function () {
    if (_this.group._parent) {
      _position = Audio3DWA.getCamera().getWorldPosition();
    }
    return _position;
  };
});
Class(function Audio3DFallback() {
  Inherit(this, Audio3DBase);
  const _this = this;
  var _stream;
  var _options = {};
  var _settings = {
    playing: false,
    loaded: false,
    loading: false
  };
  var _currentTime = 0;
  function initOptions() {
    _options.loop = _options.loop || false;
    _options.autoplay = _options.autoplay || false;
    _options.volume = _options.volume === undefined ? 1 : _options.volume;
    _options.playbackRate = _options.playbackRate || 1;
    _options.preload = _options.preload || false;
    _options.muted = _options.muted || false;
    _options.rolloff = _options.rolloff || 1;
    _options.globalMuted = GlobalAudio3D.muted;
    _options.globalVolume = GlobalAudio3D.volume;
    _options.globalPlaybackRate = GlobalAudio3D.playbackRate;
  }
  function update(event) {
    _options.globalMuted = GlobalAudio3D.muted;
    _options.globalVolume = GlobalAudio3D.volume;
    _options.globalPlaybackRate = GlobalAudio3D.playbackRate;
    _this.volume = _this.volume;
    _this.playbackRate = _this.playbackRate;
  }
  function ready() {
    initOptions();
    if (_settings.autoplay || _options.autoplay) {
      _this.play();
    }
  }
  initOptions();
  (function addListeners() {
    _this.events.sub(GlobalAudio3D, Events.UPDATE, update);
    _this.events.sub(GlobalAudio3D, Events.READY, ready);
  })();
  this.set("src", src => {
    _this.unload();
    (function destroyStream() {
      if (_stream && _stream.element) {
        Audio3DWA.unloadStream(_settings.src);
        _stream = null;
      }
    })();
    _settings.src = src;
  });
  this.get("src", _ => _settings.src);
  this.set("volume", v => {
    v = Math.clamp(v, 0, 1);
    _options.volume = v;
    if (_stream && _stream.element) {
      _stream.element.volume = _options.muted || _options.globalMuted ? 0 : v * Math.clamp(_options.globalVolume);
    }
    return _options.volume;
  });
  this.get("volume", _ => _options.volume);
  this.set("loop", l => {
    l = !!l;
    if (_stream) {
      _stream.element.loop = l;
    }
    return _options.loop = l;
  });
  this.get("loop", _ => _options.loop);
  this.set("autoplay", autoplay => {
    _options.autoplay = autoplay;
  });
  this.get("autoplay", _ => _options.autoplay);
  this.set("preload", preload => {
    _options.preload = preload;
  });
  this.get("preload", _ => _options.preload);
  this.get("ready", _ => _this.ready);
  this.get("frequency", _ => 0);
  this.get("activity", _ => 0);
  this.get("playing", _ => _settings.playing);
  this.set("rolloff", r => {});
  this.get("rolloff", _ => 0);
  this.get("loaded", _ => true);
  this.get("duration", _ => _stream ? _stream.element.duration : 0);
  this.get("currentTime", _ => _stream ? _stream.element.currentTime : 0);
  this.set("currentTime", target => {
    _this.seek(target);
  });
  this.get("progress", _ => _this.currentTime / _this.duration);
  this.set("playbackRate", v => {
    _options.playbackRate = v;
    if (_stream && _stream.element) {
      _stream.element.playbackRate = v * _options.globalPlaybackRate;
    }
  });
  this.get("playbackRate", _ => _options.playbackRate);
  this.get("visibilityMuted", _ => _options.muted);
  this.set("visibilityMuted", muted => {
    if (muted === true) {
      _options.muteState = _options.muted;
    } else if (_options.muteState !== undefined) {
      muted = _options.muteState;
      delete _options.muteState;
    }
    if (_options.muted !== muted) {
      _options.muted = muted;
      _this.volume = _this.volume;
    }
  });
  this.get("muted", _ => _options.muted);
  this.set("muted", muted => {
    _options.muted = muted;
    _this.volume = _this.volume;
  });
  this.play = function () {
    _settings.autoplay = true;
    if (_settings.src && GlobalAudio3D.initialized && (function createStream() {
      if (!_stream) {
        (_stream = Audio3DWA.loadStream(_settings.src)).element.onended = _ => {
          _this.unload();
          _this.events.fire(Events.END);
        };
        _this.loop = _this.loop;
        _this.volume = _this.volume;
        _this.rolloff = _this.rolloff;
        _this.muted = _this.muted;
        if (_options.autoplay || _settings.autoplay) {
          _this.play();
        }
      }
    }(), _settings.playing !== true && (_settings.playing = true, _this.volume = _options.volume, _stream))) {
      _stream.element.playbackRate = _options.playbackRate;
      _stream.element.play();
      try {
        _stream.element.currentTime = _currentTime;
      } catch (error) {}
    }
  };
  this.pause = function () {
    _settings.autoplay = false;
    if (_stream && GlobalAudio3D.initialized && _settings.src && _settings.playing) {
      try {
        _currentTime = _stream.element.currentTime;
      } catch (error) {}
      _stream.element.pause();
      _settings.playing = false;
    }
  };
  this.stop = function () {
    _settings.autoplay = false;
    if (_settings.src && GlobalAudio3D.initialized && (_currentTime = 0, _settings.playing = false, _stream && _stream.element && _stream.element.stop)) {
      _stream.element.stop();
      try {
        _stream.element.currentTime = 0;
      } catch (error) {}
    }
  };
  this.seek = function (time) {
    if (_settings.src && (_currentTime = time, _stream && _stream.element)) {
      try {
        _stream.element.currentTime = time;
      } catch (error) {}
    }
  };
  this.load = function () {
    return true;
  };
  this.unload = function () {
    _settings.autoplay = false;
    if (_stream && _settings.src) {
      _this.stop();
    }
  };
  this.convolve = function (src) {};
});
Class(function Audio3DN() {
  Inherit(this, Component);
  const _this = this;
  var _init;
  function loop() {
    if (window.GVRAudio) {
      GVRAudio.setHeadPos(World.CAMERA.position.x, World.CAMERA.position.y, World.CAMERA.position.z);
      GVRAudio.setHeadRotation(World.CAMERA.quaternion.x, World.CAMERA.quaternion.y, World.CAMERA.quaternion.z, World.CAMERA.quaternion.w);
    }
  }
  this.audioContext = function () {
    if (window.GVRAudio && !_init) {
      GVRAudio.initEngine(GlobalAudio3D.quality);
      _init = true;
      _this.startRender(loop);
    }
  };
}, "static");
Class(function Audio3DNBuffer(_backingType) {
  Inherit(this, Audio3DBase);
  const _this = this;
  var _backing;
  var _options = {};
  var _settings = {
    playing: false,
    loaded: false,
    loading: false
  };
  var _currentTime = 0;
  function loop() {
    let pos;
    let orientation;
    switch (_backingType) {
      case "AVF":
        pos = _this.audioPositionInverse();
        orientation = _this.audioOrientationInverse();
        break;
      case "GVR":
        pos = _this.audioPosition();
    }
    if (pos && _backing) {
      _backing.setPos(pos.x, pos.y, pos.z);
      if (orientation) {
        _backing.setOrientation(orientation.x || 0, orientation.y || 0, orientation.z || 0, 0, 1, 0);
      }
    }
  }
  function update(event) {
    _options.globalMuted = GlobalAudio3D.muted;
    _options.globalVolume = GlobalAudio3D.volume;
    _options.globalPlaybackRate = GlobalAudio3D.playbackRate;
    _this.volume = _this.volume;
    _this.playbackRate = _this.playbackRate;
  }
  Audio3DN.audioContext();
  (function initOptions() {
    _options.loop = _options.loop || false;
    _options.autoplay = _options.autoplay || false;
    _options.volume = _options.volume === undefined ? 1 : _options.volume;
    _options.playbackRate = _options.playbackRate || 1;
    _options.preload = _options.preload || false;
    _options.muted = _options.muted || false;
    _options.rolloff = _options.rolloff || 1;
    _options.selfDestruct = _options.selfDestruct || false;
    _options.globalMuted = GlobalAudio3D.muted;
    _options.globalVolume = GlobalAudio3D.volume;
    _options.globalPlaybackRate = GlobalAudio3D.playbackRate;
  })();
  (function addListeners() {
    _this.events.sub(GlobalAudio3D, Events.UPDATE, update);
  })();
  this.set("src", src => {
    _this.stop();
    _settings.src = src;
    defer(_ => {
      if (_options.autoplay) {
        return _this.play();
      }
      if (_options.preload) {
        _this.load();
      }
      _this.volume = _options.volume;
    });
  });
  this.get("src", _ => _settings.src);
  this.get("selfDestruct", _ => _options.selfDestruct);
  this.set("selfDestruct", deltaTime => {
    _options.selfDestruct = deltaTime;
  });
  this.set("volume", v => {
    _options.volume = v;
    if (_backing) {
      _backing.volume(v);
    }
    return _options.volume;
  });
  this.get("volume", _ => _options.volume);
  this.set("loop", l => {
    l = !!l;
    if (_backing) {
      _backing.loop(l);
    }
    return _options.loop = l;
  });
  this.get("loop", _ => _options.loop);
  this.set("autoplay", autoplay => {
    _options.autoplay = autoplay;
  });
  this.get("autoplay", _ => _options.autoplay);
  this.set("preload", preload => {
    _options.preload = preload;
  });
  this.get("preload", _ => _options.preload);
  this.get("ready", _ => _this.ready);
  this.get("frequency", _ => []);
  this.get("activity", _ => 0);
  this.get("playing", _ => _settings.playing);
  this.set("rolloff", r => {
    _options.rolloff = r;
  });
  this.get("rolloff", _ => _options.rolloff);
  this.get("loaded", _ => _settings.loaded);
  this.get("currentTime", _ => _currentTime);
  this.set("currentTime", target => {
    _this.seek(target);
  });
  this.get("duration", _ => 0);
  this.get("progress", _ => _this.currentTime / _this.duration);
  this.get("visibilityMuted", _ => _options.muted);
  this.set("visibilityMuted", muted => {
    if (muted === true) {
      _options.muteState = _options.muted;
    } else if (_options.muteState !== undefined) {
      muted = _options.muteState;
      delete _options.muteState;
    }
    if (_options.muted !== muted) {
      _options.muted = muted;
      _this.volume = _this.volume;
    }
  });
  this.get("muted", _ => _options.muted);
  this.set("muted", muted => {
    _options.muted = muted;
    _this.volume = _this.volume;
  });
  this.set("playbackRate", v => {
    _options.playbackRate = v;
    if (_backing) {
      _backing.setRate(v);
    }
  });
  this.get("playbackRate", _ => _options.playbackRate);
  this.play = async function () {
    _settings.autoplay = true;
    if (_settings.src) {
      _settings.loadingPlay = true;
      if (!_settings.loading && !_settings.playing) {
        if (!_settings.loaded) {
          await _this.load();
        }
        _settings.playing = true;
        _this.volume = _options.volume;
        _this.playbackRate = _options.playbackRate;
        _this.startRender(loop);
        _backing.seek(_currentTime);
        _backing.play(_options.loop);
      }
    }
  };
  this.pause = function () {
    _settings.autoplay = false;
    if (_settings.src && _settings.loaded && _settings.playing) {
      _settings.loadingPlay = false;
      _settings.playing = false;
      if (_backing) {
        _backing.pause();
      }
      _this.stopRender(loop);
    }
  };
  this.stop = function () {
    _settings.autoplay = false;
    if (_settings.loaded) {
      _currentTime = 0;
      if (_backing) {
        _backing.stop();
      }
      _settings.playing = false;
      _this.stopRender(loop);
    }
  };
  this.seek = function (time) {
    if (_settings.src) {
      _settings.loadingPlay = false;
      var wasPlaying = _settings.playing;
      _currentTime = time;
      if (_backing) {
        _backing.seek(_currentTime);
        if (wasPlaying) {
          _backing.play();
        }
      }
    }
  };
  this.load = async function () {
    if (_settings.src) {
      if (!_settings.loading && !_settings.loaded) {
        _settings.loading = true;
        _this.ready = await function createBuffer() {
          let promise = Promise.create();
          let url = _settings.src;
          if (!url.includes("http")) {
            url = AURA.rootPath + url;
          }
          switch (_backingType) {
            case "AVF":
              _backing = AVFSound.create(url);
              break;
            case "MP":
              _backing = new MPAudio(url);
              break;
            case "GVR":
              _backing = new GVRAudio(url);
          }
          _backing.onComplete = _ => {
            _this.events.fire(Events.END);
            if (_options.selfDestruct) {
              _this.parent.destroy();
            }
          };
          _backing.onUpdate = target => {
            _currentTime = target;
          };
          _backing.onReady = promise.resolve;
          return promise;
        }();
        _this.events.fire(Events.LOADED);
        _settings.loadingPlay = false;
        _settings.loading = false;
        _settings.loaded = true;
      }
    }
  };
  this.unload = function () {
    if (_settings.src && _settings.loaded) {
      _this.stop();
      _backing.destroy();
    }
  };
  this.convolve = async function (src) {};
});
Class(function Audio3DResonance() {
  Inherit(this, Component);
  const _this = this;
  require("Audio3DSilence");
  var _context;
  var _resonance;
  var _orientation;
  var _cam;
  function loop() {
    if ((_cam = Audio3DWA.getCamera()) && _context && _context.listener) {
      _orientation.set(0, 0, -1).applyQuaternion(_cam.quaternion);
      _resonance.setListenerOrientation(_orientation.x, _orientation.y, _orientation.z, _cam.up.x, _cam.up.y, _cam.up.z);
      _resonance.setListenerPosition(_cam.position.x, _cam.position.y, _cam.position.z);
    }
  }
  this.createAudioInput = async function (url) {
    if (!_context) {
      await _this.resonance();
    }
    let audioElementSource;
    let stream = {};
    stream.element = Audio3DWA.getElement();
    stream.element.crossOrigin = "anonymous";
    stream.element.src = url;
    audioElementSource = stream.element.mediaSrc ? stream.element.mediaSrc : _context.createMediaElementSource(stream.element);
    stream.element.mediaSrc = audioElementSource;
    let source = _resonance.createSource();
    audioElementSource.connect(source.input);
    stream.source = source;
    return stream;
  };
  this.unloadStream = function (stream) {
    stream.element.mediaSrc.disconnect(stream.source.input);
    Audio3DWA.putElement(stream.element);
  };
  this.resonance = async function (refresh) {
    if (!window.ResonanceAudio) {
      await AssetLoader.waitForLib("ResonanceAudio");
    }
    await GlobalAudio3D.ready();
    if (!_context || !!refresh) {
      if (_context) {
        _context.close();
        _context = null;
      }
      _orientation = new Vector3();
      if ((_context = Audio3DWA.audioContext()).state !== "running") {
        _context.resume();
      }
      (_resonance = new ResonanceAudio(_context)).output.connect(_context.destination);
      Render.start(loop);
    }
    return _resonance;
  };
  this.setRoomProperties = function (dimensions, materials) {
    _resonance.setRoomProperties(dimensions, materials);
  };
  this.get("initialized", () => !!_context);
}, "static");
Class(function Audio3DResonanceAudio() {
  Inherit(this, Audio3DBase);
  const _this = this;
  var _stream;
  var _options = {};
  var _settings = {
    playing: false,
    loaded: false,
    loading: false
  };
  var _orientation = new Vector3();
  var _currentTime = 0;
  function loop() {
    let pos;
    pos = _this.audioPosition();
    if (pos && _stream) {
      _stream.source.setPosition(pos.x, pos.y, pos.z);
      let euler = _this.audioOrientationInverse();
      _orientation.set(0, 0, -1).applyEuler(euler);
      _stream.source.setOrientation(_orientation.x || 0, _orientation.y || 0, _orientation.z || 0, _this.group.up.x || 0, _this.group.up.y || 0, _this.group.up.z || 0);
    }
  }
  function update(event) {
    _options.globalMuted = GlobalAudio3D.muted;
    _options.globalVolume = GlobalAudio3D.volume;
    _options.globalPlaybackRate = GlobalAudio3D.playbackRate;
    _this.volume = _this.volume;
    _this.gain = _this.gain;
    _this.playbackRate = _this.playbackRate;
  }
  function handleEnded() {
    _this.unload();
    _this.events.fire(Events.END);
  }
  (async function () {
    if (!Audio3DResonance.initialized) {
      await Audio3DResonance.resonance();
    }
    (function initOptions() {
      _options.loop = _options.loop || false;
      _options.autoplay = _options.autoplay || false;
      _options.volume = _options.volume === undefined ? 1 : _options.volume;
      _options.playbackRate = _options.playbackRate || 1;
      _options.preload = _options.preload || false;
      _options.muted = _options.muted || false;
      _options.rolloff = _options.rolloff || 1;
      _options.selfDestruct = _options.selfDestruct || false;
      _options.globalMuted = GlobalAudio3D.muted;
      _options.globalVolume = GlobalAudio3D.volume;
      _options.globalPlaybackRate = GlobalAudio3D.playbackRate;
      _options.gain = typeof _options.gain == "number" ? _options.gain : ResonanceAudio.Utils.DEFAULT_SOURCE_GAIN;
      _options.sourceWidth = typeof _options.sourceWidth == "number" ? _options.sourceWidth : ResonanceAudio.Utils.DEFAULT_SOURCE_WIDTH;
      _options.directivitySharpness = typeof _options.directivitySharpness == "number" ? _options.directivitySharpness : ResonanceAudio.Utils.DEFAULT_DIRECTIVITY_SHARPNESS;
      _options.directivityAlpha = typeof _options.directivityAlpha == "number" ? _options.directivityAlpha : ResonanceAudio.Utils.DEFAULT_DIRECTIVITY_ALPHA;
    })();
    (function addListeners() {
      _this.events.sub(GlobalAudio3D, Events.UPDATE, update);
    })();
  })();
  this.set("src", src => {
    _this.stop();
    _settings.src = src;
    defer(_ => {
      if (_options.autoplay) {
        return _this.play();
      }
      if (_options.preload) {
        _this.load();
      }
      _this.volume = _this.volume;
      _this.gain = _this.gain;
    });
  });
  this.get("src", _ => _settings.src);
  this.get("selfDestruct", _ => _options.selfDestruct);
  this.set("selfDestruct", deltaTime => {
    _options.selfDestruct = deltaTime;
  });
  this.set("volume", v => {
    _options.volume = v;
    if (_stream) {
      _stream.element.volume = _options.muted || _options.globalMuted ? 0 : v * Math.clamp(_options.globalVolume);
    }
    return _options.volume;
  });
  this.get("volume", _ => _options.volume);
  this.get("gain", () => _options.gain);
  this.set("gain", v => {
    _options.gain = v;
    if (_stream) {
      _stream.source.setGain(_options.gain * Math.max(1, _options.globalVolume));
    }
  });
  this.set("loop", l => {
    l = !!l;
    if (_stream) {
      _stream.element.loop = l;
    }
    return _options.loop = l;
  });
  this.get("loop", _ => _options.loop);
  this.set("autoplay", autoplay => {
    _options.autoplay = autoplay;
  });
  this.get("autoplay", _ => _options.autoplay);
  this.set("preload", preload => {
    _options.preload = preload;
  });
  this.get("preload", _ => _options.preload);
  this.get("ready", _ => _this.ready);
  this.get("frequency", _ => []);
  this.get("activity", _ => 0);
  this.get("playing", _ => _settings.playing);
  this.set("rolloff", r => {
    _options.rolloff = r;
  });
  this.get("rolloff", _ => _options.rolloff);
  this.get("loaded", _ => _settings.loaded);
  this.get("currentTime", _ => _currentTime);
  this.set("currentTime", target => {
    _this.seek(target);
  });
  this.get("duration", _ => _stream ? _stream.element.duration : 0);
  this.get("progress", _ => _this.currentTime / _this.duration);
  this.get("visibilityMuted", _ => _options.muted);
  this.set("visibilityMuted", muted => {
    if (muted === true) {
      _options.muteState = _options.muted;
    } else if (_options.muteState !== undefined) {
      muted = _options.muteState;
      delete _options.muteState;
    }
    if (_options.muted !== muted) {
      _options.muted = muted;
      _this.volume = _this.volume;
    }
  });
  this.get("muted", _ => _options.muted);
  this.set("muted", muted => {
    _options.muted = muted;
    _this.volume = _this.volume;
  });
  this.set("playbackRate", v => {
    _options.playbackRate = v;
  });
  this.get("playbackRate", _ => _options.playbackRate);
  this.get("sourceWidth", () => _options.sourceWidth);
  this.set("sourceWidth", v => {
    _options.sourceWidth = v;
    if (_stream) {
      _stream.source.setSourceWidth(_options.sourceWidth);
    }
  });
  this.get("directivitySharpness", () => _options.directivitySharpness);
  this.set("directivitySharpness", v => {
    _options.directivitySharpness = v;
    if (_stream) {
      _stream.source.setDirectivityPattern(_options.directivityAlpha, _options.directivitySharpness);
    }
  });
  this.get("directivityAlpha", () => _options.directivityAlpha);
  this.set("directivityAlpha", v => {
    _options.directivityAlpha = v;
    if (_stream) {
      _stream.source.setDirectivityPattern(_options.directivityAlpha, _options.directivitySharpness);
    }
  });
  this.play = async function () {
    _settings.autoplay = true;
    if (_settings.src) {
      _settings.loadingPlay = true;
      if (!_settings.loading && !_settings.playing) {
        if (!_settings.loaded) {
          await _this.load();
        }
        _settings.playing = true;
        _this.volume = _options.volume;
        _this.playbackRate = _options.playbackRate;
        _this.startRender(loop);
        _stream.element.currentTime = _currentTime;
        _stream.element.play();
      }
    }
  };
  this.pause = function () {
    _settings.autoplay = false;
    if (_settings.src && _settings.loaded && _settings.playing) {
      _settings.loadingPlay = false;
      _settings.playing = false;
      if (_stream) {
        _stream.element.pause();
      }
      _this.stopRender(loop);
    }
  };
  this.stop = function () {
    _settings.autoplay = false;
    if (_settings.loaded) {
      _currentTime = 0;
      if (_stream) {
        _stream.element.pause();
        _stream.element.currentTime = 0;
      }
      _settings.playing = false;
      _this.stopRender(loop);
    }
  };
  this.seek = function (time) {
    if (_settings.src) {
      _settings.loadingPlay = false;
      var wasPlaying = _settings.playing;
      _currentTime = time;
      if (_stream) {
        _stream.element.seek(_currentTime);
        if (wasPlaying) {
          _stream.element.play();
        }
      }
    }
  };
  this.load = async function () {
    if (_settings.src) {
      if (!_settings.loading && !_settings.loaded) {
        _settings.loading = true;
        _this.ready = await async function createBuffer() {
          let promise = Promise.create();
          let url = _settings.src;
          (_stream = await Audio3DResonance.createAudioInput(url)).element.addEventListener("ended", handleEnded);
          _this.loop = _this.loop;
          _this.volume = _this.volume;
          _this.rolloff = _this.rolloff;
          _this.muted = _this.muted;
          _this.gain = _this.gain;
          _this.sourceWidth = _this.sourceWidth;
          _this.directivitySharpness = _this.directivitySharpness;
          _this.directivityAlpha = _this.directivityAlpha;
          _stream.element.currentTime = _currentTime;
          _stream.element.volume = _this.volume;
          _stream.element.onloadeddata = promise.resolve;
          _stream.element.load();
          if (_options.autoplay || _settings.autoplay) {
            _this.play();
          }
          return promise;
        }();
        _this.events.fire(Events.LOADED);
        _settings.loadingPlay = false;
        _settings.loading = false;
        _settings.loaded = true;
      }
    }
  };
  this.unload = function () {
    if (_settings.src && _settings.loaded) {
      _this.stop();
      (function destroyStream() {
        if (_stream) {
          _settings.loaded = false;
          _stream.element.removeEventListener("ended", handleEnded);
          Audio3DResonance.unloadStream(_stream);
          _stream = null;
        }
      })();
    }
  };
});
Class(function Audio3DWA() {
  Inherit(this, Component);
  const _this = this;
  const _silence = require("Audio3DSilence");
  var _context;
  var _orientation;
  var _cam;
  var _pool;
  var _streams = {};
  var _buffers = {};
  function loop() {
    if ((_cam = _this.getCamera()) && _cam.getWorldQuaternion && _context && _context.listener) {
      _orientation.set(0, 0, -1).applyQuaternion(_cam.getWorldQuaternion());
      if (_context.listener.forwardX) {
        _context.listener.forwardX.setValueAtTime(_orientation.x, _context.currentTime);
        _context.listener.forwardY.setValueAtTime(_orientation.y, _context.currentTime);
        _context.listener.forwardZ.setValueAtTime(_orientation.z, _context.currentTime);
        _context.listener.upX.setValueAtTime(_cam.up.x, _context.currentTime);
        _context.listener.upY.setValueAtTime(_cam.up.y, _context.currentTime);
        _context.listener.upZ.setValueAtTime(_cam.up.z, _context.currentTime);
      } else {
        if (_context.listener.setOrientation) {
          _context.listener.setOrientation(_orientation.x || 0, _orientation.y || 0, _orientation.z || 0, _cam.up.x || 0, _cam.up.y || 0, _cam.up.z || 0);
        }
        if (_context.listener.setPosition) {
          _context.listener.setPosition(_cam.position.x || 0, _cam.position.y || 0, _cam.position.z || 0);
        }
        if (_context.listener.setVelocity) {
          _context.listener.setVelocity(0, 0, 0);
        }
      }
    }
  }
  function createAudioElement() {
    let audio;
    if (GlobalAudio3D.fallback) {
      audio = document.createElement("audio");
      audio.style.visibility = "hidden";
      document.body.appendChild(audio);
      audio.source = document.createElement("source");
      audio.appendChild(audio.source);
      audio.setAttribute("controls", "");
      audio.source.setAttribute("src", _silence);
      audio.source.setAttribute("type", "audio/mp3");
      audio.play();
    } else {
      audio = new Audio();
      audio.src = _silence;
      audio.play().catch(error => {});
    }
    return audio;
  }
  function handleContextStateChange() {
    if (_this.suspended !== _this.flag("interactHandlerActive")) {
      if (_this.suspended) {
        if (Device.mobile) {
          _this.events.sub(Mouse.input, Interaction.CLICK, _this.resume);
        } else {
          document.addEventListener("mouseup", _this.resume, {
            passive: false
          });
        }
        _this.flag("interactHandlerActive", true);
      } else {
        if (Device.mobile) {
          _this.events.unsub(Mouse.input, Interaction.CLICK, _this.resume);
        } else {
          document.removeEventListener("mouseup", _this.resume, {
            passive: false
          });
        }
        _this.flag("interactHandlerActive", false);
      }
    }
  }
  this.createPool = function (n = 10) {
    _pool = _this.initClass(ObjectPool, createAudioElement, n);
    _this.flag("init", true);
  };
  this.audioContext = function (refresh) {
    let firstTime = !_context;
    if (!_context || !!refresh) {
      if (_context) {
        _context.close();
        _context.removeEventListener("statechange", handleContextStateChange);
        _context = null;
      }
      _orientation = new Vector3();
      (_context = new (window.AudioContext || window.webkitAudioContext)({
        sampleRate: 48000
      })).dest = _context.createMediaStreamDestination();
      _context.addEventListener("statechange", handleContextStateChange);
      Render.start(loop);
      if (firstTime) {
        if (GlobalAudio3D.initialized) {
          if (_this.suspended) {
            handleContextStateChange();
          }
        } else {
          GlobalAudio3D.interacted.then(_this.resume);
        }
      }
    }
    return _context;
  };
  this.unloadBuffer = function (url) {
    if (_buffers[url]) {
      delete _buffers[url];
    }
  };
  this.loadBuffer = async function (url) {
    if (!_buffers[url]) {
      _buffers[url] = {
        loaded: Promise.create(),
        data: null
      };
      var response = await fetch(url);
      var buffer = await response.arrayBuffer();
      _this.audioContext().decodeAudioData(buffer, data => {
        _buffers[url].data = data;
        _buffers[url].loaded.resolve();
      });
    }
    await _buffers[url].loaded;
    return _buffers[url].data;
  };
  this.unloadStream = function (url) {
    if (_streams[url]) {
      _streams[url].stream.element.src = _silence;
      _streams[url].stream.element.load();
      _streams[url].count--;
      _pool.put(_streams[url].stream.element);
      if (_streams[url].count == 0) {
        defer(_ => {
          delete _streams[url];
        });
      }
    }
  };
  this.loadStream = function (url) {
    let isElement = typeof url != "string" && url !== undefined;
    let element = null;
    if (isElement) {
      element = url;
      url = element.src ? element.src : element.srcObject ? element.srcObject.id : "";
    }
    if (!_streams[url]) {
      let stream = {};
      _streams[url] = {
        stream: null,
        count: 0
      };
      if (isElement) {
        stream.element = element;
        element.setAttribute("muted", true);
        element.muted = true;
      } else {
        stream.element = _this.getElement();
        stream.element.crossOrigin = "anonymous";
        stream.element.src = url;
      }
      if (GlobalAudio3D.fallback) {
        stream.element.setAttribute("src", url);
      } else {
        if (stream.element.mediaSrc) {
          stream.source = stream.element.mediaSrc;
        } else if (stream.element.srcObject) {
          stream.source = _this.audioContext().createMediaStreamSource(stream.element.srcObject);
          new Audio().srcObject = element.srcObject;
        } else {
          stream.source = _this.audioContext().createMediaElementSource(stream.element);
        }
        stream.element.mediaSrc = stream.source;
      }
      if (!isElement) {
        stream.element.load();
      }
      _streams[url].stream = stream;
    }
    _streams[url].count++;
    return _streams[url].stream;
  };
  this.getActiveStreamCount = function (stream) {
    for (let key in _streams) {
      if (_streams[key].stream == stream) {
        return _streams[key].count;
      }
    }
    return -1;
  };
  this.purge = function () {
    for (let stream in _streams) {
      _this.unloadStream(stream);
    }
    for (let buffer in _buffers) {
      _this.unloadBuffer(buffer);
    }
  };
  this.getElement = function () {
    if (!_pool) {
      _this.createPool();
    }
    return _pool.get();
  };
  this.putElement = function (audio) {
    audio.src = _silence;
    audio.load();
    _pool.put(audio);
  };
  this.useCamera = function (camera) {
    _this.CAMERA = camera;
  };
  this.getCamera = function () {
    _this.CAMERA ||= World.CAMERA;
    return _this.CAMERA;
  };
  this.get("suspended", () => !_context || _context.state === "interrupted" || _context.state === "suspended");
  this.resume = async function () {
    if (!_context) {
      _this.audioContext();
    }
    if (_this.suspended) {
      await _context.resume();
    }
  };
}, "static");
Class(function Audio3DWABuffer() {
  Inherit(this, Audio3DBase);
  const _this = this;
  var _context;
  var _buffer;
  var _stream;
  var _gain;
  var _panner;
  var _analyser;
  var _filter;
  var _delay;
  var _convolver;
  var _position;
  var _frequency;
  var _convolution;
  var _options = {};
  var _settings = {
    playing: false,
    loaded: false,
    loading: false
  };
  var _currentTime = 0;
  function loop() {
    if (_context) {
      _position = _context.listener.forwardX ? _this.audioPosition().sub(_this.listenerPosition()) : _this.audioPosition();
      _panner.setPosition(_position.x, _position.y, _position.z);
    }
  }
  function initContext() {
    _context = Audio3DWA.audioContext();
    _gain = _context.createGain ? _context.createGain() : _context.createGainNode();
    _panner = _context.createPanner();
    (_filter = _context.createBiquadFilter()).type = "lowshelf";
    _filter.frequency.value = 0;
    _filter.gain.value = 1;
    _analyser = _context.createAnalyser();
    (_delay = _context.createDelay(10)).delayTime.value = 0;
    _analyser.fftSize = 32;
    _frequency = new Uint8Array(_analyser.frequencyBinCount);
    _analyser.connect(_context.destination);
    _delay.connect(_analyser);
    _filter.connect(_delay);
    if (_convolver) {
      _convolver.connect(_filter);
      _gain.connect(_convolver);
    } else {
      _gain.connect(_filter);
    }
    _panner.connect(_gain);
  }
  function initOptions() {
    _options.loop = _options.loop || false;
    _options.autoplay = _options.autoplay || false;
    _options.volume = _options.volume === undefined ? 1 : _options.volume;
    _options.playbackRate = _options.playbackRate || 1;
    _options.preload = _options.preload || false;
    _options.muted = _options.muted || false;
    _options.rolloff = _options.rolloff || 1;
    _options.selfDestruct = _options.selfDestruct || false;
    _options.globalMuted = GlobalAudio3D.muted;
    _options.globalVolume = GlobalAudio3D.volume;
    _options.globalPlaybackRate = GlobalAudio3D.playbackRate;
  }
  function destroyBuffer() {
    if (_buffer && _stream) {
      _settings.loaded = false;
      try {
        _stream.disconnect(_panner);
        if (_convolver) {
          _convolver.disconnect(_filter);
          _gain.disconnect(_convolver);
        } else {
          _gain.disconnect(_filter);
        }
        _analyser.disconnect(_context.destination);
        _buffer.stop();
        _buffer = null;
        Audio3DWA.unloadBuffer(_settings.src);
      } catch (error) {}
    }
  }
  async function createStream() {
    if (!_stream) {
      (_stream = _context.createBufferSource()).buffer = _buffer.buffer;
      _stream.loop = _options.loop;
      _stream.playbackRate = _options.playbackRate;
      _stream.onended = _ => {
        if (_this && _this.stop) {
          _this.stop();
          _this.events.fire(Events.END);
          if (_options.selfDestruct) {
            _this.parent.destroy();
          }
        }
      };
      _this.volume = _this.volume;
      _this.rolloff = _this.rolloff;
      _this.muted = _this.muted;
      _stream.connect(_panner);
      if (_settings.loadingPlay) {
        _stream.start(0, _currentTime);
      }
    }
  }
  function destroyStream() {
    if (_stream) {
      try {
        _stream.disconnect(_panner);
        _stream.stop();
      } catch (error) {}
      _stream = null;
    }
  }
  function update(event) {
    _options.globalMuted = GlobalAudio3D.muted;
    _options.globalVolume = GlobalAudio3D.volume;
    _options.globalPlaybackRate = GlobalAudio3D.playbackRate;
    _this.volume = _this.volume;
    _this.playbackRate = _this.playbackRate;
  }
  function ready() {
    destroyBuffer();
    destroyStream();
    _context = null;
    _gain = null;
    _panner = null;
    _analyser = null;
    _delay = null;
    _frequency = null;
    _filter = null;
    initContext();
    initOptions();
    if (_convolution) {
      _this.convolve(_convolution);
    }
    if (_options.autoplay || _settings.autoplay) {
      _this.play();
    }
  }
  (async function () {
    initContext();
    initOptions();
    (function addListeners() {
      _this.events.sub(GlobalAudio3D, Events.UPDATE, update);
      _this.events.sub(GlobalAudio3D, Events.READY, ready);
    })();
  })();
  this.set("src", src => {
    _this.stop();
    _settings.src = src;
    defer(_ => {
      if (_options.autoplay) {
        return _this.play();
      }
      if (_options.preload) {
        _this.load();
      }
      _this.volume = _options.volume;
    });
  });
  this.get("src", _ => _settings.src);
  this.get("selfDestruct", _ => _options.selfDestruct);
  this.set("selfDestruct", deltaTime => {
    _options.selfDestruct = deltaTime;
  });
  this.set("volume", v => {
    _options.volume = v;
    if (_gain) {
      _gain.gain.value = _options.muted || _options.globalMuted ? 0 : v * _options.globalVolume;
    }
    return _options.volume;
  });
  this.get("volume", _ => _options.volume);
  this.set("loop", l => {
    l = !!l;
    if (_stream) {
      _stream.loop = l;
    }
    return _options.loop = l;
  });
  this.get("loop", _ => _options.loop);
  this.set("autoplay", autoplay => {
    _options.autoplay = autoplay;
  });
  this.get("autoplay", _ => _options.autoplay);
  this.set("preload", preload => {
    _options.preload = preload;
  });
  this.get("preload", _ => _options.preload);
  this.get("ready", _ => _this.ready);
  this.get("frequency", _ => _analyser ? (_analyser.getByteFrequencyData(_frequency), _frequency) : []);
  this.get("activity", _ => _analyser ? (_analyser.getByteFrequencyData(_frequency), Math.clamp(_frequency.slice(3, 13).reduce((n1, n2) => n1 + n2, 0) / 2560, 0, 1)) : 0);
  this.get("playing", _ => _settings.playing);
  this.set("rolloff", r => {
    _options.rolloff = r;
    if (_panner) {
      _panner.rolloffFactor = r;
    }
  });
  this.get("rolloff", _ => _options.rolloff);
  this.get("loaded", _ => _settings.loaded);
  this.get("currentTime", _ => _context && _buffer ? _context.currentTime % _buffer.buffer.duration : 0);
  this.set("currentTime", target => {
    _this.seek(target);
  });
  this.get("visibilityMuted", _ => _options.muted);
  this.set("visibilityMuted", muted => {
    if (muted === true) {
      _options.muteState = _options.muted;
    } else if (_options.muteState !== undefined) {
      muted = _options.muteState;
      delete _options.muteState;
    }
    if (_options.muted !== muted) {
      _options.muted = muted;
      _this.volume = _this.volume;
    }
  });
  this.get("muted", _ => _options.muted);
  this.set("muted", muted => {
    _options.muted = muted;
    _this.volume = _this.volume;
  });
  this.set("playbackRate", v => {
    _options.playbackRate = v;
    if (_stream) {
      _stream.playbackRate.value = v * _options.globalPlaybackRate;
    }
  });
  this.get("playbackRate", _ => _options.playbackRate);
  this.get("filter", _ => _filter);
  this.get("delay", _ => _delay);
  this.get("panner", _ => _panner);
  this.get("duration", _ => _buffer ? _buffer.buffer.duration : 0);
  this.get("progress", _ => _this.currentTime / _this.duration);
  this.get("context", _ => _context);
  this.get("stream", _ => _stream);
  this.get("buffer", _ => _buffer);
  this.play = async function () {
    _settings.autoplay = true;
    if (_settings.src && GlobalAudio3D.initialized) {
      _settings.loadingPlay = true;
      if (!_stream && !_settings.loading && !_settings.playing) {
        if (!_settings.loaded) {
          await _this.load();
        }
        await createStream();
        _settings.playing = true;
        _this.volume = _options.volume;
        _this.startRender(loop);
      }
    }
  };
  this.pause = function () {
    _settings.autoplay = false;
    if (_stream && GlobalAudio3D.initialized && _settings.src && _settings.loaded && _settings.playing) {
      _currentTime = _context.currentTime;
      destroyStream();
      _settings.loadingPlay = false;
      _settings.playing = false;
      _this.stopRender(loop);
    }
  };
  this.stop = function () {
    _settings.autoplay = false;
    if (_settings.src && GlobalAudio3D.initialized && _settings.loaded) {
      _currentTime = 0;
      destroyStream();
      _settings.loading = false;
      _settings.loaded = false;
      _settings.loadingPlay = false;
      _settings.playing = false;
      _this.stopRender(loop);
    }
  };
  this.seek = function (time) {
    if (_settings.src) {
      _settings.loadingPlay = false;
      var wasPlaying = _settings.playing;
      _this.stop();
      _currentTime = time;
      if (wasPlaying) {
        _this.play();
      }
    }
  };
  this.load = async function () {
    if (_settings.src) {
      if (!_settings.loading && !_settings.loaded) {
        _settings.loading = true;
        _this.ready = await async function createBuffer() {
          (_buffer = _context.createBufferSource()).buffer = await Audio3DWA.loadBuffer(_settings.src);
          _settings.loaded = true;
        }();
        await createStream();
        if (!_options.autoplay && !_settings.loadingPlay) {
          destroyStream();
        }
        _this.events.fire(Events.LOADED);
        _settings.loadingPlay = false;
        _settings.loading = false;
        _settings.loaded = true;
      }
    }
  };
  this.unload = function () {
    if (_settings.src && _settings.loaded) {
      _this.stop();
      destroyBuffer();
    }
  };
  this.convolve = async function (src) {
    _convolution = src;
    if (src === false) {
      if (_convolver) {
        _convolver.disconnect();
        _gain.disconnect();
        _gain.connect(_filter);
        _convolver = null;
      }
      return;
    }
    let buffer = await Audio3DWA.loadBuffer(src);
    if (!_convolver) {
      _convolver = _context.createConvolver();
      _gain.disconnect();
      _convolver.connect(_filter);
      _gain.connect(_convolver);
    }
    _convolver.buffer = buffer;
  };
});
Class(function Audio3DWASimpleBuffer() {
  Inherit(this, Audio3DBase);
  const _this = this;
  var _context;
  var _buffer;
  var _stream;
  var _gain;
  var _filter;
  var _options = {};
  var _settings = {
    playing: false,
    loaded: false,
    loading: false
  };
  var _currentTime = 0;
  function initContext() {
    _context = Audio3DWA.audioContext();
    (_filter = _context.createBiquadFilter()).type = "lowpass";
    _filter.fValue = 16000;
    _filter.frequency.value = 16000;
    _filter.connect(_context.destination);
    (_gain = _context.createGain ? _context.createGain() : _context.createGainNode()).connect(_filter);
  }
  function initOptions() {
    _options.loop = _options.loop || false;
    _options.autoplay = _options.autoplay || false;
    _options.volume = _options.volume === undefined ? 1 : _options.volume;
    _options.playbackRate = _options.playbackRate || 1;
    _options.preload = _options.preload || false;
    _options.muted = _options.muted || false;
    _options.selfDestruct = _options.selfDestruct || false;
    _options.globalMuted = GlobalAudio3D.muted;
    _options.globalVolume = GlobalAudio3D.volume;
    _options.globalPlaybackRate = GlobalAudio3D.playbackRate;
  }
  function destroyBuffer() {
    if (_buffer && _stream) {
      _settings.loaded = false;
      _stream.disconnect(_gain);
      _gain.disconnect(_filter);
      _filter.disconnect(_context.destination);
      _buffer.stop();
      _buffer = null;
      Audio3DWA.unloadBuffer(_settings.src);
    }
  }
  async function createStream() {
    if (!_stream) {
      (_stream = _context.createBufferSource()).buffer = _buffer.buffer;
      _stream.loop = _options.loop;
      _stream.playbackRate = _options.playbackRate;
      _stream.onended = _ => {
        _this.stop();
        if (_options.selfDestruct) {
          _this.parent.destroy();
        }
      };
      _this.volume = _this.volume;
      _this.rolloff = _this.rolloff;
      _this.muted = _this.muted;
      _stream.connect(_gain);
      if (_settings.loadingPlay) {
        _stream.start(0, _currentTime);
      }
    }
  }
  function destroyStream(fromPause = false) {
    if (_stream) {
      _stream.disconnect(_gain);
      try {
        _stream.stop();
        if (!fromPause) {
          _this.events.fire(Events.END);
        }
      } catch (error) {}
      _stream = null;
    }
  }
  function muffle({
    isMuffled: isMuffled
  }) {
    const logLerp = (a, b, t) => Math.exp((1 - t) * Math.log(a) + t * Math.log(b));
    let obj = {
      value: 0
    };
    tween(obj, {
      value: 1
    }, 500, "linear").onUpdate(_ => {
      _filter.fValue = logLerp(500, 16000, isMuffled ? 1 - obj.value : obj.value);
      _filter.frequency.value = logLerp(500, 16000, isMuffled ? 1 - obj.value : obj.value);
    });
  }
  function update(event) {
    _options.globalMuted = GlobalAudio3D.muted;
    _options.globalVolume = GlobalAudio3D.volume;
    _options.globalPlaybackRate = GlobalAudio3D.playbackRate;
    _this.volume = _this.volume;
    _this.playbackRate = _this.playbackRate;
  }
  function ready() {
    destroyBuffer();
    destroyStream();
    _context = null;
    _gain = null;
    initContext();
    initOptions();
    if (_options.autoplay || _settings.autoplay) {
      _this.play();
    }
  }
  initContext();
  initOptions();
  (function addListeners() {
    _this.events.sub(GlobalAudio3D, Events.UPDATE, update);
    _this.events.sub(GlobalAudio3D, Events.READY, ready);
    _this.events.sub(GlobalAudio3D, Events.MESSAGE, muffle);
  })();
  this.set("src", src => {
    _this.stop();
    _settings.src = src;
    defer(_ => {
      if (_options.autoplay) {
        return _this.play();
      }
      if (_options.preload) {
        _this.load();
      }
      _this.volume = _options.volume;
    });
  });
  this.get("src", _ => _settings.src);
  this.get("selfDestruct", _ => _options.selfDestruct);
  this.set("selfDestruct", deltaTime => {
    _options.selfDestruct = deltaTime;
  });
  this.set("volume", v => {
    _options.volume = v;
    if (_gain) {
      _gain.gain.value = _options.muted || _options.globalMuted ? 0 : v * _options.globalVolume;
    }
    return _options.volume;
  });
  this.get("volume", _ => _options.volume);
  this.set("loop", l => {
    l = !!l;
    if (_stream) {
      _stream.loop = l;
    }
    return _options.loop = l;
  });
  this.get("loop", _ => _options.loop);
  this.set("autoplay", autoplay => {
    _options.autoplay = autoplay;
  });
  this.get("autoplay", _ => _options.autoplay);
  this.set("preload", preload => {
    _options.preload = preload;
  });
  this.get("preload", _ => _options.preload);
  this.get("ready", _ => _this.ready);
  this.get("playing", _ => _settings.playing);
  this.get("loaded", _ => _settings.loaded);
  this.get("currentTime", _ => _context && _buffer ? _context.currentTime % _buffer.buffer.duration : 0);
  this.set("currentTime", target => {
    _this.seek(target);
  });
  this.get("visibilityMuted", _ => _options.muted);
  this.set("visibilityMuted", muted => {
    if (muted === true) {
      _options.muteState = _options.muted;
    } else if (_options.muteState !== undefined) {
      muted = _options.muteState;
      delete _options.muteState;
    }
    if (_options.muted !== muted) {
      _options.muted = muted;
      _this.volume = _this.volume;
    }
  });
  this.get("muted", _ => _options.muted);
  this.set("muted", muted => {
    _options.muted = muted;
    _this.volume = _this.volume;
  });
  this.set("playbackRate", v => {
    _options.playbackRate = v;
    if (_stream) {
      _stream.playbackRate.value = v * _options.globalPlaybackRate;
    }
  });
  this.get("playbackRate", _ => _options.playbackRate);
  this.get("duration", _ => _buffer ? _buffer.buffer.duration : 0);
  this.get("progress", _ => _this.currentTime / _this.duration);
  this.get("context", _ => _context);
  this.get("stream", _ => _stream);
  this.get("buffer", _ => _buffer);
  this.play = async function () {
    _settings.autoplay = true;
    if (_settings.src && GlobalAudio3D.initialized) {
      _settings.loadingPlay = true;
      if (!_stream && !_settings.loading && !_settings.playing) {
        if (!_settings.loaded) {
          await _this.load();
        }
        await createStream();
        _settings.playing = true;
        _this.volume = _options.volume;
      }
    }
  };
  this.pause = function () {
    _settings.autoplay = false;
    if (_stream && GlobalAudio3D.initialized && _settings.src && _settings.loaded && _settings.playing) {
      _currentTime = _context.currentTime;
      destroyStream(true);
      _settings.loadingPlay = false;
      _settings.playing = false;
    }
  };
  this.stop = function () {
    _settings.autoplay = false;
    if (_settings.src && GlobalAudio3D.initialized && _settings.loaded) {
      _currentTime = 0;
      destroyStream();
      _settings.loading = false;
      _settings.loaded = false;
      _settings.loadingPlay = false;
      _settings.playing = false;
    }
  };
  this.seek = function (time) {
    if (_settings.src) {
      _settings.loadingPlay = false;
      var wasPlaying = _settings.playing;
      if (_stream) {
        _stream.onended = null;
      }
      _this.stop();
      _currentTime = time;
      if (wasPlaying) {
        _this.play();
      }
    }
  };
  this.load = async function () {
    if (_settings.src) {
      if (!_settings.loading && !_settings.loaded) {
        _settings.loading = true;
        _this.ready = await async function createBuffer() {
          (_buffer = _context.createBufferSource()).buffer = await Audio3DWA.loadBuffer(_settings.src);
          _settings.loaded = true;
        }();
        await createStream();
        if (!_options.autoplay && !_settings.loadingPlay) {
          _stream.onended = null;
          destroyStream();
        }
        _this.events.fire(Events.LOADED);
        _settings.loadingPlay = false;
        _settings.loading = false;
        _settings.loaded = true;
      }
    }
  };
  this.unload = function () {
    if (_settings.src && _settings.loaded) {
      _this.stop();
      destroyBuffer();
    }
  };
  this.convolve = async function (src) {};
});
Class(function Audio3DWAStream() {
  Inherit(this, Audio3DBase);
  const _this = this;
  var _context;
  var _stream;
  var _gain;
  var _panner;
  var _analyser;
  var _filter;
  var _delay;
  var _convolver;
  var _position;
  var _frequency;
  var _convolution;
  var _options = {};
  var _settings = {
    playing: false,
    loaded: false,
    loading: false
  };
  var _currentTime = 0;
  function loop() {
    if (_context) {
      _position = _context.listener.forwardX ? _this.audioPosition().sub(_this.listenerPosition()) : _this.audioPosition();
      _panner.setPosition(_position.x, _position.y, _position.z);
    }
  }
  function initContext() {
    _context = Audio3DWA.audioContext();
    _gain = _context.createGain ? _context.createGain() : _context.createGainNode();
    _panner = _context.createPanner();
    (_analyser = _context.createAnalyser()).fftSize = 32;
    _frequency = new Uint8Array(_analyser.frequencyBinCount);
    (_filter = _context.createBiquadFilter()).type = "lowshelf";
    _filter.frequency.value = 0;
    _filter.gain.value = 1;
    (_delay = _context.createDelay(10)).delayTime.value = 0;
  }
  function initOptions() {
    _options.loop = _options.loop || false;
    _options.autoplay = _options.autoplay || false;
    _options.volume = _options.volume === undefined ? 1 : _options.volume;
    _options.playbackRate = _options.playbackRate || 1;
    _options.preload = _options.preload || false;
    _options.muted = _options.muted || false;
    _options.rolloff = _options.rolloff || 1;
    _options.globalMuted = GlobalAudio3D.muted;
    _options.globalVolume = GlobalAudio3D.volume;
    _options.globalPlaybackRate = GlobalAudio3D.playbackRate;
  }
  function createStream() {
    if (!_stream) {
      (_stream = Audio3DWA.loadStream(_settings.src)).element.addEventListener("ended", handleEnded);
      _this.loop = _this.loop;
      _this.volume = _this.volume;
      _this.rolloff = _this.rolloff;
      _this.muted = _this.muted;
      _stream.source.connect(_panner);
      _panner.connect(_gain);
      if (_convolver) {
        _gain.connect(_convolver);
        _convolver.connect(_filter);
      } else {
        _gain.connect(_filter);
      }
      _filter.connect(_delay);
      _delay.connect(_analyser);
      _analyser.connect(_context.destination);
      _stream.element.currentTime = _currentTime;
      if (_options.autoplay || _settings.autoplay) {
        _this.play();
      }
    }
  }
  function destroyStream() {
    if (_stream) {
      _stream.element.removeEventListener("ended", handleEnded);
      _stream.source.disconnect(_panner);
      _stream = null;
    }
  }
  function update(event) {
    _options.globalMuted = GlobalAudio3D.muted;
    _options.globalVolume = GlobalAudio3D.volume;
    _options.globalPlaybackRate = GlobalAudio3D.playbackRate;
    _this.volume = _this.volume;
    _this.playbackRate = _this.playbackRate;
  }
  function ready() {
    destroyStream();
    _context = null;
    _gain = null;
    _panner = null;
    _analyser = null;
    _delay = null;
    _filter = null;
    _frequency = null;
    initContext();
    initOptions();
    if (_convolution) {
      _this.convolve(_convolution);
    }
    if (_settings.autoplay || _options.autoplay) {
      _this.play();
    }
  }
  function handleEnded() {
    _this.unload();
    _this.events.fire(Events.END);
  }
  initOptions();
  initContext();
  (function addListeners() {
    _this.events.sub(GlobalAudio3D, Events.UPDATE, update);
    _this.events.sub(GlobalAudio3D, Events.READY, ready);
  })();
  this.set("src", src => {
    destroyStream();
    _settings.src = src;
    if (_options.autoplay) {
      return _this.play();
    }
    if (_options.preload) {
      _this.load();
    }
  });
  this.get("src", _ => _settings.src);
  this.set("volume", v => {
    v = Math.clamp(v, 0, 1);
    _options.volume = v;
    if (_gain) {
      _gain.gain.value = _options.muted || _options.globalMuted ? 0 : v * _options.globalVolume;
    }
    return _options.volume;
  });
  this.get("volume", _ => _options.volume);
  this.set("loop", l => {
    l = !!l;
    if (_stream) {
      _stream.element.loop = l;
    }
    return _options.loop = l;
  });
  this.get("loop", _ => _options.loop);
  this.set("autoplay", autoplay => {
    _options.autoplay = autoplay;
  });
  this.get("autoplay", _ => _options.autoplay);
  this.set("preload", preload => {
    _options.preload = preload;
  });
  this.get("preload", _ => _options.preload);
  this.get("ready", _ => !!_stream);
  this.get("frequency", _ => {
    if (_analyser) {
      _analyser.getByteFrequencyData(_frequency);
    }
    return _frequency;
  });
  this.get("activity", _ => _analyser ? (_analyser.getByteFrequencyData(_frequency), Math.clamp(_frequency.slice(3, 13).reduce((n1, n2) => n1 + n2, 0) / 2560, 0, 1)) : 0);
  this.get("playing", _ => _settings.playing);
  this.set("rolloff", r => {
    _options.rolloff = r;
    if (_panner) {
      _panner.rolloffFactor = r;
    }
  });
  this.get("rolloff", _ => _options.rolloff);
  this.get("loaded", _ => true);
  this.get("duration", _ => _stream ? _stream.element.duration : 0);
  this.get("currentTime", _ => _stream ? _stream.element.currentTime : 0);
  this.set("currentTime", target => {
    _this.seek(target);
  });
  this.get("progress", _ => _this.currentTime / _this.duration);
  this.set("playbackRate", v => {
    _options.playbackRate = v;
    if (_stream && _stream.element) {
      _stream.element.playbackRate = v * _options.globalPlaybackRate;
    }
  });
  this.get("playbackRate", _ => _options.playbackRate);
  this.get("visibilityMuted", _ => _options.muted);
  this.set("visibilityMuted", muted => {
    if (muted === true) {
      _options.muteState = _options.muted;
    } else if (_options.muteState !== undefined) {
      muted = _options.muteState;
      delete _options.muteState;
    }
    if (_options.muted !== muted) {
      _options.muted = muted;
      _this.volume = _this.volume;
    }
  });
  this.get("muted", _ => _options.muted);
  this.set("muted", muted => {
    _options.muted = muted;
    _this.volume = _this.volume;
  });
  this.get("filter", _ => _filter);
  this.get("delay", _ => _delay);
  this.get("panner", _ => _panner);
  this.play = function () {
    _settings.autoplay = true;
    if (_settings.src) {
      createStream();
      if (_stream && _settings.playing !== true) {
        _settings.playing = true;
        _this.volume = _this.volume;
        _this.startRender(loop);
        _stream.element.playbackRate = _options.playbackRate ? _options.playbackRate : 1;
        _stream.element.play().catch(error => {});
      }
    }
  };
  this.pause = function () {
    _settings.autoplay = false;
    if (_stream && _settings.src && _settings.playing) {
      _currentTime = _stream.element.currentTime;
      _stream.element.pause();
      _settings.playing = false;
      _this.stopRender(loop);
    }
  };
  this.stop = function () {
    _settings.autoplay = false;
    if (_settings.src) {
      _currentTime = 0;
      _settings.playing = false;
      _this.stopRender(loop);
      if (_stream && _stream.element && _stream.element.stop) {
        _stream.element.stop();
        _stream.element.currentTime = 0;
      }
    }
  };
  this.seek = function (time) {
    if (_settings.src) {
      _currentTime = time;
      if (_stream) {
        _stream.element.currentTime = time;
      }
    }
  };
  this.load = function () {
    if (_settings.src) {
      if (!_settings.playing) {
        createStream();
        _stream.element.load();
      }
    }
  };
  this.unload = function () {
    _settings.autoplay = false;
    if (_settings.src) {
      if (_this.stop) {
        _this.stop();
      }
      destroyStream();
      Audio3DWA.unloadStream(_settings.src);
    }
  };
  this.convolve = async function (src) {
    _convolution = src;
    if (src === false) {
      if (_convolver) {
        _convolver.disconnect();
        _gain.disconnect();
        _gain.connect(_analyser);
        _convolver = null;
      }
      return;
    }
    let buffer = await Audio3DWA.loadBuffer(src);
    if (!_convolver) {
      _convolver = _context.createConvolver();
      _gain.disconnect();
      _convolver.connect(_analyser);
      _gain.connect(_convolver);
    }
    _convolver.buffer = buffer;
  };
  this.get("stream", _ => _stream);
});
Module(function BufferToVertices() {
  const FACES = ["a", "b", "c"];
  this.exports = {
    toVertices: function toVertices(geom) {
      (function buildFaces(geom) {
        let attributes = geom.attributes;
        let positions = attributes.position.array;
        let normals = attributes.normal.array;
        let uvs = attributes.uv.array;
        let tempNormals = [];
        let tempUVs = [];
        geom.vertices = [];
        geom.faceVertexUvs = [[]];
        geom.faces = [];
        let indices = geom.index;
        function Face3(a, b, c, normal) {
          this.a = a;
          this.b = b;
          this.c = c;
          this.normal = normal;
        }
        for (let index = 0, j = 0; index < positions.length; index += 3, j += 2) {
          geom.vertices.push(new Vector3(positions[index], positions[index + 1], positions[index + 2]));
          tempNormals.push(new Vector3(normals[index], normals[index + 1], normals[index + 2]));
          tempUVs.push(new Vector2(uvs[j], uvs[j + 1]));
        }
        function addFace(a, b, c, materialIndex) {
          let face = new Face3(a, b, c, [tempNormals[a].clone(), tempNormals[b].clone(), tempNormals[c].clone()]);
          geom.faces.push(face);
          geom.faceVertexUvs[0].push([tempUVs[a].clone(), tempUVs[b].clone(), tempUVs[c].clone()]);
        }
        for (var index = 0; index < indices.length; index += 3) {
          addFace(indices[index], indices[index + 1], indices[index + 2]);
        }
        (function mergeVertices(geom) {
          var v;
          var key;
          var i;
          var il;
          var face;
          var indices;
          var j;
          var jl;
          var verticesMap = {};
          var unique = [];
          var changes = [];
          var precisionPoints = 4;
          var precision = Math.pow(10, precisionPoints);
          i = 0;
          il = geom.vertices.length;
          for (; i < il; i++) {
            v = geom.vertices[i];
            if (verticesMap[key = Math.round(v.x * precision) + "_" + Math.round(v.y * precision) + "_" + Math.round(v.z * precision)] === undefined) {
              verticesMap[key] = i;
              unique.push(geom.vertices[i]);
              changes[i] = unique.length - 1;
            } else {
              changes[i] = changes[verticesMap[key]];
            }
          }
          var faceIndicesToRemove = [];
          i = 0;
          il = geom.faces.length;
          for (; i < il; i++) {
            (face = geom.faces[i]).a = changes[face.a];
            face.b = changes[face.b];
            face.c = changes[face.c];
            indices = [face.a, face.b, face.c];
            for (var n = 0; n < 3; n++) {
              if (indices[n] === indices[(n + 1) % 3]) {
                faceIndicesToRemove.push(i);
                break;
              }
            }
          }
          for (i = faceIndicesToRemove.length - 1; i >= 0; i--) {
            var idx = faceIndicesToRemove[i];
            geom.faces.splice(idx, 1);
            j = 0;
            jl = geom.faceVertexUvs.length;
            for (; j < jl; j++) {
              geom.faceVertexUvs[j].splice(idx, 1);
            }
          }
          var diff = geom.vertices.length - unique.length;
          geom.vertices = unique;
          return diff;
        })(geom);
      })(geom);
    },
    toBuffer: function toBuffer(geom) {
      let faces = geom.faces;
      let array = geom.attributes.position.array;
      for (let index = 0; index < faces.length; index++) {
        let face = faces[index];
        for (let f = 0; f < FACES.length; f++) {
          let index = face[FACES[f]];
          let vertex = geom.vertices[index];
          array[index * 3 + 0] = vertex.x;
          array[index * 3 + 1] = vertex.y;
          array[index * 3 + 2] = vertex.z;
        }
      }
    }
  };
});
Class(function CookieNotice() {
  Inherit(this, Model);
  const _this = this;
  const DEBUG = Utils.query("debug");
  const EEA_COUNTRIES = ["AT", "BE", "BG", "HR", "CY", "CZ", "DK", "EE", "FI", "FR", "DE", "GR", "HU", "IE", "IT", "LV", "LT", "LU", "MT", "NL", "PL", "PT", "RO", "SK", "SI", "ES", "SE", "IS", "LI", "NO", "GB"];
  let _isInEEA;
  let _allowCookies;
  (async function () {
    await Hydra.ready();
    if (Storage.get("cookies_accepted")) {
      if (DEBUG) {
        console.log("[CookieNotice] cookies were previously accepted");
      }
      _allowCookies = true;
      return _this.dataReady = true;
    }
    if (Storage.get("cookies_declined")) {
      if (DEBUG) {
        console.log("[CookieNotice] cookies were previously declined");
      }
      _allowCookies = false;
      return _this.dataReady = true;
    }
    const geo = await get("https://us-central1-at-services.cloudfunctions.net/geo");
    _isInEEA = EEA_COUNTRIES.includes(geo.location?.countryCode);
    if (DEBUG) {
      console.log("[CookieNotice] geo lookup, country detected: ", geo.location?.countryCode);
    }
    if (DEBUG) {
      console.log("[CookieNotice] in user in EEA or UK? ", _isInEEA);
    }
    if (_isInEEA) {
      if (window.gtag) {
        gtag("consent", "update", {
          analytics_storage: "denied",
          ads_storage: "denied"
        });
      }
      if (DEBUG) {
        console.log("[CookieNotice] gtag consent set to denied");
      }
      _this.dataReady = true;
      _this.flag("ready", true);
    }
  })();
  _this.displayNotice = function () {
    if (!_this.dataReady) {
      console.warn("CookieNotice not ready. wait for `await CookieNotice.ready()` before calling.");
    }
    return !!Utils.query("cookies") || _allowCookies !== false && _allowCookies !== true && !!_isInEEA;
  };
  _this.accept = function () {
    if (window.gtag) {
      gtag("consent", "update", {
        analytics_storage: "granted",
        ads_storage: "granted"
      });
    }
    if (DEBUG) {
      console.log("[CookieNotice] gtag consent set to granted");
    }
    Storage.set("cookies_allow", true);
  };
  _this.decline = function () {
    if (window.gtag) {
      gtag("consent", "update", {
        analytics_storage: "denied",
        ads_storage: "denied"
      });
    }
    if (DEBUG) {
      console.log("[CookieNotice] gtag consent set to denied");
    }
    Storage.set("cookies_declined", true);
  };
  _this.clear = function () {
    if (DEBUG) {
      console.log("[CookieNotice] cookie settings cleared");
    }
    Storage.set("cookies_allow", null);
    Storage.set("cookies_declined", null);
  };
  _this.ready = function () {
    return _this.wait(_this, "ready");
  };
}, "Static");
Class(function UICookiePrompt() {
  Inherit(this, Element);
  const _this = this;
  const $this = _this.element;
  (async function () {})();
  _this.animateIn = () => {
    $this.tween({
      opacity: 1
    }, 300, "easeInOutCubic");
  };
  _this.animateOut = () => {
    $this.tween({
      opacity: 0
    }, 300, "easeOutCubic", () => {
      $this.hide();
    });
  };
}, "static");
Class(function CubemapToEquirectangular(_size, _cube) {
  Inherit(this, Component);
  const _this = this;
  var _quad;
  var _scene = new Scene();
  var _camera = new OrthographicCamera(-0.5, 0.5, 0.5, -0.5, -10000, 10000);
  var _output = Utils3D.createRT(_size, _size / 2);
  this.rt = _output;
  (function () {
    let width = _size;
    let height = _size / 2;
    let shader = _this.initClass(Shader, "Cube2Equi", {
      tCube: {
        value: _cube.rt || _cube
      },
      side: Shader.DOUBLE_SIDE
    });
    (_quad = new Mesh(World.QUAD, shader)).frustumCulled = false;
    _scene.add(_quad);
    _quad.scale.set(width / 2, height / 2, 1);
    _camera.left = width / -2;
    _camera.right = width / 2;
    _camera.top = height / 2;
    _camera.bottom = height / -2;
    _camera.updateProjectionMatrix();
  })();
  this.render = function () {
    World.RENDERER.render(_scene, _camera, _output);
  };
  this.toBlob = function () {
    _this.render();
    let pixels = World.RENDERER.readPixels(_output, 0, 0, _size, _size / 2);
    let imageData = new ImageData(new Uint8ClampedArray(pixels), _size, _size / 2);
    let canvas = document.createElement("canvas");
    canvas.width = _size;
    canvas.height = _size / 2;
    canvas.getContext("2d").putImageData(imageData, 0, 0);
    canvas.toBlob(function (blob) {
      var url = URL.createObjectURL(blob);
      var fileName = "pano-" + document.title + "-" + Date.now() + ".png";
      var anchor = document.createElement("a");
      anchor.href = url;
      anchor.setAttribute("download", fileName);
      anchor.className = "download-js-link";
      anchor.innerHTML = "downloading...";
      anchor.style.display = "none";
      document.body.appendChild(anchor);
      setTimeout(function () {
        anchor.click();
        document.body.removeChild(anchor);
      }, 1);
    }, "image/png");
  };
});
Class(function ImageDecoder() {
  Inherit(this, Component);
  var _ktx1Settings;
  var _this = this;
  this.scale = 1;
  this.disableFallbackImage = false;
  var _offscreen = {};
  var doDecodeImage = "createImageBitmap" in window ? (path, params) => Thread.shared().decodeImage({
    path: path,
    params: params
  }) : (path, params) => Assets.decodeImage(path, params);
  function decodeImage(data, id) {
    (async _ => {
      try {
        let e = await fetch(data.path, {
          mode: "cors"
        });
        if (e.status != 200) {
          throw `Image not found: ${data.path}`;
        }
        let blob = await e.blob();
        let obj = {
          imageOrientation: "flipY",
          crossOrigin: "anonymous"
        };
        if (data.params && data.params.premultiplyAlpha === false) {
          obj.premultiplyAlpha = "none";
        }
        obj.imageOrientation = data.params && data.params.flipY === false ? undefined : "flipY";
        let bitmap = await createImageBitmap(blob, obj);
        let message = {
          post: true,
          id: id,
          message: bitmap
        };
        self.postMessage(message, [bitmap]);
      } catch (error) {
        resolve({
          fail: `${data.path} could not be decoded: ${error.message || error}`
        }, id);
      }
    })();
  }
  function decodeCubeLUT(data, id) {
    (async _ => {
      try {
        let cube = await get(data.path, {
          mode: "cors"
        });
        cube = cube.replace(/^#.*?(\n|\r)/gm, "").replace(/^\s*?(\n|\r)/gm, "").trim();
        let cubesize = findNumberAfterString(cube, "LUT_3D_SIZE", true);
        let domain_min = findNumberAfterString(cube, "DOMAIN_MIN");
        let domain_max = findNumberAfterString(cube, "DOMAIN_MAX");
        cube = removeCubeHeader(cube, "TITLE");
        cube = removeCubeHeader(cube, "LUT_3D_SIZE");
        cube = removeCubeHeader(cube, "DOMAIN_MIN");
        cube = removeCubeHeader(cube, "DOMAIN_MAX");
        let rgba = [];
        cube.split(/\s+/).filter(substr => substr.length > 0).forEach((element, index) => {
          rgba.push(+element);
          if ((index + 1) % 3 == 0 && index !== Math.pow(cubesize, 3) * 4 - 1) {
            rgba.push(1);
          }
        });
        rgba.forEach((event, i) => {
          if (domain_min && domain_max) {
            rgba[i] = Math.map(rgba[i], domain_min, domain_max, 0, 1);
          }
          rgba[i] = Math.clamp(Math.round(rgba[i] * 255), 0, 255);
        });
        if (rgba.length !== cubesize ** 3 * 4) {
          throw `LUT .cube at ${data.path} has length mismatch: claims cube size of ${cubesize} but has ${rgba.length} elements.`;
        }
        let imgBmp = new Uint8Array(rgba);
        resolve({
          imgBmp: imgBmp,
          cubesize: cubesize
        }, id);
      } catch (error) {
        resolve({
          fail: `${data.path} could not be decoded: ${error.message || error}`
        }, id);
      }
    })();
  }
  function decodeKtx1CompressedImage(data, id) {
    (async _ => {
      let ext;
      if (data.settings.dxt) {
        ext = "dxt";
      } else if (data.settings.etc) {
        ext = "astc";
      } else if (data.settings.pvrtc) {
        ext = "pvrtc";
      } else if (data.settings.astc) {
        ext = "astc";
      }
      let fileName = data.path.split("/");
      fileName = fileName[fileName.length - 1];
      let e = await fetch(`${data.path}/${fileName}-${ext}.ktx`);
      if (e.status != 200) {
        throw `Image not found :: ${data.path}`;
      }
      let arrayBuffer = await e.arrayBuffer();
      let header = new Int32Array(arrayBuffer, 12, 13);
      header[1];
      header[2];
      header[3];
      let gliFormat = header[4];
      header[5];
      let baseWidth = header[6];
      let baseHeight = header[7];
      let width = baseWidth;
      let height = baseHeight;
      let numberOfArrayElements = header[9];
      let numberOfFaces = header[10];
      let miplevels = header[11];
      let buffers = [];
      let compressedData = [];
      let sizes = [];
      let cube = numberOfFaces === 6 && numberOfArrayElements === 0;
      let dataOffset = 64 + header[12];
      for (let level = 0; level < miplevels; level++) {
        let imageSize = new Int32Array(arrayBuffer, dataOffset, 1)[0];
        dataOffset += 4;
        if (cube) {
          imageSize *= 6;
        }
        let byteArray = new Uint8Array(arrayBuffer, dataOffset, imageSize);
        dataOffset += imageSize;
        dataOffset += 3 - (imageSize + 3) % 4;
        sizes.push(width);
        width = Math.max(1, width * 0.5);
        height = Math.max(1, height * 0.5);
        let clone = new Uint8Array(byteArray);
        compressedData.push(clone);
        buffers.push(clone.buffer);
      }
      resolve({
        gliFormat: gliFormat,
        compressedData: compressedData,
        sizes: sizes,
        width: baseWidth,
        height: baseHeight,
        cube: cube
      }, id, buffers);
    })().catch(error => {
      console.log(error.toString());
      resolve({
        fail: `${data.path} could not be decoded: ${error.message || error}`
      }, id);
    });
  }
  function renderOnQuad(image, compressionExtensions) {
    let aspect = image.width / image.height;
    let width = Math.round(aspect > 1 ? 128 : aspect * 128);
    let height = Math.round(aspect > 1 ? 128 / aspect : 128);
    const gl = new OffscreenCanvas(width, height).getContext("webgl");
    if (!gl) {
      throw new Error("Unable to initialize offscreen WebGL canvas");
    }
    function loadShader(gl, shaderSource, shaderType) {
      const shader = gl.createShader(shaderType);
      gl.shaderSource(shader, shaderSource);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        const lastError = gl.getShaderInfoLog(shader);
        gl.deleteShader(shader);
        throw new Error("Shader compile error: " + lastError);
      }
      return shader;
    }
    let vs = loadShader(gl, "\nattribute vec4 a_position;\nvarying vec2 v_texcoord;\n\nvoid main() {\n    gl_Position = a_position;\n    v_texcoord = a_position.xy * 0.5 + 0.5;\n}", gl.VERTEX_SHADER);
    let fs = loadShader(gl, "\nprecision mediump float;\nvarying vec2 v_texcoord;\nuniform sampler2D u_texture;\n\nvoid main() {\n    gl_FragColor = texture2D(u_texture, v_texcoord);\n}", gl.FRAGMENT_SHADER);
    let program = function createProgram(gl, shaders) {
      const program = gl.createProgram();
      shaders.forEach(function (shader) {
        gl.attachShader(program, shader);
      });
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        const lastError = gl.getProgramInfoLog(program);
        gl.deleteProgram(program);
        shaders.forEach(function (shader) {
          gl.deleteShader(shader);
        });
        throw new Error("Shader link error:" + lastError);
      }
      return program;
    }(gl, [vs, fs]);
    var positionLocation = gl.getAttribLocation(program, "a_position");
    var positionBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, positionBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.viewport(0, 0, gl.canvas.width, gl.canvas.height);
    gl.clear(gl.COLOR_BUFFER_BIT);
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    let ext = {};
    compressionExtensions.forEach(str => {
      switch (str) {
        case "astc":
          ext.astc = gl.getExtension("WEBGL_compressed_texture_astc");
          break;
        case "atc":
          ext.atc = gl.getExtension("WEBGL_compressed_texture_atc");
          break;
        case "etc":
          ext.etc = gl.getExtension("WEBGL_compressed_texture_etc");
          break;
        case "etc1":
          ext.etc1 = gl.getExtension("WEBGL_compressed_texture_etc1");
          break;
        case "pvrtc":
          ext.pvrtc = gl.getExtension("WEBGL_compressed_texture_pvrtc") || gl.getExtension("WEBKIT_WEBGL_compressed_texture_pvrtc");
          break;
        case "s3tc":
          ext.s3tc = gl.getExtension("WEBGL_compressed_texture_s3tc") || gl.getExtension("WEBKIT_WEBGL_compressed_texture_s3tc");
          break;
        case "bptc":
          ext.bptc = gl.getExtension("EXT_texture_compression_bptc");
          break;
        case "s3tc_srgb":
          ext.s3tc_srgb = gl.getExtension("WEBGL_compressed_texture_s3tc_srgb");
      }
    });
    let index = image.sizes.findIndex(event => event.width <= 128 && event.height <= 128);
    gl.compressedTexImage2D(gl.TEXTURE_2D, 0, image.gliFormat, image.sizes[index].width, image.sizes[index].height, 0, image.compressedData[index]);
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, positionBuffer);
    gl.enableVertexAttribArray(positionLocation);
    gl.vertexAttribPointer(positionLocation, 2, gl.FLOAT, false, 0, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.useProgram(null);
    let data = new Uint8Array(65536);
    gl.readPixels(0, 0, 128, 128, gl.RGBA, gl.UNSIGNED_BYTE, data);
    return data;
  }
  function findDominantColors(error, id) {
    function calculateCenterColor(colors) {
      let center = new ColorLAB();
      colors.forEach(color => {
        center.l += color.l;
        center.a += color.a;
        center.b += color.b;
      });
      if (colors.length) {
        center.l /= colors.length;
        center.a /= colors.length;
        center.b /= colors.length;
      }
      return center;
    }
    try {
      let data;
      if (error.compressionExtensions) {
        data = renderOnQuad(error.image, error.compressionExtensions);
      } else if (error.image) {
        let aspect = error.image.width / error.image.height;
        let max = 128;
        let width = Math.round(aspect > 1 ? max : max * aspect);
        let height = Math.round(aspect > 1 ? max / aspect : max);
        let ctx = new OffscreenCanvas(width, height).getContext("2d");
        ctx.drawImage(error.image, 0, 0, width, height);
        data = ctx.getImageData(0, 0, width, height).data;
      } else {
        data = error.data;
      }
      let count = data.length / 4;
      let colors = [];
      let j = 0;
      for (let index = 0; index < count; ++index) {
        if (data[j + 3] > 25) {
          colors.push(new ColorLAB().setRGB(data[j] / 255, data[j + 1] / 255, data[j + 2] / 255));
        }
        j += 4;
      }
      let results = function kmeans(colors, k, minDiff) {
        let clusters = function getInitialClusters(colors, k) {
          const sums = colors.map(color => [color.l + color.a + color.b, color]);
          sums.sort((a, b) => a[0] - b[0]);
          const centroids = [...Array(k)].map((_, i) => {
            const shardSize = Math.floor(sums.length / k);
            return calculateCenterColor(sums.slice(shardSize * i, i === k - 1 ? sums.length : shardSize * (i + 1)).map(sum => sum[1]));
          });
          for (let index = 0; index < centroids.length - 1; ++index) {
            const color = centroids[index];
            const nextColor = centroids[index + 1];
            if (color.l === nextColor.l && color.a === nextColor.a && color.b === nextColor.b) {
              centroids.splice(index + 1, 1);
              index -= 1;
            }
          }
          return centroids.map(color => [color, []]);
        }(colors, k);
        k = clusters.length;
        for (let index = 1;; index++) {
          let lists = [...Array(k)].map(() => []);
          for (let j = 0; j < colors.length; j++) {
            let c = colors[j];
            let smallestDistance = Infinity;
            let idx = 0;
            for (let index = 0; index < k; index++) {
              let distance = c.deltaECIE94(clusters[index][0]);
              if (distance < smallestDistance) {
                smallestDistance = distance;
                idx = index;
              }
            }
            lists[idx].push(c);
          }
          let diff = 0;
          for (let index = 0; index < k; index++) {
            let old = clusters[index];
            let center = calculateCenterColor(lists[index]);
            let newCluster = [center, lists[index]];
            let dist = old[0].deltaECIE94(center);
            clusters[index] = newCluster;
            diff = diff > dist ? diff : dist;
          }
          if (diff < minDiff || index === 50) {
            break;
          }
        }
        return clusters;
      }(colors, typeof error.numColors == "number" ? error.numColors : 4, 1 / 255).filter(cluster => cluster[1].length);
      results.sort((a, b) => b[1].length - a[1].length);
      results = results.map(result => result[0].getRGB());
      resolve({
        colors: results
      }, id);
    } catch (error) {
      resolve({
        fail: error.message || error
      }, id);
      throw error;
    }
  }
  function findNumberAfterString(source, str, toInt = false) {
    const regex = new RegExp(str + "\\D*([0-9]*\\.?[0-9]+)");
    const num = source.match(regex);
    if (num && num[1]) {
      if (toInt) {
        return parseInt(num[1]);
      } else {
        return parseFloat(num[1]);
      }
    } else {
      return null;
    }
  }
  function removeCubeHeader(source, str) {
    const regex = new RegExp(str + "[\\s\\S]*?(\\n+)");
    const match = source.match(regex);
    if (match) {
      const newlineIndex = match.index + match[0].length - 1;
      return source.slice(newlineIndex + 1);
    }
    return source;
  }
  function checkCapabilities() {
    if (_offscreen["2d"] === undefined) {
      _offscreen["2d"] = "OffscreenCanvas" in window && !!new OffscreenCanvas(1, 1).getContext("2d");
    }
    if (_offscreen.webgl === undefined && (_offscreen.webgl = "OffscreenCanvas" in window && !!new OffscreenCanvas(1, 1).getContext("webgl"), _offscreen.webgl)) {
      let compressionExtensions = ["compressed_texture", "texture_compression"];
      let enabledExtensions = Device.graphics.webgl?.extensions || [];
      let dedupe = {};
      _offscreen.compressionExtensions = enabledExtensions.map(ext => compressionExtensions.map(name => {
        let index = ext.indexOf(name);
        if (!(index < 0)) {
          index += name.length;
          if (ext.charAt(index) === "_") {
            index += 1;
          }
          return ext.substring(index);
        }
      }).find(Boolean)).filter(ext => !!ext && !dedupe[ext] && (dedupe[ext] = true));
    }
  }
  (async function () {
    await Hydra.ready();
    Thread.upload(decodeImage);
    Thread.upload(decodeCubeLUT);
    Thread.upload(findNumberAfterString);
    Thread.upload(removeCubeHeader);
    Thread.upload(renderOnQuad);
    Thread.upload(findDominantColors);
    Thread.upload(decodeKtx1CompressedImage);
  })();
  this.decode = async function (path, params = {}) {
    let fallback = Thread.absolutePath(Assets.getPath("assets/images/_scenelayout/uv.jpg"));
    path = Thread.absolutePath(Assets.getPath(path));
    if (_ktx1Settings === undefined) {
      _ktx1Settings = {
        dxt: !!Renderer.extensions.s3tc,
        etc: !!Renderer.extensions.etc1,
        pvrtc: !!Renderer.extensions.pvrtc,
        astc: !!Renderer.extensions.astc
      };
      let found = false;
      for (let key in _ktx1Settings) {
        if (_ktx1Settings[key] === true) {
          found = true;
        }
      }
      if (!found) {
        _ktx1Settings = null;
      }
    }
    let compressedIdentifier = /-compressedKtx2?/.exec(path)?.[0];
    let compressed = !!compressedIdentifier && (compressedIdentifier.endsWith("2") ? "ktx2" : "ktx1");
    if (Utils.query("noKtx") || !_ktx1Settings && compressed === "ktx1") {
      path = path.replace(compressedIdentifier, "");
      compressed = false;
    }
    if (/\.ktx2(?:\?|#|$)/.test(path)) {
      compressed = "ktx2";
      if (Utils.query("noKtx")) {
        params.uncompressed = true;
      }
    }
    if (compressed && params.hintUsingPixelData) {
      checkCapabilities();
      if (!_offscreen.webgl) {
        if (compressed === "ktx2") {
          params.uncompressed = true;
        } else {
          path = path.replace(compressedIdentifier, "");
          compressed = false;
        }
      }
    }
    if (compressed) {
      try {
        let bitmap;
        path = path.substring(0, path.lastIndexOf("."));
        bitmap = compressed === "ktx1" ? await Thread.shared().decodeKtx1CompressedImage({
          path: path,
          params: params,
          settings: _ktx1Settings
        }) : await Ktx2Transcoder.transcode({
          path: `${path}.ktx2`,
          params: params
        });
        if (!bitmap.fail) {
          return bitmap;
        }
      } catch (error) {}
      return _this.decode(fallback, params);
    }
    {
      let bitmap = await doDecodeImage(path, params);
      if (bitmap.fail && !this.disableFallbackImage) {
        const fallbackBitmap = await doDecodeImage(fallback, params);
        if (!fallbackBitmap.fail) {
          bitmap = fallbackBitmap;
        }
      }
      if (bitmap.fail) {
        throw new Error(bitmap.fail);
      }
      return function process(bitmap, scale) {
        if (scale * _this.scale == 1) {
          return bitmap;
        }
        let pow2 = Math.isPowerOf2(bitmap.width, bitmap.height);
        let canvas = document.createElement("canvas");
        canvas.context = canvas.getContext("2d");
        canvas.width = Math.round(bitmap.width * _this.scale * scale);
        canvas.height = Math.round(bitmap.height * _this.scale * scale);
        if (pow2 && scale * _this.scale < 1) {
          canvas.width = canvas.height = Math.floorPowerOf2(Math.max(canvas.width, canvas.height));
        }
        canvas.context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
        return canvas;
      }(bitmap, params.scale || 1);
    }
  };
  this.decodeCubeLUT = async function (path, params) {
    let fallback = Thread.absolutePath(Assets.getPath("assets/images/_scenelayout/invert.cube"));
    path = Thread.absolutePath(Assets.getPath(path));
    try {
      let bitmap = await Thread.shared().decodeCubeLUT({
        path: path,
        params: params
      });
      if (bitmap.fail && !this.disableFallbackImage && (bitmap = await Thread.shared().decodeCubeLUT({
        path: fallback,
        params: params
      }), bitmap.fail)) {
        throw "could not decode " + path;
      }
      return {
        imgBmp: bitmap.imgBmp,
        cubesize: bitmap.cubesize
      };
    } catch (error) {
      throw "could not decode " + path;
    }
  };
  this.parseColors = async function (image, numColors = 4) {
    let result;
    checkCapabilities();
    if (image.sizes) {
      if (_offscreen.webgl) {
        result = await Thread.shared().findDominantColors({
          image: image,
          numColors: numColors,
          compressionExtensions: _offscreen.compressionExtensions
        });
      } else {
        let index = image.sizes.findIndex(event => event.width <= 128 && event.height <= 128);
        index = Math.max(0, index);
        let data = (image = await _this.decode(image.path + "-compressedKtx2", {
          uncompressed: true
        })).compressedData[index];
        result = await Thread.shared().findDominantColors({
          data: data,
          numColors: numColors
        }, [data.buffer]);
      }
    } else if (_offscreen["2d"]) {
      let buffers = [];
      if (image instanceof HTMLImageElement) {
        image = await createImageBitmap(image);
        buffers.push(image);
      }
      result = await Thread.shared().findDominantColors({
        image: image,
        numColors: numColors
      }, buffers);
    } else {
      let canvas = document.createElement("canvas");
      canvas.context = canvas.getContext("2d");
      let aspect = image.width / image.height;
      let max = 128;
      canvas.width = Math.round(aspect > 1 ? max : max * aspect);
      canvas.height = Math.round(aspect > 1 ? max / aspect : max);
      canvas.context.drawImage(image, 0, 0, canvas.width, canvas.height);
      let data = canvas.context.getImageData(0, 0, canvas.width, canvas.height).data;
      result = await Thread.shared().findDominantColors({
        data: data,
        numColors: numColors
      }, [data.buffer]);
    }
    if (result.fail) {
      throw new Error(result.fail);
    }
    return result.colors.map(color => new Color().copy(color));
  };
}, "static");
Class(function Ktx2Transcoder() {
  Inherit(this, Component);
  const _this = this;
  var _transcoderReady;
  var _basisAssets = ["~assets/js/lib/basis_transcoder.js", "~assets/js/lib/basis_transcoder.wasm"].map(Assets.getPath).map(Thread.absolutePath);
  async function initBasisTranscoder() {
    if (_transcoderReady) {
      await _transcoderReady;
    } else {
      _transcoderReady = Promise.create();
      let [js, wasmBinary] = await Promise.all(_basisAssets.map(async (path, i) => {
        let response = await fetch(path);
        if (i === 0) {
          return response.text();
        } else {
          return response.arrayBuffer();
        }
      }));
      let formats = function getSupportedFormats() {
        let supported = {
          astc: !!Renderer.extensions.astc,
          etc1: !!Renderer.extensions.etc1,
          etc2: !!Renderer.extensions.etc,
          dxt: !!Renderer.extensions.s3tc,
          bptc: !!Renderer.extensions.bptc,
          pvrtc: !!Renderer.extensions.pvrtc,
          uncompressed: true
        };
        if (Renderer.type === Renderer.WEBGL2) {
          supported.etc1 = false;
        }
        let formats = {};
        Object.keys(supported).filter(id => supported[id]).forEach(id => {
          let format = {
            id: id,
            needsPowerOfTwo: false
          };
          formats[id] = format;
          switch (id) {
            case "astc":
              format.gliFormat = [Renderer.extensions.astc.COMPRESSED_RGBA_ASTC_4x4_KHR, Renderer.extensions.astc.COMPRESSED_RGBA_ASTC_4x4_KHR];
              break;
            case "bptc":
              format.gliFormat = [Renderer.extensions.bptc.COMPRESSED_RGBA_BPTC_UNORM_EXT, Renderer.extensions.bptc.COMPRESSED_RGBA_BPTC_UNORM_EXT];
              break;
            case "dxt":
              format.gliFormat = [Renderer.extensions.s3tc.COMPRESSED_RGB_S3TC_DXT1_EXT, Renderer.extensions.s3tc.COMPRESSED_RGBA_S3TC_DXT5_EXT];
              break;
            case "etc2":
              format.gliFormat = [Renderer.extensions.etc.COMPRESSED_RGB8_ETC2, Renderer.extensions.etc.COMPRESSED_RGBA8_ETC2_EAC];
              break;
            case "etc1":
              format.gliFormat = [Renderer.extensions.etc.COMPRESSED_RGB_ETC1_WEBGL];
              break;
            case "pvrtc":
              format.gliFormat = [Renderer.extensions.pvrtc.COMPRESSED_RGB_PVRTC_4BPPV1_IMG, Renderer.extensions.pvrtc.COMPRESSED_RGBA_PVRTC_4BPPV1_IMG];
              format.needsPowerOfTwo = true;
              break;
            case "uncompressed":
              format.gliFormat = [Renderer.context.RGBA, Renderer.context.RGBA];
          }
        });
        return formats;
      }();
      let threads = Thread.shared(true).array;
      await Promise.all(threads.map(async thread => {
        thread.importCode(js);
        thread.loadFunction(initKtx2TranscoderThread);
        thread.loadFunction(function transcodeKtx2() {});
        await thread.initKtx2TranscoderThread({
          wasmBinary: wasmBinary,
          formats: formats
        });
      }));
      _transcoderReady.resolve();
      _this.flag("transcoderLoaded", true);
    }
  }
  function initKtx2TranscoderThread(error, id) {
    var _formats;
    async function transcodeKtx2({
      path: path,
      params: params
    }, id) {
      let ktx2File;
      try {
        let response = await fetch(path);
        if (response.status !== 200) {
          throw new Error(`Image not found :: ${path}`);
        }
        let arrayBuffer = await response.arrayBuffer();
        ktx2File = new BasisModule.KTX2File(new Uint8Array(arrayBuffer));
        if (!ktx2File.isValid()) {
          throw new Error("Invalid or unsupported .ktx2 file");
        }
        let ktxheader = ktx2File.getHeader();
        let basisFormat = ktx2File.isUASTC() ? "uastc" : "etc1s";
        let baseWidth = ktx2File.getWidth();
        let baseHeight = ktx2File.getHeight();
        let baseDepth = ktxheader.pixelDepth;
        let layers = ktx2File.getLayers() || 1;
        let levels = ktx2File.getLevels();
        let faceCount = ktx2File.getFaces();
        let hasAlpha = ktx2File.getHasAlpha();
        let premultiplyAlpha = !!(ktx2File.getDFDFlags() & 1);
        let {
          transcoderFormat: transcoderFormat,
          gliFormat: gliFormat,
          uncompressed: uncompressed
        } = function getTranscoderFormat(basisFormat, width, height, hasAlpha, params) {
          let format;
          format = params.uncompressed ? _formats.uncompressed : _formats[basisFormat].find(format => (!hasAlpha || !(format.transcoderFormat.length < 2)) && (!format.needsPowerOfTwo || !!Math.isPowerOf2(width, height)));
          let uncompressed = format.id === "uncompressed";
          if (uncompressed && !params.uncompressed) {
            console.warn("No suitable compressed texture format found. Decoding to RGBA32.");
          }
          let which = hasAlpha ? 1 : 0;
          return {
            transcoderFormat: format.transcoderFormat[which],
            gliFormat: format.gliFormat[which],
            uncompressed: uncompressed
          };
        }(basisFormat, baseWidth, baseHeight, hasAlpha, params);
        if (!baseWidth || !baseHeight || !levels) {
          throw new Error("Invalid texture");
        }
        if (layers > 1) {
          throw new Error("Array textures not implemented");
        }
        if (!ktx2File.startTranscoding()) {
          throw new Error("startTranscoding failed");
        }
        let buffers = [];
        let compressedData = [];
        let sizes = [];
        let cube = faceCount === 6;
        if (params.isTexture3D && ktxheader.vkFormat && baseDepth) {
          const channelCount = 4;
          let data = new Uint8Array(arrayBuffer.slice(baseWidth * baseHeight * baseDepth * ktxheader.typeSize * channelCount * -1));
          compressedData.push(data);
          buffers.push(data.buffer);
          sizes.push({
            baseWidth: baseWidth,
            baseHeight: baseHeight,
            baseDepth: baseDepth
          });
        } else {
          for (let level = 0; level < levels; level++) {
            let width;
            let height;
            let data;
            let faces = [];
            for (let faceIndex = 0; faceIndex < faceCount; ++faceIndex) {
              let levelInfo = ktx2File.getImageLevelInfo(level, 0, faceIndex);
              width = levelInfo.origWidth;
              height = levelInfo.origHeight;
              let data = new Uint8Array(ktx2File.getImageTranscodedSizeInBytes(level, 0, faceIndex, transcoderFormat));
              if (!ktx2File.transcodeImage(data, level, 0, faceIndex, transcoderFormat, 0, -1, -1)) {
                throw new Error("transcodeImage failed");
              }
              faces.push(data);
            }
            if (faces.length > 1) {
              let totalLength = 0;
              faces.forEach(face => {
                totalLength += face.byteLength;
              });
              data = new Uint8Array(totalLength);
              let offset = 0;
              faces.forEach(face => {
                data.set(face, offset);
                offset += face.byteLength;
              });
            } else {
              data = faces[0];
            }
            compressedData.push(data);
            buffers.push(data.buffer);
            sizes.push({
              width: width,
              height: height
            });
          }
        }
        resolve({
          path: path,
          gliFormat: gliFormat,
          compressedData: compressedData,
          sizes: sizes,
          width: baseWidth,
          height: baseHeight,
          depth: baseDepth,
          cube: cube,
          premultiplyAlpha: premultiplyAlpha,
          uncompressed: uncompressed
        }, id, buffers);
      } catch (error) {
        console.log(error.toString());
        resolve({
          fail: `${path} could not be decoded: ${error.message || error}`
        }, id);
      } finally {
        if (ktx2File) {
          ktx2File.close();
          ktx2File.delete();
        }
      }
    }
    var BasisModule = {
      wasmBinary: error.wasmBinary,
      onRuntimeInitialized: function () {
        BasisModule.initializeBasis();
        (function initFormats(formats) {
          Object.keys(formats).forEach(id => {
            let format = formats[id];
            switch (id) {
              case "astc":
                format.transcoderFormat = [BasisModule.transcoder_texture_format.cTFASTC_4x4_RGBA.value, BasisModule.transcoder_texture_format.cTFASTC_4x4_RGBA.value];
                break;
              case "bptc":
                format.transcoderFormat = [BasisModule.transcoder_texture_format.cTFBC7_RGBA.value, BasisModule.transcoder_texture_format.cTFBC7_RGBA.value];
                break;
              case "dxt":
                format.transcoderFormat = [BasisModule.transcoder_texture_format.cTFBC1_RGB.value, BasisModule.transcoder_texture_format.cTFBC3_RGBA.value];
                break;
              case "etc2":
                format.transcoderFormat = [BasisModule.transcoder_texture_format.cTFETC1_RGB.value, BasisModule.transcoder_texture_format.cTFETC2_RGBA.value];
                break;
              case "etc1":
                format.transcoderFormat = [BasisModule.transcoder_texture_format.cTFETC1_RGB.value];
                break;
              case "pvrtc":
                format.transcoderFormat = [BasisModule.transcoder_texture_format.cTFPVRTC1_4_RGB.value, BasisModule.transcoder_texture_format.cTFPVRTC1_4_RGBA.value];
                break;
              case "uncompressed":
                format.transcoderFormat = [BasisModule.transcoder_texture_format.cTFRGBA32.value, BasisModule.transcoder_texture_format.cTFRGBA32.value];
            }
          });
          _formats = {
            uastc: [formats.astc, formats.bptc, formats.etc2, formats.etc1, formats.dxt, formats.pvrtc, formats.uncompressed].filter(Boolean),
            etc1s: [formats.etc2, formats.etc1, formats.bptc, formats.dxt, formats.pvrtc, formats.uncompressed].filter(Boolean),
            uncompressed: formats.uncompressed
          };
        })(error.formats);
        self.transcodeKtx2 = transcodeKtx2;
        delete self.initKtx2TranscoderThread;
        resolve(id);
      }
    };
    BASIS(BasisModule);
  }
  _this.transcode = async function ({
    path: path,
    params: params
  }) {
    if (!_this.flag("transcoderLoaded")) {
      await initBasisTranscoder();
    }
    let result = await Thread.shared().transcodeKtx2({
      path: path,
      params: params
    });
    if (result.fail) {
      throw new Error(result.fail);
    }
    return result;
  };
}, "static");
Class(function BaseCamera(_input, _group) {
  Inherit(this, Object3D);
  const _this = this;
  var _debugCamera;
  var _type = "perspective";
  function resize() {
    if (_this.overrideResize) {
      if (typeof _this.overrideResize == "function") {
        _this.overrideResize();
      }
    } else {
      switch (_type) {
        case "perspective":
          _this.camera.aspect = Stage.width / Stage.height;
          _this.camera.updateProjectionMatrix();
          break;
        case "orthographic":
          if (_this.width || _this.height) {
            _this.camera.setViewport(_this.width, _this.height);
          } else {
            let m = 900 / Stage.height / 100;
            _this.camera.setViewport(Stage.width * m, Stage.height * m);
          }
      }
    }
  }
  this.camera = new PerspectiveCamera(30, Stage.width / Stage.height, 0.1, 1000);
  this.group.add(this.camera);
  this.playgroundLock = function (camera = Camera.instance()) {
    if (!Global.PLAYGROUND) {
      return;
    }
    if (Utils.getConstructorName(_this.parent).includes(Global.PLAYGROUND.split("/")[0]) && RenderManager.type == RenderManager.NORMAL) {
      camera.lock(_this.camera);
    }
  };
  this.lock = function (camera) {
    if (_type == "orthographic" && !camera.worldCamera.isOrthographicCamera) {
      return console.error("You can't lock an orthographic camera to the main camera. Use an FXScene .setCamera");
    }
    if (!camera) {
      let p = _this.parent;
      while (p) {
        if (p.useCamera && p.nuke) {
          return p.useCamera(_this);
        }
        p = p.parent;
      }
    }
    camera = camera || Camera.instance();
    if (RenderManager.type == RenderManager.NORMAL) {
      camera.lock(_this.camera);
    }
  };
  this.transition = function (time, ease, delay, camera = Camera.instance()) {
    if (typeof delay == "object") {
      camera = delay;
      delay = 0;
    }
    let p = Promise.create();
    camera.transition(_this.camera, time, ease, delay || 0);
    _this.delayedCall(_ => p.resolve(), time + (delay || 0));
    return p;
  };
  this.manualTransition = function (camera = Camera.instance()) {
    return camera.manualTransition(_this.camera);
  };
  this.setFOV = function (fov) {
    if (_type !== "orthographic" && fov != this.camera.fov) {
      this.camera.fov = fov;
      this.camera.updateProjectionMatrix();
    }
  };
  this.getFOV = function () {
    return this.camera.fov;
  };
  this.useOrthographic = function (width, height) {
    if (_type !== "orthographic") {
      if (!isNaN(width)) {
        this.width = width;
      }
      if (!isNaN(height)) {
        this.height = height;
      }
      if (this.camera) {
        this.group.remove(this.camera);
      }
      this.camera = new OrthographicCamera();
      this.group.add(this.camera);
      this.camera.position.z = 1;
      _type = "orthographic";
      resize();
    }
  };
  this.usePerspective = function () {
    if (_type !== "perspective") {
      if (this.camera) {
        this.group.remove(this.camera);
      }
      this.camera = new PerspectiveCamera();
      this.group.add(this.camera);
      _type = "perspective";
      resize();
    }
  };
  this.useCurve = function (curve) {
    _this.camera.curve = curve;
    return this;
  };
  _this.get("zoom", () => _this.camera.zoom);
  _this.set("zoom", zoom => {
    _this.camera.zoom = zoom;
    _this.camera.updateProjectionMatrix();
  });
  _this.get("near", () => _this.camera.near);
  _this.set("near", near => {
    _this.camera.near = near;
    _this.camera.updateProjectionMatrix();
  });
  _this.get("far", () => _this.camera.far);
  _this.set("far", far => {
    _this.camera.far = far;
    _this.camera.updateProjectionMatrix();
  });
  _this.setProjectionProperties = function ({
    fov: fov,
    near: near,
    far: far,
    zoom: zoom
  }) {
    let needsUpdate = false;
    if (_type !== "orthographic" && fov !== undefined && fov !== this.camera.fov) {
      this.camera.fov = fov;
      needsUpdate = true;
    }
    if (near !== undefined && near !== this.camera.near) {
      this.camera.near = near;
      needsUpdate = true;
    }
    if (far !== undefined && far !== this.camera.far) {
      this.camera.far = far;
      needsUpdate = true;
    }
    if (zoom !== undefined && zoom !== this.camera.zoom) {
      this.camera.zoom = zoom;
      needsUpdate = true;
    }
    if (needsUpdate) {
      _this.camera.updateProjectionMatrix();
    }
  };
  (function init() {
    _this.startRender(_ => {
      _this.group.updateMatrixWorld(true);
      if (_debugCamera && _debugCamera.visible) {
        Utils3D.decompose(_this.camera, _debugCamera);
        let viewportHeight;
        let active = AppState.get("playground_camera_active");
        viewportHeight = active.isOrthographicCamera ? (active.top - active.bottom) / active.zoom : Utils3D.getHeightFromCamera(active, _this.camera.position.distanceTo(active.position));
        _debugCamera.scale.setScalar(viewportHeight * 0.025 / 0.1);
      }
    });
    _this.onResize(resize);
    if (_input) {
      _this.prefix = _input.prefix;
      let cameraUIL = CameraUIL.add(_this, _group);
      cameraUIL.setLabel("Camera");
      _this.group._cameraUIL = cameraUIL;
    }
    if (Global.PLAYGROUND) {
      AppState.bind("playground_camera_active", active => {
        if (_this.group._parent) {
          if (active) {
            if (!_debugCamera) {
              (_debugCamera = new Mesh(new BoxGeometry(0.1, 0.1, 0.2), new Shader("DebugCamera", {
                uColor: {
                  value: new Color("#ffffff")
                },
                transparent: true,
                depthTest: false
              }))).renderOrder = 9999;
              _this.delayedCall(_ => _this.group._parent.add(_debugCamera), 50);
            }
            _debugCamera.visible = true;
          } else if (_debugCamera) {
            _debugCamera.visible = false;
          }
        }
      });
    }
  })();
});
Class(function Camera(_worldCamera) {
  Inherit(this, Component);
  const _this = this;
  var _debug;
  var _prevCamera;
  var _lockCamera;
  var _curve;
  var _manual;
  var _scheduleSlot;
  var _calc = new Vector3();
  var _target = new Group();
  var _anim = {
    weight: 0,
    weight2: 0
  };
  var _center = new Vector3();
  var _cameraTarget = new Group();
  var _cameraTarget2 = new Group();
  function loop() {
    if (!_scheduleSlot) {
      render();
    }
  }
  function render() {
    if (_debug) {
      _debug.visible = !_debug.position.equals(_center);
    }
    if (_manual) {
      _anim.weight2 = _manual.value;
    }
    _anim.weight += (_anim.weight2 - _anim.weight) * _this.lerp;
    if (_prevCamera) {
      _prevCamera.updateMatrixWorld();
      _lockCamera.updateMatrixWorld();
      if (_curve) {
        _curve.lerpPos ||= new Vector3().copy(_prevCamera.getWorldPosition());
        _curve.lerpOffset ||= new Vector3().copy(_curve.getPointAt(1)).multiplyScalar(-2).add(_lockCamera.getWorldPosition());
        let pos = _calc.copy(_curve.getPointAt(_anim.weight)).add(_curve.lerpOffset).add(_lockCamera.getWorldPosition());
        _curve.lerpPos.lerp(pos, _curve.lerp || 1, false);
        _target.position.copy(_curve.lerpPos);
        if (_anim.weight >= 1) {
          _curve = _curve.lerpPos = _curve.lerpOffset = null;
          if (_this.onCurveComplete) {
            _this.onCurveComplete();
          }
        }
      } else {
        _target.position.copy(_prevCamera.getWorldPosition()).lerp(_lockCamera.getWorldPosition(), _anim.weight, false);
      }
      _target.quaternion.copy(_prevCamera.getWorldQuaternion()).slerp(_lockCamera.getWorldQuaternion(), _anim.weight, false);
      let needsUpdate = false;
      let zoom = Math.mix(_prevCamera.zoom, _lockCamera.zoom, _anim.weight);
      if (_worldCamera.zoom !== zoom) {
        _worldCamera.zoom = zoom;
        needsUpdate = true;
      }
      let fov = !_worldCamera.isOrthographicCamera && Math.mix(_prevCamera.fov, _lockCamera.fov, _anim.weight);
      if (fov && _worldCamera.fov !== fov) {
        _worldCamera.fov = fov;
        needsUpdate = true;
      }
      let near = Math.mix(_prevCamera.near, _lockCamera.near, _anim.weight);
      if (_worldCamera.near !== near) {
        _worldCamera.near = near;
        needsUpdate = true;
      }
      let far = Math.mix(_prevCamera.far, _lockCamera.far, _anim.weight);
      if (_worldCamera.far !== far) {
        _worldCamera.far = far;
        needsUpdate = true;
      }
      if (needsUpdate) {
        _worldCamera.updateProjectionMatrix();
      }
      _cameraTarget.position.lerp(_target.position, _this.lerp2, false);
      _cameraTarget.quaternion.slerp(_target.quaternion, _this.lerp2, false);
    } else if (_lockCamera) {
      _lockCamera.updateMatrixWorld();
      Utils3D.decompose(_lockCamera, _cameraTarget);
      let needsUpdate = false;
      if (_lockCamera.zoom && _worldCamera.zoom != _lockCamera.zoom) {
        _worldCamera.zoom = _lockCamera.zoom;
        needsUpdate = true;
      }
      if (!_worldCamera.isOrthographicCamera && _worldCamera.fov != _lockCamera.fov) {
        _worldCamera.fov = _lockCamera.fov;
        needsUpdate = true;
      }
      if (_worldCamera.near !== _lockCamera.near) {
        _worldCamera.near = _lockCamera.near;
        needsUpdate = true;
      }
      if (_worldCamera.far !== _lockCamera.far) {
        _worldCamera.far = _lockCamera.far;
        needsUpdate = true;
      }
      if (needsUpdate) {
        _worldCamera.updateProjectionMatrix();
      }
    }
    if (_prevCamera || _lockCamera) {
      _cameraTarget2.position.lerp(_cameraTarget.position, _this.finalLerp, false);
      _cameraTarget2.quaternion.slerp(_cameraTarget.quaternion, _this.finalLerp, false);
      _worldCamera.position.lerp(_cameraTarget2.position, _this.finalLerp, false);
      _worldCamera.quaternion.slerp(_cameraTarget2.quaternion, _this.finalLerp, false);
    }
    _worldCamera.updateMatrixWorld();
    if (_debug) {
      _debug.position.copy(_worldCamera.position);
      _debug.quaternion.copy(_worldCamera.quaternion);
    }
    RenderManager.fire(_this);
  }
  this.lerp = 1;
  this.lerp2 = 1;
  this.worldCamera = _worldCamera;
  this.finalLerp = 1;
  this.multiTween = true;
  (function () {
    if (RenderManager.type != RenderManager.NORMAL) {
      _worldCamera = undefined;
      _this.worldCamera = _worldCamera;
      return;
    }
    _worldCamera.controllingCamera = _this;
    _this.startRender(loop, RenderManager.AFTER_LOOPS);
  })();
  this.lock = function (camera, scheduleSlot) {
    if (camera instanceof Camera) {
      scheduleSlot = camera;
      camera = camera.worldCamera;
    } else if (camera.controllingCamera) {
      scheduleSlot = camera.controllingCamera;
    }
    _lockCamera = camera;
    _prevCamera = null;
    if (_worldCamera) {
      if (_scheduleSlot) {
        _this.stopRender(render, _scheduleSlot);
      }
      if (_scheduleSlot = scheduleSlot) {
        _this.startRender(render, _scheduleSlot);
      }
      if (_lockCamera.zoom) {
        _worldCamera.zoom = _lockCamera.zoom;
      }
      if (!_worldCamera.isOrthographicCamera) {
        _worldCamera.fov = _lockCamera.fov;
      }
      _worldCamera.updateProjectionMatrix();
      render();
    }
  };
  this.transition = function (camera, duration = 1000, ease = "easeInOutCubic", scheduleSlotOrDelay) {
    let delay;
    let scheduleSlot;
    if (typeof scheduleSlotOrDelay == "number") {
      delay = scheduleSlotOrDelay;
    } else if (scheduleSlotOrDelay) {
      scheduleSlot = scheduleSlotOrDelay;
    }
    if (camera instanceof Camera) {
      scheduleSlot = camera;
      camera = camera.worldCamera;
    } else if (camera.controllingCamera) {
      scheduleSlot = camera.controllingCamera;
    }
    _curve &&= _curve.lerpPos = _curve.lerpOffset = null;
    if (camera.curve) {
      (_curve = camera.curve).lerpPos = camera.lerpPos;
    }
    if (_prevCamera === camera) {
      duration *= Math.smoothStep(0.5, 1, _anim.weight) * 0.5 + 0.5;
      _anim.weight = 1 - _anim.weight;
    } else {
      _anim.weight = 0;
    }
    _manual = undefined;
    if (scheduleSlot && _worldCamera) {
      if (_scheduleSlot) {
        _this.stopRender(render, _scheduleSlot);
      }
      _scheduleSlot = scheduleSlot;
      _this.startRender(render, _scheduleSlot);
    }
    _anim.weight2 = _anim.weight;
    _prevCamera = _lockCamera;
    _lockCamera = camera;
    return tween(_anim, {
      weight2: 1
    }, duration, ease, delay);
  };
  this.manualTransition = function (camera) {
    this.transition(camera).stop();
    return _manual = {
      value: 0
    };
  };
  this.setPrevCamera = function (camera) {
    _prevCamera = camera.camera || camera;
  };
  this.get("worldCamera", _ => _worldCamera);
  this.get("lockCamera", _ => _lockCamera);
  this.set("debugScale", s => {
    if (_debug) {
      _debug.scale.setScalar(s);
    }
  });
  this.createLocal = function (camera) {
    if (!camera) {
      camera = World.CAMERA.clone();
      _this.onResize(_ => {
        camera.aspect = Stage.width / Stage.height;
        camera.updateProjectionMatrix();
      });
    }
    return new Camera(camera.camera || camera);
  };
}, "singleton");
Class(function GazeCamera(_input, _group) {
  Inherit(this, BaseCamera);
  const _this = this;
  var _strength = {
    v: 1
  };
  var _cacheObj = {};
  var _move = new Vector3();
  var _position = new Vector3();
  var _wobble = new Vector3();
  var _rotation = 0;
  var _wobbleAngle = Math.radians(Math.rand(0, 360));
  var _innerGroup = new Group();
  var _viewportFocusOffset = new Vector3();
  var _hasViewportFocusOffset = false;
  var _manualRender = false;
  var _quaternion = new Quaternion();
  var _useCustomMove = false;
  var _prevMoveX = 0;
  const V3_ZERO = new Vector3(0);
  function loop() {
    if (_hasViewportFocusOffset) {
      _this.camera.position.sub(_viewportFocusOffset);
    }
    let moveX = 0;
    let moveY = 0;
    if (_useCustomMove) {
      moveX = Math.clamp(_this.customMove.x, -1, 1);
      moveY = Math.clamp(_this.customMove.y, -1, 1);
    } else if (_this.useAccelerometer && Mobile.Accelerometer && Mobile.Accelerometer.connected) {
      moveX = Math.range(Mobile.Accelerometer.x, -2, 2, -1, 1, true);
      moveY = 0;
    } else {
      moveX = Math.range(Mouse.x, 0, Stage.width, -1, 1, true);
      moveY = Math.range(Mouse.y, 0, Stage.height, -1, 1, true);
    }
    _move.x = _this.position.x + moveX * _strength.v * _this.moveXY.x * _this.strength;
    _move.y = _this.position.y + moveY * _strength.v * _this.moveXY.y * _this.strength;
    let deltaX = moveX - _prevMoveX;
    _prevMoveX = moveX;
    let rotateStrength = Math.range(Math.abs(deltaX) / Stage.width, 0, 0.02, 0, 1, true);
    _rotation = Math.lerp(Math.radians(_this.deltaRotate) * rotateStrength * Math.sign(deltaX), _rotation, _this.deltaLerp * 0.02 * _strength.v);
    _innerGroup.rotation.z = Math.lerp(_rotation, _innerGroup.rotation.z, _this.deltaLerp * 0.07);
    _move.z = _this.position.z;
    _position.lerp(_move, _this.lerpSpeed2);
    _position.z += _this.zoomOffset;
    _this.camera.position.lerp(_position, _this.lerpSpeed);
    _this.camera.lookAt(_this.lookAt);
    if (Math.abs(_this.cameraRotation.x) > Base3D.DIRTY_EPSILON || Math.abs(_this.cameraRotation.y) > Base3D.DIRTY_EPSILON || Math.abs(_this.cameraRotation.z) > Base3D.DIRTY_EPSILON) {
      _quaternion.setFromEuler(_this.cameraRotation);
      _this.camera.quaternion.multiply(_quaternion);
    }
    (function focusViewport() {
      let nextHasViewportFocusOffset = Math.abs(_this.viewportFocus.x) > 0.0001 || Math.abs(_this.viewportFocus.y) > 0.0001;
      if (nextHasViewportFocusOffset !== _hasViewportFocusOffset) {
        if (!nextHasViewportFocusOffset) {
          _viewportFocusOffset.setScalar(0);
        }
        _hasViewportFocusOffset = nextHasViewportFocusOffset;
      }
      if (!_hasViewportFocusOffset) {
        return;
      }
      let localCamera = _cacheObj;
      let camera = _this.camera;
      if (camera.matrixDirty) {
        camera.updateMatrix();
      }
      localCamera.matrixWorld = camera.matrix;
      localCamera.projectionMatrix = camera.projectionMatrix;
      _viewportFocusOffset.copy(_this.lookAt).project(localCamera);
      if (!isFinite(_viewportFocusOffset.x)) {
        _viewportFocusOffset.set(0, 0, 0);
      }
      _viewportFocusOffset.x -= _this.viewportFocus.x;
      _viewportFocusOffset.y -= _this.viewportFocus.y;
      _viewportFocusOffset.unproject(localCamera);
      _viewportFocusOffset.sub(_this.lookAt);
      _this.camera.position.add(_viewportFocusOffset);
    })();
    if (_this.wobbleStrength > 0) {
      let t = Render.TIME;
      _wobble.x = Math.cos(_wobbleAngle + t * (_this.wobbleSpeed * 0.00075)) * (_wobbleAngle + Math.sin(t * (_this.wobbleSpeed * 0.00095)) * 200);
      _wobble.y = Math.sin(Math.asin(Math.cos(_wobbleAngle + t * (_this.wobbleSpeed * 0.00085)))) * (Math.sin(_wobbleAngle + t * (_this.wobbleSpeed * 0.00075)) * 150);
      _wobble.x *= Math.sin(_wobbleAngle + t * (_this.wobbleSpeed * 0.00075)) * 2;
      _wobble.y *= Math.cos(_wobbleAngle + t * (_this.wobbleSpeed * 0.00065)) * 1.75;
      _wobble.x *= Math.cos(_wobbleAngle + t * (_this.wobbleSpeed * 0.00075)) * 1.1;
      _wobble.y *= Math.sin(_wobbleAngle + t * (_this.wobbleSpeed * 0.00025)) * 1.15;
      _wobble.z = Math.sin(_wobbleAngle + _wobble.x * 0.0025) * (_this.wobbleZ * 100);
      _wobble.multiplyScalar(_this.wobbleStrength * 0.001 * _strength.v);
      _innerGroup.position.lerp(_wobble, 0.07);
      _this.flag("hasWobble", true);
    } else if (_this.flag("hasWobble")) {
      _innerGroup.position.lerp(V3_ZERO, 0.07);
      if (_innerGroup.position.length() < 0.001) {
        _innerGroup.position.set(0, 0, 0);
        _this.flag("hasWobble", false);
      }
    }
  }
  this.strength = 1;
  this.moveXY = new Vector2(4, 4);
  this.position = new function Position() {
    Inherit(this, Component);
    var _x = 0;
    var _y = 0;
    var _z = 0;
    this.get("x", _ => _x);
    this.get("y", _ => _y);
    this.get("z", _ => _z);
    this.set("x", x => {
      _x = x;
    });
    this.set("y", y => {
      _y = y;
    });
    this.set("z", z => {
      _z = z;
      _move.z = _z;
      _this.camera.position.copy(_move);
      _position.copy(_move);
    });
    this.set = function (x, y, z, noCopy) {
      _x = x;
      _y = y;
      _z = z;
      _move.z = z;
      if (!noCopy) {
        _this.camera.position.copy(_move);
      }
      _position.copy(_move);
    };
    this.toArray = function () {
      return [_x, _y, _z];
    };
    this.fromArray = function (array) {
      _x = array[0];
      _y = array[1];
      _z = array[2];
      _move.set(_x, _y, _z);
      _this.camera.position.copy(_move);
      _position.copy(_move);
    };
    this.copy = function (vec) {
      _x = vec.x;
      _y = vec.y;
      _z = vec.z;
      _move.set(_x, _y, _z);
      _this.camera.position.copy(_move);
      _position.copy(_move);
    };
  }();
  this.lerpSpeed = 0.05;
  this.lerpSpeed2 = 1;
  this.lookAt = new Vector3(0, 0, 0);
  this.cameraRotation = new Euler();
  this.viewportFocus = new Vector2(0, 0);
  this.deltaRotate = 0;
  this.deltaLerp = 1;
  this.wobbleSpeed = 1;
  this.wobbleStrength = 0;
  this.wobbleZ = 1;
  this.zoomOffset = 0;
  (function () {
    if (_input) {
      _this.prefix = _input.prefix;
      let cameraUIL = CameraUIL.add(_this, _group);
      cameraUIL.setLabel("Camera");
      _this.group._cameraUIL = cameraUIL;
    }
    _this.startRender(loop);
    _innerGroup.add(_this.camera);
    _this.group.add(_innerGroup);
  })();
  this.orbit = function (time = 1000, ease = "easeInOutSine") {
    return tween(_strength, {
      v: 1
    }, time, ease);
  };
  this.still = function (time = 300, ease = "easeInOutSine") {
    return tween(_strength, {
      v: 0
    }, time, ease);
  };
  var _v1 = new Vector3();
  var _v2 = new Vector3();
  var _v3 = new Vector3();
  this.move = function (vec) {
    let moveDiff = _v1.subVectors(_move, _this.position);
    let positionDiff = _v2.subVectors(_move, _position);
    let cameraPosDiff = _v3.subVectors(_this.camera.position, _position);
    _this.position.set(vec.x, vec.y, vec.z, true);
    _move.copy(vec).add(moveDiff);
    _position.copy(_move).add(positionDiff);
    _this.camera.position.copy(_position).add(cameraPosDiff);
  };
  this.get("manualRender", () => _manualRender);
  this.set("manualRender", value => {
    if ((value = !!value) !== _manualRender) {
      if (_manualRender = value) {
        _this.stopRender(loop);
      } else {
        _this.startRender(loop);
      }
    }
  });
  this.get("useCustomMove", () => _useCustomMove);
  this.set("useCustomMove", value => {
    if (value) {
      _useCustomMove = true;
      _this.customMove ||= new Vector2();
    } else {
      _useCustomMove = false;
    }
  });
  this.update = function () {
    if (!_manualRender && !!Hydra.LOCAL && !_this.flag("manualRenderWarned")) {
      console.warn("Set manualRender to true if using GazeCamera.update()");
      _this.flag("manualRenderWarned", true);
    }
    loop();
  };
});


export default {};
