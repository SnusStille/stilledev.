// @ts-nocheck
/**
 * ActiveTheory Hydra WebGL2 Rendering Architecture
 * Base3D, Cameras, Scene Graph, RenderTargets, Textures, Geometry
 */

import '../core/HydraCore';

class Base3D {
  constructor() {
    this.position = new Vector3D();
    this.rotation = new Euler();
    this.quaternion = new Quaternion();
    this.scale = new Vector3D(1, 1, 1);
    this._parent = null;
    this.up = new Vector3(0, 1, 0);
    this.isObject3D = true;
    this.children = [];
    this.childrenLength = 0;
    this.modelViewMatrix = new Matrix4();
    this.normalMatrix = new Matrix3();
    this.matrix = new Matrix4();
    this.matrixWorld = new Matrix4();
    this.matrixAutoUpdate = true;
    this.matrixWorldNeedsUpdate = false;
    this.matrixDirty = true;
    this.decomposeDirty = true;
    this.visible = true;
    this.hidden = false;
    this.castShadow = false;
    this.frustumCulled = true;
    this.occlusionCulled = false;
    this._renderOrder = 0;
    this.worldPos = new Vector3();
    this.worldQuat = new Quaternion();
    const _this = this;
    this.quaternion.onChange(_ => {
      _this.matrixDirty = true;
      _this.decomposeDirty = true;
      if (_this.onMatrixDirty) {
        _this.onMatrixDirty();
      }
      _this.rotation.setFromQuaternion(_this.quaternion, undefined, false);
    });
    this.rotation.onChange(_ => {
      _this.matrixDirty = true;
      _this.decomposeDirty = true;
      if (_this.onMatrixDirty) {
        _this.onMatrixDirty();
      }
      _this.quaternion.setFromEuler(_this.rotation, false);
    });
    this.scale.onChange(_ => {
      _this.matrixDirty = true;
      _this.decomposeDirty = true;
      if (_this.onMatrixDirty) {
        _this.onMatrixDirty();
      }
    });
    this.position.onChange(_ => {
      _this.matrixDirty = true;
      _this.decomposeDirty = true;
      if (_this.onMatrixDirty) {
        _this.onMatrixDirty();
      }
    });
  }
  get renderOrder() {
    return this._renderOrder;
  }
  set renderOrder(value) {
    this._renderOrder = value;
    let p = this._parent;
    while (p) {
      if (p instanceof Scene) {
        p.displayNeedsUpdate = true;
      }
      p = p._parent;
    }
    for (let index = 0; index < this.children.length; index++) {
      this.children[index].renderOrder += value;
    }
  }
  applyMatrix(matrix) {
    this.matrix.multiplyMatrices(matrix, this.matrix);
    this.matrix.decompose(this.position, this.quaternion, this.scale);
    return this;
  }
  applyQuaternion(q) {
    this.quaternion.premultiply(q);
    return this;
  }
  setRotationFromAxisAngle(axis, angle) {
    this.quaternion.setFromAxisAngle(axis, angle);
  }
  setRotationFromMatrix(m) {
    this.quaternion.setFromRotationMatrix(m);
  }
  setRotationFromQuaternion(q) {
    this.quaternion.copy(q);
  }
  localToWorld(v) {
    return v.applyMatrix4(this.matrixWorld);
  }
  worldToLocal(v) {
    let m1 = this.M1 || new Matrix4();
    this.M1 = m1;
    return v.applyMatrix4(m1.getInverse(this.matrixWorld));
  }
  lookAt(x, y, z) {
    let m1 = this.M1 || new Matrix4();
    this.M1 = m1;
    let v = this.V1 || new Vector3();
    this.V1 = v;
    if (x.isVector3) {
      v.copy(x);
    } else {
      v.set(x, y, z);
    }
    if (this.isCamera) {
      m1.lookAt(this.position, v, this.up);
    } else {
      m1.lookAt(v, this.position, this.up);
    }
    this.quaternion.setFromRotationMatrix(m1);
  }
  add(object) {
    if (arguments.length > 1) {
      for (let index = 0; index < arguments.length; index++) {
        this.add(arguments[index]);
      }
      return this;
    }
    if (object === this) {
      return this;
    }
    if (object && object.isScene) {
      throw "You can't add a scene to a group";
    }
    if (object && object.isObject3D) {
      if (object._parent !== null) {
        object._parent.remove(object);
      }
      object._parent = this;
      this.children.push(object);
      this.childrenLength = this.children.length;
    } else {
      console.error("Object is not instance of Object3D", object);
    }
    if (this.isScene) {
      this.displayNeedsUpdate = true;
    } else {
      let p = this._parent;
      while (p) {
        if (p instanceof Scene) {
          p.displayNeedsUpdate = true;
        }
        p = p._parent;
      }
    }
    return this;
  }
  attach(object) {
    this.updateMatrixWorld(true);
    let m1 = this.M1 || new Matrix4();
    this.M1 = m1;
    const worldInverse = this.M1.getInverse(this.matrixWorld);
    if (object._parent !== null) {
      object._parent.updateMatrixWorld(true);
      worldInverse.multiply(object._parent.matrixWorld);
    }
    object.applyMatrix(worldInverse);
    this.add(object);
    object.updateMatrixWorld(true);
  }
  remove(object) {
    if (arguments.length > 1) {
      for (let index = 0; index < arguments.length; index++) {
        this.remove(arguments[index]);
      }
      return this;
    }
    if (this.isScene) {
      this.displayNeedsUpdate = true;
    } else {
      let p = this._parent;
      while (p) {
        if (p instanceof Scene) {
          p.displayNeedsUpdate = true;
        }
        p = p._parent;
      }
    }
    this.children.remove(object);
    this.childrenLength = this.children.length;
  }
  getWorldPosition(target, sleep) {
    let v = this.V1 || new Vector3();
    this.V1 = v;
    target ||= v;
    if (!sleep) {
      this.updateMatrixWorld();
    }
    let el = this.matrixWorld.elements;
    target.x = el[12];
    target.y = el[13];
    target.z = el[14];
    return target;
  }
  getWorldScale(target) {
    let v = this.V1S || new Vector3();
    this.V1S = v;
    let v2 = this.V12 || new Vector3();
    this.V2 = v2;
    let q = this.Q1 || new Quaternion();
    this.Q1 = q;
    target ||= v2;
    this.updateMatrixWorld();
    this.matrixWorld.decompose(v, q, target);
    return target;
  }
  getWorldQuaternion(target) {
    let v = this.V1Q || new Vector3();
    this.V1Q = v;
    let q = this.Q1 || new Quaternion();
    this.Q1 = q;
    target ||= q;
    this.updateMatrixWorld();
    this.matrixWorld.decompose(v, target, v);
    return target;
  }
  traverse(callback) {
    callback(this);
    let children = this.children;
    for (let index = 0; index < children.length; index++) {
      children[index].traverse(callback);
    }
  }
  updateMatrix() {
    if (this.matrixAutoUpdate !== false) {
      this.matrix.compose(this.position, this.quaternion, this.scale);
      this.matrixWorldNeedsUpdate = true;
    }
  }
  updateMatrixWorld(force) {
    if (this.matrixAutoUpdate === false) {
      return;
    }
    if (!force && !this.determineVisible()) {
      return;
    }
    if ((this.determineDirty() || force) && this.matrixAutoUpdate === true) {
      this.updateMatrix();
    }
    if (this.matrixWorldNeedsUpdate === true || force === true) {
      if (this._parent === null || this.determineNoTransform()) {
        this.matrixWorld.copy(this.matrix);
      } else {
        this.matrixWorld.multiplyMatrices(this._parent.matrixWorld, this.matrix);
        if (RenderStats.active) {
          RenderStats.update("updateMatrixWorld");
        }
      }
      this.decomposeDirty = true;
      this.matrixWorldNeedsUpdate = false;
    }
    const children = this.children;
    for (let index = this.childrenLength - 1; index > -1; index--) {
      children[index].updateMatrixWorld(force);
    }
    this.matrixDirty = false;
  }
  clone(recursive) {
    new this.constructor().copy(this, recursive);
  }
  copy(source, recursive) {
    this.name = source.name;
    this.up.copy(source.up);
    this.position.copy(source.position);
    this.quaternion.copy(source.quaternion);
    this.scale.copy(source.scale);
    this.matrix.copy(source.matrix);
    this.matrixWorld.copy(source.matrixWorld);
    this.matrixAutoUpdate = source.matrixAutoUpdate;
    this.matrixWorldNeedsUpdate = source.matrixWorldNeedsUpdate;
    this.visible = source.visible;
    this.castShadow = source.castShadow;
    this.receiveShadow = source.receiveShadow;
    this.frustumCulled = source.frustumCulled;
    this.renderOrder = source.renderOrder;
    if (recursive === true) {
      for (let index = 0; index < source.children.length; index++) {
        let child = source.children[index];
        this.add(child.clone());
      }
    }
    return this;
  }
  render() {}
  determineVisible() {
    if (!this.visible || this.hidden) {
      return false;
    }
    let p = this._parent;
    while (p) {
      if (!p.visible || p.hidden) {
        return false;
      }
      p = p._parent;
    }
    return true;
  }
  determineDirty() {
    let p = this._parent;
    while (p) {
      if (p.matrixDirty) {
        return true;
      }
      p = p._parent;
    }
    return this.matrixDirty;
  }
  determineNoTransform() {
    if (this._parent) {
      return this._parent.determineNoTransform() && this.matrix.isIdentity();
    } else {
      return this.matrix.isIdentity();
    }
  }
  translateX(distance) {
    this.xAxis ||= new Vector3(1, 0, 0);
    this.translateOnAxis(this.xAxis, distance);
  }
  translateY(distance) {
    this.yAxis ||= new Vector3(0, 1, 0);
    this.translateOnAxis(this.yAxis, distance);
  }
  translateZ(distance) {
    this.zAxis ||= new Vector3(0, 0, 1);
    this.translateOnAxis(this.zAxis, distance);
  }
  translateOnAxis(axis, distance) {
    let v = this.V1 || new Vector3();
    this.V1 = v;
    v.copy(axis).applyQuaternion(this.quaternion);
    this.position.add(v.multiplyScalar(distance));
    return this;
  }
  upload() {
    if (this.shader) {
      this.shader.upload(this, this.geometry);
      if (this.shader.shadow) {
        this.shader.shadow.upload(this, this.geometry);
      }
    }
    if (this.geometry) {
      this.geometry.upload(this, this.shader);
    }
  }
  destroy() {
    if (this.geometry && this.geometry.destroy) {
      this.geometry.destroy(this);
    }
    if (this.shader && this.shader.destroy) {
      this.shader.destroy(this);
    }
    if (this.hitDestroy) {
      this.hitDestroy();
    }
    if (this._gl && this._gl.ubo) {
      this._gl.ubo.destroy();
    }
    if (this._gl && this._gl.vao) {
      this._gl.vao.destroy();
    }
    this._gl &&= null;
    if (this._parent) {
      this._parent.remove(this);
    }
    if (this.parent && this.parent.__destroyChild) {
      this.parent.__destroyChild(this.__id);
    }
  }
}
Base3D.DIRTY_EPSILON = 0.0001;
Class(function Renderer(_params = {}) {
  Inherit(this, Component);
  const _this = this;
  var _canvas;
  var _gl;
  var _width;
  var _height;
  var _anisotropy;
  var _clearColor;
  var _projScreenMatrix;
  var _frustum;
  var _ubo;
  var _dpr = 1;
  var _resolution = new Vector2();
  var _m0 = new Matrix4();
  var _m1 = new Matrix4();
  var _time = {
    value: 0
  };
  var _stencilActive = false;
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
      value: _resolution
    });
    camera._ubo.push(_time);
    camera._ubo.push(Render.timeScaleUniform);
    camera._ubo.upload();
  }
  function sortFrontToBack(array, sortOrder, camera) {
    for (let index = array.length - 1; index > -1; index--) {
      let obj = array[index];
      obj.__sortVec ||= new Vector3();
      if (sortOrder == Scene.FRONT_TO_BACK_BOUNDING && obj.geometry && obj.geometry.boundingSphere) {
        obj.__sortVec.copy(obj.geometry.boundingSphere.center);
      } else {
        obj.__sortVec.setFromMatrixPosition(camera.modelViewMatrix);
      }
    }
    array.sort((a, b) => b.__sortVec.z - a.__sortVec.z);
  }
  function projectObject(object, camera, scene) {
    if (object.isOcclusionMesh && scene.displayNeedsUpdate) {
      scene.toRender[0].push(object);
    }
    if (object.doNotProject) {
      return;
    }
    let isVisible = false;
    if (object.shader !== undefined) {
      let visible = object.determineVisible() && object.shader.visible && !object.shader.neverRender && !object.hidden;
      if (visible) {
        object.modelViewMatrix.multiplyMatrices(camera.matrixWorldInverse, object.matrixWorld);
        object.normalMatrix.getNormalMatrix(object.modelViewMatrix);
        if (object._occlusionMesh !== null && object.isMesh && this.useOcclusionQuery) {
          object.updateOcclusionMesh();
          object._occlusionMesh.matrixWorld.copy(object.matrixWorld);
          object._occlusionMesh.normalMatrix.copy(object.normalMatrix);
          object._occlusionMesh.modelViewMatrix.copy(object.modelViewMatrix);
        }
      }
      isVisible = visible;
      if (scene.displayNeedsUpdate || object.shader.transparent && !scene.disableAutoSort && visible) {
        object.getWorldPosition(object.worldPos);
      }
      if (scene.displayNeedsUpdate) {
        scene.toRender[object.shader.transparent ? 1 : 0].push(object);
      }
    } else {
      isVisible = object.visible && !object.hidden;
    }
    if (isVisible || scene.displayNeedsUpdate) {
      for (let index = object.childrenLength - 1; index > -1; index--) {
        projectObject(object.children[index], camera, scene);
      }
    }
  }
  function attachSceneUniforms(object, scene, camera) {
    Shader.renderer.appendUniform(object.shader, "normalMatrix", object.normalMatrix);
    Shader.renderer.appendUniform(object.shader, "modelMatrix", object.matrixWorld);
    Shader.renderer.appendUniform(object.shader, "modelViewMatrix", object.modelViewMatrix);
    if (_ubo) {
      camera._ubo.bind(object.shader._gl.program, "global");
    } else {
      Shader.renderer.appendUniform(object.shader, "projectionMatrix", camera.projectionMatrix);
      Shader.renderer.appendUniform(object.shader, "viewMatrix", camera.matrixWorldInverse);
      Shader.renderer.appendUniform(object.shader, "cameraPosition", camera.worldPos);
      Shader.renderer.appendUniform(object.shader, "cameraQuaternion", camera.worldQuat);
      Shader.renderer.appendUniform(object.shader, "resolution", _resolution);
      Shader.renderer.appendUniform(object.shader, "time", _time.value);
      Shader.renderer.appendUniform(object.shader, "timeScale", Render.timeScaleUniform.value);
    }
    if (_this.shadows && object.shader.receiveShadow && !_this.overridePreventShadows) {
      let lights = Lighting.getShadowLights();
      object._gl ||= {};
      object._gl.shadowData ||= {
        combined: new Float32Array(lights.length * 16)
      };
      for (let index = 0; index < lights.length; index++) {
        let light = lights[index];
        _m1.multiplyMatrices(light.shadow.camera.matrixWorldInverse, object.matrixWorld);
        _m0.multiplyMatrices(light.shadow.camera.projectionMatrix, _m1);
        _m0.toArray(object._gl.shadowData.combined, index * 16);
      }
      if (scene._shadowData && scene._shadowData.count) {
        object.shader.uniforms.shadowMap.value = scene._shadowData[_this.overridePreventShadows ? "emptyMaps" : "maps"];
        Shader.renderer.appendUniform(object.shader, "shadowMatrix", object._gl.shadowData.combined, "matrix");
        Shader.renderer.appendUniform(object.shader, "shadowLightPos", scene._shadowData.pos, "vec3");
        Shader.renderer.appendUniform(object.shader, "shadowSize", scene._shadowData.size, "float");
      }
    }
  }
  function attachShadowUniforms(object, scene, light) {
    light._mvm ||= new Matrix4();
    light._nm ||= new Matrix3();
    light._mvm.multiplyMatrices(light.shadow.camera.matrixWorldInverse, object.matrixWorld);
    light._nm.getNormalMatrix(object.modelViewMatrix);
    Shader.renderer.appendUniform(object.shader.shadow, "normalMatrix", light._nm);
    Shader.renderer.appendUniform(object.shader.shadow, "modelMatrix", object.matrixWorld);
    Shader.renderer.appendUniform(object.shader.shadow, "modelViewMatrix", light._mvm);
    if (_ubo) {
      light.shadow.camera._ubo.bind(object.shader._gl.program, "global");
    } else {
      Shader.renderer.appendUniform(object.shader.shadow, "projectionMatrix", light.shadow.camera.projectionMatrix);
      Shader.renderer.appendUniform(object.shader.shadow, "viewMatrix", light.shadow.camera.matrixWorldInverse);
    }
  }
  function loop(target, dt) {
    _time.value += dt * 0.001;
  }
  function render(scene, camera, rt) {
    if (rt && rt.width) {
      _resolution.set(rt.width, rt.height);
      if (rt.multisample) {
        RenderTarget.renderer.bind(rt._rtMultisample);
      } else {
        RenderTarget.renderer.bind(rt);
      }
    } else {
      if (!Renderer.overrideViewport) {
        _gl.viewport(0, 0, _width * _dpr, _height * _dpr);
        _resolution.set(_canvas.width, _canvas.height);
      }
      if (_this.autoClear) {
        _gl.clearColor(Renderer.CLEAR[0], Renderer.CLEAR[1], Renderer.CLEAR[2], Renderer.CLEAR[3]);
        _gl.clear(_gl.COLOR_BUFFER_BIT | _gl.DEPTH_BUFFER_BIT);
      }
    }
    camera.getWorldPosition(camera.worldPos);
    camera.getWorldQuaternion(camera.worldQuat);
    _frustum.setFromCamera(camera);
    if (_ubo) {
      if (camera._ubo) {
        camera._ubo.update();
      } else {
        initCameraUBO(camera);
      }
    }
    for (let l = 0; l < 2; l++) {
      let len = scene.toRender[l].length;
      for (let index = 0; index < len; index++) {
        let object = scene.toRender[l][index];
        if (object.onBeforeRender) {
          object.onBeforeRender();
        }
        object._drawing = false;
        if (object.determineVisible() && object.shader.visible && !object.shader.neverRender && !object.neverRender && (_this.useOcclusionQuery && object._occlusionGroup && (object._occlusionGroup.updateOcclusionBoundingBox(), object._occlusionGroup.updateOcclusionVisibility(object?._gl?.occluded)), _this.useOcclusionQuery && object.isOcclusionMesh && _this.type == Renderer.WEBGL2 && object._queryMesh.occlusionCulled && (object.shader.draw(object, object.geometry), attachSceneUniforms(object, scene, camera), object.geometry.draw(object, object.shader, true)), object.frustumCulled === false || _frustum.intersectsObject(object) === true)) {
          object._drawing = true;
          if (object.shader.nullRender || object?._gl?.occluded || object.isOcclusionMesh) {
            continue;
          }
          let doubleSideTransparency = object.shader.side === Shader.DOUBLE_SIDE_TRANSPARENCY;
          if (doubleSideTransparency) {
            object.shader.side = Shader.BACK_SIDE;
          }
          object.shader.draw(object, object.geometry);
          attachSceneUniforms(object, scene, camera);
          object.geometry.draw(object, object.shader);
          if (doubleSideTransparency) {
            object.shader.side = Shader.FRONT_SIDE;
            object.shader.draw(object, object.geometry);
            attachSceneUniforms(object, scene, camera);
            object.geometry.draw(object, object.shader);
            object.shader.side = Shader.DOUBLE_SIDE_TRANSPARENCY;
          }
        }
      }
    }
    if (rt && rt.width) {
      if (rt.texture.generateMipmaps) {
        _gl.bindTexture(_gl.TEXTURE_2D, rt.texture._gl);
        _gl.generateMipmap(_gl.TEXTURE_2D);
        _gl.bindTexture(_gl.TEXTURE_2D, null);
      }
      if (rt.multisample) {
        _this.blit(rt._rtMultisample, rt);
        RenderTarget.renderer.unbind(rt._rtMultisample);
      } else {
        RenderTarget.renderer.unbind(rt);
      }
    }
  }
  this.autoClear = true;
  this.shadows = Renderer.SHADOWS_MED;
  this.useOcclusionQuery = false;
  Renderer.instance = _this;
  Renderer.CLEAR = [0, 0, 0, 1];
  (function initContext() {
    let contextAttributes = {
      antialias: _params.antialias !== undefined && _params.antialias,
      powerPreference: _params.powerPreference,
      preserveDrawingBuffer: _params.preserveDrawingBuffer,
      xrCompatible: _params.xrCompatible,
      alpha: _params.alpha !== undefined && _params.alpha,
      stencil: _params.stencil
    };
    if (function iOSContextLoss() {
      return Device.system.os === "ios" && Device.system.browserVersion > 16.7 && Device.system.browserVersion < 17.1;
    }()) {
      delete contextAttributes.powerPreference;
    }
    _this.stencil = !!_params.stencil;
    (_canvas = _params.canvas || document.createElement("canvas")).addEventListener("webglcontextlost", () => Events.emitter._fireEvent(Events.WEBGL_CONTEXT_LOSS), false);
    if (_params.gl) {
      _gl = _params.gl;
      _this.type = Device.graphics.webgl.version.includes(["webgl 2", "webgl2"]) ? Renderer.WEBGL2 : Renderer.WEBGL1;
    } else if (Device.graphics.webgl) {
      ["webgl2", "webgl", "experimental-webgl"].forEach(name => {
        if (!_gl && (name != "webgl2" || !_params.forceWebGL1)) {
          _gl = _canvas.getContext(name, contextAttributes);
          _this.type = _gl && name == "webgl2" ? Renderer.WEBGL2 : Renderer.WEBGL1;
        }
      });
    } else {
      _gl = new NoGLPolyfill();
      _this.type = Renderer.WEBGL2;
    }
    if (!_gl) {
      throw "Error! Could not create WebGL context";
    }
    _this.domElement = _canvas;
    _canvas.style.background = "black";
    Renderer.type = _this.type;
    Renderer.context = _this.context = _gl;
  })();
  (function setExtensions() {
    _this.extensions = {};
    if (_this.type != Renderer.WEBGL2) {
      _this.extensions.VAO = _gl.getExtension("OES_vertex_array_object");
      _this.extensions.instancedArrays = _gl.getExtension("ANGLE_instanced_arrays");
      _this.extensions.standardDerivatives = _gl.getExtension("OES_standard_derivatives");
      _this.extensions.elementIndexUint = _gl.getExtension("OES_element_index_uint");
      _this.extensions.depthTextures = _gl.getExtension("WEBGL_depth_texture");
      _this.extensions.drawBuffers = _gl.getExtension("WEBGL_draw_buffers");
      _this.extensions.halfFloat = _gl.getExtension("OES_texture_half_float");
      _this.extensions.float = _gl.getExtension("OES_texture_float");
      _this.extensions.colorBufferFloat = _gl.getExtension("WEBGL_color_buffer_float");
      _this.extensions.lod = _gl.getExtension("EXT_shader_texture_lod");
      _this.extensions.minMax = _gl.getExtension("EXT_blend_minmax");
    } else {
      _this.extensions.disjointTimerQuery = _gl.getExtension("EXT_disjoint_timer_query_webgl2");
      _this.extensions.colorBufferFloat = _gl.getExtension("EXT_color_buffer_float");
      _this.extensions.oculusMultiview = _gl.getExtension("OCULUS_multiview");
      _this.extensions.oculusMultiview2 = _gl.getExtension("OVR_multiview2");
    }
    _this.extensions.filterFloat = _gl.getExtension("OES_texture_float_linear");
    _this.extensions.anisotropy = _gl.getExtension("EXT_texture_filter_anisotropic") || _gl.getExtension("WEBKIT_EXT_texture_filter_anisotropic");
    _this.extensions.astc = _gl.getExtension("WEBGL_compressed_texture_astc");
    _this.extensions.atc = _gl.getExtension("WEBGL_compressed_texture_atc");
    _this.extensions.etc = _gl.getExtension("WEBGL_compressed_texture_etc");
    _this.extensions.etc1 = _gl.getExtension("WEBGL_compressed_texture_etc1");
    _this.extensions.pvrtc = _gl.getExtension("WEBGL_compressed_texture_pvrtc") || _gl.getExtension("WEBKIT_WEBGL_compressed_texture_pvrtc");
    _this.extensions.s3tc = _gl.getExtension("WEBGL_compressed_texture_s3tc") || _gl.getExtension("WEBKIT_WEBGL_compressed_texture_s3tc");
    _this.extensions.bptc = _gl.getExtension("EXT_texture_compression_bptc");
    _this.extensions.s3tc_srgb = _gl.getExtension("WEBGL_compressed_texture_s3tc_srgb");
    Renderer.extensions = _this.extensions;
  })();
  (function initRenderers() {
    Geometry.renderer = new GeometryRendererWebGL(_gl);
    Texture.renderer = new TextureRendererWebGL(_gl);
    Shader.renderer = new ShaderRendererWebGL(_gl);
    RenderTarget.renderer = new FBORendererWebGL(_gl);
  })();
  (function initMath() {
    _projScreenMatrix = new Matrix4();
    new Vector3();
    _frustum = new Frustum();
  })();
  (function initUBO() {
    if (_this.type == Renderer.WEBGL2) {
      _ubo = true;
    }
    Renderer.UBO = _ubo;
  })();
  _this.startRender(loop);
  this.render = function (scene, camera, rt, forceToScreen) {
    if (!_this.preventRender) {
      if (scene.displayNeedsUpdate) {
        scene.toRender[0].length = 0;
        scene.toRender[1].length = 0;
      }
      if (_this.modifyCameraBeforeRender) {
        camera.renderCamera ||= camera.clone();
        camera.renderCamera.copy(camera);
        camera = camera.renderCamera;
        _this.modifyCameraBeforeRender(camera);
      }
      scene.updateMatrixWorld();
      if (!camera.parent) {
        camera.updateMatrixWorld();
      }
      projectObject(scene, camera, scene);
      if (scene.displayNeedsUpdate || scene.opaqueSortOrder == Scene.FRONT_TO_BACK) {
        (function sortOpaque(array, sortOrder, camera) {
          for (let index = array.length - 1; index > -1; index--) {
            let obj = array[index];
            if (!obj.shader._gl) {
              obj.shader.upload();
            }
          }
          if (sortOrder == Scene.FRONT_TO_BACK) {
            sortFrontToBack(array, sortOrder, camera);
          } else {
            array.sort((a, b) => {
              if (a.renderOrder !== b.renderOrder) {
                return a.renderOrder - b.renderOrder;
              }
              let aid = a.shader._gl._id;
              let bid = b.shader._gl._id;
              if (aid !== bid) {
                return aid - bid;
              } else {
                return a.id - b.id;
              }
            });
          }
        })(scene.toRender[0], scene.opaqueSortOrder, camera);
      }
      if (scene.displayNeedsUpdate || scene.toRender[1].length && !scene.disableAutoSort) {
        (function sortTransparent(array, sortOrder, camera) {
          RenderStats.update("SortTransparent", array.length);
          if (sortOrder == Scene.FRONT_TO_BACK || sortOrder == Scene.FRONT_TO_BACK_BOUNDING) {
            sortFrontToBack(array, sortOrder, camera);
          } else {
            array.sort((a, b) => a.renderOrder !== b.renderOrder ? a.renderOrder - b.renderOrder : a.worldPos.z !== b.worldPos.z ? a.worldPos.z - b.worldPos.z : a.id - b.id);
          }
        })(scene.toRender[1], scene.transparentSortOrder, camera);
      }
      if (_this.shadows && !_this.overridePreventShadows && !_this.pauseShadowRendering && scene.hasShadowLight) {
        (function renderShadows(scene, camera) {
          let render = (light, lightIndex) => {
            RenderTarget.renderer.bind(light.shadow.rt);
            RenderStats.update("ShadowLights");
            light.shadow.camera.updateMatrixWorld();
            camera.getWorldPosition(camera.worldPos);
            _frustum.setFromCamera(camera);
            if (_ubo) {
              if (light.shadow.camera._ubo) {
                light.shadow.camera._ubo.update();
              } else {
                initCameraUBO(light.shadow.camera);
              }
            }
            for (let l = 0; l < 2; l++) {
              for (let index = 0; index < scene.toRender[l].length; index++) {
                let object = scene.toRender[l][index];
                if (!object.onBeforeRenderShadow || !object.onBeforeRenderShadow(light, lightIndex)) {
                  if (object.castShadow === true && object.determineVisible() && object.shader.visible && !object.shader.neverRender) {
                    if (object.frustumCulled === false || _frustum.intersectsObject(object) === true) {
                      if (!object.shader.shadow) {
                        Lighting.initShadowShader(object);
                      }
                      object.shader.shadow.draw(object, object.geometry);
                      attachShadowUniforms(object, 0, light);
                      object.geometry.draw(object, object.shader.shadow);
                      if (_ubo) {
                        light.shadow.camera._ubo.unbind();
                      }
                      RenderStats.update("ShadowMesh");
                    }
                  }
                }
              }
            }
            RenderTarget.renderer.unbind(light.shadow.rt);
          };
          let lights = Lighting.getShadowLights();
          scene._shadowData ||= {
            maps: [],
            emptyMaps: [],
            size: new Float32Array(lights.length),
            pos: new Float32Array(lights.length * 3),
            count: lights.length
          };
          if (scene._shadowData.count != lights.length) {
            scene._shadowData.size = new Float32Array(lights.length);
            scene._shadowData.pos = new Float32Array(lights.length * 3);
            scene._shadowData.count = lights.length;
          }
          for (let index = 0; index < lights.length; index++) {
            let light = lights[index];
            light.prepareRender();
            scene._shadowData.maps[index] = light.shadow.rt.depth;
            scene._shadowData.emptyMaps[index] = Utils3D.getEmptyTexture();
            scene._shadowData.size[index] = light.shadow.size;
            light.position.toArray(scene._shadowData.pos, index * 3);
          }
          for (let index = 0; index < lights.length; index++) {
            let light = lights[index];
            if (!light.shadow.frozen && light.determineVisible()) {
              render(light, index);
            }
          }
        })(scene, camera);
      }
      if (rt && !rt.vrRT || !_this.vrRenderingPath || forceToScreen) {
        if (rt || !_this.arRenderingPath || forceToScreen) {
          render(scene, camera, rt);
        } else {
          _this.arRenderingPath(render, scene, camera);
        }
      } else {
        _this.vrRenderingPath(scene, camera, _projScreenMatrix, _frustum, attachSceneUniforms, rt);
      }
      scene.displayNeedsUpdate = false;
      Shader.renderer.resetState();
    }
  };
  this.renderSingle = function (object, camera, rt) {
    if (_this.preventRender) {
      return;
    }
    if (rt) {
      _resolution.set(rt.width, rt.height);
      if (rt.multisample) {
        RenderTarget.renderer.bind(rt._rtMultisample);
      } else {
        RenderTarget.renderer.bind(rt);
      }
    } else {
      if (!Renderer.overrideViewport) {
        _gl.viewport(0, 0, _width * _dpr, _height * _dpr);
        _resolution.set(_canvas.width, _canvas.height);
      }
      if (_this.autoClear) {
        _gl.clearColor(Renderer.CLEAR[0], Renderer.CLEAR[1], Renderer.CLEAR[2], Renderer.CLEAR[3]);
        _gl.clear(_gl.COLOR_BUFFER_BIT | _gl.DEPTH_BUFFER_BIT);
      }
    }
    camera.getWorldPosition(camera.worldPos);
    camera.getWorldQuaternion(camera.worldQuat);
    object.modelViewMatrix.multiplyMatrices(camera.matrixWorldInverse, object.matrixWorld);
    object.normalMatrix.getNormalMatrix(object.modelViewMatrix);
    object.getWorldPosition(object.worldPos);
    if (_ubo) {
      if (camera._ubo) {
        if (!camera.pauseUBO) {
          camera._ubo.update();
        }
      } else {
        initCameraUBO(camera);
      }
    }
    let doubleSideTransparency = object.shader.side === Shader.DOUBLE_SIDE_TRANSPARENCY;
    if (doubleSideTransparency) {
      object.shader.side = Shader.BACK_SIDE;
      if (object.shader._renderFrontFirst) {
        object.shader.side = Shader.FRONT_SIDE;
      }
    }
    object.shader.draw(object, object.geometry);
    if (!object.noMatrices) {
      Shader.renderer.appendUniform(object.shader, "normalMatrix", object.normalMatrix);
      Shader.renderer.appendUniform(object.shader, "modelMatrix", object.matrixWorld);
      Shader.renderer.appendUniform(object.shader, "modelViewMatrix", object.modelViewMatrix);
    }
    if (_ubo) {
      camera._ubo.bind(object.shader._gl.program, "global");
    } else {
      Shader.renderer.appendUniform(object.shader, "projectionMatrix", camera.projectionMatrix);
      Shader.renderer.appendUniform(object.shader, "viewMatrix", camera.matrixWorldInverse);
      Shader.renderer.appendUniform(object.shader, "cameraPosition", camera.worldPos);
      Shader.renderer.appendUniform(object.shader, "cameraQuaternion", camera.worldQuat);
      Shader.renderer.appendUniform(object.shader, "resolution", _resolution);
      Shader.renderer.appendUniform(object.shader, "time", _time.value);
      Shader.renderer.appendUniform(object.shader, "timeScale", Render.timeScaleUniform.value);
    }
    object.geometry.draw(object, object.shader);
    if (doubleSideTransparency) {
      object.shader.side = Shader.FRONT_SIDE;
      if (object.shader._renderFrontFirst) {
        object.shader.side = Shader.BACK_SIDE;
      }
      object.shader.draw(object, object.geometry);
      object.geometry.draw(object, object.shader);
      object.shader.side = Shader.DOUBLE_SIDE_TRANSPARENCY;
    }
    if (_ubo) {
      camera._ubo.unbind();
    }
    if (rt) {
      if (rt.texture.generateMipmaps) {
        _gl.bindTexture(_gl.TEXTURE_2D, rt.texture._gl);
        _gl.generateMipmap(_gl.TEXTURE_2D);
        _gl.bindTexture(_gl.TEXTURE_2D, null);
      }
      if (rt.multisample) {
        _this.blit(rt._rtMultisample, rt);
        RenderTarget.renderer.unbind(rt._rtMultisample);
      } else {
        RenderTarget.renderer.unbind(rt);
      }
    }
    Shader.renderer.resetState();
  };
  this.setClearColor = function (color, alpha = 1) {
    _clearColor = new Color(color);
    Renderer.CLEAR = [_clearColor.r, _clearColor.g, _clearColor.b, alpha];
  };
  this.setClearAlpha = function (alpha) {
    Renderer.CLEAR[3] = alpha;
  };
  this.getClearColor = function () {
    _clearColor ||= new Color(0, 0, 0);
    return _clearColor;
  };
  this.getClearAlpha = function () {
    return Renderer.CLEAR[3];
  };
  this.setPixelRatio = function (dpr) {
    _dpr = dpr;
    this.setSize(_width, _height);
  };
  this.setSize = function (width, height) {
    _width = width;
    _height = height;
    _canvas.width = width * _dpr;
    _canvas.height = height * _dpr;
    _canvas.style.width = `${width}px`;
    _canvas.style.height = `${height}px`;
    _resolution.set(_canvas.width, _canvas.height);
  };
  this.getMaxAnisotropy = function () {
    if (Device.graphics.webgl && _this.extensions.anisotropy) {
      _anisotropy ||= _gl.getParameter(_this.extensions.anisotropy.MAX_TEXTURE_MAX_ANISOTROPY_EXT);
      return _anisotropy;
    } else {
      return 0;
    }
  };
  this.readPixels = function (rt, x = 0, y = 0, width, height, array, type = _gl.UNSIGNED_BYTE) {
    width ||= rt ? rt.width : 1;
    height ||= rt ? rt.height : 1;
    width = Math.round(width);
    height = Math.round(height);
    type = type || _gl.UNSIGNED_BYTE;
    let w = Math.round(width - x);
    let h = Math.round(height - y);
    array ||= new Uint8Array(w * h * 4);
    _gl.bindFramebuffer(_gl.FRAMEBUFFER, rt ? rt._gl : null);
    _gl.readPixels(x, y, width, height, _gl.RGBA, type, array);
    _gl.bindFramebuffer(_gl.FRAMEBUFFER, null);
    return array;
  };
  this.blit = function (input, output, mask = _gl.COLOR_BUFFER_BIT) {
    if (_this.type != Renderer.WEBGL2) {
      return false;
    }
    if (!input._gl) {
      input.upload();
    }
    if (!output._gl) {
      output.upload();
    }
    _gl.bindFramebuffer(_gl.READ_FRAMEBUFFER, input._gl);
    _gl.bindFramebuffer(_gl.DRAW_FRAMEBUFFER, output._gl);
    if (input === output._rtMultisample) {
      if (output.depth) {
        mask |= _gl.DEPTH_BUFFER_BIT;
      }
      if (output.stencil) {
        mask |= _gl.STENCIL_BUFFER_BIT;
      }
    }
    _gl.blitFramebuffer(0, 0, input.width, input.height, 0, 0, output.width, output.height, mask, _gl.NEAREST);
    if (input === output._rtMultisample && output.multi) {
      let attachments = output.attachments;
      for (let index = 1; index < attachments.length; index++) {
        let texture = attachments[index];
        _gl.readBuffer(_gl[`COLOR_ATTACHMENT${index}`]);
        _gl.bindFramebuffer(_gl.DRAW_FRAMEBUFFER, texture._blitFramebuffer);
        _gl.blitFramebuffer(0, 0, input.width, input.height, 0, 0, output.width, output.height, _gl.COLOR_BUFFER_BIT, _gl.NEAREST);
      }
      _gl.readBuffer(_gl.COLOR_ATTACHMENT0);
    }
    _gl.bindFramebuffer(_gl.READ_FRAMEBUFFER, null);
    _gl.bindFramebuffer(_gl.DRAW_FRAMEBUFFER, null);
    return true;
  };
  this.setupStencilMask = function (ref = 1) {
    if (!_stencilActive) {
      _gl.enable(_gl.STENCIL_TEST);
      _gl.clear(_gl.STENCIL_BUFFER_BIT | _gl.DEPTH_BUFFER_BIT);
    }
    _stencilActive = true;
    _gl.stencilFunc(_gl.ALWAYS, ref, 255);
    _gl.stencilOp(_gl.KEEP, _gl.KEEP, _gl.REPLACE);
    _gl.stencilMask(255);
    _gl.colorMask(false, false, false, false);
    _gl.disable(_gl.DEPTH_TEST);
  };
  this.setupStencilDraw = function (mode, ref = 1) {
    _gl.colorMask(true, true, true, true);
    _gl.enable(_gl.DEPTH_TEST);
    _gl.stencilFunc(mode == "inside" ? _gl.EQUAL : _gl.NOTEQUAL, ref, 255);
    _gl.stencilOp(_gl.KEEP, _gl.KEEP, _gl.KEEP);
  };
  this.clearStencil = function () {
    _gl.disable(_gl.STENCIL_TEST);
    _stencilActive = false;
  };
  this.clearDepth = function (rt) {
    if (rt && !rt._gl) {
      rt.upload();
    }
    if (rt) {
      _gl.bindFramebuffer(_gl.FRAMEBUFFER, rt._gl);
    }
    _gl.clear(_gl.DEPTH_BUFFER_BIT);
    if (rt) {
      _gl.bindFramebuffer(_gl.FRAMEBUFFER, null);
    }
  };
  this.clearColor = function (rt) {
    if (rt && !rt._gl) {
      rt.upload();
    }
    if (rt) {
      _gl.bindFramebuffer(_gl.FRAMEBUFFER, rt._gl);
    }
    _gl.clearColor(Renderer.CLEAR[0], Renderer.CLEAR[1], Renderer.CLEAR[2], Renderer.CLEAR[3]);
    _gl.clear(_gl.COLOR_BUFFER_BIT);
    if (rt) {
      _gl.bindFramebuffer(_gl.FRAMEBUFFER, null);
    }
  };
  this.get("resolution", _ => _resolution);
  this.get("time", _ => _time);
  this.get("canvas", _ => _canvas);
}, _ => {
  Renderer.WEBGL1 = "webgl1";
  Renderer.WEBGL2 = "webgl2";
  Renderer.STATIC_SHADOWS = "static_shadows";
  Renderer.SHADOWS_LOW = "shadows_low";
  Renderer.SHADOWS_MED = "shadows_med";
  Renderer.SHADOWS_HIGH = "shadows_high";
  Renderer.ID = 0;
});
class CameraBase3D extends Base3D {
  constructor() {
    super();
    this.matrixWorldInverse = new Matrix4();
    this.projectionMatrix = new Matrix4();
    this.isCamera = true;
  }
  copy(source, recursive) {
    Base3D.prototype.copy.call(this, source, recursive);
    this.matrixWorldInverse.copy(source.matrixWorldInverse);
    this.projectionMatrix.copy(source.projectionMatrix);
    return this;
  }
  updateMatrixWorld(force) {
    Base3D.prototype.updateMatrixWorld.call(this, force);
    if (this.offsetMatrixWorld) {
      this.matrixWorld.multiply(this.offsetMatrixWorld);
    }
    this.matrixWorldInverse.getInverse(this.matrixWorld);
  }
  clone() {
    return new this.constructor().copy(this);
  }
}
class CubeCamera extends Base3D {
  constructor(near = 0.1, far = 1000, cubeResolution = 512) {
    super();
    this.px = new PerspectiveCamera(90, 1, near, far);
    this.px.up.set(0, -1, 0);
    this.px.lookAt(new Vector3(1, 0, 0));
    this.add(this.px);
    this.nx = new PerspectiveCamera(90, 1, near, far);
    this.nx.up.set(0, -1, 0);
    this.nx.lookAt(new Vector3(-1, 0, 0));
    this.add(this.nx);
    this.py = new PerspectiveCamera(90, 1, near, far);
    this.py.up.set(0, 0, 1);
    this.py.lookAt(new Vector3(0, 1, 0));
    this.add(this.py);
    this.ny = new PerspectiveCamera(90, 1, near, far);
    this.ny.up.set(0, 0, -1);
    this.ny.lookAt(new Vector3(0, -1, 0));
    this.add(this.ny);
    this.pz = new PerspectiveCamera(90, 1, near, far);
    this.pz.up.set(0, -1, 0);
    this.pz.lookAt(new Vector3(0, 0, 1));
    this.add(this.pz);
    this.nz = new PerspectiveCamera(90, 1, near, far);
    this.nz.up.set(0, -1, 0);
    this.nz.lookAt(new Vector3(0, 0, -1));
    this.add(this.nz);
    this.rt = new CubeRenderTarget(cubeResolution, cubeResolution);
  }
  render(scene = World.SCENE, renderer = World.RENDERER) {
    let rt = this.rt;
    this.updateMatrixWorld(true);
    if (this.beforeRender) {
      this.beforeRender(this.px);
    }
    rt.activeFace = 0;
    renderer.render(scene, this.px, rt);
    if (this.afterRender) {
      this.afterRender(rt);
    }
    if (this.beforeRender) {
      this.beforeRender(this.nx);
    }
    rt.activeFace = 1;
    renderer.render(scene, this.nx, rt);
    if (this.afterRender) {
      this.afterRender(rt);
    }
    if (this.beforeRender) {
      this.beforeRender(this.py);
    }
    rt.activeFace = 2;
    renderer.render(scene, this.py, rt);
    if (this.afterRender) {
      this.afterRender(rt);
    }
    if (this.beforeRender) {
      this.beforeRender(this.ny);
    }
    rt.activeFace = 3;
    renderer.render(scene, this.ny, rt);
    if (this.afterRender) {
      this.afterRender(rt);
    }
    if (this.beforeRender) {
      this.beforeRender(this.pz);
    }
    rt.activeFace = 4;
    renderer.render(scene, this.pz, rt);
    if (this.afterRender) {
      this.afterRender(rt);
    }
    if (this.beforeRender) {
      this.beforeRender(this.nz);
    }
    rt.activeFace = 5;
    renderer.render(scene, this.nz, rt);
    if (this.afterRender) {
      this.afterRender(rt);
    }
  }
}
class OrthographicCamera extends CameraBase3D {
  constructor(left, right, top, bottom, near, far) {
    super();
    this.isOrthographicCamera = true;
    this.zoom = 1;
    this.left = left;
    this.right = right;
    this.top = top;
    this.bottom = bottom;
    this.near = near !== undefined ? near : 0.1;
    this.far = far !== undefined ? far : 2000;
    this.position.z = 1;
    this.updateProjectionMatrix();
  }
  clone() {
    return new OrthographicCamera().copy(this);
  }
  copy(source, recursive) {
    CameraBase3D.prototype.copy.call(this, source, recursive);
    this.left = source.left;
    this.right = source.right;
    this.top = source.top;
    this.bottom = source.bottom;
    this.near = source.near;
    this.far = source.far;
    this.zoom = source.zoom;
    this.view = source.view === null ? null : Object.assign({}, source.view);
    return this;
  }
  updateProjectionMatrix() {
    let dx = (this.right - this.left) / (this.zoom * 2);
    let dy = (this.top - this.bottom) / (this.zoom * 2);
    let cx = (this.right + this.left) / 2;
    let cy = (this.top + this.bottom) / 2;
    let left = cx - dx;
    let right = cx + dx;
    let top = cy + dy;
    let bottom = cy - dy;
    this.projectionMatrix.makeOrthographic(left, right, top, bottom, this.near, this.far);
  }
  setViewport(width, height) {
    this.left = width / -2;
    this.right = width / 2;
    this.top = height / 2;
    this.bottom = height / -2;
    this.updateProjectionMatrix();
  }
}
class PerspectiveCamera extends CameraBase3D {
  constructor(fov, aspect, near, far) {
    super();
    this.type = "PerspectiveCamera";
    this.fov = fov || 50;
    this.zoom = 1;
    this.near = near || 0.1;
    this.far = far || 2000;
    this.focus = 10;
    this.aspect = aspect || 1;
    this.filmGauge = 35;
    this.filmOffset = 0;
    this.updateProjectionMatrix();
  }
  clone() {
    return new PerspectiveCamera().copy(this);
  }
  copy(source, recursive) {
    CameraBase3D.prototype.copy.call(this, source, recursive);
    this.fov = source.fov;
    this.zoom = source.zoom;
    this.near = source.near;
    this.far = source.far;
    this.focus = source.focus;
    this.aspect = source.aspect;
    this.filmGauge = source.filmGauge;
    this.filmOffset = source.filmOffset;
    return this;
  }
  setFocalLength(focalLength) {
    let vExtentSlope = this.getFilmHeight() * 0.5 / focalLength;
    this.fov = Math.degrees(Math.atan(vExtentSlope) * 2);
    this.updateProjectionMatrix();
  }
  getFocalLength() {
    let vExtentSlope = Math.tan(Math.radians(this.fov * 0.5));
    return this.getFilmHeight() * 0.5 / vExtentSlope;
  }
  getEffectiveFOV() {
    return Math.degrees(Math.atan(Math.tan(Math.radians(this.fov * 0.5)) / this.zoom) * 2);
  }
  getFilmWidth() {
    return this.filmGauge * Math.min(this.aspect, 1);
  }
  getFilmHeight() {
    return this.filmGauge / Math.max(this.aspect, 1);
  }
  updateProjectionMatrix() {
    let near = this.near;
    let top = near * Math.tan(Math.radians(this.fov * 0.5)) / this.zoom;
    let height = top * 2;
    let width = this.aspect * height;
    let left = width * -0.5;
    this.view;
    let skew = this.filmOffset;
    if (skew !== 0) {
      left += near * skew / this.getFilmWidth();
    }
    this.projectionMatrix.makePerspective(left, left + width, top, top - height, near, this.far);
  }
}
class Geometry {
  constructor() {
    this.attributes = Geometry.createAttributes(this);
    this.drawRange = {
      start: 0,
      end: 0
    };
    this.boundingBox = null;
    this.boundingSphere = null;
    this.index = null;
    this.maxInstancedCount = undefined;
    this.keepAlive = false;
    this.id = Utils.timestamp();
  }
  draw(mesh, shader, isQuery = false) {
    Geometry.renderer.draw(this, mesh, shader, isQuery);
  }
  upload(mesh, shader) {
    Geometry.renderer.upload(this, mesh, shader);
  }
  destroy(mesh) {
    if (!this.keepAlive) {
      Geometry.renderer.destroy(this, mesh);
    }
  }
  addAttribute(name, attribute) {
    if (attribute.meshPerAttribute >= 1) {
      this.isInstanced = true;
      this.maxInstancedCount = attribute.count;
    }
    this.attributes[name] = attribute;
  }
  setIndex(attribute) {
    this.index = attribute.array || attribute;
  }
  toNonIndexed() {
    let geometry2 = new Geometry();
    let indices = this.index;
    let attributes = this.attributes;
    for (let name in attributes) {
      let attribute = attributes[name];
      let array = attribute.array;
      let itemSize = attribute.itemSize;
      let array2 = new array.constructor(indices.length * itemSize);
      let index = 0;
      let index2 = 0;
      for (let index = 0, l = indices.length; index < l; index++) {
        index = indices[index] * itemSize;
        for (let j = 0; j < itemSize; j++) {
          array2[index2++] = array[index++];
        }
      }
      geometry2.addAttribute(name, new GeometryAttribute(array2, itemSize));
    }
    return geometry2;
  }
  normalizeNormals() {
    let vector = this._V1 || new Vector3();
    this._V1 = vector;
    let x;
    let y;
    let z;
    let normals = this.attributes.normal;
    for (let index = 0, il = normals.count; index < il; index++) {
      x = index * 3 + 0;
      y = index * 3 + 1;
      z = index * 3 + 2;
      vector.x = normals.array[x];
      vector.y = normals.array[y];
      vector.z = normals.array[z];
      vector.normalize();
      normals.array[x] = vector.x;
      normals.array[y] = vector.y;
      normals.array[z] = vector.z;
    }
  }
  computeFaceNormals() {
    let cb = new Vector3();
    let ab = new Vector3();
    for (let f = 0, fl = this.faces.length; f < fl; f++) {
      let face = this.faces[f];
      let vA = this.vertices[face.a];
      let vB = this.vertices[face.b];
      let vC = this.vertices[face.c];
      cb.subVectors(vC, vB);
      ab.subVectors(vA, vB);
      cb.cross(ab);
      cb.normalize();
      face.normal.copy(cb);
    }
  }
  computeVertexNormals() {
    let index = this.index;
    let attributes = this.attributes;
    let groups = this.groups || [];
    if (attributes.position) {
      let positions = attributes.position.array;
      if (attributes.normal === undefined) {
        this.addAttribute("normal", new GeometryAttribute(new Float32Array(positions.length), 3));
      } else {
        let array = attributes.normal.array;
        for (let index = 0, il = array.length; index < il; index++) {
          array[index] = 0;
        }
      }
      let vA;
      let vB;
      let vC;
      let normals = attributes.normal.array;
      let pA = new Vector3();
      let pB = new Vector3();
      let pC = new Vector3();
      let cb = new Vector3();
      let ab = new Vector3();
      if (index) {
        let indices = index.array;
        if (groups.length === 0) {
          this.addGroup(0, indices.length);
        }
        for (let j = 0, jl = groups.length; j < jl; ++j) {
          let group = groups[j];
          let start = group.start;
          for (let index = start, il = start + group.count; index < il; index += 3) {
            vA = indices[index + 0] * 3;
            vB = indices[index + 1] * 3;
            vC = indices[index + 2] * 3;
            pA.fromArray(positions, vA);
            pB.fromArray(positions, vB);
            pC.fromArray(positions, vC);
            cb.subVectors(pC, pB);
            ab.subVectors(pA, pB);
            cb.cross(ab);
            normals[vA] += cb.x;
            normals[vA + 1] += cb.y;
            normals[vA + 2] += cb.z;
            normals[vB] += cb.x;
            normals[vB + 1] += cb.y;
            normals[vB + 2] += cb.z;
            normals[vC] += cb.x;
            normals[vC + 1] += cb.y;
            normals[vC + 2] += cb.z;
          }
        }
      } else {
        for (let index = 0, il = positions.length; index < il; index += 9) {
          pA.fromArray(positions, index);
          pB.fromArray(positions, index + 3);
          pC.fromArray(positions, index + 6);
          cb.subVectors(pC, pB);
          ab.subVectors(pA, pB);
          cb.cross(ab);
          normals[index] = cb.x;
          normals[index + 1] = cb.y;
          normals[index + 2] = cb.z;
          normals[index + 3] = cb.x;
          normals[index + 4] = cb.y;
          normals[index + 5] = cb.z;
          normals[index + 6] = cb.x;
          normals[index + 7] = cb.y;
          normals[index + 8] = cb.z;
        }
      }
      this.normalizeNormals();
      attributes.normal.needsUpdate = true;
    }
  }
  computeBoundingBox() {
    this.boundingBox ||= new Box3();
    let position = this.attributes.position;
    if (position) {
      this.boundingBox.setFromBufferAttribute(position);
    } else {
      this.boundingBox.makeEmpty();
    }
  }
  computeBoundingSphere() {
    let box = new Box3();
    let vector = new Vector3();
    this.boundingSphere ||= new Sphere();
    let position = this.attributes.position;
    if (position) {
      let center = this.boundingSphere.center;
      box.setFromBufferAttribute(position);
      box.getCenter(center);
      let maxRadiusSq = 0;
      for (let index = 0, il = position.count; index < il; index++) {
        vector.x = position.array[index * 3 + 0];
        vector.y = position.array[index * 3 + 1];
        vector.z = position.array[index * 3 + 2];
        maxRadiusSq = Math.max(maxRadiusSq, center.distanceToSquared(vector));
      }
      this.boundingSphere.radius = Math.sqrt(maxRadiusSq);
      if (isNaN(this.boundingSphere.radius)) {
        console.error("Bounding Sphere came up NaN, broken position buffer.", this);
      }
    }
  }
  merge(geometry) {
    let Float32ArrayConcat = (first, second) => {
      let firstLength = first.length;
      let result = new Float32Array(firstLength + second.length);
      result.set(first);
      result.set(second, firstLength);
      return result;
    };
    let attributes = this.attributes;
    if (this.index) {
      let indices = geometry.index;
      let offset = attributes.position.count;
      for (let index = 0, il = indices.length; index < il; index++) {
        indices[index] = offset + indices[index];
      }
      this.index = ((first, second) => {
        let firstLength = first.length;
        let result = new (Geometry.arrayNeedsUint32(second) ? Uint32Array : Uint16Array)(firstLength + second.length);
        result.set(first);
        result.set(second, firstLength);
        return result;
      })(this.index, indices);
    }
    for (let key in attributes) {
      if (geometry.attributes[key] !== undefined) {
        attributes[key].array = Float32ArrayConcat(attributes[key].array, geometry.attributes[key].array);
        attributes[key].count = attributes[key].array.length / attributes[key].itemSize;
      }
    }
    return this;
  }
  clone(noCopy) {
    return new Geometry().copy(this, noCopy);
  }
  copy(source, noCopy) {
    this.index = null;
    this.boundingBox = null;
    this.boundingSphere = null;
    this.index = source.index;
    let attributes = source.attributes;
    for (let name in attributes) {
      this.addAttribute(name, attributes[name].clone(noCopy));
    }
    let boundingBox = source.boundingBox;
    if (boundingBox && boundingBox.clone) {
      this.boundingBox = boundingBox.clone();
    }
    let boundingSphere = source.boundingSphere;
    if (boundingSphere && boundingSphere.clone) {
      this.boundingSphere = boundingSphere.clone();
    }
    return this;
  }
  center() {
    let offset = new Vector3();
    this.computeBoundingBox();
    this.boundingBox.getCenter(offset).negate();
    this.applyMatrix(new Matrix4().makeTranslation(offset.x, offset.y, offset.z));
    return this;
  }
  applyMatrix(matrix) {
    let position = this.attributes.position;
    if (position) {
      matrix.applyToBufferAttribute(position);
      position.needsUpdate = true;
    }
    let normal = this.attributes.normal;
    if (normal) {
      new Matrix3().getNormalMatrix(matrix).applyToBufferAttribute(normal);
      normal.needsUpdate = true;
    }
    if (this.boundingBox) {
      this.computeBoundingBox();
    }
    if (this.boundingSphere) {
      this.computeBoundingSphere();
    }
    return this;
  }
  scale(x, y, z) {
    this.applyMatrix(new Matrix4().makeScale(x, y, z));
  }
  setFromPoints(points) {
    let position = [];
    for (let index = 0, l = points.length; index < l; index++) {
      let point = points[index];
      position.push(point.x, point.y, point.z || 0);
    }
    this.addAttribute("position", new GeometryAttribute(new Float32Array(position), 3));
    return this;
  }
  instanceFrom(geom) {
    return geom.clone();
  }
  uploadBuffersAsync() {
    return Geometry.renderer.uploadBuffersAsync(this);
  }
  toJSON() {
    let props = {};
    if (this.index) {
      props.index = Array.from(this.index);
    }
    for (let key in this.attributes) {
      props[key] = Array.from(this.attributes[key].array);
    }
    return JSON.stringify(props);
  }
}
class GeometryAttribute {
  constructor(_array, _itemSize, _meshPerAttribute, _dynamic = false) {
    this.array = _array;
    this.itemSize = _itemSize;
    this.count = _array !== undefined ? _array.length / _itemSize : 0;
    this.dynamic = _dynamic;
    this.updateRange = {
      offset: 0,
      count: -1
    };
    this.meshPerAttribute = _meshPerAttribute;
  }
  setArray(array) {
    let newCount = array !== undefined ? array.length / this.itemSize : 0;
    if (newCount != this.count) {
      this.needsNewBuffer = true;
    }
    this.array = array;
    this.count = newCount;
    this.needsUpdate = true;
  }
  clone(noCopy) {
    if (noCopy) {
      return this;
    } else {
      return new GeometryAttribute(new Float32Array(this.array), this.itemSize, this.meshPerAttribute);
    }
  }
  getX(index) {
    return this.array[index * this.itemSize];
  }
  setX(index, x) {
    this.array[index * this.itemSize] = x;
    return this;
  }
  getY(index) {
    return this.array[index * this.itemSize + 1];
  }
  setY(index, y) {
    this.array[index * this.itemSize + 1] = y;
    return this;
  }
  getZ(index) {
    return this.array[index * this.itemSize + 2];
  }
  setZ(index, z) {
    this.array[index * this.itemSize + 2] = z;
    return this;
  }
  getW(index) {
    return this.array[index * this.itemSize + 3];
  }
  setW(index, w) {
    this.array[index * this.itemSize + 3] = w;
    return this;
  }
  setXY(index, x, y) {
    index *= this.itemSize;
    this.array[index + 0] = x;
    this.array[index + 1] = y;
    return this;
  }
  setXYZ(index, x, y, z) {
    index *= this.itemSize;
    this.array[index + 0] = x;
    this.array[index + 1] = y;
    this.array[index + 2] = z;
    return this;
  }
  setXYZW(index, x, y, z, w) {
    index *= this.itemSize;
    this.array[index + 0] = x;
    this.array[index + 1] = y;
    this.array[index + 2] = z;
    this.array[index + 3] = w;
    return this;
  }
}
class InterleavedBuffer {
  constructor(array, stride) {
    this.array = array;
    this.stride = stride;
    this.count = array ? array.length / stride : 0;
    this.isInterleaved = true;
    this.needsUpdate = false;
    this.dynamic = false;
    this.updateRange = {
      offset: 0,
      count: -1
    };
  }
}
class InterleavedGeometryAttribute {
  constructor(interleavedBuffer, itemSize, offset) {
    this.data = interleavedBuffer;
    this.itemSize = itemSize;
    this.offset = offset;
    this.isInterleaved = true;
  }
}
class Group extends Base3D {
  constructor() {
    super();
    this.isGroup = true;
    this._occlusionMesh = null;
  }
  generateOcclusionMesh() {
    this._bbVertices = [];
    for (let index = 0; index < 8; index++) {
      this._bbVertices.push(new Vector3());
    }
    if (!this.occlusionCulled) {
      this.occlusionCulled = true;
      let occShader = new Shader("OcclusionMaterial", {
        bbMin: {
          value: new Vector3(0, 0, 0)
        },
        bbMax: {
          value: new Vector3(1, 1, 1)
        }
      });
      occShader.wireframe = true;
      let _occlusionMesh = new Mesh(World.BOX, occShader);
      _occlusionMesh.occlusionCulled = true;
      _occlusionMesh._occlusionGroup = this;
      _occlusionMesh.renderOrder = -1000;
      _occlusionMesh.hideByOcclusion = true;
      _occlusionMesh._occlusionMesh.renderOrder = 1000;
      this.add(_occlusionMesh);
      this._occlusionMesh = _occlusionMesh;
      this.bb = new Box3();
    }
  }
  updateOcclusionBoundingBox() {
    this.bb.makeEmpty();
    const _this = this;
    _this.children.forEach(child => {
      if (child._occlusionGroup === undefined) {
        child.updateOcclusionMesh();
        let bb = child._geometry.boundingBox;
        let m = bb.min;
        let M = bb.max;
        _this._bbVertices[0].set(m.x, m.y, m.z);
        _this._bbVertices[1].set(m.x, m.y, M.z);
        _this._bbVertices[2].set(m.x, M.y, m.z);
        _this._bbVertices[3].set(M.x, m.y, m.z);
        _this._bbVertices[4].set(M.x, M.y, m.z);
        _this._bbVertices[5].set(M.x, m.y, M.z);
        _this._bbVertices[6].set(m.x, M.y, M.z);
        _this._bbVertices[7].set(M.x, M.y, M.z);
        _this._bbVertices.forEach(vertex => {
          vertex.applyMatrix4(child.matrix);
          _this.bb.min.x = Math.min(_this.bb.min.x, vertex.x);
          _this.bb.min.y = Math.min(_this.bb.min.y, vertex.y);
          _this.bb.min.z = Math.min(_this.bb.min.z, vertex.z);
          _this.bb.max.x = Math.max(_this.bb.max.x, vertex.x);
          _this.bb.max.y = Math.max(_this.bb.max.y, vertex.y);
          _this.bb.max.z = Math.max(_this.bb.max.z, vertex.z);
        });
      }
    });
    this._occlusionMesh?.shader?.set("bbMin", this.bb.min);
    this._occlusionMesh?.shader?.set("bbMax", this.bb.max);
    this._occlusionMesh?._occlusionMesh?.shader?.set("bbMin", this.bb.min.add(new Vector3(-0.01, -0.01, -0.01)));
    this._occlusionMesh?._occlusionMesh?.shader?.set("bbMax", this.bb.max.add(new Vector3(0.01, 0.01, 0.01)));
    this._occlusionMesh.position.copy(this.bb.max.clone().add(this.bb.min).multiplyScalar(0.5));
  }
  updateOcclusionVisibility(doHide) {
    this.children.forEach(child => {
      if (child._occlusionGroup === undefined) {
        child.hideByOcclusion = doHide;
      }
    });
  }
}
class BaseLight extends Base3D {
  constructor(color = 16777215, intensity = 1, distance = 9999) {
    super();
    this.color = new Color(color);
    this.data = new Vector4();
    this.data2 = new Vector4();
    this.data3 = new Vector4();
    this.properties = new Vector4(intensity, distance, 0, 0);
  }
  destroy() {
    if (this.shadow) {
      Lighting.removeFromShadowGroup(this);
      this.shadow.destroy();
    }
  }
  prepareRender() {
    this.shadow.camera.position.copy(this.position);
    this.shadow.camera.lookAt(this.shadow.target);
  }
  set castShadow(bool) {
    if (this.shadow || bool) {
      this.shadow ||= new Shadow(this);
      this.shadow.enabled = bool;
      if (!this.silentShadow) {
        if (bool) {
          Lighting.addToShadowGroup(this);
        } else {
          Lighting.removeFromShadowGroup(this);
        }
      }
    }
  }
  set intensity(v) {
    this.properties.x = v;
  }
  get intensity() {
    return this.properties.x;
  }
  set distance(v) {
    this.properties.y = v;
  }
  get distance() {
    return this.properties.y;
  }
  set bounce(v) {
    this.properties.z = v;
  }
  get bounce() {
    return this.properties.z;
  }
}
class Line extends Base3D {
  constructor(geometry, shader) {
    super();
    this.geometry = geometry;
    this.shader = shader;
    this.isLine = true;
    this.id = Renderer.ID++;
  }
  clone() {
    return new Line(this.geometry, this.shader).copy(this);
  }
}
class Mesh extends Base3D {
  constructor(geometry, shader, isQuery = false) {
    super();
    if (!shader && !window.THREAD) {
      shader = new Shader("TestMaterial");
    }
    this._geometry = geometry;
    this._shader = shader && shader.shader ? shader.shader : shader;
    this.isMesh = true;
    this.occlusionMesh = null;
    if (!isQuery && !window.THREAD && Renderer.useOcclusionQuery) {
      let occShader = new Shader("OcclusionMaterial", {
        bbMin: {
          value: new Vector3()
        },
        bbMax: {
          value: new Vector3()
        }
      });
      occShader.side = Shader.DOUBLE_SIDE;
      let _occlusionMesh = new Mesh(World.BOX, occShader, true);
      _occlusionMesh.occlusionCulled = false;
      _occlusionMesh.doNotProject = true;
      _occlusionMesh._queryMesh = this;
      _occlusionMesh.isOcclusionMesh = true;
      this.add(_occlusionMesh);
      this._occlusionMesh = _occlusionMesh;
      this._occlusionDirty = true;
    }
    this.id = Utils.timestamp();
    if (shader) {
      this._shader.mesh = this;
    }
  }
  clone() {
    return new Mesh(this._geometry, this.shader).copy(this);
  }
  set geometry(g) {
    Geometry.renderer.resetMeshGeom(this);
    this._geometry = g;
  }
  get geometry() {
    return this._geometry;
  }
  set shader(shader) {
    this._shader = shader && shader.shader ? shader.shader : shader;
  }
  get shader() {
    return this._shader;
  }
  isInsideOf(mesh) {
    this.box3 ||= new Box3();
    this.box3.setFromObject(this);
    return mesh.isMeshInside(this);
  }
  isMeshInside(mesh) {
    this.box3 ||= new Box3();
    this.box3.setFromObject(this);
    return mesh.box3.intersectsBox(this.box3);
  }
  updateOcclusionMesh(force) {
    if (this.occlusionCulled && !Renderer.useOcclusionQuery && (this._occlusionDirty || force)) {
      this._geometry.computeBoundingBox();
      let bb = this._geometry.boundingBox;
      this._occlusionMesh?.shader?.set("bbMin", bb.min.add(new Vector3(-0.01, -0.01, -0.01)));
      this._occlusionMesh?.shader?.set("bbMax", bb.max.add(new Vector3(0.01, 0.01, 0.01)));
      this._occlusionMesh.renderOrder = this.renderOrder + 1000;
      this._occlusionDirty = false;
    }
  }
}
class Points extends Base3D {
  constructor(geometry, shader) {
    super();
    this._geometry = geometry;
    this.shader = shader;
    this.isPoints = true;
    this.id = Renderer.ID++;
    if (shader) {
      this.shader.mesh = this;
    }
  }
  clone() {
    return new Points(this._geometry, this.shader).copy(this);
  }
  set geometry(g) {
    Geometry.renderer.resetMeshGeom(this);
    this._geometry = g;
  }
  get geometry() {
    return this._geometry;
  }
}
class Scene extends Base3D {
  constructor() {
    super();
    this.autoUpdate = true;
    this.toRender = [[], []];
    this._displayNeedsUpdate = true;
    this.isScene = true;
    this.changes = [];
  }
  set displayNeedsUpdate(v) {
    if (v === true) {
      this.changes.forEach(cb => cb());
    }
    this._displayNeedsUpdate = v;
  }
  get displayNeedsUpdate() {
    return this._displayNeedsUpdate;
  }
  bindSceneChange(cb) {
    this.changes.push(cb);
  }
}
Class(function FBORendererWebGL(_gl) {
  const WEBGL2 = Renderer.type == Renderer.WEBGL2;
  let _maxSamples = WEBGL2 && _gl.getParameter(_gl.MAX_SAMPLES);
  const {
    getFormat: getFormat,
    getInternalFormat: getInternalFormat,
    getProperty: getProperty,
    getType: getType,
    getFloatParams: getFloatParams
  } = require("GLTypes");
  function prepareTexture(texture) {
    texture._gl = _gl.createTexture();
    _gl.bindTexture(_gl.TEXTURE_2D, texture._gl);
    _gl.texParameteri(_gl.TEXTURE_2D, _gl.TEXTURE_WRAP_S, getProperty(texture.wrapS));
    _gl.texParameteri(_gl.TEXTURE_2D, _gl.TEXTURE_WRAP_T, getProperty(texture.wrapT));
    _gl.texParameteri(_gl.TEXTURE_2D, _gl.TEXTURE_MAG_FILTER, getProperty(texture.magFilter));
    _gl.texParameteri(_gl.TEXTURE_2D, _gl.TEXTURE_MIN_FILTER, getProperty(texture.minFilter));
    texture.needsUpdate = false;
  }
  function texImageDB(rt, texture) {
    if (texture.type.includes("float")) {
      let {
        internalformat: internalformat,
        format: format,
        type: type
      } = getFloatParams(texture);
      _gl.texImage2D(_gl.TEXTURE_2D, 0, internalformat, rt.width, rt.height, 0, format, type, null);
    } else {
      _gl.texImage2D(_gl.TEXTURE_2D, 0, getFormat(texture), rt.width, rt.height, 0, getFormat(texture), getType(texture), null);
    }
    _gl.bindTexture(_gl.TEXTURE_2D, null);
  }
  function getRenderBufferInternalFormat(texture) {
    if (texture.type.includes("float")) {
      return getFloatParams(texture).internalformat;
    } else {
      return getInternalFormat(texture);
    }
  }
  this.upload = function (rt) {
    if (!rt._gl) {
      if (rt.cube) {
        return function uploadCube(rt) {
          rt._gl = _gl.createFramebuffer();
          _gl.bindFramebuffer(_gl.FRAMEBUFFER, rt._gl);
          let texture = rt.texture;
          texture._gl = _gl.createTexture();
          texture.cube = true;
          texture.needsUpdate = false;
          _gl.bindTexture(_gl.TEXTURE_CUBE_MAP, texture._gl);
          for (let index = 0; index < 6; index++) {
            _gl.texImage2D(_gl.TEXTURE_CUBE_MAP_POSITIVE_X + index, 0, getFormat(texture), rt.width, rt.height, 0, getFormat(texture), _gl.UNSIGNED_BYTE, null);
          }
          _gl.texParameteri(_gl.TEXTURE_CUBE_MAP, _gl.TEXTURE_WRAP_S, getProperty(texture.wrapS));
          _gl.texParameteri(_gl.TEXTURE_CUBE_MAP, _gl.TEXTURE_WRAP_T, getProperty(texture.wrapT));
          _gl.texParameteri(_gl.TEXTURE_CUBE_MAP, _gl.TEXTURE_MAG_FILTER, getProperty(texture.magFilter));
          _gl.texParameteri(_gl.TEXTURE_CUBE_MAP, _gl.TEXTURE_MIN_FILTER, getProperty(texture.minFilter));
          rt._depthBuffer = _gl.createRenderbuffer();
          _gl.bindRenderbuffer(_gl.RENDERBUFFER, rt._depthBuffer);
          _gl.renderbufferStorage(_gl.RENDERBUFFER, _gl.DEPTH_COMPONENT16, rt.width, rt.height);
          _gl.framebufferRenderbuffer(_gl.FRAMEBUFFER, _gl.DEPTH_ATTACHMENT, _gl.RENDERBUFFER, rt._depthBuffer);
          _gl.bindFramebuffer(_gl.FRAMEBUFFER, null);
          _gl.bindTexture(_gl.TEXTURE_2D, null);
          _gl.bindRenderbuffer(_gl.RENDERBUFFER, null);
        }(rt);
      }
      if (rt.texture.isTexture3D) {
        return function upload3DTexture(rt) {
          rt.texture.upload();
          let colorAttachments = [];
          rt._gl = _gl.createFramebuffer();
          _gl.bindFramebuffer(_gl.FRAMEBUFFER, rt._gl);
          for (let index = 0; index < rt.indices.length; index++) {
            let key = "COLOR_ATTACHMENT" + index;
            colorAttachments.push(_gl[key]);
            _gl.framebufferTextureLayer(_gl.FRAMEBUFFER, _gl[key], rt.texture._gl, 0, rt.indices[index]);
          }
          _gl.drawBuffers(colorAttachments);
          _gl.bindFramebuffer(_gl.FRAMEBUFFER, null);
        }(rt);
      }
      rt._gl = _gl.createFramebuffer();
      if (!rt.depth && !rt.disableDepth) {
        rt._depthBuffer = _gl.createRenderbuffer();
        _gl.bindRenderbuffer(_gl.RENDERBUFFER, rt._depthBuffer);
        if (rt.internalMultisample) {
          let samples = Math.min(_maxSamples, rt._samplesAmount);
          _gl.renderbufferStorageMultisample(_gl.RENDERBUFFER, samples, rt.stencil ? _gl.DEPTH24_STENCIL8 : _gl.DEPTH_COMPONENT24, rt.width, rt.height);
        } else {
          _gl.renderbufferStorage(_gl.RENDERBUFFER, rt.stencil ? WEBGL2 ? _gl.DEPTH24_STENCIL8 : _gl.DEPTH_STENCIL : WEBGL2 ? _gl.DEPTH_COMPONENT24 : _gl.DEPTH_COMPONENT16, rt.width, rt.height);
        }
      }
      RenderCount.add(`fbo_${Math.round(rt.width)}x${Math.round(rt.height)}`, rt);
      _gl.bindFramebuffer(_gl.FRAMEBUFFER, rt._gl);
      if (rt.multi) {
        if (WEBGL2) {
          let colorAttachments = [];
          for (let index = 0; index < rt.attachments.length; index++) {
            let key = "COLOR_ATTACHMENT" + index;
            let texture = rt.attachments[index];
            colorAttachments.push(_gl[key]);
            prepareTexture(texture);
            texImageDB(rt, texture);
            _gl.framebufferTexture2D(_gl.FRAMEBUFFER, _gl[key], _gl.TEXTURE_2D, texture._gl, 0);
            if (rt.multisample && index > 0) {
              texture._blitFramebuffer = _gl.createFramebuffer();
              _gl.bindFramebuffer(_gl.FRAMEBUFFER, texture._blitFramebuffer);
              _gl.framebufferTexture2D(_gl.FRAMEBUFFER, _gl.COLOR_ATTACHMENT0, _gl.TEXTURE_2D, texture._gl, 0);
            }
          }
          _gl.drawBuffers(colorAttachments);
        } else {
          let ext = Renderer.extensions.drawBuffers;
          let colorAttachments = [];
          for (let index = 0; index < rt.attachments.length; index++) {
            let key = "COLOR_ATTACHMENT" + index + "_WEBGL";
            let texture = rt.attachments[index];
            colorAttachments.push(ext[key]);
            prepareTexture(texture);
            texImageDB(rt, texture);
            _gl.framebufferTexture2D(_gl.FRAMEBUFFER, ext[key], _gl.TEXTURE_2D, texture._gl, 0);
          }
          ext.drawBuffersWEBGL(colorAttachments);
        }
      } else if (rt.internalMultisample) {
        let samples = Math.min(_maxSamples, rt._samplesAmount);
        if (rt.parent.multi) {
          let colorAttachments = [];
          let attachments = rt.parent.attachments;
          for (let index = 0; index < attachments.length; index++) {
            let key = "COLOR_ATTACHMENT" + index;
            let texture = attachments[index];
            colorAttachments.push(_gl[key]);
            texture._colorBuffer = _gl.createRenderbuffer();
            _gl.bindRenderbuffer(_gl.RENDERBUFFER, texture._colorBuffer);
            _gl.renderbufferStorageMultisample(_gl.RENDERBUFFER, samples, getRenderBufferInternalFormat(texture), rt.width, rt.height);
            _gl.framebufferRenderbuffer(_gl.FRAMEBUFFER, _gl[key], _gl.RENDERBUFFER, texture._colorBuffer);
            _gl.bindRenderbuffer(_gl.RENDERBUFFER, null);
          }
          _gl.drawBuffers(colorAttachments);
        } else {
          rt._colorBuffer = _gl.createRenderbuffer();
          _gl.bindRenderbuffer(_gl.RENDERBUFFER, rt._colorBuffer);
          _gl.renderbufferStorageMultisample(_gl.RENDERBUFFER, samples, getRenderBufferInternalFormat(rt.texture), rt.width, rt.height);
          _gl.framebufferRenderbuffer(_gl.FRAMEBUFFER, _gl.COLOR_ATTACHMENT0, _gl.RENDERBUFFER, rt._colorBuffer);
        }
      } else {
        prepareTexture(rt.texture);
        if (rt.texture.type.includes("float")) {
          let {
            internalformat: internalformat,
            format: format,
            type: type
          } = getFloatParams(rt.texture);
          _gl.texImage2D(_gl.TEXTURE_2D, 0, internalformat, rt.width, rt.height, 0, format, type, null);
        } else {
          _gl.texImage2D(_gl.TEXTURE_2D, 0, getFormat(rt.texture), rt.width, rt.height, 0, getFormat(rt.texture), getType(rt.texture), null);
        }
        _gl.framebufferTexture2D(_gl.FRAMEBUFFER, _gl.COLOR_ATTACHMENT0, _gl.TEXTURE_2D, rt.texture._gl, 0);
      }
      if (rt.depth) {
        prepareTexture(rt.depth);
        let iformat = rt.stencil ? WEBGL2 ? _gl.DEPTH24_STENCIL8 : _gl.DEPTH_STENCIL : WEBGL2 ? _gl.DEPTH_COMPONENT24 : _gl.DEPTH_COMPONENT;
        let type = rt.stencil ? WEBGL2 ? _gl.UNSIGNED_INT_24_8 : Renderer.extensions.depthTextures.UNSIGNED_INT_24_8_WEBGL : _gl.UNSIGNED_INT;
        _gl.texImage2D(_gl.TEXTURE_2D, 0, iformat, rt.width, rt.height, 0, rt.stencil ? _gl.DEPTH_STENCIL : _gl.DEPTH_COMPONENT, type, null);
        _gl.framebufferTexture2D(_gl.FRAMEBUFFER, rt.stencil ? _gl.DEPTH_STENCIL_ATTACHMENT : _gl.DEPTH_ATTACHMENT, _gl.TEXTURE_2D, rt.depth._gl, 0);
      } else if (!rt.disableDepth) {
        rt.internalMultisample;
        _gl.framebufferRenderbuffer(_gl.FRAMEBUFFER, rt.stencil ? _gl.DEPTH_STENCIL_ATTACHMENT : _gl.DEPTH_ATTACHMENT, _gl.RENDERBUFFER, rt._depthBuffer);
      }
      _gl.bindFramebuffer(_gl.FRAMEBUFFER, null);
      _gl.bindTexture(_gl.TEXTURE_2D, null);
      _gl.bindRenderbuffer(_gl.RENDERBUFFER, null);
    }
  };
  this.bind = function (rt) {
    if (!rt._gl) {
      this.upload(rt);
    }
    _gl.bindFramebuffer(_gl.FRAMEBUFFER, rt._gl);
    if (rt.cube) {
      _gl.framebufferTexture2D(_gl.FRAMEBUFFER, _gl.COLOR_ATTACHMENT0, _gl.TEXTURE_CUBE_MAP_POSITIVE_X + rt.activeFace, rt.texture._gl, 0);
    }
    if (rt.scissor) {
      _gl.enable(_gl.SCISSOR_TEST);
      _gl.scissor(rt.scissor.x, rt.scissor.y, rt.scissor.width, rt.scissor.height);
    }
    _gl.viewport(rt.viewport.x, rt.viewport.y, rt.width, rt.height);
    if (rt.customViewport) {
      _gl.viewport(rt.customViewport.x, rt.customViewport.y, rt.customViewport.z, rt.customViewport.w);
    }
    if (Renderer.instance.autoClear) {
      _gl.clearColor(Renderer.CLEAR[0], Renderer.CLEAR[1], Renderer.CLEAR[2], Renderer.CLEAR[3]);
      if (rt.sharedRenderbuffer) {
        if (rt.clearDepth) {
          _gl.clear(_gl.COLOR_BUFFER_BIT | _gl.DEPTH_BUFFER_BIT);
        } else {
          _gl.clear(_gl.COLOR_BUFFER_BIT);
        }
      } else {
        _gl.clear(_gl.COLOR_BUFFER_BIT | _gl.DEPTH_BUFFER_BIT | _gl.STENCIL_BUFFER_BIT);
      }
    }
  };
  this.unbind = function (rt) {
    if (rt.scissor) {
      _gl.disable(_gl.SCISSOR_TEST);
    }
    _gl.bindFramebuffer(_gl.FRAMEBUFFER, null);
  };
  this.resize = function (rt) {
    if (rt.texture._gl && rt._gl) {
      _gl.bindFramebuffer(_gl.FRAMEBUFFER, rt._gl);
      if (rt.multi) {
        for (let index = 0; index < rt.attachments.length; index++) {
          let texture = rt.attachments[index];
          _gl.bindTexture(_gl.TEXTURE_2D, texture._gl);
          if (texture.type.includes("float")) {
            let {
              internalformat: internalformat,
              format: format,
              type: type
            } = getFloatParams(texture);
            _gl.texImage2D(_gl.TEXTURE_2D, 0, internalformat, rt.width, rt.height, 0, format, type, null);
          } else {
            _gl.texImage2D(_gl.TEXTURE_2D, 0, getFormat(texture), rt.width, rt.height, 0, getFormat(texture), getType(texture), null);
          }
        }
      } else if (rt.internalMultisample) {
        let samples = Math.min(_maxSamples, rt._samplesAmount);
        if (rt.parent.multi) {
          let attachments = rt.parent.attachments;
          for (let index = 0; index < attachments.length; index++) {
            let texture = attachments[index];
            _gl.bindRenderbuffer(_gl.RENDERBUFFER, texture._colorBuffer);
            _gl.renderbufferStorageMultisample(_gl.RENDERBUFFER, samples, getRenderBufferInternalFormat(texture), rt.width, rt.height);
            _gl.bindRenderbuffer(_gl.RENDERBUFFER, null);
          }
        } else {
          _gl.bindRenderbuffer(_gl.RENDERBUFFER, rt._colorBuffer);
          _gl.renderbufferStorageMultisample(_gl.RENDERBUFFER, samples, getRenderBufferInternalFormat(rt.texture), rt.width, rt.height);
          _gl.framebufferRenderbuffer(_gl.FRAMEBUFFER, _gl.COLOR_ATTACHMENT0, _gl.RENDERBUFFER, rt._colorBuffer);
        }
      } else {
        _gl.bindTexture(_gl.TEXTURE_2D, rt.texture._gl);
        if (rt.texture.type.includes("float")) {
          let {
            internalformat: internalformat,
            format: format,
            type: type
          } = getFloatParams(rt.texture);
          _gl.texImage2D(_gl.TEXTURE_2D, 0, internalformat, rt.width, rt.height, 0, format, type, null);
        } else {
          _gl.texImage2D(_gl.TEXTURE_2D, 0, getFormat(rt.texture), rt.width, rt.height, 0, getFormat(rt.texture), getType(rt.texture), null);
        }
      }
      if (rt.depth) {
        _gl.bindTexture(_gl.TEXTURE_2D, rt.depth._gl);
        let iformat = rt.stencil ? WEBGL2 ? _gl.DEPTH24_STENCIL8 : _gl.DEPTH_STENCIL : WEBGL2 ? _gl.DEPTH_COMPONENT24 : _gl.DEPTH_COMPONENT;
        let type = rt.stencil ? WEBGL2 ? _gl.UNSIGNED_INT_24_8 : Renderer.extensions.depthTextures.UNSIGNED_INT_24_8_WEBGL : _gl.UNSIGNED_INT;
        _gl.texImage2D(_gl.TEXTURE_2D, 0, iformat, rt.width, rt.height, 0, rt.stencil ? _gl.DEPTH_STENCIL : _gl.DEPTH_COMPONENT, type, null);
        _gl.framebufferTexture2D(_gl.FRAMEBUFFER, rt.stencil ? _gl.DEPTH_STENCIL_ATTACHMENT : _gl.DEPTH_ATTACHMENT, _gl.TEXTURE_2D, rt.depth._gl, 0);
      } else if (!rt.disableDepth) {
        _gl.bindRenderbuffer(_gl.RENDERBUFFER, rt._depthBuffer);
        if (rt.internalMultisample) {
          let samples = Math.min(_maxSamples, rt._samplesAmount);
          _gl.renderbufferStorageMultisample(_gl.RENDERBUFFER, samples, rt.stencil ? _gl.DEPTH24_STENCIL8 : _gl.DEPTH_COMPONENT24, rt.width, rt.height);
        } else {
          _gl.renderbufferStorage(_gl.RENDERBUFFER, rt.stencil ? WEBGL2 ? _gl.DEPTH24_STENCIL8 : _gl.DEPTH_STENCIL : WEBGL2 ? _gl.DEPTH_COMPONENT24 : _gl.DEPTH_COMPONENT16, rt.width, rt.height);
        }
      }
      _gl.bindTexture(_gl.TEXTURE_2D, null);
      _gl.bindFramebuffer(_gl.FRAMEBUFFER, null);
      _gl.bindRenderbuffer(_gl.RENDERBUFFER, null);
    }
  };
  this.destroy = function (rt) {
    _gl.deleteFramebuffer(rt._gl);
    if (rt._depthBuffer) {
      _gl.deleteRenderbuffer(rt._depthBuffer);
    }
    Texture.renderer.destroy(rt.texture);
    RenderCount.remove(`fbo_${Math.round(rt.width)}x${Math.round(rt.height)}`);
    if (rt.multi) {
      rt.attachments.forEach(target => {
        if (target._colorBuffer) {
          _gl.deleteRenderbuffer(target._colorBuffer);
        }
        if (target._blitFramebuffer) {
          _gl.deleteFramebuffer(target._blitFramebuffer);
        }
        Texture.renderer.destroy(target);
      });
    }
    rt._gl = null;
  };
});
Class(function GeometryRendererWebGL(_gl) {
  var _cache = {};
  var _isDebbugingShader = Utils.query("displayShaderError");
  const WEBGL2 = Renderer.type == Renderer.WEBGL2;
  const {
    getGLTypeForTypedArray: getGLTypeForTypedArray
  } = require("GLTypes");
  function updateBuffer(attrib) {
    if (!attrib._gl) {
      return;
    }
    attrib.needsUpdate = false;
    _gl.bindBuffer(_gl.ARRAY_BUFFER, attrib._gl.buffer);
    RenderStats.update("BufferUpdates");
    let array = attrib.array;
    let updateRange = attrib.updateRange;
    if (updateRange.count === -1) {
      if (attrib.needsNewBuffer) {
        _gl.bufferData(_gl.ARRAY_BUFFER, attrib.array, _gl.DYNAMIC_DRAW);
        attrib.needsNewBuffer = false;
      } else {
        _gl.bufferSubData(_gl.ARRAY_BUFFER, 0, array);
      }
    } else if (Array.isArray(updateRange)) {
      for (let index = updateRange.length - 1; index > -1; index--) {
        let {
          offset: offset,
          count: count
        } = updateRange[index];
        _gl.bufferSubData(_gl.ARRAY_BUFFER, offset * array.BYTES_PER_ELEMENT, array.subarray(offset, offset + count));
      }
      updateRange.length = 0;
    } else {
      _gl.bufferSubData(_gl.ARRAY_BUFFER, updateRange.offset * array.BYTES_PER_ELEMENT, array.subarray(updateRange.offset, updateRange.offset + updateRange.count));
    }
    _gl.bindBuffer(_gl.ARRAY_BUFFER, null);
  }
  function renderingCount(count, mode, instanceCount = 1) {
    if (RenderStats.active) {
      switch (mode) {
        case _gl.TRIANGLES:
          RenderStats.update("Triangles", instanceCount * (count / 3));
          break;
        case _gl.LINES:
          RenderStats.update("Lines", instanceCount * (count / 2));
          break;
        case _gl.LINE_STRIP:
          RenderStats.update("LineStrip", instanceCount * (count - 1));
          break;
        case _gl.LINE_LOOP:
          RenderStats.update("LineLoop", instanceCount * count);
          break;
        case _gl.POINTS:
          RenderStats.update("Points", instanceCount * count);
      }
    }
  }
  this.draw = function (geom, mesh, shader, isQuery) {
    if (!geom._gl || !!geom.needsUpdate || !mesh._gl || !mesh._gl.geomInit) {
      this.upload(geom, mesh, shader);
    }
    if (RenderStats.active) {
      RenderStats.update("DrawCalls", 1, shader.vsName + "|" + shader.fsName, mesh);
    }
    for (let index = geom._attributeKeys.length - 1; index > -1; index--) {
      let key = geom._attributeKeys[index];
      let attrib = geom._attributeValues[index];
      if (mesh._gl.program != shader._gl.program || mesh._gl[key] === undefined) {
        mesh._gl[key] = _gl.getAttribLocation(shader._gl.program, key);
      }
      if (mesh._gl[key] !== -1) {
        if (attrib.isInterleaved && attrib.data.needsUpdate) {
          updateBuffer(attrib.data);
        } else if (attrib.needsUpdate || attrib.dynamic) {
          updateBuffer(attrib);
        }
      }
    }
    mesh._gl.program = shader._gl.program;
    if (geom.indexNeedsUpdate) {
      geom._gl.indexType = geom.index instanceof Uint16Array ? _gl.UNSIGNED_SHORT : _gl.UNSIGNED_INT;
      _gl.bindBuffer(_gl.ELEMENT_ARRAY_BUFFER, geom._gl.index);
      if (geom.indexUpdateRange) {
        let updateRange = geom.indexUpdateRange;
        _gl.bufferSubData(_gl.ELEMENT_ARRAY_BUFFER, updateRange.offset * geom.index.BYTES_PER_ELEMENT, geom.index.subarray(updateRange.offset, updateRange.offset + updateRange.count));
      } else {
        _gl.bufferData(_gl.ELEMENT_ARRAY_BUFFER, geom.index, _gl.STATIC_DRAW);
      }
      _gl.bindBuffer(_gl.ELEMENT_ARRAY_BUFFER, null);
      geom.indexNeedsUpdate = false;
    }
    mesh._gl.vao.bind();
    let mode = mesh._gl.mode;
    if (!mode) {
      mesh._gl.mode = mode = function getMode(mesh, shader) {
        if (mesh.isPoints) {
          return _gl.POINTS;
        } else if (mesh.isLine) {
          return _gl.LINE_STRIP;
        } else if (shader.wireframe) {
          return _gl.LINES;
        } else {
          return _gl.TRIANGLES;
        }
      }(mesh, shader);
    }
    let drawStart = geom.drawRange.start || 0;
    let drawEnd = geom.drawRange.end || (geom.index ? geom.index.length : geom.attributes.position.count);
    if (geom.index) {
      drawStart *= geom._gl.indexType === _gl.UNSIGNED_SHORT ? 2 : 4;
    }
    if (isQuery && WEBGL2) {
      let queryMesh = mesh._queryMesh;
      if (queryMesh._gl !== undefined) {
        if (queryMesh._gl.queryInProgress && _gl.getQueryParameter(queryMesh._gl.query, _gl.QUERY_RESULT_AVAILABLE)) {
          queryMesh._gl.occluded = !_gl.getQueryParameter(queryMesh._gl.query, _gl.QUERY_RESULT);
          queryMesh._gl.queryInProgress = false;
        }
        if (!queryMesh._gl.queryInProgress) {
          _gl.beginQuery(_gl.ANY_SAMPLES_PASSED_CONSERVATIVE, queryMesh._gl.query);
          _gl.colorMask(false, false, false, false);
          _gl.depthMask(false);
          if (geom.index) {
            _gl.bindBuffer(_gl.ELEMENT_ARRAY_BUFFER, geom._gl.index);
            _gl.drawElements(mode, drawEnd, geom._gl.indexType, drawStart);
          } else {
            _gl.drawArrays(mode, drawStart, drawEnd);
          }
          _gl.colorMask(true, true, true, true);
          _gl.depthMask(true);
          _gl.endQuery(_gl.ANY_SAMPLES_PASSED_CONSERVATIVE);
          queryMesh._gl.queryInProgress = true;
        }
      }
    } else {
      if (geom.isInstanced) {
        let maxInstancedCount = mesh.maxInstancedCount ? Math.min(mesh.maxInstancedCount, geom.maxInstancedCount) : geom.maxInstancedCount;
        if (shader.maxInstancedCount) {
          maxInstancedCount = Math.min(maxInstancedCount || 9999, shader.maxInstancedCount);
        }
        if (WEBGL2) {
          if (geom.index) {
            _gl.drawElementsInstanced(mode, drawEnd, geom._gl.indexType, drawStart, maxInstancedCount);
          } else {
            _gl.drawArraysInstanced(mode, drawStart, drawEnd, maxInstancedCount);
          }
        } else if (geom.index) {
          Renderer.extensions.instancedArrays.drawElementsInstancedANGLE(mode, drawEnd, geom._gl.indexType, drawStart, maxInstancedCount);
        } else {
          Renderer.extensions.instancedArrays.drawArraysInstancedANGLE(mode, drawStart, drawEnd, maxInstancedCount);
        }
        renderingCount(geom.index ? geom.index.length : drawEnd, mode, maxInstancedCount);
      } else if (!mesh.hideByOcclusion) {
        if (geom.index) {
          _gl.drawElements(mode, drawEnd, geom._gl.indexType, drawStart);
        } else {
          _gl.drawArrays(mode, drawStart, drawEnd);
        }
        renderingCount(geom.index ? geom.index.length : drawEnd, mode, 1);
      }
      if (_isDebbugingShader && _gl.getError() != _gl.NO_ERROR) {
        console.log(mesh, shader);
      }
      mesh._gl.vao.unbind();
      if (WEBGL2 && RenderMonitor.active) {
        shader?.renderTimeQuery?.endTest?.();
      }
    }
  };
  this.upload = function (geom, mesh, shader, hotload) {
    if (!mesh) {
      return;
    }
    geom._gl ||= {
      id: Utils.timestamp()
    };
    mesh._gl ||= {};
    mesh._gl.geomInit = true;
    geom.uploaded = true;
    if (!mesh.isOcclusionMesh && WEBGL2) {
      mesh._gl.query = _gl.createQuery();
      mesh._gl.queryInProgress = false;
      mesh._gl.occluded = false;
    }
    const KEY = `${geom._gl.id}_${shader._gl._id}`;
    let cached = _cache[KEY];
    if (cached && !hotload) {
      cached.count++;
      mesh._gl.vao = cached.vao;
      mesh._gl.lookup = KEY;
      return;
    }
    if (Utils.query("debugUpload")) {
      console.log("?debugUpload – upload geometry", geom);
    }
    RenderCount.add("geometry");
    if (mesh._gl.vao) {
      mesh._gl.vao.destroy();
    }
    mesh._gl.vao = new VAO(_gl);
    if (!geom.distributeBufferData) {
      RenderCount.add("geom_upload", geom);
    }
    for (let index = geom._attributeKeys.length - 1; index > -1; index--) {
      let key = geom._attributeKeys[index];
      let attrib = geom._attributeValues[index];
      let location = mesh._gl.program === shader._gl.program && mesh._gl[key] || _gl.getAttribLocation(shader._gl.program, key);
      mesh._gl[key] = location;
      if (attrib._gl) {
        continue;
      }
      attrib._gl = {};
      let {
        array: array,
        dynamic: dynamic
      } = attrib;
      if (attrib.isInterleaved) {
        attrib.data._gl ||= attrib._gl;
        attrib._gl = attrib.data._gl;
        array = attrib.data.array;
        dynamic = attrib.data.dynamic;
      }
      if (!attrib._gl.buffer) {
        attrib._gl.buffer = _gl.createBuffer();
        attrib._gl.bufferUploaded = !geom.distributeBufferData;
        _gl.bindBuffer(_gl.ARRAY_BUFFER, attrib._gl.buffer);
        _gl.bufferData(_gl.ARRAY_BUFFER, geom.distributeBufferData ? array.length * array.BYTES_PER_ELEMENT : array, dynamic ? _gl.DYNAMIC_DRAW : _gl.STATIC_DRAW);
        _gl.bindBuffer(_gl.ARRAY_BUFFER, null);
      }
      attrib.needsUpdate = false;
    }
    if (geom.index) {
      if (!geom._gl.index) {
        geom._gl.index = _gl.createBuffer();
        geom._gl.indexType = geom.index instanceof Uint16Array ? _gl.UNSIGNED_SHORT : _gl.UNSIGNED_INT;
        _gl.bindBuffer(_gl.ELEMENT_ARRAY_BUFFER, geom._gl.index);
        _gl.bufferData(_gl.ELEMENT_ARRAY_BUFFER, geom.index, _gl.STATIC_DRAW);
        _gl.bindBuffer(_gl.ELEMENT_ARRAY_BUFFER, null);
      }
    }
    mesh._gl.vao.bind();
    for (let index = geom._attributeKeys.length - 1; index > -1; index--) {
      let key = geom._attributeKeys[index];
      let attrib = geom._attributeValues[index];
      let location = mesh._gl[key];
      if (location == -1) {
        continue;
      }
      let stride = 0;
      let offset = 0;
      if (attrib.isInterleaved) {
        let bytes = attrib.data.array.BYTES_PER_ELEMENT;
        stride = attrib.data.stride * bytes;
        offset = attrib.offset * bytes;
      }
      _gl.bindBuffer(_gl.ARRAY_BUFFER, attrib._gl.buffer);
      if (attrib.array instanceof Float32Array) {
        _gl.vertexAttribPointer(location, attrib.itemSize, _gl.FLOAT, false, stride, offset);
      } else {
        _gl.vertexAttribIPointer(location, attrib.itemSize, getGLTypeForTypedArray(attrib.array), false, stride, offset);
      }
      _gl.enableVertexAttribArray(location);
      if (geom.isInstanced) {
        if (WEBGL2) {
          _gl.vertexAttribDivisor(location, attrib.meshPerAttribute);
        } else {
          Renderer.extensions.instancedArrays.vertexAttribDivisorANGLE(location, attrib.meshPerAttribute);
        }
      }
    }
    if (geom.index) {
      _gl.bindBuffer(_gl.ELEMENT_ARRAY_BUFFER, geom._gl.index);
    }
    mesh._gl.vao.unbind();
    _cache[KEY] = {
      count: 1,
      vao: mesh._gl.vao
    };
  };
  this.destroy = function (geom, mesh) {
    for (let index = geom._attributeKeys.length - 1; index > -1; index--) {
      geom._attributeKeys[index];
      let attrib = geom._attributeValues[index];
      if (attrib._gl) {
        _gl.deleteBuffer(attrib._gl.buffer);
        attrib._gl = null;
      }
    }
    if (geom._gl?.index) {
      _gl.deleteBuffer(geom._gl.index);
    }
    RenderCount.remove("geometry");
    if (mesh && mesh._gl && mesh._gl.vao) {
      let cache = _cache[mesh._gl.lookup];
      if (cache) {
        cache.count--;
        if (cache.count == 0) {
          cache.vao.destroy();
          delete _cache[mesh._gl.lookup];
        }
      } else {
        mesh._gl.vao.destroy();
      }
      delete mesh._gl.vao;
    }
    delete geom._gl;
  };
  this.resetMeshGeom = function (mesh) {
    if (mesh._gl) {
      mesh._gl.geomInit = false;
    }
  };
  this.uploadBuffersAsync = async function (geom) {
    if (geom._gl && geom._gl.uploadedAsync) {
      return;
    }
    let upload = attrib => {
      let array = attrib.array;
      let buffer = attrib._gl.buffer;
      let promise = Promise.create();
      let amt = 4;
      let match = false;
      while (!match) {
        amt--;
        if (array.length % amt == 0) {
          match = true;
        }
      }
      let chunk = array.length / amt;
      let i = 0;
      let worker = new Render.Worker(function uploadBuffersAsync() {
        let offset = i * chunk;
        let subarray = array.subarray(offset, offset + chunk);
        if (!attrib._gl) {
          worker.stop();
          return promise.resolve();
        }
        if (subarray.length) {
          _gl.bindBuffer(_gl.ARRAY_BUFFER, buffer);
          _gl.bufferSubData(_gl.ARRAY_BUFFER, offset * array.BYTES_PER_ELEMENT, subarray);
          _gl.bindBuffer(_gl.ARRAY_BUFFER, null);
        }
        if (++i == amt) {
          promise.resolve();
          worker.stop();
        }
      });
      return promise;
    };
    let uploaded = false;
    for (let index = geom._attributeKeys.length - 1; index > -1; index--) {
      geom._attributeKeys[index];
      let attrib = geom._attributeValues[index];
      if (!attrib._gl) {
        geom.distributeBufferData = true;
        let {
          array: array,
          dynamic: dynamic
        } = attrib;
        attrib._gl = {};
        if (attrib.isInterleaved) {
          attrib.data._gl ||= attrib._gl;
          attrib._gl = attrib.data._gl;
          array = attrib.data.array;
          dynamic = attrib.data.dynamic;
        }
        if (!attrib._gl.buffer) {
          attrib._gl.buffer = _gl.createBuffer();
          attrib._gl.bufferUploaded = !geom.distributeBufferData;
          if (attrib.array.length) {
            _gl.bindBuffer(_gl.ARRAY_BUFFER, attrib._gl.buffer);
            _gl.bufferData(_gl.ARRAY_BUFFER, array.length * array.BYTES_PER_ELEMENT, dynamic ? _gl.DYNAMIC_DRAW : _gl.STATIC_DRAW);
            _gl.bindBuffer(_gl.ARRAY_BUFFER, null);
          }
        }
        attrib.needsUpdate = false;
        geom.needsUpdate = true;
      }
      if (!attrib._gl.bufferUploaded) {
        attrib._gl.bufferUploaded = true;
        uploaded = true;
        await upload(attrib);
        attrib.needsUpdate = false;
      }
    }
    geom._gl.uploadedAsync = true;
    if (uploaded) {
      RenderCount.add("geom_uploadAsync", geom);
    }
  };
});
Class(function ShaderRendererWebGL(_gl) {
  const _this = this;
  var _pool = {};
  var _programID = 0;
  var _cached = {};
  var _uboCache = {};
  const PROFILER = !!window.OptimizationProfiler;
  const WEBGL2 = Renderer.type == Renderer.WEBGL2;
  const GLOBAL_UNIFORMS = ["normalMatrix", "modelMatrix", "modelViewMatrix", "projectionMatrix", "viewMatrix", "cameraPosition", "cameraQuaternion", "resolution", "time", "shadowMatrix", "shadowLightPos", "shadowSize"];
  const DEPTH_FUNC_KEYS = {
    [Shader.DEPTH_FUNC_NEVER]: "NEVER",
    [Shader.DEPTH_FUNC_LESS]: "LESS",
    [Shader.DEPTH_FUNC_EQUAL]: "EQUAL",
    [Shader.DEPTH_FUNC_LEQUAL]: "LEQUAL",
    [Shader.DEPTH_FUNC_GREATER]: "GREATER",
    [Shader.DEPTH_FUNC_NOTEQUAL]: "NOTEQUAL",
    [Shader.DEPTH_FUNC_GEQUAL]: "GEQUAL",
    [Shader.DEPTH_FUNC_ALWAYS]: "ALWAYS"
  };
  function toTypedArray(uni) {
    uni.value;
    uni._gl ||= {};
    if (uni._gl.array && uni._gl.array.length == uni.value.length) {
      uni._gl.array.set(uni.value);
    } else {
      uni._gl.array = new Float32Array(uni.value);
    }
    return uni._gl.array;
  }
  function createShader(str, type, name = "Shader") {
    let shader = _gl.createShader(type);
    if (window.SPECTOR !== undefined) {
      shader.__SPECTOR_Metadata = {
        name: name
      };
    }
    _gl.shaderSource(shader, str);
    _gl.compileShader(shader);
    if (Hydra.LOCAL) {
      if (!_gl.getShaderParameter(shader, _gl.COMPILE_STATUS)) {
        (function logPrettyShaderError(shader) {
          const shaderSrc = _gl.getShaderSource(shader).split("\n").map((line, index) => `${index}: ${line}`);
          const shaderLog = _gl.getShaderInfoLog(shader);
          const splitShader = shaderLog.split("\n");
          const dedupe = {};
          const lineNumbers = splitShader.map(line => parseFloat(line.replace(/^ERROR\: 0\:([\d]+)\:.*$/, "$1"))).filter(n => !!n && !dedupe[n] && (dedupe[n] = true, true));
          const logArgs = [""];
          lineNumbers.forEach(number => {
            shaderSrc[number - 1] = `%c${shaderSrc[number - 1]}%c`;
            logArgs.push("background: #FF0000; color:#FFFFFF; font-size: 10px", "font-size: 10px");
          });
          const fragmentSourceToLog = shaderSrc.join("\n");
          logArgs[0] = fragmentSourceToLog;
          console.error(shaderLog);
          console.groupCollapsed("click to view full shader code");
          console.warn(...logArgs);
          console.groupEnd();
        })(shader);
        _gl.deleteShader(shader);
      }
    }
    return shader;
  }
  function createProgram(shader) {
    if (!shader.vertexShader) {
      Shader.runPreProcess(shader);
    }
    if (_this.multiViewOverride) {
      _this.multiViewOverride(shader);
    }
    let vsCode = shader.onBeforeCompile(shader.vertexShader, "vs");
    let fsCode = shader.onBeforeCompile(shader.fragmentShader, "fs");
    if (PROFILER && OptimizationProfiler.active) {
      [vsCode, fsCode] = OptimizationProfiler.override(shader, vsCode, fsCode);
    }
    RenderCount.add("shader", shader);
    let vs = createShader(vsCode, _gl.VERTEX_SHADER, `${shader.vsName} - ${shader.UILPrefix}`);
    let fs = createShader(fsCode, _gl.FRAGMENT_SHADER, `${shader.fsName} - ${shader.UILPrefix}`);
    if (Hydra.LOCAL && window.GLSLLinter) {
      GLSLLinter.lint(shader, vsCode, fsCode);
    }
    let program = _gl.createProgram();
    _gl.attachShader(program, vs);
    _gl.attachShader(program, fs);
    _gl.linkProgram(program);
    if (Hydra.LOCAL) {
      if (!_gl.getProgramParameter(program, _gl.LINK_STATUS)) {
        console.warn(`Shader: ${shader.vsName} | ${shader.vsName}`);
        console.error(`Could not compile WebGL program. ${shader.vsName} ${shader.fsName} \n\n${_gl.getProgramInfoLog(program)}`);
      }
    }
    _gl.deleteShader(vs);
    _gl.deleteShader(fs);
    return program;
  }
  function setupShaders(shader) {
    for (let index = shader._uniformKeys.length - 1; index > -1; index--) {
      let key = shader._uniformKeys[index];
      let uniform = shader._uniformValues[index];
      if (shader._gl[key] === undefined && uniform) {
        if (uniform.ubo) {
          if (WEBGL2) {
            if (_uboCache[shader.UILPrefix] && !shader.ubo) {
              shader.ubo = _uboCache[shader.UILPrefix];
            }
            if (_uboCache[shader.UILPrefix]) {
              shader._gl[key] = "U";
              continue;
            }
            shader.ubo ||= new UBO(1, _gl);
            shader.ubo.push(uniform);
            shader._gl[key] = "U";
          } else {
            shader._gl[key] = _gl.getUniformLocation(shader._gl.program, key);
          }
        } else if (WEBGL2 && uniform.lightUBO) {
          shader._gl[key] = "U";
          shader.uboLight = true;
        } else {
          shader._gl[key] = _gl.getUniformLocation(shader._gl.program, key);
        }
      }
    }
    if (shader.ubo && !_uboCache[shader.UILPrefix]) {
      _uboCache[shader.UILPrefix] = shader.ubo;
    }
    if (!shader._gl.setupGlobals) {
      shader._gl.setupGlobals = true;
      GLOBAL_UNIFORMS.forEach(key => {
        shader._gl[key] = _gl.getUniformLocation(shader._gl.program, key);
      });
    }
    if (shader.uboLight) {
      _gl.getUniformBlockIndex(shader._gl.program, "lights");
    }
    if (WEBGL2) {
      _gl.getUniformBlockIndex(shader._gl.program, "global");
    }
  }
  function uniformTextureArray(uni, uLoc, shader) {
    let array = shader._gl.texArray || [];
    array.length = 0;
    shader._gl.texArray = array;
    for (let index = 0; index < uni.value.length; index++) {
      array.push(shader._gl.texIndex);
      let texture = uni.value[index];
      if (texture.loaded === false) {
        texture = Utils3D.getEmptyTexture();
      }
      if (texture._gl === undefined || texture.needsReupload) {
        Texture.renderer.upload(texture);
      }
      _gl.activeTexture(_gl["TEXTURE" + shader._gl.texIndex++]);
      _gl.bindTexture(_gl.TEXTURE_2D, texture._gl);
    }
    _gl.uniform1iv(uLoc, array);
  }
  this.upload = function (shader) {
    if (PROFILER && OptimizationProfiler.active) {
      OptimizationProfiler.setupShader(shader);
    }
    if (!shader._gl) {
      shader._gl = {};
      let key = `${shader.vsName}_${shader.fsName}_${shader.customCompile}`;
      let cached = _pool[key];
      if (cached) {
        shader._gl.program = cached.program;
        shader._gl._id = cached.id;
        shader.onBeforePrecompilePromise.resolve();
        cached.count++;
        if (Hydra.LOCAL) {
          _pool[key].references.push(shader);
        }
      } else {
        shader._gl.program = createProgram(shader);
        shader._gl._id = _programID++;
        _pool[key] = {
          count: 1,
          program: shader._gl.program,
          id: shader._gl._id
        };
        Shader.registerPreProcess(shader);
        if (Hydra.LOCAL) {
          _pool[key].references = [shader];
        }
      }
    }
    setupShaders(shader);
    if (shader.ubo) {
      shader.ubo.upload();
    }
    if (Renderer.type != Renderer.WEBGL1 || !FXLayer.exists) {
      shader.vertexShader = shader.fragmentShader = "";
    }
  };
  this.findCachedProgram = function (shader) {
    let key = `${shader.vsName}_${shader.fsName}_${shader.customCompile}`;
    let cached = _pool[key];
    return !!cached && (shader._gl = {}, shader._gl.program = cached.program, shader._gl._id = cached.id, shader.onBeforePrecompilePromise.resolve(), _uboCache[shader.UILPrefix] && (shader.ubo = shader.UILPrefix), cached.count++, Hydra.LOCAL && _pool[key].references.push(shader), true);
  };
  this.draw = function (shader) {
    if (shader._gl === undefined) {
      this.upload(shader);
    }
    if (WEBGL2 && RenderMonitor.active && !shader.renderTimeQuery) {
      shader.renderTimeQuery = RenderMonitor.createQuery(_gl, shader);
    }
    if (WEBGL2 && RenderMonitor.active) {
      shader.renderTimeQuery?.beginTest?.();
    }
    shader._gl.texIndex = 0;
    if (shader._gl.program != _cached.program) {
      _gl.useProgram(shader._gl.program);
      _cached.program = shader._gl.program;
    }
    if (shader.ubo) {
      shader.ubo.bind(shader._gl.program, "ubo");
    }
    if (shader.uboLight) {
      Lighting.bindUBO(shader._gl.program);
    }
    for (let index = shader._uniformKeys.length - 1; index > -1; index--) {
      let key = shader._uniformKeys[index];
      let uni = shader._uniformValues[index];
      if (!uni) {
        continue;
      }
      let uLoc = shader._gl[key];
      if (uLoc === undefined) {
        setupShaders(shader);
        uLoc = shader._gl[key];
      }
      if (uLoc !== null && uLoc !== -1 && uLoc !== "U") {
        if (uni.value === null) {
          uni.value = Utils3D.getEmptyTexture();
        }
        if (Hydra.LOCAL && uni.value === undefined) {
          throw `Uniform ${key} value is undefined. | ${shader.vsName} ${shader.fsName}`;
        }
        uni.type ||= typeof (uniform = uni).type == "string" ? uniform.type : typeof uniform.value == "boolean" ? "b" : uniform.value === null || uniform.value instanceof Texture || uniform.value.texture || uniform.value.rt && uniform.value.rt.texture ? "t" : uniform.value instanceof Vector2 ? "v2" : uniform.value instanceof Vector3 || uniform.value instanceof Vector3D ? "v3" : uniform.value instanceof Vector4 ? "v4" : uniform.value instanceof Matrix4 ? "m4" : uniform.value instanceof Matrix3 ? "m3" : uniform.value instanceof Color ? "c" : uniform.value instanceof Quaternion ? "q" : Array.isArray(uniform.value) && uniform.value[0] instanceof Texture ? "tv" : "f";
        switch (uni.type) {
          case "f":
            _gl.uniform1f(uLoc, uni.value);
            break;
          case "i":
            _gl.uniform1i(uLoc, Math.floor(uni.value));
            break;
          case "b":
            _gl.uniform1i(uLoc, uni.value);
            break;
          case "v2":
            _gl.uniform2f(uLoc, uni.value.x, uni.value.y);
            break;
          case "v3":
            _gl.uniform3f(uLoc, uni.value.x, uni.value.y, uni.value.z);
            break;
          case "c":
            _gl.uniform3f(uLoc, uni.value.r, uni.value.g, uni.value.b);
            break;
          case "q":
          case "v4":
            _gl.uniform4f(uLoc, uni.value.x, uni.value.y, uni.value.z, uni.value.w);
            break;
          case "v3v":
            _gl.uniform3fv(uLoc, toTypedArray(uni));
            break;
          case "v4v":
            _gl.uniform4fv(uLoc, toTypedArray(uni));
            break;
          case "v2v":
            _gl.uniform2fv(uLoc, toTypedArray(uni));
            break;
          case "fv":
            _gl.uniform1fv(uLoc, toTypedArray(uni));
            break;
          case "m4":
            _gl.uniformMatrix4fv(uLoc, false, uni.value.elements);
            break;
          case "m3":
            _gl.uniformMatrix3fv(uLoc, false, uni.value.elements);
            break;
          case "tv":
            uniformTextureArray(uni, uLoc, shader);
            break;
          case "t":
            let texture = uni.value;
            if (!texture.isTexture) {
              if (uni.value.rt) {
                texture = uni.value.rt.overrideTexture || uni.value.rt.texture;
              }
              if (uni.value.texture) {
                texture = uni.value.texture;
              }
            }
            if (texture.loaded === false) {
              texture = Utils3D.getEmptyTexture();
            }
            let texIndex = shader._gl.texIndex++;
            if (uni.value.vrRT) {
              shader._gl.vrRT = true;
              uni.value._glTexIndex = texIndex;
            }
            Texture.renderer.draw(texture, uLoc, key, texIndex);
        }
      }
    }
    var uniform;
    if (!shader.glCustomState) {
      if (shader.polygonOffset) {
        let key = shader.polygonOffsetFactor + "_" + shader.polygonOffsetUnits;
        if (_cached.polygonOffset != key) {
          _gl.enable(_gl.POLYGON_OFFSET_FILL);
          _gl.polygonOffset(shader.polygonOffsetFactor, shader.polygonOffsetUnits);
        }
        _cached.polygonOffset = key;
      } else {
        if (_cached.polygonOffset) {
          _gl.disable(_gl.POLYGON_OFFSET_FILL);
        }
        _cached.polygonOffset = false;
      }
      if (shader.transparent || shader.opacity) {
        if (!_cached.transparent) {
          _gl.enable(_gl.BLEND);
        }
        _cached.transparent = true;
      } else {
        if (_cached.transparent) {
          _gl.disable(_gl.BLEND);
        }
        _cached.transparent = false;
      }
      if (_cached.blending != shader.blending) {
        switch (shader.blending) {
          case Shader.ADDITIVE_BLENDING:
            _gl.blendEquation(_gl.FUNC_ADD);
            _gl.blendFunc(_gl.SRC_ALPHA, _gl.ONE);
            break;
          case Shader.PREMULTIPLIED_ALPHA_BLENDING:
            _gl.blendEquation(_gl.FUNC_ADD);
            _gl.blendFunc(_gl.ONE, _gl.ONE_MINUS_SRC_ALPHA);
            break;
          case Shader.REVERSE_PREMULTIPLIED_ALPHA_BLENDING:
            _gl.blendEquation(_gl.FUNC_ADD);
            _gl.blendFunc(_gl.ONE_MINUS_DST_ALPHA, _gl.ONE);
            break;
          case Shader.ADDITIVE_COLOR_ALPHA:
            _gl.blendEquation(_gl.FUNC_ADD);
            _gl.blendFunc(_gl.ONE, _gl.ONE);
            break;
          case Shader.MAX:
            _gl.blendEquation(WEBGL2 ? _gl.MAX : Renderer.extensions.minMax.MAX_EXT);
            _gl.blendFunc(_gl.ONE, _gl.ONE);
            break;
          case Shader.MIN:
            _gl.blendEquation(WEBGL2 ? _gl.MIN : Renderer.extensions.minMax.MIN_EXT);
            _gl.blendFunc(_gl.ONE, _gl.ONE);
            break;
          default:
            _gl.blendEquationSeparate(_gl.FUNC_ADD, _gl.FUNC_ADD);
            _gl.blendFuncSeparate(_gl.SRC_ALPHA, _gl.ONE_MINUS_SRC_ALPHA, _gl.ONE, _gl.ONE_MINUS_SRC_ALPHA);
        }
        _cached.blending = shader.blending;
      }
      if (shader.depthTest) {
        if (!_cached.depthTest) {
          _gl.enable(_gl.DEPTH_TEST);
        }
        _cached.depthTest = true;
      } else {
        if (_cached.depthTest) {
          _gl.disable(_gl.DEPTH_TEST);
        }
        _cached.depthTest = false;
      }
      let depthFunc = _gl[DEPTH_FUNC_KEYS[shader.depthFunc || Shader.DEPTH_FUNC_LESS]];
      if (_cached.depthFunc !== depthFunc) {
        _gl.depthFunc(depthFunc);
        _cached.depthFunc = depthFunc;
      }
      if (shader.stencilTest) {
        if (!_cached.stencilTest) {
          _gl.enable(_gl.STENCIL_TEST);
        }
        _cached.stencilTest = true;
        if (shader.stencilMask) {
          _gl.stencilFunc(_gl.ALWAYS, 1, 255);
          _gl.stencilOp(_gl.KEEP, _gl.KEEP, _gl.REPLACE);
          _gl.stencilMask(255);
          _gl.colorMask(false, false, false, false);
          _gl.disable(_gl.DEPTH_TEST);
        } else {
          _gl.colorMask(true, true, true, true);
          _gl.enable(_gl.DEPTH_TEST);
          let mode = "inside";
          _gl.stencilFunc(mode == "inside" ? _gl.EQUAL : _gl.NOTEQUAL, 1, 255);
          _gl.stencilOp(_gl.KEEP, _gl.KEEP, _gl.KEEP);
        }
      } else {
        if (_cached.stencilTest) {
          _gl.disable(_gl.STENCIL_TEST);
        }
        _cached.stencilTest = false;
      }
      switch (shader.side) {
        case Shader.BACK_SIDE:
          if (_cached.side != Shader.BACK_SIDE) {
            _gl.enable(_gl.CULL_FACE);
            _gl.cullFace(_gl.FRONT);
            _cached.side = Shader.BACK_SIDE;
          }
          break;
        case Shader.DOUBLE_SIDE:
          if (_cached.side != Shader.DOUBLE_SIDE) {
            _gl.disable(_gl.CULL_FACE);
            _cached.side = Shader.DOUBLE_SIDE;
          }
          break;
        default:
          if (_cached.side != Shader.FRONT_SIDE) {
            _gl.enable(_gl.CULL_FACE);
            _gl.cullFace(_gl.BACK);
            _cached.side = Shader.FRONT_SIDE;
          }
      }
      if (_cached.depthMask != shader.depthWrite) {
        _gl.depthMask(!!shader.depthWrite);
        _cached.depthMask = shader.depthWrite;
      }
      if (shader.colorMask && shader.colorMask.push) {
        _gl.colorMask(shader.colorMask[0] || false, shader.colorMask[1] || false, shader.colorMask[2] || false, shader.colorMask[3] || false);
      } else {
        switch (shader.colorMask) {
          case Shader.COLOR_MASK_NONE:
            if (_cached.colorMask != shader.colorMask) {
              _gl.colorMask(true, true, true, true);
              _cached.colorMask = shader.colorMask;
            }
            break;
          case Shader.COLOR_MASK_RGB:
            if (_cached.colorMask != shader.colorMask) {
              _gl.colorMask(false, false, false, true);
              _cached.colorMask = shader.colorMask;
            }
            break;
          case Shader.COLOR_MASK_RGBA:
            if (_cached.colorMask != shader.colorMask) {
              _gl.colorMask(false, false, false, false);
              _cached.colorMask = shader.colorMask;
            }
        }
      }
    }
    if (shader.customState) {
      for (let index = 0; index < shader.customState.length; index++) {
        let obj = shader.customState[index];
        _gl[obj.fn].apply(_gl, obj.params);
      }
    }
  };
  this.destroy = function (shader) {
    delete shader._gl;
    if (shader.ubo) {
      shader.ubo.destroy();
    }
  };
  this.appendUniform = function (shader, key, value, hint) {
    let loc = shader._gl[key];
    if (loc === undefined) {
      loc = loc = _gl.getUniformLocation(shader._gl.program, key);
    }
    if (loc !== null) {
      if (value.isMatrix4) {
        _gl.uniformMatrix4fv(loc, false, value.elements);
      } else if (value.isMatrix3) {
        _gl.uniformMatrix3fv(loc, false, value.elements);
      } else if (value.isVector4) {
        _gl.uniform4f(loc, value.x, value.y, value.z, value.w);
      } else if (value.isQuaternion) {
        _gl.uniform4f(loc, value.x, value.y, value.z, value.w);
      } else if (value.isVector3) {
        _gl.uniform3f(loc, value.x, value.y, value.z);
      } else if (value.isVector2) {
        _gl.uniform2f(loc, value.x, value.y);
      } else if (value instanceof Float32Array) {
        switch (hint) {
          case "matrix":
            _gl.uniformMatrix4fv(loc, false, value);
            break;
          case "float":
            _gl.uniform1fv(loc, value);
            break;
          case "vec3":
            _gl.uniform3fv(loc, value);
        }
      } else if (Array.isArray(value)) {
        let array = shader._gl.texArray || [];
        array.length = 0;
        shader._gl.texArray = array;
        for (let index = 0; index < value.length; index++) {
          array.push(shader._gl.texIndex);
          _gl.activeTexture(_gl["TEXTURE" + shader._gl.texIndex++]);
          _gl.bindTexture(_gl.TEXTURE_2D, value[index]._gl);
        }
        _gl.uniform1iv(loc, array);
      } else {
        _gl.uniform1f(loc, value);
      }
    }
  };
  this.resetState = function () {
    if (!_cached.depthMask) {
      _gl.depthMask(true);
      _cached.depthMask = true;
    }
    if (!_cached.depthTest) {
      _gl.enable(_gl.DEPTH_TEST);
    }
    _cached.depthTest = true;
    if (_cached.depthFunc !== _gl.LESS) {
      _gl.depthFunc(_gl.LESS);
    }
    _cached.depthFunc = _gl.LESS;
    if (_cached.colorMask != Shader.COLOR_MASK_NONE) {
      _gl.colorMask(true, true, true, true);
      _cached.colorMask = Shader.COLOR_MASK_NONE;
    }
    _cached.program = null;
  };
  this.clearState = function () {
    _cached = {};
  };
  this.hotReload = function (file) {
    file = file.split(".")[0].trim();
    for (let key in _pool) {
      if (key.includes(file) && !["|instance", "|Line3D", "|MergedLine"].find(part => key.includes(part))) {
        let obj = _pool[key];
        let rootShader = obj.references[0];
        for (let index = 0; index < obj.references.length; index++) {
          let shader = obj.references[index];
          if (index === 0) {
            shader.restoreFS = shader.restoreVS = null;
            shader.resetProgram();
            shader._gl = {};
            shader._gl.program = createProgram(shader);
            shader._gl._id = _programID++;
            obj.program = shader._gl.program;
            obj.id = shader._gl._id;
          } else {
            shader.destroy();
            shader.restoreFS = rootShader.restoreFS;
            shader.restoreVS = rootShader.restoreVS;
            shader.vertexShader = rootShader.vertexShader;
            shader.fragmentShader = rootShader.fragmentShader;
            shader._gl = {};
            shader._gl.program = obj.program;
            shader._gl._id = obj.id;
          }
          setupShaders(rootShader);
        }
      }
    }
  };
  this.hotReloadClearProgram = function (id) {
    for (let key in _pool) {
      if (key.includes(id)) {
        delete _pool[key];
      }
    }
  };
});
Class(function TextureRendererWebGL(_gl) {
  const _this = this;
  var _state = {};
  const FLOAT_DATA = new Float32Array([0, 0, 0, 0]);
  const UINT_DATA = new Uint32Array([0, 0, 0, 0]);
  const INT_DATA = new Int32Array([0, 0, 0, 0]);
  const DATA = new Uint8Array([0, 0, 0, 0]);
  const {
    getFormat: getFormat,
    getProperty: getProperty,
    getType: getType,
    getFloatParams: getFloatParams,
    getInternalFormat: getInternalFormat
  } = require("GLTypes");
  function setTextureParams(texture, textureType = _gl.TEXTURE_2D) {
    let format = getFormat(texture);
    let internalFormat = getInternalFormat(texture);
    let type = getType(texture);
    let data = DATA;
    switch (texture.type) {
      case Texture.FLOAT:
        data = FLOAT_DATA;
        break;
      case Texture.UNSIGNED_INTEGER:
        data = UINT_DATA;
        break;
      case Texture.INTEGER:
        data = INT_DATA;
        break;
      case Texture.HALF_FLOAT:
        data = null;
    }
    if (textureType == _gl.TEXTURE_2D && !texture.compressed) {
      _gl.texImage2D(textureType, 0, internalFormat, 1, 1, 0, format, type, data);
    }
    _gl.texParameteri(textureType, _gl.TEXTURE_WRAP_S, getProperty(texture.wrapS));
    _gl.texParameteri(textureType, _gl.TEXTURE_WRAP_T, getProperty(texture.wrapT));
    _gl.texParameteri(textureType, _gl.TEXTURE_MAG_FILTER, getProperty(texture.magFilter));
    _gl.texParameteri(textureType, _gl.TEXTURE_MIN_FILTER, getProperty(texture.minFilter));
    if (texture.data || texture.format != Texture.RGBAFormat) {
      if (_state.premultiply == 1) {
        _gl.pixelStorei(_gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
        _state.premultiply = false;
      }
    } else if (texture.premultiplyAlpha === false) {
      _gl.pixelStorei(_gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      _state.premultiply = false;
    } else {
      _gl.pixelStorei(_gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      _state.premultiply = true;
    }
    if (texture.anisotropy > 1) {
      _gl.texParameterf(textureType, Renderer.extensions.anisotropy.TEXTURE_MAX_ANISOTROPY_EXT, texture.anisotropy);
    }
  }
  function updateDynamic(texture) {
    if (texture.isDataTexture) {
      if (texture.flipY === true) {
        if (!_state.flipY) {
          _gl.pixelStorei(_gl.UNPACK_FLIP_Y_WEBGL, true);
          _state.flipY = true;
        }
      } else if (_state.flipY) {
        _gl.pixelStorei(_gl.UNPACK_FLIP_Y_WEBGL, false);
        _state.flipY = false;
      }
      if (_state.premultiply) {
        _gl.pixelStorei(_gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
        _state.premultiply = false;
      }
      if (!texture.glFormat) {
        let {
          internalformat: internalformat,
          format: format,
          type: type
        } = getFloatParams(texture);
        texture.iformat = internalformat;
        texture.glFormat = format;
        texture.glType = type;
      }
      _gl.texSubImage2D(_gl.TEXTURE_2D, 0, 0, 0, texture.width, texture.height, texture.glFormat, texture.glType, texture.data);
    } else {
      if (!_state.flipY) {
        _gl.pixelStorei(_gl.UNPACK_FLIP_Y_WEBGL, true);
        _state.flipY = true;
      }
      if (texture.format == Texture.RGBAFormat) {
        if (texture.premultiplyAlpha === false) {
          _gl.pixelStorei(_gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
          _state.premultiply = false;
        } else {
          _gl.pixelStorei(_gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
          _state.premultiply = true;
        }
      } else if (_state.premultiply) {
        _gl.pixelStorei(_gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
        _state.premultiply = false;
      }
      texture.glFormat ||= getFormat(texture);
      try {
        _gl.texImage2D(_gl.TEXTURE_2D, 0, texture.glFormat, texture.glFormat, getType(texture), texture.image);
      } catch (error) {}
    }
  }
  this.draw = function (texture, loc, key, id) {
    if (texture._gl === undefined || texture.needsReupload) {
      this.upload(texture);
    }
    _gl.activeTexture(_gl[`TEXTURE${id}`]);
    if (texture.cube) {
      _gl.bindTexture(_gl.TEXTURE_CUBE_MAP, texture._gl);
    } else if (texture.isTexture3D) {
      _gl.bindTexture(_gl.TEXTURE_3D, texture._gl);
    } else {
      let texType = texture.EXT_OES ? _gl.TEXTURE_EXTERNAL_OES : _gl.TEXTURE_2D;
      _gl.bindTexture(texType, texture._gl);
    }
    _gl.uniform1i(loc, id);
    if (texture.dynamic || texture.needsUpdate) {
      updateDynamic(texture);
    }
    texture.needsUpdate = false;
  };
  this.upload = function (texture) {
    if (texture._gl && !texture.needsReupload && !texture.needsUpdate) {
      return;
    }
    let format = getFormat(texture);
    if (Utils.query("debugUpload")) {
      console.log("?debugUpload – upload texture", texture);
    }
    if (texture.cube) {
      if (texture.compressed) {
        if (texture.cube.length !== 1) {
          throw "Compressed cube texture requires 1 file with 6 faces";
        }
      } else if (texture.cube.length !== 6) {
        throw "Cube texture requires 6 images";
      }
      return function uploadCube(texture) {
        if (texture._gl === undefined) {
          texture._gl = _gl.createTexture();
          _gl.bindTexture(_gl.TEXTURE_CUBE_MAP, texture._gl);
          let needsFlipY = texture.flipY === true;
          if (needsFlipY !== !!_state.flipY) {
            _gl.pixelStorei(_gl.UNPACK_FLIP_Y_WEBGL, needsFlipY);
            _state.flipY = needsFlipY;
          }
          setTextureParams(texture, _gl.TEXTURE_CUBE_MAP);
        }
        let format = getFormat(texture);
        if (texture.compressed) {
          let image = texture.cube[0];
          for (let index = 0; index < image.compressedData.length; index++) {
            let size = image.sizes[index];
            let data = image.compressedData[index];
            let faceLength = data.length / 6;
            for (let j = 0; j < 6; j++) {
              if (image.uncompressed) {
                let view = new Uint8Array(data.buffer, j * faceLength, faceLength);
                _gl.texImage2D(_gl.TEXTURE_CUBE_MAP_POSITIVE_X + j, index, _gl.RGBA, size.width, size.height, 0, _gl.RGBA, _gl.UNSIGNED_BYTE, view);
              } else {
                let view = new DataView(data.buffer, j * faceLength, faceLength);
                _gl.compressedTexImage2D(_gl.TEXTURE_CUBE_MAP_POSITIVE_X + j, index, image.gliFormat, size.width || size, size.height || size, 0, view);
              }
            }
          }
        } else {
          for (let index = 0; index < 6; index++) {
            _gl.texImage2D(_gl.TEXTURE_CUBE_MAP_POSITIVE_X + index, 0, format, format, getType(texture), texture.cube[index]);
          }
          _gl.generateMipmap(_gl.TEXTURE_CUBE_MAP);
        }
        texture.needsUpdate = texture.needsReupload = false;
        if (texture.onUpdate) {
          texture.onUpdate();
        }
      }(texture);
    }
    if (texture.isTexture3D) {
      return function uploadTexture3D(texture) {
        if (texture._gl === undefined) {
          let format = getFormat(texture);
          let internalFormat = getInternalFormat(texture);
          let type = getType(texture);
          texture._gl = _gl.createTexture();
          _gl.bindTexture(_gl.TEXTURE_3D, texture._gl);
          _gl.pixelStorei(_gl.UNPACK_FLIP_Y_WEBGL, false);
          _gl.pixelStorei(_gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
          _gl.texParameteri(_gl.TEXTURE_3D, _gl.TEXTURE_WRAP_S, getProperty(texture.wrapS));
          _gl.texParameteri(_gl.TEXTURE_3D, _gl.TEXTURE_WRAP_T, getProperty(texture.wrapT));
          _gl.texParameteri(_gl.TEXTURE_3D, _gl.TEXTURE_WRAP_R, getProperty(texture.wrapR));
          _gl.texParameteri(_gl.TEXTURE_3D, _gl.TEXTURE_MAG_FILTER, getProperty(texture.magFilter));
          _gl.texParameteri(_gl.TEXTURE_3D, _gl.TEXTURE_MIN_FILTER, getProperty(texture.minFilter));
          _gl.texImage3D(_gl.TEXTURE_3D, 0, internalFormat, texture.width, texture.height, texture.depth, 0, format, type, texture.image);
          texture.needsUpdate = texture.needsReupload = false;
          if (texture.onUpdate) {
            texture.onUpdate();
          }
        }
      }(texture);
    }
    let texType = texture.EXT_OES ? _gl.TEXTURE_EXTERNAL_OES : _gl.TEXTURE_2D;
    if (texture._gl === undefined) {
      texture._gl = _gl.createTexture();
      RenderCount.add("texture");
      _gl.bindTexture(texType, texture._gl);
      setTextureParams(texture, texType);
    } else {
      _gl.bindTexture(texType, texture._gl);
    }
    if (texture.isDataTexture || texture.type && texture.type.includes("float")) {
      if (texture.flipY === true) {
        if (!_state.flipY) {
          _gl.pixelStorei(_gl.UNPACK_FLIP_Y_WEBGL, true);
          _state.flipY = true;
        }
      } else if (_state.flipY) {
        _gl.pixelStorei(_gl.UNPACK_FLIP_Y_WEBGL, false);
        _state.flipY = false;
      }
      _gl.pixelStorei(_gl.UNPACK_ALIGNMENT, 1);
      let {
        internalformat: internalformat,
        format: format,
        type: type
      } = getFloatParams(texture);
      if (Device.system.browser === "ie") {
        try {
          _gl.texImage2D(_gl.TEXTURE_2D, 0, internalformat, texture.width, texture.height, 0, format, type, texture.distributeTextureData ? null : texture.data);
        } catch (error) {
          console.log(error);
        }
      } else {
        _gl.texImage2D(_gl.TEXTURE_2D, 0, internalformat, texture.width, texture.height, 0, format, type, texture.distributeTextureData ? null : texture.data);
      }
      if (texture.destroyDataAfterUpload) {
        texture.data = null;
        delete texture.data;
        texture.onDataDestroyed?.();
      }
    } else {
      let needsFlipY = !texture.compressed && texture.flipY !== false;
      if (needsFlipY !== !!_state.flipY) {
        _gl.pixelStorei(_gl.UNPACK_FLIP_Y_WEBGL, needsFlipY);
        _state.flipY = needsFlipY;
      }
      if (texture.image && texture.compressed) {
        let data = texture.image.compressedData;
        for (let index = 0; index < data.length; index++) {
          let size = texture.image.sizes[index];
          if (texture.image.uncompressed) {
            _gl.texImage2D(_gl.TEXTURE_2D, index, _gl.RGBA, size.width, size.height, 0, _gl.RGBA, _gl.UNSIGNED_BYTE, data[index]);
          } else {
            _gl.compressedTexImage2D(_gl.TEXTURE_2D, index, texture.image.gliFormat, size.width || size, size.height || size, 0, data[index]);
          }
        }
        data.length = 0;
      } else if (texture.image && !(texture.image instanceof HTMLVideoElement)) {
        try {
          _gl.texImage2D(_gl.TEXTURE_2D, 0, format, format, getType(texture), texture.image);
        } catch (error) {
          console.log("error loading texture", error, texture.image);
        }
      }
      if (!texture.distributeTextureData) {
        RenderCount.add("tex_upload", texture);
      }
    }
    if ((texture.image || texture.data) && texture.generateMipmaps && !texture.compressed) {
      _gl.generateMipmap(_gl.TEXTURE_2D);
    }
    texture.needsUpdate = texture.needsReupload = false;
    if (texture.onUpdate) {
      texture.onUpdate();
    }
  };
  this.manualUpdateDynamic = function (texture) {
    if (texture._gl === undefined || texture.needsReupload) {
      this.upload(texture);
    }
    _gl.bindTexture(_gl.TEXTURE_2D, texture._gl);
    updateDynamic(texture);
  };
  this.uploadAsync = function (texture) {
    let {
      format: format,
      type: type
    } = getFloatParams(texture);
    if (texture._uploadAsyncPromise) {
      return texture._uploadAsyncPromise;
    }
    texture._uploadAsyncPromise = Promise.create();
    RenderCount.add("tex_uploadAsync", texture);
    if (!texture._gl) {
      texture.distributeTextureData = true;
      _this.upload(texture);
    }
    let pixelsPerChunk = texture.height / 4;
    let dataPerChunk = texture.data.length / 4;
    let i = 0;
    let worker = new Render.Worker(function workerUploadAsync() {
      let pixelOffset = pixelsPerChunk * i;
      let dataOffset = dataPerChunk * i;
      let subarray = texture.data.subarray(dataOffset, dataOffset + dataPerChunk);
      if (texture.flipY === true) {
        if (!_state.flipY) {
          _gl.pixelStorei(_gl.UNPACK_FLIP_Y_WEBGL, true);
          _state.flipY = true;
        }
      } else if (_state.flipY) {
        _gl.pixelStorei(_gl.UNPACK_FLIP_Y_WEBGL, false);
        _state.flipY = false;
      }
      _gl.bindTexture(_gl.TEXTURE_2D, texture._gl);
      _gl.texSubImage2D(_gl.TEXTURE_2D, 0, 0, pixelOffset, texture.width, pixelsPerChunk, format, type, subarray);
      _gl.bindTexture(_gl.TEXTURE_2D, null);
      if (++i == 4) {
        worker.stop();
        texture._uploadAsyncPromise.resolve();
      }
    });
    return texture._uploadAsyncPromise;
  };
  this.destroy = function (texture) {
    if (texture._gl) {
      _gl.deleteTexture(texture._gl);
      RenderCount.remove("texture");
      RenderCount.add("tex_destroy", texture);
    }
    if (texture.data) {
      texture.data = null;
      delete texture.data;
    }
    delete texture._gl;
  };
});
class RenderTarget {
  constructor(width, height, options = {}) {
    this.width = width;
    this.height = height;
    this.options = options;
    this.viewport = new Vector2(0, 0);
    if (options.minFilter === undefined) {
      options.minFilter = Texture.LINEAR;
    }
    this.stencil = typeof options.stencil == "boolean" && options.stencil;
    if (options.sharedRenderbuffer) {
      this.sharedRenderbuffer = true;
      this.clearDepth = typeof options.clearDepth != "boolean" || options.clearDepth;
      this._depthBuffer = options.sharedRenderbuffer.rt._depthBuffer;
    }
    this.texture = new Texture(null);
    this.texture.generateMipmaps = options.generateMipmaps;
    this.texture.rt = this;
    this.texture.width = width;
    this.texture.height = height;
    this.texture.minFilter = options.minFilter || Texture.LINEAR;
    this.texture.magFilter = options.magFilter || Texture.LINEAR;
    this.texture.wrapS = options.wrapS || Texture.CLAMP_TO_EDGE;
    this.texture.wrapT = options.wrapT || Texture.CLAMP_TO_EDGE;
    this.texture.format = options.format || Texture.RGBFormat;
    if (options.type) {
      this.texture.type = options.type;
    }
    if (options.multisample && (Renderer.type ? Renderer.type == Renderer.WEBGL2 : Device.graphics.webgl.webgl2)) {
      options.multisample = false;
      this.multisample = true;
      this._rtMultisample = new RenderTarget(width, height, options);
      this._rtMultisample.internalMultisample = true;
      this._rtMultisample.parent = this;
      this._rtMultisample._samplesAmount = options.samplesAmount === undefined ? 100 : options.samplesAmount;
    }
    this.isRT = true;
  }
  setSize(width, height) {
    this.width = width;
    this.height = height;
    this.texture.width = width;
    this.texture.height = height;
    this.viewport.set(0, 0);
    RenderTarget.renderer.resize(this);
    if (!!this.multisample && (this._rtMultisample.width !== width || this._rtMultisample.height !== height)) {
      this._rtMultisample.destroy();
      this._rtMultisample = new RenderTarget(width, height, this.options);
      this._rtMultisample.internalMultisample = true;
      this._rtMultisample.parent = this;
      this._rtMultisample._samplesAmount = this.options.samplesAmount === undefined ? 100 : this.options.samplesAmount;
    }
  }
  clone() {
    return new RenderTarget(this.width, this.height, {
      ...this.options
    }).copy(this);
  }
  copy(source) {
    this.width = source.width;
    this.height = source.height;
    let options = {
      ...this.options
    };
    this.options = options;
    this.viewport.copy(source.viewport);
    this.stencil = source.stencil;
    if (source.sharedRenderbuffer) {
      this.sharedRenderbuffer = true;
      this.clearDepth = source.clearDepth;
      this._depthBuffer = source._depthBuffer;
    }
    this.texture = source.texture.clone();
    if (source.multisample) {
      options.multisample = false;
      this.multisample = true;
      this._rtMultisample = new RenderTarget(this.width, this.height, options);
      this._rtMultisample.internalMultisample = true;
      this._rtMultisample.parent = this;
      this._rtMultisample._samplesAmount = source._rtMultisample._samplesAmount;
    }
    return this;
  }
  createDepthTexture() {
    this.depth = new Texture(null);
    this.depth.generateMipmaps = false;
    this.depth.minFilter = Texture.NEAREST;
    this.depth.magFilter = Texture.NEAREST;
    this.depth.wrapS = Texture.CLAMP_TO_EDGE;
    this.depth.wrapT = Texture.CLAMP_TO_EDGE;
    if (this._gl) {
      RenderTarget.renderer.destroy(this);
    }
    return this.depth;
  }
  destroy() {
    RenderTarget.renderer.destroy(this);
  }
  upload() {
    if (!this._gl) {
      RenderTarget.renderer.upload(this);
    }
    if (this._rtMultisample) {
      this._rtMultisample.upload();
    }
  }
}
class MultiRenderTarget extends RenderTarget {
  constructor(width, height, options = {}) {
    super(width, height, options);
    this.multi = true;
    this.attachments = [this.texture];
  }
}
class CubeRenderTarget extends RenderTarget {
  constructor(width, height, options = {}) {
    super(width, height, options);
    this.activeFace = 0;
    this.cube = true;
  }
}
Class(function Shader(_vertexShader, _fragmentShader, _params, _onBeforeBuild, _postfix) {
  if (typeof _vertexShader == "object") {
    _fragmentShader = _vertexShader.uniforms;
    _vertexShader = _vertexShader.name;
  }
  const _this = this;
  this.uniforms = Shader.createUniforms(this);
  this.side = Shader.FRONT_SIDE;
  this.blending = Shader.NORMAL_BLENDING;
  this.colorMask = Shader.COLOR_MASK_NONE;
  this.polygonOffset = false;
  this.polygonOffsetFactor = 0;
  this.polygonOffsetUnits = 1;
  this.depthTest = true;
  this.depthWrite = true;
  this.ssReflections = _params?.ssReflections || false;
  this.depthFunc = Shader.DEPTH_FUNC_LESS;
  this.stencilTest = false;
  this.stencilMask = false;
  this.wireframe = false;
  this.transparent = false;
  this.visible = true;
  this.persists = false;
  this.precision = "high";
  this.customCompile = _params?.customCompile || "";
  this.onBeforePrecompilePromise = Promise.create();
  if (typeof _fragmentShader != "string") {
    _params = _fragmentShader;
    _fragmentShader = _vertexShader;
  }
  _params = _params || {};
  _this.vsParam = _vertexShader;
  _this.fsParam = _fragmentShader;
  _this.params = _params;
  _this.onBeforeBuild = _onBeforeBuild;
  _this.vsName = _vertexShader;
  _this.fsName = (_fragmentShader || _vertexShader) + (_postfix || "");
  if (_params.vsName) {
    _this.vsName = _params.vsName;
    delete _params.vsName;
  }
  if (_params.precision) {
    _this.precision = _params.precision;
  }
  if (_params.receiveShadow) {
    _this.receiveLight = true;
    if (World.RENDERER.shadows) {
      _this.precision = "high";
    }
  }
  let vs = _vertexShader;
  let fs = _fragmentShader;
  if (_params.uilFrom) {
    vs = _params.uilFrom;
    fs = _params.uilFrom;
    delete _params.uilFrom;
  }
  _this.UILPrefix = _params.UILPrefix || `${vs}/${fs}/${_params.unique ? _params.unique + "/" : ""}`;
  Shader.parseParams(_params, _this);
  if (!Shader.renderer.findCachedProgram(_this) && !Shader.hasAlreadyPreProcessed(_this)) {
    Shader.runPreProcess(_this);
  }
}, _ => {
  function getLightingCode(_this) {
    if (!_this.receiveShadow && Shader.shouldReceiveShadow(_this)) {
      _this.receiveShadow = true;
    }
    if (!_this.receiveLight || _this.isShadow) {
      return "";
    }
    let numLights = Lighting.getLighting(_this).position.length / 4;
    if (numLights == 0) {
      return Lighting.getShadowUniforms(_this);
    } else {
      return [`#define NUM_LIGHTS ${numLights}`, "uniform lights {", `vec4 lightPos[${numLights}];`, `vec4 lightColor[${numLights}];`, `vec4 lightData[${numLights}];`, `vec4 lightData2[${numLights}];`, `vec4 lightData3[${numLights}];`, `vec4 lightProperties[${numLights}];`, "};"].join("\n") + Lighting.getShadowUniforms(_this);
    }
  }
  function setupssReflections(code, type, _this) {
    if (type == "vs") {
      if (!code.includes("vec3 pos = position;")) {
        throw `Shader ${_this.vsName} needs to have "vec3 pos = position;" in order for dynamic merging to work`;
      }
      let vsDeferred = "\n            vPosDeferred = modelViewMatrix * vec4(pos, 1.);\n            vNormalDeferred = normalMatrix * normal;\n            vST = uv;\n            ";
      let main = code.split("vec3 pos = position;");
      main[1] = "\n" + vsDeferred + main[1];
      code = main.join("vec3 pos = position;");
    }
    return code;
  }
  Shader.FRONT_SIDE = "shader_front_side";
  Shader.BACK_SIDE = "shader_back_side";
  Shader.DOUBLE_SIDE = "shader_double_side";
  Shader.DOUBLE_SIDE_TRANSPARENCY = "shader_double_side_trasparency";
  Shader.ADDITIVE_BLENDING = "shader_additive_blending";
  Shader.NORMAL_BLENDING = "shader_normal_blending";
  Shader.PREMULTIPLIED_ALPHA_BLENDING = "shader_premultiplied_alpha_blending";
  Shader.ADDITIVE_COLOR_ALPHA = "shader_additive_color_alpha";
  Shader.REVERSE_PREMULTIPLIED_ALPHA_BLENDING = "shader_reverse_premultiplied_alpha_blending";
  Shader.MAX = "shader_max";
  Shader.MIN = "shader_min";
  Shader.CUSTOM_DEPTH = "shader_custom_depth";
  Shader.COLOR_MASK_RGB = "shader_colormask_rgb";
  Shader.COLOR_MASK_RGBA = "shader_colormask_rgba";
  Shader.COLOR_MASK_NONE = "shader_colormask_none";
  Shader.DEPTH_FUNC_NEVER = "shader_depth_func_never";
  Shader.DEPTH_FUNC_LESS = "shader_depth_func_less";
  Shader.DEPTH_FUNC_EQUAL = "shader_depth_func_equal";
  Shader.DEPTH_FUNC_LEQUAL = "shader_depth_func_lequal";
  Shader.DEPTH_FUNC_GREATER = "shader_depth_func_greater";
  Shader.DEPTH_FUNC_NOTEQUAL = "shader_depth_func_notequal";
  Shader.DEPTH_FUNC_GEQUAL = "shader_depth_func_gequal";
  Shader.DEPTH_FUNC_ALWAYS = "shader_depth_func_always";
  Shader.parseParams = function (_params, _this) {
    for (let key in _params) {
      if (key == "receiveShadow") {
        _this.receiveShadow = _params[key];
      } else if (key == "receiveLight") {
        _this.receiveLight = _params[key];
      } else if (_params[key] && _params[key].value !== undefined) {
        if (window.UILStorage && UILStorage.hasData()) {
          _this.uniforms[key] = UILStorage.parse(_this.UILPrefix + key, _params[key].value) || _params[key];
          if (_params[key].ubo) {
            _this.uniforms[key].ubo = true;
          }
        } else {
          _this.uniforms[key] = _params[key];
        }
      } else {
        if (key == "unique") {
          continue;
        }
        _this[key] = _params[key];
      }
    }
  };
  Shader.runPreProcess = function (shader) {
    shader.vertexShader = Shader.process(Shaders.getShader(shader.vsParam + ".vs"), "vs", shader, shader.onBeforeBuild);
    shader.fragmentShader = Shader.process(Shaders.getShader(shader.fsParam + ".fs"), "fs", shader, shader.onBeforeBuild);
    if (shader.vertexShader.includes("//js") && !window[shader.vsName]) {
      let code = shader.vertexShader.split("\n");
      let adders = [];
      code.forEach(line => {
        if (line.includes("//js")) {
          let name = line.split(" ")[2].replace(";", "");
          let value = line.split("//js ")[1].replace(";", "");
          adders.push(obj => {
            obj[name] = {
              value: eval(value)
            };
          });
        } else if (line.includes("sampler2D")) {
          let name = line.split(" ")[2].replace(";", "");
          if (name.includes("sampler")) {
            return;
          }
          adders.push(obj => {
            obj[name] = {
              value: null
            };
            if (line.includes("repeat")) {
              obj[name].getTexture = Utils3D.getRepeatTexture;
            }
          });
        }
      });
      window[shader.vsName] = function (_mesh, _shader) {
        let uniforms = {};
        adders.forEach(addTo => addTo(uniforms));
        _shader.addUniforms(uniforms);
      };
    }
  };
  Shader.process = function (code, type, _this, _onBeforeBuild) {
    const WEBGL2 = Renderer.type == Renderer.WEBGL2;
    if (!code) {
      throw "No shader found! " + _this.vsName + " | " + _this.fsName;
    }
    const externalOES = code.includes("samplerExternalOES") && window.AURA && Device.system.os == "android";
    const standardDeriv = !WEBGL2 && code.includes(["fwidth", "dFdx", "dFdy"]);
    const drawBuffers = !WEBGL2 && code.includes(["gl_FragData", "#drawbuffer"]) && window.World && World.NUKE.useDrawBuffers;
    let levelOfDetail = !WEBGL2 && code.includes(["textureGrad", "textureProjGrad", "texture2DGrad", "textureCubeGrad", "texture2DProjGrad"]);
    if (!levelOfDetail && !WEBGL2 && type === "fs") {
      levelOfDetail = code.includes(["textureLod", "texture2DLod", "textureCubeLod", "texture2DProjLod"]);
    }
    const layoutsDefined = code.includes("layout") || _this.ssReflections;
    let header;
    header = type == "vs" ? ["#version 300 es", externalOES ? "#extension GL_OES_EGL_image_external_essl3 : require" : "", levelOfDetail ? "#extension GL_EXT_shader_texture_lod : enable" : "", `precision ${_this.precision}p float;`, `precision ${_this.precision}p int;`, WEBGL2 ? `precision ${_this.precision}p sampler3D;` : "", WEBGL2 ? `precision ${_this.precision}p usampler2D;` : "", WEBGL2 ? `precision ${_this.precision}p isampler2D;` : "", "attribute vec2 uv;", "attribute vec3 position;", "attribute vec3 normal;", "uniform mat3 normalMatrix;", "uniform mat4 modelMatrix;", "uniform mat4 modelViewMatrix;", "uniform global {", "mat4 projectionMatrix;", "mat4 viewMatrix;", "vec3 cameraPosition;", "vec4 cameraQuaternion;", "vec2 resolution;", "float time;", "float timeScale;", "};"].join("\n") : ["#version 300 es", externalOES ? "#extension GL_OES_EGL_image_external_essl3 : require" : "", standardDeriv ? "#extension GL_OES_standard_derivatives : enable" : "", drawBuffers ? "#extension GL_EXT_draw_buffers : require" : "", levelOfDetail ? "#extension GL_EXT_shader_texture_lod : enable" : "", `precision ${_this.precision}p float;`, `precision ${_this.precision}p int;`, WEBGL2 ? `precision ${_this.precision}p sampler3D;` : "", WEBGL2 ? `precision ${_this.precision}p usampler2D;` : "", WEBGL2 ? `precision ${_this.precision}p isampler2D;` : "", "uniform mat3 normalMatrix;", "uniform mat4 modelMatrix;", "uniform mat4 modelViewMatrix;", "uniform global {", "mat4 projectionMatrix;", "mat4 viewMatrix;", "vec3 cameraPosition;", "vec4 cameraQuaternion;", "vec2 resolution;", "float time;", "float timeScale;", "};", layoutsDefined ? "" : "out vec4 FragColor;"].join("\n");
    header += "\n__ACTIVE_THEORY_LIGHTS__\n\n";
    if (window.AURA) {
      header += "#define AURA\n";
    }
    if (_this.defines) {
      _this.defines.forEach(deltaTime => header += `#define ${deltaTime.toUpperCase()}\n`);
    }
    if (_onBeforeBuild) {
      code = _onBeforeBuild(code, type);
    }
    if (_this.ssReflections) {
      let GIVaryings = ["uniform float ssReflectivity;", "uniform float ssIORrefl;", "uniform float ssRougness;", "uniform float ssgiIntensity;", "uniform sampler2D tReflectivity;", "uniform sampler2D tRoughness;", "varying vec4 vPosDeferred;", "varying vec3 vNormalDeferred;", "varying vec2 vST;"].join("\n");
      header += GIVaryings;
    }
    let split = code.split("\n");
    for (let index = split.length - 1; index > -1; index--) {
      let line = split[index];
      if (line.includes("uniform sampler2D")) {
        let name = line.split("sampler2D ")[1].replace(";", "").trim();
        _this.uniforms[name] ||= {
          value: null
        };
      }
    }
    code = header + code;
    if (_this.ssReflections && type == "fs") {
      let buffersDeferred = "\n            float ssReflectionMap = texture(tReflectivity, vST).r;\n            float ssRougnessMap = texture(tRoughness, vST).r;\n            #drawbuffer PositionLayer gl_FragColor = vPosDeferred;\n            #drawbuffer NormalsLayer gl_FragColor = vec4(vNormalDeferred, 1.);\n            #drawbuffer ReflectivityLayer gl_FragColor = vec4(ssIORrefl, ssReflectivity * ssReflectionMap, ssRougness * ssRougnessMap, ssgiIntensity);\n            ";
      let main = code.split("main() {");
      main[1] = "\n" + buffersDeferred + main[1];
      code = main.join("main() {");
    }
    return code;
  };
  const prototype = Shader.prototype;
  prototype.copyUniformsTo = function (shader, linked, ignore) {
    for (let key in this.uniforms) {
      if (this.uniforms[key] !== undefined) {
        if (!ignore || !ignore.includes?.(key)) {
          shader.uniforms[key] = linked ? this.uniforms[key] : {
            type: this.uniforms[key].type,
            value: this.uniforms[key].value
          };
        }
      }
    }
  };
  prototype.replicateUniformsTo = function (shader) {
    shader.uniforms = this.uniforms;
    shader._uniformKeys = this._uniformKeys;
    shader._uniformValues = this._uniformValues;
  };
  prototype.addUniforms = function (uniforms) {
    if (uniforms.UILPrefix) {
      this.UILPrefix = uniforms.UILPrefix;
      delete uniforms.UILPrefix;
    }
    for (let key in uniforms) {
      if (!this.hotReloading || !this.uniforms[key]) {
        this.uniforms[key] = uniforms[key];
      }
    }
  };
  prototype.draw = function (mesh, geom) {
    if (this.receiveLight && !this.__lighting) {
      Lighting.getLighting(this);
    }
    Shader.renderer.draw(this, mesh, geom);
  };
  prototype.upload = function (mesh, geom) {
    if (!this.receiveShadow && Shader.shouldReceiveShadow(this)) {
      this.receiveShadow = true;
    }
    Shader.renderer.upload(this, mesh, geom);
    if (this.receiveShadow && !this.shadow) {
      Lighting.initShadowShader(this, mesh);
    }
  };
  prototype.destroy = function () {
    if (!this.persists) {
      Shader.renderer.destroy(this);
      if (this.shadow) {
        this.shadow.destroy();
      }
    }
    if (this.receiveLight) {
      Lighting.destroyShader(this);
    }
  };
  prototype.onBeforeCompile = function (code, type) {
    const WEBGL2 = Renderer.type == Renderer.WEBGL2;
    if ((code = code.trim())[code.length - 1] != "}") {
      code += "\n}";
    }
    let p = this.mesh;
    let scene = World.SCENE;
    while (p) {
      if (p instanceof Scene) {
        scene = p;
      }
      p = p._parent;
    }
    if (scene.nuke && scene.nuke.onBeforeShaderCompile) {
      scene.nuke.onBeforeShaderCompile(this.mesh);
    } else {
      this.onBeforePrecompilePromise.resolve();
    }
    if (this.receiveShadow) {
      this.receiveLight = true;
    }
    let varyings = [];
    let uniforms = [];
    if (this.ssReflections) {
      code = setupssReflections(code, type, this);
    }
    (code = code.split("\n")).forEach((line, index) => {
      if (type == "fs" && line.includes("#drawbuffer")) {
        if (line.includes("#drawbuffer Color")) {
          code[index] = line.replace("#drawbuffer Color", "");
        } else {
          code[index] = "";
        }
      }
      if (line.includes("varying")) {
        varyings.push(line.trim());
      }
      if (line.includes("uniform")) {
        uniforms.push(line.trim());
      }
    });
    code = code.join("\n");
    const process = function (array) {
      let replace;
      let counts = [];
      array.forEach(value => {
        let count = 0;
        array.forEach(v2 => {
          if (value == v2) {
            count++;
          }
        });
        if (count > 1) {
          replace ||= [];
          if (!replace.includes(value)) {
            replace.push(value);
            counts.push(count);
          }
        }
      });
      if (replace) {
        replace.forEach((value, i) => {
          let count = counts[i];
          for (let j = 0; j < count - 1; j++) {
            let index = code.lastIndexOf(value);
            code = code.substring(0, index) + code.substring(index + value.length);
          }
        });
      }
    };
    process(varyings);
    process(uniforms);
    if (type == "fs") {
      if (WEBGL2) {
        if (code.includes("gl_FragColor")) {
          code = code.replace(/gl_FragColor/g, "FragColor");
        }
      } else if (code.includes("#applyShadow")) {
        code = code.replace("#applyShadow", "");
      }
    }
    code = code.replace("__ACTIVE_THEORY_LIGHTS__", getLightingCode(this));
    if (type == "fs" && code.includes("SHADOW_MAPS")) {
      code = require("GLSLOptimizer")(code.replaceAll("SHADOW_COUNT", Lighting.getShadowCount(this)));
    }
    if (this.preCompile) {
      code = this.preCompile(code, type);
    }
    let converter = require("ShaderCode");
    return code = WEBGL2 ? converter.convertWebGL2(code, type) : converter.convertWebGL1(code, type);
  };
  prototype.set = function (key, value, ref) {
    let _this = ref || this;
    if (_this.uniforms[key]) {
      if (value !== undefined) {
        TweenManager.clearTween(_this.uniforms[key]);
        _this.uniforms[key].value = value;
        if (_this.ubo) {
          _this.ubo.needsUpdate = true;
        }
      }
      return _this.uniforms[key].value;
    } else {
      return console.warn(`No key ${key} found on shader`, _this);
    }
  };
  prototype.get = function (key, ref) {
    let _this = ref || this;
    return _this.uniforms[key] && _this.uniforms[key].value;
  };
  prototype.tween = function (key, value, time, ease, delay, callback, update, scaledTime) {
    if (typeof value == "number") {
      return tween(this.uniforms[key], {
        value: value
      }, time, ease, delay, callback, update, null, scaledTime);
    } else {
      return tween(this.uniforms[key].value, value, time, ease, delay, callback, update, null, scaledTime);
    }
  };
  prototype.clone = function (noShadows, postfix) {
    const _this = this;
    if (noShadows) {
      _this.params.receiveShadow = false;
    }
    let shader = new Shader(_this.vsParam, _this.fsParam, _this.params, null, postfix);
    for (let key in _this) {
      if (!key.includes(["vsName", "fsName", "uniforms", "_uniform", "_gl"]) && typeof _this[key] != "function") {
        shader[key] = _this[key];
      }
    }
    for (let key in _this.uniforms) {
      shader.uniforms[key] = {
        type: _this.uniforms[key].type,
        value: _this.uniforms[key].value
      };
    }
    return shader;
  };
  prototype.resetProgram = function () {
    this.destroy();
    this.vertexShader = this.restoreVS || Shader.process(Shaders.getShader(this.vsName + ".vs"), "vs", this, this.onBeforeBuild);
    this.fragmentShader = this.restoreFS || Shader.process(Shaders.getShader(this.fsName + ".fs"), "fs", this, this.onBeforeBuild);
  };
  var _shaderShadowMap = {};
  var _emptyShadowMap;
  Object.defineProperty(prototype, "receiveShadow", {
    set: function (v) {
      _shaderShadowMap[this.vsName + "_" + this.fsName] = v;
      this._receiveShadow = v;
      if (v && !this.uniforms.shadowMap) {
        _emptyShadowMap ||= [Utils3D.getEmptyTexture()];
        this.uniforms.shadowMap = {
          value: _emptyShadowMap
        };
      }
    },
    get: function () {
      return this._receiveShadow;
    }
  });
  let shaders = {};
  Shader.hasAlreadyPreProcessed = function (shader) {
    let key = shader.vsName + "_" + shader.vsName + "_" + shader.customCompile;
    return shaders[key];
  };
  Shader.registerPreProcess = function (shader) {
    let key = shader.vsName + "_" + shader.vsName + "_" + shader.customCompile;
    shaders[key] = true;
  };
  Shader.shouldReceiveShadow = function (shader) {
    return _shaderShadowMap[shader.vsName + "_" + shader.fsName];
  };
});
Shader.createUniforms = function (shader) {
  let uniforms = {};
  let handler = {
    set(target, property, value) {
      target[property] = value;
      shader._uniformKeys.length = 0;
      shader._uniformValues.length = 0;
      for (let key in uniforms) {
        shader._uniformKeys.push(key);
        shader._uniformValues.push(uniforms[key]);
      }
      return true;
    }
  };
  shader._uniformValues = [];
  shader._uniformKeys = [];
  return new Proxy(uniforms, handler);
};
Class(function ShaderVariants(_params = {}) {
  const _this = this;
  var _target;
  var _destination;
  var _map = {};
  const LERP = _params.lerp || 0.07;
  function generate(key, shaderOrUniforms) {
    let uniforms;
    let prefix = shaderOrUniforms.UILPrefix?.split("/")[0] || _this.parent.uilInput?.prefix || Utils.getConstructorName(_this.parent);
    prefix += "_shaderVariants_" + key;
    uniforms = Array.isArray(shaderOrUniforms) || shaderOrUniforms.uniforms ? shaderOrUniforms.uniforms : shaderOrUniforms;
    let newUniforms = {};
    for (let key in uniforms) {
      let uni = uniforms[key];
      if (typeof uni.value == "string") {
        uni.value = Number(uni.value);
      }
      if (!uni.ignoreVariants && !uni.ignoreUIL) {
        newUniforms[key] = uniforms[key];
      }
    }
    let uilFolder = _this.parent.uilFolder;
    uilFolder ||= shaderOrUniforms.mesh?.__uilGroup;
    return [newUniforms, prefix, uilFolder];
  }
  _this.parent.startRender(function loop() {
    if (_destination) {
      ShaderUIL.lerpShader(_destination, _target, LERP);
    }
  });
  _this.parent.createShaderOverride = function createShaderOverride(key, inUniforms, active) {
    if (inUniforms.uniforms) {
      throw "Using an entire shader for createShaderOverride is not what you want. Just pass in the uniforms that are meant to be overriden.";
    }
    let [uniforms, prefix, uilFolder] = generate(key, inUniforms);
    let shader = ShaderUIL.createOverride(prefix, uniforms, null, null, !active);
    ShaderUIL.add(shader, uilFolder).setLabel(`Shader: ${key}`);
    if (active) {
      _this.parent.startRender(_ => {
        ShaderUIL.lerpShader(shader, uniforms, 1);
      });
    }
  };
  _this.parent.createShaderVariant = function createShaderVariant(key, shaderOrUniforms) {
    let [uniforms, prefix, uilFolder] = generate(key, shaderOrUniforms);
    let shader = ShaderUIL.createOverride(prefix, uniforms, null, null, true);
    ShaderUIL.add(shader, uilFolder).setLabel(`Shader: ${key}`);
    _map[key] = shader;
    _target ||= shader;
    _destination ||= ShaderUIL.createOverride("OverrideDestination" + Utils.uuid(), uniforms, null, null);
  };
  _this.parent.setShaderVariant = function setShaderVariant(key) {
    if (!(_target = _map[key])) {
      throw `No Shader variant ${key}`;
    }
  };
});
class Texture {
  constructor(img) {
    this.magFilter = Texture.LINEAR;
    this.minFilter = Texture.LINEAR_MIPMAP;
    this.format = Texture.RGBAFormat;
    this.wrapS = this.wrapT = Texture.CLAMP_TO_EDGE;
    this._image = img;
    this.needsUpdate = true;
    this.generateMipmaps = true;
    this.anisotropy = 1;
    this.type = Texture.UNSIGNED_BYTE;
    this.isTexture = true;
    if (img && img.onCreateTexture) {
      img.onCreateTexture(this);
    }
  }
  set image(img) {
    this._image = img;
    if (img && img.onCreateTexture) {
      img.onCreateTexture(this);
    }
  }
  get image() {
    return this._image;
  }
  upload() {
    if (!this._gl) {
      Texture.renderer.upload(this);
    }
  }
  destroy() {
    Texture.renderer.destroy(this);
    this._image = null;
  }
  clone() {
    let texture = new Texture(this.img);
    texture.format = this.format;
    texture.type = this.type;
    texture.anisotropy = this.anisotropy;
    texture.wrapS = this.wrapS;
    texture.wrapT = this.wrapT;
    texture.generateMipmaps = this.generateMipmaps;
    texture.minFilter = this.minFilter;
    texture.magFilter = this.magFilter;
    return texture;
  }
}
class DataTexture extends Texture {
  constructor(data, width, height, format, type, filter = null) {
    super();
    if (format) {
      this.format = format;
    }
    this.width = width;
    this.height = height;
    this.data = data;
    this.minFilter = this.magFilter = filter || Texture.NEAREST;
    this.generateMipmaps = false;
    this.type = type || Texture.FLOAT;
    this.isDataTexture = true;
    this.destroyDataAfterUpload = false;
  }
  uploadAsync() {
    return Texture.renderer.uploadAsync(this);
  }
}
class Texture3D extends Texture {
  constructor(image, width, height, depth, format, type, filter = null) {
    super();
    this.format = format || Texture.RGBAFormat;
    this.width = width;
    this.height = height;
    this.depth = depth;
    this.image = image;
    this.minFilter = this.magFilter = filter || Texture.LINEAR;
    this.wrapS = this.wrapT = this.wrapR = Texture.CLAMP_TO_EDGE;
    this.generateMipmaps = false;
    this.type = type || Texture.FLOAT;
    this.isTexture3D = true;
  }
}
Texture.NEAREST = "texture_nearest";
Texture.CLAMP_TO_EDGE = "texture_clamp";
Texture.REPEAT = "texture_repeat";
Texture.MIRROR_REPEAT = "texture_mirror_repeat";
Texture.LINEAR = "texture_linear";
Texture.LINEAR_MIPMAP = "texture_linear_mip";
Texture.LINEAR_MIPMAP_NEAREST = "texture_linear_mip_nearest";
Texture.NEAREST_MIPMAP = "texture_nearest_mip";
Texture.RFormat = "texture_rFormat";
Texture.RGFormat = "texture_rgFormat";
Texture.RGBFormat = "texture_rgbFormat";
Texture.RGBAFormat = "texture_rgbaFormat";
Texture.UNSIGNED_BYTE = "texture_unsigned_byte";
Texture.DEPTH = "texture_depth";
Texture.FLOAT = "texture_float";
Texture.HALF_FLOAT = "texture_half_float";
Texture.UNSIGNED_INTEGER = "texture_unsigned_integer";
Texture.INTEGER = "texture_integer";
Module(function GLSLOptimizer() {
  this.exports = function (code) {
    return function unrollLoops(string) {
      return string.replace(/#pragma unroll_loop[\s]+?for \(int i \= (\d+)\; i < (\d+)\; i\+\+\) \{([\s\S]+?)(?=\})\}/g, function replace(match, start, end, snippet) {
        let unroll = "";
        for (let index = parseInt(start); index < parseInt(end); index++) {
          unroll += snippet.replace(/\[i\]/g, "[" + index + "]");
        }
        return unroll;
      });
    }(code);
  };
});
Module(function GLTypes() {
  function getFormat(texture) {
    let _gl = Renderer.context;
    let integer = texture.type === Texture.UNSIGNED_INTEGER || texture.type === Texture.INTEGER;
    switch (texture.format) {
      case Texture.RGBAFormat:
        if (integer) {
          return _gl.RGBA_INTEGER;
        } else {
          return _gl.RGBA;
        }
      case Texture.RGBFormat:
        if (integer) {
          return _gl.RGB_INTEGER;
        } else {
          return _gl.RGB;
        }
      case Texture.RGFormat:
        if (integer) {
          return _gl.RG_INTEGER;
        } else {
          return _gl.RG;
        }
      case Texture.RFormat:
        if (integer) {
          return _gl.RED_INTEGER;
        } else {
          return _gl.RED;
        }
    }
  }
  function getInternalFormat(texture) {
    let _gl = Renderer.context;
    if (Renderer.type !== Renderer.WEBGL2) {
      if (texture.format === Texture.RGBAFormat) {
        return _gl.RGBA;
      } else {
        return _gl.RGB;
      }
    }
    switch (texture.format) {
      case Texture.RGBAFormat:
        switch (texture.type) {
          case Texture.FLOAT:
            return _gl.RGBA32F;
          case Texture.HALF_FLOAT:
            return _gl.RGBA16F;
          case Texture.UNSIGNED_INTEGER:
            return _gl.RGBA32UI;
          case Texture.INTEGER:
            return _gl.RGBA32I;
          case Texture.UNSIGNED_BYTE:
            return _gl.RGBA8;
        }
        break;
      case Texture.RGBFormat:
        switch (texture.type) {
          case Texture.FLOAT:
            return _gl.RGB32F;
          case Texture.HALF_FLOAT:
            return _gl.RGB16F;
          case Texture.UNSIGNED_INTEGER:
            return _gl.RGB32UI;
          case Texture.INTEGER:
            return _gl.RGB32I;
          case Texture.UNSIGNED_BYTE:
            return _gl.RGB8;
        }
        break;
      case Texture.RGFormat:
        switch (texture.type) {
          case Texture.FLOAT:
            return _gl.RG32F;
          case Texture.HALF_FLOAT:
            return _gl.RG16F;
          case Texture.UNSIGNED_INTEGER:
            return _gl.RG32UI;
          case Texture.INTEGER:
            return _gl.RG32I;
          case Texture.UNSIGNED_BYTE:
            return _gl.RG8;
        }
        break;
      case Texture.RFormat:
        switch (texture.type) {
          case Texture.FLOAT:
            return _gl.R32F;
          case Texture.HALF_FLOAT:
            return _gl.R16F;
          case Texture.UNSIGNED_INTEGER:
            return _gl.R32UI;
          case Texture.INTEGER:
            return _gl.R32I;
          case Texture.UNSIGNED_BYTE:
            return _gl.R8;
        }
    }
  }
  function getType(texture) {
    let _gl = Renderer.context;
    switch (texture.type) {
      case Texture.FLOAT:
        return _gl.FLOAT;
      case Texture.HALF_FLOAT:
        if (Renderer.type == Renderer.WEBGL2) {
          return _gl.HALF_FLOAT;
        } else {
          return Renderer.extensions.halfFloat.HALF_FLOAT_OES;
        }
      case Texture.UNSIGNED_INTEGER:
        return _gl.UNSIGNED_INT;
      case Texture.INTEGER:
        return _gl.INT;
      default:
        return _gl.UNSIGNED_BYTE;
    }
  }
  this.exports = {
    getFormat: getFormat,
    getInternalFormat: getInternalFormat,
    getProperty: function getProperty(property) {
      let _gl = Renderer.context;
      switch (property) {
        case Texture.NEAREST:
          return _gl.NEAREST;
        case Texture.LINEAR:
          return _gl.LINEAR;
        case Texture.LINEAR_MIPMAP:
          return _gl.LINEAR_MIPMAP_LINEAR;
        case Texture.NEAREST_MIPMAP:
          return _gl.NEAREST_MIPMAP_LINEAR;
        case Texture.LINEAR_MIPMAP_NEAREST:
          return _gl.LINEAR_MIPMAP_NEAREST;
        case Texture.CLAMP_TO_EDGE:
          return _gl.CLAMP_TO_EDGE;
        case Texture.REPEAT:
          return _gl.REPEAT;
        case Texture.MIRROR_REPEAT:
          return _gl.MIRRORED_REPEAT;
      }
    },
    getType: getType,
    getFloatParams: function getFloatParams(texture) {
      return {
        internalformat: getInternalFormat(texture),
        format: getFormat(texture),
        type: getType(texture)
      };
    },
    getGLTypeForTypedArray: function getGLTypeForTypedArray(typedArray) {
      let _gl = Renderer.context;
      if (typedArray instanceof Float32Array) {
        return _gl.FLOAT;
      } else if (typedArray instanceof Int32Array) {
        return _gl.INT;
      } else if (typedArray instanceof Uint32Array) {
        return _gl.UNSIGNED_INT;
      } else if (typedArray instanceof Int16Array) {
        return _gl.SHORT;
      } else if (typedArray instanceof Uint16Array) {
        return _gl.UNSIGNED_SHORT;
      } else if (typedArray instanceof Int8Array) {
        return _gl.BYTE;
      } else if (typedArray instanceof Uint8Array || typedArray instanceof Uint8ClampedArray) {
        return _gl.UNSIGNED_BYTE;
      } else {
        return _gl.FLOAT;
      }
    }
  };
});
Class(function MatrixWasm() {
  const _this = this;
  let registry;
  let wasmExports;
  if (window.FinalizationRegistry) {
    registry = new FinalizationRegistry(heldValue => {
      wasmExports.free_matrix(heldValue.ptr);
    });
  }
  let promise = Promise.create();
  (async function loadWasm() {
    try {
      const bytes = Uint8Array.from("\0asm\0\0\0``\0`\0`\0\0`\0`\0envemscripten_resize_heap\0\0\n\0\0p\bA¶memory\0__wasm_call_ctors\0allocate_matrix\0free_matrix\0multiply_matrices\0\ngetInverse\0__indirect_function_table\0__errno_location\0\tstackSave\0\b\fstackRestore\0\t\nstackAlloc\0\n\n6\n\0Þ#\0Ak\"\n$\0@A\b(\0\"A\tv\"\0Aq@@ \0AsAqA\tj\"At\"A°\bj\"\0 A¸\bj(\0\"(\b\"F@A\b A~ wq6\0\f   6\f \0 6\b A\bj!\0  At\"Ar6  j\" (Ar6\f@@@@@@@@@@@A\b(\0\"\bAÈ\0O\r\0 \0@@ \0A\ttAxqh\"At\"\0A°\bj\" \0A¸\bj(\0\"\0(\b\"F@A\b A~ wq\"6\0\f  6\f  6\b \0AË 6 \0AÈ\0j\" At\"AÈ\0k\"Ar6 \0 j 6\0 \b@ \bAxqA°\bj!A\b(\0! A \bAvt\"qE@A\b  r6\0 \f (\b!  6\b  6\f  6\f  6\b \0A\bj!\0A\b 6\0A\b 6\0\f\fA\b(\0\"E\r\0 hAtA¸\nj(\0\"(AxqAÈ\0k! !@@ (\"\0E@ (\"\0E\r \0(AxqAÈ\0k\"   K\"! \0  ! \0!\f (!  (\f\"G@A\b(\0 (\b\"\0 6\f   6\b\f Aj\"(\0\"\0E@ (\"\0E\r Aj!@ !\t \0\"Aj\"(\0\"\0\r\0 Aj! (\"\0\r\0 \tA 6\0\f\nA\b(\0\"\0AÈ\0O@A\b(\0!@ \0AÈ\0k\"AO@ AÈ\0j\" Ar6 \0 j 6\0 AË 6\f  \0Ar6 \0 j\"\0 \0(Ar6A\0!A\b 6\0A\b 6\0 A\bj!\0\fA\b(\0\"AÈ\0K@A\b AÈ\0k\"6\0A\xA0\bA\xA0\b(\0\"\0AÈ\0j\"6\0  Ar6 \0AË 6 \0A\bj!\0\fA\0!\0Aà(\0@Aè(\0\fAìB7\0AäB\xA07\0Aà \nA\fjApqAØªÕªs6\0AôA 6\0AÄA 6\0A \"A÷\0j\"A\0 k\"\tq\"AÈ\0M\r\nAÀ(\0\"@A¸(\0\" j\" M\r  I\r@AÄ-\0\0AqE@@@@@A\xA0\b(\0\"@AÈ!\0@  \0(\0\"O@  \0(j K\r \0(\b\"\0\r\0A\0\"AF\r !Aä(\0\"\0Ak\" q@  k  jA\0 \0kqj! AÈ\0M\rAÀ(\0\"\0@A¸(\0\" j\" M\r \0 I\r \"\0 G\r\f  k \tq\"\" \0(\0 \0(jF\r !\0 \0AF\r Aø\0O@ \0!\fAè(\0\"A÷\0 kjA\0 kq\"AF\r  j! \0!\f AG\rAÄAÄ(\0Ar6\0 !A\0!\0 AF\r \0AF\r \0 M\r \0 k\"Að\0M\rA¸A¸(\0 j\" 6\0A¼(\0 \0I@A¼  6\0@A\xA0\b(\0\"@AÈ!\0@  \0(\0\" \0(\"jF\r \0(\b\"\0\r\0\fA\b(\0\"\0A\0 \0 ME@A\b 6\0A\0!\0AÌ 6\0AÈ 6\0A¨\bA6\0A¬\bAà( 6\0AÔA 6\0@ \0At\"A¸\bj A°\bj\"6\0 A¼\bj 6\0 \0Aj\"\0A G\r\0A\b A(k\"\0Ax kAq\"k\"6\0A\xA0\b  j\"6\0  Ar6 \0 jA(6A¤\bAð( 6\0\f  O\r  I\r \0(\fA\bq\r \0  j6A\xA0\b Ax kAq\"\0j\"6\0A\bA\b(\0 j\" \0k\" 6\0  \0Ar6  jA(6A¤\bAð( 6\0\fA\0!\f\bA\b(\0 K@A\b 6\0  j!AÈ!\0@@@@  \0(\0G@ \0(\b\"\0\r\f \0-\0\fA\bqE\rAÈ!\0@  \0(\0\"O@  \0(j\" K\r \0(\b!\0\f\0\0 \0 6\0 \0 \0( j6 Ax kAqj\"\tAË 6 Ax kAqj\" \tAÈ\0j\"k!\0  F@A\xA0\b 6\0A\bA\b(\0 \0j\" 6\0  \0Ar6\f\bA\b(\0 F@A\b 6\0A\bA\b(\0 \0j\" 6\0  \0Ar6 \0 j  6\0\f\b (\"AqAG\r Axq!\b AÿM@ Av! (\f\" (\b\"F@A\bA\b(\0A~ wq6\0\f  6\f  6\b\f (!  (\f\"G@ (\b\" 6\f  6\b\f Aj\"(\0\"E@ (\"E\r Aj!@ ! \"Aj\"(\0\"\r\0 Aj! (\"\r\0 A 6\0\fA\b A(k\"\0Ax kAq\"k\"\t6\0A\xA0\b  j\"6\0  \tAr6 \0 jA(6A¤\bAð( 6\0  A' kAqjA/k\"\0 \0 AjI\"A6 AÐ) 7 AÈ) 7\bAÐ A\bj6\0AÌ 6\0AÈ 6\0AÔA 6\0 Aj!\0@ \0A6 \0A\bj! \0Aj!\0  I\r\0  F\r\0  (A~q6   k\"Ar6  6\0 AÿM@ AxqA°\bj!\0A\b(\0\"A Avt\"qE@A\b  r6\0 \0\f \0(\b! \0 6\b  6\f   6\f  6\b\fA!\0 AÿÿÿM@ A& A\bvg\"\0kvAq \0AtkA>j!\0   6 B 7 \0AtA¸\nj!@@A\b(\0\"A \0t\"qE@A\b  r6\0  6\0  6\f A \0AvkA\0 \0AGt!\0 (\0!@ \"(Axq F\r \0Av! \0At!\0  AqjAj\"(\0\"\r\0  6\0  6  6\f  6\b\f (\b\"\0 6\f  6\b A 6  6\f   6\bA\b(\0\"\0AÈ\0M\r\0A\b \0AÈ\0k\"6\0A\xA0\bA\xA0\b(\0\"\0AÈ\0j\"6\0  Ar6 \0AË 6 \0A\bj!\0\fA\bA06\0A\0!\0\fA\0! E\r\0@ (\"AtA¸\nj\"(\0 F@  6\0 \rA\bA\b(\0A~ wq6\0\f AA ( Fj 6\0 E\r  6 (\"@  6  6 (\"E\r\0  6  6 \0 \bj!\0  \bj\"(!  A~q6  \0Ar6 \0 j  6\0 \0AÿM@ \0AxqA°\bj!A\b(\0\"A \0Avt\"\0qE@A\b \0 r6\0 \f (\b!\0  6\b \0 6\f  6\f   6\b\fA! \0AÿÿÿM@ \0A& \0A\bvg\"kvAq AtkA>j!  6 B 7 AtA¸\nj!@@A\b(\0\"A t\"qE@A\b  r6\0  6\0  6\f \0A AvkA\0 AGt! (\0!@ \"(Axq \0F\r Av! At!  AqjAj\"(\0\"\r\0  6\0  6  6\f  6\b\f (\b\"\0 6\f  6\b A 6  6\f   6\b \tA\bj!\0\f@ E\r\0@ (\"AtA¸\nj\"\0(\0 F@ \0 6\0 \rA\b A~ wq6\0\f AA ( Fj 6\0 E\r  6 (\"\0@   6 \0 6 (\"\0E\r\0   6 \0 6@ AM@  AÈ\0j\"\0Ar6 \0 j\"\0 \0(Ar6\f AË 6 AÈ\0j\" Ar6  j 6\0 \b@ \bAxqA°\bj!A\b(\0!\0A \bAvt\" qE@A\b  r6\0 \f (\b!   6\b   6\f \0 6\f \0 6\bA\b 6\0A\b 6\0 A\bj!\0 \nAj$\0 \0Ù@ \0\"E\r\0 A\bk\" Ak(\0\"Axq\"j!@ Aq\r\0 AqE\r  (\0\"k\"A\b(\0I\r  j!@@A\b(\0 G@ AÿM@ Av! (\f\" (\b\"\0F@A\bA\b(\0A~ wq6\0\f \0 6\f   6\b\f (!  (\f\"G@ (\b\" 6\f  6\b\f Aj\"\0(\0\"E@ (\"E\r Aj!\0@ \0! \"Aj\"\0(\0\"\r\0 Aj!\0 (\"\r\0 A 6\0\f (\"AqAG\rA\b 6\0  A~q6  Ar6  6\0\fA\0! E\r\0@ (\"\0AtA¸\nj\"(\0 F@  6\0 \rA\bA\b(\0A~ \0wq6\0\f AA ( Fj 6\0 E\r  6 (\"@  6  6 (\"E\r\0  6  6  O\r\0 (\"AqE\r\0@@@@ AqE@A\xA0\b(\0 F@A\xA0\b 6\0A\bA\b(\0 j\"6\0  Ar6 A\b(\0G\rA\bA 6\0A\bA 6\0\fA\b(\0 F@A\b 6\0A\bA\b(\0 j\"6\0  Ar6  j 6\0\f Axq j! AÿM@ Av! (\f\" (\b\"\0F@A\bA\b(\0A~ wq6\0\f \0 6\f   6\b\f (!  (\f\"G@A\b(\0 (\b\" 6\f  6\b\f Aj\"\0(\0\"E@ (\"E\r Aj!\0@ \0! \"Aj\"\0(\0\"\r\0 Aj!\0 (\"\r\0 A 6\0\f  A~q6  Ar6  j 6\0\fA\0! E\r\0@ (\"\0AtA¸\nj\"(\0 F@  6\0 \rA\bA\b(\0A~ \0wq6\0\f AA ( Fj 6\0 E\r  6 (\"@  6  6 (\"E\r\0  6  6  Ar6  j 6\0 A\b(\0G\r\0A\b 6\0\f AÿM@ AxqA°\bj!A\b(\0\"\0A Avt\"qE@A\b \0 r6\0 \f (\b!  6\b  6\f  6\f  6\b\fA! AÿÿÿM@ A& A\bvg\"kvAq AtkA>j!  6 B 7 AtA¸\nj!\0@@@A\b(\0\"A t\"qE@A\b  r6\0 \0 6\0   6\f A AvkA\0 AGt! \0(\0!@ \"\0(Axq F\r Av! At! \0 AqjAj\"(\0\"\r\0  6\0   6  6\f  6\b\f \0(\b\" 6\f \0 6\b A 6   6\f  6\bA¨\bA¨\b(\0Ak\"A 6\0{  ý\t\f \0ý\00\"ýæ ý\t\b \0ý\0 \"ýæ ý\t\0 \0ý\0\0\"ýæ \0ý\0\" ý\týæýäýäýäý\0   ý\týæ  ý\týæ  ý\týæ  ý\týæýäýäýäý   ý\t,ýæ  ý\t(ýæ  ý\t ýæ  ý\t$ýæýäýäýäý    ý\t<ýæ  ý\t8ýæ  ý\t0ýæ  ý\t4ýæýäýäýäý0Ö\b)}{ *\f\" *\"\r * \"\" *8\"\b *\"\f *4\"\" *(\"\t *$\" *0\"\" *\"   \" \r \" \t \f \" \b\" *\b\"\n  *<\"  *,\"  *\"      \" *\0\" \r \t\"   \"    \b\"!   \t \"\" \r \b\"#   \"$ \" *\"  \"%  \f \b\"&  \t \"'    \b\"(  \")  \f \t\"* \"\"C\0\0\0\0[@ \0Aü6( \0Aü6< \0ý\f\0\0\0\0\0\0\0\0\0\0\0\0\0\0?ý\b \0Aü6\0 \0ý\f\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0ý \0 +ý, \0C\0\0\0 8 \0 C\0\0? \"80 \0  8  \0  8 \0  8\0 \0  \r\" \t  \"   \n \n   \"   \f\" \t 8< \0  \b  \"   \n \n   \"   \b 88 \0  \b  \t  \n \n   \t  \b 84 \0             8, \0             8( \0             8$ \0  \"  \n \"  *   %  \t\"  \n \f\"\f  8 \0 \f   \b\"\f  )   & \n \"    8 \0     (   ' \f    8 \0 \n \r\"\r   \t\"\t  $    \n \"   \"  8\f \0   \n \"  #      \b\"\b  \r  8\b \0   \b  \"   !   \t  8\0A\bOA\b(\0\" \0AjAxq\"j!\0@ A\0 \0 M\r\0 \0?\0AtK@ \0\0E\rA\b  6\0 A\bA06\0A\0#\0\0 \0$\0\0#\0 \0kApq\"\0$\0 \0\t\0A\b", c => c.charCodeAt(0));
      const module = await WebAssembly.compile(bytes);
      const memory = new WebAssembly.Memory({
        initial: 5
      });
      const moduleImports = {
        env: {
          memory: memory,
          emscripten_resize_heap: function emscripten_resize_heap(newSize) {
            const currentPages = memory.buffer.byteLength / 65536;
            const requiredPages = Math.ceil(newSize / 65536);
            if (!(requiredPages > currentPages)) {
              return false;
            }
            {
              const pagesToGrow = requiredPages - currentPages;
              try {
                memory.grow(pagesToGrow);
                (function onMemoryGrowth(newBuffer) {
                  console.log("Memory grew!");
                  currentBuffer = newBuffer;
                })(memory.buffer);
                return true;
              } catch (error) {
                console.error("Failed to resize heap:", error);
                return false;
              }
            }
          }
        }
      };
      const instance = await WebAssembly.instantiate(module, moduleImports);
      let currentBuffer = memory.buffer;
      return instance.exports;
    } catch (error) {}
  })().then(exports => {
    promise.resolve();
    if (exports) {
      wasmExports = exports;
      _this.multiply = function (a, b, c) {
        if (!a.elements.ptr) {
          _this.allocate(a);
        }
        if (!b.elements.ptr) {
          _this.allocate(b);
        }
        if (!c.elements.ptr) {
          _this.allocate(c);
        }
        wasmExports.multiply_matrices(a.elements.ptr, b.elements.ptr, c.elements.ptr);
      };
      _this.getInverse = function (out, m) {
        if (!out.elements.ptr) {
          _this.allocate(out);
        }
        if (!m.elements.ptr) {
          _this.allocate(m);
        }
        wasmExports.getInverse(out.elements.ptr, m.elements.ptr);
      };
    }
  });
  const _identity = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
  _this.allocate = function (ref) {
    if (ref.elements?.ptr) {
      return;
    }
    if (!wasmExports) {
      ref.elements ||= _identity.slice();
      return;
    }
    const ptr = wasmExports.allocate_matrix();
    const elements = new Float32Array(wasmExports.memory.buffer, ptr, 16);
    elements.set(ref.elements || _identity, 0);
    elements.ptr = ptr;
    ref.elements = elements;
    registry?.register(ref, ref.elements);
  };
  _this.ready = function () {
    return promise;
  };
}, "static");
Module(function ShaderCode() {
  let textureExpression = /texture(2D|Cube)?(\w+)?\s*\(/g;
  function removeUBO(code, name) {
    let uniforms = code.split(`uniform ${name} {`)[1];
    uniforms = uniforms.split("};")[0];
    uniforms = uniforms.split("\n");
    uniforms.forEach(u => {
      if ((u = u.trim()).length) {
        code = code.replace(u, "uniform " + u);
      }
    });
    let split = code.split(`uniform ${name} {`);
    split[1] = split[1].replace("};", "");
    return code = (code = split.join("")).replace(`uniform ${name} {`, "");
  }
  this.exports = {
    convertWebGL1: function convertWebGL1(code, type) {
      if ((code = (code = code.replace("#version 300 es", "")).replace("out vec4 FragColor;", "")).includes("samplerExternalOES")) {
        code = code.replace("samplerExternalOES", "sampler2D");
      }
      if ((code = code.replace(textureExpression, function (match, samplerType, suffix = "", offset, origCode) {
        if (!samplerType) {
          let name = origCode.substring(offset + match.length).split(",", 1)[0]?.trim();
          if (name) {
            samplerType = new RegExp(`sampler(\\w+)\\s+${name}`).exec(origCode)?.[1];
          }
          samplerType ||= "2D";
        }
        if (suffix.endsWith("EXT")) {
          suffix = suffix.slice(0, -3);
        }
        if (type === "vs" && ["Lod", "ProjLod"].includes(suffix)) {
          return `texture${samplerType}${suffix}(`;
        }
        if (["Lod", "Grad", "ProjLod", "ProjGrad"].includes(suffix)) {
          if (Renderer.extensions.lod) {
            return `texture${samplerType}${suffix}EXT(`;
          }
          if (suffix.endsWith("Lod")) {
            suffix = suffix.slice(0, -3);
          }
        }
        return `texture${samplerType}${suffix}(`;
      })).includes("uniform global {")) {
        code = removeUBO(code, "global");
      }
      if (code.includes("uniform ubo {")) {
        code = removeUBO(code, "ubo");
      }
      if (code.includes("uniform lights {")) {
        code = removeUBO(code, "lights");
      }
      return code;
    },
    convertWebGL2: function convertWebGL2(code, type) {
      if (!!(code = (code = type == "vs" ? (code = code.replace(/attribute/g, "in")).replace(/varying/g, "out") : code.replace(/varying/g, "in")).replace(textureExpression, function (match, samplerType, suffix = "") {
        if (suffix.endsWith("EXT")) {
          suffix = suffix.slice(0, -3);
        }
        return `texture${suffix}(`;
      })).includes("samplerExternalOES") && (Device.system.os != "android" || !window.AURA)) {
        code = code.replace("samplerExternalOES", "sampler2D");
      }
      if (Renderer.UBO) {
        if (code.includes("uniform global {")) {
          code = code.replace("uniform global", "layout(std140) uniform global");
        }
        if (code.includes("uniform ubo {")) {
          code = code.replace("uniform ubo", "layout(std140) uniform ubo");
        }
        if (Lighting.UBO) {
          if (code.includes("uniform lights {")) {
            code = code.replace("uniform lights", "layout(std140) uniform lights");
          }
        } else if (code.includes("uniform lights {")) {
          code = removeUBO(code, "lights");
        }
      } else {
        if (code.includes("uniform global {")) {
          code = removeUBO(code, "global");
        }
        if (code.includes("uniform ubo {")) {
          code = removeUBO(code, "ubo");
        }
        if (code.includes("uniform lights {")) {
          code = removeUBO(code, "lights");
        }
      }
      return code;
    }
  };
});
class UBO {
  constructor(location, gl = Renderer.context) {
    this.gl = gl;
    this.arrays = [];
    for (let index = 0; index < 30; index++) {
      this.arrays.push([]);
    }
    this.arrayIndex = 0;
    this.objects = [];
    this.location = location;
    this.data = null;
    this.lastUpdate = 0;
  }
  _getSize(uniform) {
    let obj = uniform.value;
    if (Array.isArray(obj)) {
      if (uniform.components) {
        return obj.length / uniform.components * 16;
      } else {
        return obj.length * 16;
      }
    } else if (obj instanceof Vector2) {
      return 8;
    } else if (obj instanceof Vector3 || obj instanceof Vector4 || obj instanceof Color) {
      return 16;
    } else if (obj instanceof Matrix4) {
      return 64;
    } else if (obj instanceof Matrix3) {
      return 48;
    } else if (obj instanceof Quaternion) {
      return 16;
    } else {
      return 4;
    }
  }
  _getValues(uniform) {
    let obj = uniform.value;
    if (Array.isArray(obj)) {
      return obj;
    } else if (obj instanceof Vector2) {
      return this._array(obj.x, obj.y);
    } else if (obj instanceof Vector3) {
      return this._array(obj.x, obj.y, obj.z);
    } else if (obj instanceof Matrix4 || obj instanceof Matrix3) {
      return obj.elements;
    } else if (obj instanceof Color) {
      return this._array(obj.r, obj.g, obj.b);
    } else if (obj instanceof Quaternion) {
      return this._array(obj.x, obj.y, obj.z, obj.w);
    } else {
      return this._array(obj);
    }
  }
  _array() {
    if (this.arrayIndex++ >= this.arrays.length - 1) {
      this.arrayIndex = 0;
    }
    let array = this.arrays[this.arrayIndex];
    array.length = 0;
    array.push.apply(array, arguments);
    return array;
  }
  clear() {
    for (let index = 0; index < this.arrays.length; index++) {
      this.arrays[index].length = 0;
    }
  }
  calculate() {
    let len = this.objects.length;
    let chunk = 16;
    let tsize = 0;
    let offset = 0;
    let size = 0;
    for (let index = 0; index < len; index++) {
      let obj = this.objects[index];
      size = this._getSize(obj);
      tsize = chunk - size;
      if (tsize < 0 && chunk < 16) {
        offset += chunk;
        if (index > 0) {
          this.objects[index - 1].chunkLen += chunk;
        }
        chunk = 16;
      } else if (!(tsize < 0) || chunk != 16) {
        if (tsize == 0) {
          chunk = 16;
        } else {
          chunk -= size;
        }
      }
      obj.offset = offset / 4;
      obj.chunkLen = size / 4;
      obj.dataLen = size / 4;
      offset += size;
    }
    if (offset % 16 != 0) {
      this.objects[this.objects.length - 1].chunkLen += chunk / 4;
      offset += chunk;
    }
    return offset / 4;
  }
  compileData() {
    let i;
    let array = this._array();
    let len = this.calculate();
    for (i = 0; i < len; i++) {
      array[i] = 0;
    }
    for (i = 0; i < this.objects.length; i++) {
      let obj = this.objects[i];
      let values = this._getValues(obj);
      for (let j = 0; j < values.length; j++) {
        array[obj.offset + j] = values[j];
      }
    }
    return array;
  }
  upload() {
    if (this.data) {
      return;
    }
    let gl = Renderer.context;
    let array = this.compileData();
    if (array.length) {
      this.data = new Float32Array(array);
      this.buffer = gl.createBuffer();
      gl.bindBuffer(gl.UNIFORM_BUFFER, this.buffer);
      gl.bufferData(gl.UNIFORM_BUFFER, this.data, gl.DYNAMIC_DRAW);
      gl.bindBuffer(gl.UNIFORM_BUFFER, null);
      gl.bindBufferBase(gl.UNIFORM_BUFFER, this.location, this.buffer);
    }
  }
  bind(program, name) {
    if (!this.data) {
      this.upload();
    }
    if (this.needsUpdate) {
      this.update();
    }
    let location;
    let gl = Renderer.context;
    location = program == this.lastProgram && name == this.lastName && this.lastLocation !== undefined ? this.lastLocation : gl.getUniformBlockIndex(program, name);
    if (!(location > 99999) && location != -1) {
      gl.uniformBlockBinding(program, location, this.location);
      gl.bindBufferBase(gl.UNIFORM_BUFFER, this.location, this.buffer);
      this.lastProgram = program;
      this.lastName = name;
      this.lastLocation = location;
    }
  }
  update() {
    if (!this.data) {
      this.upload();
    }
    if (!this.data) {
      return;
    }
    let gl = Renderer.context;
    let array = this.compileData();
    if (array.length != this.data.length) {
      this.data = new Float32Array(array);
      this.upload();
    }
    this.data.set(array);
    gl.bindBuffer(gl.UNIFORM_BUFFER, this.buffer);
    gl.bufferSubData(gl.UNIFORM_BUFFER, 0, this.data);
    gl.bindBuffer(gl.UNIFORM_BUFFER, null);
    this.needsUpdate = false;
  }
  unbind() {}
  push() {
    if (this.data) {
      throw "Can't modify UBO after initial upload!";
    }
    for (let index = 0; index < arguments.length; index++) {
      this.objects.push(arguments[index]);
    }
  }
  destroy() {
    this.gl.deleteBuffer(this.buffer);
  }
}
class VAO {
  constructor(gl) {
    this.gl = gl;
    this.WEBGL2 = Renderer.type == Renderer.WEBGL2;
    if (this.WEBGL2) {
      this.vao = gl.createVertexArray();
    } else {
      this.vao = Renderer.extensions.VAO.createVertexArrayOES();
    }
  }
  bind() {
    const gl = this.gl;
    if (this.WEBGL2) {
      gl.bindVertexArray(this.vao);
    } else {
      Renderer.extensions.VAO.bindVertexArrayOES(this.vao);
    }
  }
  unbind() {
    const gl = this.gl;
    if (this.WEBGL2) {
      gl.bindVertexArray(null);
    } else {
      Renderer.extensions.VAO.bindVertexArrayOES(null);
    }
  }
  destroy() {
    const gl = this.gl;
    if (this.WEBGL2) {
      gl.deleteVertexArray(this.vao);
    } else {
      Renderer.extensions.VAO.deleteVertexArrayOES(this.vao);
    }
    this.vao = null;
  }
}
class BoxGeometry extends Geometry {
  constructor(width = 1, height = 1, depth = 1, widthSegments = 1, heightSegments = 1, depthSegments = 1) {
    super();
    widthSegments = Math.floor(widthSegments);
    heightSegments = Math.floor(heightSegments);
    depthSegments = Math.floor(depthSegments);
    let indices = [];
    let vertices = [];
    let normals = [];
    let uvs = [];
    let numberOfVertices = 0;
    function buildPlane(u, v, w, udir, vdir, width, height, depth, gridX, gridY, materialIndex) {
      let ix;
      let iy;
      let segmentWidth = width / gridX;
      let segmentHeight = height / gridY;
      let widthHalf = width / 2;
      let heightHalf = height / 2;
      let depthHalf = depth / 2;
      let gridX1 = gridX + 1;
      let gridY1 = gridY + 1;
      let vertexCounter = 0;
      let vector = new Vector3();
      for (iy = 0; iy < gridY1; iy++) {
        let y = iy * segmentHeight - heightHalf;
        for (ix = 0; ix < gridX1; ix++) {
          let x = ix * segmentWidth - widthHalf;
          vector[u] = x * udir;
          vector[v] = y * vdir;
          vector[w] = depthHalf;
          vertices.push(vector.x, vector.y, vector.z);
          vector[u] = 0;
          vector[v] = 0;
          vector[w] = depth > 0 ? 1 : -1;
          normals.push(vector.x, vector.y, vector.z);
          uvs.push(ix / gridX);
          uvs.push(1 - iy / gridY);
          vertexCounter += 1;
        }
      }
      for (iy = 0; iy < gridY; iy++) {
        for (ix = 0; ix < gridX; ix++) {
          let a = numberOfVertices + ix + gridX1 * iy;
          let b = numberOfVertices + ix + gridX1 * (iy + 1);
          let c = numberOfVertices + (ix + 1) + gridX1 * (iy + 1);
          let d = numberOfVertices + (ix + 1) + gridX1 * iy;
          indices.push(a, b, d);
          indices.push(b, c, d);
        }
      }
      numberOfVertices += vertexCounter;
    }
    buildPlane("z", "y", "x", -1, -1, depth, height, width, depthSegments, heightSegments, 0);
    buildPlane("z", "y", "x", 1, -1, depth, height, -width, depthSegments, heightSegments, 1);
    buildPlane("x", "z", "y", 1, 1, width, depth, height, widthSegments, depthSegments, 2);
    buildPlane("x", "z", "y", 1, -1, width, depth, -height, widthSegments, depthSegments, 3);
    buildPlane("x", "y", "z", 1, -1, width, height, depth, widthSegments, heightSegments, 4);
    buildPlane("x", "y", "z", -1, -1, width, height, -depth, widthSegments, heightSegments, 5);
    this.index = new (Geometry.arrayNeedsUint32(indices) ? Uint32Array : Uint16Array)(indices);
    this.addAttribute("position", new GeometryAttribute(new Float32Array(vertices), 3));
    this.addAttribute("normal", new GeometryAttribute(new Float32Array(normals), 3));
    this.addAttribute("uv", new GeometryAttribute(new Float32Array(uvs), 2));
  }
}
class CircleGeometry extends Geometry {
  constructor(radius = 1, segments = 8, thetaStart = 0, thetaLength = Math.PI * 2) {
    super();
    var i;
    var s;
    var indices = [];
    var vertices = [];
    var normals = [];
    var uvs = [];
    var vertex = new Vector3();
    var uv = new Vector2();
    vertices.push(0, 0, 0);
    normals.push(0, 0, 1);
    uvs.push(0.5, 0.5);
    s = 0;
    i = 3;
    for (; s <= segments; s++, i += 3) {
      var segment = thetaStart + s / segments * thetaLength;
      vertex.x = radius * Math.cos(segment);
      vertex.y = radius * Math.sin(segment);
      vertices.push(vertex.x, vertex.y, vertex.z);
      normals.push(0, 0, 1);
      uv.x = (vertices[i] / radius + 1) / 2;
      uv.y = (vertices[i + 1] / radius + 1) / 2;
      uvs.push(uv.x, uv.y);
    }
    for (i = 1; i <= segments; i++) {
      indices.push(i, i + 1, 0);
    }
    this.index = new (Geometry.arrayNeedsUint32(indices) ? Uint32Array : Uint16Array)(indices);
    this.addAttribute("position", new GeometryAttribute(new Float32Array(vertices), 3));
    this.addAttribute("normal", new GeometryAttribute(new Float32Array(normals), 3));
    this.addAttribute("uv", new GeometryAttribute(new Float32Array(uvs), 2));
  }
}
class CylinderGeometry extends Geometry {
  constructor(radiusTop = 1, radiusBottom = 1, height = 1, radialSegments = 8, heightSegments = 1, openEnded = false, thetaStart = 0, thetaLength = Math.PI * 2, planarMapping = false) {
    super();
    radialSegments = Math.floor(radialSegments);
    heightSegments = Math.floor(heightSegments);
    let indices = [];
    let vertices = [];
    let normals = [];
    let uvs = [];
    let index = 0;
    let indexArray = [];
    let halfHeight = height / 2;
    function generateCap(top) {
      let x;
      let centerIndexStart;
      let centerIndexEnd;
      let uv = new Vector2();
      let vertex = new Vector3();
      let radius = top === true ? radiusTop : radiusBottom;
      let sign = top === true ? 1 : -1;
      let signV = planarMapping ? 1 : sign;
      centerIndexStart = index;
      x = 1;
      for (; x <= radialSegments; x++) {
        vertices.push(0, halfHeight * sign, 0);
        normals.push(0, sign, 0);
        uvs.push(0.5, 0.5);
        index++;
      }
      centerIndexEnd = index;
      x = 0;
      for (; x <= radialSegments; x++) {
        let theta = x / radialSegments * thetaLength + thetaStart;
        let cosTheta = Math.cos(theta);
        let sinTheta = Math.sin(theta);
        vertex.x = radius * sinTheta;
        vertex.y = halfHeight * sign;
        vertex.z = radius * cosTheta;
        vertices.push(vertex.x, vertex.y, vertex.z);
        normals.push(0, sign, 0);
        uv.x = cosTheta * 0.5 + 0.5;
        uv.y = sinTheta * 0.5 * signV + 0.5;
        uvs.push(uv.x, uv.y);
        index++;
      }
      for (x = 0; x < radialSegments; x++) {
        let c = centerIndexStart + x;
        let i = centerIndexEnd + x;
        if (top === true) {
          indices.push(i, i + 1, c);
        } else {
          indices.push(i + 1, i, c);
        }
      }
    }
    (function generateTorso() {
      let x;
      let y;
      let uv = new Vector2();
      let normal = new Vector3();
      let vertex = new Vector3();
      let slope = (radiusBottom - radiusTop) / height;
      for (y = 0; y <= heightSegments; y++) {
        let indexRow = [];
        let v = y / heightSegments;
        let radius = v * (radiusBottom - radiusTop) + radiusTop;
        for (x = 0; x <= radialSegments; x++) {
          let u = x / radialSegments;
          let theta = u * thetaLength + thetaStart;
          let sinTheta = Math.sin(theta);
          let cosTheta = Math.cos(theta);
          vertex.x = radius * sinTheta;
          vertex.y = -v * height + halfHeight;
          vertex.z = radius * cosTheta;
          vertices.push(vertex.x, vertex.y, vertex.z);
          normal.set(sinTheta, slope, cosTheta).normalize();
          normals.push(normal.x, normal.y, normal.z);
          if (planarMapping) {
            uv.x = cosTheta * 0.5 + 0.5;
            uv.y = sinTheta * 0.5 + 0.5;
            uvs.push(uv.x, uv.y);
          } else {
            uvs.push(u, 1 - v);
          }
          indexRow.push(index++);
        }
        indexArray.push(indexRow);
      }
      for (x = 0; x < radialSegments; x++) {
        for (y = 0; y < heightSegments; y++) {
          let a = indexArray[y][x];
          let b = indexArray[y + 1][x];
          let c = indexArray[y + 1][x + 1];
          let d = indexArray[y][x + 1];
          indices.push(a, b, d);
          indices.push(b, c, d);
        }
      }
    })();
    if (openEnded === false) {
      if (radiusTop > 0) {
        generateCap(true);
      }
      if (radiusBottom > 0) {
        generateCap(false);
      }
    }
    this.index = new (Geometry.arrayNeedsUint32(indices) ? Uint32Array : Uint16Array)(indices);
    this.addAttribute("position", new GeometryAttribute(new Float32Array(vertices), 3));
    this.addAttribute("normal", new GeometryAttribute(new Float32Array(normals), 3));
    this.addAttribute("uv", new GeometryAttribute(new Float32Array(uvs), 2));
  }
}
class ConeGeometry extends CylinderGeometry {
  constructor(radius, height, radialSegments, heightSegments, openEnded, thetaStart, thetaLength) {
    super(0, radius, height, radialSegments, heightSegments, openEnded, thetaStart, thetaLength);
  }
}
class PlaneGeometry extends Geometry {
  constructor(width = 1, height = 1, widthSegments = 1, heightSegments = 1) {
    super();
    let ix;
    let iy;
    let width_half = width / 2;
    let height_half = height / 2;
    let gridX = Math.floor(widthSegments) || 1;
    let gridY = Math.floor(heightSegments) || 1;
    let gridX1 = gridX + 1;
    let gridY1 = gridY + 1;
    let segment_width = width / gridX;
    let segment_height = height / gridY;
    let indices = [];
    let vertices = [];
    let normals = [];
    let uvs = [];
    for (iy = 0; iy < gridY1; iy++) {
      let y = iy * segment_height - height_half;
      for (ix = 0; ix < gridX1; ix++) {
        let x = ix * segment_width - width_half;
        vertices.push(x, -y, 0);
        normals.push(0, 0, 1);
        uvs.push(ix / gridX);
        uvs.push(1 - iy / gridY);
      }
    }
    for (iy = 0; iy < gridY; iy++) {
      for (ix = 0; ix < gridX; ix++) {
        let a = ix + gridX1 * iy;
        let b = ix + gridX1 * (iy + 1);
        let c = ix + 1 + gridX1 * (iy + 1);
        let d = ix + 1 + gridX1 * iy;
        indices.push(a, b, d);
        indices.push(b, c, d);
      }
    }
    this.index = new (Geometry.arrayNeedsUint32(indices) ? Uint32Array : Uint16Array)(indices);
    this.addAttribute("position", new GeometryAttribute(new Float32Array(vertices), 3));
    this.addAttribute("normal", new GeometryAttribute(new Float32Array(normals), 3));
    this.addAttribute("uv", new GeometryAttribute(new Float32Array(uvs), 2));
  }
}
class PolyhedronGeometry extends Geometry {
  constructor(vertices, indices = [], radius = 1, detail = 0) {
    super();
    let vertexBuffer = [];
    let uvBuffer = [];
    function subdivideFace(a, b, c, detail) {
      var i;
      var j;
      var cols = Math.pow(2, detail);
      var v = [];
      for (i = 0; i <= cols; i++) {
        v[i] = [];
        var aj = a.clone().lerp(c, i / cols);
        var bj = b.clone().lerp(c, i / cols);
        var rows = cols - i;
        for (j = 0; j <= rows; j++) {
          v[i][j] = j === 0 && i === cols ? aj : aj.clone().lerp(bj, j / rows);
        }
      }
      for (i = 0; i < cols; i++) {
        for (j = 0; j < (cols - i) * 2 - 1; j++) {
          var k = Math.floor(j / 2);
          if (j % 2 == 0) {
            pushVertex(v[i][k + 1]);
            pushVertex(v[i + 1][k]);
            pushVertex(v[i][k]);
          } else {
            pushVertex(v[i][k + 1]);
            pushVertex(v[i + 1][k + 1]);
            pushVertex(v[i + 1][k]);
          }
        }
      }
    }
    function pushVertex(vertex) {
      vertexBuffer.push(vertex.x, vertex.y, vertex.z);
    }
    function getVertexByIndex(index, vertex) {
      let stride = index * 3;
      vertex.x = vertices[stride + 0];
      vertex.y = vertices[stride + 1];
      vertex.z = vertices[stride + 2];
    }
    function correctUV(uv, stride, vector, azimuth) {
      if (azimuth < 0 && uv.x === 1) {
        uvBuffer[stride] = uv.x - 1;
      }
      if (vector.x === 0 && vector.z === 0) {
        uvBuffer[stride] = azimuth / 2 / Math.PI + 0.5;
      }
    }
    function azimuth(vector) {
      return Math.atan2(vector.z, -vector.x);
    }
    (function subdivide(detail) {
      let a = new Vector3();
      let b = new Vector3();
      let c = new Vector3();
      for (let index = 0; index < indices.length; index += 3) {
        getVertexByIndex(indices[index + 0], a);
        getVertexByIndex(indices[index + 1], b);
        getVertexByIndex(indices[index + 2], c);
        subdivideFace(a, b, c, detail);
      }
    })(detail);
    (function appplyRadius(radius) {
      var vertex = new Vector3();
      for (var index = 0; index < vertexBuffer.length; index += 3) {
        vertex.x = vertexBuffer[index + 0];
        vertex.y = vertexBuffer[index + 1];
        vertex.z = vertexBuffer[index + 2];
        vertex.normalize().multiplyScalar(radius);
        vertexBuffer[index + 0] = vertex.x;
        vertexBuffer[index + 1] = vertex.y;
        vertexBuffer[index + 2] = vertex.z;
      }
    })(radius);
    (function generateUVs() {
      let vertex = new Vector3();
      for (let index = 0; index < vertexBuffer.length; index += 3) {
        vertex.x = vertexBuffer[index + 0];
        vertex.y = vertexBuffer[index + 1];
        vertex.z = vertexBuffer[index + 2];
        let u = azimuth(vertex) / 2 / Math.PI + 0.5;
        vector = vertex;
        let v = Math.atan2(-vector.y, Math.sqrt(vector.x * vector.x + vector.z * vector.z)) / Math.PI + 0.5;
        uvBuffer.push(u, 1 - v);
      }
      var vector;
      (function correctUVs() {
        let a = new Vector3();
        let b = new Vector3();
        let c = new Vector3();
        let centroid = new Vector3();
        let uvA = new Vector2();
        let uvB = new Vector2();
        let uvC = new Vector2();
        for (let index = 0, j = 0; index < vertexBuffer.length; index += 9, j += 6) {
          a.set(vertexBuffer[index + 0], vertexBuffer[index + 1], vertexBuffer[index + 2]);
          b.set(vertexBuffer[index + 3], vertexBuffer[index + 4], vertexBuffer[index + 5]);
          c.set(vertexBuffer[index + 6], vertexBuffer[index + 7], vertexBuffer[index + 8]);
          uvA.set(uvBuffer[j + 0], uvBuffer[j + 1]);
          uvB.set(uvBuffer[j + 2], uvBuffer[j + 3]);
          uvC.set(uvBuffer[j + 4], uvBuffer[j + 5]);
          centroid.copy(a).add(b).add(c).divideScalar(3);
          let azi = azimuth(centroid);
          correctUV(uvA, j + 0, a, azi);
          correctUV(uvB, j + 2, b, azi);
          correctUV(uvC, j + 4, c, azi);
        }
      })();
      (function correctSeam() {
        for (let index = 0; index < uvBuffer.length; index += 6) {
          let x0 = uvBuffer[index + 0];
          let x1 = uvBuffer[index + 2];
          let x2 = uvBuffer[index + 4];
          let max = Math.max(x0, x1, x2);
          let min = Math.min(x0, x1, x2);
          if (max > 0.9 && min < 0.1) {
            if (x0 < 0.2) {
              uvBuffer[index + 0] += 1;
            }
            if (x1 < 0.2) {
              uvBuffer[index + 2] += 1;
            }
            if (x2 < 0.2) {
              uvBuffer[index + 4] += 1;
            }
          }
        }
      })();
    })();
    this.addAttribute("position", new GeometryAttribute(new Float32Array(vertexBuffer), 3));
    this.addAttribute("normal", new GeometryAttribute(new Float32Array(vertexBuffer.slice()), 3));
    this.addAttribute("uv", new GeometryAttribute(new Float32Array(uvBuffer), 2));
    if (detail === 0) {
      this.computeVertexNormals();
    } else {
      this.normalizeNormals();
    }
  }
}
class IcosahedronGeometry extends PolyhedronGeometry {
  constructor(radius, detail) {
    let t = (1 + Math.sqrt(5)) / 2;
    super([-1, t, 0, 1, t, 0, -1, -t, 0, 1, -t, 0, 0, -1, t, 0, 1, t, 0, -1, -t, 0, 1, -t, t, 0, -1, t, 0, 1, -t, 0, -1, -t, 0, 1], [0, 11, 5, 0, 5, 1, 0, 1, 7, 0, 7, 10, 0, 10, 11, 1, 5, 9, 5, 11, 4, 11, 10, 2, 10, 7, 6, 7, 1, 8, 3, 9, 4, 3, 4, 2, 3, 2, 6, 3, 6, 8, 3, 8, 9, 4, 9, 5, 2, 4, 11, 6, 2, 10, 8, 6, 7, 9, 8, 1], radius, detail);
  }
}
class OctahedronGeometry extends PolyhedronGeometry {
  constructor(radius = 1, detail = 0) {
    super([1, 0, 0, -1, 0, 0, 0, 1, 0, 0, -1, 0, 0, 0, 1, 0, 0, -1], [0, 2, 4, 0, 4, 3, 0, 3, 5, 0, 5, 2, 1, 2, 5, 1, 5, 3, 1, 3, 4, 1, 4, 2], radius, detail);
    this.type = "OctahedronGeometry";
    this.parameters = {
      radius: radius,
      detail: detail
    };
  }
}
OctahedronGeometry.fromJSON = function (data) {
  return new OctahedronGeometry(data.radius, data.detail);
};
class RingGeometry extends Geometry {
  constructor(innerRadius = 0.5, outerRadius = 1, thetaSegments = 8, phiSegments = 1, thetaStart = 0, thetaLength = Math.PI * 2) {
    super();
    var segment;
    var j;
    var i;
    var indices = [];
    var vertices = [];
    var normals = [];
    var uvs = [];
    var radius = innerRadius;
    var radiusStep = (outerRadius - innerRadius) / phiSegments;
    var vertex = new Vector3();
    var uv = new Vector2();
    for (j = 0; j <= phiSegments; j++) {
      for (i = 0; i <= thetaSegments; i++) {
        segment = thetaStart + i / thetaSegments * thetaLength;
        vertex.x = radius * Math.cos(segment);
        vertex.y = radius * Math.sin(segment);
        vertices.push(vertex.x, vertex.y, vertex.z);
        normals.push(0, 0, 1);
        uv.x = (vertex.x / outerRadius + 1) / 2;
        uv.y = (vertex.y / outerRadius + 1) / 2;
        uvs.push(uv.x, uv.y);
      }
      radius += radiusStep;
    }
    for (j = 0; j < phiSegments; j++) {
      var thetaSegmentLevel = j * (thetaSegments + 1);
      for (i = 0; i < thetaSegments; i++) {
        var a = segment = i + thetaSegmentLevel;
        var b = segment + thetaSegments + 1;
        var c = segment + thetaSegments + 2;
        var d = segment + 1;
        indices.push(a, b, d);
        indices.push(b, c, d);
      }
    }
    this.index = new (Geometry.arrayNeedsUint32(indices) ? Uint32Array : Uint16Array)(indices);
    this.addAttribute("position", new GeometryAttribute(new Float32Array(vertices), 3));
    this.addAttribute("normal", new GeometryAttribute(new Float32Array(normals), 3));
    this.addAttribute("uv", new GeometryAttribute(new Float32Array(uvs), 2));
  }
}
class SphereGeometry extends Geometry {
  constructor(radius = 1, widthSegments = 8, heightSegments = 6, phiStart = 0, phiLength = Math.PI * 2, thetaStart = 0, thetaLength = Math.PI) {
    super();
    widthSegments = Math.max(3, Math.floor(widthSegments));
    heightSegments = Math.max(2, Math.floor(heightSegments));
    let ix;
    let iy;
    let thetaEnd = thetaStart + thetaLength;
    let index = 0;
    let grid = [];
    let vertex = new Vector3();
    let normal = new Vector3();
    let indices = [];
    let vertices = [];
    let normals = [];
    let uvs = [];
    for (iy = 0; iy <= heightSegments; iy++) {
      let verticesRow = [];
      let v = iy / heightSegments;
      for (ix = 0; ix <= widthSegments; ix++) {
        let u = ix / widthSegments;
        vertex.x = -radius * Math.cos(phiStart + u * phiLength) * Math.sin(thetaStart + v * thetaLength);
        vertex.y = radius * Math.cos(thetaStart + v * thetaLength);
        vertex.z = radius * Math.sin(phiStart + u * phiLength) * Math.sin(thetaStart + v * thetaLength);
        vertices.push(vertex.x, vertex.y, vertex.z);
        normal.set(vertex.x, vertex.y, vertex.z).normalize();
        normals.push(normal.x, normal.y, normal.z);
        uvs.push(u, 1 - v);
        verticesRow.push(index++);
      }
      grid.push(verticesRow);
    }
    for (iy = 0; iy < heightSegments; iy++) {
      for (ix = 0; ix < widthSegments; ix++) {
        let a = grid[iy][ix + 1];
        let b = grid[iy][ix];
        let c = grid[iy + 1][ix];
        let d = grid[iy + 1][ix + 1];
        if (iy !== 0 || thetaStart > 0) {
          indices.push(a, b, d);
        }
        if (iy !== heightSegments - 1 || thetaEnd < Math.PI) {
          indices.push(b, c, d);
        }
      }
    }
    this.index = new (Geometry.arrayNeedsUint32(indices) ? Uint32Array : Uint16Array)(indices);
    this.addAttribute("position", new GeometryAttribute(new Float32Array(vertices), 3));
    this.addAttribute("normal", new GeometryAttribute(new Float32Array(normals), 3));
    this.addAttribute("uv", new GeometryAttribute(new Float32Array(uvs), 2));
  }
}
class TorusKnotGeometry extends Geometry {
  constructor(radius = 1, tube = 0.4, tubularSegments = 64, radialSegments = 8, p = 2, q = 3) {
    super();
    let i;
    let j;
    let indices = [];
    let vertices = [];
    let normals = [];
    let uvs = [];
    let vertex = new Vector3();
    let normal = new Vector3();
    let P1 = new Vector3();
    let P2 = new Vector3();
    let B = new Vector3();
    let T = new Vector3();
    let N = new Vector3();
    for (i = 0; i <= tubularSegments; ++i) {
      let u = i / tubularSegments * p * Math.PI * 2;
      calculatePositionOnCurve(u, p, q, radius, P1);
      calculatePositionOnCurve(u + 0.01, p, q, radius, P2);
      T.subVectors(P2, P1);
      N.addVectors(P2, P1);
      B.crossVectors(T, N);
      N.crossVectors(B, T);
      B.normalize();
      N.normalize();
      j = 0;
      for (; j <= radialSegments; ++j) {
        let v = j / radialSegments * Math.PI * 2;
        let cx = -tube * Math.cos(v);
        let cy = tube * Math.sin(v);
        vertex.x = P1.x + (cx * N.x + cy * B.x);
        vertex.y = P1.y + (cx * N.y + cy * B.y);
        vertex.z = P1.z + (cx * N.z + cy * B.z);
        vertices.push(vertex.x, vertex.y, vertex.z);
        normal.subVectors(vertex, P1).normalize();
        normals.push(normal.x, normal.y, normal.z);
        uvs.push(i / tubularSegments);
        uvs.push(j / radialSegments);
      }
    }
    for (j = 1; j <= tubularSegments; j++) {
      for (i = 1; i <= radialSegments; i++) {
        let a = (radialSegments + 1) * (j - 1) + (i - 1);
        let b = (radialSegments + 1) * j + (i - 1);
        let c = (radialSegments + 1) * j + i;
        let d = (radialSegments + 1) * (j - 1) + i;
        indices.push(a, b, d);
        indices.push(b, c, d);
      }
    }
    function calculatePositionOnCurve(u, p, q, radius, position) {
      let cu = Math.cos(u);
      let su = Math.sin(u);
      let quOverP = q / p * u;
      let cs = Math.cos(quOverP);
      position.x = radius * (2 + cs) * 0.5 * cu;
      position.y = radius * (2 + cs) * su * 0.5;
      position.z = radius * Math.sin(quOverP) * 0.5;
    }
    this.index = new (Geometry.arrayNeedsUint32(indices) ? Uint32Array : Uint16Array)(indices);
    this.addAttribute("position", new GeometryAttribute(new Float32Array(vertices), 3));
    this.addAttribute("normal", new GeometryAttribute(new Float32Array(normals), 3));
    this.addAttribute("uv", new GeometryAttribute(new Float32Array(uvs), 2));
  }
}
Class(function Interaction3D(_camera) {
  Inherit(this, Component);
  const _this = this;
  let _hover;
  let _click;
  var _lastOnUpdate;
  var _maximumVRHitDistance;
  var _v3 = new Vector3();
  var _plane = new Plane();
  var _input = {};
  var _cacheHits = [];
  var _enabled = true;
  _this.ID = Utils.timestamp();
  _camera = _camera || World.CAMERA;
  var _ray = _this.initClass(Raycaster, _camera);
  var _meshes = [];
  var _test = [];
  var _event = {};
  const PROHIBITED_ELEMENTS = ["hit", "prevent_interaction3d"];
  function checkIfProhibited(element) {
    let el = element;
    while (el) {
      if (el.classList) {
        for (let index = 0; index < PROHIBITED_ELEMENTS.length; index++) {
          if (el.classList.contains(PROHIBITED_ELEMENTS[index])) {
            return true;
          }
        }
      }
      el = el.parentNode;
    }
    return false;
  }
  function parseMeshes(meshes) {
    if (!Array.isArray(meshes)) {
      meshes = [meshes];
    }
    let output = [];
    meshes.forEach(function checkMesh(obj) {
      if (obj.isOcclusionMesh) {
        return;
      }
      if (obj.hitArea || obj.hitMesh) {
        obj = function initHitMesh(obj) {
          obj.hitMesh ||= new Mesh(obj.hitArea);
          obj.add(obj.hitMesh);
          obj = obj.hitMesh;
          obj.isHitMesh = true;
          obj.shader.neverRender = true;
          return obj;
        }(obj);
      }
      if (typeof obj.isHitMesh == "boolean") {
        obj.mouseEnabled = function (visible) {
          if (visible) {
            if (!~_meshes.indexOf(obj)) {
              _meshes.push(obj);
            }
          } else {
            _meshes.remove(obj);
          }
        };
        output.push(obj);
      } else {
        output.push(obj);
      }
      if (obj.children.length) {
        obj.children.forEach(checkMesh);
      }
    });
    return output;
  }
  function testObjects() {
    _test.length = 0;
    for (let index = _meshes.length - 1; index > -1; index--) {
      let obj = _meshes[index];
      if (obj.determineVisible()) {
        _test.push(obj);
      }
    }
    return _test;
  }
  function start(event) {
    if (_input.type == "2d") {
      let element = document.elementFromPoint(Math.clamp(event.x || 0, 0, Stage.width), Math.clamp(event.y || 0, 0, Stage.height));
      if (element && checkIfProhibited(element) || GLUI.HIT) {
        return;
      }
    }
    if (!_enabled) {
      return;
    }
    let hit = move(event);
    if (_input.type == "3d") {
      _this.events.fire(Interaction3D.EXTERNAL_PRESS);
    }
    if (hit) {
      _click = hit.object;
      _click.time = Render.TIME;
    } else {
      _click = null;
    }
  }
  function moveHand(event) {
    if (!_enabled) {
      return;
    }
    _cacheHits.length = 0;
    for (let index = 0; index < _input.obj.length; index++) {
      let obj = _input.obj[index];
      _v3.set(0, 0, -1).applyQuaternion(obj.quaternion);
      let hit = _ray.checkFromValues(testObjects(), obj.position, _v3)[0];
      if (hit) {
        _cacheHits.push(hit);
      }
    }
    _cacheHits.sort((a, b) => a.distance - b.distance);
    let hit = _cacheHits[0];
    if (!hit || hit.object != _lastOnUpdate) {
      if (_lastOnUpdate && _lastOnUpdate.onMissUpdate) {
        _lastOnUpdate.onMissUpdate();
      }
      _lastOnUpdate = null;
    }
    if (hit) {
      let mesh = hit.object;
      if (mesh.onHitUpdate) {
        hit.usingFinger = true;
        _lastOnUpdate = mesh;
        mesh.onHitUpdate(hit);
        return false;
      }
      if (!mesh._debounceFingerClick || Render.TIME - mesh._debounceFingerClick > 1000) {
        if (hit.distance < 0.01) {
          _click = mesh;
          triggerClick(mesh, hit);
          mesh._debounceFingerClick = Render.TIME;
        } else if (!_hover) {
          _hover = mesh;
          triggerHover("over", mesh, hit);
        }
      } else if (_hover) {
        triggerHover("out", _hover);
        _hover = null;
      }
    } else if (_hover) {
      triggerHover("out", _hover);
      _hover = null;
    }
  }
  function move(event) {
    if (_input.type == "2d") {
      let element = document.elementFromPoint(Math.clamp(event.x || 0, 0, Stage.width), Math.clamp(event.y || 0, 0, Stage.height));
      if (element && checkIfProhibited(element)) {
        return;
      }
    }
    if (!_enabled) {
      Interaction3D.requestCursor("auto", _this);
      return;
    }
    let hit;
    if (_input.type == "2d") {
      hit = _ray.checkHit(testObjects(), _input.position, _input.rect || Stage)[0];
    } else {
      _input.obj.hideBeam();
      _v3.set(0, 0, -1).applyQuaternion(_input.obj.group.getWorldQuaternion());
      hit = _ray.checkFromValues(testObjects(), _input.obj.group.getWorldPosition(), _v3)[0];
    }
    if (!hit || hit.object != _lastOnUpdate) {
      if (_lastOnUpdate && _lastOnUpdate.onMissUpdate) {
        _lastOnUpdate.onMissUpdate();
      }
      _lastOnUpdate = null;
    }
    if (hit) {
      _this.intersecting = true;
      let mesh = hit.object;
      if (_input.type == "3d") {
        let max = _maximumVRHitDistance || Interaction3D.maximumVRHitDistance;
        if (typeof mesh.maximumVRHitDistance == "number" && mesh.maximumVRHitDistance > 0) {
          max = mesh.maximumVRHitDistance;
        }
        if (mesh.onHitUpdate && hit.distance > max) {
          return false;
        }
        _input.obj.showBeam();
        if (_input.obj.setHitPosition) {
          _input.obj.setHitPosition(hit);
        }
      }
      if (mesh.onHitUpdate) {
        mesh.onHitUpdate(hit);
        _lastOnUpdate = mesh;
        return false;
      } else {
        if (_hover !== mesh) {
          if (_hover) {
            triggerHover("out", _hover, hit);
          }
          _hover = mesh;
          triggerHover("over", _hover, hit);
          if (_hover.__clickCallback) {
            Interaction3D.requestCursor("pointer", _this);
          } else {
            Interaction3D.requestCursor("auto", _this);
          }
        } else {
          (function triggerMove(mesh, hit) {
            _event.action = "move";
            _event.mesh = mesh;
            _event.hit = hit;
            _this.events.fire(Interaction3D.MOVE, _event, true);
            if (mesh["__moveCallback" + _this.ID]) {
              mesh["__moveCallback" + _this.ID](_event);
            }
          })(_hover, hit);
        }
        return hit;
      }
    }
    _this.intersecting = false;
    end();
    if (_input.obj && _input.obj.setHitPosition) {
      _input.obj.setHitPosition(false);
    }
    return false;
  }
  function end() {
    if (_hover) {
      triggerHover("out", _hover, null);
      _hover = null;
      Interaction3D.requestCursor(_this.cursor, _this);
    }
  }
  function click(event) {
    if (_input.type == "3d") {
      _this.events.fire(Interaction3D.EXTERNAL_RELEASE);
    }
    if (!_this.enabled) {
      return;
    }
    if (!_click) {
      return;
    }
    let hit;
    let element = document.elementFromPoint(Math.clamp(event.x || 0, 0, Stage.width), Math.clamp(event.y || 0, 0, Stage.height));
    if (!element || !checkIfProhibited(element)) {
      if (_input.type == "2d") {
        if (GLUI.HIT) {
          return;
        }
        hit = _ray.checkHit(testObjects(), _input.position, _input.rect)[0];
      } else {
        _v3.set(0, 0, -1).applyQuaternion(_input.obj.group.getWorldQuaternion());
        hit = _ray.checkFromValues(testObjects(), _input.obj.group.getWorldPosition(), _v3)[0];
      }
      if (hit && hit.object === _click) {
        triggerClick(_click, hit);
      }
      _click = null;
    }
  }
  function triggerHover(action, mesh, hit) {
    _event.action = action;
    _event.mesh = mesh;
    _event.hit = hit;
    _this.events.fire(Interaction3D.HOVER, _event, true);
    if (_hover.__hoverCallback) {
      _hover.__hoverCallback(_event);
    }
  }
  function triggerClick(mesh, hit) {
    _event.action = "click";
    _event.mesh = mesh;
    _event.hit = hit;
    _this.events.fire(Interaction3D.CLICK, _event, true);
    if (_click.__clickCallback) {
      _click.__clickCallback(_event);
    }
  }
  function vrInputButton(event) {
    if (event.label == "trigger") {
      if (event.pressed) {
        start(event);
      } else {
        click(event);
      }
    }
  }
  this.cursor = "auto";
  _ray.testVisibility = true;
  this.set("camera", c => {
    _ray.camera = c;
  });
  this.add = function (meshes, hover, click, move, seo) {
    let seoRoot;
    if (!Array.isArray(meshes)) {
      meshes = parseMeshes(meshes);
    }
    if (move && typeof move != "function") {
      seo = move;
      move = null;
    }
    if (seo && seo.root) {
      seoRoot = seo.root;
      seo = seo.seo;
    }
    meshes.forEach((mesh, i) => {
      if (seo) {
        try {
          mesh._divFocus = _ => hover({
            action: "over",
            seo: true,
            mesh: mesh
          });
          mesh._divBlur = _ => hover({
            action: "out",
            seo: true,
            mesh: mesh
          });
          mesh._divSelect = _ => click({
            action: "click",
            seo: true,
            mesh: mesh
          });
          let {
            url: url,
            label: label,
            ...options
          } = Array.isArray(seo) ? seo[i] : seo;
          GLSEO.objectNode(mesh, seoRoot);
          mesh.seo.aLink(url, label, options);
        } catch (error) {
          if (Hydra.LOCAL) {
            console.warn("Could not add SEO to Interaction3D meshes", error);
          }
        }
      }
      mesh.hitDestroy = _ => _meshes.remove(mesh);
      if (hover) {
        mesh.__hoverCallback = hover;
      }
      if (click) {
        mesh.__clickCallback = click;
      }
      if (move) {
        mesh["__moveCallback" + _this.ID] = move;
      }
      _meshes.push(mesh);
    });
  };
  this.remove = function (meshes) {
    if (!Array.isArray(meshes)) {
      meshes = parseMeshes(meshes);
    }
    meshes.forEach(mesh => {
      if (mesh === _hover) {
        _hover = null;
        Interaction3D.requestCursor(_this.cursor, _this);
      }
      if (mesh.seo) {
        mesh.seo.unlink();
      }
      for (let index = _meshes.length - 1; index >= 0; index--) {
        if (mesh === _meshes[index]) {
          _meshes.splice(index, 1);
        }
      }
    });
  };
  this.set("testVisibility", v => _ray.testVisibility = v);
  this.set("input", obj => {
    if (_input && _input.obj) {
      if (_input.obj.isVrController) {
        _this.events.unsub(_input.obj, VRInput.BUTTON, vrInputButton);
      }
      if (_input.obj.setHitPosition) {
        _input.obj.setHitPosition(false);
      }
      if (_input.obj.hideBeam) {
        _input.obj.hideBeam();
      }
    }
    (_input = {}).obj = obj;
    _input.position = obj.group ? obj.group.position : obj;
    _input.quaternion = obj.group ? obj.group.quaternion : null;
    _input.type = typeof _input.position.z == "number" || Array.isArray(obj) ? "3d" : "2d";
    _input.rect = obj.rect;
    if (_input.type == "3d") {
      new Vector3();
      new Vector3();
    } else {
      new Vector2();
      new Vector2();
    }
    if (obj == Mouse) {
      (function addHandlers() {
        _this.events.sub(Mouse.input, Interaction.START, start);
        if (Device.mobile) {
          _this.events.sub(Mouse.input, Interaction.END, end);
        }
        _this.events.sub(Mouse.input, Interaction.MOVE, move);
        _this.events.sub(Mouse.input, Interaction.CLICK, click);
      })();
    } else {
      (function removeHandlers() {
        _this.events.unsub(Mouse.input, Interaction.START, start);
        if (Device.mobile) {
          _this.events.unsub(Mouse.input, Interaction.END, end);
        }
        _this.events.unsub(Mouse.input, Interaction.MOVE, move);
        _this.events.unsub(Mouse.input, Interaction.CLICK, click);
      })();
      if (Array.isArray(obj)) {
        _this.startRender(moveHand);
        _this.stopRender(move);
      } else {
        _this.events.sub(obj, VRInput.BUTTON, vrInputButton);
        _this.startRender(move);
        _this.stopRender(moveHand);
      }
    }
  });
  this.get("input", _ => _input);
  this.get("enabled", _ => _enabled);
  this.set("enabled", v => {
    if (!(_enabled = v)) {
      if (_hover) {
        triggerHover("out", _hover, null);
      }
      _hover = null;
      if (_input && _input.obj) {
        if (_input.obj.setHitPosition) {
          _input.obj.setHitPosition(false);
        }
        if (_input.obj.hideBeam) {
          _input.obj.hideBeam();
        }
      }
    }
  });
  this.checkObjectHit = function (object, mouse, rect = Stage) {
    return _ray.checkHit(object, mouse, rect)[0];
  };
  this.checkObjectFromValues = function (object, origin, direction) {
    return _ray.checkFromValues(object, origin, direction)[0];
  };
  this.getObjectHitLocalCoords = function (v, object, mouse, rect = Stage) {
    let hit = _this.checkObjectHit(object, mouse, rect);
    if (hit) {
      v.copy(hit.point);
      return hit.object.worldToLocal(v);
    } else {
      _plane.normal.set(0, 0, 1).applyQuaternion(object.getWorldQuaternion());
      _plane.constant = -object.getWorldPosition().dot(_plane.normal);
      _ray.ray.intersectPlane(_plane, v);
      return object.worldToLocal(v);
    }
  };
  this.get("maximumVRHitDistance", () => _maximumVRHitDistance);
  this.set("maximumVRHitDistance", value => {
    if (value) {
      if (typeof value == "number" && value > 0) {
        _maximumVRHitDistance = value;
      }
    } else {
      _maximumVRHitDistance = undefined;
    }
  });
}, () => {
  Interaction3D.HOVER = "interaction3d_hover";
  Interaction3D.CLICK = "interaction3d_click";
  Interaction3D.MOVE = "interaction3d_move";
  Interaction3D.EXTERNAL_PRESS = "interaction3d_ext_press";
  Interaction3D.EXTERNAL_RELEASE = "interaction3d_ext_release";
  var _cursorObj;
  var _map = new Map();
  var _input = Mouse;
  var _maximumVRHitDistance = 5;
  Interaction3D.find = function (camera) {
    camera = camera.camera || camera;
    if (!_map.has(camera)) {
      let interaction = new Interaction3D(camera);
      interaction.input = _input;
      _map.set(camera, interaction);
    }
    return _map.get(camera);
  };
  Interaction3D.useInput = function (obj) {
    if (_input != obj) {
      for (let [camera, interaction] of _map) {
        interaction.input = obj;
      }
      _input = obj;
    }
  };
  Interaction3D.requestCursor = function (cursor, obj) {
    if (obj.forceCursor) {
      cursor = obj.forceCursor;
    }
    if (cursor == "pointer") {
      _cursorObj = obj;
      Stage.cursor(cursor);
    }
    if (cursor == "auto" && _cursorObj == obj) {
      Stage.cursor(cursor);
      _cursorObj = null;
    }
  };
  Object.defineProperty(Interaction3D, "maximumVRHitDistance", {
    get: () => _maximumVRHitDistance,
    set(value) {
      if (value) {
        if (typeof value == "number" && value > 0) {
          _maximumVRHitDistance = value;
        }
      } else {
        _maximumVRHitDistance = 5;
      }
    }
  });
});
Class(function Lighting() {
  Inherit(this, Component);
  const _this = this;
  var _activeScene;
  var _scenes = {};
  function loop() {
    decomposeLights(_activeScene.lights);
    if (_this.UBO) {
      let shader = _activeScene.shaders.start();
      if (shader) {
        updateArrays(shader);
        if (_activeScene.ubo.created) {
          _activeScene.ubo.update();
        } else {
          createUBO(shader.uniforms);
        }
      }
    } else {
      let shader = _activeScene.shaders.start();
      while (shader) {
        updateArrays(shader);
        shader = _activeScene.shaders.next();
      }
    }
  }
  function createUBO(uniforms) {
    if (uniforms.lightPos) {
      _activeScene.ubo.created = true;
      _activeScene.ubo.push(uniforms.lightPos);
      _activeScene.ubo.push(uniforms.lightColor);
      _activeScene.ubo.push(uniforms.lightData);
      _activeScene.ubo.push(uniforms.lightData2);
      _activeScene.ubo.push(uniforms.lightData3);
      _activeScene.ubo.push(uniforms.lightProperties);
      _activeScene.ubo.upload();
    }
  }
  function decomposeLights(lights) {
    for (let index = lights.length - 1; index > -1; index--) {
      let light = lights[index];
      if (!light._decomposedTime || !(Render.TIME - light._decomposedTime < 8)) {
        light._decomposedTime = Render.TIME;
        if (!light._parent) {
          light.updateMatrixWorld();
        }
        light._world ||= new Vector3();
        if (light.lockToLocal) {
          light._world.copy(light.position);
        } else {
          light.getWorldPosition(light._world);
        }
      }
    }
  }
  function updateArrays(shader) {
    let lighting = shader.__lighting;
    lighting.position.length = 0;
    lighting.color.length = 0;
    lighting.data.length = 0;
    lighting.data2.length = 0;
    lighting.data3.length = 0;
    lighting.properties.length = 0;
    for (let index = 0; index < _activeScene.lights.length; index++) {
      let light = _activeScene.lights[index];
      if (!light._world) {
        decomposeLights(_activeScene.lights);
      }
      lighting.position.push(light._world.x, light._world.y, light._world.z, 0);
      lighting.color.push(light.color.r, light.color.g, light.color.b, 0);
      lighting.data.push(light.data.x, light.data.y, light.data.z, light.data.w);
      lighting.data2.push(light.data2.x, light.data2.y, light.data2.z, light.data2.w);
      lighting.data3.push(light.data3.x, light.data3.y, light.data3.z, light.data3.w);
      lighting.properties.push(light.properties.x, light.properties.y, light.properties.z, light.properties.w);
    }
  }
  function findParentScene(obj3d) {
    if (!obj3d) {
      return _activeScene;
    }
    if (obj3d._lightingData) {
      return obj3d._lightingData;
    }
    let scene;
    let p = obj3d._parent;
    while (p) {
      if (p instanceof Scene && p._lightingData) {
        scene = p._lightingData;
      }
      p = p._parent;
    }
    scene ||= _activeScene;
    return scene;
  }
  this.fallbackAreaToPoint = false;
  this.scenes = _scenes;
  (async function () {
    await Hydra.ready();
    _this.createScene("default");
    _this.useScene("default");
  })();
  this.createScene = function (name, scene) {
    if (_scenes[name]) {
      return this;
    }
    let obj = {
      lights: [],
      renderShadows: [],
      ubo: new (window.Metal ? MetalUBO : UBO)(2),
      shaders: new LinkedList(),
      name: name
    };
    if (scene) {
      scene._lightingData = obj;
    }
    _scenes[name] = obj;
    return this;
  };
  this.useScene = function (name) {
    if (!(_activeScene = _scenes[name])) {
      throw `Scene ${name} not found`;
    }
    loop();
    return this;
  };
  this.destroyScene = function (name) {
    delete _scenes[name];
  };
  this.push = this.add = function (light) {
    _this.UBO = Renderer.UBO && !window.AURA && RenderManager.type != RenderManager.WEBVR;
    if (window.Metal) {
      _this.UBO = true;
    }
    let scene = findParentScene(light);
    scene.lights.push(light);
    if (light.isAreaLight) {
      scene.hasAreaLight = true;
    }
    if (!_this.startedLoop) {
      _this.startedLoop = true;
      if (RenderManager.type == RenderManager.WEBVR) {
        _this.startRender(loop, World.NUKE);
      } else {
        Render.onDrawFrame(loop);
      }
    }
  };
  this.remove = function (light) {
    _activeScene.lights.remove(light);
  };
  this.getLighting = function (shader, force) {
    if (shader.__lighting && !force) {
      return shader.__lighting;
    }
    let scene = findParentScene(shader.mesh);
    scene.shaders.push(shader);
    if (window.AreaLightUtil && scene.hasAreaLight) {
      AreaLightUtil.append(shader);
    }
    let lighting = shader.__lighting = {
      position: [],
      color: [],
      data: [],
      data2: [],
      data3: [],
      properties: []
    };
    if (!scene.lights.length) {
      return shader.__lighting;
    }
    let lightUBO = _this.UBO;
    shader.uniforms.lightPos = {
      type: "v4v",
      value: lighting.position,
      ignoreUIL: true,
      lightUBO: lightUBO,
      components: 4,
      metalIgnore: true
    };
    shader.uniforms.lightColor = {
      type: "v4v",
      value: lighting.color,
      ignoreUIL: true,
      lightUBO: lightUBO,
      components: 4,
      metalIgnore: true
    };
    shader.uniforms.lightData = {
      type: "v4v",
      value: lighting.data,
      ignoreUIL: true,
      lightUBO: lightUBO,
      components: 4,
      metalIgnore: true
    };
    shader.uniforms.lightData2 = {
      type: "v4v",
      value: lighting.data2,
      ignoreUIL: true,
      lightUBO: lightUBO,
      components: 4,
      metalIgnore: true
    };
    shader.uniforms.lightData3 = {
      type: "v4v",
      value: lighting.data3,
      ignoreUIL: true,
      lightUBO: lightUBO,
      components: 4,
      metalIgnore: true
    };
    shader.uniforms.lightProperties = {
      type: "v4v",
      value: lighting.properties,
      ignoreUIL: true,
      lightUBO: lightUBO,
      components: 4,
      metalIgnore: true
    };
    updateArrays(shader);
    if (_this.UBO && !_activeScene.ubo.created) {
      createUBO(shader.uniforms);
    }
    return shader.__lighting;
  };
  this.destroyShader = function (shader) {
    findParentScene(shader.mesh);
    _activeScene.shaders.remove(shader);
  };
  this.sort = function (callback) {
    _activeScene.lights.sort(callback);
  };
  this.addToShadowGroup = function (light) {
    findParentScene(light).renderShadows.push(light);
  };
  this.removeFromShadowGroup = function (light) {
    findParentScene(light);
    _activeScene.renderShadows.remove(light);
  };
  this.getShadowLights = function () {
    return _activeScene.renderShadows;
  };
  this.getShadowCount = function () {
    return _activeScene.renderShadows.length;
  };
  this.initShadowShader = function (object, mesh) {
    let scene;
    let shader = object.shader || object;
    if (shader.mesh) {
      let p = shader.mesh._parent;
      while (p) {
        if (p instanceof Scene && p._lightingData) {
          scene = p._lightingData;
        }
        p = p._parent;
      }
    }
    scene ||= _activeScene;
    if (!World.RENDERER.shadows || scene.renderShadows.length == 0) {
      return "";
    }
    if (!shader._gl) {
      shader.upload();
    }
    let vsName = shader.vsName;
    let fsName = "ShadowDepth";
    if (shader.customShadowShader) {
      fsName = shader.customShadowShader;
    }
    shader.shadow = new Shader(vsName, fsName, {
      receiveLight: shader.receiveLight,
      UILPrefix: shader.UILPrefix,
      precision: "high",
      customCompile: vsName + " " + fsName
    });
    if (shader.vertexShader) {
      shader.shadow.vertexShader = shader.vertexShader;
    }
    if (shader.restoreVS) {
      shader.shadow.vertexShader = shader.restoreVS;
    }
    if (shader.customCompile) {
      shader.shadow.customCompile = shader.customCompile + "_shadow";
    }
    if (shader.defines) {
      shader.shadow.defines = shader.defines;
      shader.shadow.resetProgram();
    }
    shader.shadow.lights = shader.lights;
    shader.shadow.isShadow = true;
    shader.copyUniformsTo(shader.shadow, true);
    shader.shadow.upload();
  };
  this.getShadowUniforms = function (shader) {
    let scene;
    if (shader.mesh) {
      let p = shader.mesh._parent;
      while (p) {
        if (p instanceof Scene && p._lightingData) {
          scene = p._lightingData;
        }
        p = p._parent;
      }
    }
    scene ||= _activeScene;
    if (World.RENDERER.shadows && scene.renderShadows.length != 0) {
      return [`\n#define SHADOW_MAPS ${scene.renderShadows.length}`, World.RENDERER.shadows == Renderer.SHADOWS_LOW ? "#define SHADOWS_LOW" : "", World.RENDERER.shadows == Renderer.SHADOWS_MED ? "#define SHADOWS_MED" : "", World.RENDERER.shadows == Renderer.SHADOWS_HIGH ? "#define SHADOWS_HIGH" : "", `uniform sampler2D shadowMap[${scene.renderShadows.length}];`, `uniform mat4 shadowMatrix[${scene.renderShadows.length}];`, `uniform vec3 shadowLightPos[${scene.renderShadows.length}];`, `uniform float shadowSize[${scene.renderShadows.length}];`].join("\n");
    } else {
      return "";
    }
  };
  this.bindUBO = function (shader) {
    if (_activeScene.ubo.created) {
      _activeScene.ubo.bind(shader, "lights");
    }
  };
  this.fallbackAreaToPointTest = function () {
    return _this.fallbackAreaToPoint;
  };
  this.get("activeScene", _ => _activeScene);
  this.renderShadowsAllowLight = function (object, light) {
    if (!object._renderShadowsAllowLights) {
      let allowed = new WeakMap();
      object._renderShadowsAllowLights = allowed;
      let prevOnBeforeRenderShadow = object.onBeforeRenderShadow;
      object.onBeforeRenderShadow = function (renderLight) {
        let result = prevOnBeforeRenderShadow && prevOnBeforeRenderShadow.apply(this, arguments);
        return !allowed.has(renderLight) || result;
      };
    }
    object._renderShadowsAllowLights.set(light.light || light, true);
  };
}, "static");
class Shadow {
  constructor(light) {
    this.light = light;
    this.camera = new PerspectiveCamera(60, 1, 0.1, 50);
    this.target = new Vector3();
    this.rt = new RenderTarget(1024, 1024);
    this.rt.createDepthTexture();
    this.enabled = true;
    this._size = 1024;
    this._fov = 60;
    this._far = 50;
    this._near = 0.1;
    light.add(this.camera);
  }
  destroy() {
    this.rt.destroy();
  }
  set fov(value) {
    this._fov = value;
    this.camera.fov = value;
    this.camera.updateProjectionMatrix();
    if (value == -1) {
      this.camera = new OrthographicCamera(-5, 5, 5, -5, 0.1, 50);
    }
  }
  get fov() {
    return this._fov;
  }
  set area(value) {
    this._area = value;
    this.camera.left = -value;
    this.camera.right = value;
    this.camera.top = value;
    this.camera.bottom = -value;
    this.camera.updateProjectionMatrix();
  }
  get area() {
    return this._area;
  }
  set far(value) {
    this._far = value;
    this.camera.far = value;
    this.camera.updateProjectionMatrix();
  }
  get far() {
    return this._far;
  }
  set near(value) {
    this._near = value;
    this.camera.near = value;
    this.camera.updateProjectionMatrix();
  }
  get near() {
    return this._near;
  }
  set size(value) {
    this._size = value;
    this.rt.setSize(value, value);
  }
  get size() {
    return this._size;
  }
}


export default {};
