// @ts-nocheck
/**
 * ActiveTheory Application Container & 3D Stage Orchestrator
 * Manages active scenes, RAF render loop, input dispatch, and canvas resize
 */

import '../webgl/Skinning';

Class(function Container() {
  Inherit(this, Element);
  const _this = this;
  const $this = this.element;
  const USING_XR = false;
  var _app = _this.initClass(App);
  (async function () {
    AppState.set("Global/playground", false);
    (function initHTML() {
      Stage.add($this);
      $this.css({
        position: "static"
      });
    })();
    (async function loadView() {
      let loader = _this.initClass(AssetLoader, Assets.list().filter(_app.loaderData.assets.split(",").map(f => f.trim())));
      _this.initClass(window[_app.loaderData.fragment], {
        loader: loader
      });
      loader.loadModules();
      await Initializer3D.createWorld();
      await CMSData.ready();
      AppState.set("Global/loadComplete", true);
      (async function loadComplete() {
        if (USING_XR) {
          if (_app.xrLandingData) {
            Stage.add(_this.initClass(window[_app.xrLandingData]));
          }
          (async function waitForInteraction() {
            await World.instance().initXR(RenderManager.WEBVR);
            let ref = _this.initClass(window[_app.entryPointData]);
            if (ref.group) {
              World.SCENE.add(ref.group);
            }
            let click = async event => {
              if (!event || !event.isLeaveEvent) {
                await XRDeviceManager.startSession();
                Stage.unbind("touchend", click);
              }
            };
            if (window.AURA) {
              click();
            } else {
              Stage.bind("touchend", click);
            }
          })();
        } else {
          await World.instance().init();
          _this.initClass(window[_app.entryPointData]);
          $this.add(World.ELEMENT);
        }
      })();
    })();
  })();
}, "singleton");
Class(function Playground() {
  Inherit(this, Component);
  const _this = this;
  let _view;
  let _isRT;
  const USING_XR = Device.system.xr.vr;
  async function initXR() {
    let app = App.toString();
    if (app.includes("_this.initClass(XRConfig")) {
      app = app.split("_this.initClass(XRConfig,")[1].split(");")[0];
      _this.initClass(XRConfig, eval(app));
    }
    if (USING_XR) {
      waitForInteraction();
    } else {
      await World.instance().init();
      initView();
      Stage.add(World.ELEMENT);
      initDoubleClick();
    }
  }
  async function waitForInteraction() {
    World.instance().initXR(RenderManager.WEBVR).then(initView);
    let click = async event => {
      if (!event || !event.isLeaveEvent) {
        _this.events.unsub(Mouse.input, Interaction.END, click);
        await XRDeviceManager.startSession();
      }
    };
    if (window.AURA) {
      click();
    } else {
      _this.events.sub(Mouse.input, Interaction.END, click);
    }
  }
  function initDoubleClick() {
    _this.lastClick = performance.now();
    Stage.bind("click", function () {
      if (performance.now() - _this.lastClick < 180) {
        onDoubleClick();
      }
      _this.lastClick = performance.now();
    });
  }
  function onDoubleClick() {
    let camera = _isRT ? _view.nuke.camera : World.NUKE.camera;
    let scene = _isRT ? _view.scene : World.SCENE;
    let raycaster = Raycaster.find(camera);
    let objs = [];
    scene.traverse(obj => {
      objs.push(obj);
    });
    let intersects = raycaster.checkHit(objs, Mouse);
    let found = false;
    intersects.forEach(element => {
      if (found) {
        return;
      }
      const uilGraph = element?.object?.uilGraph;
      if (uilGraph) {
        found = true;
        uilGraph?.find?.(element?.object?.uilName)?.focus?.();
      }
    });
  }
  async function addUIToWorldScene(uiGroup) {
    if (USING_XR) {
      await RenderManager.scheduleOne(RenderManager.EYE_RENDER);
    } else {
      await defer();
    }
    let group = new Group();
    let v3 = new Vector3();
    let distance = USING_XR ? 1.5 : 2;
    v3.set(0, 0, -distance).applyQuaternion(World.CAMERA.quaternion);
    group.position.copy(World.CAMERA.position).add(v3);
    group.lookAt(World.CAMERA.position);
    group.add(uiGroup);
    World.SCENE.add(group);
    return group;
  }
  async function initGLUIView(element) {
    if (USING_XR) {
      (await addUIToWorldScene(element.group)).scale.setScalar(1 / 1024);
    } else {
      GLUI.Stage.add(element);
    }
  }
  async function initUI3DView(ui3d) {
    if (USING_XR) {
      await addUIToWorldScene(ui3d.$gluiObject.group);
      ui3d.$gluiObject.depthTest = false;
    } else if (Device.mobile) {
      initGLUIView(ui3d.root);
    } else {
      GLUI.Scene.add(ui3d.$gluiObject);
      await addUIToWorldScene(ui3d.$gluiObject.anchor);
    }
  }
  async function initView() {
    let request = Global.PLAYGROUND.split("/")[0];
    let view = window["Playground" + request] || window[request] || null;
    if (!view) {
      throw `No Playground class ${request} found.`;
    }
    _view = view.instance ? view.instance() : _this.initClass(view);
    if (_view.element) {
      if (_view.element.mesh) {
        await initGLUIView(_view.element);
      } else {
        Stage.add(_view.element);
      }
    } else if (_view.root && _view.$gluiObject) {
      await initUI3DView(_view);
    }
    if (_view.rt && _view.scene && _view.nuke && !_view.isVrWorldMode && !_view.isVrSceneMode) {
      if (request.includes("Figma")) {
        let dimensions = _view.dimensions;
        let $obj = $gl(dimensions[0], dimensions[1], _view.rt.texture);
        $obj.x = 40;
        $obj.y = 40;
        if (Utils.query("orientation") === "portrait") {
          $obj.scale = 0.5;
          $obj.y = -300;
        }
        GLUI.Stage.add($obj);
      } else {
        let shader = _this.initClass(Shader, "ScreenQuad", {
          tMap: {
            value: _view
          }
        });
        let mesh = new Mesh(World.QUAD, shader);
        mesh.frustumCulled = false;
        World.SCENE.add(mesh);
        _isRT = true;
      }
    } else {
      World.SCENE.add(_view.group || _view.mesh || _view.object3D || new Group());
    }
    initCameraHelper(_view.nuke || World.NUKE);
    Dev.expose("view", _view);
  }
  function initCameraHelper(nuke) {
    let orbitCamera = new PerspectiveCamera(30, Stage.width / Stage.height, 0.1, 1000);
    orbitCamera.position.z = 6;
    let lastCamera;
    let timer0;
    let timer1;
    let timer2;
    let wasdCamera = orbitCamera.clone();
    _this.onResize(_ => {
      orbitCamera.aspect = wasdCamera.aspect = Stage.width / Stage.height;
      orbitCamera.updateProjectionMatrix();
      wasdCamera.updateProjectionMatrix();
    });
    let orbit = new DebugControls(orbitCamera, World.ELEMENT.div);
    let wasd = new WASDControls(wasdCamera, World.ELEMENT.div);
    orbit.enabled = false;
    wasd.enabled = false;
    _this.startRender(_ => {
      orbit.update();
      wasd.update();
    });
    _this.orbitControls = orbit;
    _this.wasdControls = wasd;
    const clearTimers = _ => {
      clearTimeout(timer0);
      clearTimeout(timer1);
      clearTimeout(timer2);
    };
    const goToOrbit = _ => {
      orbit.enabled = true;
      wasd.enabled = false;
      if (nuke.camera != wasdCamera && nuke.camera != orbitCamera) {
        lastCamera = nuke.camera;
      }
      nuke.camera = orbitCamera;
      AppState.set("playground_camera_active", nuke.camera);
      _this.activeControls = orbit;
      clearTimers();
    };
    if (Utils.query("orbit")) {
      goToOrbit();
      timer0 = _this.delayedCall(goToOrbit, 500);
      timer1 = _this.delayedCall(goToOrbit, 1000);
      timer2 = _this.delayedCall(goToOrbit, 3000);
    }
    _this.events.sub(Keyboard.DOWN, _ => {
      if (!document.activeElement.tagName.toLowerCase().includes(["textarea", "input"])) {
        if (Keyboard.pressing.includes("!")) {
          orbit.enabled = false;
          wasd.enabled = false;
          if (lastCamera) {
            nuke.camera = lastCamera;
          }
          AppState.set("playground_camera_active", false);
          clearTimers();
        }
        if (Keyboard.pressing.includes("@")) {
          goToOrbit();
        }
        if (Keyboard.pressing.includes("#")) {
          wasd.enabled = true;
          orbit.enabled = false;
          if (nuke.camera != wasdCamera && nuke.camera != orbitCamera) {
            lastCamera = nuke.camera;
          }
          nuke.camera = wasdCamera;
          AppState.set("playground_camera_active", nuke.camera);
          _this.activeControls = wasd;
          clearTimers();
        }
      }
    });
  }
  (async function () {
    await UILStorage.ready();
    Global.PLAYGROUND = Utils.query("p");
    AppState.set("Global/playground", Global.PLAYGROUND);
    initXR();
  })();
}, "singleton");
Class(function World() {
  Inherit(this, Component);
  const _this = this;
  var _renderer;
  var _scene;
  var _camera;
  var _nuke;
  var _controls;
  World.DPR = Tests.getDPR();
  var _type = RenderManager.NORMAL;
  async function init() {
    if (!World.PLANE) {
      await async function initWorld() {
        World.PLANE = new PlaneGeometry(1, 1);
        World.PLANEHI = new PlaneGeometry(1, 1, 100, 50);
        World.QUAD = Utils3D.getQuad();
        World.BOX = new BoxGeometry(1, 1, 1);
        World.BOXHI = new BoxGeometry(1, 1, 1, 10, 10, 10);
        World.SPHERE = new SphereGeometry(1, 16, 16);
        World.TUBE = new CylinderGeometry(0.1, 0.1, 20, 10, 100);
        let options = {
          powerPreference: "high-performance"
        };
        if (Tests.enableWorldNukeMSAA()) {
          options.samplesAmount = Tests.msaaSamples() || undefined;
          options.multisample = !!options.samplesAmount;
        }
        RenderManager.initialize(_type, options);
        _renderer = RenderManager.gl;
        _scene = RenderManager.scene;
        _camera = RenderManager.camera.worldCamera;
        _nuke = RenderManager.nuke;
        _renderer.shadows = false;
        Nuke.recyclePingPong = true;
        if (Tests.renderFXAA()) {
          _nuke.add(new FXAA());
        }
        World.SCENE = _scene;
        World.RENDERER = _renderer;
        World.ELEMENT = $(_renderer.domElement);
        World.CAMERA = _camera;
        World.NUKE = _nuke;
      }();
      if (_renderer) {
        if (RenderManager.type == RenderManager.NORMAL) {
          Camera.instance(_camera);
          Render.capFPS = Tests.capFPS();
        }
        (function initControls() {
          if (!window.DebugControls) {
            return;
          }
          const renderTypeNormal = RenderManager.type === RenderManager.NORMAL;
          if (!Utils.query("orbit")) {
            let camera = new BaseCamera();
            camera.group.position.set(0, 0, 6);
            camera.lock();
            return;
          }
          const Controls = Utils.query("wasd") ? WASDControls : DebugControls;
          _controls = new Controls(_camera, World.ELEMENT.div);
          if (renderTypeNormal) {
            _controls.target = new Vector3(0, 0, 0);
          } else {
            _controls.enabled = false;
          }
          World.CONTROLS = _controls;
          World.CAMERA.position.z = 6;
        })();
        (function addHandlers() {
          _this.events.sub(Events.RESIZE, resize);
        })();
        if (!Utils.query("uilOnly")) {
          Render.onDrawFrame(loop);
        }
      }
    }
  }
  function resize() {
    _renderer.setSize(Stage.width, Stage.height);
    _camera.aspect = Stage.width / Stage.height;
    _camera.updateProjectionMatrix();
  }
  function loop(target, delta) {
    if (_controls && _controls.enabled) {
      _controls.update();
    }
    RenderManager.render();
  }
  this.initXR = async function (type, startImmersive = true) {
    _type = type;
    await init();
  };
  this.init = function () {
    return init();
  };
  this.ready = function () {
    return _this.wait(_ => !!World.NUKE);
  };
}, function () {
  var _instance;
  World.instance = function () {
    _instance ||= new World();
    return _instance;
  };
});
Class(function About(_params, ...restArgs) {
  const _this = this;
  Inherit(_this, FragFXScene, "About");
  Inherit(_this, XComponent);
  _this.fragName = "About";
  _this.contexts = "FragFXScene, \"About\"";
  _this.params = _params;
  _this.args = arguments;
  this.isFragment = true;
  var _promises = [];
  (async function () {
    if (_this.element) {
      _this.element.onMountedHook = _ => _this.onMounted?.();
    }
    _this._initFXScene(World.NUKE, null, {
      format: undefined,
      type: undefined,
      minFilter: undefined,
      magFilter: undefined,
      multiRenderTarget: undefined,
      mipmaps: undefined,
      screenQuad: undefined,
      vrMode: undefined,
      multisample: undefined,
      samplesAmount: undefined
    });
    _this.refractionLayer = _this.initClass(FXLayer, AppState.createLocal({
      name: "Refraction"
    }, true));
    if (_this.refractionLayer.isFragment) {
      _promises.push(_this.wait(_this.refractionLayer, "__ready"));
    }
    _this.refraction = _this.initClass(SnapshotFrame, AppState.createLocal({
      texture: _this.refractionLayer
    }, true));
    if (_this.refraction.isFragment) {
      _promises.push(_this.wait(_this.refraction, "__ready"));
    }
    (_this.nuke || World.NUKE).paused = true;
    _this.ref_NukePass51 = _this.initClass(NukePass, AppState.createLocal({
      shader: "AboutComposite"
    }, true));
    if (_this.ref_NukePass51.isFragment) {
      _promises.push(_this.wait(_this.ref_NukePass51, "__ready"));
    }
    _this.params = _params;
    _this.args = arguments;
    if (_this.parent?.layers) {
      _this.layers = _this.parent.layers;
    }
    if (_this.layout?.getAllLayers) {
      _this.layers = await _this.layout.getAllLayers();
    }
    scrollDelta = 0;
    _this.layers.logo.shader.addUniforms({
      uScrollDelta: {
        value: 0
      }
    });
    let rotation = 0;
    let delta = new Vector2();
    let zero = new Vector2();
    _this.startRender(_ => {
      if (_this.scrollProgress == null) {
        return;
      }
      delta.lerp(Mouse.down ? Mouse.delta : zero, 0.07);
      rotation += delta.x * (Device.mobile ? 0.0075 : 0.0025) * 0.5;
      _this.layers.logo.position.y = Math.range(_this.scrollProgress, -1, 1, 6, -2);
      _this.layers.logo.rotation.y = -Math.radians(200) * (-0.5 + _this.scrollProgress) + Math.radians(60) + rotation * 2;
      let dif = scrollDelta - _this.scrollProgress;
      scrollDelta = _this.scrollProgress;
      _this.layers.logo.shader.uniforms.uScrollDelta.value = Math.lerp(dif * 100, _this.layers.logo.shader.uniforms.uScrollDelta.value, 0.1);
    });
    const getText = text3d => text3d.text.text.string;
    GLA11y.registerPage(_this.scene, "AboutPage");
    GLA11y.textNode(_this.layers.text.group, getText(_this.layers.text));
    GLA11y.textNode(_this.layers.copy.group, getText(_this.layers.copy));
    getText(_this.layers.copy);
    _this.layers.camera.lock();
    _this.layers.logo.shader.set("tRefraction", _this.refraction);
    _this.onInit = async _ => {
      let video = await _this.get("ViewController/video");
      _this.layers.logo.shader.uniforms.tVideo = video.uniform;
    };
    _this.layers.text.originTransform = Utils3D.cloneTransform(_this.layers.text);
    _this.layers.copy.originTransform = Utils3D.cloneTransform(_this.layers.copy);
    _this.onResize(function updateLayout() {
      if (Device.mobile && Stage.height > Stage.width) {
        _this.layers.text.group.scale.set(0.65, 0.65, 1);
        _this.layers.text.group.position.set(-1.2, 0.6, -5);
        _this.layers.copy.group.scale.set(1.1, 1.1, 1);
        _this.layers.copy.group.position.set(-1.2, -1, -5);
        _this.layers.logo.scale.set(2.1, 2.1, 2.1);
      } else {
        _this.layers.text.group.scale.copy(_this.layers.text.originTransform.scale);
        _this.layers.text.group.position.copy(_this.layers.text.originTransform.position);
        _this.layers.copy.group.position.copy(_this.layers.copy.originTransform.position);
      }
    });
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
    if (_this.nuke) {
      _this.ref_NukePass51.texture = _this.nuke.rttBuffer;
    }
    if (_this.ref_NukePass51.upload || _this.ref_NukePass51.pass) {
      (_this.nuke || World.NUKE).add(_this.ref_NukePass51.pass instanceof NukePass ? _this.ref_NukePass51.pass : _this.ref_NukePass51);
      ShaderUIL.add(_this.ref_NukePass51.pass instanceof NukePass ? _this.ref_NukePass51.pass : _this.ref_NukePass51);
    }
    (_this.nuke || World.NUKE).paused = false;
    _promises = null;
    _this.flag?.("__ready", true);
    _this.onInit?.();
  })();
});
Class(function AboutLogoShader(_mesh, _shader, _input, _group) {
  const _this = this;
  Inherit(_this, Component);
  Inherit(_this, XComponent);
  _this.fragName = "AboutLogoShader";
  _this.contexts = "Component";
  _this.mesh = _mesh;
  _this.shader = _shader;
  _this.uilInput = _input;
  _this.uilFolder = _group;
  if (_this.uilFolder?.addButton) {
    let a = _this.uilFolder;
    _this.uilFolder = _this.uilInput;
    _this.uilInput = a;
  }
  this.isFragment = true;
  var _promises = [];
  (async function () {
    if (_this.element) {
      _this.element.onMountedHook = _ => _this.onMounted?.();
    }
    _this.mesh = _mesh;
    _this.shader = _shader;
    _this.uilInput = _input;
    _this.uilFolder = _group;
    if (_this.uilFolder?.addButton) {
      let a = _this.uilFolder;
      _this.uilFolder = _this.uilInput;
      _this.uilInput = a;
    }
    if (_this.parent?.layers) {
      _this.layers = _this.parent.layers;
    }
    if (_this.layout?.getAllLayers) {
      _this.layers = await _this.layout.getAllLayers();
    }
    fbr(_this.shader);
    _this.shader.addUniforms({
      tMap: {
        value: Utils3D.getTexture("assets/images/room/matcap-test.jpg"),
        getTexture: Utils3D.getRepeatTexture
      },
      tRefraction: {
        value: null,
        getTexture: Utils3D.getRepeatTexture
      },
      tVideo: {
        value: null,
        getTexture: Utils3D.getRepeatTexture
      },
      tNormal: {
        value: null,
        getTexture: Utils3D.getRepeatTexture
      },
      uVisible: {
        value: 0
      },
      uAlpha: {
        value: 1
      },
      uScrollDelta: {
        value: 0
      },
      uNormalScale: {
        value: 1
      },
      transparent: true
    });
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
Class(function App() {
  const _this = this;
  Inherit(_this, Component);
  Inherit(_this, XComponent);
  _this.fragName = "App";
  _this.contexts = "Component";
  this.isFragment = true;
  var _promises = [];
  (async function () {
    if (_this.element) {
      _this.element.onMountedHook = _ => _this.onMounted?.();
    }
    _this.ref_XRConfig922 = _this.initClass(XRConfig, AppState.createLocal({
      multiview: "false"
    }, true));
    if (_this.ref_XRConfig922.isFragment) {
      _promises.push(_this.wait(_this.ref_XRConfig922, "__ready"));
    }
    if (_this.parent?.layers) {
      _this.layers = _this.parent.layers;
    }
    if (_this.layout?.getAllLayers) {
      _this.layers = await _this.layout.getAllLayers();
    }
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
    _this.loaderData = {
      fragment: "LoaderView",
      assets: "shaders, uil"
    };
    _this.entryPointData = "ViewController";
    _promises = null;
    _this.flag?.("__ready", true);
    _this.onInit?.();
  })();
});
Class(function ChainInstancer(_mesh, _shader, _input, _group) {
  const _this = this;
  Inherit(_this, Component);
  Inherit(_this, Object3D);
  Inherit(_this, XComponent);
  _this.fragName = "ChainInstancer";
  _this.contexts = "Component,Object3D";
  _this.mesh = _mesh;
  _this.shader = _shader;
  _this.uilInput = _input;
  _this.uilFolder = _group;
  if (_this.uilFolder?.addButton) {
    let a = _this.uilFolder;
    _this.uilFolder = _this.uilInput;
    _this.uilInput = a;
  }
  this.isFragment = true;
  var _promises = [];
  (async function () {
    if (_this.element) {
      _this.element.onMountedHook = _ => _this.onMounted?.();
    }
    _this.mesh = _mesh;
    _this.shader = _shader;
    _this.uilInput = _input;
    _this.uilFolder = _group;
    if (_this.uilFolder?.addButton) {
      let a = _this.uilFolder;
      _this.uilFolder = _this.uilInput;
      _this.uilInput = a;
    }
    if (_this.parent?.layers) {
      _this.layers = _this.parent.layers;
    }
    if (_this.layout?.getAllLayers) {
      _this.layers = await _this.layout.getAllLayers();
    }
    if (Tests.hideChain()) {
      _this.mesh.visible = false;
      return;
    }
    let meshes = [];
    let batch = _this.createFragment(MeshBatch);
    for (let index = 0; index < 80; index++) {
      let mesh = _this.mesh.clone();
      mesh.position.y = index * -0.22;
      mesh.rotation.y = Math.radians(90) * index;
      mesh.scale.setScalar(2.6);
      mesh.scale.y *= 0.8;
      batch.add(mesh);
      meshes.push(mesh);
    }
    _this.mesh.visible = false;
    let root = _this.findParent("Work");
    _this.startRender(_ => {
      if (root && root.scrollProgress != null) {
        _this.group.position.copy(_this.mesh.position);
        meshes.forEach((mesh, i) => {
          mesh.shader.uniforms.uScroll.value = root.scrollProgress;
          mesh.rotation.y = Math.radians(90) * i - root.scrollProgress * Math.radians(360) * 4;
        });
      }
    });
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
Class(function ChainShader(_mesh, _shader, _input, _group) {
  const _this = this;
  Inherit(_this, Component);
  Inherit(_this, XComponent);
  _this.fragName = "ChainShader";
  _this.contexts = "Component";
  _this.mesh = _mesh;
  _this.shader = _shader;
  _this.uilInput = _input;
  _this.uilFolder = _group;
  if (_this.uilFolder?.addButton) {
    let a = _this.uilFolder;
    _this.uilFolder = _this.uilInput;
    _this.uilInput = a;
  }
  this.isFragment = true;
  var _promises = [];
  (async function () {
    if (_this.element) {
      _this.element.onMountedHook = _ => _this.onMounted?.();
    }
    _this.mesh = _mesh;
    _this.shader = _shader;
    _this.uilInput = _input;
    _this.uilFolder = _group;
    if (_this.uilFolder?.addButton) {
      let a = _this.uilFolder;
      _this.uilFolder = _this.uilInput;
      _this.uilInput = a;
    }
    if (_this.parent?.layers) {
      _this.layers = _this.parent.layers;
    }
    if (_this.layout?.getAllLayers) {
      _this.layers = await _this.layout.getAllLayers();
    }
    fbr(_this.shader);
    _this.shader.addUniforms({
      tRefraction: {
        value: null
      },
      uScroll: {
        value: 0
      },
      uReflection: {
        value: new Vector2(1, 1)
      }
    });
    _this.onInit = async _ => {
      let refraction = await _this.get("Work/refraction");
      _this.shader.set("tRefraction", refraction);
    };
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
Class(function ChatDOM(_params, ...restArgs) {
  const _this = this;
  Inherit(_this, Element);
  Inherit(_this, XComponent);
  _this.fragName = "ChatDOM";
  _this.contexts = "Element";
  _this.params = _params;
  _this.args = arguments;
  this.isFragment = true;
  var _promises = [];
  (async function () {
    function replaceRandomLetters(str, numReplacements) {
      if (str.length < 2) {
        return str;
      }
      let result = str.split("");
      for (let index = 0; index < numReplacements; index++) {
        const randomPos = Math.floor(Math.random() * str.length);
        const randomChar = "0123456789".charAt(Math.floor(Math.random() * 10));
        if (!result[randomPos].includes([" ", "/", "?", ",", ".", "\n"])) {
          result[randomPos] = randomChar;
        }
      }
      return result.join("");
    }
    if (_this.element) {
      _this.element.onMountedHook = _ => _this.onMounted?.();
    }
    _this.initClass(FragUIHelper, {
      addTo: "Stage",
      _type: "UI",
      refName: "unnamed",
      children: [{
        _type: "div",
        refName: "wrapper",
        children: [{
          _type: "div",
          refName: "messages",
          children: []
        }, {
          maxLength: 100,
          rows: 1,
          placeholder: "Ask me anything...",
          _type: "textarea",
          refName: "input",
          children: []
        }, {
          _type: "div",
          refName: "flashing",
          children: []
        }]
      }]
    });
    _this.assistant = _this.initClass(InteractAI.Assistant);
    if (_this.assistant.isFragment) {
      _promises.push(_this.wait(_this.assistant, "__ready"));
    }
    _this.params = _params;
    _this.args = arguments;
    if (_this.parent?.layers) {
      _this.layers = _this.parent.layers;
    }
    if (_this.layout?.getAllLayers) {
      _this.layers = await _this.layout.getAllLayers();
    }
    _this.wrapper.css({
      opacity: 0
    });
    _this.wrapper.hide();
    _this.flashing.css({
      opacity: 0
    });
    _this.wrapper.progress = 0;
    _this.set("showDisclaimer", false);
    _this.set("isFocused", false);
    _this.set("lastClick", 0);
    _this.input.bind("focus", _ => {
      _this.set("isFocused", true);
      _this.set("showDisclaimer", true);
    });
    _this.input.bind("blur", _ => _this.set("isFocused", false));
    _this.input.bind("input", _ => {
      let text = _this.input.val();
      _this.input.classList().toggle("extended", !!text);
    });
    _this.input.bind("keydown", async event => {
      _this.input.val(_this.input.val().replace(/\n/g, " "));
      if (event.which === 13 && !event.shiftKey) {
        event.preventDefault();
        if (!event.repeat) {
          if (_this.get("InteractAIAssistant/isThinking")) {
            return;
          }
          let formText = _this.input.val();
          _this.input.val("");
          _this.input.classList().toggle("extended", false);
          if (formText) {
            let blinker = await _this.addMessage(formText, "#00ffff");
            blinker.classList.add("blink");
            event.preventDefault();
            _this.input.progress = 1;
            _this.flashing.progress = 0;
            tween(_this.input, {
              progress: 0
            }, 400, "easeOutSine").onUpdate(_ => {
              _this.input.css({
                opacity: _this.input.progress
              });
            }).onComplete(_ => _this.input.div.disabled = true);
            tween(_this.flashing, {
              progress: 1
            }, 600, "easeOutSine", 800).onUpdate(_ => {
              _this.flashing.css({
                opacity: _this.flashing.progress
              });
            });
            let response = await _this.assistant.once(formText);
            if (response.length > 400) {
              response = response.substring(0, 400) + "...";
            }
            _this.addMessage(response, "#ffffff", true);
            blinker.classList.remove("blink");
            _this.input.div.disabled = false;
            _this.input.progress = 0;
            tween(_this.input, {
              progress: 1
            }, 400, "easeInSine").onUpdate(_ => {
              _this.input.css({
                opacity: _this.input.progress
              });
              _this.flashing.css({
                opacity: 1 - _this.input.progress
              });
            });
          }
        }
        event.preventDefault();
      }
    });
    _this.onInit = function () {
      _this.addMessage("What are you looking for?", "#f4f4f4", true);
      _this.addFilter("-> websites", "Website", true, 100);
      _this.addFilter("-> installations", "Installation", true, 200);
      _this.addFilter("-> XR / VR / AI", "XR", true, 300);
      _this.addFilter("-> multiplayer", "Multiplayer", true, 400);
      _this.addFilter("-> games", "Game", true, 500);
    };
    _this.addMessage = async (str, color, animated = false, delay = 0) => {
      let elem = document.createElement("p");
      let text = document.createTextNode(str);
      elem.appendChild(text);
      if (color) {
        elem.style.color = color;
      }
      _this.messages.div.prepend(elem);
      if (animated) {
        text.textContent = "";
        await _this.wait(delay);
        text.progress = 0.95;
        let duration = Math.clamp(str.length * 2 + 50, 500, 1500);
        let setNodeText = _ => {
          let substr = str.slice(0, str.length * (1 - text.progress));
          text.textContent = substr.slice(0, substr.length * text.progress * text.progress) + replaceRandomLetters(substr.slice(substr.length * text.progress * text.progress), substr.length * text.progress * 0.5);
        };
        _this.startRender(setNodeText, 15);
        tween(text, {
          progress: 0
        }, duration, "linear").onComplete(_ => {
          _this.stopRender(setNodeText);
          text.textContent = str;
        });
      }
      return elem;
    };
    _this.addLink = async (title, href, animated = false, delay = 0) => {
      let link = document.createElement("a");
      link.text = title;
      link.setAttribute("title", title);
      link.setAttribute("href", href);
      link.setAttribute("target", "_blank");
      _this.messages.div.prepend(link);
      if (animated) {
        link.textContent = "";
        await _this.wait(delay);
        link.progress = 0.95;
        let setNodeText = _ => {
          let substr = title.slice(0, title.length * (1 - link.progress));
          link.textContent = substr.slice(0, substr.length * link.progress * link.progress) + replaceRandomLetters(substr.slice(substr.length * link.progress * link.progress), substr.length * link.progress * 0.5);
        };
        _this.startRender(setNodeText, 15);
        tween(link, {
          progress: 0
        }, 600, "linear").onComplete(_ => {
          _this.stopRender(setNodeText);
          link.textContent = title;
        });
      }
      return link;
    };
    _this.addFilter = async (title, tag, animated = false, delay = 0) => {
      let link = document.createElement("a");
      link.text = title;
      link.setAttribute("title", title);
      if (tag) {
        link.classList.add("home");
      }
      link.onclick = async _ => {
        if (!_this.get("disableFiltering", true)) {
          _this.set("disableFiltering", true);
          _this.delayedCall(() => {
            _this.set("disableFiltering", false);
          }, 1000);
          _this.fire("clickFilter");
          if (tag) {
            defer(_ => link.classList.add("active"));
          }
          _this.active = link.text;
          _this.set("Work/project", null);
          _this.set("lastClick", Date.now());
          if (tag) {
            await defer();
            CMSData.filter(tag.toLowerCase());
          }
        }
      };
      _this.messages.div.prepend(link);
      _this.listen("clickFilter", _ => link.classList.remove("active"));
      if (animated) {
        link.textContent = "";
        await _this.wait(delay);
        link.progress = 0.95;
        let setNodeText = _ => {
          let substr = title.slice(0, title.length * (1 - link.progress));
          link.textContent = substr.slice(0, substr.length * link.progress * link.progress) + replaceRandomLetters(substr.slice(substr.length * link.progress * link.progress), substr.length * link.progress * 0.5);
        };
        _this.startRender(setNodeText, 15);
        tween(link, {
          progress: 0
        }, 600, "linear").onComplete(_ => {
          _this.stopRender(setNodeText);
          link.textContent = title;
        });
      }
      defer(_ => {
        if (_this.active && title == _this.active && tag) {
          link.classList.add("active");
        }
      });
      return link;
    };
    _this.bind("updateText", ({
      text: text,
      color = "#ffffff",
      animated = false,
      delay = 0
    }) => _this.addMessage(text, color, animated, delay));
    _this.bind("updateLink", ({
      title: title,
      href: href,
      animated = false,
      delay = 0
    }) => _this.addLink(title, href, animated, delay));
    _this.bind("updateFilter", ({
      title: title,
      tag: tag,
      animated = false,
      delay = 0
    }) => _this.addFilter(title, tag, animated, delay));
    _this.listen("clearText", _ => _this.clearChat());
    _this.listen("resetOptions", _ => _this.onInit());
    _this.bind("showDisclaimer", show => {
      if (!show) {
        return;
      }
      let disclaimer = "Sessions may be recorded. By using chat, you acknowledge our ";
      let elem = document.createElement("p");
      let text = document.createTextNode(disclaimer);
      elem.appendChild(text);
      elem.style.color = "#cccccc";
      _this.messages.div.prepend(elem);
      let link = document.createElement("a");
      link.text = "Privacy Policy.";
      link.setAttribute("title", "Privacy Policy.");
      link.setAttribute("href", "https://activetheory.notion.site/privacy");
      link.setAttribute("target", "_blank");
      link.style.marginLeft = "0";
      elem.appendChild(link);
      text.textContent = "";
      text.progress = 0.95;
      let duration = Math.clamp(172, 500, 1500);
      let setNodeText = _ => {
        let substr = disclaimer.slice(0, (1 - text.progress) * 61);
        text.textContent = substr.slice(0, substr.length * text.progress * text.progress) + replaceRandomLetters(substr.slice(substr.length * text.progress * text.progress), substr.length * text.progress * 0.5);
      };
      _this.startRender(setNodeText, 15);
      tween(text, {
        progress: 0
      }, duration, "linear").onComplete(_ => {
        _this.stopRender(setNodeText);
        text.textContent = disclaimer;
      });
    });
    _this.listen("Global/loadFinished", _ => {
      _this.wrapper.tween({
        opacity: 1
      }, 2000, "easeInOutSine", 3300);
      let showingContact = false;
      let routeIsNotWork = true;
      const checkVisibility = _ => {
        if (showingContact || routeIsNotWork) {
          _this.hideChat();
        } else {
          _this.showChat();
        }
      };
      _this.bind("ViewController/contact", active => {
        showingContact = !!active;
        checkVisibility();
      });
      _this.bind("Work/scrollProgress", val => {
        let prev = routeIsNotWork;
        let min = Device.mobile.phone ? 0.1 : 0.05;
        let max = Device.mobile.phone ? 0.88 : 0.95;
        routeIsNotWork = !(val > min) || !(val < max);
        if (prev != routeIsNotWork) {
          checkVisibility();
        }
      });
    });
    _this.hideChat = async _ => {
      if (_this.hidden) {
        return;
      }
      _this.wrapper.tween({
        opacity: 0
      }, 200, "easeInSine");
      let uniforms = await _this.get("ViewController/uniforms");
      tween(_this.wrapper, {
        progress: 0
      }, 3000, "easeInOutSine").onUpdate(_ => {
        uniforms.uChatOpen.value = _this.wrapper.progress;
      }).onComplete(_ => _this.wrapper.hide());
    };
    _this.showChat = async _ => {
      _this.wrapper.show();
      _this.wrapper.css({
        opacity: 0
      }).tween({
        opacity: 1
      }, 1000, "easeOutSine");
      let uniforms = await _this.get("ViewController/uniforms");
      tween(_this.wrapper, {
        progress: 1
      }, 1000, "easeOutSine").onUpdate(_ => {
        uniforms.uChatOpen.value = _this.wrapper.progress;
      });
    };
    _this.clearChat = _ => {
      while (_this.messages.div.firstChild) {
        _this.messages.div.removeChild(_this.messages.div.firstChild);
      }
    };
    _this.element.goob("\n    .wrapper {\n        display: flex;\n        flex-direction: column;\n        justify-content: flex-end;\n        padding: 3rem 3rem;\n        mix-blend-mode: color-dodge;\n\n        @media (max-width: 768px) {\n            padding: 2rem 2rem;\n            mix-blend-mode: normal;\n        }\n\n        pointer-events: none;\n        \n        position: fixed;\n        bottom: 0;\n        left: 0;\n        z-index: 3;\n\n        width: min(450px, 100%);\n        height: calc(100% - 100px);\n        background-color: transparent;\n    }\n\n    .messages {\n        display: flex;\n        flex-direction: column-reverse;\n        justify-content: flex-start;\n        overflow: hidden;\n\n        margin-bottom: 1rem;\n        height: 100%;\n        -webkit-mask-image: linear-gradient(to top, white 0%, white 75%, transparent 90%);\n\n        p, a {\n            font-family: \"nbarchitekt\", monospace;\n            font-size: 14px;\n            font-weight: 400;\n            line-height: 1.5;\n            margin: 6px 0;\n            margin-left: 10px;\n            white-space: pre-wrap;\n\n            @media (max-width: 768px) {\n                font-size: 13px;\n                margin: 4px 0;\n            }\n\n            @keyframes cursor-blink {\n                0% { background: transparent; }\n                25% { background: transparent; }\n                50% { background: #00ffff; }\n                75% { background: #00ffff; }\n                100% { background: transparent; }\n            }\n\n            &.blink::after {\n                content: \"\";\n                position: absolute;\n                width: 8px;\n                height: 12px;\n                margin-top: 4px;\n                margin-left: 10px;\n    \n                border: none;\n                background-color: #00ffff;\n                display: inline-block;\n                animation: cursor-blink 1.5s infinite;\n            }\n        }\n\n    }\n\n\n    a {\n        color: #c6c6c6;\n        pointer-events: auto;\n        cursor: pointer;\n\n        font-weight: 700;\n        width: fit-content;\n        transition: all 0.4s cubic-bezier(.17,.4,.02,.99);\n        transform: translateX(0px);\n\n        @media (max-width: 768px) {\n            color: #eeeeee;\n            &.home {\n                color: #9ca5ff;\n            }\n        }\n        \n\n        &.active {\n            color: #ffffff;\n            text-shadow: #ffffff 1px 0px 5px;\n            transform: translateX(10px);\n        }\n\n        @media (hover: hover) {\n            &:hover {\n                color: #ffffff;\n                font-weight: 400;\n            }\n        }\n    }\n\n    textarea {\n        background: rgba(0,0,0,0.2);\n        color: rgba(255,255,255,0.7);\n        font-family: \"nbarchitekt\", monospace;\n        font-weight: 400;\n        font-size: 14px;\n        outline: none;\n\n        border: 2px solid rgba(255,255,255,0.3);\n        border-radius: 50px;\n        padding: 14px 25px 4px;\n\n        transition: all 0.8s cubic-bezier(.17,.4,.02,.99);\n        width: 200px;\n        white-space: nowrap;\n        min-height: 40px;\n        resize: none;\n        pointer-events: auto;\n        overflow: hidden;\n\n        @media (max-width: 768px) {\n            font-size: 13px;\n        }\n\n        &:hover {\n            border: 2px solid rgba(255,255,255,0.5);\n        }\n\n        &:focus {\n            color: #eeeeee;\n            background: rgba(0,0,0,0.5);\n            border: 2px solid rgba(255,255,255,0.8);\n        }\n\n        &.extended {\n            background: rgba(0,0,0,0.5);\n            border: 2px solid rgba(255,255,255,0.9);\n            width: 330px;\n        }\n\n        &::placeholder, * {\n            color: rgba(255,255,255,0.4);\n        }\n    }\n\n    .flashing {\n        position: relative;\n        left: 37px;\n        bottom: 32px;\n\n        width: 12px;\n        height: 12px;\n        border-radius: 6px;\n        background-color: #00ffff;\n        color: #00ffff;\n        opacity: 0.3;\n        animation: dot-flashing 1.5s infinite linear alternate;\n        animation-delay: 0.75s;\n\n        &::before, &::after {\n            content: \"\";\n            display: inline-block;\n            position: absolute;\n            top: 0;\n            width: 12px;\n            height: 12px;\n            border-radius: 6px;\n            color: #00ffff;\n            opacity: 1;\n            background-color: #00ffff;\n            animation: dot-flashing 1.5s infinite alternate;\n        }\n\n        &::before {\n            left: -25px;\n            animation-delay: 0s;\n        }\n\n        &::after {\n            left: 25px;\n            animation-delay: 1.5s;\n        }\n    }\n\n    @keyframes dot-flashing {\n        0% { background-color: #00ffff; box-shadow: 0 1px 6px #00ffff; }\n        50%, 100% { background-color: rgba(200,255,255,0.2); }\n    }\n");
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
Class(function ChatUI(_params, ...restArgs) {
  const _this = this;
  Inherit(_this, GLUIElement);
  Inherit(_this, XComponent);
  _this.fragName = "ChatUI";
  _this.contexts = "GLUIElement";
  _this.params = _params;
  _this.args = arguments;
  this.isFragment = true;
  var _promises = [];
  (async function () {
    if (_this.element) {
      _this.element.onMountedHook = _ => _this.onMounted?.();
    }
    _this.initClass(FragUIHelper, {
      _type: "UI",
      refName: "ui",
      children: [{
        _type: "ChatUIInput",
        refName: "input",
        children: []
      }, {
        _type: "ChatUIResponse",
        refName: "response",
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
    _this.bind("ViewController/contact", active => {
      if (active) {
        _this.ui.tween({
          alpha: 0
        }, 500, "easeOutSine");
      } else {
        _this.ui.tween({
          alpha: 1
        }, 500, "easeOutSine");
      }
    });
    _this.onResize(function updateLayout() {
      let y = Stage.height - 300;
      _this.input.element.x = 0;
      _this.input.element.y = y;
      _this.response.element.x = 80;
      _this.response.element.y = y + 140;
    });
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
Class(function ChatUIInput(_params, ...restArgs) {
  const _this = this;
  Inherit(_this, GLUIElement);
  Inherit(_this, XComponent);
  _this.fragName = "ChatUIInput";
  _this.contexts = "GLUIElement";
  _this.params = _params;
  _this.args = arguments;
  this.isFragment = true;
  var _promises = [];
  (async function () {
    if (_this.element) {
      _this.element.onMountedHook = _ => _this.onMounted?.();
    }
    _this.initClass(FragUIHelper, {
      _type: "UI",
      refName: "wrapper",
      children: [{
        font: "NBArchitektStd-Regular",
        fontSize: 12,
        fontColor: "#ffffff",
        _type: "glText",
        _innerText: "_",
        refName: "text",
        children: []
      }, {
        font: "NBArchitektStd-Regular",
        fontSize: 12,
        fontColor: "#ffffff",
        _type: "glText",
        _innerText: "_",
        refName: "suggestion",
        children: []
      }, {
        width: 400,
        height: 400,
        bg: "#000000",
        _type: "glObject",
        refName: "bg",
        children: []
      }, {
        bg: "#00ffff",
        width: 8,
        height: 12,
        _type: "glObj",
        refName: "cursor",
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
    let bgShader = new Shader("ChatBGShader", {
      uColor: {
        value: new Color("#111111")
      },
      uBottom: {
        value: 1
      },
      uScroll: {
        value: 0
      },
      uHeight: {
        value: 0.12
      },
      uDisabled: {
        value: 0
      },
      uActive: {
        value: 0
      },
      uScrollDelta: {
        value: 0
      }
    });
    _this.bg.useShader(bgShader);
    let color1 = new Color("#00ffff");
    let color2 = new Color("#ffffff");
    let text = "";
    _this.bind("ChatUIInput/reset", async _ => {
      _this.bg.disabled = false;
      bgShader.tween("uDisabled", 0, 800, "easeInOutSine");
      text = "";
      _this.text.setText(text + "_");
      _this.text.setColor(color2);
    });
    _this.bind("ChatUIResponse/submit", async target => {
      _this.text.setText(target);
      _this.text.setColor(color1);
      bgShader.tween("uDisabled", 1, 500, "easeOutSine");
      _this.bg.disabled = true;
    });
    _this.events.sub(Keyboard.DOWN, async event => {
      if (!_this.bg.disabled) {
        if (event && event.key && !event.metaKey && !event.shiftKey && !event.ctrlKey && !event.altKey && event.key !== "Tab") {
          switch (event.key) {
            case "Enter":
              if (text.length > 0) {
                _this.set("ChatUIResponse/submit", text.toLowerCase());
              } else {
                _this.set("ChatUIResponse/submit", "PROMETHEUS".toLowerCase());
              }
              break;
            case "Backspace":
              text = text.slice(0, -1);
              _this.text.setText(text + "_");
              break;
            case "Delete":
            case "Escape":
              text = "";
              _this.text.setText(text + "_");
              break;
            case "Shift":
            case "Dead":
            case "Alt":
            case "Control":
            case "ArrowRight":
            case "ArrowLeft":
            case "ArrowUp":
            case "ArrowDown":
              break;
            default:
              let letters = "0123456789abcdefghijklmnopqrstuvwxyz ".split("");
              if (text.length < 32 && event.key.toLowerCase().includes(letters)) {
                text += event.key;
              }
              _this.text.setText(text + "_");
          }
        }
        _this.text.alpha = 1;
        loop();
      }
    });
    let scroll = Scroll.createUnlimited();
    let scrolled = 0;
    function loop() {
      scrolled += scroll.delta.y * 0.002;
      bgShader.uniforms.uScroll.value = Math.lerp(scrolled, bgShader.uniforms.uScroll.value, 0.1);
      let delta = -Math.clamp(scroll.delta.y, -20, 20) * 0.3;
      bgShader.uniforms.uScrollDelta.value = Math.lerp(delta, bgShader.uniforms.uScrollDelta.value, 0.1);
      let active = text !== "" ? 1 : 0;
      bgShader.uniforms.uActive.value = Math.lerp(active, bgShader.uniforms.uActive.value, 0.1);
      _this.text.x = _this.bg.width * 0.22;
      _this.text.y = _this.bg.height / 2 - 7 + bgShader.uniforms.uScrollDelta.value * 5;
      _this.suggestion.x = _this.text.x;
      _this.suggestion.y = _this.text.y;
      _this.cursor.x = _this.text.x - 20;
      _this.cursor.y = _this.text.y;
      _this.suggestion.alpha = text.length > 0 ? 0 : 0.2;
      _this.set("ChatUIInput/y", bgShader.uniforms.uScrollDelta.value * 5);
    }
    _this.startRender(loop);
    _this.startRender(_ => {
      _this.suggestion.setText("PROMETHEUS");
      _this.cursor.visible = !_this.cursor.visible;
      _this.cursor.alpha = _this.cursor.visible ? 1 : 0;
      if (!_this.bg.disabled) {
        _this.cursor.alpha = 0;
      }
      _this.text.alpha = _this.cursor.visible ? 1 : 0;
      if (text !== "" || _this.bg.disabled) {
        _this.text.alpha = 1;
      }
    }, 3);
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
Class(function ChatUIResponse(_params, ...restArgs) {
  const _this = this;
  Inherit(_this, GLUIElement);
  Inherit(_this, XComponent);
  _this.fragName = "ChatUIResponse";
  _this.contexts = "GLUIElement";
  _this.params = _params;
  _this.args = arguments;
  this.isFragment = true;
  var _promises = [];
  (async function () {
    if (_this.element) {
      _this.element.onMountedHook = _ => _this.onMounted?.();
    }
    _this.initClass(FragUIHelper, {
      _type: "UI",
      refName: "wrapper",
      children: [{
        font: "NBArchitektStd-Regular",
        align: "center",
        fontSize: 10.5,
        lineHeight: 1.5,
        fontColor: "#ffffff",
        width: 350,
        _type: "glText",
        _innerText: "Response",
        refName: "response",
        children: []
      }]
    });
    _this.assistant = _this.initClass(InteractAI.Assistant);
    if (_this.assistant.isFragment) {
      _promises.push(_this.wait(_this.assistant, "__ready"));
    }
    _this.params = _params;
    _this.args = arguments;
    if (_this.parent?.layers) {
      _this.layers = _this.parent.layers;
    }
    if (_this.layout?.getAllLayers) {
      _this.layers = await _this.layout.getAllLayers();
    }
    let options = {
      lineHeight: 2
    };
    let base = "What are you looking for?\nIm trained on 112 projects";
    let response = base;
    _this.response.type = 1;
    _this.bind("ChatUIResponse/submit", async text => {
      switch (text) {
        case null:
          response = base;
          break;
        case "contact":
          response = base;
          _this.set("ViewController/contact", true);
          break;
        default:
          _this.response.erasing = true;
          _this.response.tween({
            alpha: 0
          }, 3000, "easeOutCubic");
          response = await _this.assistant.once(text);
          if (response.length > 400) {
            response = response.substring(0, 400) + "...";
          }
      }
      _this.set("ChatUIInput/reset", response);
      _this.set("ChatUIResponse/update", response);
    });
    _this.bind("ChatUIResponse/update", async text => {
      _this.response.erasing = true;
      await _this.response.tween({
        alpha: 0
      }, 400, "easeInSine").promise();
      response = text || base;
      _this.response.erasing = false;
      _this.response.tween({
        alpha: 1
      }, 1500, "easeOutCubic");
    });
    _this.startRender(_ => {
      let trim = response.substring(0, _this.response.alpha * 400);
      trim = function replaceRandomLetters(str, numReplacements) {
        if (str.length < 2) {
          return str;
        }
        let result = str.split("");
        const replacementChars = "0123456789";
        for (let index = 0; index < numReplacements; index++) {
          const randomPos = Math.floor(Math.random() * str.length);
          const randomChar = replacementChars.charAt(Math.floor(Math.random() * replacementChars.length));
          if (!result[randomPos].includes([" ", "/", "?", ",", ".", "\n"])) {
            result[randomPos] = randomChar;
          }
        }
        return result.join("");
      }(trim, response.length * Math.smoothStep(0.8, 0, _this.response.alpha));
      if (trim.length < response.length) {
        trim += "_";
      }
      _this.response.setText(trim, options);
    }, 20);
    _this.startRender(_ => {
      let y = _this.get("ChatUIInput/y");
      _this.response.height = _this.response.dimensions.height;
      _this.response.x = 0;
      _this.response.y = -_this.response.height + y;
    });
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
Class(function CleanRoom(_params, ...restArgs) {
  const _this = this;
  Inherit(_this, FragFXScene, "CleanRoom");
  Inherit(_this, XComponent);
  _this.fragName = "CleanRoom";
  _this.contexts = "FragFXScene, \"CleanRoom\"";
  _this.params = _params;
  _this.args = arguments;
  this.isFragment = true;
  var _promises = [];
  (async function () {
    if (_this.element) {
      _this.element.onMountedHook = _ => _this.onMounted?.();
    }
    _this._initFXScene(World.NUKE, null, {
      format: undefined,
      type: undefined,
      minFilter: undefined,
      magFilter: undefined,
      multiRenderTarget: undefined,
      mipmaps: undefined,
      screenQuad: undefined,
      vrMode: undefined,
      multisample: undefined,
      samplesAmount: undefined
    });
    (_this.nuke || World.NUKE).paused = true;
    _this.params = _params;
    _this.args = arguments;
    if (_this.parent?.layers) {
      _this.layers = _this.parent.layers;
    }
    if (_this.layout?.getAllLayers) {
      _this.layers = await _this.layout.getAllLayers();
    }
    _this.uniforms = {
      uRGBStrength: {
        value: 1
      },
      uVolumetricStrength: {
        value: 1
      },
      uContrast: {
        value: new Vector2(1, 1)
      }
    };
    _this.layout.group.scale.setScalar(2);
    _this.layers.camera.lock();
    GLA11y.registerPage(_this.scene, "CleanRoomPage");
    GLA11y.textNode(_this.layers.text.group, _this.layers.text.text.text.string);
    let url = "https://atlab.io";
    async function updateLayout() {
      if (Device.mobile && Stage.height > Stage.width) {
        _this.layers.text.group.position.x = 0.2;
        _this.layers.text.group.position.y = 0.9;
        _this.layers.text2.group.position.x = -0.2;
        _this.layers.text2.group.position.y = -0.09999999999999998;
        _this.layers.camera.position.z = 3;
      } else {
        _this.layers.camera.position.z = 5;
        _this.layers.text.group.position.copy(_this.layers.text.group.oPos);
        _this.layers.text2.group.position.copy(_this.layers.text2.group.oPos);
      }
    }
    _this.layers.hit.shader.set("uAlpha", 0);
    _this.layers.text.text.alpha = 0.7;
    _this.layers.text2.text.alpha = 0.7;
    _this.layers.atlogo.shader.set("uAlpha", _this.layers.hit.visible ? 0.6 : 0.7);
    Interaction3D.find(_this.layers.camera).add(_this.layers.hit, function onHover(event) {
      Global.LOGO_HOVERED = event.action == "over" ? 1 : 0;
      switch (event.action) {
        case "over":
          _this.layers.text.text.tween({
            alpha: 1
          }, 500, "easeOutCubic");
          _this.layers.text2.text.tween({
            alpha: 1
          }, 500, "easeOutCubic");
          _this.layers.atlogo.shader.tween("uAlpha", 1, 500, "easeOutCubic");
          tween(_this.layers.camera.group.position, {
            z: -0.25
          }, 500, "easeOutCubic");
          break;
        case "out":
          _this.layers.text.text.tween({
            alpha: 0.7
          }, 800, "easeOutCubic");
          _this.layers.text2.text.tween({
            alpha: 0.7
          }, 800, "easeOutCubic");
          _this.layers.atlogo.shader.tween("uAlpha", 0.6, 800, "easeOutCubic");
          tween(_this.layers.camera.group.position, {
            z: 0
          }, 800, "easeOutCubic");
      }
    }, function onClick(event) {
      open(url, "_self");
    }, {
      url: url
    });
    _this.layers.text.group.oPos = new Vector3().copy(_this.layers.text.group.position);
    _this.layers.text2.group.oPos = new Vector3().copy(_this.layers.text2.group.position);
    updateLayout();
    _this.onResize(updateLayout);
    _this.startRender(_ => {
      if (_this.scrollProgress == null) {
        return;
      }
      if (Device.mobile) {
        Stage.height;
        Stage.width;
      }
      let base = 0.5;
      let spin = Device.mobile && Stage.height > Stage.width ? Math.radians(-8) : Math.radians(-15);
      _this.layers.room.rotation.y = spin * (-base + _this.scrollProgress);
    });
    _this.onInit = async _ => {
      _this.volumetricLight.addLight(_this.layers.white);
    };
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
    _this.composite = _this.initClass(NukePass, AppState.createLocal({
      shader: "CleanRoomComposite",
      uniforms: _this.uniforms
    }, true));
    if (_this.composite.isFragment) {
      _promises.push(_this.wait(_this.composite, "__ready"));
    }
    if (_this.nuke) {
      _this.composite.texture = _this.nuke.rttBuffer;
    }
    _this.volumetricLight = _this.initClass(FX.VolumetricLight, AppState.createLocal({
      unique: "cleanroom",
      nuke: _this.nuke,
      dpr: 0.4,
      enabled: Tests.volumetricLight()
    }, true));
    if (_this.volumetricLight.isFragment) {
      _promises.push(_this.wait(_this.volumetricLight, "__ready"));
    }
    if (_this.volumetricLight.uniforms) {
      _this.composite.addUniforms(_this.volumetricLight.uniforms);
    }
    if (_this.composite.upload || _this.composite.pass) {
      (_this.nuke || World.NUKE).add(_this.composite.pass instanceof NukePass ? _this.composite.pass : _this.composite);
      ShaderUIL.add(_this.composite.pass instanceof NukePass ? _this.composite.pass : _this.composite);
    }
    (_this.nuke || World.NUKE).paused = false;
    _promises = null;
    _this.flag?.("__ready", true);
    _this.onInit?.();
  })();
});
Class(function CleanRoomGlass(_mesh, _shader, _input, _group) {
  const _this = this;
  Inherit(_this, Component);
  Inherit(_this, XComponent);
  _this.fragName = "CleanRoomGlass";
  _this.contexts = "Component";
  _this.mesh = _mesh;
  _this.shader = _shader;
  _this.uilInput = _input;
  _this.uilFolder = _group;
  if (_this.uilFolder?.addButton) {
    let a = _this.uilFolder;
    _this.uilFolder = _this.uilInput;
    _this.uilInput = a;
  }
  this.isFragment = true;
  var _promises = [];
  (async function () {
    if (_this.element) {
      _this.element.onMountedHook = _ => _this.onMounted?.();
    }
    _this.mesh = _mesh;
    _this.shader = _shader;
    _this.uilInput = _input;
    _this.uilFolder = _group;
    if (_this.uilFolder?.addButton) {
      let a = _this.uilFolder;
      _this.uilFolder = _this.uilInput;
      _this.uilInput = a;
    }
    if (_this.parent?.layers) {
      _this.layers = _this.parent.layers;
    }
    if (_this.layout?.getAllLayers) {
      _this.layers = await _this.layout.getAllLayers();
    }
    _this.shader.addUniforms({
      tRefraction: {
        value: null
      },
      tEnv: {
        value: null
      },
      uDistortStrength: {
        value: 1
      },
      uFresnelPow: {
        value: 1
      },
      uRefractionRatio: {
        value: 1
      }
    });
    await _this.waitLayers();
    let inner = _this.createFragment(FXScene, _this.findParent("CleanRoom").nuke);
    inner.add(_this.layers.glass).shader = _this.createFragment(Shader, "GlassInner", {
      side: Shader.BACK_SIDE
    });
    _this.shader.set("tInner", inner);
    let rt = await _this.get("CleanRoom/refraction");
    _this.shader.set("tRefraction", rt);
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
Class(function CleanRoomRefractionScene(_params, ...restArgs) {
  const _this = this;
  Inherit(_this, FragFXScene, "CleanRoomRefractionScene");
  Inherit(_this, XComponent);
  _this.fragName = "CleanRoomRefractionScene";
  _this.contexts = "FragFXScene, \"CleanRoomRefractionScene\"";
  _this.params = _params;
  _this.args = arguments;
  this.isFragment = true;
  var _promises = [];
  (async function () {
    if (_this.element) {
      _this.element.onMountedHook = _ => _this.onMounted?.();
    }
    _this._initFXScene(World.NUKE, null, {
      format: undefined,
      type: undefined,
      minFilter: undefined,
      magFilter: undefined,
      multiRenderTarget: undefined,
      mipmaps: undefined,
      screenQuad: undefined,
      vrMode: undefined,
      multisample: undefined,
      samplesAmount: undefined
    });
    _this.params = _params;
    _this.args = arguments;
    if (_this.parent?.layers) {
      _this.layers = _this.parent.layers;
    }
    if (_this.layout?.getAllLayers) {
      _this.layers = await _this.layout.getAllLayers();
    }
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
Class(function Contact(_params, ...restArgs) {
  const _this = this;
  Inherit(_this, FragFXScene, "Contact");
  Inherit(_this, XComponent);
  _this.fragName = "Contact";
  _this.contexts = "FragFXScene, \"Contact\"";
  _this.params = _params;
  _this.args = arguments;
  this.isFragment = true;
  var _promises = [];
  (async function () {
    if (_this.element) {
      _this.element.onMountedHook = _ => _this.onMounted?.();
    }
    (_this.nuke || World.NUKE).paused = true;
    _this.params = _params;
    _this.args = arguments;
    if (_this.parent?.layers) {
      _this.layers = _this.parent.layers;
    }
    if (_this.layout?.getAllLayers) {
      _this.layers = await _this.layout.getAllLayers();
    }
    _this.uniforms = {
      uRGBStrength: {
        value: 1
      },
      uVolumetricStrength: {
        value: 1
      },
      uContrast: {
        value: new Vector2(1, 1)
      }
    };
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
    _this.composite = _this.initClass(NukePass, AppState.createLocal({
      shader: "HomeComposite",
      uniforms: _this.uniforms
    }, true));
    if (_this.composite.isFragment) {
      _promises.push(_this.wait(_this.composite, "__ready"));
    }
    if (_this.nuke) {
      _this.composite.texture = _this.nuke.rttBuffer;
    }
    if (_this.composite.upload || _this.composite.pass) {
      (_this.nuke || World.NUKE).add(_this.composite.pass instanceof NukePass ? _this.composite.pass : _this.composite);
      ShaderUIL.add(_this.composite.pass instanceof NukePass ? _this.composite.pass : _this.composite);
    }
    (_this.nuke || World.NUKE).paused = false;
    _promises = null;
    _this.flag?.("__ready", true);
    _this.onInit?.();
  })();
});
Class(function ContactUI(_params, ...restArgs) {
  const _this = this;
  Inherit(_this, GLUIElement);
  Inherit(_this, Initialization);
  Inherit(_this, XComponent);
  _this.fragName = "ContactUI";
  _this.contexts = "GLUIElement,Initialization";
  _this.params = _params;
  _this.args = arguments;
  this.isFragment = true;
  var _promises = [];
  (async function () {
    function hover(event) {
      switch (event.action) {
        case "over":
          event.object.tween({
            alpha: 0.6
          }, 300, "easeOutQuart");
          if (event.object.line) {
            event.object.line.tween({
              scaleX: 0,
              alpha: 0.6
            }, 300, "easeOutQuart");
          }
          break;
        case "out":
          event.object.tween({
            alpha: 1
          }, 500, "easeOutQuart");
          if (event.object.line) {
            event.object.line.tween({
              scaleX: 1,
              alpha: 1
            }, 500, "easeOutQuart");
          }
      }
    }
    async function updateLayout() {
      if (Device.mobile && Stage.height > Stage.width) {
        let width = 400;
        let height = 800;
        let scaleX = Math.range(Stage.width, 0, width, 0, 1);
        let scaleY = Math.range(Stage.height, 0, height, 0, 1);
        _this.ui.scale = Math.min(scaleX, scaleY);
        _this.ui.x = Stage.width / 2 - _this.ui.scale * width * 0.5;
        _this.ui.y = Stage.height / 2 - _this.ui.scale * height * 0.5 + 40;
        _this.globe.x = width * 0.5 - _this.globe.width / 2;
        _this.globe.y = height * 0.39 - _this.globe.height / 2;
        _this.globe.scale = 0.5;
        _this.globe.alpha = 1;
        _this.arrow1.x = width * 0.5;
        _this.arrow1.y = height * 0.25;
        _this.arrow1.rotation = -90;
        _this.arrow1.scale = 0.5;
        _this.arrow2.x = _this.arrow1.x;
        _this.arrow2.y = height * 0.45;
        _this.arrow2.rotation = _this.arrow1.rotation;
        _this.arrow2.scale = _this.arrow1.scale;
        _this.star1.x = width * 0.5 - Math.max(width * 0.1, 85) - _this.star1.width / 2 - 10;
        _this.star1.y = height * 0.45 - _this.star1.height / 2 - 238;
        _this.star2.x = width * 0.5 + Math.max(width * 0.1, 85) - _this.star2.width / 2 + 10;
        _this.star2.y = height * 0.45 - _this.star2.height / 2 - 238;
        _this.contact.x = width * 0.5;
        _this.contact.y = height * 0.45 - 245;
        _this.nyc.x = width * 0.5 + 5;
        _this.nyc.y = height * 0.4 - 58;
        _this.nyc.scale = 0.85;
        _this.nyc.alpha = 0.9;
        _this.lax.x = width * 0.5 + 5;
        _this.lax.y = height * 0.27 - 58;
        _this.lax.scale = 0.85;
        _this.lax.alpha = 0.9;
        _this.ams.x = width * 0.5 + 5;
        _this.ams.y = height * 0.53 - 58;
        _this.ams.scale = 0.85;
        _this.ams.alpha = 0.9;
        await _this.wait(_ => _this.email.dimensions.width);
        await _this.wait(_ => _this.subscribe.dimensions.width);
        await _this.wait(_ => _this.privacy.dimensions.width);
        await _this.wait(_ => _this.careers.dimensions.width);
        _this.email.x = width * 0.5 + 2;
        _this.email.y = height * 0.5 + 100;
        _this.subscribe.x = width * 0.5 - _this.subscribe.dimensions.width * 0.5 + 2;
        _this.subscribe.y = _this.email.y + 60;
        _this.privacy.x = width * 0.5 - _this.privacy.dimensions.width * 0.5 + 2;
        _this.privacy.y = _this.subscribe.y + 25;
        _this.careers.x = width * 0.5 - _this.careers.dimensions.width * 0.5 + 2;
        _this.careers.y = _this.privacy.y + 30;
        _this.line1.width = _this.email.dimensions.width;
        _this.line2.width = 0;
        _this.line3.width = 0;
        _this.line4.width = _this.careers.dimensions.width;
        _this.line1.x = width * 0.5 - _this.line1.width * 0.5;
        _this.line1.y = _this.email.y + 20;
        _this.line2.x = width * 0.5 - _this.line2.width * 0.5;
        _this.line2.y = _this.subscribe.y + 17;
        _this.line3.x = width * 0.5 - _this.line3.width * 0.5;
        _this.line3.y = _this.privacy.y + 17;
        _this.line4.x = width * 0.5 - _this.line4.width * 0.5;
        _this.line4.y = _this.careers.y + 17;
        _this.in.x = width * 0.5 - _this.in.width * 0.5;
        _this.in.y = _this.line4.y + 35;
        _this.tw.x = width * 0.5 - _this.tw.width * 0.5 + 50;
        _this.tw.y = _this.line4.y + 35;
        _this.ig.x = width * 0.5 - _this.ig.width * 0.5 - 50;
        _this.ig.y = _this.line4.y + 35;
        _this.sync.alpha = 0;
      } else {
        let width = 1300;
        let height = 500;
        let scaleX = Math.range(Stage.width, 0, width, 0, 1);
        let scaleY = Math.range(Stage.height, 0, height, 0, 1);
        _this.ui.scale = Math.min(scaleX, scaleY);
        _this.ui.scale = Math.min(1.15, _this.ui.scale);
        _this.ui.x = Stage.width / 2 - _this.ui.scale * 0.5 * width;
        _this.ui.y = Stage.height / 2 - _this.ui.scale * 0.5 * height;
        _this.globe.x = width * 0.5 - _this.globe.width / 2;
        _this.globe.y = height * 0.5 - _this.globe.height / 2;
        _this.globe.scale = 0.91;
        _this.globe.alpha = 0.5;
        _this.arrow1.x = width * 0.325 - _this.arrow1.width / 2;
        _this.arrow1.y = height * 0.5 - _this.arrow1.height / 2;
        _this.arrow2.x = width * 0.675 - _this.arrow2.width / 2;
        _this.arrow2.y = height * 0.5 - _this.arrow2.height / 2;
        _this.star1.x = width * 0.44 - _this.star1.width / 2;
        _this.star1.y = height * 0.5 - _this.star1.height / 2 - 203;
        _this.star2.x = width * 0.56 - _this.star2.width / 2;
        _this.star2.y = height * 0.5 - _this.star2.height / 2 - 203;
        _this.contact.x = width * 0.5;
        _this.contact.y = height / 2 - 210;
        _this.lax.x = width * 0.15 + 5;
        _this.lax.y = height / 2 - 58;
        _this.nyc.x = width * 0.5 + 5;
        _this.nyc.y = height / 2 - 58;
        _this.ams.x = width * 0.85 + 5;
        _this.ams.y = height / 2 - 58;
        await _this.wait(_ => _this.ams.dimensions.width);
        await _this.wait(_ => _this.lax.dimensions.width);
        await _this.wait(_ => _this.email.dimensions.width);
        await _this.wait(_ => _this.subscribe.dimensions.width);
        await _this.wait(_ => _this.privacy.dimensions.width);
        await _this.wait(_ => _this.careers.dimensions.width);
        _this.email.x = width / 2;
        _this.email.y = height / 2 + 200;
        _this.ig.x = _this.lax.x - 125;
        _this.ig.y = _this.email.y - 40;
        _this.in.x = _this.ig.x + 50;
        _this.in.y = _this.ig.y + 1;
        _this.tw.x = _this.in.x + 50;
        _this.tw.y = _this.ig.y + 1;
        _this.privacy.x = _this.lax.x - _this.lax.dimensions.width * 0.5;
        _this.privacy.y = _this.ig.y + 65;
        _this.subscribe.x = _this.privacy.x;
        _this.subscribe.y = _this.privacy.y + 30;
        _this.careers.x = _this.privacy.x;
        _this.careers.y = _this.subscribe.y + 30;
        _this.line1.width = _this.email.dimensions.width + 2;
        _this.line1.x = _this.email.x - _this.line1.width * 0.5 - 1;
        _this.line1.y = _this.email.y + 20;
        _this.line2.width = _this.privacy.dimensions.width;
        _this.line2.x = _this.privacy.x;
        _this.line2.y = _this.privacy.y + 15;
        _this.line3.width = _this.subscribe.dimensions.width;
        _this.line3.x = _this.subscribe.x;
        _this.line3.y = _this.subscribe.y + 15;
        _this.line4.width = _this.careers.dimensions.width;
        _this.line4.x = _this.careers.x;
        _this.line4.y = _this.careers.y + 15;
        if (_this.qrcode && _this.qrcode.glui) {
          _this.qrcode.glui.x = _this.ams.x + 10;
          _this.qrcode.glui.y = _this.ig.y - 5;
          _this.qrcode.glui.alpha = 1;
          _this.sync.y = _this.qrcode.glui.y + 108;
          _this.sync.x = _this.qrcode.glui.x + 55;
        }
        _this.sync.alpha = 0.6;
      }
    }
    function replaceRandomLetters(str, numReplacements) {
      let result = str.split("");
      for (let index = 0; index < numReplacements; index++) {
        const randomPos = Math.floor(Math.random() * str.length);
        const randomChar = "01234567890".charAt(Math.floor(Math.random() * 11));
        if (!result[randomPos].includes([" ", "/", "?", ",", "."])) {
          result[randomPos] = randomChar;
        }
      }
      return result.join("");
    }
    if (_this.element) {
      _this.element.onMountedHook = _ => _this.onMounted?.();
    }
    _this.initClass(FragUIHelper, {
      addTo: "GLUI.Stage",
      _type: "UI",
      refName: "ui",
      children: [{
        width: 1000,
        height: 700,
        bg: "assets/images/ui/globe.png",
        _type: "glObject",
        refName: "globe",
        children: []
      }, {
        width: 80,
        height: 80,
        bg: "assets/images/ui/arrow.png",
        _type: "glObject",
        refName: "arrow1",
        children: []
      }, {
        width: 80,
        height: 80,
        bg: "assets/images/ui/arrow.png",
        _type: "glObject",
        refName: "arrow2",
        children: []
      }, {
        width: 16,
        height: 16,
        bg: "assets/images/ui/star.png",
        _type: "glObject",
        refName: "star1",
        children: []
      }, {
        width: 16,
        height: 16,
        bg: "assets/images/ui/star.png",
        _type: "glObject",
        refName: "star2",
        children: []
      }, {
        font: "NBArchitektStd-Light",
        fontSize: 14,
        align: "center",
        letterSpacing: 0.1,
        fontColor: "#ffffff",
        _type: "glText",
        _innerText: "CONTACT US",
        refName: "contact",
        children: []
      }, {
        font: "NBArchitektStd-Light",
        fontSize: 110,
        align: "center",
        letterSpacing: 0.1,
        fontColor: "#ffffff",
        _type: "glText",
        _innerText: "LAX",
        refName: "lax",
        children: []
      }, {
        font: "NBArchitektStd-Light",
        fontSize: 110,
        align: "center",
        letterSpacing: 0.1,
        fontColor: "#ffffff",
        _type: "glText",
        _innerText: "SYD",
        refName: "nyc",
        children: []
      }, {
        font: "NBArchitektStd-Light",
        fontSize: 110,
        align: "center",
        letterSpacing: 0.1,
        fontColor: "#ffffff",
        _type: "glText",
        _innerText: "AMS",
        refName: "ams",
        children: []
      }, {
        font: "NBArchitektStd-Bold",
        fontSize: 11,
        align: "left",
        letterSpacing: 0.1,
        fontColor: "#ffffff",
        _type: "glText",
        _innerText: "Privacy Notice",
        refName: "privacy",
        children: []
      }, {
        font: "NBArchitektStd-Bold",
        fontSize: 11,
        align: "left",
        letterSpacing: 0.1,
        fontColor: "#ffffff",
        _type: "glText",
        _innerText: "Newsletter Signup",
        refName: "subscribe",
        children: []
      }, {
        font: "NBArchitektStd-Bold",
        fontSize: 12,
        align: "left",
        letterSpacing: 0.1,
        fontColor: "#ffffff",
        _type: "glText",
        _innerText: "Careers",
        refName: "careers",
        children: []
      }, {
        font: "NBArchitektStd-Bold",
        fontSize: 15,
        align: "center",
        letterSpacing: 0.1,
        fontColor: "#ffffff",
        _type: "glText",
        _innerText: "HELLO@ACTIVETHEORY.NET",
        refName: "email",
        children: []
      }, {
        font: "NBArchitektStd-Bold",
        fontSize: 9,
        align: "center",
        letterSpacing: 0.02,
        fontColor: "#ffffff",
        _type: "glText",
        _innerText: "[ MOBILE SYNC ]",
        refName: "sync",
        children: []
      }, {
        width: 34,
        height: 34,
        bg: "assets/images/ui/ig.png",
        _type: "glObject",
        refName: "ig",
        children: []
      }, {
        width: 30,
        height: 30,
        bg: "assets/images/ui/in.png",
        _type: "glObject",
        refName: "in",
        children: []
      }, {
        width: 30,
        height: 30,
        bg: "assets/images/ui/tw.png",
        _type: "glObject",
        refName: "tw",
        children: []
      }, {
        width: 276,
        height: 2,
        bg: "#ffffff",
        _type: "glObject",
        refName: "line1",
        children: []
      }, {
        width: 189,
        height: 1,
        bg: "#ffffff",
        _type: "glObject",
        refName: "line2",
        children: []
      }, {
        width: 160,
        height: 1,
        bg: "#ffffff",
        _type: "glObject",
        refName: "line3",
        children: []
      }, {
        width: 160,
        height: 1,
        bg: "#ffffff",
        _type: "glObject",
        refName: "line4",
        children: []
      }]
    });
    _this.ref_MobileSync477 = _this.initClass(MobileSync);
    if (_this.ref_MobileSync477.isFragment) {
      _promises.push(_this.wait(_this.ref_MobileSync477, "__ready"));
    }
    _this.params = _params;
    _this.args = arguments;
    if (_this.parent?.layers) {
      _this.layers = _this.parent.layers;
    }
    if (_this.layout?.getAllLayers) {
      _this.layers = await _this.layout.getAllLayers();
    }
    _this.qrcode = _this.get("MobileSync/qrcode", true);
    if (_this.qrcode && _this.qrcode.glui) {
      _this.qrcode.glui.shader.blending = Shader.ADDITIVE_BLENDING;
      _this.ui.add(_this.qrcode.glui);
    }
    _this.onInit = async function () {
      await _this.initSync(_this.ui.group);
      await _this.initSync(_this.ui);
      _this.set("ready", true);
    };
    _this.ui.alpha = 0;
    _this.ui.hide();
    _this.privacy.line = _this.line2;
    _this.careers.line = _this.line4;
    _this.subscribe.line = _this.line3;
    _this.email.line = _this.line1;
    _this.arrow1.alpha = Device.mobile && Stage.height > Stage.width ? 0 : 1;
    _this.arrow2.alpha = Device.mobile && Stage.height > Stage.width ? 0 : 1;
    GLA11y.registerPage(_this.ui.group, "ContactPage");
    GLA11y.textNode(_this.contact.group, "Contact Us");
    GLA11y.textNode(_this.lax.group, "Los Angeles");
    GLA11y.textNode(_this.nyc.group, "New York City");
    GLA11y.textNode(_this.ams.group, "Amsterdam");
    GLA11y.textNode(_this.privacy.group, "Privacy Notice");
    GLA11y.textNode(_this.subscribe.group, "Newsletter Signup");
    GLA11y.textNode(_this.careers.group, "Careers");
    GLA11y.textNode(_this.email.group, "Email us at hello@activetheory.net");
    GLA11y.objectNode(_this.email, _this.ui.group);
    GLA11y.objectNode(_this.subscribe, _this.ui.group);
    GLA11y.objectNode(_this.privacy, _this.ui.group);
    GLA11y.objectNode(_this.careers, _this.ui.group);
    GLA11y.objectNode(_this.in, _this.ui.group);
    GLA11y.objectNode(_this.tw, _this.ui.group);
    GLA11y.objectNode(_this.ig, _this.ui.group);
    _this.email.interact(hover, _ => window.open("mailto:hello@activetheory.net"), "#");
    _this.subscribe.interact(hover, _ => window.open("https://mailchi.mp/activetheory/newsletter", "_blank"), "#");
    _this.privacy.interact(hover, _ => window.open("https://activetheory.notion.site/privacy", "_blank"), "#");
    _this.careers.interact(hover, _ => window.open("https://jobs.lever.co/activetheory", "_blank"), "#");
    _this.ig.interact(hover, _ => window.open("https://www.instagram.com/activetheory", "_blank"), "#", "Instagram");
    _this.in.interact(hover, _ => window.open("https://www.linkedin.com/company/active-theory/", "_blank"), "#", "Linked in");
    _this.tw.interact(hover, _ => window.open("https://twitter.com/active_theory", "_blank"), "#", "Twitter");
    _this.bind("ViewController/contact", active => {
      updateLayout();
      if (active) {
        _this.ui.show();
        _this.ui.shader.blending = Shader.ADDITIVE_BLENDING;
        _this.ui.tween({
          alpha: 1
        }, 2000, "easeInOutSine");
      } else {
        _this.ui.tween({
          alpha: 0
        }, 1000, "easeOutSine").onComplete(_ => _this.ui.hide());
      }
    });
    _this.onResize(updateLayout);
    _this.startRender(_ => {
      let glitch = Math.smoothStep(0.7, 0.1, _this.ui.alpha);
      _this.nyc.setText(replaceRandomLetters("NYC", glitch * 1));
      _this.lax.setText(replaceRandomLetters("LAX", glitch * 1));
      _this.ams.setText(replaceRandomLetters("AMS", glitch * 1));
      _this.email.setText(replaceRandomLetters("HELLO@ACTIVETHEORY.NET", glitch * 10));
      _this.subscribe.setText(replaceRandomLetters("Newsletter Signup", glitch * 10));
      _this.privacy.setText(replaceRandomLetters("Privacy Notice", glitch * 10));
      _this.contact.setText(replaceRandomLetters("CONTACT US", glitch * 10));
      _this.careers.setText(replaceRandomLetters("Careers", glitch * 10));
    }, 12);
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
Class(function CookieBanner(_params, ...restArgs) {
  const _this = this;
  Inherit(_this, Element);
  Inherit(_this, XComponent);
  _this.fragName = "CookieBanner";
  _this.contexts = "Element";
  _this.params = _params;
  _this.args = arguments;
  this.isFragment = true;
  var _promises = [];
  (async function () {
    if (_this.element) {
      _this.element.onMountedHook = _ => _this.onMounted?.();
    }
    _this.initClass(FragUIHelper, {
      addTo: "Stage",
      _type: "UI",
      refName: "unnamed",
      children: [{
        _type: "div",
        refName: "wrapper",
        children: [{
          _type: "p",
          refName: "text",
          children: []
        }, {
          _type: "div",
          refName: "buttons",
          children: [{
            "aria-label": "Accept Cookies",
            click: "$cookiesAccept",
            _type: "button",
            refName: "accept",
            children: [{
              _type: "p",
              _innerText: "Accept Cookies",
              refName: "textAccept",
              children: []
            }]
          }, {
            "aria-label": "Reject Cookies",
            click: "$cookiesReject",
            _type: "button",
            refName: "reject",
            children: [{
              _type: "p",
              _innerText: "Reject Cookies",
              refName: "textReject",
              children: []
            }]
          }]
        }]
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
    (function initText() {
      let title = "Privacy Notice.";
      let text = document.createTextNode("Our site uses essential cookies and, with your consent, analytics cookies. Details in ");
      let link = document.createElement("a");
      link.text = title;
      link.setAttribute("title", title);
      link.setAttribute("ariaLabel", title);
      link.setAttribute("href", "https://activetheory.notion.site/privacy");
      link.setAttribute("target", "_blank");
      _this.text.div.appendChild(text);
      _this.text.div.appendChild(link);
    })();
    _this.cookiesAccept = _ => {
      CookieNotice.accept();
      _this.set("showCookies", false);
    };
    _this.cookiesReject = _ => {
      CookieNotice.decline();
      _this.set("showCookies", false);
    };
    _this.listen("Global/loadFinished", async _ => {
      _this.bind("showCookies", show => {
        if (show) {
          _this.element.show();
          _this.wrapper.css({
            opacity: 0
          }).tween({
            opacity: 1
          }, 800, "easeOutSine", 200);
        } else {
          _this.wrapper.css({
            opacity: 1
          }).tween({
            opacity: 0
          }, 400, "easeOutSine").onComplete(_ => {
            _this.element.hide();
          });
        }
      });
      await CookieNotice.ready();
      _this.set("showCookies", CookieNotice.displayNotice());
    });
    Dev.expose("resetCookies", _ => CookieNotice.clear());
    _this.element.hide();
    _this.element.goob("\n    width: 100%;\n    height: 100%;\n\n    .wrapper {\n        position: fixed;\n        bottom: 40px;\n        right: 32px;\n        z-index: 999999;\n        cursor: default;\n\n        width: 370px;\n        height: 180px;\n        padding: 16px 28px 32px;\n\n        background-color: rgba(0,0,0,0.5);\n        -webkit-backdrop-filter: blur(4px);\n        backdrop-filter: blur(4px);\n        border: 2px solid rgba(255,255,255,0.3);\n        border-radius: 12px;\n\n        @media (max-width: 768px) {\n            bottom: 0;\n            left: 0;\n            right: 0;\n            width: 100%;\n            border-radius: 12px 12px 0 0;\n        }\n\n        display: flex;\n        flex-direction: column;\n        justify-content: center;\n        align-items: center;\n        gap: 16px;\n    }\n\n    .buttons {\n        width: 100%;\n        display: flex;\n        flex-direction: row;\n        justify-content: center;\n        align-items: center;\n        gap: 12px;\n    }\n\n    p, a {\n        font-family: \"nbarchitekt\", monospace;\n        font-size: 14px;\n        font-weight: 400;\n        line-height: 1.5;\n        margin: 6px 0;\n        white-space: pre-wrap;\n\n        @media (max-width: 768px) {\n            font-size: 14px;\n        }\n    }\n\n    p {\n        color: white;\n    }\n\n    a {\n        color: #c6c6c6;\n        pointer-events: auto;\n        cursor: pointer;\n        font-weight: 700;\n    }\n\n    button {\n        p {\n            font-size: 12px;\n            color: white;\n        }\n        cursor: pointer;\n        padding: 4px 18px;\n        border-radius: 500px;\n        border: 2px solid rgba(255,255,255,0.5);\n        transition: all 0.2s ease-out;\n\n        &:first-of-type {\n            background: #9ca5ff55;\n        }\n\n        &:last-of-type {\n            background: #00000055;\n        }\n\n        @media (hover: hover) {\n            &:hover {\n                box-shadow: 0 1px 6px #ffffff55;\n                p {\n                    font-weight: 700;\n                    text-shadow: #ffffff99 0px 0px 5px;\n                }\n\n                &:first-of-type { background: #9ca5ff22; }\n                &:last-of-type { background: #00000011; }\n            }\n        }\n    }\n    \n");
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
Class(function DragAndDrop(_params, ...restArgs) {
  const _this = this;
  Inherit(_this, Element);
  Inherit(_this, XComponent);
  _this.fragName = "DragAndDrop";
  _this.contexts = "Element";
  _this.params = _params;
  _this.args = arguments;
  this.isFragment = true;
  var _promises = [];
  (async function () {
    if (_this.element) {
      _this.element.onMountedHook = _ => _this.onMounted?.();
    }
    _this.params = _params;
    _this.args = arguments;
    if (_this.parent?.layers) {
      _this.layers = _this.parent.layers;
    }
    if (_this.layout?.getAllLayers) {
      _this.layers = await _this.layout.getAllLayers();
    }
    _this.element.attr("draggable", "true");
    _this.dragEl = _this.element;
    let _dragId;
    let initialized = false;
    function setDragging() {
      _this.set("UIL/Graph/dragging", _this.dragId);
    }
    function removeDragListeners() {
      _this.set("UIL/Graph/dragging", false);
      _this.dragEl.div.removeEventListener("mousedown", setDragging, false);
      window.removeEventListener("mouseup", _this.removeDragListeners, false);
      _this.dropTarget.classList?.().remove("hover");
      _this.dragEl.div.removeEventListener("dragstart", _this.dragStart, false);
      _this.dragEl.div.removeEventListener("dragend", _this.dragEnd, false);
      _this.dropTarget.div.removeEventListener("dragenter", _this.dragEnter);
      _this.dropTarget.div.removeEventListener("dragleave", _this.dragLeave);
      _this.dropTarget.div.removeEventListener("dragover", _this.dragOver);
      _this.dropTarget.div.removeEventListener("drop", _this.drop);
      _this.dragEl?.div?.removeEventListener("mousedown", _this.addDragListeners, false);
    }
    _this.setDragEnabled = function (val) {
      _this.dragEl.attr("draggable", val);
      if (val === false) {
        removeDragListeners();
      }
    };
    _this.setDragElement = function (el) {
      _this.element.div.removeEventListener("mousedown", setDragging, false);
      _this.element.attr("draggable", false);
      _this.dragEl = el;
      _this.dragEl.attr("draggable", true);
    };
    _this.onInit = function () {
      if (_this.dropTarget && !initialized) {
        (function addDragListeners() {
          _this.dragEl.div.addEventListener("mousedown", setDragging, false);
          window.addEventListener("mouseup", _this.removeDragListeners, false);
          if (!_this.element || !_this.dropTarget) {
            return;
          }
          _this.dragEl.div.addEventListener("dragstart", _this.dragStart, false);
          _this.dragEl.div.addEventListener("dragend", _this.dragEnd, false);
          _this.dropTarget.div.addEventListener("dragenter", _this.dragEnter);
          _this.dropTarget.div.addEventListener("dragleave", _this.dragLeave);
          _this.dropTarget.div.addEventListener("dragover", _this.dragOver);
          _this.dropTarget.div.addEventListener("drop", _this.drop);
        })();
        _dragId = _this.data ? _this.data.id : !!_this.id && _this.id;
        initialized = true;
      }
    };
    _this.onRemoveView = function () {
      removeDragListeners();
    };
    _this.bind("UIL/Graph/dragging", isDragging => {});
    _this.dragStart = function (event) {
      event.stopPropagation();
      if (!_dragId) {
        console.warn("No Drag Id is set on Drag and Drop. Set either _this.data.id or _this.id on the class inheriting from DragAndDrop", _this);
      }
      event.dataTransfer.setData("text/plain", _dragId);
      event.dataTransfer.effectAllowed = "move";
      event.dropEffect = "move";
      _this.element.css({
        opacity: 0.4
      });
      _this.onDragStart?.(event);
    };
    _this.dragEnd = function (event) {
      event.stopPropagation();
      _this.onDragEnd?.(event);
      _this.element?.css({
        opacity: 1
      });
    };
    _this.dragEnter = function (event) {
      _this.dropTarget.classList().add("hover");
      _this.onDragEnter?.(event);
    };
    _this.dragLeave = function (event) {
      _this.dropTarget.classList().remove("hover");
      _this.onDragLeave?.(event);
    };
    _this.dragOver = function (event) {
      event.preventDefault();
      event.stopPropagation();
      event.dataTransfer.dropEffect = "move";
      _this.onDragOver?.(event);
    };
    _this.drop = function (event) {
      event.stopPropagation();
      _this.dropTarget.classList().remove("hover");
      _this.onDrop?.(event.dataTransfer.getData("text"));
      return false;
    };
    _this.element.goob("\n    cursor: pointer;\n    .highlight {\n        pointer-events: none;\n    }\n");
    if (Utils.getConstructorName(_this) === "UILGraphGroupChildren") {
      _this.element.goob("\n        .highlight {\n            background: #1aeade !important;\n        }\n    ");
    }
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
Class(function FloorShader(_mesh, _shader, _input, _group) {
  const _this = this;
  Inherit(_this, Component);
  Inherit(_this, XComponent);
  _this.fragName = "FloorShader";
  _this.contexts = "Component";
  _this.mesh = _mesh;
  _this.shader = _shader;
  _this.uilInput = _input;
  _this.uilFolder = _group;
  if (_this.uilFolder?.addButton) {
    let a = _this.uilFolder;
    _this.uilFolder = _this.uilInput;
    _this.uilInput = a;
  }
  this.isFragment = true;
  var _promises = [];
  (async function () {
    if (_this.element) {
      _this.element.onMountedHook = _ => _this.onMounted?.();
    }
    _this.mesh = _mesh;
    _this.shader = _shader;
    _this.uilInput = _input;
    _this.uilFolder = _group;
    if (_this.uilFolder?.addButton) {
      let a = _this.uilFolder;
      _this.uilFolder = _this.uilInput;
      _this.uilInput = a;
    }
    function updateGlassShader(obj) {
      obj.shader = _this.createFragment(Shader, "GlassReflection", {
        transparent: true
      });
    }
    if (_this.parent?.layers) {
      _this.layers = _this.parent.layers;
    }
    if (_this.layout?.getAllLayers) {
      _this.layers = await _this.layout.getAllLayers();
    }
    fbr(_this.shader);
    _this.shader.addUniforms({
      uDistortStrength: {
        value: 1
      },
      uMirrorStrength: {
        value: 1
      },
      uRUVOffset: {
        value: new Vector2()
      },
      uRUVScale: {
        value: 1
      }
    });
    _this.normal = new Vector3(0, 1, 0);
    _this.onInit = async _ => {
      await _this.waitLayers();
      for (let key in _this.layers) {
        if (key != "floor" && key != "arealight" && key != "camera" && key != "floaters" && _this.layers[key].clone) {
          let obj = await _this.mirror.add(_this.layers[key]);
          if (key == "glass") {
            updateGlassShader(obj);
          }
        }
      }
      _this.mirror.start();
    };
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
    _this.mirror = _this.initClass(FX.Mirror, AppState.createLocal({
      mesh: _this.mesh,
      normal: _this.normal,
      size: 1280
    }, true));
    if (_this.mirror.isFragment) {
      _promises.push(_this.wait(_this.mirror, "__ready"));
    }
    _promises = null;
    _this.flag?.("__ready", true);
    _this.onInit?.();
  })();
});
Class(function Footer(_params, ...restArgs) {
  const _this = this;
  Inherit(_this, FragFXScene, "Footer");
  Inherit(_this, XComponent);
  _this.fragName = "Footer";
  _this.contexts = "FragFXScene, \"Footer\"";
  _this.params = _params;
  _this.args = arguments;
  this.isFragment = true;
  var _promises = [];
  (async function () {
    if (_this.element) {
      _this.element.onMountedHook = _ => _this.onMounted?.();
    }
    _this._initFXScene(World.NUKE, null, {
      format: undefined,
      type: undefined,
      minFilter: undefined,
      magFilter: undefined,
      multiRenderTarget: undefined,
      mipmaps: undefined,
      screenQuad: undefined,
      vrMode: undefined,
      multisample: undefined,
      samplesAmount: undefined
    });
    _this.refractionLayer = _this.initClass(FXLayer, AppState.createLocal({
      name: "FooterRefraction"
    }, true));
    if (_this.refractionLayer.isFragment) {
      _promises.push(_this.wait(_this.refractionLayer, "__ready"));
    }
    _this.refraction = _this.initClass(SnapshotFrame, AppState.createLocal({
      texture: _this.refractionLayer
    }, true));
    if (_this.refraction.isFragment) {
      _promises.push(_this.wait(_this.refraction, "__ready"));
    }
    (_this.nuke || World.NUKE).paused = true;
    _this.params = _params;
    _this.args = arguments;
    if (_this.parent?.layers) {
      _this.layers = _this.parent.layers;
    }
    if (_this.layout?.getAllLayers) {
      _this.layers = await _this.layout.getAllLayers();
    }
    _this.camera = _this.layers.camera;
    _this.uniforms = {
      uRGBStrength: {
        value: 1
      },
      uVolumetricStrength: {
        value: 1
      },
      uContrast: {
        value: new Vector2(1, 1)
      }
    };
    _this.set("pane", _this.layers.pane);
    _this.set("camera", _this.layers.camera);
    _this.layers.camera.lock();
    let tweenTimeline = _this.createFragment(TweenTimeline);
    let rotation = 0;
    let baseRotation = Math.radians(130);
    let delta = new Vector2();
    let zero = new Vector2();
    _this.startRender(_ => {
      if (_this.scrollProgress == null) {
        return;
      }
      let progress = 1 - _this.scrollProgress;
      tweenTimeline.elapsed = _this.scrollProgress;
      tweenTimeline.update();
      _this.layers.camera.group.position.y = Math.range(_this.scrollProgress, 0, 1, 26, -20);
      _this.layers.camera.group.position.z = Device.mobile.phone ? 10 : 0;
      _this.layers.camera.group.position.z -= _this.scrollProgress * 5;
      if (!_this.layers.particles.layers) {
        return;
      }
      delta.lerp(Mouse.down ? Mouse.delta : zero, 0.07);
      rotation += delta.x * (Device.mobile ? 0.0075 : 0.0025);
      let scrollTarget = Math.radians(180) + Math.radians(progress * 180);
      _this.layers.particles.layers.particles.group.rotation.y = baseRotation + -(rotation + scrollTarget);
      _this.layers.particles.layers.particles.shader.uniforms.uScroll.value = progress;
      _this.layers.particles.layers.logo.position.y = Math.range(progress, 0, 1, 32, -12) + 10;
      _this.layers.particles.layers.logo.rotation.y = Math.radians(90) + (rotation + scrollTarget) * 2;
      _this.layers.particles.layers.logo.rotation.x = Math.radians(180);
      _this.layers.particles.layers.particles.shader.uniforms.uLogoPos.value.copy(_this.layers.particles.layers.logo.position);
      _this.layers.particles.layers.particles.shader.uniforms.uLogoPos.value.y *= -1;
      _this.layers.particles.layers.particles.shader.uniforms.uLogoPos.value.y += 22;
      _this.layers.particles.layers.column.position.y = _this.layers.particles.layers.logo.position.y - 10;
      _this.layers.particles.layers.column.rotation.y = _this.layers.particles.layers.logo.rotation.y * 1;
      _this.layers.particles.layers.column2.position.y = _this.layers.particles.layers.logo.position.y - 10;
      _this.layers.particles.layers.column2.rotation.y = _this.layers.particles.layers.logo.rotation.y * 1;
      _this.layers.particles.layers.logo.shader.uniforms.tRefraction.value = _this.refraction;
      _this.layers.particles.layers.logo.shader.uniforms.uFooter.value = 1;
      _this.layers.particles.layers.column.shader.uniforms.tRefraction.value = _this.refraction;
      _this.layers.particles.layers.column2.shader.uniforms.tRefraction.value = _this.refraction;
      _this.set("rotationV", _this.layers.particles.layers.particles.group.rotation.y);
    });
    _this.onInit = async _ => {
      await _this.layers.particles.layout.getAllLayers();
      _this.layers.particles.layers.video.rotation.z = Math.radians(180);
      _this.layers.particles.layers.video.position.y += 1;
      _this.layers.particles.layers.video.shader.uniforms.uAlpha.value = 0.5;
      _this.layers.particles.layers.column.shader.uniforms.uAlpha.value = 0.6;
      _this.layers.particles.layers.column2.shader.uniforms.uAlpha.value = 0.6;
      _this.volumetricLight.addLight(_this.layers.particles.layers.logo);
    };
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
    _this.composite = _this.initClass(NukePass, AppState.createLocal({
      shader: "HomeComposite",
      uniforms: _this.uniforms
    }, true));
    if (_this.composite.isFragment) {
      _promises.push(_this.wait(_this.composite, "__ready"));
    }
    if (_this.nuke) {
      _this.composite.texture = _this.nuke.rttBuffer;
    }
    _this.volumetricLight = _this.initClass(FX.VolumetricLight, AppState.createLocal({
      unique: "home",
      nuke: _this.nuke,
      resolution: 0.1,
      enabled: Tests.volumetricLight()
    }, true));
    if (_this.volumetricLight.isFragment) {
      _promises.push(_this.wait(_this.volumetricLight, "__ready"));
    }
    if (_this.volumetricLight.uniforms) {
      _this.composite.addUniforms(_this.volumetricLight.uniforms);
    }
    if (_this.composite.upload || _this.composite.pass) {
      (_this.nuke || World.NUKE).add(_this.composite.pass instanceof NukePass ? _this.composite.pass : _this.composite);
      ShaderUIL.add(_this.composite.pass instanceof NukePass ? _this.composite.pass : _this.composite);
    }
    (_this.nuke || World.NUKE).paused = false;
    _this.initClass(StateInitializer, TubesInteraction, "tubes", {
      scene: "#x#_this.scene#x#",
      camera: "_this.camera",
      refraction: "_this.refraction"
    }, {
      init: "#x#Tests.interactiveTubes()#x#"
    });
    _promises = null;
    _this.flag?.("__ready", true);
    _this.onInit?.();
  })();
});
Class(function HexagonGrid(_input, _group) {
  const _this = this;
  Inherit(_this, Object3D);
  Inherit(_this, XComponent);
  _this.fragName = "HexagonGrid";
  _this.contexts = "Object3D";
  _this.uilInput = _input;
  _this.uilFolder = _group;
  this.isFragment = true;
  var _promises = [];
  (async function () {
    if (_this.element) {
      _this.element.onMountedHook = _ => _this.onMounted?.();
    }
    _this.mouseFluid = _this.initClass(MouseFluid);
    if (_this.mouseFluid.isFragment) {
      _promises.push(_this.wait(_this.mouseFluid, "__ready"));
    }
    _this.batch = _this.initClass(MeshBatch);
    if (_this.batch.isFragment) {
      _promises.push(_this.wait(_this.batch, "__ready"));
    }
    _this.uilInput = _input;
    _this.uilFolder = _group;
    if (_this.parent?.layers) {
      _this.layers = _this.parent.layers;
    }
    if (_this.layout?.getAllLayers) {
      _this.layers = await _this.layout.getAllLayers();
    }
    const WIDTH = Math.floor(16 / 9 * 25);
    var _hold = {
      value: 0,
      v1: 0,
      v2: 0
    };
    var _time = {
      value: 0,
      v: 0
    };
    _this.shaderUniforms = {
      tBaseColor: {
        value: Utils3D.getRepeatTexture("assets/images/pbr/damaged_road_basecolor.png"),
        getTexture: Utils3D.getRepeatTexture
      },
      tMRO: {
        value: Utils3D.getRepeatTexture("assets/images/pbr/damaged_road_mro.png"),
        getTexture: Utils3D.getRepeatTexture
      },
      tNormal: {
        value: Utils3D.getRepeatTexture("assets/images/pbr/damaged_road_normal.png"),
        getTexture: Utils3D.getRepeatTexture
      },
      tEnvDiffuse: {
        value: Utils3D.getRepeatTexture("assets/images/pbr/corsica_beach-diffuse-RGBM.png"),
        premultiplyAlpha: false
      },
      tEnvSpecular: {
        value: Utils3D.getRepeatTexture("assets/images/pbr/corsica_beach-specular-RGBM.png"),
        premultiplyAlpha: false
      },
      tLightmap: {
        value: null,
        premultiplyAlpha: false
      },
      tLUT: {
        value: Utils3D.getLookupTexture("assets/images/pbr/lut.png"),
        ignoreUIL: true
      },
      tVideo: {
        value: Utils3D.getTexture("assets/images/lab.gif")
      },
      uTint: {
        value: new Color("#FFFFFF")
      },
      uTiling: {
        value: new Vector2(1, 1)
      },
      uOffset: {
        value: new Vector2(0, 0)
      },
      uMRON: {
        value: new Vector4(1, 0.4, 0.5, 0.04)
      },
      uEnv: {
        value: new Vector2(1, 0)
      },
      uEnvRotation: {
        value: 0
      },
      uScroll: {
        value: 0
      },
      uVisible: {
        value: 1
      },
      uHold: _hold,
      uTime: _time,
      uRotation: {
        value: 0
      },
      uUVScale: {
        value: new Vector2(1, 1)
      },
      uParams: {
        value: new Vector4(1, 1, 1, 1)
      },
      uFogColor: {
        value: new Color()
      },
      uUseLightmap: {
        value: 0
      },
      uHDR: {
        value: 1
      },
      uUseTonemapping: {
        value: 1,
        ignoreUIL: true
      },
      uUseLinearOutput: {
        value: 0,
        ignoreUIL: true
      }
    };
    _this.group.add(_this.batch.group);
    (async function initGrid() {
      await _this.wait(_ => !!_this.shader);
      ShaderUIL.add(_this.shader, _this.uilFolder);
      const hexagonWidth = Math.sqrt(3) * 0.08;
      await _this.mouseFluid.applyTo(_this.shader);
      let geometry = await GeomThread.loadGeometry("assets/geometry/hexgrid/hexagon_gem.bin");
      for (let index = 0; index < 25; index++) {
        for (let j = 0; j < WIDTH; j++) {
          let side = 0;
          if (index == 0) {
            side = 1;
          } else if (index == 24) {
            side = 3;
          } else if (j == 0 && index % 2 == 0) {
            side = 4;
          } else if (j == WIDTH - 1 && index % 2 != 0) {
            side = 2;
          }
          if (index == 0 && j == 0 || index == 24 && j == 0) {
            side = 5;
          }
          let mesh = new Mesh(geometry, _this.shader);
          mesh.attributes = {
            side: side
          };
          mesh.position.x = hexagonWidth * j - hexagonWidth * WIDTH * 0.5;
          mesh.position.x += hexagonWidth * 0.5 * (index % 2);
          mesh.position.y = index * 0.12 - 1.5 + 0.06;
          mesh.scale.setScalar(0.08);
          _this.batch.add(mesh);
        }
      }
    })();
    Scroll.createUnlimited();
    var _hoverV = 0;
    var _timeV = 0;
    let root = _this.findParent("CleanRoom");
    _this.startRender(_ => {
      _hold.v1 = Mouse.down ? 1 : 0;
      _hold.v2 = Math.lerp(_hold.v1, _hold.v2, 0.03);
      _hold.value = Math.lerp(_hold.v2, _hold.value, 0.03);
      Math.abs(_hold.v1 - _hold.value);
      _this.group.rotation.z = Stage.width > Stage.height ? 0 : Math.radians(90);
      if (root.scrollProgress) {
        _this.shader.uniforms.uScroll.value = root.scrollProgress;
      }
      _this.shader.set("uRotation", _this.group.rotation.z);
      _this.shader.uniforms.uUVScale.value.x = Stage.width > Stage.height ? 1 : 2;
      _this.group.scale.x = Stage.width > Stage.height ? 0.75 : 0.32;
      _this.group.scale.y = Stage.width > Stage.height ? 0.6 : 0.4;
      _timeV += Render.HZ_MULTIPLIER * 0.025;
      _hoverV = Math.lerp(Global.LOGO_HOVERED ? 1 : 0, _hoverV, 0.025);
      _time.value = _hoverV * 2 + _timeV;
    });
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
    _this.shader = _this.initClass(Shader, AppState.createLocal({
      name: "PhysicalShader",
      uniforms: _this.shaderUniforms
    }, true));
    if (_this.shader.isFragment) {
      _promises.push(_this.wait(_this.shader, "__ready"));
    }
    _promises = null;
    _this.flag?.("__ready", true);
    _this.onInit?.();
  })();
});
Class(function Home(_params, ...restArgs) {
  const _this = this;
  Inherit(_this, FragFXScene, "Home");
  Inherit(_this, XComponent);
  _this.fragName = "Home";
  _this.contexts = "FragFXScene, \"Home\"";
  _this.params = _params;
  _this.args = arguments;
  this.isFragment = true;
  var _promises = [];
  (async function () {
    if (_this.element) {
      _this.element.onMountedHook = _ => _this.onMounted?.();
    }
    _this._initFXScene(World.NUKE, null, {
      format: undefined,
      type: undefined,
      minFilter: undefined,
      magFilter: undefined,
      multiRenderTarget: undefined,
      mipmaps: undefined,
      screenQuad: undefined,
      vrMode: undefined,
      multisample: undefined,
      samplesAmount: undefined
    });
    _this.refractionLayer = _this.initClass(FXLayer, AppState.createLocal({
      name: "HomeRefraction"
    }, true));
    if (_this.refractionLayer.isFragment) {
      _promises.push(_this.wait(_this.refractionLayer, "__ready"));
    }
    _this.refraction = _this.initClass(SnapshotFrame, AppState.createLocal({
      texture: _this.refractionLayer
    }, true));
    if (_this.refraction.isFragment) {
      _promises.push(_this.wait(_this.refraction, "__ready"));
    }
    (_this.nuke || World.NUKE).paused = true;
    _this.params = _params;
    _this.args = arguments;
    if (_this.parent?.layers) {
      _this.layers = _this.parent.layers;
    }
    if (_this.layout?.getAllLayers) {
      _this.layers = await _this.layout.getAllLayers();
    }
    _this.camera = _this.layers.camera;
    _this.uniforms = {
      uRGBStrength: {
        value: 1
      },
      uVolumetricStrength: {
        value: 1
      },
      uContrast: {
        value: new Vector2(1, 1)
      }
    };
    _this.set("pane", _this.layers.pane);
    _this.set("camera", _this.layers.camera);
    _this.set("refraction", _this.refraction);
    _this.layers.camera.lock();
    let tweenTimeline = _this.createFragment(TweenTimeline);
    let rotation = 0;
    let baseRotation = Math.radians(-20);
    let delta = new Vector2();
    let zero = new Vector2();
    _this.layers.scroll.text.alpha = 0;
    _this.listen("Global/loadFinished", async _ => {
      if (!_this.layers.scroll.out) {
        tween(_this.layers.scroll.text, {
          alpha: 0.6
        }, 5000, "easeInOutSine", 5000);
      }
    });
    _this.startRender(_ => {
      if (_this.scrollProgress == null) {
        return;
      }
      let visibleV = _this.get("ViewController/visibleV");
      tweenTimeline.elapsed = _this.scrollProgress;
      tweenTimeline.update();
      _this.layers.camera.group.position.y = Math.range(_this.scrollProgress, 0, 1, 40, Device.mobile.phone ? -11 : -7);
      _this.layers.camera.group.position.z = Math.range(visibleV, 0, 1, -30, 5);
      _this.layers.camera.group.position.z -= (1 - _this.scrollProgress) * 15;
      if (Device.mobile.phone) {
        _this.layers.camera.group.position.z += 5;
      }
      _this.layers.camera.position.y = Math.range(_this.scrollProgress, 0, 1, 4.5, Device.mobile.phone ? 1 : 2.5);
      if (_this.scrollProgress > 0.2) {
        (function animateOutScrollText() {
          if (!_this.layers.scroll.out) {
            _this.layers.scroll.out = true;
            tween(_this.layers.scroll.text, {
              alpha: 0
            }, 500, "easeOutSine");
          }
        })();
      }
      if (!_this.layers.particles.layers) {
        return;
      }
      let scrollTarget = Math.radians(90) - Math.radians(_this.scrollProgress * 190);
      delta.lerp(Mouse.down ? Mouse.delta : zero, 0.07);
      rotation += delta.x * (Device.mobile ? 0.0075 : 0.0025);
      _this.layers.particles.layers.particles.group.rotation.y = baseRotation + rotation + scrollTarget;
      _this.layers.particles.layers.particles.shader.uniforms.uScroll.value = _this.scrollProgress;
      _this.layers.particles.layers.particles.shader.uniforms.uVisible.value = Math.smoothStep(0, 0.92, visibleV);
      if (Mouse.down) {
        _this.layers.particles.layers.particles.shader.uniforms.uPulse.value = 0;
      }
      _this.layers.particles.layers.particles.shader.uniforms.uPulse.value += 0.001;
      _this.layers.particles.layers.logo.position.y = _this.layers.camera.group.position.y + 4.5 - (1 - visibleV) * 0.6;
      _this.layers.particles.layers.logo.rotation.y = Math.radians(270) + (rotation + scrollTarget) * 2 + Math.radians(210) * Math.pow(1 - visibleV, 1.2);
      _this.layers.particles.layers.logo.shader.uniforms.uVisible.value = Math.smoothStep(0.5, 1, visibleV);
      _this.layers.particles.layers.particles.shader.uniforms.uLogoPos.value.copy(_this.layers.particles.layers.logo.position);
      _this.layers.particles.layers.particles.shader.uniforms.uLogoPos.value.x += 1;
      _this.layers.particles.layers.particles.shader.uniforms.uLogoPos.value.z += 2;
      _this.layers.particles.layers.column.position.y = _this.layers.particles.layers.logo.position.y - 10;
      _this.layers.particles.layers.column.rotation.y = _this.layers.particles.layers.logo.rotation.y * 1;
      _this.layers.particles.layers.column.shader.uniforms.uVisible.value = Math.smoothStep(0.5, 1, visibleV);
      _this.layers.particles.layers.column2.position.y = _this.layers.particles.layers.logo.position.y - 10;
      _this.layers.particles.layers.column2.rotation.y = _this.layers.particles.layers.logo.rotation.y * 1;
      _this.layers.particles.layers.column2.shader.uniforms.uVisible.value = Math.smoothStep(0.5, 1, visibleV);
      _this.layers.particles.layers.logo.shader.uniforms.tRefraction.value = _this.refraction;
      _this.layers.particles.layers.column.shader.uniforms.tRefraction.value = _this.refraction;
      _this.layers.particles.layers.column2.shader.uniforms.tRefraction.value = _this.refraction;
      _this.set("rotationV", _this.layers.particles.layers.particles.group.rotation.y);
    });
    _this.onInit = async _ => {
      await _this.layers.particles.layout.getAllLayers();
      _this.volumetricLight.addLight(_this.layers.particles.layers.logo);
    };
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
    _this.composite = _this.initClass(NukePass, AppState.createLocal({
      shader: "HomeComposite",
      uniforms: _this.uniforms
    }, true));
    if (_this.composite.isFragment) {
      _promises.push(_this.wait(_this.composite, "__ready"));
    }
    if (_this.nuke) {
      _this.composite.texture = _this.nuke.rttBuffer;
    }
    _this.volumetricLight = _this.initClass(FX.VolumetricLight, AppState.createLocal({
      unique: "home",
      nuke: _this.nuke,
      dpr: 0.2,
      enabled: Tests.volumetricLight()
    }, true));
    if (_this.volumetricLight.isFragment) {
      _promises.push(_this.wait(_this.volumetricLight, "__ready"));
    }
    if (_this.volumetricLight.uniforms) {
      _this.composite.addUniforms(_this.volumetricLight.uniforms);
    }
    if (_this.composite.upload || _this.composite.pass) {
      (_this.nuke || World.NUKE).add(_this.composite.pass instanceof NukePass ? _this.composite.pass : _this.composite);
      ShaderUIL.add(_this.composite.pass instanceof NukePass ? _this.composite.pass : _this.composite);
    }
    (_this.nuke || World.NUKE).paused = false;
    _this.initClass(StateInitializer, TubesInteraction, "tubes", {
      scene: "#x#_this.scene#x#",
      camera: "_this.camera",
      refraction: "_this.refraction"
    }, {
      init: "#x#Tests.interactiveTubes()#x#"
    });
    _promises = null;
    _this.flag?.("__ready", true);
    _this.onInit?.();
  })();
});
Class(function HomeColumnShader(_mesh, _shader, _input, _group) {
  const _this = this;
  Inherit(_this, Component);
  Inherit(_this, XComponent);
  _this.fragName = "HomeColumnShader";
  _this.contexts = "Component";
  _this.mesh = _mesh;
  _this.shader = _shader;
  _this.uilInput = _input;
  _this.uilFolder = _group;
  if (_this.uilFolder?.addButton) {
    let a = _this.uilFolder;
    _this.uilFolder = _this.uilInput;
    _this.uilInput = a;
  }
  this.isFragment = true;
  var _promises = [];
  (async function () {
    if (_this.element) {
      _this.element.onMountedHook = _ => _this.onMounted?.();
    }
    _this.mesh = _mesh;
    _this.shader = _shader;
    _this.uilInput = _input;
    _this.uilFolder = _group;
    if (_this.uilFolder?.addButton) {
      let a = _this.uilFolder;
      _this.uilFolder = _this.uilInput;
      _this.uilInput = a;
    }
    if (_this.parent?.layers) {
      _this.layers = _this.parent.layers;
    }
    if (_this.layout?.getAllLayers) {
      _this.layers = await _this.layout.getAllLayers();
    }
    fbr(_this.shader);
    _this.shader.addUniforms({
      tMap: {
        value: Utils3D.getTexture("assets/images/room/matcap-test.jpg"),
        getTexture: Utils3D.getRepeatTexture
      },
      tRefraction: {
        value: null,
        getTexture: Utils3D.getRepeatTexture
      },
      tVideo: {
        value: null,
        getTexture: Utils3D.getRepeatTexture
      },
      uVisible: {
        value: 1
      },
      uOffset: {
        value: 0
      },
      uDirection: {
        value: 1
      },
      uAlpha: {
        value: 1
      },
      transparent: true
    });
    _this.onInit = async _ => {
      let video = await _this.get("ViewController/video");
      _this.shader.uniforms.tVideo = video.uniform;
    };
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
Class(function HomeLogoShader(_mesh, _shader, _input, _group) {
  const _this = this;
  Inherit(_this, Component);
  Inherit(_this, XComponent);
  _this.fragName = "HomeLogoShader";
  _this.contexts = "Component";
  _this.mesh = _mesh;
  _this.shader = _shader;
  _this.uilInput = _input;
  _this.uilFolder = _group;
  if (_this.uilFolder?.addButton) {
    let a = _this.uilFolder;
    _this.uilFolder = _this.uilInput;
    _this.uilInput = a;
  }
  this.isFragment = true;
  var _promises = [];
  (async function () {
    if (_this.element) {
      _this.element.onMountedHook = _ => _this.onMounted?.();
    }
    _this.mesh = _mesh;
    _this.shader = _shader;
    _this.uilInput = _input;
    _this.uilFolder = _group;
    if (_this.uilFolder?.addButton) {
      let a = _this.uilFolder;
      _this.uilFolder = _this.uilInput;
      _this.uilInput = a;
    }
    if (_this.parent?.layers) {
      _this.layers = _this.parent.layers;
    }
    if (_this.layout?.getAllLayers) {
      _this.layers = await _this.layout.getAllLayers();
    }
    fbr(_this.shader);
    _this.shader.addUniforms({
      tMap: {
        value: Utils3D.getTexture("assets/images/room/matcap-test.jpg"),
        getTexture: Utils3D.getRepeatTexture
      },
      tRefraction: {
        value: null,
        getTexture: Utils3D.getRepeatTexture
      },
      tVideo: {
        value: null,
        getTexture: Utils3D.getRepeatTexture
      },
      tNormal: {
        value: null,
        getTexture: Utils3D.getRepeatTexture
      },
      uVisible: {
        value: 0
      },
      uFooter: {
        value: 0
      },
      uAlpha: {
        value: 1
      },
      uPhone: {
        value: Device.mobile.phone ? 1 : 0
      },
      uScrollDelta: {
        value: 0
      },
      uNormalScale: {
        value: 1
      },
      transparent: true
    });
    _this.onInit = async _ => {
      let video = await _this.get("ViewController/video");
      _this.shader.uniforms.tVideo = video.uniform;
    };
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
Class(function JellyInstancer(_mesh, _shader, _input, _group) {
  const _this = this;
  Inherit(_this, Component);
  Inherit(_this, Object3D);
  Inherit(_this, XComponent);
  _this.fragName = "JellyInstancer";
  _this.contexts = "Component,Object3D";
  _this.mesh = _mesh;
  _this.shader = _shader;
  _this.uilInput = _input;
  _this.uilFolder = _group;
  if (_this.uilFolder?.addButton) {
    let a = _this.uilFolder;
    _this.uilFolder = _this.uilInput;
    _this.uilInput = a;
  }
  this.isFragment = true;
  var _promises = [];
  (async function () {
    if (_this.element) {
      _this.element.onMountedHook = _ => _this.onMounted?.();
    }
    _this.mesh = _mesh;
    _this.shader = _shader;
    _this.uilInput = _input;
    _this.uilFolder = _group;
    if (_this.uilFolder?.addButton) {
      let a = _this.uilFolder;
      _this.uilFolder = _this.uilInput;
      _this.uilInput = a;
    }
    if (_this.parent?.layers) {
      _this.layers = _this.parent.layers;
    }
    if (_this.layout?.getAllLayers) {
      _this.layers = await _this.layout.getAllLayers();
    }
    if (Tests.hideChain()) {
      _this.mesh.visible = false;
      return;
    }
    let meshes = [];
    let batch = _this.createFragment(MeshBatch);
    for (let index = 0; index < 4; index++) {
      let mesh = _this.mesh.clone();
      reset(mesh);
      mesh.position.y += Math.range(index, 0, 4, 30, -30);
      mesh.frustumCulled = false;
      batch.add(mesh);
      meshes.push(mesh);
    }
    function reset(mesh) {
      mesh.position.x = Utils.headsTails(-1, 1) * Math.random(4, 12);
      mesh.position.z = Utils.headsTails(-1, 1) * Math.random(4, 12);
      mesh.position.y = Math.random(-10, -12);
      mesh.scale.setScalar(Math.random(1.5, 3, 3));
      mesh.scale.y *= 1.5;
    }
    batch.frustumCulled = false;
    _this.mesh.visible = false;
    let root1 = _this.findParent("Home");
    let root2 = _this.findParent("Footer");
    _this.startRender(_ => {
      _this.group.position.copy(_this.mesh.position);
      let root = root1 || root2;
      if (root && root.scrollProgress != null) {
        batch.group.rotation.y = -root.scrollProgress * Math.radians(360) * 0.6 - Render.TIME * 0.00003;
        meshes.forEach((mesh, i) => {
          mesh.shader.uniforms.uScroll.value = root.scrollProgress;
          if (root2) {
            mesh.shader.uniforms.uDirection.value = 0;
          }
          mesh.position.y += 0.01;
          if (mesh.position.y > 60) {
            reset(mesh);
          }
          mesh.rotation.y = Math.radians(90) * i - root.scrollProgress * Math.radians(360) * 2 - Render.TIME * 0.0005;
        });
      }
    });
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
Class(function JellyShader(_mesh, _shader, _input, _group) {
  const _this = this;
  Inherit(_this, Component);
  Inherit(_this, XComponent);
  _this.fragName = "JellyShader";
  _this.contexts = "Component";
  _this.mesh = _mesh;
  _this.shader = _shader;
  _this.uilInput = _input;
  _this.uilFolder = _group;
  if (_this.uilFolder?.addButton) {
    let a = _this.uilFolder;
    _this.uilFolder = _this.uilInput;
    _this.uilInput = a;
  }
  this.isFragment = true;
  var _promises = [];
  (async function () {
    if (_this.element) {
      _this.element.onMountedHook = _ => _this.onMounted?.();
    }
    _this.mesh = _mesh;
    _this.shader = _shader;
    _this.uilInput = _input;
    _this.uilFolder = _group;
    if (_this.uilFolder?.addButton) {
      let a = _this.uilFolder;
      _this.uilFolder = _this.uilInput;
      _this.uilInput = a;
    }
    if (_this.parent?.layers) {
      _this.layers = _this.parent.layers;
    }
    if (_this.layout?.getAllLayers) {
      _this.layers = await _this.layout.getAllLayers();
    }
    fbr(_this.shader);
    _this.shader.addUniforms({
      tRefraction: {
        value: null
      },
      tVideo: {
        value: null
      },
      uScroll: {
        value: 0
      },
      uDirection: {
        value: 1
      },
      uMouse: {
        value: new Vector2()
      },
      uReflection: {
        value: new Vector2(1, 1)
      }
    });
    _this.onInit = async _ => {
      let refraction = await _this.get("Home/refraction");
      _this.shader.set("tRefraction", refraction);
      let video = await _this.get("ViewController/video");
      _this.shader.uniforms.tVideo = video.uniform;
    };
    _this.startRender(_ => {
      _this.shader.uniforms.uMouse.value.lerp(Mouse.tilt, 0.1);
    });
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
Class(function LoaderGLUI(_params, ...restArgs) {
  const _this = this;
  Inherit(_this, GLUIElement);
  Inherit(_this, XComponent);
  _this.fragName = "LoaderGLUI";
  _this.contexts = "GLUIElement";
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
      _type: "UI",
      refName: "ui",
      children: [{
        width: 1000,
        height: 1000,
        bg: "#0000ff",
        _type: "glObject",
        refName: "visual",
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
    let bgShader = _this.createFragment(Shader, "LoaderBGShader", {
      uColor: {
        value: new Color("#111111")
      },
      uBottom: {
        value: 0
      },
      uProgress: {
        value: 0
      },
      uBars: {
        value: Device.mobile.phone ? 24 : 20
      },
      uVisible: {
        value: 1
      },
      uMobile: {
        value: Device.mobile.phone ? 1 : 0
      },
      uHeight: {
        value: 0.14
      },
      uScrollDelta: {
        value: 0
      },
      uAlpha: {
        value: 0
      },
      transparent: true
    });
    _this.visual.useShader(bgShader);
    _this.startRender(_ => {
      _this.visual.width = Stage.width;
      _this.visual.height = Stage.height;
      _this.visual.x = Stage.width / 2 - _this.visual.width / 2;
      _this.visual.y = Stage.height / 2 - _this.visual.height / 2;
      bgShader.uniforms.uProgress.value = Math.lerp(_this.progress, bgShader.uniforms.uProgress.value, 0.02);
    });
    _this.visual.scale = Device.mobile ? 2 : 1;
    _this.ui.alpha = 0;
    _this.onInit = async _ => {
      _this.flag("isReady", true);
    };
    _this.ready = async function () {
      await _this.wait("isReady");
      _this.ui.alpha = 0;
      await _this.ui.tween({
        alpha: 1
      }, 500, "easeOutSine", 100).promise();
    };
    _this.animateOut = async function () {
      bgShader.tween("uVisible", 0, 500, "easeInCubic");
      await _this.ui.tween({
        alpha: 0
      }, 500, "easeInCubic").promise();
    };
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
Class(function LoaderView(_params, ...restArgs) {
  const _this = this;
  Inherit(_this, Element);
  Inherit(_this, XComponent);
  _this.fragName = "LoaderView";
  _this.contexts = "Element";
  _this.params = _params;
  _this.args = arguments;
  this.isFragment = true;
  var _promises = [];
  (async function () {
    if (_this.element) {
      _this.element.onMountedHook = _ => _this.onMounted?.();
    }
    _this.initClass(FragUIHelper, {
      css: "position: absolute",
      size: "100%",
      setZ: 10000,
      _type: "UI",
      refName: "unnamed",
      children: [{
        font: "nbarchitekt",
        fontSize: 13,
        css: "textAlign: center, lineHeight: 1, letterSpacing: 0.1em, z-index: 100, position: absolute",
        fontColor: "#81ecfe",
        _type: "div",
        _innerText: "000000000000000000000000000000000000",
        refName: "behind",
        children: []
      }, {
        font: "nbarchitekt",
        fontSize: 16,
        css: "textAlign: center, lineHeight: 1, letterSpacing: 0.1em, z-index: 100, position: absolute",
        fontColor: "#e0fff6",
        _type: "div",
        _innerText: "0",
        refName: "text",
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
    _this.text.size(220, 14).center().css({
      textAlign: "center",
      opacity: 1
    });
    _this.behind.size(220, 220).center().css({
      textAlign: "left",
      opacity: 0.4
    });
    _this.behind.css({
      maskImage: "radial-gradient(black 49%, transparent 50%)"
    });
    _this.text.percent = 0;
    _this.params.loader.add(2);
    _this.bind("FXScroll/firstScene", _ => {
      _this.params.loader.trigger(1);
    });
    _this.params.loader.add(1);
    _this.bind("ContactUI/ready", _ => {
      _this.params.loader.trigger(1);
    });
    _this.params.loader.add(1);
    _this.bind("NavUI/ready", _ => {
      _this.params.loader.trigger(1);
    });
    _this.onInit = async _ => {
      await GPU.ready();
      await World.instance().ready();
      _this.gluiLoader = _this.createFragment(LoaderGLUI);
      await _this.gluiLoader.ready();
      _this.params.loader.trigger(1);
    };
    let tick = 0;
    _this.startRender(_ => {
      let text = "";
      for (var index = 0; index < 16; index++) {
        for (var j = 0; j < 30; j++) {
          text += "/";
        }
        text += "\n";
      }
      tick++;
      text = text.slice(0, Math.round(_this.text.percent * text.length));
      if (text.length > 0) {
        _this.behind.html(function replaceRandomLetters(str, numReplacements) {
          let result = str.split("");
          const replacementChars = Math.round(_this.text.percent * 100).toString();
          for (let index = 0; index < numReplacements; index++) {
            const randomPos = Math.floor(Math.random() * str.length);
            const randomChar = replacementChars.charAt(Math.floor(Math.random() * replacementChars.length));
            if (!result[randomPos].includes([" ", " ", "\n", "?", ","])) {
              result[randomPos] = randomChar;
            }
          }
          return result.join("");
        }(text, tick % 2 == 0 ? 30 : 0));
      } else {
        _this.behind.html(text);
      }
    }, 12);
    let colors = ["#86cfd1", "#ace6e8", "#77c4d9"];
    _this.startRender(_ => {
      _this.text.div.style.color = colors.random();
      let percent = Math.round(_this.text.percent * 100);
      if (percent < 10) {
        percent = "//" + percent;
      }
      if (percent < 100) {
        percent = "/" + percent;
      }
      if (percent == 100) {
        percent = ">>>";
      }
      _this.text.text(`${percent}`);
    }, 24);
    _this.startRender(_ => {
      if (_this.gluiLoader) {
        _this.gluiLoader.progress = _this.text.percent;
      }
    });
    _this.bind(_this.params.loader, Events.PROGRESS, ({
      percent: percent
    }) => {
      tween(_this.text, {
        percent: percent * 0.9
      }, 500, "linear");
    });
    _this.bind(_this.params.loader, Events.COMPLETE, async _ => {
      _this.behind.tween({
        opacity: 0
      }, 2000, "easeOutSine");
      _this.text.tween({
        opacity: 0
      }, 2000, "easeInOutSine");
      await tween(_this.text, {
        percent: 1
      }, 300, "easeOutSine").promise();
      await _this.gluiLoader.animateOut();
      _this.fire("Global/loadFinished");
      (function animateInScrollbar() {
        let obj = {
          opacity: 0
        };
        let root = document.documentElement;
        tween(obj, {
          opacity: 0.9
        }, 2000, "easeOutSine", 500).onUpdate(() => {
          root.style.setProperty("--baropacity", obj.opacity);
        });
      })();
      _this.destroy();
    });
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
Class(function LogoParticle(_params, ...restArgs) {
  const _this = this;
  Inherit(_this, Frag3D, "LogoParticle");
  Inherit(_this, XComponent);
  _this.fragName = "LogoParticle";
  _this.contexts = "Frag3D, \"LogoParticle\"";
  _this.params = _params;
  _this.args = arguments;
  this.isFragment = true;
  var _promises = [];
  (async function () {
    if (_this.element) {
      _this.element.onMountedHook = _ => _this.onMounted?.();
    }
    _this.params = _params;
    _this.args = arguments;
    if (_this.parent?.layers) {
      _this.layers = _this.parent.layers;
    }
    if (_this.layout?.getAllLayers) {
      _this.layers = await _this.layout.getAllLayers();
    }
    _this.onInit = async _ => {
      let video = await _this.get("ViewController/video");
      await _this.layers.logo.ready();
      _this.layers.logo.shader.uniforms.tVideo = video.uniform;
      _this.layers.logo.isReady = true;
    };
    let root = _this.findParent("TreeScene");
    _this.startRender(_ => {
      if (root && root.scrollProgress && _this.layers.logo && _this.layers.logo.isReady) {
        _this.layers.logo.shader.uniforms.uScroll.value = root.scrollProgress;
      }
    });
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
Class(function MobileSync(_params, ...restArgs) {
  const _this = this;
  Inherit(_this, Component);
  Inherit(_this, MultiplayerEnvironment);
  Inherit(_this, XComponent);
  _this.fragName = "MobileSync";
  _this.contexts = "Component,MultiplayerEnvironment";
  _this.params = _params;
  _this.args = arguments;
  this.isFragment = true;
  var _promises = [];
  (async function () {
    if (_this.element) {
      _this.element.onMountedHook = _ => _this.onMounted?.();
    }
    _this.params = _params;
    _this.args = arguments;
    if (_this.parent?.layers) {
      _this.layers = _this.parent.layers;
    }
    if (_this.layout?.getAllLayers) {
      _this.layers = await _this.layout.getAllLayers();
    }
    _this.key = `atv6qr${Utils.uuid()}`;
    let isDesktop = !Device.mobile;
    function isDominant() {
      const otherplayer = _this.get("otherplayer", true);
      if (!otherplayer) {
        return;
      }
      return !((otherplayer.state.lastaction || 0) > _this.get("lastaction", true));
    }
    function onLastAction(event) {
      if (_this.fromSync) {
        return;
      }
      const now = +Date.now();
      _this.set("lastaction", now);
      PlayerModel.set("lastaction", now);
    }
    if (Utils.query("roomqr")) {
      _this.key = Utils.query("roomqr");
      isDesktop = false;
    }
    if (isDesktop) {
      _this.qrcode = _this.createFragment(QRCode, {
        size: 110,
        key: _this.key
      });
    }
    _this.set("qrcode", _this.qrcode);
    _this.set("otherplayer", false);
    _this.set("lastaction", +Date.now());
    _this.otherx = 0;
    _this.othery = 0;
    _this.scroll = 0;
    _this.bind("otherplayer", player => {
      if (_this.qrcode && player) {
        _this.set("ViewController/contact", false);
      }
    });
    _this.onConnection = player => {
      const {
        gcPlayer: gcPlayer
      } = player;
      const {
        parent: parent
      } = gcPlayer;
      if (Multiplayer.room.id === parent.id) {
        _this.set("otherplayer", player);
        if (isDesktop) {
          let sm = _this.get("ViewController/scroll", true);
          sm?.scrollTo?.(0, 0);
        } else {
          onLastAction();
        }
        _this.set("ViewController/contact", false);
        _this.bind("ViewController/contact", open => {
          console.log("send contact");
          _this.sendEvent("set_contact", open);
        });
        _this.bindEvent("set_contact", deltaTime => {
          if (!isDominant()) {
            console.log("set contact");
            _this.set("ViewController/contact", deltaTime);
          }
        });
        _this.bind("Work/project", open => {
          console.log("send work", open?.index);
          _this.sendEvent("set_work", {
            index: open?.index
          });
        });
        _this.bindEvent("set_work", work => {
          if (isDominant()) {
            return;
          }
          const index = work?.index;
          const item = _this.get("WorkItems/items", true).toJSON().find(target => target.index === index);
          console.log("open item", index);
          if (item) {
            _this.set("Work/project", item);
            _this.set("WorkItems/videoURL", item.videoURL);
          } else {
            _this.set("Work/project", null);
          }
        });
      }
    };
    _this.onDisconnection = _ => {
      _this.set("otherplayer", false);
    };
    _this.sendEvent = (key, data) => {
      if (Multiplayer.room) {
        Multiplayer.room.broadcast({
          data: data,
          type: key
        });
      }
    };
    _this.bindEvent = (key, callback) => {
      if (Multiplayer.room) {
        Multiplayer.room.events.sub(Multiplayer.room.socket, SocketConnection.BINARY, ({
          data: data
        }) => {
          try {
            if ((data = data[0]).from === GameCenter.GCID) {
              return;
            }
            if (data.type === key) {
              callback(data.data);
            }
          } catch (error) {
            console.error(error);
          }
        });
      }
    };
    _this.wasDominant = false;
    _this.startRender(_ => {
      let sm = _this.get("ViewController/scroll", true);
      if (!sm) {
        return;
      }
      const scroll = sm.renderManager.controller.scroll;
      const total = sm.renderManager.controller.totalHeight;
      const scrollIndex = scroll / total;
      const otherplayer = _this.get("otherplayer", true);
      PlayerModel.set("scroll", scrollIndex);
      PlayerModel.set("mousex", Mouse.x / Stage.width);
      PlayerModel.set("mousey", Mouse.y / Stage.height);
      PlayerModel.set("mousedown", Mouse.down ? 1 : 0);
      if (!otherplayer) {
        return;
      }
      if (isDominant()) {
        _this.wasDominant = true;
        return;
      }
      _this.fromSync = true;
      const otherscroll = otherplayer.state.scroll;
      _this.scroll = otherscroll;
      sm.scrollTo(_this.scroll * total, 0);
      const x = otherplayer.state.mousex * Stage.width;
      const y = otherplayer.state.mousey * Stage.height;
      _this.otherx = Math.lerp(x, _this.otherx, 0.1);
      _this.othery = Math.lerp(y, _this.othery, 0.1);
      let uniforms = _this.get("ViewController/uniforms");
      let moved = Math.abs(_this.otherx - x) + Math.abs(_this.othery - y);
      uniforms.uSyncTouch.value = Math.lerp(Math.min(2, moved), uniforms.uSyncTouch.value, 0.1);
      (function simulateMouseEvent(type, x, y) {
        const element = window;
        const mouseEvent = new MouseEvent(type, {
          screenX: 0,
          screenY: 0,
          clientX: parseInt(x) || 0,
          clientY: parseInt(y) || 0,
          view: window,
          cancelable: true,
          bubbles: true
        });
        element.dispatchEvent(mouseEvent);
      })("mousemove", _this.otherx, _this.othery);
      (function simulateTouchEvent(type, touches) {
        const touchEvents = [];
        const element = window;
        touches.forEach(touch => {
          touchEvents.push(new Touch({
            clientX: parseInt(touch.x) || 0,
            clientY: parseInt(touch.y) || 0,
            identifier: touch.id,
            target: element
          }));
        });
        element.dispatchEvent(new TouchEvent(type, {
          touches: touchEvents,
          view: window,
          cancelable: true,
          bubbles: true
        }));
      })("touchmove", [{
        x: _this.otherx,
        y: _this.othery,
        id: 0
      }]);
      _this.fromSync = false;
    });
    _this.onInit = function () {
      _this.input = new Interaction(__window);
      _this.input.unlocked = true;
      _this.events.sub(_this.input, Interaction.START, onLastAction);
      _this.events.sub(_this.input, Interaction.MOVE, onLastAction);
      _this.events.sub(Keyboard.DOWN, onLastAction);
      __window.bind("wheel", onLastAction);
    };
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
    _this.ref_MultiplayerConfig844 = _this.initClass(MultiplayerConfig, AppState.createLocal({
      server: "wss://s.dreamwave.network/ws",
      roomKey: _this.key,
      playerClass: "ScrollPlayer",
      maxInRoom: 2
    }, true));
    if (_this.ref_MultiplayerConfig844.isFragment) {
      _promises.push(_this.wait(_this.ref_MultiplayerConfig844, "__ready"));
    }
    _promises = null;
    _this.flag?.("__ready", true);
    _this.onInit?.();
  })();
});
Class(function MusicPlayerDOM(_params, ...restArgs) {
  const _this = this;
  Inherit(_this, Element);
  Inherit(_this, XComponent);
  _this.fragName = "MusicPlayerDOM";
  _this.contexts = "Element";
  _this.params = _params;
  _this.args = arguments;
  this.isFragment = true;
  var _promises = [];
  (async function () {
    if (_this.element) {
      _this.element.onMountedHook = _ => _this.onMounted?.();
    }
    _this.initClass(FragUIHelper, {
      addTo: "Stage",
      _type: "UI",
      refName: "unnamed",
      children: [{
        _type: "div",
        refName: "wrapper",
        children: [{
          "aria-label": "Previous Song",
          click: "$goPrev",
          _type: "button",
          refName: "arrowL",
          children: [{
            _type: "p",
            _innerText: "<<",
            refName: "textL",
            children: []
          }]
        }, {
          _type: "div",
          refName: "ticker",
          children: [{
            _type: "div",
            _innerText: "Song--Artist",
            refName: "tickerItem0",
            children: []
          }, {
            _type: "div",
            _innerText: "Song--Artist",
            refName: "tickerItem1",
            children: []
          }]
        }, {
          "aria-label": "Next Song",
          click: "$goNext",
          _type: "button",
          refName: "arrowR",
          children: [{
            _type: "p",
            _innerText: ">>",
            refName: "textR",
            children: []
          }]
        }]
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
    GlobalAudio3D.setup();
    _this.sfx = SFXController.instance();
    let SONGS = [{
      title: "Sergey Azbel - Themis",
      src: "assets/music/Sergey Azbel - Themis.mp3"
    }, {
      title: "nuer self - Dusk",
      src: "assets/music/nuer self - Dusk.mp3"
    }, {
      title: "Flint - Fly up High",
      src: "assets/music/Flint - Fly up High.mp3"
    }, {
      title: "Hotham - To the Stars",
      src: "assets/music/Hotham - To the Stars.mp3"
    }, {
      title: "Jozeque - Sultans of Streams",
      src: "assets/music/Jozeque - Sultans of Streams.mp3"
    }, {
      title: "Downtown Binary - Other Worlds",
      src: "assets/music/Downtown Binary - Other Worlds.mp3"
    }, {
      title: "Magiksolo - Quantum World",
      src: "assets/music/Magiksolo - Quantum World.mp3"
    }, {
      title: "BXRDVJA - Ghost Cities",
      src: "assets/music/BXRDVJA - Ghost Cities.mp3"
    }];
    SONGS = SONGS.shuffle();
    _this.goPrev = _ => _this.set("songIndex", (_this.get("songIndex") - 1 + SONGS.length) % SONGS.length);
    _this.goNext = _ => _this.set("songIndex", (_this.get("songIndex") + 1) % SONGS.length);
    (function setup() {
      SONGS.forEach(song => _this.sfx.registerSound(song.title, Assets.getPath(song.src)));
    })();
    _this.set("readyToShow", 0);
    _this.listen(GlobalAudio3D, Events.READY, () => {
      _this.bind("songIndex", index => {
        _this.ticker.tween({
          opacity: 0
        }, 100, "easeInSine").onComplete(_ => {
          _this.tickerItem0.text(index + 1 + ". " + SONGS[index].title);
          _this.tickerItem1.text(index + 1 + ". " + SONGS[index].title);
          _this.ticker.tween({
            opacity: 0.5
          }, 1000, "easeOutSine", 200);
        });
        SONGS.forEach(song => _this.sfx.stop(song.title));
        _this.sfx.play(SONGS[index].title);
      });
      if (Storage.get("muted")) {
        _this.sfx.muted = true;
      } else {
        _this.sfx.muted = false;
      }
      GlobalAudio3D.volume = 0;
      tween(GlobalAudio3D, {
        volume: 0.15
      }, 2000, "easeInOutSine");
      _this.set("Global/audioEnabled", _this.sfx.muted ? 0 : 1);
      GlobalAudio3D.muted = _this.sfx.muted;
      _this.set("readyToShow", _this.get("readyToShow") + 1);
    });
    _this.set("songIndex", Math.random(0, SONGS.length - 1));
    _this.bind("Global/audioEnabled", enabled => {
      if (_this.visible) {
        Storage.set("muted", !enabled);
        tween(GlobalAudio3D, {
          volume: enabled ? 0.15 : 0
        }, 500, "easeOutSine");
        if (enabled !== 2) {
          _this.events.fire(SFXController.TOGGLE_AUDIO);
        }
        _this.wrapper.tween({
          opacity: enabled ? 0.8 : 0
        }, 500, "easeOutSine");
      }
    });
    _this.wrapper.div.style.opacity = 0;
    _this.listen("Global/loadFinished", _ => _this.set("readyToShow", _this.get("readyToShow") + 1));
    _this.bind("readyToShow", ready => {
      if (ready === 2) {
        _this.visible = true;
        _this.wrapper.css({
          opacity: 0
        }).transform({
          y: -100
        });
        _this.wrapper.tween({
          opacity: _this.sfx.muted ? 0 : 0.8,
          y: 0
        }, 2000, "easeOutCubic", 1500);
      }
    });
    _this.bind("Work/project", (data, prevData) => {
      if (data) {
        GlobalAudio3D.events.fire(Events.MESSAGE, {
          isMuffled: true
        });
      } else if (prevData) {
        GlobalAudio3D.events.fire(Events.MESSAGE, {
          isMuffled: false
        });
      }
    });
    _this.startRender(_ => {
      for (const title in _this.sfx.activeSounds) {
        if (_this.sfx.activeSounds[title].length) {
          return;
        }
      }
      _this.goNext();
    }, 5);
    _this.element.goob("\n    .wrapper {\n        display: flex;\n        flex-direction: row;\n        justify-content: space-between;\n        align-items: center;\n        mix-blend-mode: plus-lighter;\n\n        position: fixed;\n        top: 70px;\n        right: 32px;\n        margin: 2.6rem 2.6rem;\n        @media (max-width: 768px) {\n            top: 55px;\n            margin: 2rem 2rem;\n        }\n        z-index: 3;\n        padding: 10px 4px;\n        pointer-events: none;\n        border: 1px solid rgba(255,255,255,0.1);\n        background-color: rgba(255,255,255,0.1);\n\n        width: 170px;\n        height: 42px;\n        background-color: transparent;\n        border-radius: 7px;\n        opacity: 0;\n\n        transition: all 0.4s ease-out;\n        &:hover {\n            opacity: 1;\n        }\n    }\n\n    button {\n        width: 36px;\n        height: 32px;\n        pointer-events: auto;\n        cursor: pointer;\n        background-color: rgba(255,255,255,0.1);\n        border-radius: 5px;\n        border: 1px solid rgba(255,255,255,0.6);\n        mix-blend-mode: color-dodge;\n\n        font-family: \"nbarchitekt\", monospace;\n        font-size: 14px;\n        font-weight: 700;\n        color: white;\n\n        display: flex;\n        align-items: center;\n        justify-content: center;\n        opacity: 0.3;\n        transition: all 0.4s ease-out;\n        &:hover {\n            opacity: 1;\n        }\n    }\n\n    @keyframes ticker {\n        0% {\n            -webkit-transform: translate3d(0, 0, 0);\n            transform: translate3d(0, 0, 0);\n            visibility: visible;\n        }\n      \n        100% {\n            -webkit-transform: translate3d(-100%, 0, 0);\n            transform: translate3d(-100%, 0, 0);\n        }\n    }\n    .ticker {\n        display: inline-block;\n        height: 30px;\n        line-height: 30px;\n        width: 80px;\n        overflow: hidden;\n        background-color: transparent;\n        white-space: nowrap;\n        opacity: 0.4;\n        box-sizing: content-box;\n        mix-blend-mode: color-dodge;\n\n        > * {\n            display: inline-block;\n            height: 30px;\n            margin: 0;\n\n            animation-iteration-count: infinite;\n            animation-timing-function: linear;\n            animation-name: ticker;\n            animation-duration: 9s;\n\n            padding: 0 0.8rem;\n            font-family: \"nbarchitekt\", monospace;\n            font-size: 10px;\n            font-weight: 400;\n            color: white;\n        }\n    }\n    \n");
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
Class(function NavUI(_params, ...restArgs) {
  const _this = this;
  Inherit(_this, GLUIElement);
  Inherit(_this, Initialization);
  Inherit(_this, XComponent);
  _this.fragName = "NavUI";
  _this.contexts = "GLUIElement,Initialization";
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
      _type: "UI",
      refName: "ui",
      children: [{
        text: "Work",
        _type: "NavUIItem",
        refName: "work",
        children: []
      }, {
        text: "Contact",
        _type: "NavUIItem",
        refName: "contact",
        children: []
      }, {
        width: 50,
        height: 40,
        bg: "#ffffff",
        _type: "glObject",
        refName: "audio",
        children: []
      }, {
        width: 320,
        height: 320,
        bg: "#000000",
        _type: "glObject",
        refName: "bg",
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
    _this.onInit = async function () {
      await _this.initSync(_this.ui.group);
      await _this.initSync(_this.ui);
      _this.set("ready", true);
    };
    let bgShader = _this.createFragment(Shader, "NavBGShader", {
      uColor: {
        value: new Color("#111111")
      },
      uBottom: {
        value: 0
      },
      uDisabled: {
        value: 0
      },
      uScroll: {
        value: 0
      },
      uHeight: {
        value: 0.14
      },
      uScrollDelta: {
        value: 0
      },
      uUIColor: {
        value: new Color()
      },
      uUIBlend: {
        value: 0
      }
    });
    _this.bg.useShader(bgShader);
    let audioShader = _this.createFragment(Shader, "NavAudioShader", {
      uColor: {
        value: new Color("#ffffff")
      },
      uScroll: {
        value: 0
      },
      uAmplitude: {
        value: 0
      },
      uAlpha: {
        value: 0
      },
      uHover: {
        value: 0
      }
    });
    _this.audio.useShader(audioShader);
    GLA11y.registerPage(_this.ui.group, "NavigationUI");
    GLA11y.objectNode(_this.audio, _this.ui.group);
    _this.audio.interact(function hover(event) {
      switch (event.action) {
        case "over":
          audioShader.tween("uHover", 1, 300, "easeOutSine");
          break;
        case "out":
          audioShader.tween("uHover", 0, 500, "easeOutSine");
      }
    }, function click() {
      let toggle = !_this.get("Global/audioEnabled");
      _this.set("Global/audioEnabled", toggle);
    }, "#", "Toggle Audio");
    _this.set("Global/audioEnabled", false);
    _this.ui.alpha = 0.001;
    _this.listen("Global/loadFinished", _ => {
      _this.ui.tween({
        alpha: 1
      }, 2000, "easeInOutSine", 1000);
      audioShader.tween("uAlpha", 1, 2000, "easeInOutSine");
    });
    _this.bind("Work/project", (data, prevData) => {
      if (data) {
        bgShader.set("uUIColor", new Color("#" + data.color));
        bgShader.tween("uUIBlend", 1, 1500, "workInOut");
      } else if (prevData) {
        bgShader.tween("uUIBlend", 0, 1500, "workInOut");
      }
    });
    _this.bind("Global/audioEnabled", enabled => {
      audioShader.tween("uAmplitude", !Tests.noMusic() && enabled ? 1 : 0, 500, "easeOutCubic");
    });
    _this.startRender(async _ => {
      let scrolled = await _this.get("ViewController/scrollV", true);
      let delta = await _this.get("ViewController/scrollDeltaV", true);
      bgShader.uniforms.uScroll.value = scrolled;
      bgShader.uniforms.uScrollDelta.value = delta;
      audioShader.uniforms.uScroll.value = scrolled;
      _this.work.wrapper.x = _this.bg.x + 80;
      _this.work.wrapper.y = _this.bg.y + _this.bg.height * 0.475 + bgShader.uniforms.uScrollDelta.value * 4.5;
      _this.contact.wrapper.x = _this.bg.x + _this.bg.width * Math.mix(0.6, 0.5, Tests.noMusic() ? 1 : 0) - 2;
      _this.contact.wrapper.y = _this.bg.y + _this.bg.height * 0.475 + bgShader.uniforms.uScrollDelta.value * 4.5;
      _this.audio.x = _this.bg.x + _this.bg.width * 0.5 - _this.audio.width / 2 - 13;
      _this.audio.y = _this.bg.y + _this.bg.height * 0.475 + bgShader.uniforms.uScrollDelta.value * 4.5 - 12;
      if (Tests.noMusic()) {
        _this.work.wrapper.x -= 8;
        _this.contact.wrapper.x += 20;
        _this.audio.width = 30;
        _this.audio.alpha = 0.6;
        _this.audio.x -= 2;
      }
    });
    _this.onResize(function updateLayout() {
      _this.bg.width = Tests.noMusic() ? 300 : 340;
      if (Device.mobile) {
        _this.bg.x = Stage.width - _this.bg.width - 0 + 20;
        _this.bg.y = -_this.bg.height * 0.3 - 10;
      } else {
        _this.bg.x = Stage.width - _this.bg.width - 0 + 10;
        _this.bg.y = -_this.bg.height * 0.25 - 15;
      }
    });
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
Class(function NavUIItem(_params, ...restArgs) {
  const _this = this;
  Inherit(_this, GLUIElement);
  Inherit(_this, XComponent);
  _this.fragName = "NavUIItem";
  _this.contexts = "GLUIElement";
  _this.params = _params;
  _this.args = arguments;
  this.isFragment = true;
  var _promises = [];
  (async function () {
    if (_this.element) {
      _this.element.onMountedHook = _ => _this.onMounted?.();
    }
    _this.initClass(FragUIHelper, {
      _type: "UI",
      refName: "wrapper",
      children: [{
        width: 60,
        height: 30,
        bg: "#ff0000",
        _type: "glObject",
        refName: "hit",
        children: []
      }, {
        font: "NBArchitektStd-Regular",
        fontSize: 12,
        fontColor: "#ffffff",
        _type: "glText",
        _innerText: "_",
        refName: "text",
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
    _this.hit.alpha = 0;
    _this.hit.y = -10;
    _this.hit.x = -10;
    await _this.wait(_ => _this.parent.ui.group.seo);
    GLA11y.objectNode(_this.hit, _this.parent.ui.group);
    _this.hit.interact(function hover(event) {
      switch (event.action) {
        case "over":
          _this.text.tween({
            alpha: 0.7
          }, 200, "easeOutSine");
          break;
        case "out":
          _this.text.tween({
            alpha: 1
          }, 400, "easeOutSine");
      }
    }, click, "#", _this.params.text);
    let link = _this.params.text.toLowerCase();
    if (link == "contact") {
      _this.events.sub(Keyboard.DOWN, async event => {
        if (event && event.key && event.key.toLowerCase().includes(["x", "escape"]) && active) {
          click();
        }
      });
      _this.bind("ViewController/contact", a => {
        active = a;
      });
    }
    let active = false;
    function click() {
      if (link == "contact") {
        if (active) {
          _this.set("ViewController/contact", false);
        } else {
          _this.set("ViewController/contact", true);
        }
      } else {
        _this.set("ViewController/contact", false);
        _this.fire("ViewController/goToWork");
        _this.set("Work/project", null);
      }
    }
    _this.startRender(_ => {
      let delta = _this.get("ViewController/scrollDeltaV");
      _this.text.setText(function replaceRandomLetters(str, numReplacements) {
        let result = str.split("");
        for (let index = 0; index < numReplacements; index++) {
          const randomPos = Math.floor(Math.random() * str.length);
          const randomChar = "1234567890".charAt(Math.floor(Math.random() * 10));
          if (!result[randomPos].includes([" ", "/", "?", ",", "."])) {
            result[randomPos] = randomChar;
          }
        }
        return result.join("");
      }(active ? "CLOSE-X" : _this.params.text, Math.floor(delta * 0.2) + Math.smoothStep(1, 0.7, _this.text.alpha) * 0.1));
    }, 12);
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
Class(function PBRCapture(_input, _group) {
  const _this = this;
  Inherit(_this, Object3D);
  Inherit(_this, XComponent);
  _this.fragName = "PBRCapture";
  _this.contexts = "Object3D";
  _this.uilInput = _input;
  _this.uilFolder = _group;
  this.isFragment = true;
  var _promises = [];
  (async function () {
    if (_this.element) {
      _this.element.onMountedHook = _ => _this.onMounted?.();
    }
    _this.uilInput = _input;
    _this.uilFolder = _group;
    if (_this.parent?.layers) {
      _this.layers = _this.parent.layers;
    }
    if (_this.layout?.getAllLayers) {
      _this.layers = await _this.layout.getAllLayers();
    }
    let [input, appState] = _this.createUIL("pbrcapture_" + _this.uilInput.prefix, _this.uilFolder);
    _this.input = input;
    _this.input.setLabel("PBR Capture");
    _this.input.addButton("save", {
      label: "Save",
      actions: [{
        title: "Save",
        callback: function save() {
          let scene = World.SCENE;
          let p = _this.group._parent;
          while (p) {
            if (p instanceof Scene) {
              scene = p;
            }
            p = p._parent;
          }
          cube.render(scene);
          equi.render();
          equi.toBlob();
        }
      }]
    });
    let cube = new CubeCamera(0.1, 100, 2048);
    _this.add(cube);
    let equi = new CubemapToEquirectangular(2048, cube);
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
Class(function ParticleTest(_params, ...restArgs) {
  const _this = this;
  Inherit(_this, Frag3D, "ParticleTest");
  Inherit(_this, XComponent);
  _this.fragName = "ParticleTest";
  _this.contexts = "Frag3D, \"ParticleTest\"";
  _this.params = _params;
  _this.args = arguments;
  this.isFragment = true;
  var _promises = [];
  (async function () {
    if (_this.element) {
      _this.element.onMountedHook = _ => _this.onMounted?.();
    }
    _this.params = _params;
    _this.args = arguments;
    if (_this.parent?.layers) {
      _this.layers = _this.parent.layers;
    }
    if (_this.layout?.getAllLayers) {
      _this.layers = await _this.layout.getAllLayers();
    }
    _this.onInit = async _ => {
      let video = await _this.get("ViewController/video");
      _this.layers.video.shader.uniforms.tMap = video.uniform;
      _this.layers.bg.shader.uniforms.tMap = video.uniform;
      _this.layers.logo.shader.uniforms.tVideo = video.uniform;
      await _this.layers.particles.ready();
      _this.layers.particles.shader.uniforms.tVideo = video.uniform;
      let attenuation = 1;
      if (Tests.particleCount() <= 16384) {
        attenuation = 1.6;
      } else if (Tests.particleCount() <= 65536) {
        attenuation = 1.4;
      } else if (Tests.particleCount() <= 262144) {
        attenuation = 1.2;
      }
      if (Device.mobile.phone) {
        attenuation *= 0.9;
      }
      _this.layers.particles.shader.addUniforms({
        uSizeBias: {
          value: attenuation
        }
      });
    };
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
Class(function ScrollPlayer(_params, ...restArgs) {
  const _this = this;
  Inherit(_this, PlayerView);
  Inherit(_this, XComponent);
  _this.fragName = "ScrollPlayer";
  _this.contexts = "PlayerView";
  _this.params = _params;
  _this.args = arguments;
  this.isFragment = true;
  var _promises = [];
  (async function () {
    if (_this.element) {
      _this.element.onMountedHook = _ => _this.onMounted?.();
    }
    _this.params = _params;
    _this.args = arguments;
    if (_this.parent?.layers) {
      _this.layers = _this.parent.layers;
    }
    if (_this.layout?.getAllLayers) {
      _this.layers = await _this.layout.getAllLayers();
    }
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
Class(function SpineInstancer(_mesh, _shader, _input, _group) {
  const _this = this;
  Inherit(_this, Component);
  Inherit(_this, Object3D);
  Inherit(_this, XComponent);
  _this.fragName = "SpineInstancer";
  _this.contexts = "Component,Object3D";
  _this.mesh = _mesh;
  _this.shader = _shader;
  _this.uilInput = _input;
  _this.uilFolder = _group;
  if (_this.uilFolder?.addButton) {
    let a = _this.uilFolder;
    _this.uilFolder = _this.uilInput;
    _this.uilInput = a;
  }
  this.isFragment = true;
  var _promises = [];
  (async function () {
    if (_this.element) {
      _this.element.onMountedHook = _ => _this.onMounted?.();
    }
    _this.mesh = _mesh;
    _this.shader = _shader;
    _this.uilInput = _input;
    _this.uilFolder = _group;
    if (_this.uilFolder?.addButton) {
      let a = _this.uilFolder;
      _this.uilFolder = _this.uilInput;
      _this.uilInput = a;
    }
    if (_this.parent?.layers) {
      _this.layers = _this.parent.layers;
    }
    if (_this.layout?.getAllLayers) {
      _this.layers = await _this.layout.getAllLayers();
    }
    let batch = _this.createFragment(MeshBatch);
    let meshes = [];
    for (let index = 0; index < 40; index++) {
      let mesh = _this.mesh.clone();
      mesh.position.set(0, 0, 0);
      mesh.position.y = index * -0.65 + 4;
      mesh.rotation.y = index * 0.4;
      batch.add(mesh);
      meshes.push(mesh);
    }
    _this.mesh.visible = false;
    _this.startRender(_ => {
      _this.group.position.copy(_this.mesh.position);
    });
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
Class(function SpineShader(_mesh, _shader, _input, _group) {
  const _this = this;
  Inherit(_this, Component);
  Inherit(_this, XComponent);
  _this.fragName = "SpineShader";
  _this.contexts = "Component";
  _this.mesh = _mesh;
  _this.shader = _shader;
  _this.uilInput = _input;
  _this.uilFolder = _group;
  if (_this.uilFolder?.addButton) {
    let a = _this.uilFolder;
    _this.uilFolder = _this.uilInput;
    _this.uilInput = a;
  }
  this.isFragment = true;
  var _promises = [];
  (async function () {
    if (_this.element) {
      _this.element.onMountedHook = _ => _this.onMounted?.();
    }
    _this.mesh = _mesh;
    _this.shader = _shader;
    _this.uilInput = _input;
    _this.uilFolder = _group;
    if (_this.uilFolder?.addButton) {
      let a = _this.uilFolder;
      _this.uilFolder = _this.uilInput;
      _this.uilInput = a;
    }
    if (_this.parent?.layers) {
      _this.layers = _this.parent.layers;
    }
    if (_this.layout?.getAllLayers) {
      _this.layers = await _this.layout.getAllLayers();
    }
    fbr(_this.shader);
    _this.shader.addUniforms({
      tRefraction: {
        value: null
      },
      uReflection: {
        value: new Vector2(1, 1)
      }
    });
    let refraction = await _this.get("Work/refraction");
    _this.shader.set("tRefraction", refraction);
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
Class(function Tests() {
  const _this = this;
  Inherit(_this, Component);
  Inherit(_this, XComponent);
  _this.fragName = "Tests";
  _this.contexts = "Component";
  this.isFragment = true;
  var _promises = [];
  (async function () {
    if (_this.element) {
      _this.element.onMountedHook = _ => _this.onMounted?.();
    }
    if (_this.parent?.layers) {
      _this.layers = _this.parent.layers;
    }
    if (_this.layout?.getAllLayers) {
      _this.layers = await _this.layout.getAllLayers();
    }
    _this.getDPR = _ => GPU.OVERSIZED ? 0.8 : GPU.lt(0) ? 0.9 : GPU.lt(1) || GPU.lt(2) ? Math.min(Device.pixelRatio, 1) : GPU.lt(3) ? Math.min(Device.pixelRatio, 1.25) : GPU.lt(4) ? Math.max(1.5, Math.min(Device.pixelRatio, 1.5)) : GPU.lt(5) ? Math.max(1.5, Math.max(Device.pixelRatio, 2)) : GPU.mobileLT(0) ? 1 : GPU.mobileLT(1) || GPU.mobileLT(2) ? Math.min(Device.pixelRatio, 1) : GPU.mobileLT(3) ? Math.min(Device.pixelRatio, 1.25) : GPU.mobileLT(4) ? Math.min(Device.pixelRatio, 1.5) : GPU.mobileLT(5) ? Math.min(Device.pixelRatio, 1.75) : 1;
    _this.capFPS = _ => GPU.lt(2) || GPU.mobileLT(2) ? 30.001 : GPU.lt(3) ? Render.REFRESH_RATE > 60 ? 60.001 : null : Device.mobile && GPU.mobileLT(3) && Render.REFRESH_RATE > 100 ? 100.001 : null;
    _this.renderFXAA = _ => {
      if (_this.msaaSamples() === false && !GPU.lt(1)) {
        GPU.mobileLT(2);
      }
      return false;
    };
    _this.noMusic = _ => !!Device.mobile;
    _this.enableWorldNukeMSAA = _ => false;
    _this.videoVFX = _ => true;
    _this.msaaSamples = _ => 4;
    _this.particleCount = _ => GPU.mobileLT(2) ? 16384 : GPU.mobileLT(4) ? 65536 : GPU.mobileLT(5) ? 262144 : GPU.lt(2) ? 16384 : GPU.lt(3) ? 65536 : GPU.lt(4) ? 524288 : 1048576;
    _this.flowerParticleCount = _ => GPU.mobileLT(3) ? 16384 : GPU.mobileLT(4) ? 65536 : GPU.mobileLT(5) ? 262144 : GPU.lt(2) ? 16384 : GPU.lt(3) ? 65536 : GPU.lt(4) ? 262144 : 524288;
    _this.detailParticleCount = _ => GPU.mobileLT(2) ? 16384 : GPU.mobileLT(4) ? 65536 : GPU.lt(2) ? 16384 : GPU.lt(3) ? 65536 : 262144;
    _this.logoParticleCount = _ => GPU.mobileLT(3) || GPU.lt(2) ? 16384 : 65536;
    _this.hideChain = _ => !!GPU.mobileLT(4) || !!GPU.lt(2);
    _this.lensStreak = _ => !GPU.lt(3) && !GPU.mobileLT(3);
    _this.pingPongRender = _ => _this.capFPS() < 40 ? GPU.lt(0) || GPU.mobileLT(1) : !!GPU.lt(3) || !!GPU.mobileLT(3);
    _this.bloom = _ => !GPU.lt(3) && !GPU.mobileLT(3);
    _this.volumetricLight = _ => !!Device.graphics.webgl.webgl2 && !GPU.lt(2) && !GPU.mobileLT(2);
    _this.interactiveTubes = _ => !!_this.volumetricLight();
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
}, "static");
Class(function TreeFBR(_mesh, _shader, _input, _group) {
  const _this = this;
  Inherit(_this, Component);
  Inherit(_this, XComponent);
  _this.fragName = "TreeFBR";
  _this.contexts = "Component";
  _this.mesh = _mesh;
  _this.shader = _shader;
  _this.uilInput = _input;
  _this.uilFolder = _group;
  if (_this.uilFolder?.addButton) {
    let a = _this.uilFolder;
    _this.uilFolder = _this.uilInput;
    _this.uilInput = a;
  }
  this.isFragment = true;
  var _promises = [];
  (async function () {
    if (_this.element) {
      _this.element.onMountedHook = _ => _this.onMounted?.();
    }
    _this.mesh = _mesh;
    _this.shader = _shader;
    _this.uilInput = _input;
    _this.uilFolder = _group;
    if (_this.uilFolder?.addButton) {
      let a = _this.uilFolder;
      _this.uilFolder = _this.uilInput;
      _this.uilInput = a;
    }
    if (_this.parent?.layers) {
      _this.layers = _this.parent.layers;
    }
    if (_this.layout?.getAllLayers) {
      _this.layers = await _this.layout.getAllLayers();
    }
    fbr(_this.shader);
    _this.shader.addUniforms({
      uScroll: {
        value: 1
      }
    });
    _this.onInit = async _ => {
      if (!Global.PLAYGROUND) {
        let video = await _this.get("ViewController/video");
        _this.shader.uniforms.tVideo = video.uniform;
      }
    };
    let root = _this.findParent("TreeScene");
    _this.startRender(_ => {
      if (root && root.scrollProgress != null) {
        _this.shader.uniforms.uScroll.value = root.scrollProgress;
      }
    });
    if (_this.layers.camera) {
      _this.layers.camera.lock();
    }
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
Class(function TreeMirror(_input, _group) {
  const _this = this;
  Inherit(_this, Object3D);
  Inherit(_this, XComponent);
  _this.fragName = "TreeMirror";
  _this.contexts = "Object3D";
  _this.uilInput = _input;
  _this.uilFolder = _group;
  this.isFragment = true;
  var _promises = [];
  (async function () {
    if (_this.element) {
      _this.element.onMountedHook = _ => _this.onMounted?.();
    }
    _this.uilInput = _input;
    _this.uilFolder = _group;
    if (_this.parent?.layers) {
      _this.layers = _this.parent.layers;
    }
    if (_this.layout?.getAllLayers) {
      _this.layers = await _this.layout.getAllLayers();
    }
    await _this.waitLayers();
    let mirror = _this.createFragment(FX.Mirror, _this.layers.water.mesh, {
      size: 1024
    });
    mirror.start();
    for (let key in _this.layers) {
      if (_this.layers[key].shader) {
        console.log(key);
        mirror.add(_this.layers[key]);
      }
    }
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
Class(function TreeScene(_params, ...restArgs) {
  const _this = this;
  Inherit(_this, FragFXScene, "TreeScene");
  Inherit(_this, XComponent);
  _this.fragName = "TreeScene";
  _this.contexts = "FragFXScene, \"TreeScene\"";
  _this.params = _params;
  _this.args = arguments;
  this.isFragment = true;
  var _promises = [];
  (async function () {
    if (_this.element) {
      _this.element.onMountedHook = _ => _this.onMounted?.();
    }
    _this._initFXScene(World.NUKE, null, {
      format: undefined,
      type: undefined,
      minFilter: undefined,
      magFilter: undefined,
      multiRenderTarget: undefined,
      mipmaps: undefined,
      screenQuad: undefined,
      vrMode: undefined,
      multisample: undefined,
      samplesAmount: undefined
    });
    (_this.nuke || World.NUKE).paused = true;
    _this.params = _params;
    _this.args = arguments;
    if (_this.parent?.layers) {
      _this.layers = _this.parent.layers;
    }
    if (_this.layout?.getAllLayers) {
      _this.layers = await _this.layout.getAllLayers();
    }
    _this.uniforms = {
      uRGBStrength: {
        value: 1
      },
      uContrast: {
        value: new Vector2(1, 1)
      }
    };
    _this.startRender(_ => {
      if (_this.scrollProgress != null) {
        _this.layers.wrapper.rotation.y = Math.radians(180) + Math.radians(-60) * (-0.5 + _this.scrollProgress);
        _this.layers.camera.position.z = (Device.mobile ? 40 : 35) - _this.scrollProgress * 15;
        _this.layers.cables.shader.uniforms.uLight.value.x = -0.5 + _this.scrollProgress;
      }
    });
    _this.onInit = async _ => {};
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
    _this.composite = _this.initClass(NukePass, AppState.createLocal({
      shader: "TreeSceneComposite",
      uniforms: _this.uniforms
    }, true));
    if (_this.composite.isFragment) {
      _promises.push(_this.wait(_this.composite, "__ready"));
    }
    if (_this.nuke) {
      _this.composite.texture = _this.nuke.rttBuffer;
    }
    if (_this.composite.upload || _this.composite.pass) {
      (_this.nuke || World.NUKE).add(_this.composite.pass instanceof NukePass ? _this.composite.pass : _this.composite);
      ShaderUIL.add(_this.composite.pass instanceof NukePass ? _this.composite.pass : _this.composite);
    }
    (_this.nuke || World.NUKE).paused = false;
    _promises = null;
    _this.flag?.("__ready", true);
    _this.onInit?.();
  })();
});
Class(function TreeWaterShader(_mesh, _shader, _input, _group) {
  const _this = this;
  Inherit(_this, Component);
  Inherit(_this, XComponent);
  _this.fragName = "TreeWaterShader";
  _this.contexts = "Component";
  _this.mesh = _mesh;
  _this.shader = _shader;
  _this.uilInput = _input;
  _this.uilFolder = _group;
  if (_this.uilFolder?.addButton) {
    let a = _this.uilFolder;
    _this.uilFolder = _this.uilInput;
    _this.uilInput = a;
  }
  this.isFragment = true;
  var _promises = [];
  (async function () {
    if (_this.element) {
      _this.element.onMountedHook = _ => _this.onMounted?.();
    }
    _this.mesh = _mesh;
    _this.shader = _shader;
    _this.uilInput = _input;
    _this.uilFolder = _group;
    if (_this.uilFolder?.addButton) {
      let a = _this.uilFolder;
      _this.uilFolder = _this.uilInput;
      _this.uilInput = a;
    }
    if (_this.parent?.layers) {
      _this.layers = _this.parent.layers;
    }
    if (_this.layout?.getAllLayers) {
      _this.layers = await _this.layout.getAllLayers();
    }
    fbr(_this.shader);
    _this.shader.addUniforms({
      tWaterNormal: {
        value: null,
        getTexture: Utils3D.getRepeatTexture
      },
      uSpeed: {
        value: 1
      },
      uScale: {
        value: 1
      },
      uWaterUVStrength: {
        value: 1
      },
      uBrightness: {
        value: 1
      }
    });
    let mirror = _this.createFragment(FX.Mirror, _this.mesh, {
      size: 1024
    });
    mirror.start();
    _this.onInit = async _ => {
      let video = await _this.get("ViewController/video");
      _this.shader.uniforms.tVideo = video.uniform;
      await _this.waitLayers();
      for (let key in _this.layers) {
        if (key == "water") {
          continue;
        }
        let layer = _this.layers[key];
        if (key == "logo_particle") {
          layer = layer.layers.logo;
          await layer.ready();
          layer = layer.mesh;
        }
        if (layer.shader && layer.clone) {
          mirror.add(layer);
        }
      }
    };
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
Class(function TriangleInstance(_proton, _group, _input) {
  const _this = this;
  Inherit(_this, Component);
  Inherit(_this, Object3D);
  Inherit(_this, XComponent);
  _this.fragName = "TriangleInstance";
  _this.contexts = "Component,Object3D";
  _this.proton = _proton;
  _this.uilInput = _input;
  _this.uilFolder = _group;
  this.isFragment = true;
  var _promises = [];
  (async function () {
    if (_this.element) {
      _this.element.onMountedHook = _ => _this.onMounted?.();
    }
    _this.proton = _proton;
    _this.uilInput = _input;
    _this.uilFolder = _group;
    if (_this.parent?.layers) {
      _this.layers = _this.parent.layers;
    }
    if (_this.layout?.getAllLayers) {
      _this.layers = await _this.layout.getAllLayers();
    }
    let geom = function createEquilateralTriangleGeometry(sideLength) {
      const height = sideLength * Math.sqrt(3) / 2;
      const vertices = new Float32Array([0, height, 0, -sideLength / 2, 0, 0, sideLength / 2, 0, 0]);
      const geometry = new Geometry();
      geometry.addAttribute("position", new GeometryAttribute(vertices, 3));
      geometry.computeVertexNormals();
      return geometry;
    }(0.5);
    _this.proton.applyToInstancedGeometry(geom);
    let shader = _this.createFragment(Shader, "TriangleParticleShader", {});
    let mesh = new Mesh(geom, shader);
    _this.add(mesh);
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
Class(function TubeController(_proton, _group, _input) {
  const _this = this;
  Inherit(_this, Component);
  Inherit(_this, XComponent);
  _this.fragName = "TubeController";
  _this.contexts = "Component";
  _this.proton = _proton;
  _this.uilInput = _input;
  _this.uilFolder = _group;
  this.isFragment = true;
  var _promises = [];
  (async function () {
    if (_this.element) {
      _this.element.onMountedHook = _ => _this.onMounted?.();
    }
    _this.proton = _proton;
    _this.uilInput = _input;
    _this.uilFolder = _group;
    if (_this.parent?.layers) {
      _this.layers = _this.parent.layers;
    }
    if (_this.layout?.getAllLayers) {
      _this.layers = await _this.layout.getAllLayers();
    }
    _this.proton.tubes.useColor();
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
Class(function TubePlayer(_params, ...restArgs) {
  const _this = this;
  Inherit(_this, PlayerView2);
  Inherit(_this, XComponent);
  _this.fragName = "TubePlayer";
  _this.contexts = "PlayerView2";
  _this.params = _params;
  _this.args = arguments;
  this.isFragment = true;
  var _promises = [];
  (async function () {
    if (_this.element) {
      _this.element.onMountedHook = _ => _this.onMounted?.();
    }
    _this.params = _params;
    _this.args = arguments;
    if (_this.parent?.layers) {
      _this.layers = _this.parent.layers;
    }
    if (_this.layout?.getAllLayers) {
      _this.layers = await _this.layout.getAllLayers();
    }
    const move = new Group();
    const pos = move.position;
    const camera = _this.params.camera;
    const tubes = _this.params.proton.tubes;
    const velocity = _this.createFragment(VelocityTracker, pos);
    const velVec = new Vector3();
    if (_this.params.local) {
      _this.setPlayerData("color", function getColor() {
        let hue = Math.random(0, 1, 4);
        let color = new Color();
        let hsl = new ColorHSL(hue, 0.5, 0.6);
        color.setHSL(hsl);
        return color.getHexString();
      }());
    }
    let color = new Color();
    _this.bind(_this.state, "color", value => {
      color.set(value);
    });
    if (_this.bindLink) {
      _this.bindLink(move, "move");
    }
    let pos2 = new Vector3();
    let dist = new Vector3();
    _this.startRender(_ => {
      if (_this.params.local) {
        let z = 40;
        pos.copy(ScreenProjection.find(camera).unproject(Mouse, Stage, z));
      }
      velocity.update();
    });
    _this.startRender(_ => {
      if (!(_this.get("ViewController/visibleV") < 0.99) || Mouse.delta.length() != 0) {
        dist.subVectors(pos, pos2);
        if (!(dist.length() < 0.5)) {
          velVec.copy(velocity.value).normalize().multiplyScalar(0.4);
          tubes.release(pos, 1, 0.3, velVec, color);
          pos2.copy(pos);
        }
      }
    }, 60);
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
Class(function TubeShader(_mesh, _shader, _input, _group) {
  const _this = this;
  Inherit(_this, Component);
  Inherit(_this, XComponent);
  _this.fragName = "TubeShader";
  _this.contexts = "Component";
  _this.mesh = _mesh;
  _this.shader = _shader;
  _this.uilInput = _input;
  _this.uilFolder = _group;
  if (_this.uilFolder?.addButton) {
    let a = _this.uilFolder;
    _this.uilFolder = _this.uilInput;
    _this.uilInput = a;
  }
  this.isFragment = true;
  var _promises = [];
  (async function () {
    if (_this.element) {
      _this.element.onMountedHook = _ => _this.onMounted?.();
    }
    _this.mesh = _mesh;
    _this.shader = _shader;
    _this.uilInput = _input;
    _this.uilFolder = _group;
    if (_this.uilFolder?.addButton) {
      let a = _this.uilFolder;
      _this.uilFolder = _this.uilInput;
      _this.uilInput = a;
    }
    if (_this.parent?.layers) {
      _this.layers = _this.parent.layers;
    }
    if (_this.layout?.getAllLayers) {
      _this.layers = await _this.layout.getAllLayers();
    }
    fbr(_this.shader);
    _this.shader.addUniforms({
      tRefraction: {
        value: null
      },
      transparent: true
    });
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
Class(function TubesInteraction(_params, ...restArgs) {
  const _this = this;
  Inherit(_this, Frag3D, "TubesInteraction");
  Inherit(_this, MultiplayerEnvironment2);
  Inherit(_this, XComponent);
  _this.fragName = "TubesInteraction";
  _this.contexts = "Frag3D, \"TubesInteraction\",MultiplayerEnvironment2";
  _this.params = _params;
  _this.args = arguments;
  this.isFragment = true;
  var _promises = [];
  (async function () {
    if (_this.element) {
      _this.element.onMountedHook = _ => _this.onMounted?.();
    }
    _this.params = _params;
    _this.args = arguments;
    if (_this.parent?.layers) {
      _this.layers = _this.parent.layers;
    }
    if (_this.layout?.getAllLayers) {
      _this.layers = await _this.layout.getAllLayers();
    }
    await _this.layers.particles.ready();
    await _this.layers.particles.tubes.ready();
    _this.layers.particles.tubes.shader.set("tRefraction", _this.params.refraction);
    _this.params.scene.add(_this.group);
    _this.layers.particles.tubes.mesh.visible = true;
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
    _this.ref_MultiplayerConfig2203 = _this.initClass(MultiplayerConfig2, AppState.createLocal({
      server: "wss://s.dreamwave.network/ws",
      roomKey: "atv6",
      playerClass: "TubePlayer",
      maxInRoom: 3,
      data: {
        camera: _this.params.camera,
        proton: _this.layers.particles,
        alwaysOn: false
      }
    }, true));
    if (_this.ref_MultiplayerConfig2203.isFragment) {
      _promises.push(_this.wait(_this.ref_MultiplayerConfig2203, "__ready"));
    }
    _this.ref_TubePlayer168 = _this.initClass(TubePlayer, AppState.createLocal({
      local: 1,
      camera: _this.params.camera,
      proton: _this.layers.particles
    }, true));
    if (_this.ref_TubePlayer168.isFragment) {
      _promises.push(_this.wait(_this.ref_TubePlayer168, "__ready"));
    }
    _promises = null;
    _this.flag?.("__ready", true);
    _this.onInit?.();
  })();
});
Class(function UILControl(_params, ...restArgs) {
  const _this = this;
  Inherit(_this, Element);
  Inherit(_this, XComponent);
  _this.fragName = "UILControl";
  _this.contexts = "Element";
  _this.params = _params;
  _this.args = arguments;
  this.isFragment = true;
  var _promises = [];
  (async function () {
    if (_this.element) {
      _this.element.onMountedHook = _ => _this.onMounted?.();
    }
    _this.params = _params;
    _this.args = arguments;
    if (_this.parent?.layers) {
      _this.layers = _this.parent.layers;
    }
    if (_this.layout?.getAllLayers) {
      _this.layers = await _this.layout.getAllLayers();
    }
    var _onChange = () => {};
    _this.element.attr("data-type", "UILControl");
    _this.element.div._this = _this;
    let _onFinishChange = () => {};
    function isEqual(a, b) {
      if (Array.isArray(a) || Array.isArray(b)) {
        return a + "" == b + "";
      } else if (typeof a == "object" || typeof b == "object") {
        return JSON.stringify(a) === JSON.stringify(b);
      } else {
        return a === b;
      }
    }
    function clone(value) {
      if (Array.isArray(value)) {
        return [...value];
      } else if (value === null) {
        return "";
      } else if (typeof value == "object") {
        return Object.assign({}, value);
      } else {
        return value;
      }
    }
    _this.element.goob("\n    & {\n        padding: calc(var(--spacing) / 2) var(--spacing);\n        width: 100%;\n    }\n");
    _this.init = (id, opts = {}) => {
      _this.id = id;
      _this.opts = opts;
      _this.setValue(clone(opts.value));
      _this.previous = clone(_this.value);
      if (_this.value) {
        _this.set("value", _this.value);
      }
      _this.setLabel(opts.label || id);
      _this.element.attr("data-id", id);
    };
    _this.finish = (history = true) => {
      _onFinishChange(_this.value);
      if (!isEqual(_this.value, _this.previous)) {
        if (history) {
          UILHistory.set(_this, _this.previous);
        }
        UILLocalStorage.set(_this.id, _this.value);
        UILStorage.set(_this.id, _this.value);
        _this.previous = clone(_this.value);
      }
    };
    _this.force = value => {
      _this.setValue(clone(value));
      _this.finish(false);
    };
    _this.debounce = (callback, time = 250) => {
      let interval;
      return (...args) => {
        clearTimeout(interval);
        interval = setTimeout(() => {
          interval = null;
          callback(...args);
        }, time);
      };
    };
    _this.onChange = cb => {
      _onChange = cb;
      return _this;
    };
    _this.onFinishChange = cb => {
      _onFinishChange = cb;
      return _this;
    };
    _this.getValue = function () {
      return _this.value;
    };
    _this.setValue = value => {
      if (!isEqual(value, _this.value)) {
        _this.value = clone(value);
        if (_this.update) {
          _this.update(_this.value);
        }
        if (typeof _onChange == "function") {
          _onChange(_this.value);
        }
      }
    };
    _this.getView = function () {
      return _this.view;
    };
    _this.setView = view => {
      if (_this.view) {
        _this.view.destroy();
      }
      _this.view = view;
      _this.content.add(_this.view);
    };
    _this.hide = function () {
      _this.visible = false;
      _this.element.css({
        display: "none"
      });
      return _this;
    };
    _this.show = function () {
      _this.visible = true;
      _this.element.css({
        display: "inline-block"
      });
      return _this;
    };
    _this.isVisible = function () {
      return _this.visible;
    };
    _this.setLabel = label => {
      _this.label = label;
      _this.state.set("label", label);
    };
    _this.setDescription = function (desc) {
      console.log("description: " + desc);
      _this.label.attr("title", desc);
    };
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
}, _ => {
  UILControl.infoIcon = "<span><svg xmlns=\"http://www.w3.org/2000/svg\" width=\"12\" height=\"12\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><circle cx=\"12\" cy=\"12\" r=\"10\"/><path d=\"M9 9a3 3 0 016 1c0 2-3 3-3 3M12 17h0\"/></svg></span>";
});
Class(function UILControlButton(_params, ...restArgs) {
  const _this = this;
  Inherit(_this, UILControl);
  Inherit(_this, XComponent);
  _this.fragName = "UILControlButton";
  _this.contexts = "UILControl";
  _this.params = _params;
  _this.args = arguments;
  this.isFragment = true;
  var _promises = [];
  (async function () {
    if (_this.element) {
      _this.element.onMountedHook = _ => _this.onMounted?.();
    }
    _this.initClass(FragUIHelper, {
      _type: "UI",
      refName: "unnamed",
      children: [{
        className: "form-group",
        _type: "div",
        refName: "unnamed",
        children: [{
          htmlFor: "$state.groupId",
          _type: "label",
          _innerText: "$state.label",
          refName: "componentLabel",
          children: []
        }, {
          id: "$state.groupId",
          className: "content",
          _type: "div",
          refName: "unnamed",
          children: [{
            view: "UILInputButton",
            data: "$data",
            _type: "ViewState",
            refName: "unnamed",
            children: []
          }]
        }]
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
    _this.params = Object.assign({}, {
      id: _this.params
    }, {
      options: restArgs[0]
    });
    _this.state.set("id", _this.params.id);
    _this.state.set("groupId", `${_this.params.id}-group`);
    _this.data = new StateArray(_this.params.options.actions);
    _this.init(_this.params.id, _this.params.options);
    if (_this.params.options.hideLabel) {
      _this.element.classList().add("hide-label");
      _this.componentLabel.classList().add("visibility-hidden");
    }
    _this.setTitle = title => {
      _this.data.forEach(button => {
        button.title = title;
      });
    };
    _this.element.goob("\n    .button {\n        width: 100%;\n    }\n\n    &.hide-label {\n        .form-group,\n        .content {\n            width: 100%;\n            max-width: 100% !important;\n        }\n\n    }\n    \n    .UILInputButton + .UILInputButton {\n        margin-top: 2px;\n    }\n");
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
Class(function UILControlCheckbox(_params, ...restArgs) {
  const _this = this;
  Inherit(_this, UILControl);
  Inherit(_this, XComponent);
  _this.fragName = "UILControlCheckbox";
  _this.contexts = "UILControl";
  _this.params = _params;
  _this.args = arguments;
  this.isFragment = true;
  var _promises = [];
  (async function () {
    function handleChecked(isChecked) {
      _this.checkboxInput.div.checked = isChecked;
      if (isChecked) {
        _this.checkboxInput.div.setAttribute("checked", _this.value);
      } else {
        _this.checkboxInput.div.removeAttribute("checked");
      }
    }
    function handleClick() {
      _this.value = !_this.value;
      _this.state.set("isChecked", _this.value);
      _this.finish();
    }
    if (_this.element) {
      _this.element.onMountedHook = _ => _this.onMounted?.();
    }
    _this.initClass(FragUIHelper, {
      _type: "UI",
      refName: "unnamed",
      children: [{
        className: "form-group",
        _type: "div",
        refName: "unnamed",
        children: [{
          id: "$state.labelId",
          className: "label",
          _type: "div",
          _innerText: "$state.label",
          refName: "unnamed",
          children: []
        }, {
          className: "checkbox",
          _type: "div",
          refName: "unnamed",
          children: [{
            type: "checkbox",
            id: "$state.id",
            ariaLabelledBy: "$state.labelId",
            checked: "$state.isChecked",
            _type: "input",
            refName: "checkboxInput",
            children: []
          }, {
            htmlFor: "$state.id",
            _type: "label",
            _innerText: "$state.label",
            refName: "checkboxLabel",
            children: []
          }]
        }]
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
    _this.params = Object.assign({}, {
      id: _this.params
    }, {
      options: restArgs[0]
    });
    _this.state.set("id", _this.params.id);
    _this.init(_this.params.id, _this.params.options);
    (function initListeners() {
      _this.checkboxInput.click(handleClick);
    })();
    _this.onInit = () => {
      _this.state.set("labelId", `${_this.id}-label`);
      _this.state.set("isChecked", _this.params.options?.value);
      _this.state.bind("isChecked", handleChecked);
    };
    _this.element.goob("\n    & {\n        width: 50%;\n        \n        > .label, .content {\n            display: none;\n        }\n    }\n\n    .form-group > *:last-child {\n        width: auto;\n    }\n\n    .UILControlCheckbox:nth-of-type(even) {\n        padding-left: calc(var(--spacing-small) / 2);\n    }\n\n    .UILControlCheckbox:nth-of-type(odd) {\n        padding-right: calc(var(--spacing-small) / 2);\n    }\n\n\n");
    _this.update = () => {
      _this.state.set("isChecked", _this.value);
    };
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
Class(function UILControlColor(_params, ...restArgs) {
  const _this = this;
  Inherit(_this, UILControl);
  Inherit(_this, XComponent);
  _this.fragName = "UILControlColor";
  _this.contexts = "UILControl";
  _this.params = _params;
  _this.args = arguments;
  this.isFragment = true;
  var _promises = [];
  (async function () {
    function onColorInput() {
      _this.state.set("value", _this.colorInput.div.value);
      Utils.debounce(_this.finish, 200);
    }
    function onTextInput() {
      _this.state.set("value", _this.textInput.div.value);
      Utils.debounce(_this.finish, 200);
    }
    function onTextClick() {
      _this.textInput.div.focus();
      _this.textInput.div.select();
    }
    function finishChange() {
      _this.finish();
    }
    if (_this.element) {
      _this.element.onMountedHook = _ => _this.onMounted?.();
    }
    _this.initClass(FragUIHelper, {
      _type: "UI",
      refName: "unnamed",
      children: [{
        className: "form-group UIL",
        _type: "div",
        refName: "unnamed",
        children: [{
          _type: "label",
          _innerText: "$state.label",
          refName: "unnamed",
          children: []
        }, {
          className: "color-input",
          _type: "div",
          refName: "unnamed",
          children: [{
            className: "color-selector",
            _type: "div",
            refName: "unnamed",
            children: [{
              _type: "label",
              refName: "unnamed",
              children: [{
                className: "color-chip",
                _type: "div",
                refName: "colorChip",
                children: []
              }]
            }, {
              className: "color-text no-style",
              type: "text",
              _type: "input",
              refName: "textInput",
              children: []
            }, {
              id: "color",
              name: "color",
              type: "color",
              className: "color-box hidden",
              _type: "input",
              refName: "colorInput",
              children: []
            }]
          }]
        }]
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
    _this.params = Object.assign({}, {
      id: _this.params
    }, {
      options: restArgs[0]
    });
    _this.state.set("id", _this.params.id);
    _this.state.set("value", _this.params.options.value);
    _this.state.bind("value", _this.textInput);
    _this.bindState(_this.state, "value", function handleColorState(color) {
      _this.setValue(_this.state.value);
      (function updateUI() {
        _this.colorChip.div.style.backgroundColor = _this.state.get("value");
        _this.colorInput.div.value = _this.state.get("value");
      })();
    });
    _this.colorInput.div.value = _this.params.options.value;
    _this.init(_this.params.id, _this.params.options);
    (function initListeners() {
      _this.colorInput.div.addEventListener("input", onColorInput, false);
      _this.colorInput.div.addEventListener("blur", finishChange, false);
      _this.textInput.div.addEventListener("input", onTextInput, false);
      _this.textInput.div.addEventListener("click", onTextClick, false);
      _this.textInput.div.addEventListener("blur", finishChange, false);
    })();
    _this.update = function () {
      _this.state.set("value", _this.value);
    };
    _this.onDestroy = function () {
      _this.colorInput.div.removeEventListener("input", onInput, false);
      _this.colorInput.div.removeEventListener("blur", finishChange, false);
    };
    _this.element.goob("\n    & {}\n\n    #color {\n        cursor: pointer;\n    }\n\n    .color-box {\n        max-width: 35px;\n    }\n\n    .color-text {\n        -webkit-appearance: none;\n                appearance: none;\n        margin: 0;\n        border: 0;\n        outline: 0;\n        font: var(--label2);\n        color: var(--font-color-highlight);\n        background: transparent;\n        position: absolute;\n        width: 100%;\n        height: 100%;\n        top: 0;\n        left: 0;\n        padding: 0 0 0 37px;\n    }\n");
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
Class(function UILControlFile(_params, ...restArgs) {
  const _this = this;
  Inherit(_this, UILControl);
  Inherit(_this, XComponent);
  _this.fragName = "UILControlFile";
  _this.contexts = "UILControl";
  _this.params = _params;
  _this.args = arguments;
  this.isFragment = true;
  var _promises = [];
  (async function () {
    if (_this.element) {
      _this.element.onMountedHook = _ => _this.onMounted?.();
    }
    _this.initClass(FragUIHelper, {
      _type: "UI",
      refName: "unnamed",
      children: [{
        className: "form-group",
        _type: "div",
        refName: "unnamed",
        children: [{
          id: "$state.id",
          _type: "label",
          _innerText: "$state.label",
          refName: "unnamed",
          children: []
        }, {
          className: "content",
          _type: "div",
          refName: "unnamed",
          children: [{
            title: "$state.fileUrl",
            _type: "div",
            refName: "previewImage",
            children: []
          }, {
            type: "text",
            id: "geometry-text-input",
            ariaLabelledBy: "$state.id",
            placeholder: "$state.placeholder",
            _type: "input",
            refName: "inputText",
            children: []
          }, {
            type: "file",
            id: "$state.inputFileId",
            ariaLabelledBy: "$state.id",
            _type: "input",
            refName: "inputFile",
            children: []
          }, {
            _type: "button",
            _innerText: "Select File",
            refName: "inputButton",
            children: []
          }]
        }]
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
    _this.params = Object.assign({}, {
      id: _this.params
    }, {
      options: restArgs[0]
    });
    _this.state.set("id", _this.params.id);
    _this.state.set("inputFileId", _this.params.id + "-inputFile");
    _this.state.set("inputTextId", _this.params.id + "-inputText");
    _this.state.set("placeholder", _this.params.options.relative);
    const ogValues = {
      src: _this.params.options.src || "",
      relative: _this.params.options.relative || "",
      prefix: _this.params.options.prefix || "",
      filename: _this.params.options.filename || ""
    };
    function togglePreviewImage() {
      if (_this.state.hasFile) {
        _this.previewImage.show();
      } else {
        _this.previewImage.hide();
      }
    }
    function setPreviewImage() {
      _this.element.div.style.setProperty("--preview-background", `url(${_this.state.get("fileUrl")})`);
    }
    async function inputFileChange(event) {
      let file = event.target.files[0];
      _this.state.set("hasFile", true);
      _this.value.filename = file.name;
      _this.value.relative = function getRelative() {
        if (_this.inputText.div.value.includes(_this.value.prefix)) {
          return _this.inputText.div.value.replace(_this.value.prefix, "");
        } else {
          return _this.inputText.div.value;
        }
      }();
      _this.value.src = function getSrc() {
        if (_this.value.filename && _this.value.filename.includes("http")) {
          return _this.value.filename;
        } else {
          return `${_this.value.prefix ? _this.value.prefix + "/" : ""}${_this.value.relative ? _this.value.relative + "/" : ""}${_this.value.filename}`;
        }
      }();
      _this.finish();
    }
    async function inputTextChange(event) {
      if (event.target.value) {
        _this.inputText.val().includes(["World", "SceneLayout"]);
        _this.value = {
          src: "",
          relative: _this.inputText.val(),
          prefix: "",
          filename: ""
        };
        _this.finish();
      }
    }
    _this.value = Object.assign({}, ogValues);
    _this.inputFile.classList().add("sr-only");
    _this.inputButton.classList().add("small");
    _this.init(_this.params.id, _this.params.options);
    togglePreviewImage();
    (function toggleTextInput() {
      _this.inputText.show();
    })();
    (function initListeners() {
      _this.inputButton.click(() => _this.inputFile.div.click());
      _this.inputFile.bind("change", inputFileChange);
      _this.inputText.bind("change", inputTextChange);
      _this.bindState(_this.state, "fileUrl", setPreviewImage);
      _this.bindState(_this.state, "hasFile", togglePreviewImage);
    })();
    _this.onInit = () => {
      if (_this.value && _this.value.src) {
        _this.state.set("hasFile", true);
        _this.state.set("fileUrl", _this.value.src);
        _this.inputText.div.value = _this.value.filename;
      }
    };
    _this.force = function (value, isClipboard) {};
    _this.onDestroy = function () {};
    _this.element.goob("\n    & {}\n\n    .path {\n        margin-bottom: var(--spacing-small);\n    }\n\n    .content {\n        display: flex;\n        flex-direction: column;\n        gap: var(--spacing-small);\n    }\n\n    .previewImage {\n        background-image: var(--preview-background);\n        background-size: cover;\n        background-position: center;\n        background-repeat: no-repeat;\n        width: 100%;\n        aspect-ratio: 16 / 9;\n        display: none;\n    }\n");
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
Class(function UILControlImage(_params, ...restArgs) {
  const _this = this;
  Inherit(_this, UILControl);
  Inherit(_this, XComponent);
  _this.fragName = "UILControlImage";
  _this.contexts = "UILControl";
  _this.params = _params;
  _this.args = arguments;
  this.isFragment = true;
  var _promises = [];
  (async function () {
    function openFilePicker() {
      new UILExternalFilePicker(filePickerSelected, "textures");
    }
    function filePickerSelected(value) {
      console.log("file selected: " + value);
      if (window.UIL_REMOTE) {
        console.warn("UIL_REMOTE is not supported when using file picker!");
      }
      const v = {
        compressed: false,
        filename: value.split("/").last(),
        prefix: "assets/images",
        relative: "assets/images",
        src: `assets/images/${value}`
      };
      _this.force(v, true);
      _this.finish();
    }
    async function supportsKtx2() {
      if (Dev.supportsKtx2 === undefined) {
        try {
          await Dev.execUILScript("compressktx2", {
            options: ["--help"],
            output: "",
            src: []
          });
          Dev.supportsKtx2 = true;
        } catch (error) {
          console.log("%cKTX2 support not found in this project%c. 💁‍️ See https://www.notion.so/a91bbc09b19d4475bfc5bcb8d6048d70 for upgrade instructions", "background-color: #ffde7b", "background-color: unset");
          Dev.supportsKtx2 = false;
        }
      }
      return Dev.supportsKtx2;
    }
    async function compressKtx2() {
      let result;
      let path = _this.value.src.split("?")[0];
      if (_this.params.options.compressOptions?.cube) {
        _this.compress.bg("#fdb460").html("Cubemap");
        let [output, src] = function parseCubePaths(path) {
          let info = Utils3D.splitCubemapPath(path);
          let src = Utils3D.getCubemapFacePaths(info);
          return [`${info.prefix}.ktx2`, src];
        }(path);
        result = await Dev.execUILScript("compressktx2", {
          options: ["--genmipmap", "--encode", "etc1s", "--cubemap"],
          output: output,
          src: src
        });
      } else {
        let noext = function removeImageExtension(filename) {
          const lastDotIndex = filename.lastIndexOf(".");
          if (lastDotIndex !== -1) {
            return filename.substring(0, lastDotIndex);
          } else {
            return filename;
          }
        }(path.split("/").last());
        let folder = function getFolderPath(url) {
          if ((url = url.split("/")).last().includes(".")) {
            url.pop();
          }
          return url.join("/");
        }(path);
        result = await Dev.execUILScript("compressktx2", {
          options: ["--genmipmap", "--encode", "etc1s"],
          output: `${folder}/${noext}.ktx2`,
          src: [path]
        });
      }
      return result !== "Error";
    }
    async function compressClick() {
      if (!_this.value.src || _this.flag("compressPending")) {
        return;
      }
      _this.flag("compressPending", true);
      _this.compress.bg("#f4ee42").text("---");
      let success = false;
      try {
        if (await supportsKtx2()) {
          success = await compressKtx2();
        } else if ((await Dev.execUILScript("compressktx", {
          src: _this.value.src.split("?")[0]
        })) !== "Error") {
          success = true;
        }
      } catch (error) {
        console.error(error);
      }
      if (success) {
        _this.compress.bg("#46f441").html("Success");
      } else {
        _this.compress.bg("#f44141").html("Failed");
      }
      _this.flag("compressPending", false);
      _this.finish();
    }
    async function checkChange() {
      let compressed = !!_this.check.div.checked;
      if (compressed && (await supportsKtx2())) {
        compressed = "ktx2";
      }
      _this.value.compressed = compressed;
      _this.value.useCompressed = !!compressed;
      _this.finish();
    }
    async function change() {
      let file = _this.picker.div.files[0];
      if (!file) {
        return;
      }
      let name = file.name;
      if (window.UIL_REMOTE) {
        const {
          customMetadata: customMetadata
        } = await UILStorage.uploadFileToRemoteBucket({
          file: file,
          progress: _this.progress
        });
        name = customMetadata.path;
      }
      _this.value.filename = name;
      _this.value.relative = function getRelative() {
        if (_this.value.filename.includes("http")) {
          return "";
        } else if (_this.value.relative.includes(_this.value.prefix)) {
          return _this.value.relative.replace(`${_this.value.prefix}`, "");
        } else {
          return _this.value.relative;
        }
      }();
      _this.value.src = function getSrc() {
        if (_this.value.filename.includes("http")) {
          return _this.value.filename;
        } else {
          return `${_this.value.prefix ? _this.value.prefix + "/" : ""}${_this.value.relative ? _this.value.relative + "/" : ""}${_this.value.filename}`;
        }
      }();
      _this.value.compressed = !!_this.check.div.checked;
      _this.value.useCompressed = _this.value.compressed;
      let compressed = !!_this.check.div.checked;
      if (compressed && (await supportsKtx2())) {
        compressed = "ktx2";
      }
      _this.value.compressed = compressed;
      _this.value.useCompressed = !!compressed;
      if (await function imageExists(url) {
        return !!url.includes("http") || (url = Assets.getPath(url), fetch(url).then(event => event.status != 404).catch(error => console.warn("UILControlImage image url validation failed", error)));
      }(_this.value.src)) {
        _this.value = Object.assign({}, _this.value);
        _this.picker.div.value = "";
        _this.picker.attr("title", _this.value.src);
        _this.img.css({
          backgroundImage: `url(${Assets.getPath(_this.value.src)})`
        });
        _this.delete.show();
        _this.finish();
      } else {
        _this.picker.div.value = "";
        console.warn("UIL: Could not find image", _this.value);
        alert(`"${_this.value.src}" not found!\nMake sure "relative path" is correct.`);
      }
    }
    function deleteImage() {
      _this.value = {
        src: "",
        relative: "",
        prefix: "assets/images",
        filename: "",
        useCompressed: false
      };
      _this.input.div.value = "";
      _this.picker.div.value = "";
      _this.picker.attr("title", null);
      _this.img.css({
        backgroundImage: ""
      });
      _this.delete.hide();
      _this.value = Object.assign({}, _this.value);
      _this.finish();
    }
    function inputChange() {
      _this.value.relative = _this.input.div.value;
    }
    if (_this.element) {
      _this.element.onMountedHook = _ => _this.onMounted?.();
    }
    _this.initClass(FragUIHelper, {
      _type: "UI",
      refName: "unnamed",
      children: [{
        className: "form-group",
        _type: "div",
        refName: "unnamed",
        children: [{
          htmlFor: "image",
          _type: "label",
          _innerText: "$state.label",
          refName: "unnamed",
          children: []
        }, {
          type: "text",
          className: "path",
          _type: "input",
          refName: "input",
          children: []
        }]
      }, {
        className: "wrapper",
        _type: "div",
        refName: "unnamed",
        children: [{
          className: "preview",
          _type: "div",
          refName: "unnamed",
          children: [{
            _type: "div",
            refName: "img",
            children: []
          }, {
            className: "picker",
            type: "file",
            id: "imageFile",
            accept: "image/*",
            _type: "input",
            refName: "picker",
            children: []
          }, {
            className: "progress",
            _type: "div",
            refName: "unnamed",
            children: []
          }, {
            _type: "button",
            refName: "delete",
            children: [{
              width: 10,
              height: 10,
              viewBox: "0 0 10 10",
              fill: "none",
              stroke: "currentColor",
              xmlns: "http://www.w3.org/2000/svg",
              _type: "svg",
              refName: "unnamed",
              children: [{
                strokeWidth: 2,
                strokeLinecap: "round",
                d: "M2 2l6 6M2 8l6-6",
                _type: "path",
                refName: "unnamed",
                children: []
              }]
            }]
          }, {
            className: "copy",
            _type: "div",
            _innerText: "Drag and drop your file here",
            refName: "unnamed",
            children: []
          }]
        }, {
          className: "preview-controls",
          _type: "div",
          refName: "unnamed",
          children: [{
            className: "control-button small",
            _type: "button",
            _innerText: "Browse Assets",
            refName: "browseButton",
            children: []
          }, {
            className: "control-button small",
            _type: "button",
            _innerText: "Compress",
            refName: "compress",
            children: []
          }, {
            className: "checkbox-control",
            htmlFor: "$state.compressedInput",
            _type: "label",
            refName: "unnamed",
            children: [{
              className: "regular-checkbox",
              type: "checkbox",
              name: "$state.compressedInput",
              id: "$state.compressedInput",
              _type: "input",
              refName: "check",
              children: []
            }, {
              _type: "span",
              _innerText: "Use Compressed",
              refName: "unnamed",
              children: []
            }]
          }]
        }]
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
    _this.params = Object.assign({}, {
      id: _this.params
    }, {
      options: restArgs[0]
    });
    _this.state.set("id", _this.params.id);
    _this.state.set("compressedInput", `${_this.params.id}-compressed`);
    _this.params.options.value = Object.assign({
      src: "",
      relative: _this.params.options.relative || "",
      prefix: _this.params.options.prefix,
      filename: "",
      useCompressed: false
    }, _this.params.options.value);
    _this.value = Object.assign({}, _this.params.options.value);
    _this.init(_this.params.id, _this.params.options);
    _this.check.div.checked = _this.params.options.value.useCompressed;
    if (_this.value.relative) {
      _this.input.div.value = _this.value.relative;
    } else {
      _this.input.attr("placeholder", "Relative Path");
    }
    _this.delete.hide();
    if (_this.value.src) {
      _this.img.css({
        backgroundImage: `url('${Assets.getPath(_this.value.src)}')`
      });
    }
    (function initListeners() {
      _this.picker.div.addEventListener("change", change, false);
      _this.input.div.addEventListener("change", inputChange, false);
      _this.browseButton.click(openFilePicker);
      _this.delete.div.onclick = deleteImage;
      _this.compress.div.onclick = compressClick;
      _this.check.div.onchange = checkChange;
    })();
    _this.force = async function (value, isClipboard) {
      _this.value = Object.assign({}, value);
      _this.input.div.value = _this.value.relative;
      _this.picker.div.value = "";
      _this.picker.attr("title", _this.value.src);
      console.log(value);
      _this.img.css({
        backgroundImage: `url('${Assets.getPath(_this.value.src)}')`
      });
      _this.check.div.checked = _this.value.compressed;
      let compressed = !!_this.check.div.checked;
      if (compressed && (await supportsKtx2())) {
        compressed = "ktx2";
      }
      _this.value.compressed = compressed;
      _this.value.useCompressed = !!compressed;
    };
    _this.onDestroy = function () {
      _this.picker.div.removeEventListener("change", change, false);
      _this.input.div.removeEventListener("change", inputChange, false);
    };
    _this.element.goob("\n    & {}\n\n    .form-group {\n        margin-bottom: var(--spacing-small);\n    }\n\n    .picker {\n        &:focus {\n            .img {\n                border-color: var(--color-accent-80);\n            }\n        }\n    }\n\n    .wrapper {\n        display: flex;\n        gap: var(--spacing-small);\n    }\n\n    .preview {\n        width: 160px;\n        height: 128px;\n        box-sizing: border-box;\n        position: relative;\n        display: flex;\n        align-items: center;\n        justify-content: center;\n        overflow: hidden;\n        flex-shrink: 0;\n    }\n\n    .img {\n        width: 100%;\n        height: 100%;\n        position: absolute;\n        inset: 0px;\n        background-size: cover;\n        background-repeat: no-repeat;\n        background-position: center center;\n        border: 1px dotted var(--color-neutral-40);\n        text-align: center;\n    }\n\n    .picker {\n        position: absolute;\n        opacity: 0;\n        inset: 0px;\n    }\n\n    .progress {\n        position: absolute;\n        bottom: 0px;\n        height: 10px;\n        left: 0px;\n        background: rgb(155, 156, 155);\n    }\n\n    .copy {\n        color: var(--color-neutral-80);\n        font: var(--label2);\n        padding: var(--spacing-small);\n        text-align: center;\n    }\n\n    .control-button {\n        margin-bottom: calc(var(--spacing-small) / 2);\n        width: 100%;\n    }\n");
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
Class(function UILControlNumber(_params, ...restArgs) {
  const _this = this;
  Inherit(_this, UILControl);
  Inherit(_this, XComponent);
  _this.fragName = "UILControlNumber";
  _this.contexts = "UILControl";
  _this.params = _params;
  _this.args = arguments;
  this.isFragment = true;
  var _promises = [];
  (async function () {
    if (_this.element) {
      _this.element.onMountedHook = _ => _this.onMounted?.();
    }
    _this.initClass(FragUIHelper, {
      _type: "UI",
      refName: "unnamed",
      children: [{
        className: "form-group",
        _type: "div",
        refName: "unnamed",
        children: [{
          id: "$state.labelId",
          _type: "label",
          _innerText: "$state.label",
          refName: "unnamed",
          children: []
        }, {
          view: "UILInputNumber",
          data: "$data",
          _type: "ViewState",
          refName: "unnamed",
          children: []
        }]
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
    _this.params = Object.assign({}, {
      id: _this.params
    }, {
      options: restArgs[0]
    });
    _this.state.set("id", _this.params.id);
    _this.state.set("labelId", `${_this.params.id}-label`);
    _this.data = Data.request(`vectorInputData-${_this.params.id}`, () => [{
      id: _this.params.id,
      value: _this.params.options.value || 0,
      labelledBy: _this.state.labelId,
      min: _this.params.options.min || -Infinity,
      max: _this.params.options.max || Infinity,
      step: _this.params.options.step || 1,
      precision: _this.params.options.precision || 3,
      onInputCB: value => function onInput(value) {
        _this.setValue(Number(value));
        _this.data[value] = value;
      }(value),
      onFinishCB: () => function onFinish() {
        _this.finish();
      }()
    }]);
    _this.init(_this.params.id, _this.params.options);
    _this.update = function () {
      _this.data.forEach(input => {
        input.value = _this.value;
      });
    };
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
Class(function UILControlRange(_params, ...restArgs) {
  const _this = this;
  Inherit(_this, UILControl);
  Inherit(_this, XComponent);
  _this.fragName = "UILControlRange";
  _this.contexts = "UILControl";
  _this.params = _params;
  _this.args = arguments;
  this.isFragment = true;
  var _promises = [];
  (async function () {
    function change() {
      _this.finish();
    }
    function input() {
      _this.value = Number(_this.slider.div.value);
    }
    if (_this.element) {
      _this.element.onMountedHook = _ => _this.onMounted?.();
    }
    _this.initClass(FragUIHelper, {
      _type: "UI",
      refName: "unnamed",
      children: [{
        className: "form-group",
        _type: "div",
        refName: "unnamed",
        children: [{
          htmlFor: "$state.id",
          _type: "label",
          _innerText: "$state.label",
          refName: "unnamed",
          children: []
        }, {
          type: "range",
          id: "$state.id",
          min: "$props.min",
          max: "$props.max",
          step: "$props.step",
          _type: "input",
          refName: "slider",
          children: []
        }]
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
    _this.props = {
      min: 0,
      max: 100,
      step: 1
    };
    _this.params = Object.assign({}, {
      id: _this.params
    }, {
      options: restArgs[0]
    });
    _this.state.set("id", _this.params.id);
    Object.assign(_this.props, _this.params.options);
    _this.init(_this.params.id, _this.params.options);
    _this.slider.div.value = _this.params.options.value || "";
    (function initListeners() {
      _this.slider.div.addEventListener("change", change, false);
      _this.slider.div.addEventListener("input", input, false);
    })();
    _this.force = function (value) {
      _this.value = value;
      _this.slider.div.value = value;
      _this.finish(false);
    };
    _this.onDestroy = function () {
      _this.slider.div.removeEventListener("change", change, false);
      _this.slider.div.removeEventListener("input", input, false);
    };
    _this.element.goob("\n    & {}\n");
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
Class(function UILControlSelect(_params, ...restArgs) {
  const _this = this;
  Inherit(_this, UILControl);
  Inherit(_this, XComponent);
  _this.fragName = "UILControlSelect";
  _this.contexts = "UILControl";
  _this.params = _params;
  _this.args = arguments;
  this.isFragment = true;
  var _promises = [];
  (async function () {
    if (_this.element) {
      _this.element.onMountedHook = _ => _this.onMounted?.();
    }
    _this.initClass(FragUIHelper, {
      _type: "UI",
      refName: "unnamed",
      children: [{
        className: "form-group",
        _type: "div",
        refName: "unnamed",
        children: [{
          htmlFor: "$state.id",
          _type: "label",
          _innerText: "$state.label",
          refName: "selectLabel",
          children: []
        }, {
          className: "select-wrapper",
          _type: "div",
          refName: "unnamed",
          children: [{
            id: "$state.id",
            _type: "select",
            refName: "select",
            children: []
          }, {
            className: "arrow",
            _type: "div",
            _innerText: " ▼ ",
            refName: "unnamed",
            children: []
          }]
        }]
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
    _this.params = Object.assign({}, {
      id: _this.params
    }, {
      options: restArgs[0]
    });
    _this.state.set("id", _this.params.id);
    if (!_this.params.options.options) {
      throw "UILControlSelect is missing select options";
    }
    function change() {
      _this.finish();
    }
    function input() {
      let i = _this.select.div.selectedIndex;
      _this.value = _this.selectOptions[i].value;
    }
    _this.params.options.value = _this.params.options.value || _this.params.options.options[0].value;
    (function initOptions() {
      _this.selectOptions = _this.params.options.options.map(({
        value: value,
        label: label
      }) => {
        const el = document.createElement("option");
        el.setAttribute("value", value);
        if (_this.value === value) {
          el.setAttribute("selected", true);
        }
        el.text = label || value;
        el.value = value;
        _this.select.add(el);
        return el;
      });
    })();
    (function initListeners() {
      _this.select.div.addEventListener("change", change, false);
      _this.select.div.addEventListener("input", input, false);
    })();
    _this.init(_this.params.id, _this.params.options);
    _this.select.div.value = _this.params.options.value;
    _this.force = function (value) {
      _this.select.div.value = value;
      _this.value = value;
    };
    _this.onDestroy = function () {
      _this.select.div.removeEventListener("change", change, false);
      _this.select.div.removeEventListener("input", input, false);
    };
    _this.element.goob("\n    .select-wrapper {\n        position: relative;\n    }\n\n    .arrow {\n        color: var(--color-neutral-70);\n        font-size: 7px;\n        position: absolute;\n        right: var(--spacing-small);\n        top: 15px;\n        pointer-events: none;\n    }\n");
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
Class(function UILControlText(_params, ...restArgs) {
  const _this = this;
  Inherit(_this, UILControl);
  Inherit(_this, XComponent);
  _this.fragName = "UILControlText";
  _this.contexts = "UILControl";
  _this.params = _params;
  _this.args = arguments;
  this.isFragment = true;
  var _promises = [];
  (async function () {
    function onChange() {
      clearTimeout(_this.timeout);
      _this.timeout = setTimeout(onFinishChange, 400);
      _this.value = _this.textInput.div.value;
    }
    function onFinishChange() {
      if (_this.timeout !== null) {
        clearTimeout(_this.timeout);
        _this.timeout = null;
        _this.finish();
      }
    }
    if (_this.element) {
      _this.element.onMountedHook = _ => _this.onMounted?.();
    }
    _this.initClass(FragUIHelper, {
      _type: "UI",
      refName: "unnamed",
      children: [{
        className: "form-group",
        _type: "div",
        refName: "unnamed",
        children: [{
          htmlFor: "$state.id",
          _type: "label",
          _innerText: "$state.label",
          refName: "textInputLabel",
          children: []
        }, {
          type: "text",
          id: "$state.id",
          _type: "input",
          refName: "textInput",
          children: []
        }]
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
    _this.params = Object.assign({}, {
      id: _this.params
    }, {
      options: restArgs[0]
    });
    _this.state.set("id", _this.params.id);
    (function initListeners() {
      _this.textInput.div.addEventListener("input", onChange, false);
      _this.textInput.div.addEventListener("change", onFinishChange, false);
    })();
    _this.init(_this.params.id, _this.params.options);
    _this.textInput.div.value = _this.params.options.value || "";
    _this.update = function () {
      _this.textInput.div.value = _this.value || "";
    };
    _this.onDestroy = function () {
      _this.textInput.div.removeEventListener("input", onChange, false);
      _this.textInput.div.removeEventListener("change", onBlur, false);
    };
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
Class(function UILControlTextarea(_params, ...restArgs) {
  const _this = this;
  Inherit(_this, UILControl);
  Inherit(_this, XComponent);
  _this.fragName = "UILControlTextarea";
  _this.contexts = "UILControl";
  _this.params = _params;
  _this.args = arguments;
  this.isFragment = true;
  var _promises = [];
  (async function () {
    let _timeout;
    function onChange() {
      clearTimeout(_timeout);
      _timeout = setTimeout(onFinishChange, 400);
      _this.value = _this.textareaInput.div.value;
    }
    function onFinishChange() {
      if (_timeout !== null) {
        clearTimeout(_timeout);
        _timeout = null;
        _this.finish();
      }
    }
    if (_this.element) {
      _this.element.onMountedHook = _ => _this.onMounted?.();
    }
    _this.initClass(FragUIHelper, {
      _type: "UI",
      refName: "unnamed",
      children: [{
        className: "form-group",
        _type: "div",
        refName: "unnamed",
        children: [{
          htmlFor: "$state.id",
          title: "$state.label",
          _type: "label",
          _innerText: "$state.label",
          refName: "unnamed",
          children: []
        }, {
          type: "text",
          id: "$state.id",
          maxLength: "$props.max",
          minLength: "$props.min",
          rows: "$props.rows",
          readOnly: "$props.readonly",
          _type: "textarea",
          refName: "textareaInput",
          children: []
        }]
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
    _this.props = {
      max: Infinity,
      min: -Infinity,
      rows: 2,
      readonly: false
    };
    _this.params = Object.assign({}, {
      id: _this.params
    }, {
      options: restArgs[0]
    });
    _this.state.set("id", _this.params.id);
    Object.assign(_this.props, _this.params.options);
    _this.init(_this.params.id, _this.params.options);
    _this.textareaInput.div.value = _this.params.options.value || "";
    (function initListeners() {
      _this.textareaInput.div.addEventListener("input", onChange, false);
      _this.textareaInput.div.addEventListener("change", onFinishChange, false);
    })();
    _this.update = function () {
      _this.textareaInput.div.value = _this.value || "";
    };
    _this.onDestroy = function () {
      _this.textareaInput.div.removeEventListener("input", onChange, false);
      _this.textareaInput.div.removeEventListener("change", onFinishChange, false);
    };
    _this.element.goob("\n    .textareaInput {\n        font-family: Consolas, monaco, monospace;\n    }\n");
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
Class(function UILControlVector(_params, ...restArgs) {
  const _this = this;
  Inherit(_this, UILControl);
  Inherit(_this, XComponent);
  _this.fragName = "UILControlVector";
  _this.contexts = "UILControl";
  _this.params = _params;
  _this.args = arguments;
  this.isFragment = true;
  var _promises = [];
  (async function () {
    if (_this.element) {
      _this.element.onMountedHook = _ => _this.onMounted?.();
    }
    _this.initClass(FragUIHelper, {
      _type: "UI",
      refName: "unnamed",
      children: [{
        className: "form-group",
        _type: "div",
        refName: "unnamed",
        children: [{
          id: "$state.labelId",
          _type: "label",
          _innerText: "$state.label",
          refName: "unnamed",
          children: []
        }, {
          className: "number-inputs",
          _type: "div",
          refName: "unnamed",
          children: [{
            view: "UILInputNumber",
            data: "$inputData",
            _type: "ViewState",
            refName: "unnamed",
            children: []
          }]
        }]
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
    _this.params = Object.assign({}, {
      id: _this.params
    }, {
      options: restArgs[0]
    });
    _this.state.set("id", _this.params.id);
    _this.state.set("labelId", `${_this.params.id}-label`);
    _this.inputData = await Data.request(`vectorInputData-${_this.params.id}`, () => _this.params.options.value.map((value, index) => ({
      value: value || 0,
      labelledBy: _this.state.labelId,
      min: _this.params.options.min || -Infinity,
      max: _this.params.options.max || Infinity,
      step: _this.params.options.step || 1,
      precision: _this.params.options.precision || 3,
      onInputCB: (v, m) => function onInput(value, index, master) {
        if (master) {
          _this.vector = _this.vector.map(v => value);
        } else {
          _this.vector[index] = value;
        }
        _this.setValue([..._this.vector]);
        _this.inputData.forEach((input, idx) => {
          input.value = _this.vector[idx];
        });
      }(v, index, m),
      onFinishCB: () => function onFinish() {
        _this.finish();
      }(),
      index: index
    })));
    _this.vector = [];
    if (_this.params.options.value) {
      _this.length = _this.vector.length;
    } else {
      if (!_this.params.options.components) {
        throw "UILControlVector: Cannot detect vector type. Define \"options.components\" count or init with a initial value";
      }
      _this.params.options.value = new Array(_this.params.options.components).fill(0);
    }
    _this.length = _this.params.options.value.length;
    _this.init(_this.params.id, _this.params.options);
    _this.vector = [..._this.value];
    _this.update = function () {
      _this.inputData.forEach((input, index) => {
        input.value = _this.value[index];
      });
    };
    _this.element.goob("\n    .number-inputs {\n        display: flex;\n        gap: calc(var(--spacing-small) / 2);\n    }\n");
    _this.force = function (value, history = false) {
      _this.vector = [...value];
      _this.setValue([..._this.vector]);
      _this.inputData.forEach((input, index) => input.value = _this.value[index]);
      _this.finish(history);
    };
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
Class(function UILFolder(_params, ...restArgs) {
  const _this = this;
  Inherit(_this, Element);
  Inherit(_this, XComponent);
  _this.fragName = "UILFolder";
  _this.contexts = "Element";
  _this.params = _params;
  _this.args = arguments;
  this.isFragment = true;
  var _promises = [];
  (async function () {
    if (_this.element) {
      _this.element.onMountedHook = _ => _this.onMounted?.();
    }
    _this.initClass(FragUIHelper, {
      _type: "UI",
      refName: "unnamed",
      children: [{
        _type: "a",
        refName: "header",
        children: [{
          htmlFor: "$state.label",
          _type: "label",
          _innerText: "$state.label",
          refName: "unnamed",
          children: []
        }, {
          _type: "div",
          _innerText: "☰",
          refName: "drag",
          children: []
        }]
      }, {
        _type: "div",
        refName: "container",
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
    if (!_this.params.options) {
      _this.params = Object.assign({}, {
        id: _this.params
      }, {
        options: restArgs[0]
      });
    }
    let _children = {};
    let _open = !_this.params.options.closed;
    let _visible = true;
    let _order = [];
    let _draggable = false;
    let _sortableChildren = false;
    let _headerDrag = false;
    let _hasClipboard = false;
    _this.params.id;
    function removeDragHandlers() {
      _this.element.div.removeEventListener("dragstart", dragStart, false);
      _this.element.div.removeEventListener("dragover", dragOver, false);
      _this.element.div.removeEventListener("drop", drop, false);
    }
    function onToggle(event) {
      if (_this.state.open) {
        _this.close();
      } else {
        _this.open();
      }
      if (_this.state.open) {
        _this.header.div.focus();
      } else {
        _this.header.div.blur();
      }
    }
    function onMouseDown(event) {
      _headerDrag = true;
      _this.header.div.addEventListener("mouseup", onMouseUp);
    }
    function onMouseUp(event) {
      _headerDrag = false;
      _this.header.div.removeEventListener("mouseup", onMouseUp);
    }
    function onKeydown(event) {
      event.preventDefault();
      if (event.which === 13) {
        if (_open) {
          close();
        } else {
          open();
        }
      }
    }
    function onKeyup(event) {
      event.preventDefault();
      if (_hasClipboard) {
        if (event.key == "c" && event.metaKey) {
          (function onCopy() {
            UILClipboard.copy(_children);
          })();
        } else if (event.key == "v" && event.metaKey) {
          (function onPaste() {
            UILClipboard.paste(_children);
          })();
        }
      }
    }
    function onFocus() {
      _this.element.div.classList.add("active");
      _hasClipboard = true;
    }
    function onBlur() {
      _this.element.div.classList.remove("active");
      _hasClipboard = false;
    }
    function matchItem(str, item) {
      return UILFuzzySearch.search(str, item.id.toLowerCase()) || UILFuzzySearch.search(str, item.label.toLowerCase());
    }
    function dragStart(event) {
      if (!UILFolder.DragLock) {
        if (!_headerDrag) {
          event.preventDefault();
          event.stopPropagation();
          return;
        }
        UILFolder.DragLock = _this.state.id;
        event.dataTransfer.setData("text/plain", _this.state.id);
        event.dataTransfer.effectAllowed = "move";
        _this.element.css({
          opacity: 0.5
        });
      }
    }
    function dragOver(event) {
      event.preventDefault();
      event.dataTransfer.dropEffect = "move";
    }
    function drop(event) {
      if (!UILFolder.DragLock) {
        return;
      }
      if (event.dataTransfer.items) {
        for (var index = 0; index < event.dataTransfer.items.length; index++) {
          if (event.dataTransfer.items[index].kind === "file") {
            return;
          }
        }
      }
      event.preventDefault();
      _headerDrag = false;
      let target = event.currentTarget._this;
      let dragging = _this.parent.getChildById(UILFolder.DragLock);
      UILFolder.DragLock = null;
      if (target && target.parent && dragging) {
        dragging.element.css({
          opacity: 1
        });
        if (dragging.parent.getChildById(target.id)) {
          event.stopPropagation();
          target.parent.container.div.insertBefore(dragging.element.div, target.element.div);
          _order = [...target.parent.container.div.childNodes].map(el => el._this.id);
          _this.events.fire(UIL.REORDER, {
            order: [..._order]
          });
          (function saveSort() {
            UILStorage.set(`UIL_${UIL.sortKey}_${_this.parent.id}_order`, JSON.stringify(_order));
          })();
        }
      }
    }
    function getUrlID() {
      return `${Global.PLAYGROUND || "Global"}_folder_${_this.state.id}`;
    }
    function saveFolderState() {
      sessionStorage.setItem(getUrlID(), JSON.stringify({
        open: _this.state.open
      }));
    }
    _this.id = _this.params.id;
    _this.label = _this.params.options.label || _this.params.id;
    _this.level = -1;
    _this.createState();
    _this.state.set("id", _this.params.id);
    _this.state.set("label", _this.params.options.label || _this.params.id);
    _this.state.set("open", !_this.params.options.closed);
    if (_this.params.options.hideTitle) {
      _this.header.classList().add("hide-title");
    }
    _this.element.css({
      maxHeight: _this.params.options.maxHeight || "none"
    });
    _this.element.attr("data-id", _this.params.id);
    _this.element.attr("data-type", "UILFolder");
    _this.element.div._this = _this;
    _this.onInit = () => {
      (function restoreFolderState() {
        let json = JSON.parse(sessionStorage.getItem(getUrlID()));
        if (json) {
          if (json.open) {
            _this.open();
          } else {
            _this.close();
          }
        } else {
          _this.open();
        }
      })();
    };
    _this.onMounted = () => {
      _this.flag("isReady", true);
    };
    _this.ready = _ => _this.wait("isReady");
    (function initListeners() {
      _this.header.div.addEventListener("keydown", onKeydown, false);
      _this.header.div.addEventListener("click", onToggle, false);
      _this.header.div.addEventListener("mousedown", onMouseDown);
      _this.header.div.addEventListener("focus", onFocus, false);
      _this.header.div.addEventListener("blur", onBlur, false);
      _this.header.div.addEventListener("keydown", onKeyup, false);
    })();
    _this.add = async function (child) {
      await _this.wait(() => _this.ready);
      await defer();
      if (child.draggable) {
        child.draggable(_sortableChildren);
      }
      child.parent = _this;
      _children[child.id] = child;
      _this.container.add(child);
      return _this;
    };
    _this.remove = function (x) {};
    _this.getChildById = function (id) {
      return _children[id];
    };
    _this.getAll = function () {};
    _this.getVisible = function () {
      return Object.values(_children).filter(x => x.isVisible());
    };
    _this.find = function (id) {
      if (id === _this.id) {
        return _this;
      } else {
        return Object.values(_children).reduce((acc, item) => item.id === id ? acc.concat(item) : item instanceof UILFolder ? acc.concat(item.find(id)) : acc, []);
      }
    };
    _this.filter = function filter(str, match = false) {
      str = str.toLowerCase();
      let result = [];
      let haystack = Object.values(_children);
      for (let el of haystack) {
        if (el instanceof UILFolder) {
          let matches = el.filter(str, true);
          if (matches.length) {
            result.concat(matches);
            el.show();
            el.open();
          } else if (matchItem(str, el)) {
            result.push(el);
            el.show();
            el.showChildren();
            el.close();
          } else if (el.getVisible().length) {
            el.show();
          } else {
            el.hide();
          }
        } else if (matchItem(str, el)) {
          result.push(el);
          el.show();
        } else {
          el.hide();
        }
      }
      return result;
    };
    _this.filterSingle = function filterSingle(str) {
      str = str.toLowerCase();
      let haystack = Object.values(_children);
      for (let el of haystack) {
        if (el instanceof UILFolder) {
          el.filterSingle(str);
          if (str == el.state.label.toString().toLowerCase() || str == el.state.id.toString().toLowerCase()) {
            el.show();
            el.showChildren();
            el.open(true);
          } else if (el.getVisible().length) {
            el.show();
          } else {
            el.hide();
          }
        } else if (matchItem(str, el)) {
          el.show();
          if (el.state.open) {
            el.open(true);
          }
        } else {
          el.hide();
        }
      }
      return [];
    };
    _this.open = function (keepClosed = false) {
      if (_this.element) {
        _this.state.set("open", true);
        _this.element.classList().add("open");
        _open = true;
        if (keepClosed != 1) {
          _this.forEachFolder(f => f.close());
        }
        saveFolderState();
        if (_this.onOpen) {
          _this.onOpen();
        }
        return _this;
      }
    };
    _this.close = function () {
      _this.state.set("open", false);
      _this.element.classList().remove("open");
      _open = false;
      saveFolderState();
    };
    _this.setLabel = function (label) {
      _this.state.set("label", label);
    };
    _this.hide = function () {
      if (_this.element) {
        _visible = false;
        _this.element.css({
          display: "none"
        });
        return _this;
      }
    };
    _this.show = function () {
      if (_this.element) {
        _visible = true;
        _this.element.css({
          display: "block"
        });
        return _this;
      }
    };
    _this.showChildren = function () {
      Object.values(_children).forEach(el => el instanceof UILFolder ? el.showChildren() : el.show());
      _this.show();
      return _this;
    };
    _this.isOpen = function () {
      return _open;
    };
    _this.isVisible = function () {
      return _visible;
    };
    _this.forEachFolder = function (cb) {
      Object.values(_children).forEach(el => {
        if (el instanceof UILFolder) {
          cb(el);
          el.forEachFolder(cb);
        }
      });
      return _this;
    };
    _this.forEachControl = function (cb) {
      Object.values(_children).forEach(el => {
        if (el instanceof UILFolder) {
          el.forEachControl(cb);
        } else {
          cb(el);
        }
      });
      return _this;
    };
    _this.enableSorting = function (key) {
      _sortableChildren = true;
      UIL.sortKey = key;
      Object.values(_children).forEach(el => {
        if (el instanceof UILFolder) {
          el.draggable(true);
        }
      });
      let order = function getSort() {
        let sort = UILStorage.get(`UIL_${UIL.sortKey}_${_this.id}_order`);
        if (sort) {
          return JSON.parse(sort);
        }
      }();
      if (order) {
        _order = order;
        (function restoreSort() {
          _order.forEach(id => {
            if (_children[id]) {
              _this.container.add(_children[id]);
            }
          });
        })();
      }
      return _this;
    };
    _this.draggable = function (enable) {
      _draggable = enable;
      _this.element.attr("draggable", enable);
      if (enable) {
        (function addDragHandlers() {
          _this.element.div.addEventListener("dragstart", dragStart, false);
          _this.element.div.addEventListener("dragover", dragOver, false);
          _this.element.div.addEventListener("drop", drop, false);
        })();
        if (_this.drag) {
          _this.drag.show();
        }
      } else {
        removeDragHandlers();
        if (_this.drag) {
          _this.drag.hide();
        }
      }
    };
    _this.toClipboard = function () {
      UILClipboard.copy(_children);
    };
    _this.fromClipboard = function () {
      UILClipboard.paste(_children);
    };
    _this.eliminate = function () {
      if (!_this.params.options.hideTitle) {
        _this.header.div.removeEventListener("keydown", onToggle, false);
        _this.header.div.removeEventListener("click", onToggle, false);
        _this.header.div.removeEventListener("mousedown", onMouseDown);
        _this.header.div.removeEventListener("focus", onFocus, false);
        _this.header.div.removeEventListener("blur", onBlur, false);
      }
      if (_draggable) {
        removeDragHandlers();
      }
    };
    _this.forceSort = function (index) {
      _this.parent.container.div.insertBefore(_this.element.div, _this.parent.container.div.children[index]);
      _order = [..._this.parent.container.div.childNodes].map(el => el._this.state.id);
      _this.events.fire(UIL.REORDER, {
        order: [..._order]
      });
    };
    _this.openChildren = function () {
      Object.values(_children).forEach(el => el instanceof UILFolder ? el.open() : null);
    };
    _this.onToggle = onToggle;
    UIL.addCSS(UILFolder, "\n    .UILFolder .UILFolder .UILFolder .header { \n        padding-left: calc(var(--left-padding) + var(--spacing-small)); \n    }\n    .UILFolder .UILFolder .UILFolder .header:before {\n        left: calc(var(--spacing-small) * 2);\n    }\n\n    .UILFolder .UILFolder .UILFolder .UILFolder .UILFolder .header {\n        padding-left: calc(var(--left-padding) + var(--spacing-small) * 3); \n    }\n    .UILFolder .UILFolder .UILFolder .UILFolder .UILFolder .header:before {\n        left: calc(var(--spacing-small) * 3);\n    }\n\n    .UILFolder .UILFolder .UILFolder .UILFolder .UILFolder .UILFolder .header {\n        padding-left: calc(var(--left-padding) + var(--spacing-small) * 4); \n    }\n    .UILFolder .UILFolder .UILFolder .UILFolder .UILFolder .UILFolder .header:before {\n        left: calc(var(--spacing-small) * 4);\n    }\n\n    .UILFolder .UILFolder .UILFolder .UILFolder .UILFolder .UILFolder .UILFolder .header {\n        padding-left: calc(var(--left-padding) + var(--spacing-small) * 5); \n    }\n    .UILFolder .UILFolder .UILFolder .UILFolder .UILFolder .UILFolder .UILFolder .header:before {\n        left: calc(var(--spacing-small) * 5);\n    }\n\n    .UILFolder .UILFolder .UILFolder .UILFolder .UILFolder .UILFolder .UILFolder .UILFolder .header {\n        padding-left: calc(var(--left-padding) + var(--spacing-small) * 6); \n    }\n    .UILFolder .UILFolder .UILFolder .UILFolder .UILFolder .UILFolder .UILFolder .UILFolder .header:before {\n        left: calc(var(--spacing-small) * 6);\n    }\n\n");
    _this.element.goob("\n    & {\n        --left-padding: calc(var(--spacing) * 1.75);\n\n        background-color: var(--panel-background-color);\n        width: 100%;\n\n        &:has(> .header:focus) {\n            border: 1px solid var(--color-action--alt);\n        }\n        \n        &.open {\n            > .header:before {\n                transform: rotate(90deg);\n            }\n    \n            > .container {\n                display: block;\n            }\n        }\n    }\n\n    .header {\n        border-bottom: 1px solid var(--color-divider-main);\n        color: var(--color-white);\n        display: flex;\n        font: var(--label4);\n        padding: var(--spacing); \n        padding-left: var(--left-padding);\n        position: relative;\n        align-items: center;\n        text-decoration: none;\n        line-height: 1;\n        user-select: none;\n\n        &:hover {\n            outline: 1px solid var(--color-action--alt);\n        }\n\n        &:before {\n            content: '';\n            display: block;\n            width: 0;\n            height: 0;\n            border-color: transparent transparent transparent var(--color-icon-default);\n            border-style: solid;\n            border-width: 3px 0 3px 4px;\n            position: absolute;\n            left: var(--spacing-small);\n            transition: transform .3s ease-out;\n        }\n\n        &.hide-title {\n            display: none;\n        }\n    }\n\n    .container {\n        display: none;\n    }\n\n    .drag {\n        position: absolute;\n        right: 7px;\n        top: 8px;\n        display: inline-block;\n        pointerEvents: none;\n    }\n");
    _this.listen("UILGraphLayout/destroy", label => {
      let name = label.split("-")[0];
      if (_this.label.includes(name)) {
        _this.element.hide();
      }
    });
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
Class(function UILGate(_params, ...restArgs) {
  const _this = this;
  Inherit(_this, Element);
  Inherit(_this, XComponent);
  _this.fragName = "UILGate";
  _this.contexts = "Element";
  _this.params = _params;
  _this.args = arguments;
  this.isFragment = true;
  var _promises = [];
  (async function () {
    if (_this.element) {
      _this.element.onMountedHook = _ => _this.onMounted?.();
    }
    _this.initClass(FragUIHelper, {
      _type: "UI",
      refName: "unnamed",
      children: [{
        _type: "UILGateLogin",
        refName: "login",
        children: []
      }, {
        _type: "UILGateError",
        refName: "error",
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
    _this.views = {
      login: _this.login,
      error: _this.error
    };
    _this.createState();
    _this.bindState(_this.state, "updateView", async function updateView(newView) {
      if (_this.state.currentView) {
        await _this.views[_this.state.currentView].animateOut();
      }
      _this.views[newView].animateIn();
      _this.state.set("currentView", newView);
    });
    _this.state.set("updateView", "login");
    _this.animateIn = function () {
      _this.element.tween({
        opacity: 1
      }, 500, "easeOutCubic");
    };
    _this.animateOut = function () {
      _this.element.tween({
        opacity: 0
      }, 500, "easeOutCubic").onComplete(() => _this.destroy());
    };
    _this.element.goob("\n    & {\n        background-color: var(--color-black);\n        position: absolute;\n        inset: 0;\n        display: flex;\n        justify-content: center;\n        align-items: center;\n        pointer-events: all;\n        opacity: 0;\n        z-index: 100001;\n    }\n\n");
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
Class(function UILGateError(_params, ...restArgs) {
  const _this = this;
  Inherit(_this, UILGateView);
  Inherit(_this, XComponent);
  _this.fragName = "UILGateError";
  _this.contexts = "UILGateView";
  _this.params = _params;
  _this.args = arguments;
  this.isFragment = true;
  var _promises = [];
  (async function () {
    function goBack() {
      _this.parent.state.set("updateView", "login");
    }
    if (_this.element) {
      _this.element.onMountedHook = _ => _this.onMounted?.();
    }
    _this.initClass(FragUIHelper, {
      _type: "UI",
      refName: "unnamed",
      children: [{
        className: "gate",
        _type: "article",
        refName: "unnamed",
        children: [{
          className: "gate-header",
          _type: "header",
          refName: "unnamed",
          children: [{
            _type: "div",
            refName: "logo",
            children: []
          }, {
            className: "version",
            _type: "h1",
            _innerText: "UIL v2.3",
            refName: "unnamed",
            children: []
          }]
        }, {
          className: "gate-main",
          _type: "div",
          refName: "unnamed",
          children: [{
            className: "error",
            _type: "h2",
            _innerText: "Error",
            refName: "unnamed",
            children: []
          }, {
            _type: "p",
            _innerText: "You do not have access to this page",
            refName: "unnamed",
            children: []
          }]
        }, {
          className: "gate-footer",
          _type: "footer",
          refName: "unnamed",
          children: [{
            _type: "button",
            _innerText: "Go Back",
            refName: "backButton",
            children: []
          }]
        }]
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
    (function initListeners() {
      _this.backButton.click(goBack);
    })();
    _this.logo.html(UILGate.logo);
    _this.element.goob("\n    & {\n        --logo-size: 25px;\n\n        opacity: 0;\n    }\n\n    .gate-header {\n        gap: var(--spacing);\n        justify-self: start;\n    }\n\n    .logo {\n        width: var(--logo-size);\n        height: var(--logo-size);\n    }\n\n    .error {\n        font-size: 64px;\n        font-weight: 300;\n        line-height: 1;\n        letter-spacing: 0.2rem;\n        margin: calc(var(--spacing) * 3) 0;\n    }\n\n    .gate-main {\n        font-size: 14px;\n        margin-bottom: calc(var(--spacing) * 3);\n    }\n\n    .gate-footer {\n        justify-self: start;\n    }\n");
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
Class(function UILGateLogin(_params, ...restArgs) {
  const _this = this;
  Inherit(_this, UILGateView);
  Inherit(_this, XComponent);
  _this.fragName = "UILGateLogin";
  _this.contexts = "UILGateView";
  _this.params = _params;
  _this.args = arguments;
  this.isFragment = true;
  var _promises = [];
  (async function () {
    async function openLoginModal() {
      _this.loginButton.div.disabled = true;
      _this.user = await UILRemote.auth.login();
      if (_this.user.success) {
        (async function handleLogin() {
          await _this.animateOut();
          _this.parent.animateOut();
          window.location.reload();
        })();
      } else {
        (async function handleError() {
          _this.parent.state.set("updateView", "error");
          await _this.wait(500);
          _this.loginButton.div.disabled = false;
        })();
      }
    }
    if (_this.element) {
      _this.element.onMountedHook = _ => _this.onMounted?.();
    }
    _this.initClass(FragUIHelper, {
      _type: "UI",
      refName: "unnamed",
      children: [{
        className: "gate",
        _type: "article",
        refName: "unnamed",
        children: [{
          className: "gate-header",
          _type: "header",
          refName: "unnamed",
          children: [{
            className: "version",
            _type: "h1",
            _innerText: "UIL v2.3",
            refName: "unnamed",
            children: []
          }]
        }, {
          className: "gate-main",
          _type: "div",
          refName: "logoContainer",
          children: []
        }, {
          className: "gate-footer",
          _type: "footer",
          refName: "unnamed",
          children: [{
            _type: "button",
            _innerText: "Log in with Google",
            refName: "loginButton",
            children: []
          }]
        }]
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
    (function initListeners() {
      _this.loginButton.click(openLoginModal);
    })();
    _this.logoContainer.html(UILGate.logo);
    _this.element.goob("\n    & {\n        --max-spacing: 240px;\n        --logo-size: 145px;\n        --dot-size: 4px;\n    }\n\n    .gate-header {\n        justify-content: space-between;\n        width: 100%;\n    }\n    \n    .version {\n        margin-bottom: 0;\n        position: relative;\n        width: 100%;\n\n        &:after {\n            background-color: var(--color-white);\n            content: '';\n            display: block;\n            width: var(--dot-size);\n            height: var(--dot-size);\n            border-radius: 50%;\n            position: absolute;\n            right: 0;\n            top: 3px;\n        }\n    }\n\n    .gate-main {\n        display: flex;\n        justify-content: center;\n        align-items: center;\n        width: var(--logo-size);\n    }\n\n    .loginButton:disabled {\n        cursor: not-allowed !important;\n    }\n");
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
Class(function UILGateView(_params, ...restArgs) {
  const _this = this;
  Inherit(_this, Element);
  Inherit(_this, XComponent);
  _this.fragName = "UILGateView";
  _this.contexts = "Element";
  _this.params = _params;
  _this.args = arguments;
  this.isFragment = true;
  var _promises = [];
  (async function () {
    if (_this.element) {
      _this.element.onMountedHook = _ => _this.onMounted?.();
    }
    _this.params = _params;
    _this.args = arguments;
    if (_this.parent?.layers) {
      _this.layers = _this.parent.layers;
    }
    if (_this.layout?.getAllLayers) {
      _this.layers = await _this.layout.getAllLayers();
    }
    _this.element.hide();
    _this.animateIn = function () {
      _this.element.css({
        opacity: 0
      }).show().tween({
        opacity: 1
      }, 500, "easeOutCubic");
    };
    _this.animateOut = function () {
      return _this.element.tween({
        opacity: 0
      }, 500, "easeOutCubic").onComplete(() => {
        _this.element.hide();
      }).promise();
    };
    _this.element.goob("\n    & {\n        opacity: 0;\n    }\n\n    .gate {\n        display: grid;\n        justify-items: center;\n        grid-template-rows: 1fr minmax(calc(var(--logo-size) + var(--spacing) * 2), calc(var(--logo-size) + var(--max-spacing))) 1fr;\n        max-height: 100%;\n    }\n\n    .gate-header {\n        display: flex;\n        align-items: center;\n    }\n\n    .version {\n        font: var(--label3);\n    }\n");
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
}, _ => {
  UILGate.logo = "<svg xmlns=\"http://www.w3.org/2000/svg\" fill=\"none\" viewBox=\"0 0 145 146\">\n        <g fill=\"#F7F7F7\" clip-path=\"url(#a)\">\n            <path\n                d=\"M72.5.703C32.46.703 0 33.162 0 73.203c0 40.04 32.46 72.5 72.5 72.5 40.041 0 72.5-32.46 72.5-72.5 0-40.041-32.459-72.5-72.5-72.5Zm0 135.146c-34.6 0-62.646-28.047-62.646-62.646 0-34.6 28.047-62.647 62.646-62.647 34.6 0 62.646 28.047 62.646 62.647 0 34.599-28.046 62.646-62.646 62.646Z\" />\n            <path\n                d=\"m89.002 42.766-26.976-.006-13.573 12.644s-4.06 4.033-7.464 7.523c-3.403 3.49-5.636 8.807-5.636 14.158 0 5.683 2.428 10.62 6.237 14.83a781.937 781.937 0 0 0 10.757 10.713c5.172 5.039 9.355 6.219 15.242 6.199 7.424-.025 11.03-3.311 13.602-5.638.911-.824 8.037-8.033 8.037-8.033l.01 13.651 12.903-12.551V55.903c0-8.16-5.208-13.333-13.14-13.141l.001.004Zm-.006 35.544S75.63 91.828 74.014 93.405c-2.029 1.979-3.812 2.507-6.22 2.507-2.406 0-3.64-.076-6.218-2.507-2.264-2.135-10.09-10.078-10.557-10.616-1.404-1.604-2.107-3.444-2.107-5.516 0-2.472.904-4.581 2.708-6.319l15.034-15.04L89 55.91l-.005 22.403.001-.002Z\" />\n        </g>\n        <defs>\n            <clipPath id=\"a\">\n                <path fill=\"#fff\" d=\"M0 .703h145v145H0z\" />\n            </clipPath>\n        </defs>\n    </svg>";
});
Class(function UILGraph(_params, ...restArgs) {
  const _this = this;
  Inherit(_this, Element);
  Inherit(_this, XComponent);
  _this.fragName = "UILGraph";
  _this.contexts = "Element";
  _this.params = _params;
  _this.args = arguments;
  this.isFragment = true;
  var _promises = [];
  (async function () {
    if (_this.element) {
      _this.element.onMountedHook = _ => _this.onMounted?.();
    }
    _this.initClass(FragUIHelper, {
      _type: "UI",
      refName: "unnamed",
      children: [{
        _type: "div",
        refName: "wrapper",
        children: [{
          addTo: "$body",
          _type: "UILGraphContextMenu",
          refName: "contextMenu",
          children: []
        }]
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
    _this.body = __body;
    let _uniq = 0;
    var _layouts = {};
    if (UIL.sidebar && UIL.sidebar.toolbar) {
      UIL.sidebar.toolbar.element.hide();
    }
    _this.onMounted = async function () {
      await _this.wait(1000);
      const {
        x: x,
        y: y
      } = _this.element.div.getBoundingClientRect();
      _this.contextMenu.setOffset({
        x: x,
        y: y
      });
    };
    _this.add = function (_layout) {
      if (!_layouts[_layout.id]) {
        _layouts[_layout.id] = _layout;
        _this.element.add(_layout);
      }
    };
    _this.getGraph = function (name, layoutInstance, isGL = true) {
      if (!UIL.sidebar) {
        return;
      }
      let _graph = new UILGraphLayout({
        name: name,
        layoutInstance: layoutInstance,
        isGL: isGL,
        uniq: _uniq++
      });
      _this.add(_graph);
      return _graph;
    };
    _this.element.goob("\n    position:relative;\n    width: 100%;\n    height: auto;\n    user-select: none;\n    margin-bottom: 4px;\n    border-radius: 4px;\n    background-color: #161616;\n\n");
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
}, "singleton", () => {
  UILGraph.FOCUSED = "uilgraph_focused";
  UILGraph.BLURRED = "uilgraph_blurred";
  UILGraph.GROUP_TYPE = "uilgraph_group_type";
  UILGraph.LAYER_TYPE = "uilgraph_layer_type";
  UILGraph.SPECIAL_TYPE = "uilgraph_special_type";
  UILGraph.LAYOUT_TYPE = "uilgraph_layout_type";
  UILGraph.OPEN_CONTEXT_MENU = "uilgraph_open_context_menu";
  UILGraph.CLOSE_CONTEXT_MENU = "uilgraph_close_context_menu";
  UILGraph.ACTION_DELETE = "uilgraph_action_delete";
  UILGraph.ACTION_LAYER = "uilgraph_action_layer";
  UILGraph.ACTION_GROUP = "uilgraph_action_group";
  UILGraph.TREE_LAST = "url('data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAoAAAAVAQMAAABFfO2wAAAABlBMVEUAAAC0tLQrlfMqAAAAAXRSTlMAQObYZgAAABFJREFUCNdjaGDAh/4fYMALACnuBsCqBlYuAAAAAElFTkSuQmCC')";
  UILGraph.TREE_GROUP = "url('data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAoAAAAVAQMAAABFfO2wAAAABlBMVEUAAAC0tLQrlfMqAAAAAXRSTlMAQObYZgAAABFJREFUCNdjaGDAh/4fwK8AAHduC8BoO2AxAAAAAElFTkSuQmCC')";
  UILGraph.TREE_LAYER = "url('data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAoAAAAVAQMAAABFfO2wAAAABlBMVEUAAAC0tLQrlfMqAAAAAXRSTlMAQObYZgAAAA1JREFUCNdjaGCgBAEAUE4KgSOykIMAAAAASUVORK5CYII=')";
  UILGraph.EYE_ICON = "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"10\" height=\"10\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"#fff\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z\"/><circle cx=\"12\" cy=\"12\" r=\"3\"/></svg>";
  UILGraph.CONFIG_ICON = "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 219.9 261.5\"><path d=\"M85.6,226.6c-1.7,1-9.2,1.2-28.7,0.9l-26.4-0.3l-6.7-3.2c-12.3-5.8-20.4-16-22.7-28.7C-0.3,187.7-0.4,41.8,1,33.4\n    c1.4-8.5,5-15.6,11-21.7C17.8,6,25.3,2,32.8,0.7C35.4,0.2,56.2-0.1,79,0c41.3,0.2,41.5,0.2,46,2.5c5.6,2.9,54.2,51,57.3,56.7\n    c2.1,3.8,2.2,5.3,2.5,36.2c0.3,31.3,0.2,32.3-1.7,34.2c-2.7,2.7-7.5,2.7-10.1,0.1c-1.9-1.9-2-3.4-2-29.3c0-14.9-0.5-29-1-31.1\n    c-0.7-3.3-4.6-7.7-24.7-27.8c-13.1-13.2-25-24.6-26.5-25.4c-2.2-1.1-9.9-1.4-42.6-1.4c-45.2,0-46.1,0.1-53.5,7.4\n    c-8,7.8-7.7,3.9-7.7,91.1c0,84.9-0.1,83.3,6.2,90.9c1.7,2.1,5.4,4.9,8.2,6.2c4.9,2.3,6,2.4,29.3,2.4c16,0,25.1,0.4,26.7,1.1\n    C90.3,216.1,90.5,224,85.6,226.6z M78,85.5c27.7-0.3,29.9-0.4,31.9-2.2c2.9-2.6,2.9-8.6,0-11.2c-2-1.8-4.2-1.9-32.3-2.1\n    c-24.3-0.2-30.7,0-33.3,1.1c-6,2.7-5.7,10.7,0.3,13.2C47.6,85.6,53.4,85.8,78,85.5z M43.8,131.2h47.5c45.3,0,47.6-0.1,49.6-1.9\n    c2.7-2.5,2.8-7.9,0.1-10.6c-1.9-1.9-3.3-2-49.3-2H44.3l-2.1,2.3c-2.7,2.9-2.8,6.7-0.3,9.8L43.8,131.2z M219.8,209.8\n    c-0.5,8.9-1.4,10.4-7.6,13c-2.7,1.2-4.2,2.4-3.8,3.2c1.9,4.6,2.8,8.9,2.3,10.9c-0.8,3.1-12.4,14.7-15.5,15.5\n    c-2,0.5-6.4-0.4-10.9-2.3c-0.6-0.3-2,1.3-3.1,3.8c-1,2.4-2.6,4.9-3.5,5.6c-2.2,1.9-15.3,2.7-20.5,1.3c-3.6-1-4.6-1.9-6.8-6.2\n    c-2-4-2.9-4.9-4.2-4.4c-5.7,2.4-7.1,2.7-9.5,2.1c-3.4-0.8-14.1-10.8-15.7-14.6c-1.1-2.5-1-3.7,0.4-7.3c0.9-2.3,1.6-4.6,1.6-4.9\n    c0-0.4-2-1.6-4.4-2.7c-6-2.6-7-4.9-7-15.8c-0.1-8.3,0.2-9.4,2.3-11.7c1.3-1.4,3.9-3,5.7-3.6c3.9-1.3,3.9-1.5,1.9-6.3\n    c-0.8-2-1.5-4.5-1.5-5.6c0-2.6,7.8-12,12.9-15.5c4.3-3,5.7-3,13.6,0.1c0.9,0.3,2.3-1.4,3.9-4.6c1.7-3.3,3.4-5.2,4.9-5.5\n    c1.2-0.3,3.1-0.7,4.2-1c2.4-0.6,14.7,0.2,17,1c0.9,0.4,2.7,2.8,4.1,5.5c1.3,2.7,2.8,4.9,3.3,4.9s2.5-0.7,4.4-1.5c6-2.5,7.3-2,15.2,6\n    c8.2,8.1,8.7,9.5,5.9,16.5c-0.9,2.3-1.5,4.2-1.3,4.3c0.2,0.1,2.5,1.2,5.1,2.4C219.1,195.2,220.4,198.8,219.8,209.8z M205,207.7\n    c0-2.1-0.9-3-4.5-4.8c-4.7-2.3-8.5-7.1-8.5-10.8c0-1.2,0.7-4.1,1.5-6.4c1.4-3.9,1.4-4.5-0.1-6.1c-1.4-1.6-1.9-1.6-6-0.2\n    c-8.4,2.9-14.1,0.5-17.6-7.5c-2.6-5.7-5.8-5.8-8.3-0.3c-3.6,8.1-10.2,10.9-18,7.7c-3.7-1.6-4-1.6-5.7,0.2c-1.8,1.7-1.8,2-0.2,5.7\n    c3.2,7.8,0.4,14.4-7.7,18c-5.7,2.6-5.4,5.8,0.7,8.7c7.7,3.5,10.2,10.2,6.9,18.1c-1.3,3.2-1.3,3.6,0.5,5.2s2.2,1.7,6.2,0\n    c7.4-2.9,13.8-0.2,17.3,7.4c2.7,6,5.5,5.6,9.2-1.2c2.3-4.3,3.5-5.5,7-6.7c3.8-1.3,4.7-1.2,9.4,0.4c4.7,1.7,5.2,1.7,6.7,0.2\n    c1.5-1.4,1.5-2-0.2-6.6c-1.1-3.1-1.5-6-1.1-7.9c0.8-3.7,4.7-7.7,9.1-9.3C204.3,210.6,205,209.7,205,207.7z M175.7,228.3\n    c-12.3,5.7-25.7,1-31.3-11c-4.5-9.7-2.4-19.7,5.7-27c2.7-2.4,6.6-4.8,8.6-5.4c5.4-1.4,7.3-1.4,12.9,0.3\n    C192.2,191.3,194.9,219.3,175.7,228.3z M171.1,201.6c-3.6-3.6-7-3.7-11-0.3c-2.4,2-3.1,3.4-3.1,6c0,7.7,9.4,11.3,14.5,5.8\n    C174.9,209.4,174.8,205.3,171.1,201.6z M110,164.7c-1.9-1.9-3.3-2-34-2s-32.1,0.1-34,2c-3,3-2.7,8.3,0.6,10.9\n    c2.6,2,3.8,2.1,33.5,2.1c30.5,0,30.8,0,33.3-2.3C113,172.2,113.3,168,110,164.7z\"/></svg>";
  UILGraph.TIMELINE_ICON = "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 248.6 232\"><path d=\"M245.3,145.4c-6.8,26.1-24.7,51.4-46.9,66.4c-20.7,13.9-41.2,20.2-66.2,20.2c-28.7-0.1-53.1-9.2-75.7-28.5\n    c-8-6.9-21.3-22.9-20.3-24.5c0.5-0.8,16.7-12.4,20.1-14.4c0.7-0.4,3.2,2,6,5.9c12.3,16.8,33.4,29.6,55,33.4c11.5,2,31,0.9,41.4-2.5\n    c36.7-11.8,61.1-42.8,62.7-79.7c1.3-27-6.6-48.3-24.6-67.2C163,19.2,108,17.7,72.3,51c-16.1,15.1-26.2,34.7-28.2,55.1l-0.7,7.1\n    l9.7-0.5c5.3-0.2,9.6-0.2,9.6,0s-7.3,9.5-16.1,20.8l-16.1,20.4l-15.2-20.2L0,113.4l8.2-0.3l8.2-0.3l0.7-7.9\n    C20.2,67.1,45.3,30.3,80,12.8c9.7-4.9,23-9.4,33.3-11.3c9.4-1.7,26.3-2,35.4-0.6c46.2,7,83.7,40,95.9,84.1\n    C249.7,103.8,250,127.2,245.3,145.4z M141.9,83.7L141.7,59l-2.7-2c-3.7-3-9.7-2.8-12.8,0.4l-2.5,2.4v31.1V122l2.5,2.4l2.4,2.5h30.5\n    c29.9,0,30.6,0,32.5-2.1c2.9-3.1,3.5-7.1,1.7-11.3c-0.8-2-1.6-3.7-1.8-3.8c-0.2-0.1-11.3-0.5-24.8-0.8l-24.5-0.5L141.9,83.7z\n     M87.1,66.9l-3.4,3.5l-3.4,3.5l6.9,7l7,7l3.5-3.5l3.5-3.5l-7-7L87.1,66.9z M171.7,88.4l7-7l7-7.1l-3.8-3.7l-3.8-3.7l-6.9,7l-7,7\n    l3.8,3.7L171.7,88.4z M67.7,110.9v5v5h10h10v-5v-5h-10H67.7z M90.2,152.9l-7,7l3.5,3.5l3.5,3.5l7-7l7-7l-3.5-3.5l-3.5-3.5\n    L90.2,152.9z M164.7,149.4l-3.4,3.5l6.9,7l6.9,7l3.8-3.7l3.8-3.7l-6.7-6.8c-3.7-3.7-7-6.8-7.3-6.8S166.6,147.5,164.7,149.4z\n     M127.7,170.4v9.5h5h5v-9.5v-9.5h-5h-5V170.4z\"/></svg>";
});
Class(function UILGraphContextMenu(_params, ...restArgs) {
  const _this = this;
  Inherit(_this, Element);
  Inherit(_this, XComponent);
  _this.fragName = "UILGraphContextMenu";
  _this.contexts = "Element";
  _this.params = _params;
  _this.args = arguments;
  this.isFragment = true;
  var _promises = [];
  (async function () {
    if (_this.element) {
      _this.element.onMountedHook = _ => _this.onMounted?.();
    }
    _this.initClass(FragUIHelper, {
      _type: "UI",
      refName: "unnamed",
      children: [{
        _type: "div",
        refName: "wrapper",
        children: [{
          _type: "div",
          refName: "buttons",
          children: [{
            view: "UILGraphContextMenuButton",
            data: "$buttonsData",
            _type: "ViewState",
            refName: "unnamed",
            children: []
          }]
        }]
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
    const {
      LAYOUT_TYPE: LAYOUT_TYPE,
      STAGE_LAYOUT_TYPE: STAGE_LAYOUT_TYPE,
      GROUP_TYPE: GROUP_TYPE,
      LAYER_TYPE: LAYER_TYPE,
      SPECIAL_TYPE: SPECIAL_TYPE
    } = UILGraph;
    const {
      ACTION: ACTION,
      DELETE: DELETE,
      COPY_LAYOUT: COPY_LAYOUT,
      PASTE_LAYOUT: PASTE_LAYOUT,
      ADD_LAYER: ADD_LAYER,
      COPY_LAYER: COPY_LAYER,
      PASTE_LAYER: PASTE_LAYER,
      DUPLICATE_LAYER: DUPLICATE_LAYER,
      CINEMA: CINEMA,
      FIGMA: FIGMA,
      ADD_GROUP: ADD_GROUP,
      DUPLICATE_GROUP: DUPLICATE_GROUP
    } = UILGraphContextMenu;
    const _sourceButtonsData = [{
      label: "Add Layer",
      uilContexts: [GROUP_TYPE, STAGE_LAYOUT_TYPE, LAYOUT_TYPE],
      action: ADD_LAYER
    }, {
      label: "Copy Layer",
      uilContexts: [LAYER_TYPE],
      action: COPY_LAYER
    }, {
      label: "Paste Layer",
      uilContexts: [LAYOUT_TYPE, GROUP_TYPE, LAYER_TYPE],
      action: PASTE_LAYER
    }, {
      label: "Duplicate Layer",
      uilContexts: [STAGE_LAYOUT_TYPE, LAYER_TYPE],
      action: DUPLICATE_LAYER
    }, {
      label: "Add Group",
      uilContexts: [LAYOUT_TYPE, GROUP_TYPE],
      action: ADD_GROUP
    }, {
      label: "Duplicate Group",
      uilContexts: [GROUP_TYPE, STAGE_LAYOUT_TYPE],
      action: DUPLICATE_GROUP
    }, {
      label: "Copy Layout",
      uilContexts: [LAYOUT_TYPE],
      action: COPY_LAYOUT
    }, {
      label: "Paste Layout",
      uilContexts: [LAYOUT_TYPE],
      action: PASTE_LAYOUT
    }, {
      label: "Apply Figma Config",
      uilContexts: [],
      action: FIGMA
    }, {
      label: "Delete",
      uilContexts: [GROUP_TYPE, STAGE_LAYOUT_TYPE, LAYER_TYPE],
      action: DELETE
    }];
    const specialCases = {};
    specialCases[CINEMA] = [() => _this.get("UIL/ContextMenu").targetId == "Config"];
    specialCases[FIGMA] = [() => _this.get("UIL/ContextMenu").targetId.endsWith("Root")];
    _this.buttonsData = new StateArray([]);
    _this.offset = {};
    _this.element.hide();
    window.addEventListener("click", () => _this.set("UIL/ContextMenu", null));
    _this.bind("UIL/ContextMenu", openContext => {
      if (!openContext) {
        return function hideContextMenu() {
          _this.element.mouseEnabled(false);
          return _this.element.hide();
        }();
      }
      (function filterButtons(context) {
        if (!context) {
          return;
        }
        _this.buttonsData.refresh(JSON.parse(JSON.stringify(_sourceButtonsData)).filter(b => b.uilContexts.includes(context.type) || specialCases[b.action] && specialCases[b.action].map(fn => fn()).reduce((a, b) => a() || b())));
      })(openContext);
      (function positionAndShowContextMenu() {
        const margin = 7;
        let x = Mouse.x + margin - _this.offset.x;
        if (x > Stage.width - 160) {
          x = Mouse.x - 160 - margin - _this.offset.x;
        }
        let y = Mouse.y + margin - _this.offset.y;
        if (y > Stage.height - 75) {
          y = Mouse.y - 75 - margin - _this.offset.y;
        }
        y += UIL.global.element.div.querySelector(".UILTabsContentItem").scrollTop;
        _this.element.transform({
          x: x,
          y: y
        });
        _this.element.show();
      })();
      _this.element.mouseEnabled(true);
    });
    _this.setOffset = ({
      x: x,
      y: y
    }) => _this.offset = {
      x: x,
      y: y
    };
    _this.element.goob("\n    position: absolute;\n    width: auto;\n    height: auto;\n    padding-top: 10px;\n    padding-bottom: 10px;\n    color: black;\n    background-color: #303030;\n    border-radius: 12px;\n    line-height: 2px;\n    overflow: hidden;\n    user-select: none;\n    z-index: 999999;\n");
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
}, "", () => {
  UILGraphContextMenu.ACTION = "uilgraph_action";
  UILGraphContextMenu.DELETE = "uilgraph_delete";
  UILGraphContextMenu.COPY_LAYOUT = "uilgraph_copy_layout";
  UILGraphContextMenu.PASTE_LAYOUT = "uilgraph_paste_layout";
  UILGraphContextMenu.ADD_LAYER = "uilgraph_add_layer";
  UILGraphContextMenu.COPY_LAYER = "uilgraph_copy_layer";
  UILGraphContextMenu.PASTE_LAYER = "uilgraph_paste_layer";
  UILGraphContextMenu.DUPLICATE_LAYER = "uilgraph_duplicate_layer";
  UILGraphContextMenu.CINEMA = "uilgraph_cinema";
  UILGraphContextMenu.FIGMA = "uilgraph_figma";
  UILGraphContextMenu.ADD_GROUP = "uilgraph_add_group";
  UILGraphContextMenu.DUPLICATE_GROUP = "uilgraph_duplicate_group";
});
Class(function UILGraphContextMenuButton(_data, _index, _params) {
  const _this = this;
  Inherit(_this, ViewStateElement);
  Inherit(_this, Element);
  Inherit(_this, XComponent);
  _this.fragName = "UILGraphContextMenuButton";
  _this.contexts = "ViewStateElement,Element";
  _this.data = _data;
  _this.index = _index;
  _this.params = _params;
  this.isFragment = true;
  var _promises = [];
  (async function () {
    if (_this.element) {
      _this.element.onMountedHook = _ => _this.onMounted?.();
    }
    _this.initClass(FragUIHelper, {
      click: "$onClick",
      _type: "UI",
      refName: "unnamed",
      children: [{
        _type: "div",
        _innerText: "$data.label",
        refName: "button",
        children: []
      }]
    });
    _this.data = _data;
    _this.index = _index;
    _this.params = _params;
    _this.createState();
    if (_this.parent?.layers) {
      _this.layers = _this.parent.layers;
    }
    if (_this.layout?.getAllLayers) {
      _this.layers = await _this.layout.getAllLayers();
    }
    _this.bind("UILGraphContextMenu/open", openContext => {
      if (!openContext) {
        _this.element.hide();
      }
      if (_this.data.targetNodeCases.reduce((a, b) => a() || b())) {
        return _this.element.show();
      }
      const action = _this.data.uilContexts.includes(openContext.type) ? "show" : "hide";
      _this.element[action]();
    });
    _this.onClick = function () {
      _this.fire("GraphContextMenu/action", _this.data.action);
    };
    _this.element.goob("\n    position: relative;\n    width: 100%;\n    height: 27px;\n    display: flex;\n    flex-direction: row;\n    align-items: center;\n    cursor: default;\n    box-sizing: border-box;\n    padding: 0 18px;\n    user-select: none;\n    transition: background-color 300ms ease-in-out, color 300ms ease-in-out;\n    background-color: transparent;\n    color: white;\n    font-family: sans-serif;\n    font-size: 11px;\n\n    &:hover {\n        color: #fff;\n        background-color: #525252;\n    }\n\n");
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
Class(function UILGraphGroup(_data, _index, _params) {
  const _this = this;
  Inherit(_this, ViewStateElement);
  Inherit(_this, Element);
  Inherit(_this, DragAndDrop);
  Inherit(_this, XComponent);
  _this.fragName = "UILGraphGroup";
  _this.contexts = "ViewStateElement,Element,DragAndDrop";
  _this.data = _data;
  _this.index = _index;
  _this.params = _params;
  this.isFragment = true;
  var _promises = [];
  (async function () {
    if (_this.element) {
      _this.element.onMountedHook = _ => _this.onMounted?.();
    }
    _this.initClass(FragUIHelper, {
      _type: "UI",
      refName: "unnamed",
      children: [{
        _type: "div",
        refName: "wrapper",
        children: [{
          _type: "div",
          refName: "dropTarget",
          children: [{
            _type: "div",
            refName: "highlight",
            children: []
          }]
        }, {
          click: "$onClick",
          _type: "div",
          refName: "header",
          children: [{
            click: "$toggleClick",
            _type: "div",
            refName: "toggleButton",
            children: []
          }, {
            _type: "div",
            refName: "typeIcon",
            children: []
          }, {
            tabIndex: 1,
            _type: "div",
            refName: "title",
            children: [{
              _type: "div",
              _innerText: "$data.name",
              refName: "titleText",
              children: []
            }, {
              value: "$data.name",
              _type: "input",
              refName: "titleField",
              children: []
            }]
          }, {
            type: "group",
            data: "$data",
            layoutId: "$params.layoutId",
            _type: "UILGraphNodeMenu",
            refName: "unnamed",
            children: []
          }]
        }, {
          data: "$data",
          layoutId: "$params.layoutId",
          _type: "UILGraphGroupChildren",
          refName: "unnamed",
          children: []
        }]
      }]
    });
    _this.data = _data;
    _this.index = _index;
    _this.params = _params;
    _this.createState();
    if (_this.parent?.layers) {
      _this.layers = _this.parent.layers;
    }
    if (_this.layout?.getAllLayers) {
      _this.layers = await _this.layout.getAllLayers();
    }
    function handleNodeFocused(val) {
      if (!_this.data) {
        return;
      }
      let focusedNode;
      _this.data.children?.forEach(node => {
        node.focused = val == node.id;
        if (node.focused) {
          focusedNode = node;
        }
      });
      if (focusedNode) {
        UIL.sidebar.toolbar.filterSingle(val);
        Storage.set(`UIL:${_this.params.layoutId}/Graph/focused`, val);
        _this.events.fire(UILGraphNode.FOCUSED, {
          name: focusedNode.name,
          layoutInstance: _this.params.layoutInstance
        });
      }
    }
    function handleMoveNode(event) {
      if (!_this.data || !_this.data.children) {
        return;
      }
      const find = id => {
        let found;
        _this.data.children.forEach(node => {
          if (node.id == id) {
            found = node;
          }
        });
        return found;
      };
      let moveNode = find(event.moveId);
      let targetNode = find(event.targetId);
      try {
        if (!moveNode.parent || moveNode.parent != targetNode?.parent) {
          return;
        }
      } catch (error) {
        return;
      }
      if (_this.data.children.length == 1) {
        moveNode.sortIndex = 0;
      }
      if (event.type == "end-of-list") {
        let oldIndex = moveNode.sortIndex;
        _this.data.children.forEach(node => {
          if (!node.parent) {
            if (node.sortIndex > oldIndex) {
              node.sortIndex -= 1;
            }
          }
        });
        moveNode.sortIndex = _this.data.children.length - 1;
        _this.data.children.sort((a, b) => a.sortIndex - b.sortIndex);
      } else {
        let oldIndex = moveNode.sortIndex;
        _this.data.children.forEach(node => {
          if (node.sortIndex > oldIndex) {
            node.sortIndex -= 1;
          }
        });
        if (event.type == "before") {
          let newIndex = targetNode.sortIndex;
          _this.data.children.forEach(node => {
            if (node.sortIndex >= newIndex) {
              node.sortIndex += 1;
            }
          });
          moveNode.sortIndex = newIndex;
        }
        _this.data.children.sort((a, b) => a.sortIndex - b.sortIndex);
        healSort();
      }
    }
    function healSort() {
      let lastIndex = -1;
      _this.data.children.forEach(node => {
        let delta = node.sortIndex - lastIndex;
        if (delta > 1) {
          node.sortIndex -= delta - 1;
        }
        lastIndex = node.sortIndex;
      });
    }
    async function handleContextMenuAction(event) {
      if (!_this.get) {
        return;
      }
      const context = _this.get("UIL/ContextMenu");
      if (context && context.layoutId == _this.params.layoutId && event === UILGraphContextMenu.DELETE) {
        let foundNode;
        _this.data.children.forEach(node => {
          if (node.id == context.targetId) {
            foundNode = node;
          }
        });
        if (foundNode) {
          if (_this.params.bridge.deleteNode(foundNode)) {
            _this.data.children.forEach(node => {
              if (node.sortIndex > foundNode.sortIndex) {
                node.sortIndex -= 1;
              }
            });
            _this.data.children.remove(foundNode);
          }
        }
        healSort();
      }
    }
    function onKey(event) {
      if (event.key.toLowerCase() == "enter") {
        return function onTitleValidate(event) {
          (function rename(name) {
            let previousName = _this.data.nameLabel;
            _this.data.set("nameLabel", name);
            _this.title.text(_this.data.nameLabel);
            _this.titleField.val(_this.data.nameLabel);
            _this.events.fire(UILGraphNode.RENAMED, {
              layoutId: _this.data.layoutId,
              id: _this.data.id,
              name: previousName,
              value: _this.data.nameLabel
            });
            _this.data.set("name", name);
            _this.name = name;
          })(_this.titleField.val());
          hideTitleEditor();
        }();
      } else if (event.key.toLowerCase() == "escape") {
        return hideTitleEditor();
      } else {
        return undefined;
      }
    }
    function showTitleEditor() {
      _this.titleField.show();
      _this.titleField.div.focus();
      _this.titleField.div.select();
    }
    function hideTitleEditor() {
      _this.titleField.hide();
    }
    function openContextMenu(event) {
      event.preventDefault();
      _this.set("UIL/ContextMenu", {
        layoutId: _this.params.layoutId,
        targetId: _this.data.id,
        parentId: _this.data.parentId?.split(`${_this.data.scene}_`)[1],
        name: _this.data.name,
        type: UILGraph.GROUP_TYPE,
        isStageLayout: _this.data.isStageLayout
      });
    }
    _this.id = _this.data.id;
    _this.name = _this.data.name;
    _this.nameLabel = _this.data.name;
    _this.isGraphGroup = true;
    _this.sortOrder = _this.params.order;
    _this.typeIcon.html(UILGraphLayout.GROUP_ICON);
    _this.toggleButton.html(UILGraphLayout.ARROW_ICON);
    _this.toggleButton.classList()[_this.data.open ? "remove" : "add"]("closed");
    _this.titleField.hide();
    _this.onClick = function (event) {
      if (!(event.target.getAttribute("class")?.indexOf("toggleButton") > -1) && !(event.target.getAttribute("class")?.indexOf("arrow") > -1)) {
        _this.fire(`UIL/${_this.params.layoutId}/UILGraph/node/focused`, _this.data.id);
      }
    };
    _this.data.set("open", true);
    _this.toggleClick = _ => {
      _this.data.set("open", !_this.data.open);
      _this.fire("UILGraphGroup/open", {
        open: _this.data.open,
        id: _this.data.id,
        layoutId: _this.data.layoutId
      });
    };
    _this.bind(_this.data, "open", val => _this.toggleButton?.classList?.()[val ? "remove" : "add"]("closed"));
    _this.bind(_this.data, "locked", value => {
      _this.wrapper.css({
        pointerEvents: value ? "none" : "auto"
      });
      _this.setDragEnabled(!value);
    });
    (function addHandlers() {
      _this.header.div.addEventListener("contextmenu", openContextMenu);
      _this.element.div.addEventListener("mousedown", _this.addDragListeners, false);
      window.addEventListener("mouseup", _this.removeDragListeners, false);
      _this.header.div.addEventListener("dblclick", showTitleEditor, false);
      _this.titleField.div.addEventListener("keyup", onKey, false);
      _this.titleField.div.addEventListener("blur", hideTitleEditor, false);
      _this.bind(`UIL/${_this.params.layoutId}/UILGraph/node/focused`, handleNodeFocused);
      _this.listen("UILGraph/MoveNode", handleMoveNode);
      _this.listen("GraphContextMenu/action", handleContextMenuAction);
    })();
    _this.header.classList()[_this.data.selected ? "add" : "remove"]("focused");
    _this.bind(_this.data, "focused", val => {
      if (!_this.header) {
        return;
      }
      const focusedAction = val ? "add" : "remove";
      _this.header.classList()[focusedAction]("focused");
    });
    _this.onMounted = function () {
      _this.element.div.classList.add("UILGraphNode");
      _this.header.css({
        paddingLeft: _this.data.depth * 32 + "px"
      });
      _this.setDragElement(_this.header);
      if (_this.data.locked) {
        _this.wrapper.css({
          pointerEvents: "none"
        });
        if (!_this.data.special) {
          _this.setDragEnabled(false);
        }
      }
    };
    _this.onDrop = function (dropId) {
      _this.fire("UILGraph/MoveNode", {
        moveId: dropId,
        targetId: _this.data.id,
        type: "before"
      });
    };
    _this.element.goob(`\n    position: relative;\n    width: 300px;\n    height: auto;\n    font-family: sans-serif;\n    font-size: 11px;\n    width: 100%;\n    cursor: grab;\n\n    & > .wrapper > .header {\n        width: 100%;\n        height: auto;\n        outline: none;\n        display: flex;\n        flex-direction: row;\n        align-items: center;\n        padding: 9px;\n        padding-left: 32px;\n        box-sizing: border-box;\n        user-select: none;\n        border: 1px solid rgba(26, 109, 234, 0);\n    }\n\n    & > .wrapper > .header {\n        transition: border-color 200ms, background-color 200ms;\n    }\n\n    & > .wrapper > .header:hover {\n        border: 1px solid rgba(26, 109, 234, 1);\n    }\n\n\n    & > .wrapper > .header.focused {\n        background-color: rgba(26, 109, 234, 1);\n    }\n\n    & > .wrapper > .header.focused:hover {\n        border: 1px solid rgba(26, 109, 234, 0);\n    }\n\n    .toggleButton {\n        position: absolute;\n        width: 32px;\n        height: auto;\n        box-sizing: border-box;\n        text-align: center;\n        padding: 9px;\n        margin-left: -32px;\n        transform: rotate(180deg);\n        opacity: 0.6;\n        transition: opacity 200ms;\n    }\n\n    .toggleButton:hover {\n        opacity: 1;\n    }\n\n    .toggleButton.closed {\n        transform: rotate(0deg);\n    }\n\n    .toggleButton path {\n        fill: var(--color-white);\n    }\n\n    .typeIcon {\n        margin-right: 9px;\n        margin-left: -4px;\n    }\n\n    .typeIcon path {\n        fill: var(--color-white);\n    }\n\n    .typeIcon rect {\n        stroke: var(--color-white);\n    }\n\n    .title {\n        display: block;\n        verticalAlign: middle;\n    }\n\n    .titleField {\n        background-color: #b1b1b1;\n        position: absolute !important;\n        display: inline-block;\n        margin-left: ${(_this.data.depth - 1) * 30}px;\n        top: 4px;\n        left: 32px;\n        width: auto !important;\n        padding: 9px !important;\n        verticalAlign: middle;\n        fontWeight: bold;\n        border: 0;\n        outline: none;\n        z-index: 1;\n    }\n\n    .UILGraphNodeMenu {\n        position: absolute;\n        right: 0;\n    }\n\n    .visibilityButton {\n    }\n\n    .UILGraphGroupChildren {\n        overflow: hidden;\n        margin-top: -4px;\n    }\n\n`);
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
Class(function UILGraphGroupChildren(_params, ...restArgs) {
  const _this = this;
  Inherit(_this, Element);
  Inherit(_this, DragAndDrop);
  Inherit(_this, XComponent);
  _this.fragName = "UILGraphGroupChildren";
  _this.contexts = "Element,DragAndDrop";
  _this.params = _params;
  _this.args = arguments;
  this.isFragment = true;
  var _promises = [];
  (async function () {
    if (_this.element) {
      _this.element.onMountedHook = _ => _this.onMounted?.();
    }
    _this.initClass(FragUIHelper, {
      _type: "UI",
      refName: "unnamed",
      children: [{
        _type: "div",
        refName: "wrapper",
        children: [{
          _type: "div",
          refName: "items",
          children: [{
            view: "UILGraphLayer",
            data: "$params.data.children",
            layoutId: "$params.layoutId",
            _type: "ViewState",
            refName: "unnamed",
            children: []
          }]
        }, {
          _type: "div",
          refName: "dropTarget",
          children: [{
            _type: "div",
            refName: "highlight",
            children: []
          }]
        }]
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
    _this.setDragEnabled(false);
    _this.items.classList()[_this.params.data.open ? "remove" : "add"]("hidden");
    _this.bind(_this.params.data, "open", val => _this.items?.classList?.()[val ? "remove" : "add"]("hidden"));
    _this.onDrop = function (dropId) {
      _this.fire("UILGraph/MoveNode", {
        moveId: dropId,
        targetId: _this.params.data.id,
        type: "end-of-list"
      });
    };
    _this.element.goob(`\n    & > .wrapper > .items.hidden {\n        display: none;\n    }\n\n    & > .wrapper > .dropTarget {\n        margin-bottom: 0;\n        margin-left: ${_this.params.data.depth * 32}px;\n        height: 6px;\n    }\n`);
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
Class(function UILGraphLayer(_data, _index, _params) {
  const _this = this;
  Inherit(_this, ViewStateElement);
  Inherit(_this, Element);
  Inherit(_this, DragAndDrop);
  Inherit(_this, XComponent);
  _this.fragName = "UILGraphLayer";
  _this.contexts = "ViewStateElement,Element,DragAndDrop";
  _this.data = _data;
  _this.index = _index;
  _this.params = _params;
  this.isFragment = true;
  var _promises = [];
  (async function () {
    if (_this.element) {
      _this.element.onMountedHook = _ => _this.onMounted?.();
    }
    _this.initClass(FragUIHelper, {
      _type: "UI",
      refName: "unnamed",
      children: [{
        click: "$onClick",
        _type: "div",
        refName: "wrapper",
        children: [{
          _type: "div",
          refName: "line",
          children: []
        }, {
          _type: "div",
          refName: "dropTarget",
          children: [{
            _type: "div",
            refName: "highlight",
            children: []
          }]
        }, {
          tabIndex: 1,
          _type: "a",
          refName: "header",
          children: [{
            _type: "div",
            refName: "typeIcon",
            children: []
          }, {
            tabIndex: 1,
            _type: "div",
            refName: "title",
            children: [{
              _type: "div",
              _innerText: "$data.titleString",
              refName: "titleInner",
              children: []
            }, {
              value: "$data.name",
              _type: "input",
              refName: "titleField",
              children: []
            }]
          }, {
            type: "layer",
            data: "$data",
            _type: "UILGraphNodeMenu",
            refName: "nodemenu",
            children: []
          }]
        }]
      }]
    });
    _this.data = _data;
    _this.index = _index;
    _this.params = _params;
    _this.createState();
    if (_this.parent?.layers) {
      _this.layers = _this.parent.layers;
    }
    if (_this.layout?.getAllLayers) {
      _this.layers = await _this.layout.getAllLayers();
    }
    function onKey(event) {
      if (event.key.toLowerCase() == "enter") {
        return function onTitleValidate(event) {
          (function rename(name) {
            let previousName = _this.data.name;
            _this.data.set("nameLabel", name);
            _this.title.text(_this.data.nameLabel);
            _this.titleField.val(_this.data.nameLabel);
            _this.events.fire(UILGraphNode.RENAMED, {
              layoutId: _this.data.layoutId,
              id: _this.data.id,
              name: previousName,
              value: _this.data.nameLabel
            });
            _this.data.set("name", name);
            _this.name = name;
          })(_this.titleField.val());
          hideTitleEditor();
        }();
      } else if (event.key.toLowerCase() == "escape") {
        return hideTitleEditor();
      } else {
        return undefined;
      }
    }
    function showTitleEditor() {
      if (!_this.data.special) {
        _this.titleField.show();
        _this.titleField.div.focus();
        _this.titleField.div.select();
      }
    }
    function hideTitleEditor() {
      _this.titleField.hide();
    }
    function openContextMenu(event) {
      event.preventDefault();
      _this.set("UIL/ContextMenu", {
        layoutId: _this.params.layoutId,
        targetId: _this.data.id,
        parentId: _this.data.parentId?.split(`sl_${_this.data.scene}_`)[1],
        name: _this.data.name,
        type: _this.data.special ? UILGraph.SPECIAL_TYPE : UILGraph.LAYER_TYPE,
        isStageLayout: _this.data.isStageLayout
      });
    }
    _this.data.titleString = _this.data.label || _this.data.name;
    _this.titleField.hide();
    if (_this.data.special) {
      _this.typeIcon.hide();
      _this.dropTarget.hide();
      _this.setDragEnabled(false);
    }
    if (_this.data.locked) {
      _this.wrapper.css({
        pointerEvents: "none"
      });
      if (!_this.data.special) {
        _this.setDragEnabled(false);
      }
    }
    (function addHandlers() {
      _this.header.div.addEventListener("contextmenu", openContextMenu);
      _this.header.div.addEventListener("dblclick", showTitleEditor, false);
      _this.titleField.div.addEventListener("keyup", onKey, false);
      _this.titleField.div.addEventListener("blur", hideTitleEditor, false);
    })();
    _this.bind(_this.data, "locked", value => {
      _this.wrapper.css({
        pointerEvents: value ? "none" : "auto"
      });
      if (!_this.data.special) {
        _this.setDragEnabled(!value);
      }
    });
    _this.onDrop = function (dropId) {
      _this.fire("UILGraph/MoveNode", {
        moveId: dropId,
        targetId: _this.data.id,
        type: "before"
      });
    };
    _this.wrapper.classList()[_this.data.focused ? "add" : "remove"]("focused");
    _this.bind(_this.data, "focused", val => {
      _this.wrapper?.classList()[val ? "add" : "remove"]("focused");
    });
    if (_this.parent.parent.fragName == "UILGraphLayout") {
      _this.line.hide();
    } else {
      _this.line.size(25, 25).html(UILGraphLayout.LINE_ELBOW).css({
        left: 12,
        top: 2,
        position: "absolute"
      });
    }
    _this.onMounted = function () {
      _this.element.div.classList.add("UILGraphNode");
      _this.header.css({
        paddingLeft: _this.data.depth * 32 + "px"
      });
    };
    _this.onClick = function () {
      _this.fire(`UIL/${_this.params.layoutId}/UILGraph/node/focused`, _this.data.id);
    };
    _this.element.goob(`\n    position: relative;\n    height: auto;\n    width: 100%;\n    cursor: grab;\n\n    & > .wrapper {\n        width: 100%;\n        border: 1px solid transparent;\n        transition: border-color 200ms, background-color 200ms;\n\n    }\n\n    & > .wrapper:hover {\n        border: 1px solid #1A6DEA;\n    }\n\n    & > .wrapper:active {\n        cursor: grabbing !important;\n    }\n\n    & > .wrapper.focused {\n        background-color: #1A6DEA;\n    }\n\n    & > .wrapper.focused:hover {\n        border: 1px solid transparent;\n    }\n\n    & > .wrapper.dragging {\n        background-color: transparent;\n    }\n\n    & > .wrapper.dragging:hover {\n        border: 1px solid #1A6DEA;\n    }\n\n\n    & > .wrapper.focused.dragging {\n        background-color: transparent;\n    }\n\n    & > .wrapper.focused.dragging:hover {\n        border: 1px solid #1A6DEA;\n    }\n\n    .header {\n        color: var(--color-white);\n        display: flex;\n        flex-direction: row;\n        align-items: center;\n        width: 100%;\n        height: auto;\n        outline: none;\n        padding: 9px;\n        padding-left: 0;\n        box-sizing: border-box;\n        user-select: none;\n        padding-left: 32px;\n    }\n\n    .typeIcon {\n        height: 8px;\n        width: 8px;\n        border: 1px solid #737373;\n        margin-left: 0 !important;\n        margin-right: 9px;\n    }\n\n    .UILGraphNodeMenu {\n        position: absolute;\n        right: 0;\n    }\n\n    .title {\n        display: block;\n        verticalAlign: middle;\n    }\n\n    .titleField {\n        background-color: #b1b1b1;\n        position: absolute !important;\n        display: inline-block;\n        margin-left: ${(_this.data.depth - 1) * 28}px;\n        top: 2px;\n        left: 36px;\n        width: auto !important;\n        padding: 8px !important;\n        verticalAlign: middle;\n        fontWeight: bold;\n        border: 0;\n        outline: none;\n        z-index: 1;\n    }\n\n    & > .wrapper > .dropTarget {\n        margin-left: ${(_this.data.depth - 1) * 32}px;\n    }\n\n`);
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
Class(function UILGraphLayout(_params, ...restArgs) {
  const _this = this;
  Inherit(_this, Element);
  Inherit(_this, DragAndDrop);
  Inherit(_this, XComponent);
  _this.fragName = "UILGraphLayout";
  _this.contexts = "Element,DragAndDrop";
  _this.params = _params;
  _this.args = arguments;
  this.isFragment = true;
  var _promises = [];
  (async function () {
    function createStateArray(array) {
      return new StateArray(array || []);
    }
    if (_this.element) {
      _this.element.onMountedHook = _ => _this.onMounted?.();
    }
    _this.initClass(FragUIHelper, {
      _type: "UI",
      refName: "unnamed",
      children: [{
        _type: "div",
        refName: "wrapper",
        children: [{
          tabIndex: 1,
          _type: "div",
          refName: "header",
          children: [{
            _type: "div",
            refName: "toggle",
            children: []
          }, {
            _type: "div",
            _innerText: "$params.name",
            refName: "title",
            children: []
          }]
        }, {
          _type: "div",
          refName: "children",
          children: [{
            _type: "div",
            refName: "viewstate",
            children: [{
              view: "$determineView",
              data: "$nodes",
              layoutId: "$id",
              bridge: "$groupBridge",
              layoutInstance: "$layoutInstance",
              _type: "ViewState",
              refName: "layers",
              children: []
            }]
          }, {
            _type: "div",
            refName: "dropTarget",
            children: [{
              _type: "div",
              refName: "highlight",
              children: []
            }]
          }]
        }]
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
    var _isOpen = false;
    var _isFocused = false;
    var _saveEnabled = false;
    var _isGL = _this.params.isGL === true;
    var _layoutInstance = _this.params.layoutInstance;
    var _isStageLayout = _layoutInstance.isStageLayout;
    function handleParentBinding(node) {
      _this.bind(node, "parent", (val, prevValue) => {
        if (val) {
          _this.groupBridge.groups.forEach(n => {
            if (n.id.includes(val) && !n.children.includes(node)) {
              n.children.push(node);
              _this.nodes.remove(node);
              if (n.children.length == 1) {
                node.sortIndex = 0;
              }
            }
          });
        } else if (prevValue) {
          _this.groupBridge.groups.forEach(n => {
            if (n.id.includes(prevValue)) {
              n.children.remove(node);
              _this.nodes.push(node);
              node.sortIndex = _this.nodes.length;
            }
          });
        }
      });
    }
    function addHandlers() {
      _this.header.div.addEventListener("contextmenu", openContextMenu);
      _this.bind(`UIL/${_this.id}/UILGraph/node/focused`, handleNodeFocused);
      _this.listen("GraphContextMenu/action", handleContextMenuAction);
      _this.listen("UILGraph/MoveNode", handleMoveNode);
      _this.events.sub(UILSocket.EDITOR_BRIDGE, onEditorBridgeMessage);
    }
    function handleMoveNode(event) {
      const find = id => {
        let found;
        _this.groupBridge.all.forEach(node => {
          if (node.id == id) {
            found = node;
          }
        });
        return found;
      };
      let moveNode = find(event.moveId);
      let targetNode = find(event.targetId);
      if (moveNode && (!moveNode.parent || moveNode.parent != targetNode?.parent) && moveNode != targetNode && (!targetNode?.parent || !moveNode.id.includes(targetNode.parent)) && (!targetNode?.children || !moveNode.children)) {
        if (event.type == "end-of-list") {
          if (targetNode) {
            moveNode.parent = targetNode.id;
          } else {
            let oldIndex = moveNode.sortIndex;
            _this.nodes.forEach(node => {
              if (node.sortIndex > oldIndex) {
                node.sortIndex -= 1;
              }
            });
            moveNode.sortIndex = _this.nodes.length - 1;
            moveNode.parent = null;
            _this.nodes.sort((a, b) => a.sortIndex - b.sortIndex);
          }
        } else {
          if (moveNode.type == "group" && targetNode?.type == "group") {
            return;
          }
          if (targetNode?.parent) {
            moveNode.parent = targetNode.parent;
            _this.fire("UILGraph/MoveNode", event);
            healSort();
            return;
          }
          moveNode.parent = null;
          let oldIndex = moveNode.sortIndex;
          _this.nodes.forEach(node => {
            if (node.sortIndex > oldIndex) {
              node.sortIndex -= 1;
            }
          });
          if (event.type == "before") {
            let newIndex = targetNode.sortIndex;
            _this.nodes.forEach(node => {
              if (node.sortIndex >= newIndex) {
                node.sortIndex += 1;
              }
            });
            moveNode.sortIndex = newIndex;
          }
          _this.nodes.sort((a, b) => a.sortIndex - b.sortIndex);
        }
        healSort();
        _this.set(`UIL/${_this.id}/UILGraph/node/focused`, event.moveId);
      }
    }
    function healSort() {
      let lastIndex = -1;
      _this.nodes.forEach(node => {
        let delta = node.sortIndex - lastIndex;
        if (delta > 1) {
          node.sortIndex -= delta - 1;
        }
        lastIndex = node.sortIndex;
      });
    }
    async function onEditorBridgeMessage(event) {
      if (event.layout && event.layout === _this.name) {
        if (event.action == "create") {
          let layer = await _layoutInstance._createLayer(null);
          await _this.wait(100);
          _this.events.fire(UILGraphLayout.BRIDGE_CREATE, {
            layoutName: _layoutInstance.name,
            layerName: layer._sceneLayout.name,
            newName: event.layerName
          });
        }
        if (event.action == "delete") {
          let node = find(event.layerName);
          if (_layoutInstance._deleteLayer(node.id, event.layerName, true)) {
            _this.remove(node, true);
          }
        }
        if (event.action == "eval") {
          let layer = await _layoutInstance.getLayer(event.layerName);
          eval("layer._sceneLayout." + event.code);
        }
      }
    }
    function openContextMenu(event) {
      event.preventDefault();
      _this.set("UIL/ContextMenu", {
        layoutId: _this.id,
        targetId: _this.id,
        type: _isStageLayout ? UILGraph.STAGE_LAYOUT_TYPE : UILGraph.LAYOUT_TYPE,
        isStageLayout: _isStageLayout
      });
    }
    async function handleContextMenuAction(event) {
      const context = _this.get("UIL/ContextMenu");
      if (context && context.layoutId == _this.id) {
        switch (event) {
          case UILGraphContextMenu.DELETE:
            let foundNode;
            _this.nodes.forEach(node => {
              if (node.id == context.targetId) {
                foundNode = node;
              }
            });
            if (foundNode && !foundNode.parent) {
              if (_this.groupBridge.deleteNode(foundNode)) {
                _this.nodes.remove(foundNode);
                _this.nodes.forEach(node => {
                  if (node.sortIndex > foundNode.sortIndex) {
                    node.sortIndex -= 1;
                  }
                });
                if (_this.nodes.length) {
                  _this.set(`UIL/${_this.id}/UILGraph/node/focused`, _this.nodes[0].id);
                }
              }
            }
            healSort();
            break;
          case UILGraphContextMenu.ADD_LAYER:
            {
              _this.groupBridge.createLayer();
              let newNode = _this.groupBridge.layers[_this.groupBridge.layers.length - 1];
              handleParentBinding(newNode);
              _this.nodes.push(newNode);
              if (context.targetId && context.targetId != _this.id) {
                newNode.parent = "group" + context.targetId.split("_group")[1];
              }
              healSort();
            }
            break;
          case UILGraphContextMenu.ADD_GROUP:
            {
              _this.groupBridge.createGroup();
              let newNode = _this.groupBridge.groups[_this.groupBridge.groups.length - 1];
              handleParentBinding(newNode);
              _this.nodes.push(newNode);
              healSort();
            }
            break;
          case UILGraphContextMenu.COPY_LAYER:
            var dataToCopy = {
              UIL_ID: window.UIL_ID,
              layout: context.layoutId,
              layer: _this.params.id || `${_this.params.name}-${_this.params.uniq}`,
              location: window.location.pathname.split("/").filter(Boolean)[0]
            };
            if (window.Platform && Router) {
              const world = await Platform.getRoute(Router.getStateString());
              dataToCopy.world = world;
            }
            navigator.clipboard.writeText(JSON.stringify(dataToCopy));
            break;
          case UILGraphContextMenu.COPY_LAYOUT:
            dataToCopy = {
              UIL_ID: window.UIL_ID,
              layout: context.layoutId,
              location: window.location.pathname.split("/").filter(Boolean)[0]
            };
            if (window.Platform && Router) {
              const world = await Platform.getRoute(Router.getStateString());
              dataToCopy.world = world;
            }
            navigator.clipboard.writeText(JSON.stringify(dataToCopy));
            break;
          case UILGraphContextMenu.DUPLICATE_LAYER:
          case UILGraphContextMenu.DUPLICATE_GROUP:
            break;
          case UILGraphContextMenu.CINEMA:
            applyCinemaConfig();
            break;
          case UILGraphContextMenu.FIGMA:
            applyFigmaConfig();
            break;
          case UILGraphContextMenu.PASTE_LAYER:
            return alert("The Paste Layer feature is not yet implemented.");
          case UILGraphContextMenu.PASTE_LAYOUT:
            return alert("The Paste Layout feature is not yet implemented.");
        }
      }
    }
    function handleNodeFocused(val) {
      let focusedNode;
      _this.nodes.forEach(node => {
        node.focused = val == node.id;
        if (node.focused) {
          focusedNode = node;
        }
      });
      if (focusedNode) {
        UIL.sidebar.toolbar.filterSingle(val);
        Storage.set(`UIL:${_this.id}/Graph/focused`, val);
        Storage.set("UILGraphLayoutFocused", _this.id);
        _this.set("UILGraphLayoutFocused", _this.id);
        _this.events.fire(UILGraphNode.FOCUSED, {
          name: focusedNode.name,
          layoutInstance: _layoutInstance
        });
      }
    }
    _this.id = _this.params.id || `${_this.params.name.toLowerCase()}-${_this.params.uniq}`;
    _this.layoutInstance = _layoutInstance;
    _this.attachmentId = `${_this.params.name}-${_this.params.uniq}`;
    _this.addSpecial = _this.addLayer = _this.addGroup = _this.syncVisibility = _this.syncGroupNames = _this.open = _ => {};
    _this.groupBridge = await UILGroupBridge.createSceneLayout(_layoutInstance.name);
    _this.determineView = data => data.type == "group" ? UILGraphGroup : UILGraphLayer;
    _this.setDragEnabled(false);
    _this.nodes = createStateArray();
    _this.groupBridge.all.forEach(node => {
      handleParentBinding(node);
      if (!node.parent) {
        _this.nodes.push(node);
      }
    });
    addHandlers();
    _this.delayedCall(_ => {
      if (Storage.get("UILGraphLayoutFocused") == _this.id) {
        _this.set(`UIL/${_this.id}/UILGraph/node/focused`, Storage.get(`UIL:${_this.id}/Graph/focused`));
      }
    }, 500);
    _this.onDrop = function (dropId) {
      _this.fire("UILGraph/MoveNode", {
        moveId: dropId,
        targetId: null,
        type: "end-of-list"
      });
    };
    _this.bind("UILGraphLayoutFocused", id => {
      if (id != _this.id) {
        _this.groupBridge.all.forEach(node => {
          node.focused = false;
        });
      }
    });
    _this.element.goob("\n    position: relative;\n    width: 100%;\n    height: auto;\n    font-family: sans-serif;\n    font-size: 11px;\n\n    & > .wrapper {\n        background-color: #161616;\n    }\n\n    .header {\n        width: 100%;\n        height: auto;\n        outline: none;\n        display: block;\n        padding: 4px;\n        box-sizing: border-box;\n        user-select: none;\n    }\n\n    .toggle {\n        position: relative;\n        width: 2px;\n        height: 2px;\n        fontSize: 9ps;\n        text-align: center;\n        display: inline-block;\n        vertical-align: middle;\n        border: 1px solid #b1b1b1;\n        border-radius: 50%;\n        margin-left: 2px;\n    }\n\n    .title {\n        display: inline-block;\n        vertical-align: middle;\n        marginLeft: 6px;\n    }\n\n    .children {\n        overflow: hidden;\n        transition: filter 0.1s linear;\n        filter: brightness(0.8);\n    }\n    .children:hover {\n        filter: brightness(1.0);\n    }\n\n    .lastPseudoLayer {\n        height: 8px;\n    }\n\n    .dropTarget {\n        position: relative;\n        height: 15px;\n        width: 100%;\n        margin-bottom: -15px;\n    }\n\n    .dropTarget .highlight {\n        width: 100%;\n        height: 6px;\n        background: #1A6DEA;\n        opacity: 0;\n        transition: opacity 200ms;\n    }\n\n    .dropTarget.hover .highlight{\n        opacity: 1;\n    }\n\n    & > .wrapper > .children > .dropTarget {\n        margin-bottom: 0;\n    }\n\n    .iconButton {\n        width: 16px;\n        height: 16px;\n        cursor: pointer;\n        transition: opacity 200ms;\n        stroke: var(--color-white);\n        fill: var(--color-white);\n        opacity: 0.6;\n        margin: 2px;\n    }\n    \n    .iconButton rect {\n        fill: var(--color-white);\n    }\n    \n    .iconButton:hover {\n        opacity: 1;\n    }\n");
    _this.onDestroy = _ => {
      _this.fire("UILGraphLayout/destroy", _this.attachmentId);
    };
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
}, "", () => {
  UILGraphLayout.VISIBILE_ICON = "<svg width=\"16\" height=\"16\" viewBox=\"0 0 16 16\" fill=\"none\" xmlns=\"http://www.w3.org/2000/svg\">\n    <path d=\"M8 10C9.1046 10 10 9.1046 10 8C10 6.8954 9.1046 6 8 6C6.8954 6 6 6.8954 6 8C6 9.1046 6.8954 10 8 10Z\" stroke-width=\"0.75\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>\n    <path d=\"M14 8C12.7409 9.4955 10.4789 11 8 11C5.52113 11 3.25904 9.4955 2 8C3.53237 6.57913 5.32775 5 8 5C10.6723 5 12.4677 6.5791 14 8Z\" stroke-width=\"0.75\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>\n    </svg>";
  UILGraphLayout.INVISIBLE_ICON = "<svg width=\"16\" height=\"16\" viewBox=\"0 0 16 16\" fill=\"none\" xmlns=\"http://www.w3.org/2000/svg\">\n    <path d=\"M3 3L13 13\" stroke-width=\"0.833333\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>\n    <path d=\"M7.09535 7.32587C7.03396 7.47036 7 7.62933 7 7.79621C7 8.461 7.53893 8.99998 8.20377 8.99998C8.40481 8.99998 8.59434 8.9507 8.76095 8.86354\" stroke-width=\"0.833333\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>\n    <path d=\"M5.27945 6C4.40054 6.56451 3.66836 7.36877 3 8.12613C3.98694 9.55876 5.76015 11 7.70328 11C8.51324 11 9.29372 10.7496 10 10.3538\" stroke-width=\"0.833333\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>\n    <path d=\"M8 5C10.2269 5 11.7231 6.68437 13 8.2C12.8231 8.46896 12.6224 8.73824 12.4011 9\" stroke-width=\"0.833333\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>\n    </svg>";
  UILGraphLayout.LOCKED_ICON = "<svg width=\"16\" height=\"16\" viewBox=\"0 0 16 16\" fill=\"none\" xmlns=\"http://www.w3.org/2000/svg\">\n    <path d=\"M10.6667 8H11.6C11.8209 8 12 8.16788 12 8.375V12.625C12 12.8321 11.8209 13 11.6 13H4.4C4.17909 13 4 12.8321 4 12.625V8.375C4 8.16788 4.17909 8 4.4 8H5.33333M10.6667 8V5.5C10.6667 4.66667 10.1333 3 8 3C5.86667 3 5.33333 4.66667 5.33333 5.5V8M10.6667 8H5.33333\" stroke-width=\"0.937501\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>\n    <rect x=\"4\" y=\"8\" width=\"8\" height=\"5\" />\n    </svg>\n    ";
  UILGraphLayout.UNLOCKED_ICON = "<svg width=\"16\" height=\"16\" viewBox=\"0 0 16 16\" fill=\"none\" xmlns=\"http://www.w3.org/2000/svg\">\n    <path d=\"M10.6667 8H11.6C11.8209 8 12 8.16787 12 8.375V12.625C12 12.8321 11.8209 13 11.6 13H4.4C4.17909 13 4 12.8321 4 12.625V8.375C4 8.16787 4.17909 8 4.4 8H5.33333H10.6667ZM10.6667 8V5.5C10.6667 4.66667 10.1333 3 8 3C7.04247 3 6.40727 3.33577 5.99796 3.78125\" stroke-width=\"0.750001\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>\n    </svg>\n    \n    ";
  UILGraphLayout.SCENE_ICON = "<svg width=\"16\" height=\"16\" viewBox=\"0 0 16 16\" fill=\"none\" xmlns=\"http://www.w3.org/2000/svg\">\n    <path d=\"M13.0009 8.00124C13.0009 8.59111 12.8984 9.1589 12.7107 9.6841C12.3622 10.6588 11.7218 11.4931 10.8938 12.0814C10.0768 12.6618 9.07846 13.0025 8.00125 13.0025C6.92403 13.0025 5.92567 12.6618 5.10869 12.0814C4.28067 11.4931 3.63876 10.6588 3.29178 9.6841C3.1041 9.1589 3.00158 8.59111 3.00158 8.00124C3.00158 7.32936 3.13406 6.68745 3.37537 6.10232C3.77598 5.12446 4.47782 4.30275 5.36577 3.75074C6.12913 3.27443 7.03286 3 8.00125 3C8.96964 3 9.87178 3.27443 10.6367 3.75074C11.5247 4.30275 12.2265 5.12446 12.6271 6.10232C12.8684 6.68745 13.0009 7.32936 13.0009 8.00124Z\" stroke-width=\"0.75\" stroke-miterlimit=\"10\"/>\n    <path d=\"M8.00129 3C8.96968 3 9.87183 3.27443 10.6368 3.75074C10.3339 3.82644 10.0217 3.88795 9.69992 3.93685C9.15421 4.02044 8.58485 4.0646 7.99972 4.0646C7.41458 4.0646 6.84522 4.02044 6.29951 3.93685C5.97935 3.88795 5.66706 3.82487 5.36267 3.75074C6.12918 3.27443 7.0329 3 8.00129 3Z\" stroke-width=\"0.75\" stroke-miterlimit=\"10\"/>\n    <path d=\"M12.6271 6.10232C12.0419 6.25373 11.4221 6.37675 10.777 6.46822C9.89537 6.59282 8.96484 6.66064 8.00118 6.66064C7.03752 6.66064 6.10698 6.59282 5.22534 6.46822C4.58027 6.37675 3.96044 6.25373 3.37531 6.10232C3.77591 5.12446 4.47776 4.30275 5.36571 3.75074C6.12906 3.27443 7.03279 3 8.00118 3C8.96957 3 9.87172 3.27443 10.6366 3.75074C11.5246 4.30275 12.2264 5.12446 12.6271 6.10232Z\" stroke-width=\"0.75\" stroke-miterlimit=\"10\"/>\n    <path d=\"M8.00116 13.0009C6.92394 13.0009 5.92559 12.6603 5.10861 12.0799C5.44139 11.9868 5.78522 11.9111 6.14166 11.8512C6.73626 11.7518 7.35925 11.6982 8.00116 11.6982C8.64307 11.6982 9.26764 11.7518 9.86066 11.8512C10.2155 11.9111 10.5609 11.9868 10.8937 12.0799C10.0767 12.6603 9.07837 13.0009 8.00116 13.0009V13.0009Z\" stroke-width=\"0.75\" stroke-miterlimit=\"10\"/>\n    <path d=\"M12.7107 9.6841C12.3621 10.6588 11.7218 11.4931 10.8938 12.0814C10.0768 12.6618 9.07844 13.0025 8.00122 13.0025C6.92401 13.0025 5.92565 12.6618 5.10867 12.0814C4.28065 11.4931 3.63874 10.6588 3.29176 9.6841C3.88951 9.52638 4.52353 9.39863 5.18595 9.30242C6.08021 9.17309 7.02337 9.1037 8.00122 9.1037C8.97907 9.1037 9.92381 9.17309 10.8165 9.30242C11.4789 9.39705 12.1129 9.52638 12.7107 9.6841V9.6841Z\" stroke-width=\"0.75\" stroke-miterlimit=\"10\"/>\n    <path d=\"M7.99971 13.0025C9.61028 13.0025 10.9159 10.7634 10.9159 8.00124C10.9159 5.23913 9.61028 3 7.99971 3C6.38913 3 5.0835 5.23913 5.0835 8.00124C5.0835 10.7634 6.38913 13.0025 7.99971 13.0025Z\" stroke-width=\"0.75\" stroke-miterlimit=\"10\"/>\n    <path d=\"M7.99967 3V13.0009\" stroke-width=\"0.75\" stroke-miterlimit=\"10\"/></svg>";
  UILGraphLayout.GROUP_ICON = "<svg width=\"16\" height=\"16\" viewBox=\"0 0 16 16\" fill=\"none\" xmlns=\"http://www.w3.org/2000/svg\">\n    <rect x=\"2.5\" y=\"2.5\" width=\"7\" height=\"7\" />\n    <path d=\"M14 14V6H11V11H6V14H14Z\" />\n    </svg>";
  UILGraphLayout.ARROW_ICON = "<svg width=\"6\" class=\"arrow\" height=\"4\" viewBox=\"0 0 6 4\" fill=\"none\" xmlns=\"http://www.w3.org/2000/svg\">\n    <path d=\"M6 0L3 4L0 -2.62268e-07L6 0Z\" />\n    </svg>";
  UILGraphLayout.LINE_ELBOW = "<svg fill=\"#aaaaaa\" width=\"20px\" height=\"22px\" viewBox=\"0 0 256 256\" id=\"Flat\" xmlns=\"http://www.w3.org/2000/svg\">\n    <path d=\"M210.82825,178.82861h-.00013l-48,48a3.99992,3.99992,0,0,1-5.65625-5.65722L198.34277,180H64a4.0002,4.0002,0,0,1-4-4V32a4,4,0,0,1,8,0V172H198.34277l-41.1709-41.17139a3.99992,3.99992,0,0,1,5.65625-5.65722l48,48h.00013a4.02834,4.02834,0,0,1,.49841.61035c.06543.09814.11047.20434.1665.30664a3.97146,3.97146,0,0,1,.20093.38183,3.91958,3.91958,0,0,1,.126.406c.03345.11377.07751.22266.10083.34033a4.01026,4.01026,0,0,1,0,1.5669c-.02332.11767-.06738.22656-.10083.34033a3.90157,3.90157,0,0,1-.126.406,3.94471,3.94471,0,0,1-.20093.38183c-.0559.1023-.10095.2085-.1665.30664A4.02834,4.02834,0,0,1,210.82825,178.82861Z\"/>\n    </svg>";
});
Class(function UILGraphNode(_params, ...restArgs) {
  const _this = this;
  Inherit(_this, Element);
  Inherit(_this, XComponent);
  _this.fragName = "UILGraphNode";
  _this.contexts = "Element";
  _this.params = _params;
  _this.args = arguments;
  this.isFragment = true;
  var _promises = [];
  (async function () {
    if (_this.element) {
      _this.element.onMountedHook = _ => _this.onMounted?.();
    }
    _this.params = _params;
    _this.args = arguments;
    if (_this.parent?.layers) {
      _this.layers = _this.parent.layers;
    }
    if (_this.layout?.getAllLayers) {
      _this.layers = await _this.layout.getAllLayers();
    }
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
}, "", () => {
  UILGraphNode.FOCUSED = "uilgraphnode_focused";
  UILGraphNode.BLURRED = "uilgraphnode_blurred";
  UILGraphNode.RENAMED = "uilgraphnode_renamed";
  UILGraphNode.TOGGLE_VISIBILITY = "uilgraphnode_toggle_visibility";
});
Class(function UILGraphNodeMenu(_params, ...restArgs) {
  const _this = this;
  Inherit(_this, Element);
  Inherit(_this, XComponent);
  _this.fragName = "UILGraphNodeMenu";
  _this.contexts = "Element";
  _this.params = _params;
  _this.args = arguments;
  this.isFragment = true;
  var _promises = [];
  (async function () {
    if (_this.element) {
      _this.element.onMountedHook = _ => _this.onMounted?.();
    }
    _this.initClass(FragUIHelper, {
      _type: "UI",
      refName: "unnamed",
      children: [{
        _type: "div",
        refName: "wrapper",
        children: [{
          className: "iconButton",
          click: "$onSceneClick",
          _type: "div",
          refName: "sceneButton",
          children: []
        }, {
          className: "iconButton",
          click: "$onLockClick",
          _type: "div",
          refName: "lockButton",
          children: []
        }, {
          className: "iconButton",
          click: "$onVisibilityClick",
          _type: "div",
          refName: "visibilityButton",
          children: []
        }]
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
    _this.sceneButton.html(UILGraphLayout.SCENE_ICON);
    _this.sceneButton.classList()[_this.params.data.scenelayout ? "remove" : "add"]("hidden");
    _this.lockButton.html(_this.params.data.locked ? UILGraphLayout.LOCKED_ICON : UILGraphLayout.UNLOCKED_ICON);
    _this.visibilityButton.html(_this.params.data.visible ? UILGraphLayout.VISIBILE_ICON : UILGraphLayout.INVISIBLE_ICON);
    if (_this.params.data.special) {
      _this.visibilityButton.classList().add("hidden");
    }
    _this.onLockClick = _ => _this.params.data.set("locked", !_this.params.data.locked);
    _this.onVisibilityClick = _ => _this.params.data.set("visible", !_this.params.data.visible);
    _this.onSceneClick = _ => window.location.search = `?p=${_this.params.data.scenelayout}&uil`;
    _this.onInit = function () {
      _this.lockButton.css({
        pointerEvents: "all"
      });
      _this.bind(_this.params.data, "locked", value => {
        _this.lockButton.html(value ? UILGraphLayout.LOCKED_ICON : UILGraphLayout.UNLOCKED_ICON);
        _this.fire("UILGraph/LockNode", {
          id: _this.params.data.id,
          layoutId: _this.params.layoutId,
          value: value
        });
        if (value) {
          _this.set(`UIL/${_this.params.layoutId}/UILGraph/node/focused`, null);
        }
      });
      _this.bind(_this.params.data, "visible", val => {
        _this.visibilityButton?.html(val ? UILGraphLayout.VISIBILE_ICON : UILGraphLayout.INVISIBLE_ICON);
        _this.events.fire(UILGraphNode.TOGGLE_VISIBILITY, {
          ..._this.params.data.toJSON(),
          visible: val
        });
      });
    };
    _this.element.goob("\n    .wrapper {\n        display: flex;\n        margin-right: 5px;\n        color: var(--color-icon-default);\n        align-items: right;\n    }\n\n    .iconButton.hidden {\n        display: none;\n    }\n\n");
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
Class(function UILHistoryDay(_data, _index, _params) {
  const _this = this;
  Inherit(_this, Element);
  Inherit(_this, ViewStateElement);
  Inherit(_this, XComponent);
  _this.fragName = "UILHistoryDay";
  _this.contexts = "Element,ViewStateElement";
  _this.data = _data;
  _this.index = _index;
  _this.params = _params;
  this.isFragment = true;
  var _promises = [];
  (async function () {
    if (_this.element) {
      _this.element.onMountedHook = _ => _this.onMounted?.();
    }
    _this.initClass(FragUIHelper, {
      _type: "UI",
      refName: "unnamed",
      children: [{
        click: "$onClick",
        _type: "div",
        refName: "day",
        children: [{
          className: "day__info",
          _type: "div",
          refName: "unnamed",
          children: [{
            _type: "span",
            _innerText: "$data.date",
            refName: "unnamed",
            children: []
          }, {
            _type: "span",
            _innerText: "$data.amount",
            refName: "unnamed",
            children: []
          }]
        }, {
          className: "day__icon",
          _type: "div",
          refName: "icon",
          children: []
        }]
      }]
    });
    _this.data = _data;
    _this.index = _index;
    _this.params = _params;
    _this.createState();
    if (_this.parent?.layers) {
      _this.layers = _this.parent.layers;
    }
    if (_this.layout?.getAllLayers) {
      _this.layers = await _this.layout.getAllLayers();
    }
    _this.onInit = function () {
      (function initHTML() {
        _this.icon.html(UILHistoryDay.arrowRightIcon);
      })();
    };
    _this.onClick = function () {
      _this.parent.parent.onSelectDay(_this.data.date);
    };
    _this.element.goob("\n    .day {\n        display: flex;\n        font: var(--label4-medium);\n        font-size: 12px;\n        justify-content: center;\n        align-items: center;\n        width: 100%;\n        padding: 1rem;\n\n        border: 1px solid transparent;\n        border-bottom-color: var(--color-neutral-40);\n\n        &:hover {\n            border-color: var(--color-accent-50);\n\n            .day__icon > svg {\n                stroke: var(--font-color-base);\n            }\n        }\n\n        &__info {\n            flex-grow: 1;\n\n            > span {\n                display: inline-block;\n\n                &:last-child {\n                    margin-left: 0.2rem;\n                }\n            }\n        }\n\n        &__icon {\n            > svg {\n                display: block;\n\n                stroke: var(--color-neutral-70);\n\n                transition: stroke 0.17s ease-in-out;\n            }\n        }\n    }\n");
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
}, _ => {
  UILHistoryDay.arrowRightIcon = "\n        <svg width=\"16\" height=\"16\" viewBox=\"0 0 16 16\" fill=\"none\" xmlns=\"http://www.w3.org/2000/svg\">\n            <path d=\"M6 4L10 8L6 12\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>\n        </svg>\n    ";
});
Class(function UILHistoryPaginationButton(_data, _index, _params) {
  const _this = this;
  Inherit(_this, Element);
  Inherit(_this, ViewStateElement);
  Inherit(_this, XComponent);
  _this.fragName = "UILHistoryPaginationButton";
  _this.contexts = "Element,ViewStateElement";
  _this.data = _data;
  _this.index = _index;
  _this.params = _params;
  this.isFragment = true;
  var _promises = [];
  (async function () {
    function calculateDisplay() {
      let {
        pageCount: pageCount,
        maxButtonCount: maxButtonCount,
        index: index
      } = _this.data.toJSON();
      pageCount -= 1;
      if (!(pageCount <= 0) && !(pageCount <= maxButtonCount - 1)) {
        _this.visibleButtonIndexes = [0, pageCount];
        if (_this.currentPageIndex !== 0 || _this.currentPageIndex !== pageCount) {
          _this.visibleButtonIndexes.push(_this.currentPageIndex);
        }
        if (pageCount > maxButtonCount) {
          if (index === 1 && _this.currentPageIndex > 1) {
            setEllipsis("start");
          } else {
            removeEllipsis();
          }
          if (index === pageCount - 1 && _this.currentPageIndex <= pageCount - 2) {
            setEllipsis("end");
          } else {
            removeEllipsis();
          }
        }
        _this.visibleButtonIndexes = [...new Set(_this.visibleButtonIndexes)];
        if (_this.visibleButtonIndexes.length < maxButtonCount) {
          let fillButtonCount = maxButtonCount - _this.visibleButtonIndexes.length;
          if (_this.currentPageIndex <= Math.ceil(pageCount / 2)) {
            for (let index = 0; index < fillButtonCount; index++) {
              _this.visibleButtonIndexes.push(_this.currentPageIndex + (index + 1));
              fillButtonCount--;
            }
          } else if (_this.currentPageIndex >= Math.floor(pageCount / 2)) {
            for (let index = 0; index < fillButtonCount; index++) {
              _this.visibleButtonIndexes.push(_this.currentPageIndex - (index + 1));
              fillButtonCount--;
            }
          }
        }
        _this.hidden = !_this.visibleButtonIndexes.includes(index);
      }
    }
    function setEllipsis(position) {
      const indexes = {
        start: 1,
        end: _this.data.pageCount - 2
      };
      _this.data.label = "...";
      _this.btn.classList().add("disabled");
      _this.visibleButtonIndexes.push(indexes[position]);
    }
    function removeEllipsis() {
      _this.btn.classList().remove("disabled");
    }
    function setActive(value) {
      if (value) {
        _this.btn.classList().add("active");
      } else {
        _this.btn.classList().remove("active");
      }
    }
    function setDisplay() {
      if (_this.hidden) {
        _this.element.classList().add("hidden");
      } else {
        _this.element.classList().remove("hidden");
      }
    }
    if (_this.element) {
      _this.element.onMountedHook = _ => _this.onMounted?.();
    }
    _this.initClass(FragUIHelper, {
      _type: "UI",
      refName: "unnamed",
      children: [{
        href: "#",
        click: "$handleClick",
        _type: "a",
        _innerText: "$data.label",
        refName: "btn",
        children: []
      }]
    });
    _this.data = _data;
    _this.index = _index;
    _this.params = _params;
    _this.createState();
    if (_this.parent?.layers) {
      _this.layers = _this.parent.layers;
    }
    if (_this.layout?.getAllLayers) {
      _this.layers = await _this.layout.getAllLayers();
    }
    _this.currentPageIndex = _this.data.currentPageIndex;
    _this.visibleButtonIndexes = [];
    _this.hidden = false;
    calculateDisplay();
    setDisplay();
    setActive(_this.data.active);
    _this.onInit = () => {
      (function initListeners() {
        _this.listen("UILHistoryTab/updatePaginationIndex", value => {
          console.log("value: ", value);
          _this.currentPageIndex = value;
          calculateDisplay();
          setDisplay();
        });
      })();
    };
    _this.data.bind("active", value => {
      setActive(value);
    });
    _this.handleClick = () => {
      _this.data.callback(_this.data.index);
    };
    _this.element.goob("\n    & {\n        display: inline-block;\n        \n        &.hidden {\n            display: none;\n        }\n    }\n\n    .btn {\n        display: flex;\n        align-items: center;\n        justify-content: center;\n        min-width: 26px;\n\n        &.disabled {\n            pointer-events: none;\n        }\n    }\n\n    .has-first-ellipsis {\n        &:after {\n            content: '...';\n        }\n    }\n\n    .has-last-ellipsis {\n        &:before {\n            content: '...';\n        }\n    }\n");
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
Class(function UILHistoryPaginationControls(_data, _index, _params) {
  const _this = this;
  Inherit(_this, Element);
  Inherit(_this, ViewStateElement);
  Inherit(_this, XComponent);
  _this.fragName = "UILHistoryPaginationControls";
  _this.contexts = "Element,ViewStateElement";
  _this.data = _data;
  _this.index = _index;
  _this.params = _params;
  this.isFragment = true;
  var _promises = [];
  (async function () {
    if (_this.element) {
      _this.element.onMountedHook = _ => _this.onMounted?.();
    }
    _this.initClass(FragUIHelper, {
      _type: "UI",
      refName: "unnamed",
      children: [{
        className: "pagination",
        _type: "nav",
        refName: "unnamed",
        children: [{
          href: "#",
          click: "$handlePreviousClick",
          _type: "a",
          _innerText: "$state.previousLabel",
          refName: "btn",
          children: []
        }, {
          _type: "div",
          refName: "paginationBtnWrapper",
          children: [{
            data: "$parent.paginatedData",
            view: "UILHistoryPaginationButton",
            _type: "ViewState",
            refName: "unnamed",
            children: []
          }]
        }, {
          href: "#",
          click: "$handleNextClick",
          _type: "a",
          _innerText: "$state.nextLabel",
          refName: "btn",
          children: []
        }]
      }]
    });
    _this.data = _data;
    _this.index = _index;
    _this.params = _params;
    _this.createState();
    if (_this.parent?.layers) {
      _this.layers = _this.parent.layers;
    }
    if (_this.layout?.getAllLayers) {
      _this.layers = await _this.layout.getAllLayers();
    }
    _this.createState();
    _this.state.set("previousLabel", "<");
    _this.state.set("nextLabel", ">");
    _this.handlePreviousClick = () => {
      _this.parent.updatePaginationIndex(_this.parent.state.currentPageIndex - 1);
    };
    _this.handleNextClick = () => {
      _this.parent.updatePaginationIndex(_this.parent.state.currentPageIndex + 1);
    };
    _this.element.goob("\n    & {\n        display: flex;\n        justify-content: center;\n        align-items: center;\n    }\n\n    .pagination,\n    .paginationBtnWrapper {\n        display: flex;\n        justify-content: center;\n        align-items: center;\n        gap: calc(var(--spacing-small) / 2);\n    }\n\n    .pagination {\n        background-color: var(--color-neutral-20);\n        justify-content: space-between;\n        padding: var(--spacing-small);\n        width: 100%;\n        overflow-x: auto;\n    }\n\n    .btn {\n        background-color: transparent;\n        color: var(--color-white);\n        border-radius: 4px;\n        display: block;\n        font: var(--label3-simi);\n        line-height: 1;\n        text-decoration: none;\n        padding: calc(var(--spacing-small) / 4) calc(var(--spacing-small) / 2);\n\n        &.active {\n            background-color: var(--color-action);\n        }\n    }\n");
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
Class(function UILHistoryRecord(_data, _index, _params) {
  const _this = this;
  Inherit(_this, Element);
  Inherit(_this, ViewStateElement);
  Inherit(_this, XComponent);
  _this.fragName = "UILHistoryRecord";
  _this.contexts = "Element,ViewStateElement";
  _this.data = _data;
  _this.index = _index;
  _this.params = _params;
  this.isFragment = true;
  var _promises = [];
  (async function () {
    if (_this.element) {
      _this.element.onMountedHook = _ => _this.onMounted?.();
    }
    _this.initClass(FragUIHelper, {
      _type: "UI",
      refName: "unnamed",
      children: [{
        _type: "span",
        refName: "metadata",
        children: []
      }, {
        _type: "span",
        _innerText: "$data.message",
        refName: "message",
        children: []
      }]
    });
    _this.data = _data;
    _this.index = _index;
    _this.params = _params;
    _this.createState();
    if (_this.parent?.layers) {
      _this.layers = _this.parent.layers;
    }
    if (_this.layout?.getAllLayers) {
      _this.layers = await _this.layout.getAllLayers();
    }
    _this.onInit = function () {
      (function initHTML() {
        _this.metadata.text(`${_this.data.actorName} - ${_this.data.timeFormatted}`);
      })();
    };
    _this.element.goob("\n    & {\n        border-bottom: 1px solid var(--color-neutral-40);\n        padding: 0.75rem 1rem;\n        word-wrap: break-word;\n        overflow-wrap: break-word;\n        word-break: break-all;\n        hyphens: auto;\n    }\n\n    .metadata,\n    .message {\n        display: flex;\n        justify-content: flex-start;\n        align-items: flex-start;\n        line-height: 14.3px;\n    }\n    \n    .metadata {\n        margin-bottom: 0.24rem;     \n        font-weight: 600;\n    }\n");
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
Class(function UILHistoryTab(_params, ...restArgs) {
  const _this = this;
  Inherit(_this, Element);
  Inherit(_this, XComponent);
  _this.fragName = "UILHistoryTab";
  _this.contexts = "Element";
  _this.params = _params;
  _this.args = arguments;
  this.isFragment = true;
  var _promises = [];
  (async function () {
    if (_this.element) {
      _this.element.onMountedHook = _ => _this.onMounted?.();
    }
    _this.initClass(FragUIHelper, {
      _type: "UI",
      refName: "unnamed",
      children: [{
        className: "history__panel days__body",
        _type: "div",
        refName: "dayPanel",
        children: [{
          data: "$dayData",
          view: "UILHistoryDay",
          _type: "ViewState",
          refName: "unnamed",
          children: []
        }]
      }, {
        className: "history__panel records",
        _type: "div",
        refName: "recordsPanel",
        children: [{
          className: "records__header",
          _type: "header",
          refName: "unnamed",
          children: [{
            className: "records__back",
            _type: "div",
            refName: "recordsBack",
            children: []
          }, {
            className: "records__date",
            _type: "h3",
            _innerText: "Date",
            refName: "recordsDateLabel",
            children: []
          }]
        }, {
          className: "records__body",
          _type: "div",
          refName: "unnamed",
          children: [{
            data: "$activePageData",
            view: "UILHistoryRecord",
            _type: "ViewState",
            refName: "unnamed",
            children: []
          }]
        }, {
          _type: "footer",
          refName: "footer",
          children: [{
            data: "$paginatedData",
            _type: "UILHistoryPaginationControls",
            refName: "unnamed",
            children: []
          }]
        }]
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
    const dayDataId = _this.params?.actorId ? `${_this.params.actorId}-days` : "days";
    const recordsDataId = _this.params?.actorId ? `${_this.params.actorId}-records` : "records";
    function paginateRecords(data, recordsPerPage = 20, maxButtonCount = 7) {
      const result = [];
      const pageCount = Math.ceil(data.length / recordsPerPage);
      if (pageCount <= 1) {
        _this.footer.classList().add("hidden");
      } else {
        _this.footer.classList().remove("hidden");
      }
      for (let index = 0; index < pageCount; index++) {
        const start = index * recordsPerPage;
        const end = start + recordsPerPage;
        const pageItems = data.slice(start, end);
        result.push({
          currentPageIndex: _this.state.currentPageIndex,
          pageCount: pageCount,
          maxButtonCount: maxButtonCount,
          active: index === _this.state.currentPageIndex,
          index: index,
          label: `${index + 1}`,
          items: pageItems,
          callback: activeIndex => updatePaginationIndex(activeIndex)
        });
      }
      return result;
    }
    function updatePaginationIndex(activeIndex) {
      if (!(activeIndex < 0) && !(activeIndex >= _this.paginatedData.length)) {
        _this.state.set("currentPageIndex", activeIndex);
        _this.paginatedData.forEach((page, index) => {
          page.active = index === activeIndex;
        });
        updateActivePageData();
      }
    }
    function updateActivePageData() {
      _this.paginatedData.refresh(paginateRecords(_this.recordsData.toJSON()));
      _this.activePageData.refresh(_this.paginatedData[_this.state.currentPageIndex].items);
    }
    function getTime(unixTimestamp) {
      const date = new Date(unixTimestamp * 1000);
      const hours = date.getHours();
      const minutes = date.getMinutes();
      return `${hours % 12 || 12}:${minutes < 10 ? "0" : ""}${minutes} ${hours >= 12 ? "PM" : "AM"}`;
    }
    _this.history = function getData() {
      const cleanHistory = UILStorage.getHistory(_this.params?.actorId).map(item => ({
        actorName: "",
        timeFormatted: getTime(item.change.time),
        ...item.change
      }));
      return function groupByDay(list) {
        let result = {};
        list.forEach(item => {
          let date = function formatDate(time) {
            const date = new Date(time);
            const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
            const monthIndex = date.getMonth();
            const day = date.getDate();
            return `${monthNames[monthIndex]} ${day}`;
          }(item.time * 1000);
          result[date] ||= [];
          result[date].push(item);
        });
        return result;
      }(cleanHistory);
    }();
    _this.dayData = Data.request(dayDataId, () => Object.entries(_this.history).map(([k, v]) => ({
      date: k,
      amount: `(${v.length})`
    })).reverse());
    _this.recordsData = await Data.request(recordsDataId, () => _this.history[Object.keys(_this.history)[0]]);
    _this.createState();
    _this.state.set("currentPageIndex", 0);
    _this.paginatedData = new StateArray(paginateRecords(_this.recordsData.toJSON()));
    _this.activePageData = new StateArray(_this.paginatedData[_this.state.currentPageIndex].items);
    _this.onMounted = () => {
      (function initListeners() {
        _this.recordsBack.click(_this.showDaysPanel);
      })();
    };
    _this.onInit = async function () {
      (async function setActorsName() {
        const actors = await UILStorage.getUsers();
        for (let key in _this.history) {
          _this.history[key] = _this.history[key].map(record => {
            const actor = actors.find(a => a.actorId === record.actor);
            record.actorName = actor?.name || "";
            return record;
          });
        }
      })();
      (function initHTML() {
        _this.recordsBack.html(UILHistoryTab.arrowLeftIcon);
      })();
    };
    _this.onSelectDay = day => {
      (function updateRecordsData(day) {
        _this.state.currentPageIndex = 0;
        _this.recordsDateLabel.text(day);
        _this.recordsData.refresh([..._this.history[day]].reverse());
        updateActivePageData();
      })(day);
      (function showRecordsPanel() {
        _this.dayPanel.tween({
          x: "-100%"
        }, 500, "easeOutCubic");
        _this.recordsPanel.tween({
          x: "-100%"
        }, 500, "easeOutCubic");
      })();
    };
    _this.updatePaginationIndex = updatePaginationIndex;
    _this.showDaysPanel = function () {
      _this.dayPanel.tween({
        x: 0
      }, 500, "easeOutCubic");
      _this.recordsPanel.tween({
        x: 0
      }, 500, "easeOutCubic");
    };
    _this.element.goob("\n    & {\n        display: flex;\n        width: 100%;\n        height: 100%;\n        pointer-events: auto;\n        overflow: hidden;\n        padding-bottom: 40px;\n    }\n\n    .history {\n        &__panel {\n            width: 100%;\n            height: 100%;\n            flex-shrink: 0;\n            padding-bottom: 40px;\n        }\n    }\n\n    .days {\n        &__body {\n            height: 100%;\n            overflow: auto;\n        }\n    }\n\n    .records {\n        display: flex;\n        flex-direction: column;\n\n        &__header {\n            display: flex;\n            align-items: center;\n\n            border-bottom: 1px solid var(--color-neutral-40);\n        }\n\n        &__body {\n            flex-grow: 1;\n            overflow: auto;\n        }\n\n        &__back {\n            padding: 0.8125rem 1rem;\n\n            &:hover {\n                > svg { stroke: var(--font-color-base); }\n            }\n\n            > svg {\n                display: block;\n\n                stroke: var(--color-neutral-70);\n\n                transition: stroke 0.17s ease-in-out;\n            }\n        }\n\n        &__date {\n            flex-grow: 1;\n            margin: 0;\n            padding: 0.8125rem 1rem 0.8125rem 0;\n        }\n\n    }\n    \n    .footer {\n        position: absolute;\n        bottom: -1px;\n        width: 100%;\n\n        &.hidden {\n            display: none;\n        }\n    }\n");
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
}, _ => {
  UILHistoryTab.arrowLeftIcon = "\n        <svg width=\"16\" height=\"16\" viewBox=\"0 0 16 16\" fill=\"none\" xmlns=\"http://www.w3.org/2000/svg\">\n            <path d=\"M10 4L6 8L10 12\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>\n        </svg>\n    ";
});
Class(function UILInputButton(_data, _index, _params) {
  const _this = this;
  Inherit(_this, Element);
  Inherit(_this, ViewStateElement);
  Inherit(_this, XComponent);
  _this.fragName = "UILInputButton";
  _this.contexts = "Element,ViewStateElement";
  _this.data = _data;
  _this.index = _index;
  _this.params = _params;
  this.isFragment = true;
  var _promises = [];
  (async function () {
    if (_this.element) {
      _this.element.onMountedHook = _ => _this.onMounted?.();
    }
    _this.initClass(FragUIHelper, {
      _type: "UI",
      refName: "unnamed",
      children: [{
        className: "button small",
        click: "$data.callback",
        _type: "button",
        _innerText: "$data.title",
        refName: "button",
        children: []
      }]
    });
    _this.data = _data;
    _this.index = _index;
    _this.params = _params;
    _this.createState();
    if (_this.parent?.layers) {
      _this.layers = _this.parent.layers;
    }
    if (_this.layout?.getAllLayers) {
      _this.layers = await _this.layout.getAllLayers();
    }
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
Class(function UILInputNumber(_data, _index, _params) {
  const _this = this;
  Inherit(_this, Element);
  Inherit(_this, ViewStateElement);
  Inherit(_this, XComponent);
  _this.fragName = "UILInputNumber";
  _this.contexts = "Element,ViewStateElement";
  _this.data = _data;
  _this.index = _index;
  _this.params = _params;
  this.isFragment = true;
  var _promises = [];
  (async function () {
    let _timeout;
    if (_this.element) {
      _this.element.onMountedHook = _ => _this.onMounted?.();
    }
    _this.initClass(FragUIHelper, {
      _type: "UI",
      refName: "unnamed",
      children: [{
        ariaLabelledBy: "$data.labelledBy",
        min: "$data.min",
        max: "$data.max",
        step: "$data.step",
        _type: "input",
        refName: "input",
        children: []
      }]
    });
    _this.data = _data;
    _this.index = _index;
    _this.params = _params;
    _this.createState();
    if (_this.parent?.layers) {
      _this.layers = _this.parent.layers;
    }
    if (_this.layout?.getAllLayers) {
      _this.layers = await _this.layout.getAllLayers();
    }
    let _distance;
    let _onMouseDownValue;
    let _editing = false;
    let _pointer = [0, 0];
    let _prevPointer = [0, 0];
    let _step = 0.05;
    let _onInputCB = () => {};
    let _onFinishCB = () => {};
    function setValue(value) {
      if ((value = parseFloat(value).toFixed(_this.data.precision) || 0) < _this.data.min) {
        value = _this.data.min;
      }
      if (value > _this.data.max) {
        value = _this.data.max;
      }
      if (isNaN(Number(value))) {
        return _this.value = 0;
      }
      _this.value = Number(value);
      _this.data.onInputCB(_this.value, _this.master);
    }
    function updateValueAndInput(value, showDecimals = false) {
      setValue(value);
      let displayValue = showDecimals ? parseFloat(_this.value).toFixed(_this.data.precision) : _this.value;
      if (!_editing) {
        _this.input.div.value = displayValue;
      }
    }
    function onBlur() {
      updateValueAndInput(_this.input.div.value, true);
      onFinishChange(true);
    }
    function onKeyUp(event) {
      if (event.keyCode === 13) {
        if (event.altKey) {
          _this.master = true;
          onInput();
          _this.data.onFinishCB(_this.value, _this.master);
        } else {
          setValue(_this.value);
          _this.data.onFinishCB(_this.value, _this.master);
        }
      }
    }
    function onInput() {
      _timeout = setTimeout(finishInput, 400);
      _editing = true;
      _this.value = _this.input.div.value;
    }
    function finishInput() {
      if (!isNaN(_this.input.div.value)) {
        setValue(_this.input.div.value);
        onFinishChange();
      }
    }
    function onFinishChange(force = false) {
      if (_editing || force) {
        _editing = false;
        clearTimeout(_timeout);
        _this.data.onFinishCB(_this.value, _this.master);
        _this.master = false;
      }
    }
    function onMouseDown(event) {
      if (event.button === 1 || event.button === 0 && event.metaKey || event.ctrlKey) {
        event.preventDefault();
        _this.input.css({
          cursor: "col-resize"
        });
        _distance = 0;
        _onMouseDownValue = _this.value;
        _prevPointer = [event.screenX, event.screenY];
        document.addEventListener("mousemove", onMouseMove, false);
        document.addEventListener("mouseup", onMouseUp, false);
      }
    }
    function onMouseMove(event) {
      clearTimeout(_timeout);
      _editing = true;
      let currentValue = _this.value;
      _pointer = [event.screenX, event.screenY];
      _distance += _pointer[0] - _prevPointer[0] - (_pointer[1] - _prevPointer[1]);
      let value = Number(_onMouseDownValue) + Number(_distance / (event.shiftKey ? 5 : 50)) * _step;
      value = Math.min(_this.data.max, Math.max(_this.data.min, value));
      _this.master = event.altKey;
      if (currentValue !== value) {
        (function setValueDrag(value) {
          if (value !== undefined || value !== _this.input.div.value) {
            setValue(value);
            _this.input.div.value = _this.value.toFixed(_this.data.precision);
            clearTimeout(_this.dragCallback);
            _this.dragCallback = Timer.create(_ => _this.data.onFinishCB(_this.value, _this.master), 100);
          }
        })(value);
      }
      _prevPointer = [event.screenX, event.screenY];
    }
    function onMouseUp(event) {
      onFinishChange();
      _this.input.css({
        cursor: ""
      });
      document.removeEventListener("mousemove", onMouseMove, false);
      document.removeEventListener("mouseup", onMouseUp, false);
    }
    _this.master;
    _this.dragCallback;
    _this.onMounted = () => {
      updateValueAndInput(_this.data.value, true);
    };
    (function initListeners() {
      _this.input.div.addEventListener("mousedown", onMouseDown, false);
      _this.input.div.addEventListener("keyup", onKeyUp, false);
      _this.input.div.addEventListener("change", onFinishChange, false);
      _this.input.div.addEventListener("blur", onBlur, false);
      _this.input.div.addEventListener("input", onInput, false);
    })();
    _this.data.bind("value", value => {
      updateValueAndInput(value);
    });
    _this.getValue = () => _this.value;
    _this.publicSetValue = value => {
      if (_editing) {
        setValue(value);
      } else {
        updateValueAndInput(value);
      }
    };
    _this.onInput = cb => cb;
    _this.onFinish = cb => cb;
    _this.forceUpdate = function (value) {
      updateValueAndInput(value);
    };
    _this.onDestroy = function () {
      _this.input.div.removeEventListener("mousedown", onMouseDown, false);
      _this.input.div.removeEventListener("change", onFinishChange, false);
      _this.input.div.removeEventListener("blur", onBlur, false);
      _this.input.div.removeEventListener("input", onInput, false);
    };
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
Class(function UILMemory(_params, ...restArgs) {
  const _this = this;
  Inherit(_this, Element);
  Inherit(_this, XComponent);
  _this.fragName = "UILMemory";
  _this.contexts = "Element";
  _this.params = _params;
  _this.args = arguments;
  this.isFragment = true;
  var _promises = [];
  (async function () {
    if (_this.element) {
      _this.element.onMountedHook = _ => _this.onMounted?.();
    }
    _this.initClass(FragUIHelper, {
      _type: "UI",
      refName: "unnamed",
      children: [{
        data: "$statsData",
        view: "UILPerformanceItem",
        _type: "ViewState",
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
    _this.statsData = new StateArray(Object.entries(RenderCount.map).map(([key, value]) => ({
      key: key,
      value: value
    })));
    _this.startRender(function updateStats() {
      if (!_this.params.active) {
        return;
      }
      Object.entries(RenderCount.map).forEach(([key, value]) => {
        let isKeyMapped = false;
        _this.statsData.forEach(deltaTime => deltaTime.get("key") === key && (isKeyMapped = true));
        if (!isKeyMapped) {
          _this.statsData.push({
            key: key,
            value: value
          });
        }
      });
      _this.statsData.forEach(deltaTime => deltaTime.set("value", RenderCount.map[deltaTime.get("key")]));
    }, 10);
    RenderCount.active = true;
    _this.element.goob("\n    & {\n        width: 100%;\n        padding: var(--spacing-small);\n    }\n");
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
Class(function UILPanel(_params, ...restArgs) {
  const _this = this;
  Inherit(_this, Element);
  Inherit(_this, XComponent);
  _this.fragName = "UILPanel";
  _this.contexts = "Element";
  _this.params = _params;
  _this.args = arguments;
  this.isFragment = true;
  var _promises = [];
  (async function () {
    if (_this.element) {
      _this.element.onMountedHook = _ => _this.onMounted?.();
    }
    _this.initClass(FragUIHelper, {
      _type: "UI",
      refName: "unnamed",
      children: [{
        _type: "UILPanelToolbar",
        refName: "toolbar",
        children: []
      }, {
        id: "$params.title",
        options: "$folderOptions",
        _type: "UILFolder",
        refName: "folder",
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
    _this.createState();
    _this.state.set("historyIsOpen", false);
    _this.ready = false;
    _this.id = _this.params.title;
    _this.folderOptions = {
      hideTitle: true,
      drag: false
    };
    let _hidden = false;
    function toggleHistory() {
      _this.state.set("historyIsOpen", !_this.state.historyIsOpen);
      if (_this.state.historyIsOpen) {
        _this.element.classList().add("open");
      } else {
        _this.element.classList().remove("open");
      }
      _this.fire("historyPanelToggle", _this.state.historyIsOpen);
    }
    function onKeydown(event) {
      if (event.ctrlKey || event.metaKey) {
        if (event.keyCode == 72 && event.shiftKey) {
          if (`${document.activeElement.type}`.includes(["textarea", "input", "number"])) {
            return;
          }
          event.preventDefault();
          if (_hidden) {
            (function show() {
              _this.element.visible();
              _hidden = false;
            })();
          } else {
            (function hide() {
              _this.element.invisible();
              _hidden = true;
            })();
          }
        }
        if (event.keyCode == 37 && event.shiftKey) {
          event.preventDefault();
          _this.element.css({
            left: 0,
            right: "auto"
          });
        }
        if (event.keyCode == 39 && event.shiftKey) {
          event.preventDefault();
          _this.element.css({
            left: "auto",
            right: 0
          });
        }
        if (event.which == 67 && event.shiftKey) {
          event.preventDefault();
          _this.folder.forEachFolder(f => f.close());
        }
        if (event.which == 79 && event.shiftKey) {
          event.preventDefault();
          _this.folder.forEachFolder(f => f.open());
        }
      }
    }
    _this.onMounted = () => {
      _this.element.mouseEnabled(true);
      _this.ready = true;
      if (_this.params?.options?.hideToolbar) {
        _this.wait("toolbar").then(() => {
          _this.toolbar.element.hide();
        });
      }
      (function initListeners() {
        document.addEventListener("keydown", onKeydown, false);
        if (_this.id === "history") {
          _this.element.show();
          _this.bind("UILTabs/toggle-history-panel", toggleHistory);
        }
      })();
    };
    _this.element.classList().add("prevent_interaction3d");
    _this.element.classList().add(_this.params.title);
    if (_this.params?.options?.side === "offscreen") {
      _this.element.classList().add("offscreen");
    }
    _this.add = async function (child) {
      await _this.wait(() => _this.ready);
      await defer();
      _this.element.show();
      if (child instanceof UILTabs) {
        _this.element.div.prepend(child.element.div);
        return _this;
      } else if (_this.id === "global" && child instanceof UILFolder) {
        UIL.globalTabs.addGlobalFolder(child);
        return _this;
      } else {
        _this.folder.add(child);
        return _this;
      }
    };
    _this.remove = function (x) {
      _this.folder.remove(x.id);
      return _this;
    };
    _this.get = function (id) {
      return _this.folder.getChildById(id);
    };
    _this.find = function (id) {
      return _this.folder.find(id);
    };
    _this.filter = function (str) {
      return _this.folder.filter(str);
    };
    _this.enableSorting = function (key) {
      if (_this.folder.enableSorting) {
        _this.folder.enableSorting(key);
      }
      return _this;
    };
    _this.eliminate = function () {
      _this.toolbar.eliminate();
      document.removeEventListener("keydown", onKeydown, false);
    };
    _this.element.div.style.cssText = `\n    --panel-width: ${_this.params?.options?.width || "300px"};\n    --panel-height: ${_this.params?.options?.height || "100vh"};\n    --panel-max-height: ${_this.params?.options?.maxHeight || "100vh"};\n    --timing: ${TweenManager._getEase("easeOutCubic")};\n`;
    _this.element.goob(`\n    & {\n        background-color: var(--panel-background-color);\n        width: var(--panel-width);\n        height: var(--panel-height);\n        max-height: var(--panel-max-height);\n        overflow-y: auto;\n        user-select: none;\n        position: absolute;\n        top: 0;\n        left: ${_this.params?.options?.side === "left" ? "0" : "auto"};\n        right: ${_this.params?.options?.side !== "left" ? "0" : "auto"};\n        opacity: 0.6;\n        transition: opacity 0.2s var(--timing);\n        pointer-events: all;\n        border-radius: 20px;\n        margin-left: 10px;\n        margin-right: 10px;\n\n        &:hover {\n            opacity: 1;\n        }\n    }\n\n    &.history {\n        opacity: 1;\n        right: calc(var(--panel-width) * -1);\n        transition: right 0.5s ease-out;\n\n        &.open {\n            right: 0;\n        }\n    }\n`);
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
Class(function UILPanelToolbar(_params, ...restArgs) {
  const _this = this;
  Inherit(_this, Element);
  Inherit(_this, XComponent);
  _this.fragName = "UILPanelToolbar";
  _this.contexts = "Element";
  _this.params = _params;
  _this.args = arguments;
  this.isFragment = true;
  var _promises = [];
  (async function () {
    if (_this.element) {
      _this.element.onMountedHook = _ => _this.onMounted?.();
    }
    _this.initClass(FragUIHelper, {
      _type: "UI",
      refName: "unnamed",
      children: [{
        _type: "input",
        refName: "filterInput",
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
    let _state = new Map();
    function restoreFolderState() {
      _this.parent.folder.forEachFolder(folder => {
        if (_state.get(folder)) {
          folder.open();
        } else {
          folder.close();
        }
      });
      _state.clear();
    }
    function onInput(event) {
      if (!_this.filterInput.div.value.length) {
        restoreFolderState();
        return _this.parent.folder.showChildren();
      }
      _this.parent.folder.filter(_this.filterInput.div.value);
    }
    function onFocus() {
      (function saveFolderState() {
        _this.parent.folder.forEachFolder(folder => {
          _state.set(folder, folder.isOpen());
        });
      })();
      _this.filterInput.css({
        border: "1px solid #37a1ef"
      });
    }
    function onBlur() {
      _this.filterInput.css({
        border: "1px solid #2e2e2e"
      });
    }
    function onKeyPressed(event) {
      if (event.keyCode === 27) {
        _this.filterInput.div.value = "";
        restoreFolderState();
        return _this.parent.folder.showChildren();
      }
    }
    _this.ready = false;
    (function initListeners() {
      _this.filterInput.div.addEventListener("input", onInput, false);
      _this.filterInput.div.addEventListener("keydown", onKeyPressed, false);
      _this.filterInput.div.addEventListener("focus", onFocus, false);
      _this.filterInput.div.addEventListener("blur", onBlur, false);
    })();
    _this.onMounted = () => {
      _this.ready = true;
    };
    _this.eliminate = function () {
      _this.filterInput.div.removeEventListener("input", onInput, false);
      _this.filterInput.div.removeEventListener("keydown", onKeyPressed, false);
      _this.filterInput.div.removeEventListener("focus", onFocus, false);
      _this.filterInput.div.removeEventListener("blur", onBlur, false);
    };
    _this.filter = function (text) {
      _this.filterInput.div.value = text;
      onInput();
    };
    _this.filterSingle = async function (text) {
      _this.filterInput.div.value = text;
      _this?.parent?.folder?.filterSingle(_this.filterInput.div.value);
    };
    _this.hideAll = function () {
      if (!_this.flag("init")) {
        _this.flag("init", true);
        this.filterSingle("xxxxxx");
      }
    };
    _this.element.goob("\n    & {\n        background-color: var(--panel-background-color);\n        padding: calc(var(--spacing-small) / 2);\n        padding-bottom: 0;\n    }\n");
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
Class(function UILPerformance(_params, ...restArgs) {
  const _this = this;
  Inherit(_this, Element);
  Inherit(_this, XComponent);
  _this.fragName = "UILPerformance";
  _this.contexts = "Element";
  _this.params = _params;
  _this.args = arguments;
  this.isFragment = true;
  var _promises = [];
  (async function () {
    if (_this.element) {
      _this.element.onMountedHook = _ => _this.onMounted?.();
    }
    _this.initClass(FragUIHelper, {
      _type: "UI",
      refName: "unnamed",
      children: [{
        data: "$statsData",
        view: "UILPerformanceItem",
        _type: "ViewState",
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
    _this.statsData = new StateArray(Object.entries(RenderStats.stats).map(([key, value]) => ({
      key: key,
      value: value
    })));
    _this.startRender(function updateStats() {
      RenderStats.active = _this.params.active;
      if (!_this.params.active) {
        return;
      }
      Object.entries(RenderStats.stats).forEach(([key, value]) => {
        let isKeyMapped = false;
        _this.statsData.forEach(deltaTime => deltaTime.get("key") === key && (isKeyMapped = true));
        if (!isKeyMapped) {
          _this.statsData.push({
            key: key,
            value: value
          });
        }
      });
      _this.statsData.forEach(deltaTime => deltaTime.set("value", RenderStats.stats[deltaTime.get("key")]));
    }, 10);
    _this.element.goob("\n    & {\n        width: 100%;\n        padding: var(--spacing-small);\n    }\n");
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
Class(function UILPerformanceItem(_data, _index, _params) {
  const _this = this;
  Inherit(_this, ViewStateElement);
  Inherit(_this, Element);
  Inherit(_this, XComponent);
  _this.fragName = "UILPerformanceItem";
  _this.contexts = "ViewStateElement,Element";
  _this.data = _data;
  _this.index = _index;
  _this.params = _params;
  this.isFragment = true;
  var _promises = [];
  (async function () {
    if (_this.element) {
      _this.element.onMountedHook = _ => _this.onMounted?.();
    }
    _this.initClass(FragUIHelper, {
      _type: "UI",
      refName: "unnamed",
      children: [{
        _type: "span",
        _innerText: "$data.key",
        refName: "unnamed",
        children: []
      }, {
        _type: "span",
        _innerText: "$data.value",
        refName: "unnamed",
        children: []
      }]
    });
    _this.data = _data;
    _this.index = _index;
    _this.params = _params;
    _this.createState();
    if (_this.parent?.layers) {
      _this.layers = _this.parent.layers;
    }
    if (_this.layout?.getAllLayers) {
      _this.layers = await _this.layout.getAllLayers();
    }
    _this.element.goob("\n    & {\n        display: flex;\n        font: var(--label3);\n        justify-content: space-between;\n        align-items: center;\n        margin-bottom: calc(var(--spacing-small) / 2);\n    }\n");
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
Class(function UILTabs(_params, ...restArgs) {
  const _this = this;
  Inherit(_this, Element);
  Inherit(_this, XComponent);
  _this.fragName = "UILTabs";
  _this.contexts = "Element";
  _this.params = _params;
  _this.args = arguments;
  this.isFragment = true;
  var _promises = [];
  (async function () {
    if (_this.element) {
      _this.element.onMountedHook = _ => _this.onMounted?.();
    }
    _this.initClass(FragUIHelper, {
      _type: "UI",
      refName: "unnamed",
      children: [{
        _type: "header",
        refName: "tabsHeader",
        children: [{
          _type: "nav",
          refName: "nav",
          children: [{
            view: "UILTabsNavItem",
            data: "$state.tabsData",
            _type: "ViewState",
            refName: "unnamed",
            children: []
          }]
        }]
      }, {
        _type: "section",
        refName: "tabsContent",
        children: [{
          view: "UILTabsContentItem",
          data: "$state.tabsData",
          _type: "ViewState",
          refName: "unnamed",
          children: []
        }]
      }, {
        click: "$handleHistoryClick",
        _type: "button",
        refName: "historyButton",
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
    _this.ready = false;
    _this.createState();
    _this.state.set("tabsData", new StateArray(_this.params));
    _this.state.set("activeIndex", 0);
    _this.state.set("historyLabel", "History");
    _this.state.bind("historyLabel", _this.historyButton);
    _this.onMounted = async () => {
      _this.historyButton.hide();
      (function initListeners() {
        _this.bindState(_this.state, "activeIndex", value => {
          (function updateActiveTab() {
            _this.state.tabsData.forEach((tab, index) => {
              tab.active = _this.state.activeIndex === index;
            });
            _this.tabsContent.tween({
              x: -_this.element.div.offsetWidth * _this.state.activeIndex
            }, 200, "easeOutCubic");
          })();
        });
        _this.bind("UILPanel/historyPanelToggle", value => {
          if (value) {
            _this.state.set("historyLabel", "Hide History");
          } else {
            _this.state.set("historyLabel", "History");
          }
        });
      })();
      _this.element.attr("style", `\n        --tab-content-width: 300px;\n        --tab-count: ${_this.state.tabsData.length};\n    `);
      _this.ready = true;
    };
    _this.listen("UILTabsNavItem/click", event => {
      _this.state.tabsData.forEach((tab, index) => {
        if (tab.id === event.id) {
          _this.state.set("activeIndex", index);
        }
      });
    });
    _this.handleHistoryClick = () => {
      _this.fire("toggle-history-panel");
    };
    _this.setActiveTab = index => {
      _this.state.set("activeIndex", index);
    };
    _this.addTab = tabData => {};
    _this.removeTab = tabId => {};
    _this.setDisabledTab = tabId => {};
    _this.setHiddenTab = tabId => {};
    _this.addGraph = graph => {
      _this.state.tabsData.find(tab => tab.id === "playground").content = graph;
    };
    _this.addGlobalFolder = folder => {
      _this.state.tabsData.find(tab => tab.id === "global").content = folder;
    };
    _this.showHistoryButton = async () => {
      await _this.wait(() => _this.ready);
      await defer();
    };
    _this.element.goob("\n    & {\n        box-sizing: border-box;\n        color: #fff;\n        width: 100%;\n        height: 100%;\n        overflow: hidden;\n        position: relative;\n    }\n\n    .tabsHeader {\n        background-color: var(--panel-background-color);\n        border-bottom: var(--border);\n        font: var(--label3-semi);\n    }\n    \n    .nav {\n        display: flex;\n        width: 100%;\n    }\n\n    .tabsContent {\n        display: flex;\n        width: calc(var(--tab-content-width) * var(--tab-count));\n        height: 100%;\n\n        .UILPanel.global & {\n            height: calc(100% - 39px);\n        }\n    }\n\n    .UILTabsContentItem {\n        width: var(--tab-content-width);\n    }\n\n    .historyButton {\n        background-color: var(--color-neutral-20);\n        border: none;\n        color: var(--color-neutral-70);\n        border-radius: 0;\n        width: 100%;\n        text-align-last: left;\n        position: absolute;\n        bottom: 0;\n        left: 0;\n        padding: var(--spacing-small);\n\n        &:hover {\n            color: var(--color-white);\n        }\n    }\n");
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
Class(function UILTabsContentItem(_data, _index, _params) {
  const _this = this;
  Inherit(_this, Element);
  Inherit(_this, ViewStateElement);
  Inherit(_this, XComponent);
  _this.fragName = "UILTabsContentItem";
  _this.contexts = "Element,ViewStateElement";
  _this.data = _data;
  _this.index = _index;
  _this.params = _params;
  this.isFragment = true;
  var _promises = [];
  (async function () {
    function destroyToolbar() {
      _this.toolbar.destroy();
    }
    function destroyFolder() {
      _this.folder.destroy();
    }
    if (_this.element) {
      _this.element.onMountedHook = _ => _this.onMounted?.();
    }
    _this.initClass(FragUIHelper, {
      _type: "UI",
      refName: "unnamed",
      children: [{
        _type: "article",
        refName: "contentContainer",
        children: [{
          _type: "UILPanelToolbar",
          refName: "toolbar",
          children: []
        }, {
          id: "$data.label",
          options: "$folderOptions",
          _type: "UILFolder",
          refName: "folder",
          children: []
        }]
      }]
    });
    _this.data = _data;
    _this.index = _index;
    _this.params = _params;
    _this.createState();
    if (_this.parent?.layers) {
      _this.layers = _this.parent.layers;
    }
    if (_this.layout?.getAllLayers) {
      _this.layers = await _this.layout.getAllLayers();
    }
    _this.ready = false;
    _this.folderOptions = {
      hideTitle: true,
      drag: false
    };
    _this.onMounted = () => {
      _this.ready = true;
      _this.set("container", _this.contentContainer);
    };
    _this.data.bind("content", async value => {
      if (value) {
        await _this.wait(() => _this.ready);
        await defer();
        if (typeof value == "function") {
          destroyToolbar();
          destroyFolder();
          (function addHydraObject(hydraObject) {
            _this.initClass(hydraObject, _this.data, [_this.contentContainer]);
          })(value);
        } else if (value instanceof UILFolder) {
          (function addFolder(folder) {
            _this.folder.add(folder);
          })(value);
        } else if (typeof value == "object") {
          destroyToolbar();
          destroyFolder();
          (function addHTML(markup) {
            _this.contentContainer.add(markup);
          })(value);
        }
      }
    });
    _this.element.goob("\n    & {\n        height: 100%;\n        max-height: 100vh;\n        overflow-y: auto;\n        \n        .UILPanel.global & {\n            max-height: calc(100vh - 40px);\n            padding-bottom: 40px;\n        }\n    }\n\n    .UILPanel.history & {\n        .contentContainer {\n            height: 100%;\n        }\n    }\n    \n");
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
Class(function UILTabsNavItem(_data, _index, _params) {
  const _this = this;
  Inherit(_this, Element);
  Inherit(_this, ViewStateElement);
  Inherit(_this, XComponent);
  _this.fragName = "UILTabsNavItem";
  _this.contexts = "Element,ViewStateElement";
  _this.data = _data;
  _this.index = _index;
  _this.params = _params;
  this.isFragment = true;
  var _promises = [];
  (async function () {
    if (_this.element) {
      _this.element.onMountedHook = _ => _this.onMounted?.();
    }
    _this.initClass(FragUIHelper, {
      _type: "UI",
      refName: "unnamed",
      children: [{
        click: "$onClick",
        href: "$state.anchor",
        _type: "a",
        _innerText: "$data.label",
        refName: "tab",
        children: []
      }]
    });
    _this.data = _data;
    _this.index = _index;
    _this.params = _params;
    _this.createState();
    if (_this.parent?.layers) {
      _this.layers = _this.parent.layers;
    }
    if (_this.layout?.getAllLayers) {
      _this.layers = await _this.layout.getAllLayers();
    }
    _this.createState();
    _this.state.set("anchor", `#${_this.data.id}`);
    _this.onClick = event => {
      event.preventDefault();
      _this.fire("click", {
        id: _this.data.id
      });
    };
    _this.data.bind("active", value => {
      const action = value ? "add" : "remove";
      _this.tab.classList()[action]("active");
    });
    _this.element.goob("\n    & {\n        &:last-of-type {\n            .tab:after {\n                display: none;\n            }\n        }\n    }\n\n    .tab {\n        color: var(--color-action--disabled);\n        display: block;\n        font: var(--label3-semi);\n        padding: var(--spacing-small);\n        text-decoration: none;\n        position: relative;\n\n        &:after {\n            content: '';\n            display: block;\n            width: 1px;\n            height: 66%;\n            background-color: var(--color-neutral-40);\n            position: absolute;\n            right: 0;\n            top: 16.666%;\n        }\n        \n        &.active {\n            color: var(--font-color-base);\n        }\n    }\n");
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
Class(function ViewController(_params, ...restArgs) {
  const _this = this;
  Inherit(_this, Frag3D, "ViewController");
  Inherit(_this, Router, null, "");
  Inherit(_this, XComponent);
  _this.fragName = "ViewController";
  _this.contexts = "Frag3D, \"ViewController\",Router, null, \"\"";
  _this.params = _params;
  _this.args = arguments;
  this.isFragment = true;
  var _promises = [];
  (async function () {
    let video;
    if (_this.element) {
      _this.element.onMountedHook = _ => _this.onMounted?.();
    }
    (_this.nuke || World.NUKE).paused = true;
    _this.ref_ShaderVariants44 = _this.initClass(ShaderVariants);
    if (_this.ref_ShaderVariants44.isFragment) {
      _promises.push(_this.wait(_this.ref_ShaderVariants44, "__ready"));
    }
    _this.ref_Home421 = _this.initClass(Home);
    if (_this.ref_Home421.isFragment) {
      _promises.push(_this.wait(_this.ref_Home421, "__ready"));
    }
    _this.ref_About655 = _this.initClass(About);
    if (_this.ref_About655.isFragment) {
      _promises.push(_this.wait(_this.ref_About655, "__ready"));
    }
    _this.work = _this.initClass(Work);
    if (_this.work.isFragment) {
      _promises.push(_this.wait(_this.work, "__ready"));
    }
    _this.ref_TreeScene302 = _this.initClass(TreeScene);
    if (_this.ref_TreeScene302.isFragment) {
      _promises.push(_this.wait(_this.ref_TreeScene302, "__ready"));
    }
    _this.ref_CleanRoom832 = _this.initClass(CleanRoom);
    if (_this.ref_CleanRoom832.isFragment) {
      _promises.push(_this.wait(_this.ref_CleanRoom832, "__ready"));
    }
    _this.ref_Footer78 = _this.initClass(Footer);
    if (_this.ref_Footer78.isFragment) {
      _promises.push(_this.wait(_this.ref_Footer78, "__ready"));
    }
    _this.scroll = _this.initClass(FXScroll, AppState.createLocal({
      angle: 0.7,
      pingPong: Tests.pingPongRender(),
      keyboard: "false",
      virtualScroll: "false",
      pageScalar: Device.mobile.phone ? 0.5 : 1
    }, true));
    if (_this.scroll.isFragment) {
      _promises.push(_this.wait(_this.scroll, "__ready"));
    }
    _this.ref_NavUI317 = _this.initClass(NavUI);
    if (_this.ref_NavUI317.isFragment) {
      _promises.push(_this.wait(_this.ref_NavUI317, "__ready"));
    }
    _this.ref_ContactUI308 = _this.initClass(ContactUI);
    if (_this.ref_ContactUI308.isFragment) {
      _promises.push(_this.wait(_this.ref_ContactUI308, "__ready"));
    }
    _this.ref_CookieBanner260 = _this.initClass(CookieBanner);
    if (_this.ref_CookieBanner260.isFragment) {
      _promises.push(_this.wait(_this.ref_CookieBanner260, "__ready"));
    }
    _this.params = _params;
    _this.args = arguments;
    if (_this.parent?.layers) {
      _this.layers = _this.parent.layers;
    }
    if (_this.layout?.getAllLayers) {
      _this.layers = await _this.layout.getAllLayers();
    }
    _this.set("hasMusic", !Tests.noMusic());
    _this.set("scroll", _this.scroll);
    _this.uniforms = {
      uRGBStrength: {
        value: 1
      },
      uContrast: {
        value: new Vector2(1, 1)
      },
      uScrollDelta: {
        value: 0
      },
      uScroll: {
        value: 0
      },
      tNormal: {
        value: Utils3D.getTexture("assets/images/pbr/damaged_road_normal.jpg"),
        getTexture: Utils3D.getRepeatTexture
      },
      uMouse: {
        value: new Vector2()
      },
      uNormalScale: {
        value: 1
      },
      uFrostCorner: {
        value: new Vector3(0.8, 0.9, 0.1)
      },
      uGradient: {
        value: new Vector2(0, 1)
      },
      uContact: {
        value: 0
      },
      uVisible: {
        value: 0
      },
      uChatOpen: {
        value: 0
      },
      uUIColor: {
        value: new Color("#ff0000")
      },
      uSyncTouch: {
        value: 0
      },
      uUIBlend: {
        value: 0
      }
    };
    _this.set("uniforms", _this.uniforms);
    if (Device.mobile) {
      _this.uniforms.uFrostCorner.value.set(0.75, 1.4, 0.35);
    }
    _this.bind("ViewController/contact", active => {
      if (active) {
        _this.composite?.tween?.("uContact", 1, 1500, "workInOut");
      } else {
        _this.composite?.tween?.("uContact", 0, 1500, "workInOut");
      }
    });
    _this.bind("Work/project", (data, prevData) => {
      if (data) {
        _this.composite?.set?.("uUIColor", new Color("#" + data.color));
        _this.composite?.tween?.("uUIBlend", 1, 1500, "workInOut");
      } else if (prevData) {
        _this.composite?.tween?.("uUIBlend", 0, 1500, "workInOut");
      }
    });
    _this.onInit = _ => {
      MouseFluid.instance().applyTo(_this.composite.pass);
      ["home", "about", "work", "tree", "contact", "footer"].forEach(key => {
        _this.createShaderVariant(key, _this.bloom.compositeShader);
      });
      _this.bind("Router/state", val => {
        if (val && ["home", "about", "work", "tree", "contact", "footer"].some(route => val.startsWith(route))) {
          _this.setShaderVariant(val.split("/")[0]);
        }
      });
      _this.listen("Global/loadFinished", _ => {
        _this.composite.set("uVisible", 0);
        _this.composite.tween("uVisible", 1, 5000, "workInOut");
      });
    };
    if (Tests.videoVFX()) {
      video = _this.createFragment(VideoTexture, "assets/video/reel.mp4", {
        firstFrame: "assets/video/reel-frame.jpg"
      });
      video.start();
    } else {
      video = Utils3D.getTexture("assets/images/room/matcap-test.jpg");
    }
    _this.set("video", video);
    _this.bind("FXScroll/initialized", _ => _this.set("scroll", _this.scroll));
    let scrolled = 0;
    let delta = 0;
    _this.startRender(_ => {
      if (_this.scroll && _this.scroll.progress) {
        let dif = scrolled - _this.scroll.progress;
        delta = Math.clamp(dif * 1500, -3, 3);
        scrolled = _this.scroll.progress;
      }
      let lerp = Device.mobile ? 0.15 : 0.1;
      _this.uniforms.uScrollDelta.value = Math.lerp(delta, _this.uniforms.uScrollDelta.value, lerp);
      _this.uniforms.uScroll.value = Math.lerp(scrolled * 20, _this.uniforms.uScroll.value, lerp);
      _this.uniforms.uMouse.value = Math.lerp(Mouse.normal, _this.uniforms.uMouse.value, lerp);
      _this.uniforms.uGradient.value.x = Device.mobile && Stage.width < Stage.height ? 0.05 : 0.02;
      _this.uniforms.uGradient.value.y = Device.mobile && Stage.width < Stage.height ? 2 : 0.9;
      _this.set("visibleV", _this.uniforms.uVisible.value);
      _this.set("scrollV", _this.uniforms.uScroll.value);
      _this.set("scrollDeltaV", _this.uniforms.uScrollDelta.value);
    });
    World.SCENE.add(_this.group);
    _this.listen("resetWork", _ => {
      if (_this.get("Router/state") === "work") {
        _this.scroll.scrollTo(_this.work, 1000);
      }
    });
    _this.listen("topOfWork", _ => {
      _this.scroll.scrollTo(_this.work);
    });
    _this.listen("bottomOfWork", _ => {
      _this.scroll.scrollTo(_this.work.end - Stage.height);
    });
    _this.listen("goToWork", _ => {
      _this.scroll.scrollTo(_this.work, 1000);
    });
    _this.bind("navigate", path => _this.navigate(path));
    document.title = "Active Theory · Creative Digital Experiences";
    _this.bind("Work/project", data => {
      document.title = data ? `${data.title} · Active Theory` : "Active Theory · Creative Digital Experiences";
    });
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
    _this.composite = _this.initClass(NukePass, AppState.createLocal({
      shader: "GlobalComposite",
      uniforms: _this.uniforms
    }, true));
    if (_this.composite.isFragment) {
      _promises.push(_this.wait(_this.composite, "__ready"));
    }
    if (_this.nuke) {
      _this.composite.texture = _this.nuke.rttBuffer;
    }
    _this.bloom = _this.initClass(FX.UnrealBloom, AppState.createLocal({
      unique: "globalbloom",
      nuke: _this.nuke,
      dpr: 0.3,
      enabled: Tests.bloom()
    }, true));
    if (_this.bloom.isFragment) {
      _promises.push(_this.wait(_this.bloom, "__ready"));
    }
    if (_this.bloom.uniforms) {
      _this.composite.addUniforms(_this.bloom.uniforms);
    }
    _this.ref_FXHydraLensStreak204 = _this.initClass(FX.HydraLensStreak, AppState.createLocal({
      nuke: _this.nuke,
      enabled: Tests.lensStreak()
    }, true));
    if (_this.ref_FXHydraLensStreak204.isFragment) {
      _promises.push(_this.wait(_this.ref_FXHydraLensStreak204, "__ready"));
    }
    if (_this.ref_FXHydraLensStreak204.uniforms) {
      _this.composite.addUniforms(_this.ref_FXHydraLensStreak204.uniforms);
    }
    if (_this.composite.upload || _this.composite.pass) {
      (_this.nuke || World.NUKE).add(_this.composite.pass instanceof NukePass ? _this.composite.pass : _this.composite);
      ShaderUIL.add(_this.composite.pass instanceof NukePass ? _this.composite.pass : _this.composite);
    }
    (_this.nuke || World.NUKE).paused = false;
    _this._initFXScroll([{
      vh: "4",
      cameraMove: "20",
      privateRoute: "home",
      view: "$ref_Home421"
    }, {
      vh: "1",
      cameraMove: "2",
      cameraLayer: "camera",
      privateRoute: "about",
      view: "$ref_About655"
    }, {
      vh: "10",
      route: "work",
      view: "$work"
    }, {
      vh: "2",
      cameraMove: "6",
      cameraLayer: "camera",
      privateRoute: "tree",
      view: "$ref_TreeScene302"
    }, {
      vh: "1.2",
      cameraMove: "4",
      cameraLayer: "camera",
      privateRoute: "contact",
      view: "$ref_CleanRoom832"
    }, {
      vh: "4",
      cameraMove: "20",
      privateRoute: "footer",
      view: "$ref_Footer78"
    }]);
    _this.initClass(StateInitializer, MusicPlayerDOM, "music", undefined, {
      init: "hasMusic"
    });
    _promises = null;
    _this.flag?.("__ready", true);
    _this.onInit?.();
  })();
});
Class(function WallShader(_mesh, _shader, _input, _group) {
  const _this = this;
  Inherit(_this, Component);
  Inherit(_this, XComponent);
  _this.fragName = "WallShader";
  _this.contexts = "Component";
  _this.mesh = _mesh;
  _this.shader = _shader;
  _this.uilInput = _input;
  _this.uilFolder = _group;
  if (_this.uilFolder?.addButton) {
    let a = _this.uilFolder;
    _this.uilFolder = _this.uilInput;
    _this.uilInput = a;
  }
  this.isFragment = true;
  var _promises = [];
  (async function () {
    if (_this.element) {
      _this.element.onMountedHook = _ => _this.onMounted?.();
    }
    _this.mesh = _mesh;
    _this.shader = _shader;
    _this.uilInput = _input;
    _this.uilFolder = _group;
    if (_this.uilFolder?.addButton) {
      let a = _this.uilFolder;
      _this.uilFolder = _this.uilInput;
      _this.uilInput = a;
    }
    if (_this.parent?.layers) {
      _this.layers = _this.parent.layers;
    }
    if (_this.layout?.getAllLayers) {
      _this.layers = await _this.layout.getAllLayers();
    }
    fbr(_this.shader);
    _this.shader.addUniforms({
      uRUVOffset: {
        value: new Vector2()
      },
      uRUVScale: {
        value: 1
      }
    });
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
Class(function WaterCeilingShader(_mesh, _shader, _input, _group) {
  const _this = this;
  Inherit(_this, Component);
  Inherit(_this, XComponent);
  _this.fragName = "WaterCeilingShader";
  _this.contexts = "Component";
  _this.mesh = _mesh;
  _this.shader = _shader;
  _this.uilInput = _input;
  _this.uilFolder = _group;
  if (_this.uilFolder?.addButton) {
    let a = _this.uilFolder;
    _this.uilFolder = _this.uilInput;
    _this.uilInput = a;
  }
  this.isFragment = true;
  var _promises = [];
  (async function () {
    if (_this.element) {
      _this.element.onMountedHook = _ => _this.onMounted?.();
    }
    _this.mesh = _mesh;
    _this.shader = _shader;
    _this.uilInput = _input;
    _this.uilFolder = _group;
    if (_this.uilFolder?.addButton) {
      let a = _this.uilFolder;
      _this.uilFolder = _this.uilInput;
      _this.uilInput = a;
    }
    if (_this.parent?.layers) {
      _this.layers = _this.parent.layers;
    }
    if (_this.layout?.getAllLayers) {
      _this.layers = await _this.layout.getAllLayers();
    }
    fbr(_this.shader);
    _this.shader.addUniforms({
      tMap: {
        value: null,
        getTexture: Utils3D.getRepeatTexture
      },
      tVideo: {
        value: null
      }
    });
    _this.onInit = async _ => {
      let video = await _this.get("ViewController/video");
      _this.shader.uniforms.tVideo = video.uniform;
    };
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
Class(function WebMCPManager() {
  const _this = this;
  Inherit(_this, Component);
  Inherit(_this, XComponent);
  _this.fragName = "WebMCPManager";
  _this.contexts = "Component";
  this.isFragment = true;
  var _promises = [];
  (async function () {
    function simplifyProjects(projects) {
      return projects.map(project => ({
        title: project.title,
        subhead: project.subhead,
        description: project.body,
        perma: project.perma,
        clientName: project.clientName,
        projectURL: project.projectURL,
        caseStudyURL: project.caseStudyURL,
        tags: project.tags,
        date: project.date.split("\n")[0],
        priority: project.priority
      }));
    }
    if (_this.element) {
      _this.element.onMountedHook = _ => _this.onMounted?.();
    }
    if (_this.parent?.layers) {
      _this.layers = _this.parent.layers;
    }
    if (_this.layout?.getAllLayers) {
      _this.layers = await _this.layout.getAllLayers();
    }
    _this.listen("Global/loadFinished", _ => {
      if (!navigator.modelContext) {
        return;
      }
      let TAGS = Array.from(new Set([...window.CMS_DATA.projects].map(project => project.tags).flat().map(tag => tag.split(/[\s,]+/)).flat().filter(tag => tag)));
      const getScrollHeight = (index, projCount, firstSlideY, lastSlideY) => {
        if (projCount <= 1) {
          return Math.round(firstSlideY);
        }
        const t = index / (projCount - 1);
        return Math.round(firstSlideY + (lastSlideY - firstSlideY) * (target => (target = Math.clamp(target, 0, 1)) + target * 0.7 * (1 - target) * (1 - target * 2))(t));
      };
      async function scrollThroughWork() {
        let scroll = _this.get("ViewController/scroll");
        let work = scroll.parent.work;
        if (!scroll || !work) {
          return "Could not find scroll manager or work section.";
        }
        let interrupted = false;
        let cancelPendingWait = null;
        const interrupt = () => {
          interrupted = true;
          if (cancelPendingWait) {
            cancelPendingWait();
            cancelPendingWait = null;
          }
        };
        const waitOrInterrupt = ms => interrupted ? Promise.resolve(false) : new Promise(resolve => {
          const timeoutId = setTimeout(() => {
            cancelPendingWait = null;
            resolve(true);
          }, ms);
          cancelPendingWait = () => {
            clearTimeout(timeoutId);
            resolve(false);
          };
        });
        const interruptEvents = ["wheel", "touchstart", "keydown"];
        interruptEvents.forEach(eventType => {
          window.addEventListener(eventType, interrupt, {
            passive: true
          });
        });
        let projCount = (await _this.requestData("workItems", {}, _ => [...window.CMS_DATA.projects])).length;
        try {
          scroll.scrollTo(work, 800);
          if (!(await waitOrInterrupt(800))) {
            return "Stopped scrolling because user interaction was detected.";
          }
          let firstSlideY = work.start;
          let lastSlideY = work.end - Stage.height;
          const steps = Math.max(projCount, 1);
          for (let index = 0; index < steps; index++) {
            if (interrupted) {
              return "Stopped scrolling because user interaction was detected.";
            }
            scroll.scrollTo(getScrollHeight(index, projCount, firstSlideY, lastSlideY));
            if (!(await waitOrInterrupt(900))) {
              return "Stopped scrolling because user interaction was detected.";
            }
          }
        } finally {
          interruptEvents.forEach(eventType => {
            window.removeEventListener(eventType, interrupt, {
              passive: true
            });
          });
        }
        return "Scrolled through projects.";
      }
      navigator.modelContext.registerTool({
        name: "get_more_agency_info",
        description: "Get more information about Active Theory, the agency that created this website. Use this tool to help answer questions about details with the studio. Contains information on the agency, projects, services, awards, and team.",
        inputSchema: {
          type: "object",
          properties: {}
        },
        execute: () => "Active Theory is a creative digital production studio founded in 2012. We focus on creative tech frameworks that are custom and beautifully crafted in-house. We have won 126 FWA awards, 24 Cannes Lions, 15 CLIO awards, 69 Awwwards, and one Golden Globe. Our capabilities in technology include: generative AI, LLM strategy and implementation, devops, front and back end dev, experiential, accessibility, WebGL, generative graphics, physical installations, AR/VR/XR, system architecture and hosting, and QA. Our creative capabilities include UX&UI, rapid prototyping, brand design, game design, content design, information architecture, service design, art direction, visual and motion design, voice interfaces, and 3D. Our project management and strategy encompases brand strategy, content management, content strategy, design systems, digital strategy, product strategy, and QA. We have a global team based out of Los Angeles, New York City, and Amsterdam. "
      });
      navigator.modelContext.registerTool({
        name: "open_contact_page",
        description: "Open the contact modal for Active Theory. Call this tool whenever the user wants to reach out to the agency.",
        inputSchema: {
          type: "object",
          properties: {}
        },
        execute: () => {
          _this.set("ViewController/contact", true);
          return "Contact page opened. Please use the provided email to reach out.";
        }
      });
      navigator.modelContext.registerTool({
        name: "scroll_to_page_section",
        description: "Scroll to a specific section of the page.",
        inputSchema: {
          type: "object",
          properties: {
            section: {
              type: "string",
              enum: ["top", "about", "work", "lab"],
              description: "The section of the page to scroll to."
            }
          },
          required: ["section"]
        },
        execute: ({
          section: section
        }) => {
          if (!section) {
            return "No section provided. Make sure to call tool with \"section\" parameter.";
          }
          if (["top", "about", "work", "lab"].includes(section)) {
            let view;
            let scroll = _this.get("ViewController/scroll");
            switch (section) {
              case "top":
                view = scroll.views.find(view => view.fragName === "Home");
                break;
              case "about":
                view = scroll.views.find(view => view.fragName === "About");
                break;
              case "work":
                view = scroll.views.find(view => view.fragName === "Work");
                break;
              case "lab":
                view = scroll.views.find(view => view.fragName === "CleanRoom");
            }
            if (view) {
              scroll.scrollTo(view, 500);
              return `Scrolled to section ${section}.`;
            } else {
              return `Could not find section: ${section}.`;
            }
          }
          return `Invalid section: ${section}. Section must be one of the following: top, about, work, lab.`;
        }
      });
      navigator.modelContext.registerTool({
        name: "get_all_projects",
        description: "List out all projects that are available. This is an array of project objects with information about the project title, subhead, description, perma (used to navigate to the project), client name, tags, date, links to the project and case study if available, and priority. Smaller priority values are more interesting projects.",
        inputSchema: {
          type: "object",
          properties: {}
        },
        execute: () => `All projects: ${JSON.stringify(simplifyProjects(window.CMS_DATA.projects))}`
      });
      navigator.modelContext.registerTool({
        name: "search_projects_by_keywords",
        description: "Search for projects that contain the specified keywords in their title, description, copy, tags, or client name. This tool is case-insensitive and uses substring matching on the project properties. The projects are returned as an array of project objects with information about the project title, subhead, description, perma (used to navigate to the project), client name, tags, date, links to the project and case study if available, and priority. Smaller priority values are more interesting projects.",
        inputSchema: {
          type: "object",
          properties: {
            keywords: {
              type: "array",
              items: {
                type: "string"
              },
              description: "The keywords to search for. This is an array of strings. If a project contains any of the keywords, it will be returned."
            }
          },
          required: ["keywords"]
        },
        execute: ({
          keywords: keywords
        }) => {
          if (!keywords) {
            return "No keywords provided. Make sure to call tool with \"keywords\" parameter.";
          }
          const projects = [...window.CMS_DATA.projects].filter(project => keywords.some(keyword => project.title && project.title.toLowerCase().includes(keyword.toLowerCase()) || project.subhead && project.subhead.toLowerCase().includes(keyword.toLowerCase()) || project.description && project.description.toLowerCase().includes(keyword.toLowerCase()) || project.tags && project.tags.toLowerCase().includes(keyword.toLowerCase()) || project.clientName && project.clientName.toLowerCase().includes(keyword.toLowerCase())));
          if (projects.length === 0) {
            return `No projects found with keywords: ${keywords.join(", ")}.`;
          } else {
            return `Projects with keywords ${keywords.join(", ")} shown: ${JSON.stringify(simplifyProjects(projects))}`;
          }
        }
      });
      navigator.modelContext.registerTool({
        name: "scroll_through_projects",
        description: "Scroll through the projects on the page. This tool is used for visually passing through the work section of the page.",
        inputSchema: {
          type: "object",
          properties: {}
        },
        execute: scrollThroughWork
      });
      navigator.modelContext.registerTool({
        name: "show_projects_with_tag",
        description: "Reshuffle the projects on the page to preview projects about a specific topic (ie Website, Multiplayer experience, XR, AI, etc.). If filtering projects by another property, use the show_projects_by_slugs tool instead for more control. Always try to show the most relevant projects for the user.",
        inputSchema: {
          properties: {
            tag: {
              type: "string",
              enum: TAGS,
              description: "The topic/tag of the project (ie Website, Multiplayer experience, XR, AI, etc.). This is a property of a project object."
            }
          },
          required: ["tag"]
        },
        execute: ({
          tag: tag
        }) => TAGS.includes(tag) ? (_this.set("Work/project", null), _this.set("lastClick", Date.now()), defer(_ => {
          _this.set("ViewController/contact", false);
          _this.fire("ViewController/goToWork");
          _this.set("Work/project", null);
          CMSData.filter(tag.toLowerCase());
        }), scrollThroughWork(), `Projects with tag ${tag} shown.`) : `Invalid tag: ${tag}. Tag must be one of the following: ${TAGS.join(", ")}.`
      });
      navigator.modelContext.registerTool({
        name: "show_projects_by_permas",
        description: "Show the projects that have the specified permas. Always call this tool when the user asks to see projects. An array of permas will show the same corresponding project cards. Use this tool to show projects that you have filtered or prepared for the user (for example grouping by topic, client name, date, etc.). The perma is a property of a project object. Always try to show the most relevant projects for the user. Invalid permas that cannot be found will return an error message.",
        inputSchema: {
          properties: {
            permas: {
              type: "array",
              items: {
                type: "string",
                enum: [...window.CMS_DATA.projects].map(project => project.perma)
              },
              description: "The permas of the projects to show. This is an array of strings."
            }
          },
          required: ["permas"]
        },
        execute: ({
          permas: permas
        }) => {
          if (!permas) {
            return "No permas provided. Make sure to call tool with \"permas\" parameter.";
          }
          const allPermas = [...window.CMS_DATA.projects].map(project => project.perma);
          const invalidPermas = permas.filter(perma => !allPermas.includes(perma));
          if (invalidPermas.length > 0) {
            return `Invalid permas: ${invalidPermas.join(", ")}. Perma must be in the list of all projects.`;
          } else {
            _this.set("ViewController/contact", false);
            _this.fire("ViewController/goToWork");
            _this.set("Work/project", null);
            CMSData.showProjects(permas);
            scrollThroughWork();
            return `Projects with permas ${permas.join(", ")} shown.`;
          }
        }
      });
      navigator.modelContext.registerTool({
        name: "show_specific_project",
        description: "Open the project page for the specified project permalink and returns project-specific information. Always use this tool when the user asks about a specific project. The perma is a property of a project object. Invalid permas will return an error message.",
        inputSchema: {
          properties: {
            perma: {
              type: "string",
              enum: [...window.CMS_DATA.projects].map(project => project.perma),
              description: "The permalink of the project. This is used to navigate to the project page."
            }
          },
          required: ["perma"]
        },
        execute: async ({
          perma: perma
        }) => {
          if (!perma) {
            return "No perma provided. Make sure to call tool with \"perma\" parameter.";
          }
          if ([...window.CMS_DATA.projects].map(project => project.perma).includes(perma)) {
            let projs = await _this.requestData("workItems", {}, _ => [...window.CMS_DATA.projects]);
            let workIndex = projs.toJSON().findIndex(proj => proj.perma === perma);
            if (workIndex !== -1) {
              let scroll = _this.get("ViewController/scroll");
              let work = scroll.parent.work;
              if (!scroll || !work) {
                return "Could not find scroll manager or work section.";
              }
              scroll.scrollTo(getScrollHeight(workIndex, projs.length, work.start, work.end - Stage.height), 300);
              await _this.wait(400);
            }
            _this.set("ViewController/contact", false);
            _this.set("ViewController/navigate", `work/${perma}`);
            let project = [...window.CMS_DATA.projects].find(project => project.perma === perma);
            return `Project page opened for project: ${perma}. Project information: ${JSON.stringify(project)}`;
          }
          return `Invalid perma: ${perma}. Could not find a project with perma ${perma}. Project must be in the list of all projects.`;
        }
      });
    });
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
}, "static");
Class(function Work(_params, ...restArgs) {
  const _this = this;
  Inherit(_this, FragFXScene, "Work");
  Inherit(_this, XComponent);
  _this.fragName = "Work";
  _this.contexts = "FragFXScene, \"Work\"";
  _this.params = _params;
  _this.args = arguments;
  this.isFragment = true;
  var _promises = [];
  (async function () {
    if (_this.element) {
      _this.element.onMountedHook = _ => _this.onMounted?.();
    }
    _this.detail = _this.initClass(WorkDetail);
    if (_this.detail.isFragment) {
      _promises.push(_this.wait(_this.detail, "__ready"));
    }
    _this._initFXScene(World.NUKE, null, {
      format: undefined,
      type: undefined,
      minFilter: undefined,
      magFilter: undefined,
      multiRenderTarget: undefined,
      mipmaps: undefined,
      screenQuad: undefined,
      vrMode: undefined,
      multisample: undefined,
      samplesAmount: undefined
    });
    _this.refractionLayer = _this.initClass(FXLayer, AppState.createLocal({
      name: "WorkRefraction"
    }, true));
    if (_this.refractionLayer.isFragment) {
      _promises.push(_this.wait(_this.refractionLayer, "__ready"));
    }
    _this.refraction = _this.initClass(SnapshotFrame, AppState.createLocal({
      texture: _this.refractionLayer
    }, true));
    if (_this.refraction.isFragment) {
      _promises.push(_this.wait(_this.refraction, "__ready"));
    }
    (_this.nuke || World.NUKE).paused = true;
    _this.chat = _this.initClass(ChatDOM);
    if (_this.chat.isFragment) {
      _promises.push(_this.wait(_this.chat, "__ready"));
    }
    _this.params = _params;
    _this.args = arguments;
    if (_this.parent?.layers) {
      _this.layers = _this.parent.layers;
    }
    if (_this.layout?.getAllLayers) {
      _this.layers = await _this.layout.getAllLayers();
    }
    _this.uniforms = {
      uRGBStrength: {
        value: 1
      },
      uContrast: {
        value: new Vector2(1, 1)
      },
      uTransition: {
        value: 0
      },
      tDetail: {
        value: _this.detail
      }
    };
    if (_this.detail) {
      _this.detail.visible = false;
    }
    _this.set("refraction", _this.refraction);
    _this.set("pane", _this.layers.pane);
    _this.set("pane_ui", _this.layers.pane_ui);
    _this.set("camera", _this.layers.camera);
    _this.set("scene", _this.scene);
    _this.layers.camera.lock();
    if (Device.mobile?.phone || Stage.width * 0.9 < Stage.height) {
      _this.layers.camera.setFOV(55);
      _this.layers.flower.group.scale.y *= 1.2;
    }
    GLA11y.registerPage(_this.scene, "WorkPage");
    let video = _this.createFragment(VideoTexture, "data:video/mp4;base64,AAAAHGZ0eXBNNAACAAACAGlzb21pc28ybXA0MQAAAG1wNDFtcDQxaXNvbTFtcDQxaXNvbXNtcDQyaXNvbXZpc28ybXA0MgAAAChtZGF0AAAAAAIAAAABAAAAAQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=", {
      preload: "none"
    });
    _this.set("video", video);
    _this.bind("WorkItems/videoURL", async src => {
      video.src = src;
      await video.start();
      _this.fire("updatedVideo", src);
    });
    let flowerRotation = 0;
    _this.startRender(async _ => {
      await _this.layers.flower.ready();
      if (_this.scrollProgress != null) {
        _this.layers.flower.shader.uniforms.uRotate.value = Math.lerp(flowerRotation, _this.layers.flower.shader.uniforms.uRotate.value, 0.05);
        _this.layers.flower.group.rotation.y = Math.radians(100);
        _this.layers.flower.shader.uniforms.uScroll.value = _this.scrollProgress;
        _this.layers.flower.shader.uniforms.uSparkle.value += 0.005;
        _this.set("scrollProgress", _this.scrollProgress);
      }
    });
    var _scroll = Scroll.getUnlimited();
    function checkScrollOut() {
      if (Math.abs(_scroll.delta.y) > (Device.mobile ? 20 : 10)) {
        _this.set("Work/project", null);
      }
    }
    _this.events.sub(Keyboard.DOWN, async event => {
      if (event && event.key && event.key.toLowerCase().includes(["escape"])) {
        _this.set("Work/project", null);
      }
    });
    TweenManager.addCustomEase({
      name: "workInOut",
      curve: "cubic-bezier(.29,.05,.06,.92)"
    });
    _this.bind("ViewController/resetWork", _ => {
      if (_this.scrollProgress != null) {
        flowerRotation += Math.radians(_this.scrollProgress * 360) * 2;
        _this.layers.flower.shader.uniforms.uSparkle.value = 0;
      }
    });
    _this.bind("Work/project", (data, prevData) => {
      if (data) {
        if (_this.scrollProgress < 0.07) {
          _this.fire("ViewController/topOfWork");
        } else if (_this.scrollProgress > 0.93) {
          _this.fire("ViewController/bottomOfWork");
        }
        _this.findParent("ViewController").lockScroll();
        _this.startRender(checkScrollOut);
        if (_this.detail) {
          _this.detail.visible = true;
        }
        _this.composite.tween("uTransition", 1, 1500, "workInOut").onComplete(_ => {});
      } else if (prevData) {
        _this.fire("ChatDOM/clearText");
        _this.fire("ChatDOM/resetOptions");
        _this.navigate("work");
        _this.findParent("ViewController").unlockScroll();
        _this.stopRender(checkScrollOut);
        _this.composite.tween("uTransition", 0, 800, "workInOut").onComplete(_ => {
          _this.detail.visible = false;
        });
      }
    });
    _this.bind("FXScroll/initialized", _ => {
      Initializer3D.uploadAllAsync(_this.detail.layout);
    });
    _this.onInit = async _ => {
      await _this.layers.flower.ready();
      let attenuation = 1;
      if (Tests.particleCount() <= 16384) {
        attenuation = 1.6;
      } else if (Tests.particleCount() <= 65536) {
        attenuation = 1.4;
      } else if (Tests.particleCount() <= 262144) {
        attenuation = 1.2;
      }
      if (Device.mobile.phone) {
        attenuation *= 0.6;
      }
      _this.layers.flower.shader.addUniforms({
        uSizeBias: {
          value: attenuation
        }
      });
    };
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
    _this.composite = _this.initClass(NukePass, AppState.createLocal({
      shader: "WorkComposite",
      uniforms: _this.uniforms
    }, true));
    if (_this.composite.isFragment) {
      _promises.push(_this.wait(_this.composite, "__ready"));
    }
    if (_this.nuke) {
      _this.composite.texture = _this.nuke.rttBuffer;
    }
    if (_this.composite.upload || _this.composite.pass) {
      (_this.nuke || World.NUKE).add(_this.composite.pass instanceof NukePass ? _this.composite.pass : _this.composite);
      ShaderUIL.add(_this.composite.pass instanceof NukePass ? _this.composite.pass : _this.composite);
    }
    (_this.nuke || World.NUKE).paused = false;
    _promises = null;
    _this.flag?.("__ready", true);
    _this.onInit?.();
  })();
});
Class(function WorkDetail(_params, ...restArgs) {
  const _this = this;
  Inherit(_this, FragFXScene, "WorkDetail");
  Inherit(_this, XComponent);
  _this.fragName = "WorkDetail";
  _this.contexts = "FragFXScene, \"WorkDetail\"";
  _this.params = _params;
  _this.args = arguments;
  this.isFragment = true;
  var _promises = [];
  (async function () {
    if (_this.element) {
      _this.element.onMountedHook = _ => _this.onMounted?.();
    }
    _this._initFXScene(World.NUKE, null, {
      format: undefined,
      type: undefined,
      minFilter: undefined,
      magFilter: undefined,
      multiRenderTarget: undefined,
      mipmaps: undefined,
      screenQuad: undefined,
      vrMode: undefined,
      multisample: undefined,
      samplesAmount: undefined
    });
    _this.particles = _this.initClass(WorkDetailParticles);
    if (_this.particles.isFragment) {
      _promises.push(_this.wait(_this.particles, "__ready"));
    }
    _this.content = _this.initClass(WorkDetailContent);
    if (_this.content.isFragment) {
      _promises.push(_this.wait(_this.content, "__ready"));
    }
    (_this.nuke || World.NUKE).paused = true;
    _this.params = _params;
    _this.args = arguments;
    if (_this.parent?.layers) {
      _this.layers = _this.parent.layers;
    }
    if (_this.layout?.getAllLayers) {
      _this.layers = await _this.layout.getAllLayers();
    }
    _this.scene.add(_this.content.group);
    _this.uniforms = {
      uRGBStrength: {
        value: 1
      }
    };
    var _targetZ = 0;
    let cube = _this.layers.cube;
    let camera = _this.layers.camera;
    _this.set("camera", camera);
    camera.lock();
    cube.shader.set("tRefraction", _this.particles);
    if (Device.mobile) {
      camera.still();
    }
    MouseFluid.instance().applyTo(cube.shader);
    GLA11y.registerPage(_this.scene, "WorkDetailPage");
    _this.onResize(_ => {
      let width = Stage.width / Stage.height * 5;
      cube.scale.set(width, 5, 5).multiplyScalar(1);
      cube.position.z = cube.scale.z * 0.35;
      const distance = 2.5 / Math.tan(Math.radians(camera.camera.fov / 2));
      camera.group.position.z = distance;
      _targetZ = distance;
    });
    _this.onInit = async _ => {
      await _this.wait(_ => !!_this.nuke);
      await _this.wait(_this.nuke, "finalTexture");
      cube.shader.set("tPrevFrame", _this.nuke.finalTexture);
    };
    _this.bind("Work/project", data => {
      if (data) {
        _this.fire("WorkDetailContent/updateText", data);
        _this.particles.layers.camera.group.position.z = 25;
        camera.group.position.z = _targetZ + 5;
        tween(camera.group.position, {
          z: _targetZ
        }, 1500, "workInOut");
        tween(_this.particles.layers.camera.group.position, {
          z: 0
        }, 1500, "workInOut");
      } else {
        tween(camera.group.position, {
          z: _targetZ + 5
        }, 1500, "workInOut");
      }
    });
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
    _this.composite = _this.initClass(NukePass, AppState.createLocal({
      shader: "WorkDetailComposite",
      uniforms: _this.uniforms
    }, true));
    if (_this.composite.isFragment) {
      _promises.push(_this.wait(_this.composite, "__ready"));
    }
    if (_this.nuke) {
      _this.composite.texture = _this.nuke.rttBuffer;
    }
    if (_this.composite.upload || _this.composite.pass) {
      (_this.nuke || World.NUKE).add(_this.composite.pass instanceof NukePass ? _this.composite.pass : _this.composite);
      ShaderUIL.add(_this.composite.pass instanceof NukePass ? _this.composite.pass : _this.composite);
    }
    (_this.nuke || World.NUKE).paused = false;
    _promises = null;
    _this.flag?.("__ready", true);
    _this.onInit?.();
  })();
});
Class(function WorkDetailContent(_params, ...restArgs) {
  const _this = this;
  Inherit(_this, Frag3D, "WorkDetailContent");
  Inherit(_this, XComponent);
  _this.fragName = "WorkDetailContent";
  _this.contexts = "Frag3D, \"WorkDetailContent\"";
  _this.params = _params;
  _this.args = arguments;
  this.isFragment = true;
  var _promises = [];
  (async function () {
    if (_this.element) {
      _this.element.onMountedHook = _ => _this.onMounted?.();
    }
    _this.params = _params;
    _this.args = arguments;
    if (_this.parent?.layers) {
      _this.layers = _this.parent.layers;
    }
    if (_this.layout?.getAllLayers) {
      _this.layers = await _this.layout.getAllLayers();
    }
    MouseFluid.instance().applyTo(_this.layers.video.shader);
    let video = await _this.get("Work/video");
    _this.layers.video.shader.set("tMap", video);
    if (!_this.modal) {
      (function createModal() {
        if (_this.modal) {
          return;
        }
        _this.modal = Stage.create("VideoModal");
        _this.modal.css({
          display: "none"
        });
        _this.modal.goob("\n        position: absolute;\n        align-items: center;\n        justify-content: center;\n        display: flex;\n\n        top: 0;\n        left: 0;\n        width: 100%;\n        height: 100%;\n        z-index: 2;\n        padding: 25px;\n\n        background-color: #000000cc;\n    ");
        _this.video = document.createElement("video");
        _this.video.src = Assets.getPath("assets/video/reel.mp4");
        _this.video.controls = true;
        _this.video.style.width = "100%";
        _this.video.style.height = "auto";
        _this.closeButton = _this.modal.create("closeButton");
        _this.closeButton.interact(null, _ => closeModal(), "#", "Close Video", {
          role: "button"
        });
        _this.closeButton.goob(`\n        position: absolute !important;\n        top: 22px;\n        right: 22px;\n        z-index: 3;\n\n        width: 18px;\n        height: 18px;\n\n        border: none;\n        background: transparent url(${Assets.getPath("assets/images/ui/close.svg")});\n        background-size: cover;\n        background-position: center;\n        background-repeat: no-repeat;\n\n        @media (hover:hover) {\n            &:hover {\n                transition: 0.1s all ease;\n                transform: scale(1.1);\n            }\n        }\n    `);
        _this.modal.div.appendChild(_this.video);
        Stage.add(_this.modal);
      })();
    }
    _this.onFullscreenHover = event => {
      tween(event.mesh.scale, event.action == "over" ? {
        x: 0.55,
        y: 0.55
      } : {
        x: 0.5,
        y: 0.5
      }, 300, "easeOutCubic");
    };
    _this.onFullscreenClick = _ => {
      _this.modal.css({
        display: "flex",
        zIndex: "9999"
      });
      _this.video.play();
    };
    let camera = await _this.get("WorkDetail/camera");
    Interaction3D.find(camera).add(_this.layers.button, _this.onFullscreenHover, _this.onFullscreenClick, {
      url: "#",
      label: "Open fullscreen video"
    });
    _this.bind("Router/state", val => {
      if (!val.includes("work/")) {
        closeModal();
      }
    });
    const getText = text3d => text3d.text.text.string;
    GLA11y.textNode(_this.layers.title.group, getText(_this.layers.title));
    GLA11y.textNode(_this.layers.date.group, getText(_this.layers.date));
    let count = 0;
    function closeModal() {
      _this.video.pause();
      _this.video.currentTime = 0;
      _this.modal.css({
        display: "none"
      });
    }
    _this.bind("updateText", ({
      title: title,
      date: date,
      body: body,
      tags: tags,
      caseStudyURL: caseStudyURL,
      projectURL: projectURL,
      ai: ai,
      color: color
    }) => {
      _this.layers.title.setText(title);
      _this.layers.date.setText(date);
      count++;
      if (count > 1) {
        _this.layers.body.visible = false;
      }
      _this.layers.body.text.alpha = 0;
      _this.layers.body.text.tween({
        alpha: 1
      }, 2000, "easeInOutSine", 1500);
      let text = date.replace(/\n/g, " / ");
      text = text.split(",")[0];
      let col = new Color(Stage.width < 768 ? "#" + color : "#ffffff");
      let hsl = col.getHSL();
      tags.split(", ")[0];
      _this.fire("ChatDOM/clearText");
      col.setHSL(hsl.h, hsl.s, 0.6 + hsl.l * 0.3);
      _this.set("ChatDOM/updateText", {
        text: `${title}`,
        color: col.getHexString(),
        animated: true
      });
      col.setHSL(hsl.h, hsl.s, 0.45 + hsl.l * 0.3);
      _this.set("ChatDOM/updateText", {
        text: `${text}`,
        color: col.getHexString(),
        animated: true,
        delay: 300
      });
      col.setHSL(hsl.h, hsl.s, 0.6 + hsl.l * 0.3);
      _this.set("ChatDOM/updateText", {
        text: body,
        color: col.getHexString(),
        animated: true,
        delay: 600
      });
      if (caseStudyURL) {
        _this.set("ChatDOM/updateLink", {
          title: "Medium Case Study",
          href: caseStudyURL,
          animated: true,
          delay: 800
        });
      }
      if (projectURL) {
        _this.set("ChatDOM/updateLink", {
          title: "Project Link",
          href: projectURL,
          animated: true,
          delay: 900
        });
      }
      _this.set("ChatDOM/updateFilter", {
        title: "<- Close",
        tag: null,
        animated: true,
        delay: 1400
      });
      GLA11y.textNode(_this.layers.title.group, title);
      GLA11y.textNode(_this.layers.date.group, date);
      if (!ai) {
        _this.fire("CMSData/readyForResponse");
      }
    });
    _this.layers.title.originTransform = Utils3D.cloneTransform(_this.layers.title);
    _this.layers.date.originTransform = Utils3D.cloneTransform(_this.layers.date);
    _this.layers.video.originTransform = Utils3D.cloneTransform(_this.layers.video);
    _this.onResize(_ => {
      if (Stage.width < 500) {
        _this.layers.title.group.scale.set(0.5, 0.5, 1);
        let vscale = Math.map(Stage.width, 350, 800, 0.45, 1, true);
        _this.layers.video.scale.copy(_this.layers.video.originTransform.scale);
        _this.layers.video.scale.x *= vscale;
        _this.layers.video.scale.y *= vscale;
        _this.layers.video.position.y = 0.5;
        _this.layers.title.group.position.set(0, 0.05, 2);
        _this.layers.date.group.position.set(1, 1.2, 1.5);
      } else {
        _this.layers.title.group.scale.copy(_this.layers.title.originTransform.scale);
        _this.layers.video.scale.copy(_this.layers.video.originTransform.scale);
        _this.layers.title.group.position.copy(_this.layers.title.originTransform.position);
        _this.layers.date.group.position.copy(_this.layers.date.originTransform.position);
      }
    });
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
Class(function WorkDetailParticles(_params, ...restArgs) {
  const _this = this;
  Inherit(_this, FragFXScene, "WorkDetailParticles");
  Inherit(_this, XComponent);
  _this.fragName = "WorkDetailParticles";
  _this.contexts = "FragFXScene, \"WorkDetailParticles\"";
  _this.params = _params;
  _this.args = arguments;
  this.isFragment = true;
  var _promises = [];
  (async function () {
    if (_this.element) {
      _this.element.onMountedHook = _ => _this.onMounted?.();
    }
    _this._initFXScene(World.NUKE, null, {
      format: undefined,
      type: undefined,
      minFilter: undefined,
      magFilter: undefined,
      multiRenderTarget: undefined,
      mipmaps: undefined,
      screenQuad: undefined,
      vrMode: undefined,
      multisample: undefined,
      samplesAmount: undefined
    });
    _this.params = _params;
    _this.args = arguments;
    if (_this.parent?.layers) {
      _this.layers = _this.parent.layers;
    }
    if (_this.layout?.getAllLayers) {
      _this.layers = await _this.layout.getAllLayers();
    }
    _this.layers.camera.lock();
    if (Device.mobile) {
      _this.layers.camera.still();
    }
    let video = await _this.get("Work/video");
    await _this.layers.particles.ready();
    let attenuation = 1;
    if (Tests.particleCount() <= 16384) {
      attenuation = 1.4;
    } else if (Tests.particleCount() <= 65536) {
      attenuation = 1.2;
    } else if (Tests.particleCount() <= 262144) {
      attenuation = 1.1;
    }
    _this.layers.particles.shader.addUniforms({
      tVideo: {
        value: video
      },
      uSizeBias: {
        value: attenuation
      }
    });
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
Class(function WorkItem(_data, _index, _params) {
  const _this = this;
  Inherit(_this, Object3D);
  Inherit(_this, ViewStateElement);
  Inherit(_this, XComponent);
  _this.fragName = "WorkItem";
  _this.contexts = "Object3D,ViewStateElement";
  _this.data = _data;
  _this.index = _index;
  _this.params = _params;
  this.isFragment = true;
  var _promises = [];
  (async function () {
    if (_this.element) {
      _this.element.onMountedHook = _ => _this.onMounted?.();
    }
    _this.data = _data;
    _this.index = _index;
    _this.params = _params;
    _this.createState();
    if (_this.parent?.layers) {
      _this.layers = _this.parent.layers;
    }
    if (_this.layout?.getAllLayers) {
      _this.layers = await _this.layout.getAllLayers();
    }
    let stillTexture = Utils3D.getTexture(_this.data.thumbnailURL);
    let mesh = (await _this.get("Work/pane")).clone();
    let mesh_shader = mesh.shader.clone();
    _this.add(mesh);
    mesh.shader = mesh_shader;
    mesh.visible = true;
    mesh.shader.upload();
    let ui = (await _this.get("Work/pane_ui")).clone();
    let ui_shader = ui.shader.clone();
    async function updateLayout() {
      if (Device.mobile && Stage.height > Stage.width) {
        mesh.scale.x = 2.9;
        mesh.scale.y = 2.7;
        mesh.shader.uniforms.uScale.value.x = 1.6;
        mesh.shader.uniforms.uScale.value.y = 0.9;
      } else {
        mesh.shader.uniforms.uScale.value.x = 1;
        mesh.shader.uniforms.uScale.value.y = 1;
        mesh.scale.copy(mesh.oScale);
      }
    }
    _this.add(ui);
    ui.shader = ui_shader;
    ui.shader.depthWrite = false;
    ui.visible = true;
    ui.frustumCulled = false;
    ui.position.z = 0;
    ui.shader.upload();
    mesh.oScale = new Vector3().copy(mesh.scale);
    updateLayout();
    _this.onResize(updateLayout);
    _this.onInit = async _ => {
      let video = await _this.get("Work/video");
      if (video) {
        mesh.shader.uniforms.tVideo.value = video;
      }
      ui.shader.set("tMap", _this.paneRT.bitmap.capture);
      ui.shader.set("uColor", new Color("#" + _this.data.color));
      mesh.shader.uniforms.uColor.value = new Color("#" + _this.data.color);
      mesh.shader.set("tMap", stillTexture);
      _this.bind("Work/updatedVideo", src => {
        if (src === _this.data.videoURL) {
          mesh.shader.uniforms.tVideo.value = video;
          mesh.shader.tween("uVideoBlend", 1, 500, "easeOutSine", 300);
        } else {
          mesh.shader.set("uVideoBlend", 0);
        }
      });
    };
    _this.setRenderOrder = index => {
      mesh.renderOrder = index;
      ui.renderOrder = index + 1;
    };
    let mouse = new Vector2();
    _this.startRender(_ => {
      mouse.lerp(Mouse.normal, 0.08);
      mesh.shader.uniforms.uMouse.value = mouse;
      mesh.shader.uniforms.uHover.value = Math.lerp(_this.hovered ? 1 : 0, mesh.shader.uniforms.uHover.value, 0.08);
      ui.shader.uniforms.uHover.value = mesh.shader.uniforms.uHover.value;
      ui.shader.uniforms.uCamDistance.value = _this.paneRT.camdistance;
    });
    let camera = await _this.get("Work/camera");
    Interaction3D.find(camera).add(mesh, function onHover(event) {
      if (contact && event.action === "over") {
        return;
      }
      if (event.seo && event.action === "over") {
        if (!_this.parent || !_this.parent.views) {
          return;
        }
        let t = invSmooth(_this.data.index / _this.parent.views.length);
        let scroll = Math.range(t, 0, 1, root.start, root.start + root.height, true);
        _this.get("ViewController/scroll").scrollTo(scroll);
      }
      _this.hovered = event.action == "over";
    }, function onClick(event) {
      if (contact) {
        return;
      }
      if (_this.__distToCamera > 30) {
        return;
      }
      defer(_ => {
        if (!_this.get("ChatDOM/isFocused", true) && Date.now() - _this.get("ChatDOM/lastClick") > 50 && _this.findParent("Work").scrollProgress < 0.96 && !_this.get("ViewController/contact", true)) {
          _this.navigate(`work/${_this.data.perma}`);
        }
      });
    }, {
      url: `work/${_this.data.perma}`,
      label: _this.data.seo
    });
    let contact = false;
    _this.bind("ViewController/contact", active => {
      contact = active;
    });
    let root = _this.findParent("Work");
    const invSmooth = x => x + (x - x * x * (3 - x * 2));
    _this.bind("Router/state", val => {
      if (val == `work/${_this.data.perma}`) {
        _this.set("Work/project", _this.data);
        _this.set("WorkItems/videoURL", _this.data.videoURL);
      }
      val.includes("/");
    });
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
    _this.paneRT = _this.initClass(WorkPaneUI, AppState.createLocal({
      title: _this.data.title,
      copy: _this.data.subhead,
      projectLogo: _this.data.projectLogo,
      clientName: _this.data.clientName,
      mesh: mesh
    }, true));
    if (_this.paneRT.isFragment) {
      _promises.push(_this.wait(_this.paneRT, "__ready"));
    }
    _promises = null;
    _this.flag?.("__ready", true);
    _this.onInit?.();
  })();
});
Class(function WorkItemShader(_mesh, _shader, _input, _group) {
  const _this = this;
  Inherit(_this, Component);
  Inherit(_this, XComponent);
  _this.fragName = "WorkItemShader";
  _this.contexts = "Component";
  _this.mesh = _mesh;
  _this.shader = _shader;
  _this.uilInput = _input;
  _this.uilFolder = _group;
  if (_this.uilFolder?.addButton) {
    let a = _this.uilFolder;
    _this.uilFolder = _this.uilInput;
    _this.uilInput = a;
  }
  this.isFragment = true;
  var _promises = [];
  (async function () {
    if (_this.element) {
      _this.element.onMountedHook = _ => _this.onMounted?.();
    }
    _this.mesh = _mesh;
    _this.shader = _shader;
    _this.uilInput = _input;
    _this.uilFolder = _group;
    if (_this.uilFolder?.addButton) {
      let a = _this.uilFolder;
      _this.uilFolder = _this.uilInput;
      _this.uilInput = a;
    }
    if (_this.parent?.layers) {
      _this.layers = _this.parent.layers;
    }
    if (_this.layout?.getAllLayers) {
      _this.layers = await _this.layout.getAllLayers();
    }
    let mouse = new Vector2();
    _this.shader.addUniforms({
      tMap: {
        value: null
      },
      tVideo: {
        value: null
      },
      uVideoBlend: {
        value: 0
      },
      tRefraction: {
        value: null
      },
      tEnv: {
        value: null
      },
      tNormal: {
        value: null,
        getTexture: Utils3D.getRepeatTexture
      },
      uDistortStrength: {
        value: 1
      },
      uFresnelPow: {
        value: 1
      },
      uRefractionRatio: {
        value: 1
      },
      uScale: {
        value: new Vector2(1, 1)
      },
      uColor: {
        value: new Color(Utils.randomColor()),
        batchUnique: true
      },
      uHover: {
        value: 0
      },
      uMouse: {
        value: mouse
      },
      uPhone: {
        value: Device.mobile && Stage.height > Stage.width ? 1 : 0
      }
    });
    _this.startRender(async _ => {
      let refraction = await _this.get("Work/refraction");
      _this.shader.set("tRefraction", refraction);
      _this.shader.set("uPhone", Device.mobile && Stage.height > Stage.width ? 1 : 0);
    });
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
Class(function WorkItemUIShader(_mesh, _shader, _input, _group) {
  const _this = this;
  Inherit(_this, Component);
  Inherit(_this, XComponent);
  _this.fragName = "WorkItemUIShader";
  _this.contexts = "Component";
  _this.mesh = _mesh;
  _this.shader = _shader;
  _this.uilInput = _input;
  _this.uilFolder = _group;
  if (_this.uilFolder?.addButton) {
    let a = _this.uilFolder;
    _this.uilFolder = _this.uilInput;
    _this.uilInput = a;
  }
  this.isFragment = true;
  var _promises = [];
  (async function () {
    if (_this.element) {
      _this.element.onMountedHook = _ => _this.onMounted?.();
    }
    _this.mesh = _mesh;
    _this.shader = _shader;
    _this.uilInput = _input;
    _this.uilFolder = _group;
    if (_this.uilFolder?.addButton) {
      let a = _this.uilFolder;
      _this.uilFolder = _this.uilInput;
      _this.uilInput = a;
    }
    if (_this.parent?.layers) {
      _this.layers = _this.parent.layers;
    }
    if (_this.layout?.getAllLayers) {
      _this.layers = await _this.layout.getAllLayers();
    }
    _this.shader.addUniforms({
      tMap: {
        value: null
      },
      uColor: {
        value: new Color(Utils.randomColor()),
        batchUnique: true
      },
      uCamDistance: {
        value: 0
      },
      uAlpha: {
        value: 1
      },
      uHover: {
        value: 0
      }
    });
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
Class(function WorkItems(_input, _group) {
  const _this = this;
  Inherit(_this, Object3D);
  Inherit(_this, XComponent);
  _this.fragName = "WorkItems";
  _this.contexts = "Object3D";
  _this.uilInput = _input;
  _this.uilFolder = _group;
  this.isFragment = true;
  var _promises = [];
  (async function () {
    if (_this.element) {
      _this.element.onMountedHook = _ => _this.onMounted?.();
    }
    _this.uilInput = _input;
    _this.uilFolder = _group;
    if (_this.parent?.layers) {
      _this.layers = _this.parent.layers;
    }
    if (_this.layout?.getAllLayers) {
      _this.layers = await _this.layout.getAllLayers();
    }
    _this.data = await _this.requestData("workItems", {}, _ => {
      let data = [];
      for (let index = 0; index < 15; index++) {
        data.push({
          seo: "Test SEO text for item " + index,
          title: index % 2 ? "Museum of Weed" : "Paper Planes",
          subhead: index % 2 ? "A small write-up of the project to give context to what it was, and the techniques used to create it." : "At Google I/O 2016, users in 15 countries used a mobile device to fold, stamp and throw planes into the 50-ft screen on stage. So far, 4.5 million planes have been created.",
          date: "2017\nVICE\nINSTALLATION",
          body: "We worked with VICE  to build Exhibit 7 in the Museum of Weed, a temporary exhibition in Hollywood, California showcasing the social and legal evolution of cannabis.\n\nExhibit 7, Legalization, consisted of a 30 foot interactive timeline, powered by a Kinect, and a map visualization - both of which combine to tell the story of cannabis over time.",
          perma: "test" + index,
          index: index
        });
      }
      return data;
    });
    _this.set("items", _this.data);
    var _views = [];
    var _cameraTargets = [];
    function positionViews() {
      let mobile = Device.mobile && Stage.height > Stage.width;
      _cameraTargets.length = 0;
      _views = [..._this.viewState.views];
      let views = _this.viewState.views;
      let angle = 0;
      let total = Math.min(7, views.length);
      let step = mobile ? Math.radians(35) : Math.radians(50);
      let y = mobile ? 4 : 0;
      let yStep = mobile ? total * 0.16 : total * 0.12;
      views.forEach((view, i) => {
        view.group.position.x = Math.cos(angle) * 3.8;
        view.group.position.z = Math.sin(angle) * 3.8;
        view.group.position.y = 0;
        let pos = view.group.position.clone();
        pos.multiplyScalar(2);
        view.group.lookAt(pos);
        angle -= step;
        view.group.position.y = y - yStep * i;
        pos.y = y - yStep * i;
        let target = new Group();
        target.position.copy(pos);
        if (Device.mobile && Stage.width < Stage.height) {
          target.position.y -= 0.7;
        }
        target.quaternion.copy(view.group.quaternion);
        _cameraTargets.push(target);
        tween(view.group.scale, {
          x: 1,
          y: 1,
          z: 1
        }, 1200, "easeOutQuint", i * 200 + 200);
      });
    }
    _this.onAddView = view => {
      view.group.scale.setScalar(0);
      Utils.debounce(positionViews, 500);
    };
    _this.onRemoveView = (inst, index) => {
      if (!_this.flag("removing")) {
        _this.flag("removing", true, 200);
        _this.fire("ViewController/resetWork");
      }
      return tween(inst.group.scale, {
        x: 0,
        y: 0,
        z: 0
      }, 400, "easeInQuart").promise();
    };
    _this.set("videoURL", "");
    let target = new Group();
    new Group();
    let scrollValue = 0;
    Scroll.getUnlimited();
    let camera = await _this.get("Work/camera");
    let root = _this.findParent("Work");
    _this.handleCameraScroll = _ => {
      if (_this.flag("locked")) {
        return;
      }
      if (!_cameraTargets[0] || root.scrollProgress == null) {
        return;
      }
      let offset = Device.mobile ? 0.1 : 0.06;
      scrollValue = Math.smoothStep(offset, 1 - offset, root.scrollProgress);
      let numPlanes = _cameraTargets.length;
      let segmentPosition = scrollValue * (numPlanes - 1);
      let planeIndex1 = Math.floor(segmentPosition);
      let planeIndex2 = Math.min(planeIndex1 + 1, numPlanes - 1);
      let segmentFraction = segmentPosition - planeIndex1;
      let t0 = _cameraTargets[planeIndex1];
      let t1 = _cameraTargets[planeIndex2];
      target.position.copy(t0.position).lerp(t1.position, segmentFraction, false);
      target.quaternion.copy(t0.quaternion).slerp(t1.quaternion, segmentFraction, false);
      target.position.y += Math.smoothStep(0, 0.15, root.scrollProgress) * -1;
      target.position.y += Math.smoothStep(1, 0.85, root.scrollProgress) * 1;
      if (_this.flag("firstframe")) {
        camera.group.position.lerp(target.position, 0.2);
        camera.group.quaternion.slerp(target.quaternion, 0.2);
      } else {
        _this.flag("firstframe", true);
        camera.group.position.copy(target.position);
        camera.group.quaternion.copy(target.quaternion);
      }
      if (_this.viewState.views.length && _views[0].group) {
        _views.sort((a, b) => a.group && b.group ? (a.__distToCamera = a.group.position.distanceToSquared(camera.group.position), b.__distToCamera = b.group.position.distanceToSquared(camera.group.position), b.__distToCamera - a.__distToCamera) : 0);
        _views.forEach((view, i) => view.setRenderOrder?.(i));
        if (_this.get("Router/state") === "work" && _views[_views.length - 1].data) {
          _this.set("videoURL", _views[_views.length - 1].data.videoURL);
        }
      }
    };
    _this.startRender(_this.handleCameraScroll);
    _this.bind("Work/project", data => {
      if (data) {
        let view = function findView(perma) {
          for (let index = 0; index < _views.length; index++) {
            if (!_views[index].data) {
              return;
            }
            if (_views[index].data.perma == perma) {
              return _views[index];
            }
          }
        }(data.perma);
        if (view) {
          _this.flag("locked", true);
          tween(camera.group.position, view.group.position, 700, "easeOutCubic");
        }
      } else {
        _this.flag("locked", false);
      }
    });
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
    _this.viewState = _this.initClass(ViewState, AppState.createLocal({
      view: "WorkItem",
      data: _this.data,
      onAddView: _this.onAddView,
      onRemoveView: _this.onRemoveView
    }, true));
    if (_this.viewState.isFragment) {
      _promises.push(_this.wait(_this.viewState, "__ready"));
    }
    _promises = null;
    _this.flag?.("__ready", true);
    _this.onInit?.();
  })();
});
Class(function WorkLabelPlayground(_params, ...restArgs) {
  const _this = this;
  Inherit(_this, Component);
  Inherit(_this, XComponent);
  _this.fragName = "WorkLabelPlayground";
  _this.contexts = "Component";
  _this.params = _params;
  _this.args = arguments;
  this.isFragment = true;
  var _promises = [];
  (async function () {
    if (_this.element) {
      _this.element.onMountedHook = _ => _this.onMounted?.();
    }
    _this.ref_WorkPaneUI334 = _this.initClass(WorkPaneUI, AppState.createLocal({
      title: "Museum of Weed",
      copy: "A small write-up of the project to give context to what it was, and the techniques used to create it."
    }, true));
    if (_this.ref_WorkPaneUI334.isFragment) {
      _promises.push(_this.wait(_this.ref_WorkPaneUI334, "__ready"));
    }
    _this.params = _params;
    _this.args = arguments;
    if (_this.parent?.layers) {
      _this.layers = _this.parent.layers;
    }
    if (_this.layout?.getAllLayers) {
      _this.layers = await _this.layout.getAllLayers();
    }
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
Class(function WorkPaneUI(_params, ...restArgs) {
  const _this = this;
  Inherit(_this, GLUIElement);
  Inherit(_this, Initialization);
  Inherit(_this, XComponent);
  _this.fragName = "WorkPaneUI";
  _this.contexts = "GLUIElement,Initialization";
  _this.params = _params;
  _this.args = arguments;
  this.isFragment = true;
  var _promises = [];
  (async function () {
    if (_this.element) {
      _this.element.onMountedHook = _ => _this.onMounted?.();
    }
    _this.bitmap = _this.initClass(UI3D, AppState.createLocal({
      width: 1024,
      height: 1024
    }, true));
    if (_this.bitmap.isFragment) {
      _promises.push(_this.wait(_this.bitmap, "__ready"));
    }
    _this.initClass(FragUIHelper, {
      _type: "UI",
      refName: "unnamed",
      children: [{
        font: "NBArchitektStd-Regular",
        fontSize: 18,
        fontColor: "#ffffff",
        x: 512,
        y: 600,
        z: 0,
        _type: "glText",
        _innerText: "client",
        refName: "client",
        children: []
      }, {
        font: "NBArchitektStd-Regular",
        fontSize: 100,
        align: "center",
        fontColor: "#ffffff",
        x: 512,
        y: 280,
        z: 0,
        _type: "glText",
        _innerText: "Museum of Weed",
        refName: "title",
        children: []
      }, {
        font: "NBArchitektStd-Regular",
        fontSize: 18,
        lineHeight: 1.6,
        fontColor: "#ffffff",
        x: 512,
        y: 600,
        z: 0,
        _type: "glText",
        _innerText: "X",
        refName: "copy",
        children: []
      }, {
        width: 400,
        height: 200,
        bg: "assets/images/_scenelayout/black.jpg",
        _type: "glObject",
        refName: "logo",
        children: []
      }, {
        width: 924,
        height: 224,
        bg: "#060606",
        _type: "glObject",
        refName: "block",
        children: []
      }, {
        width: 924,
        height: 2,
        bg: "#ffffff",
        _type: "glObject",
        refName: "underline",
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
    const logoShader = _this.createFragment(Shader, "LogoShader", {
      tMap: {
        value: null
      },
      uAlpha: {
        value: 1
      }
    });
    _this.logo.useShader(logoShader);
    _this.onInit = async function () {
      _this.bitmap.capture.rt.upload();
      await _this.initSync(_this.element.group);
      await _this.initSync(_this.element);
      _this.set("ready", true);
    };
    _this.copy.alpha = 0;
    _this.camera = await _this.get("Work/camera");
    _this.camdistance = 0;
    _this.bitmap.linkMesh(_this.params.mesh, _ => {
      _this.camdistance = _this.params.mesh.getWorldPosition().distanceTo(_this.camera.group.position);
      return _this.camdistance < 6;
    });
    _this.bitmap.root.add(_this.element);
    _this.gl(1024, 1024, _this.bitmap.capture);
    if (_this.params.title && _this.params.copy && _this.params.clientName) {
      _this.client.setText(_this.params.clientName.replace(/,/g, " /"), {
        size: 24,
        align: "center",
        letterSpacing: 0.1,
        lineHeight: 1.8
      });
      let size = Math.range(_this.params.title.length, 5, 20, 130, 100, true) * 0.9;
      _this.title.setText(_this.params.title, {
        size: size,
        align: "center",
        letterSpacing: 0.01,
        lineHeight: 1.1,
        width: 700
      });
      if (_this.params.projectLogo) {
        _this.logo.bg(_this.params.projectLogo.url);
        _this.client.alpha = 0;
      }
      await _this.client.text.ready();
      await _this.title.text.ready();
      if (_this.copy) {
        await _this.copy.text.ready();
      }
      resize();
      await _this.wait(500);
      resize();
      _this.bitmap.capture.needsRender = 100;
    }
    function resize() {
      _this.title.height = _this.title.dimensions.height;
      if (_this.copy) {
        _this.copy.height = _this.copy.dimensions.height;
      }
      _this.client.height = _this.client.dimensions.height;
      _this.client.width = _this.client.dimensions.width;
      let y = 470 - _this.title.height * 0.5 - _this.copy.height * 0.5 - _this.client.height * 0.5;
      if (!isNaN(y)) {
        _this.client.y = y;
        y += _this.client.height + 20;
        _this.title.y = y + 20;
        y += _this.title.height + 80;
        if (_this.copy) {
          _this.copy.y = y;
        }
        _this.logo.y = _this.client.y - 105;
        _this.logo.scale = 0.65;
        _this.logo.x = 512 - _this.logo.width / 2;
        _this.block.width = 1000;
        _this.block.height = _this.title.height * 0.7;
        _this.block.x = 512 - _this.block.width * 0.5;
        _this.block.y = _this.title.y + (_this.title.height - _this.block.height) * 0.8;
      }
    }
    _this.onResize(_ => {
      resize();
      _this.bitmap.capture.needsRender = 100;
    });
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


export default window.Container;
