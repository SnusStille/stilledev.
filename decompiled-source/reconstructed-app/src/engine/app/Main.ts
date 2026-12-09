// @ts-nocheck
/**
 * ActiveTheory Engine Entrypoint & Hardware Profiler
 * WorkUI, decisionTree GPU tier detection, and Container instantiation
 */

import './Container';

Class(function WorkUI(_params, ...restArgs) {
  const _this = this;
  Inherit(_this, GLUIElement);
  Inherit(_this, FXScrollUI);
  Inherit(_this, XComponent);
  _this.fragName = "WorkUI";
  _this.contexts = "GLUIElement,FXScrollUI";
  _this.params = _params;
  _this.args = arguments;
  this.isFragment = true;
  var _promises = [];
  (async function () {
    if (_this.element) {
      _this.element.onMountedHook = _ => _this.onMounted?.();
    }
    _this.initClass(FragUIHelper, {
      addTo: "GLUI.Stage",
      stickyY: 0,
      releaseY: 11.6,
      _type: "UI",
      refName: "ui",
      children: [{
        _type: "ChatUI",
        refName: "unnamed",
        children: []
      }]
    });
    _this.params = _params;
    _this.args = arguments;
    if (_this.parent?.layers) {
      _this.layers = _this.parent.layers;
    }
    if (_this.layout?.getAllLayers) {
      _this.layers = await _this.layout.getAllLayers();
    }
    _this.ui.alpha = 0;
    Scroll.createUnlimited();
    _this.startRender(_ => {
      let scrollProgress = _this.get("Work/scrollProgress");
      if ((scrollProgress > 0.05 && scrollProgress < 0.92 ? 1 : 0) == 0) {
        if (_this.ui.showing) {
          _this.ui.showing = false;
          _this.ui.tween({
            alpha: 0
          }, 500, "easeOutSine");
        }
      } else if (!_this.ui.showing) {
        _this.ui.showing = true;
        _this.ui.tween({
          alpha: 1
        }, 500, "easeOutSine");
      }
    });
    _this.onHover = event => console.log(event.action);
    _this.onClick = _ => console.log("click");
    _this.onResize(function updateLayout() {});
    for (let key in _this) {
      if (_this[key]?.then) {
        let store = _this[key];
        store.then(val => _this[key] = val);
        _promises.push(store);
      }
    }
    if (_promises.length) {
      await Promise.all(_promises);
    }
    _promises = null;
    _this.flag?.("__ready", true);
    _this.onInit?.();
  })();
});
Class(function Main() {
  (async function () {
    await Device.system.detectXR();
    if (Utils.query("performance")) {
      return Performance.displayResults();
    }
    (function init() {
      if (window._PROJECT_NAME_) {
        Dev.pathName = `/${window._PROJECT_NAME_}/HTML/`;
        Dev.filesPath = Dev.pathName;
      }
      UnsupportedRedirect.requiresWebGL = true;
      if (UnsupportedRedirect.unsupported()) {
        window.location.replace(window._UNSUPPORTED_PAGE_);
        return;
      }
      GLUI.init();
      if (window.location.search.includes("p=")) {
        return AssetLoader.loadAssets(Assets.list().filter(["uil", "shaders"])).then(Playground.instance);
      }
      Container.instance();
    })();
  })();
});
window._MINIFIED_ = true;
window._BUILT_ = true;

export default window.Main;
