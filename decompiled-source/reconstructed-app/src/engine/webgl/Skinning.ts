// @ts-nocheck
/**
 * ActiveTheory Skeletal Skinning, Dynamic Shading & Scene Environment
 * Skin, SkinAnimation, Foliage, Tree Room layout
 */

import '../gpgpu/HydraGPGPU';

class Skin extends Mesh {
  constructor(geometry, shader, bones = geometry.bones) {
    super(geometry, shader);
    this.isSkin = true;
    this.createBones(bones);
    this.createBoneTexture();
    this.animations = [];
    this.pingPong = -1;
    Object.assign(this.shader.uniforms, {
      boneTexture: {
        value: this.boneTextureA
      },
      boneTextureSize: {
        value: this.boneTextureSize
      }
    });
  }
  createBones(bonesData) {
    this.root = new Base3D();
    this.bones = [];
    bonesData.forEach(data => {
      const bone = new Base3D();
      bone.name = data.name;
      bone.position.set(...data.pos);
      bone.quaternion.set(...data.rot);
      bone.quaternion.normalize();
      bone.scale.set(...data.scl);
      this.bones.push(bone);
    });
    bonesData.forEach((data, i) => {
      if (data.parent === -1) {
        return this.root.add(this.bones[i]);
      }
      this.bones[data.parent].add(this.bones[i]);
    });
    this.root.updateMatrixWorld(true);
    this.bones.forEach(bone => {
      bone.bindInverse = new Matrix4().copy(bone.matrixWorld);
      bone.bindInverse = bone.bindInverse.getInverse(bone.bindInverse);
    });
  }
  createBoneTexture() {
    const size = Math.max(4, Math.pow(2, Math.ceil(Math.log(Math.sqrt(this.bones.length * 4)) / Math.LN2)));
    this.boneMatrices = new Float32Array(size * size * 4);
    this.boneTextureSize = size;
    this.boneTextureA = new DataTexture(this.boneMatrices, size, size);
    this.boneTextureB = new DataTexture(this.boneMatrices, size, size);
    this.boneTextureC = new DataTexture(this.boneMatrices, size, size);
  }
  addAnimation(data) {
    const animation = new SkinAnimation(this, data);
    this.animations.push(animation);
    return animation;
  }
  async loadAnimation(path) {
    if (!path.includes("assets/geometry/")) {
      path = "assets/geometry/" + path;
    }
    if (!path.includes(".")) {
      path += ".json";
    }
    path = Thread.absolutePath(Assets.getPath(path));
    const data = await get(path);
    return this.addAnimation(data);
  }
  update() {
    let total = 0;
    this.animations.forEach(animation => total += animation.weight);
    this.animations.forEach((animation, i) => {
      animation.update(total || 1, i === 0);
    });
  }
  updateMatrixWorld(force) {
    super.updateMatrixWorld(force);
    this.root.updateMatrixWorld(true);
    this.bones.forEach((bone, i) => {
      Skin.tempMat4.multiplyMatrices(bone.matrixWorld, bone.bindInverse);
      this.boneMatrices.set(Skin.tempMat4.elements, i * 16);
    });
    this.pingPong++;
    if (this.pingPong > 2) {
      this.pingPong = 0;
    }
    switch (this.pingPong) {
      case 0:
        this.shader.uniforms.boneTexture.value = this.boneTextureA;
        Texture.renderer.manualUpdateDynamic(this.boneTextureB);
        break;
      case 1:
        this.shader.uniforms.boneTexture.value = this.boneTextureB;
        Texture.renderer.manualUpdateDynamic(this.boneTextureC);
        break;
      case 2:
        this.shader.uniforms.boneTexture.value = this.boneTextureC;
        Texture.renderer.manualUpdateDynamic(this.boneTextureA);
    }
  }
}
Skin.tempMat4 = new Matrix4();
class SkinAnimation {
  constructor(skin, data) {
    this.skin = skin;
    this.data = data;
    this.elapsed = 0;
    this.weight = 1;
    this.duration = data.duration;
    this.data.skeleton.forEach(deltaTime => {
      for (let j = 0; j < deltaTime.keys.length; j++) {
        SkinAnimation.tempRot.set(...deltaTime.keys[j].rot);
        SkinAnimation.tempRot.normalize();
        deltaTime.keys[j].rot = SkinAnimation.tempRot.toArray();
      }
    });
  }
  update(totalWeight, isSet) {
    const animationWeight = isSet ? 1 : this.weight / totalWeight;
    const numberKeys = this.duration + 1;
    const elapsed = this.elapsed % numberKeys;
    let prevKey;
    let nextKey;
    this.data.skeleton.forEach((deltaTime, i) => {
      const prev = Math.floor(elapsed);
      const next = Math.floor(elapsed + 1) % numberKeys;
      const weight = elapsed - prev;
      prevKey = deltaTime.keys[prev];
      nextKey = deltaTime.keys[next];
      SkinAnimation.tempPos.set(...prevKey.pos);
      SkinAnimation.tempRot.set(...prevKey.rot);
      SkinAnimation.tempScl.set(...prevKey.scl);
      SkinAnimation.tempPos2.set(...nextKey.pos);
      SkinAnimation.tempRot2.set(...nextKey.rot);
      SkinAnimation.tempScl2.set(...nextKey.scl);
      SkinAnimation.tempPos.lerp(SkinAnimation.tempPos2, weight, false);
      SkinAnimation.tempRot.slerp(SkinAnimation.tempRot2, weight, false);
      SkinAnimation.tempScl.lerp(SkinAnimation.tempScl2, weight, false);
      this.skin.bones[i].position.lerp(SkinAnimation.tempPos, animationWeight, false);
      this.skin.bones[i].quaternion.slerp(SkinAnimation.tempRot, animationWeight, false);
      this.skin.bones[i].scale.lerp(SkinAnimation.tempScl, animationWeight, false);
    });
  }
}
SkinAnimation.tempPos = new Vector3();
SkinAnimation.tempRot = new Quaternion();
SkinAnimation.tempScl = new Vector3();
SkinAnimation.tempPos2 = new Vector3();
SkinAnimation.tempRot2 = new Quaternion();
SkinAnimation.tempScl2 = new Vector3();
Class(function SnapshotFrame(_texture, _options = {}) {
  Inherit(this, FXScene);
  const _this = this;
  var _mesh;
  if (_texture.isAppState) {
    let params = _texture;
    (_options = params).nuke = _this.parent.nuke || params.nuke;
    if (typeof (_texture = params.texture) == "string" || _texture instanceof String) {
      _texture = _this.parent[_texture.trim().split(".").slice(-1)];
    }
  } else {
    if (!_options.nuke && !!_texture.nuke && !(_texture instanceof FXLayer)) {
      _options.nuke = _texture.nuke;
    }
    _options.nuke ||= World.NUKE;
  }
  function loop() {
    World.RENDERER.renderSingle(_mesh, _this.nuke.camera, _this.rt);
  }
  (function () {
    _options.uniforms ||= {};
    _this.create(_options.nuke, _options);
    _this.preventRender = true;
    let shader = _this.initClass(Shader, _options?.shaderName || "SnapshotFrame", {
      tMap: {
        value: _texture
      },
      ..._options.uniforms,
      depthWrite: false
    });
    _this.shader = shader;
    (_mesh = new Mesh(World.QUAD, shader)).frustumCulled = false;
    _this.startRender(loop, _options.nuke);
  })();
});
Class(function SnapshotFramePingPong(_fxScene) {
  Inherit(this, Component);
  const _this = this;
  let _rtClone;
  function loop() {
    _this.rt ||= _fxScene.rt;
    if (_this.rt && !_rtClone) {
      _rtClone = _this.rt.clone();
    }
    if (_this.rt && _rtClone) {
      if (_this.rt.width !== _rtClone.width || _this.rt.height !== _rtClone.height) {
        _rtClone.setSize(_this.rt.width, _this.rt.height);
      }
      [_rtClone, _this.rt] = [_this.rt, _rtClone];
      _fxScene.useRT(_this.rt);
    }
  }
  _this.rt = _fxScene.rt;
  if (_this.rt) {
    _rtClone = _this.rt.clone();
  }
  _this.startRender(loop, _fxScene.nuke);
});
Class(function SplineGen() {
  Inherit(this, Component);
  const _this = this;
  var _file;
  var _subdivide = 100;
  async function exec() {
    if (_this.flag("building")) {
      return;
    }
    _this.flag("building", true);
    let json = await get(_file);
    let array = [];
    let generator = _this.initClass(Generator, json);
    let data = await generator.exec();
    array = [...array, ...data];
    let output = _file.split(".js").join("-SPLINES.js");
    Dev.writeFile(output + "?compress", array);
    alert("Conversion complete!");
    _this.flag("building", false);
  }
  function Generator(_data) {
    Inherit(this, Component);
    var _animation;
    const COUNT = _subdivide;
    var _groups = [];
    function connect(hierarchy) {
      let array = [];
      for (let index = 0; index < hierarchy.length; index++) {
        let group = new Group();
        array.push(group);
        if (index > 0) {
          _groups.push(group);
        }
      }
      return array;
    }
    _animation = this.initClass(HierarchyAnimation, _data, connect);
    this.exec = async function () {
      await _animation.ready();
      let results = [];
      _groups.forEach((group, index) => {
        let array = [];
        for (let index = 0; index < COUNT; index++) {
          _animation.elapsed = (index + 1) / COUNT;
          _animation.update();
          let pos = group.position.toArray();
          array.push(Number(pos[0].toFixed(2)), Number(pos[1].toFixed(2)), Number(pos[2].toFixed(2)));
        }
        results.push(array);
        console.log((index + 1) / _groups.length);
      });
      return results;
    };
  }
  (function () {
    let folder = new UILFolder("splinegen", {
      label: "Spline Gen",
      closed: true
    });
    UIL.global.add(folder);
    let number = new UILControlNumber("subdivide", {
      value: 100,
      step: 1
    });
    folder.add(number);
    number.onChange(v => {
      _subdivide = v;
      console.log(_subdivide);
    });
    let file = new UILControlFile("splinegen_file", {
      label: "File"
    });
    file.onFinishChange(event => {
      _file = event.src;
    });
    folder.add(file);
    let button = new UILControlButton("button", {
      actions: [{
        title: "Run",
        callback: exec
      }],
      hideLabel: true
    });
    folder.add(button);
  })();
});
Class(function SplineLoader() {
  Inherit(this, Component);
  var _promises = {};
  function packSplineInTexture({
    path: path
  }, id) {
    (async _ => {
      let json = await get(path);
      let splines = json.length;
      let count = splines * json[0].length;
      let textureSize = (num => {
        let values = [2, 4, 8, 16, 32, 64, 128, 256, 512, 1024, 2048, 4096];
        for (let index = 0; index < values.length; index++) {
          var p2 = values[index];
          if (p2 * p2 >= num) {
            return p2;
          }
        }
      })(count);
      let flat = json.flat();
      let perSpline = json[0].length / 3;
      let array = new Float32Array(textureSize * textureSize * 3);
      for (let index = 0; index < count; index++) {
        array[index] = flat[index];
      }
      resolve({
        array: array,
        splines: splines,
        perSpline: perSpline,
        textureSize: textureSize
      }, id, [array.buffer]);
    })();
  }
  function loadStaticSpline({
    path: path,
    particleCount: particleCount
  }, id) {
    (async _ => {
      let output = new Float32Array(Math.pow((num => {
        let values = [2, 4, 8, 16, 32, 64, 128, 256, 512, 1024, 2048, 4096];
        for (let index = 0; index < values.length; index++) {
          var p2 = values[index];
          if (p2 * p2 >= num) {
            return p2;
          }
        }
      })(particleCount), 2) * 4);
      let json = await get(path);
      json = json.curves;
      let v3 = new Vector3();
      let v30 = new Vector3();
      let v31 = new Vector3();
      let total = 0;
      for (let index = 0; index < json.length; index++) {
        total += json[index].length / 3;
      }
      let index = 0;
      for (let index = 0; index < json.length; index++) {
        let data = json[index];
        let jsonCount = data.length / 3;
        let weight = jsonCount / total;
        let count = Math.round(weight * particleCount);
        for (let j = 0; j < count; j++) {
          let i0 = Math.random(0, jsonCount - 2);
          let i1 = i0 + 1;
          v30.set(data[i0 * 3 + 0], data[i0 * 3 + 1], data[i0 * 3 + 2]);
          v31.set(data[i1 * 3 + 0], data[i1 * 3 + 1], data[i1 * 3 + 2]);
          v3.copy(v30).lerp(v31, Math.random());
          output[index * 4 + 0] = v3.x;
          output[index * 4 + 1] = v3.y;
          output[index * 4 + 2] = v3.z;
          index++;
        }
      }
      resolve({
        array: output
      }, id, [output.buffer]);
    })();
  }
  (async function () {
    await Hydra.ready();
    Thread.upload(packSplineInTexture);
    Thread.upload(loadStaticSpline);
  })();
  this.load = function (path) {
    if (_promises[path]) {
      return _promises[path];
    }
    let promise = _promises[path] = Promise.create();
    if (path.charAt(0) == "/") {
      path = path.slice(1);
    }
    if (!path.includes("assets/geometry")) {
      path = "assets/geometry/" + path;
    }
    if (!path.includes(".json")) {
      path += ".json";
    }
    path = Hydra.absolutePath(Assets.getPath(path));
    Thread.shared().packSplineInTexture({
      path: path
    }).then(data => {
      data.texture = new DataTexture(data.array, data.textureSize, data.textureSize, Texture.RGBFormat, Texture.FLOAT);
      promise.resolve(data);
    });
    return promise;
  };
  this.loadStatic = function (path, particleCount) {
    if (_promises[path]) {
      return _promises[path];
    }
    let promise = _promises[path] = Promise.create();
    if (path.charAt(0) == "/") {
      path = path.slice(1);
    }
    if (!path.includes("assets/geometry")) {
      path = "assets/geometry/" + path;
    }
    if (!path.includes(".json")) {
      path += ".json";
    }
    path = Hydra.absolutePath(Assets.getPath(path));
    Thread.shared().loadStaticSpline({
      path: path,
      particleCount: particleCount
    }).then(data => {
      promise.resolve(data.array);
    });
    return promise;
  };
}, "static");
Class(function SplineParticles(_proton, _group, _input) {
  Inherit(this, Component);
  const _this = this;
  var _config;
  var _life;
  async function initFile(file) {
    file ||= _this.parent.data && _this.parent.data.splineFile ? _this.parent.data.splineFile : _config.get("json");
    if (!file) {
      return _proton.visible = _proton.group.visible = false;
    }
    let data = typeof file == "string" ? await SplineLoader.load(file) : file;
    _proton.behavior.addUniforms({
      tSpline: {
        value: data.texture,
        ignoreUIL: true
      },
      uSplineTexSize: {
        value: data.textureSize,
        ignoreUIL: true
      },
      uPerSpline: {
        value: data.perSpline,
        ignoreUIL: true
      },
      uSplineCount: {
        value: data.splines,
        ignoreUIL: true
      },
      uSetup: {
        value: 1,
        ignoreUIL: true
      }
    });
    await async function initLifeBehavior() {
      let pass = _this.initClass(AntimatterPass, "SplineParticleLife", {
        unique: _input.prefix,
        uMaxCount: _proton.behavior.uniforms.uMaxCount,
        uSplineCount: _proton.behavior.uniforms.uSplineCount,
        uSetup: _proton.behavior.uniforms.uSetup,
        tAttribs: _proton.behavior.uniforms.tAttribs,
        tOrigin: _proton.behavior.uniforms.tOrigin,
        uDecayRate: {
          value: 0
        },
        uDecayRange: {
          value: new Vector2(1, 1)
        },
        uFlowRange: {
          value: new Vector2(1, 1)
        },
        uSplineSpeed: {
          value: new Vector2(1, 1)
        },
        uTimeMultiplier: {
          value: 1
        },
        uStartOffset: {
          value: 0
        },
        uStartSpacing: {
          value: 0
        },
        uDelayStart: {
          value: 0,
          ignoreUIL: true
        },
        uIHold: {
          value: 0,
          ignoreUIL: true
        },
        uMaxDelay: {
          value: 0
        },
        uMaxSDelay: {
          value: 0
        },
        uHoldBack: {
          value: 0
        },
        uHoldBack2: {
          value: 0,
          ignoreUIL: true
        },
        uInfinite: {
          value: _config.get("infinite") ? 1 : 0,
          ignoreUIL: true
        },
        uRelease: {
          value: new Vector2(0, 1),
          ignoreUIL: true
        },
        uLifeSlow: {
          value: new Vector4(1, 1, 1, 1)
        },
        HZ: {
          value: Render.HZ_MULTIPLIER,
          ignoreUIL: true
        }
      });
      ShaderUIL.add(pass, _group).setLabel("Life");
      pass.addInput("tPos", _proton.behavior.output);
      _proton.antimatter.addPass(pass, 0);
      _proton.behavior.addInput("tLife", pass.output);
      _this.life = _life = pass;
    }();
    _config.onUpdate = key => {
      if (key == "infinite") {
        _life.setUniform("uInfinite", _config.get("infinite") ? 1 : 0);
      }
    };
    _proton.behavior.setUniform("uSetup", 1);
    _life.setUniform("uSetup", 1);
    _proton.behavior.onInit = _ => {
      _this.delayedCall(_ => {
        _proton.behavior.setUniform("uSetup", 0);
        _life.setUniform("uSetup", 0);
        _this.flag("setup", true);
      }, 100);
    };
    _proton.shader.addUniforms({
      uSplineCount: {
        value: data.splines,
        ignoreUIL: true
      },
      tLifeData: {
        value: _life.output,
        ignoreUIL: true
      },
      tSpline: {
        value: data.texture,
        ignoreUIL: true
      },
      uSplineTexSize: {
        value: data.textureSize,
        ignoreUIL: true
      },
      uPerSpline: {
        value: data.perSpline,
        ignoreUIL: true
      }
    });
    _this.flag("setup", true);
  }
  (function initConfig() {
    (_config = InputUIL.create(_input.prefix + "SplineConfig", _group)).setLabel("Spline Config");
    _config.add("json");
    _config.addToggle("infinite");
  })();
  initFile();
  this.loadFile = initFile;
  this.loadConfig = function (fromKey, toKey) {
    let copyConfig = InputUIL.create(fromKey.split("P_")[1] + "SplineConfig", null);
    _config.copyFrom(copyConfig, ["json", "infinite"]);
    let baseFromKey = `am_SplineParticleLife_${fromKey.split("P_")[1]}`;
    let baseToKey = `am_SplineParticleLife_${toKey.split("P_")[1]}`;
    ["uDecayRate", "uDecayRange", "uFlowRange", "uSplineSpeed", "uTimeScale", "uStartOffset", "uMaxDelay", "uMaxSDelay", "uHoldBack"].forEach(name => {
      let val = UILStorage.get(baseFromKey + name);
      if (val) {
        UILStorage.set(baseToKey + name, val);
      }
    });
  };
  this.saveValues = function () {
    return _life.shader;
  };
  this.ready = function () {
    return _this.wait("setup");
  };
  this.release = async function () {
    await _this.wait("life");
    let v = _life.uniforms.uRelease.value;
    if (++v.x >= v.y) {
      v.x = 0;
    }
    _life.setUniform("uIHold", 0);
    _life.setUniform("uDelayStart", World.RENDERER.time.value);
  };
  this.hold = async function () {
    await _this.wait("life");
    _life.setUniform("uDelayStart", 9999999999);
    _life.setUniform("uIHold", 1);
  };
  this.loop = async function () {
    await _this.wait("life");
    _proton.behavior.setUniform("uInfinite", 1);
    _life.setUniform("uInfinite", 1);
  };
  this.reset = async function () {
    await _this.wait("life");
    _proton.behavior.setUniform("uSetup", 1);
    _life.setUniform("uSetup", 1);
    await _this.wait(100);
    _proton.behavior.setUniform("uSetup", 0);
    _life.setUniform("uSetup", 0);
  };
  this.set("releaseSections", async v => {
    await _this.wait("life");
    _life.uniforms.uRelease.value.y = v;
  });
  this.set("holdBack", async v => {
    await _this.wait("life");
    _life.uniforms.uHoldBack2.value = v;
  });
  this.get("splineJSON", _ => _config.get("json"));
}, _ => {
  Shaders.ready().then(_ => {
    ProtonPresets.register("Spline", input => {
      let shader = Shaders.getShader("SplineParticlePreset.fs");
      shader = shader.split("void main() {")[1].slice(0, -1);
      let code = "#require(curl.glsl)\n#require(splineparticles.fs)\n" + shader;
      input.setValue("uniforms", "\n            uSplineThickness: 1\n            uThicknessStep: [1, 1]\n            uThicknessSpeed: 0\n            uRangeThickness: 0\n            uRangeScale: 1\n            uDistribution: 1\n            uDistributionRange: [1, 1]\n            uExtrudeRandom: 1\n            uSCurlNoiseScale: 1\n            uSCurlTimeScale: 0\n            uSCurlNoiseSpeed: 0\n            ");
      if (!input.get("code")) {
        input.setValue("code", code);
      }
    });
  });
});
Class(function SplineParticlesStatic(_proton, _group, _input) {
  Inherit(this, Component);
  const _this = this;
  var _config;
  (function initConfig() {
    _proton.antimatter.preventRender = true;
    (_config = InputUIL.create(_input.prefix + "SplineConfig", _group)).setLabel("Spline Config");
    _config.add("json");
  })();
  (async function initFile() {
    let file = _config.get("json");
    if (!file) {
      return;
    }
    let data = await SplineLoader.loadStatic(file, _proton.particleCount);
    _proton.antimatter.vertices.bufferData(data, 4);
    _proton.antimatter.preventRender = false;
    _this.flag("initialized", true);
  })();
  this.loaded = function () {
    return _this.wait("initialized");
  };
}, _ => {
  Hydra.ready().then(_ => {
    Proton.forceCloneVertices.push("SplineParticlesStatic");
  });
});
Class(function Text3D(_input, _group) {
  Inherit(this, Object3D);
  const _this = this;
  var _config;
  var _fontObject;
  var $text;
  this.translate = new Vector3();
  this.rotate = new Vector3();
  var _mouse = new Vector2();
  function initUIL() {
    (_config = InputUIL.create(_input.prefix + "_text3d", _group)).setLabel("Text3D");
    _config.addTextarea("text").addTextarea("fontStyle");
    _config.addToggle("anchor2D", false);
    _config.addToggle("renderRetina", false);
    _config.add("data", "hidden");
    if (UIL.sidebar) {
      _config.onUpdate = key => {
        if (key != "data") {
          let text = parseData(_config.get("text"));
          let obj = getFontObject();
          _config.setValue("data", JSON.stringify(obj));
          if ($text) {
            $text.setText(text, obj);
            if (obj.color) {
              $text.setColor(obj.color);
            }
          }
          if (_this.onUpdate) {
            _this.onUpdate();
          }
        }
      };
    }
  }
  function parseData(text) {
    if (!text || !text.includes("$DATA")) {
      return text;
    }
    while (text.includes("$DATA")) {
      let code = text.split("$DATA")[1].split(" ")[0].split("\n")[0];
      let line = "$DATA" + code;
      text = text.replace(line, eval(line.replace("$DATA", "_this.parent.data")));
    }
    return text;
  }
  function getFontObject() {
    let font = _config.get("fontStyle") || "";
    let obj = {};
    font = font.split("\n");
    font.forEach(line => {
      let key = (line = line.split(":"))[0];
      let val = line[1];
      val &&= val.replace(/ /g, "");
      if (key.length) {
        obj[key] = isNaN(Number(val)) ? val : Number(val);
        if (val === "false") {
          obj[key] = false;
        }
        if (val === "true") {
          obj[key] = true;
        }
      }
    });
    return obj;
  }
  function initText() {
    if (!(_fontObject = JSON.parse(_config.get("data") || "{}")).size) {
      return;
    }
    if (Text3D.FONT_CONFIG) {
      _fontObject.config = Text3D.FONT_CONFIG;
    }
    if (Text3D.LANG_BREAK) {
      _fontObject.langBreak = Text3D.LANG_BREAK;
    }
    _fontObject.shader ||= "Text3D";
    let text = parseData(_config.get("text"));
    if (text) {
      createText(text, _fontObject);
    }
  }
  async function overrideLocalize(text, fontObject, cb) {
    if (!text) {
      return;
    }
    _this.localized = true;
    fontObject.text = text;
    if (_this.text && _this.text.destroy) {
      _this.text.destroy();
    }
    _this.text = new Text3D.FallbackText();
    _this.text.setColor(_fontObject.color);
    _this.text.onSetText = text => _this.setText(text);
    Text3D.createFallbackTexture(text, fontObject).then(texture => {
      _this.text.setColor(fontObject.color);
      let geom = new PlaneGeometry(texture.width, texture.height);
      geom.computeBoundingBox();
      if (fontObject.align != "center") {
        geom.applyMatrix(new Matrix4().makeTranslation(texture.width / 2, 0, 0));
      }
      while (_this.group.children.length) {
        _this.group.remove(_this.group.children[0]);
      }
      _this.text.createMesh(geom, texture);
      _this.add(_this.text.group);
      return _this.text;
    });
  }
  function createText(text, fontObject) {
    if ((fontObject.localize || _input.forceLocalize) && Text3D.missingChars(text, fontObject)) {
      return overrideLocalize(text, fontObject);
    }
    ($text = $glText(text, null, null, fontObject)).enable3D(_config.get("anchor2D"));
    GLUIUtils.setRetinaMode($text, _config.get("renderRetina"), _this);
    $text.text.onCreateShader = shader => {
      let shaderName = _input.get("shader");
      if (shaderName) {
        if (shader.fragmentShader?.length) {
          shader.fragmentShader = shader.fragmentShader.split("void main")[0] + "\n" + Shaders.getShader(shaderName + ".fs");
        }
        shader.customCompile = shaderName;
      }
      $text.text3d = _this;
      if (window[shaderName]) {
        _this.shaderClass = _this.parent.initClass(window[shaderName], $text, shader, _group, _input);
        ShaderUIL.add(shader, _group).setLabel("Shader");
      }
    };
    _this.text = $text;
    let setText = $text.setText.bind($text);
    $text.setText = function (text, obj) {
      if (obj) {
        for (let key in obj) {
          _fontObject[key] = obj[key];
        }
      }
      _fontObject.text = text;
      setText(text, _fontObject);
      _this.events.fire(Events.UPDATE);
      defer(setUniforms);
    };
    $text.loaded().then(_ => {
      if (!$text) {
        return;
      }
      _this.shader = $text.mesh.shader;
      _this.shader.addUniforms({
        uTransition: {
          value: 1,
          ignoreUIL: true
        },
        uOpacity: {
          value: 1,
          ignoreUIL: true
        },
        uTranslate: {
          value: _this.translate
        },
        uRotate: {
          value: _this.rotate
        },
        uWordCount: {
          value: 0,
          ignoreUIL: true
        },
        uLetterCount: {
          value: 0,
          ignoreUIL: true
        },
        uLineCount: {
          value: 0,
          ignoreUIL: true
        },
        uByWord: {
          value: 0,
          ignoreUIL: true
        },
        uByLine: {
          value: 0,
          ignoreUIL: true
        },
        uMouse: {
          value: _mouse,
          ignoreUIL: true
        },
        uPadding: {
          value: 0.3,
          ignoreUIL: true
        },
        uScrollDelta: {
          value: 0,
          ignoreUIL: true
        },
        uBoundingMin: {
          value: new Vector3().copy($text.dimensions.min),
          ignoreUIL: true
        },
        uBoundingMax: {
          value: new Vector3().copy($text.dimensions.max),
          ignoreUIL: true
        }
      });
      MouseFluid.instance().applyTo(_this.shader);
      let scroll = Scroll.createUnlimited();
      _this.startRender(_ => {
        _this.shader.uniforms.uScrollDelta.value = Math.lerp(scroll.delta.y * 0.1, _this.shader.uniforms.uScrollDelta.value, 0.05);
      });
      if (Text3D.onCreateShader) {
        Text3D.onCreateShader(_this.shader);
      }
    });
    setUniforms();
  }
  async function setUniforms() {
    await _this.wait(_this, "shader");
    await $text.loaded();
    if (_input && _input.get) {
      let depthWrite = _input.get("depthWrite");
      let depthTest = _input.get("depthTest");
      if (typeof depthWrite == "boolean") {
        $text.mesh.shader.depthWrite = depthWrite;
      }
      if (typeof depthTest == "boolean") {
        $text.mesh.shader.depthTest = depthTest;
      }
      let blending = _input.get("blending");
      if (blending) {
        $text.mesh.shader.blending = blending;
      }
    }
    _this.shader.set("uWordCount", $text.mesh.geometry.wordCount);
    _this.shader.set("uLetterCount", $text.mesh.geometry.letterCount);
    _this.shader.set("uLineCount", $text.mesh.geometry.lineCount);
    _this.shader.set("uBoundingMin", new Vector3().copy($text.dimensions.min));
    _this.shader.set("uBoundingMax", new Vector3().copy($text.dimensions.max));
  }
  _this.wildcard = _input.get("wildcard");
  (async function () {
    _this.group.text = _this;
    initUIL();
    initText();
    if (Text3D.onCreate) {
      Text3D.onCreate(_this);
    }
    _this.startRender(_ => {
      _mouse.lerp(Mouse.normal, 0.2);
    });
  })();
  this.get("fontObject", _ => _fontObject);
  this.setProperties = function (obj) {
    obj = {
      ..._fontObject,
      ...obj
    };
    if ($text) {
      $text.setText(obj.text, obj);
      setUniforms();
    } else {
      createText(obj.text, obj);
    }
    return _this.text.loaded();
  };
  this.setPropertiesCheck = function (obj, force) {
    let applyProperties = false;
    for (const key in obj) {
      if (_fontObject[key] !== obj[key]) {
        applyProperties = true;
        _fontObject[key] = obj[key];
      }
    }
    if (applyProperties || force) {
      return _this.setProperties();
    } else {
      return Promise.resolve();
    }
  };
  this.setText = function (text) {
    _fontObject.text = text;
    if ($text) {
      if (_fontObject.localize && Text3D.missingChars(text, _fontObject)) {
        _this.group.remove($text.group);
        _this.shader = undefined;
        $text = null;
        createText(text, _fontObject);
        return;
      }
      $text.setText(text);
      setUniforms();
      if ($text.mesh) {
        $text.mesh.onBeforeRender();
        $text.mesh.updateMatrixWorld(true);
      }
    } else {
      createText(text, _fontObject);
    }
  };
  this.setColor = function (color) {
    _fontObject.color = color;
    if (_this.text) {
      _this.text.setColor(color);
    }
  };
  this.set("animateByWord", async bool => {
    if (!_this.localized) {
      await _this.wait(_this, "shader");
      _this.shader.set("uByWord", bool ? 1 : 0);
    }
  });
  this.set("animateByLine", async bool => {
    if (!_this.localized) {
      await _this.wait(_this, "shader");
      _this.shader.set("uByLine", bool ? 1 : 0);
    }
  });
  this.set("animationPadding", async p => {
    if (!_this.localized) {
      await _this.wait(_this, "shader");
      _this.shader.set("uPadding", p);
    }
  });
  this.set("transition", async v => {
    if (_this.localized) {
      return _this.text.alpha = v;
    }
    await _this.wait(_this, "shader");
    _this.shader.set("uTransition", v);
  });
  this.tween = async function (val, time, ease, delay) {
    if (_this.localized) {
      return _this.text.tween(val, time, ease, delay);
    } else {
      await _this.wait(_this, "shader");
      return _this.shader.tween("uTransition", val, time, ease, delay);
    }
  };
  this.upload = function () {
    if ($text) {
      $text.upload();
    }
  };
  this.ready = function () {
    return _this.wait(_this, "shader");
  };
  this.set("renderOrder", v => {
    if ($text) {
      $text.setZ(v);
      $text.seoSortOrder = v;
    }
  });
  this.getDimensions = async _ => {
    await $text.loaded();
    await $text.text.ready();
    return $text.dimensions;
  };
}, _ => {
  var _projection;
  Text3D.missingChars = function () {
    return false;
  };
  Text3D.measureScreen = async function ($text, camera = World.CAMERA, z = 0) {
    _projection ||= new ScreenProjection(World.CAMERA);
    if ($text instanceof Text3D) {
      $text = $text.text;
    }
    await $text.loaded();
    $text.mesh.onBeforeRender();
    $text.mesh.updateMatrixWorld(true);
    await defer();
    _projection.camera = camera;
    let bb = new Box3();
    bb.setFromObject($text.mesh);
    bb.min.z = bb.max.z = z;
    let min = _projection.project(bb.min).clone();
    let max = _projection.project(bb.max).clone();
    return {
      width: Math.abs(min.x - max.x),
      height: Math.abs(min.y - max.y)
    };
  };
});
Class(function UI3D(_name = "") {
  Inherit(this, Component);
  const _this = this;
  const _rtSize = new Vector2();
  const _captureUnitSize = new Vector2();
  this.create = function (width = 512, height = 512, dpr, data) {
    _rtSize.set(width, height);
    _captureUnitSize.set(width > height ? 1 : width / height, width > height ? height / width : 1);
    if (typeof dpr != "number") {
      data = dpr;
      dpr = undefined;
    }
    if (data) {
      _this.layout = _this.initClass(StageLayout, Utils.getConstructorName(_this) + _name, {
        glui: true,
        data: data,
        noGraph: !_this.isPlayground()
      });
      _this.root = _this.layout.element;
      _this.capture = _this.initClass(StageLayoutCapture, _this.layout, width, height, UI3D.getRTPool(width, height, dpr));
    } else {
      _this.capture = _this.initClass(GLUITexture, width, height, UI3D.getRTPool(width, height, dpr));
      _this.root = _this.capture.root;
    }
    _this.root.capture = _this.capture;
    _this.$gluiObject = $gl(_captureUnitSize.x, _captureUnitSize.y, _this.capture);
    _this.capture.object3d = _this.$gluiObject;
  };
  this.setSize = function (size) {
    const fillRatio = new Vector2().copy(size).divide(_rtSize);
    fillRatio.divideScalar(Math.max(fillRatio.x, fillRatio.y, 1));
    _captureUnitSize.set(size.x > size.y ? 1 : size.x / size.y, size.x > size.y ? size.y / size.x : 1);
    _captureUnitSize.multiplyScalar(Math.max(fillRatio.x, fillRatio.y));
    _this.capture.setSize(size.x, size.y);
    _this.$gluiObject.size(_captureUnitSize.x, _captureUnitSize.y);
  };
  this.useShader = function (shader) {
    _this.$gluiObject.useShader(shader);
  };
  this.ready = function () {
    return _this.wait(_this, "isReady");
  };
  this.hide = function () {
    _this.capture.visible = false;
    _this.capture.enabled = false;
    _this.capture.scene.visible = false;
    _this.$gluiObject.hide();
    _this.capture.mouseEnabled = false;
  };
  this.show = function () {
    _this.capture.visible = true;
    _this.capture.enabled = true;
    _this.capture.scene.visible = true;
    _this.$gluiObject.show();
    _this.capture.mouseEnabled = true;
  };
  this.linkMesh = function (mesh, test) {
    _this.hide();
    _this.startRender(_ => {
      let drawing = mesh._drawing;
      if (drawing && test) {
        drawing = test();
      }
      if (drawing) {
        if (!_this.flag("drawing")) {
          _this.flag("drawing", true);
          _this.show();
        }
      } else if (_this.flag("drawing")) {
        _this.flag("drawing", false);
        _this.hide();
      }
    }, 24);
  };
  if (typeof _name == "object" && _name.isAppState) {
    let props = _name;
    _name = props.name;
    if (props.dpr == null) {
      props.dpr = 1;
    }
    if (props.width && props.height) {
      this.create(props.width, props.height, props.dpr, props.data);
    }
  }
}, _ => {
  var _pools = {};
  UI3D.getRTPool = function (width, height, dpr = World.DPR) {
    let key = width + " " + height;
    if (!_pools[key]) {
      _pools[key] = RTPool.instance().clone(Texture.UNSIGNED_BYTE, 3, Texture.RGBAFormat);
      _pools[key].setSize(width * dpr, height * dpr);
    }
    return _pools[key];
  };
  UI3D.findStageLayoutCapture = function (p) {
    while (p) {
      if (p.capture) {
        return p.capture;
      }
      p = p.parent;
    }
  };
});
Class(function UI3DLayer(_input, _group, _id) {
  Inherit(this, Object3D);
  const _this = this;
  var _config;
  var _obj;
  function completeShader(shader) {
    let transparent = _input.get("transparent");
    let depthWrite = _input.get("depthWrite");
    let depthTest = _input.get("depthTest");
    let blending = _input.get("blending");
    let castShadow = _input.get("castShadow");
    let side = _input.get("side");
    let receiveShadow = _input.get("receiveShadow");
    let renderOrder = _input.getNumber("renderOrder");
    if (typeof depthWrite == "boolean") {
      shader.depthWrite = shader.mesh.depthWrite = depthWrite;
    }
    if (typeof depthTest == "boolean") {
      shader.depthTest = shader.mesh.depthTest = depthTest;
    }
    if (typeof transparent == "boolean") {
      shader.transparent = transparent;
    }
    if (typeof castShadow == "boolean") {
      shader.mesh.castShadow = castShadow;
    }
    if (typeof receiveShadow == "boolean") {
      shader.receiveShadow = receiveShadow;
    }
    if (typeof renderOrder == "number") {
      shader.mesh.renderOrder = renderOrder;
    }
    if (blending) {
      shader.blending = blending;
    }
    if (side) {
      shader.side = side;
    }
  }
  (function () {
    _config = InputUIL.create(_input.prefix + "ui3d", _group);
    _config.add("class");
    _config.add("visibilityTest");
    _config.addToggle("retina");
    _config.setLabel("Config");
    let testString = _config.get("visibilityTest");
    if (testString && testString.length && !eval(testString)) {
      return;
    }
    let className = _config.get("class");
    if (!className || _input.get("visible") == 0) {
      return;
    }
    let wildcard = _input.get("wildcard");
    if (!window[className]) {
      throw `UI3DLayer :: ${className} doesn't exist!`;
    }
    let obj = _this.initClass(window[className], {
      data: wildcard,
      uil: {
        input: _input,
        group: _group,
        id: _id
      }
    });
    if (!obj.$gluiObject) {
      throw `UI3DLayer :: ${className} not instance of UI3D (or create() hasn't been called)`;
    }
    completeShader(obj.$gluiObject.shader);
    GLUIUtils.setRetinaMode(obj.$gluiObject, _config.get("retina") || UI3DLayer.overrideRetina, _this);
    if (GLUIUtils.isRetinaMode(obj.$gluiObject)) {
      _this.flag("retina", true);
    } else {
      obj.$gluiObject.enable3D();
    }
    _obj = obj;
  })();
  _this.getObject = function () {
    return _obj;
  };
  this.onDestroy = function () {
    if (_this.flag("retina")) {
      GLUI.Scene.remove(_obj.$gluiObject);
    }
  };
  _this.get("renderOrder", () => _obj?.$gluiObject.shader.mesh.renderOrder);
  _this.set("renderOrder", renderOrder => {
    if (_obj) {
      _obj.$gluiObject.shader.mesh.renderOrder = renderOrder;
    }
  });
});
Class(function UIL() {
  Inherit(this, Component);
  const _this = this;
  let _style;
  let $el;
  let _ui = {};
  Hydra.ready(async _ => {
    await UILStorage.ready();
    if (!Utils.query("editMode") && (!Hydra.LOCAL || !window.Platform || !window.Platform.isDreamPlatform || !Utils.query("uil")) && (!Hydra.LOCAL || Device.mobile || window._BUILT_ || !Utils.query("uil") && !Device.detect("hydra"))) {
      return function doNotLoad() {
        if (Hydra.LOCAL && UILSocket.remoteUIL) {
          _this.sidebar = _this.global = new UILPanel({
            title: "null"
          });
        }
      }();
    }
    (async function init() {
      (function initContainer() {
        $el = $("UIL");
        $el.css({
          position: "fixed",
          contain: "strict",
          top: 0
        }).size("100%", "100%").mouseEnabled(false);
        document.body.insertAdjacentElement("beforeend", $el.div);
        $el.setZ(100000);
      })();
      (function initStyle() {
        let initial = "\n.UIL {\n  /********** Range Input Styles **********/\n  /*Range Reset*/\n  /* Removes default focus */\n  /***** Chrome, Safari, Opera and Edge Chromium styles *****/\n  /* slider track */\n  /* slider thumb */\n  /******** Firefox styles ********/\n  /* slider track */\n  /* slider thumb */\n}\n.UIL {\n  --color-black: #000000;\n  --color-white: #ffffff;\n  --color-neutral-0: var(--color-black);\n  --color-neutral-10: #161616;\n  --color-neutral-20: #272727;\n  --color-neutral-30: #303030;\n  --color-neutral-40: #363636;\n  --color-neutral-70: #737373;\n  --color-neutral-80: #8b8c8a;\n  --color-neutral-90: #cccccc;\n  --color-neutral-100: var(--color-white);\n  --color-accent-50: #1a6dea;\n  --color-accent-60: #3787ff;\n  --color-accent-80: #79aeff;\n  --color-error-60: #e64040;\n  --color-error: var(--color-error-60);\n  --color-highlight: var(--color-accent-50);\n  --color-hightlight-light: var(--color-accent-60);\n  --color-highlight-transparent: rgba(26, 109, 234, 0.24);\n  --font-color-base: var(--color-white);\n  --font-color-highlight: var(--color-accent-80);\n  --color-action: var(--color-highlight);\n  --color-action--alt: var(--color-hightlight-light);\n  --color-action--contrast: var(--color-white);\n  --color-action--disabled: var(--color-neutral-70);\n  --color-icon-default: var(--color-neutral-70);\n  --color-divider-main: var(--color-neutral-40);\n  --panel-background-color: var(--color-neutral-10);\n  --font-primary: \"Manrope\", Helvetica Neue, Helvetica, sans-serif;\n  --font-secondary: var(--font-primary);\n  --font-tertiary: Courier New, Courier, Lucida Sans Typewriter,\n    Lucida Typewriter, monospace;\n  --font-size-base: 12px;\n  --font-family: var(--font-primary);\n  --label1: normal 400 10px/120% var(--font-primary);\n  --label2: normal 400 11px/130% var(--font-primary);\n  --label3: normal 400 12px/130% var(--font-primary);\n  --label3-semi: normal 600 11px/130% var(--font-primary);\n  --label3-bold: normal 700 11px/130% var(--font-primary);\n  --label4-medium: 500 12px/15px var(--font-primary);\n  --line-height: 1.3;\n  --border-radius: 8px;\n  --spacing: 10px;\n  --spacing-small: 8px;\n  --border-width: 1px;\n  --border: var(--border-width) solid var(--color-neutral-40);\n  --focus-outline-width: 1px;\n  --focus-outline-offset: 0;\n  --focus-outline: var(--focus-outline-width) solid var(--color-action);\n  --duration: 300ms;\n  --timing: ease-out;\n}\n.UIL *,\n.UIL :after,\n.UIL :before {\n  background-repeat: no-repeat;\n  box-sizing: inherit;\n}\n.UIL :after,\n.UIL :before {\n  text-decoration: inherit;\n  vertical-align: inherit;\n}\n.UIL hr {\n  color: inherit;\n  height: 0;\n  overflow: visible;\n}\n.UIL details,\n.UIL main {\n  display: block;\n}\n.UIL summary {\n  display: list-item;\n}\n.UIL small {\n  font-size: 80%;\n}\n.UIL ul,\n.UIL ol {\n  list-style: none;\n  padding-left: 0;\n}\n.UIL [hidden] {\n  display: none;\n}\n.UIL abbr[title] {\n  border-bottom: none;\n  text-decoration: underline;\n  -webkit-text-decoration: underline dotted;\n          text-decoration: underline dotted;\n}\n.UIL a {\n  background-color: transparent;\n}\n.UIL a:active,\n.UIL a:hover {\n  outline-width: 0;\n}\n.UIL code,\n.UIL kbd,\n.UIL pre,\n.UIL samp {\n  font-family: monospace, monospace;\n}\n.UIL pre {\n  font-size: 1em;\n}\n.UIL b,\n.UIL strong {\n  font-weight: bolder;\n}\n.UIL sub,\n.UIL sup {\n  font-size: 75%;\n  line-height: 0;\n  position: relative;\n  vertical-align: baseline;\n}\n.UIL sub {\n  bottom: -0.25em;\n}\n.UIL sup {\n  top: -0.5em;\n}\n.UIL table {\n  border-color: inherit;\n  text-indent: 0;\n}\n.UIL iframe {\n  border-style: none;\n}\n.UIL [type=number]::-webkit-inner-spin-button,\n.UIL [type=number]::-webkit-outer-spin-button {\n  height: var(--spacing);\n  position: absolute;\n  right: 0;\n  top: 50%;\n  -webkit-transform: translateY(-50%);\n          transform: translateY(-50%);\n}\n.UIL [type=search] {\n  -webkit-appearance: textfield;\n  outline-offset: -2px;\n}\n.UIL [type=search]::-webkit-search-decoration {\n  -webkit-appearance: none;\n}\n.UIL textarea {\n  overflow: auto;\n  resize: vertical;\n}\n.UIL optgroup {\n  font-weight: 700;\n}\n.UIL button {\n  overflow: visible;\n}\n.UIL button,\n.UIL select {\n  text-transform: none;\n}\n.UIL [role=button],\n.UIL [type=button],\n.UIL [type=reset],\n.UIL [type=submit],\n.UIL button {\n  cursor: pointer;\n}\n.UIL [type=button]::-moz-focus-inner,\n.UIL [type=reset]::-moz-focus-inner,\n.UIL [type=submit]::-moz-focus-inner,\n.UIL button::-moz-focus-inner {\n  border-style: none;\n  padding: 0;\n}\n.UIL [type=button]::-moz-focus-inner,\n.UIL [type=reset]::-moz-focus-inner,\n.UIL [type=submit]::-moz-focus-inner,\n.UIL button:-moz-focusring {\n  outline: 1px dotted ButtonText;\n}\n.UIL [type=reset],\n.UIL [type=submit],\n.UIL button,\n.UIL html [type=button] {\n  -webkit-appearance: button;\n}\n.UIL a:focus,\n.UIL button:focus,\n.UIL input:focus,\n.UIL select:focus,\n.UIL textarea:focus {\n  outline-width: 0;\n}\n.UIL select {\n  -moz-appearance: none;\n  -webkit-appearance: none;\n}\n.UIL select::-ms-expand {\n  display: none;\n}\n.UIL select::-ms-value {\n  color: currentColor;\n}\n.UIL legend {\n  border: 0;\n  color: inherit;\n  display: table;\n  max-width: 100%;\n  white-space: normal;\n}\n.UIL ::-webkit-file-upload-button {\n  -webkit-appearance: button;\n  color: inherit;\n  font: inherit;\n}\n.UIL [disabled] {\n  cursor: default;\n}\n.UIL img {\n  border-style: none;\n}\n.UIL progress {\n  vertical-align: baseline;\n}\n.UIL [aria-busy=true] {\n  cursor: progress;\n}\n.UIL [aria-controls] {\n  cursor: pointer;\n}\n.UIL [aria-disabled=true] {\n  cursor: default;\n}\n.UIL button,\n.UIL [type=button],\n.UIL [type=reset],\n.UIL [type=submit] {\n  -webkit-appearance: none;\n          appearance: none;\n  background-color: transparent;\n  border: var(--border);\n  border-color: var(--color-white);\n  border-radius: calc(var(--border-radius) * 1.5);\n  color: var(--color-action) --contrast;\n  cursor: pointer;\n  display: inline-block;\n  font: var(--label4-medium);\n  padding: calc(var(--spacing-small) * 1.5) calc(var(--spacing) * 2);\n  text-align: center;\n  text-decoration: none;\n  transition: background-color var(--duration) var(--timing);\n  -webkit-user-select: none;\n      -ms-user-select: none;\n          user-select: none;\n  vertical-align: middle;\n  white-space: nowrap;\n}\n.UIL button:hover,\n.UIL [type=button]:hover,\n.UIL [type=reset]:hover,\n.UIL [type=submit]:hover {\n  background-color: var(--color-action);\n  border-color: var(--color-action);\n}\n.UIL button:focus,\n.UIL [type=button]:focus,\n.UIL [type=reset]:focus,\n.UIL [type=submit]:focus {\n  outline: var(--focus-outline);\n  outline-offset: var(--focus-outline-offset);\n}\n.UIL button:disabled,\n.UIL [type=button]:disabled,\n.UIL [type=reset]:disabled,\n.UIL [type=submit]:disabled {\n  cursor: not-allowed;\n  opacity: 0.5;\n}\n.UIL button.solid,\n.UIL [type=button].solid,\n.UIL [type=reset].solid,\n.UIL [type=submit].solid {\n  background-color: var(--color-action);\n  border-color: var(--color-action);\n}\n.UIL button.solid:hover,\n.UIL [type=button].solid:hover,\n.UIL [type=reset].solid:hover,\n.UIL [type=submit].solid:hover {\n  background-color: transparent;\n  border-color: var(--color-white);\n}\n.UIL button.small,\n.UIL [type=button].small,\n.UIL [type=reset].small,\n.UIL [type=submit].small {\n  border-radius: var(--border-radius);\n  font: var(--label1);\n  padding: calc(var(--spacing) / 2) var(--spacing);\n}\n.UIL {\n  --form-box-shadow: inset 0 --border-width 0.1875rem rgba(#000, 0.06);\n  --form-box-shadow-focus: var(--form-box-shadow),\n    0 0 0.3125rem var(--color-action);\n  --form-group-width: 256px;\n  --form-content-max-width: 180px;\n}\n.UIL fieldset {\n  background-color: transparent;\n  border: 0;\n  margin: 0;\n  padding: 0;\n}\n.UIL legend {\n  font-weight: 600;\n  margin-bottom: var(--spacing-small);\n  padding: 0;\n}\n.UIL .form-group {\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  gap: var(--spacing-small);\n  width: 100%;\n}\n.UIL .form-group > label,\n.UIL .form-group > .label {\n  word-wrap: break-word;\n  -webkit-hyphens: auto;\n      -ms-hyphens: auto;\n          hyphens: auto;\n  white-space: normal;\n  padding-left: 5px;\n  max-width: calc( (var(--form-group-width) - var(--form-content-max-width) - var(--spacing-small)) * 1.5 );\n}\n.UIL .form-group > *:last-child {\n  width: 100%;\n  max-width: var(--form-content-max-width);\n}\n.UIL .label,\n.UIL label {\n  display: block;\n  font: var(--label2);\n  margin-bottom: 0;\n}\n.UIL input,\n.UIL select,\n.UIL textarea {\n  display: block;\n  font-family: var(--font-family);\n}\n.UIL select {\n  background-color: transparent;\n  border: none;\n  padding-right: calc(var(--spacing) * 2);\n  margin: 0;\n}\n.UIL .select-wrapper {\n  width: 100%;\n}\n.UIL select,\n.UIL [type=color],\n.UIL [type=date],\n.UIL [type=datetime],\n.UIL [type=datetime-local],\n.UIL [type=email],\n.UIL [type=month],\n.UIL [type=number],\n.UIL [type=password],\n.UIL [type=search],\n.UIL [type=tel],\n.UIL [type=text]:not(.no-style),\n.UIL [type=time],\n.UIL [type=url],\n.UIL [type=week],\n.UIL input:not([type]),\n.UIL textarea {\n  -webkit-appearance: none;\n          appearance: none;\n  background-color: var(--color-black);\n  border: var(--border);\n  border-radius: var(--border-radius);\n  box-shadow: var(--form-box-shadow);\n  box-sizing: border-box;\n  color: var(--font-color-highlight);\n  font: var(--label2);\n  margin-bottom: 0;\n  padding: var(--spacing-small);\n  transition: border-color var(--duration) var(--timing);\n  width: 100%;\n  position: relative;\n}\n.UIL select:focus,\n.UIL [type=color]:focus,\n.UIL [type=date]:focus,\n.UIL [type=datetime]:focus,\n.UIL [type=datetime-local]:focus,\n.UIL [type=email]:focus,\n.UIL [type=month]:focus,\n.UIL [type=number]:focus,\n.UIL [type=password]:focus,\n.UIL [type=search]:focus,\n.UIL [type=tel]:focus,\n.UIL [type=text]:focus:not(.no-style),\n.UIL [type=time]:focus,\n.UIL [type=url]:focus,\n.UIL [type=week]:focus,\n.UIL input:not([type]):focus,\n.UIL textarea:focus {\n  box-shadow: var(--form-box-shadow-focus);\n}\n.UIL select:disabled,\n.UIL [type=color]:disabled,\n.UIL [type=date]:disabled,\n.UIL [type=datetime]:disabled,\n.UIL [type=datetime-local]:disabled,\n.UIL [type=email]:disabled,\n.UIL [type=month]:disabled,\n.UIL [type=number]:disabled,\n.UIL [type=password]:disabled,\n.UIL [type=search]:disabled,\n.UIL [type=tel]:disabled,\n.UIL [type=text]:disabled,\n.UIL [type=time]:disabled,\n.UIL [type=url]:disabled,\n.UIL [type=week]:disabled,\n.UIL input:not([type]):disabled,\n.UIL textarea:disabled {\n  cursor: not-allowed;\n}\n.UIL select:disabled:hover,\n.UIL [type=color]:disabled:hover,\n.UIL [type=date]:disabled:hover,\n.UIL [type=datetime]:disabled:hover,\n.UIL [type=datetime-local]:disabled:hover,\n.UIL [type=email]:disabled:hover,\n.UIL [type=month]:disabled:hover,\n.UIL [type=number]:disabled:hover,\n.UIL [type=password]:disabled:hover,\n.UIL [type=search]:disabled:hover,\n.UIL [type=tel]:disabled:hover,\n.UIL [type=text]:disabled:hover,\n.UIL [type=time]:disabled:hover,\n.UIL [type=url]:disabled:hover,\n.UIL [type=week]:disabled:hover,\n.UIL input:not([type]):disabled:hover,\n.UIL textarea:disabled:hover {\n  border: var(--border);\n}\n.UIL select::-webkit-input-placeholder, .UIL [type=color]::-webkit-input-placeholder, .UIL [type=date]::-webkit-input-placeholder, .UIL [type=datetime]::-webkit-input-placeholder, .UIL [type=datetime-local]::-webkit-input-placeholder, .UIL [type=email]::-webkit-input-placeholder, .UIL [type=month]::-webkit-input-placeholder, .UIL [type=number]::-webkit-input-placeholder, .UIL [type=password]::-webkit-input-placeholder, .UIL [type=search]::-webkit-input-placeholder, .UIL [type=tel]::-webkit-input-placeholder, .UIL [type=text]::-webkit-input-placeholder, .UIL [type=time]::-webkit-input-placeholder, .UIL [type=url]::-webkit-input-placeholder, .UIL [type=week]::-webkit-input-placeholder, .UIL input:not([type])::-webkit-input-placeholder, .UIL textarea::-webkit-input-placeholder {\n  color: var(--font-color-base);\n  opacity: 0.25;\n}\n.UIL select:-ms-input-placeholder, .UIL [type=color]:-ms-input-placeholder, .UIL [type=date]:-ms-input-placeholder, .UIL [type=datetime]:-ms-input-placeholder, .UIL [type=datetime-local]:-ms-input-placeholder, .UIL [type=email]:-ms-input-placeholder, .UIL [type=month]:-ms-input-placeholder, .UIL [type=number]:-ms-input-placeholder, .UIL [type=password]:-ms-input-placeholder, .UIL [type=search]:-ms-input-placeholder, .UIL [type=tel]:-ms-input-placeholder, .UIL [type=text]:-ms-input-placeholder, .UIL [type=time]:-ms-input-placeholder, .UIL [type=url]:-ms-input-placeholder, .UIL [type=week]:-ms-input-placeholder, .UIL input:not([type]):-ms-input-placeholder, .UIL textarea:-ms-input-placeholder {\n  color: var(--font-color-base);\n  opacity: 0.25;\n}\n.UIL select::-ms-input-placeholder, .UIL [type=color]::-ms-input-placeholder, .UIL [type=date]::-ms-input-placeholder, .UIL [type=datetime]::-ms-input-placeholder, .UIL [type=datetime-local]::-ms-input-placeholder, .UIL [type=email]::-ms-input-placeholder, .UIL [type=month]::-ms-input-placeholder, .UIL [type=number]::-ms-input-placeholder, .UIL [type=password]::-ms-input-placeholder, .UIL [type=search]::-ms-input-placeholder, .UIL [type=tel]::-ms-input-placeholder, .UIL [type=text]::-ms-input-placeholder, .UIL [type=time]::-ms-input-placeholder, .UIL [type=url]::-ms-input-placeholder, .UIL [type=week]::-ms-input-placeholder, .UIL input:not([type])::-ms-input-placeholder, .UIL textarea::-ms-input-placeholder {\n  color: var(--font-color-base);\n  opacity: 0.25;\n}\n.UIL select::placeholder,\n.UIL [type=color]::placeholder,\n.UIL [type=date]::placeholder,\n.UIL [type=datetime]::placeholder,\n.UIL [type=datetime-local]::placeholder,\n.UIL [type=email]::placeholder,\n.UIL [type=month]::placeholder,\n.UIL [type=number]::placeholder,\n.UIL [type=password]::placeholder,\n.UIL [type=search]::placeholder,\n.UIL [type=tel]::placeholder,\n.UIL [type=text]::placeholder,\n.UIL [type=time]::placeholder,\n.UIL [type=url]::placeholder,\n.UIL [type=week]::placeholder,\n.UIL input:not([type])::placeholder,\n.UIL textarea::placeholder {\n  color: var(--font-color-base);\n  opacity: 0.25;\n}\n.UIL [type=search] {\n  -webkit-appearance: textfield;\n}\n.UIL textarea {\n  resize: vertical;\n}\n.UIL [type=file] {\n  width: 100%;\n}\n.UIL select {\n  width: 100%;\n}\n.UIL input:focus-visible:not(.no-style),\n.UIL textarea:focus-visible,\n.UIL select:focus-visible {\n  outline: var(--focus-outline);\n  outline-offset: var(--focus-outline-offset);\n}\n.UIL input[type=checkbox]:not(.regular-checkbox),\n.UIL input[type=radio] {\n  height: 0;\n  width: 0;\n  visibility: visible;\n  margin: 0;\n}\n.UIL input[type=checkbox]:not(.regular-checkbox) + label,\n.UIL input[type=radio] + label {\n  cursor: pointer;\n  border: var(--border);\n  text-indent: -9999px;\n  width: 44px;\n  height: 28px;\n  background: var(--color-black);\n  display: block;\n  border-radius: 28px;\n  position: relative;\n}\n.UIL input[type=checkbox]:not(.regular-checkbox) + label:after,\n.UIL input[type=radio] + label:after {\n  content: \"\";\n  position: absolute;\n  top: 8px;\n  left: 8px;\n  width: 12px;\n  height: 12px;\n  background-color: var(--color-action--disabled);\n  border-radius: 12px;\n  transition: 0.3s;\n}\n.UIL input[type=checkbox]:not(.regular-checkbox):checked + label,\n.UIL input[type=radio]:checked + label {\n  background: var(--color-action);\n}\n.UIL input[type=checkbox]:not(.regular-checkbox):checked + label:after,\n.UIL input[type=radio]:checked + label:after {\n  background-color: var(--color-white);\n}\n.UIL input[type=checkbox]:not(.regular-checkbox):checked + label:after,\n.UIL input[type=radio]:checked + label:after {\n  left: calc(100% - 8px);\n  -webkit-transform: translateX(-100%);\n          transform: translateX(-100%);\n}\n.UIL input[type=checkbox]:not(.regular-checkbox) + label:active:after,\n.UIL input[type=radio] + label:active:after {\n  width: 16px;\n}\n.UIL input[type=checkbox]:not(.regular-checkbox):focus-visible,\n.UIL input[type=radio]:focus-visible {\n  outline: none;\n  border: none;\n}\n.UIL input[type=checkbox]:not(.regular-checkbox):focus-visible + label,\n.UIL input[type=checkbox]:not(.regular-checkbox):focus-visible + .label,\n.UIL input[type=radio]:focus-visible + label,\n.UIL input[type=radio]:focus-visible + .label {\n  border: var(--border);\n  border-color: var(--color-action);\n}\n.UIL input[type=checkbox]:not(.regular-checkbox):focus-visible:checked + label,\n.UIL input[type=checkbox]:not(.regular-checkbox):focus-visible:checked + .label,\n.UIL input[type=radio]:focus-visible:checked + label,\n.UIL input[type=radio]:focus-visible:checked + .label {\n  border: var(--border);\n  border-color: var(--color-white);\n}\n.UIL .checkbox-control {\n  display: flex;\n  gap: calc(var(--spacing-small) / 2);\n  align-items: center;\n  line-height: 1;\n}\n.UIL .regular-checkbox {\n  -webkit-appearance: none;\n          appearance: none;\n  background-color: var(--color-black);\n  margin: 0;\n  width: 20px;\n  height: 20px;\n  max-width: 20px;\n  min-width: 20px;\n  color: currentColor;\n  border: var(--border);\n  border-radius: calc(var(--border-radius) / 2);\n  -webkit-transform: translateY(-0.075em);\n          transform: translateY(-0.075em);\n  display: flex;\n  justify-content: center;\n  align-items: center;\n}\n.UIL .regular-checkbox:before {\n  border-radius: calc(var(--border-radius) / 4);\n  content: \"\";\n  width: calc(20px / 2);\n  height: calc(20px / 2);\n  -webkit-transform: scale(0);\n          transform: scale(0);\n  transition: 120ms -webkit-transform ease-in-out;\n  transition: 120ms transform ease-in-out;\n  transition: 120ms transform ease-in-out, 120ms -webkit-transform ease-in-out;\n  box-shadow: inset 1em 1em var(--color-action);\n}\n.UIL .regular-checkbox:checked::before {\n  -webkit-transform: scale(1);\n          transform: scale(1);\n}\n.UIL {\n  box-sizing: border-box;\n  scroll-behavior: smooth;\n}\n.UIL *,\n.UIL *::before,\n.UIL *::after {\n  box-sizing: inherit;\n}\n.UIL figure {\n  margin: 0;\n}\n.UIL img,\n.UIL picture {\n  display: block;\n  margin: 0;\n  max-width: 100%;\n}\n.UIL {\n  color: var(--font-color-base);\n  font-family: var(--font-family);\n  font-size: var(--font-size-base);\n  line-height: var(--line-height);\n  letter-spacing: 0.01em;\n}\n.UIL ::selection {\n  background-color: var(--color-action);\n  color: var(--color-action--contrast);\n}\n.UIL p {\n  margin: 0 0 var(--spacing-small);\n  overflow-wrap: break-word;\n  -webkit-hyphens: auto;\n      -ms-hyphens: auto;\n          hyphens: auto;\n}\n.UIL a {\n  -webkit-text-decoration-skip: ink;\n          text-decoration-skip-ink: auto;\n  transition: color var(--duration) var(--timing);\n}\n.UIL a:focus {\n  outline: var(--focus-outline);\n  outline-offset: var(--focus-outline-offset);\n}\n.UIL hr {\n  border-bottom: var(--border);\n  border-left: 0;\n  border-right: 0;\n  border-top: 0;\n  margin: var(--spacing) 0;\n}\n.UIL .color-selector {\n  background-color: var(--color-black);\n  border: var(--border);\n  border-radius: var(--border-radius);\n  box-shadow: var(--form-box-shadow);\n  color: var(--font-color-highlight);\n  font: var(--label2);\n  margin-bottom: 0;\n  padding: var(--spacing-small);\n  transition: border-color var(--duration) var(--timing);\n  width: 100%;\n  position: relative;\n  display: flex;\n  gap: var(--spacing-small);\n  align-items: center;\n}\n.UIL .color-selector:has(input:focus-visible) {\n  outline: var(--focus-outline);\n  outline-offset: var(--focus-outline-offset);\n}\n.UIL .color-selector .color-chip {\n  width: 20px;\n  height: 16px;\n  border-radius: calc(var(--border-radius) / 2);\n  border: var(--border);\n}\n.UIL .color-selector .color-text {\n  text-transform: uppercase;\n}\n.UIL .color-selector .hidden {\n  position: absolute;\n  left: 0;\n  opacity: 0;\n}\n.UIL {\n  --thumb-size: var(--spacing-small);\n  --thumb-radius: calc(var(--thumb-size) / 2);\n  --color-track: var(--color-black);\n  --track-height: calc(var(--thumb-size) / 2);\n}\n.UIL input[type=range] {\n  -webkit-appearance: none;\n  appearance: none;\n  background: transparent;\n  cursor: pointer;\n  width: 100%;\n}\n.UIL input[type=range]:focus {\n  outline: none;\n}\n.UIL input[type=range]::-webkit-slider-runnable-track {\n  background-color: var(--color-track);\n  border-radius: calc(var(--track-height) / 2);\n  height: var(--track-height);\n  border: var(--border);\n}\n.UIL input[type=range]::-webkit-slider-thumb {\n  -webkit-appearance: none;\n  /* Override default look */\n  appearance: none;\n  margin-top: -4px;\n  /* Centers thumb on the track */\n  /*custom styles*/\n  background-color: var(--color-action);\n  height: var(--thumb-size);\n  width: var(--thumb-size);\n  border-radius: var(--thumb-radius);\n}\n.UIL input[type=range]:focus::-webkit-slider-thumb {\n  border: var(--border);\n  outline: 1px solid var(--color-hightlight-light);\n  outline-offset: 0.125rem;\n}\n.UIL input[type=range]::-moz-range-track {\n  background-color: var(--color-track);\n  border-radius: calc(var(--track-height) / 2);\n  height: var(--track-height);\n  border: var(--border);\n}\n.UIL input[type=range]::-moz-range-thumb {\n  border: none;\n  /*Removes extra border that FF applies*/\n  border-radius: var(--thumb-radius);\n  /*Removes default border-radius that FF applies*/\n  /*custom styles*/\n  background-color: var(--color-action);\n  height: var(--thumb-size);\n  width: var(--thumb-size);\n}\n.UIL input[type=range]:focus::-moz-range-thumb {\n  border: var(--border);\n  outline: 1px solid var(--color-hightlight-light);\n  outline-offset: 0.125rem;\n}\n.UIL ::-webkit-scrollbar {\n  width: 2px;\n  height: 2px;\n}\n.UIL ::-webkit-scrollbar-track {\n  background: var(--color-neutral-10);\n}\n.UIL ::-webkit-scrollbar-thumb {\n  background: var(--color-highlight);\n}\n.UIL .sr-only,\n.UIL .visibility-hidden {\n  position: absolute;\n  width: 1px;\n  height: 1px;\n  margin: -1px;\n  padding: 0;\n  overflow: hidden;\n  clip: rect(0, 0, 0, 0);\n  border: 0;\n}\n";
        let style = document.head.appendChild(document.createElement("style"));
        style.type = "text/css";
        style.id = "uil-style";
        style.appendChild(document.createTextNode(initial));
        _style = style;
      })();
      (function initSidebar() {
        _this.add(new UILPanel({
          title: "sidebar"
        }));
        _this.add(new UILPanel({
          title: "global",
          options: {
            side: "left",
            hideToolbar: true
          }
        }));
        _this.globalTabs = _this.initClass(UILTabs, [{
          id: "playground",
          label: "Graph",
          content: null,
          active: true,
          disabled: false,
          hidden: false,
          draggable: false,
          hideToobar: true
        }, {
          id: "global",
          label: "Global",
          content: null,
          active: false,
          disabled: false,
          hidden: false,
          draggable: false
        }, {
          id: "performance",
          label: "Performance",
          content: UILPerformance,
          active: false,
          disabled: false,
          hidden: false,
          draggable: false
        }, {
          id: "memory",
          label: "Memory",
          content: UILMemory,
          active: false,
          disabled: false,
          hidden: false,
          draggable: false
        }], [_this.global.element]);
      })();
      (function initGraph() {
        if (!_this.sidebar) {
          return;
        }
        _this.globalTabs.addGraph(UILGraph.instance().element.div);
      })();
    })();
    _this.loaded = true;
  });
  this.ready = function () {
    return _this.wait(_this, "loaded");
  };
  this.add = function (panel) {
    _ui[panel.id] = panel;
    _this[panel.id] = panel;
    $el.add(panel);
    return _this;
  };
  this.remove = function (id) {
    let $panel = _ui[id];
    if ($panel.eliminate) {
      $panel.eliminate();
    }
    $panel.destroy();
    delete _ui[id];
    delete _this[id];
    return _this;
  };
  this.find = function (id) {
    return Object.values(_ui).reduce((acc, el) => acc.concat(el.find(id)), []);
  };
  this.enableSorting = function (id, enable) {
    let el = _this.find(id)[0];
    if (el && el.enableSorting) {
      el.enableSorting(enable);
    }
    return _this;
  };
  this.addCSS = function (control, style) {
    if (control.styled) {
      return;
    }
    let node = document.createTextNode(style);
    if (_style) {
      _style.appendChild(node);
    }
    control.styled = true;
    return _this;
  };
  this.REORDER = "uil_reorder";
}, "static");
Class(function CameraUIL() {
  this.UPDATE = "camera_uil_update";
  this.add = function (light, group) {
    return new CameraUILConfig(light, group === null ? null : group || UIL.global);
  };
}, "static");
Class(function CameraUILConfig(_camera, _uil) {
  const _this = this;
  if (!_camera.prefix) {
    throw "camera.prefix required when using MeshUIL";
  }
  var prefix = "CAMERA_" + _camera.prefix;
  var _group = _uil ? createFolder() : null;
  var _dynamicFOVCallback = null;
  function createFolder() {
    if (!UIL.sidebar) {
      return null;
    }
    let folder = new UILFolder(prefix, {
      label: _camera.prefix,
      closed: true
    });
    _uil.add(folder);
    return folder;
  }
  function initFOV(key) {
    let initValue = UILStorage.get(`${prefix}${key}`) || _camera.camera.fov || 9999;
    if (_group) {
      let number = new UILControlNumber(`${prefix}${key}`, {
        label: key,
        value: initValue,
        step: 0.05
      });
      number.onFinishChange(event => {
        if (_group) {
          _this["tweenUIL_" + key]?.(event);
        }
        _camera.setFOV(event);
        UILStorage.set(`${prefix}${key}`, event);
      });
      _group.add(number);
    }
    defer(_ => {
      _camera.setFOV(initValue);
    });
  }
  function initVec(key) {
    let initValue = UILStorage.get(`${prefix}${key}`) || _camera[key]?.toArray();
    if (initValue) {
      if (_group) {
        UILStorage.state.bind(`${prefix}${key}`, val => _camera[key].fromArray(val));
        let vector = new UILControlVector(`${prefix}${key}`, {
          label: key,
          value: initValue,
          step: 0.05
        });
        vector.onChange(event => {
          if (_group) {
            _this["tweenUIL_" + key]?.(event);
          }
          _camera[key].fromArray(event);
        });
        vector.onFinishChange(event => UILStorage.set(`${prefix}${key}`, event));
        _group.add(vector);
        _this["forceUpdate" + key.toUpperCase()] = _ => {
          let val = _camera[key].toArray();
          if (_this["tweenUIL_" + key]) {
            _this["tweenUIL_" + key](val);
          } else {
            vector.force(_camera[key].toArray(), true);
          }
        };
      }
      _camera[key].fromArray(initValue);
    }
  }
  function initNumber(key) {
    let initValue = UILStorage.get(`${prefix}${key}`) || (_camera[key] === undefined ? 9999 : _camera[key]);
    if (_group) {
      UILStorage.state.bind(`${prefix}${key}`, val => _camera[key] = val);
      let number = new UILControlNumber(`${prefix}${key}`, {
        label: key,
        value: initValue,
        step: 0.05
      });
      number.onChange(event => {
        _camera[key] = event;
        if (_group) {
          _this["tweenUIL_" + key]?.(event);
        }
      });
      number.onFinishChange(event => UILStorage.set(`${prefix}${key}`, event));
      _group.add(number);
    }
    _camera[key] = initValue;
  }
  function initRotation(key, applyValue) {
    let toRadians = array => array ? (array.length = 3, array.map(x => Math.radians(x))) : [0, 0, 0];
    let initValue = toRadians(UILStorage.get(`${prefix}${key}`));
    if (_group) {
      UILStorage.state.bind(`${prefix}${key}`, val => {
        (_camera[key] || _camera.group[key]).fromArray(toRadians(val));
      });
      let vector = new UILControlVector(`${prefix}${key}`, {
        label: key,
        value: (array = initValue, array ? (array.length = 3, array.map(x => Math.degrees(x))) : [0, 0, 0])
      });
      vector.onChange(event => {
        if (_group) {
          _this["tweenUIL_" + key]?.(toRadians(event));
        }
        applyValue(toRadians(event), key);
      });
      vector.onFinishChange(event => UILStorage.set(`${prefix}${key}`, event));
      _group.add(vector);
    }
    var array;
    applyValue(initValue, key);
  }
  function initDynamicFOV(key) {
    let defaultCode = "";
    let code = UILStorage.get(`${prefix}${key}Code`) || defaultCode;
    let evalCode = value => {
      let method = value.includes("return") ? `(function(){ return function getFOV() { ${value}}})()` : `(function(){ return function getFOV() { return ${value}}})()`;
      _camera._getDynamicFOV = eval(method);
    };
    let editCode = _ => {
      let editor = new UILExternalEditor(`${prefix}${key}`, 400, 900);
      editor.setCode(code, "c");
      editor.onSave = value => {
        UILStorage.set(`${prefix}${key}Code`, value);
        evalCode(value);
        code = value;
        _camera.dynamicFOV();
      };
    };
    let btn = new UILControlButton("btn", {
      actions: [{
        title: "Dynamic FOV",
        callback: editCode
      }],
      hideLabel: true
    });
    if (_group) {
      _group.add(btn);
    }
    defer(_ => {
      evalCode(code);
      _camera.dynamicFOV = _ => {
        if (_camera.camera.isOrthographicCamera) {
          return;
        }
        let fov = _camera._getDynamicFOV?.() || _camera.camera.fov;
        if (isNaN(fov)) {
          return console.warn(`${prefix} Dynamic FOV requires a float value`);
        }
        _camera.setFOV(fov);
      };
      _camera.onResize(_ => _camera.dynamicFOV());
    });
  }
  function initType() {
    let initValue = UILStorage.get(`${prefix}type`) || "perspective";
    if (_group) {
      let control = new UILControlSelect(`${prefix}type`, {
        label: "Type",
        value: initValue,
        options: [{
          label: "Perspective",
          value: "perspective"
        }, {
          label: "Orthographic",
          value: "orthographic"
        }]
      });
      UILStorage.state.bind(`${prefix}type`, val => control.onChange(val));
      control.onChange(event => {
        if (event === "orthographic") {
          _camera.useOrthographic();
        } else {
          _camera.usePerspective();
        }
      });
      control.onFinishChange(event => UILStorage.set(`${prefix}type`, event));
      _group.add(control);
    }
    if (initValue === "orthographic") {
      _camera.useOrthographic();
    }
  }
  function addListeners() {
    Events.emitter._addEvent(CameraUIL.UPDATE, update, _this);
  }
  function update(event) {
    if (event.prefix == prefix && event.group != _this) {
      if (event.fov) {
        _camera.setFOV(event.val);
      }
      if (event.number) {
        _camera[event.key] = event.val;
      }
      if (event.rotation) {
        _camera.group[event.key].fromArray(event.val);
      }
      if (event.vec) {
        _camera[event.key].fromArray(event.val);
      }
    }
  }
  initType();
  if (_camera.position) {
    initVec("position");
  }
  if (_camera.group) {
    _camera.groupPos = _camera.group.position;
    initVec("groupPos");
    initRotation("rotation", (value, key) => {
      _camera.group[key].fromArray(value);
    });
  }
  initFOV("fov");
  initNumber("zoom");
  initNumber("near");
  initNumber("far");
  if (_camera.moveXY) {
    initVec("moveXY");
    initVec("lookAt");
    initRotation("cameraRotation", (value, key) => {
      _camera[key].fromArray(value);
    });
    initVec("viewportFocus");
    initNumber("lerpSpeed");
    initNumber("lerpSpeed2");
    initNumber("deltaRotate");
    initNumber("deltaLerp");
    initNumber("wobbleSpeed");
    initNumber("wobbleStrength");
    initNumber("wobbleZ");
  }
  initDynamicFOV("dynamicFOV");
  if (_group) {
    addListeners();
  }
  this.setLabel = function (name) {
    if (_group) {
      _group.setLabel(name);
    }
  };
});
Class(function InputUIL() {
  this.UPDATE = "inputUil_Update";
  this.create = function (name, group, decoupled) {
    return new InputUILConfig(name, group === null ? null : group || UIL.global, decoupled);
  };
}, "static");
Class(function InputUILConfig(_name, _uil, _decoupled, _slim) {
  var _cache;
  var _this = this;
  const prefix = "INPUT_" + _name;
  var _group = _uil ? function createFolder() {
    if (!UIL.sidebar) {
      return null;
    }
    let folder = new UILFolder(_name, {
      closed: true
    });
    if (!_decoupled) {
      _uil.add(folder);
      if (_uil == UIL.sidebar) {
        folder.hide();
      }
    }
    return folder;
  }() : null;
  var _fields = _uil ? {} : null;
  function externalUpdate(event) {
    if (event.prefix == prefix && event.group != _this) {
      UILStorage.set(`${prefix}_${event.key}`, event.value);
      if (_this.onUpdate) {
        _this.onUpdate(event.key);
      }
    }
  }
  _this.group = _group;
  _this.keys = [];
  if (_uil) {
    (function addListeners() {
      Events.emitter._addEvent(InputUIL.UPDATE, externalUpdate, _this);
    })();
  }
  this.state = AppState.createLocal();
  this.get = function (key) {
    if (_cache && _cache[key] !== undefined) {
      return _cache[key];
    }
    let val = UILStorage.get(`${prefix}_${key}`);
    if (typeof val == "boolean") {
      return val;
    } else if (val && val != "") {
      return val === "true" || val !== "false" && (val.charAt && val.charAt(0) == "[" ? JSON.parse(val) : (UIL.global || (_cache ||= {}, _cache[key] ||= val), val));
    } else {
      return undefined;
    }
  };
  this.getFilePath = function (key) {
    let data = this.get(key);
    if (data?.charAt?.(0) === "{") {
      data = JSON.parse(data);
      if (data.relative.includes(".")) {
        return data.relative;
      } else {
        return data.src;
      }
    } else if (typeof data == "object") {
      if (data.relative.includes(".")) {
        return data.relative;
      } else {
        return data.src;
      }
    } else {
      return data;
    }
  };
  this.getNumber = function (key) {
    let number = Number(this.get(key));
    if (isNaN(number)) {
      number = 0;
    }
    return number;
  };
  if (!_slim) {
    this.add = function (key, initValue, uil = window.UILControlText, options, params = {}) {
      _this.keys.push(key);
      if (!_group || initValue == "hidden" || !UIL.sidebar) {
        return this;
      }
      let fallback;
      if (typeof uil == "string") {
        fallback = uil;
        uil = window.UILControlText;
      }
      let value = UILStorage.get(`${prefix}_${key}`);
      if (value === undefined && fallback) {
        value = UILStorage.get(`${prefix}_${fallback}`);
      }
      if (value === "true") {
        value = true;
      }
      if (value === "false") {
        value = false;
      }
      if (uil == UILControlVector && typeof value == "string") {
        value = JSON.parse(value);
      }
      if (value === undefined) {
        value = initValue;
      }
      if (typeof value == "string" && (uil == UILControlImage || uil == UILControlFile)) {
        try {
          value = JSON.parse(value);
        } catch (error) {}
      }
      let change = (val, fromInit) => {
        val = typeof val == "string" ? val : JSON.stringify(val);
        UILStorage.set(`${prefix}_${key}`, val);
        if (_this.onUpdate) {
          _this.onUpdate(key, val);
        }
        if (!fromInit) {
          Events.emitter._fireEvent(InputUIL.UPDATE, {
            prefix: prefix,
            key: key,
            value: val,
            group: _this
          });
        }
      };
      if ((typeof initValue == "string" || typeof initValue == "number" || uil == UILControlVector) && !UILStorage.get(`${prefix}_${key}`)) {
        change(initValue, true);
      }
      let opts = Utils.mergeObject(params, {
        label: key,
        value: value,
        options: options
      });
      if (uil == window.UILControlButton) {
        opts = options;
      }
      let config = new uil(`${prefix}_${key}`, opts);
      config.onFinishChange(change);
      UILStorage.state.bind(`${prefix}_${key}`, val => _this.state.set(key, val));
      if (uil == UILControlVector || uil == UILControlRange) {
        config.onChange(change);
      }
      _group.add(config);
      _fields[key] = config;
      return this;
    };
    this.addToggle = function (key, initValue) {
      if (UIL.sidebar) {
        return this.add(key, initValue, UILControlCheckbox);
      } else {
        return this;
      }
    };
    this.addSelect = function (key, options) {
      if (UIL.sidebar) {
        return this.add(key, null, UILControlSelect, options);
      } else {
        return this;
      }
    };
    this.addImage = function (key, options) {
      if (UIL.sidebar) {
        return this.add(key, null, UILControlImage, null, options);
      } else {
        return this;
      }
    };
    this.addFile = function (key, options) {
      if (!UIL.sidebar) {
        return this;
      }
      this.get(key);
      return this.add(key, null, UILControlFile, null, options);
    };
    this.addRange = function (key, initValue, options) {
      if (UIL.sidebar) {
        return this.add(key, initValue, UILControlRange, null, options);
      } else {
        return this;
      }
    };
    this.addNumber = function (key, initValue, step) {
      if (UIL.sidebar) {
        return this.add(key, initValue, UILControlNumber, null, {
          step: step
        });
      } else {
        return this;
      }
    };
    this.addColor = function (key, initValue = new Color()) {
      if (UIL.sidebar) {
        return this.add(key, initValue.getHexString(), UILControlColor);
      } else {
        return this;
      }
    };
    this.addTextarea = function (key, initValue) {
      if (UIL.sidebar) {
        return this.add(key, initValue, UILControlTextarea, null, {
          monospace: true,
          rows: 4
        });
      } else {
        return this;
      }
    };
    this.addButton = function (key, options) {
      if (!UIL.sidebar) {
        return this;
      }
      if (typeof options == "function") {
        let cb = options;
        options = {
          actions: [{
            title: key,
            callback: _ => cb(key)
          }],
          hideLabel: true
        };
      }
      return this.add(key, null, UILControlButton, options);
    };
    this.addVector = function (key, initValue, options) {
      if (UIL.sidebar) {
        options ||= {
          step: 0.05
        };
        return this.add(key, initValue, UILControlVector, null, options);
      } else {
        return this;
      }
    };
    this.getImage = function (key) {
      let data = this.get(key);
      if (data) {
        return JSON.parse(data).src;
      }
    };
    this.setValue = function (key, value) {
      UILStorage.set(`${prefix}_${key}`, value);
      if (_this.onUpdate) {
        _this.onUpdate(key);
      }
      _this.state.set(key, value);
      if (_fields) {
        let field = _fields[key];
        if (field) {
          field.value = value;
          if (field.update) {
            field.update();
          }
        }
      }
      return this;
    };
    this.copyFrom = function (input, fields) {
      fields.forEach(key => {
        let val = input.get(key);
        if (val !== undefined) {
          if (typeof val != "string") {
            val = JSON.stringify(val);
          }
          _this.setValue(key, val);
        }
      });
    };
    this.setLabel = function (name) {
      if (_group) {
        _group.setLabel(name);
      }
    };
    this.getField = function (key) {
      if (_fields) {
        return _fields[key];
      }
    };
    this.setDescription = function (key, desc) {
      _this.getField(key)?.setDescription(desc);
    };
  }
});
Class(function ListUIL() {
  Inherit(this, Component);
  const _this = this;
  var _panel;
  var _created = {};
  function removePanel() {
    if (_panel && _panel.destroy) {
      _this.events.unsub(_panel, Events.COMPLETE, removePanel);
      _panel = _panel.destroy();
    }
  }
  this.create = function (id, version = 1, group) {
    if (typeof version != "number") {
      group = version;
      version = 1;
    }
    group = group === null ? null : group || UIL.global;
    let config = new ListUILConfig(id, version, UIL.global && !_created[id]);
    if (UIL.global) {
      if (!_created[id]) {
        _created[id] = config;
        if (group != null) {
          config.appendUILGroup(group || UIL.global);
        }
      }
    }
    return config;
  };
  this.openPanel = function (id, name, template) {
    removePanel();
    _panel = new ListUILEditor(id, name, template);
    _this.events.sub(_panel, Events.COMPLETE, removePanel);
    return _panel;
  };
  this.set = function () {};
  this.get = function () {};
  this.getPanel = function () {
    return _panel;
  };
}, "static");
Class(function ListUILConfig(_id, _version = 1, _store) {
  Inherit(this, Component);
  const _this = this;
  var _items;
  var _folder;
  var _config;
  var _template = {
    onSort: _ => {},
    onAdd: _ => {},
    onRemove: _ => {}
  };
  var _name = "";
  function updateConfig() {
    _config.version = _version;
  }
  function edit() {
    let panel = ListUIL.openPanel(_id, _name, _this.template);
    _this.events.bubble(panel, Events.UPDATE);
    _this.events.fire(ListUIL.OPEN);
  }
  if (_store) {
    _items = [];
  }
  (function initConfig() {
    if (_config = UILStorage.get(function name() {
      return `LIST_${_id}_config`;
    }())) {
      if (_config.version != _version) {
        updateConfig();
      }
    } else {
      _config = {};
      updateConfig();
    }
  })();
  this.add = function (item) {
    if (_items) {
      _items.push(item);
    }
    return item;
  };
  this.template = function (config) {
    if (typeof config == "function") {
      _template = config;
    }
    return _template;
  };
  this.appendUILGroup = function (uil) {
    let folder = new UILFolder("LIST_" + _id, {
      closed: true
    });
    let button = new UILControlButton("button", {
      actions: [{
        title: "Edit List",
        callback: edit
      }],
      hideLabel: true
    });
    folder.add(button);
    uil.add(folder);
    _folder = folder;
  };
  this.setLabel = function (name) {
    if (_folder) {
      _folder.setLabel(name);
    }
    _name = name;
  };
  this.onAdd = function (cb) {
    _template.onAdd = cb;
  };
  this.onRemove = function (cb) {
    _template.onRemove = cb;
  };
  this.onSort = function (cb) {
    _template.onSort = cb;
  };
  this.internalAddItems = function (count) {
    if (!count) {
      return;
    }
    let array = [];
    for (let index = 0; index < count; index++) {
      let id = `${_id}_${Utils.timestamp()}`;
      array.push(id);
    }
    UILStorage.set(`${_id}_list_items`, JSON.stringify(array));
  };
}, _ => {
  ListUIL.OPEN = "list_uil_open";
});
Class(function ListUILEditor(_id, _name, _template) {
  Inherit(this, Component);
  const _this = this;
  const PANEL_CONFIG = {
    label: _name || "List",
    width: "400px",
    height: "auto",
    drag: true
  };
  var _gui;
  var _list;
  var _add;
  var _items;
  var _tabs = [];
  var _index = 0;
  function initList() {
    (function read() {
      let data = UILStorage.get(`${_id}_list_items`);
      if (data === undefined) {
        data = "[]";
      }
      _items = JSON.parse(data);
    })();
    (_list = new UILFolder(`${_id}_list`, {
      hideTitle: true
    })).enableSorting(_id);
    _gui.add(_list);
    for (let id of _items) {
      let view = new ListUILItem(id, _list, _template, _index++);
      _this.events.sub(view, Events.UPDATE, reorder);
      _this.events.sub(view, Events.END, remove);
      _tabs.push(view);
    }
  }
  function initAdd() {
    (function initButton(title, callback) {
      _add = new UILControlButton("button", {
        actions: [{
          title: title,
          callback: callback
        }],
        hideLabel: true
      });
      _gui.add(_add);
    })("Add Item", add);
  }
  function add() {
    let id = `${_id}_${Utils.timestamp()}`;
    let view = new ListUILItem(id, _list, _template, _index++);
    _this.events.sub(view, Events.UPDATE, reorder);
    _this.events.sub(view, Events.END, remove);
    _tabs.push(view);
    _items.push(id);
    write();
  }
  function reorder(event) {
    let order = [];
    for (let item of event.order) {
      order.push(item.split("_folder")[0]);
    }
    _items = order;
    _template().onSort(_items);
    write();
    _this.events.fire(Events.UPDATE, {
      order: order
    });
  }
  function close() {
    _this.events.fire(Events.COMPLETE);
  }
  function remove(event) {
    _items.remove(event.id);
    write();
    refresh();
  }
  function write() {
    let data = JSON.stringify(_items);
    UILStorage.set(`${_id}_list_items`, data);
  }
  function refresh() {
    _index = 0;
    if (_list && _list.destroy) {
      _list = _list.destroy();
    }
    if (_add && _add.destroy) {
      _add = _add.destroy();
    }
    initList();
    initAdd();
  }
  (function initPanel() {
    _this.gui = _gui = new UILWindow(_id, PANEL_CONFIG);
    _this.gui.onClose = close;
    UIL.add(_gui);
  })();
  refresh();
  this.onDestroy = function () {
    _gui.destroy();
  };
  this.add = function () {
    add();
  };
});
Class(function ListUILItem(_id, _parent, _template, _index) {
  Inherit(this, Component);
  const _this = this;
  var _folder;
  function onDelete() {
    if (!confirm("You sure you want to delete this?")) {
      return;
    }
    let id = _id;
    _template().onRemove(id);
    _this.events.fire(Events.END, {
      id: id
    });
  }
  function onReorder(event) {
    _this.events.fire(Events.UPDATE, event);
  }
  (async function initFolder() {
    (_folder = InputUIL.create(`${_id}_folder`, _parent)).setLabel("Item");
    _folder.group.draggable(true);
    _this.events.sub(_folder.group, UIL.REORDER, onReorder);
    _folder.listUILItem = _this;
  })();
  (function initTemplate() {
    let id = _id;
    (0, _template().onAdd)(id, _folder, _index);
  })();
  (function initUI() {
    let actions = [{
      title: "Delete",
      callback: onDelete
    }];
    let hideLabel = true;
    _folder.addButton("delete", {
      actions: actions,
      hideLabel: hideLabel
    });
  })();
  this.setLabel = function (label) {
    _folder.setLabel(label);
  };
  this.forceSort = function (index) {
    _folder.group.forceSort(index);
  };
  this.open = function () {
    _folder.group.open();
    _folder.group.openChildren();
  };
  this.close = function () {
    _folder.group.close();
  };
});
Class(function MeshUIL() {
  Inherit(this, Component);
  this.exists = {};
  this.UPDATE = "mesh_uil_update";
  this.add = function (mesh, group) {
    if (group = group === null ? null : group) {
      mesh.__uilGroup = group;
    }
    return new MeshUILConfig(mesh, group || UIL.global);
  };
}, "static");
Class(function MeshUILConfig(_mesh, _uil) {
  const _this = this;
  if (!_mesh.prefix) {
    throw "mesh.prefix required when using MeshUIL";
  }
  var prefix = "MESH_" + _mesh.prefix;
  var _group = _uil && !MeshUIL.exists[prefix] ? function createFolder() {
    if (!UIL.sidebar) {
      return null;
    }
    let folder = new UILFolder(prefix, {
      label: _mesh.prefix,
      closed: true
    });
    _uil.add(folder);
    return folder;
  }() : null;
  var _controls = _group ? {} : null;
  function initVec(key) {
    let initValue = UILStorage.get(`${prefix}${key}`) || _mesh[key].toArray();
    if (_group) {
      UILStorage.state.bind(`${prefix}${key}`, val => _mesh[key].fromArray(val));
      let vector = new UILControlVector(`${prefix}${key}`, {
        label: key,
        value: initValue,
        step: 0.05
      });
      vector.onChange(event => {
        _mesh[key].fromArray(event);
        if (_group) {
          _this["tweenUIL_" + key]?.(event);
        }
      });
      vector.onFinishChange(save);
      _group.add(vector);
      _this["forceUpdate" + key.toUpperCase()] = _ => {
        let val = _mesh[key].toArray();
        if (_this["tweenUIL_" + key]) {
          _this["tweenUIL_" + key](val);
        } else {
          vector.force(_mesh[key].toArray(), true);
        }
      };
      _controls[key] = vector;
    }
    _mesh[key].fromArray(initValue);
  }
  function save() {
    for (let key in _controls) {
      let value = _controls[key].value;
      UILStorage.set(`${prefix}${key}`, value);
    }
  }
  function update(event) {
    if (event.prefix == prefix && event.group != _this) {
      _mesh[event.key].fromArray(event.val);
    }
  }
  this.group = _group;
  initVec("position");
  initVec("scale");
  (function initRotation() {
    let key = "rotation";
    let toRadians = array => array ? (array.length = 3, array.map(x => Math.radians(x))) : [0, 0, 0];
    let toDegrees = array => array ? (array.length = 3, array.map(x => Math.degrees(x))) : [0, 0, 0];
    let initValue = toRadians(UILStorage.get(`${prefix}${key}`));
    if (_group) {
      UILStorage.state.bind(`${prefix}${key}`, val => _mesh[key].fromArray(toRadians(val)));
      let vector = new UILControlVector(`${prefix}${key}`, {
        label: key,
        value: toDegrees(initValue)
      });
      vector.onChange(event => {
        _mesh[key].fromArray(toRadians(event));
        if (_group) {
          _this["tweenUIL_" + key]?.(event);
        }
      });
      vector.onFinishChange(save);
      _group.add(vector);
      _controls[key] = vector;
    }
    _mesh[key].fromArray(initValue);
    let rotationEuler = new Euler().fromArray(initValue);
    _mesh.customRotation = new Quaternion().setFromEuler(rotationEuler);
  })();
  if (_group) {
    (function addListeners() {
      Events.emitter._addEvent(MeshUIL.UPDATE, update, _this);
    })();
  }
  this.setLabel = function (name) {
    if (_group) {
      _group.setLabel(name);
    }
  };
  this.forceUpdate = function (key, val) {
    _mesh[key].fromArray(val);
    _this["forceUpdate" + key.toUpperCase()]?.();
  };
});
Class(function ShaderUIL() {
  this.exists = {};
  this.UPDATE = "shader_update";
  this.TEXTURE_UPDATE = "shader_texture_update";
  this.SHADER_UPDATE = "shader_shader_update";
  this.add = function (shader, group) {
    return new ShaderUILConfig(shader.shader || shader, group === null ? null : group || UIL.global);
  };
  this.createOverride = function (prefix, obj, group, shaderOnly, newClone) {
    let uniforms = {};
    if (Array.isArray(obj)) {
      obj.forEach(o => {
        o = o.uniforms || o;
        for (let key in o) {
          if (!o[key].ignoreUIL) {
            uniforms[key] = o[key];
          }
        }
      });
    } else {
      uniforms = obj.uniforms || obj;
    }
    let shader = Utils3D.getTestShader();
    shader.vertexShader = shader.fragmentShader = "";
    if (newClone) {
      for (let key in uniforms) {
        let value = uniforms[key].value;
        if (value?.clone) {
          value = value.clone();
        }
        shader.uniforms[key] = {
          value: value,
          type: uniforms[key].type
        };
      }
    } else {
      for (let key in uniforms) {
        shader.uniforms[key] = uniforms[key];
      }
    }
    shader.UILPrefix = prefix;
    if (shaderOnly === null) {
      return shader;
    } else {
      return this.add(shader, group);
    }
  };
  this.createDecorator = function (shader, prefix, obj, group) {
    let uniforms = {};
    for (let key in obj) {
      uniforms[key] = shader.uniforms[key];
    }
    let nShader = Utils3D.getTestShader();
    nShader.vertexShader = shader.fragmentShader = "";
    nShader.uniforms = uniforms;
    nShader.UILPrefix = prefix;
    return this.add(nShader, group);
  };
  this.createClone = function (prefix, obj) {
    let uniforms = obj.uniforms || obj;
    let shader = Utils3D.getTestShader();
    for (let key in uniforms) {
      let value = uniforms[key].value;
      let ignoreUIL = uniforms[key].ignoreUIL || value === null;
      if (!ignoreUIL && value.clone) {
        value = value.clone();
      }
      shader.uniforms[key] = {
        value: value,
        ignoreUIL: ignoreUIL
      };
    }
    shader.UILPrefix = prefix;
    return shader;
  };
  this.lerpShader = function (from, to, alpha, hz, uniformsFilter) {
    from = from.uniforms || from;
    to = to.uniforms || to;
    for (let key in from) {
      let f = from[key];
      let t = to[key];
      if (f && t) {
        if (!uniformsFilter || uniformsFilter.indexOf(key) !== -1) {
          if (typeof t.value == "number") {
            f.value = Math.lerp(t.value, f.value, alpha, hz);
          } else if (f.type === "c") {
            f.value.r = Math.lerp(t.value.r, f.value.r, alpha, hz);
            f.value.g = Math.lerp(t.value.g, f.value.g, alpha, hz);
            f.value.b = Math.lerp(t.value.b, f.value.b, alpha, hz);
          } else if (f.type === "v3") {
            f.value.x = Math.lerp(t.value.x, f.value.x, alpha, hz);
            f.value.y = Math.lerp(t.value.y, f.value.y, alpha, hz);
            f.value.z = Math.lerp(t.value.z, f.value.z, alpha, hz);
          } else if (f.type === "v2") {
            f.value.x = Math.lerp(t.value.x, f.value.x, alpha, hz);
            f.value.y = Math.lerp(t.value.y, f.value.y, alpha, hz);
          } else if (f.value && f.value.lerp) {
            f.value.lerp(t.value, alpha, hz);
          }
        }
      }
    }
  };
}, "static");
Class(function ShaderUILConfig(_shader, _uil) {
  var _textures;
  var _this = this;
  const prefix = _shader.UILPrefix;
  var _group = _uil && !ShaderUIL.exists[prefix] ? function createFolder() {
    if (!UIL.sidebar) {
      return null;
    }
    let label = function getName() {
      let split = _shader.UILPrefix.split("/");
      if (split.length > 2) {
        return split[0] + "_" + split[2];
      } else {
        return split[0];
      }
    }();
    if (label.charAt(label.length - 1) == "_") {
      label = label.slice(0, -1);
    }
    let folder = new UILFolder(prefix + label, {
      label: label,
      closed: true
    });
    _uil.add(folder);
    return folder;
  }() : null;
  function createVector(obj, key) {
    let initValue = UILStorage.get(`${prefix}${key}`) || obj.value.toArray();
    if (_group) {
      let vector = new UILControlVector(`${prefix}${key}`, {
        label: key,
        value: initValue,
        step: 0.05,
        description: obj.description
      });
      vector.onChange(val => {
        obj.value.fromArray(val);
        if (_shader.ubo) {
          _shader.ubo.needsUpdate = true;
        }
      });
      _this["forceUpdate" + key.toUpperCase()] = _ => {
        let val = _shader.get(key).toArray();
        vector.force(val, true);
      };
      vector.onFinishChange(event => UILStorage.set(`${prefix}${key}`, event));
      UILStorage.state.bind(`${prefix}${key}`, val => vector.setValue(val));
      _group.add(vector);
    }
    obj.value.fromArray(initValue);
  }
  function createTexture(obj, key) {
    let getTexture;
    if (_group && !_textures) {
      _textures = {};
    }
    getTexture = obj.cube ? obj.getTexture || ShaderUIL.getCubeTexture || Utils3D.getCubeTexture : obj.getTexture || ShaderUIL.getTexture || Utils3D.getTexture;
    const set = _shader.parent && _shader.parent.setOverride ? _shader.parent.setOverride : _shader.set || _shader.setUniform;
    if (!_shader.get) {
      _shader.getUniform;
    }
    let prefix = _shader.UILPrefix + "_tx";
    let data = UILStorage.get(`${prefix}_${key}`);
    if (typeof data == "string") {
      data = JSON.parse(data);
    }
    let value = data ? data.src : null;
    let change = data => {
      if (typeof data == "string") {
        data = JSON.parse(data);
      }
      if (!data) {
        return;
      }
      let val = data.src;
      let cleanPath = val.includes("?") && !data.hotreload ? val.split("?")[0] : val;
      if (data.compressed) {
        val += "-compressedKtx";
        if (data.compressed === "ktx2") {
          val += "2";
        }
      }
      if (_textures) {
        _textures[cleanPath] = change;
      }
      data.src = cleanPath;
      UILStorage.set(`${prefix}_${key}`, data);
      set(key, getTexture(val, {
        premultiplyAlpha: obj.premultiplyAlpha,
        scale: obj.scale
      }), _shader);
    };
    if (value && value.length) {
      change(data);
    }
    if (_group) {
      let compressOptions = {};
      if (obj.cube) {
        compressOptions.cube = true;
      }
      let img = new UILControlImage(prefix + key, {
        label: key,
        value: data,
        description: obj.description,
        compressOptions: compressOptions
      });
      img.onFinishChange(change);
      _group.add(img);
      UILStorage.state.bind(`${prefix}_${key}`, val => change(val));
      _this["forceUpdate" + key.toUpperCase()] = _ => {
        img.force(_shader.get(key), true);
      };
    }
  }
  function createNumber(obj, key) {
    let initValue = UILStorage.get(`${prefix}${key}`);
    if (initValue === undefined) {
      initValue = obj.value;
    }
    if (_group) {
      let number = new UILControlNumber(`${prefix}${key}`, {
        label: key,
        value: initValue,
        step: 0.05,
        description: obj.description
      });
      number.onChange(val => {
        if (_shader.ubo) {
          _shader.ubo.needsUpdate = true;
        }
        obj.value = Number(val);
      });
      number.onFinishChange(event => UILStorage.set(`${prefix}${key}`, event));
      _group.add(number);
      _this["forceUpdate" + key.toUpperCase()] = _ => {
        number.forceUpdate(Number(_shader.get(key)), true);
      };
      UILStorage.state.bind(`${prefix}${key}`, val => number.setValue(val));
    }
    obj.value = initValue;
  }
  function createColor(obj, key) {
    let initValue = UILStorage.get(`${prefix}${key}`) || obj.value.getHexString();
    if (_group) {
      let color = new UILControlColor(`${prefix}${key}`, {
        label: key,
        value: initValue,
        description: obj.description
      });
      UILStorage.state.bind(`${prefix}${key}`, val => color.setValue(val));
      color.onChange(val => {
        obj.value.set(val);
        if (_shader.ubo) {
          _shader.ubo.needsUpdate = true;
        }
      });
      color.onFinishChange(event => UILStorage.set(`${prefix}${key}`, event));
      _group.add(color);
      _this["forceUpdate" + key.toUpperCase()] = _ => {
        color.force(_shader.get(key).getHexString(), true);
      };
    }
    if (initValue) {
      obj.value.set(initValue);
    }
  }
  function createSelect(obj, key) {
    let initValue = UILStorage.get(`${prefix}${key}`);
    if (_group) {
      UILStorage.state.bind(`${prefix}${key}`, val => obj.val = val);
      let {
        options: options,
        description: description
      } = obj;
      let select = new UILControlSelect(`${prefix}${key}`, {
        label: key,
        value: initValue,
        options: options,
        description: description
      });
      select.onChange(val => {
        if (_group) {
          Events.emitter._fireEvent(ShaderUIL.UPDATE, {
            prefix: prefix,
            key: key,
            val: val,
            group: _this
          });
        }
        obj.value = val;
        UILStorage.set(`${prefix}${key}`, val);
      });
      _group.add(select);
    }
    if (initValue) {
      obj.value = initValue;
    }
  }
  function textureUpdate(event) {
    if (!_textures) {
      return;
    }
    let cleanPath = event.file.split("?")[0];
    for (let key in _textures) {
      if (cleanPath == (key.includes("?") ? key.split("?")[0] : key)) {
        _textures[key]({
          src: event.file,
          hotreload: true
        });
      }
    }
  }
  function update(event) {
    if (event.prefix == _shader.UILPrefix && event.group != _this) {
      if (event.color) {
        let val = event.val;
        let obj = _shader.uniforms[event.key];
        if (Array.isArray(val)) {
          obj.value.setRGB(val[0], val[1], val[2]);
        } else {
          obj.value.set(val);
        }
      } else if (event.texture) {
        if (event.texture != "remote") {
          _shader.set(event.key, event.texture);
        }
      } else if (event.vector) {
        _shader.uniforms[event.key].value.fromArray(event.val);
      } else {
        _shader.uniforms[event.key].value = event.val;
      }
    }
  }
  this.group = _group;
  this.shader = _shader;
  if (_group) {
    _shader.shaderUIL = _this;
  }
  (function initItems() {
    for (var key in _shader.uniforms) {
      let obj = _shader.uniforms[key];
      if (obj && !obj.ignoreUIL) {
        if (obj.options && Array.isArray(obj.options)) {
          createSelect(obj, key);
        } else {
          if (typeof obj.value == "number") {
            createNumber(obj, key);
          }
          if (obj.value instanceof Color) {
            createColor(obj, key);
          }
          if (obj.value === null || obj.value instanceof Texture) {
            createTexture(obj, key);
          }
          if (obj.value instanceof Vector2) {
            createVector(obj, key);
          }
          if (obj.value instanceof Vector3) {
            createVector(obj, key);
          }
          if (obj.value instanceof Vector4) {
            createVector(obj, key);
          }
        }
      }
    }
  })();
  if (_group) {
    (function addListeners() {
      Events.emitter._addEvent(ShaderUIL.UPDATE, update, _this);
      Events.emitter._addEvent(ShaderUIL.TEXTURE_UPDATE, textureUpdate, _this);
    })();
  }
  this.setLabel = function (name) {
    if (_group) {
      _group.setLabel(name);
    }
  };
  this.forceUpdate = function (event) {
    event.prefix = _shader.UILPrefix;
    update(event);
    _this["forceUpdate" + event.key.toUpperCase()]?.();
  };
  this.copyTexture = function (key, shader) {
    let newPrefix = shader.UILPrefix + "_tx";
    let prefix = _shader.UILPrefix + "_tx";
    let data = UILStorage.get(`${prefix}_${key}`);
    if (data) {
      UILStorage.set(`${newPrefix}_${key}`, data);
    }
  };
});
Class(function ShadowUIL() {
  this.add = function (light, group) {
    return new ShadowUILConfig(light, group === null ? null : group || UIL.global);
  };
}, "static");
Class(function ShadowUILConfig(_light, _uil) {
  if (!_light.prefix) {
    throw "light.prefix required when using MeshUIL";
  }
  var prefix = "SHADOW_" + _light.prefix;
  var _group = _uil ? function createFolder() {
    if (!UIL.sidebar) {
      return null;
    }
    let folder = new UILFolder(prefix, {
      label: _light.prefix,
      closed: true
    });
    _uil.add(folder);
    return folder;
  }() : null;
  function initNumber(key) {
    let initValue = UILStorage.get(`${prefix}${key}`) || _light.shadow[key];
    if (_group) {
      UILStorage.state.bind(`${prefix}${key}`, val => _light.shadow[key] = val);
      let number = new UILControlNumber(`${prefix}${key}`, {
        label: key,
        value: initValue,
        step: 0.05
      });
      number.onFinishChange(event => {
        _light.shadow[key] = event;
        UILStorage.set(`${prefix}${key}`, event);
      });
      _group.add(number);
    }
    _light.shadow[key] = initValue;
  }
  function initVec(key) {
    let initValue = UILStorage.get(`${prefix}${key}`) || _light[key].toArray();
    if (_group) {
      UILStorage.state.bind(`${prefix}_${key}`, val => _light[key].fromArray(val));
      let vector = new UILControlVector(`${prefix}${key}`, {
        label: key,
        value: initValue,
        step: 0.05
      });
      vector.onChange(event => {
        _light[key].fromArray(event);
        if (key == "target") {
          _light.shadow.camera.lookAt(_light.target);
        }
      });
      vector.onFinishChange(event => {
        _light[key].fromArray(event);
        if (key == "target") {
          _light.shadow.camera.lookAt(_light.target);
        }
        UILStorage.set(`${prefix}${key}`, event);
      });
      _group.add(vector);
    }
    _light[key].fromArray(initValue);
  }
  _light.target = _light.shadow.target;
  initVec("position");
  initVec("target");
  initNumber("fov");
  initNumber("size");
  initNumber("area");
  initNumber("near");
  initNumber("far");
  (function initTick(key) {
    let initValue = UILStorage.get(`${prefix}${key}`);
    if (_group) {
      UILStorage.state.bind(`${prefix}_${key}`, val => _light[key] = val);
      let tick = new UILControlCheckbox(`${prefix}${key}`, {
        label: key,
        value: initValue
      });
      tick.onFinishChange(event => {
        _light[key] = event;
        UILStorage.set(`${prefix}${key}`, event);
      });
      _group.add(tick);
    }
    _light[key] = initValue;
  })("static");
  this.setLabel = function (name) {
    if (_group) {
      _group.setLabel(name);
    }
  };
});
Class(function TimelineUIL() {
  Inherit(this, Component);
  const _this = this;
  var _panel;
  var _created = {};
  function removePanel() {
    if (_panel && _panel.destroy) {
      _this.events.unsub(_panel, Events.COMPLETE, removePanel);
      _panel = _panel.destroy();
    }
  }
  this.create = function (id, version = 1, group) {
    if (typeof version != "number") {
      group = version;
      version = 1;
    }
    group = group === null ? null : group || UIL.global;
    let config = new TimelineUILConfig(id, version, UIL.global && !_created[id]);
    if (UIL.global) {
      if (!_created[id]) {
        _created[id] = config;
        if (group != null) {
          config.appendUILGroup(group || UIL.global);
        }
      }
    }
    return config;
  };
  this.openPanel = function (id, name, template) {
    removePanel();
    _panel = new TimelineUILEditor(id, name, template);
    _this.events.sub(_panel, Events.COMPLETE, removePanel);
    return _panel;
  };
  this.set = function () {};
  this.get = function () {};
}, "static");
Class(function TimelineUILConfig(_id, _version = 1, _store) {
  Inherit(this, Component);
  const _this = this;
  var _items;
  var _folder;
  var _config;
  var _template = {
    onSort: _ => {},
    onAdd: _ => {},
    onRemove: _ => {}
  };
  var _name = "";
  function name() {
    return `TL_${_id}_config`;
  }
  function updateConfig() {
    _config.version = _version;
  }
  function edit() {
    let panel = TimelineUIL.openPanel(name(), _name, _this.template);
    _this.events.bubble(panel, Events.UPDATE);
    _this.events.fire(TimelineUIL.OPEN);
  }
  this.model = new TimelineUILModel(name());
  if (_store) {
    _items = [];
  }
  (function initConfig() {
    if (_config = UILStorage.get(name())) {
      if (_config.version != _version) {
        updateConfig();
      }
    } else {
      _config = {};
      updateConfig();
    }
  })();
  this.add = function (item) {
    if (_items) {
      _items.push(item);
    }
    return item;
  };
  this.template = function (config) {
    if (typeof config == "function") {
      _template = config;
    }
    return _template;
  };
  this.appendUILGroup = function (uil) {
    let folder = new UILFolder("TL_" + _id, {
      closed: true
    });
    let button = new UILControlButton("button", {
      actions: [{
        title: "Edit Timeline",
        callback: edit
      }],
      hideLabel: true
    });
    folder.add(button);
    uil.add(folder);
    _folder = folder;
  };
  this.setLabel = function (name) {
    if (_folder) {
      _folder.setLabel(name);
    }
    _name = name;
  };
  this.onAdd = function (cb) {
    _template.onAdd = cb;
  };
  this.onRemove = function (cb) {
    _template.onRemove = cb;
  };
  this.onSort = function (cb) {
    _template.onSort = cb;
  };
  this.internalAddItems = function (count) {
    if (!count) {
      return;
    }
    let array = [];
    for (let index = 0; index < count; index++) {
      let id = `${_id}_${Utils.timestamp()}`;
      array.push(id);
    }
    UILStorage.set(`${_id}_list_items`, JSON.stringify(array));
  };
}, _ => {
  TimelineUIL.OPEN = "list_uil_open";
});
Class(function TimelineUILEditor(_id, _name, _template) {
  Inherit(this, Component);
  const _this = this;
  const PANEL_CONFIG = {
    label: "Timeline Editor",
    width: "800px",
    height: "auto",
    drag: true
  };
  var _gui;
  var _list;
  var _add;
  var _config;
  var _items;
  var _tabs = [];
  var _index = 0;
  function initList() {
    (function read() {
      let data = UILStorage.get(`${_id}_list_items`);
      if (data === undefined) {
        data = "[]";
      }
      _items = JSON.parse(data);
    })();
    _list = new UILFolder(`${_id}_list`, {
      hideTitle: true
    });
    _gui.add(_list);
    for (let id of _items) {
      let view = _this.initClass(TimelineUILItem, id, _list, _template, _index++);
      _this.events.sub(view, Events.UPDATE, reorder);
      _this.events.sub(view, Events.END, remove);
      _tabs.push(view);
    }
    if (_config.rails) {
      (function attachRails() {
        _tabs.forEach((target, i) => {
          target.onUpdate = v => {
            _tabs.forEach((t2, j) => {
              if (t2 != target) {
                if (j < i && target.getValue() < t2.getValue()) {
                  t2.setValue(target.getValue());
                }
                if (j > i && target.getValue() > t2.getValue()) {
                  t2.setValue(target.getValue());
                }
              }
            });
          };
        });
      })();
    }
  }
  function initButton(title, callback) {
    let btn = new UILControlButton("button", {
      actions: [{
        title: title,
        callback: callback
      }],
      hideLabel: true
    });
    _gui.add(btn);
    return btn;
  }
  function spaceEvenly() {
    _tabs.forEach((target, i) => {
      let perc = Math.range(i, 0, _tabs.length - 1, 0, 1);
      target.setValue(perc);
    });
  }
  function add() {
    let id = `${_id}_${Utils.timestamp()}`;
    let view = new TimelineUILItem(id, _list, _template, _index++);
    _this.events.sub(view, Events.UPDATE, reorder);
    _this.events.sub(view, Events.END, remove);
    _tabs.push(view);
    _items.push(id);
    write();
  }
  function reorder(event) {
    let order = [];
    for (let item of event.order) {
      order.push(item.split("_folder")[0]);
    }
    _items = order;
    _template().onSort(_items);
    write();
    _this.events.fire(Events.UPDATE, {
      order: order
    });
  }
  function remove(event) {
    _items.remove(event.id);
    write();
    refresh();
  }
  function write() {
    let data = JSON.stringify(_items);
    UILStorage.set(`${_id}_list_items`, data);
  }
  function refresh() {
    _index = 0;
    if (_list && _list.destroy) {
      _list = _list.destroy();
    }
    if (_add && _add.destroy) {
      _add = _add.destroy();
    }
    initList();
    (function initAdd() {
      if (!_config.lock) {
        (_add = initButton("Add Item", add)).element.css({
          width: "20%"
        });
      }
      initButton("Space Evenly", spaceEvenly).element.css({
        width: "20%"
      });
    })();
  }
  _this.config = _config = JSON.parse(UILStorage.get(`${_id}_config`) || "{}");
  (function initPanel() {
    _this.gui = _gui = new UILWindow(_id, PANEL_CONFIG);
    UIL.add(_gui);
  })();
  refresh();
  this.onDestroy = function () {
    _gui.destroy();
  };
});
Class(function TimelineUILItem(_id, _parent, _template, _index) {
  Inherit(this, Component);
  const _this = this;
  var _folder;
  function onDelete() {
    if (!confirm("You sure you want to delete this?")) {
      return;
    }
    let id = _id;
    _template().onRemove(id);
    _this.events.fire(Events.END, {
      id: id
    });
  }
  function onReorder(event) {
    _this.events.fire(Events.UPDATE, event);
  }
  (async function initFolder() {
    (_folder = InputUIL.create(`${_id}_folder`, _parent)).setLabel("Item");
    if (!_this.parent || !_this.parent.config.lock) {
      _folder.group.draggable(true);
    }
    _this.events.sub(_folder.group, UIL.REORDER, onReorder);
    _folder.group.open();
  })();
  (function initTemplate() {
    let id = _id;
    (0, _template().onAdd)(id, _folder, _index);
  })();
  (function initUI() {
    _folder.add("label", _this.parent && _this.parent.config.lock ? "hidden" : undefined);
    _folder.addRange("keyframe");
    _folder.add("percent", "hidden");
    _folder.getField("keyframe").force(Math.round(_folder.getNumber("percent") * 100) || 0);
    _folder.onUpdate = key => {
      if (key == "keyframe") {
        let val = _folder.getNumber(key) / 100;
        _folder.setValue("percent", val);
        if (_this.onUpdate) {
          _this.onUpdate(val);
        }
      }
    };
    let label = _folder.get("label");
    if (label) {
      _folder.setLabel(label);
    }
    if (!_this.parent || !_this.parent.config.lock) {
      let actions = [{
        title: "Delete",
        callback: onDelete
      }];
      let hideLabel = true;
      _folder.addButton("delete", {
        actions: actions,
        hideLabel: hideLabel
      });
      let btn = _folder.getField("delete");
      if (btn) {
        btn.$content.css({
          width: "20%"
        });
      }
    }
  })();
  this.setLabel = function (label) {
    _folder.setLabel(label);
  };
  this.getValue = function (value) {
    return _folder.getNumber("percent");
  };
  this.setValue = function (value) {
    _folder.setValue("percent", value);
    _folder.getField("keyframe").force(Math.round(value * 100) || 0);
  };
});
Class(function TimelineUILModel(_id) {
  var _items;
  var _config;
  var _data = [];
  var _map = {};
  (function initItems() {
    _config = JSON.parse(UILStorage.get(`${_id}_config`) || "{}");
    _items = JSON.parse(UILStorage.get(`${_id}_list_items`) || "[]");
  })();
  (function initData() {
    _items.forEach((item, i) => {
      let input = InputUIL.create(`${item}_folder`, null, null, !!UIL.global);
      let data = {};
      data.label = input.get("label") || "Item";
      data.value = input.getNumber("percent") || 0;
      data.arbitrary = input.get("arbitrary");
      _data.push(data);
      _map[data.label] = data;
      if (UIL.global) {
        Render.start(_ => {
          data.label = input.get("label") || "Item";
          data.value = input.getNumber("percent") || 0;
        }, 10);
      }
    });
  })();
  this.setState = function (array) {
    for (let index = 0; index < array.length; index++) {
      if (!_items[index]) {
        _items.push(`${_id}_${Utils.timestamp()}`);
      }
    }
    if (_items.length > array.length) {
      _items = _items.slice(0, array.length);
    }
    _items.forEach((item, i) => {
      let data = array[i];
      let input = InputUIL.create(`${item}_folder`, null);
      input.setValue("label", data.label);
      if (data.percent) {
        input.setValue("percent", data.percent);
      }
      if (data.arbitrary) {
        input.setValue("percent", data.arbitrary);
      }
    });
    UILStorage.set(`${_id}_list_items`, JSON.stringify(_items));
  };
  this.lock = function () {
    if (!_config.lock) {
      _config.lock = true;
      if (UIL.global) {
        UILStorage.set(`${_id}_config`, JSON.stringify(_config));
      }
    }
    return this;
  };
  this.rails = function () {
    if (!_config.rails) {
      _config.rails = true;
      if (UIL.global) {
        UILStorage.set(`${_id}_config`, JSON.stringify(_config));
      }
    }
    return this;
  };
  this.getData = function () {
    return _data;
  };
  this.get = function (key) {
    return _map[key];
  };
});
Class(function CameraLookAtHelper() {
  Inherit(this, Component);
  const _this = this;
  let _camera;
  let _object;
  let _defaultLookAt;
  let _tweener = {
    alpha: 0
  };
  let _lookAt = new Vector3();
  function update() {
    _lookAt.copy(_defaultLookAt);
    if (_tweener.alpha > 0) {
      _lookAt.lerp(_object.position, _tweener.alpha, false);
    }
  }
  _this.get("tweener", () => _tweener);
  _this.create = async function (camera, object, tween) {
    _camera = camera;
    _object = object;
    _defaultLookAt = _camera.lookAt;
    await tween.loaded();
    _camera.lookAt = _lookAt;
    _this.events.sub(tween, TweenUIL.UPDATED, update);
  };
});
Class(function TweenUIL() {
  Inherit(this, Component);
  const _this = this;
  var _getServerTime;
  var _folders = {};
  var _activeFolder = "Tweens";
  var _cache = {};
  var _counters = {};
  var _synchronizedTweens = [];
  function synchronizedPlaybackLoop() {
    let i = _synchronizedTweens.length - 1;
    if (i < 0) {
      return;
    }
    let serverTime = _getServerTime();
    while (i >= 0) {
      let tween = _synchronizedTweens[i];
      if (tween.seekImmediate) {
        let duration = tween.duration * 1000;
        let progress = serverTime % duration / duration;
        tween.seekImmediate(progress);
        i -= 1;
      } else {
        _synchronizedTweens.splice(i, 1);
        if (_synchronizedTweens.length === 0) {
          _this.stopRender(synchronizedPlaybackLoop);
          break;
        }
      }
    }
  }
  _this.jsons = {};
  this.TOGGLE = "tweenuil_toggle";
  Theatre.core.setCoreRafDriver(Theatre.core.createRafDriver({
    name: "no-op driver"
  }));
  _this.startRender(synchronizedPlaybackLoop);
  this.create = function (name, config, group) {
    if (typeof group == "boolean") {
      group = undefined;
    }
    let noCache = false;
    if (group == "nocache") {
      _counters[name] = (_counters[name] || 0) + 1;
      noCache = true;
      group = undefined;
    }
    let folderName = _activeFolder;
    if (typeof group == "string") {
      folderName = group;
      group = null;
    }
    if (!_folders[folderName]) {
      (function initFolder() {
        if (UIL.global) {
          let folder = new UILFolder(_activeFolder, {
            label: _activeFolder,
            closed: true
          });
          _folders[_activeFolder] = folder;
          UIL.global.add(folder);
        }
      })();
    }
    if (!_cache[name] || noCache) {
      let tween = new TweenUILConfig(name, config, group || _folders[folderName], _counters[name]);
      tween._bindOnDestroy(_ => {
        delete _cache[name];
      });
      _cache[name] = tween;
    }
    return _cache[name];
  };
  this.setFolder = function (name) {
    _activeFolder = name;
  };
  this.setServerTimeGetter = function (getServerTime) {
    _getServerTime = getServerTime;
  };
  this.playSynchronized = async function (tween) {
    if (_getServerTime) {
      await tween.preload();
      tween.progress;
      tween.manualRender = true;
      _synchronizedTweens.unshift(tween);
    } else {
      console.error("Need to call TweenUIL.setServerTimeGetter(() => time) before using TweenUIL.playSynchronized()");
    }
  };
  this.stopSynchronized = function (tween) {
    _synchronizedTweens.remove(tween);
  };
}, "static");
Class(function TweenUILAnchor() {
  Inherit(this, Object3D);
  this.isTweenAnchor = true;
});
Class(function TweenUILConfig(_name, _config, _group, _noCache) {
  Inherit(this, Component);
  const _this = this;
  var _input;
  var _editor;
  var _promise;
  var _project;
  var _meshes;
  var _keyframes;
  var _pathVisualization;
  var _projectInstanceId;
  var _objectsWithTracks;
  var _savedState;
  var _rafDriver;
  var _layersWithWarnings = {};
  var _flatMap = {};
  var _sheets = {};
  var _duration = 0;
  var _manualRender = false;
  var _changedKeys = {};
  var _cameras = [];
  var _audioFile = false;
  function loop() {
    _this.events.fire(TweenUIL.BEFORE_UPDATE);
    Object.keys(_flatMap).forEach(key => _changedKeys[key] = false);
    _rafDriver.tick(Render.TIME);
    _this.events.fire(TweenUIL.UPDATED, {
      changed: _changedKeys
    });
    _cameras.forEach(camera => camera.update());
  }
  function initObjectsWithTracks(state) {
    _objectsWithTracks ||= {};
    [state.staticOverrides?.byObject, state.sequence?.tracksByObject].filter(Boolean).forEach(table => {
      Object.keys(table).forEach(key => {
        let parts = key.split(" » ");
        let name = parts.length > 1 ? parts.last() : key;
        let matches = /(.*)_(shader|behavior)$/.exec(name);
        if (matches) {
          name = matches[1];
        }
        _objectsWithTracks[name] = true;
      });
    });
  }
  function ignoreObject(name, layoutName) {
    return !!_objectsWithTracks && !_objectsWithTracks[name];
  }
  function findTrueDuration(sequence) {
    let duration = 0;
    let tracks = sequence.tracksByObject;
    for (let k1 in tracks) {
      let obj = tracks[k1];
      if (k1 == "tween_anchor") {
        findAnchorKeyframes(obj);
      }
      for (let k2 in obj.trackData) {
        let trackData = obj.trackData[k2];
        for (let k3 in trackData.keyframes) {
          let keyframe = trackData.keyframes[k3];
          if (keyframe.position) {
            duration = Math.max(duration, keyframe.position);
          }
        }
      }
    }
    return duration;
  }
  function checkDuration() {
    if (_duration === 0) {
      for (let key in _sheets) {
        _duration = Math.max(_duration, _sheets[key].length);
      }
    }
  }
  function findAnchorKeyframes(obj) {
    for (let k1 in obj) {
      for (let k2 in obj[k1]) {
        let keyframes = obj[k1][k2].keyframes;
        if (keyframes) {
          _keyframes = keyframes;
        }
      }
    }
  }
  async function play(options = {}) {
    if (!_config.sheets) {
      await prepareConfig();
      linkLocally();
    }
    checkDuration();
    for (let key in _sheets) {
      if (!options.disableAutoPosition) {
        _sheets[key].sequence.position = options?.direction === "reverse" ? _duration : 0;
      }
      _sheets[key].sequence.play({
        ...options,
        rafDriver: _rafDriver
      });
    }
    return _promise = _this.wait(_duration * 1000);
  }
  function linkLocally() {
    makeSendable().sheets.forEach(obj => {
      const sheet = _sheets[_config.mergedSheetName];
      if (sheet) {
        for (let key in obj) {
          for (let key2 in obj[key]) {
            let finalObj = obj[key][key2];
            if (typeof finalObj.r == "number" && typeof finalObj.g == "number" && typeof finalObj.b == "number") {
              Object.assign(finalObj, Theatre.core.types.rgba(finalObj));
            }
          }
          sheet.object(getTrackNameFromKey(key), obj[key]).onValuesChange(newValue => {
            _changedKeys[key] = true;
            completeDataLink(newValue, _flatMap[key]);
          }, _rafDriver);
        }
      }
    });
  }
  function getTrackNameFromKey(key, disambiguate = false) {
    let name = key.split("&");
    let prefix = name[0];
    name.shift();
    name = name.join("_");
    if (disambiguate) {
      name = `${prefix} » ${name}`;
    }
    return name;
  }
  async function prepareConfig() {
    let array = Array.isArray(_config) ? _config : [_config];
    _config = {};
    if (_audioFile) {
      _config.audioFile = _audioFile;
    }
    _config.nudgeMultiplier = 0.05;
    let sheet = {};
    _config.sheets = [sheet];
    for (let index = 0; index < array.length; index++) {
      let layoutName;
      let objects = array[index];
      let options = {};
      if (objects instanceof SceneLayout) {
        layoutName = objects.name;
        options.isSceneLayout = true;
        objects = await getObjectsFromLayout(objects);
      } else {
        if (typeof objects != "object") {
          throw "TweenUIL :: Type not supported";
        }
        if (index === 0) {
          let obj0 = objects[Object.keys(objects)[0]];
          if (obj0 instanceof Mesh) {
            layoutName = "Scene";
          } else if (obj0.uniforms) {
            layoutName = "Shader";
          } else if (isElement(obj0)) {
            layoutName = "Elements";
          }
        }
      }
      layoutName ||= `Scene${index + 1}`;
      mergeSheets(sheet, createSheetFromObjects(objects, layoutName, options));
      if (index === 0) {
        _config.mergedSheetName = layoutName;
      }
    }
    _this.flag("isLoaded", true);
  }
  function mergeSheets(sheet1, sheet2) {
    let usedNames = {};
    Object.keys(sheet1).forEach(key => {
      usedNames[getTrackNameFromKey(key)] = true;
    });
    Object.keys(sheet2).forEach(key => {
      let name = getTrackNameFromKey(key);
      let newKey = key;
      if (usedNames[name]) {
        name = getTrackNameFromKey(key, true);
        newKey = `${key.split("&")[0]}&${name}`;
        _flatMap[newKey] = _flatMap[key];
        delete _flatMap[key];
      }
      usedNames[name] = true;
      sheet1[newKey] = sheet2[key];
    });
    return sheet1;
  }
  function makeEulerLink(layer, key) {
    return {
      copy: obj => {
        layer[key].set(Math.radians(obj.x), Math.radians(obj.y), Math.radians(obj.z));
      },
      get x() {
        return Math.degrees(layer[key].x);
      },
      get y() {
        return Math.degrees(layer[key].y);
      },
      get z() {
        return Math.degrees(layer[key].z);
      }
    };
  }
  function getMeshObject(layer, parent, layerName) {
    if (parent?.isTweenAnchor) {
      let obj = {
        anchor: {
          anchor: 0,
          link: {
            copy() {}
          }
        }
      };
      return obj;
    }
    layer.rotationLink = makeEulerLink(layer, "rotation");
    let obj = {
      position: {
        x: layer.position.x,
        y: layer.position.y,
        z: layer.position.z,
        link: layer.position
      },
      scale: {
        x: layer.scale.x,
        y: layer.scale.y,
        z: layer.scale.z,
        link: layer.scale
      },
      rotation: {
        x: Math.degrees(layer.rotation.x),
        y: Math.degrees(layer.rotation.y),
        z: Math.degrees(layer.rotation.z),
        link: layer.rotationLink
      }
    };
    if (layer._cameraUIL) {
      obj.cameraPos = {
        x: parent.position.x,
        y: parent.position.y,
        z: parent.position.z,
        link: {
          copy(from) {
            parent.move(from);
          }
        }
      };
      obj.projection = {
        zoom: parent.zoom,
        fov: parent.getFOV(),
        near: parent.near,
        far: parent.far,
        link: {
          copy(from) {
            parent.setProjectionProperties(from);
          }
        }
      };
      obj.lookAt = {
        x: parent.lookAt.x,
        y: parent.lookAt.y,
        z: parent.lookAt.z,
        link: parent.lookAt
      };
      obj.moveXY = {
        x: parent.moveXY.x,
        y: parent.moveXY.y,
        link: parent.moveXY
      };
      obj.cameraRotation = {
        x: Math.degrees(parent.cameraRotation.x),
        y: Math.degrees(parent.cameraRotation.y),
        z: Math.degrees(parent.cameraRotation.z),
        link: makeEulerLink(parent, "cameraRotation")
      };
      obj.viewportFocus = {
        x: parent.viewportFocus.x,
        y: parent.viewportFocus.y,
        link: parent.viewportFocus
      };
      let camera = layer.classRef;
      camera.manualRender = true;
      _cameras.push(camera);
    }
    if (UIL.global) {
      _meshes ||= [];
      layer._uilLayerName = layerName;
      _meshes.push(layer);
    }
    if (parent?.tweenToggle) {
      obj.toggle = {
        on: 0,
        link: {
          copy: event => {
            if (event.on == 0 && parent.flag("tweenToggle")) {
              parent.flag("tweenToggle", false);
              parent.events.fire(TweenUIL.TOGGLE, {
                on: false
              });
            } else if (event.on == 1 && !parent.flag("tweenToggle")) {
              parent.events.fire(TweenUIL.TOGGLE, {
                on: true
              });
              parent.flag("tweenToggle", true);
            }
          }
        }
      };
    }
    return obj;
  }
  function getShaderObject(shader) {
    let obj = {};
    for (let key in shader.uniforms) {
      let uniform = shader.uniforms[key];
      let value = uniform.value;
      if (value !== undefined && (!uniform.ignoreUIL || !!uniform.enableTweenUIL) && key != "HZ") {
        if (typeof value == "number") {
          obj[key] = {
            value: value,
            link: uniform
          };
        } else if (value instanceof Vector2) {
          obj[key] = {
            x: value.x,
            y: value.y,
            link: value
          };
        } else if (value instanceof Vector3) {
          obj[key] = {
            x: value.x,
            y: value.y,
            z: value.z,
            link: value
          };
        } else if (value instanceof Vector4) {
          obj[key] = {
            x: value.x,
            y: value.y,
            z: value.z,
            w: value.w,
            link: value
          };
        } else if (value instanceof Color) {
          obj[key] = {
            r: value.r,
            g: value.g,
            b: value.b,
            a: 1,
            link: value
          };
        }
      }
    }
    return obj;
  }
  function isElement(object) {
    return !!object?.div?.hydraObject || GLUIObject !== undefined && (object instanceof GLUIObject || object instanceof GLUIText);
  }
  function getElementObject($element) {
    let obj = {
      _config: {
        nudgeMultiplier: 1
      }
    };
    if ($element.x !== undefined) {
      obj.x = {
        value: $element.x,
        link: $element
      };
    }
    if ($element.y !== undefined) {
      obj.y = {
        value: $element.y,
        link: $element
      };
    }
    if ($element.z !== undefined) {
      obj.z = {
        value: $element.z,
        link: $element
      };
    }
    if ($element.scale !== undefined) {
      obj.scale = {
        value: $element.scale,
        link: $element
      };
    }
    if ($element.scaleX !== undefined) {
      obj.scaleX = {
        value: $element.scaleX,
        link: $element
      };
    }
    if ($element.scaleY !== undefined) {
      obj.scaleY = {
        value: $element.scaleY,
        link: $element
      };
    }
    if ($element.rotation !== undefined) {
      obj.rotation = {
        value: $element.rotation,
        link: $element
      };
    }
    if ($element.rotationX !== undefined) {
      obj.rotationX = {
        value: $element.rotationX,
        link: $element
      };
    }
    if ($element.rotationY !== undefined) {
      obj.rotationY = {
        value: $element.rotationY,
        link: $element
      };
    }
    if ($element.rotationZ !== undefined) {
      obj.rotationZ = {
        value: $element.rotationZ,
        link: $element
      };
    }
    if ($element.alpha !== undefined) {
      obj.alpha = {
        value: $element.alpha,
        link: $element
      };
    }
    return obj;
  }
  function getPlainObject(object) {
    let obj = {};
    for (let key in object) {
      let value = object[key];
      if (typeof value == "number") {
        obj[key] = {
          value: value,
          link: object
        };
      } else if (value instanceof Vector2) {
        obj[key] = {
          x: value.x,
          y: value.y,
          link: value
        };
      } else if (value instanceof Vector3) {
        obj[key] = {
          x: value.x,
          y: value.y,
          z: value.z,
          link: value
        };
      } else if (value instanceof Vector4) {
        obj[key] = {
          x: value.x,
          y: value.y,
          z: value.z,
          w: value.w,
          link: value
        };
      } else if (value instanceof Color) {
        obj[key] = {
          r: value.r,
          g: value.g,
          b: value.b,
          a: 1,
          link: value
        };
      }
    }
    if (Object.keys(obj).length) {
      return obj;
    }
  }
  async function getObjectsFromLayout(layout) {
    let layers = await layout.getAllLayers();
    let objects = {};
    for (let key in layers) {
      let layer = layers[key];
      if (!ignoreObject(key, layout.name)) {
        if (layer.animates !== false) {
          if (layer.ready && !layer.disabled) {
            await layer.ready();
          }
          objects[key] = layer;
        }
      }
    }
    return objects;
  }
  function createSheetFromObjects(objects, layoutName, {
    isSceneLayout: isSceneLayout
  }) {
    let sheet = {};
    for (let name in objects) {
      let object = objects[name];
      let key = `${layoutName}&${name}`;
      if (ignoreObject(name)) {
        continue;
      }
      let matched = false;
      if (object.uniforms) {
        _flatMap[key] = sheet[key] = getShaderObject(object);
      } else if (isElement(object)) {
        _flatMap[key] = sheet[key] = getElementObject(object);
      } else {
        if (object instanceof Mesh || object instanceof Group) {
          _flatMap[key] = sheet[key] = getMeshObject(object, null, key);
          matched = true;
        }
        if (object.shader) {
          _flatMap[`${key}&shader`] = sheet[`${key}&shader`] = getShaderObject(object.shader);
          matched = true;
        }
        if (object.behavior) {
          _flatMap[`${key}&behavior`] = sheet[`${key}&behavior`] = getShaderObject(object.behavior);
          matched = true;
        }
        if (object.group) {
          _flatMap[key] = sheet[key] = getMeshObject(object.group, object, key);
          matched = true;
        }
        if (!matched && !isSceneLayout) {
          let obj = getPlainObject(object);
          if (obj) {
            _flatMap[key] = sheet[key] = obj;
          } else {
            console.warn(`Unclear how to animate object ${key}`, object);
          }
        }
      }
    }
    return sheet;
  }
  function makeSendable() {
    const cleanObject = obj => {
      let newObj = {};
      for (let key in obj) {
        if (key != "link") {
          newObj[key] = obj[key];
        }
      }
      return newObj;
    };
    let obj = {
      sheets: [],
      nudgeMultiplier: _config.nudgeMultiplier
    };
    if (_audioFile) {
      obj.audioFile = _audioFile;
    }
    obj.filePath = Assets.getPath(`assets/data/timeline-${_name}.json`);
    if (!obj.filePath.includes("http")) {
      obj.filePath = Hydra.absolutePath(obj.filePath);
    }
    _config.sheets.forEach(sheet => {
      let newSheet = {};
      for (let key in sheet) {
        let top = sheet[key];
        newSheet[key] = {};
        for (let key2 in top) {
          newSheet[key][key2] = cleanObject(top[key2]);
        }
      }
      obj.sheets.push(newSheet);
    });
    return obj;
  }
  function completeDataLink(dataObj, realObj) {
    let transform;
    for (let key2 in realObj) {
      if (key2 === "_config") {
        continue;
      }
      let valueObj = dataObj[key2];
      let link = realObj[key2].link;
      if (valueObj.value !== undefined) {
        if (!Object.prototype.hasOwnProperty.call(link, key2) && Object.prototype.hasOwnProperty.call(link, "value")) {
          link.value = valueObj.value;
        } else {
          link[key2] = valueObj.value;
        }
        transform = link.transform;
        if (transform && key2 == "alpha") {
          link.css("opacity", valueObj.value);
        }
      } else {
        link.copy(valueObj);
      }
    }
    if (transform) {
      transform();
    }
  }
  function linkData(data) {
    for (let key in data) {
      let dataObj = data[key];
      let realObj = _flatMap[key];
      _changedKeys[key] = true;
      completeDataLink(dataObj, realObj);
    }
  }
  async function openEditor() {
    if (!_config.sheets) {
      await prepareConfig();
    }
    if (_editor) {
      _editor.close();
    }
    (_editor = new UILExternalTimeline(_name, 800, 1200, makeSendable())).onMessage = linkData;
    _editor.onVisualizePath = handleVisualizePath;
    _editor.onPositionChange = onPositionChange;
    _this.state.editorOpen = true;
    _editor.onDestroy = _ => {
      _editor = null;
      _this.state.editorOpen = false;
      handleVisualizePath({});
      _meshes?.forEach(mesh => {
        if (mesh._cameraUIL) {
          mesh._cameraUIL.tweenUIL_groupPos = null;
          mesh._cameraUIL.tweenUIL_scale = null;
          mesh._cameraUIL.tweenUIL_rotation = null;
          mesh._cameraUIL.tweenUIL_position = null;
          mesh._cameraUIL.tweenUIL_zoom = null;
          mesh._cameraUIL.tweenUIL_fov = null;
          mesh._cameraUIL.tweenUIL_near = null;
          mesh._cameraUIL.tweenUIL_far = null;
          mesh._cameraUIL.tweenUIL_lookAt = null;
          mesh._cameraUIL.tweenUIL_cameraRotation = null;
          mesh._cameraUIL.tweenUIL_viewportFocus = null;
        }
        if (mesh._meshUIL) {
          mesh._meshUIL.tweenUIL_scale = null;
          mesh._meshUIL.tweenUIL_position = null;
          mesh._meshUIL.tweenUIL_rotation = null;
        }
      });
    };
    _meshes?.forEach(mesh => {
      if (mesh._cameraUIL) {
        mesh._cameraUIL.tweenUIL_groupPos = value => _editor.sendUpdate(mesh._uilLayerName, value, "position");
        mesh._cameraUIL.tweenUIL_scale = value => _editor.sendUpdate(mesh._uilLayerName, value, "scale");
        mesh._cameraUIL.tweenUIL_rotation = value => _editor.sendUpdate(mesh._uilLayerName, value, "rotation");
        mesh._cameraUIL.tweenUIL_position = value => _editor.sendUpdate(mesh._uilLayerName, value, "cameraPos");
        mesh._cameraUIL.tweenUIL_zoom = value => _editor.sendUpdate(mesh._uilLayerName, {
          zoom: value
        }, "projection");
        mesh._cameraUIL.tweenUIL_fov = value => _editor.sendUpdate(mesh._uilLayerName, {
          fov: value
        }, "projection");
        mesh._cameraUIL.tweenUIL_near = value => _editor.sendUpdate(mesh._uilLayerName, {
          near: value
        }, "projection");
        mesh._cameraUIL.tweenUIL_far = value => _editor.sendUpdate(mesh._uilLayerName, {
          far: value
        }, "projection");
        mesh._cameraUIL.tweenUIL_lookAt = value => _editor.sendUpdate(mesh._uilLayerName, value, "lookAt");
        mesh._cameraUIL.tweenUIL_cameraRotation = value => _editor.sendUpdate(mesh._uilLayerName, value, "cameraRotation");
        mesh._cameraUIL.tweenUIL_viewportFocus = value => _editor.sendUpdate(mesh._uilLayerName, value, "viewportFocus");
      } else if (mesh._meshUIL) {
        mesh._meshUIL.tweenUIL_position = value => _editor.sendUpdate(mesh._uilLayerName, value, "position");
        mesh._meshUIL.tweenUIL_scale = value => _editor.sendUpdate(mesh._uilLayerName, value, "scale");
        mesh._meshUIL.tweenUIL_rotation = value => _editor.sendUpdate(mesh._uilLayerName, value, "rotation");
      }
    });
  }
  function updateKeyframeData() {
    for (let key in _sheets) {
      _this.keyframeTotalProgress = _keyframes.positionObject.position / _sheets[key].length;
    }
    _this.keyframeIndex = _keyframes.current;
    _this.keyframeLocalProgress = Math.fract(_keyframes.positionObject.position);
  }
  function updateKeyframeLoop(hz) {
    _keyframes.positionObject.position = Math.lerp(_keyframes.positionObject.target, _keyframes.positionObject.position, hz * 0.07, false);
    for (let key in _sheets) {
      _sheets[key].sequence.position = _keyframes.positionObject.position;
    }
    updateKeyframeData();
  }
  function onPositionChange(position) {
    _this.state.editorPosition = position;
  }
  function handleVisualizePath(data) {
    if (!_pathVisualization && !data.position) {
      return;
    }
    let object;
    _pathVisualization ||= _this.initClass(TweenUILPathVisualization);
    if (data.sheetId) {
      let parts = data.objectKey.split(" » ");
      let prefix = parts.length > 1 ? parts[0] : data.sheetId;
      let objectKey = parts.length > 1 ? parts.last() : data.objectKey;
      let key = `${prefix}&${objectKey}`;
      object = _meshes.find(({
        _uilLayerName: _uilLayerName
      }) => _uilLayerName === key);
      if (!object && parts.length <= 1) {
        object = _meshes.find(({
          _uilLayerName: _uilLayerName
        }) => _uilLayerName?.split("&")?.[1] === objectKey);
      }
      if (!object && !_layersWithWarnings[key]) {
        console.warn(`Couldn’t find mesh for object “${key}”.`);
        _layersWithWarnings[key] = true;
      }
    }
    _pathVisualization.object = object;
    _pathVisualization.update(data);
  }
  (async function () {
    _this.state = AppState.createLocal({
      editorOpen: false,
      editorPosition: 0
    });
    (function initRafDriver() {
      _rafDriver = Theatre.core.createRafDriver({
        name: ["TweenUIL", _name, _noCache].filter(Boolean).join("_")
      });
      _this.startRender(loop);
    })();
    (_input = InputUIL.create(_name + "_tween", _group)).setLabel(_name);
    _input.addButton("edit", {
      label: "Edit",
      actions: [{
        title: "Editor",
        callback: openEditor
      }]
    });
    try {
      _savedState = TweenUIL.jsons[_name];
      if (_savedState?.then) {
        _savedState = await _savedState;
      }
      if (!_savedState) {
        let promise = get(Assets.getPath(`assets/data/timeline-${_name}.json`));
        if (_noCache) {
          TweenUIL.jsons[_name] = promise;
        }
        if (typeof (_savedState = await promise) == "string") {
          throw new Error("Malformed TweenUIL timeline");
        }
      }
      if (_noCache) {
        _projectInstanceId = `instance_${_noCache}`;
        TweenUIL.jsons[_name] = _savedState;
      }
    } catch {
      if (Hydra.LOCAL) {
        console.warn(`No saved TweenUIL timeline “timeline-${_name}.json”, create one with the Editor`);
      }
      _savedState = {
        sheetsById: {},
        definitionVersion: "0.4.0",
        revisionHistory: []
      };
    }
    _project = Theatre.core.getProject(_name, {
      state: _savedState
    });
    _this._bindOnDestroy(_ => {
      _project.destroy();
    });
    await _project.ready;
    for (let key in _savedState.sheetsById) {
      _sheets[key] = _project.sheet(key, {
        instanceId: _projectInstanceId
      });
      let state = _savedState.sheetsById[key];
      if (!_group) {
        initObjectsWithTracks(state);
      }
      _sheets[key].length = findTrueDuration(state.sequence);
    }
    _input.addButton("play", {
      label: "Play",
      actions: [{
        title: "Play",
        callback: play
      }]
    });
    _input.addRange("Scrub", 0, {
      min: 0,
      max: 1,
      step: 0.0005
    });
    _input.onUpdate = async key => {
      if (key == "Scrub") {
        if (!_config.sheets) {
          await play();
        }
        let value = _input.getNumber("Scrub");
        _this.seek(value);
      }
    };
    _this.flag("ready", true);
  })();
  this.play = async function (options) {
    await _this.wait("ready");
    return play(options);
  };
  this.seek = function (value) {
    if (_this.flag("ready")) {
      checkDuration();
      for (let key in _sheets) {
        _sheets[key].sequence.position = Math.min(_sheets[key].length, _duration * value);
      }
    }
  };
  this.seekImmediate = function (value) {
    _this.seek(value);
    loop();
  };
  this.promise = async function () {
    await _this.wait("ready");
    return _promise;
  };
  this.setLabel = function (label) {
    if (_input) {
      _input.setLabel(label);
    }
  };
  this.preload = async function () {
    await _this.wait("ready");
    if (_config.sheets) {
      if (!_this.flag("isLoaded")) {
        return _this.wait("isLoaded");
      }
    } else {
      await prepareConfig();
      linkLocally();
    }
    _this.seek(0);
  };
  this.loaded = async function () {
    if (!_this.flag("isLoaded") && _config.sheets) {
      return _this.wait("isLoaded");
    }
    await _this.preload();
  };
  this.seekToKeyframe = async function (index) {
    if (!_this.flag("isLoaded")) {
      await _this.preload();
    }
    if (!_keyframes) {
      return console.warn("TweenUILConfig :: Missing keyframes! Add tween_anchor layer");
    }
    _keyframes.current = index;
    _keyframes.positionObject = {
      position: _keyframes[index].position,
      target: _keyframes[index].position
    };
    _this.seek(_keyframes[index].position);
    updateKeyframeData();
    _this.startRender(updateKeyframeLoop, RenderManager.NATIVE_FRAMERATE);
  };
  this.playToKeyframe = async function (index, time, ease = "linear", delay) {
    await _this.wait("ready");
    if (!_keyframes.positionObject) {
      await _this.seekToKeyframe(0);
    }
    let nextKeyframe = _keyframes[index];
    let currentKeyframe = _keyframes[_keyframes.current];
    if (!nextKeyframe) {
      return;
    }
    let position = nextKeyframe.position;
    time ||= Math.abs(nextKeyframe.position - currentKeyframe.position) * 1000;
    _keyframes.tween &&= clearTween(_keyframes.tween);
    _keyframes.current = index;
    _this.flag("playingToKeyframe", true, time + 50);
    _keyframes.tween = tween(_keyframes.positionObject, {
      target: position
    }, time, ease, delay);
    return _keyframes.tween.promise();
  };
  this.peekInKeyframeDirection = function (dir, percent) {
    if (!_keyframes || _this.flag("playingToKeyframe")) {
      return;
    }
    let currentKeyframe = _keyframes[_keyframes.current];
    let nextKeyframe = _keyframes[_keyframes.current + dir];
    if (nextKeyframe) {
      _keyframes.positionObject.target = Math.mix(currentKeyframe.position, nextKeyframe.position, percent);
    }
  };
  this.playToNextKeyframe = async function (time, ease, delay) {
    return this.playToKeyframe(_keyframes.current + 1, time, ease, delay);
  };
  this.playToPrevKeyframe = async function (time, ease, delay) {
    return this.playToKeyframe(_keyframes.current - 1, time, ease, delay);
  };
  this.playToDirKeyframe = async function (dir, time, ease, delay) {
    return this.playToKeyframe(_keyframes.current + dir, time, ease, delay);
  };
  this.get("position", _ => {
    let position = 0;
    for (let key in _sheets) {
      position = Math.max(position, _sheets[key]?.sequence?.position || 0);
    }
    if (_this.state.editorOpen) {
      position = _this.state.editorPosition;
    }
    return position;
  });
  this.get("progress", _ => {
    checkDuration();
    return _this.position / _duration;
  });
  _this.get("duration", () => _duration);
  this.get("totalKeyframes", _ => _keyframes ? _keyframes.length : 0);
  this.get("currentKeyframe", _ => _keyframes ? _keyframes.current : 0);
  this.get("keyframeValue", _ => {
    if (!_keyframes) {
      return 0;
    }
    let position = _this.position;
    for (let index = 0; index < _keyframes.length; ++index) {
      let keyframe = _keyframes[index];
      if (position >= keyframe.position) {
        let nextKeyframe = _keyframes[index + 1];
        if (!nextKeyframe) {
          return keyframe.value;
        }
        if (position < nextKeyframe.position) {
          return Math.range(position, keyframe.position, nextKeyframe.position, keyframe.value, nextKeyframe.value, true);
        }
      }
    }
    return _keyframes[0]?.value || 0;
  });
  _this.get("keyframeSection", _ => Math.fract(_this.keyframeValue));
  _this.getPositionAtKeyframeValue = keyframeValue => {
    let index = Math.floor(keyframeValue);
    let position = _keyframes[index]?.position || 0;
    let progress = Math.fract(keyframeValue);
    if (progress) {
      let nextPosition = _keyframes[index + 1]?.position;
      if (nextPosition) {
        position = Math.mix(position, nextPosition, progress);
      }
    }
    return position;
  };
  _this.getProgressAtKeyframeValue = keyframeValue => {
    checkDuration();
    return _this.getPositionAtKeyframeValue(keyframeValue) / _duration;
  };
  _this.getTrackData = function (objectName) {
    for (let key in _savedState.sheetsById) {
      let tracks = _savedState.sheetsById[key].sequence.tracksByObject;
      if (tracks[objectName]) {
        return tracks[objectName];
      }
    }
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
  this.get("sheets", () => _sheets);
  _this.update = () => {
    if (!_manualRender && !!Hydra.LOCAL && !_this.flag("manualRenderWarned")) {
      console.warn("Set manualRender to true if using TweenUIL.update()");
      _this.flag("manualRenderWarned", true);
    }
    loop();
  };
  _this.setAudio = async function (path) {
    await _this.loaded();
    let source = Assets.getPath(path);
    for (let sheet in _this.sheets) {
      _this.sheets[sheet].sequence.attachAudio({
        source: source
      });
    }
    _audioFile = source;
    if (_config) {
      _config.audioFile = source;
    }
  };
}, () => {
  TweenUIL.BEFORE_UPDATE = "TweenUIL.BEFORE_UPDATE";
  TweenUIL.UPDATED = "TweenUIL.UPDATED";
});
Class(function UILFile(_offline, _path) {
  Inherit(this, Component);
  this.load = async function () {
    let path = window.UIL_STATIC_PATH || "assets/data/uil.json";
    try {
      let data = await get(path);
      if (typeof data == "string") {
        if (Hydra.LOCAL) {
          return null;
        } else {
          return {};
        }
      } else {
        return data;
      }
    } catch (error) {
      return {};
    }
  };
  this.save = async function (sessionData, data) {
    Dev.writeFile(window.UIL_STATIC_PATH || "assets/data/uil.json", data);
    if (_offline) {
      let partial = {};
      try {
        partial = await get("assets/data/uil-partial.json", data);
        for (let key in sessionData) {
          partial[key] = sessionData[key];
        }
      } catch (error) {
        partial = sessionData;
      }
      Dev.writeFile("assets/data/uil-partial.json", partial);
      Storage.set("uil_update_partial", true);
    }
  };
});
Class(function UILStorage() {
  Inherit(this, Component);
  const _this = this;
  var _storage;
  var _platform;
  var _fs;
  var _keys;
  var _storeIds = [];
  var _data = {};
  var _dataSession = {};
  var _id = window.UIL_ID || "default";
  var _remote = window.UIL_REMOTE || false;
  window.UIL_ID = _id = _id.replaceAll(/[^a-zA-Z0-9 _-]/g, "");
  this.SAVE = "uil_save";
  this.state = AppState.createLocal();
  const OFFLINE_FIREBASE = Utils.query("offlineFB");
  function clearOfflineData() {
    Storage.set("uil_update_partial", false);
    Dev.writeFile("assets/data/uil-partial.json", {});
  }
  async function init() {
    if (_fs) {
      _fs.destroy();
    }
    _fs = _this.initClass(uilFile() ? UILFile : UILRemote, OFFLINE_FIREBASE);
    let data = await _fs.load();
    if (data === null) {
      let remoteFs = _this.initClass(UILRemote);
      let remoteData = await remoteFs.load();
      if (confirm("Looks like the local uil.json has merge conflicts, do you want to sync from Firebase and resolve it?")) {
        _data[_id] = remoteData;
        await write();
        window.location.reload();
      } else {
        data = {};
      }
    }
    for (let key in data) {
      _this.state.set(key, data[key]);
    }
    _data[_id] = data;
    _this.loaded = true;
    if (!OFFLINE_FIREBASE && Storage.get("uil_update_partial") && !uilFile()) {
      if (!confirm("Looks like you have UIL data captured offline, do you want to sync it to Firebase?")) {
        return clearOfflineData();
      }
      let data = await get("assets/data/uil-partial.json");
      for (let key in data) {
        _this.set(key, data[key]);
      }
      write(true, true);
      clearOfflineData();
    }
  }
  async function write(direct, silent) {
    let prevent = false;
    let e = {
      prevent: _ => prevent = true
    };
    _this.events.fire(_this.SAVE, e);
    if (!!direct || !(e.wait && (await e.wait()), prevent)) {
      _fs.save(_dataSession, _data[_id]);
      _dataSession = {};
      if (!silent) {
        __body.css({
          display: "none"
        });
        _this.delayedCall(() => {
          __body.css({
            display: "block"
          });
        }, 100);
      }
    }
  }
  function uilFile() {
    return !Utils.query("editMode") && (!Hydra.LOCAL || (!window.Config || !Config.PLATFORM_CONFIG || !Utils.query("uil")) && (!!Device.mobile || !!OFFLINE_FIREBASE || !!window._BUILT_ && !Hydra.LOCAL || !!window.AURA || !!window._UIL_FILE_ || !window._FIREBASE_UIL_ && !window.UIL_ID || !Device.detect("hydra") && !Utils.query("uil")));
  }
  Hydra.ready(async _ => {
    if (window.Platform && Platform.isDreamPlatform && Config.PLATFORM_CONFIG) {
      (async function initLocalCached() {
        _fs = _this.initClass(UILFile);
        _data[_id] = await _fs.load();
        _this.loaded = true;
      })();
    } else if (!Hydra.LOCAL || !window.Platform || !window.Platform.isPlatform) {
      init();
    }
    if (Utils.query("editMode") || Hydra.LOCAL && window.Platform && window.Platform.isDreamPlatform && Utils.query("uil") || Hydra.LOCAL && !Device.mobile && !window._BUILT_ && (Utils.query("uil") || Device.detect("hydra"))) {
      __window.bind("keydown", event => {
        if ((event.ctrlKey || event.metaKey) && event.keyCode == 83) {
          event.preventDefault();
          write();
        }
      });
    }
  });
  this.reload = function (id, path, persist) {
    _this.loaded = false;
    _platform ||= _id;
    if (persist) {
      _storeIds.push(id);
    }
    _id = id;
    window.UIL_ID = id;
    window.UIL_STATIC_PATH = path;
    init();
  };
  this.set = function (key, value) {
    if (value === undefined) {
      return console.warn(`Trying to set UILStorage with an undefined value for ${key}`);
    }
    _this.state.set(key, value);
    if (value === null) {
      delete _data[_id][key];
      _dataSession[key] = value;
    } else {
      _data[_id][key] = value;
      _dataSession[key] = value;
    }
  };
  this.setWrite = function (key, value) {
    this.set(key, value);
    write(true);
  };
  this.clearMatch = function (string) {
    for (let key in _data[_id]) {
      if (key.includes(string)) {
        delete _data[_id][key];
      }
    }
    write(true);
  };
  this.write = function (silent) {
    write(true, silent);
  };
  this.get = function (key) {
    let val = _data[_id] && _data[_id][key];
    if (val === undefined && _platform) {
      val = _data[_platform][key];
    }
    if (val === undefined && _storeIds) {
      for (let index = 0; index < _storeIds.length; index++) {
        try {
          val = _data[_storeIds[index]][key];
        } catch (error) {
          val = undefined;
        }
      }
    }
    return val;
  };
  this.ready = function () {
    return _this.wait(_this, "loaded");
  };
  this.getKeys = function () {
    _keys ||= Object.keys(_data[_id]);
    return _keys;
  };
  this.hasData = function () {
    return !!_data[_id];
  };
  _this.uploadFileToRemoteBucket = async function ({
    file: file,
    progress: progress
  }) {
    if (!_remote) {
      return;
    }
    if (!_storage) {
      await Services.ready();
      _storage = Services.app().storage();
    }
    let filename = file.name.replace(/ /g, "_");
    const ref = _storage.ref(`_tmp/${filename}`);
    const path = `https://storage.googleapis.com/${ref.bucket}/uploads/${_id}/${filename}`.toLowerCase();
    const metadata = {
      customMetadata: {
        id: _id,
        path: path,
        contentType: file.type
      }
    };
    const result = ref.put(file, metadata);
    let exists;
    for (progress && result.on("state_changed", snapshot => {
      let _progress = snapshot.bytesTransferred / snapshot.totalBytes * 95;
      progress.css({
        width: _progress + "%"
      });
    }, error => {
      if (err) {
        console.log(error);
      }
      progress.css({
        width: 0
      });
    }, () => {
      progress.css({
        width: 0
      });
    }); !exists;) {
      try {
        if (await fetch(path).then(r => r.ok)) {
          exists = true;
        }
      } catch (err) {
        exists = false;
      }
    }
    return metadata;
  };
  this.parse = function (key, hint) {
    let data = _data[_id][key];
    if (data === undefined) {
      return null;
    }
    if (Array.isArray(data)) {
      if (hint instanceof Vector2) {
        return {
          value: new Vector2().fromArray(data)
        };
      }
      if (hint instanceof Vector3) {
        return {
          value: new Vector3().fromArray(data)
        };
      }
      if (hint instanceof Vector4) {
        return {
          value: new Vector4().fromArray(data)
        };
      }
    } else if (typeof data == "string") {
      if (data.charAt(0) === "#") {
        return {
          value: new Color(data)
        };
      }
      if (!isNaN(data)) {
        return {
          value: Number(data)
        };
      }
    }
    return {
      value: data
    };
  };
}, "static");
Class(function UILClipboard() {
  Inherit(this, Component);
  var _store = {};
  this.copy = function (folders) {
    _store = {};
    for (let key in folders) {
      let folder = folders[key];
      _store[folder.label] = folder.value;
    }
  };
  this.paste = function (folders) {
    for (let key in folders) {
      let folder = folders[key];
      if (folder) {
        if (_store[folder.label] != null) {
          if (!key.includes("name") && !key.includes("shader")) {
            folder.force(_store[folder.label], true);
            folder.finish();
          }
        }
      }
    }
  };
  this.get("store", _ => _store);
}, "static");
Class(function UILWindow(_title, _opts = {
  hide: false,
  drag: true,
  resize: true
}) {
  Inherit(this, Element);
  const _this = this;
  let $this;
  let $header;
  let $container;
  let $toggle;
  let $title;
  let _folder;
  let _hidden;
  let _initialX;
  let _initialY;
  let _open = !_opts.closed;
  let _x = _opts.left || 350;
  let _y = _opts.top || 50;
  let _xOffset = _x;
  let _yOffset = _y;
  let _dragging = false;
  function hide() {
    if ($this) {
      $this.invisible();
    }
    _hidden = true;
    if (_this.onClose) {
      _this.onClose();
    }
  }
  function show() {
    if ($this) {
      $this.visible();
    }
    _hidden = false;
  }
  function onKeydown(event) {
    if (event.ctrlKey || event.metaKey) {
      if (event.keyCode == 72 && event.shiftKey) {
        if (`${document.activeElement.type}`.includes(["textarea", "input", "number"])) {
          return;
        }
        event.preventDefault();
        if (_hidden) {
          show();
        } else {
          hide();
        }
      }
      if (event.which == 67 && event.shiftKey) {
        event.preventDefault();
        _folder.forEachFolder(f => f.close());
      }
      if (event.which == 79 && event.shiftKey) {
        event.preventDefault();
        _folder.forEachFolder(f => f.open());
      }
    }
  }
  function onMouseDown(event) {
    event.preventDefault();
    $header.css({
      cursor: "move"
    });
    _initialX = event.clientX - _xOffset;
    _initialY = event.clientY - _yOffset;
    _dragging = true;
    document.addEventListener("mousemove", onMouseMove, false);
    document.addEventListener("mouseup", onMouseUp, false);
  }
  function onMouseMove(event) {
    event.preventDefault();
    _x = event.clientX - _initialX;
    _y = event.clientY - _initialY;
    _xOffset = _x;
    _yOffset = _y;
    $this.x = _x;
    $this.y = _y;
    $this.transform();
  }
  function onMouseUp() {
    $header.css({
      cursor: ""
    });
    _initialX = _x;
    _initialY = _y;
    _dragging = false;
    document.removeEventListener("mousemove", onMouseMove, false);
    document.removeEventListener("mouseup", onMouseUp, false);
  }
  function onToggle(event) {
    if (event.type === "click" || event.which === 13) {
      if (_open) {
        (function close() {
          _open = false;
          $container.css({
            display: "none"
          });
          $toggle.text("▶");
        })();
      } else {
        (function open() {
          _open = true;
          $container.css({
            display: "block"
          });
          $toggle.text("▼");
        })();
      }
    }
  }
  function undim() {
    if (!_dragging) {
      $this.css({
        opacity: 1
      });
    }
  }
  function dim() {
    if (!_dragging) {
      $this.css({
        opacity: 0.3
      });
    }
  }
  _this.id = _title;
  (function initHTML() {
    $this = _this.element;
    $this.bg("#161616").transform({
      x: _x,
      y: _y
    }).mouseEnabled(true);
    $this.css({
      position: "absolute",
      userSelect: "none",
      overflowY: "auto",
      borderRadius: 4,
      maxHeight: _opts.maxHeight || "100%",
      border: "1px solid #2e2e2e"
    });
  })();
  (function initHeader() {
    $header = $this.create("header");
    $header.size("100%", "auto").bg("#272727");
    $header.css({
      display: "block",
      color: "#B1B1B1",
      padding: "4px 4px",
      boxSizing: "border-box",
      fontFamily: "sans-serif",
      fontSize: 11,
      fontWeight: "bold",
      userSelect: "none",
      minWidth: 200
    });
    $toggle = $header.create("toggle");
    $toggle.text(_open ? "▼" : "▶").css({
      fontSize: 8,
      paddingLeft: 4,
      display: "inline-block",
      verticalAlign: "middle"
    });
    $toggle.click(onToggle);
    $title = $header.create("title");
    $title.text(_opts.label || _title).css({
      display: "inline-block",
      marginLeft: 4
    });
    $title.click(onToggle);
    let $close = $header.create("close");
    $close.text("✕").css({
      position: "absolute",
      right: 7,
      top: 5,
      display: "inline-block"
    });
    $close.click(hide);
  })();
  (function initContainer() {
    $container = $this.create("container");
    $container.size(_opts.width || "auto", _opts.height || "auto");
    $container.css({
      position: "realtive",
      overflowY: "auto",
      padding: 4,
      boxSizing: "border-box",
      minWidth: _opts.minWidth || 0
    });
    if (_opts.resize) {
      $container.css({
        resize: "both",
        minWidth: 200,
        minHeight: 60
      });
    }
    if (!_open) {
      $container.css({
        display: "none"
      });
    }
  })();
  (function initGroup() {
    _folder = _this.initClass(UILFolder, _title, {
      hideTitle: true,
      background: "#161616"
    }, null);
    _this.folder = _folder;
    $container.add(_folder);
  })();
  (function addHandlers() {
    document.addEventListener("keydown", onKeydown, false);
    if (_opts.drag) {
      $header.div.addEventListener("mousedown", onMouseDown, false);
    }
    if (_opts.hide) {
      $this.div.addEventListener("mouseover", undim, false);
      $this.div.addEventListener("mouseleave", dim, false);
    }
  })();
  this.add = function (child) {
    _folder.add(child);
    return _this;
  };
  this.remove = function (x) {
    _folder.remove(id);
    return _this;
  };
  this.get = function (id) {
    return _folder.get(id);
  };
  this.find = function (id) {
    return _folder.find(id);
  };
  this.filter = function (str) {
    return _folder.filter(str);
  };
  this.show = function () {
    show();
    return _this;
  };
  this.hide = function () {
    hide();
    return _this;
  };
  this.isVisible = function () {
    return !_hidden;
  };
  this.enableSorting = function (key) {
    if (_folder.enableSorting) {
      _folder.enableSorting(key);
    }
    return _this;
  };
  this.eliminate = function () {
    if (_opts.drag) {
      $header.div.removeEventListener("mousedown", onMouseDown, false);
    }
    if (_opts.hide) {
      $this.div.removeEventListener("mouseover", undim, false);
      $this.div.removeEventListener("mouseleave", dim, false);
    }
    document.removeEventListener("keydown", onKeydown, false);
  };
});
Class(function UILExternalColor(_title, _value) {
  Inherit(this, Component);
  const _this = this;
  var _window;
  function onReload() {
    _this.onDestroy();
  }
  (_window = window.open(location.protocol + "//localhost/hydra/editor/color/index.html", `hydra_color_${_title}`, "width=480,height=220,left=200,top=100,location=no")).window.onload = _ => {
    _window.window.initPicker(_title, _value, _this);
  };
  window.addEventListener("beforeunload", onReload);
  this.update = function (value) {
    _this.events.fire(Events.UPDATE, {
      value: value
    });
  };
  this.onDestroy = function () {
    window.removeEventListener("beforeunload", onReload);
    if (_window && _window.window) {
      _window.window.close();
    }
  };
});
Class(function UILExternalEditor(_title, _height = 500, _width = 700) {
  Inherit(this, Component);
  const _this = this;
  var _window;
  var _code;
  var _language;
  _window = window.open(location.protocol + "//localhost/hydra/editor/code/index.html", "_blank", `width=${_width},height=${_height},left=200,top=100`);
  _this.events.sub(Events.UNLOAD, _ => _window.close());
  _window.window.onload = _ => {
    _window.window.initEditor(_title, _code, _language, _this);
  };
  this.setCode = function (code, language) {
    _code = code;
    _language = language;
  };
  this.saved = async function (code) {
    if (_this.onSave) {
      _this.onSave(code);
    }
    await defer();
    UILStorage.write();
  };
});
Class(function UILExternalFilePicker(callback, type = "textures") {
  Inherit(this, Component);
  const _this = this;
  var _window;
  async function init() {
    const assets = await get(Assets.getPath("assets/js/app/config/UILAssetsConfig.js"));
    let basePath;
    let list;
    eval(assets);
    if (type === "textures") {
      basePath = `${document.location.pathname}/assets/images`;
      list = window.UIL_ASSETS_TEXTURES;
    }
    if (type === "geometries") {
      basePath = `${document.location.pathname}/assets/geometry`;
      list = window.UIL_ASSETS_GEOMETRIES;
    }
    _window = window.open(`${location.protocol}//localhost/hydra/editor/filepicker/index.html`, "pick file", "width=800,height=700");
    _this.events.sub(Events.UNLOAD, _ => _window.close());
    _window.window.onload = _ => {
      _window.window.initPicker(_this, basePath, list);
    };
    window.addEventListener("beforeunload", onReload);
  }
  function onReload() {
    _this.onDestroy();
  }
  (async function () {
    await Dev.execUILScript("assetsconfig");
    await init();
  })();
  this.refresh = function () {
    if (_window && _window.window) {
      _window.window.close();
    }
    init();
  };
  this.update = function (value) {
    if (callback) {
      callback(value);
    }
  };
  this.onDestroy = function () {
    window.removeEventListener("beforeunload", onReload);
    if (_window && _window.window) {
      _window.window.close();
    }
  };
});
Class(function UILExternalTimeline(_title, _height = 500, _width = 700, _config) {
  Inherit(this, Component);
  const _this = this;
  var _window;
  _window = window.open(location.protocol + "//localhost/hydra/editor/timeline/index.html", "_blank", `width=${_width},height=${_height},left=200,top=100`);
  _this.events.sub(Events.UNLOAD, _ => _window.close());
  _window.window.onload = _ => {
    _window.window.initEditor(_title, _config);
  };
  _window.window.addEventListener("message", event => {
    if (event.data.bundle && _this.onMessage) {
      _this.onMessage(event.data.bundle);
    }
    if (event.data.save) {
      let path;
      if (_this.onSave) {
        _this.onSave();
      }
      if (window.UIL_STATIC_PATH) {
        path = window.UIL_STATIC_PATH;
        path = path.substring(0, path.lastIndexOf("/"));
      } else {
        path = "assets/data";
      }
      Dev.writeFile(`${path}/timeline-${_title}.json?compress`, event.data.save);
    }
    if (event.data.visualizePath) {
      _this.onVisualizePath?.(event.data.visualizePath);
    }
    if (event.data.position !== undefined && _this.onPositionChange) {
      _this.onPositionChange(event.data.position);
    }
  });
  _this.startRender(_ => {
    if (_window.closed) {
      _this.destroy();
    }
  }, 10);
  this.saved = async function (code) {
    if (_this.onSave) {
      _this.onSave(code);
    }
    await defer();
    UILStorage.write();
  };
  this.sendUpdate = function (layerName, value, key) {
    _window.window.sendUpdate(layerName, value, key);
  };
});
Namespace("FX");
FX.Class(function UnrealBloom(_nuke, options, _unique) {
  Inherit(this, Component);
  var _triangleGeometry;
  var _luminosityShader;
  var _compositeShader;
  var _mesh;
  var _inputTexture;
  var _this = this;
  if (typeof _nuke == "object" && _nuke.isAppState) {
    let params = _nuke;
    _nuke = _this.parent.nuke || params.nuke || World.NUKE;
    _unique = params.unique;
    options = params;
  }
  if (typeof options == "string") {
    _unique = _params;
    options = {};
    _nuke = World.NUKE;
  } else if (typeof _nuke == "string") {
    _unique = _nuke;
    options = {};
    _nuke = World.NUKE;
  } else if (!_nuke || _nuke instanceof Nuke) {
    _nuke = _nuke || World.NUKE;
    options = options || {};
    _unique = _unique || "";
  } else {
    options = _nuke;
    _nuke = World.NUKE;
  }
  var _oldClearColor = new Color();
  var _oldClearAlpha = 1;
  var _renderTargetsHorizontal = [];
  var _renderTargetsVertical = [];
  var _separableBlurShaders = [];
  var _nMips = options.nMips || 3;
  var _DPR = options.dpr || _nuke.dpr;
  var _blurDirectionX = new Vector2(_DPR, 0);
  var _blurDirectionY = new Vector2(0, _DPR);
  var _kernelSizeArray = options.kernelSizeArray || [3, 5, 7, 9, 11];
  var _bloomFactors = options.bloomFactors || [1, 0.8, 0.6, 0.4, 0.2];
  var _useRTPool = options.useRTPool !== false;
  function render() {
    if (!_this.enabled || _this.visible === false) {
      return;
    }
    let renderer = _nuke.renderer;
    _oldClearColor.copy(renderer.getClearColor());
    _oldClearAlpha = renderer.getClearAlpha();
    let oldAutoClear = renderer.autoClear;
    renderer.autoClear = true;
    renderer.setClearColor(_this.clearColor, 0);
    let inputRenderTarget = _inputTexture || _nuke.rttBuffer.texture;
    if (_luminosityShader.uniforms.luminosityThreshold.value > 0.01) {
      _luminosityShader.uniforms.tDiffuse.value = inputRenderTarget;
      _mesh.shader = _luminosityShader;
      renderer.renderSingle(_mesh, _nuke.camera, _this.renderTargetBright);
      inputRenderTarget = _this.renderTargetBright;
    }
    for (let index = 0; index < _nMips; index++) {
      _mesh.shader = _separableBlurShaders[index];
      _separableBlurShaders[index].uniforms.colorTexture.value = inputRenderTarget;
      _separableBlurShaders[index].uniforms.direction.value = _blurDirectionX;
      renderer.renderSingle(_mesh, _nuke.camera, _renderTargetsHorizontal[index]);
      _separableBlurShaders[index].uniforms.colorTexture.value = _renderTargetsHorizontal[index].texture;
      _separableBlurShaders[index].uniforms.direction.value = _blurDirectionY;
      renderer.renderSingle(_mesh, _nuke.camera, _renderTargetsVertical[index]);
      inputRenderTarget = _renderTargetsVertical[index];
    }
    _mesh.shader = _compositeShader;
    renderer.renderSingle(_mesh, _nuke.camera, _renderTargetsHorizontal[0]);
    renderer.setClearColor(_oldClearColor, _oldClearAlpha);
    renderer.autoClear = oldAutoClear;
  }
  function resizeHandler() {
    _this.resolution.set(_nuke.stage.width, _nuke.stage.height).multiplyScalar(_DPR);
    _blurDirectionX.x = _DPR;
    _blurDirectionY.y = _DPR;
    let resx = Math.round(_this.resolution.x / 2);
    let resy = Math.round(_this.resolution.y / 2);
    if (_this.renderTargetBright) {
      _this.renderTargetBright.setSize(resx, resy);
    }
    for (var index = 0; index < _renderTargetsHorizontal.length; index++) {
      _renderTargetsHorizontal[index].setSize(resx, resy);
      _renderTargetsVertical[index].setSize(resx, resy);
      let shader = _separableBlurShaders[index];
      if (shader) {
        shader.uniforms.texSize.value = new Vector2(resx, resy);
      }
      resx = Math.round(resx / 2);
      resy = Math.round(resy / 2);
    }
  }
  this.uniforms = {
    tUnrealBloom: {
      value: null,
      ignoreUIL: true
    },
    unique: _unique
  };
  this.resolution = new Vector2(_nuke.stage.width * _DPR, _nuke.stage.height * _DPR);
  this.clearColor = new Color(0, 0, 0);
  this.enabled = options.enabled === undefined || options.enabled;
  this.outputTexture = null;
  (function initRTs() {
    if (FX.UnrealBloom.hasRTs) {
      return;
    }
    let pars = {
      minFilter: Texture.LINEAR,
      magFilter: Texture.LINEAR,
      format: Texture.RGBAFormat
    };
    let resx = Math.round(_this.resolution.x / 2);
    let resy = Math.round(_this.resolution.y / 2);
    _this.renderTargetBright = new RenderTarget(resx, resy, pars);
    _this.renderTargetBright.texture.generateMipmaps = false;
    FX.UnrealBloom.putRT("renderTargetBright", _this.renderTargetBright);
    for (let index = 0; index < _nMips; index++) {
      let renderTargetHorizonal = new RenderTarget(resx, resy, pars);
      renderTargetHorizonal.texture.generateMipmaps = false;
      _renderTargetsHorizontal.push(renderTargetHorizonal);
      FX.UnrealBloom.putRT("mipHorizontal" + index, renderTargetHorizonal);
      let renderTargetVertical = new RenderTarget(resx, resy, pars);
      renderTargetVertical.texture.generateMipmaps = false;
      _renderTargetsVertical.push(renderTargetVertical);
      FX.UnrealBloom.putRT("mipVertical" + index, renderTargetVertical);
      resx = Math.round(resx / 2);
      resy = Math.round(resy / 2);
    }
    _this.outputTexture = _renderTargetsHorizontal[0].texture;
    _this.uniforms.tUnrealBloom.value = _renderTargetsHorizontal[0].texture;
  })();
  (function initScene() {
    _triangleGeometry = World.QUAD;
    _luminosityShader = _this.initClass(Shader, "UnrealBloomLuminosity", {
      tDiffuse: {
        value: null,
        ignoreUIL: true
      },
      luminosityThreshold: {
        value: 1
      },
      smoothWidth: {
        value: 0.01,
        ignoreUIL: true
      },
      defaultColor: {
        value: new Color(0),
        ignoreUIL: true
      },
      defaultOpacity: {
        value: 0,
        ignoreUIL: true
      },
      unique: _unique
    });
    (_mesh = new Mesh(_triangleGeometry, _luminosityShader)).frustumCulled = false;
  })();
  (function initBlurShaders() {
    let resx = Math.round(_this.resolution.x / 2);
    let resy = Math.round(_this.resolution.y / 2);
    for (let index = 0; index < _nMips; index++) {
      let shader = _this.initClass(Shader, "UnrealBloomGaussian", {
        unique: _unique,
        colorTexture: {
          value: null
        },
        texSize: {
          value: new Vector2(resx, resy)
        },
        direction: {
          value: new Vector2(0.5, 0.5)
        }
      }, null, glsl => `\n#define KERNEL_RADIUS ${_kernelSizeArray[index]}\n#define SIGMA ${_kernelSizeArray[index]}\n${glsl}`, `gaussian${index}`);
      _separableBlurShaders.push(shader);
      resx = Math.round(resx / 2);
      resy = Math.round(resy / 2);
    }
  })();
  (function initCompositeShader() {
    let uniforms = {
      bloomStrength: {
        value: 1
      },
      bloomTintColor: {
        value: new Color("#ffffff")
      },
      bloomRadius: {
        value: 0
      },
      unique: _unique
    };
    for (let index = 0; index < _nMips; index++) {
      uniforms[`blurTexture${index + 1}`] = {
        value: _useRTPool ? null : _renderTargetsVertical[index].texture,
        ignoreUIL: true
      };
    }
    (_compositeShader = _this.initClass(Shader, "UnrealBloomComposite", uniforms, null, (glsl, type) => {
      if (type === "vs") {
        return glsl;
      }
      let compositeUniforms = "";
      let compositeMain = "";
      for (let index = 0; index < _nMips; index++) {
        compositeUniforms += `uniform sampler2D blurTexture${index + 1};\n`;
        compositeMain += `lerpBloomFactor(${_bloomFactors[index].toFixed(4)}) * vec4(bloomTintColor, 1.0) * texture2D(blurTexture${index + 1}, vUv) ${index < _nMips - 1 ? "+ " : ""}`;
      }
      return (glsl = glsl.replace("uniform sampler2D blurTexture1;", compositeUniforms)).replace("lerpBloomFactor(1.0) * vec4(bloomTintColor, 1.0) * texture2D(blurTexture1, vUv)", compositeMain);
    })).needsUpdate = true;
  })();
  (function initPass() {
    _this.pass = _this.initClass(NukePass, "UnrealBloomPass", _this.uniforms);
  })();
  (function addListeners() {
    _this.events.sub(Events.RESIZE, resizeHandler);
    _this.events.sub(_nuke, Nuke.BEFORE_PASSES, render);
    _this.startRender(() => {});
  })();
  if (!options.noUIL) {
    _this.delayedCall(_ => {
      ShaderUIL.add(_luminosityShader).setLabel("UnrealBloom Luminosity");
      ShaderUIL.add(_compositeShader).setLabel("UnrealBloom Composite");
    }, 2000);
  }
  this.set("texture", texture => {
    _inputTexture = texture;
  });
  this.get("luminosityShader", _ => _luminosityShader);
  this.get("compositeShader", _ => _compositeShader);
  this.set("dpr", dpr => {
    _DPR = dpr;
    resizeHandler();
  });
  this.renderBloom = render;
  this.renderMesh = _mesh;
  this.onDestroy = function () {
    _renderTargetsHorizontal.forEach(r => r.destroy());
    _renderTargetsVertical.forEach(r => r.destroy());
    if (_this.renderTargetBright) {
      _this.renderTargetBright.destroy();
    }
  };
  this.getRTs = function () {
    const rt = FX.UnrealBloom.getRT;
    _this.renderTargetBright = rt("renderTargetBright");
    _renderTargetsHorizontal = [];
    _renderTargetsVertical = [];
    for (let index = 0; index < _nMips; index++) {
      _renderTargetsHorizontal.push(rt("mipHorizontal" + index));
      _renderTargetsVertical.push(rt("mipVertical" + index));
      _compositeShader.uniforms[`blurTexture${index + 1}`].value = _renderTargetsVertical[index].texture;
    }
    _this.outputTexture = _renderTargetsHorizontal[0].texture;
    _this.uniforms.tUnrealBloom.value = _renderTargetsHorizontal[0].texture;
    resizeHandler();
  };
  this.putRTs = function () {
    _this.renderTargetBright = null;
    _renderTargetsHorizontal = [];
    _renderTargetsVertical = [];
  };
  this.onInvisible = function () {
    _this.putRTs();
    _this.visible = false;
  };
  this.onVisible = function () {
    _this.getRTs();
    _this.visible = true;
  };
}, _ => {
  var _pool = {};
  FX.UnrealBloom.putRT = function (key, rt) {
    FX.UnrealBloom.hasRTs = true;
    _pool[key] = rt;
  };
  FX.UnrealBloom.getRT = function (key) {
    return _pool[key];
  };
});
Class(function UnsupportedRedirect() {
  Inherit(this, Component);
  var _this = this;
  var _tests = [];
  this.BOTS = ["google", "apis-google", "mediapartners-google", "adsbot-google", "googlebot", "feedfetcher-google", "google-read-aloud", "storebot-google", "bingbot", "facebot", "facebookexternalhit", "slurp", "duckduckbot", "baiduspider", "yandexbot", "sogou", "exabot"];
  this.chrome = 55;
  this.firefox = 51;
  this.safari = 8;
  this.ie = 13;
  this.requiresWebGL = true;
  this.url = "./fallback";
  this.test = function () {
    if (_this.unsupported()) {
      (function redirect() {
        window.location = _this.url;
      })();
    }
  };
  this.unsupported = function () {
    return !_this.BOTS.find(bot => Device.detect(bot)) && (!!_tests.find(test => test()) || !!_this.requiresWebGL && (!Device.graphics.webgl || !!GPU.BLOCKLIST) || Device.system.browser === "chrome" && Device.system.browserVersion < _this.chrome || Device.system.browser === "firefox" && Device.system.browserVersion < _this.firefox || Device.system.browser === "safari" && Device.system.browserVersion < _this.safari || Device.system.browser === "ie" && Device.system.browserVersion < _this.ie || !!Utils.query("unsupported"));
  };
  this.custom = function (...tests) {
    _tests.push(...tests);
  };
}, "static");
Class(function AbstractUserInput() {
  Inherit(this, Component);
  const _this = this;
  var _downTime;
  this.position = new Vector3();
  this.quaternion = new Quaternion();
  this.plane2D = new Vector2();
  this.isDown = false;
  this.directionVec = new Vector3();
  this.velocity = new VelocityTracker(_this.position);
  this.velocity.start();
  this.down = function () {
    _this.isDown = true;
    _this.events.fire(UserInput.DOWN);
    _downTime = Render.TIME;
  };
  this.up = function () {
    _this.isDown = false;
    if (Render.TIME - _downTime < 500) {
      _this.click();
    }
    _this.events.fire(UserInput.UP);
  };
  this.click = function () {
    _this.events.fire(UserInput.CLICK);
  };
});
Class(function UserInput() {
  Inherit(this, Component);
  const _this = this;
  var _vr;
  var _gazeSelector;
  var _manager;
  function updateState() {
    for (let index = 0; index < _this.inputs.length; index++) {
      if (_this.inputs[index].updateVRState) {
        _this.inputs[index].updateVRState(_this.inputs);
      }
    }
  }
  this.inputs = [];
  this.DOWN = "user_input_down";
  this.UP = "user_input_up";
  this.CLICK = "user_input_click";
  this.pointerDistanceFromCamera = 1;
  this.camera = null;
  (async function () {
    await Hydra.ready();
    await Hydra.ready();
    await RenderManager.initialized;
    _this.camera = World.CAMERA;
    _manager = _this.initClass(UserInputPositionManager);
    if (window.UserInputBody) {
      _this.body = _this.initClass(UserInputBody);
    }
    if (RenderManager.type != RenderManager.VR) {
      _this.inputs.push(_this.initClass(UserInputMouseTouch));
      _this.flag("loaded", true);
      _manager.initPointer();
    } else {
      _vr = true;
      _manager.initVR();
      VRInput.ready().then(_ => {
        VRInput.controllers.forEach(controller => {
          _this.inputs.push(_this.initClass(UserInputVRController, controller, "controller"));
        });
        _this.inputs.forEach(inp => inp.active = !inp.handedness);
        _this.flag("loaded", true);
        updateState();
        _manager.update("controller");
      });
      VRInput.handsReady().then(_ => {
        _this.inputs.push(_this.initClass(UserInputVRController, VRInput.getHand("left"), "hand"));
        _this.inputs.push(_this.initClass(UserInputVRController, VRInput.getHand("right"), "hand"));
        _this.flag("loaded", true);
        updateState();
        _manager.update("hand");
        _this.inputs.forEach(inp => inp.active = inp.handedness);
        _this.events.sub(VRInput.CHANGE, type => {
          _manager.update(type == "controllers" ? "controller" : "hand");
          let left = VRInput.getHand("left");
          for (let index = 0; index < _this.inputs.length; index++) {
            if (_this.inputs[index].controller == left) {
              return;
            }
          }
          _this.inputs.push(_this.initClass(UserInputVRController, VRInput.getHand("left"), "hand"));
          _this.inputs.push(_this.initClass(UserInputVRController, VRInput.getHand("right"), "hand"));
          updateState();
          _this.inputs.forEach(inp => inp.active = type == "hands" ? inp.handedness : !inp.handedness);
        });
      });
    }
  })();
  this.bindClick = async function (obj, hover, click) {
    await _this.ready();
    _this.inputs.forEach(inp => inp.bindClick(obj, hover, click));
  };
  this.unbindClick = async function (obj) {
    await _this.ready();
    _this.inputs.forEach(inp => inp.unbindClick(obj));
  };
  this.bindGaze = async function (obj, hover, click) {
    if (_vr) {
      _gazeSelector ||= UserInputGazeSelector.instance();
      _gazeSelector.bind(obj, hover, click);
    } else {
      _this.bindClick(obj, hover, click);
    }
  };
  this.unbindGaze = function (obj) {
    if (_gazeSelector) {
      _gazeSelector.unbind(obj);
    }
  };
  this.getGaze = function () {
    _gazeSelector ||= UserInputGazeSelector.instance();
    return _gazeSelector;
  };
  this.bindProximity = async function (obj, hover, click) {
    await _this.ready();
    _this.inputs.forEach(inp => inp.bindProximity(obj, hover, click));
  };
  this.unbindProximity = async function (obj) {
    await _this.ready();
    _this.inputs.forEach(inp => inp.unbindProximity(obj));
  };
  this.alignToPlane = async function (mesh) {
    await _this.ready();
    _this.inputs.forEach(inp => inp.alignToPlane(mesh));
  };
  this.ready = function () {
    return _this.wait("loaded");
  };
  this.getGazeMesh = function () {
    _gazeSelector ||= UserInputGazeSelector.instance();
    return _gazeSelector.mesh;
  };
  this.resetGaze = function (animateIn = false) {
    if (_gazeSelector) {
      _gazeSelector.reset();
      if (animateIn && !_gazeSelector.isVisible) {
        _gazeSelector.animateIn();
      }
    }
  };
}, "static");
Class(function UserInputGazeSelector() {
  Inherit(this, Component);
  const _this = this;
  var _over;
  var _mesh;
  var _shader;
  var _wrapper;
  var _objects = [];
  var _test = [];
  var _v3 = new Vector3();
  var _raycaster = Raycaster.find(World.CAMERA);
  var _mouse = new Vector2();
  var lastDistance = 2;
  this.prevent = false;
  this.snapToPosition = false;
  this.trackingTime = 1500;
  const renderSlot = RenderManager.type === RenderManager.NORMAL ? Camera.instance() : RenderManager.EYE_RENDER;
  function startTracking() {
    if (!_this.tracking && !(_shader.uniforms.uVisible.value < 0.5)) {
      _this.tracking = true;
      _this.finishedTracking = false;
      if (_over) {
        _over.__hasTracked = true;
      }
      _this.events.fire(UserInputGazeSelector.TRACKING_STARTED, {
        object: _over
      });
      _this.startRender(track, renderSlot);
      _shader.tween("uAlpha", 0.9, _this.trackingTime / 3, "easeOutSine");
      _shader.tween("uAlpha2", 0.25, _this.trackingTime / 3, "easeOutSine");
      _shader.set("uTime", 0);
      _shader.tween("uTime", 1, _this.trackingTime, "easeInOutSine");
      _this.timeout = _this.delayedCall(_ => {
        _this.finishedTracking = true;
        stopTracking();
        _this.animateOut();
        if (_over && _over.__gazeClick) {
          _over.__gazeClick({
            action: "click",
            mesh: _over
          });
        }
      }, _this.trackingTime);
    }
  }
  function stopTracking() {
    if (_this.tracking) {
      _this.tracking = false;
      _this.events.fire(UserInputGazeSelector.TRACKING_STOPPED, {
        object: _over,
        finished: _this.finishedTracking
      });
      _this.stopRender(track, renderSlot);
      if (_this.timeout) {
        clearTimeout(_this.timeout);
      }
      _shader.tween("uAlpha", 0.2, 500, "linear");
      _shader.tween("uAlpha2", 0.8, 500, "linear");
      if (!_this.finishedTracking) {
        _shader.tween("uTime", 0, 1000, "easeOutSine");
      }
    }
  }
  function positionSelector() {
    Utils3D.positionInFrontOfCamera(_wrapper, lastDistance);
  }
  function track() {
    if (!_over) {
      return;
    }
    _v3.set(0, 0, -1).applyQuaternion(World.CAMERA.quaternion);
    let [hit] = _raycaster.checkFromValues(_over, World.CAMERA.position, _v3);
    if (hit && RenderManager.type == RenderManager.VR && _this.snapToPosition) {
      _wrapper.position.copy(hit.point);
      lastDistance = hit.point.distanceTo(World.CAMERA.position);
      _wrapper.lookAt(World.CAMERA.position);
    }
  }
  function loop() {
    _mouse.lerp(Mouse.tilt, 0.1);
    positionSelector();
    if (!_objects.length || _this.prevent) {
      return;
    }
    _test.length = 0;
    for (let index = _objects.length - 1; index > -1; index--) {
      let obj = _objects[index];
      if (obj.determineVisible()) {
        _test.push(obj);
      }
    }
    _v3.set(0, 0, -1).applyQuaternion(World.CAMERA.quaternion);
    let [hit] = _raycaster.checkFromValues(_test, World.CAMERA.position, _v3);
    if (hit) {
      if (_over) {
        if (!!_over && !_over.__hasTracked && !_over.__preventTrack) {
          if (_over.__gazeHover) {
            _over.__gazeHover({
              action: "over",
              mesh: hit.object
            });
          }
          startTracking();
        }
      } else {
        (_over = hit.object).__hasTracked = false;
        if (_over.__preventTrack) {
          return;
        }
        if (_over.__gazeHover) {
          _over.__gazeHover({
            action: "over",
            mesh: hit.object
          });
        }
        startTracking();
      }
    } else if (_over) {
      if (_over.__gazeHover) {
        _over.__gazeHover({
          action: "out"
        });
      }
      _over.__hasTracked = false;
      _over = null;
      stopTracking();
    }
  }
  (function initMesh() {
    _wrapper = new Group();
    World.SCENE.add(_wrapper);
    _shader = _this.initClass(Shader, "GazeSelector", {
      uColor: {
        value: new Color(Colors.grey[0])
      },
      uTime: {
        value: 0
      },
      uAlpha: {
        value: 0
      },
      uAlpha2: {
        value: 0.8
      },
      uVisible: {
        value: 0
      },
      transparent: true,
      depthWrite: false,
      depthTest: false,
      blending: Shader.ADDITIVE_BLENDING
    });
    _this.mesh = _mesh = new Mesh(World.PLANE, _shader);
    _mesh.scale.setScalar(Device.mobile.phone ? 1.25 : 0.9);
    _wrapper.add(_mesh);
    _wrapper.renderOrder = 9999;
    positionSelector();
  })();
  this.bind = function (obj, hover, click) {
    if (!_objects.some(el => el.id === obj.id)) {
      obj.__gazeHover = hover;
      obj.__gazeClick = click;
      _objects.push(obj);
      _this.animateIn();
    }
  };
  this.unbind = function (obj) {
    if (!obj) {
      return;
    }
    let lengthBefore = _objects.length;
    _objects = _objects.filter(el => el.id !== obj.id);
    if (_over && _over.id === obj.id) {
      if (_over.__gazeHover) {
        _over.__gazeHover({
          action: "out"
        });
      }
      _over.__hasTracked = false;
      _over = null;
      stopTracking();
    }
    if (lengthBefore && _objects.length === 0 && _this.isVisible) {
      _this.animateOut();
    }
  };
  _this.reset = function () {
    _shader.set("uTime", 0);
    _shader.tween("uAlpha", 0.2, 2000, "easeInOutSine");
    _shader.tween("uAlpha2", 0.8, 2000, "easeInOutSine");
    lastDistance = 2;
  };
  _this.animateIn = function () {
    _this.isVisible = true;
    _this.startRender(loop, renderSlot);
    _this.finishedTracking = false;
    _shader.tween("uVisible", 1, 2000, "easeInOutSine");
    _wrapper.scale.x = _wrapper.scale.y = 1.2;
    return tween(_wrapper.scale, {
      x: 1,
      y: 1
    }, 2000, "easeInOutCubic").promise();
  };
  _this.animateOut = async function () {
    _this.isVisible = false;
    _shader.tween("uTime", 0, 10, "easeOutSine");
    await _shader.tween("uVisible", 0, 1000, "easeOutSine").promise();
    _this.stopRender(loop, renderSlot);
    if (_over) {
      if (_over.__gazeHover) {
        _over.__gazeHover({
          action: "out"
        });
      }
      _over.__hasTracked = false;
      _over = null;
    }
    stopTracking();
  };
  this.getMesh = function () {
    return _mesh;
  };
  Dev.expose("gazeObjects", () => _objects);
}, "singleton", () => {
  UserInputGazeSelector.TRACKING_STARTED = "gaze_selector_tracking_started";
  UserInputGazeSelector.TRACKING_STOPPED = "gaze_selector_tracking_stopped";
});
Class(function UserInputMouseTouch() {
  Inherit(this, AbstractUserInput);
  const _this = this;
  var _plane;
  var _hoverMeshes = [];
  var _activeHover = null;
  function loop() {
    if (World.CAMERA && (_this.position.copy(ScreenProjection.find(_this.parent.camera).unproject(Mouse, _this.parent.pointerDistanceFromCamera)), _this.position.velocity = _this.velocity.value, _hoverMeshes.length && function performHoverCheck() {
      let [newHover] = Raycaster.find(World.CAMERA).checkHit(_hoverMeshes);
      if (newHover) {
        if (_activeHover) {
          if (newHover.object !== _activeHover.object) {
            _activeHover.object.__uiHover({
              action: "out",
              hit: _activeHover,
              mesh: _activeHover.object
            });
            newHover.object.__uiHover({
              action: "over",
              newHover: newHover,
              mesh: newHover.object
            });
            _activeHover = newHover;
          }
        } else {
          newHover.object.__uiHover({
            action: "over",
            newHover: newHover,
            mesh: newHover.object
          });
          _activeHover = newHover;
        }
      } else if (_activeHover) {
        _activeHover.object.__uiHover({
          action: "out",
          hit: _activeHover,
          mesh: _activeHover.object
        });
        _activeHover = null;
      }
    }(), _plane)) {
      let [hit] = Raycaster.find(World.CAMERA).checkHit(_plane, Mouse);
      if (hit) {
        _this.plane2D.x = Math.range(hit.uv.x, 0, 1, -1, 1);
        _this.plane2D.y = Math.range(hit.uv.y, 0, 1, -1, 1);
      } else {
        _this.plane2D.x = -10;
        _this.plane2D.y = -10;
      }
    }
  }
  function touchStart(event) {
    _this.down();
  }
  function touchMove(event) {}
  function touchEnd(event) {
    _this.up();
  }
  this.activeInput = true;
  _this.startRender(loop, 24);
  (function addListeners() {
    _this.events.sub(Mouse.input, Interaction.START, touchStart);
    _this.events.sub(Mouse.input, Interaction.MOVE, touchMove);
    _this.events.sub(Mouse.input, Interaction.END, touchEnd);
  })();
  this.bindClick = function (obj, hover, click) {
    if (hover) {
      obj.__uiHover = hover;
      _hoverMeshes.push(obj);
    }
    if (click) {
      Interaction3D.find(World.CAMERA).add(obj, null, click);
    }
    obj.hitDestroy = () => this.unbindClick(obj);
  };
  this.unbindClick = function (obj) {
    _hoverMeshes.remove(obj);
    Interaction3D.find(World.CAMERA).remove(obj);
  };
  this.bindProximity = function (obj, hover, click) {
    this.bindClick(obj, hover, click);
  };
  this.unbindProximity = function (obj) {
    this.unbindClick(obj);
  };
  this.alignToPlane = function (mesh) {
    _plane = mesh;
  };
});
Class(function UserInputPositionManager() {
  Inherit(this, Component);
  const _this = this;
  var _type;
  const pointer = new Vector3(99999, 99999, 99999);
  const leftHand = new Vector3(99999, 99999, 99999);
  const rightHand = new Vector3(-99999, -99999, -99999);
  const _inputs = _this.parent.inputs;
  function switchToBody() {
    _this.stopRender(handlePointer);
    _this.stopRender(handleVR);
    AppState.set("UserInput/hand0", AppState.get("UserInputBody/leftHand3D"));
    AppState.set("UserInput/hand1", AppState.get("UserInputBody/rightHand3D"));
  }
  function handleVR() {
    leftHand.set(99999, 99999, 99999);
    rightHand.set(-99999, -99999, -99999);
    if (_inputs.length <= 2) {
      if (_inputs[0]) {
        leftHand.copy(_inputs[0].position);
      }
      if (_inputs[1]) {
        rightHand.copy(_inputs[1].position);
      }
    } else {
      _inputs.forEach((input, i) => {
        if (input.type == _type) {
          if (i % 2 == 0) {
            leftHand.copy(input.position);
          } else {
            rightHand.copy(input.position);
          }
        }
      });
    }
  }
  function handlePointer() {
    pointer.lerp(_inputs[0].position, 0.5);
  }
  AppState.set("UserInput/hand0", leftHand);
  AppState.set("UserInput/hand1", rightHand);
  AppState.set("UserInput/pointer", pointer);
  AppState.bind("UserInputBody/detected", switchToBody);
  this.update = function (type) {
    _type = type;
    _inputs.forEach(input => {
      if (input.type == "controller" && !input.addedEvents) {
        input.addedEvents = true;
        _this.events.sub(input.controller, VRInput.BUTTON, event => AppState.set("UserInput/VRButton", event, true));
        _this.events.sub(input.controller, VRInput.JOYSTICK, event => AppState.set("UserInput/VRJoystick", event, true));
      }
    });
  };
  this.initVR = function () {
    _this.startRender(handleVR);
  };
  this.initPointer = function () {
    _this.startRender(handlePointer);
  };
});
Class(function UserInputVRController(_controller, _type) {
  Inherit(this, AbstractUserInput);
  const _this = this;
  var _plane;
  var _hoverMeshes = [];
  var _activeHover = null;
  var _proximity = [];
  var _v3 = new Vector3();
  const ZERO = new Vector3();
  function initProximitySphere(obj) {
    let box = new Box3().setFromObject(obj);
    obj.__proximitySphere = box.getBoundingSphere();
  }
  function intersects(objA, objB) {
    if (!objA.__proximitySphere) {
      initProximitySphere(objA);
    }
    if (!objB.__proximitySphere) {
      initProximitySphere(objB);
    }
    objA.__proximitySphere.center.copy(objA.getWorldPosition());
    objB.__proximitySphere.center.copy(objB.getWorldPosition());
    return objA.__proximitySphere.intersectsSphere(objB.__proximitySphere);
  }
  function loop() {
    if (_controller.body && _controller.body.getWorldPosition && World.CAMERA && !_controller.body.getWorldPosition().equals(ZERO) && _controller.group.visible) {
      _v3.copy(_controller.pointer);
      _this.position.copy(_controller.group.position);
      _this.quaternion.copy(_controller.group.quaternion);
      if (_controller.isAbstractHand) {
        _this.position.copy(_controller.body.position);
      }
      if (_hoverMeshes.length) {
        (function performHoverCheck() {
          let [newHover] = Raycaster.checkFromValues(_hoverMeshes, World.CAMERA.position, _this.directionVec);
          if (newHover) {
            if (_activeHover) {
              if (newHover.object !== _activeHover.object) {
                _activeHover.object.__uiHover({
                  action: "out",
                  hit: _activeHover,
                  mesh: _activeHover.object
                });
                newHover.object.__uiHover({
                  action: "over",
                  newHover: newHover,
                  mesh: newHover.object
                });
                _activeHover = newHover;
              }
            } else {
              newHover.object.__uiHover({
                action: "over",
                newHover: newHover,
                mesh: newHover.object
              });
              _activeHover = newHover;
            }
          } else if (_activeHover) {
            _activeHover.object.__uiHover({
              action: "out",
              hit: _activeHover,
              mesh: _activeHover.object
            });
            _activeHover = null;
          }
        })();
      }
      if (_proximity.length) {
        for (let index = _proximity.length - 1; index > -1; index--) {
          let mesh = _proximity[index];
          if (mesh.visible) {
            if (_controller.isAbstractHand) {
              _controller.tips.forEach(target => {
                if (target.body && intersects(target.body, mesh)) {
                  fireProximity(mesh, target.body);
                }
              });
            }
            if (intersects(_controller.body, mesh)) {
              fireProximity(mesh, _controller.body);
            }
          }
        }
      }
      if (_plane) {
        let [hit] = Raycaster.find(World.CAMERA).checkFromValues(_plane, _controller.group.position, _v3);
        if (hit) {
          _this.plane2D.x = Math.range(hit.uv.x, 0, 1, -1, 1);
          _this.plane2D.y = Math.range(hit.uv.y, 0, 1, -1, 1);
        } else {
          _this.plane2D.x = -10;
          _this.plane2D.y = -10;
        }
      }
    }
  }
  function fireProximity(mesh, body) {
    if (!(Render.TIME - mesh.__uiFireTime < 500)) {
      mesh.__uiFireTime = Render.TIME;
      if (mesh.__uiClick) {
        mesh.__uiClick({
          action: "click",
          mesh: mesh,
          handedness: _controller.handedness,
          controller: _controller,
          hitBody: body
        });
      }
    }
  }
  function button(event) {
    if (World.CAMERA && !_controller.body.getWorldPosition().equals(ZERO) && _controller.group.visible && event.label === "trigger") {
      if (event.pressed) {
        _this.down();
        if (!_controller.isAbstractHand) {
          Interaction3D.useInput(_controller);
        }
        UserInput.inputs.forEach(inp => inp.activeInput = false);
        _this.activeInput = true;
      } else {
        _this.up();
        if (_activeHover) {
          _activeHover.object.__uiClick({
            action: "click",
            mesh: _activeHover.object,
            hit: _activeHover.hit
          });
        }
      }
    }
  }
  this.controller = _controller;
  this.type = _type;
  (function addListeners() {
    _this.events.sub(_controller, VRInput.BUTTON, button);
  })();
  _this.startRender(loop, 24, World.NUKE);
  if (_controller.handedness === "right" && !_controller.isAbstractHand) {
    Interaction3D.useInput(_controller);
    _this.activeInput = true;
  }
  _this.position.velocity = _this.velocity.value;
  this.bindClick = function (obj, over, click) {
    obj.__uiHover = over;
    obj.__uiClick = click;
    _hoverMeshes.push(obj);
    obj.hitDestroy = _ => _hoverMeshes.remove(obj);
  };
  this.unbindClick = function (obj) {
    _hoverMeshes.remove(obj);
  };
  this.bindProximity = function (obj, over, click) {
    obj.__uiHover = over;
    obj.__uiClick = click;
    _proximity.push(obj);
    obj.hitDestroy = _ => _proximity.remove(obj);
  };
  this.unbindProximity = function (obj) {
    _proximity.remove(obj);
  };
  this.alignToPlane = function (plane) {
    _plane = plane;
  };
  this.setState = function (hoverMeshes, proximity) {
    _hoverMeshes = [...hoverMeshes];
    _proximity = [...proximity];
  };
  this.updateVRState = function (array) {
    array.forEach(obj => {
      if (obj.setState && obj != _this) {
        obj.setState(_hoverMeshes, _proximity);
      }
    });
  };
  this.getPosRelativeTo = function (head) {
    _v3.set(head.x, 0, head.z);
    _v3.add(_this.position);
    return _v3;
  };
  this.triggerHaptics = function (strength, time) {
    if (_controller.triggerHaptics) {
      _controller.triggerHaptics(strength, time);
    }
  };
});
Class(function AbstractUserInput() {
  Inherit(this, Component);
  const _this = this;
  var _downTime;
  this.position = new Vector3();
  this.quaternion = new Quaternion();
  this.plane2D = new Vector2();
  this.isDown = false;
  this.directionVec = new Vector3();
  this.velocity = new VelocityTracker(_this.position);
  this.velocity.start();
  this.down = function () {
    _this.isDown = true;
    _this.events.fire(UserInput.DOWN);
    _downTime = Render.TIME;
  };
  this.up = function () {
    _this.isDown = false;
    if (Render.TIME - _downTime < 500) {
      _this.click();
    }
    _this.events.fire(UserInput.UP);
  };
  this.click = function () {
    _this.events.fire(UserInput.CLICK);
  };
});
Class(function VelocityTracker(_vector) {
  Inherit(this, Component);
  var _this = this;
  var Vector = typeof _vector.z == "number" ? Vector3 : Vector2;
  var _vec = new Vector();
  var _velocity = new Vector();
  var _last = new Vector();
  function loop(time, delta) {
    _vec.subVectors(_vector, _last).divideScalar(Render.DELTA / (1000 / Render.REFRESH_RATE));
    _last.copy(_vector);
    if (_vec.length() > 0) {
      _velocity.copy(_vec);
    }
  }
  this.value = _velocity;
  this.start = function () {
    _this.startRender(loop);
  };
  this.onDestroy = this.stop = function () {
    _this.stopRender(loop);
  };
  this.copy = function () {
    _last.copy(_vector);
  };
  this.update = loop;
});
Class(function Video(_params) {
  Inherit(this, Component);
  const _this = this;
  let $video;
  let _video;
  let _loadingState;
  let _handlers;
  let _sharedVideo = false;
  let _ready = Promise.create();
  let _loaded = Promise.create();
  let _initialPlay = true;
  let _buffering = true;
  function startPreload() {
    _loadingState = true;
    _video.load();
    return _ready;
  }
  async function startPlayback() {
    if (!_this.playing && (_loadingState = false, _video.readyState < 2 && (_video.load(), await _ready), !_this.playing)) {
      if (_initialPlay) {
        _initialPlay = false;
        if (_params.currentTime) {
          _video.currentTime = _params.currentTime;
        }
      }
      _this.playing = true;
      try {
        return await _video.play();
      } catch (error) {
        _this.playing = false;
        throw error;
      }
    }
  }
  function getSource(src = "") {
    if (src && !src.includes(["webm", "mp4", "ogv", "blob", "?"])) {
      src += "." + Device.media.video;
    }
    return src;
  }
  function progress(event) {
    _this.events.fire(Video.PROGRESS, event);
  }
  function timeupdate(event) {
    _this.events.fire(Video.UPDATE, event);
  }
  function play(event) {
    if (_loadingState) {
      return _loadingState = false;
    }
    _this.events.fire(Video.PLAY, event);
  }
  function pause(event) {
    _this.events.fire(Video.PAUSE, event);
  }
  function playing(event) {
    _this.events.fire(Video.PLAYING, event);
  }
  function buffering(state) {
    _this.events.fire(Video.BUFFERING, {
      isBuffering: state
    });
  }
  function ended(event) {
    _this.events.fire(Video.ENDED, event);
  }
  function waiting(event) {
    _this.events.fire(Video.WAITING, event);
  }
  function canplay(event) {
    loadeddata();
    _this.events.fire(Video.CANPLAY, event);
  }
  function loadedmetadata(event) {
    _this.dimensions.width = _video.videoWidth;
    _this.dimensions.height = _video.videoHeight;
    _this.events.fire(Video.LOADEDMETADATA, event);
  }
  function loadeddata(event) {
    if (_video.readyState >= 2) {
      _ready.resolve();
    }
    if (_video.readyState >= 4) {
      _loaded.resolve();
    }
  }
  function error() {
    _this.playing &&= false;
    _this.events.fire(Video.ERROR, _video.error);
  }
  if (_params.toJSON) {
    (_params = _params.toJSON()).autoplay = _params.autoPlay;
    if (typeof _params.events == "string") {
      _params.events = _params.events.split(",");
    }
  }
  (function initParam() {
    let defaults = {
      muted: true,
      loop: false,
      autoplay: false,
      inline: true,
      controls: false,
      currentTime: 0,
      playback: 1,
      preload: false,
      width: 640,
      height: 360,
      events: [],
      disableRemotePlayback: true
    };
    _params = Object.assign(defaults, _params);
  })();
  (function init() {
    if (_params.src instanceof HTMLVideoElement) {
      _video = _params.src;
      _sharedVideo = true;
    } else {
      _video = document.createElement("video");
      if (_params.src) {
        _video.src = getSource(_params.src);
      }
      _video.setAttribute("crossorigin", "anonymous");
      _video.disableRemotePlayback = _params.disableRemotePlayback;
      _video.autoplay = _params.autoplay;
      _video.loop = _params.loop;
      _video.controls = _params.controls;
      _video.height = _params.height;
      _video.width = _params.width;
      _video.defaultMuted = _params.muted;
      _video.defaultPlaybackRate = _params.playback;
      _video.preload = typeof _params.preload == "string" ? _params.preload : _params.preload ? "auto" : "none";
      _video.muted = _params.autoplay || _params.muted;
      _video.setAttribute("webkit-playsinline", _params.inline);
      _video.setAttribute("playsinline", _params.inline);
      if (_video.autoplay) {
        _video.setAttribute("autoplay", _params.autoplay);
      }
      _video.setAttribute("muted", _params.muted);
      if (_params.loop) {
        _video.setAttribute("loop", _params.loop);
      }
    }
    _this.dimensions = {
      width: _params.width,
      height: _params.height
    };
    _this.div = _video;
    $video = $(_video);
    if (_params.autoplay) {
      return startPlayback();
    } else if (_params.preload) {
      return startPreload();
    } else {
      return undefined;
    }
  })();
  (function addHandlers() {
    ["loadedmetadata", "loadeddata", "error"].forEach(ev => {
      if (!_params.events.includes(ev)) {
        _params.events.push(ev);
      }
    });
    _handlers = {
      play: play,
      pause: pause,
      ended: ended,
      playing: playing,
      progress: progress,
      waiting: waiting,
      timeupdate: timeupdate,
      loadedmetadata: loadedmetadata,
      loadeddata: loadeddata,
      canplay: canplay,
      error: error
    };
    _params.events.forEach(ev => _video.addEventListener(ev, _handlers[ev], true));
    _video.onwaiting = event => {
      _buffering = true;
      buffering(_buffering);
    };
    _video.onplaying = event => {
      _buffering = false;
      buffering(_buffering);
    };
  })();
  (function initSharedVideo() {
    if (_sharedVideo) {
      if (_video.readyState >= 1) {
        _this.dimensions.width = _video.videoWidth;
        _this.dimensions.height = _video.videoHeight;
      }
      if (_video.readyState >= 2) {
        _ready.resolve();
      }
      if (_video.readyState >= 4) {
        _loaded.resolve();
      }
    }
  })();
  this.set("loop", bool => _video.loop = bool);
  this.get("loop", () => _video.loop);
  this.set("src", src => {
    if ((src = getSource(src)) !== _video.src) {
      _ready = Promise.create();
      _loaded = Promise.create();
      _video.src = src;
      if (_this.playing) {
        _this.playing = false;
        startPlayback();
      } else if (_params.preload) {
        startPreload();
      }
    }
  });
  this.get("src", () => _video.currentSrc);
  this.set("volume", v => {
    if (v < 0.001) {
      _video.muted = true;
    }
    _video.volume = v;
  });
  this.get("volume", () => _video.volume);
  this.set("muted", bool => _video.muted = bool);
  this.get("muted", () => _video.muted);
  this.set("controls", bool => _video.controls = bool);
  this.get("controls", () => _video.controls);
  this.get("duration", () => _video.duration);
  this.get("ended", () => _video.ended);
  this.get("playback", () => _video.playbackRate);
  this.get("time", () => _video.currentTime);
  this.get("error", () => _video.error);
  this.get("canRender", () => _video.readyState >= 2);
  this.get("canPlayThrough", () => _video.readyState >= 4);
  this.get("paused", () => _video.paused);
  this.get("buffering", () => _buffering);
  this.get("element", () => $video);
  this.get("object", () => $video);
  this.get("video", () => _video);
  this.get("bufferedSeconds", _ => _video.readyState < 2 ? 0 : _video.buffered.end(0) - _video.buffered.start(0));
  this.load = async function () {
    return startPreload();
  };
  this.play = async function () {
    return startPlayback();
  };
  this.pause = function () {
    _this.playing = false;
    _video.pause();
  };
  this.stop = function () {
    _this.playing = false;
    _video.pause();
    _this.seek(0);
  };
  this.seek = function (target) {
    if (_video.fastSeek) {
      return _video.fastSeek(target);
    }
    _video.currentTime = target;
  };
  this.seekExact = function (target) {
    _video.currentTime = target;
  };
  this.ready = function () {
    return _ready;
  };
  this.loaded = function () {
    return _loaded;
  };
  this.onDestroy = function () {
    _this.stop();
    if (!_sharedVideo) {
      _video.src = "";
    }
    (function removeListeners() {
      _params.events.forEach(ev => _video.removeEventListener(ev, _handlers[ev], true));
      _video.onwaiting = () => {};
      _video.onplaying = () => {};
    })();
    _video = null;
  };
  this.setSize = function (width, height) {
    _video.width = width;
    _video.height = height;
    _this.dimensions.width = width;
    _this.dimensions.height = height;
  };
}, () => {
  Video.PLAY = "hydra_video_play";
  Video.CANPLAY = "hydra_video_can_play";
  Video.LOADEDMETADATA = "hydra_video_loaded_metadata";
  Video.PAUSE = "hydra_video_pause";
  Video.PROGRESS = "hydra_video_progress";
  Video.UPDATE = "hydra_video_update";
  Video.PLAYING = "hydra_video_playing";
  Video.BUFFERING = "hydra_video_buffering";
  Video.ENDED = "hydra_video_ended";
  Video.WAITING = "hydra_video_waiting";
  Video.ERROR = "hydra_video_error";
});
Class(function VideoTexture(_path, _props = {}) {
  Inherit(this, Component);
  const _this = this;
  let _video;
  let _requestId;
  let _hasRequestCallback = false;
  let _sharedVideo = false;
  _this.canUpdate = true;
  if (typeof _path == "object" && !(_path instanceof HTMLVideoElement)) {
    let path = _path.path;
    _props = _path;
    _path = path;
    delete _props.path;
  }
  let {
    loop: loop,
    preload: preload,
    autoplay: autoplay,
    muted: muted,
    firstFrame: firstFrame,
    parseColor: parseColor,
    fps: fps,
    events = []
  } = _props;
  function update() {
    _requestId = null;
    if (!_this.destroy || !_video.destroy) {
      return;
    }
    let updateTex = _video.canRender && _this.canUpdate;
    if (firstFrame && updateTex) {
      updateTex = _video.time > 0;
    }
    if (updateTex) {
      if (_this.videoTexture) {
        _this.texture.destroy();
        _this.texture = _this.videoTexture;
        delete _this.videoTexture;
      }
      if (!_this.texture.image) {
        _this.texture.image = _video.video;
        _this.texture.upload();
      }
      if (_this.colorParser) {
        _this.colorParser.update(_video.time);
      }
      _this.texture.loaded = _this.texture.needsUpdate = true;
      _this.uniform.value = _this.texture;
    }
    if (_hasRequestCallback) {
      _requestId = _video.element.div.requestVideoFrameCallback(update);
    }
  }
  function noop() {}
  function handleSharedVideoPlaying() {
    start();
  }
  function handleSharedVideoPause() {
    stop();
  }
  function start() {
    _this.active = true;
    if (_requestId) {
      _video.element.div.cancelVideoFrameCallback(_requestId);
      _requestId = null;
    }
    if (_hasRequestCallback) {
      _this.startRender(noop);
    } else {
      _this.startRender(update, fps, RenderManager.BEFORE_RENDER);
    }
    update();
  }
  function stop() {
    _this.active = false;
    if (_hasRequestCallback) {
      if (_requestId) {
        _video.element.div.cancelVideoFrameCallback(_requestId);
      }
    } else {
      _this.stopRender(update);
    }
  }
  if (loop === undefined) {
    loop = true;
  }
  if (preload === undefined) {
    preload = true;
  }
  if (autoplay === undefined) {
    autoplay = true;
  }
  if (muted === undefined) {
    muted = true;
  }
  if (firstFrame === undefined) {
    firstFrame = false;
  }
  if (parseColor === undefined) {
    parseColor = false;
  }
  if (events === undefined) {
    events = [];
  }
  if (fps === undefined) {
    fps = 30;
  }
  _this.uniform = {
    value: null
  };
  (function () {
    let src;
    if (_props.start) {
      defer(_ => _this.start());
    }
    if (_path instanceof HTMLVideoElement) {
      _sharedVideo = true;
      src = _path;
      autoplay = false;
      preload = false;
      events = [...events, "pause"];
    } else {
      src = _path.includes("blob") ? _path : Assets.getPath(_path);
    }
    if (!_sharedVideo && _path.includes(["jpg", "png"])) {
      let noop = _ => {};
      _this.texture = Utils3D.getTexture(src);
      _this.video = {
        play: noop,
        pause: noop
      };
      if (parseColor) {
        _this.colorParser = _this.initClass(VideoTextureColorParser, src, true);
      }
    } else {
      let videoEvents = ["timeupdate", "playing", "ended"];
      events.forEach(ev => {
        if (!videoEvents.includes(ev)) {
          videoEvents.push(ev);
        }
      });
      _video = _this.initClass(Video, {
        src: src,
        loop: loop,
        preload: preload,
        autoplay: autoplay,
        muted: muted,
        events: videoEvents
      });
      _this.texture = new Texture();
      _this.texture.format = Texture.RGBFormat;
      _this.texture.minFilter = _this.texture.magFilter = Texture.LINEAR;
      _this.texture.generateMipmaps = false;
      _this.texture.loaded = false;
      _this.video = _video;
      _this.dimensions = _video.dimensions;
      _this.texture.dimensions = _this.dimensions;
      _this.events.bubble(_video, Video.PLAYING);
      if (parseColor) {
        _this.colorParser = _this.initClass(VideoTextureColorParser, src, false);
      }
      if (firstFrame) {
        _this.videoTexture = _this.texture;
        _this.texture = Utils3D.getTexture(firstFrame);
        const update = _ => {
          _this.texture = _this.videoTexture;
          _this.events.unsub(_video, Video.PLAYING, update);
        };
        _this.events.sub(_video, Video.PLAYING, update);
      }
    }
    _this.uniform.value = _this.texture;
    _hasRequestCallback = "requestVideoFrameCallback" in HTMLVideoElement.prototype;
    if (Device.system.browser === "safari") {
      _hasRequestCallback = false;
    }
    if (_sharedVideo) {
      (function initSharedVideo() {
        _this.events.sub(_video, Video.PLAYING, handleSharedVideoPlaying);
        _this.events.sub(_video, Video.PAUSE, handleSharedVideoPause);
        if (!_video.paused && _video.video.readyState >= 2) {
          handleSharedVideoPlaying();
        }
      })();
    }
  })();
  this.set("loop", loop => _video.loop = loop);
  this.set("muted", muted => _video.muted = muted);
  this.set("src", src => {
    if (_requestId) {
      _video.element.div.cancelVideoFrameCallback(_requestId);
      _requestId = null;
    }
    _video.src = src.includes("blob") ? src : Assets.getPath(src);
    if (_hasRequestCallback) {
      _requestId = _video.element.div.requestVideoFrameCallback(update);
    }
  });
  this.start = async function () {
    if (!_sharedVideo) {
      if (_video) {
        start();
        await _video.play();
      }
    }
  };
  this.stop = function () {
    if (!_sharedVideo) {
      if (_video) {
        stop();
        _video.pause();
      }
    }
  };
  this.seek = function (time) {
    if (!_sharedVideo) {
      if (_video) {
        _video.seek(time);
      }
    }
  };
  this.onInvisible = function () {
    if (!_sharedVideo) {
      if (_this.active) {
        _video.pause();
      }
      VideoTexture.element().removeChild(_this.video.object, true);
    }
  };
  this.onVisible = function () {
    if (!_sharedVideo) {
      if (_this.active) {
        _video.play();
      }
      VideoTexture.element().add(_this.video.object);
    }
  };
  this.onDestroy = function () {
    _this.texture.destroy();
    if (!_sharedVideo) {
      VideoTexture.element().removeChild(_this.video.object, true);
    }
  };
}, _ => {
  var $element;
  VideoTexture.element = function () {
    if (!$element) {
      ($element = Stage.create("VideoTextures")).css({
        position: "absolute",
        pointerEvents: "none",
        left: 0,
        top: 0,
        overflow: "hidden"
      });
      $element.size(0, 0).setZ(-10);
      Stage.add($element);
    }
    return $element;
  };
});
Class(function VideoTextureColorParser(_path, _static) {
  Inherit(this, Component);
  const _this = this;
  var _colorData;
  var _color = new Color();
  this.color = new Color();
  this.lerp = 1;
  (async function () {
    let path = _path.split(".")[0] + ".json";
    _colorData = await get(path);
  })();
  this.update = function (time) {
    if (_colorData) {
      for (let key in _colorData) {
        if (time <= key) {
          _color.set("#" + _colorData[key]);
          _this.color.lerp(_color, _this.lerp);
          break;
        }
      }
    }
  };
});
Namespace("FX");
FX.Class(function VolumetricLight(_nuke = World.NUKE, _unique, _options = {}) {
  Inherit(this, Component);
  const _this = this;
  var _scene;
  var _layer;
  var _volume;
  var _light;
  var _invisible;
  if (typeof _nuke == "object" && _nuke.isAppState) {
    let params = _nuke;
    _nuke = params.nuke || _this.parent.nuke || World.NUKE;
    _unique = params.unique;
    _options = params;
  }
  var _obj = {};
  var _blurs = [];
  var _projection = new ScreenProjection(_nuke.camera);
  var _lightPos = new Vector3();
  function render({
    stage: stage,
    camera: camera
  }) {
    if (!_light || !_this.enabled || _invisible) {
      return;
    }
    _scene.nuke.setSize(stage.width, stage.height);
    _scene.nuke.stage = stage;
    _scene.nuke.camera = camera;
    _projection.camera = camera;
    _lightPos.setFromMatrixPosition(_light.matrixWorld);
    let screen = _projection.project(_lightPos, stage);
    screen.x /= stage.width;
    screen.y /= stage.height;
    _volume.uniforms.lightPos.value.set(screen.x, 1 - screen.y);
    _scene.render();
  }
  (function polymorph() {
    if (typeof _unique == "object") {
      _options = _unique;
      _unique = undefined;
    }
    _this.enabled = _options.enabled === undefined || _options.enabled;
  })();
  if (_this.enabled) {
    (function initLayer() {
      (_layer = _this.initClass(_options.useFXScene ? FXScene : FXLayer, _nuke, _options)).name = (_unique ? _unique.capitalize() : "") + "VolumetricLight";
      _this.startRender(_ => _layer.render());
      _layer.setDPR(1);
      _this.fxLayer = _layer;
    })();
    (function initScene() {
      (_scene = _this.initClass(FXScene, _nuke)).setDPR(_options.dpr || 1);
      _this.rt = _scene.rt;
      let shader = _this.initClass(Shader, _options.screenQuadShader || "ScreenQuad", {
        customCompile: "volumetricLight",
        tMap: {
          value: _layer
        },
        depthWrite: false
      });
      let mesh = new Mesh(World.QUAD, shader);
      mesh.frustumCulled = false;
      _scene.scene.add(mesh);
      _this.screenQuadMesh = mesh;
      _this.fxScene = _scene;
    })();
    (function initPasses() {
      [new Vector2(_scene.nuke.dpr * 1.5, 0), new Vector2(0, _scene.nuke.dpr * 1.5)].forEach(dir => {
        let pass = new NukePass("LightBlur", {
          uDir: {
            value: dir
          }
        });
        _blurs.push(pass);
        _scene.nuke.add(pass);
      });
      _volume = new NukePass("VolumetricLight", {
        unique: _unique,
        lightPos: {
          value: new Vector2(),
          ignoreUIL: true
        },
        fExposure: {
          type: "f",
          value: 0.2
        },
        fDecay: {
          type: "f",
          value: 0.93
        },
        fDensity: {
          type: "f",
          value: 0.96
        },
        fWeight: {
          type: "f",
          value: 0.4
        },
        fClamp: {
          type: "f",
          value: 1
        }
      });
      _scene.nuke.add(_volume);
      ShaderUIL.add(_volume).setLabel("Volumetric Light");
      _this.volumeShader = _volume;
      _this.uniforms = {
        tVolumetricBlur: {
          value: _scene
        }
      };
    })();
    (function addListeners() {
      _this.events.sub(_nuke, Nuke.RENDER, render);
    })();
  }
  this.addOccluder = function (mesh) {
    if (_this.enabled) {
      _layer.add(mesh);
    }
  };
  this.addLight = function (mesh) {
    if (_this.enabled) {
      _light = mesh;
    }
  };
  this.set("resolution", v => {
    if (_this.enabled) {
      _layer.setResolution(v);
      _scene.setResolution(v);
    }
  });
  this.set("dpr", v => {
    if (_this.enabled) {
      _layer.setDPR(v);
      _scene.setDPR(v);
    }
  });
  this.onInvisible = function () {
    _invisible = true;
  };
  this.onVisible = function () {
    _invisible = false;
  };
  this.upload = async function () {
    if (_scene && _scene.nuke) {
      await Initializer3D.uploadNukeAsync(_scene.nuke);
    }
  };
  this.setComposite = function (texture) {
    if (_this.enabled) {
      _this.screenQuadMesh.shader.set("tMap", texture);
    }
  };
  this.render = function (stage, camera) {
    if (_this.enabled) {
      _this.events.unsub(_nuke, Nuke.RENDER, render);
      _obj.stage = stage;
      _obj.camera = camera;
      render(_obj);
    }
  };
});
Class(function XRConfig(_params) {
  if (_params.mixedReality !== undefined) {
    XRDeviceManager.mixedReality = _params.mixedReality;
  }
  if (_params.multiview !== undefined) {
    XRDeviceManager.multiview = _params.multiview;
  }
  if (_params.hands !== undefined) {
    XRDeviceManager.features.push("hand-tracking");
    VRInput.useControllerHands = true;
  }
  if (_params.foveation !== undefined) {
    XRDeviceManager.foveationLevel = function () {
      switch (_params.foveation) {
        case "none":
          return null;
        case "low":
          return XRDeviceManager.FOVEATION_LEVEL_LOW;
        case "medium":
          return XRDeviceManager.FOVEATION_LEVEL_MEDIUM;
        case "high":
          return XRDeviceManager.FOVEATION_LEVEL_HIGH;
      }
    }();
  }
  if (_params.scaleFactor !== undefined) {
    XRDeviceManager.scaleFactor = _params.scaleFactor;
  }
  if (_params.framerate !== undefined) {
    XRDeviceManager.targetFramerate = _params.framerate;
  }
  if (_params.antialias !== undefined) {
    XRDeviceManager.antialias = _params.antialias;
  }
});
Class(function XRDeviceManager() {
  Inherit(this, Component);
  const _this = this;
  var _session;
  var _promise;
  function getFoveationFeatureName() {
    switch (_this.foveationLevel) {
      case _this.FOVEATION_LEVEL_LOW:
        return "low-fixed-foveation-level";
      case _this.FOVEATION_LEVEL_MEDIUM:
        return "medium-fixed-foveation-level";
      case _this.FOVEATION_LEVEL_HIGH:
      case _this.FOVEATION_LEVEL_HIGH_TOP:
        return "high-fixed-foveation-level";
      default:
        return "no-fixed-foveation";
    }
  }
  this.SESSION_START = "xr_start";
  this.SESSION_END = "xr_end";
  this.CONTROLS_START = "controls_start";
  this.HEADSET_IDLE = "headset_idle";
  this.HEADSET_RESUME = "headset_resume";
  this.FOVEATION_LEVEL_NONE = 0;
  this.FOVEATION_LEVEL_LOW = 1;
  this.FOVEATION_LEVEL_MEDIUM = 2;
  this.FOVEATION_LEVEL_HIGH = 3;
  this.FOVEATION_LEVEL_HIGH_TOP = 4;
  this.multiview = true;
  this.scaleFactor = 1;
  this.preallocatedScaleFactors = [];
  this.features = ["bounded-floor"];
  this.reloadWhenSessionEnds = true;
  this.mixedReality = false;
  this.getVRSession = async function () {
    if (_session) {
      return _session;
    }
    if (_this.flag("disable3D")) {
      _this.flag("needNewSession", true);
      return null;
    }
    let requiredFeatures = ["local-floor"];
    if (_this.multiview) {
      if (World.RENDERER.extensions.oculusMultiview) {
        requiredFeatures.push("layers");
        _this.MULTIVIEW = true;
      }
    }
    let optionalFeatures = [..._this.features, getFoveationFeatureName()];
    let sessionType = "immersive-" + (_this.mixedReality && Device.system.xr.ar ? "ar" : "vr");
    if (sessionType == "immersive-vr" && _this.mixedReality) {
      _this.mixedReality = false;
    }
    (_session = await navigator.xr.requestSession(sessionType, {
      requiredFeatures: requiredFeatures,
      optionalFeatures: optionalFeatures
    })).addEventListener("end", _ => {
      _session = null;
      _this.flag("needNewSession", true);
      _this.events.fire(_this.SESSION_END);
    });
    _session.addEventListener("visibilitychange", event => {
      switch (event.session.visibilityState) {
        case "visible":
          _this.events.fire(_this.HEADSET_RESUME);
          break;
        case "visible-blurred":
        case "hidden":
          _this.events.fire(_this.HEADSET_IDLE);
      }
    });
    return _session;
  };
  this.waitForVRSession = async function () {
    let promise = Promise.create();
    let inter = setInterval(_ => {
      if (_session) {
        clearInterval(inter);
        promise.resolve(_session);
      }
    }, 20);
    return promise;
  };
  this.getARSession = async function () {
    return _session || ((_session = await navigator.xr.requestSession("immersive-ar")).addEventListener("end", _ => {
      _session = null;
      _this.flag("needNewSession", true);
      _this.events.fire(_this.SESSION_END);
    }), _session.addEventListener("visibilitychange", event => {
      switch (event.session.visibilityState) {
        case "visible":
          _this.events.fire(_this.HEADSET_RESUME);
          break;
        case "visible-blurred":
        case "hidden":
          _this.events.fire(_this.HEADSET_IDLE);
      }
    }), _session);
  };
  this.startSession = function () {
    if (_this.isDisabled()) {
      _this.enable3D();
    }
    if (_this.flag("needNewSession")) {
      _this.flag("needNewSession", false);
      RenderManager.camera.reset?.();
      RenderManager.renderer.reset?.();
      _promise = null;
    }
    _this.getVRSession();
    return _promise || (_promise = Promise.create(), _this.events.sub(_this.SESSION_START, _promise.resolve), _promise);
  };
  this.endSession = function () {
    _this.flag("needNewSession", true);
    _this.events.fire(_this.SESSION_END);
    let promise = _session?.end();
    _session = null;
    return promise;
  };
  this.waitForEnd = function () {
    let promise = Promise.create();
    _this.events.sub(_this.SESSION_END, promise.resolve);
    return promise;
  };
  this.disable3D = function () {
    _this.flag("disable3D", true);
  };
  this.enable3D = function () {
    _this.flag("disable3D", false);
  };
  this.isDisabled = function () {
    return _this.flag("disable3D");
  };
  this.set("targetFramerate", async value => {
    await _promise;
    _session?.updateTargetFrameRate?.(value);
  });
}, "static");
Class(function ARCamera() {
  Inherit(this, Component);
  const _this = this;
  var _session;
  this.worldCamera = new PerspectiveCamera(30, Stage.width / Stage.height, 0.1, 1000);
  this.getFrameOfReference = async function () {
    _session = await XRDeviceManager.getARSession();
    return await _session.requestReferenceSpace("local");
  };
  this.getRenderCamera = function (view, pose) {
    if (pose) {
      _this.worldCamera.position.copy(view.transform.position);
      _this.worldCamera.quaternion.copy(view.transform.orientation);
      _this.worldCamera.updateMatrixWorld(true);
      _this.worldCamera.projectionMatrix.fromArray(view.projectionMatrix);
      return _this.worldCamera;
    }
  };
});
Class(function ARRenderer(_renderer, _nuke) {
  Inherit(this, Component);
  const _this = this;
  var _session;
  var _arCamera;
  var _callback;
  var _frame;
  var _frameOfRef;
  var _gl;
  var _view;
  async function setup() {
    (_session = await XRDeviceManager.getARSession()).baseLayer = new XRWebGLLayer(_session, _renderer.context, {
      framebufferScaleFactor: RenderManager.DPR / Device.pixelRatio,
      stencil: _renderer.stencil
    });
    _session.updateRenderState({
      baseLayer: _session.baseLayer
    });
    _gl = _renderer.context;
    _arCamera = RenderManager.camera;
    _frameOfRef = await _arCamera.getFrameOfReference();
    ARUtils.frameOfReference = _frameOfRef;
    _session.requestAnimationFrame(rAF);
    Renderer.overrideViewport = true;
    _renderer.arRenderingPath = renderAR;
    Render.useRAF(rAFOverride);
    _this.events.fire(XRDeviceManager.SESSION_START);
  }
  function renderAR(render, scene, camera) {
    _gl.bindFramebuffer(_gl.FRAMEBUFFER, _session.baseLayer.framebuffer);
    let viewport = _session.baseLayer.getViewport(_view);
    _gl.viewport(viewport.x, viewport.y, viewport.width, viewport.height);
    _renderer.resolution.set(viewport.width, viewport.height);
    _renderer.autoClear = false;
    render(scene, camera);
    _gl.bindFramebuffer(_gl.FRAMEBUFFER, null);
    _renderer.autoClear = true;
    if (_nuke.postRender) {
      _nuke.postRender();
    }
  }
  function rAFOverride(callback) {
    _callback = callback;
  }
  function rAF(target, frame) {
    _session.requestAnimationFrame(rAF);
    let pose = frame.getViewerPose(_frameOfRef);
    if (pose) {
      ARUtils.pose = pose;
      _view = pose.views[0];
      if (window.AURA) {
        ARUtils.setFramebuffer(_session.baseLayer, _view);
        _nuke.rtt = ARUtils.getFramebuffer();
      }
      _arCamera.getRenderCamera(_view, pose);
      _frame = frame;
      if (_callback) {
        _callback(target);
      }
    }
  }
  defer(setup);
  this.render = function (scene, camera) {
    if (_frame) {
      if (_nuke.passes.length && window.AURA) {
        _nuke.render();
      } else {
        _renderer.render(scene, camera);
      }
    }
  };
  this.setSize = function (width, height) {
    _renderer.setPixelRatio(RenderManager.DPR);
    _renderer.setSize(width, height);
  };
  this.getCameraTexture = function (texture) {
    texture._gl = _session.getCameraTexture();
  };
});
Class(function ARUtils() {
  Inherit(this, Component);
  const _this = this;
  var _origin;
  var _direction;
  var _matrix;
  var _session;
  var _env;
  var _framebuffer;
  var _originArray;
  var _directionArray;
  var _cameraTexture;
  var _envShaders = [];
  var _tracking = false;
  function checkStatus() {
    if (_session.trackingStatus) {
      if (!_tracking) {
        _tracking = true;
        _this.events.fire(_this.TRACKING_CHANGE, {
          tracking: true
        });
      }
    } else if (_tracking) {
      _tracking = false;
      _this.events.fire(_this.TRACKING_CHANGE, {
        tracking: false
      });
    }
  }
  async function handleEnvTexture({
    texture: texture
  }) {
    let t = new Texture();
    t.cube = true;
    t.needsReupload = t.needsUpdate = false;
    t._metal = t._gl = texture;
    let size = Device.system.os == "ios" ? 256 : 16;
    let hdr = Device.system.os == "android";
    let lastEnv = _env;
    _env = _this.initClass(DynamicEnvGenerator, t, size, 30, hdr);
    await _env.ready();
    _envShaders.forEach(shader => {
      shader.set("tEnvSpecular", _env.specular.texture);
      shader.set("tEnvDiffuse", _env.diffuse.texture);
    });
    if (lastEnv) {
      lastEnv.destroy();
    }
  }
  this.lightIntensity = {
    type: "f",
    value: 0
  };
  this.FIRST_TRANSFORM = "arutils_first_transform";
  this.TRACKING_CHANGE = "arutils_tracking_change";
  this.TRACKING_STARTED = "arutils_tracking_started";
  this.CLOUD_ANCHOR = "cloud_anchor";
  (async function () {
    await Hydra.ready();
    _this.events.sub(XRDeviceManager.SESSION_START, async _ => {
      if (RenderManager.type == RenderManager.WEBAR) {
        (_session = await XRDeviceManager.getARSession()).onCreated = _ => _this.events.fire(_this.TRACKING_STARTED);
        _this.startRender(checkStatus, 10);
        _session.addEventListener("envTexture", handleEnvTexture);
      }
    });
  })();
  this.getTrackingStatus = async function () {
    _session ||= await XRDeviceManager.getARSession();
    return _session.trackingStatus;
  };
  this.resetOrigin = function () {};
  this.findSurface = async function (obj = Mouse) {
    _session ||= await XRDeviceManager.getARSession();
    if (!_this.frameOfReference) {
      return;
    }
    if (!_origin) {
      _origin = new Vector3();
      _direction = new Vector3();
      _matrix = new Matrix4();
      _originArray = new Float32Array(3);
      _directionArray = new Float32Array(3);
    }
    _matrix.copy(World.CAMERA.matrixWorld);
    _origin.set(0, 0, 0);
    _origin.applyMatrix4(_matrix);
    _direction.set(0, 0, -1);
    _direction.applyMatrix4(_matrix);
    _direction.sub(_origin).normalize();
    _origin.toArray(_originArray);
    _direction.toArray(_directionArray);
    let output = [];
    (await _session.requestHitTest(_originArray, _directionArray, _this.frameOfReference)).forEach(hit => {
      let array = hit.hitMatrix;
      let group = new Group();
      group.matrixWorld.fromArray(array);
      group.matrix.fromArray(array);
      group.matrixWorld.decompose(group.position, group.rotation, group.scale);
      group.hit = hit;
      output.push(group);
    });
    return output;
  };
  this.addAnchor = async function (hit, type = "normal") {
    _session ||= await XRDeviceManager.getARSession();
    hit = hit.hit || hit;
    if (window.AURA) {
      hit.type = type;
    } else {
      type = undefined;
    }
    return _session.addAnchor(hit, type);
  };
  this.removeAnchor = async function (hit) {
    hit = hit.hit || hit;
    _session ||= await XRDeviceManager.getARSession();
    _session.removeAnchor(hit, hit.type);
  };
  this.getCameraTexture = async function () {
    _session ||= await XRDeviceManager.getARSession();
    if (!_cameraTexture) {
      _cameraTexture = new Texture();
      await RenderManager.renderer.getCameraTexture(_cameraTexture);
      _cameraTexture.needsUpdate = false;
    }
    return _cameraTexture;
  };
  this.getCameraQuad = async function (shader) {
    let texture = await _this.getCameraTexture();
    if (shader) {
      shader.set("tMap", texture);
    } else {
      shader = _this.initClass(Shader, "ARCameraQuad", {
        tMap: {
          value: texture
        },
        depthWrite: false,
        depthTest: false
      });
    }
    let mesh = new Mesh(World.QUAD, shader);
    mesh.renderOrder = -999;
    return mesh;
  };
  this.applyEnvLighting = async function (shader) {
    if (_env) {
      await _env.ready();
      shader.set("tEnvDiffuse", _env.diffuse.texture);
    }
    _envShaders.push(shader);
  };
  this.setFramebuffer = function (baseLayer, view) {
    if (!_this.framebuffer) {
      let viewport = baseLayer.getViewport(view);
      (_framebuffer = new RenderTarget(viewport.width, viewport.height))._gl = baseLayer.framebuffer;
    }
  };
  this.getFramebuffer = function () {
    return _framebuffer;
  };
}, "static");
Class(function VRInput() {
  Inherit(this, Component);
  const _this = this;
  var _sources;
  var _session;
  var _frame;
  var _reference;
  var _controller;
  var _matrix;
  var _identity;
  var _controllers = [];
  var _handColors = {};
  var _hands = {};
  var _fakeHands = {};
  function onXRFrame(target, frame) {
    _session = (_frame = frame).session;
    _frame.getViewerPose(_reference);
    (function updateControllers() {
      _sources = _session.inputSources;
      for (let index = 0; index < _sources.length; ++index) {
        let source = _sources[index];
        if (source.hand) {
          _hands[source.handedness] ||= _this.initClass(VRInputHand, source.handedness);
          if (_handColors[source.handedness]) {
            _hands[source.handedness].setColor(_handColors[source.handedness]);
          }
          _hands[source.handedness].update(_frame, source.hand, _reference);
          if (!_this.flag("handsActive")) {
            _this.flag("handsActive", true);
            _controllers.forEach(c => c.group.visible = false);
            for (let key in _fakeHands) {
              _fakeHands[key].group.visible = false;
            }
            for (let key in _hands) {
              _hands[key].group.visible = true;
            }
            _this.isSetupFakeHands = false;
          }
        } else {
          let pose = _frame.getPose(source.targetRaySpace, _reference);
          if (!pose) {
            continue;
          }
          _matrix.fromArray(pose.transform.matrix);
          if (_matrix.equals(_identity)) {
            continue;
          }
          let handedness = source.handedness;
          let controller = _controllers.find(c => c.handedness === handedness);
          if (!controller) {
            controller = _this.initClass(VRInputController, handedness, _controller);
            let insertIndex = Math.min(index, _controllers.length);
            _controllers.splice(insertIndex, 0, controller);
          }
          controller.inputSource = source;
          if (source.gamepad) {
            controller.processGamepad(source.gamepad);
          }
          if (pose && pose.transform) {
            controller.grip = pose.transform.matrix;
          }
          if (_this.useControllerHands) {
            _fakeHands[handedness] ||= _this.initClass(VRInputControllerHand, handedness, controller);
            if (_handColors[source.handedness]) {
              _fakeHands[handedness].setColor(_handColors[source.handedness]);
            }
            _fakeHands[handedness].handedness = handedness;
            _fakeHands[handedness].update(pose.transform.matrix);
            _controllers.forEach(c => c.group.visible = false);
          }
          if (_this.isSetupHands && _this.flag("handsActive")) {
            _this.flag("handsActive", false);
            if (_this.useControllerHands) {
              for (let key in _fakeHands) {
                _fakeHands[key].group.visible = true;
              }
            } else {
              _controllers.forEach(c => c.group.visible = true);
            }
            for (let key in _hands) {
              _hands[key].group.visible = false;
            }
            _this.isSetupHands = false;
          }
        }
      }
      if (!_this.isSetup && _controllers[0]) {
        _this.isSetup = true;
      }
      if (!_this.isSetupHands && _hands.left && _this.flag("handsActive")) {
        _this.isSetupHands = true;
        Promise.all([_hands.left.ready(), _hands.right.ready()]).then(_ => {
          Interaction3D.useInput([..._hands.left.tips, ..._hands.right.tips]);
        });
        _this.events.fire(_this.CHANGE, {
          type: "hands"
        });
      }
      if (!_this.isSetupFakeHands && !!_fakeHands.left && !_this.flag("handsActive")) {
        _this.isSetupFakeHands = true;
        Promise.all([_fakeHands.left.ready(), _fakeHands.right.ready()]).then(_ => {
          Interaction3D.useInput([..._fakeHands.left.tips, ..._fakeHands.right.tips]);
        });
        _this.events.fire(_this.CHANGE, {
          type: "controllers"
        });
      }
    })();
  }
  async function setup() {
    if (RenderManager.type == RenderManager.WEBVR) {
      var session = await XRDeviceManager.getVRSession();
      if (session) {
        _matrix = new Matrix4();
        new Matrix4();
        _identity = new Matrix4();
        _reference = await RenderManager.camera.getFrameOfReference();
        session.addEventListener("selectstart", onSelectStart);
        session.addEventListener("selectend", onSelectEnd);
        session.addEventListener("native", nativeEvent);
        await _this.wait(100);
        RenderManager.renderer.onFrame = onXRFrame;
        await _this.wait(_this, "isSetup");
        _this.events.fire(XRDeviceManager.CONTROLS_START);
      }
    }
  }
  function nativeEvent(event) {
    if (_this.enabled) {
      for (let controller of _controllers) {
        if (controller.inputSource == event.inputSource) {
          event.controller = controller;
          controller.events.fire(_this.NATIVE, event);
        }
      }
    }
  }
  function onSelectStart(event) {
    if (_this.enabled) {
      for (let controller of _controllers) {
        if (controller.inputSource == event.inputSource) {
          event.controller = controller;
          controller.events.fire(_this.SELECT_START, event);
        }
      }
    }
  }
  function onSelectEnd(event) {
    if (_this.enabled) {
      for (let controller of _controllers) {
        if (controller.inputSource == event.inputSource) {
          event.controller = controller;
          controller.events.fire(_this.SELECT_END, event);
        }
      }
    }
  }
  this.SELECT_START = "select_start";
  this.SELECT_END = "select_end";
  this.NATIVE = "native";
  this.BUTTON = "vr_button";
  this.JOYSTICK = "vr_joystick";
  this.CHANGE = "vr_input_change";
  (async function () {
    await Hydra.ready();
    (function addHandlers() {
      _this.events.sub(XRDeviceManager.SESSION_START, setup);
    })();
    _this.enabled = true;
  })();
  this.get("controllers", _ => _controllers);
  this.setControllerConfig = function (config) {
    _controller = config;
    for (let controller of _controllers) {
      controller.applyControllerConfig(config);
    }
  };
  this.ready = function () {
    return _this.wait("isSetup");
  };
  this.getHandType = function () {
    if (_this.isSetupHands) {
      return "real";
    } else {
      return "fake";
    }
  };
  this.handsReady = function () {
    return Promise.race([_this.wait("isSetupHands"), _this.wait("isSetupFakeHands")]);
  };
  this.getHand = function (type) {
    if (_this.isSetupHands) {
      return _hands[type];
    } else {
      return _fakeHands[type];
    }
  };
  this.setHandColor = function (handedness, color) {
    _handColors[handedness] = color;
    if (_this.isSetupHands) {
      _hands[handedness].setColor(color);
    } else {
      _fakeHands[handedness].setColor(color);
    }
  };
  this.setBeamColor = async function (color) {
    await _this.ready();
    for (let controller of _controllers) {
      controller.setBeamColor(color);
    }
  };
  this.setControllerObject = function (Class) {
    _this.setControllerConfig({
      body: Class
    });
  };
}, "static");
Class(function VRInputController(_type, _config) {
  Inherit(this, Object3D);
  const _this = this;
  var _body;
  var _beam;
  var _point;
  var _hitPositionRequested;
  var _beamRequested;
  var _grip = new Matrix4();
  var _target = new Matrix4();
  var _q = new Quaternion();
  var _v3 = new Vector3();
  var _haptics = {};
  var _buttons = {};
  var _joystick = {
    x: 0,
    y: 0
  };
  this.isVrController = true;
  this.pointer = new Vector3();
  const PHYSICAL_SYNC = !!window.PhysicalSync;
  function initBody() {
    _body = _this.initClass(_config.body, {
      controller: _this,
      type: _type
    });
  }
  function loop() {
    _grip.decompose(_this.group.position, _this.group.quaternion, _this.group.scale);
    _this.group.updateMatrixWorld(true);
    _this.group.getWorldPosition(_this.group.worldPos);
    _this.group.getWorldQuaternion(_this.group.worldQuat);
    _this.pointer.set(0, 0, -1).applyQuaternion(_this.group.worldQuat);
    if (PHYSICAL_SYNC) {
      PhysicalSync.realignObject(_this.group);
    }
  }
  function beforeRender() {
    if (_config.enableHitHaptics && _hitPositionRequested && !_point.group.visible) {
      _this.triggerHaptics(0.4, 30);
    }
    if (_beam) {
      _beam.group.visible = _beamRequested;
    }
    if (_point) {
      _point.group.visible = _hitPositionRequested;
    }
    _beamRequested = false;
    _hitPositionRequested = false;
  }
  function getButtonLabel(index) {
    let label;
    switch (index) {
      case 0:
        label = "trigger";
        break;
      case 1:
        label = "side_trigger";
        break;
      case 2:
        label = "touch_pad";
        break;
      case 3:
        label = "joy_click";
        break;
      case 4:
        label = "a";
        break;
      case 5:
        label = "b";
    }
    return label;
  }
  (function () {
    (function initConfig() {
      _config ||= {};
      _config.body ||= VRInputControllerBody;
      _config.beam ||= VRInputControllerBeam;
      _config.point ||= VRInputControllerPoint;
    })();
    initBody();
    (function initBeam() {
      (_beam = _this.initClass(_config.beam)).group.visible = false;
    })();
    let velocity = new VelocityTracker(_this.group.position);
    velocity.start();
    _this.velocity = velocity.value;
    Interaction3D.useInput(_this);
    RenderManager.camera.wrapper.add(_this.group);
    _this.startRender(loop);
    _this.startRender(beforeRender, RenderManager.BEFORE_RENDER);
  })();
  this.get("target", _ => _target);
  this.set("target", m => _target.fromArray(m));
  this.get("grip", _ => _grip);
  this.set("grip", m => _grip.fromArray(m));
  this.get("color", _ => _beam.color);
  this.set("color", c => {
    _beam.color = c;
  });
  this.get("body", _ => _body.mesh);
  this.get("handedness", _ => _this.inputSource.handedness);
  this.setHitPosition = function (hit) {
    if (_point && _point.group && hit && hit.point) {
      _point.group.position.copy(hit.point);
      _v3.copy(hit.face.normal);
      hit.object.getWorldQuaternion(_q);
      _v3.applyQuaternion(_q);
      _v3.add(hit.point);
      _point.group.lookAt(_v3);
      _hitPositionRequested = true;
    }
  };
  this.applyControllerConfig = function (config) {
    _config = config;
    if (_body) {
      _this.group.remove(_body.group);
      _body.destroy();
      _body = null;
    }
    initBody();
  };
  this.processGamepad = function (gamepad) {
    gamepad.buttons.forEach((b, i) => {
      if (b.pressed) {
        if (!_buttons[i]) {
          _buttons[i] = true;
          _this.events.fire(VRInput.BUTTON, {
            pressed: true,
            label: getButtonLabel(i),
            controller: _this
          });
        }
      } else if (_buttons[i]) {
        _buttons[i] = false;
        _this.events.fire(VRInput.BUTTON, {
          pressed: false,
          label: getButtonLabel(i),
          controller: _this
        });
      }
    });
    let joyX = gamepad.axes[2];
    let joyY = gamepad.axes[3];
    if (joyX != _joystick.x || joyY != _joystick.y) {
      _joystick.x = joyX;
      _joystick.y = joyY;
      _joystick.controller = _this;
      _this.events.fire(VRInput.JOYSTICK, _joystick);
    }
    if (_haptics.needsUpdate == 1 && gamepad.hapticActuators && gamepad.hapticActuators.length) {
      _haptics.needsUpdate = false;
      gamepad.hapticActuators[0].pulse(_haptics.strength, _haptics.time);
    }
  };
  this.onDestroy = function () {
    RenderManager.camera.wrapper.remove(_this.group);
    World.SCENE.remove(_point.group);
  };
  this.setBeamColor = function (color) {
    if (_beam) {
      _beam.color = color;
    }
  };
  this.showBeam = function () {
    if (_beam) {
      _beamRequested = true;
    }
  };
  this.hideBeam = function () {};
  this.triggerHaptics = function (strength, time) {
    if (typeof strength != "number" || typeof time != "number") {
      throw "triggerHaptics requires (strength, time)";
    }
    _haptics.strength = strength;
    _haptics.time = time;
    _haptics.needsUpdate = true;
  };
});
Class(function VRInputControllerBeam() {
  Inherit(this, Object3D);
  const _this = this;
  var _geom;
  var _shader;
  var _mesh;
  var _color;
  (function initGeom() {
    _geom = new CylinderGeometry(0.005, 0, 2);
  })();
  (function initShader() {
    _color = VRInputControllerBeam.getColor();
    _shader = _this.initClass(Shader, "VRInputControllerBeam", {
      uColor: {
        value: new Color(_color)
      },
      transparent: true
    });
  })();
  (function initMesh() {
    (_mesh = new Mesh(_geom, _shader)).renderOrder = 9999;
  })();
  (function position() {
    _this.group.rotation.x = Math.PI * 0.5;
    _this.group.position.z = -1;
    _this.group.add(_mesh);
  })();
  this.set("color", function (color) {
    VRInputControllerBeam.setColor(color);
    _shader.set("uColor", new Color(color));
    _color = color;
  });
  this.get("color", function () {
    return _color;
  });
}, _ => {
  var _color = "#ffffff";
  VRInputControllerBeam.setColor = function (color) {
    return _color = color;
  };
  VRInputControllerBeam.getColor = function () {
    return _color;
  };
});
Class(function VRInputControllerBody() {
  Inherit(this, Object3D);
  const _this = this;
  (async function () {
    let geom = await GeomThread.loadGeometry(Assets.getPath("~assets/geometry/hand_indexed.bin"));
    let shader = _this.initClass(Shader, "VRInputControllerDefault", {
      uAlpha: {
        value: 0.5
      },
      transparent: true,
      depthWrite: false,
      side: Shader.DOUBLE_SIDE
    });
    let mesh = new Mesh(geom, shader);
    _this.group.add(mesh);
    _this.mesh = mesh;
    mesh.renderOrder = 9999;
  })();
});
Class(function VRInputControllerPoint() {
  Inherit(this, Object3D);
  const _this = this;
  var _geom;
  var _shader;
  var _mesh;
  var _color;
  var _borderColor;
  (function initGeom() {
    _color = VRInputControllerPoint.getColor();
    _borderColor = VRInputControllerPoint.getBorderColor();
    _geom = World.PLANE;
  })();
  (function initShader() {
    _shader = _this.initClass(Shader, "VRInputControllerPoint", {
      uColor: {
        value: new Color(_color)
      },
      uBorderColor: {
        value: new Color(_borderColor)
      },
      uAlpha: {
        value: 1
      },
      depthTest: false,
      transparent: true
    });
  })();
  (function initMesh() {
    (_mesh = new Mesh(_geom, _shader)).scale.setScalar(0.02);
    _mesh.renderOrder = 10000;
    _this.group.visible = false;
    _this.group.add(_mesh);
  })();
  this.set("color", function (color) {
    VRInputControllerPoint.setColor(color);
    _shader.set("uColor", new Color(color));
    _color = color;
  });
  this.get("color", function () {
    return _color;
  });
  this.set("borderColor", function (color) {
    VRInputControllerPoint.setBorderColor(color);
    _shader.set("uBorderColor", new Color(color));
    _borderColor = color;
  });
  this.get("borderColor", function () {
    return _borderColor;
  });
}, _ => {
  var _color = "#ffffff";
  var _borderColor = "#000000";
  VRInputControllerPoint.setColor = function (color) {
    return _color = color;
  };
  VRInputControllerPoint.getColor = function () {
    return _color;
  };
  VRInputControllerPoint.setBorderColor = function (color) {
    return _borderColor = color;
  };
  VRInputControllerPoint.getBorderColor = function () {
    return _borderColor;
  };
});
Class(function VRAbstractHand() {
  Inherit(this, Object3D);
  const _this = this;
  this.pointer = new Vector3();
  this.isAbstractHand = true;
  var _targetColor = new Color();
  const PHYSICAL_SYNC = !!window.PhysicalSync;
  function loop() {
    if (PHYSICAL_SYNC) {
      PhysicalSync.realignObject(_this.group);
    }
    if (_this.thumb) {
      for (let index = _this.tips.length - 1; index > -1; index--) {
        _this.tips[index].update();
      }
      _this.pointer.set(0, 0, -1).applyQuaternion(_this.index.quaternion);
      let distance = _this.thumb.position.distanceTo(_this.index.position);
      if (_this.flag("pinching") && distance > 0.025) {
        _this.flag("pinching", false);
        _this.events.fire(VRInputHand.PINCH, {
          action: "end",
          hand: _this
        });
      } else if (!_this.flag("pinching") && distance <= 0.015) {
        _this.flag("pinching", true);
        _this.events.fire(VRInputHand.PINCH, {
          action: "start",
          hand: _this
        });
      }
    }
    if (_this.index) {
      _this.pointer.set(0, 0, -1).applyQuaternion(_this.index.quaternion);
    }
  }
  (function createBody() {
    _this.body = Utils3D.createDebug(0.07);
    _this.body.shader.neverRender = true;
    let velocity = new VelocityTracker(_this.body.position);
    velocity.start();
    _this.velocity = velocity.value;
  })();
  (function initShader() {
    _this.shader = VRAbstractHand.shader ? VRAbstractHand.shader.clone() : _this.initClass(Shader, "VRHand", {
      transparent: true,
      uColor: {
        value: new Color("#ffffff")
      },
      uStatic: {
        value: 0
      }
    });
    _this.shader.uniforms.uColor = {
      value: new Color()
    };
  })();
  _this.startRender(loop);
  _this.setColor = function (colorHex) {
    _targetColor.set(colorHex);
    _this.shader.uniforms.uColor.value.lerp(_targetColor, 0.07);
  };
  _this.setShader = function (shader) {
    _this.shader = shader;
  };
}, _ => {
  VRAbstractHand.useShader = function (shader) {
    VRAbstractHand.shader = shader;
  };
});
Class(function VRHandFingerTip(_bone, _prev) {
  const _this = this;
  this.position = new Vector3();
  this.quaternion = new Quaternion();
  var _null = new Group();
  var _velocity = new VelocityTracker(this.position);
  this.velocity = _velocity.value;
  this.direction = new Vector3();
  this.body = new Mesh(World.SPHERE, Utils3D.getTestShader());
  this.body.visible = false;
  this.body.scale.setScalar(0.01);
  this.update = function () {
    _bone.getWorldPosition(_this.position);
    _prev.getWorldPosition(_null.position);
    _this.position.divideScalar(100);
    _null.position.divideScalar(100);
    _this.direction.copy(_bone.position).sub(_prev.position).normalize();
    _null.isCamera = true;
    _null.lookAt(_this.position);
    _this.quaternion.copy(_null.quaternion);
    _this.position.applyMatrix4(RenderManager.camera.wrapper.matrixWorld);
    _this.body.position.x = _this.position.x;
    _this.body.position.y = _this.position.y;
    _this.body.position.z = _this.position.z;
    _this.body.matrix.elements[12] = _this.body.matrixWorld.elements[12] = _this.position.x;
    _this.body.matrix.elements[13] = _this.body.matrixWorld.elements[13] = _this.position.y;
    _this.body.matrix.elements[14] = _this.body.matrixWorld.elements[14] = _this.position.z;
    _velocity.update();
  };
  this.updateStatic = function (position, quaternion) {
    _this.position.copy(position);
    _this.quaternion.copy(quaternion);
    _this.direction.set(0, 0, -1).applyQuaternion(quaternion);
    _this.body.position.copy(_this.position);
    _this.body.matrix.elements[12] = _this.body.matrixWorld.elements[12] = _this.position.x;
    _this.body.matrix.elements[13] = _this.body.matrixWorld.elements[13] = _this.position.y;
    _this.body.matrix.elements[14] = _this.body.matrixWorld.elements[14] = _this.position.z;
  };
});
Class(function VRInputControllerHand(_type, _controller) {
  Inherit(this, VRAbstractHand);
  const _this = this;
  var _geom;
  var _mesh;
  var _tip;
  var _grip = new Matrix4();
  this.tips = [];
  (async function () {
    _geom = await GeomThread.loadGeometry("vrhands/pointy_hand_" + _type);
    _this.flag("loaded", true);
    _this.shader.uniforms.uStatic.value = 1;
    (_mesh = new Mesh(_geom, _this.shader)).scale.multiplyScalar(0.01);
    _this.add(_mesh);
    _mesh.frustumCulled = false;
    _mesh.rotation.set(Math.radians(-90), 0, Math.radians(-90));
    _mesh.position.x = (_type == "left" ? -1 : 1) * 0.03;
    (_tip = Utils3D.createDebug(0.02)).position.set((_type == "left" ? -1 : 1) * 0.014, 0.02, -0.125);
    _tip.shader.neverRender = true;
    _this.add(_tip);
    _this.tips[0] = _this.initClass(VRHandFingerTip, _tip);
    RenderManager.camera.wrapper.add(_this.group);
    _this.group.add(_this.body);
  })();
  this.update = function (matrix) {
    if (matrix.length == 16) {
      _grip.fromArray(matrix);
      _grip.decompose(_this.group.position, _this.group.quaternion, _this.group.scale);
      if (_this.tips[0]) {
        _this.tips[0].updateStatic(_tip.getWorldPosition(), _this.group.quaternion);
      }
      if (window.PhysicalSync) {
        PhysicalSync.realignObject(_this.group);
      }
      _this.group.updateMatrixWorld(true);
    }
  };
  this.ready = function () {
    return _this.wait("loaded");
  };
  this.get("index", _ => _this.tips[0]);
});
Class(function VRInputHand(_type) {
  Inherit(this, VRAbstractHand);
  const _this = this;
  var _geom;
  var _mesh;
  var _center;
  this.hand = this.handedness = _type;
  this.tips = [];
  var _bones = [];
  const joints = ["wrist", "thumb-metacarpal", "thumb-phalanx-proximal", "thumb-phalanx-distal", "thumb-tip", "index-finger-metacarpal", "index-finger-phalanx-proximal", "index-finger-phalanx-intermediate", "index-finger-phalanx-distal", "index-finger-tip", "middle-finger-metacarpal", "middle-finger-phalanx-proximal", "middle-finger-phalanx-intermediate", "middle-finger-phalanx-distal", "middle-finger-tip", "ring-finger-metacarpal", "ring-finger-phalanx-proximal", "ring-finger-phalanx-intermediate", "ring-finger-phalanx-distal", "ring-finger-tip", "pinky-finger-metacarpal", "pinky-finger-phalanx-proximal", "pinky-finger-phalanx-intermediate", "pinky-finger-phalanx-distal", "pinky-finger-tip"];
  (async function () {
    await async function initMesh() {
      _geom = await GeomThread.loadSkinnedGeometry("vrhands/hand_" + _type);
      _this.flag("loaded", true);
      (_mesh = new Skin(_geom, _this.shader, _geom.bones)).root.rotation.x = Math.PI / 2;
      _mesh.scale.setScalar(0.01);
      _this.add(_mesh);
      _mesh.frustumCulled = false;
      RenderManager.camera.wrapper.add(_this.group);
    }();
    (function mapBones() {
      let findBone = name => {
        for (let index = 0; index < _mesh.bones.length; index++) {
          if (_mesh.bones[index].name == name) {
            return _mesh.bones[index];
          }
        }
      };
      ["b_%_wrist", "b_%_thumb1", "b_%_thumb2", "b_%_thumb3", "b_%_thumb_null", "b_%_index0", "b_%_index1", "b_%_index2", "b_%_index3", "b_%_index_null", "b_%_middle0", "b_%_middle1", "b_%_middle2", "b_%_middle3", "b_%_middle_null", "b_%_ring0", "b_%_ring1", "b_%_ring2", "b_%_ring3", "b_%_ring_null", "b_%_pinky0", "b_%_pinky1", "b_%_pinky2", "b_%_pinky3", "b_%_pinky_null"].forEach(boneName => {
        if (boneName) {
          boneName = boneName.replace("%", _type === "right" ? "r" : "l");
          const bone = findBone(boneName);
          if (boneName.includes("null")) {
            _this.tips.push(_this.initClass(VRHandFingerTip, bone, findBone(boneName.replace("_null", "3"))));
          }
          if (boneName.includes("middle1")) {
            _center = _this.initClass(VRHandFingerTip, bone, findBone(boneName.replace("_middle1", "_middle0")));
          }
          _bones.push(bone);
        } else {
          _bones.push(null);
        }
      });
    })();
  })();
  this.update = function (frame, hand, ref) {
    if (_mesh) {
      for (let index = 0; index < joints.length; index++) {
        let jointSpace = hand.get(joints[index]);
        if (jointSpace) {
          let jointPose = frame.getJointPose(jointSpace, ref);
          if (_bones[index] && jointPose) {
            _bones[index].position.copy(jointPose.transform.position).multiplyScalar(100);
            _bones[index].quaternion.copy(jointPose.transform.orientation);
          }
        }
      }
      _center.update();
      _this.body.position.x = _center.position.x;
      _this.body.position.y = _center.position.y;
      _this.body.position.z = _center.position.z;
      _this.body.matrix.elements[12] = _this.body.matrixWorld.elements[12] = _center.position.x;
      _this.body.matrix.elements[13] = _this.body.matrixWorld.elements[13] = _center.position.y;
      _this.body.matrix.elements[14] = _this.body.matrixWorld.elements[14] = _center.position.z;
      _this.group.updateMatrixWorld(true);
    }
  };
  this.useShader = function (shader) {
    _mesh.shader = shader;
  };
  this.ready = function () {
    return _this.wait("loaded");
  };
  this.get("thumb", _ => _this.tips[0]);
  this.get("index", _ => _this.tips[1]);
  this.get("middle", _ => _this.tips[2]);
  this.get("ring", _ => _this.tips[3]);
  this.get("pinky", _ => _this.tips[4]);
}, _ => {
  VRInputHand.PINCH = "vr_hand_pinch";
});
Class(function VRInputHandAura(_type) {
  Inherit(this, VRAbstractHand);
  const _this = this;
  var _boneMapping;
  var _mesh;
  var _center;
  const _data = {
    rootPose: {
      position: [],
      orientation: []
    }
  };
  var _quaternion = new Quaternion();
  var _vector = new Vector3();
  function loop() {
    if (typeof _data.hand != "number") {
      return;
    }
    _boneMapping.forEach(entry => {
      let orientation = _data[entry.name];
      let bone = _mesh.bones[entry.skinIndex];
      _quaternion.fromArray(orientation);
      bone.quaternion.slerp(_quaternion, 0.5);
    });
    let position = _data.rootPose.position;
    let orientation = _data.rootPose.orientation;
    _vector.fromArray(position);
    _quaternion.fromArray(orientation);
    _mesh.bones[0].position.lerp(_vector, 0.5);
    _mesh.bones[0].quaternion.slerp(_quaternion, 1);
  }
  this.hand = this.handedness = _type;
  this.tips = [];
  (async function () {
    await async function initMesh() {
      _geom = await GeomThread.loadSkinnedGeometry("vrhands/aura_" + _type);
      _this.flag("loaded", true);
      _mesh = new Skin(_geom, _this.shader, _geom.bones);
      _this.add(_mesh);
      _mesh.frustumCulled = false;
      World.SCENE.add(_this.group);
    }();
    (function initBoneMapping() {
      _boneMapping = [{
        name: "ovrHandBone_WristRoot",
        skinIndex: 0,
        skeletonIndex: 0
      }, {
        name: "ovrHandBone_ForearmStub",
        skinIndex: 23,
        skeletonIndex: 1
      }, {
        name: "ovrHandBone_Thumb0",
        skinIndex: 1,
        skeletonIndex: 2
      }, {
        name: "ovrHandBone_Thumb1",
        skinIndex: 2,
        skeletonIndex: 3
      }, {
        name: "ovrHandBone_Thumb2",
        skinIndex: 3,
        skeletonIndex: 4
      }, {
        name: "ovrHandBone_Thumb3",
        skinIndex: 4,
        skeletonIndex: 5
      }, {
        name: "ovrHandBone_Index1",
        skinIndex: 6,
        skeletonIndex: 6
      }, {
        name: "ovrHandBone_Index2",
        skinIndex: 7,
        skeletonIndex: 7
      }, {
        name: "ovrHandBone_Index3",
        skinIndex: 8,
        skeletonIndex: 8
      }, {
        name: "ovrHandBone_Middle1",
        skinIndex: 10,
        skeletonIndex: 9
      }, {
        name: "ovrHandBone_Middle2",
        skinIndex: 11,
        skeletonIndex: 10
      }, {
        name: "ovrHandBone_Middle3",
        skinIndex: 12,
        skeletonIndex: 11
      }, {
        name: "ovrHandBone_Ring1",
        skinIndex: 14,
        skeletonIndex: 12
      }, {
        name: "ovrHandBone_Ring2",
        skinIndex: 15,
        skeletonIndex: 13
      }, {
        name: "ovrHandBone_Ring3",
        skinIndex: 16,
        skeletonIndex: 14
      }, {
        name: "ovrHandBone_Pinky0",
        skinIndex: 18,
        skeletonIndex: 15
      }, {
        name: "ovrHandBone_Pinky1",
        skinIndex: 19,
        skeletonIndex: 16
      }, {
        name: "ovrHandBone_Pinky2",
        skinIndex: 20,
        skeletonIndex: 17
      }, {
        name: "ovrHandBone_Pinky3",
        skinIndex: 21,
        skeletonIndex: 18
      }];
    })();
    (function initFingerTips() {
      const getBone = key => {
        for (let index = 0; index < _boneMapping.length; index++) {
          let entry = _boneMapping[index];
          if (entry.name == key) {
            return _mesh.bones[entry.skinIndex];
          }
        }
      };
      ["ovrHandBone_Thumb3", "ovrHandBone_Index3", "ovrHandBone_Middle3", "ovrHandBone_Ring3", "ovrHandBone_Pinky3"].forEach(key => {
        _this.tips.push(_this.initClass(VRHandFingerTip, getBone(key), getBone(key.replace("3", "2"))));
      });
      _center = _this.initClass(VRHandFingerTip, getBone("ovrHandBone_Middle1"), getBone("ovrHandBone_Middle3"));
    })();
    _this.startRender(loop);
  })();
  this.update = function (frame, data) {
    if (_mesh) {
      _data.hand = data.hand;
      _data.rootPose.position[0] = data.rootPose.position[0];
      _data.rootPose.position[1] = data.rootPose.position[1];
      _data.rootPose.position[2] = data.rootPose.position[2];
      _data.rootPose.orientation[0] = data.rootPose.orientation[0];
      _data.rootPose.orientation[1] = data.rootPose.orientation[1];
      _data.rootPose.orientation[2] = data.rootPose.orientation[2];
      _data.rootPose.orientation[3] = data.rootPose.orientation[3];
      _boneMapping.forEach(entry => {
        _data[entry.name] ||= [];
        _data[entry.name][0] = data[entry.name][0];
        _data[entry.name][1] = data[entry.name][1];
        _data[entry.name][2] = data[entry.name][2];
        _data[entry.name][3] = data[entry.name][3];
      });
      _this.group.visible = data.confidence > 3;
      _center.update();
      _this.body.position.copy(_center.position);
      _this.body.updateMatrixWorld(true);
    }
  };
  this.ready = function () {
    return _this.wait("loaded");
  };
  this.get("thumb", _ => _this.tips[0]);
  this.get("index", _ => _this.tips[1]);
  this.get("middle", _ => _this.tips[2]);
  this.get("ring", _ => _this.tips[3]);
  this.get("pinky", _ => _this.tips[4]);
});
Class(function VRCamera(_gl, _nuke) {
  Inherit(this, Component);
  const _this = this;
  var _session;
  var _frame;
  var _added;
  var _map = new Map();
  var _tempCameras = new Map();
  var _wrapper0 = new Group();
  var _wrapper1 = new Group();
  function applyCamera(camera) {
    _this.worldCamera.projectionMatrix.copy(camera.projectionMatrix);
    (function applyDepthClipPlanes() {
      let {
        near: depthNear,
        far: depthFar
      } = _this.worldCamera;
      if (!(Math.abs(_session.renderState.depthNear - depthNear) < 0.001) || !(Math.abs(_session.renderState.depthFar - depthFar) < 1)) {
        _session.updateRenderState({
          depthNear: depthNear,
          depthFar: depthFar
        });
      }
    })();
    _this.worldCamera.position.copy(camera.position);
    _this.worldCamera.quaternion.copy(camera.quaternion);
    _this.worldCamera.matrixWorld.copy(camera.matrixWorld);
    _this.worldCamera.matrix.copy(camera.matrix);
  }
  this.worldCamera = new PerspectiveCamera(30, Stage.width / Stage.height, 0.1, 1000);
  this.offset = _wrapper0.position;
  this.inset = _wrapper1.position;
  this.wrapper = _wrapper0;
  this.absoluteCameraPos = new Vector3();
  _wrapper0.add(_wrapper1);
  this.getFrameOfReference = async function () {
    if (_frame) {
      return _frame;
    }
    _session = await XRDeviceManager.getVRSession();
    try {
      _frame = await _session.requestReferenceSpace("bounded-floor");
    } catch (error) {
      _frame = await _session.requestReferenceSpace("local-floor");
    }
    return _frame;
  };
  this.newFrame = function () {
    _map.clear();
  };
  this.getRenderCamera = function (view, pose) {
    if (!pose) {
      return;
    }
    if (_map.has(view.eye)) {
      applyCamera(_map.get(view.eye));
      return _this.worldCamera;
    }
    if (!_tempCameras.has(view.eye)) {
      _tempCameras.set(view.eye, new PerspectiveCamera(30, Stage.width / Stage.height, 0.1, 1000));
    }
    let camera = _tempCameras.get(view.eye);
    if (!_added) {
      World.SCENE.add(_wrapper0);
      _added = true;
    }
    _this.absoluteCameraPos.copy(view.transform.position);
    _wrapper1.position.copy(view.transform.position);
    _wrapper1.quaternion.copy(view.transform.orientation);
    _wrapper0.updateMatrixWorld(true);
    camera.projectionMatrix.fromArray(view.projectionMatrix);
    Utils3D.decompose(_wrapper1, camera);
    camera.updateMatrixWorld(true);
    _map.set(view.eye, camera);
    applyCamera(camera);
    return _this.worldCamera;
  };
  this.forceUpdate = function () {
    _wrapper0.updateMatrixWorld(true);
    Utils3D.decompose(_wrapper1, _this.worldCamera);
    _this.worldCamera.updateMatrixWorld(true);
  };
  this.reset = function () {
    _frame = null;
  };
});
Class(function VRRenderer(_renderer, _nuke) {
  Inherit(this, Component);
  const _this = this;
  var _session;
  var _gl;
  var _callback;
  var _frame;
  var _scaleFactor;
  var _nativeScaleFactor;
  var _currentUnparsedScaleFactor;
  var _frameOfRef;
  var _vrCamera;
  var _frameBound;
  var _firedEyeRender;
  var _xrFramebuffer;
  var _xrGLBinding;
  var _mvExt;
  var _depthStencilTex;
  var _multiviewLayer;
  var _frustums = [];
  var _renderEvt = {};
  var _objRenderEvt = {};
  var _cameras = {};
  var _viewCameras = new WeakMap();
  const USE_UBO = Renderer.UBO;
  function updateShaderMultiView(shader) {
    let vs = shader.vertexShader;
    let obj = shader.mesh;
    if (obj && _renderer.extensions.oculusMultiview && XRDeviceManager.multiview) {
      let topLevelScene = false;
      let parent = obj._parent;
      while (parent) {
        if (parent == World.SCENE) {
          topLevelScene = true;
        }
        parent = parent._parent;
      }
      if (topLevelScene) {
        let newHeader = "#version 300 es\n";
        newHeader += "#extension GL_OVR_multiview : require\n";
        newHeader += "layout(num_views=2) in;\n";
        let uniforms = "uniform mat4 leftProjectionMat;\n";
        uniforms += "uniform mat4 leftModelViewMat;\n";
        uniforms += "uniform mat4 rightProjectionMat;\n";
        uniforms += "uniform mat4 rightModelViewMat;\n";
        uniforms += "#define MULTIVIEW 1\n";
        vs = vs.replace("#version 300 es\n", newHeader);
        vs = vs.replace(/modelViewMatrix[ *]/g, "(gl_ViewID_OVR == 0u ? leftModelViewMat : rightModelViewMat)");
        vs = vs.replace(/projectionMatrix[ *]/g, "(gl_ViewID_OVR == 0u ? leftProjectionMat : rightProjectionMat)");
        vs = vs.split("__ACTIVE_THEORY_LIGHTS__");
        vs[0] += uniforms;
        vs = vs.join("__ACTIVE_THEORY_LIGHTS__");
        shader.vertexShader = vs;
      }
    }
  }
  function parseScaleFactor(value) {
    if (typeof value == "number") {
      return value;
    } else if (value === "native") {
      return _nativeScaleFactor;
    } else {
      return 1;
    }
  }
  function parseFixedFoveation(foveationLevel) {
    return Math.range(foveationLevel || 0, XRDeviceManager.FOVEATION_LEVEL_NONE, XRDeviceManager.FOVEATION_LEVEL_HIGH_TOP, 0, 1, true);
  }
  async function setup() {
    if (_session = await XRDeviceManager.waitForVRSession()) {
      _nativeScaleFactor = XRWebGLLayer.getNativeFramebufferScaleFactor(_session);
      _currentUnparsedScaleFactor = XRDeviceManager.scaleFactor;
      _scaleFactor = parseScaleFactor(_currentUnparsedScaleFactor);
      (function initBaseLayers() {
        let scaleFactors = [_scaleFactor, ...XRDeviceManager.preallocatedScaleFactors.map(parseScaleFactor)];
        let baseLayers = {};
        scaleFactors.forEach(scaleFactor => {
          baseLayers[scaleFactor] ||= new XRWebGLLayer(_session, _renderer.context, {
            stencil: _renderer.stencil,
            framebufferScaleFactor: scaleFactor
          });
        });
        _session.baseLayer = baseLayers[_scaleFactor];
        if (XRDeviceManager.preallocatedScaleFactors.length) {
          _baseLayers = baseLayers;
        }
      })();
      Render.useRAF(rAFOverride);
      _vrCamera = RenderManager.camera;
      _frameOfRef = await _vrCamera.getFrameOfReference();
      _renderer.vrRenderingPath = render;
      _gl = _renderer.context;
      if (XRDeviceManager.MULTIVIEW) {
        console.log("SET UP MULTIVIEW");
        _xrFramebuffer = _gl.createFramebuffer();
        _xrGLBinding = new XRWebGLBinding(_session, _gl);
        (_multiviewLayer = _xrGLBinding.createProjectionLayer({
          scaleFactor: _scaleFactor,
          textureType: "texture-array",
          depthFormat: _gl.DEPTH_COMPONENT24
        })).fixedFoveation = parseFixedFoveation(XRDeviceManager.foveationLevel);
        _session.updateRenderState({
          layers: [_multiviewLayer]
        });
        _mvExt = _renderer.extensions.oculusMultiview;
      } else {
        _session.updateRenderState({
          baseLayer: _session.baseLayer
        });
      }
      _this.events.fire(XRDeviceManager.SESSION_START);
      setTimeout(_ => {
        World.RENDERER.preventRender = false;
        _session.requestAnimationFrame(rAF);
        setTimeout(_ => {
          AppState.set("Global/immersive", Utils.uuid());
        }, 20);
      });
    }
  }
  function getCamera(eye, camera) {
    _cameras[eye] ||= camera.clone();
    return _cameras[eye];
  }
  function initCameraUBO(camera) {
    camera._ubo = new UBO(0, _gl);
    camera._ubo.push({
      value: camera.projectionMatrix
    });
    camera._ubo.push({
      value: camera.matrixWorldInverse
    });
    camera._ubo.push({
      value: camera.worldPos
    });
    camera._ubo.push({
      value: camera.worldQuat
    });
    camera._ubo.push({
      value: _renderer.resolution
    });
    camera._ubo.push(_renderer.time);
    camera._ubo.push(Render.timeScaleUniform);
    camera._ubo.upload();
  }
  function rAF(target, frame) {
    _vrCamera.newFrame();
    _frame = frame;
    _frameBound = false;
    _firedEyeRender = false;
    if (_callback) {
      _callback(target);
    }
    if (_this.onFrame) {
      _this.onFrame(target, frame);
    }
    _session.requestAnimationFrame(rAF);
  }
  function render(scene, camera, projScreenMatrix, frustum, attachSceneUniforms, rt) {
    if (!_frame) {
      return;
    }
    let pose;
    camera.getWorldPosition(camera.worldPos);
    camera.getWorldQuaternion(camera.worldQuat);
    if (USE_UBO) {
      if (camera._ubo) {
        camera._ubo.update();
      } else {
        initCameraUBO(camera);
      }
    }
    try {
      pose = _frame.getViewerPose(_frameOfRef);
      if (!pose) {
        return;
      }
    } catch (error) {
      return;
    }
    if (rt) {
      let width = _session.baseLayer.framebufferWidth;
      let height = _session.baseLayer.framebufferHeight;
      if (rt.width != width || rt.height != height) {
        rt.setSize(Math.round(width * rt.vrRT), Math.round(height * rt.vrRT), true);
      }
      if (!rt._gl) {
        rt.upload();
      }
    }
    let multiViewport;
    let fixedFoveation = parseFixedFoveation(XRDeviceManager.foveationLevel);
    if (_session.baseLayer && fixedFoveation !== _session.baseLayer.fixedFoveation) {
      _session.baseLayer.fixedFoveation = fixedFoveation;
    }
    if (_multiviewLayer && fixedFoveation !== _multiviewLayer.fixedFoveation) {
      _multiviewLayer.fixedFoveation = fixedFoveation;
    }
    let fireEyeRender = !_firedEyeRender;
    _firedEyeRender = true;
    for (let index = 0; index < pose.views.length; index++) {
      let view = pose.views[index];
      let renderCamera = _vrCamera.getRenderCamera(view, pose);
      if (!renderCamera) {
        continue;
      }
      let viewCamera = getCamera(view.eye, renderCamera);
      _viewCameras.set(view, viewCamera);
      viewCamera.projectionMatrix.copy(renderCamera.projectionMatrix);
      viewCamera.matrix.copy(renderCamera.matrix);
      viewCamera.matrixWorld.copy(renderCamera.matrixWorld);
      viewCamera.matrixWorldInverse.getInverse(viewCamera.matrixWorld);
      viewCamera.worldPos.copy(renderCamera.worldPos);
      viewCamera.worldQuat.copy(renderCamera.worldQuat);
      viewCamera.position.copy(renderCamera.position);
      viewCamera.quaternion.copy(renderCamera.quaternion);
      let viewport = _session.baseLayer.getViewport(view);
      if (USE_UBO) {
        if (viewCamera._ubo) {
          viewCamera._ubo.update();
        } else {
          initCameraUBO(viewCamera);
        }
      }
      if (fireEyeRender) {
        _renderEvt.stage = viewport;
        _renderEvt.camera = viewCamera;
        _renderEvt.view = index;
        _renderEvt.eye = view.eye;
        RenderManager.fire(RenderManager.EYE_RENDER, _renderEvt);
      }
      _frustums[index] ||= new Frustum();
      _frustums[index].setFromCamera(viewCamera);
      if (XRDeviceManager.MULTIVIEW && scene == World.SCENE) {
        let glLayer = _xrGLBinding.getViewSubImage(_session.renderState.layers[0], view);
        let viewport = glLayer.viewport;
        glLayer.framebuffer = _xrFramebuffer;
        _gl.bindFramebuffer(_gl.FRAMEBUFFER, _xrFramebuffer);
        multiViewport = viewport;
        if (index == 0) {
          _mvExt.framebufferTextureMultiviewOVR(_gl.DRAW_FRAMEBUFFER, _gl.COLOR_ATTACHMENT0, glLayer.colorTexture, 0, 0, 2);
          if (glLayer.depthStencilTexture == null) {
            if (!_depthStencilTex) {
              _depthStencilTex = _gl.createTexture();
              _gl.bindTexture(_gl.TEXTURE_2D_ARRAY, _depthStencilTex);
              _gl.texStorage3D(_gl.TEXTURE_2D_ARRAY, 1, _gl.DEPTH_COMPONENT24, viewport.width, viewport.height, 2);
            }
          } else {
            _depthStencilTex = glLayer.depthStencilTexture;
          }
          _mvExt.framebufferTextureMultiviewOVR(_gl.DRAW_FRAMEBUFFER, _gl.DEPTH_ATTACHMENT, _depthStencilTex, 0, 0, 2);
        }
      }
    }
    let forceClear = false;
    if (!_frameBound) {
      _frameBound = !rt;
      if (!multiViewport) {
        _gl.bindFramebuffer(_gl.FRAMEBUFFER, rt ? rt._gl : _session.baseLayer.framebuffer);
      }
      if (XRDeviceManager.autoClearFrameBuffer) {
        forceClear = true;
      }
    }
    _gl.clearColor(Renderer.CLEAR[0], Renderer.CLEAR[1], Renderer.CLEAR[2], XRDeviceManager.mixedReality ? 0 : Renderer.CLEAR[3]);
    if (forceClear || rt || _renderer.autoClear && _this.autoClear) {
      _gl.clear(_gl.COLOR_BUFFER_BIT | _gl.DEPTH_BUFFER_BIT);
    }
    if (XRDeviceManager.MULTIVIEW && scene == World.SCENE) {
      for (let l = 0; l < 2; l++) {
        for (let index = 0; index < scene.toRender[l].length; index++) {
          let object = scene.toRender[l][index];
          if (object.onBeforeRender) {
            object.onBeforeRender();
          }
          object._drawing = false;
          if (!object.determineVisible() || !object.shader.visible || object.shader.neverRender || object.neverRender) {
            continue;
          }
          let inFrustum = false;
          for (let f = 0; f < pose.views.length; f++) {
            inFrustum ||= _frustums[f].intersectsObject(object);
          }
          if (!object.frustumCulled || inFrustum) {
            object._drawing = true;
            object.shader.draw(object, object.geometry);
            let views = pose.views;
            _objRenderEvt.object = object;
            _objRenderEvt.view = 0;
            _objRenderEvt.eye = views[0].eye;
            RenderManager.fire(RenderManager.BEFORE_OBJECT_EYE_RENDER, _objRenderEvt);
            _objRenderEvt.object = null;
            let leftCamera = _viewCameras.get(views[0]);
            let rightCamera = _viewCameras.get(views[1]);
            let viewport = multiViewport;
            _renderer.resolution.set(viewport.width * 2, viewport.height);
            if (USE_UBO) {
              if (leftCamera._ubo) {
                leftCamera._ubo.update();
              } else {
                initCameraUBO(leftCamera);
              }
            }
            if (!object.leftModelViewMatrix) {
              object.leftModelViewMatrix = new Matrix4();
              object.rightModelViewMatrix = new Matrix4();
            }
            object.leftModelViewMatrix.multiplyMatrices(leftCamera.matrixWorldInverse, object.matrixWorld);
            object.rightModelViewMatrix.multiplyMatrices(rightCamera.matrixWorldInverse, object.matrixWorld);
            object.normalMatrix.getNormalMatrix(object.modelViewMatrix);
            _gl.viewport(viewport.x, viewport.y, viewport.width, viewport.height);
            attachSceneUniforms(object, scene, leftCamera);
            Shader.renderer.appendUniform(object.shader, "leftProjectionMat", leftCamera.projectionMatrix, "mat4");
            Shader.renderer.appendUniform(object.shader, "rightProjectionMat", rightCamera.projectionMatrix, "mat4");
            Shader.renderer.appendUniform(object.shader, "leftModelViewMat", object.leftModelViewMatrix, "mat4");
            Shader.renderer.appendUniform(object.shader, "rightModelViewMat", object.rightModelViewMatrix, "mat4");
            object.geometry.draw(object, object.shader);
            if (USE_UBO) {
              leftCamera._ubo.unbind();
            }
          }
        }
      }
    } else {
      for (let l = 0; l < 2; l++) {
        for (let index = 0; index < scene.toRender[l].length; index++) {
          let object = scene.toRender[l][index];
          if (object.onBeforeRender) {
            object.onBeforeRender();
          }
          object._drawing = false;
          if (!object.determineVisible() || !object.shader.visible || object.shader.neverRender || object.neverRender) {
            continue;
          }
          let inFrustum = false;
          for (let f = 0; f < pose.views.length; f++) {
            inFrustum ||= _frustums[f].intersectsObject(object);
          }
          if (!object.frustumCulled || inFrustum) {
            object._drawing = true;
            object.shader.draw(object, object.geometry);
            for (let j = 0; j < pose.views.length; j++) {
              let view = pose.views[j];
              _objRenderEvt.object = object;
              _objRenderEvt.view = j;
              _objRenderEvt.eye = view.eye;
              RenderManager.fire(RenderManager.BEFORE_OBJECT_EYE_RENDER, _objRenderEvt);
              _objRenderEvt.object = null;
              let viewCamera = _viewCameras.get(view);
              let viewport = _session.baseLayer.getViewport(view);
              if (rt) {
                _renderer.resolution.set(rt.width, rt.height);
              } else {
                _renderer.resolution.set(viewport.width * 2, viewport.height);
              }
              if (USE_UBO) {
                if (viewCamera._ubo) {
                  viewCamera._ubo.update();
                } else {
                  initCameraUBO(viewCamera);
                }
              }
              object.modelViewMatrix.multiplyMatrices(viewCamera.matrixWorldInverse, object.matrixWorld);
              object.normalMatrix.getNormalMatrix(object.modelViewMatrix);
              if (rt) {
                _gl.viewport(j * rt.width / 2, 0, rt.width / 2, rt.height);
              } else {
                _gl.viewport(viewport.x, viewport.y, viewport.width, viewport.height);
              }
              attachSceneUniforms(object, scene, viewCamera);
              object.geometry.draw(object, object.shader);
              if (USE_UBO) {
                viewCamera._ubo.unbind();
              }
            }
          }
        }
      }
    }
    Shader.renderer.resetState();
  }
  function rAFOverride(callback) {
    _callback = callback;
  }
  this.autoClear = true;
  Shader.renderer.multiViewOverride = updateShaderMultiView;
  setup();
  this.render = function (scene, camera) {
    if (_frame) {
      _renderer.render(scene, camera);
    }
  };
  this.setSize = function (width, height) {
    _renderer.setSize(width, height);
  };
  this.reset = function () {
    setup();
  };
  this.getBaseLayer = function () {
    return _session.baseLayer;
  };
});
Class(function SocketConnection(_server, _channel) {
  Inherit(this, Component);
  var _socket;
  var _pingPong;
  var _this = this;
  var _fail = 0;
  var _binary = {};
  var _time = Render.TIME;
  const PING = "ping";
  const PONG = "pong";
  function connect() {
    _this.pending = false;
    (_socket = new WebSocket(_server, ["permessage-deflate"])).binaryType = "arraybuffer";
    _socket.onopen = open;
    _socket.onmessage = message;
    _socket.onclose = close;
    _socket.onerror = close;
  }
  function sendPing() {
    if (_socket && _socket.readyState == WebSocket.OPEN) {
      _socket.send(PING);
    }
  }
  function checkIfConnected() {
    if (!_this.blocked && !_this.connected) {
      _this.blocked = true;
      _this.events.fire(SocketConnection.BLOCKED);
    }
  }
  function open(event) {
    _fail = 0;
    _this.connected = true;
    _this.events.fire(SocketConnection.OPEN, {
      socket: _this
    }, true);
    if (_channel) {
      _this.send("register", {
        channel: _channel
      });
    }
    _pingPong = setInterval(sendPing, 5000);
  }
  function message(event) {
    if (event.data != PONG && event.data != PING) {
      if (typeof event.data == "string") {
        try {
          let data = JSON.parse(event.data);
          let evt = data._evt;
          if (evt) {
            delete data._evt;
            _this.events.fire(evt, data, true);
          } else {
            _binary.data = data;
            _this.events.fire(SocketConnection.BINARY, _binary);
          }
        } catch (er) {}
      } else {
        _binary.data = event.data;
        _this.events.fire(SocketConnection.BINARY, _binary);
      }
    }
  }
  function close(event) {
    if (Render.TIME - _time < 50 && !_this.blocked) {
      _this.blocked = true;
      return _this.events.fire(SocketConnection.BLOCKED);
    }
    if (!_this.pending && !(_fail++ > 250)) {
      _this.connected = false;
      _this.pending = true;
      _this.events.fire(SocketConnection.CLOSE, {
        socket: _this
      }, true);
      _this.timer = _this.delayedCall(connect, 250);
      clearTimeout(_pingPong);
    }
  }
  this.connected = false;
  (async function () {
    try {
      connect();
    } catch (error) {
      await defer();
      _this.events.fire(SocketConnection.ERROR, {
        socket: _this
      });
      _this.timer = _this.delayedCall(connect, 250);
      _this.delayedCall(checkIfConnected, 20000);
    }
  })();
  this.send = function (evt, data = {}) {
    if (!_this.connected) {
      return _this.delayedCall(_ => _this.send(evt, data), 100);
    }
    data._evt = evt;
    if (_socket && _socket.readyState == WebSocket.OPEN) {
      _socket.send(data.length != null ? data : JSON.stringify(data));
    }
  };
  this.sendBinary = function (data) {
    if (_socket && _socket.readyState == WebSocket.OPEN && _socket.bufferedAmount < 1024) {
      _socket.send("binary:" + (data.length != null ? data : JSON.stringify(data)));
    }
  };
  this.close = function () {
    _socket.onclose = null;
    _socket.onerror = null;
    clearTimeout(_this.timer);
    _socket.close();
  };
}, _ => {
  SocketConnection.OPEN = "socket_connection_open";
  SocketConnection.CLOSE = "socket_connection_close";
  SocketConnection.ERROR = "socket_connection_error";
  SocketConnection.BINARY = "socket_connection_binary";
  SocketConnection.BLOCKED = "socket_connection_blocked";
});
Class(function SocketConnection2(_server, _channel) {
  Inherit(this, Component);
  var _socket;
  var _pingPong;
  var _this = this;
  var _fail = 0;
  var _binary = {};
  var _time = Render.TIME;
  const PING = "ping";
  const PONG = "pong";
  function connect() {
    _this.pending = false;
    (_socket = new WebSocket(_server, ["permessage-deflate"])).binaryType = "arraybuffer";
    _socket.onopen = open;
    _socket.onmessage = message;
    _socket.onclose = close;
    _socket.onerror = close;
  }
  function sendPing() {
    if (_socket && _socket.readyState == WebSocket.OPEN) {
      _socket.send(PING);
    }
  }
  function checkIfConnected() {
    if (!_this.blocked && !_this.connected) {
      _this.blocked = true;
      _this.events.fire(SocketConnection2.BLOCKED);
    }
  }
  function open(event) {
    _fail = 0;
    _this.connected = true;
    _this.events.fire(SocketConnection2.OPEN, {
      socket: _this
    }, true);
    if (_channel) {
      _this.send("register", {
        channel: _channel
      });
    }
    _pingPong = setInterval(sendPing, 5000);
  }
  function message(event) {
    if (event.data != PONG && event.data != PING) {
      if (typeof event.data == "string") {
        try {
          let data = JSON.parse(event.data);
          let evt = data._evt;
          if (evt) {
            delete data._evt;
            _this.events.fire(evt, data, true);
          } else {
            _binary.data = data;
            _this.events.fire(SocketConnection2.BINARY, _binary);
          }
        } catch (er) {}
      } else {
        _binary.data = event.data;
        _this.events.fire(SocketConnection2.BINARY, _binary);
      }
    }
  }
  function close(event) {
    if (Render.TIME - _time < 50 && !_this.blocked) {
      _this.blocked = true;
      return _this.events.fire(SocketConnection2.BLOCKED);
    }
    if (!_this.pending && !(_fail++ > 250)) {
      _this.connected = false;
      _this.pending = true;
      _this.events.fire(SocketConnection2.CLOSE, {
        socket: _this
      }, true);
      _this.timer = _this.delayedCall(connect, 250);
      clearTimeout(_pingPong);
    }
  }
  this.connected = false;
  (async function () {
    try {
      connect();
    } catch (error) {
      await defer();
      _this.events.fire(SocketConnection2.ERROR, {
        socket: _this
      });
      _this.timer = _this.delayedCall(connect, 250);
      _this.delayedCall(checkIfConnected, 20000);
    }
  })();
  this.send = function (evt, data = {}) {
    if (!_this.connected) {
      return _this.delayedCall(_ => _this.send(evt, data), 100);
    }
    data._evt = evt;
    if (_socket && _socket.readyState == WebSocket.OPEN) {
      _socket.send(data.length != null ? data : JSON.stringify(data));
    }
  };
  this.sendBinary = function (data) {
    if (_socket && _socket.readyState == WebSocket.OPEN && _socket.bufferedAmount < 1024) {
      _socket.send("binary:" + (data.length != null ? data : JSON.stringify(data)));
    }
  };
  this.close = function () {
    _socket.onclose = null;
    _socket.onerror = null;
    clearTimeout(_this.timer);
    _socket.close();
  };
}, _ => {
  SocketConnection2.OPEN = "socket2_connection_open";
  SocketConnection2.CLOSE = "socket2_connection_close";
  SocketConnection2.ERROR = "socket2_connection_error";
  SocketConnection2.BINARY = "socket2_connection_binary";
  SocketConnection2.BLOCKED = "socket2_connection_blocked";
});


export default {};
