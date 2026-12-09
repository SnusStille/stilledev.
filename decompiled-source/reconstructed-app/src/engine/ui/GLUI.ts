// @ts-nocheck
/**
 * ActiveTheory GLUI - High Performance 3D Canvas User Interface
 * GLUIObject, GLUIText, SDF Font Rendering, Canvas Overlays
 */

import '../math/HydraMath';

class GLUIObject {
  constructor(width, height, map, customCompile) {
    let shader = this.textureShader = new Shader("GLUIObject", {
      tMap: {
        value: null
      },
      uAlpha: {
        type: "f",
        value: 1
      },
      transparent: true,
      depthTest: false,
      customCompile: customCompile
    });
    shader.persists = true;
    if (!map) {
      shader.visible = false;
    }
    this.usingMap = map != null && map != "empty" && map != "";
    this.tMap = shader.uniforms.tMap;
    this.group = new Group();
    this.alpha = 1;
    this._x = 0;
    this._y = 0;
    this._z = 0;
    this._scaleX = 1;
    this._scaleY = 1;
    this._scale = 1;
    this._rotation = 0;
    this.multiTween = true;
    this.children = [];
    this.dimensions = new Vector3(width, height, 1);
    this._shader = shader;
    this.mesh = new Mesh(GLUIObject.getGeometry("2d"), shader);
    this.mesh.glui = this;
    this.group.add(this.mesh);
    shader.mesh = this.mesh;
    if (window.GLSEO) {
      GLSEO.objectNode(this);
    }
    this.bg(typeof map == "string" ? map.includes(["#", "0x"]) ? map : map === "empty" || map === "" ? null : Utils3D.getTexture(map, {
      premultiplyAlpha: false
    }) : map);
    const _this = this;
    this.mesh.onBeforeRender = _ => {
      if (!_this.mesh.determineVisible() && _this.firstRender) {
        return;
      }
      let alpha = _this.getAlpha();
      if (_this.mesh.shader.uniforms.uAlpha) {
        _this.mesh.shader.uniforms.uAlpha.value = alpha;
      }
      if (_this.usingMap) {
        if (alpha < 0.001) {
          _this.mesh.neverRender = true;
          _this.mesh.shader.visible = false;
          if (!_this.isDirty && _this.firstRender) {
            return;
          }
        } else {
          _this.mesh.neverRender = false;
          _this.mesh.shader.visible = true;
        }
      }
      if (!_this.isDirty && _this.firstRender) {
        return;
      }
      if (RenderStats.active) {
        RenderStats.update("GLUIObject", 1, _this.mesh.shader.vsName + "|" + _this.mesh.shader.fsName, _this.mesh);
      }
      _this.group.position.x = _this._x;
      _this.group.position.y = _this._3d ? _this._y : -_this._y;
      _this.group.position.z = _this._z;
      if (_this.scale != 1) {
        _this.group.position.x += (_this.dimensions.x - _this.dimensions.x * _this.scale) / 2;
        _this.group.position.y -= (_this.dimensions.y - _this.dimensions.y * _this.scale) / 2;
      }
      _this.mesh.shader;
      if (_this.calcMask) {
        let v = _this.isMasked;
        v.copy(v.origin);
        _this.group.localToWorld(v);
        v.z = v.width;
        v.w = v.height;
      }
      if (map) {
        if (!_this.corners) {
          _this.mesh.scale.set(1, 1, 1).multiply(_this.dimensions);
          _this.group.scale.x = _this._scaleX * _this._scale;
          _this.group.scale.y = _this._scaleY * _this._scale;
        }
      } else {
        _this.group.scale.set(_this._scaleX * _this._scale, _this._scaleY * _this._scale, 1);
      }
      if (_this._3d) {
        if (_this.anchor && _this.anchor._parent) {
          _this.anchor.position.copy(_this.group.position);
          _this.anchor.scale.copy(_this.group.scale);
          _this.anchor.quaternion.setFromEuler(_this._rotation);
          _this.anchor.isDirty = true;
        } else {
          _this.group.quaternion.setFromEuler(_this._rotation);
          _this.group.matrixDirty = true;
        }
      } else {
        _this.group.rotation.z = Math.radians(_this._rotation);
      }
      if (!_this.firstRender) {
        _this.group.updateMatrixWorld(true);
        _this.firstRender = true;
        if (_this.onMountedHook) {
          _this.onMountedHook();
        }
      }
      _this.isDirty = false;
    };
    _this.isDirty = true;
  }
  get width() {
    return this.dimensions.x;
  }
  set width(w) {
    let dirty = Math.abs(this.dimensions.x - w) > Base3D.DIRTY_EPSILON;
    this.dimensions.x = w;
    if (dirty) {
      this.isDirty = true;
      if (this.__internalDirty) {
        this.__internalDirty();
      }
    }
  }
  get height() {
    return this.dimensions.y;
  }
  set height(h) {
    let dirty = Math.abs(this.dimensions.y - h) > Base3D.DIRTY_EPSILON;
    this.dimensions.y = h;
    if (dirty) {
      this.isDirty = true;
      if (this.__internalDirty) {
        this.__internalDirty();
      }
    }
  }
  get x() {
    return this._x;
  }
  set x(v) {
    let dirty = Math.abs(this._x - v) > Base3D.DIRTY_EPSILON;
    this._x = v;
    if (dirty) {
      this.isDirty = true;
      if (this.__internalDirty) {
        this.__internalDirty();
      }
    }
  }
  get y() {
    return this._y;
  }
  set y(v) {
    let dirty = Math.abs(this._y - v) > Base3D.DIRTY_EPSILON;
    this._y = v;
    if (dirty) {
      this.isDirty = true;
      if (this.__internalDirty) {
        this.__internalDirty();
      }
    }
  }
  get z() {
    return this._z;
  }
  set z(v) {
    let dirty = Math.abs(this._z - v) > Base3D.DIRTY_EPSILON;
    this._z = v;
    if (dirty) {
      this.isDirty = true;
      if (this.__internalDirty) {
        this.__internalDirty();
      }
    }
  }
  get scale() {
    return this._scale;
  }
  set scale(v) {
    let dirty = Math.abs(this._scale - v) > Base3D.DIRTY_EPSILON;
    this._scale = v;
    if (dirty) {
      this.isDirty = true;
      if (this.__internalDirty) {
        this.__internalDirty();
      }
    }
  }
  get scaleX() {
    return this._scaleX;
  }
  set scaleX(v) {
    let dirty = Math.abs(this._scaleX - v) > Base3D.DIRTY_EPSILON;
    this._scaleX = v;
    if (dirty) {
      this.isDirty = true;
      if (this.__internalDirty) {
        this.__internalDirty();
      }
    }
  }
  get scaleY() {
    return this._scaleY;
  }
  set scaleY(v) {
    let dirty = Math.abs(this._scaleY - v) > Base3D.DIRTY_EPSILON;
    this._scaleY = v;
    if (dirty) {
      this.isDirty = true;
      if (this.__internalDirty) {
        this.__internalDirty();
      }
    }
  }
  get rotation() {
    return this._rotation;
  }
  set rotation(v) {
    let dirty = Math.abs(this._rotation - v) > Base3D.DIRTY_EPSILON;
    this._rotation = v;
    if (dirty) {
      this.isDirty = true;
      if (this.__internalDirty) {
        this.__internalDirty();
      }
    }
  }
  style(props) {
    for (let prop in props) {
      if (this[prop] !== undefined) {
        this[prop] = props[prop];
      }
    }
    return this;
  }
  size(width, height) {
    this.width = width;
    this.height = height;
    if (this.corners) {
      this.corners.update();
    }
    return this;
  }
  add($obj) {
    $obj?.parent?.children?.remove($obj);
    $obj.parent = this;
    this.group.add($obj.group);
    this.children.push($obj);
    if (this.isMasked) {
      $obj.mask(this.isMasked, this.maskShader);
    }
    if (this._3d && !$obj._3d) {
      $obj.enable3D();
    }
    if (this.deferred) {
      $obj.deferRender(true);
      if ($obj.anchor && this.anchor) {
        this.anchor.add($obj.anchor);
      }
    }
    return this;
  }
  interact(over, click, camera = World.CAMERA, url, label, options) {
    if (typeof camera == "string") {
      options = label;
      label = url;
      url = camera;
      camera = World.CAMERA;
    }
    const bubble = (event, fn) => {
      event.stopPropagation = function () {
        event._stopProp = true;
      };
      let parent = this._parent;
      while (parent) {
        if (event._stopProp) {
          return;
        }
        parent[fn]?.(event);
        parent = parent.parent;
      }
    };
    this._onOver = event => {
      bubble(event, "_onChildHover");
      over(event);
    };
    this._onClick = event => {
      bubble(event, "_onChildClick");
      click(event);
    };
    this._interactCamera = camera;
    if (over) {
      this.interaction.add(this, camera);
    } else {
      this.interaction.remove(this, camera);
    }
    if (typeof url == "string" && typeof label == "string") {
      const _this = this;
      defer(_ => {
        if (!_this.seo && window.GLSEO) {
          GLSEO.objectNode(_this);
        }
        if (_this.seo && _this.seo.aLink) {
          _this.seo.aLink(url, label, options);
        }
      });
    }
    return this;
  }
  clearInteract() {
    if (this._onOver) {
      this.interaction.remove(this, this._interactCamera);
      this._onClick = GLUIObject.noop;
      this._onOver = GLUIObject.noop;
    }
    if (this.seo) {
      this.seo.unlink();
    }
    return this;
  }
  remove(param) {
    if (param) {
      console.warn("GLUIObject.remove removes ITSELF from its parent. use removeChild instead");
    }
    this.children.slice().forEach(child => {
      if (child.remove) {
        child.remove();
      } else if (child.destroy) {
        child.destroy();
      }
    });
    this.clearInteract();
    if (this.parent) {
      if (this.parent.children) {
        this.parent.children?.remove(this);
      } else {
        GLUI.Stage.remove(this);
      }
    }
    if (this.mesh._parent) {
      this.group._parent?.remove(this.group);
    } else if (this._3d) {
      GLUI.Scene.remove(this);
    } else {
      GLUI.Stage.remove(this);
    }
    let textureShader = this.textureShader;
    for (let key in textureShader.uniforms) {
      let uniform = textureShader.uniforms[key];
      if (uniform && uniform.value && uniform.value.destroy) {
        uniform.value.destroy();
      }
    }
  }
  create(width, height, map, customCompile) {
    let $obj = $gl(width, height, map, customCompile);
    this.add($obj);
    if (this._3d) {
      $obj.enable3D();
    }
    return $obj;
  }
  removeChild(obj) {
    this.group.remove(obj.group);
    return this;
  }
  tween(obj, time, ease, delay) {
    return tween(this, obj, time, ease, delay);
  }
  enable3D(style2d) {
    this._3d = true;
    this.mesh.geometry = GLUIObject.getGeometry(style2d ? "2d" : "3d");
    this.mesh.shader.depthTest = true;
    this._rotation = new Euler();
    this.anchor ||= new Group();
    this.anchor.onMatrixDirty = _ => {
      _this.isDirty = true;
    };
    const _this = this;
    _this._rotation.onChange(_ => {
      _this.isDirty = true;
    });
    return this;
  }
  loaded() {
    return true;
  }
  setZ(z) {
    this.mesh.renderOrder = z;
    return this;
  }
  bg(path) {
    if (path !== undefined) {
      if (typeof path == "string") {
        if (path.length <= 10 && (path.startsWith("0x") || path.startsWith("#"))) {
          this.colorShader ||= new Shader("GLUIColor", {
            transparent: true,
            uAlpha: {
              type: "f",
              value: 1
            },
            uColor: {
              value: new Color(path)
            }
          });
          this.colorShader.set("uColor", new Color(path));
          if (!this._shader.uniforms.uColor) {
            this.useShader(this.colorShader);
          }
        } else {
          this.textureShader.uniforms.tMap.value = Utils3D.getTexture(path, {
            premultiplyAlpha: false
          });
          if (!this._shader.uniforms.tMap) {
            this.useShader(this.textureShader);
          }
        }
      } else {
        if (!this._shader.uniforms.tMap) {
          this.useShader(this.textureShader);
        }
        this._shader.uniforms.tMap.value = path;
      }
      return this;
    }
  }
  show() {
    this.group.matrixDirty = true;
    this.mesh.matrixDirty = true;
    this.group.visible = true;
    if (this.anchor) {
      this.anchor.visible = true;
    }
    return this;
  }
  hide() {
    this.group.visible = false;
    if (this.anchor) {
      this.anchor.visible = false;
    }
    return this;
  }
  useShader(shader) {
    if (shader) {
      if (shader != this.textureShader && shader != this.colorShader) {
        shader.uniforms.tMap = this.mesh.shader.uniforms.tMap;
        shader.uniforms.uAlpha = this.mesh.shader.uniforms.uAlpha;
      }
      if (!this._3d) {
        shader.depthTest = false;
      }
      shader.transparent = true;
    }
    this._shader = shader;
    this.mesh.shader = shader || this._shader;
    shader.mesh = this.mesh;
    return this;
  }
  depthTest(bool) {
    this.mesh.shader.depthTest = bool;
  }
  childInteract(hover, click) {
    this._onChildHover = hover;
    this._onChildClick = click;
  }
  useGeometry(geom) {
    this.mesh.geometry = geom;
    return this;
  }
  updateMap(src) {
    this._shader.uniforms.tMap.value = typeof src == "string" ? Utils3D.getTexture(src) : src;
  }
  async mask(obj, shader) {
    await defer();
    let dimensions = {};
    let p = this._parent;
    while (p) {
      if (p.stageLayoutCapture) {
        dimensions.width = p.stageLayoutCapture.width;
        dimensions.height = p.stageLayoutCapture.height;
      }
      p = p._parent;
    }
    if (!dimensions.width) {
      dimensions.width = Stage.width;
      dimensions.height = Stage.height;
    }
    obj.group.updateMatrixWorld(true);
    obj.mesh.onBeforeRender();
    let box = new Box3().setFromObject(obj.mesh);
    let minX = box.min.x / dimensions.width;
    let minY = box.max.y / dimensions.height;
    let maxX = box.max.x / dimensions.width;
    let maxY = -box.min.y / dimensions.height;
    if (this.shader) {
      this.useShader(shader);
      this.shader.addUniforms({
        uMaskValues: {
          value: new Vector4(minX, minY, maxX, maxY)
        }
      });
    }
    obj.hide();
    this.group.traverse(o => {
      if (o.glui && o.glui != this) {
        o.glui.mask(obj, shader);
      }
    });
  }
  deferRender(parent) {
    this.deferred = true;
    if (!parent) {
      this.anchor = new Group();
      GLUI.Scene.addDeferred(this);
    }
  }
  clearTween() {
    if (this._mathTweens) {
      this._mathTweens.forEach(target => {
        target.tween.stop();
      });
    }
    return this;
  }
  createCorners() {
    this.corners = new GLUICornerPin(this);
  }
  getAlpha() {
    if (this._gluiParent) {
      let alpha = this._gluiParent.getAlpha();
      this.alpha = alpha;
      return alpha;
    }
    let alpha = this.alpha;
    let $parent = this.parent;
    while ($parent) {
      alpha *= $parent.alpha;
      $parent = $parent.parent;
    }
    return alpha;
  }
  get shader() {
    return this._shader;
  }
  _divFocus() {
    if (this._onOver) {
      this._onOver({
        action: "over",
        object: this
      });
    }
    if (this.onDivFocus) {
      this.onDivFocus();
    }
  }
  _divBlur() {
    if (this._onOver) {
      this._onOver({
        action: "out",
        object: this
      });
    }
    if (this.onDivBlur) {
      this.onDivBlur();
    }
  }
  _divSelect() {
    if (this._onClick) {
      this._onClick({
        action: "click",
        object: this
      });
    }
    if (this.onDivSelect) {
      this.onDivSelect();
    }
  }
  get _parent() {
    return this.parent;
  }
  get interaction() {
    return (this._3d ? GLUI.Scene : GLUI.Stage).interaction;
  }
  forceUpdate() {
    this.firstRender = false;
    this.mesh.onBeforeRender();
  }
}
(function () {
  var _geom2d;
  var _geom3d;
  GLUIObject.getGeometry = function (type) {
    if (type == "2d") {
      if (!_geom2d) {
        (_geom2d = new PlaneGeometry(1, 1)).applyMatrix(new Matrix4().makeTranslation(0.5, -0.5, 0));
      }
      return _geom2d;
    } else {
      _geom3d ||= World.PLANE;
      return _geom3d;
    }
  };
  GLUIObject.clear = function () {
    _geom2d = _geom3d = null;
  };
  GLUIObject.noop = _ => {};
})();
class GLUIText {
  constructor(text, fontName, fontSize, options = {}, customCompile) {
    options.font = fontName || options.font;
    options.text = text;
    options.seoText = options.seoText ?? text;
    options.width = options.width;
    options.align = options.align || "left";
    options.size = fontSize || options.size;
    options.lineHeight = options.lineHeight;
    options.letterSpacing = options.letterSpacing;
    options.wordSpacing = options.wordSpacing;
    options.wordBreak = options.wordBreak;
    options.langBreak = options.langBreak;
    options.indent = options.indent;
    options.color = new Color(options.color);
    options.customCompile = customCompile;
    this.text = new GLText(options);
    this.group = new Group();
    this.group.asyncPromise = this.text.text.fontLoaded;
    this.alpha = 1;
    this._x = 0;
    this._y = 0;
    this._z = 0;
    this._scaleX = 1;
    this._scaleY = 1;
    this._scale = 1;
    this._rotation = 0;
    this.multiTween = true;
    const _this = this;
    if (text) {
      defer(_ => {
        if (!_this.seo && options.seoText) {
          _this.seoText(options.seoText, this._seoSortOrder ?? options.seoSortOrder);
        }
      });
    }
    this.text.ready().then(_ => {
      let mesh = _this.text.mesh;
      mesh.glui = _this;
      mesh.shader.visible = false;
      _this.mesh = mesh;
      _this.group.add(mesh);
      if (_this._3d && !_this._style2d) {
        _this.text.centerY();
      }
      if (!_this._3d) {
        _this.text.mesh.shader.depthTest = false;
      }
      mesh.shader.mesh = mesh;
      mesh.onBeforeRender = _ => {
        if (!mesh.determineVisible() && _this.firstRender) {
          return;
        }
        let alpha = _this.getAlpha();
        if (mesh.shader.uniforms.uAlpha) {
          mesh.shader.uniforms.uAlpha.value = alpha;
        }
        if (alpha < 0.001) {
          mesh.shader.visible = false;
          mesh.neverRender = true;
          if (!_this.isDirty && _this.firstRender) {
            return;
          }
        } else {
          mesh.neverRender = false;
          mesh.shader.visible = true;
        }
        if (!!_this.isDirty || !_this.firstRender) {
          if (RenderStats.active) {
            RenderStats.update("GLUIText", 1, mesh.shader.vsName + "|" + mesh.shader.fsName, mesh);
          }
          _this.group.position.x = _this._x;
          _this.group.position.y = _this._3d ? _this._y : -_this._y;
          _this.group.position.z = _this._z;
          _this.group.scale.set(_this._scaleX * _this._scale, _this._scaleY * _this._scale, 1);
          if (_this._3d) {
            if (_this.anchor && _this.anchor._parent) {
              _this.anchor.position.copy(_this.group.position);
              _this.anchor.scale.copy(_this.group.scale);
              _this.anchor.quaternion.setFromEuler(_this._rotation);
            } else {
              _this.group.quaternion.setFromEuler(_this._rotation);
            }
          } else {
            _this.group.rotation.z = Math.radians(_this._rotation);
          }
          if (!_this.firstRender) {
            _this.group.updateMatrixWorld(true);
            _this.firstRender = true;
            mesh.shader.visible = true;
          }
          if (_this.onInternalUpdate) {
            _this.onInternalUpdate();
          }
          _this.isDirty = false;
        }
      };
    });
  }
  get x() {
    return this._x;
  }
  set x(v) {
    if (Math.abs(this._x - v) > Base3D.DIRTY_EPSILON) {
      this.isDirty = true;
    }
    this._x = v;
  }
  get y() {
    return this._y;
  }
  set y(v) {
    if (Math.abs(this._y - v) > Base3D.DIRTY_EPSILON) {
      this.isDirty = true;
    }
    this._y = v;
  }
  get z() {
    return this._z;
  }
  set z(v) {
    if (Math.abs(this._z - v) > Base3D.DIRTY_EPSILON) {
      this.isDirty = true;
    }
    this._z = v;
  }
  get scale() {
    return this._scale;
  }
  set scale(v) {
    if (Math.abs(this._scale - v) > Base3D.DIRTY_EPSILON) {
      this.isDirty = true;
    }
    this._scale = v;
  }
  get scaleX() {
    return this._scaleX;
  }
  set scaleX(v) {
    if (Math.abs(this._scaleX - v) > Base3D.DIRTY_EPSILON) {
      this.isDirty = true;
    }
    this._scaleX = v;
  }
  get scaleY() {
    return this._scaleY;
  }
  set scaleY(v) {
    if (Math.abs(this._scaleY - v) > Base3D.DIRTY_EPSILON) {
      this.isDirty = true;
    }
    this._scaleY = v;
  }
  get rotation() {
    return this._rotation;
  }
  set rotation(v) {
    if (Math.abs(this._rotation - v) > Base3D.DIRTY_EPSILON) {
      this.isDirty = true;
    }
    this._rotation = v;
  }
  get dimensions() {
    this._dimensions ||= {};
    if (this.text && this.text.geometry && !this._dimensions.max) {
      this._dimensions = this.text.geometry.boundingBox;
      this._dimensions.width = Math.abs(this._dimensions.min.x - this._dimensions.max.x);
      this._dimensions.height = Math.abs(this._dimensions.min.y - this._dimensions.max.y);
    }
    return this._dimensions;
  }
  interact(over, click, camera = World.CAMERA, seoLink, options) {
    if (typeof camera == "string") {
      options = seoLink;
      seoLink = camera;
      camera = World.CAMERA;
    }
    this._onOver = over;
    this._onClick = click;
    this._interactCamera = camera;
    let stage = this._3d ? GLUI.Scene : GLUI.Stage;
    const _this = this;
    _this.text.ready().then(_ => {
      if (over) {
        if (!_this.text.geometry.boundingBox) {
          _this.text.geometry.computeBoundingBox();
        }
        if (!_this.hitArea) {
          let bb = _this.text.geometry.boundingBox;
          let shader = Utils3D.getTestShader();
          shader.visible = false;
          _this.hitArea = new Mesh(World.PLANE, shader);
          _this.hitArea.glui = _this;
          _this.hitArea.scale.set(Math.abs(bb.min.x) + Math.abs(bb.max.x), Math.abs(bb.min.y) + Math.abs(bb.max.y), 1);
          if (!_this._3d || !!_this._style2d) {
            _this.hitArea.position.x = (bb.max.x - bb.min.x) / 2;
          }
          _this.hitArea.position.y = (bb.min.y - bb.max.y) / 2;
          if (_this._3d) {
            switch (_this.text.getData().align) {
              case "center":
                _this.hitArea.position.x = 0;
                break;
              case "right":
                _this.hitArea.position.x = (bb.min.x - bb.max.x) / 2;
            }
          } else {
            switch (_this.text.getData().align) {
              case "center":
                _this.hitArea.position.x = 0;
                break;
              case "right":
                _this.hitArea.position.x = -(bb.max.x - bb.min.x) / 2;
            }
          }
          _this.text.mesh.add(_this.hitArea);
        }
        stage.interaction.add(_this.hitArea, camera);
      } else {
        stage.interaction.remove(_this.hitArea, camera);
      }
    });
    defer(_ => {
      if (seoLink && _this.seo && _this.seo.aLink) {
        _this.seo.aLink(seoLink, options);
      }
    });
    return this;
  }
  clearInteract() {
    if (this._onOver) {
      (this._3d ? GLUI.Scene : GLUI.Stage).interaction.remove(this.hitArea, this._interactCamera);
      this._onClick = GLUIObject.noop;
      this._onOver = GLUIObject.noop;
    }
    return this;
  }
  remove(param) {
    if (param) {
      console.warn("GLUIObject.remove removes ITSELF from its parent. use removeChild instead");
    }
    let stage = this._3d ? GLUI.Scene : GLUI.Stage;
    if (this.mesh && this.mesh.parent) {
      this.group.parent.remove(this.group);
    } else {
      stage.remove(this);
    }
    if (this.hitArea) {
      stage.interaction.remove(this.hitArea, this._interactCamera);
    }
    if (this.text && this.text.destroy) {
      this.text.destroy();
    }
    Utils.nullObject(this.mesh);
    Utils.nullObject(this);
  }
  tween(obj, time, ease, delay) {
    return tween(this, obj, time, ease, delay);
  }
  enable3D(style2d) {
    this._3d = true;
    this._style2d = style2d;
    this._rotation = new Euler();
    const _this = this;
    _this._rotation.onChange(_ => {
      _this.isDirty = true;
    });
    _this.text.ready().then(_ => {
      _this.text.mesh.shader.depthTest = true;
    });
    this.anchor ||= new Group();
    this.anchor.onMatrixDirty = _ => {
      _this.isDirty = true;
    };
    _this.isDirty = true;
    return this;
  }
  depthTest(bool) {
    const _this = this;
    _this.text.ready().then(_ => {
      _this.text.mesh.shader.depthTest = bool;
    });
    return this;
  }
  setZ(z) {
    const _this = this;
    _this.text.ready().then(_ => {
      _this.text.mesh.renderOrder = z;
    });
    return this;
  }
  height() {
    if (this.mesh) {
      return this.text.height;
    } else {
      return 0;
    }
  }
  async setText(text, options) {
    if (text && (text = text.toString(), options?.seoText !== false)) {
      let seoText = options?.seoText;
      seoText = seoText && typeof seoText != "boolean" ? seoText.toString() : text;
      this.seoText(seoText, options?.seoSortOrder);
    }
    await this.text.ready();
    await this.text.setText(text, options);
    this._dimensions = null;
    return this;
  }
  seoText(text, sortOrder = this._seoSortOrder) {
    if (window.GLSEO) {
      GLSEO.textNode(this, text, sortOrder);
      delete this._seoSortOrder;
    }
  }
  get seoSortOrder() {
    if (this.seo) {
      return this.seo.sortOrder;
    } else {
      return this._seoSortOrder;
    }
  }
  set seoSortOrder(sortOrder) {
    if (this.seo) {
      GLSEO.textNode(this, this.seo.text(), sortOrder);
    } else {
      this._seoSortOrder = sortOrder;
    }
  }
  getTextString() {
    return this.text.string;
  }
  setColor(color) {
    const _this = this;
    _this.text.ready().then(_ => _this.text.setColor(color));
    return this;
  }
  tweenColor(color, time, ease, delay) {
    const _this = this;
    _this.text.ready().then(_ => _this.text.tweenColor(color, time, ease, delay));
    return this;
  }
  async resize(options) {
    await this.text.ready();
    await this.text.resize(options);
    this._dimensions = null;
  }
  show() {
    this.text.ready().then(_ => {
      this.text.mesh.visible = true;
      this.text.mesh.updateMatrixWorld(true);
    });
    return this;
  }
  async mask(obj, shader) {
    await defer();
    let dimensions = {};
    let p = this._parent;
    while (p) {
      if (p.stageLayoutCapture) {
        dimensions.width = p.stageLayoutCapture.width;
        dimensions.height = p.stageLayoutCapture.height;
      }
      p = p._parent;
    }
    if (!dimensions.width) {
      dimensions.width = Stage.width;
      dimensions.height = Stage.height;
    }
    obj.group.updateMatrixWorld(true);
    obj.mesh.onBeforeRender();
    let box = new Box3().setFromObject(obj.mesh);
    let minX = box.min.x / dimensions.width;
    let minY = box.max.y / dimensions.height;
    let maxX = box.max.x / dimensions.width;
    let maxY = -box.min.y / dimensions.height;
    if (this.shader) {
      this.useShader(shader);
      this.shader.addUniforms({
        uMaskValues: {
          value: new Vector4(minX, minY, maxX, maxY)
        }
      });
    }
    obj.hide();
    this.group.traverse(o => {
      if (o.glui && o.glui != this) {
        o.glui.mask(obj, shader);
      }
    });
  }
  hide() {
    const _this = this;
    _this.text.ready().then(_ => _this.text.mesh.visible = false);
    return this;
  }
  loaded() {
    return this.text.ready();
  }
  length() {
    return this.text.charLength;
  }
  deferRender(parent) {
    this.deferred = true;
    if (!parent) {
      this.anchor ||= new Group();
      GLUI.Scene.addDeferred(this);
    }
  }
  getAlpha() {
    if (this._gluiParent) {
      let alpha = this._gluiParent.getAlpha();
      this.alpha = alpha;
      return alpha;
    }
    let alpha = this.alpha;
    let $parent = this.parent;
    while ($parent) {
      alpha *= $parent.alpha;
      $parent = $parent.parent;
    }
    return alpha;
  }
  size() {}
  upload() {
    const _this = this;
    _this.text.ready().then(_ => _this.text.mesh.upload());
    return this;
  }
  _divFocus() {
    if (this._onOver) {
      this._onOver({
        action: "over",
        object: this
      });
    }
    if (this.onDivFocus) {
      this.onDivFocus();
    }
  }
  _divBlur() {
    if (this._onOver) {
      this._onOver({
        action: "out",
        object: this
      });
    }
    if (this.onDivBlur) {
      this.onDivBlur();
    }
  }
  _divSelect() {
    if (this._onClick) {
      this._onClick({
        action: "click",
        object: this
      });
    }
    if (this.onDivBlurSelect) {
      this.onDivSelect();
    }
  }
  get _parent() {
    return this.parent;
  }
  async useShader(shader) {
    await this.text.ready();
    shader.uniforms.tMap = this.text.shader.uniforms.tMap;
    shader.uniforms.uAlpha = this.text.shader.uniforms.uAlpha;
    shader.uniforms.uColor = this.text.shader.uniforms.uColor;
    shader.transparent = true;
    if (!this._3d || this._3d || this.parent) {
      shader.depthTest = false;
    }
    this.text.mesh.shader = shader || this.text.shader;
    this.text.shader = shader;
    this.text.mesh.shader.mesh = this.text.mesh;
  }
}
Class(function GLUIStage() {
  Inherit(this, Component);
  const _this = this;
  var _scene = new Scene();
  var _camera = new OrthographicCamera(1, 1, 1, 1, 0.1, 1);
  function resizeHandler() {
    _camera.left = Stage.width / -2;
    _camera.right = Stage.width / 2;
    _camera.top = Stage.height / 2;
    _camera.bottom = Stage.height / -2;
    _camera.near = 0.01;
    _camera.far = 1000;
    _camera.updateProjectionMatrix();
    _camera.position.x = Stage.width / 2;
    _camera.position.y = -Stage.height / 2;
  }
  this.interaction = new GLUIStageInteraction2D(_camera, _scene, Stage);
  this.alpha = 1;
  this.scene = _scene;
  _scene.disableAutoSort = true;
  _camera.position.z = 1;
  (function addListeners() {
    _this.events.sub(Events.RESIZE, resizeHandler);
  })();
  resizeHandler();
  this.add = function ($obj) {
    $obj.parent = _this;
    _scene.add($obj.group || $obj.mesh);
  };
  this.remove = function ($obj) {
    $obj.parent = null;
    _scene.remove($obj.group);
  };
  this.clear = function () {
    _scene.traverse(obj => {
      if (obj.geometry && obj.shader) {
        obj.destroy();
      }
    });
    _scene.children.length = _scene.childrenLength = 0;
  };
  this.renderToRT = function (scene, rt) {
    let clearAlpha;
    if (rt && rt.fxscene && rt.fxscene.clearAlpha > -1) {
      clearAlpha = World.RENDERER.getClearAlpha();
      World.RENDERER.setClearAlpha(0);
    }
    let autoClear = World.RENDERER.autoClear;
    World.RENDERER.autoClear = false;
    World.RENDERER.render(scene, _camera, rt);
    World.RENDERER.autoClear = autoClear;
    if (clearAlpha) {
      World.RENDERER.setClearAlpha(clearAlpha);
    }
  };
  this.get("camera", () => _camera);
  this.resize = resizeHandler;
  this.render = function loop() {
    if (!_scene.children.length) {
      return;
    }
    let clear = World.RENDERER.autoClear;
    World.RENDERER.autoClear = false;
    World.RENDERER.render(_scene, _camera, null, true);
    World.RENDERER.autoClear = clear;
  };
  this.renderDirect = callback => {
    if (_scene.children.length) {
      _scene.traverse(obj => {
        if (obj.shader) {
          obj.shader.depthTest = false;
        }
      });
      callback(_scene, _camera);
    }
  };
});
Class(function GLUIStage3D() {
  Inherit(this, Object3D);
  const _this = this;
  var _camera;
  var _externalRenders = [];
  var _scene = new Scene();
  var _list = new LinkedList();
  this.alpha = 1;
  this.interaction = new GLUIStageInteraction3D();
  this.add = function (obj, parent) {
    obj.parent = _this;
    obj._gluiParent = parent;
    if (obj.anchor) {
      obj.anchor._gluiParent = parent;
    }
    if (!obj._3d) {
      obj.enable3D();
    }
    obj.deferRender();
  };
  this.clear = function () {
    _scene.traverse(obj => {
      if (obj.geometry && obj.shader) {
        obj.destroy();
      }
    });
    _scene.children.length = _scene.childrenLength = 0;
  };
  this.addDeferred = function (obj) {
    _list.push(obj);
    _scene.add(obj.group || obj.mesh);
  };
  this.remove = function (obj) {
    _scene.remove(obj.group || obj.mesh);
    _list.remove(obj);
  };
  this.disableAutoSort = function () {
    _scene.disableAutoSort = true;
  };
  this.renderToRT = function (scene, camera) {
    camera = camera.camera || camera;
    scene.traverse(mesh => {
      let obj = mesh.glui || mesh;
      if (obj && obj.anchor && obj.anchor.determineVisible()) {
        Utils3D.decompose(obj.anchor, obj.group || obj);
      }
    });
    scene._textRenderCamera = camera;
    _externalRenders.push(scene);
  };
  this.renderToRT2 = function (scene, rt, camera) {
    let clearAlpha;
    if (rt.fxscene && rt.fxscene.clearAlpha > -1) {
      clearAlpha = World.RENDERER.getClearAlpha();
      World.RENDERER.setClearAlpha(0);
    }
    let autoClear = World.RENDERER.autoClear;
    World.RENDERER.autoClear = false;
    World.RENDERER.render(scene, camera, rt);
    World.RENDERER.autoClear = autoClear;
    if (clearAlpha) {
      World.RENDERER.setClearAlpha(clearAlpha);
    }
  };
  this.render = function loop() {
    if (!window.Metal) {
      if (_list.length) {
        let obj = _list.start();
        while (obj) {
          if (obj._marked) {
            obj._marked = false;
            Utils3D.decompose(obj.anchor, obj.group);
          }
          obj = _list.next();
        }
        let clear = World.RENDERER.autoClear;
        Renderer.context.clear(Renderer.context.DEPTH_BUFFER_BIT);
        World.RENDERER.autoClear = false;
        World.RENDERER.render(_scene, _camera || World.CAMERA);
        World.RENDERER.autoClear = clear;
      }
      if (_externalRenders.length) {
        while (_externalRenders.length) {
          let scene = _externalRenders.shift();
          let camera = scene._textRenderCamera;
          let clear = World.RENDERER.autoClear;
          Renderer.context.clear(Renderer.context.DEPTH_BUFFER_BIT);
          World.RENDERER.autoClear = false;
          World.RENDERER.render(scene, camera);
          World.RENDERER.autoClear = clear;
        }
      }
    }
  };
  this.mark = function mark() {
    let obj = _list.start();
    while (obj) {
      if (obj.anchor._parent) {
        obj.group.visible = obj.anchor.determineVisible();
      }
      if (obj.mesh && obj.mesh.determineVisible() && obj.anchor._parent) {
        obj._marked = true;
      }
      obj = _list.next();
    }
  };
  this.renderDirect = function (callback) {
    if (_list.length) {
      let obj = _list.start();
      while (obj) {
        if (obj._marked) {
          obj._marked = false;
          Utils3D.decompose(obj.anchor, obj.group);
        }
        obj = _list.next();
      }
      _scene.traverse(obj => {
        if (obj.shader) {
          obj.shader.depthTest = false;
        }
      });
      callback(_scene, _camera || World.CAMERA);
    }
  };
  this.set("camera", c => {
    _camera = c.camera || c;
  });
});
Class(function GLUITexture(_layout, _w, _h, _rtPool, _strict) {
  Inherit(this, Component);
  const _this = this;
  var _rt;
  var _camera;
  var _hitCamera;
  var _interaction;
  var _ray;
  var _needsRender;
  var _rendered;
  var _hitEvt;
  var _usingFingers;
  var $glObj;
  var _needsRenderCount = 0;
  var _needsRenderTimerCount = 0;
  var _scene = new Scene();
  var _mouse = new Vector2();
  var _stage = new Vector2();
  var _v3 = new Vector3();
  var _enabled = true;
  var _width = _w;
  var _height = _h;
  var _cacheHits = [];
  function loop() {
    if (_enabled) {
      if (!_this.manualRender || !!_needsRender || _needsRenderCount != 0) {
        render();
      }
    }
  }
  function render() {
    let clearAlpha = World.RENDERER.getClearAlpha();
    let autoClear = World.RENDERER.autoClear;
    if (_this.disableClear) {
      World.RENDERER.autoClear = false;
    }
    let clearColor = World.RENDERER.getClearColor().getHex();
    if (clearColor > 0) {
      World.RENDERER.setClearColor(0, 0);
    } else {
      World.RENDERER.setClearAlpha(0);
    }
    World.RENDERER.render(_scene, _camera, _rt);
    if (clearColor > 0) {
      World.RENDERER.setClearColor(clearColor, clearAlpha);
    } else {
      World.RENDERER.setClearAlpha(clearAlpha);
    }
    if (_this.disableClear) {
      World.RENDERER.autoClear = autoClear;
    }
    if (_needsRenderCount > 0) {
      _needsRenderCount -= 1;
    }
    _rendered = true;
  }
  function noop() {}
  function hitUpdate(hit) {
    let x = hit.uv.x * _width;
    let y = (1 - hit.uv.y) * _height;
    _usingFingers = hit.usingFinger;
    _this.isHitting = true;
    _mouse.set(x, y);
    if (_enabled && _interaction) {
      if (hit.usingFinger) {
        _interaction.testWithFinger(_mouse, hit.distance);
      } else {
        _interaction.testWith(_mouse);
      }
    }
  }
  function missUpdate() {
    _this.isHitting = false;
    _mouse.set(9999, 9999);
    if (_interaction) {
      if (_usingFingers) {
        _interaction.testWithFinger(_mouse, 9999);
      } else {
        _interaction.testWith(_mouse);
      }
    }
  }
  function raycastMove(event) {
    _ray ||= _this.initClass(Raycaster, _hitCamera);
    let hit;
    let input = Interaction3D.find(_hitCamera).input;
    if (Array.isArray(input.obj)) {
      _cacheHits.length = 0;
      for (let index = 0; index < input.obj.length; index++) {
        let obj = input.obj[index];
        _v3.set(0, 0, -1).applyQuaternion(obj.quaternion);
        let hit = _ray.checkFromValues($glObj.mesh, obj.position, _v3)[0];
        if (hit) {
          _cacheHits.push(hit);
        }
      }
      _cacheHits.sort((a, b) => a.distance - b.distance);
      hit = _cacheHits[0];
    } else if (input.type == "2d") {
      hit = _ray.checkHit($glObj.mesh, input.position, input.rect || Stage)[0];
    } else {
      _v3.set(0, 0, -1).applyQuaternion(input.quaternion);
      hit = _ray.checkFromValues($glObj.mesh, input.position, _v3)[0];
    }
    _hitEvt ||= {
      normal: new Vector2(),
      tilt: new Vector2(),
      pos: new Vector2()
    };
    if (hit) {
      _hitEvt.normal.set(hit.uv.x, 1 - hit.uv.y);
      _hitEvt.tilt.set(Math.range(_hitEvt.normal.x, 0, 1, -1, 1), Math.range(_hitEvt.normal.y, 0, 1, -1, 1));
      _hitEvt.pos.set(_hitEvt.normal.x * _width, _hitEvt.normal.y * _height);
      _hitEvt.hit = hit;
      if (_this.onDragMove) {
        _this.onDragMove(_hitEvt);
      }
    } else if (_this.onDragMove) {
      _this.onDragMove(null);
    }
  }
  function flipNeedsRender() {
    if (!(--_needsRenderTimerCount > 0)) {
      if (_needsRender && !_rendered) {
        return scheduleFlipNeedsRender();
      } else {
        _needsRender = false;
        return;
      }
    }
  }
  function scheduleFlipNeedsRender(time = 1) {
    _needsRenderTimerCount += 1;
    Timer.create(flipNeedsRender, time);
  }
  function doCheckObjectHit(object, callback) {
    if (_this._invisible) {
      return;
    }
    let hit = callback(Interaction3D.find(_hitCamera));
    if (hit) {
      let x = hit.uv.x * _width;
      let y = (1 - hit.uv.y) * _height;
      return _interaction.checkObjectHit(object, {
        x: x,
        y: y
      });
    }
  }
  this.disableClear = false;
  (function () {
    if (typeof _layout == "number") {
      _strict = _rtPool;
      _rtPool = _h;
      _h = _w;
      _w = _layout;
      _layout = {
        element: $gl()
      };
    }
    _width = _w;
    _height = _h;
    if (typeof _rtPool == "boolean") {
      _strict = _rtPool;
      _rtPool = null;
    }
    let dpr = _strict ? 1 : RenderManager.DPR;
    if (_rtPool) {
      _this.rt = _rtPool.nullRT;
    } else {
      _rt = Utils3D.createRT(_width * dpr, _height * dpr, null, Texture.RGBAFormat);
      _this.rt = _rt;
    }
    _this.root = _layout.element;
    _this.root.stageLayoutCapture = _this;
    _scene.add(_layout.element.group);
    (_camera = new OrthographicCamera()).setViewport(_width, _height);
    _camera.position.z = 1;
    _camera.position.x = _width / 2;
    _camera.position.y = -_height / 2;
    _scene.disableAutoSort = true;
    _stage.set(_width, _height);
    (function findHitCamera() {
      let p = _this.parent;
      while (p) {
        _hitCamera = p.nuke?.camera;
        if (_hitCamera) {
          return;
        }
        p = p.parent;
      }
      _hitCamera = World.CAMERA;
    })();
    _interaction = _this.initClass(GLUIStageInteraction2D, _camera, _scene, _stage, true);
    _this.startRender(loop, RenderManager.AFTER_LOOPS);
  })();
  this.onVisible = function () {
    if (_rtPool) {
      _rt = _this.rt = _rtPool.getRT();
    }
  };
  this.onInvisible = function () {
    if (_rtPool) {
      _rtPool.putRT(_rt);
    }
  };
  this.setSize = function (width, height) {
    _width = width;
    _height = height;
    _camera.setViewport(_width, _height);
    _camera.position.z = 1;
    _camera.position.x = _width / 2;
    _camera.position.y = -_height / 2;
    _stage.set(width, height);
  };
  this.render = function () {
    render();
  };
  this.get("object3d", () => $glObj);
  this.set("object3d", gl => {
    if (!gl.mesh) {
      gl = {
        mesh: gl
      };
    }
    ($glObj = gl).mesh.onHitUpdate = hitUpdate;
    $glObj.mesh.onMissUpdate = missUpdate;
    if (_hitCamera) {
      Interaction3D.find(_hitCamera).add($glObj.mesh, noop, noop);
    }
  });
  this.get("camera", () => _camera);
  this.set("hitCamera", camera => {
    if (camera != _hitCamera) {
      if ($glObj) {
        Interaction3D.find(_hitCamera).remove($glObj.mesh);
      }
      _hitCamera = camera;
      if ($glObj) {
        Interaction3D.find(_hitCamera).add($glObj.mesh, noop, noop);
      }
      if (_ray) {
        _ray.camera = _hitCamera;
      }
    }
  });
  this.set("enabled", v => {
    _interaction._disabled = !v;
    _enabled = v;
  });
  this.get("enabled", _ => _enabled);
  this.set("mouseEnabled", v => {
    if (v) {
      _interaction._disabled = false;
      $glObj.mesh.onHitUpdate = hitUpdate;
      $glObj.mesh.onMissUpdate = missUpdate;
      if (_hitCamera) {
        Interaction3D.find(_hitCamera).add($glObj.mesh, noop, noop);
      }
    } else {
      _interaction._disabled = true;
      if ($glObj) {
        if (_hitCamera) {
          Interaction3D.find(_hitCamera).remove($glObj.mesh);
        }
        delete $glObj.mesh.onHitUpdate;
        delete $glObj.mesh.onMissUpdate;
      }
    }
  });
  this.set("layout", layout => {
    if (_layout) {
      _scene.remove(_layout.element.group);
    }
    _scene.add(layout.element.group);
    _layout = layout;
  });
  this.get("layout", _ => _layout);
  this.get("scene", _ => _scene);
  this.get("width", _ => _width);
  this.get("height", _ => _height);
  this.onVisible = function () {
    if (_rtPool) {
      _rt = _this.rt = _rtPool.getRT();
    }
    _this.needsRenderCount = 10;
  };
  this.onInvisible = function () {
    if (_rtPool && _this.rt != _rtPool.nullRT) {
      _rtPool.putRT(_this.rt);
      _rt = _this.rt = _rtPool.nullRT;
    }
  };
  this.onDestroy = function () {
    if (_rtPool) {
      _this.onInvisible();
    } else {
      _this.rt.destroy();
    }
    if ($glObj) {
      Interaction3D.find(_hitCamera).remove($glObj.mesh);
      delete $glObj.mesh.onHitUpdate;
      delete $glObj.mesh.onMissUpdate;
    }
  };
  this.bindMove = function () {
    _this.startRender(raycastMove);
  };
  this.unbindMove = function () {
    _this.stopRender(raycastMove);
  };
  this.get("needsRender", () => _needsRender);
  this.set("needsRender", value => {
    _needsRender = true;
    _rendered = false;
    scheduleFlipNeedsRender(typeof value == "number" ? value : 1000);
  });
  this.get("needsRenderCount", () => _needsRenderCount);
  this.set("needsRenderCount", value => {
    _needsRenderCount = Math.max(_needsRenderCount, value);
  });
  _this.checkObjectHit = function (object, mouse) {
    return doCheckObjectHit(object, interaction => interaction.checkObjectHit($glObj.mesh, mouse));
  };
  _this.checkObjectFromValues = function (object, origin, direction) {
    return doCheckObjectHit(object, interaction => interaction.checkObjectFromValues($glObj.mesh, origin, direction));
  };
  _this.getObjectHitLocalCoords = function (v, object, mouse) {
    Interaction3D.find(_hitCamera).getObjectHitLocalCoords(v, $glObj.mesh, mouse);
    mouse = {
      x: (0.5 + v.x) * _width,
      y: (0.5 - v.y) * _height
    };
    return _interaction.getObjectHitLocalCoords(v, object.mesh, mouse);
  };
}, _ => {
  GLUITexture.createRTPool = function (width, height, strict) {
    let pool = RTPool.instance().clone({
      format: Texture.RGBAFormat
    });
    let dpr = strict ? 1 : RenderManager.DPR;
    pool.setSize(width * dpr, height * dpr);
    return pool;
  };
});
Class(function GLUITextureDragHelper(_capture, $obj) {
  Inherit(this, Component);
  const _this = this;
  function dragMove(event) {
    if (!_this.flag("persist")) {
      if (!event) {
        _capture.unbindMove();
      }
      if (event && _this.flag("handMode") && event.hit.distance > _this.distanceThreshold) {
        _capture.unbindMove();
      }
    }
    if (!!_this.onDragMove && (!_this.flag("persist") || !!event)) {
      _this.onDragMove(event);
    }
  }
  function vrButton(event) {
    if (!_this.flag("persist")) {
      if (event.label == "trigger") {
        if (event.pressed) {
          if (_this.flag("hover")) {
            _capture.bindMove();
          }
        } else {
          _capture.unbindMove();
        }
      }
    }
  }
  function mouseDown(event) {
    if (!_this.flag("persist")) {
      _this.flag("mouse_down", true);
      if (_this.flag("hover")) {
        _capture.bindMove();
      }
    }
  }
  function mouseUp(event) {
    if (!_this.flag("persist")) {
      _this.flag("mouse_down", false);
      _capture.unbindMove();
    }
  }
  function hover(event) {
    if (!_this.flag("persist")) {
      _this.flag("hover", event.action == "over");
      if (window.VRInput && (VRInput.isSetupFakeHands || VRInput.isSetupHands)) {
        _this.flag("handMode", true);
        _capture.bindMove();
      }
    }
  }
  this.distanceThreshold = 0.2;
  if ($obj) {
    $obj.interact(hover, _ => {});
  }
  (function addListeners() {
    _this.events.sub(Mouse.input, Interaction.START, mouseDown);
    _this.events.sub(Mouse.input, Interaction.END, mouseUp);
    if (window.VRInput) {
      VRInput.ready().then(_ => {
        VRInput.controllers.forEach(c => {
          _this.events.sub(VRInput.BUTTON, vrButton);
        });
      });
    }
  })();
  _capture.onDragMove = dragMove;
  this.persistMove = function () {
    _capture.bindMove();
    _this.flag("persist", true);
  };
});
Module(function FirefoxGPUFixer() {
  this.exports = function () {
    if (GPU.detect("radeon r9 200") && (Device.system.os == "mac" || Device.pixelRatio > 1)) {
      Device.graphics.webgl.gpu = "radeon pro 455";
    }
  };
});
Class(function GPU() {
  Inherit(this, Component);
  var _this = this;
  var _split = {};
  Hydra.ready(async () => {
    _this.detect = function (match) {
      if (Device.graphics.gpu) {
        return Device.graphics.gpu.detect(match);
      }
    };
    _this.detectAll = function () {
      if (Device.graphics.gpu) {
        var match = true;
        for (var index = 0; index < arguments.length; index++) {
          if (!Device.graphics.gpu.detect(arguments[index])) {
            match = false;
          }
        }
        return match;
      }
    };
    _this.matchGPU = function (str, min, max = 99999) {
      let num = function splitGPU(string) {
        if (_split[string]) {
          return _split[string];
        }
        if (!_this.detect(string)) {
          return -1;
        }
        try {
          var num = Number(_this.gpu.split(string)[1].split(" ")[0].replace(/[^a-zA-Z0-9]/g, "").trim());
          _split[string] = num;
          return num;
        } catch (error) {
          return -1;
        }
      }(str);
      return num >= min && num < max;
    };
    _this.gpu = Device.graphics.gpu ? Device.graphics.gpu.identifier : "";
    if (_this.gpu == "apple gpu") {
      if (Device.mobile) {
        await require("iOSGPUTest")();
      } else {
        require("MacOSPerformanceTest")();
      }
    }
    if (Device.system.browser === "firefox") {
      require("FirefoxGPUFixer")();
    }
    _this.BLOCKLIST = require("GPUBlocklist").match();
    _this.T0 = !Device.mobile && (!!_this.BLOCKLIST || !!_this.detect("radeon(tm) r5") || !!_this.detect("radeon r9 200") || !!_this.detect("hd graphics family") || !!_this.detect("intel(r) uhd graphics direct") || !!_this.matchGPU("hd graphics ", 1000, 5001) || !!_this.matchGPU("hd graphics ", 0, 618) && !!(Device.pixelRatio > 1) || !!_this.detect(["hd graphics", "iris"]) && !!(Math.max(Stage.width, Stage.height) > 1800) || !!_this.detect(["intel iris opengl engine"]) || !!_this.matchGPU("iris(tm) graphics ", 1000));
    _this.T1 = !_this.BLOCKLIST && !Device.mobile && !_this.T0 && (!!_this.matchGPU("iris(tm) graphics ", 540, 1000) || !!_this.matchGPU("hd graphics ", 514, 1000) || !!_this.matchGPU("intel(r) uhd graphics ", 600, 1000) || !_this.detect(["nvidia", "amd", "radeon", "geforce"]) || !!_this.detect(["vega 8"]));
    _this.T2 = !_this.BLOCKLIST && !Device.mobile && !!_this.detect(["nvidia", "amd", "radeon", "geforce"]) && !_this.T1 && !_this.T0;
    _this.T3 = !_this.BLOCKLIST && !Device.mobile && (!!_this.detect(["titan", "amd radeon pro", "quadro"]) || !!_this.matchGPU("gtx ", 940) || !!_this.matchGPU("radeon (tm) rx ", 400) || !!_this.detect("amd radeon(tm) graphics direct3d11 vs_5_0") || !!_this.matchGPU("radeon rx ", 400) || !!_this.matchGPU("radeon pro ", 420));
    _this.T4 = !_this.BLOCKLIST && !Device.mobile && (!!_this.detect(["titan", "quadro", "radeon vii", "apple m"]) || !!_this.matchGPU("gtx ", 1060) || !!_this.matchGPU("rtx") || !!_this.matchGPU("radeon rx ", 500) || !!_this.matchGPU("vega ", 50) || !!_this.detect(["radeon pro 5300m", "radeon pro 5500m", "radeon pro 5600m", "amd radeon unknown prototype"]));
    _this.T5 = !_this.BLOCKLIST && !Device.mobile && (!!_this.detect(["titan", "radeon vii"]) || !!_this.matchGPU("gtx ", 1080) || !!_this.matchGPU("rtx ", 2060) || !!_this.matchGPU("radeon rx ", 5500) || !!_this.detect("apple m") && !!_this.detect("max"));
    _this.MT0 = !!Device.mobile && (!!_this.BLOCKLIST || Device.system.os == "ios" && !!_this.detect("a7") || Device.system.os == "android" && !!_this.detect("sgx") || (_this.detect("adreno") ? _this.matchGPU("adreno (tm) ", 0, 415) : _this.detect("mali") ? _this.matchGPU("mali-t", 0, 628) : Device.system.os == "ios" && !!_this.detect(["a8", "a9"]) || !!_this.detect("mali-g") || !!_this.matchGPU("adreno (tm) ", 420)));
    _this.MT1 = function () {
      if (!Device.mobile) {
        return false;
      }
      if (_this.BLOCKLIST) {
        return false;
      }
      if (Device.system.os == "ios" && _this.detect("a10")) {
        return true;
      }
      if (Device.system.os == "android" && !_this.MT0) {
        return true;
      }
      if (_this.detect("nvidia tegra") && Device.detect("pixel c")) {
        return true;
      }
      if (_this.detect("mali-g")) {
        return _this.matchGPU("mali-g", 73);
      }
      if (_this.detect("adreno")) {
        if (_this.matchGPU("adreno (tm) ", 600, 616)) {
          return true;
        }
        if (_this.matchGPU("adreno (tm) ", 530, 600)) {
          return true;
        }
      }
      return false;
    }();
    _this.MT2 = !!Device.mobile && !_this.BLOCKLIST && (Device.system.os == "ios" && !!_this.detect(["a11", "a12"]) || (_this.detect("adreno") ? _this.matchGPU("adreno (tm) ", 630) : _this.detect("mali-g") ? _this.matchGPU("mali-g", 74) : !!navigator.platform.toLowerCase().includes(["mac", "windows"]) && Device.system.browser == "chrome"));
    _this.MT3 = !!Device.mobile && !_this.BLOCKLIST && (Device.system.os == "ios" && !!_this.detect(["a12", "a13", "a14", "a15", "a16", "a17", "a18"]) || (_this.detect("adreno") ? _this.matchGPU("adreno (tm) ", 640) : _this.detect("mali-g") ? _this.matchGPU("mali-g", 76) : !!navigator.platform.toLowerCase().includes(["mac", "windows"]) && Device.system.browser == "chrome"));
    _this.MT4 = !!Device.mobile && !_this.BLOCKLIST && (Device.system.os == "ios" && !!_this.detect(["a14", "a15", "a16", "a17", "a18", "a19", "a20", "apple m"]) || (_this.detect("adreno") ? _this.matchGPU("adreno (tm) ", 650) : _this.detect("mali-g") ? _this.detect("mali-g710") || _this.matchGPU("mali-g", 78) : !!navigator.platform.toLowerCase().includes(["mac", "windows"]) && Device.system.browser == "chrome"));
    _this.MT5 = !!Device.mobile && !_this.BLOCKLIST && (Device.system.os == "ios" && !!_this.detect(["a16", "a17", "a18", "a19", "a20", "a21", "a22", "a23", "a24", "a25", "apple m"]) || (_this.detect("adreno") ? _this.matchGPU("adreno (tm) ", 740) : !!navigator.platform.toLowerCase().includes(["mac", "windows"]) && Device.system.browser == "chrome"));
    _this.lt = function (num) {
      return _this.TIER > -1 && _this.TIER <= num;
    };
    _this.gt = function (num) {
      return _this.TIER > -1 && _this.TIER >= num;
    };
    _this.eq = function (num) {
      return _this.TIER > -1 && _this.TIER == num;
    };
    _this.mobileEq = function (num) {
      return _this.M_TIER > -1 && _this.M_TIER == num;
    };
    _this.mobileLT = function (num) {
      return _this.M_TIER > -1 && _this.M_TIER <= num;
    };
    _this.mobileGT = function (num) {
      return _this.M_TIER > -1 && _this.M_TIER >= num;
    };
    for (var key in _this) {
      if (key.charAt(0) == "T" && _this[key] === true) {
        _this.TIER = Number(key.charAt(1));
      }
      if (key.slice(0, 2) == "MT" && _this[key] === true) {
        _this.M_TIER = Number(key.charAt(2));
      }
    }
    if (Utils.query("gpu") !== false) {
      if (Device.mobile || Utils.query("gpu").toString().includes("m")) {
        _this.TIER = -1;
        _this.M_TIER = Number(Utils.query("gpu").slice(1));
      } else {
        _this.TIER = Number(Utils.query("gpu"));
      }
    }
    if (Device.system.os == "ios" && Render.REFRESH_RATE < 40) {
      _this.M_TIER -= 1;
    }
    _this.OVERSIZED = !Device.mobile && _this.TIER <= 0 && Math.max(window.innerWidth, window.innerHeight) > 1400 || !Device.mobile && _this.TIER <= 1 && Device.pixelRatio < 2 && Math.max(window.innerWidth, window.innerHeight) > 1600;
    if (Device.system.browser == "ie") {
      _this.OVERSIZED = true;
    }
    _this.initialized = true;
  });
  this.ready = function () {
    return this.wait("initialized");
  };
}, "static");
Module(function GPUCalculations() {
  this.exports = {
    hash: function hash() {
      var imageHash = 0;
      var canvas = document.createElement("canvas");
      if (canvas != null) {
        var imageData = function drawImage(canvas) {
          canvas.width = 67;
          canvas.height = 67;
          var ctx = canvas.getContext("2d", {
            alpha: true
          });
          if (ctx != null) {
            ctx.imageSmoothingQuality = "low";
            ctx.imageSmoothingEnabled = true;
            ctx.globalCompositeOperation = "source-over";
            ctx.globalAlpha = 1;
            ctx.miterLimit = Infinity;
            ctx.filter = "none";
            ctx.lineCap = "butt";
            ctx.lineDashOffset = 0;
            ctx.lineJoin = "miter";
            ctx.font = "10pt Arial";
            ctx.lineWidth = 2;
            if (ctx.setLineDash !== undefined) {
              ctx.setLineDash([10, 20]);
            }
            ctx.shadowColor = "black";
            ctx.shadowOffsetX = -3;
            ctx.shadowOffsetY = -5;
            ctx.translate(canvas.width / 2, canvas.height / 2);
            ctx.rotate(0.8901179);
            ctx.fillStyle = "green";
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText("*51Degrees*", 0, 0);
            ctx.beginPath();
            ctx.shadowColor = "yellow";
            ctx.shadowBlur = 1;
            ctx.shadowOffsetX = 1;
            ctx.shadowOffsetY = 1;
            ctx.strokeStyle = "red";
            ctx.fillStyle = "rgba(0, 0, 255, 0.6)";
            if (ctx.ellipse === undefined) {
              ctx.arc(0, 0, 25, 0, Math.PI * 2);
            } else {
              ctx.ellipse(0, 0, 25, 15, Math.PI / 4, 0, Math.PI * 2);
            }
            ctx.fill();
            ctx.stroke();
            return canvas.toDataURL();
          }
        }(canvas);
        if (imageData) {
          imageHash = function fnvHash(str) {
            var h = 2166136261;
            for (var index = 0; index < str.length; ++index) {
              h ^= str.charCodeAt(index);
              h += (h << 1) + (h << 4) + (h << 7) + (h << 8) + (h << 24);
            }
            return h >>> 0;
          }(imageData);
        }
      }
      return imageHash;
    },
    primeTest: function primeTest() {
      let results = [];
      function getPrime() {
        return function largest_prime_factor(n) {
          return factors(n).filter(primep).pop();
        }(1000000000000);
      }
      function factors(n) {
        var i;
        var out = [];
        var sqrt_n = Math.sqrt(n);
        for (i = 2; i <= sqrt_n; i++) {
          if (n % i == 0) {
            out.push(i);
          }
        }
        return out;
      }
      function primep(n) {
        return factors(n).length === 0;
      }
      for (let index = 0; index < 3; index++) {
        let time = performance.now();
        getPrime();
        results.push((performance.now() - time) * 10);
      }
      results.sort((a, b) => a - b);
      return results[0];
    }
  };
});
Module(function MacOSPerformanceTest() {
  const {
    hash: hash,
    primeTest: primeTest
  } = require("GPUCalculations");
  this.exports = function () {
    let hashValue = hash().toString();
    Global.MACOSHASHVALUE = hashValue;
    switch (hashValue) {
      case "154539004":
      case "2370358002":
        return Device.graphics.webgl.gpu = "intel iris opengl engine";
      case "174373703":
        return Device.graphics.webgl.gpu = "apple m1";
      case "245727699":
        return Device.graphics.webgl.gpu = "apple m1 pro";
      case "2650655516":
        return Device.graphics.webgl.gpu = "apple m1 max";
      case "1031999577":
      case "604831120":
      case "1085686600":
      case "1589747348":
        return Device.graphics.webgl.gpu = "amd radeon pro 5500m";
      case "2267488256":
        return Device.graphics.webgl.gpu = "apple m2";
      case "640654249":
        return Device.graphics.webgl.gpu = "apple m4 max";
    }
    let result = primeTest();
    if (result < 100) {
      return Device.graphics.webgl.gpu = "apple m1 max";
    }
    if (screen.width <= 1440 && screen.height <= 900) {
      Device.graphics.webgl.gpu = result > 540 ? "intel iris opengl engine" : "safari tier 1";
    } else {
      Device.graphics.webgl.gpu = result > 475 ? result > 540 ? "intel iris opengl engine" : "safari tier 1" : result < 375 ? "amd radeon pro 455 opengl engine" : "nvidia geforce 750m opengl engine";
    }
  };
});
Module(function iOSGPUTest() {
  function hash3d() {
    var gl;
    var program;
    var canvas;
    var mat4 = {
      create: function () {
        var result = new Array(16);
        for (var index = 0; index < 16; index++) {
          result[index] = index % 5 == 0 ? 1 : 0;
        }
        return result;
      },
      perspective: function (out, fovy, aspect, near, far) {
        var nf;
        var f = 1 / Math.tan(fovy / 2);
        out[0] = f / aspect;
        out[1] = 0;
        out[2] = 0;
        out[3] = 0;
        out[4] = 0;
        out[5] = f;
        out[6] = 0;
        out[7] = 0;
        out[8] = 0;
        out[9] = 0;
        out[11] = -1;
        out[12] = 0;
        out[13] = 0;
        out[15] = 0;
        if (far != null && far !== Infinity) {
          nf = 1 / (near - far);
          out[10] = (far + near) * nf;
          out[14] = far * 2 * near * nf;
        } else {
          out[10] = -1;
          out[14] = near * -2;
        }
        return out;
      },
      lookAt: function (out, eye, center, up) {
        var x0;
        var x1;
        var x2;
        var y0;
        var y1;
        var y2;
        var z0;
        var z1;
        var z2;
        var len;
        var eyex = eye[0];
        var eyey = eye[1];
        var eyez = eye[2];
        var upx = up[0];
        var upy = up[1];
        var upz = up[2];
        var centerx = center[0];
        var centery = center[1];
        var centerz = center[2];
        if (Math.abs(eyex - centerx) < 0.000001 && Math.abs(eyey - centery) < 0.000001 && Math.abs(eyez - centerz) < 0.000001) {
          return mat4.identity(out);
        } else {
          z0 = eyex - centerx;
          z1 = eyey - centery;
          z2 = eyez - centerz;
          x0 = upy * (z2 *= len = 1 / Math.hypot(z0, z1, z2)) - upz * (z1 *= len);
          x1 = upz * (z0 *= len) - upx * z2;
          x2 = upx * z1 - upy * z0;
          if (len = Math.hypot(x0, x1, x2)) {
            x0 *= len = 1 / len;
            x1 *= len;
            x2 *= len;
          } else {
            x0 = 0;
            x1 = 0;
            x2 = 0;
          }
          y0 = z1 * x2 - z2 * x1;
          y1 = z2 * x0 - z0 * x2;
          y2 = z0 * x1 - z1 * x0;
          if (len = Math.hypot(y0, y1, y2)) {
            y0 *= len = 1 / len;
            y1 *= len;
            y2 *= len;
          } else {
            y0 = 0;
            y1 = 0;
            y2 = 0;
          }
          out[0] = x0;
          out[1] = y0;
          out[2] = z0;
          out[3] = 0;
          out[4] = x1;
          out[5] = y1;
          out[6] = z1;
          out[7] = 0;
          out[8] = x2;
          out[9] = y2;
          out[10] = z2;
          out[11] = 0;
          out[12] = -(x0 * eyex + x1 * eyey + x2 * eyez);
          out[13] = -(y0 * eyex + y1 * eyey + y2 * eyez);
          out[14] = -(z0 * eyex + z1 * eyey + z2 * eyez);
          out[15] = 1;
          return out;
        }
      },
      multiply: function (out, a, b) {
        var a00 = a[0];
        var a01 = a[1];
        var a02 = a[2];
        var a03 = a[3];
        var a10 = a[4];
        var a11 = a[5];
        var a12 = a[6];
        var a13 = a[7];
        var a20 = a[8];
        var a21 = a[9];
        var a22 = a[10];
        var a23 = a[11];
        var a30 = a[12];
        var a31 = a[13];
        var a32 = a[14];
        var a33 = a[15];
        var b0 = b[0];
        var b1 = b[1];
        var b2 = b[2];
        var b3 = b[3];
        out[0] = b0 * a00 + b1 * a10 + b2 * a20 + b3 * a30;
        out[1] = b0 * a01 + b1 * a11 + b2 * a21 + b3 * a31;
        out[2] = b0 * a02 + b1 * a12 + b2 * a22 + b3 * a32;
        out[3] = b0 * a03 + b1 * a13 + b2 * a23 + b3 * a33;
        b0 = b[4];
        b1 = b[5];
        b2 = b[6];
        b3 = b[7];
        out[4] = b0 * a00 + b1 * a10 + b2 * a20 + b3 * a30;
        out[5] = b0 * a01 + b1 * a11 + b2 * a21 + b3 * a31;
        out[6] = b0 * a02 + b1 * a12 + b2 * a22 + b3 * a32;
        out[7] = b0 * a03 + b1 * a13 + b2 * a23 + b3 * a33;
        b0 = b[8];
        b1 = b[9];
        b2 = b[10];
        b3 = b[11];
        out[8] = b0 * a00 + b1 * a10 + b2 * a20 + b3 * a30;
        out[9] = b0 * a01 + b1 * a11 + b2 * a21 + b3 * a31;
        out[10] = b0 * a02 + b1 * a12 + b2 * a22 + b3 * a32;
        out[11] = b0 * a03 + b1 * a13 + b2 * a23 + b3 * a33;
        b0 = b[12];
        b1 = b[13];
        b2 = b[14];
        b3 = b[15];
        out[12] = b0 * a00 + b1 * a10 + b2 * a20 + b3 * a30;
        out[13] = b0 * a01 + b1 * a11 + b2 * a21 + b3 * a31;
        out[14] = b0 * a02 + b1 * a12 + b2 * a22 + b3 * a32;
        out[15] = b0 * a03 + b1 * a13 + b2 * a23 + b3 * a33;
        return out;
      },
      identity: function (out) {
        out[0] = 1;
        out[1] = 0;
        out[2] = 0;
        out[3] = 0;
        out[4] = 0;
        out[5] = 1;
        out[6] = 0;
        out[7] = 0;
        out[8] = 0;
        out[9] = 0;
        out[10] = 1;
        out[11] = 0;
        out[12] = 0;
        out[13] = 0;
        out[14] = 0;
        out[15] = 1;
        return out;
      }
    };
    var imageHash = 0;
    if ((canvas = document.createElement("canvas")) != null) {
      var imageData = function generate() {
        if (gl = function getRenderingContext() {
          canvas.width = 67;
          canvas.height = 67;
          var gl = canvas.getContext("webgl") || canvas.getContext("experimental-webgl");
          if (gl) {
            gl.viewport(0, 0, 67, 67);
            gl.clearColor(0, 0, 0, 1);
            gl.clear(gl.COLOR_BUFFER_BIT);
          }
          return gl;
        }()) {
          var vertexShader = gl.createShader(gl.VERTEX_SHADER);
          gl.shaderSource(vertexShader, "attribute vec3 c,d; uniform vec4 e; uniform vec3 f,g;uniform mat4 h,i;varying vec3 j;void main(){vec3 a=normalize(d);vec4 b=h*vec4(c,1.);vec3 k=normalize(vec3(e-b));j=g*f*max(dot(k,a),0.),gl_Position=i*vec4(c,1.);}");
          gl.compileShader(vertexShader);
          var fragmentShader = gl.createShader(gl.FRAGMENT_SHADER);
          gl.shaderSource(fragmentShader, "#ifdef GL_ES\nprecision mediump float;\n#endif\nvarying vec3 j;void main(){gl_FragColor = vec4(j, 1.0);}");
          gl.compileShader(fragmentShader);
          program = gl.createProgram();
          gl.attachShader(program, vertexShader);
          gl.attachShader(program, fragmentShader);
          gl.linkProgram(program);
          gl.detachShader(program, vertexShader);
          gl.detachShader(program, fragmentShader);
          gl.deleteShader(vertexShader);
          gl.deleteShader(fragmentShader);
          gl.useProgram(program);
          var n = function initVertexBuffers(gl) {
            var latNumber;
            var longNumber;
            var vertexPositionData = [];
            var normalData = [];
            var textureCoordData = [];
            var indexData = [];
            for (latNumber = 0; latNumber <= 50; ++latNumber) {
              var theta = latNumber * Math.PI / 50;
              var sinTheta = Math.sin(theta);
              var cosTheta = Math.cos(theta);
              for (longNumber = 0; longNumber <= 50; ++longNumber) {
                var phi = longNumber * 2 * Math.PI / 50;
                var sinPhi = Math.sin(phi);
                var x = Math.cos(phi) * sinTheta;
                var y = cosTheta;
                var z = sinPhi * sinTheta;
                var u = 1 - longNumber / 50;
                var v = 1 - latNumber / 50;
                vertexPositionData.push(x * 2);
                vertexPositionData.push(y * 2);
                vertexPositionData.push(z * 2);
                normalData.push(x);
                normalData.push(y);
                normalData.push(z);
                textureCoordData.push(u);
                textureCoordData.push(v);
              }
            }
            for (latNumber = 0; latNumber < 50; ++latNumber) {
              for (longNumber = 0; longNumber < 50; ++longNumber) {
                var first = latNumber * 51 + longNumber;
                var second = first + 50 + 1;
                indexData.push(first);
                indexData.push(second);
                indexData.push(first + 1);
                indexData.push(second);
                indexData.push(second + 1);
                indexData.push(first + 1);
              }
            }
            vertexPositionData = new Float32Array(vertexPositionData);
            normalData = new Float32Array(normalData);
            textureCoordData = new Float32Array(textureCoordData);
            indexData = new Uint16Array(indexData);
            var vertexPositionBuffer = gl.createBuffer();
            var vertexNormalBuffer = gl.createBuffer();
            var indexBuffer = gl.createBuffer();
            gl.bindBuffer(gl.ARRAY_BUFFER, vertexPositionBuffer);
            gl.bufferData(gl.ARRAY_BUFFER, vertexPositionData, gl.STATIC_DRAW);
            var VertexPosition = gl.getAttribLocation(program, "c");
            gl.vertexAttribPointer(VertexPosition, 3, gl.FLOAT, false, 0, 0);
            gl.enableVertexAttribArray(VertexPosition);
            gl.bindBuffer(gl.ARRAY_BUFFER, vertexNormalBuffer);
            gl.bufferData(gl.ARRAY_BUFFER, normalData, gl.STATIC_DRAW);
            var VertexNormal = gl.getAttribLocation(program, "d");
            gl.vertexAttribPointer(VertexNormal, 3, gl.FLOAT, false, 0, 0);
            gl.enableVertexAttribArray(VertexNormal);
            gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer);
            gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indexData, gl.STATIC_DRAW);
            return indexData.length;
          }(gl);
          gl.clearColor(0, 0, 0, 1);
          gl.enable(gl.DEPTH_TEST);
          var projection = mat4.create();
          mat4.perspective(projection, Math.PI / 6, 1, 0.1, 100);
          var modelView = mat4.create();
          mat4.lookAt(modelView, [0, 0, 10], [0, 0, 0], [0, 1, 0]);
          var mvpMatrix = mat4.create();
          mat4.multiply(mvpMatrix, projection, modelView);
          var ModelViewMatrix = gl.getUniformLocation(program, "h");
          gl.uniformMatrix4fv(ModelViewMatrix, false, modelView);
          var MVP = gl.getUniformLocation(program, "i");
          gl.uniformMatrix4fv(MVP, false, mvpMatrix);
          var LightPosition = gl.getUniformLocation(program, "e");
          gl.uniform4fv(LightPosition, [10, 10, 10, 1]);
          var Kd = gl.getUniformLocation(program, "f");
          gl.uniform3fv(Kd, [0.9, 0.5, 0.3]);
          var Ld = gl.getUniformLocation(program, "g");
          gl.uniform3fv(Ld, [1, 1, 1]);
          gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
          gl.drawElements(gl.TRIANGLES, n, gl.UNSIGNED_SHORT, 0);
          (function cleanup() {
            gl.useProgram(null);
            if (program) {
              gl.deleteProgram(program);
            }
          })();
          return canvas.toDataURL();
        }
      }();
      if (imageData) {
        imageHash = function fnvHash(str) {
          var h = 2166136261;
          for (var index = 0; index < str.length; ++index) {
            h ^= str.charCodeAt(index);
            h += (h << 1) + (h << 4) + (h << 7) + (h << 8) + (h << 24);
          }
          return h >>> 0;
        }(imageData);
      }
    }
    return imageHash;
  }
  const {
    hash: hash,
    primeTest: primeTest
  } = require("GPUCalculations");
  function getRenderer(complete) {
    /*! VERSION = 1.657942 */
    var decisionTree = {
      Version: "1.657942",
      PublishDate: "2023-10-05T13:31:50.4807708Z",
      Data: [{
        x: "Unknown",
        m: function (n) {
          return function family() {
            var segments = /iPhone|iPad|Macintosh/.exec(navigator.userAgent);
            if (segments && segments.length > 0) {
              return segments[0];
            }
            return "";
          }();
        },
        n: [108, 3, 2, 1]
      }, {
        x: "Apple A9X GPU|Apple A10X GPU|Apple A9 GPU|Apple A10 GPU|Apple A11 GPU|Apple A12X GPU|Apple A12 GPU|Apple A8 GPU|Apple A8X GPU|Apple A13 GPU|Apple A14 GPU|Apple M1 GPU|Apple A12Z GPU|Apple A15 GPU|Apple A7 GPU|Apple A16 GPU|Apple M2 GPU|Apple A17 Pro GPU",
        m: function (n) {
          return height();
        },
        n: [109, 63, 60, 61, 62, 47, 45, 46, 33, 36, 32, 34, 35, 23, 18, 19, 11, 6, 7, 5],
        v: ["Macintosh"]
      }, {
        x: "Apple A7 GPU|Apple A8 GPU|Apple A9 GPU|Apple A10 GPU|Apple A11 GPU|Apple A12 GPU|Apple A13 GPU|Apple A14 GPU|Apple A15 GPU|Apple A16 GPU|Apple A17 Pro GPU",
        m: function (n) {
          return height();
        },
        n: [60, 61, 62, 44, 45, 46, 30, 31, 23, 17, 12, 6, 7],
        v: ["iPhone"]
      }, {
        x: "Apple A7 GPU|Apple A8 GPU|Apple A9X GPU|Apple A10X GPU|Apple A9 GPU|Apple A12X GPU|Apple A10 GPU|Apple A12 GPU|Apple A8X GPU|Apple M1 GPU|Apple A14 GPU|Apple A12Z GPU|Apple A15 GPU|Apple A13 GPU|Apple M2 GPU",
        m: function (n) {
          return height();
        },
        n: [109, 110, 63, 47, 33, 32, 18, 4],
        v: ["iPad"]
      }, {
        x: "Apple A7 GPU|Apple A8 GPU|Apple A9X GPU|Apple A10X GPU|Apple A9 GPU|Apple A12X GPU|Apple A10 GPU|Apple A12 GPU|Apple A8X GPU|Apple M1 GPU|Apple A12Z GPU|Apple M2 GPU",
        m: function (n) {
          return mediacolorgamut();
        },
        n: [16, 13],
        v: [2048]
      }, {
        x: "Apple A9X GPU|Apple A10X GPU|Apple A9 GPU|Apple A12X GPU|Apple A10 GPU|Apple A12 GPU|Apple A8 GPU|Apple A8X GPU|Apple M1 GPU|Apple A12Z GPU|Apple A7 GPU|Apple M2 GPU",
        m: function (n) {
          return mediacolorgamut();
        },
        n: [16, 14],
        v: [2048]
      }, {
        x: "Apple A11 GPU|Apple A12 GPU|Apple A13 GPU|Apple A14 GPU|Apple A15 GPU|Apple A16 GPU|Apple A17 Pro GPU",
        m: function (n) {
          return hash3d();
        },
        n: [114, 73, 74, 72, 75, 21, 26, 20, 8],
        v: [2436]
      }, {
        x: "Apple A11 GPU|Apple A12 GPU|Apple A14 GPU|Apple A13 GPU|Apple A15 GPU|Apple A16 GPU|Apple A17 Pro GPU",
        m: function (n) {
          return hash3d();
        },
        n: [121, 120, 115, 50, 27, 28, 21, 9],
        v: [2079]
      }, {
        x: "Apple A16 GPU|Apple A17 Pro GPU|Apple A14 GPU|Apple A15 GPU|Apple A12 GPU|Apple A13 GPU",
        m: function (n) {
          return hash(n);
        },
        n: [43, 15],
        v: [3711606621]
      }, {
        x: "Apple A17 Pro GPU|Apple A16 GPU|Apple A15 GPU|Apple A14 GPU|Apple A13 GPU|Apple A12 GPU",
        m: function (n) {
          return hash(n);
        },
        n: [103, 10],
        v: [3711606621]
      }, {
        x: "Apple A17 Pro GPU|Apple A16 GPU|Apple A15 GPU|Apple A14 GPU",
        v: [235283973]
      }, {
        x: "Apple A9 GPU|Apple A10 GPU|Apple A11 GPU|Apple A13 GPU|Apple A15 GPU|Apple A7 GPU|Apple A8 GPU",
        m: function (n) {
          return mediacolorgamut();
        },
        n: [38, 25],
        v: [1136]
      }, {
        x: "Apple A7 GPU|Apple A9 GPU|Apple A10 GPU|Apple A11 GPU|Apple A8 GPU|Apple A13 GPU|Apple A15 GPU",
        m: function (n) {
          return mediacolorgamut();
        },
        n: [37, 38],
        v: [1136]
      }, {
        x: "Apple A7 GPU|Apple A8 GPU|Apple A9X GPU|Apple A9 GPU|Apple A10 GPU|Apple A8X GPU",
        m: function (n) {
          return hash(n);
        },
        n: [149, 148, 89, 90, 91, 92, 55, 56, 58, 54, 57],
        v: ["srgb"]
      }, {
        x: "Apple A9X GPU|Apple A9 GPU|Apple A10 GPU|Apple A8 GPU|Apple A8X GPU|Apple A7 GPU",
        m: function (n) {
          return hash(n);
        },
        n: [149, 153, 97, 98, 92, 55, 56, 58, 54],
        v: ["srgb"]
      }, {
        x: "Apple A16 GPU|Apple A17 Pro GPU|Apple A14 GPU|Apple A15 GPU",
        v: [235283973]
      }, {
        x: "Apple A10X GPU|Apple A9X GPU|Apple A12X GPU|Apple A12 GPU|Apple M1 GPU|Apple A12Z GPU|Apple M2 GPU",
        m: function (n) {
          return hash3d();
        },
        n: [150, 126, 127, 94, 93, 95, 79],
        v: ["p3"]
      }, {
        x: "Apple A8 GPU|Apple A9 GPU|Apple A10 GPU|Apple A11 GPU|Apple A13 GPU|Apple A15 GPU",
        m: function (n) {
          return mediacolorgamut();
        },
        n: [68, 39],
        v: [1334]
      }, {
        x: "Apple A9X GPU|Apple A10X GPU|Apple A12X GPU|Apple M1 GPU|Apple A12Z GPU|Apple M2 GPU",
        m: function (n) {
          return mediacolorgamut();
        },
        n: [111, 24],
        v: [2732]
      }, {
        x: "Apple A9 GPU|Apple A10 GPU|Apple A11 GPU|Apple A13 GPU|Apple A15 GPU|Apple A8 GPU",
        m: function (n) {
          return mediacolorgamut();
        },
        n: [70, 39],
        v: [1334]
      }, {
        x: "Apple A14 GPU|Apple A16 GPU|Apple A15 GPU|Apple A13 GPU",
        m: function (n) {
          return hash(n);
        },
        n: [157, 100, 42],
        v: [3403189785]
      }, {
        x: "Apple A14 GPU|Apple A15 GPU",
        m: function (n) {
          return hash(n);
        },
        n: [22],
        v: [2364051618]
      }, {
        x: "Apple A15 GPU|Apple A14 GPU",
        v: [2775654583]
      }, {
        x: "Apple A14 GPU|Apple A15 GPU",
        m: function (n) {
          return hash3d();
        },
        n: [74, 51, 40, 21, 29],
        v: [2532]
      }, {
        x: "Apple A10X GPU|Apple A12X GPU|Apple M1 GPU|Apple A12Z GPU|Apple M2 GPU",
        m: function (n) {
          return hash3d();
        },
        n: [152, 151, 150, 126, 127, 41],
        v: ["p3"]
      }, {
        x: "Apple A9 GPU|Apple A10 GPU|Apple A7 GPU|Apple A8 GPU",
        m: function (n) {
          return hash3d();
        },
        n: [155, 156, 99],
        v: ["srgb"]
      }, {
        x: "Apple A14 GPU|Apple A16 GPU|Apple A15 GPU",
        v: [46273595]
      }, {
        x: "Apple A14 GPU|Apple A15 GPU|Apple A16 GPU|Apple A13 GPU",
        m: function (n) {
          return hash(n);
        },
        n: [157, 101, 102],
        v: [3403189785]
      }, {
        x: "Apple A15 GPU|Apple A16 GPU|Apple A14 GPU",
        v: [46273595]
      }, {
        x: "Apple A15 GPU|Apple A14 GPU",
        v: [3711606621]
      }, {
        x: "Apple A8 GPU|Apple A10 GPU|Apple A11 GPU|Apple A9 GPU",
        m: function (n) {
          return mediacolorgamut();
        },
        n: [64, 65],
        v: [2001]
      }, {
        x: "Apple A8 GPU|Apple A9 GPU|Apple A10 GPU|Apple A11 GPU",
        m: function (n) {
          return mediacolorgamut();
        },
        n: [66, 67],
        v: [2208]
      }, {
        x: "Apple A12X GPU|Apple M1 GPU|Apple A12Z GPU|Apple M2 GPU",
        m: function (n) {
          return hash3d();
        },
        n: [126, 127, 79, 78],
        v: [2388]
      }, {
        x: "Apple A14 GPU|Apple M1 GPU",
        m: function (n) {
          return mediacolorgamut();
        },
        n: [112, 48],
        v: [2360]
      }, {
        x: "Apple A9 GPU|Apple A10 GPU|Apple A11 GPU|Apple A8 GPU",
        m: function (n) {
          return mediacolorgamut();
        },
        n: [69, 67],
        v: [2208]
      }, {
        x: "Apple A10 GPU|Apple A11 GPU|Apple A9 GPU|Apple A8 GPU",
        m: function (n) {
          return mediacolorgamut();
        },
        n: [71, 65],
        v: [2001]
      }, {
        x: "Apple A14 GPU|Apple A15 GPU|Apple M2 GPU",
        m: function (n) {
          return function ratio() {
            return window.devicePixelRatio;
          }();
        },
        n: [113, 49],
        v: [2778]
      }, {
        x: "Apple A7 GPU|Apple A9 GPU|Apple A8 GPU",
        m: function (n) {
          return hash(n);
        },
        n: [130, 131, 82, 83, 84],
        v: ["srgb"]
      }, {
        x: "Apple A10 GPU|Apple A11 GPU|Apple A13 GPU|Apple A15 GPU",
        m: function (n) {
          return hash3d();
        },
        n: [132, 133, 118, 134, 85, 86],
        v: ["p3"]
      }, {
        x: "Apple A10 GPU|Apple A11 GPU|Apple A13 GPU|Apple A15 GPU",
        m: function (n) {
          return hash(n);
        },
        n: [144, 145, 147, 146, 87, 88],
        v: ["p3"]
      }, {
        x: "Apple A14 GPU|Apple A15 GPU",
        m: function (n) {
          return hash(n);
        },
        n: [100, 104],
        v: [3403189785]
      }, {
        x: "Apple M1 GPU|Apple A10X GPU|Apple A12Z GPU|Apple M2 GPU",
        m: function (n) {
          return hash(n);
        },
        n: [174, 107, 159, 106],
        v: [3403189785]
      }, {
        x: "Apple A14 GPU|Apple A16 GPU|Apple A15 GPU",
        v: [2775654583]
      }, {
        x: "Apple A12 GPU|Apple A13 GPU",
        v: [3565683531]
      }, {
        x: "Apple A14 GPU|Apple A15 GPU",
        m: function (n) {
          return hash3d();
        },
        n: [74, 122, 77, 52, 29],
        v: [2778]
      }, {
        x: "Apple A16 GPU|Apple A17 Pro GPU",
        m: function (n) {
          return hash3d();
        },
        n: [123],
        v: [2796]
      }, {
        x: "Apple A16 GPU|Apple A17 Pro GPU",
        m: function (n) {
          return hash3d();
        },
        n: [123, 53],
        v: [2556]
      }, {
        x: "Apple A10 GPU|Apple A12 GPU|Apple A13 GPU",
        m: function (n) {
          return hash(n);
        },
        n: [128, 129, 80, 81],
        v: [2160]
      }, {
        x: "Apple A14 GPU|Apple M1 GPU",
        m: function (n) {
          return hash3d();
        },
        n: [74, 96, 59],
        v: ["p3"]
      }, {
        x: "Apple A14 GPU|Apple A15 GPU",
        m: function (n) {
          return hash3d();
        },
        n: [74, 122, 77, 52, 29],
        v: [3]
      }, {
        x: "Apple A14 GPU",
        v: [105985484, 679860869]
      }, {
        x: "Apple A15 GPU",
        v: [46273595, 679860869]
      }, {
        x: "Apple A14 GPU|Apple A15 GPU",
        m: function (n) {
          return hash(n);
        },
        n: [22],
        v: [3403189785]
      }, {
        x: "Apple A17 Pro GPU|Apple A16 GPU",
        v: [3711606621]
      }, {
        x: "Apple A7 GPU",
        v: [1915583345]
      }, {
        x: "Apple A9X GPU|Apple A9 GPU|Apple A10 GPU",
        v: [3129316290, 3249312110]
      }, {
        x: "Apple A9 GPU|Apple A9X GPU|Apple A10 GPU",
        m: function (n) {
          return hash3d();
        },
        n: [168, 105],
        v: [2114570256]
      }, {
        x: "Apple A7 GPU",
        v: [857422828]
      }, {
        x: "Apple A9X GPU|Apple A9 GPU|Apple A10 GPU",
        m: function (n) {
          return hash3d();
        },
        n: [171],
        v: [63583436]
      }, {
        x: "Apple A14 GPU|Apple M1 GPU",
        m: function (n) {
          return hash(n);
        },
        n: [175, 107],
        v: [3403189785]
      }, {
        x: "Apple A12 GPU|Apple A13 GPU",
        m: function (n) {
          return hash3d();
        },
        n: [116, 115, 76],
        v: [2688]
      }, {
        x: "Apple A12 GPU|Apple A13 GPU",
        m: function (n) {
          return hash3d();
        },
        n: [118, 117, 76],
        v: [1624]
      }, {
        x: "Apple A12 GPU|Apple A13 GPU",
        m: function (n) {
          return hash3d();
        },
        n: [118, 119, 76],
        v: [1792]
      }, {
        x: "Apple A10X GPU|Apple A12 GPU",
        m: function (n) {
          return hash(n);
        },
        n: [125, 124],
        v: [2224]
      }, {
        x: "Apple A8 GPU|Apple A9 GPU",
        m: function (n) {
          return hash(n);
        },
        n: [135, 136],
        v: ["srgb"]
      }, {
        x: "Apple A10 GPU|Apple A11 GPU",
        m: function (n) {
          return hash(n);
        },
        n: [137, 138],
        v: ["p3"]
      }, {
        x: "Apple A8 GPU|Apple A9 GPU",
        m: function (n) {
          return hash(n);
        },
        n: [139, 140],
        v: ["srgb"]
      }, {
        x: "Apple A10 GPU|Apple A11 GPU",
        m: function (n) {
          return hash(n);
        },
        n: [137, 141],
        v: ["p3"]
      }, {
        x: "Apple A8 GPU|Apple A9 GPU",
        m: function (n) {
          return hash(n);
        },
        n: [142, 143],
        v: ["srgb"]
      }, {
        x: "Apple A9 GPU|Apple A8 GPU",
        m: function (n) {
          return hash(n);
        },
        n: [154, 140],
        v: ["srgb"]
      }, {
        x: "Apple A9 GPU|Apple A8 GPU",
        m: function (n) {
          return hash(n);
        },
        n: [154, 143],
        v: ["srgb"]
      }, {
        x: "Apple A9 GPU|Apple A8 GPU",
        m: function (n) {
          return hash(n);
        },
        n: [154, 136],
        v: ["srgb"]
      }, {
        x: "Apple A12 GPU",
        v: [958581112, 4085158452]
      }, {
        x: "Apple A13 GPU",
        v: [1278953537, 3335845976, 4193218782]
      }, {
        x: "Apple A14 GPU",
        v: [105985484]
      }, {
        x: "Apple A12 GPU",
        v: [2301174800]
      }, {
        x: "Apple A13 GPU|Apple A12 GPU",
        v: [3711606621]
      }, {
        x: "Apple A14 GPU|Apple A15 GPU",
        m: function (n) {
          return hash(n);
        },
        n: [104],
        v: [2364051618]
      }, {
        x: "Apple A12X GPU|Apple A12Z GPU",
        v: [4085158452]
      }, {
        x: "Apple M1 GPU|Apple M2 GPU",
        m: function (n) {
          return hash(n);
        },
        n: [158, 159],
        v: [3403189785]
      }, {
        x: "Apple A12 GPU|Apple A13 GPU",
        m: function (n) {
          return hash3d();
        },
        n: [160, 75],
        v: [2206992415]
      }, {
        x: "Apple A13 GPU|Apple A12 GPU",
        m: function (n) {
          return hash3d();
        },
        n: [160, 75],
        v: [2866949877]
      }, {
        x: "Apple A9 GPU",
        v: [46663968, 3129316290]
      }, {
        x: "Apple A9 GPU",
        v: [2114570256]
      }, {
        x: "Apple A9 GPU",
        v: [63583436]
      }, {
        x: "Apple A13 GPU|Apple A15 GPU",
        m: function (n) {
          return hash(n);
        },
        n: [161, 162],
        v: [3403189785]
      }, {
        x: "Apple A13 GPU|Apple A15 GPU",
        m: function (n) {
          return hash(n);
        },
        n: [163, 164],
        v: [3711606621]
      }, {
        x: "Apple A11 GPU|Apple A13 GPU",
        m: function (n) {
          return hash3d();
        },
        n: [165, 166],
        v: [1349146759]
      }, {
        x: "Apple A13 GPU|Apple A11 GPU",
        m: function (n) {
          return hash3d();
        },
        n: [167, 160],
        v: [2206992415]
      }, {
        x: "Apple A8 GPU|Apple A8X GPU",
        v: [1361285941, 3816812018, 4125234388]
      }, {
        x: "Apple A8 GPU|Apple A8X GPU",
        m: function (n) {
          return hash3d();
        },
        n: [169, 170],
        v: [4005673483]
      }, {
        x: "Apple A8 GPU|Apple A8X GPU",
        m: function (n) {
          return hash3d();
        },
        n: [169],
        v: [1350183384]
      }, {
        x: "Apple A8 GPU|Apple A8X GPU",
        m: function (n) {
          return hash3d();
        },
        n: [173, 172],
        v: [2870741841]
      }, {
        x: "Apple A10X GPU|Apple A9X GPU",
        v: [583354101, 3458129248]
      }, {
        x: "Apple A12X GPU|Apple A12 GPU",
        v: [4085158452]
      }, {
        x: "Apple A10X GPU|Apple A9X GPU",
        v: [3928876783]
      }, {
        x: "Apple M1 GPU",
        v: [2364051618]
      }, {
        x: "Apple A8 GPU|Apple A8X GPU",
        m: function (n) {
          return hash3d();
        },
        n: [176, 170],
        v: [4005673483]
      }, {
        x: "Apple A8 GPU|Apple A8X GPU",
        v: [1361285941]
      }, {
        x: "Apple A9 GPU",
        v: [583354101, 3403189785, 3458129248, 3928876783]
      }, {
        x: "Apple A14 GPU",
        v: [1349146759, 1444462398]
      }, {
        x: "Apple A14 GPU",
        v: [1444462398]
      }, {
        x: "Apple A15 GPU|Apple A16 GPU",
        v: [2775654583]
      }, {
        x: "Apple A13 GPU|Apple A12 GPU",
        v: [3565683531]
      }, {
        x: "Apple A15 GPU",
        v: [2775654583]
      }, {
        x: "Apple A9X GPU|Apple A10 GPU",
        v: [3458129248]
      }, {
        x: "Apple M1 GPU|Apple A12Z GPU",
        v: [1349146759]
      }, {
        x: "Apple M1 GPU",
        v: [1444462398]
      }, {
        x: "Apple A10 GPU",
        v: ["iPod Touch"]
      }, {
        x: "Apple A15 GPU",
        v: [2266]
      }, {
        x: "Apple M2 GPU",
        v: [2778]
      }, {
        x: "Apple A9X GPU",
        v: ["srgb"]
      }, {
        x: "Apple A14 GPU",
        v: ["srgb"]
      }, {
        x: "Apple M2 GPU",
        v: [2]
      }, {
        x: "Apple A11 GPU",
        v: [367695777, 411650080, 1220644697]
      }, {
        x: "Apple A12 GPU",
        v: [958581112, 2301174800, 4085158452]
      }, {
        x: "Apple A13 GPU",
        v: [352823931, 1278953537, 3335845976, 4193218782]
      }, {
        x: "Apple A12 GPU",
        v: [0, 958581112, 2301174800, 3403189785, 4085158452]
      }, {
        x: "Apple A13 GPU",
        v: [352823931, 3335845976, 4193218782]
      }, {
        x: "Apple A12 GPU",
        v: [958581112, 2301174800, 3403189785, 4085158452]
      }, {
        x: "Apple A11 GPU",
        v: [367695777, 411650080]
      }, {
        x: "Apple A13 GPU",
        v: [352823931, 1278953537, 3335845976]
      }, {
        x: "Apple A15 GPU",
        v: [1407135659]
      }, {
        x: "Apple A16 GPU",
        v: [46273595, 3403189785]
      }, {
        x: "Apple A10X GPU",
        v: [63583436, 2114570256, 3129316290, 3249312110]
      }, {
        x: "Apple A12 GPU",
        v: [1349146759, 2917249763]
      }, {
        x: "Apple M1 GPU",
        v: [105985484, 2364051618]
      }, {
        x: "Apple M2 GPU",
        v: [46273595]
      }, {
        x: "Apple A10 GPU",
        v: [2114570256]
      }, {
        x: "Apple A12 GPU",
        v: [1349146759]
      }, {
        x: "Apple A7 GPU",
        v: [857422828, 1915583345]
      }, {
        x: "Apple A8 GPU",
        v: [839732043, 3816812018, 4125234388]
      }, {
        x: "Apple A10 GPU",
        v: [583354101, 3458129248, 3928876783]
      }, {
        x: "Apple A11 GPU",
        v: [367695777, 411650080, 1220644697, 1804407534]
      }, {
        x: "Apple A15 GPU",
        v: [2364051618]
      }, {
        x: "Apple A8 GPU",
        v: [1411440593, 1924197914, 4125234388]
      }, {
        x: "Apple A9 GPU",
        v: [2114570256, 3129316290]
      }, {
        x: "Apple A10 GPU",
        v: [63583436, 2114570256, 3129316290]
      }, {
        x: "Apple A11 GPU",
        v: [1349146759, 2206992415, 2917249763, 2946940121]
      }, {
        x: "Apple A8 GPU",
        v: [1411440593, 1913250432, 3074367344, 4125234388]
      }, {
        x: "Apple A9 GPU",
        v: [46663968, 2114570256, 3129316290]
      }, {
        x: "Apple A11 GPU",
        v: [2206992415, 2917249763, 2946940121, 3237505312]
      }, {
        x: "Apple A8 GPU",
        v: [3128296539, 3816812018, 4125234388]
      }, {
        x: "Apple A9 GPU",
        v: [46663968, 63583436, 2114570256, 3129316290]
      }, {
        x: "Apple A10 GPU",
        v: [46663968, 63583436, 2114570256, 3129316290]
      }, {
        x: "Apple A11 GPU",
        v: [2917249763, 2946940121, 3237505312]
      }, {
        x: "Apple A15 GPU",
        v: [235283973, 1444462398, 2775654583]
      }, {
        x: "Apple A13 GPU",
        v: [2866949877, 3565683531]
      }, {
        x: "Apple A8 GPU",
        v: [2656686317, 3710391565]
      }, {
        x: "Apple A10 GPU",
        v: [46663968]
      }, {
        x: "Apple A12Z GPU",
        v: [958581112, 2301174800, 2487400911]
      }, {
        x: "Apple A12X GPU",
        v: [4085158452]
      }, {
        x: "Apple A10X GPU",
        v: [583354101, 3458129248, 3928876783]
      }, {
        x: "Apple A8X GPU",
        v: [1350183384, 3816812018, 4125234388]
      }, {
        x: "Apple A8 GPU",
        v: [4125234388]
      }, {
        x: "Apple A7 GPU",
        v: [1966062736]
      }, {
        x: "Apple A8 GPU",
        v: [2998196247]
      }, {
        x: "Apple A13 GPU",
        v: [2866949877]
      }, {
        x: "Apple M1 GPU",
        v: [1349146759, 1444462398]
      }, {
        x: "Apple M2 GPU",
        v: [2775654583]
      }, {
        x: "Apple A13 GPU",
        v: [3335845976]
      }, {
        x: "Apple A13 GPU",
        v: [1349146759]
      }, {
        x: "Apple A15 GPU",
        v: [1444462398]
      }, {
        x: "Apple A13 GPU",
        v: [3565683531]
      }, {
        x: "Apple A15 GPU",
        v: [235283973]
      }, {
        x: "Apple A11 GPU",
        v: [411650080, 1220644697]
      }, {
        x: "Apple A13 GPU",
        v: [352823931, 3403189785, 4193218782]
      }, {
        x: "Apple A11 GPU",
        v: [367695777]
      }, {
        x: "Apple A10 GPU",
        v: [3403189785]
      }, {
        x: "Apple A8X GPU",
        v: [1783160115]
      }, {
        x: "Apple A8 GPU",
        v: [3928382683]
      }, {
        x: "Apple A10 GPU",
        v: [1058363647, 2015944978]
      }, {
        x: "Apple A8 GPU",
        v: [3312905059, 3928382683]
      }, {
        x: "Apple A8X GPU",
        v: [1480368425, 1783160115, 3403189785]
      }, {
        x: "Apple A10X GPU",
        v: [2114570256]
      }, {
        x: "Apple A14 GPU",
        v: [1349146759]
      }, {
        x: "Apple A8X GPU",
        v: [1783160115, 3403189785]
      }]
    };
    function height() {
      return window.screen.height * window.devicePixelRatio;
    }
    function mediacolorgamut() {
      return function getMediaSingleValue(name, possibleValues) {
        for (var index = 0; index < possibleValues.length; index++) {
          query = "(" + name + ": " + possibleValues[index] + ")";
          if (window.matchMedia(query).matches) {
            return possibleValues[index];
          }
        }
        var query;
        return "n/a";
      }("color-gamut", ["p3", "srgb"]);
    }
    function evaluateNode(node, iterations) {
      if (node.m) {
        var result = node.m(node);
        if (result || result === "") {
          if (!result.then) {
            (function resolveNode(node, value, iterations) {
              for (var index = 0; index < node.n.length; index++) {
                var child = decisionTree.Data[node.n[index]];
                if (child.r) {
                  for (var c = 0; c < child.r.length; c++) {
                    var range = child.r[c];
                    if ((range.a === null || value >= range.a) && (range.b === null || value <= range.b)) {
                      evaluateNode(child, 0);
                      return;
                    }
                  }
                } else if (child.v && child.v.indexOf(value) != -1) {
                  evaluateNode(child, 0);
                  return;
                }
              }
              if (node.n.length > 0 && iterations < 3) {
                setTimeout(function () {
                  evaluateNode(node, iterations + 1);
                }, 10);
              } else {
                complete(node.x);
              }
            })(node, result, iterations);
          }
        } else if (node.x) {
          complete(node.x);
        }
      } else {
        complete(node.x);
        complete("done");
      }
    }
    evaluateNode(decisionTree.Data[0], 0);
  }
  function fallbackTest() {
    let res = Math.min(screen.width, screen.height) + "x" + Math.max(screen.width, screen.height);
    let time = primeTest();
    Global.iOSGPUFALLBACKTEST = time;
    if (time < 100) {
      return Device.graphics.webgl.gpu = "apple a18";
    }
    switch (res) {
      case "320x480":
        Device.graphics.webgl.gpu = "legacy";
        break;
      case "320x568":
        Device.graphics.webgl.gpu = time <= 400 ? "apple a8" : time <= 500 ? "apple a7" : "legacy";
        break;
      case "375x812":
      case "414x896":
        Device.graphics.webgl.gpu = time <= 150 ? "apple a13" : time <= 180 ? "apple a12" : "apple a11";
        break;
      case "414x736":
      case "375x667":
        Device.graphics.webgl.gpu = time <= 220 ? "apple a11" : time <= 250 ? "apple a10" : time <= 360 ? "apple a9" : time <= 400 ? "apple a8" : time <= 600 ? "apple a7" : "legacy";
        break;
      default:
      case "768x1024":
        Device.graphics.webgl.gpu = time <= 140 ? "apple a14" : time <= 160 ? "apple a13" : time <= 180 ? "apple a12" : time <= 220 ? "apple a11" : time <= 250 ? "apple a10" : time <= 360 ? "apple a9" : time <= 400 ? "apple a8" : time <= 600 ? "apple a7" : "legacy";
        break;
      case "834x1112":
        Device.graphics.webgl.gpu = time <= 160 ? "apple a13" : time <= 180 ? "apple a12" : time <= 220 ? "apple a11" : "apple a10";
        break;
      case "834x1194":
        if (time <= 140) {
          Device.graphics.webgl.gpu = "apple m1 gpu";
        } else if (time <= 160) {
          Device.graphics.webgl.gpu = "apple a13";
        } else if (time <= 180) {
          Device.graphics.webgl.gpu = "apple a12";
        }
        break;
      case "810x1080":
        if (time <= 160) {
          Device.graphics.webgl.gpu = "apple a13";
        } else if (time <= 220) {
          Device.graphics.webgl.gpu = "apple a11";
        } else if (time <= 250) {
          Device.graphics.webgl.gpu = "apple a10";
        }
        break;
      case "820x1180":
        Device.graphics.webgl.gpu = "apple a14";
        break;
      case "428x926":
      case "390x844":
        Device.graphics.webgl.gpu = "apple a15";
        break;
      case "1024x1366":
        Device.graphics.webgl.gpu = time <= 140 ? "apple m1 gpu" : time <= 160 ? "apple a13" : time <= 180 ? "apple a12" : time <= 220 ? "apple a11" : time <= 250 ? "apple a10" : "apple a9";
    }
  }
  this.exports = function () {
    if (function knownHash() {
      let value = hash();
      Global.iOSGPUHASH3D = value;
      switch (value) {
        case 3938463741:
        case 3607454639:
        case 1476734041:
          return Device.graphics.webgl.gpu = "apple a18";
        case 2370695082:
          return Device.graphics.webgl.gpu = "apple a16";
        case 1444462398:
          return Device.graphics.webgl.gpu = "apple a15";
        case 2652724963:
          return Device.graphics.webgl.gpu = "apple m4";
        case 2775654583:
          return Device.graphics.webgl.gpu = "apple m2";
        case 2370695082:
          return Device.graphics.webgl.gpu = "apple m1";
      }
    }()) {
      return Promise.resolve();
    }
    let _value;
    let _timer;
    let promise = Promise.create();
    const cb = value => {
      clearTimeout(_timer);
      if (value == "done") {
        Global.iOSGPUHASHVAL = _value;
        if (!_value) {
          fallbackTest();
          return promise.resolve();
        }
        if (_value.includes("|")) {
          try {
            let split = _value.split("|");
            if (split.length == 1 && split[0].includes("Apple M")) {
              Device.graphics.webgl.gpu = "apple m1 gpu";
            } else {
              let output = split.filter(v => !v.includes("Apple M")).map(v => Number(v.replace("Apple", "").replace("X", "").replace("Z", "").split("A")[1].split(" ")[0]));
              output.sort((a, b) => a - b);
              if (output[output.length - 1] - output[0] >= 2) {
                fallbackTest();
              } else {
                Device.graphics.webgl.gpu = split[0].toLowerCase();
              }
              if (Device.graphics.webgl.gpu == "apple a14 gpu") {
                let res = Math.min(screen.width, screen.height) + "x" + Math.max(screen.width, screen.height);
                if (res == "428x926" || res == "390x844") {
                  Device.graphics.webgl.gpu = "apple a15 gpu";
                }
              }
            }
          } catch (error) {
            fallbackTest();
          }
        } else {
          Device.graphics.webgl.gpu = _value.toLowerCase();
        }
        promise.resolve();
      } else {
        _value = value;
        _timer = setTimeout(_ => cb("done"), 20);
      }
    };
    getRenderer(cb);
    return promise;
  };
});
Module(function GPUBlocklist() {
  this.exports = {
    match: function () {
      return !Device.graphics.gpu || Device.graphics.gpu.detect(["radeon hd 6970m", "radeon hd 6770m", "radeon hd 6490m", "radeon hd 6630m", "radeon hd 6750m", "radeon hd 5750", "radeon hd 5670", "radeon hd 4850", "radeon hd 4870", "radeon hd 4670", "geforce 9400m", "geforce 320m", "geforce 330m", "geforce gt 130", "geforce gt 120", "geforce gtx 285", "geforce 8600", "geforce 9600m", "geforce 9400m", "geforce 8800 gs", "geforce 8800 gt", "quadro fx 5", "quadro fx 4", "radeon hd 2600", "radeon hd 2400", "radeon hd 2600", "mali-4", "mali-3", "mali-2", "swiftshader", "basic render driver", "generic renderer", "sgx543", "legacy", "sgx 543"]);
    }
  };
});
Class(function HierarchyAnimation(_data, createObjects, _isLayout) {
  Inherit(this, Object3D);
  const _this = this;
  var _objects;
  var _lastElapsed = -1;
  this.elapsed = 0;
  this.weight = 1;
  this.scale = 1;
  this.duration = 0;
  this.loop = false;
  const prevPos = new Vector3();
  const prevRot = new Quaternion();
  const prevScl = new Vector3();
  const nextPos = new Vector3();
  const nextRot = new Quaternion();
  const nextScl = new Vector3();
  const DEFAULT_QUAT = new Quaternion(0, 0, 0, 1);
  const DEFAULT_POS = new Vector3(0, 0, 0);
  const DEFAULT_SCALE = new Vector3(1, 1, 1);
  function loop() {
    _this.update();
  }
  (async function () {
    if (typeof createObjects != "function") {
      throw "HierarchyAnimation :: Second parameter requires callback function to create objects";
    }
    if (typeof _data == "string") {
      _data = await get(Assets.getPath(`assets/geometry/${_data}.json`));
    }
    _objects = await createObjects(_data.hierarchy);
    if (!Array.isArray(_objects)) {
      throw "HierarchyAnimation :: Object creation function requires an array to be returned";
    }
    (function nestObjects() {
      try {
        if (_data.hierarchy.length != _objects.length) {
          throw "HierarchyAnimation :: Number of objects in hierarchy does not match number of objects created.";
        }
        _data.hierarchy.forEach((deltaTime, i) => {
          if (deltaTime.parent > -1) {
            if (_data.hierarchy[Number(deltaTime.parent)].name != "null") {
              _objects[deltaTime.parent].add(_objects[i]);
            }
          } else if (deltaTime.name != "null") {
            _this.add(_objects[i]);
          }
        });
      } catch (error) {
        console.error("HierarchyAnimation :: Could not successfully nest objects -- check your names!");
        throw error;
      }
    })();
    _this.duration = _data.frames.length;
    _this.fps = _data.fps;
  })();
  this.update = function (totalWeight = 1, isSet) {
    if (!_objects) {
      return;
    }
    const weight = isSet ? 1 : _this.weight / totalWeight;
    const elapsed = Math.clamp(_this.elapsed, 0, 0.99) * _this.duration;
    if (Math.abs(elapsed - _lastElapsed) < 0.001) {
      return;
    }
    _lastElapsed = elapsed;
    const floorFrame = Math.floor(elapsed);
    const blend = elapsed - floorFrame;
    const prevKey = _data.frames[floorFrame];
    const nextKey = _data.frames[_this.loop ? (floorFrame + 1) % _this.duration : floorFrame + 1];
    if (prevKey && nextKey) {
      _objects.forEach((object, i) => {
        prevPos.fromArray(prevKey.position, i * 3).multiplyScalar(_this.scale);
        prevRot.fromArray(prevKey.quaternion, i * 4);
        prevScl.fromArray(prevKey.scale, i * 3);
        nextPos.fromArray(nextKey.position, i * 3).multiplyScalar(_this.scale);
        nextRot.fromArray(nextKey.quaternion, i * 4);
        nextScl.fromArray(nextKey.scale, i * 3);
        prevPos.lerp(nextPos, blend, false);
        prevRot.slerp(nextRot, blend, false);
        prevScl.lerp(nextScl, blend, false);
        if (_isLayout) {
          if (!prevPos.equals(DEFAULT_POS)) {
            object.position.lerp(prevPos, weight, false);
          }
          if (!prevRot.equals(DEFAULT_QUAT)) {
            object.quaternion.slerp(prevRot, weight, false);
          }
          if (!prevScl.equals(DEFAULT_SCALE)) {
            object.scale.lerp(prevScl, weight, false);
          }
        } else {
          object.position.lerp(prevPos, weight, false);
          object.quaternion.slerp(prevRot, weight, false);
          object.scale.lerp(prevScl, weight, false);
        }
      });
    }
  };
  this.start = function () {
    _this.startRender(loop);
  };
  this.stop = function () {
    _this.stopRender(loop);
  };
  this.ready = function () {
    return _this.wait(_this, "duration");
  };
  this.set("data", data => {
    _data = data;
    _this.duration = _data.frames.length;
    _this.fps = _data.fps;
    _this.elapsed = 0;
  });
});
Class(function HierarchyLayout(_data, createObjects) {
  Inherit(this, Component);
  const _this = this;
  var _animation;
  (async function () {
    _animation = new HierarchyAnimation(_data, createObjects, true);
    _this.group = _animation.group;
    _animation.loop = true;
    await _animation.ready();
    _animation.update();
  })();
  this.ready = function () {
    return _animation.ready();
  };
  this.set("scale", s => _animation.scale = s);
});
Class(function LayerAnimation(_mesh, _shader, _group, _input) {
  Inherit(this, Component);
  const _this = this;
  var _config;
  var _active;
  var _hierarchy;
  var _map = {};
  (async function () {
    _mesh.animation = _this;
    (function initConfig() {
      (_config = InputUIL.create(_input.prefix + "anim", _group)).setLabel("Animation Files");
      _config.add("path");
      _config.addTextarea("jsonFiles");
    })();
    await async function initFiles() {
      let path = `assets/geometry/${_config.get("path")}/`;
      let files = _config.get("jsonFiles").split("\n");
      let load = files.map(f => path + f + ".json").map(path => get(path));
      let data = await Promise.all(load);
      for (let index = 0; index < files.length; index++) {
        _map[files[index]] = data[index];
      }
      _active = files[0];
    }();
    (async function initHierarchy() {
      _hierarchy = _this.initClass(HierarchyAnimation, _map[_active], data => {
        let array = [];
        for (let index = 0; index < data.length; index++) {
          if (data[index].name == _input.get("name")) {
            array.push(_mesh);
          } else {
            array.push(new Group());
          }
        }
        return array;
      });
      await _hierarchy.ready();
      _hierarchy.update();
      _this.flag("initialized", true);
    })();
  })();
  this.play = async function (name, time, ease, delay) {
    await _this.wait("initialized");
    if (!_map[name]) {
      throw "No animation file found for " + name;
    }
    ease ||= "linear";
    time ||= _map[name].frames.length / _map[name].fps * 1000;
    _hierarchy.data = _map[name];
    _active = name;
    _hierarchy.start();
    await tween(_hierarchy, {
      elapsed: 1
    }, time, ease, delay).promise();
    _hierarchy.stop();
  };
});
Class(function HydraBloom(_nuke, {
  nMips = 6,
  enabled = true,
  useMask = false,
  useHdr = true,
  useRTPool = false
} = {}, _unique) {
  Inherit(this, Component);
  const _this = this;
  if (typeof options == "string") {
    _unique = _params;
    _nuke = World.NUKE;
  } else if (typeof _nuke == "string") {
    _unique = _nuke;
    _nuke = World.NUKE;
  } else if (!_nuke || _nuke instanceof Nuke) {
    _nuke = _nuke || World.NUKE;
    _unique = _unique || "";
  } else {
    _nuke = World.NUKE;
  }
  let _DPR = _nuke.dpr * 0.5;
  const PASS_COUNT = nMips;
  const FORMAT = useHdr !== false ? Texture.HALF_FLOAT : Texture.RGBAFormat;
  let _blitProgram;
  let _lumaProgram;
  let _downSampleProgram;
  let _upSampleProgram;
  let _inputTexture;
  let _brightnessTexture;
  let textureParams = {
    minFilter: Texture.LINEAR,
    magFilter: Texture.LINEAR,
    format: FORMAT,
    generateMipmaps: false
  };
  _this.blitResolution = new Vector2(Math.round(_nuke.stage.width * _DPR), Math.round(_nuke.stage.height * _DPR));
  let _downSamplePasses = [];
  let _upSamplePasses = [];
  _this.enabled = enabled || true;
  let _inputUIL = null;
  function createRT(width, height, opts) {
    return new RenderTarget(width, height, opts);
  }
  function loop() {
    if (!_this.enabled || _this.visible === false) {
      return;
    }
    let inputTarget = _inputTexture || _nuke.rttBuffer.texture;
    if (_lumaProgram.shader.uniforms.luminosityThreshold.value > 0.001 && !useMask) {
      _lumaProgram.shader.set("tDiffuse", inputTarget);
      World.RENDERER.renderSingle(_lumaProgram, World.CAMERA, _downSamplePasses[0].buffer);
      inputTarget = _brightnessTexture.texture;
    } else {
      _blitProgram.shader.set("tMap", inputTarget);
      World.RENDERER.renderSingle(_blitProgram, World.CAMERA, _downSamplePasses[0].buffer);
    }
    for (let index = 0; index < PASS_COUNT - 1; index++) {
      _downSampleProgram.shader.set("uResolution", _downSamplePasses[index].resolution);
      _downSampleProgram.shader.set("tMap", _downSamplePasses[index].buffer.texture);
      World.RENDERER.renderSingle(_downSampleProgram, World.CAMERA, _downSamplePasses[index + 1].buffer);
    }
    const count = PASS_COUNT - 2;
    for (let index = count; index >= 0; index--) {
      _upSampleProgram.shader.set("uResolution", _upSamplePasses[index + 1].resolution);
      _upSampleProgram.shader.set("tMap", index === count ? _downSamplePasses[index + 1].buffer.texture : _upSamplePasses[index + 1].buffer.texture);
      _upSampleProgram.shader.set("tNext", _downSamplePasses[index].buffer.texture);
      World.RENDERER.renderSingle(_upSampleProgram, World.CAMERA, _upSamplePasses[index].buffer);
    }
  }
  function handleResize() {
    _this.blitResolution = new Vector2(Math.round(_nuke.stage.width * _DPR), Math.round(_nuke.stage.height * _DPR));
    let resX = _this.blitResolution.x;
    let resY = _this.blitResolution.y;
    for (let index = 0; index < PASS_COUNT; index++) {
      _downSamplePasses[index].buffer.setSize(resX, resY);
      _upSamplePasses[index].buffer.setSize(resX, resY);
      resX = Math.round(resX * 0.5);
      resY = Math.round(resY * 0.5);
    }
  }
  (function initPasses() {
    _brightnessTexture = createRT(_nuke.stage.width, _nuke.stage.height, textureParams);
    let resX = _this.blitResolution.x;
    let resY = _this.blitResolution.y;
    for (let index = 0; index < PASS_COUNT; index++) {
      _downSamplePasses.push({
        buffer: createRT(resX, resY, textureParams),
        resolution: new Vector2(resX, resY)
      });
      _upSamplePasses.push({
        buffer: createRT(resX, resY, textureParams),
        resolution: new Vector2(resX, resY)
      });
      resX = Math.round(resX * 0.5);
      resY = Math.round(resY * 0.5);
    }
  })();
  (function initPrograms() {
    const geo = World.QUAD;
    const blitShader = _this.initClass(Shader, "Blit", {
      tMap: {
        value: null
      },
      depthTest: false,
      depthWrite: false
    });
    _blitProgram = new Mesh(geo, blitShader);
    if (!useMask) {
      const luminosityShader = _this.initClass(Shader, "BloomLuminosityPass", {
        tDiffuse: {
          value: null,
          ignoreUIL: true
        },
        luminosityThreshold: {
          value: 0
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
      ShaderUIL.add(luminosityShader).setLabel("Hydra Bloom Luminosity Params");
      _lumaProgram = new Mesh(geo, luminosityShader);
    }
    const downSampleShader = _this.initClass(Shader, "DownSample", {
      tMap: {
        value: null
      },
      uResolution: {
        value: new Vector2(2, 2)
      },
      uSeed: {
        value: 0
      },
      uRadius: {
        value: 1
      },
      depthTest: false,
      depthWrite: false,
      unique: _unique
    });
    _downSampleProgram = new Mesh(geo, downSampleShader);
    const upSampleShader = _this.initClass(Shader, "UpSample", {
      tMap: {
        value: null
      },
      tNext: {
        value: null
      },
      uResolution: {
        value: new Vector2(2, 2)
      },
      uSeed: {
        value: 0
      },
      uRadius: {
        value: 1
      },
      uIntensity: {
        value: 1
      },
      uTint: {
        value: new Color()
      },
      depthTest: false,
      depthWrite: false,
      unique: _unique
    });
    _upSampleProgram = new Mesh(geo, upSampleShader);
  })();
  (function initPass() {
    _this.pass = _this.initClass(NukePass, "HydraBloomPass", {
      tHydraBloom: {
        value: _upSamplePasses[0].buffer.texture
      }
    });
  })();
  (function initInputUIL() {
    _inputUIL = InputUIL.create(`HydraBloom${_unique || ""}`);
    _inputUIL.setLabel(`Hydra Bloom ${_unique || ""}`);
    _inputUIL.addNumber("Bloom_Radius", 1, 0.1);
    _inputUIL.addNumber("Bloom_Intensity", 1, 0.1);
    _inputUIL.addColor("Bloom_Tint", new Color());
    _inputUIL.onUpdate = (key, value) => {
      _upSampleProgram.shader.set("uRadius", _inputUIL.getNumber("Bloom_Radius"));
      _upSampleProgram.shader.set("uIntensity", _inputUIL.getNumber("Bloom_Intensity"));
      _upSampleProgram.shader.set("uTint", new Color(_inputUIL.get("Bloom_Tint")));
      console.log(value);
    };
  })();
  (function addHandlers() {
    _this.onResize(handleResize);
  })();
  _this.startRender(loop);
  this.set("texture", texture => {
    _inputTexture = texture;
  });
  this.get("output", _ => _upSamplePasses[0].buffer.texture);
  this.onInvisible = function () {};
  this.onVisible = function () {};
  _this.onDestroy = function () {
    _downSamplePasses.forEach(pass => pass.buffer.destroy());
    _upSamplePasses.forEach(pass => pass.buffer.destroy());
    _downSamplePasses = [];
    _upSamplePasses = [];
  };
});
Namespace("FX");
FX.Class(function HydraLensStreak(_nuke, {
  nMips = 8,
  dpr = 1,
  enabled = true,
  manualRender = false
} = {}, _unique) {
  Inherit(this, Component);
  const _this = this;
  if (typeof _nuke == "object" && _nuke.isAppState) {
    let options = _nuke;
    _unique = _nuke.unique;
    _nuke = _nuke.nuke || _this.parent.nuke;
    nMips = options.nMips || 8;
    dpr = options.dpr || 1;
    enabled = options.enabled === undefined || options.enabled;
    manualRender = options.manualRender !== undefined && options.manualRender;
  }
  let _blitMesh;
  let _downsampleShader;
  let _upsampleShader;
  if (typeof options == "string") {
    _unique = _params;
    _nuke = World.NUKE;
  } else if (typeof _nuke == "string") {
    _unique = _nuke;
    _nuke = World.NUKE;
  } else if (!_nuke || _nuke instanceof Nuke) {
    _nuke = _nuke || World.NUKE;
    _unique = _unique || "";
  } else {
    _nuke = World.NUKE;
  }
  this.uniforms = {
    tLightStreak: {
      value: null,
      ignoreUIL: true
    },
    unique: _unique
  };
  let _prefiltered;
  let _prefilterShader;
  let _lastUpsampleFBO;
  let _compositeFBO;
  let _compositeShader;
  let _uil;
  let _inputTexture;
  let _upSamplePasses = [];
  let _downSamplePasses = [];
  function render() {
    if (!_this.enabled || _this.visible === false) {
      return;
    }
    let inputTarget = _inputTexture || _nuke.rttBuffer.texture;
    if (!_inputTexture) {
      _blitMesh.shader = _prefilterShader;
      _blitMesh.shader.set("tMap", inputTarget);
      World.RENDERER.renderSingle(_blitMesh, World.CAMERA, _prefiltered);
    }
    _blitMesh.shader = _downsampleShader;
    _blitMesh.shader.set("tMap", _inputTexture || _prefiltered.texture);
    _blitMesh.shader.set("uResolution", _downSamplePasses[0].resolution);
    World.RENDERER.renderSingle(_blitMesh, World.CAMERA, _downSamplePasses[0].fbo);
    for (let index = 1; index < nMips; index++) {
      _blitMesh.shader.set("tMap", _downSamplePasses[index - 1].fbo.texture);
      _blitMesh.shader.set("uResolution", _downSamplePasses[index - 1].resolution);
      World.RENDERER.renderSingle(_blitMesh, World.CAMERA, _downSamplePasses[index].fbo);
      _lastUpsampleFBO = _downSamplePasses[index].fbo;
    }
    _blitMesh.shader = _upsampleShader;
    _blitMesh.shader.set("tHigh", _downSamplePasses[_downSamplePasses.length - 1].fbo.texture);
    _blitMesh.shader.set("tScene", _lastUpsampleFBO.texture);
    _blitMesh.shader.set("uResolution", _upSamplePasses[0].resolution);
    World.RENDERER.renderSingle(_blitMesh, World.CAMERA, _upSamplePasses[0].fbo);
    for (let index = 1; index < nMips - 2; index++) {
      _blitMesh.shader.set("tHigh", _downSamplePasses[index - 1].fbo.texture);
      _blitMesh.shader.set("tScene", _lastUpsampleFBO.texture);
      _blitMesh.shader.set("uResolution", _upSamplePasses[index].resolution);
      World.RENDERER.renderSingle(_blitMesh, World.CAMERA, _upSamplePasses[index].fbo);
      _lastUpsampleFBO = _upSamplePasses[index].fbo;
    }
    _blitMesh.shader = _compositeShader;
    World.RENDERER.renderSingle(_blitMesh, World.CAMERA, _compositeFBO);
    _this.uniforms.tLightStreak.value = _compositeFBO;
  }
  function handleResize() {
    const resolution = new Vector2();
    resolution.set(_nuke.stage.width * dpr, _nuke.stage.height * dpr / 2);
    for (let index = 0; index < nMips; index++) {
      _downSamplePasses[index].fbo.setSize(resolution.x, resolution.y);
      resolution.x /= 2;
    }
    for (let index = 0; index < nMips - 2; index++) {
      const width = _downSamplePasses[index].fbo.width;
      const height = _downSamplePasses[index].fbo.height;
      _upSamplePasses[index].fbo.setSize(width, height);
    }
  }
  _this.enabled = enabled === undefined || enabled;
  (function initPrograms() {
    _prefilterShader = _this.initClass(Shader, "LensFlarePrefilter", {
      tMap: {
        value: null,
        ignoreUIL: true
      },
      uThreshold: {
        value: 0.6
      },
      uRotate: {
        value: 0
      },
      uResolution: {
        value: new Vector2()
      },
      unique: _unique
    });
    _downsampleShader = _this.initClass(Shader, "LensFlareDown", {
      tMap: {
        value: null,
        ignoreUIL: true
      },
      uResolution: {
        value: new Vector2()
      },
      uStretch: {
        value: 1
      },
      unique: _unique
    });
    _upsampleShader = _this.initClass(Shader, "LensFlareUp", {
      tHigh: {
        value: null,
        ignoreUIL: true
      },
      tScene: {
        value: null,
        ignoreUIL: true
      },
      uStretch: {
        value: 1
      },
      uResolution: {
        value: new Vector2()
      },
      uSoftenEdge: {
        value: 1
      },
      unique: _unique
    });
  })();
  (function initPasses() {
    const options = {
      minFilter: Texture.LINEAR,
      magFilter: Texture.LINEAR,
      wrapS: Texture.CLAMP_TO_EDGE,
      wrapT: Texture.CLAMP_TO_EDGE,
      format: Texture.RGBAFormat,
      generateMipmaps: true
    };
    _lastUpsampleFBO = _prefiltered;
    const resolution = new Vector2();
    resolution.set(_nuke.stage.width * dpr, _nuke.stage.height * dpr);
    _prefiltered = new RenderTarget(resolution.x, resolution.y, options);
    _prefiltered.id = "prefiltered";
    for (let index = 0; index < nMips; index++) {
      const downSampleFBO = new RenderTarget(resolution.x, resolution.y, options);
      downSampleFBO.id = "downSampleFBO" + index;
      _downSamplePasses.push({
        fbo: downSampleFBO,
        resolution: new Vector2(resolution.x, resolution.y)
      });
      if (Utils.query("debugFBO")) {
        FBOHelper.instance().attach(_downSamplePasses[index].fbo, {
          name: "downSampleFBO" + index
        });
      }
      if (resolution.x >= 32) {
        resolution.x /= 2;
        resolution.y /= 2;
      }
    }
    for (let index = 0; index < nMips - 2; index++) {
      const width = _downSamplePasses[index].fbo.width;
      const height = _downSamplePasses[index].fbo.height;
      const upsampleFBO = new RenderTarget(width, height, options);
      upsampleFBO.id = "upsampleFBO" + index;
      _upSamplePasses.push({
        fbo: upsampleFBO,
        resolution: new Vector2(width, height)
      });
      if (Utils.query("debugFBO")) {
        FBOHelper.instance().attach(_upSamplePasses[index].fbo, {
          name: "upsampleFBO" + index
        });
      }
    }
    _blitMesh = new Mesh(World.QUAD, _downsampleShader);
  })();
  (function initCompositePass() {
    _compositeFBO = new RenderTarget(_nuke.stage.width * dpr, _nuke.stage.height * dpr, {
      minFilter: Texture.LINEAR,
      magFilter: Texture.LINEAR,
      wrapS: Texture.CLAMP_TO_EDGE,
      wrapT: Texture.CLAMP_TO_EDGE,
      format: Texture.RGBAFormat,
      generateMipmaps: false
    });
    _compositeShader = _this.initClass(Shader, "CompositeStreak", {
      tHigh: {
        value: _upSamplePasses[_upSamplePasses.length - 1].fbo.texture,
        ignoreUIL: true
      },
      tDown: {
        value: _downSamplePasses[_downSamplePasses.length - 2].fbo.texture,
        ignoreUIL: true
      },
      tPrefiltered: {
        value: _downSamplePasses[_downSamplePasses.length / 2].fbo.texture,
        ignoreUIL: true
      },
      uStreakColor: {
        value: new Color(1, 1, 1)
      },
      uStreakIntensity: {
        value: 6
      },
      uGlowIntensity: {
        value: 1
      },
      uFlareIntensity: {
        value: 0
      },
      uAspectCorrection: {
        value: 1
      },
      uHaloChroma: {
        value: 0.0025
      },
      uHaloScale: {
        value: 0.8
      },
      uHaloRotateSrc: {
        value: 0
      },
      uHaloSoftness: {
        value: 1
      },
      uHaloColor: {
        value: new Color(1, 1, 1)
      },
      uHaloRing: {
        value: new Vector4(1.1, 0.5, 0.48, 0.05)
      },
      uHaloConstant: {
        value: 0.04
      },
      uDebugHalo: {
        value: false
      },
      uColor: {
        value: new Color()
      },
      uRotateStreak: {
        value: 0
      },
      unique: _unique
    });
  })();
  (function initInputUIL() {
    function update() {
      _compositeShader.set("uStreakColor", new Color(_uil.get("uStreakColor")));
      _compositeShader.set("uStreakIntensity", _uil.getNumber("uStreakIntensity"));
      _compositeShader.set("uGlowIntensity", _uil.getNumber("uGlowIntensity"));
      _compositeShader.set("uFlareIntensity", _uil.getNumber("uFlareIntensity"));
      _compositeShader.set("uAspectCorrection", _uil.getNumber("uAspectCorrection"));
      _compositeShader.set("uHaloChroma", _uil.getNumber("uHaloChroma"));
      _compositeShader.set("uHaloScale", _uil.getNumber("uHaloScale"));
      _compositeShader.set("uHaloSoftness", _uil.getNumber("uHaloSoftness"));
      _compositeShader.set("uHaloColor", new Color(_uil.get("uHaloColor")));
      _compositeShader.set("uHaloRotateSrc", _uil.getNumber("uHaloRotateSrc"));
      _compositeShader.set("uHaloConstant", _uil.getNumber("uHaloConstant"));
      _compositeShader.set("uDebugHalo", _uil.get("uDebugHalo"));
      const haloRing = _uil.get("uHaloRing");
      if (haloRing) {
        _compositeShader.set("uHaloRing", new Vector4(haloRing[0], haloRing[1], haloRing[2], haloRing[3]));
        _compositeShader.set("uRotateStreak", _uil.getNumber("uRotateStreak"));
        _prefilterShader.set("uThreshold", _uil.getNumber("uThreshold"));
        _prefilterShader.set("uRotate", _uil.getNumber("uRotateStreak"));
        _upsampleShader.set("uSoftenEdge", _uil.getNumber("uSoftenEdge"));
        _downsampleShader.set("uStretch", _uil.getNumber("uStretch"));
      }
    }
    _uil = InputUIL.create(`HydraLensStreak${_unique || ""}`);
    _uil.setLabel(`Hydra Lens streak ${_unique || ""}`);
    _uil.addColor("uStreakColor", new Color(1, 1, 1));
    _uil.addNumber("uThreshold", 0);
    _uil.addNumber("uStreakIntensity", 2);
    _uil.addNumber("uGlowIntensity", 0);
    _uil.addNumber("uRotateStreak", 0);
    _uil.addNumber("uFlareIntensity", 1);
    _uil.addNumber("uAspectCorrection", 0);
    _uil.addNumber("uHaloChroma", 0.0025);
    _uil.addNumber("uHaloScale", 0.8);
    _uil.addNumber("uHaloSoftness", 1);
    _uil.addColor("uHaloColor", new Color(1, 1, 1));
    _uil.addVector("uHaloRing", [1.1, 0.5, 0.48, 0.05]);
    _uil.addNumber("uHaloRotateSrc", 0);
    _uil.addNumber("uStretch", 1);
    _uil.addNumber("uHaloConstant", 0.04);
    _uil.addNumber("uSoftenEdge", 1);
    _uil.addToggle("uDebugHalo");
    update();
    _uil.onUpdate = (key, value) => {
      update();
    };
  })();
  (function addEventHandlers() {
    _this.onResize(handleResize);
  })();
  if (!manualRender) {
    _this.startRender(render, RenderManager.AFTER_LOOPS);
  }
  this.set("texture", texture => {
    _inputTexture = texture;
  });
  this.get("output", _ => _compositeFBO.texture);
  _this.onDestroy = function () {
    _downSamplePasses.forEach(pass => pass.buffer.destroy());
    _upSamplePasses.forEach(pass => pass.buffer.destroy());
    _downSamplePasses = [];
    _upSamplePasses = [];
  };
});
Class(function Initializer3D() {
  Inherit(this, Component);
  const _this = this;
  let _loader;
  let _working;
  let _promises = [];
  let _queue = [];
  async function resolve() {
    await Promise.all(_promises);
    clearTimeout(_this.fire);
    _this.fire = _this.delayedCall(_ => {
      _this.events.fire(_this.READY);
      _this.resolved = true;
      Utils3D.onTextureCreated = null;
      if (_loader) {
        _loader.trigger(50);
      }
    }, 100);
  }
  async function workQueue() {
    clearTimeout(_this.warningTimer);
    _working = true;
    let promise = _queue.shift();
    if (!promise) {
      return _working = false;
    }
    promise.resolve(workQueue);
    if (Hydra.LOCAL) {
      _this.warningTimer = _this.delayedCall(_ => {
        console.warn("Long running queue has taken more than 5 seconds.");
      }, 5000);
    }
  }
  function incCompleted() {
    if (_loader) {
      _loader.trigger(1);
    }
  }
  this.READY = "initializer_ready";
  this.bundle = function () {
    return new function PromiseBundler() {
      const promises = [];
      const ready = Promise.create();
      let timer;
      function run() {
        clearTimeout(timer);
        timer = _this.delayedCall(_ => {
          Promise.all(promises).then(_ => ready.resolve());
        }, 100);
      }
      this.capture = function (promise) {
        promises.push(promise);
        run();
      };
      this.ready = function () {
        run();
        return ready;
      };
    }();
  };
  this.promise = this.capture = function (promise) {
    if (_loader) {
      _loader.add(1);
    }
    promise.then(incCompleted);
    _promises.push(promise);
    clearTimeout(_this.timer);
    _this.timer = _this.delayedCall(resolve, 100);
    return promise;
  };
  this.ready = this.loaded = function () {
    return _this.wait(_this, "resolved");
  };
  this.createWorld = async function () {
    await Promise.all([AssetLoader.waitForLib("zUtils3D"), Shaders.ready(), GPU.ready(), UILStorage.ready()]);
    await MatrixWasm.ready();
    World.instance();
  };
  this.linkSceneLayout = function (loader) {
    _this.captureTextures();
    SceneLayout.initializer = _this.capture;
    _loader = loader;
  };
  this.queue = function (immediate) {
    if (immediate) {
      return Promise.resolve(_ => {});
    }
    let promise = Promise.create();
    _queue.push(promise);
    if (!_working) {
      workQueue();
    }
    return promise;
  };
  this.captureTextures = function () {
    Utils3D.onTextureCreated = texture => {
      _this.promise(texture.promise);
    };
  };
  this.uploadAll = async function (group) {
    if (!group) {
      throw "Undefined passed to uploadAll";
    }
    let sceneLayout;
    if (group instanceof SceneLayout || window.StageLayout && group instanceof StageLayout) {
      sceneLayout = group;
      if (sceneLayout.uploaded) {
        return;
      }
      sceneLayout.uploaded = true;
      await sceneLayout.loadedAllLayers();
      group = group.group;
    }
    let promises = [];
    let layouts = [];
    let textures = [];
    if (sceneLayout) {
      sceneLayout.textures = textures;
      for (let key in sceneLayout.layers) {
        let layer = sceneLayout.layers[key];
        if (layer.uploadSync) {
          layer.uploadSync();
        }
      }
    }
    group?.traverse?.(obj => {
      if (obj.sceneLayout && obj != group) {
        layouts.push(obj.sceneLayout);
      }
      if (obj.stageLayout && obj != group) {
        layouts.push(obj.stageLayout);
      }
      if (!obj.uploadIgnore && obj.visible != 0) {
        if (obj.shader) {
          for (let key in obj.shader.uniforms) {
            let uniform = obj.shader.uniforms[key];
            if (uniform && uniform.value && uniform.value.promise) {
              textures.push(uniform.value);
              promises.push(uniform.value.promise.then(uniform.value.upload.bind(uniform.value)).catch(error => {}));
            }
          }
        }
        if (obj?.glui) {
          obj?.glui?.mesh?.upload?.();
        }
        if (obj.shader && obj.shader.shadow) {
          obj.shader.shadow.upload();
        }
        if (obj.classRef && obj.classRef.upload) {
          obj.classRef.upload();
        }
        if (obj.asyncPromise) {
          promises.push(obj.asyncPromise.then(obj.upload.bind(obj)));
        } else if (obj.upload) {
          obj.upload();
        }
      }
    });
    if (group.children) {
      group.children.forEach(child => {
        child.upload?.();
      });
    }
    await Promise.catchAll(promises);
    textures.forEach(target => target.upload());
    for (let index = 0; index < layouts.length; index++) {
      await _this.uploadAll(layouts[index]);
    }
    if (sceneLayout && sceneLayout._completeInitialization) {
      sceneLayout._completeInitialization(true);
    }
    if (sceneLayout) {
      delete sceneLayout.textures;
    }
  };
  this.uploadAllDistributed = this.uploadAllAsync = async function (group, releaseQueue) {
    if (!group) {
      throw "Undefined passed to uploadAllDistributed";
    }
    let sceneLayout;
    if (!releaseQueue && typeof releaseQueue != "boolean") {
      releaseQueue = await _this.queue();
    }
    if (group instanceof SceneLayout || window.StageLayout && group instanceof StageLayout) {
      sceneLayout = group;
      if (sceneLayout.uploaded) {
        if (typeof releaseQueue == "function") {
          return releaseQueue();
        } else {
          return undefined;
        }
      }
      sceneLayout.uploaded = true;
      await sceneLayout.loadedAllLayers();
      group = group.group;
    }
    let uploads = [];
    let _async = [];
    let promises = [];
    let layouts = [];
    let textures = [];
    if (sceneLayout) {
      sceneLayout.textures = textures;
      for (let key in sceneLayout.layers) {
        let layer = sceneLayout.layers[key];
        if (layer.upload && !layer.uploadIgnore) {
          layer.upload();
        }
      }
    }
    if (sceneLayout.parent) {
      for (let key in sceneLayout.parent.classes) {
        let clss = sceneLayout.parent.classes[key];
        if (clss.upload) {
          uploads.push(clss.upload.bind(clss));
        }
      }
      if (sceneLayout.parent.nuke) {
        _this.uploadNukeAsync(sceneLayout.parent.nuke);
      }
    }
    group.traverse(obj => {
      if (obj.sceneLayout && obj != group) {
        layouts.push(obj.sceneLayout);
      }
      if (obj.stageLayout && obj != group) {
        layouts.push(obj.stageLayout);
      }
      if (!obj.uploadIgnore && obj.visible != 0) {
        if (obj.shader) {
          for (let key in obj.shader.uniforms) {
            let uniform = obj.shader.uniforms[key];
            if (uniform && uniform.value && uniform.value.promise) {
              textures.push(uniform.value);
              promises.push(uniform.value.promise.then(_ => uploads.push(uniform.value.upload.bind(uniform.value))).catch(error => {}));
            }
          }
        }
        if (obj.asyncPromise) {
          promises.push(obj.asyncPromise.then(_ => {
            if (obj.geometry) {
              obj.geometry.distributeBufferData = true;
            }
            uploads.push(obj.upload.bind(obj));
            if (obj.geometry) {
              _async.push(obj.geometry.uploadBuffersAsync.bind(obj.geometry));
            }
          }));
        } else if (obj.upload) {
          if (obj.geometry) {
            if (obj.geometry.uploaded) {
              return;
            }
            obj.geometry.distributeBufferData = true;
          }
          uploads.push(obj.upload.bind(obj));
          if (obj.geometry) {
            _async.push(obj.geometry.uploadBuffersAsync.bind(obj.geometry));
          }
        }
        if (obj.shader && obj.shader.shadow) {
          uploads.push(obj.shader.shadow.upload.bind(obj.shader.shadow));
        }
        if (obj.classRef && obj.classRef.upload) {
          uploads.push(obj.classRef.upload.bind(obj.classRef));
        }
      }
    });
    let canFinish = false;
    let promise = Promise.create();
    let worker = new Render.Worker(_ => {
      let upload = uploads.shift();
      if (upload) {
        upload();
      } else if (canFinish) {
        (async _ => {
          for (let index = 0; index < _async.length; index++) {
            await _async[index]();
          }
          for (let index = 0; index < layouts.length; index++) {
            await _this.uploadAllAsync(layouts[index], !!releaseQueue);
          }
          if (typeof releaseQueue == "function") {
            releaseQueue();
          }
          promise.resolve();
        })();
        worker.stop();
      } else {
        worker.pause();
      }
    }, 1);
    Promise.catchAll(promises).then(_ => {
      worker.resume();
      canFinish = true;
    });
    if (sceneLayout && sceneLayout._completeInitialization) {
      sceneLayout._completeInitialization(false);
    }
    if (sceneLayout) {
      promise.then(_ => {
        delete sceneLayout.textures;
      });
    }
    return promise;
  };
  this.detectUploadAll = function (group, sync, releaseQueue) {
    if (sync) {
      return _this.uploadAll(group);
    } else {
      return _this.uploadAllDistributed(group, releaseQueue);
    }
  };
  this.detectUploadNuke = function (nuke, sync) {
    if (sync) {
      return _this.uploadNukeAsync(nuke);
    } else {
      return _this.uploadNuke(nuke);
    }
  };
  this.uploadNuke = async function (nuke) {
    if (nuke && nuke.enabled) {
      for (let index = 0; index < nuke.passes.length; index++) {
        let pass = nuke.passes[index];
        let uniforms = pass.uniforms;
        for (let key in uniforms) {
          if (uniforms[key].value && uniforms[key].value.promise) {
            await uniforms[key].value.promise;
          }
          if (uniforms[key].value && uniforms[key].value.upload) {
            uniforms[key].value.upload();
          }
        }
        pass.upload();
      }
      if (!Nuke.defaultPass.uploaded) {
        Nuke.defaultPass.upload();
      }
      nuke.render();
    }
  };
  this.uploadNukeAsync = async function (nuke) {
    let queue = await _this.queue();
    let calls = [];
    for (let index = 0; index < nuke.passes.length; index++) {
      let pass = nuke.passes[index];
      let uniforms = pass.uniforms;
      for (let key in uniforms) {
        if (uniforms[key].value && uniforms[key].value.promise) {
          await uniforms[key].value.promise;
        }
        if (uniforms[key].value && uniforms[key].value.upload) {
          calls.push(uniforms[key].value.upload.bind(uniforms[key].value));
        }
      }
      calls.push(pass.upload.bind(pass));
    }
    if (!Nuke.defaultPass.uploaded) {
      calls.push(Nuke.defaultPass.upload.bind(Nuke.defaultPass));
    }
    calls.push(nuke.render.bind(nuke));
    let promise = Promise.create();
    let worker = new Render.Worker(function uploadBuffersAsync() {
      let cb = calls.shift();
      if (cb) {
        cb();
      } else {
        promise.resolve();
        worker.stop();
      }
    });
    await promise;
    queue();
  };
  this.destroyAll = function (scene) {
    scene.traverse(obj => {
      if (obj.geometry && obj.shader) {
        for (let key in obj.shader.uniforms) {
          let uniform = obj.shader.uniforms[key];
          if (uniform && uniform.value instanceof Texture) {
            uniform.value.destroy();
          }
        }
        obj.destroy();
      }
    });
  };
  this.set("loader", loader => {
    _loader = loader;
  });
}, "static");
Class(function InteractAI() {
  Inherit(this, Model);
  this.SPEECH_RECOGNITION = "interactai_speech_recognition";
  this.GPT_RESPONSE = "interactai_gpt_response";
}, "static");
InteractAI.Class(function Assistant(_props) {
  Inherit(this, Component);
  const _this = this;
  const BACKEND_URL = "https://backend-dot-activetheory-v6.uc.r.appspot.com/api/assistant";
  var _thread_id = "";
  var _slug = "";
  var _project = "";
  async function getThread() {
    await async function createThread() {
      let response = await post(`${BACKEND_URL}/createThread`);
      let {
        id: id
      } = await response;
      _thread_id = id;
    }();
  }
  async function sendMessage(message) {
    await _this.wait(_ => !AppState.get("InteractAIAssistant/isThinking"));
    AppState.set("InteractAIAssistant/isThinking", true);
    if (_project) {
      message = `I'm looking at ${_project}. ${message}`;
    }
    await async function createMessage(content) {
      if (!_thread_id) {
        await getThread();
      }
      let response = await post(`${BACKEND_URL}/createMessage`, {
        threadId: _thread_id,
        content: content
      }, {
        headers: {
          "Content-Type": "application/json"
        }
      });
      let {
        message: message
      } = await response;
      return message;
    }(message);
    await async function createRun() {
      if (!_thread_id) {
        await getThread();
      }
      let response = await post(`${BACKEND_URL}/createRun`, {
        threadId: _thread_id
      }, {
        headers: {
          "Content-Type": "application/json"
        }
      });
      let {
        slug: slug
      } = await response;
      _slug = slug;
    }();
    let text = await async function listMessage() {
      if (!_thread_id) {
        await getThread();
      }
      let response = await post(`${BACKEND_URL}/listMessage`, {
        threadId: _thread_id
      }, {
        headers: {
          "Content-Type": "application/json"
        }
      });
      let {
        text: text
      } = await response;
      return text;
    }();
    AppState.set("InteractAIAssistant/isThinking", false);
    if (_slug) {
      AppState.set("CMSData/slug", {
        slug: _slug,
        message: text
      }, true);
      _slug = "";
    }
    return text;
  }
  AppState.set("InteractAIAssistant/isThinking", false);
  (async function () {
    (function addListeners() {
      AppState.bind("Work/project", data => {
        _project = data ? data.perma : "";
      });
    })();
  })();
  this.once = sendMessage;
  Dev.expose("sendMessage", sendMessage);
});
InteractAI.Class(function GPT(_props) {
  Inherit(this, Component);
  const _this = this;
  var _messages = [];
  async function get() {
    AppState.set("InteractAIGPT/thinking", true);
    let req = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: "Bearer sk-XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model: "gpt-3.5-turbo",
        messages: _messages,
        max_tokens: 100
      })
    });
    let json = await req.json();
    _messages.push(json.choices[json.choices.length - 1].message);
    if (_props.waitFor && !_this.flag("first")) {
      _this.flag("first", true);
      _this.bindState(AppState, _props.waitFor, _ => {
        _this.events.fire(InteractAI.GPT_RESPONSE, {
          content: json.choices[json.choices.length - 1].message.content
        });
        AppState.set("InteractAIGPT/response", json.choices[json.choices.length - 1].message.content);
      });
    } else {
      _this.events.fire(InteractAI.GPT_RESPONSE, {
        content: json.choices[json.choices.length - 1].message.content
      });
      AppState.set("InteractAIGPT/response", json.choices[json.choices.length - 1].message.content);
    }
  }
  function handleRecognition(transcript) {
    _this.input(transcript);
  }
  (async function () {
    AppState.bind("SpeechRecognition/ready", _ => {
      _messages.push({
        role: "system",
        content: _props.prompt
      });
      get();
      (function addListeners() {
        _this.bindState(AppState, "InteractAIRecognition/transcript", handleRecognition);
      })();
    });
  })();
  this.input = function (content) {
    _messages.push({
      role: "user",
      content: content
    });
    get();
  };
  this.once = async function (message) {
    let messages = [{
      role: "system",
      content: message
    }];
    let req = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: "Bearer sk-XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model: "gpt-3.5-turbo",
        messages: messages,
        max_tokens: 500
      })
    });
    let json = await req.json();
    return json.choices[json.choices.length - 1].message.content;
  };
});
InteractAI.Class(function Speech(_props) {
  Inherit(this, Component);
  const _this = this;
  async function handleIncomingResponse(content) {
    await _this.wait("touched");
    (async function speak(text) {
      let voice = _props.voice || "XB0fDUnXU5powFXDhCwa";
      let req = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voice}?optimize_streaming_latency=${_props.latency}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "xi-api-key": "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX"
        },
        body: JSON.stringify({
          text: text,
          model_id: "eleven_monolingual_v1",
          voice_settings: {
            stability: 0,
            similarity_boost: 1,
            style: 0.2,
            use_speaker_boost: true
          }
        })
      });
      let blob = await req.blob();
      let audioURL = URL.createObjectURL(blob);
      let audio = new Audio(audioURL);
      AppState.set("InteractAISpeech/playing", true);
      AppState.set("InteractAIGPT/thinking", false);
      audio.play();
      audio.addEventListener("ended", _ => {
        AppState.set("InteractAISpeech/playing", false);
      });
    })(content);
  }
  function start() {
    _this.touched = true;
    _this.events.unsub(Mouse.input, Interaction.START, start);
  }
  (function addListeners() {
    _this.bindState(AppState, "InteractAIGPT/response", handleIncomingResponse);
    _this.events.sub(Mouse.input, Interaction.START, start);
  })();
});
InteractAI.Class(function SpeechRecognition() {
  Inherit(this, Component);
  const _this = this;
  var _recognition;
  var _refresh;
  function initSR() {
    if (_recognition) {
      _recognition.stop();
    }
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    (_recognition = new SpeechRecognition()).onstart = onStart;
    _recognition.onresult = handleResult;
    _recognition.onerror = handleError;
    _recognition.continuous = true;
    _recognition.start();
    clearTimeout(_refresh);
    _refresh = _this.delayedCall(initSR, 5000);
  }
  async function handleAudioPlaying(playing) {
    if (playing == 1) {
      _this.flag("ignore", true);
    }
    if (playing == 0) {
      _this.delayedCall(_ => {
        _this.flag("ignore", false);
      }, 1000);
    }
  }
  function onStart() {}
  function handleResult(event) {
    clearTimeout(_refresh);
    _refresh = _this.delayedCall(initSR, 5000);
    if (AppState.get("InteractAIGPT/thinking")) {
      return;
    }
    if (AppState.get("InteractAISpeech/playing")) {
      return;
    }
    let transcript = event.results[event.results.length - 1][0].transcript;
    AppState.set("InteractAIRecognition/transcript", transcript);
  }
  async function handleError(event) {}
  (function () {
    _this.bindState(AppState, "InteractAISpeech/playing", handleAudioPlaying);
    if (!("SpeechRecognition" in window) && !("webkitSpeechRecognition" in window)) {
      return async function initVosk() {
        const sampleRate = 16000;
        const mediaStream = await navigator.mediaDevices.getUserMedia({
          video: false,
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            channelCount: 1,
            sampleRate: sampleRate
          }
        });
        await AssetLoader.loadAssets(["https://cdn.jsdelivr.net/npm/vosk-browser@0.0.5/dist/vosk.js"]);
        const channel = new MessageChannel();
        const model = await Vosk.createModel("https://storage.googleapis.com/active-theory.appspot.com/ai/vosk-model-small-en-us-0.15.tar.gz");
        model.registerPort(channel.port1);
        const recognizer = new model.KaldiRecognizer(sampleRate);
        recognizer.setWords(true);
        recognizer.on("result", message => {
          if (AppState.get("InteractAIGPT/thinking")) {
            return;
          }
          if (AppState.get("InteractAISpeech/playing")) {
            return;
          }
          const result = message.result;
          if (result.text.length) {
            AppState.set("InteractAIRecognition/transcript", result.text);
          }
        });
        recognizer.on("partialresult", message => {
          message.result.partial;
        });
        const audioContext = new AudioContext();
        await audioContext.audioWorklet.addModule("https://storage.googleapis.com/active-theory.appspot.com/ai/recognizer-processor.js");
        const recognizerProcessor = new AudioWorkletNode(audioContext, "recognizer-processor", {
          channelCount: 1,
          numberOfInputs: 1,
          numberOfOutputs: 1
        });
        recognizerProcessor.port.postMessage({
          action: "init",
          recognizerId: recognizer.id
        }, [channel.port2]);
        recognizerProcessor.connect(audioContext.destination);
        audioContext.createMediaStreamSource(mediaStream).connect(recognizerProcessor);
        AppState.set("SpeechRecognition/ready", true);
      }();
    }
    initSR();
    AppState.set("SpeechRecognition/ready", true);
  })();
  this.onDestroy = function () {
    _recognition.stop();
  };
});
Class(function AreaLightUtil() {
  Inherit(this, Component);
  var _init;
  var _loaded = Promise.create();
  var _textures = [];
  this.append = async function (shader) {
    if (!Lighting.fallbackAreaToPoint) {
      if (!_init) {
        (async function load() {
          _init = true;
          let data = await fetch(Assets.getPath("assets/images/_lighting/arealights.json"));
          let json = await data.json();
          _textures[0] = new DataTexture(new Float32Array(json.LTC1), 64, 64, Texture.RGBAFormat, Texture.FLOAT);
          _textures[1] = new DataTexture(new Float32Array(json.LTC2), 64, 64, Texture.RGBAFormat, Texture.FLOAT);
          _loaded.resolve();
        })();
      }
      shader.uniforms.tLTC1 = {
        type: "t",
        value: null,
        ignoreUIL: true
      };
      shader.uniforms.tLTC2 = {
        type: "t",
        value: null,
        ignoreUIL: true
      };
      await _loaded;
      shader.set("tLTC1", _textures[0]);
      shader.set("tLTC2", _textures[1]);
    }
  };
}, "static");
Class(function Light(_input, _group) {
  Inherit(this, Object3D);
  const _this = this;
  var _config;
  var _folder;
  var _debug;
  var prefix = `L_${_input.prefix}`;
  var _light = this.light = new BaseLight();
  function loop() {
    _light.position.copy(_this.group.position);
    _light.rotation.copy(_this.group.rotation);
  }
  function initNumber(key) {
    let initValue = UILStorage.get(`${prefix}${key}`) || _light[key];
    if (_folder) {
      let number = new UILControlNumber(`${prefix}${key}`, {
        label: key,
        value: initValue,
        step: 0.05
      });
      number.onChange(event => {
        _light[key] = event;
        _this.events.fire(Light.UPDATE, {
          prefix: prefix,
          key: key,
          val: event,
          group: _this
        });
      });
      number.onFinishChange(event => UILStorage.set(`${prefix}${key}`, event));
      _folder.add(number);
    }
    _light[key] = initValue;
  }
  function update(event) {
    if (event.prefix == prefix && event.group != _this) {
      if (event.color) {
        _light[event.key].set(event.val);
      } else {
        _light[event.key] = event.val;
      }
    }
  }
  (function () {
    (async function initConfig() {
      (_config = InputUIL.create(prefix + "_config", _group)).setLabel("Config");
      _config.addSelect("type", [{
        label: "Null",
        value: "-1"
      }, {
        label: "Directional",
        value: "0"
      }, {
        label: "Point",
        value: "1"
      }, {
        label: "Spot",
        value: "2"
      }, {
        label: "Area",
        value: "3"
      }]);
      await defer();
      let setup = _ => {
        _light.properties.w = _config.getNumber("type") + 1;
        if (_group && Utils.query("debugLight")) {
          if (_debug) {
            _debug.destroy();
          }
          _debug = _this.initClass(LightDebug, _config.getNumber("type"), _light, _folder);
        }
      };
      setup();
      (function initSpecificUIL(type) {
        switch (type) {
          case 0:
            break;
          case 2:
            _light.radius = 1;
            _light.feather = 0;
            _light.rotation.set(0, Math.radians(90), 0);
            initNumber("radius");
            initNumber("feather");
            _light.data.set(_light.rotation.z, _light.rotation.y, _light.rotation.x, _light.radius);
            _light.data2.x = _light.feather;
            if (_group) {
              _this.startRender(_ => {
                _light.data2.x = _light.feather;
                _light.data.set(_light.rotation.z, _light.rotation.y, _light.rotation.x, _light.radius);
              });
            }
            break;
          case 3:
            _light._overridePos = new Vector3();
            _light.width = 1;
            _light.height = 1;
            _light.roughness = 0.5;
            _light.isAreaLight = true;
            initNumber("width");
            initNumber("height");
            initNumber("roughness");
            let pos = new Vector3();
            let matrix4 = new Matrix4();
            let matrix42 = new Matrix4();
            let halfWidth = new Vector3();
            let halfHeight = new Vector3();
            let camera = World.CAMERA;
            let p = _this.group._parent;
            while (p) {
              if (p instanceof Scene && p.nuke) {
                camera = p.nuke.camera;
              }
              p = p._parent;
            }
            let updateProperties = _ => {
              _light.updateMatrixWorld(true);
              pos.setFromMatrixPosition(_light.matrixWorld);
              pos.applyMatrix4(camera.matrixWorldInverse);
              _light.data.x = pos.x;
              _light.data.y = pos.y;
              _light.data.z = pos.z;
              _light.data.w = _light.roughness;
              matrix42.identity();
              matrix4.copy(_light.matrixWorld);
              matrix4.premultiply(camera.matrixWorldInverse);
              matrix42.extractRotation(matrix4);
              halfWidth.set(_light.width * 0.5, 0, 0);
              halfHeight.set(0, _light.height * 0.5, 0);
              halfWidth.applyMatrix4(matrix42);
              halfHeight.applyMatrix4(matrix42);
              _light.data2.x = halfWidth.x;
              _light.data2.y = halfWidth.y;
              _light.data2.z = halfWidth.z;
              _light.data3.x = halfHeight.x;
              _light.data3.y = halfHeight.y;
              _light.data3.z = halfHeight.z;
            };
            if (RenderManager.type == RenderManager.WEBVR) {
              _this.startRender(event => {
                camera = event.camera;
                updateProperties();
              }, RenderManager.EYE_RENDER);
            } else {
              _this.startRender(updateProperties);
            }
        }
      })(_config.getNumber("type"));
      _config.onUpdate = setup;
    })();
    if (_group) {
      _folder = function createFolder() {
        if (!UIL.sidebar) {
          return null;
        }
        let folder = new UILFolder(prefix, {
          label: "Params",
          closed: true
        });
        _group.add(folder);
        return folder;
      }();
      (function addListeners() {
        _this.events.sub(Light.UPDATE, update);
      })();
    }
    initNumber("intensity");
    initNumber("distance");
    initNumber("bounce");
    (function initColor(key) {
      let initValue = UILStorage.get(`${prefix}${key}`);
      if (_folder) {
        let color = new UILControlColor(`${prefix}${key}`, {
          label: key,
          value: initValue
        });
        color.onChange(event => {
          _light[key].set(event);
          _this.events.fire(Light.UPDATE, {
            prefix: prefix,
            key: key,
            val: event,
            color: true,
            group: _this
          });
        });
        color.onFinishChange(event => UILStorage.set(`${prefix}${key}`, event));
        _folder.add(color);
      }
      if (initValue) {
        _light[key].set(initValue);
      }
    })("color");
    let p = _this.parent.group._parent;
    while (p) {
      if (p instanceof Scene && p._lightingData) {
        _light._lightingData = p._lightingData;
      }
      p = p._parent;
    }
    Lighting.add(_light);
    _this.startRender(loop);
  })();
  this.onDestroy = function () {
    _light.destroy();
  };
  this.setColor = function (color) {
    _light.color.copy(color);
  };
}, _ => {
  Light.UPDATE = "light_update";
});
Class(function LightDebug(_type, _light, _folder) {
  Inherit(this, Object3D);
  const _this = this;
  function createLight() {
    let geom = World.SPHERE;
    let shader = Utils3D.getTestShader(_light.color);
    shader.set("color", _light.color);
    shader.depthTest = false;
    shader.transparent = true;
    let mesh = new Mesh(geom, shader);
    mesh.scale.setScalar(0.5);
    _this.add(mesh);
  }
  (function () {
    switch (_type) {
      case -1:
      case 1:
      case 0:
        (function initPoint() {
          createLight();
          let geom = new IcosahedronGeometry(1, 1);
          let shader = Utils3D.getTestShader(_light.color);
          shader.set("color", _light.color);
          shader.wireframe = true;
          shader.transparent = true;
          shader.set("alpha", 0.2);
          let mesh = new Mesh(geom, shader);
          mesh.scale.setScalar(_light.distance);
          _this.add(mesh);
          _this.startRender(_ => mesh.scale.setScalar(_light.distance));
        })();
        break;
      case 2:
        (function initSpot() {
          createLight();
        })();
        break;
      case 3:
        (function initArea() {
          let geom = World.PLANE;
          let shader = Utils3D.getTestShader(_light.color);
          shader.set("color", _light.color);
          shader.transparent = true;
          shader.side = Shader.DOUBLE_SIDE;
          let mesh = new Mesh(geom, shader);
          _this.add(mesh);
          _this.startRender(_ => mesh.scale.set(_light.width, _light.height, 1));
        })();
    }
  })();
  this.onDestroy = function () {
    _this.parent.group.remove(_this.group);
  };
});
Class(function LitMaterial(_mesh, _shader, _group, _input) {
  _shader.receiveLight = true;
  _shader.receiveShadow = true;
  _shader.addUniforms({
    tMap: {
      value: Utils3D.getTexture("assets/images/_scenelayout/black.jpg")
    }
  });
});
Class(function ShadowLight(_input, _group) {
  Inherit(this, Object3D);
  const _this = this;
  var _light;
  var _timer;
  (async function () {
    (_light = new BaseLight()).prefix = _input.prefix;
    _this.add(_light);
    _light.silentShadow = ShadowLight.LOCKED;
    _this.light = _light;
    let scene;
    let p = _this.parent.group._parent;
    while (p) {
      if (p instanceof Scene && p._lightingData) {
        _light._lightingData = p._lightingData;
      }
      p = p._parent;
    }
    _light.castShadow = true;
    ShadowUIL.add(_light, _group).setLabel("Shadows");
    if (!ShadowLight.LOCKED) {
      _this.startRender(_ => {});
      _this.flag("waitStarted", Render.TIME);
      await _this.wait(() => {
        scene = function findScene() {
          let p = _this.group._parent;
          while (p) {
            if (p instanceof Scene) {
              return p;
            }
            p = p._parent;
          }
        }();
        if (!scene && !_this.flag("warned") && Render.TIME - _this.flag("waitStarted") > 2000) {
          console.warn("ShadowLight has no parent scene after 2000ms");
          _this.flag("warned", true);
        }
        if (scene && _this.flag("warned")) {
          console.log(`False alarm, ShadowLight got parent scene after ${Render.TIME - _this.flag("waitStarted")}ms`);
        }
        return scene;
      });
      scene.hasShadowLight = true;
      scene.bindSceneChange(_ => {
        if (_light.static) {
          _light.shadow.frozen = false;
          clearTimeout(_timer);
          _timer = _this.delayedCall(_ => _light.shadow.frozen = true, 250);
        }
      });
    }
  })();
  this.onVisible = async function () {
    await defer();
    if (_light.static) {
      _light.shadow.frozen = false;
      clearTimeout(_timer);
      _timer = _this.delayedCall(_ => _light.shadow.frozen = true, 250);
    }
  };
  this.onDestroy = function () {
    _light.destroy();
  };
});
Class(function LightVolume(_input, _group) {
  Inherit(this, Object3D);
  const _this = this;
  var _data;
  (function initInput() {
    (_data = InputUIL.create(`Light_${_input.prefix}`, _group)).setLabel("Light Config");
    _data.add("layers", 5);
    _data.addToggle("sphere");
  })();
  (function initGeometry() {
    let sphere = _data.get("sphere");
    let layers = _data.getNumber("layers");
    let geom = sphere ? LightVolume.getSphereGeometry(layers) : LightVolume.getGeometry(layers);
    let billboard = _input.get("billboard");
    let shader = _this.initClass(Shader, "LightVolume", {
      unique: _input.prefix,
      tMap: {
        value: Utils3D.getTexture("assets/images/_lightvolume/light.jpg")
      },
      tMask: {
        value: Utils3D.getRepeatTexture("assets/images/_lightvolume/light-mask.jpg")
      },
      uScale: {
        value: 1
      },
      uSeparation: {
        value: 0.1
      },
      uAlpha: {
        value: 1
      },
      uMaskScale: {
        value: 1
      },
      uRotateSpeed: {
        value: 1
      },
      uRotateTexture: {
        value: 0
      },
      uNoiseScale: {
        value: 0
      },
      uNoiseSpeed: {
        value: 0
      },
      uNoiseRange: {
        value: 0
      },
      uOffset: {
        value: 0
      },
      uScrollX: {
        value: 1
      },
      uScrollY: {
        value: 1
      },
      uHueShift: {
        value: 0
      },
      uDPR: {
        value: World.DPR
      },
      uNoiseMin: {
        value: 1
      },
      uColor: {
        value: new Color()
      },
      transparent: true,
      depthWrite: false,
      blending: Shader.ADDITIVE_BLENDING,
      side: _input.get("side")
    });
    ShaderUIL.add(shader, _group).setLabel("Shader");
    let mesh = new Mesh(geom, shader);
    mesh.frustumCulled = false;
    _this.add(mesh);
    _this.shader = shader;
    _this.mesh = mesh;
    let renderOrder = _input.getNumber("renderOrder");
    if (typeof renderOrder == "number" && !isNaN(renderOrder)) {
      mesh.renderOrder = _this.parent.baseRenderOrder + renderOrder;
    }
    if (_input.get("depthTest") === false) {
      shader.depthTest = false;
    }
    if (billboard && JSON.parse(billboard)) {
      _this.startRender(_ => Utils3D.billboard(mesh));
    }
  })();
  this.set("dpr", v => {
    _this.shader.set("uDPR", v);
  });
  this.set("noise", v => {
    _this.shader.set("uNoiseMin", v);
  });
  this.set("needsUpdate", v => {
    if (_this.shader.ubo) {
      _this.shader.ubo.needsUpdate = true;
    }
  });
}, _ => {
  var _quad;
  var _sphere;
  var _geom = {};
  LightVolume.getGeometry = function (layers) {
    _quad ||= new PlaneGeometry(1, 1).toNonIndexed();
    if (!_geom[layers]) {
      let geom = new Geometry();
      for (let key in _quad.attributes) {
        geom.addAttribute(key, _quad.attributes[key]);
      }
      let offset = new Float32Array(layers * 3);
      let attribs = new Float32Array(layers * 4);
      for (let index = 0; index < layers; index++) {
        offset[index * 3 + 2] = index;
        attribs[index * 4 + 0] = Math.random(0, 1, 5);
        attribs[index * 4 + 1] = Math.random(0, 1, 5);
        attribs[index * 4 + 2] = Math.random(0, 1, 5);
        attribs[index * 4 + 3] = Math.random(0, 1, 5);
      }
      geom.addAttribute("offset", new GeometryAttribute(offset, 3, 1));
      geom.addAttribute("attribs", new GeometryAttribute(attribs, 4, 1));
      _geom[layers] = geom;
    }
    return _geom[layers];
  };
  LightVolume.getSphereGeometry = function (layers) {
    _sphere ||= new SphereGeometry(1, 32, 32).toNonIndexed();
    if (!_geom[`sphere_${layers}`]) {
      let geom = new Geometry();
      for (let key in _sphere.attributes) {
        geom.addAttribute(key, _sphere.attributes[key]);
      }
      let offset = new Float32Array(layers * 3);
      let attribs = new Float32Array(layers * 4);
      for (let index = 0; index < layers; index++) {
        offset[index * 3 + 2] = index;
        attribs[index * 4 + 0] = Math.random(0, 1, 5);
        attribs[index * 4 + 1] = Math.random(0, 1, 5);
        attribs[index * 4 + 2] = Math.random(0, 1, 5);
        attribs[index * 4 + 3] = Math.random(0, 1, 5);
      }
      geom.addAttribute("offset", new GeometryAttribute(offset, 3, 1));
      geom.addAttribute("attribs", new GeometryAttribute(attribs, 4, 1));
      _geom[`sphere_${layers}`] = geom;
    }
    return _geom[`sphere_${layers}`];
  };
});
Class(function Webcam(_width, _height, _audio) {
  Inherit(this, Component);
  var _this = this;
  let _stream;
  let _imageData;
  let _cameras = {};
  let _config = {};
  let _back = false;
  let _attempts = 0;
  if (typeof _width == "object" && _width.isAppState) {
    let config = _width;
    _width = config.width;
    _height = config.height;
    _audio = config.audio;
  }
  function establishWebcam() {
    if (_attempts >= 2 || !navigator.mediaDevices) {
      return error();
    }
    (function lookupDevices() {
      let promise = Promise.create();
      navigator.mediaDevices.enumerateDevices().then(devices => {
        devices.forEach(device => {
          if (device.label.includes("front")) {
            _cameras.front = {
              deviceId: {
                exact: device.deviceId
              }
            };
          }
          if (device.label.includes("back")) {
            _cameras.back = {
              deviceId: {
                exact: device.deviceId
              }
            };
            _back = true;
          }
        });
        _cameras.front ||= {
          facingMode: "user"
        };
        if (!_cameras.back) {
          _cameras.back = {
            facingMode: "environment"
          };
          _back = false;
        }
        promise.resolve();
      });
      return promise;
    })().then(() => {
      if (_stream && _config.back) {
        _stream.getTracks()[0].stop();
      }
      if (Device.mobile.phone) {
        if (_cameras && _cameras.back) {
          _cameras.back.frameRate = {
            ideal: 60
          };
        }
        if (_cameras && _cameras.front) {
          _cameras.front.frameRate = {
            ideal: 60
          };
        }
      }
      if (_width) {
        _cameras.front.width = {
          ideal: _width
        };
      }
      if (_height) {
        _cameras.front.height = {
          ideal: _height
        };
      }
      navigator.mediaDevices.getUserMedia({
        video: _config.back ? _cameras.back : _cameras.front || true,
        audio: _audio
      }).then(success).catch(error);
    });
    _attempts += 1;
  }
  function success(stream) {
    _this.denied = false;
    _stream = stream;
    let settings = _stream.getTracks()[0].getSettings();
    _width = settings.width;
    _height = settings.height;
    if (_config.back && !_back) {
      establishWebcam();
    } else {
      _this.div.width = _width;
      _this.div.height = _height;
      _this.div.srcObject = stream;
      _this.events.fire(Events.READY, null, true);
    }
  }
  function error() {
    _this.denied = true;
    _this.events.fire(Events.ERROR, null, true);
  }
  function update() {
    _this.events.fire(Events.UPDATE);
    _this.div.requestVideoFrameCallback?.(update);
    _imageData = null;
  }
  _this.facing = "back";
  (function createVideo() {
    _this.div = document.createElement("video");
    _this.div.width = _width || 320;
    _this.div.height = _height || 180;
    _this.div.autoplay = true;
    _this.div.playsinline = true;
    _this.div.setAttribute("playsinline", true);
    _this.div.style.zIndex = -1;
    _this.div.style.position = "absolute";
    Stage.add(_this.div);
    _this.element = $(_this.div);
  })();
  (function initNavigator() {
    navigator.getUserMedia = navigator.getUserMedia || navigator.webkitGetUserMedia || navigator.mozGetUserMedia || navigator.msGetUserMedia;
  })();
  this.createStream = function (config = {}) {
    _attempts = 0;
    _config = config;
    if (!Device.mobile) {
      delete _config.back;
      delete _config.front;
    }
    establishWebcam();
    if (_this.div.requestVideoFrameCallback) {
      _this.div.requestVideoFrameCallback(update);
    } else {
      _this.startRender(update, 24);
    }
  };
  this.flip = function () {
    if (!_back) {
      return;
    }
    let direction;
    if (_this.facing === "front") {
      _this.facing = "back";
      direction = _cameras.back;
    } else {
      _this.facing = "front";
      direction = _cameras.front;
    }
    _stream.getTracks()[0].stop();
    navigator.getUserMedia({
      video: direction || true,
      audio: _audio
    }, success, error);
  };
  this.get("width", function () {
    return _width;
  });
  this.get("height", function () {
    return _height;
  });
  this.size = function (width, height) {
    _this.div.width = _width = width;
    _this.div.height = _height = height;
    _this.element.size(width, height);
  };
  this.getPixels = function (width = _width, height = _height) {
    if (!_this.canvas) {
      _this.canvas = document.createElement("canvas");
      _this.canvas.width = width;
      _this.canvas.height = height;
      _this.canvas.context = _this.canvas.getContext("2d", {
        willReadFrequently: true
      });
    }
    if (!_imageData) {
      _this.canvas.context.drawImage(_this.div, 0, 0, width, height);
    }
    _imageData = true;
    return _this.canvas.context.getImageData(0, 0, width, height);
  };
  this.getCanvas = function () {
    if (!_this.canvas) {
      _this.canvas = document.createElement("canvas");
      _this.canvas.width = _width;
      _this.canvas.height = _height;
      _this.canvas.context = _this.canvas.getContext("2d");
    }
    _this.canvas.context.drawImage(_this.div, 0, 0, _width, _height);
    return _this.canvas;
  };
  this.ready = function () {
    return _this.wait(_ => _this.div.readyState > 0);
  };
  this.end = function () {
    _this.active = false;
    _this.div.pause();
    if (_stream) {
      _stream.getTracks()[0].enabled = false;
    }
  };
  this.restart = function () {
    _this.div.play();
    if (_stream) {
      _stream.getTracks()[0].enabled = true;
    }
    _this.active = true;
  };
  this.deviceCount = async function (kind) {
    if (!navigator.mediaDevices) {
      return 0;
    }
    let devices = await navigator.mediaDevices.enumerateDevices();
    let count = 0;
    devices.forEach(deltaTime => {
      if (deltaTime.kind.includes(kind)) {
        count++;
      }
    });
    return count;
  };
  this.get("frameRate", () => {
    if (_stream) {
      return _stream.getTracks()[0].getSettings().frameRate;
    }
  });
  this.get("aspectRatio", () => {
    if (_stream) {
      return _stream.getTracks()[0].getSettings().aspectRatio;
    }
  });
});
Namespace("FX");
FX.Class(function Mirror(_mesh, _params = {}) {
  Inherit(this, FXScene);
  const _this = this;
  var _renderer;
  var _renderer2;
  if (_mesh.isAppState) {
    let props = _mesh;
    _mesh = props.mesh;
    _params = props;
  }
  var _renderTarget;
  var _frustum = new Frustum();
  function loop({
    stage: stage,
    camera: camera,
    view: view,
    eye: eye
  }) {
    if (!_this.visible || !_this.enabled || !_mesh) {
      return;
    }
    let renderer = eye === "right" ? _renderer2 : _renderer;
    if (stage) {
      renderer.camera = camera;
      _this.nuke.camera = camera;
      _this.nuke.stage = stage;
    } else {
      if (_params.nuke && _params.nuke.camera != _this.nuke.camera) {
        _this.nuke.camera = _params.nuke.camera;
      }
      if (_this.nuke.camera != _renderer.camera) {
        _renderer.camera = _this.nuke.camera;
      }
    }
    if (_this.frustumCulled && (_frustum.setFromCamera(_this.nuke.camera), !_frustum.intersectsObject(_mesh))) {
      return;
    }
    _this.draw();
    _mesh.matrixWorld.decompose(renderer.position, renderer.quaternion, renderer.scale);
    let clearColor = null;
    if (_this.clearColor) {
      clearColor = World.RENDERER.getClearColor().getHex();
      World.RENDERER.setClearColor(_this.clearColor);
    }
    World.RENDERER.overridePreventShadows = true;
    _renderTarget.customViewport = renderer.customViewport;
    renderer.autoClear = !view;
    renderer.render(_this.scene);
    World.RENDERER.overridePreventShadows = false;
    if (_this.clearColor) {
      World.RENDERER.setClearColor(clearColor);
    }
    if (_this.postRender) {
      _this.postRender();
    }
  }
  function decorateShader(shader) {
    shader.uniforms.tMirrorReflection = {
      value: _renderer.renderTarget.texture,
      ignoreUIL: true
    };
    shader.uniforms.uMirrorMatrix = {
      value: _renderer.textureMatrix,
      ignoreUIL: true
    };
    shader.uniforms.uIsMirror = FX.Mirror.isMirrorUniform;
    if (_this.usingVR) {
      RenderManager.schedule(({
        object: object,
        eye: eye
      }) => {
        if (object.shader === shader) {
          Shader.renderer.appendUniform(object.shader, "uMirrorMatrix", eye === "left" ? _renderer.textureMatrix : _renderer2.textureMatrix);
        }
      }, RenderManager.BEFORE_OBJECT_EYE_RENDER);
    }
  }
  this.visible = true;
  this.enabled = typeof _params.enabled != "boolean" || _params.enabled;
  this.frustumCulled = true;
  this.manualRender = true;
  if (_mesh && _mesh.isGroup) {
    _mesh.traverse(obj => {
      if (obj.shader && obj.shader.fsName !== "TestMaterial") {
        _mesh = obj;
      }
    });
  }
  if (_mesh && !_params.shader) {
    _params.shader = _mesh.shader;
  }
  _params.nuke = _params.nuke || function findNuke() {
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
  _this.create(_params.nuke);
  _this.preventRTDraw = true;
  _this.usingVR = RenderManager.type === RenderManager.VR;
  (function initMirror() {
    let width = _params.width || 512;
    let height = _params.height || 512;
    if (_params.size) {
      width = height = _params.size;
    }
    if (_this.usingVR) {
      width *= 2;
    }
    let filter = _params.mipmaps ? Texture.LINEAR_MIPMAP : Texture.LINEAR;
    _renderTarget = new RenderTarget(width, height, {
      minFilter: filter,
      magFilter: filter,
      format: _params.format || Texture.RGBFormat,
      generateMipmaps: _params.mipmaps || false
    });
    _renderer = new MirrorRenderer(_params.nuke.camera, {
      renderTarget: _renderTarget,
      clipBias: _params.clipBias || 0.01,
      sx: _this.usingVR ? 0.25 : 0.5
    });
    if (_this.usingVR) {
      _renderer2 = new MirrorRenderer(_params.nuke.camera, {
        renderTarget: _renderTarget,
        clipBias: _params.clipBias || 0.01,
        sx: 0.25,
        tx: 0.5
      });
      _renderer.customViewport = new Vector4(0, 0, width / 2, height);
      _renderer2.customViewport = new Vector4(width / 2, 0, width / 2, height);
    }
    if (_params.normal) {
      _renderer.normalDir = _params.normal;
      if (_this.usingVR) {
        _renderer2.normalDir = _params.normal;
      }
    }
  })();
  decorateShader(_params.shader);
  this.onDestroy = function () {
    _renderer.destroy();
    if (_renderer2) {
      _renderer2.destroy();
    }
  };
  this.applyTo = decorateShader;
  this.start = function (nuke = _params.nuke) {
    _this.startRender(loop, _this.usingVR ? RenderManager.EYE_RENDER : nuke);
  };
  this.stop = function (nuke = _params.nuke) {
    _this.stopRender(loop, _this.usingVR ? RenderManager.EYE_RENDER : nuke);
  };
  this.decorate = decorateShader;
  this.useMesh = function (mesh) {
    _mesh = mesh;
    _params.shader ||= _mesh.shader;
    decorateShader(_params.shader);
  };
  this.useCamera = function (camera) {
    camera = camera.camera || camera;
    _renderer.camera = camera;
    _this.nuke.camera = camera;
    if (_renderer2) {
      _renderer2.camera = camera;
    }
  };
  this.add = async function (obj) {
    if (_params.nuke.attachments > 1) {
      await obj.shader.onBeforePrecompilePromise;
      return _this.addObject(obj);
    } else {
      return _this.addObject(obj);
    }
  };
  this.render = loop;
  this.set("clipBias", v => _renderer.clipBias = v);
}, () => {
  FX.Mirror.isMirrorUniform = {
    value: 0,
    type: "f",
    ignoreUIL: true
  };
});


export default {};
