// @ts-nocheck
/**
 * ActiveTheory Antimatter & Navier-Stokes GPGPU Physics
 * MirrorRenderer, Fluid Simulation, Particle FBO Ping-Pong
 */

import '../ui/GLUI';

class MirrorRenderer extends Base3D {
  constructor(camera, options = {}) {
    super();
    this._camera = camera;
    this.autoClear = options.autoClear ?? true;
    this.width = options.width || 512;
    this.height = options.height || 512;
    this.clipBias = options.clipBias || 0;
    this.sx = options.sx || 0.5;
    this.tx = options.tx || 0;
    this.renderer = World.RENDERER;
    this.mirrorPlane = new Plane();
    this.normalDir = new Vector3(0, 0, 1);
    this.normal = new Vector3(0, 0, 1);
    this.mirrorWorldPosition = new Vector3();
    this.cameraWorldPosition = new Vector3();
    this.rotationMatrix = new Matrix4();
    this.lookAtPosition = new Vector3(0, 0, -1);
    this.clipPlane = new Vector4();
    this.textureMatrix = new Matrix4();
    this.mirrorCamera = this._camera.clone();
    let filter = options.mipmaps ? Texture.LINEAR_MIPMAP : Texture.LINEAR;
    this.renderTarget = options.renderTarget || new RenderTarget(this.width, this.height, {
      minFilter: filter,
      magFilter: filter,
      format: options.format || Texture.RGBFormat,
      generateMipmaps: options.mipmaps || false
    });
    this.viewVec = new Vector3();
    this.targetVec = new Vector3();
    this.q = new Quaternion();
    this.updateTextureMatrix();
  }
  updateTextureMatrix() {
    this.updateMatrixWorld();
    this._camera.updateMatrixWorld();
    this.mirrorWorldPosition.setFromMatrixPosition(this.matrixWorld);
    this.cameraWorldPosition.setFromMatrixPosition(this._camera.matrixWorld);
    this.rotationMatrix.extractRotation(this.matrixWorld);
    this.normal.copy(this.normalDir);
    this.normal.applyMatrix4(this.rotationMatrix);
    this.viewVec.copy(this.mirrorWorldPosition).sub(this.cameraWorldPosition);
    this.viewVec.reflect(this.normal).negate();
    this.viewVec.add(this.mirrorWorldPosition);
    this.rotationMatrix.extractRotation(this._camera.matrixWorld);
    this.lookAtPosition.set(0, 0, -1);
    this.lookAtPosition.applyMatrix4(this.rotationMatrix);
    this.lookAtPosition.add(this.cameraWorldPosition);
    this.targetVec.copy(this.mirrorWorldPosition).sub(this.lookAtPosition);
    this.targetVec.reflect(this.normal).negate();
    this.targetVec.add(this.mirrorWorldPosition);
    this.up.set(0, -1, 0);
    this.up.applyMatrix4(this.rotationMatrix);
    this.up.reflect(this.normal).negate();
    this.mirrorCamera.position.copy(this.viewVec);
    this.mirrorCamera.up = this.up;
    this.mirrorCamera.lookAt(this.targetVec);
    this.mirrorCamera.updateMatrixWorld();
    this.mirrorCamera.projectionMatrix.copy(this._camera.projectionMatrix);
    this.textureMatrix.set(this.sx, 0, 0, this.sx + this.tx, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
    this.textureMatrix.multiply(this.mirrorCamera.projectionMatrix);
    this.textureMatrix.multiply(this.mirrorCamera.matrixWorldInverse);
    this.mirrorPlane.setFromNormalAndCoplanarPoint(this.normal, this.mirrorWorldPosition);
    this.mirrorPlane.applyMatrix4(this.mirrorCamera.matrixWorldInverse);
    this.clipPlane.set(this.mirrorPlane.normal.x, this.mirrorPlane.normal.y, this.mirrorPlane.normal.z, this.mirrorPlane.constant);
    let projectionMatrix = this.mirrorCamera.projectionMatrix;
    let q = this.q;
    q.x = (Math.sign(this.clipPlane.x) + projectionMatrix.elements[8]) / projectionMatrix.elements[0];
    q.y = (Math.sign(this.clipPlane.y) + projectionMatrix.elements[9]) / projectionMatrix.elements[5];
    q.z = -1;
    q.w = (1 + projectionMatrix.elements[10]) / projectionMatrix.elements[14];
    let c = this.clipPlane.multiplyScalar(2 / this.clipPlane.dot(q));
    projectionMatrix.elements[2] = c.x;
    projectionMatrix.elements[6] = c.y;
    projectionMatrix.elements[10] = c.z + 1 - this.clipBias;
    projectionMatrix.elements[14] = c.w;
  }
  render(scene) {
    this.updateTextureMatrix();
    FX.Mirror.isMirrorUniform.value = 1;
    let autoClear = this.renderer.autoClear;
    this.renderer.autoClear = this.autoClear;
    this.renderer.render(scene, this.mirrorCamera, this.renderTarget);
    this.renderer.autoClear = autoClear;
    FX.Mirror.isMirrorUniform.value = 0;
  }
  destroy() {
    this.renderTarget.destroy();
  }
  set camera(c) {
    this._camera = c;
    this.mirrorCamera = c.clone();
  }
  get camera() {
    return this._camera;
  }
}
Class(function MouseFluid(_params = {
  active: true
}) {
  Inherit(this, Object3D);
  const _this = this;
  var _config;
  var _fluid;
  var _custom;
  this.scale = 1;
  var _scale = 1;
  var _last = new Vector2();
  var _mouse = new Vector2();
  var _white = new Color("#ffffff");
  function loop() {
    _scale += (_this.scale - _scale) * Math.framerateNormalizeLerpAlpha(0.05);
    if (!_custom) {
      _mouse.copy(Mouse);
    }
    let len = _mouse.distanceTo(_last);
    let size = _this.scaleBasedOnVelocity ? Math.range(len, 0, 5, 0, 60, true) : 25;
    size *= 0.6;
    let delta = Math.range(len, 0, 15, 0, 10, true);
    if (len > 0.01) {
      _fluid.drawInput(_mouse.x, _mouse.y, (_mouse.x - _last.x) * delta, (_mouse.y - _last.y) * delta, _white, size * _scale);
    }
    _last.copy(_mouse);
  }
  this.scaleBasedOnVelocity = true;
  (async function () {
    let layout = _this.initClass(SceneLayout, "mousefluid");
    _fluid = await layout.getLayer("fluid");
    (function initConfig() {
      (_config = InputUIL.create(_fluid.uilInput.prefix + "mousefluid", _fluid.uilGroup)).setLabel("MouseFluid Config");
      _config.add("scale", 1);
      _config.onUpdate = key => {
        if (key === "scale") {
          _this.scale = _config.getNumber("scale");
        }
      };
      _config.onUpdate();
    })();
    if (_this.isPlayground()) {
      _fluid.initMesh();
    }
    _this.fluid = _fluid;
    if (_params.active) {
      _this.startRender(loop, RenderManager.AFTER_LOOPS);
    } else {
      _fluid.visible = false;
    }
  })();
  this.applyTo = async function (shader) {
    await _this.wait("fluid");
    shader.uniforms.tFluid = _fluid.fbos.velocity.uniform;
    shader.uniforms.tFluidMask = {
      value: _fluid
    };
  };
  this.useCustomMouse = function () {
    _custom = true;
  };
  this.getFluid = async function () {
    await _this.wait("fluid");
    return _this.fluid;
  };
  this.get("mouse", _ => _mouse);
}, "singleton");
Class(function Multiplayer() {
  Inherit(this, Component);
  const _this = this;
  let _room;
  let _focusPromise;
  let _leavingPromise;
  let _joiningPromise;
  async function leave() {
    await _joiningPromise;
    _leavingPromise = Promise.create();
    let fallback = _this.delayedCall(_ => {
      _this.leaving = false;
      _leavingPromise.resolve();
    }, 5000);
    _this.leaving = true;
    PhysicalSync.useRoom(null);
    if (_room && _room.leave) {
      _room = _room.leave();
    }
    PlayerModel.useRoom(null);
    if (window.GameCenterMedia) {
      await GameCenterMedia.useRoom(null);
    }
    _this.leaving = false;
    _leavingPromise.resolve();
    clearTimeout(fallback);
  }
  function onVisibility(event) {
    if (event.type == "focus") {
      if (_focusPromise) {
        _focusPromise.resolve();
      }
    } else {
      _focusPromise = null;
    }
  }
  function handlePin(event) {
    _this.events.fire(_this.PIN, event);
  }
  function handleUnpin(event) {
    _this.events.fire(_this.UNPIN, event);
  }
  function gameCenterBlocked() {
    _this.events.fire(_this.UNREACHABLE);
  }
  this.ROOM = "multiplayer_room";
  this.PIN = "multiplayer_pin";
  this.UNPIN = "multiplayer_unpin";
  this.UNREACHABLE = "multiplayer_unreachable";
  (function addListeners() {
    _this.events.sub(Events.VISIBILITY, onVisibility);
  })();
  this.connect = function (server) {
    GameCenter.connect(server);
    _this.events.sub(GameCenter.BLOCKED_ERROR, gameCenterBlocked);
  };
  this.establish = async function (obj) {
    if (_room) {
      leave();
    }
    await _leavingPromise;
    await _this.wait(50);
    _joiningPromise = Promise.create();
    try {
      if (obj.roomId) {
        let fn = obj.watcher ? GameCenter.watchRoom : GameCenter.joinRoom;
        _room = await fn(`${obj.community ? "community_" : ""}${obj.roomKey + "/" + obj.roomId}`, obj);
      } else {
        _room = await GameCenter.findRoom(`${obj.community ? "community_" : ""}${obj.roomKey}`, obj);
      }
    } catch (error) {
      if (!obj.roomId || !obj.community) {
        throw error;
      }
      try {
        _room = await GameCenter.watchRoom("community_" + (obj.roomKey + "/" + obj.roomId), true);
      } catch (error) {
        throw error;
      }
    }
    PhysicalSync.useRoom(_room);
    PlayerModel.useRoom(_room);
    if (window.GameCenterMedia) {
      await GameCenterMedia.useRoom(_room);
    }
    Dev.expose("room", _room);
    _this.events.sub(_room, GameCenterRoom.PIN, handlePin);
    _this.events.sub(_room, GameCenterRoom.UNPIN, handleUnpin);
    _this.events.fire(_this.ROOM, {
      room: _room
    });
    _joiningPromise.resolve();
    return _room;
  };
  this.leave = function (room) {
    if (_room == room) {
      leave();
    }
  };
  this.pin = function (data, timeInSeconds) {
    if (_room) {
      _room.pin(data, timeInSeconds);
    }
  };
  this.unpin = function (data) {
    if (_room) {
      _room.unpin(data);
    }
  };
  this.waitForFocus = function () {
    _focusPromise ||= Promise.create();
    return _focusPromise;
  };
  this.get("room", _ => _room);
}, "static");
Class(function Multiplayer2() {
  Inherit(this, Component);
  const _this = this;
  let _room;
  let _focusPromise;
  let _leavingPromise;
  let _joiningPromise;
  async function leave() {
    await _joiningPromise;
    _leavingPromise = Promise.create();
    let fallback = _this.delayedCall(_ => {
      _this.leaving = false;
      _leavingPromise.resolve();
    }, 5000);
    _this.leaving = true;
    PhysicalSync2.useRoom(null);
    if (_room && _room.leave) {
      _room = _room.leave();
    }
    PlayerModel2.useRoom(null);
    if (window.GameCenterMedia2) {
      await GameCenterMedia2.useRoom(null);
    }
    _this.leaving = false;
    _leavingPromise.resolve();
    clearTimeout(fallback);
  }
  function onVisibility(event) {
    if (event.type == "focus") {
      if (_focusPromise) {
        _focusPromise.resolve();
      }
    } else {
      _focusPromise = null;
    }
  }
  function handlePin(event) {
    _this.events.fire(_this.PIN, event);
  }
  function handleUnpin(event) {
    _this.events.fire(_this.UNPIN, event);
  }
  function gameCenterBlocked() {
    _this.events.fire(_this.UNREACHABLE);
  }
  this.ROOM = "multiplayer2_room";
  this.PIN = "multiplayer2_pin";
  this.UNPIN = "multiplayer2_unpin";
  this.UNREACHABLE = "multiplayer2_unreachable";
  (function addListeners() {
    _this.events.sub(Events.VISIBILITY, onVisibility);
  })();
  this.connect = function (server) {
    GameCenter2.connect(server);
    _this.events.sub(GameCenter2.BLOCKED_ERROR, gameCenterBlocked);
  };
  this.establish = async function (obj) {
    if (_room) {
      leave();
    }
    await _leavingPromise;
    await _this.wait(50);
    _joiningPromise = Promise.create();
    try {
      if (obj.roomId) {
        let fn = obj.watcher ? GameCenter2.watchRoom : GameCenter2.joinRoom;
        _room = await fn(`${obj.community ? "community_" : ""}${obj.roomKey + "/" + obj.roomId}`, obj);
      } else {
        _room = await GameCenter2.findRoom(`${obj.community ? "community_" : ""}${obj.roomKey}`, obj);
      }
    } catch (error) {
      if (!obj.roomId || !obj.community) {
        throw error;
      }
      try {
        _room = await GameCenter2.watchRoom("community_" + (obj.roomKey + "/" + obj.roomId), true);
      } catch (error) {
        throw error;
      }
    }
    PhysicalSync2.useRoom(_room);
    PlayerModel2.useRoom(_room);
    if (window.GameCenterMedia2) {
      await GameCenterMedia2.useRoom(_room);
    }
    Dev.expose("room", _room);
    _this.events.sub(_room, GameCenterRoom2.PIN, handlePin);
    _this.events.sub(_room, GameCenterRoom2.UNPIN, handleUnpin);
    _this.events.fire(_this.ROOM, {
      room: _room
    });
    _joiningPromise.resolve();
    return _room;
  };
  this.leave = function (room) {
    if (_room == room) {
      leave();
    }
  };
  this.pin = function (data, timeInSeconds) {
    if (_room) {
      _room.pin(data, timeInSeconds);
    }
  };
  this.unpin = function (data) {
    if (_room) {
      _room.unpin(data);
    }
  };
  this.waitForFocus = function () {
    _focusPromise ||= Promise.create();
    return _focusPromise;
  };
  this.get("room", _ => _room);
}, "static");
Class(function MultiplayerConfig(_params) {
  if (_params.server && MultiplayerConfig.connectedServer !== _params.server) {
    MultiplayerConfig.connectedServer = _params.server;
    Multiplayer.connect(_params.server);
  }
  this.parent.configure({
    roomKey: _params.roomKey,
    roomId: _params.roomId,
    playerClass: window[_params.playerClass],
    maxInRoom: _params.maxInRoom || 50,
    playerData: _params.data,
    watcher: _params?.data?.watcher || false,
    alwaysOn: _params?.data?.alwaysOn || false
  });
});
Class(function MultiplayerConfig2(_params) {
  if (_params.server && MultiplayerConfig2.connectedServer !== _params.server) {
    MultiplayerConfig2.connectedServer = _params.server;
    Multiplayer2.connect(_params.server);
  }
  this.parent.configure({
    roomKey: _params.roomKey,
    roomId: _params.roomId,
    playerClass: window[_params.playerClass],
    maxInRoom: _params.maxInRoom || 50,
    playerData: _params.data,
    watcher: _params?.data?.watcher || false,
    alwaysOn: _params?.data?.alwaysOn || false
  });
});
Class(function MultiplayerEnvironment() {
  const _this = this;
  var _config;
  var _room;
  var _active;
  var _synced;
  var _players = {};
  var _playersState = new StateArray([]);
  function onConnection(event) {
    let player = _this.initClass(Player, _config.playerClass, event.id, event.player, _config.playerData);
    if (_this.onConnection) {
      _this.onConnection(player);
    }
    _players[event.id] = player;
    if (!getStatePlayerById(event.id)) {
      _playersState.push({
        id: event.id,
        player: player
      });
    }
  }
  function getStatePlayerById(id) {
    let returnedPlayer = null;
    _playersState.forEach(state => {
      if (state.get("id") === id) {
        returnedPlayer = state;
      }
    });
    return returnedPlayer;
  }
  async function onDisconnection(event) {
    let statePlayer = getStatePlayerById(event.id);
    if (statePlayer) {
      _playersState.remove(statePlayer);
    }
    delete _players[event.id];
  }
  async function onError() {
    await Multiplayer.waitForFocus();
    if (_active) {
      _room = await Multiplayer.establish(_config);
      _this.events.sub(_room, GameCenterRoom.ERROR, onError);
    }
  }
  function onPromoted() {
    _this.player.enable();
  }
  async function onLostConnection(event) {
    await event.reconnected();
    if (_active) {
      _this.onVisible();
    }
  }
  async function createConnection() {
    if (!_config) {
      return _this.delayedCall(_ => _this.onVisible?.(), 100);
    }
    if (!_this._invisible) {
      _this.events.sub(PhysicalSync.CONNECTION, onConnection);
      _this.events.sub(PhysicalSync.DISCONNECTION, onDisconnection);
      _this.events.sub(GameCenter.LOST_CONNECTION, onLostConnection);
      _active = true;
      if (_config.maxInRoom > 0) {
        try {
          if (!(_room = await Multiplayer.establish(_config)) || !_room.events) {
            return;
          }
          _this.events.sub(_room, GameCenterRoom.ERROR, onError);
          _this.events.sub(_room, GameCenterRoom.PROMOTED, onPromoted);
        } catch (error) {
          _this.delayedCall(_ => _this.onVisible(), 100);
        }
      }
      if (!_this.player || _this.player.enable == null) {
        if (!Multiplayer.room) {
          return;
        }
        _this.player = _this.initClass(Player, _config.playerClass, null, Multiplayer.room.me, _config.playerData);
      }
      if (_room.watcher && _this.player) {
        _this.player.disable();
      }
    }
  }
  (function () {
    if (!_this.events) {
      throw "MultiplayerEnvironment must be inherited alongside Object3D, FXScene, or Component";
    }
    _this.startRender(_ => {});
  })();
  this.configure = async function (obj) {
    if (Utils.query("mlt") && !Multiplayer.usedMLTConfig) {
      try {
        let data = JSON.parse(atob(Utils.query("mlt")));
        if (data.roomId) {
          obj.roomId = data.roomId;
        }
        if (data.roomKey) {
          obj.roomKey = data.roomKey;
        }
        Multiplayer.usedMLTConfig = true;
      } catch (error) {}
    }
    if (obj) {
      if (_config && _config.roomKey == obj.roomKey && _config.roomId == obj.roomId) {
        return;
      }
      if (!obj.roomKey) {
        throw "configure must define roomKey";
      }
      if (!obj.playerClass) {
        throw "configure must define playerClass";
      }
      if (obj.maxInRoom === undefined) {
        throw "configure must define maxInRoom";
      }
      if (obj.p2p !== true) {
        obj.community = true;
      }
      _config = obj;
    }
    if (_config.maxInRoom > 0) {
      if (_active) {
        if ((_room = await Multiplayer.establish(_config)).watcher && _this.player) {
          _this.player.disable();
        }
        _this.events.sub(_room, GameCenterRoom.ERROR, onError);
        _this.events.sub(_room, GameCenterRoom.PROMOTED, onPromoted);
      } else if (_this._invisible === false) {
        _this.onVisible();
        _this.delayedCall(_ => {
          if (_this._invisible === false && !Multiplayer.room) {
            _this.onVisible();
          }
        }, 1000);
      }
    }
    return _room;
  };
  this.getShareConfig = async function () {
    await _this.wait(_ => !!_config);
    return {
      roomId: _config.roomId,
      roomKey: _config.roomKey
    };
  };
  this.onVisible = async function () {
    if (_this.fxVisible) {
      _this.fxVisible();
    }
    Utils.debounce(createConnection, 100);
  };
  this.clearMultiplayer = function () {
    if (!_this._invisible) {
      if (typeof _this._invisible != "boolean") {
        return _this.delayedCall(_this.onVisible, 100);
      }
      if (_this.player) {
        _this.player.visible = false;
      }
      this.onInvisible();
      _config = null;
    }
  };
  this.onInvisible = this.onDestroy = function () {
    if (!_config?.alwaysOn) {
      _this.flag("setVisible", false);
      if (_this.fxInvisible) {
        _this.fxInvisible();
      }
      if (_config) {
        _this.events.unsub(PhysicalSync.CONNECTION, onConnection);
        _this.events.unsub(PhysicalSync.DISCONNECTION, onDisconnection);
        _this.events.unsub(GameCenter.LOST_CONNECTION, onLostConnection);
        Multiplayer.leave(_room);
        _room = _active = false;
        if (_this.player) {
          _this.player.onDisconnect?.();
        }
      }
    }
  };
  this.onConnection = this.onDisconnection = function () {};
  this.synchronizedObjects = function (key) {
    _synced ||= _this.initClass(SynchronizedObjects, key);
    return _synced;
  };
  this.getPlayers = function (includeSelf = false) {
    if (includeSelf) {
      return {
        ..._players,
        me: _this.player
      };
    } else {
      return _players;
    }
  };
  this.hasPlayer = function () {
    return _this.wait("player");
  };
  this.playersState = _playersState;
});
Class(function MultiplayerEnvironment2() {
  const _this = this;
  var _config;
  var _room;
  var _active;
  var _synced;
  var _players = {};
  var _playersState = new StateArray([]);
  function onConnection(event) {
    let player = _this.initClass(Player2, _config.playerClass, event.id, event.player, _config.playerData);
    if (_this.onConnection) {
      _this.onConnection(player);
    }
    _players[event.id] = player;
    if (!getStatePlayerById(event.id)) {
      _playersState.push({
        id: event.id,
        player: player
      });
    }
  }
  function getStatePlayerById(id) {
    let returnedPlayer = null;
    _playersState.forEach(state => {
      if (state.get("id") === id) {
        returnedPlayer = state;
      }
    });
    return returnedPlayer;
  }
  async function onDisconnection(event) {
    let statePlayer = getStatePlayerById(event.id);
    if (statePlayer) {
      _playersState.remove(statePlayer);
    }
    delete _players[event.id];
  }
  async function onError() {
    await Multiplayer2.waitForFocus();
    if (_active) {
      _room = await Multiplayer2.establish(_config);
      _this.events.sub(_room, GameCenterRoom2.ERROR, onError);
    }
  }
  function onPromoted() {
    _this.player.enable();
  }
  async function onLostConnection(event) {
    await event.reconnected();
    if (_active) {
      _this.onVisible();
    }
  }
  async function createConnection() {
    if (!_config) {
      return _this.delayedCall(_ => _this.onVisible?.(), 100);
    }
    if (!_this._invisible) {
      _this.events.sub(PhysicalSync2.CONNECTION, onConnection);
      _this.events.sub(PhysicalSync2.DISCONNECTION, onDisconnection);
      _this.events.sub(GameCenter2.LOST_CONNECTION, onLostConnection);
      _active = true;
      if (_config.maxInRoom > 0) {
        try {
          if (!(_room = await Multiplayer2.establish(_config)) || !_room.events) {
            return;
          }
          _this.events.sub(_room, GameCenterRoom2.ERROR, onError);
          _this.events.sub(_room, GameCenterRoom2.PROMOTED, onPromoted);
        } catch (error) {
          _this.delayedCall(_ => _this.onVisible(), 100);
        }
      }
      if (!_this.player || _this.player.enable == null) {
        if (!Multiplayer2.room) {
          return;
        }
        _this.player = _this.initClass(Player2, _config.playerClass, null, Multiplayer2.room.me, _config.playerData);
      }
      if (_room.watcher && _this.player) {
        _this.player.disable();
      }
    }
  }
  (function () {
    if (!_this.events) {
      throw "MultiplayerEnvironment2 must be inherited alongside Object3D, FXScene, or Component";
    }
    _this.startRender(_ => {});
  })();
  this.configure = async function (obj) {
    if (Utils.query("mlt") && !Multiplayer2.usedMLTConfig) {
      try {
        let data = JSON.parse(atob(Utils.query("mlt")));
        if (data.roomId) {
          obj.roomId = data.roomId;
        }
        if (data.roomKey) {
          obj.roomKey = data.roomKey;
        }
        Multiplayer2.usedMLTConfig = true;
      } catch (error) {}
    }
    if (obj) {
      if (_config && _config.roomKey == obj.roomKey && _config.roomId == obj.roomId) {
        return;
      }
      if (!obj.roomKey) {
        throw "configure must define roomKey";
      }
      if (!obj.playerClass) {
        throw "configure must define playerClass";
      }
      if (obj.maxInRoom === undefined) {
        throw "configure must define maxInRoom";
      }
      if (obj.p2p !== true) {
        obj.community = true;
      }
      _config = obj;
    }
    if (_config.maxInRoom > 0) {
      if (_active) {
        if ((_room = await Multiplayer2.establish(_config)).watcher && _this.player) {
          _this.player.disable();
        }
        _this.events.sub(_room, GameCenterRoom2.ERROR, onError);
        _this.events.sub(_room, GameCenterRoom2.PROMOTED, onPromoted);
      } else if (_this._invisible === false) {
        _this.onVisible();
        _this.delayedCall(_ => {
          if (_this._invisible === false && !Multiplayer.room) {
            _this.onVisible();
          }
        }, 1000);
      }
    }
    return _room;
  };
  this.getShareConfig = async function () {
    await _this.wait(_ => !!_config);
    return {
      roomId: _config.roomId,
      roomKey: _config.roomKey
    };
  };
  this.onVisible = async function () {
    if (_this.fxVisible) {
      _this.fxVisible();
    }
    Utils.debounce(createConnection, 100);
  };
  this.clearMultiplayer = function () {
    if (!_this._invisible) {
      if (typeof _this._invisible != "boolean") {
        return _this.delayedCall(_this.onVisible, 100);
      }
      if (_this.player) {
        _this.player.visible = false;
      }
      this.onInvisible();
      _config = null;
    }
  };
  this.onInvisible = this.onDestroy = function () {
    if (!_config?.alwaysOn) {
      _this.flag("setVisible", false);
      if (_this.fxInvisible) {
        _this.fxInvisible();
      }
      if (_config) {
        _this.events.unsub(PhysicalSync2.CONNECTION, onConnection);
        _this.events.unsub(PhysicalSync2.DISCONNECTION, onDisconnection);
        _this.events.unsub(GameCenter2.LOST_CONNECTION, onLostConnection);
        Multiplayer2.leave(_room);
        _room = _active = false;
        if (_this.player) {
          _this.player.onDisconnect?.();
        }
      }
    }
  };
  this.onConnection = this.onDisconnection = function () {};
  this.synchronizedObjects = function (key) {
    _synced ||= _this.initClass(SynchronizedObjects2, key);
    return _synced;
  };
  this.getPlayers = function (includeSelf = false) {
    if (includeSelf) {
      return {
        ..._players,
        me: _this.player
      };
    } else {
      return _players;
    }
  };
  this.hasPlayer = function () {
    return _this.wait("player");
  };
  this.playersState = _playersState;
});
Class(function Player(PlayerClass, _id, _player, _playerData = {}) {
  Inherit(this, Object3D);
  Inherit(this, PhysicalLink, _id);
  const _this = this;
  var _view;
  var _playerId = _player.id;
  function updateState(data) {
    for (let key in data) {
      _this.state.set(key, data[key]);
    }
  }
  this.gcPlayer = _player;
  this.state = AppState.createLocal();
  this.data = _player.data;
  if (_player.data && _player.data.data) {
    this.data = _player.data.data;
  }
  (function () {
    let playerData = {};
    for (let key in _playerData) {
      playerData[key] = _playerData[key];
    }
    playerData.local = !_id;
    _this.view = _view = _this.initClass(PlayerClass, playerData);
    if (!_view.setUserData) {
      throw "Player :: View must inherit PlayerView";
    }
    _this.bindLink(_this.group, "player");
    if (_id) {
      (function initRemote() {
        let data = _player.data;
        if (data.data) {
          data = data.data;
        }
        updateState(data);
        _view.setUserData(data, _player);
        _this.events.sub(_player, GameCenterPlayer.UPDATE_DATA, ({
          data: data
        }) => {
          if (data.data) {
            data = data.data;
          }
          _view.setUserData(data, _player);
          updateState(data);
        });
      })();
    } else {
      (async function initLocal() {
        _view.setUserData(PlayerModel.data);
        updateState(PlayerModel.data);
        _this.events.sub(PlayerModel, PlayerModel.UPDATE, _ => {
          _view?.setUserData?.(PlayerModel.data);
          updateState(PlayerModel.data);
        });
      })();
    }
    _this.events.fire(Player.JOIN, {
      player: _this
    });
  })();
  this.onDisconnect = async function () {
    if (_this.parent.onDisconnection) {
      _this.parent.onDisconnection(_this);
    }
    await _view?.onDisconnect?.();
    if (_this.parent) {
      _this.events.fire(Player.LEAVE, {
        id: _playerId,
        player: _this,
        playerData: _this.data
      });
      tween(_this.group.scale, {
        x: 0,
        y: 0,
        z: 0
      }, 300, "easeOutCubic").onComplete(_ => {
        if (_this.parent && _this.parent.group) {
          _this.parent.group.remove(_this.group);
        }
        if (_this.destroy) {
          _this.destroy();
        }
      });
    }
  };
  this.disable = function () {
    _this.group.visible = false;
  };
  this.enable = function () {
    _this.group.visible = true;
  };
}, _ => {
  Player.JOIN = "player_join";
  Player.LEAVE = "player_leave";
});
Class(function Player2(PlayerClass, _id, _player, _playerData = {}) {
  Inherit(this, Object3D);
  Inherit(this, PhysicalLink2, _id);
  const _this = this;
  var _view;
  var _playerId = _player.id;
  function updateState(data) {
    for (let key in data) {
      _this.state.set(key, data[key]);
    }
  }
  this.gcPlayer = _player;
  this.state = AppState.createLocal();
  this.data = _player.data;
  if (_player.data && _player.data.data) {
    this.data = _player.data.data;
  }
  (function () {
    let playerData = {};
    for (let key in _playerData) {
      playerData[key] = _playerData[key];
    }
    playerData.local = !_id;
    _this.view = _view = _this.initClass(PlayerClass, playerData);
    if (!_view.setUserData) {
      throw "Player2 :: View must inherit PlayerView2";
    }
    _this.bindLink(_this.group, "player");
    if (_id) {
      (function initRemote() {
        let data = _player.data;
        if (data.data) {
          data = data.data;
        }
        updateState(data);
        _view.setUserData(data, _player);
        _this.events.sub(_player, GameCenterPlayer2.UPDATE_DATA, ({
          data: data
        }) => {
          if (data.data) {
            data = data.data;
          }
          _view.setUserData(data, _player);
          updateState(data);
        });
      })();
    } else {
      (async function initLocal() {
        _view.setUserData(PlayerModel2.data);
        updateState(PlayerModel2.data);
        _this.events.sub(PlayerModel2, PlayerModel2.UPDATE, _ => {
          _view?.setUserData?.(PlayerModel2.data);
          updateState(PlayerModel2.data);
        });
      })();
    }
    _this.events.fire(Player2.JOIN, {
      player: _this
    });
  })();
  this.onDisconnect = async function () {
    if (_this.parent.onDisconnection) {
      _this.parent.onDisconnection(_this);
    }
    await _view?.onDisconnect?.();
    if (_this.parent) {
      _this.events.fire(Player2.LEAVE, {
        id: _playerId,
        player: _this,
        playerData: _this.data
      });
      tween(_this.group.scale, {
        x: 0,
        y: 0,
        z: 0
      }, 300, "easeOutCubic").onComplete(_ => {
        if (_this.parent && _this.parent.group) {
          _this.parent.group.remove(_this.group);
        }
        if (_this.destroy) {
          _this.destroy();
        }
      });
    }
  };
  this.disable = function () {
    _this.group.visible = false;
  };
  this.enable = function () {
    _this.group.visible = true;
  };
}, _ => {
  Player2.JOIN = "player2_join";
  Player2.LEAVE = "player2_leave";
});
Class(function PlayerModel() {
  Inherit(this, Model);
  const _this = this;
  var _room;
  this.UPDATE = "player_model_update";
  this.state = AppState.createLocal();
  this.state._set = this.state.set;
  this.state.set = this.set;
  (function () {
    _this.data = Storage.get("playerModel") || {};
    GameCenter.userData = _this.data;
    for (let key in _this.data) {
      _this.state._set(key, _this.data[key]);
    }
    _this.dataReady = true;
  })();
  this.set = function (key, value) {
    if (_this.data[key] !== value) {
      _this.data[key] = value;
      Storage.set("playerModel", _this.data);
      if (_room) {
        _room.updateUserData(_this.data);
      }
      _this.events.fire(_this.UPDATE);
      _this.state._set(key, value);
    }
  };
  this.get = function (key) {
    return _this.data[key];
  };
  this.useRoom = function (room) {
    _room = room;
  };
}, "static");
Class(function PlayerModel2() {
  Inherit(this, Model);
  const _this = this;
  var _room;
  this.UPDATE = "player2_model_update";
  this.state = AppState.createLocal();
  this.state._set = this.state.set;
  this.state.set = this.set;
  (function () {
    _this.data = Storage.get("playerModel") || {};
    GameCenter2.userData = _this.data;
    for (let key in _this.data) {
      _this.state._set(key, _this.data[key]);
    }
    _this.dataReady = true;
  })();
  this.set = function (key, value) {
    if (_this.data[key] !== value) {
      _this.data[key] = value;
      Storage.set("playerModel", _this.data);
      if (_room) {
        _room.updateUserData(_this.data);
      }
      _this.events.fire(_this.UPDATE);
      _this.state._set(key, value);
    }
  };
  this.get = function (key) {
    return _this.data[key];
  };
  this.useRoom = function (room) {
    _room = room;
  };
}, "static");
Class(function PlayerView() {
  Inherit(this, Object3D);
  const _this = this;
  this.state = this.parent.state;
  this.bindLink = this.parent.bindLink;
  this.bindEvent = this.parent.bindEvent;
  this.bindGlobal = this.parent.bindGlobal;
  this.bindGlobalEvent = this.parent.bindGlobalEvent;
  this.fireEvent = this.parent.fireEvent;
  this.setPlayerData = PlayerModel.set;
  this.setUserData = function () {};
  this.onDisconnect = function () {};
  this.getIndex = function () {
    let gcPlayer = _this.parent.gcPlayer;
    return Multiplayer.room.players.indexOf(gcPlayer);
  };
});
Class(function PlayerView2() {
  Inherit(this, Object3D);
  const _this = this;
  this.state = this.parent.state;
  this.bindLink = this.parent.bindLink;
  this.bindEvent = this.parent.bindEvent;
  this.bindGlobal = this.parent.bindGlobal;
  this.bindGlobalEvent = this.parent.bindGlobalEvent;
  this.fireEvent = this.parent.fireEvent;
  this.setPlayerData = PlayerModel2.set;
  this.setUserData = function () {};
  this.onDisconnect = function () {};
  this.getIndex = function () {
    let gcPlayer = _this.parent.gcPlayer;
    return Multiplayer2.room.players.indexOf(gcPlayer);
  };
});
Class(function QRCode(_params = {
  size: 512,
  key: "qrkey"
}) {
  Inherit(this, Component);
  Inherit(this, XComponent);
  const _this = this;
  var _context;
  (async function () {
    _this.canvas = document.createElement("canvas");
    _this.canvas.width = _this.canvas.height = _params.size;
    _context = _this.canvas.getContext("2d");
    _this.glui = $gl(_params.size, _params.size, new Texture(_this.canvas));
    let url = location.href;
    url = url.split("#")[0];
    url += url.includes("?") ? "&" : "?";
    url += `roomqr=${encodeURIComponent(_params.key)}`;
    const items = await _this.get("WorkItems/items");
    const ids = [];
    items.toJSON().forEach(item => ids.push(item.index));
    url += `&workids=${encodeURIComponent(ids.join(","))}`;
    console.log("url ", url);
    let qrCode = await QRGen.create(url, _params.size);
    _context.filter = "invert(1)";
    _context.drawImage(qrCode, 0, 0);
  })();
});
Class(function QRGen() {
  Inherit(this, Component);
  const _this = this;
  this.create = async function (url, size, config = {}) {
    if (!_this.flag("loadLib")) {
      (function loadLib() {
        _this.flag("loadLib", true);
        AssetLoader.loadAssets(["assets/js/lib/qrious.js"]);
      })();
    }
    await AssetLoader.waitForLib("QRious");
    let canvas = document.createElement("canvas");
    canvas.width = canvas.height = size;
    new QRious(Utils.mergeObject(config, {
      element: canvas,
      value: url,
      size: size
    }));
    return canvas;
  };
}, "static");
Class(function SynchronizedObjects(_key = "") {
  Inherit(this, Component);
  const _this = this;
  var _data = [];
  var _active = [];
  var _objects = {};
  var _v3 = new Vector3();
  var _q = new Quaternion();
  var _name = _key + Utils.getConstructorName(_this.parent);
  function loop() {
    let stage = _this.parent.player.stage || Stage;
    _data.length = 0;
    for (let index = _active.length - 1; index > -1; index--) {
      let obj = _active[index];
      if (obj.position) {
        obj.position.toArray(obj.syncObj.p);
        obj.quaternion.toArray(obj.syncObj.q);
      } else {
        obj.syncObj.p[0] = obj.x / stage.width;
        obj.syncObj.p[1] = obj.y / stage.height;
      }
      _data.push(obj.syncObj);
    }
    let players = _this.parent.getPlayers();
    for (let key in players) {
      let player = players[key];
      if (player.me) {
        continue;
      }
      let data = player.group.extraData;
      if (data) {
        data.forEach(deltaTime => {
          let obj = _objects[deltaTime.key];
          if (obj) {
            if (obj.syncObj) {
              for (let key in deltaTime) {
                if (key != "p" && key != "q" && key != "key") {
                  obj.syncObj[key] = deltaTime[key];
                }
              }
            }
            if (deltaTime.p.length == 2) {
              obj.x = Math.lerp(deltaTime.p[0] * stage.width, obj.x, _this.lerp);
              obj.y = Math.lerp(deltaTime.p[1] * stage.height, obj.y, _this.lerp);
            } else {
              _v3.fromArray(deltaTime.p);
              _q.fromArray(deltaTime.q);
              obj.position.lerp(_v3, _this.lerp);
              obj.quaternion.slerp(_q, _this.lerp);
            }
          }
        });
      }
    }
  }
  function syncStart({
    key: key
  }) {
    let object = _objects[key];
    if (object && !object.isActive) {
      object.isActive = true;
      if (object.onActivate) {
        object.onActivate();
      }
    }
  }
  function syncEnd({
    key: key,
    syncObj: syncObj
  }) {
    let object = _objects[key];
    if (object && object.isActive) {
      object.isActive = false;
      if (object.onDeactivate) {
        object.onDeactivate(syncObj);
      }
    }
  }
  this.lerp = 0.3;
  (async function () {
    await _this.parent.wait("player");
    _this.parent.player.bindGlobalEvent(_name + "sync_start", syncStart);
    _this.parent.player.bindGlobalEvent(_name + "sync_end", syncEnd);
    _this.parent.player.group.extraData = _data;
    _this.startRender(loop);
  })();
  this.add = function (obj, key) {
    obj.syncObj = {
      p: [],
      q: [],
      key: key
    };
    _objects[key] = obj;
    obj.startSync = _ => {
      obj.syncedKey = key;
      _active.push(obj);
      _this.parent.player.fireEvent(_name + "sync_start", {
        key: key
      });
    };
    obj.endSync = _ => {
      _active.remove(obj);
      _this.parent.player.fireEvent(_name + "sync_end", {
        key: key,
        syncObj: obj.syncObj
      });
    };
  };
  this.removeByKey = function (key) {
    if (_objects[key] !== undefined) {
      _active.remove(_objects[key]);
      delete _objects[key];
    }
  };
});
Class(function SynchronizedObjects2(_key = "") {
  Inherit(this, Component);
  const _this = this;
  var _data = [];
  var _active = [];
  var _objects = {};
  var _v3 = new Vector3();
  var _q = new Quaternion();
  var _name = _key + Utils.getConstructorName(_this.parent);
  function loop() {
    let stage = _this.parent.player.stage || Stage;
    _data.length = 0;
    for (let index = _active.length - 1; index > -1; index--) {
      let obj = _active[index];
      if (obj.position) {
        obj.position.toArray(obj.syncObj.p);
        obj.quaternion.toArray(obj.syncObj.q);
      } else {
        obj.syncObj.p[0] = obj.x / stage.width;
        obj.syncObj.p[1] = obj.y / stage.height;
      }
      _data.push(obj.syncObj);
    }
    let players = _this.parent.getPlayers();
    for (let key in players) {
      let player = players[key];
      if (player.me) {
        continue;
      }
      let data = player.group.extraData;
      if (data) {
        data.forEach(deltaTime => {
          let obj = _objects[deltaTime.key];
          if (obj) {
            if (obj.syncObj) {
              for (let key in deltaTime) {
                if (key != "p" && key != "q" && key != "key") {
                  obj.syncObj[key] = deltaTime[key];
                }
              }
            }
            if (deltaTime.p.length == 2) {
              obj.x = Math.lerp(deltaTime.p[0] * stage.width, obj.x, _this.lerp);
              obj.y = Math.lerp(deltaTime.p[1] * stage.height, obj.y, _this.lerp);
            } else {
              _v3.fromArray(deltaTime.p);
              _q.fromArray(deltaTime.q);
              obj.position.lerp(_v3, _this.lerp);
              obj.quaternion.slerp(_q, _this.lerp);
            }
          }
        });
      }
    }
  }
  function syncStart({
    key: key
  }) {
    let object = _objects[key];
    if (object && !object.isActive) {
      object.isActive = true;
      if (object.onActivate) {
        object.onActivate();
      }
    }
  }
  function syncEnd({
    key: key,
    syncObj: syncObj
  }) {
    let object = _objects[key];
    if (object && object.isActive) {
      object.isActive = false;
      if (object.onDeactivate) {
        object.onDeactivate(syncObj);
      }
    }
  }
  this.lerp = 0.3;
  (async function () {
    await _this.parent.wait("player");
    _this.parent.player.bindGlobalEvent(_name + "sync_start", syncStart);
    _this.parent.player.bindGlobalEvent(_name + "sync_end", syncEnd);
    _this.parent.player.group.extraData = _data;
    _this.startRender(loop);
  })();
  this.add = function (obj, key) {
    obj.syncObj = {
      p: [],
      q: [],
      key: key
    };
    _objects[key] = obj;
    obj.startSync = _ => {
      obj.syncedKey = key;
      _active.push(obj);
      _this.parent.player.fireEvent(_name + "sync_start", {
        key: key
      });
    };
    obj.endSync = _ => {
      _active.remove(obj);
      _this.parent.player.fireEvent(_name + "sync_end", {
        key: key,
        syncObj: obj.syncObj
      });
    };
  };
  this.removeByKey = function (key) {
    if (_objects[key] !== undefined) {
      _active.remove(_objects[key]);
      delete _objects[key];
    }
  };
});
Class(function ParticleDistributor() {
  Inherit(this, Component);
  const _this = this;
  function init() {
    if (!_this.flag("initGenerate")) {
      _this.flag("initGenerate", true);
      Thread.upload(distributeParticles);
      Thread.upload(generatePointCloud);
      Thread.upload(generatePointGrid);
    }
  }
  function distributeParticles(event, id) {
    let {
      position: position,
      count: count,
      normal: normal,
      uv: uv,
      skinIndex: skinIndex,
      skinWeight: skinWeight,
      offset: offset,
      scale: scale,
      orientation: orientation
    } = event;
    let vertices = position.length / 3;
    let v3 = new Vector3();
    let v32 = new Vector3();
    let v33 = new Vector3();
    let q = new Quaternion();
    let outputPosition = new Float32Array(count * 3);
    let outputNormal = normal ? new Float32Array(count * 3) : null;
    let outputUV = uv ? new Float32Array(count * 3) : null;
    let outputSkinIndex = skinIndex ? new Float32Array(count * 4) : null;
    let outputSkinWeight = skinWeight ? new Float32Array(count * 4) : null;
    for (let index = 0; index < count; index++) {
      let j = Math.random(0, vertices / 3) * 3;
      v3.set(Math.random(0, 100), Math.random(0, 100), Math.random(0, 100));
      let m = 1 / (v3.x + v3.y + v3.z);
      v3.set(v3.x * m, v3.y * m, v3.z * m);
      outputPosition[index * 3 + 0] = position[j * 3 + 0] * v3.x + position[j * 3 + 3] * v3.y + position[j * 3 + 6] * v3.z;
      outputPosition[index * 3 + 1] = position[j * 3 + 1] * v3.x + position[j * 3 + 4] * v3.y + position[j * 3 + 7] * v3.z;
      outputPosition[index * 3 + 2] = position[j * 3 + 2] * v3.x + position[j * 3 + 5] * v3.y + position[j * 3 + 8] * v3.z;
      if (offset) {
        let randomInstance = Math.random(0, offset.length / 3 - 1);
        v32.fromArray(outputPosition, index * 3);
        v33.fromArray(scale, randomInstance * 3);
        v32.multiplyScalar(v33);
        q.fromArray(orientation, randomInstance * 4);
        v32.applyQuaternion(q);
        v33.fromArray(offset, randomInstance * 3);
        v32.add(v33);
        v32.toArray(outputPosition, index * 3);
      }
      if (outputNormal) {
        outputNormal[index * 3 + 0] = normal[j * 3 + 0] * v3.x + normal[j * 3 + 3] * v3.y + normal[j * 3 + 6] * v3.z;
        outputNormal[index * 3 + 1] = normal[j * 3 + 1] * v3.x + normal[j * 3 + 4] * v3.y + normal[j * 3 + 7] * v3.z;
        outputNormal[index * 3 + 2] = normal[j * 3 + 2] * v3.x + normal[j * 3 + 5] * v3.y + normal[j * 3 + 8] * v3.z;
      }
      if (outputUV) {
        outputUV[index * 3 + 0] = uv[j * 2 + 0] * v3.x + uv[j * 2 + 2] * v3.y + uv[j * 2 + 4] * v3.z;
        outputUV[index * 3 + 1] = uv[j * 2 + 1] * v3.x + uv[j * 2 + 3] * v3.y + uv[j * 2 + 5] * v3.z;
      }
      if (outputSkinIndex) {
        let skinCluster1 = {
          [skinIndex[j * 4 + 0]]: skinWeight[j * 4 + 0],
          [skinIndex[j * 4 + 1]]: skinWeight[j * 4 + 1],
          [skinIndex[j * 4 + 2]]: skinWeight[j * 4 + 2],
          [skinIndex[j * 4 + 3]]: skinWeight[j * 4 + 3]
        };
        let skinCluster2 = {
          [skinIndex[j * 4 + 4]]: skinWeight[j * 4 + 4],
          [skinIndex[j * 4 + 5]]: skinWeight[j * 4 + 5],
          [skinIndex[j * 4 + 6]]: skinWeight[j * 4 + 6],
          [skinIndex[j * 4 + 7]]: skinWeight[j * 4 + 7]
        };
        let skinCluster3 = {
          [skinIndex[j * 4 + 8]]: skinWeight[j * 4 + 8],
          [skinIndex[j * 4 + 9]]: skinWeight[j * 4 + 9],
          [skinIndex[j * 4 + 10]]: skinWeight[j * 4 + 10],
          [skinIndex[j * 4 + 11]]: skinWeight[j * 4 + 11]
        };
        let indices = [];
        for (let k = 0; k < 12; k++) {
          let index = skinIndex[j * 4 + k];
          if (indices.indexOf(index) === -1) {
            indices.push(index);
          }
        }
        let clusters = [];
        for (let k = 0; k < indices.length; k++) {
          let index = indices[k];
          clusters.push([index, (skinCluster1[index] || 0) * v3.x + (skinCluster2[index] || 0) * v3.y + (skinCluster3[index] || 0) * v3.z]);
        }
        clusters.sort(function (a, b) {
          return b[1] - a[1];
        });
        for (let l = clusters.length - 1; l < 4; l++) {
          clusters.push([0, 0]);
        }
        let sum = clusters[0][1] + clusters[1][1] + clusters[2][1] + clusters[3][1];
        outputSkinIndex[index * 4 + 0] = clusters[0][0];
        outputSkinIndex[index * 4 + 1] = clusters[1][0];
        outputSkinIndex[index * 4 + 2] = clusters[2][0];
        outputSkinIndex[index * 4 + 3] = clusters[3][0];
        outputSkinWeight[index * 4 + 0] = clusters[0][1] * (1 / sum);
        outputSkinWeight[index * 4 + 1] = clusters[1][1] * (1 / sum);
        outputSkinWeight[index * 4 + 2] = clusters[2][1] * (1 / sum);
        outputSkinWeight[index * 4 + 3] = clusters[3][1] * (1 / sum);
      }
    }
    let output = {};
    let buffer = [];
    output.position = outputPosition;
    buffer.push(outputPosition.buffer);
    if (outputNormal) {
      output.normal = outputNormal;
      buffer.push(outputNormal.buffer);
    }
    if (outputUV) {
      output.uv = outputUV;
      buffer.push(outputUV.buffer);
    }
    if (outputSkinIndex) {
      output.skinIndex = outputSkinIndex;
      output.skinWeight = outputSkinWeight;
      buffer.push(outputSkinIndex.buffer);
      buffer.push(outputSkinWeight.buffer);
    }
    resolve(output, id, buffer);
  }
  function generatePointCloud({
    path: path,
    textureSize: textureSize
  }, id) {
    (async function () {
      try {
        let data = await get(path);
        let totalParticles = textureSize * textureSize;
        let positions = new Float32Array(totalParticles * 3);
        let colors = new Float32Array(totalParticles * 3);
        for (let index = 0; index < totalParticles; index++) {
          positions[index * 3 + 0] = data.data.attributes.positions.array[index * 3 + 0];
          positions[index * 3 + 1] = data.data.attributes.positions.array[index * 3 + 1];
          positions[index * 3 + 2] = data.data.attributes.positions.array[index * 3 + 2];
          colors[index * 3 + 0] = data.data.attributes.colors.array[index * 3 + 0];
          colors[index * 3 + 1] = data.data.attributes.colors.array[index * 3 + 1];
          colors[index * 3 + 2] = data.data.attributes.colors.array[index * 3 + 2];
        }
        data.positions = positions;
        data.colors = colors;
        resolve(data, id, [data.positions.buffer, data.colors.buffer]);
      } catch (error) {
        console.log(error);
        throw `Could not load Point Cloud for ${path}`;
      }
    })();
  }
  function generatePointGrid({
    path: path,
    particleCount: particleCount
  }, id) {
    let split = path.split("generateGrid-")[1].split("-");
    let dir = split[0];
    let scale = Number(split[1]);
    Number(split[2]);
    let textureSize = Number(split[split.length - 1].split(".")[0]);
    let totalParticles = particleCount;
    let positions = new Float32Array(totalParticles * 3);
    let colors = new Float32Array(totalParticles * 3);
    for (let index = 0; index < totalParticles; index++) {
      let p0 = index / textureSize;
      let y = Math.floor(p0);
      let x = p0 - y;
      y /= textureSize;
      x = Math.range(x, 0, 1, -scale / 2, scale / 2);
      y = Math.range(y, 0, 1, -scale / 2, scale / 2);
      if (dir == "xz") {
        positions[index * 3 + 0] = x;
        positions[index * 3 + 1] = 0;
        positions[index * 3 + 2] = y;
      } else {
        positions[index * 3 + 0] = x;
        positions[index * 3 + 1] = y;
        positions[index * 3 + 2] = 0;
      }
      colors[index * 3 + 0] = 1;
      colors[index * 3 + 1] = 1;
      colors[index * 3 + 2] = 1;
    }
    resolve({
      colors: colors,
      positions: positions
    }, id, [colors.buffer, positions.buffer]);
  }
  this.generate = async function (geom, count) {
    init();
    let position = new Float32Array(geom.attributes.position.array);
    return (await Thread.shared().distributeParticles({
      position: position,
      count: count
    }, [position.buffer])).position;
  };
  this.generateInstanced = async function (geom, count) {
    init();
    let position = new Float32Array(geom.attributes.position.array);
    let offset = new Float32Array(geom.attributes.offset.array);
    let scale = new Float32Array(geom.attributes.scale.array);
    let orientation = new Float32Array(geom.attributes.orientation.array);
    return (await Thread.shared().distributeParticles({
      position: position,
      offset: offset,
      scale: scale,
      orientation: orientation,
      count: count
    }, [position.buffer, offset.buffer, scale.buffer, orientation.buffer])).position;
  };
  this.generateAll = async function (geom, count) {
    init();
    let position = new Float32Array(geom.attributes.position.array);
    let normal = new Float32Array(geom.attributes.normal.array);
    let uv = new Float32Array(geom.attributes.uv.array);
    return await Thread.shared().distributeParticles({
      position: position,
      normal: normal,
      uv: uv,
      count: count
    }, [position.buffer, normal.buffer, uv.buffer]);
  };
  this.generateSkinned = async function (geom, count) {
    init();
    let position = new Float32Array(geom.attributes.position.array);
    let normal = new Float32Array(geom.attributes.normal.array);
    let uv = new Float32Array(geom.attributes.uv.array);
    let skinIndex = new Float32Array(geom.attributes.skinIndex.array);
    let skinWeight = new Float32Array(geom.attributes.skinWeight.array);
    return await Thread.shared().distributeParticles({
      position: position,
      normal: normal,
      uv: uv,
      skinIndex: skinIndex,
      skinWeight: skinWeight,
      count: count
    }, [position.buffer, normal.buffer, uv.buffer, skinIndex.buffer, skinWeight.buffer]);
  };
  this.generatePointCloud = async function (path, textureSize) {
    if (!path.includes("assets/geometry")) {
      path = "assets/geometry/" + path;
    }
    if (!path.includes(".json") && !path.includes(".bin")) {
      path += ".bin";
    }
    let data;
    let isBinary = path.includes(".bin");
    path = Assets.getPath(path);
    init();
    if (isBinary) {
      await GeomThread.loadDracoLib();
      data = await Thread.shared().loadDraco({
        type: "decode",
        path: Thread.absolutePath(path)
      });
    } else {
      let fn = path.includes("generateGrid") ? Thread.shared().generatePointGrid : Thread.shared().generatePointCloud;
      data = await fn({
        path: Thread.absolutePath(path),
        textureSize: textureSize
      });
    }
    return {
      positions: new AntimatterAttribute(data.positions, 3),
      colors: new AntimatterAttribute(data.colors, 3)
    };
  };
}, "static");
Class(function PBRShader(_vertexShader, _fragmentShader, _params) {
  const _this = this;
  function defineSetter(prop) {
    Object.defineProperty(_this, prop, {
      set: function (v) {
        _this.shader[prop] = v;
      },
      get: function () {
        return _this.shader[prop];
      }
    });
  }
  if (typeof _vertexShader == "object") {
    _params = _vertexShader;
    _vertexShader = _fragmentShader = "PBR";
  }
  if (typeof _fragmentShader != "string") {
    _params = _fragmentShader;
    _fragmentShader = _vertexShader;
  }
  _vertexShader ||= _fragmentShader = "PBR";
  (function initShader() {
    let lookup = Utils3D.getLookupTexture("~assets/images/pbr/lut.png");
    lookup.forcePersist = true;
    _this.shader = new Shader(_vertexShader, _fragmentShader, Utils.mergeObject(_params || {}, {
      tBaseColor: {
        value: null,
        getTexture: Utils3D.getRepeatTexture
      },
      tMRO: {
        value: null,
        getTexture: Utils3D.getRepeatTexture
      },
      tNormal: {
        value: null,
        getTexture: Utils3D.getRepeatTexture
      },
      tEnvDiffuse: {
        value: null,
        premultiplyAlpha: false
      },
      tEnvSpecular: {
        value: null,
        premultiplyAlpha: false
      },
      uEnvOffset: {
        value: new Vector2(0, 0)
      },
      tLightmap: {
        value: null,
        premultiplyAlpha: false
      },
      tLUT: {
        value: lookup,
        ignoreUIL: true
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
        value: new Vector4(1, 1, 1, 1)
      },
      uEnv: {
        value: new Vector3(1, 1, 0)
      },
      uUseLightmap: {
        value: 0
      },
      uHDR: {
        value: 0,
        ignoreUIL: true
      },
      uUseTonemapping: {
        value: 1,
        ignoreUIL: true
      },
      uUseLinearOutput: {
        value: 0
      },
      uLightmapIntensity: {
        value: 1
      },
      receiveLight: true
    }));
    _this.shader.parent = _this;
    _this.lights = _this.shader.lights;
    _this.uniforms = _this.shader.uniforms;
    ["side", "blending", "polygonOffset", "polygonOffsetFactor", "polygonOffsetUnits", "receiveShadow", "vertexShader", "fragmentShader", "depthTest", "depthWrite", "wireframe", "transparent", "visible", "persists", "material", "customShadowShader"].forEach(defineSetter);
  })();
}, _ => {
  const prototype = PBRShader.prototype;
  PBRShader.webgl1 = function () {
    return World.RENDERER.type == Renderer.WEBGL1;
  };
  prototype.set = function (key, value) {
    if (value !== undefined) {
      this.shader.uniforms[key].value = value;
    }
    return this.shader.uniforms[key].value;
  };
  prototype.get = function (key) {
    return this.shader.uniforms[key].value;
  };
  prototype.tween = function (key, value, time, ease, delay, callback, update) {
    return tween(this.shader.uniforms[key], {
      value: value
    }, time, ease, delay, callback, update);
  };
  prototype.setPBR = prototype.setOverride = function (key, value, ref = this) {
    if (ref.parent instanceof PBRShader) {
      ref = ref.parent;
    }
    ref.set(key, value);
    switch (key) {
      case "tEnvDiffuse":
      case "tEnvSpecular":
      case "tLUT":
        value.generateMipmaps = false;
        value.minFilter = Texture.LINEAR;
    }
    let src = value.src;
    if (src && src.toLowerCase().includes("rgbm")) {
      ref.shader.set("uHDR", 1);
      ref.shader.set("uEnv", new Vector3(1, 1, 0));
    }
  };
  prototype.destroy = function () {
    this.shader.destroy();
  };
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
});
Class(function Performance() {
  Inherit(this, Component);
  const _this = this;
  var _overrides = Storage.get("performance_override") || {};
  const PLATFORM_ALLOWED_KEYS = ["desktopVRAvailable", "enableWorldNukeMSAA", "msaaSamples", "forceWebGL1", "blurFX"];
  const IGNORED_FUNCTIONS = (() => {
    let obj = {
      __afterInitClass: []
    };
    Inherit(obj, Component);
    if (typeof XComponent == "function") {
      Inherit(obj, XComponent);
    }
    obj.__afterInitClass.forEach(cb => cb());
    return Object.values(obj).filter(val => typeof val == "function").map(fn => fn.toString());
  })();
  function save(obj, key, value) {
    _overrides[key] = {
      obj: Utils.getConstructorName(obj),
      value: value
    };
    Storage.set("performance_override", _overrides);
  }
  function convert(tier) {
    if (GPU.BLOCKLIST) {
      return "F";
    }
    switch (tier) {
      case 5:
        return "A++";
      case 4:
        return "A+";
      case 3:
        return "A";
      case 2:
        return "B";
      case 1:
        return "C";
      case 0:
        return "D";
    }
  }
  (async function () {
    if (Utils.query("performance") && Utils.query("edit") || Utils.query("custom")) {
      await Hydra.ready();
      for (let key in _overrides) {
        let obj;
        let value;
        let override = _overrides[key];
        if (override?.obj) {
          ({
            obj: obj,
            value: value
          } = override);
        } else {
          obj = "Tests";
          value = override;
        }
        if (window[obj]) {
          window[obj][key] = _ => value;
        }
      }
    }
  })();
  this.displayResults = async function () {
    let editing = Utils.query("edit");
    await GPU.ready();
    $(document.documentElement).bg("#000");
    __body.bg("#000");
    Stage.bg("#000");
    Stage.hide();
    let $results = __body.create("PerformanceResults");
    __body.css({
      overflowY: "scroll",
      background: "#000"
    });
    $results.fontStyle("Arial", 16, "#fff").css({
      marginLeft: 50,
      marginRight: 50,
      "user-select": "auto"
    });
    Mobile.allowNativeScroll();
    HydraCSS.style(".PerformanceResults *", {
      position: "relative",
      "user-select": "auto"
    });
    Tests.constructor.toString();
    let tests = "";
    let keys = [];
    let addTest = (obj, key) => {
      let result;
      let val = obj[key];
      if (typeof val == "function" && !IGNORED_FUNCTIONS.includes(val.toString())) {
        try {
          result = obj[key]();
        } catch (error) {
          return;
        }
        tests += `<p><b>${key}:</b> `;
        tests += editing ? typeof result == "number" ? `<input class="${key}" value="${result.toString()}" /></p>` : typeof result == "boolean" ? `<input class="${key}" type="checkbox" ${result ? "checked" : ""}/></p>` : `<input class="${key}" value="${result}" type="text"></p>` : result + "</p>";
        keys.push({
          obj: obj,
          key: key
        });
      }
    };
    for (let key in Tests) {
      addTest(Tests, key);
    }
    if (window.Platform) {
      for (let key in Platform) {
        if (key.startsWith("use") || key.startsWith("using") || PLATFORM_ALLOWED_KEYS.includes(key)) {
          addTest(Platform, key);
        }
      }
    }
    let compressionExtensions = ["compressed_texture", "texture_compression"];
    let enabledExtensions = Device.graphics.webgl?.extensions || [];
    let otherExtensions = enabledExtensions.filter(ext => !compressionExtensions.find(n => ext.includes(n))).join(", ");
    let dedupe = {};
    compressionExtensions = enabledExtensions.map(ext => compressionExtensions.map(name => {
      let index = ext.indexOf(name);
      if (!(index < 0)) {
        index += name.length;
        if (ext.charAt(index) === "_") {
          index += 1;
        }
        return ext.substring(index);
      }
    }).find(Boolean)).filter(ext => !!ext && !dedupe[ext] && (dedupe[ext] = true)).join(", ");
    let html = `<h1>Performance Results</h1>\n                    <button id="copy">Copy to clipboard</button>\n                    <p><b>Time:</b> ${new Date()}</p>\n                    <p><b>GPU:</b> ${Device.graphics.webgl ? Device.graphics.webgl.gpu : "WEBGL UNAVAILABLE"}</p>\n                    <p><b>WebGL Version:</b> ${Device.graphics.webgl ? Device.graphics.webgl.version : "WEBGL UNAVAILABLE"}</p>\n                    ${Device.system.os == "ios" ? function getiOSGPUStats() {
      return `<p><b>iOS GPU UNMASK:</b>${Global.iOSGPUHASHVAL || "X"} | ${Global.iOSGPUFALLBACKTEST || "X"} | ${Global.iOSGPUHASH3D || "X"}</p>`;
    }() : ""}\n                    ${Device.system.browser == "safari" ? "<b>SAFARI GPU UNMASK:</b> " + Global.MACOSHASHVALUE : ""}\n                    <p><b>GPU Tier:</b> ${Device.mobile ? convert(GPU.M_TIER) : convert(GPU.TIER)} [${Device.mobile ? GPU.M_TIER : GPU.TIER}]</p>\n                    <p><b>Mobile:</b> ${Device.mobile ? Object.keys(Device.mobile).filter(key => Device.mobile[key]) : "false"} </p>\n                    <p><b>User Agent:</b> ${Device.agent}</p>\n                    <p><b>OS:</b> ${Device.system.os}</p>${Device.system.version !== -1 ? `\n                    <p><b>OS Version:</b> ${Device.system.version}` : ""}\n                    <p><b>DPR:</b> ${Device.pixelRatio}</p>\n                    <p><b>Screen Size:</b> ${screen.width} x ${screen.height}</p>\n                    <p><b>HZ Multiplier:</b> ${Render.HZ_MULTIPLIER}</p>\n                    <p><b>Stage Size:</b> ${Stage.width} x ${Stage.height}</p>\n                    <p><b>Browser:</b> ${Device.system.browser}</p>\n                    <p><b>Browser Version:</b> ${Device.system.browserVersion}</p>\n                    <p><b>Compressed textures:</b> ${compressionExtensions}</p>\n                    <p><b>WebGL extensions:</b> ${otherExtensions}</p>\n                    <p><b>Media Devices w/ Permissions Granted:</b>${await navigator?.mediaDevices?.enumerateDevices?.().then(devices => devices?.filter?.(device => device.label !== "")?.map(device => ` ${device.label}`))}</p>\n                    \n                    <h2>Project-Specific Tests</h2>\n                    ${editing ? "<button class=\"resetBtn\">Reset All</button>" : ""}\n                    ${tests}\n        `;
    $results.html(html);
    let copy = $(document.getElementById("copy"));
    copy.bind("click", _ => {
      let text = `${$results.div.innerText.split("\n").slice(2).join("\n").trim()}`;
      Utils.copyToClipboard(text);
      copy.text("Results copied!");
      clearTimeout(_this.copyTimer);
      _this.copyTimer = _this.delayedCall(_ => {
        copy.text("Copy to clipboard");
      }, 3000);
    });
    if (editing) {
      await defer();
      document.querySelector(".resetBtn").onclick = _ => {
        Storage.set("performance_override", null);
        location.reload();
      };
      for (let {
        obj: obj,
        key: key
      } of keys) {
        let div = document.querySelector(`.${key}`);
        if (div) {
          div.onchange = _ => {
            let value = div.value;
            value = isNaN(value) ? div.checked : Number(value);
            save(obj, key, value);
          };
        }
      }
    }
  };
}, "static");
Class(function PhysicalLink(_id) {
  const _this = this;
  var _events = {};
  var _globalEvents = {};
  var _globalLinks = [];
  this.initLink = function (id) {
    _id = id;
    PhysicalSync.createInstanceLink(_this, id);
  };
  this.bindLink = function (obj, id) {
    if (obj instanceof GLUIObject) {
      let gluiObject = obj;
      obj = new Group();
      _this.startRender(_ => {
        let stage = _this.stage || Stage;
        if (_id) {
          gluiObject.x = obj.position.x * stage.width;
          gluiObject.y = obj.position.y * stage.height;
        } else {
          obj.position.x = gluiObject.x / stage.width;
          obj.position.y = gluiObject.y / stage.height;
        }
      });
    }
    if (_id) {
      PhysicalSync.createRemoteLink(obj, _id, id);
    } else {
      PhysicalSync.createLocalLink(obj, id);
    }
  };
  this.bindEvent = function (name, callback) {
    _events[name] = callback;
    PhysicalSync.createRemoteEvent(name, _id, callback);
  };
  this.bindGlobal = function (obj, id) {
    PhysicalSync.createGlobalLink(obj, id);
    _globalLinks.push(id);
  };
  this.bindGlobalEvent = function (name, callback) {
    PhysicalSync.createGlobalEvent(name, callback);
    _globalEvents[name] = callback;
  };
  this.fireEvent = function (name, data = {}) {
    PhysicalSync.fireLocalEvent(name, data);
    if (_events[name]) {
      _events[name](data);
    }
    if (_globalEvents[name]) {
      _globalEvents[name](data);
    }
  };
  this.destroyLink = function () {
    PhysicalSync.deleteInstanceLink(_id);
    _globalLinks.forEach(id => PhysicalSync.deleteGlobalLink(id));
    for (let key in _globalEvents) {
      PhysicalSync.deleteGlobalEvent(key);
    }
  };
  defer(_ => {
    if (_this && _this._bindOnDestroy) {
      _this._bindOnDestroy(_ => {
        _this.destroyLink();
      });
    }
  });
  if (_id) {
    _this.initLink(_id);
  }
});
Class(function PhysicalLink2(_id) {
  const _this = this;
  var _events = {};
  var _globalEvents = {};
  var _globalLinks = [];
  this.initLink = function (id) {
    _id = id;
    PhysicalSync2.createInstanceLink(_this, id);
  };
  this.bindLink = function (obj, id) {
    if (obj instanceof GLUIObject) {
      let gluiObject = obj;
      obj = new Group();
      _this.startRender(_ => {
        let stage = _this.stage || Stage;
        if (_id) {
          gluiObject.x = obj.position.x * stage.width;
          gluiObject.y = obj.position.y * stage.height;
        } else {
          obj.position.x = gluiObject.x / stage.width;
          obj.position.y = gluiObject.y / stage.height;
        }
      });
    }
    if (_id) {
      PhysicalSync2.createRemoteLink(obj, _id, id);
    } else {
      PhysicalSync2.createLocalLink(obj, id);
    }
  };
  this.bindEvent = function (name, callback) {
    _events[name] = callback;
    PhysicalSync2.createRemoteEvent(name, _id, callback);
  };
  this.bindGlobal = function (obj, id) {
    PhysicalSync2.createGlobalLink(obj, id);
    _globalLinks.push(id);
  };
  this.bindGlobalEvent = function (name, callback) {
    PhysicalSync2.createGlobalEvent(name, callback);
    _globalEvents[name] = callback;
  };
  this.fireEvent = function (name, data = {}) {
    PhysicalSync2.fireLocalEvent(name, data);
    if (_events[name]) {
      _events[name](data);
    }
    if (_globalEvents[name]) {
      _globalEvents[name](data);
    }
  };
  this.destroyLink = function () {
    PhysicalSync2.deleteInstanceLink(_id);
    _globalLinks.forEach(id => PhysicalSync2.deleteGlobalLink(id));
    for (let key in _globalEvents) {
      PhysicalSync2.deleteGlobalEvent(key);
    }
  };
  defer(_ => {
    if (_this && _this._bindOnDestroy) {
      _this._bindOnDestroy(_ => {
        _this.destroyLink();
      });
    }
  });
  if (_id) {
    _this.initLink(_id);
  }
});
Class(function PhysicalSync() {
  Inherit(this, Component);
  const _this = this;
  var _room;
  var _playerQueue;
  var _visibilityTimer;
  var _matrix = new Matrix4();
  var _instances = {};
  var _instanceBackup = {};
  var _objects = {};
  var _global = {};
  var _globalEvents = {};
  var _eventMap = {};
  var _events = [];
  var _transmit = {};
  var _globalTransmit = {};
  var _handledEvents = {};
  var _receivedGlobals = [];
  var _evt = {
    pS: "d",
    events: []
  };
  var _transmitTime = Render.TIME;
  this.CONNECTION = "physical_sync_connection";
  this.DISCONNECTION = "physical_sync_disconnection";
  this.ROOM_TIMEOUT = "physical_sync_room_timeout";
  this.baseLerp = 0.15;
  this.transmitFPS = 30;
  this.compensateLag = true;
  this.throttle = false;
  const ZERO_POS = new Vector3(0, 0, 0);
  const ZERO_QUAT = new Quaternion(0, 0, 0, 1);
  function startSync() {
    if (_room.host) {
      _room.broadcast({
        pS: "perform_sync",
        pos: World.CAMERA.position.toArray(),
        quaternion: World.CAMERA.quaternion.toArray()
      });
    }
  }
  function optimize(obj) {
    for (let index = 0; index < 3; index++) {
      obj.p[index] = Number(obj.p[index].toFixed(3));
    }
    if (obj.q) {
      for (let index = 0; index < 4; index++) {
        obj.q[index] = Number(obj.q[index].toFixed(3));
      }
    }
  }
  function shouldHandle(event) {
    return !_handledEvents[event.id] && (_handledEvents[event.id] = true, _this.delayedCall(_ => {
      delete _handledEvents[event.id];
    }, 1000), true);
  }
  function isZero(obj) {
    return obj.position.equals(ZERO_POS) && obj.quaternion.equals(ZERO_QUAT);
  }
  function transmit() {
    if ((!_this.throttle || !!_this.flag("blurred") || !(Render.TIME - _transmitTime < 1000)) && _objects.local && _room) {
      _transmitTime = Render.TIME;
      for (let key in _objects.local) {
        let obj = _objects.local[key];
        if (obj.preventSync || !obj.eD && isZero(obj)) {
          if (_transmit[key]) {
            delete _transmit[key];
          }
        } else {
          if (!_transmit[key]) {
            _transmit[key] = {
              p: []
            };
            if (!obj.noPSQuaternion) {
              _transmit[key].q = [];
            }
          }
          obj.position.toArray(_transmit[key].p);
          if (!obj.noPSQuaternion) {
            obj.quaternion.toArray(_transmit[key].q);
          }
          optimize(_transmit[key]);
          if (obj.eD) {
            _transmit[key].eD = obj.eD;
          }
        }
      }
      for (let key in _global) {
        let obj = _global[key];
        if (obj.broadcastSync || obj.forceBroadcastSync) {
          _globalTransmit[key] ||= {
            p: [],
            q: [],
            f: obj.forceBroadcastSync
          };
          obj.position.toArray(_globalTransmit[key].p);
          obj.quaternion.toArray(_globalTransmit[key].q);
          optimize(_globalTransmit[key]);
        } else if (_globalTransmit[key]) {
          delete _globalTransmit[key];
        }
      }
      _evt.events.length = 0;
      for (let index = 0; index < _events.length; index++) {
        let event = _events[index];
        if (Render.TIME - event.time < 250) {
          _evt.events.push(event.evt);
        } else {
          _events.splice(index, 1);
        }
      }
      _evt.objects = _transmit;
      _evt.global = _globalTransmit;
      if (_room && _room.broadcast && (_evt.events.length || Object.keys(_evt.global).length || Object.keys(_evt.objects).length)) {
        _room.broadcast(_evt);
      }
    }
  }
  function loop() {
    for (let player in _objects) {
      if (player == "local") {
        continue;
      }
      let playerObj = _objects[player];
      for (let key in playerObj) {
        let obj = playerObj[key];
        let lerp = _this.baseLerp * obj.lerpMult;
        if (obj.positionTarget && !obj.preventSync) {
          obj.position.lerp(obj.positionTarget, lerp);
          obj.quaternion.slerp(obj.quaternionTarget, lerp);
        }
      }
    }
    if (_receivedGlobals.length) {
      for (let index = 0; index < _receivedGlobals.length; index++) {
        let key = _receivedGlobals[index];
        let obj = _global[key];
        if (obj.positionTarget && !obj.preventSync) {
          let lerp = obj.forced ? 1 : _this.baseLerp * obj.lerpMult;
          obj.position.lerp(obj.positionTarget, lerp);
          obj.quaternion.slerp(obj.quaternionTarget, lerp);
        }
      }
      _receivedGlobals.length = 0;
    }
    if (_playerQueue.length) {
      for (let index = 0; index < 10; index++) {
        let obj = _playerQueue.shift();
        if (obj) {
          _this.events.fire(_this.CONNECTION, obj);
        }
      }
    }
  }
  function handleEvent({
    evtData: evtData,
    evtName: evtName,
    from: from
  }) {
    let callbacks = _eventMap[from];
    if (callbacks) {
      let callback = callbacks[evtName];
      if (callback) {
        callback(evtData);
      }
    }
    let callback = _globalEvents[evtName];
    if (callback) {
      callback(evtData);
    }
  }
  function playerJoin(event) {
    if (_room.isCommunity) {
      _playerQueue.push({
        id: event.player.id,
        userData: event.player.data,
        player: event.player
      });
    } else {
      _this.events.fire(_this.CONNECTION, {
        id: event.player.id,
        userData: event.player.data,
        player: event.player
      });
    }
    if (_room.host && !_room.isCommunity) {
      for (let key in _global) {
        _global[key].forceBroadcastSync = event.player.id;
      }
      _this.delayedCall(_ => {
        for (let key in _global) {
          _global[key].forceBroadcastSync = false;
        }
      }, 500);
    }
  }
  function playerDisconnect(event) {
    let obj = _instances[event.player.id] || _instanceBackup[event.player.id];
    if (obj) {
      _this.events.fire(_this.DISCONNECTION, {
        id: event.player.id,
        userData: event.player.data
      });
      if (obj.onDisconnect) {
        obj.onDisconnect();
      } else if (obj.destroy) {
        obj.destroy();
      }
    }
    delete _instances[event.player.id];
    delete _instanceBackup[event.player.id];
    delete _eventMap[event.player.id];
    for (let index = 0; index < _playerQueue.length; index++) {
      if (_playerQueue[index].player == event.player) {
        _playerQueue.splice(index, 1);
        index -= 1;
      }
    }
  }
  function roomError() {
    _this.events.fire(_this.ROOM_TIMEOUT);
    if (_room && _room.players) {
      _room.players.forEach(player => {
        playerDisconnect({
          player: player
        });
      });
    }
  }
  function data({
    data: data,
    player: player
  }) {
    if (data.pS) {
      switch (data.pS) {
        case "start_sync":
          startSync();
          break;
        case "perform_sync":
          (function performSync({
            pos: pos,
            quaternion: quaternion
          }) {
            let remotePos = new Vector3().fromArray(pos);
            let cameraQuat = World.CAMERA.quaternion;
            let cameraPos = World.CAMERA.position;
            let localQuaternion = World.SCENE.quaternion;
            let localScene = World.SCENE.position;
            new Quaternion().fromArray(quaternion);
            let orientedRemotePos = new Vector3().copy(remotePos).applyQuaternion(cameraQuat);
            let localOrigin = new Vector3().copy(cameraPos);
            let remoteOrigin = new Vector3().copy(orientedRemotePos).multiplyScalar(-1);
            localScene.copy(localOrigin).add(remoteOrigin);
            localQuaternion.copy(cameraQuat);
          })(data);
          break;
        case "d":
          (function transmitData({
            objects: objects,
            from: from,
            global: global,
            events: events
          }, player) {
            let lerpMultiplier = _this.compensateLag ? Math.range(player.ping, 50, 200, 1, 0.25, true) : 1;
            for (let key in global) {
              let obj = _global[key];
              if (obj) {
                obj.lerpMult = lerpMultiplier;
                if (!obj.positionTarget) {
                  obj.positionTarget = new Vector3();
                  obj.quaternionTarget = new Quaternion();
                }
                if (global[key].p) {
                  _receivedGlobals.push(key);
                  if (global[key].f == GameCenter.GCID) {
                    if (obj.physics) {
                      if (obj.physics.stashKinematic === undefined) {
                        obj.physics.stashKinematic = obj.physics.kinematic;
                        obj.physics.kinematic = true;
                      }
                      clearTimeout(obj.physics.timer);
                      obj.physics.timer = _this.delayedCall(_ => {
                        obj.physics.kinematic = obj.physics.stashKinematic;
                      }, 100);
                    }
                    obj.forced = true;
                  }
                  obj.positionTarget.fromArray(global[key].p);
                  if (global[key].q) {
                    obj.quaternionTarget.fromArray(global[key].q);
                  }
                }
              }
            }
            if (_objects[from]) {
              for (let key in objects) {
                let obj = _objects[from][key];
                if (obj) {
                  obj.lerpMult = lerpMultiplier;
                  if (!obj.positionTarget) {
                    obj.positionTarget = new Vector3();
                    obj.quaternionTarget = new Quaternion();
                  }
                  if (objects[key].p) {
                    obj.positionTarget.fromArray(objects[key].p);
                    if (objects[key].q) {
                      obj.quaternionTarget.fromArray(objects[key].q);
                    }
                  }
                  if (objects[key].eD) {
                    obj.eD = objects[key].eD;
                  }
                }
              }
            }
            if (events) {
              for (let index = events.length - 1; index > -1; index--) {
                let event = events[index];
                if (shouldHandle(event)) {
                  event.from = from;
                  handleEvent(event);
                }
              }
            }
          })(data, player);
          break;
        case "event":
          handleEvent(data);
      }
    }
  }
  function handleVisibility(event) {
    if (event.type == "blur") {
      _this.flag("blurred", true);
      _visibilityTimer = setInterval(transmit, 250);
    } else {
      _this.flag("blurred", false);
      clearInterval(_visibilityTimer);
    }
  }
  _this.events.sub(GameCenter.LOST_CONNECTION, _ => _this.useRoom(null));
  _this.events.sub(Events.VISIBILITY, handleVisibility);
  this.connect = async function (server) {
    GameCenter.ports = this.ports || 1;
    GameCenter.userData = this.userData || {};
    GameCenter.connect(server);
    try {
      _room = await GameCenter.findRoom();
      _this.events.sub(_room, GameCenterRoom.PLAYER_JOIN, playerJoin);
      _this.events.sub(_room, GameCenterRoom.PLAYER_DISCONNECT, playerDisconnect);
      _this.events.sub(_room, GameCenter.DATA, data);
    } catch (error) {
      console.error(error);
    }
    _room.players.forEach(player => {
      if (!player.me) {
        _this.events.fire(_this.CONNECTION, {
          id: player.id,
          userData: player.data,
          player: player
        });
      }
    });
  };
  this.useRoom = function (room) {
    if (room == null && _room) {
      if (_room.players) {
        _room.players.forEach(player => {
          if (!player.me) {
            playerDisconnect({
              player: player
            });
          }
        });
      }
      _this.events.unsub(_room, GameCenterRoom.PLAYER_JOIN, playerJoin);
      _this.events.unsub(_room, GameCenterRoom.PLAYER_DISCONNECT, playerDisconnect);
      _this.events.unsub(_room, GameCenterRoom.ERROR, roomError);
      _this.events.unsub(_room, GameCenter.DATA, data);
    }
    _room = room;
    _playerQueue = [];
    _this.startRender(loop);
    if (_room) {
      try {
        _this.events.sub(_room, GameCenterRoom.PLAYER_JOIN, playerJoin);
        _this.events.sub(_room, GameCenterRoom.PLAYER_DISCONNECT, playerDisconnect);
        _this.events.sub(_room, GameCenterRoom.ERROR, roomError);
        _this.events.sub(_room, GameCenter.DATA, data);
      } catch (error) {
        console.error(error);
      }
      _room.players.forEach(player => {
        if (!player.me) {
          if (_room.isCommunity) {
            _playerQueue.push({
              id: player.id,
              userData: player.data,
              player: player
            });
          } else {
            _this.events.fire(_this.CONNECTION, {
              id: player.id,
              userData: player.data,
              player: player
            });
          }
        }
      });
    }
  };
  this.sync = function () {
    if (_room.host) {
      startSync();
    } else {
      _room.broadcast({
        pS: "start_sync"
      });
    }
  };
  this.createInstanceLink = function (obj, id) {
    _instances[id] = obj;
    _instanceBackup[id] = obj;
  };
  this.deleteInstanceLink = function (id) {
    if (id) {
      delete _instances[id];
      delete _objects[id];
      delete _eventMap[id];
    }
  };
  this.createLocalLink = function (obj, id) {
    _objects.local ||= {};
    _objects.local[id] = obj;
    _this.startRender(transmit, _this.transmitFPS);
  };
  this.deleteLocalLink = function (id) {
    delete _objects.local[id];
  };
  this.createRemoteEvent = function (name, id, callback) {
    _eventMap[id] ||= {};
    _eventMap[id][name] = callback;
  };
  this.createGlobalEvent = function (id, callback) {
    _globalEvents[id] = callback;
  };
  this.deleteGlobalEvent = function (id) {
    delete _globalEvents[id];
  };
  this.fireLocalEvent = function (name, data = {}) {
    _events.push({
      evt: {
        evtData: data,
        evtName: name,
        id: Utils.uuid()
      },
      time: Render.TIME
    });
  };
  this.createGlobalLink = function (obj, id) {
    _global[id] = obj;
  };
  this.deleteGlobalLink = function (id) {
    delete _global[id];
  };
  this.createRemoteLink = function (obj, playerId, id) {
    _objects[playerId] ||= {};
    _objects[playerId][id] = obj;
    _this.startRender(loop);
  };
  this.alignLocally = function (yOffset = 0) {
    World.SCENE.quaternion.copy(World.CAMERA.quaternion);
    World.SCENE.rotation.z = 0;
    World.SCENE.rotation.x = 0;
    World.SCENE.position.copy(World.CAMERA.position);
    World.SCENE.position.y += yOffset;
    World.SCENE.updateMatrixWorld(true);
    _matrix.getInverse(World.SCENE.matrix);
    _this.flag("aligned", true);
  };
  this.realignObject = function (obj) {
    if (_this.flag("aligned")) {
      obj.applyMatrix(_matrix);
    }
  };
}, "static");
Class(function PhysicalSync2() {
  Inherit(this, Component);
  const _this = this;
  var _room;
  var _playerQueue;
  var _visibilityTimer;
  var _matrix = new Matrix4();
  var _instances = {};
  var _instanceBackup = {};
  var _objects = {};
  var _global = {};
  var _globalEvents = {};
  var _eventMap = {};
  var _events = [];
  var _transmit = {};
  var _globalTransmit = {};
  var _handledEvents = {};
  var _receivedGlobals = [];
  var _evt = {
    pS: "d",
    events: []
  };
  var _transmitTime = Render.TIME;
  this.CONNECTION = "physical_sync2_connection";
  this.DISCONNECTION = "physical_sync2_disconnection";
  this.ROOM_TIMEOUT = "physical_sync2_room_timeout";
  this.baseLerp = 0.15;
  this.transmitFPS = 30;
  this.compensateLag = true;
  this.throttle = false;
  const ZERO_POS = new Vector3(0, 0, 0);
  const ZERO_QUAT = new Quaternion(0, 0, 0, 1);
  function startSync() {
    if (_room.host) {
      _room.broadcast({
        pS: "perform_sync",
        pos: World.CAMERA.position.toArray(),
        quaternion: World.CAMERA.quaternion.toArray()
      });
    }
  }
  function optimize(obj) {
    for (let index = 0; index < 3; index++) {
      obj.p[index] = Number(obj.p[index].toFixed(3));
    }
    if (obj.q) {
      for (let index = 0; index < 4; index++) {
        obj.q[index] = Number(obj.q[index].toFixed(3));
      }
    }
  }
  function shouldHandle(event) {
    return !_handledEvents[event.id] && (_handledEvents[event.id] = true, _this.delayedCall(_ => {
      delete _handledEvents[event.id];
    }, 1000), true);
  }
  function isZero(obj) {
    return obj.position.equals(ZERO_POS) && obj.quaternion.equals(ZERO_QUAT);
  }
  function transmit() {
    if ((!_this.throttle || !!_this.flag("blurred") || !(Render.TIME - _transmitTime < 1000)) && _objects.local && _room) {
      _transmitTime = Render.TIME;
      for (let key in _objects.local) {
        let obj = _objects.local[key];
        if (obj.preventSync || !obj.eD && isZero(obj)) {
          if (_transmit[key]) {
            delete _transmit[key];
          }
        } else {
          if (!_transmit[key]) {
            _transmit[key] = {
              p: []
            };
            if (!obj.noPSQuaternion) {
              _transmit[key].q = [];
            }
          }
          obj.position.toArray(_transmit[key].p);
          if (!obj.noPSQuaternion) {
            obj.quaternion.toArray(_transmit[key].q);
          }
          optimize(_transmit[key]);
          if (obj.eD) {
            _transmit[key].eD = obj.eD;
          }
        }
      }
      for (let key in _global) {
        let obj = _global[key];
        if (obj.broadcastSync || obj.forceBroadcastSync) {
          _globalTransmit[key] ||= {
            p: [],
            q: [],
            f: obj.forceBroadcastSync
          };
          obj.position.toArray(_globalTransmit[key].p);
          obj.quaternion.toArray(_globalTransmit[key].q);
          optimize(_globalTransmit[key]);
        } else if (_globalTransmit[key]) {
          delete _globalTransmit[key];
        }
      }
      _evt.events.length = 0;
      for (let index = 0; index < _events.length; index++) {
        let event = _events[index];
        if (Render.TIME - event.time < 250) {
          _evt.events.push(event.evt);
        } else {
          _events.splice(index, 1);
        }
      }
      _evt.objects = _transmit;
      _evt.global = _globalTransmit;
      if (_room && _room.broadcast && (_evt.events.length || Object.keys(_evt.global).length || Object.keys(_evt.objects).length)) {
        _room.broadcast(_evt);
      }
    }
  }
  function loop() {
    for (let player in _objects) {
      if (player == "local") {
        continue;
      }
      let playerObj = _objects[player];
      for (let key in playerObj) {
        let obj = playerObj[key];
        let lerp = _this.baseLerp * obj.lerpMult;
        if (obj.positionTarget && !obj.preventSync) {
          obj.position.lerp(obj.positionTarget, lerp);
          obj.quaternion.slerp(obj.quaternionTarget, lerp);
        }
      }
    }
    if (_receivedGlobals.length) {
      for (let index = 0; index < _receivedGlobals.length; index++) {
        let key = _receivedGlobals[index];
        let obj = _global[key];
        if (obj.positionTarget && !obj.preventSync) {
          let lerp = obj.forced ? 1 : _this.baseLerp * obj.lerpMult;
          obj.position.lerp(obj.positionTarget, lerp);
          obj.quaternion.slerp(obj.quaternionTarget, lerp);
        }
      }
      _receivedGlobals.length = 0;
    }
    if (_playerQueue.length) {
      for (let index = 0; index < 10; index++) {
        let obj = _playerQueue.shift();
        if (obj) {
          _this.events.fire(_this.CONNECTION, obj);
        }
      }
    }
  }
  function handleEvent({
    evtData: evtData,
    evtName: evtName,
    from: from
  }) {
    let callbacks = _eventMap[from];
    if (callbacks) {
      let callback = callbacks[evtName];
      if (callback) {
        callback(evtData);
      }
    }
    let callback = _globalEvents[evtName];
    if (callback) {
      callback(evtData);
    }
  }
  function playerJoin(event) {
    if (_room.isCommunity) {
      _playerQueue.push({
        id: event.player.id,
        userData: event.player.data,
        player: event.player
      });
    } else {
      _this.events.fire(_this.CONNECTION, {
        id: event.player.id,
        userData: event.player.data,
        player: event.player
      });
    }
    if (_room.host && !_room.isCommunity) {
      for (let key in _global) {
        _global[key].forceBroadcastSync = event.player.id;
      }
      _this.delayedCall(_ => {
        for (let key in _global) {
          _global[key].forceBroadcastSync = false;
        }
      }, 500);
    }
  }
  function playerDisconnect(event) {
    let obj = _instances[event.player.id] || _instanceBackup[event.player.id];
    if (obj) {
      _this.events.fire(_this.DISCONNECTION, {
        id: event.player.id,
        userData: event.player.data
      });
      if (obj.onDisconnect) {
        obj.onDisconnect();
      } else if (obj.destroy) {
        obj.destroy();
      }
    }
    delete _instances[event.player.id];
    delete _instanceBackup[event.player.id];
    delete _eventMap[event.player.id];
    for (let index = 0; index < _playerQueue.length; index++) {
      if (_playerQueue[index].player == event.player) {
        _playerQueue.splice(index, 1);
        index -= 1;
      }
    }
  }
  function roomError() {
    _this.events.fire(_this.ROOM_TIMEOUT);
    if (_room && _room.players) {
      _room.players.forEach(player => {
        playerDisconnect({
          player: player
        });
      });
    }
  }
  function data({
    data: data,
    player: player
  }) {
    if (data.pS) {
      switch (data.pS) {
        case "start_sync":
          startSync();
          break;
        case "perform_sync":
          (function performSync({
            pos: pos,
            quaternion: quaternion
          }) {
            let remotePos = new Vector3().fromArray(pos);
            let cameraQuat = World.CAMERA.quaternion;
            let cameraPos = World.CAMERA.position;
            let localQuaternion = World.SCENE.quaternion;
            let localScene = World.SCENE.position;
            new Quaternion().fromArray(quaternion);
            let orientedRemotePos = new Vector3().copy(remotePos).applyQuaternion(cameraQuat);
            let localOrigin = new Vector3().copy(cameraPos);
            let remoteOrigin = new Vector3().copy(orientedRemotePos).multiplyScalar(-1);
            localScene.copy(localOrigin).add(remoteOrigin);
            localQuaternion.copy(cameraQuat);
          })(data);
          break;
        case "d":
          (function transmitData({
            objects: objects,
            from: from,
            global: global,
            events: events
          }, player) {
            let lerpMultiplier = _this.compensateLag ? Math.range(player.ping, 50, 200, 1, 0.25, true) : 1;
            for (let key in global) {
              let obj = _global[key];
              if (obj) {
                obj.lerpMult = lerpMultiplier;
                if (!obj.positionTarget) {
                  obj.positionTarget = new Vector3();
                  obj.quaternionTarget = new Quaternion();
                }
                if (global[key].p) {
                  _receivedGlobals.push(key);
                  if (global[key].f == GameCenter2.GCID) {
                    if (obj.physics) {
                      if (obj.physics.stashKinematic === undefined) {
                        obj.physics.stashKinematic = obj.physics.kinematic;
                        obj.physics.kinematic = true;
                      }
                      clearTimeout(obj.physics.timer);
                      obj.physics.timer = _this.delayedCall(_ => {
                        obj.physics.kinematic = obj.physics.stashKinematic;
                      }, 100);
                    }
                    obj.forced = true;
                  }
                  obj.positionTarget.fromArray(global[key].p);
                  if (global[key].q) {
                    obj.quaternionTarget.fromArray(global[key].q);
                  }
                }
              }
            }
            if (_objects[from]) {
              for (let key in objects) {
                let obj = _objects[from][key];
                if (obj) {
                  obj.lerpMult = lerpMultiplier;
                  if (!obj.positionTarget) {
                    obj.positionTarget = new Vector3();
                    obj.quaternionTarget = new Quaternion();
                  }
                  if (objects[key].p) {
                    obj.positionTarget.fromArray(objects[key].p);
                    if (objects[key].q) {
                      obj.quaternionTarget.fromArray(objects[key].q);
                    }
                  }
                  if (objects[key].eD) {
                    obj.eD = objects[key].eD;
                  }
                }
              }
            }
            if (events) {
              for (let index = events.length - 1; index > -1; index--) {
                let event = events[index];
                if (shouldHandle(event)) {
                  event.from = from;
                  handleEvent(event);
                }
              }
            }
          })(data, player);
          break;
        case "event":
          handleEvent(data);
      }
    }
  }
  function handleVisibility(event) {
    if (event.type == "blur") {
      _this.flag("blurred", true);
      _visibilityTimer = setInterval(transmit, 250);
    } else {
      _this.flag("blurred", false);
      clearInterval(_visibilityTimer);
    }
  }
  _this.events.sub(GameCenter2.LOST_CONNECTION, _ => _this.useRoom(null));
  _this.events.sub(Events.VISIBILITY, handleVisibility);
  this.connect = async function (server) {
    GameCenter2.ports = this.ports || 1;
    GameCenter2.userData = this.userData || {};
    GameCenter2.connect(server);
    try {
      _room = await GameCenter2.findRoom();
      _this.events.sub(_room, GameCenterRoom2.PLAYER_JOIN, playerJoin);
      _this.events.sub(_room, GameCenterRoom2.PLAYER_DISCONNECT, playerDisconnect);
      _this.events.sub(_room, GameCenter2.DATA, data);
    } catch (error) {
      console.error(error);
    }
    _room.players.forEach(player => {
      if (!player.me) {
        _this.events.fire(_this.CONNECTION, {
          id: player.id,
          userData: player.data,
          player: player
        });
      }
    });
  };
  this.useRoom = function (room) {
    if (room == null && _room) {
      if (_room.players) {
        _room.players.forEach(player => {
          if (!player.me) {
            playerDisconnect({
              player: player
            });
          }
        });
      }
      _this.events.unsub(_room, GameCenterRoom2.PLAYER_JOIN, playerJoin);
      _this.events.unsub(_room, GameCenterRoom2.PLAYER_DISCONNECT, playerDisconnect);
      _this.events.unsub(_room, GameCenterRoom2.ERROR, roomError);
      _this.events.unsub(_room, GameCenter2.DATA, data);
    }
    _room = room;
    _playerQueue = [];
    _this.startRender(loop);
    if (_room) {
      try {
        _this.events.sub(_room, GameCenterRoom2.PLAYER_JOIN, playerJoin);
        _this.events.sub(_room, GameCenterRoom2.PLAYER_DISCONNECT, playerDisconnect);
        _this.events.sub(_room, GameCenterRoom2.ERROR, roomError);
        _this.events.sub(_room, GameCenter2.DATA, data);
      } catch (error) {
        console.error(error);
      }
      _room.players.forEach(player => {
        if (!player.me) {
          if (_room.isCommunity) {
            _playerQueue.push({
              id: player.id,
              userData: player.data,
              player: player
            });
          } else {
            _this.events.fire(_this.CONNECTION, {
              id: player.id,
              userData: player.data,
              player: player
            });
          }
        }
      });
    }
  };
  this.sync = function () {
    if (_room.host) {
      startSync();
    } else {
      _room.broadcast({
        pS: "start_sync"
      });
    }
  };
  this.createInstanceLink = function (obj, id) {
    _instances[id] = obj;
    _instanceBackup[id] = obj;
  };
  this.deleteInstanceLink = function (id) {
    if (id) {
      delete _instances[id];
      delete _objects[id];
      delete _eventMap[id];
    }
  };
  this.createLocalLink = function (obj, id) {
    _objects.local ||= {};
    _objects.local[id] = obj;
    _this.startRender(transmit, _this.transmitFPS);
  };
  this.deleteLocalLink = function (id) {
    delete _objects.local[id];
  };
  this.createRemoteEvent = function (name, id, callback) {
    _eventMap[id] ||= {};
    _eventMap[id][name] = callback;
  };
  this.createGlobalEvent = function (id, callback) {
    _globalEvents[id] = callback;
  };
  this.deleteGlobalEvent = function (id) {
    delete _globalEvents[id];
  };
  this.fireLocalEvent = function (name, data = {}) {
    _events.push({
      evt: {
        evtData: data,
        evtName: name,
        id: Utils.uuid()
      },
      time: Render.TIME
    });
  };
  this.createGlobalLink = function (obj, id) {
    _global[id] = obj;
  };
  this.deleteGlobalLink = function (id) {
    delete _global[id];
  };
  this.createRemoteLink = function (obj, playerId, id) {
    _objects[playerId] ||= {};
    _objects[playerId][id] = obj;
    _this.startRender(loop);
  };
  this.alignLocally = function (yOffset = 0) {
    World.SCENE.quaternion.copy(World.CAMERA.quaternion);
    World.SCENE.rotation.z = 0;
    World.SCENE.rotation.x = 0;
    World.SCENE.position.copy(World.CAMERA.position);
    World.SCENE.position.y += yOffset;
    World.SCENE.updateMatrixWorld(true);
    _matrix.getInverse(World.SCENE.matrix);
    _this.flag("aligned", true);
  };
  this.realignObject = function (obj) {
    if (_this.flag("aligned")) {
      obj.applyMatrix(_matrix);
    }
  };
}, "static");
Class(function Proton(_input, _group) {
  Inherit(this, Object3D);
  const _this = this;
  var _config;
  var _size;
  var _antimatter;
  var _behaviorInput;
  var _batches;
  const prefix = this.prefix = `P_${_input.prefix}`;
  async function initConfig() {
    (_config = _this.uilConfig = InputUIL.create(prefix + "_config", _group)).setLabel("Config");
    _config.addButton("load-values", {
      label: "Values",
      actions: [{
        title: "Load",
        callback: loadValues
      }, {
        title: "Save",
        callback: saveValues
      }]
    }).addButton("save", {
      label: "Configuration",
      actions: [{
        title: "Load",
        callback: loadConfig
      }, {
        title: "Save",
        callback: saveConfig
      }]
    }).addButton("load-shader", {
      label: "Shader",
      actions: [{
        title: "Load",
        callback: () => loadShader()
      }]
    }).addButton("load-behavior", {
      label: "Behavior",
      actions: [{
        title: "Load",
        callback: () => loadBehavior()
      }]
    });
    _config.addSelect("type", [{
      label: "Permanent",
      value: "permanent"
    }, {
      label: "Lifecycle",
      value: "lifecycle"
    }]);
    if (window.ProtonCulling) {
      _config.addToggle("FrustumCulling", false);
    }
    _config.addToggle("staticParticles", false);
    _this.preventUpdate = _config.get("staticParticles");
    _config.addFile("initialPositions", {
      relative: "assets/geometry"
    });
    if (window.ProtonPhysics) {
      _config.addToggle("enablePhysics", false);
    }
    _config.add("particleCount", 1000);
    if (window.ProtonVolumeShadows) {
      _config.addToggle("volumeShadows", false);
    }
    let output = [{
      label: "Particles",
      value: "particles"
    }, {
      label: "Custom",
      value: "custom"
    }];
    if (window.ProtonTubes) {
      output.push({
        label: "Tubes",
        value: "tubes"
      });
    }
    if (window.ProtonMarchingCubes) {
      output.push({
        label: "IsoSurface",
        value: "isosurface"
      });
    }
    _config.addSelect("output", output);
    _config.add("shader");
    if (_config.get("shader")) {
      _config.addTextarea("uniforms");
    }
    _config.add("class");
    _config.get("type");
    try {
      if (_input.get("visible") === false) {
        throw "Layer set to invisible";
      }
      _this.particleCount = _size = getSize();
      if (_size == 0 || isNaN(_size)) {
        throw "Size is falsy or 0";
      }
      initAntimatter();
    } catch (error) {
      if (Hydra.LOCAL) {
        console.warn("Proton skipped", error);
      }
      _this.disabled = true;
    }
  }
  function loadValues() {
    const name = prompt("Name of values to be loaded");
    if (name === null) {
      return;
    }
    let data = UILStorage.get(`proton_values_${name}`);
    if (!data) {
      alert(`No values ${name} found`);
    }
    data = JSON.parse(data);
    let apply = (shader, obj) => {
      for (let key in obj) {
        UILStorage.set(shader.UILPrefix + key, obj[key]);
      }
    };
    apply(_this.behavior, data.behavior);
    apply(_this.shader, data.shader);
    if (_this.customClass && _this.customClass.saveValues) {
      apply(_this.customClass.saveValues(), data.custom);
    }
    alert("Values imported. Save and refresh.");
  }
  function saveValues() {
    const name = prompt("Name of values to be saved");
    if (name === null) {
      return;
    }
    let store = (shader, to) => {
      for (let key in shader.uniforms) {
        if (shader.uniforms[key].ignoreUIL) {
          continue;
        }
        let uilValue = UILStorage.get(shader.UILPrefix + key);
        if (uilValue !== undefined) {
          to[key] = uilValue;
        }
      }
    };
    let output = {
      behavior: {},
      shader: {}
    };
    store(_this.behavior, output.behavior);
    store(_this.shader, output.shader);
    if (_this.customClass && _this.customClass.saveValues) {
      output.custom = {};
      store(_this.customClass.saveValues(), output.custom);
    }
    UILStorage.setWrite(`proton_values_${name}`, JSON.stringify(output));
  }
  function loadConfig() {
    const name = prompt("Name of configuration to be loaded");
    if (name === null) {
      return;
    }
    let toLoad = UILStorage.get(`proton_config_${name}`);
    loadBehavior(toLoad);
    loadShader(toLoad);
    alert("Loaded. Save and refresh");
  }
  function saveConfig() {
    let name = prompt("Name of configuration to be saved");
    if (name !== null) {
      UILStorage.setWrite(`proton_config_${name}`, prefix);
    }
  }
  function loadShader(toLoad) {
    let shouldNotify = !toLoad;
    if (!toLoad) {
      const name = prompt("Name of shader to be loaded");
      if (name === null) {
        return;
      }
      toLoad = UILStorage.get(`proton_config_${name}`);
    }
    let copyConfig = InputUIL.create(toLoad + "_config", null);
    _config.copyFrom(copyConfig, ["shader", "uniforms"]);
    (_config.get("uniforms") || "").split("\n").forEach(line => {
      if (!line.includes(":")) {
        return;
      }
      let name = (line = line.replace(/ /g, "")).split(":")[0];
      let shaderName = copyConfig.get("shader");
      let store = `${shaderName}/${shaderName}/${prefix}/`;
      let lookup = `${shaderName}/${shaderName}/${toLoad}/`;
      let val = UILStorage.get(lookup + name);
      if (val) {
        UILStorage.set(store + name, val);
      } else {
        val = UILStorage.get(lookup + "_tx_" + name);
        if (val) {
          UILStorage.set(store + "_tx_" + name, val);
        }
      }
    });
    if (shouldNotify) {
      alert("Loaded. Save and refresh");
    }
  }
  function loadBehavior(toLoad) {
    let shouldNotify = !toLoad;
    if (!toLoad) {
      const name = prompt("Name of behavior to be loaded");
      if (name === null) {
        return;
      }
      toLoad = UILStorage.get(`proton_config_${name}`);
    }
    let copyConfig = InputUIL.create(toLoad + "_config", null);
    _config.copyFrom(copyConfig, ["type", "particleCount", "output", "class"]);
    let copyBehavior = InputUIL.create(toLoad + "_behavior", null);
    InputUIL.create(prefix + "_behavior", null).copyFrom(copyBehavior, ["uniforms", "data", "codeCount"]);
    let data = copyBehavior.get("data") || [];
    let buniformString = copyBehavior.get("uniforms") + "\n";
    ListUIL.create(prefix + "_code", null).internalAddItems(data.length);
    data.forEach(postfix => {
      let toCode = InputUIL.create(prefix + postfix, null);
      let fromCode = InputUIL.create(toLoad + postfix, null);
      toCode.copyFrom(fromCode, ["name", "code", "uniforms", "preset"]);
      buniformString += fromCode.get("uniforms") + "\n";
    });
    buniformString.split("\n").forEach(line => {
      if (!line.includes(":")) {
        return;
      }
      let name = (line = line.replace(/ /g, "")).split(":")[0];
      let lookup = "am_ProtonAntimatter_" + toLoad;
      let store = "am_ProtonAntimatter_" + prefix;
      let val = UILStorage.get(lookup + name);
      if (val) {
        UILStorage.set(store + name, val);
      }
    });
    let className = copyConfig.get("class");
    if (className) {
      _this.customClass = _this.parent.initClass(window[className], _this, _group, _input);
      if (_this.customClass.loadConfig) {
        _this.customClass.loadConfig(toLoad, prefix);
      }
    }
    if (shouldNotify) {
      alert("Loaded. Save and refresh");
    }
  }
  function getSize() {
    if (_this.parent.data && _this.parent.data.particleCount) {
      if (typeof _this.parent.data.particleCount == "string") {
        return eval(_this.parent.data.particleCount);
      } else {
        return _this.parent.data.particleCount;
      }
    }
    let size = _config.getNumber("particleCount");
    if (isNaN(size) || size === 0) {
      try {
        size = eval(_config.get("particleCount"));
      } catch (error) {
        throw "Proton particleCount is not a number or valid test function";
      }
    }
    if (isNaN(size)) {
      throw "Proton particleCount is falsy!";
    }
    _this.particleCount = size;
    return size;
  }
  async function initCustomClass() {
    _this.shader.addUniforms({
      DPR: {
        value: World.DPR,
        ignoreUIL: true
      }
    });
    let className = _config.get("class");
    if (className) {
      _this.customClass = _this.parent.initClass(window[className], _this, _group, _input);
    }
  }
  function parseUniforms(text, predefined) {
    if (!text) {
      return {};
    }
    let split = text.split("\n");
    let output = {};
    split.forEach(line => {
      if (!(line = line.replace(/ /g, "")).length || !line.includes(":")) {
        return;
      }
      let split = line.split(":");
      let name = split[0];
      let val = split[1];
      if (val.includes("[")) {
        let array = JSON.parse(val);
        switch (array.length) {
          case 2:
            output[name] = {
              value: new Vector2().fromArray(array)
            };
            break;
          case 3:
            output[name] = {
              value: new Vector3().fromArray(array)
            };
            break;
          case 4:
            output[name] = {
              value: new Vector4().fromArray(array)
            };
            break;
          default:
            throw `Unknown uniform type ${line}`;
        }
      } else if (val.charAt(0) == "C") {
        predefined[name] = val.slice(1);
      } else if (val === "T") {
        output[name] = {
          value: null
        };
      } else if (val === "T3D") {
        output[name] = {
          value: null,
          isTexture3D: true
        };
      } else if (val === "OEST") {
        output[name] = {
          value: null,
          oes: true
        };
      } else if (val.includes(["0x", "#"])) {
        output[name] = {
          value: new Color(val)
        };
      } else {
        output[name] = {
          value: Number(val)
        };
      }
    });
    return output;
  }
  function getUniformGLSLType(obj) {
    if (typeof obj.value == "number") {
      return "float";
    } else if (obj.oes) {
      return "samplerExternalOES";
    } else if (obj.value === null) {
      if (obj.isTexture3D) {
        return "sampler3D";
      } else {
        return "sampler2D";
      }
    } else if (obj.value instanceof Texture) {
      if (obj.value.isTexture3D) {
        return "sampler3D";
      } else {
        return "sampler2D";
      }
    } else if (obj.value instanceof Vector2) {
      return "vec2";
    } else if (obj.value instanceof Vector3 || obj.value instanceof Vector3D) {
      return "vec3";
    } else if (obj.value instanceof Vector4) {
      return "vec4";
    } else if (obj.value instanceof Color) {
      return "vec3";
    } else {
      return undefined;
    }
  }
  async function initBehavior(behavior) {
    let glsl = [];
    let predefinedUniforms = {
      HZ: "float"
    };
    let input;
    if (_behaviorInput) {
      input = _behaviorInput;
    } else {
      input = InputUIL.create(prefix + "_behavior", _group);
      input.setLabel("Behavior Uniforms");
      input.addTextarea("uniforms");
      input.add("data", "hidden");
      input.add("codeCount", "hidden");
      _behaviorInput = input;
    }
    let map = {};
    let list = [];
    let count = input.getNumber("codeCount") || 0;
    let data = input.get("data") || [];
    let panel = ListUIL.create(prefix + "_code", _group);
    panel.setLabel("Behavior Code");
    panel.onAdd((name, input, index) => {
      if (!list[index]) {
        addCode();
      }
      input.group.add(list[index].group);
      list[index].mapId = name;
      map[name] = list[index];
      input.setLabel(map[name].get("name") || "Code");
    });
    panel.onRemove(name => {
      let postfix = map[name].postfix;
      list.remove(map[name]);
      data.remove(postfix);
      input.setValue("data", JSON.stringify(data));
    });
    panel.onSort(array => {
      let arr = [];
      array.forEach(name => {
        arr.push(map[name].postfix);
      });
      data = arr;
      input.setValue("data", JSON.stringify(data));
    });
    let uniforms = parseUniforms(input.get("uniforms"));
    let createCode = postfix => {
      let input = InputUIL.create(prefix + postfix, _group, true);
      input.prefix = prefix + postfix;
      input.postfix = postfix;
      input.setLabel("Editor");
      input.add("name", "hidden");
      if (Proton.ignorePresets && Proton.ignorePresets.includes(input.get("name"))) {
        return;
      }
      ProtonPresets.bind(input);
      if (input.customPresetCallback) {
        input.customPresetCallback(_this);
      }
      let code = input.get("code") || "";
      if (!input.disabled && code.length) {
        for (uniforms = Utils.mergeObject(uniforms, parseUniforms(input.get("uniforms"), predefinedUniforms)); code.includes("#test ");) {
          try {
            let test = code.split("#test ")[1];
            let name = test.split("\n")[0];
            let glsl = code.split("#test " + name + "\n")[1].split("#endtest")[0];
            if (!eval(name)) {
              code = code.replace(glsl, "");
            }
            code = code.replace("#test " + name + "\n", "");
            code = code.replace("#endtest", "");
          } catch (error) {
            throw "Error parsing test :: " + error;
          }
        }
        glsl.push(code);
      }
      list.push(input);
    };
    data.forEach(createCode);
    let addCode = _ => {
      count++;
      data.push(`code_${count}`);
      input.setValue("data", JSON.stringify(data));
      input.setValue("codeCount", count);
      createCode(`code_${count}`);
    };
    if (behavior instanceof AntimatterPass) {
      behavior.addInput("tOrigin", _antimatter.vertices);
      behavior.addInput("tAttribs", _antimatter.attribs);
      behavior.addUniforms(uniforms);
    }
    let filledRequire = [];
    let insertUniform = (code, line) => code.split("//uniforms").join(line + "\n//uniforms");
    let insertCode = (code, line) => code.split("//code").join(line + "\n//code");
    let insertRequire = (code, line) => {
      let name = line.split("require(")[1].split(")")[0];
      if (filledRequire.includes(name)) {
        return code;
      } else {
        filledRequire.push(name);
        return code.split("//require").join(Shaders.getShader(name) + "\n//require");
      }
    };
    let insertGLSL = (code, line) => {
      if (line.includes("#require")) {
        let split = line.split("\n");
        for (let l of split) {
          code = l.includes("#require") ? insertRequire(code, l) : insertCode(code, l);
        }
        return code;
      }
      return insertCode(code, line);
    };
    behavior.onCreateShader = code => {
      for (let name in uniforms) {
        code = insertUniform(code, `uniform ${getUniformGLSLType(uniforms[name])} ${name};`);
      }
      for (let name in predefinedUniforms) {
        code = insertUniform(code, `uniform ${predefinedUniforms[name]} ${name};`);
      }
      for (let str of glsl) {
        code = insertGLSL(code, str);
      }
      if (_this.tubes) {
        code = _this.tubes.overrideShader(code);
      }
      if (Renderer.type == Renderer.WEBGL2) {
        code = code.replace(/gl_FragColor/g, "FragColor");
      }
      if (code.includes("samplerExternalOES") && window.AURA && Device.system.os == "android") {
        code = "#version 300 es\n#extension GL_OES_EGL_image_external_essl3 : require\n" + code.replace("#version 300 es", "");
      }
      return code;
    };
    behavior.uniforms.uMaxCount = {
      value: _this.particleCount,
      ignoreUIL: true
    };
    ShaderUIL.add(behavior, _group).setLabel("Behavior Shader");
    behavior.uniforms.HZ = {
      value: 1
    };
    if (_config.get("FrustumCulling")) {
      _batches.setupPositionTexture(behavior.output.texture);
    }
    _this.startRender(_ => {
      behavior.uniforms.HZ.value = Render.HZ_MULTIPLIER;
    }, 10);
    ProtonPresets.onCodeEdit = rebuildShader;
  }
  async function rebuildShader() {
    let lifecycle = _config.get("type") == "lifecycle";
    let behavior = _this.initClass(AntimatterPass, "ProtonAntimatter" + (lifecycle ? "Lifecycle" : ""), {
      unique: prefix,
      customCompile: prefix + Utils.uuid()
    });
    await initBehavior(behavior);
    behavior.initialize(64);
    behavior.upload();
    _this.behavior.shader._gl &&= behavior.shader._gl;
    _this.behavior.shader._metal &&= behavior.shader._metal;
    _this.behavior.shader._gpu &&= behavior.shader._gpu;
  }
  function completeShader(shader) {
    let transparent = _input.get("transparent");
    let depthWrite = _input.get("depthWrite");
    let depthTest = _input.get("depthTest");
    let blending = _input.get("blending");
    let castShadow = _input.get("castShadow");
    let receiveShadow = _input.get("receiveShadow");
    if (typeof depthWrite == "boolean") {
      shader.depthWrite = depthWrite;
    }
    if (typeof depthTest == "boolean") {
      shader.depthTest = depthTest;
    }
    if (typeof transparent == "boolean") {
      shader.transparent = transparent;
    }
    if (typeof castShadow == "boolean") {
      _this.mesh.castShadow = castShadow;
    }
    if (typeof receiveShadow == "boolean") {
      shader.receiveShadow = receiveShadow;
    }
    if (blending) {
      shader.blending = blending;
    }
    shader.uniforms.tRandom = {
      value: _antimatter.attribs
    };
  }
  function update() {
    if (!_this.preventUpdate) {
      _antimatter.update();
    }
  }
  async function initInitialPositions() {
    let file = _config.getFilePath("initialPositions");
    if (!file) {
      return;
    }
    let isBinary = file.includes(".bin");
    if (!file.includes("assets/geometry")) {
      file = `assets/geometry/${file}`;
    }
    if (!isBinary && !file.includes(".json")) {
      file += ".json";
    }
    let url = Thread.absolutePath(Assets.getPath(file));
    let pointData = {};
    if (isBinary) {
      await GeomThread.loadDracoLib();
      let data = await Thread.shared().loadDraco({
        type: "decode",
        path: url
      });
      if (data._type) {
        pointData.positions = data.offset;
        pointData.random = data.random;
      } else {
        pointData.positions = data.offset.buffer;
        pointData.random = data.random.buffer;
      }
    } else {
      pointData = await Thread.shared().parseInstancePositions({
        url: url
      });
    }
    if (pointData.positions) {
      _this.particleCount = _size = pointData.positions.length / 3;
    }
    return pointData;
  }
  async function initAntimatter() {
    let lifecycle = _config.get("type") == "lifecycle";
    if (_config.get("enablePhysics")) {
      _config.addVector("width", [0, 128]);
      _config.addVector("height", [0, 128]);
      _config.addVector("depth", [0, 128]);
    } else {
      _config.addVector("width", [-1, 1]);
      _config.addVector("height", [-1, 1]);
      _config.addVector("depth", [-1, 1]);
    }
    let dimensions = {
      w: _config.get("width") || [-1, 1],
      h: _config.get("height") || [-1, 1],
      d: _config.get("depth") || [-1, 1],
      pot: _config.get("output") === "tubes" || _config.get("volumeShadows") === true || _config.get("output") === "isosurface"
    };
    let pointData = null;
    if (_config.get("FrustumCulling")) {
      let file = _config.getFilePath("initialPositions");
      file = Assets.getPath(file);
      if (!file) {
        return;
      }
      _batches = _this.initClass(ProtonCulling, _input, _group, file);
      await _batches.ready;
      pointData = {};
      pointData.positions = new Float32Array(_batches.pointData);
      _this.particleCount = _size = _batches.pointData.length / 3;
    } else {
      pointData = await initInitialPositions();
    }
    _antimatter = _this.initClass(Antimatter, _size, dimensions, World.RENDERER, pointData);
    if (Proton.forceCloneVertices.includes(_config.get("class"))) {
      _antimatter.cloneVertices = true;
    }
    _this.antimatter = _antimatter;
    await _antimatter.ready();
    let output = _config.get("output");
    if (output == "tubes") {
      _this.tubes = _this.initClass(ProtonTubes, _this);
    }
    if (output == "isosurface") {
      _this.surface = _this.initClass(ProtonMarchingCubes, _this);
    }
    let overrideShader;
    let wildcard = _input.get("wildcard");
    if (wildcard && wildcard.includes(".behavior")) {
      let layer = await _this.parent.getLayer(wildcard.split(".")[0]);
      await _this.wait(layer, "behavior");
      _this.behavior = layer.behavior;
    } else {
      let behavior = _this.initClass(AntimatterPass, "ProtonAntimatter" + (lifecycle ? "Lifecycle" : ""), {
        unique: prefix,
        customCompile: prefix
      });
      _this.behavior = behavior;
      initBehavior(behavior);
    }
    let shaderName = _config.get("shader");
    if (shaderName) {
      if (shaderName.includes(".shader")) {
        let layer = await _this.parent.getLayer(shaderName.split(".")[0]);
        await _this.wait(layer, "shader");
        overrideShader = layer.shader;
      } else {
        let uniforms = parseUniforms(_config.get("uniforms"));
        uniforms.unique = prefix + (_this.onGenerateUniqueShader ? _this.onGenerateUniqueShader() : "");
        _antimatter.useShader(shaderName, uniforms);
      }
    }
    _antimatter.addPass(_this.behavior);
    _this.mesh = _antimatter.getMesh();
    if (_this.onCreateMesh) {
      _this.onCreateMesh(_this.mesh);
    }
    if (!output || output == "particles") {
      _this.delayedCall(_ => {
        if (!_config.get("FrustumCulling")) {
          _this.add(_antimatter.mesh);
        }
      }, 480);
    }
    if (!Utils.query("uilOnly")) {
      _this.startRender(update, RenderManager.AFTER_LOOPS);
    }
    if (shaderName && !shaderName.includes(".shader")) {
      ShaderUIL.add(_antimatter.shader, _group).setLabel("Shader");
      completeShader(_antimatter.shader);
    }
    if (overrideShader) {
      _antimatter.overrideShader(overrideShader);
    }
    _this.shader = _antimatter.shader;
    _this.initialized = true;
    if (lifecycle) {
      _this.spawn = _this.initClass(AntimatterSpawn, _this, _group, _input);
    }
    initCustomClass();
    if (_config.get("volumeShadows")) {
      _this.initClass(ProtonVolumeShadows, _this, _group, _input);
    }
    if (_config.get("enablePhysics")) {
      _this.initClass(ProtonPhysics, _this, _group, _input);
    }
  }
  async function upload(sync = true) {
    if (_this.disabled) {
      return;
    }
    await _this.ready();
    let output = _config.get("output");
    let uploadFuncName = sync ? "uploadSync" : "upload";
    await _antimatter[uploadFuncName](!output || output === "particles");
    if (_this.spawn) {
      await _this.spawn.upload();
    }
    if (_this.tubes) {
      await _this.tubes[uploadFuncName]();
    }
  }
  this.uilInput = _input;
  this.uilGroup = _group;
  this.prefix = prefix;
  this.preventUpdate = false;
  initConfig();
  this.parseUniforms = parseUniforms;
  this.ready = function () {
    return this.wait(this, "initialized");
  };
  this.applyToInstancedGeometry = function (geometry) {
    geometry.addAttribute("lookup", new GeometryAttribute(_antimatter.getLookupArray(), 3, 1));
    geometry.addAttribute("random", new GeometryAttribute(_antimatter.getRandomArray(), 4, 1));
    geometry.maxInstancedCount = _size;
  };
  this.applyToShader = function (shader) {
    shader.addUniforms({
      tPos: _antimatter.getOutput(),
      tPrevPos: _antimatter.getPrevOutput()
    });
  };
  this.upload = function () {
    let visible;
    let count = 0;
    return async function () {
      if (count === 0) {
        visible = _this.group.visible;
        _this.group.visible = false;
        count += 1;
      }
      await upload(false);
      count -= 1;
      if (count === 0) {
        _this.group.visible = visible;
      }
    };
  }();
  this.uploadSync = async function () {
    await upload(true);
  };
  this.stopUpdating = function () {
    _this.stopRender(update, RenderManager.AFTER_LOOPS);
  };
  this.update = update;
  this.set("renderOrder", async v => {
    await _this.ready();
    await _antimatter.ready();
    _antimatter.mesh.renderOrder = v;
  });
  this.get("renderOrder", v => _antimatter.mesh.renderOrder);
}, _ => {
  Proton.forceCloneVertices = [];
  Proton.ignore = function (name) {
    Proton.ignorePresets ||= [];
    Proton.ignorePresets.push(name);
  };
  Thread.upload(function parseInstancePositions({
    url: url
  }, id) {
    get(url).then(data => {
      let result = {};
      let buffers = [];
      if (data?.positions) {
        result.positions = new Float32Array(data.positions);
        buffers.push(result.positions.buffer);
      } else if (data) {
        let bufferName = "buffer";
        let attributes = data;
        if (data.data && data.metadata?.type) {
          bufferName = "array";
          attributes = data.data.attributes;
        }
        result.positions = new Float32Array(attributes.offset[bufferName]);
        buffers.push(result.positions.buffer);
      }
      if (data?.random) {
        result.random = new Float32Array(data.random);
        buffers.push(result.random.buffer);
      } else if (data) {
        let bufferName = "buffer";
        let attributes = data;
        if (data.data && data.metadata?.type) {
          bufferName = "array";
          attributes = data.data.attributes;
        }
        if (attributes.random) {
          result.random = new Float32Array(attributes.random[bufferName]);
          buffers.push(result.random.buffer);
        }
      }
      resolve(result, id, buffers);
    });
  });
});
Class(function ProtonPresets() {
  const _this = this;
  const LIST = [{
    label: "Custom Code",
    value: "custom"
  }, {
    label: "Curl Noise",
    value: "curl"
  }, {
    label: "Sine Move",
    value: "sine"
  }, {
    label: "Plane Shape",
    value: "planeshape"
  }, {
    label: "3D Shape",
    value: "3dshape"
  }, {
    label: "Point Cloud",
    value: "pointcloud"
  }, {
    label: "Force",
    value: "force"
  }, {
    label: "Follow",
    value: "follow"
  }, {
    label: "Mouse Fluid",
    value: "fluid"
  }];
  const CALLBACKS = {
    custom: function customCode(input) {
      input.setValue("name", "Custom Code");
      input.setLabel("Custom Code");
    },
    curl: function curlNoise(input) {
      input.setValue("name", "Curl Noise");
      input.setLabel("Curl Noise");
      input.setValue("uniforms", "\n        uCurlNoiseScale: 1\n        uCurlTimeScale: 0\n        uCurlNoiseSpeed: 0\n        ");
      setPresetCodeIfRequired(input, "#require(curl.glsl)\n\nvec3 curl = curlNoise(pos * uCurlNoiseScale*0.1 + (time * uCurlTimeScale * 0.1));\npos += curl * uCurlNoiseSpeed * 0.01 * HZ;", "uCurlNoise");
    },
    sine: function sineMove(input) {
      input.setValue("name", "Sine Move");
      input.setLabel("Sine Move");
      input.setValue("uniforms", "\n        uSinSpeed: 1\n        uSinMovement: 0\n        ");
      setPresetCodeIfRequired(input, "pos = origin;\npos.x += sin(time*uSinSpeed + radians(360.0 * random.x)) * 0.03 * random.z * uSinMovement * HZ;\npos.y += sin(time*uSinSpeed + radians(360.0 * random.y)) * 0.03 * random.w * uSinMovement * HZ;\npos.z += sin(time*uSinSpeed + radians(360.0 * random.w)) * 0.03 * random.x * uSinMovement * HZ;", "uSinSpeed");
    },
    planeshape: function planeShape(input) {
      input.setValue("name", "Plane Shape");
      input.setLabel("Plane Shape");
      input.setValue("uniforms", "\n        uTakePlaneShape: 1\n        uPlaneScale: 1\n        tPlaneTexture: Csampler2D\n        ");
      setPresetCodeIfRequired(input, "vec2 planeLookup = texture2D(tPlaneTexture, uv).xy;\nvec3 plane;\nplane.x = uPlaneScale * 0.5 * range(planeLookup.x, 0.0, 1.0, -1.0, 1.0);\nplane.y = uPlaneScale * 0.5 * -range(planeLookup.y, 0.0, 1.0, -1.0, 1.0);\nif (uTakePlaneShape > 0.5) pos = plane;", "uPlaneScale");
      input.customPresetCallback = proton => {
        proton.behavior.addUniforms({
          tPlaneTexture: {
            value: null
          }
        });
      };
    },
    "3dshape": function shape3D(input) {
      input.setValue("name", "3D Shape");
      input.setLabel("3D Shape");
      input.add("geometry");
      let geometry = input.get("geometry");
      input.setValue("uniforms", "\n        tShape3D: Csampler2D\n        ");
      setPresetCodeIfRequired(input, "vec3 shape3d = texture2D(tShape3D, uv).xyz;", "tShape3D");
      input.customPresetCallback = proton => {
        let create = async g => {
          let geom = await GeomThread.loadGeometry(g);
          let distribution = await ParticleDistributor.generate(geom, proton.antimatter.particleCount);
          let attribute = new AntimatterAttribute(distribution, 3);
          proton.behavior.addInput("tShape3D", attribute);
        };
        if (geometry) {
          create(geometry);
        }
        proton.set3DShape = create;
      };
    },
    pointcloud: function pointCloud(input) {
      input.setValue("name", "Point Cloud");
      input.setLabel("Point Cloud");
      input.add("file");
      let file = input.get("file");
      input.setValue("uniforms", "\n        tPointCloud: Csampler2D\n        ");
      setPresetCodeIfRequired(input, "vec3 pointShape = texture2D(tPointCloud, uv).xyz;", "tPointCloud");
      input.customPresetCallback = proton => {
        let create = async filePath => {
          let data;
          if (typeof filePath == "string") {
            filePath += "-" + proton.antimatter.powerOf2;
            _this.cachePointCloud = _this.cachePointCloud || {};
            _this.cachePointCloud[filePath] ||= ParticleDistributor.generatePointCloud(filePath, proton.antimatter.textureSize);
            data = await _this.cachePointCloud[filePath];
          } else {
            data = filePath;
          }
          if (proton.behavior.shader.uniforms.tPointCloud) {
            proton.behavior.shader.uniforms.tPointCloud.value.destroy();
            proton.shader.uniforms.tPointColor.value.destroy();
          }
          proton.behavior.addInput("tPointCloud", data.positions);
          proton.shader.addUniforms({
            tPointColor: {
              value: data.colors
            }
          });
        };
        file ||= proton.parent.data ? proton.parent.data.pointCloudFile : undefined;
        if (file) {
          create(file);
        }
        proton.setPointCloud = create;
      };
    },
    force: function force(input) {
      input.setValue("name", "Force");
      input.setLabel("Force");
      input.setValue("uniforms", "\n        uForceDir: [0, 1, 0]\n        uForceScale: 1\n        ");
      setPresetCodeIfRequired(input, "vec3 force = normalize(uForceDir) * uForceScale * 0.1;\npos += force * HZ;", "uForceDir");
    },
    follow: function follow(input) {
      input.setValue("name", "Follow");
      input.setLabel("Follow");
      input.setValue("uniforms", "\n        uFollowPos: [0, 0, 0]\n        uFollowRadius: 2\n        uFollowLerp: 0.7\n        ");
      setPresetCodeIfRequired(input, "float speed = range(random.x, 0.0, 1.0, 0.5, 1.5);\nvec3 followPos = uFollowPos;\nfollowPos.x += range(random.y, 0.0, 1.0, -1.0, 1.0) * uFollowRadius;\nfollowPos.y += range(random.z, 0.0, 1.0, -1.0, 1.0) * uFollowRadius;\nfollowPos.z += range(random.w, 0.0, 1.0, -1.0, 1.0) * uFollowRadius;\npos += (followPos - pos) * (uFollowLerp*0.1*speed*HZ);", "followPos");
    },
    fluid: function fluid(input) {
      input.setValue("name", "Mouse Fluid");
      input.setLabel("Mouse Fluid");
      input.setValue("uniforms", "\n        uProjMatrix: Cmat4\n        uProjNormalMatrix: Cmat4\n        uModelMatrix: Cmat4\n        tFluidMask: Csampler2D\n        tFluid: Csampler2D\n        uMouseStrength: 1\n        ");
      setPresetCodeIfRequired(input, "#require(glscreenprojection.glsl)\n\nvec3 mpos = vec3(uModelMatrix * vec4(pos, 1.0));\nvec2 screenUV = getProjection(mpos, uProjMatrix);\nvec3 flow = vec3(texture2D(tFluid, screenUV).xy, 0.0);\napplyNormal(flow, uProjNormalMatrix);\npos += flow * 0.0001 * HZ * uMouseStrength * texture2D(tFluidMask, screenUV).r;", "glscreenprojection");
      let findCamera = proton => {
        let camera = World.CAMERA;
        let p = proton.group._parent;
        while (p) {
          if (p instanceof Scene && p.nuke) {
            camera = p.nuke.camera;
          }
          p = p._parent;
        }
        return camera;
      };
      input.customPresetCallback = async proton => {
        if (!("MouseFluid" in window)) {
          alert("'mousefluid' module not found. To use Mouse Fluid preset, import module, load the MouseFluid class, and add a layer named 'fluid' with customCLass FluidLayer.");
          return;
        }
        let camera = findCamera(proton);
        let projection = proton.initClass(GLScreenProjection, camera);
        projection.start();
        proton.projection = projection;
        Render.start(function camLoop() {
          if (!proton.group) {
            Render.stop(camLoop);
            return;
          }
          let newCamera = findCamera(proton);
          if (newCamera != camera) {
            camera = newCamera;
            projection.camera = camera;
          }
        }, 10);
        proton.wait("behavior").then(_ => {
          proton.behavior.addUniforms({
            uProjMatrix: projection.uniforms.projMatrix,
            uModelMatrix: projection.uniforms.modelMatrix,
            uProjNormalMatrix: projection.uniforms.normalMatrix
          });
          MouseFluid.instance().applyTo(proton.behavior);
        });
      };
    }
  };
  function setPresetCodeIfRequired(input, presetCode, keyShaderComponentString) {
    const editorCode = input.get("code");
    if (!editorCode || !editorCode.includes(keyShaderComponentString)) {
      input.setValue("code", presetCode);
    }
  }
  this.register = function (name, callback) {
    let key = name.replace(/ /g, "").toLowerCase();
    LIST.push({
      label: name,
      value: key
    });
    CALLBACKS[key] = callback;
  };
  this.bind = function (input) {
    input.add("code", "hidden");
    input.add("uniforms", "hidden");
    input.addSelect("preset", LIST);
    let callback = CALLBACKS[input.get("preset")];
    if (callback) {
      callback(input);
    }
    input.addButton("btn", {
      actions: [{
        title: "Edit Code",
        callback: _ => {
          let editor = new UILExternalEditor(input.get("name") || "Code", 300);
          editor.setCode(input.get("code"), "c");
          editor.onSave = value => {
            input.setValue("code", value);
            _this.onCodeEdit?.();
          };
          UIL.add(editor);
        }
      }],
      hideLabel: true
    });
  };
}, "static");
Class(function ProtonTubes(_proton) {
  Inherit(this, Object3D);
  const _this = this;
  var _config;
  var _segments;
  var _textureSize;
  var _count;
  var _shader;
  var _geom;
  this.padding = 1000;
  (async function () {
    (function initConfig() {
      (_config = InputUIL.create("tubes_" + _proton.prefix, _proton.uilGroup)).setLabel("Tubes");
      _config.add("segments", 5);
      _config.add("sides", 4);
      _config.add("lerp", 0.2);
      _config.add("resetDelta", 10);
      _config.onUpdate = key => {
        if (key == "lerp") {
          _proton.behavior.setUniform("uLerp", _config.getNumber("lerp"));
        }
        if (key == "resetDelta") {
          _proton.behavior.setUniform("uResetDelta", _config.getNumber("resetDelta"));
        }
      };
    })();
    await async function initBuffers() {
      let segments = _this.parent.parent.data && _this.parent.parent.data.tubeSegments ? _this.parent.parent.data.tubeSegments : _config.getNumber("segments");
      _this.padding = _segments * 2;
      let indexBuffer = await _proton.antimatter.createFloatArrayAsync(4, true);
      let count = indexBuffer.length / 4;
      for (let index = 0; index < count; index++) {
        indexBuffer[index * 4 + 0] = index % segments;
        indexBuffer[index * 4 + 1] = Math.floor(index / segments);
        indexBuffer[index * 4 + 2] = index % segments == 0 ? 1 : 0;
        indexBuffer[index * 4 + 3] = 1;
      }
      _textureSize = _proton.antimatter.textureSize;
      _segments = segments;
      _count = count / segments;
      let indices = _this.initClass(AntimatterAttribute, indexBuffer, 4);
      _proton.behavior.addInput("tIndices", indices);
      _proton.behavior.addUniforms({
        uLerp: {
          value: _config.getNumber("lerp"),
          ignoreUIL: true
        },
        uResetDelta: {
          value: _config.getNumber("resetDelta"),
          ignoreUIL: true
        },
        textureSize: {
          value: _textureSize,
          ignoreUIL: true
        },
        lineSegments: {
          value: segments,
          ignoreUIL: true
        }
      });
    }();
    await _this.wait(_proton.spawn, "lifeOutput");
    (function initGeometry() {
      let shape = require("GenerateTube")(_config.getNumber("sides"), _segments - 1, false);
      let geom = new Geometry();
      geom.addAttribute("cNumber", new GeometryAttribute(new Float32Array(_count), 1, 1));
      for (let key in shape.attributes) {
        geom.addAttribute(key, shape.attributes[key]);
      }
      for (let index = 0; index < _count; index++) {
        geom.attributes.cNumber.array[index] = index;
      }
      _geom = geom;
    })();
    (function initShader() {
      let shaderName = _proton.uilConfig.get("shader") || "";
      let modifyShader = true;
      const attr = {
        noAttributes: true,
        unique: shaderName,
        thickness: {
          type: "f",
          value: 1
        },
        textureSize: {
          type: "f",
          value: _textureSize,
          ignoreUIL: true
        },
        lineSegments: {
          type: "f",
          value: _segments,
          ignoreUIL: true
        },
        radialSegments: {
          type: "f",
          value: _config.getNumber("sides"),
          ignoreUIL: true
        },
        taper: {
          type: "f",
          value: 0
        },
        tLife: {
          type: "t",
          value: _proton.spawn.lifeOutput,
          ignoreUIL: true
        },
        tRandom: {
          type: "t",
          value: _proton.antimatter.random,
          ignoreUIL: true
        }
      };
      if (shaderName.includes("ProtonCustom")) {
        _shader = _this.initClass(Shader, shaderName, attr);
        modifyShader = false;
      } else {
        _shader = _this.initClass(shaderName && shaderName.includes("PBR") ? PBRShader : Shader, "ProtonTube", shaderName || "ProtonTube", attr);
      }
      _this.wait(_proton.shader.uniforms, "tLifeData").then(_ => {
        _shader.addUniforms({
          tLifeData: _proton.shader.uniforms.tLifeData,
          tRandom: _proton.shader.uniforms.tRandom
        });
      });
      _shader.addUniforms(_proton.parseUniforms(_proton.uilConfig.get("uniforms")));
      if (shaderName && modifyShader) {
        let vs = Shaders.getShader(shaderName + ".vs");
        if (vs && _shader.vertexShader) {
          vs = vs.split("void main() {");
          if (vs[0].includes("extrudeTube")) {
            let extrude = vs[0].split("void extrudeTube() {")[1].split("}")[0];
            vs[0] = vs[0].replace("void extrudeTube() {" + extrude + "}", "");
            _shader.vertexShader = _shader.vertexShader.replace("//neutrinovs", extrude);
          }
          let params = vs[0].split("\n");
          let main = vs[1].slice(0, vs[1].lastIndexOf("}"));
          let paramOutput = [];
          for (let line of params) {
            if (!_shader.vertexShader.includes(line) || line.trim() == "}") {
              paramOutput.push(line);
            }
          }
          _shader.vertexShader = _shader.vertexShader.replace("//neutrinoparams", paramOutput.join("\n"));
          _shader.vertexShader = _shader.vertexShader.replace("//neutrinovspost", main);
        }
        if (window[shaderName]) {
          _this.initClass(window[shaderName], _shader, _shader);
        }
      }
      ShaderUIL.add(_shader, _proton.uilGroup).setLabel("Tube Shader");
      _proton.applyToShader(_shader);
      _this.shader = _shader;
      (function completeShader(shader) {
        let transparent = _proton.uilInput.get("transparent");
        let depthWrite = _proton.uilInput.get("depthWrite");
        let depthTest = _proton.uilInput.get("depthTest");
        let blending = _proton.uilInput.get("blending");
        let castShadow = _proton.uilInput.get("castShadow");
        let receiveShadow = _proton.uilInput.get("receiveShadow");
        if (typeof depthWrite == "boolean") {
          shader.depthWrite = depthWrite;
        }
        if (typeof depthTest == "boolean") {
          shader.depthTest = depthTest;
        }
        if (typeof transparent == "boolean") {
          shader.transparent = transparent;
        }
        if (typeof castShadow == "boolean") {
          defer(_ => _this.mesh.castShadow = castShadow);
        }
        if (typeof receiveShadow == "boolean") {
          shader.receiveShadow = receiveShadow;
        }
        if (blending) {
          shader.blending = blending;
        }
      })(_shader);
    })();
    (function initMesh() {
      let mesh = new Mesh(_geom, _shader);
      mesh.frustumCulled = false;
      _this.add(mesh);
      _this.mesh = mesh;
      mesh.visible = false;
    })();
    _this.canEmit = true;
  })();
  this.overrideShader = function (code) {
    let uniforms = Shaders.getShader("ProtonTubesUniforms.fs");
    let main = Shaders.getShader("ProtonTubesMain.fs");
    let movement = (code = code.replace("//uniforms", uniforms)).split("//abovespawn")[1].split("//code")[0];
    main = main.replace("//main", movement);
    main = main.split("main() {")[1].slice(0, -1);
    return code = code.replace(movement, main);
  };
  this.release = function (pos, count = 1, radius = 0, velocity, color) {
    if (!_this.canEmit) {
      return;
    }
    let positions = [];
    let velocities = velocity ? [] : null;
    let colors = color ? [] : null;
    if (_proton.spawn.index > _proton.spawn.total - _this.padding) {
      _proton.spawn.index = -1;
    }
    for (let index = 0; index < count; index++) {
      let x = pos.x + Math.random(-1, 1, 4) * radius;
      let y = pos.y + Math.random(-1, 1, 4) * radius;
      let z = pos.z + Math.random(-1, 1, 4) * radius;
      for (let j = 0; j < _segments; j++) {
        positions.push(x, y, z);
        if (velocities) {
          velocities.push(velocity.x, velocity.y, velocity.z);
        }
        if (colors) {
          colors.push(color.r, color.g, color.b);
        }
      }
    }
    _proton.spawn.emit(positions, velocities, colors);
  };
  this.useColor = async function () {
    await this.ready();
    await _proton.spawn.useColor();
    _proton.spawn.applyToShader(_shader);
  };
  this.ready = async function () {
    await _proton.spawn.ready();
    return _this.wait("canEmit");
  };
  this.upload = async function () {
    await _this.wait("mesh");
    await _this.mesh.geometry.uploadBuffersAsync();
  };
  this.uploadSync = async function () {
    await _this.wait("mesh");
    await _this.mesh.upload();
  };
});
Class(function RenderManager() {
  Inherit(this, Component);
  const _this = this;
  var _hasGLUI;
  var _hasMetal;
  var _firingEvt;
  var _dpr = null;
  var _stringSchedules = new Map();
  var _objectSchedules = new WeakMap();
  function getSchedulesMap(evt) {
    if (typeof evt == "string") {
      return _stringSchedules;
    } else {
      return _objectSchedules;
    }
  }
  function getSchedule(evt) {
    return getSchedulesMap(evt).get(evt);
  }
  function fire(evt, data) {
    let array = getSchedule(evt);
    if (array) {
      let len = array.length;
      for (let index = 0; index < len; index++) {
        let cb = array[index];
        if (!array.markedForDeletion.has(cb)) {
          _firingEvt = evt;
          try {
            if (data) {
              cb(data);
            } else {
              cb(Render.TIME, Render.DELTA);
            }
          } catch (error) {
            let errorEvt = {
              callback: cb,
              error: error,
              preventStopRender: false
            };
            Events.emitter._fireEvent(Render.RENDER_CALLBACK_ERROR, errorEvt);
            if (!evt.preventStopRender) {
              _this.unschedule(cb, evt);
            }
          }
        }
      }
      _firingEvt = undefined;
      if (array.markedForDeletion.size) {
        array.markedForDeletion.forEach((_, cb) => {
          array.remove(cb);
        });
        array.markedForDeletion.clear();
      }
    }
  }
  function startFrame() {
    fire(_this.FRAME_BEGIN);
  }
  function resizeHandler() {
    if (_this.renderer) {
      _this.renderer.setSize(Stage.width, Stage.height);
    }
  }
  function getDPR() {
    if (window.AURA) {
      return Device.pixelRatio;
    } else if (GPU.OVERSIZED) {
      return 1;
    } else if (GPU.lt(0)) {
      return Math.min(1.3, Device.pixelRatio);
    } else if (GPU.lt(1)) {
      return Math.min(1.8, Device.pixelRatio);
    } else if (GPU.mobileLT(2)) {
      return Math.min(2, Device.pixelRatio);
    } else if (GPU.gt(4)) {
      return Math.max(1.5, Device.pixelRatio);
    } else {
      return Math.max(1.25, Device.pixelRatio);
    }
  }
  function directRenderCallback(render) {
    if (_hasGLUI && _hasMetal) {
      GLUI.renderDirect(render);
    }
  }
  this.NORMAL = "normal";
  this.MAGIC_WINDOW = "magic_window";
  this.VR = this.WEBVR = "webvr";
  this.AR = this.WEBAR = "webar";
  this.RENDER = "RenderManager_render";
  this.BEFORE_RENDER = "RenderManager_before_render";
  this.POST_RENDER = this.FRAME_END = "RenderManager_post_render";
  this.EYE_RENDER = "RenderManager_eye_render";
  this.BEFORE_OBJECT_EYE_RENDER = "RenderManager_before_object_eye_render";
  this.FRAME_BEGIN = "RenderManager_frame_begin";
  this.AFTER_LOOPS = "RenderManager_after_loops";
  this.NATIVE_FRAMERATE = "RenderManager_native_framerate";
  this.READY = "render_gl_ready";
  this.initialized = Promise.create();
  _this.events.sub(Events.RESIZE, resizeHandler);
  Render.startFrame = startFrame;
  Hydra.ready(_ => {
    _hasGLUI = !!window.GLUI;
    _hasMetal = !!window.Metal;
  });
  this.get("DPR", v => getDPR());
  this.initialize = function (type, params = {}) {
    if (_this.camera) {
      _this.camera.destroy();
    }
    if (_this.renderer) {
      _this.renderer.destroy();
    }
    if (type == _this.WEBVR || type == _this.WEBAR) {
      params.xrCompatible = true;
      params.alpha = false;
      if (window.Ares) {
        params.alpha = true;
      }
      if (window.XRDeviceManager && XRDeviceManager.antialias) {
        params.antialias = true;
      }
    }
    if (!_this.gl) {
      let camera = new PerspectiveCamera(45, Stage.width / Stage.height, 0.01, 200);
      _this.gl = function () {
        if (Device.system.browser == "safari" && Device.system.browserVersion < 13) {
          delete params.powerPreference;
        }
        if (Utils.query("compat")) {
          params.forceWebGL1 = true;
        }
        let renderer = new Renderer(params);
        renderer.setSize(Stage.width, Stage.height);
        renderer.setPixelRatio(getDPR());
        return renderer;
      }();
      _this.scene = new Scene();
      _this.nuke = _this.initClass(Nuke, Stage, Object.assign({
        renderer: _this.gl,
        scene: _this.scene,
        camera: camera,
        dpr: World.DPR
      }, params));
    }
    _dpr = _dpr || World.DPR || 1;
    switch (type) {
      case _this.WEBVR:
        _this.renderer = _this.initClass(VRRenderer, _this.gl, _this.nuke);
        _this.camera = _this.initClass(VRCamera);
        break;
      case _this.WEBAR:
        _this.renderer = _this.initClass(ARRenderer, _this.gl, _this.nuke);
        _this.camera = _this.initClass(ARCamera);
        if (window.Ares) {
          document.body.appendChild(_this.gl.domElement);
          _this.gl.domElement.style.backgroundColor = "transparent";
          document.body.style.backgroundColor = "transparent";
        }
        break;
      case _this.MAGIC_WINDOW:
        _this.renderer = _this.initClass(MagicWindowRenderer, _this.gl, _this.nuke);
        _this.camera = _this.initClass(VRCamera);
        break;
      case _this.NORMAL:
        _this.renderer = _this.initClass(RenderManagerRenderer, _this.gl, _this.nuke);
        _this.camera = _this.initClass(RenderManagerCamera);
    }
    _this.type = type;
    _this.nuke.camera = _this.camera.worldCamera;
    _this.initialized.resolve();
  };
  this.render = function (scene, camera, renderTarget, forceClear) {
    fire(_this.AFTER_LOOPS);
    if (_this.type == _this.VR) {
      fire(World.NUKE);
    }
    fire(_this.BEFORE_RENDER);
    _this.renderer.render(scene || _this.scene, _this.nuke.camera, renderTarget, forceClear, directRenderCallback);
    _this.events.fire(_this.POST_RENDER);
    fire(_this.POST_RENDER);
  };
  this.schedule = function (callback, slot) {
    let schedules = getSchedulesMap(slot);
    let array = schedules.get(slot);
    if (!array) {
      array = [];
      array.markedForDeletion = new Map();
      schedules.set(slot, array);
    }
    if (array.indexOf(callback) >= 0) {
      array.markedForDeletion.delete(callback);
    } else {
      array.push(callback);
    }
  };
  this.scheduleOne = function (callback, slot) {
    let result;
    if (typeof callback != "function") {
      slot = callback;
      result = Promise.create();
      callback = result.resolve;
    }
    let array = getSchedule(slot);
    if (array) {
      if (array.find(h => h.scheduleOneCallback === callback)) {
        return;
      }
    }
    let handler = function () {
      _this.unschedule(handler, slot);
      return callback.apply(this, arguments);
    };
    handler.scheduleOneCallback = callback;
    _this.schedule(handler, slot);
    return result;
  };
  this.unschedule = function (callback, slot) {
    const array = getSchedule(slot);
    if (!array) {
      return;
    }
    const index = array.indexOf(callback);
    if (!(index < 0)) {
      if (_firingEvt) {
        array.markedForDeletion.set(callback, true);
      } else {
        array.splice(index, 1);
      }
    }
  };
  this.setSize = function (width, height) {
    _this.events.unsub(Events.RESIZE, resizeHandler);
    _this.renderer.setSize(width, height);
  };
  this.fire = fire;
}, "static");
Class(function RenderManagerCamera() {
  Inherit(this, Component);
  const _this = this;
  this.worldCamera = window.THREE ? new THREE.PerspectiveCamera(30, Stage.width / Stage.height, 0.1, 1000) : new PerspectiveCamera(30, Stage.width / Stage.height, 0.1, 1000);
  _this.events.sub(Events.RESIZE, () => {
    _this.worldCamera.aspect = Stage.width / Stage.height;
    _this.worldCamera.updateProjectionMatrix();
  });
});
Class(function RenderManagerRenderer(_renderer, _nuke) {
  Inherit(this, Component);
  const _this = this;
  var _evt = {};
  _nuke.onBeforeProcess = _ => {
    _evt.stage = Stage;
    _evt.camera = _nuke.camera;
    _this.events.fire(RenderManager.RENDER, _evt);
  };
  this.render = function (scene, camera, _1, _2, directRender) {
    _nuke.camera = camera;
    if (_nuke) {
      _nuke.render(directRender);
    } else {
      _renderer.render(scene, camera, null, null, directRender);
    }
  };
  this.setSize = function (width, height) {
    _renderer.setSize(width, height);
  };
});
Class(function Frag3D(_name) {
  Inherit(this, Object3D);
  this.layout = this.initClass(SceneLayout, _name);
  this.uploadSync = function () {};
});
Class(function FragFXScene(_name) {
  Inherit(this, FXScene);
  const _this = this;
  this.layout = this.initClass(SceneLayout, _name);
  this.scene.add(this.layout.group);
  this.group = new Group();
  this._initFXScene = function (nuke, rtPool, options) {
    for (let key in options) {
      if (!options[key]) {
        delete options[key];
      }
    }
    if (RenderManager.type == RenderManager.WEBVR && !options.vrMode) {
      _this.onFXSceneVisibility = bool => {
        if (bool) {
          _this.group.visible = true;
          let recurse = obj => {
            if (obj.classRef?.layers) {
              for (let key in obj.classRef.layers) {
                let layer = obj.classRef.layers[key];
                if (layer.visible === true) {
                  layer.visible = false;
                  layer.visible = true;
                }
              }
            }
            obj.children.forEach(recurse);
          };
          _this.group.children.forEach(recurse);
        }
      };
      _this.vrWorldMode();
      return;
    }
    if (options.screenQuad) {
      defer(_ => {
        let shader = _this.initClass(Shader, "ScreenQuad", {
          customCompile: Utils.uuid(),
          depthWrite: false,
          tMap: {
            value: _this.rt
          }
        });
        let mesh = new Mesh(World.QUAD, shader);
        mesh.frustumCulled = false;
        mesh.renderOrder = -1;
        _this.group.add(mesh);
      });
    }
    if (rtPool) {
      _this.create(nuke, rtPool(), options);
    } else {
      _this.create(nuke, options);
    }
  };
  this.uploadSync = function () {
    return Initializer3D.uploadAll(_this.layout);
  };
});
Class(function SceneLayout(_name, _options = {}) {
  Inherit(this, Object3D);
  const _this = this;
  var _dataStore;
  var _data;
  var _timeline;
  var _breakpoint;
  var _stateData;
  var _gizmo;
  const ZERO = new Vector3();
  var _initializers = [];
  var _promises = [];
  var _breakpoints = [];
  var _folders = {};
  var _groups = {};
  var _custom = {};
  var _meshes = {};
  var _exists = {};
  var _layers = {};
  var _uil = UIL.sidebar;
  var _graph;
  var _config;
  var _groupIndex = 0;
  var _groupsSynced = Promise.create();
  function initialize(promise) {
    _promises.push(promise);
  }
  function initGizmo() {
    if (!_options.noGizmo && !Utils.query("nogizmo") && RenderManager.type == RenderManager.NORMAL) {
      _gizmo = _this.initClass(SceneLayoutGizmo);
    }
  }
  function createFolder(name) {
    let folder = new UILFolder(`sl_${_name}_${name}`, {
      label: name,
      closed: true
    });
    folder.hide();
    _folders[`sl_${_name}_${name}`] = folder;
    return folder;
  }
  async function initConfig() {
    let input = InputUIL.create(`CONFIG_sl_${_name}`, _uil);
    input.add("Animation");
    input.add("Layout");
    input.add("Cinema Config");
    if (_graph) {
      _graph.addSpecial("Config", `Config (${_name})`, "Config");
    }
    input.setLabel("Config");
    let animation = input.get("Animation");
    let layout = input.get("Layout");
    if (animation) {
      await ready();
      _groupsSynced.then(async () => {
        animation = animation.replace(/^\//g, "");
        _this.animation = _this.initClass(HierarchyAnimation, animation, linkObjects);
        if (_timeline) {
          _this.startRender(_ => {
            _this.animation.elapsed = _timeline.elapsed;
            _this.animation.update();
          });
        } else if (_uil) {
          let range = new UILControlRange("Animation", {
            min: 0,
            max: 1,
            step: 0.001
          });
          range.onChange(val => {
            _this.animation.elapsed = val;
            _this.animation.update();
          });
          _uil.add(range);
        }
        await _this.animation.ready();
        _this.animation.update();
      });
    }
    if (layout) {
      await ready();
      _this.layout = _this.initClass(HierarchyLayout, layout, linkObjects);
      await _this.layout.ready();
    }
    _config = input;
    await defer();
    _this.configured = true;
  }
  async function linkObjects(data) {
    let array = [];
    for (let index = 0; index < data.length; index++) {
      let name = data[index].name;
      let exists = _this.exists(name);
      if (!exists && name.toLowerCase() != "null") {
        console.warn(`linkAnimation :: ${name} does not exist`);
      }
      let group = new Group();
      let mesh = exists ? await _this.getLayer(name) : null;
      if (mesh) {
        if (_this.layout && mesh instanceof Mesh) {
          mesh._parent.add(group);
          group.add(mesh);
        } else {
          group = mesh.group || mesh;
        }
      }
      group.name = name;
      array.push(group);
    }
    return array;
  }
  async function initGraph() {
    if (_options.noGraph || !window.UILGraph || SceneLayout.noGraph) {
      _uil = null;
      _groupsSynced.resolve();
      return;
    }
    if (_graph = UILGraph.instance().getGraph(_name, _this)) {
      UIL.sidebar.element.show();
      await _this.ready();
      _graph.syncVisibility(_layers);
      _graph.syncGroupNames(_groups, _folders);
      _groupsSynced.resolve();
      if (Global.PLAYGROUND && Utils.getConstructorName(_this.parent) == Global.PLAYGROUND) {
        _graph.open();
      }
    } else {
      _groupsSynced.resolve();
    }
  }
  function ssReflectionsEnabled() {
    if (_this.cachedSSReflections !== undefined) {
      return _this.cachedSSReflections;
    }
    let p = _this;
    let has = false;
    while (p) {
      if (p.ssgiEnabled) {
        has = true;
      }
      p = p.parent;
    }
    _this.cachedSSReflections = has;
    return has;
  }
  function generateScreenSpaceReflectionsPanel(shader) {
    let texturePath = "assets/images/_scenelayout/mask.jpg";
    shader.addUniforms({
      tReflectivity: {
        value: Utils3D.getTexture(texturePath)
      },
      tRoughness: {
        value: Utils3D.getTexture(texturePath)
      },
      ssReflectivity: {
        value: 1
      },
      ssIORrefl: {
        value: 1
      },
      ssRougness: {
        value: 0
      },
      ssgiIntensity: {
        value: 1
      }
    });
  }
  function initParams() {
    if (_options.rootPath) {
      if (_options.rootPath.charAt(_options.rootPath.length - 1) != "/") {
        _options.rootPath += "/";
      }
    } else {
      _options.rootPath = "";
    }
    _this.timeline = _timeline = _options.timeline;
    if (_timeline && (_timeline.add({
      v: 0
    }, {
      v: 1
    }, 100, "linear"), _uil)) {
      let range = new UILControlRange("Timeline", {
        min: 0,
        max: 1,
        step: 0.001
      });
      range.onChange(val => {
        _timeline.elapsed = val;
        _timeline.update();
      });
      _uil.add(range);
      range.hide();
      if (_graph) {
        _graph.addSpecial("Timeline", "Timeline");
      }
    }
    _this.baseRenderOrder = _options.baseRenderOrder || 0;
    _this.data = _options.data;
    _breakpoint = _options.breakpoint || SceneLayout.breakpoint;
    if (_options.breakpoint) {
      _this.localBreakpoint = true;
    }
    if (_options.uil) {
      _uil = _options.uil;
    }
  }
  async function initData() {
    await UILStorage.ready();
    _dataStore = InputUIL.create(`scenelayout_${_name}`, null);
    if ((_data = JSON.parse(_dataStore.get("data") || "{}")).layers === undefined) {
      _data.layers = -1;
    }
    _stateData = await UILGroupBridge.createSceneLayout(_name, _this);
    if (_options.perFrame) {
      if (_data.layers > 0) {
        createLayers();
      } else {
        _this.loaded = true;
      }
    } else {
      for (let index = 0, c = _data.layers + 1; index < c; index++) {
        initialize(createLayer(index));
      }
      _this.loaded = true;
    }
  }
  function createShader(shaderName, input, params = {}) {
    let shader;
    try {
      shader = _this.initClass(Shader, shaderName, {
        unique: `Element_${input.id}_${_name}`,
        ...params
      });
    } catch (error) {
      if (shaderName === "SceneLayout") {
        throw error;
      }
      console.error(error, ", replacing with default UV tile.");
      return createShader("SceneLayout", input, params);
    }
    if (shaderName === "SceneLayout" || !window[shaderName]) {
      let texturePath = input.getImage("texture");
      if (texturePath) {
        if (!texturePath.includes("assets/images")) {
          texturePath = _options.rootPath + texturePath;
        }
      } else {
        texturePath = "assets/images/_scenelayout/uv.jpg";
      }
      shader.addUniforms({
        tMap: {
          value: Utils3D.getTexture(texturePath)
        },
        uAlpha: {
          value: 1
        }
      });
    }
    return shader;
  }
  function createLayers() {
    let index = 0;
    let renderWorker = new Render.Worker(function () {
      initialize(createLayer(index));
      if (index++ == _data.layers) {
        renderWorker.stop();
        _this.loaded = true;
      }
    }, _options.perFrame);
  }
  function getGroup(name, index) {
    if (!name) {
      return _this.group;
    }
    if (name == _name) {
      return _this.group;
    }
    if (!_groups[name]) {
      let uilGroup = _uil ? createFolder(name) : null;
      if (uilGroup) {
        uilGroup.setLabel(`${name} (Group)`);
        _uil.add(uilGroup);
        if (_graph) {
          _graph.addGroup(uilGroup.id, name);
        }
      }
      let config = InputUIL.create(`GROUP_${_name}_${name}`, uilGroup);
      config.setLabel("Parameters");
      config.addToggle("occlusionCulling");
      if (_timeline) {
        config.add("tween");
      }
      config.addToggle("billboard");
      config.add("breakpoints");
      config.add("name", "hidden");
      let breakpoints = config.get("breakpoints");
      breakpoints &&= breakpoints.replace(/ /g, "").split(",");
      let breakpoint = breakpoints && _breakpoint ? "-" + _breakpoint : "";
      if (breakpoint.charAt(breakpoint.length - 1) == "-") {
        breakpoint = "";
      }
      let group = new Group();
      group.name = name;
      _groups[name] = group;
      _layers[name] = group;
      _exists[name] = "group";
      group.prefix = `${name}_${_name}${breakpoint}`;
      let meshUIL = MeshUIL.add(group, uilGroup);
      meshUIL.setLabel("Mesh");
      _this.add(group);
      if (UIL.global) {
        group._meshUIL = meshUIL;
      }
      if (uilGroup) {
        uilGroup.params = config;
      }
      if (breakpoints) {
        _breakpoints.push(group);
      }
      if (config.get("billboard")) {
        updateBillboard(true, mesh);
      }
      let occlusionCulling = config.get("occlusionCulling");
      if (typeof occlusionCulling == "boolean" && occlusionCulling) {
        _groups[name].generateOcclusionMesh();
      }
      let appState = _stateData.getGroup(index || _groupIndex);
      if (!appState) {
        appState = _stateData.syncGroup(index || _groupIndex, name);
        _this.flag("needsGroupFixing", true);
      }
      if (_this.flag("needsGroupFixing")) {
        group.fixStateBinding = appState.id;
      }
      appState.scene = _name;
      _this.bindState(appState, "name", name => {
        _groups[name] = group;
        _layers[name] = group;
        _exists[name] = "group";
        for (let key in _layers) {
          if (key != name && _layers[key] == _layers[name]) {
            delete _layers[key];
            delete _exists[key];
            delete _groups[key];
          }
        }
      });
      _this.bindState(appState, "visible", bool => {
        group.visible = bool;
      });
      _this.bindState(appState, "deleted", bool => {
        if (bool) {
          delete _groups[name];
          delete _layers[name];
          delete _exists[name];
          group._parent.remove(group);
        }
      });
      appState.slGroup = group;
    }
    if (index === undefined) {
      _data.groups = _groupIndex;
      _groupIndex++;
      _dataStore.setValue("data", JSON.stringify(_data));
    }
    if (_this.flag("needsGroupFixing")) {
      Utils.debounce(healGroups, 100);
    }
    return _groups[name];
  }
  function healGroups() {
    _stateData.healGroups(_groupIndex);
  }
  async function createLayer(index, groupName, returnName) {
    let created = false;
    let input;
    let id = typeof index == "number" ? index : ++_data.layers;
    let graphGroupName = groupName;
    if (graphGroupName) {
      let nameLabel = UILStorage.get(`INPUT_GROUP_${_name}_${groupName}_name`);
      if (nameLabel) {
        groupName = nameLabel;
      }
    }
    let appState = _stateData.layers[id];
    if (appState?.deleted) {
      return;
    }
    if (_this.preventLayerCreation && _this.preventLayerCreation(UILStorage.get(`INPUT_Config_${id}_${_name}_name`))) {
      return;
    }
    let group = _uil ? createFolder(id) : null;
    let shader;
    let mesh;
    if (appState) {
      _this.bindState(appState, "visible", bool => {
        if (mesh) {
          mesh.visible = bool;
        }
      });
      _this.bindState(appState, "parent", async parentName => {
        let parent;
        await _this.wait(_ => !!mesh);
        if (parentName?.includes?.("group")) {
          parent = Number(parentName.split("group_")[1]);
        }
        if (parentName == null) {
          _this.group.add(mesh);
          mesh.position.y += 1;
          mesh.position.y -= 1;
          return;
        }
        if (parentName.includes("_env_")) {
          let groupName = parentName.split("_env_")[1];
          _groups[groupName].add(mesh);
          mesh.position.y += 1;
          mesh.position.y -= 1;
          return;
        }
        if (parentName.startsWith("sl_")) {
          let groupName = parentName.split("_").pop();
          if (isNaN(groupName)) {
            _groups[groupName].add(mesh);
            mesh.position.y += 1;
            mesh.position.y -= 1;
            return;
          }
        }
        if (parent > -1) {
          let obj = _stateData.getGroup(parent);
          if (obj?.slGroup) {
            obj.slGroup.add(mesh);
          }
          mesh.position.y += 1;
          mesh.position.y -= 1;
        } else {
          _this.group.add(mesh);
        }
      });
    }
    if (Hydra.LOCAL) {
      _this.delayedCall(_ => {
        if (!created) {
          console.error(`SceneLayout :: 5 second timer expired creating ${_name} ${input.get("name")}`);
        }
      }, 5000);
    }
    input = InputUIL.create(`Config_${id}_${_name}`, group);
    input.setLabel("Parameters");
    input.add("name", "hidden").add("sortIndex", "hidden").addFile("geometry", {
      relative: "assets/geometry"
    }).addToggle("visible", true).addToggle("transparent").addToggle("depthWrite", true).addToggle("depthTest", true).addToggle("occlusionCulling", false).addToggle("castShadow").addToggle("receiveShadow").addToggle("receiveLight").addToggle("billboard").addToggle("animates", true).add("shader").add("custom", null, "customClass").add("script", null, "scriptClass").add("wildcard").add("renderOrder", "hidden").add("group", "hidden").add("breakpoints").addSelect("side", [{
      label: "Front Side",
      value: "shader_front_side"
    }, {
      label: "Back Side",
      value: "shader_back_side"
    }, {
      label: "Double Side",
      value: "shader_double_side"
    }, {
      label: "Double Side Transparent",
      value: "shader_double_side_trasparency"
    }]).addSelect("blending", [{
      label: "Normal",
      value: "shader_normal_blending"
    }, {
      label: "Additive",
      value: "shader_additive_blending"
    }, {
      label: "Premultiplied Alpha",
      value: "shader_premultiplied_alpha_blending"
    }]);
    if (window.FX.ScreenSpaceRaytracer) {
      input.addToggle("ssgi");
    }
    input.name = _name;
    input.prefix = `Element_${id}_${_name}`;
    input.id = id;
    if (group) {
      group.params = input;
    }
    if (_timeline) {
      input.addToggle("tween");
    }
    if (_options.physics) {
      input.addToggle("physics");
      input.add("physicsCode");
      input.addFile("physicsBounds", {
        relative: "assets/geometry"
      });
    }
    let name = input.get("name") || id;
    let shaderName = input.get("shader") || "SceneLayout";
    let geomPath = input.getFilePath("geometry");
    let visible = input.get("visible");
    let transparent = input.get("transparent");
    let depthWrite = input.get("depthWrite");
    let depthTest = input.get("depthTest");
    let occlusionCulling = input.get("occlusionCulling");
    let billboard = input.get("billboard");
    let animates = input.get("animates");
    let doTween = input.get("tween");
    let renderOrder = input.getNumber("renderOrder");
    let blending = input.get("blending");
    let side = input.get("side");
    let physics = input.get("physics");
    let castShadow = input.get("castShadow");
    let receiveShadow = input.get("receiveShadow");
    let receiveLight = input.get("receiveLight");
    let ssReflections = input.get("ssgi");
    if (ssReflections && !ssReflectionsEnabled()) {
      ssReflections = false;
    }
    if (appState) {
      appState.scene = _name;
      _this.bindState(appState, "sortIndex", async index => {
        if (!mesh) {
          await _this.wait(_ => mesh);
        }
        if (appState.parent) {
          let [fraction, groupSortIndex] = await _stateData.calculateRenderFraction(id);
          let renderOrder = _this.baseRenderOrder + groupSortIndex + fraction;
          input.setValue("renderOrder", renderOrder - _this.baseRenderOrder);
          mesh.renderOrder = renderOrder;
          if (mesh.classRef?.setRenderOrder) {
            mesh.classRef.setRenderOrder(renderOrder);
          }
        } else {
          let renderOrder = _this.baseRenderOrder + index;
          input.setValue("renderOrder", renderOrder - _this.baseRenderOrder);
          input.setValue("sortIndex", index);
          mesh.renderOrder = renderOrder;
          if (mesh.classRef?.setRenderOrder) {
            mesh.classRef.setRenderOrder(renderOrder);
          }
        }
      });
    }
    let breakpoints = input.get("breakpoints");
    breakpoints &&= breakpoints.replace(/ /g, "").split(",");
    let breakpoint = breakpoints && _breakpoint ? "-" + _breakpoint : "";
    if (breakpoint.charAt(breakpoint.length - 1) == "-") {
      breakpoint = "";
    }
    if (name && group) {
      group.setLabel(name);
    }
    if (groupName) {
      input.setValue("group", groupName);
    }
    let groupParent = getGroup(input.get("group"));
    if (group) {
      let groupName = input.get("group");
      let groupId = groupName ? `sl_${_name}_${graphGroupName || groupName}` : undefined;
      if (_graph) {
        _graph.addLayer(group.id, name || id + "", groupId);
      }
    }
    if (_uil) {
      _uil.add(group);
    }
    if (name == "ignore") {
      return created = true;
    }
    let customClass = input.get("custom") || input.get("customClass");
    let scriptClass = input.get("script") || input.get("scriptClass");
    let customCompile;
    if (shaderName.includes("|")) {
      [shaderName, customCompile] = shaderName.split("|");
    }
    _exists[name] = customClass ? "custom" : "mesh";
    if (customClass) {
      if (customClass === _this.parent.constructor.name) {
        return console.warn(`Tried to recursively initialize ${customClass}`);
      }
      if (!window[customClass]) {
        return console.warn(`Tried to initialize ${customClass} but it doesn't  exist!`);
      }
      let obj = _this.initClass(window[customClass], input, group, id, null);
      mesh = obj.group;
      obj.wildcard = input.get("wildcard");
      obj.animates = input.get("animates");
      if (typeof visible == "boolean" && mesh) {
        mesh.visible = visible;
      }
      _custom[name] = obj;
      _layers[name] = obj;
      if (appState) {
        _this.bindState(appState, "name", name => {
          _layers[name] = obj;
          _exists[name] = "custom";
          for (let key in _layers) {
            if (key != name && _layers[key] == _layers[name]) {
              delete _layers[key];
              delete _exists[key];
            }
          }
        });
      }
      if (_this.onCreateLayer) {
        let capture = cb => {
          _this.delayedCall(_ => cb(obj, name), 32);
          return true;
        };
        if (_this.onCreateLayer(name, group, capture) === true) {
          return;
        }
      }
      if (obj.group) {
        groupParent.add(obj.group);
        if (groupParent && groupParent.fixStateBinding) {
          appState.parent = groupParent.fixStateBinding;
        }
      }
      obj.renderOrder = _this.baseRenderOrder + renderOrder;
      if (mesh) {
        let meshUIL;
        if (!obj.camera) {
          mesh.prefix = `Element_${id}_${_name}${breakpoint}`;
          meshUIL = MeshUIL.add(mesh, group);
          meshUIL.setLabel("Mesh");
          if (UIL.global) {
            mesh._meshUIL = meshUIL;
          }
        }
        if (breakpoints) {
          _breakpoints.push(mesh);
        }
        if (scriptClass && visible !== false) {
          if (scriptClass.includes(",")) {
            scriptClass = scriptClass.replace(/ /g, "").split(",");
            scriptClass.forEach(script => {
              if (window[script]) {
                mesh.scriptClass = mesh.scriptClass || [];
                mesh.scriptClass.push(_this.initClass(window[script], mesh, shader, group, input));
              } else {
                console.warn(`scriptClass ${script} not found`);
              }
            });
          } else if (window[scriptClass]) {
            mesh.scriptClass = _this.initClass(window[scriptClass], mesh, shader, group, input);
          } else {
            console.warn(`scriptClass ${scriptClass} not found`);
          }
        }
        if (UIL.global) {
          mesh._sceneLayout = input._sceneLayout = {
            meshUIL: meshUIL,
            mesh: mesh,
            shader: shader,
            name: name,
            input: input
          };
        }
      }
      created = true;
      return input;
    }
    if (_this.onCreateLayer) {
      let capture = cb => {
        let mesh = new Group();
        mesh.prefix = `Element_${id}_${_name}${breakpoint}`;
        MeshUIL.add(mesh, group);
        _meshes[name] = mesh;
        _layers[name] = mesh;
        _this.delayedCall(_ => cb(mesh, name), 32);
        created = true;
        return true;
      };
      if (_this.onCreateLayer(name, group, capture) === true) {
        return created = true;
      }
    }
    let geom = World.PLANE;
    if (geomPath && geomPath.includes(["World", "SceneLayout"])) {
      geom = eval(geomPath);
      geomPath = null;
    }
    if (shaderName.includes(".shader")) {
      shader = await resolveShaderRef(shaderName, name);
      if (!shader) {
        shaderName = "SceneLayout";
      }
    }
    if (!shader) {
      if (shaderName.includes("PBR")) {
        shader = _this.initClass(PBRShader, shaderName, {
          unique: `Element_${id}_${_name}`
        });
      } else {
        shader = createShader(shaderName, input, {
          customCompile: customCompile,
          ssReflections: ssReflections
        });
        defer(_ => {
          for (let key in shader.uniforms) {
            let uniform = shader.uniforms[key];
            if (uniform && uniform.value instanceof Texture) {
              initialize(uniform.value.promise);
            }
          }
        });
      }
    }
    if (typeof depthWrite == "boolean") {
      shader.depthWrite = depthWrite;
    }
    if (typeof depthTest == "boolean") {
      shader.depthTest = depthTest;
    }
    if (typeof transparent == "boolean") {
      shader.transparent = transparent;
    }
    if (ssReflections) {
      generateScreenSpaceReflectionsPanel(shader);
    }
    if (_this.onCreateGeometry) {
      geomPath = _this.onCreateGeometry(geomPath, input.get("wildcard"));
    }
    let gltfNodes = null;
    if (geomPath) {
      if (String(geomPath).indexOf(".glb") > 0 || String(geomPath).indexOf(".gltf") > 0) {
        let loader = new GLTFLoader();
        gltfNodes = await loader.parse(geomPath, _this, name);
        geom = new PlaneGeometry(0, 0);
      } else {
        geom = await GeomThread.loadGeometry(geomPath);
      }
    }
    mesh = new Mesh(geom, shader);
    if (typeof occlusionCulling == "boolean") {
      mesh.occlusionCulled = occlusionCulling;
    }
    if (gltfNodes) {
      for (let index = 0; index < gltfNodes.length; index++) {
        mesh.add(gltfNodes[index]);
      }
    }
    if (typeof _options.frustumCulled == "boolean") {
      mesh.frustumCulled = _options.frustumCulled;
    }
    if (typeof visible == "boolean") {
      mesh.visible = visible;
    }
    groupParent.add(mesh);
    if (groupParent.fixStateBinding) {
      appState.parent = groupParent.fixStateBinding;
    }
    mesh.prefix = `Element_${id}_${_name}${breakpoint}`;
    mesh.uilName = name;
    mesh.uilGroup = group;
    mesh.uilGraph = _graph;
    mesh.wildcard = input.get("wildcard");
    mesh.animates = input.get("animates");
    let meshUIL = MeshUIL.add(mesh, group);
    meshUIL.setLabel("Mesh");
    if (UIL.global) {
      mesh._meshUIL = meshUIL;
    }
    if (physics) {
      let path = input.getFilePath("physicsBounds");
      let obj;
      if (path) {
        const shapes = await PhysicsBounds.parsePhysicsBoundsShapes(Assets.getPath(path));
        if (shapes) {
          obj = Physics.instance().createFromShapes(shapes, {}, mesh);
        }
      }
      obj ||= Physics.instance().create(mesh);
      obj.prefix = `Physics_${id}_${_name}`;
      PhysicsUIL.add(obj, group).setLabel("Physics");
      let physicsCodeClassName = input.get("physicsCode");
      let physicsCodeClass;
      if (physicsCodeClassName) {
        physicsCodeClass = window[physicsCodeClassName];
        if (!physicsCodeClass) {
          console.warn(`physicsCode class ${physicsCodeClassName} not found`);
        }
      }
      if (physicsCodeClass) {
        _this.initClass(physicsCodeClass, obj, mesh, group, input);
      }
    }
    _meshes[name] = mesh;
    _layers[name] = mesh;
    if (appState) {
      _this.bindState(appState, "name", name => {
        _layers[name] = mesh;
        _exists[name] = customClass ? "custom" : mesh;
        for (let key in _layers) {
          if (key != name && _layers[key] == _layers[name]) {
            delete _layers[key];
            delete _exists[key];
          }
        }
      });
    }
    if (breakpoints) {
      _breakpoints.push(mesh);
    }
    mesh.renderOrder = _this.baseRenderOrder + (renderOrder || 0);
    if (billboard) {
      updateBillboard(true, mesh);
    }
    if (shaderName != "SceneLayout" && window[shaderName]) {
      mesh.shaderClass = _this.initClass(window[shaderName], mesh, shader, group, input);
    }
    if (!shader._copied && (shader === mesh.shader || !!shaderName.includes("PBR"))) {
      ShaderUIL.add(shader, group).setLabel("Shader");
    }
    if (shader._copied && shader._copied.shaderClass && shader._copied.shaderClass.applyClone) {
      shader._copied.shaderClass.applyClone(mesh);
    }
    if (typeof index != "number") {
      _dataStore.setValue("data", JSON.stringify(_data));
    }
    if (blending) {
      shader.blending = blending;
    }
    if (side) {
      shader.side = side;
    }
    if (castShadow) {
      mesh.castShadow = castShadow;
    }
    receiveShadow = receiveShadow || Shader.shouldReceiveShadow(shader);
    if (receiveShadow) {
      shader.receiveShadow = receiveShadow;
    }
    if (receiveLight) {
      shader.receiveLight = receiveLight;
    }
    if (scriptClass) {
      if (scriptClass.includes(",")) {
        scriptClass = scriptClass.replace(/ /g, "").split(",");
        scriptClass.forEach(script => {
          if (window[script]) {
            mesh.scriptClass = mesh.scriptClass || [];
            mesh.scriptClass.push(_this.initClass(window[script], mesh, shader, group, input));
          } else {
            console.warn(`scriptClass ${script} not found`);
          }
        });
      } else if (window[scriptClass]) {
        mesh.scriptClass = _this.initClass(window[scriptClass], mesh, shader, group, input);
      } else {
        console.warn(`scriptClass ${scriptClass} not found`);
      }
    }
    input.onUpdate = key => {
      switch (key) {
        case "name":
          break;
        case "visible":
          mesh.visible = input.get(key);
          break;
        case "renderOrder":
          mesh.renderOrder = _this.baseRenderOrder + input.getNumber(key);
          break;
        case "transparent":
          shader.transparent = input.get(key);
          break;
        case "depthWrite":
          shader.depthWrite = input.get(key);
          break;
        case "depthTest":
          shader.depthTest = input.get(key);
          break;
        case "side":
          shader.side = input.get(key);
          break;
        case "blending":
          shader.blending = input.get(key);
          break;
        case "geometry":
          updateGeometry(input.getFilePath(key), mesh);
          break;
        case "shader":
          updateShader(input.get(key), mesh, group, input);
          break;
        case "scriptClass":
          updateScriptClass(input.get(key), mesh, group, input);
          break;
        case "receiveShadow":
          updateShadow(input.get(key), mesh);
          break;
        case "receiveLight":
          updateLighting(input.get(key), mesh);
          break;
        case "billboard":
          updateBillboard(input.get(key), mesh);
      }
      if (UIL.global) {
        World.SCENE.displayNeedsUpdate = true;
        if (window?.view?.scene) {
          view.scene.displayNeedsUpdate = true;
        }
      }
    };
    if (Hydra.LOCAL && Global.PLAYGROUND) {
      _this.events.sub(SceneLayout.HOTLOAD_GEOMETRY, ({
        file: file
      }) => {
        if (mesh.geometry?._src?.includes(file)) {
          updateGeometry(file, mesh);
        }
      });
      const scriptClassNeedsUpdate = (inst, file) => {
        inst.__cacheName ||= Utils.getConstructorName(inst);
        return !!file.includes(inst.__cacheName) && inst.__cacheName;
      };
      _this.events.sub(SceneLayout.HOTLOAD_SCRIPT, ({
        file: file
      }) => {
        if (file.includes(mesh.shader?.vsName)) {
          shader.hotReloading = true;
          if (shaderName !== "SceneLayout" && window[shaderName]) {
            mesh.shaderClass = _this.initClass(window[shaderName], mesh, shader, group, input);
          }
          group.remove(shader.UILPrefix);
          delete ShaderUIL.exists[shader.UILPrefix];
          ShaderUIL.add(shader, group).setLabel("Shader");
          shader.hotReloading = false;
        }
        if (mesh.scriptClass) {
          if (Array.isArray(mesh.scriptClass)) {
            mesh.scriptClass.every((inst, index) => {
              let name = scriptClassNeedsUpdate(inst, file);
              return !name || (mesh.scriptClass.remove(inst), updateScriptClass(name, mesh, group, input), false);
            });
          } else {
            let name = scriptClassNeedsUpdate(mesh.scriptClass, file);
            if (name) {
              updateScriptClass(name, mesh, group, input);
            }
          }
        }
      });
    }
    if (UIL.global) {
      mesh._sceneLayout = input._sceneLayout = {
        meshUIL: meshUIL,
        mesh: mesh,
        input: input,
        name: name,
        get shaderUIL() {
          return this.mesh.shader.shaderUIL;
        }
      };
    }
    created = true;
    if (returnName) {
      return name;
    } else {
      return input;
    }
  }
  async function updateGeometry(geomPath, mesh) {
    let geom = World.PLANE;
    if (geomPath && geomPath.includes(["World", "SceneLayout"])) {
      geom = eval(geomPath);
      geomPath = null;
    } else if (geomPath) {
      geom = await GeomThread.loadGeometry(geomPath + "?" + Utils.timestamp());
    }
    mesh.geometry = geom;
  }
  async function resolveShaderRef(shaderName, layerName) {
    let shaderLayer = shaderName.split(".shader")[0];
    let promise = _this.getLayer(shaderLayer);
    if (Hydra.LOCAL) {
      promise = Promise.race([promise, (async () => {
        await _this.loadedAllLayers();
      })()]);
    }
    let layer = await promise;
    if (layer) {
      let shader = layer.shader;
      shader._copied = layer;
      return shader;
    }
    if (Hydra.LOCAL) {
      console.error(`Couldn’t find shader “${shaderName}” for layer “${layerName}” in SceneLayout “${_name}”, because layer “${shaderLayer}” doesn't exist`);
    }
  }
  async function updateShader(shaderName = "", mesh, group, input) {
    let shader;
    if (shaderName.includes(".shader")) {
      shader = await resolveShaderRef(shaderName, mesh.uilName);
      if (!shader) {
        shaderName = "SceneLayout";
      }
    }
    shader ||= shaderName.includes("PBR") ? _this.initClass(PBRShader, shaderName, {
      unique: `Element_${input.id}_${_name}`
    }) : createShader(shaderName, input);
    group.remove(mesh.shader.UILPrefix);
    for (let key in mesh.shader.uniforms) {
      if (mesh.shader.uniforms[key].type === "t") {
        try {
          mesh.shader.shaderUIL.copyTexture(key, shader);
        } catch (error) {
          console.error(error);
        }
      }
    }
    mesh.shader = shader;
    if (shaderName !== "SceneLayout" && window[shaderName]) {
      mesh.shaderClass = _this.initClass(window[shaderName], mesh, shader, group, input);
    }
    ShaderUIL.add(shader, group).setLabel("Shader");
  }
  function updateLighting(bool, mesh) {
    mesh.shader.customCompile = Utils.uuid();
    mesh.shader.receiveLight = bool;
    mesh.shader.resetProgram();
    mesh.shader.upload();
  }
  function updateShadow(bool, mesh) {
    mesh.shader.customCompile = Utils.uuid();
    mesh.shader.receiveShadow = bool;
    mesh.shader.resetProgram();
    mesh.shader.upload();
  }
  function updateBillboard(bool, mesh) {
    if (bool) {
      mesh._billboardLoop = _ => Utils3D.billboard(mesh);
      _this.startRender(mesh._billboardLoop);
    } else {
      mesh.rotation.set(0, 0, 0);
      _this.stopRender(mesh._billboardLoop);
    }
  }
  function updateScriptClass(scriptClass, mesh, group, input) {
    if (scriptClass) {
      if (scriptClass.includes(",")) {
        (scriptClass = scriptClass.replace(/ /g, "").split(",")).forEach(script => {
          if (window[script]) {
            mesh.scriptClass = mesh.scriptClass || [];
            mesh.scriptClass.push(_this.initClass(window[script], mesh, mesh.shader, group, input));
          } else {
            console.warn(`scriptClass ${script} not found`);
          }
        });
      } else if (window[scriptClass]) {
        mesh.scriptClass = _this.initClass(window[scriptClass], mesh, mesh.shader, group, input);
      } else {
        console.warn(`scriptClass ${scriptClass} not found`);
      }
    }
  }
  function addListeners() {
    _this.events.sub(SceneLayout.BREAKPOINT, event => _this.localBreakpoint ? null : setBreakpoint(event));
  }
  function setBreakpoint({
    value: value
  }) {
    if (value != _breakpoint) {
      _breakpoint = value;
      _breakpoints.forEach(mesh => {
        if (!mesh.prefix) {
          return;
        }
        mesh.prefix = mesh.prefix.split("-")[0] + "-" + _breakpoint;
        if (mesh.prefix.charAt(mesh.prefix.length - 1) == "-") {
          mesh.prefix = mesh.prefix.slice(0, -1);
        }
        let meshUIL = new MeshUILConfig(mesh);
        if (UIL.global) {
          mesh._meshUIL = meshUIL;
        }
      });
    }
  }
  async function ready() {
    await _this.wait(_this, "loaded");
    if (UIL.sidebar) {
      UIL.sidebar.toolbar.hideAll();
    }
  }
  function copyFolderProps(from, to) {
    let mesh;
    let params;
    let shader;
    to.forEachFolder(child => {
      switch (child.label) {
        case "Parameters":
          params = child;
          break;
        case "Mesh":
          mesh = child;
          break;
        case "Shader":
          shader = child;
      }
    });
    let allowed = ["Parameters", "Mesh", "Shader"];
    from.forEachFolder(child => {
      if (!(allowed.indexOf(child.label) < 0)) {
        child.toClipboard();
        switch (child.label) {
          case "Parameters":
            params.fromClipboard();
            break;
          case "Mesh":
            mesh.fromClipboard();
            break;
          case "Shader":
            shader.fromClipboard();
        }
      }
    });
  }
  this.isSceneLayout = true;
  this.name = _name;
  (async function () {
    if (window.Physics) {
      _options.physics = true;
    }
    _this.group.sceneLayout = _this;
    await initialize(defer());
    SceneLayout.getTexture ||= Utils3D.getTexture;
    initGraph();
    initParams();
    initialize(initConfig());
    initData();
    addListeners();
    ready();
    if (UIL.global) {
      initGizmo();
    }
  })();
  this.ready = async function (early) {
    await _this.wait(_this, "loaded");
    await _this.wait(_this, "configured");
    if (early) {
      return true;
    }
    await defer();
    await defer();
  };
  this.getLayer = async function (name) {
    let timer;
    if (Hydra.LOCAL) {
      timer = _this.delayedCall(_ => {
        if (!_exists[name]) {
          console.warn(`${name} doesn't exist in SceneLayout ${_name}`);
        }
      }, 1000);
    }
    await _this.wait(_layers, name);
    if (timer) {
      clearTimeout(timer);
    }
    return _layers[name];
  };
  this.getLayers = async function () {
    let array = [];
    for (let index = 0; index < arguments.length; index++) {
      array.push(_this.getLayer(arguments[index]));
    }
    return Promise.all(array);
  };
  this.getAllLayers = async function () {
    await this.ready();
    await this.loadedAllLayers();
    return _layers;
  };
  this.getAllMatching = async function (label) {
    let layers = await _this.getAllLayers();
    let array = [];
    for (let key in layers) {
      if (key.includes(label)) {
        layers[key].layerName = key;
        array.push(layers[key]);
      }
    }
    return array;
  };
  this.exists = function (name) {
    return _exists[name];
  };
  this._createLayer = function (parentId, returnName = false) {
    return createLayer(null, parentId, returnName);
  };
  this._createGroup = function () {
    getGroup(`group_${_groupIndex}`);
    return _groupIndex;
  };
  this._deleteGroup = function () {};
  this._getGroup = function (name, index) {
    return getGroup(name, index);
  };
  this._rename = function (id, name, value) {
    let folder = _folders[id] || _folders[`sl_${_name}_${id}`];
    if (folder) {
      folder.setLabel(value);
      if (folder.params) {
        folder.params.setValue("name", value);
      }
      [_groups, _custom, _meshes, _exists, _layers].forEach(function (store) {
        if (store[name]) {
          store[value] = store[name];
          store[name] = null;
          delete store[name];
        }
      });
    }
  };
  this._deleteLayer = function (id, name, coded) {
    if (id.includes("_")) {
      id = (id = id.split("_"))[id.length - 1];
    }
    let folder = _folders[id] || _folders[`sl_${_name}_${id}`];
    let layer = _layers[id] || _layers[name];
    if (layer && layer.isGroup && layer.length > 1) {
      alert("Can't delete a group that has nested layers.");
      return false;
    } else {
      return (!!coded || !!confirm("Are you sure you want to delete this layer?")) && (layer && layer._parent && (layer._parent.remove(layer), layer._parent = null), folder && folder.parent && folder.parent.remove(folder), UILStorage.set(`sl_${_name}_${id}_deleted`, true), true);
    }
  };
  this._changeParent = function (childId, childName, parentId, parentName) {
    let child = _layers[childId] || _layers[childName];
    let parent = _layers[parentId] || _layers[parentName] || _this;
    if (!child) {
      return;
    }
    let folder = _folders[childId] || _folders[`sl_${_name}_${childName}`];
    if (folder && folder.params) {
      folder.params.setValue("group", parentName || null);
    }
    let parentObject = parent.group || parent;
    let childObject = child.group || child;
    if (parentObject.isObject3D && childObject.isObject3D) {
      parentObject.add(childObject);
    }
    if (child.updateMatrix) {
      child.updateMatrix();
    }
  };
  this._visible = function (name, visible) {
    let mesh = _layers[name];
    if (mesh) {
      if (mesh.group) {
        mesh = mesh.group;
      }
      mesh.visible = visible;
    }
  };
  this._focus = function (name) {
    UIL.sidebar.toolbar.filterSingle(name);
  };
  this._blur = function (name) {
    let folder = _folders[name] || _folders[`sl_${_name}_${name}`];
    if (folder && folder.forEachFolder) {
      folder.forEachFolder(f => f.close());
      folder.close();
    }
  };
  this._sort = function (order) {
    order.forEach((label, index) => {
      if (label.children) {
        label.children.forEach(function (child, j, all) {
          let folder = _folders[child];
          if (!folder || !folder.params) {
            return;
          }
          let renderOrder = _this.baseRenderOrder + index + (j + 1) / (all.length + 1);
          folder.params.setValue("renderOrder", renderOrder - _this.baseRenderOrder);
          let mesh = _layers[child] || _layers[folder.label];
          if (mesh) {
            mesh.renderOrder = renderOrder;
          }
        });
      }
      let folder = _folders[label];
      if (!folder || !folder.params) {
        return;
      }
      let renderOrder = _this.baseRenderOrder + index;
      folder.params.setValue("renderOrder", renderOrder - _this.baseRenderOrder);
      let mesh = _layers[label] || _layers[folder.label];
      if (mesh) {
        mesh.renderOrder = renderOrder;
      }
    });
  };
  this._duplicateLayer = function (id, parentId) {
    let folder = _folders[id] || _folders[`sl_${_name}_${id}`];
    if (!folder) {
      return;
    }
    createLayer(null, parentId);
    let copyShader;
    let copy = Object.values(_folders).last();
    folder.forEachControl(input => {
      if (input.label === "shader") {
        copyShader = input.value;
      }
    });
    if (copyShader) {
      console.log(copyShader);
      copy.forEachControl(input => {
        if (input.label === "shader") {
          input.force(copyShader);
        }
      });
    }
    copyFolderProps(folder, copy);
  };
  this._duplicateGroup = function (id, children) {
    let folder = _folders[id] || _folders[`sl_${_name}_${id}`];
    if (!folder) {
      return;
    }
    let copyId = `group_${_groupIndex + 1}`;
    getGroup(copyId);
    copyFolderProps(folder, Object.values(_folders).last());
    children.forEach(childId => {
      _this._duplicateLayer(childId, copyId);
    });
  };
  this._getCinemaConfig = async function () {
    let _cinemaConfig = _config.get("Cinema Config").replace(".json", "");
    return await get(Assets.getPath(`assets/geometry/${_cinemaConfig}.json`));
  };
  this._applyCinemaConfig = function (id, params) {
    let folder = _folders[id] || _folders[`sl_${_name}_${id}`];
    if (!folder) {
      return;
    }
    let mesh = folder.getAll().filter(sub => sub.label == "Mesh")[0];
    if (params.geometry) {
      folder.params.setValue("geometry", params.geometry.replace("assets/geometry/", ""));
    }
    ["position", "quaternion", "scale"].forEach(transform => {
      if (params[transform]) {
        let value = JSON.parse(params[transform]);
        if (transform == "quaternion") {
          let quat = new Quaternion().fromArray(value);
          value = new Euler().setFromQuaternion(quat).toArray().slice(0, 3).map(angle => angle * 180 / Math.PI);
          transform = "rotation";
        }
        mesh.getAll().filter(control => control.label == transform)[0].force(value);
      }
    });
    if (params.visible && params.visible === "false" && !params.geometry && (folder.params.setValue("geometry", "World.PLANE"), folder.params.setValue("side", "shader_double_side"), !Global.PLAYGROUND)) {
      _meshes[folder.params.get("name")].shader.neverRender = true;
    }
    if (params.shader) {
      folder.params.setValue("shader", params.shader);
    }
  };
  this.loadedAllLayers = async function () {
    await _this.ready();
    return Promise.catchAll(_promises);
  };
  this.set("breakpoint", value => {
    _this.localBreakpoint = true;
    setBreakpoint({
      value: value
    });
  });
  this.get("breakpoint", _ => _breakpoint);
  this.get("layers", _ => _layers);
  this.get("layerCount", _ => _data.layers);
  this.onDestroy = function () {
    _graph?.destroy?.();
    if (_this.textures && !_options.persistTextures) {
      _this.textures.forEach(target => {
        if (target.destroy) {
          target.destroy();
        }
      });
    }
  };
  this.addInitializer = function (callback) {
    _initializers.push(callback);
  };
  this._completeInitialization = async function (sync) {
    if (!_initializers.length) {
      return true;
    }
    for (let index = 0; index < _initializers.length; index++) {
      await _initializers[index](sync);
    }
    _initializers.length = 0;
  };
}, _ => {
  SceneLayout.BREAKPOINT = "sl_breakpoint";
  SceneLayout.HOTLOAD_GEOMETRY = "sl_hotload_geom";
  SceneLayout.HOTLOAD_SCRIPT = "sl_hotload_script";
  SceneLayout.setBreakpoint = function (value) {
    if (SceneLayout.breakpoint !== value) {
      SceneLayout.breakpoint = value;
      Events.emitter._fireEvent(SceneLayout.BREAKPOINT, {
        value: value
      });
    }
  };
});
Class(function SceneLayoutGizmo() {
  Inherit(this, Object3D);
  const _this = this;
  var _controls;
  var _update;
  var _attached;
  var _lastVal;
  function findCamera() {
    let camera = World.CAMERA;
    let p = _this.group._parent;
    while (p) {
      if (p instanceof Scene && p.nuke) {
        camera = p.nuke.camera;
      }
      p = p._parent;
    }
    return camera;
  }
  function update() {
    let uil = _attached._cameraUIL || _attached._meshUIL;
    let key = _controls.getMode() == "translate" ? "position" : "scale";
    let value = _attached[key].toArray();
    if (!function same(a, b) {
      return !!a && !!b && !(Math.abs(a[0] - b[0]) > Base3D.DIRTY_EPSILON) && !(Math.abs(a[1] - b[1]) > Base3D.DIRTY_EPSILON) && !(Math.abs(a[2] - b[2]) > Base3D.DIRTY_EPSILON);
    }(value, _lastVal)) {
      _lastVal = value;
      if (_attached._cameraUIL && key == "position") {
        key = "groupPos";
      }
      uil?.[`forceUpdate${key.toUpperCase()}`]?.(value);
    }
  }
  function startMoving() {
    _update = setInterval(update, 250);
  }
  function stopMoving() {
    clearInterval(_update);
    update();
  }
  function keyDown(event) {
    if (!document.activeElement.tagName.toLowerCase().includes(["textarea", "input"])) {
      if (event.key == ".") {
        _controls.setMode("translate");
      }
      if (event.key == "/") {
        _controls.setMode("scale");
      }
      if (event.key == "=" || event.key == "+") {
        _controls.visible = !_controls.visible;
      }
    }
  }
  function playgroundEvent(camera) {
    if (!camera) {
      _controls.visible = false;
      camera = findCamera();
    }
    _controls.camera = camera;
  }
  async function nodeFocused(error) {
    _controls.visible = false;
    if (error.name != "Config" && error.layoutInstance == _this.parent) {
      let layer = await _this.parent.getLayer(error.name);
      let group = layer.group || layer;
      if (!group || !group.updateMatrixWorld) {
        return;
      }
      _controls.attach(group);
      _attached = group;
      _controls.visible = true;
    }
  }
  this.isGizmo = true;
  (_controls = new TransformControls(findCamera(), World.ELEMENT.div)).onChange = _controls.onMouseDown = _controls.onMouseUp = _controls.onObjectChange = event => {};
  _controls.onMouseDown = startMoving;
  _controls.onMouseUp = stopMoving;
  _controls.draggingChanged = event => {
    let activeControls = Playground.instance().activeControls;
    if (activeControls) {
      activeControls.enabled = !event.value;
    }
  };
  if (SceneLayoutGizmo.initialized) {
    _controls.visible = false;
  } else {
    SceneLayoutGizmo.initialized = true;
  }
  _this.group.add(_controls);
  AppState.bind("playground_camera_active", playgroundEvent);
  (function addListeners() {
    _this.events.sub(Keyboard.DOWN, keyDown);
    _this.events.sub(UILGraphNode.FOCUSED, nodeFocused);
  })();
  _this.delayedCall(_ => {
    _controls.camera = findCamera();
  }, 500);
  _this.group.traverse(obj => {
    obj.isGizmo = true;
  });
  _this.group.visible = false;
});
Class(function SceneLayoutPreloader(_name) {
  Inherit(this, Component);
  function findMatch(src, arr) {
    return !!src && !src.startsWith(".") && ((src = src.trim()).startsWith("/") && (src = src.slice(1)), arr.find(({
      filename: filename
    }) => filename.includes(src)));
  }
  this.load = function (name) {
    let promise = Promise.create();
    let array = [];
    let keys = UILStorage.getKeys();
    let i = 0;
    let worker = new Render.Worker(_ => {
      let key = keys[i];
      if (!key) {
        worker.stop();
        Promise.all(array).then(promise.resolve);
        return;
      }
      if (key.includes(name)) {
        let val = UILStorage.get(key);
        if (!val || !val.includes) {
          return i++;
        }
        if (key.includes("geometry")) {
          if (val.charAt(0) == "{") {
            val = JSON.parse(val).src;
          }
          if (!val.includes(".json") && !val.includes(".bin")) {
            val += ".json";
          }
          if (!val.includes("assets/")) {
            val = "assets/geometry/" + val;
          }
          if (findMatch(val.split("assets/geometry/")[1], UIL_ASSETS_GEOMETRIES)) {
            array.push(GeomThread.loadGeometry(Assets.getPath(val), null, true));
          }
        }
        if (val.includes(".json") || val.includes(".bin")) {
          if (!val.includes("assets/")) {
            val = "assets/geometry/" + val;
          }
          if (findMatch(val.split("assets/geometry/")[1], UIL_ASSETS_GEOMETRIES)) {
            array.push(fetch(Assets.getPath(val)).catch(error => {}));
          }
        } else if (val.includes("src")) {
          let obj = JSON.parse(val);
          let src = obj.src;
          if (obj.compressed) {
            if (obj.compressed === "ktx2") {
              let src0 = src.split(".")[0];
              src = src0 + ".ktx2";
            } else {
              let ext;
              let src0 = src.split(".")[0];
              let src1 = src0.split("/");
              ext = Renderer.extensions.etc1 ? "astc" : Renderer.extensions.pvrtc ? "pvrtc" : Renderer.extensions.astc ? "astc" : "dxt";
              src = src0 + "/" + src1[src1.length - 1] + "-" + ext + ".ktx";
            }
          }
          if (findMatch(src.split("assets/images/")[1], UIL_ASSETS_TEXTURES)) {
            array.push(fetch(Assets.getPath(src)).catch(error => {}));
          }
        }
      }
      i++;
    }, 1);
    return promise;
  };
}, "static");
Class(function UILGroupBridge() {
  Inherit(this, Component);
  const _this = this;
  var _map = {};
  function Bridge(name) {
    let store = InputUIL.create(`scenelayout_${name}`, null);
    let data = JSON.parse(store.get("data") || "{}");
    if (data.layers === undefined) {
      data.layers = -1;
    }
    if (data.groups === undefined) {
      data.groups = -1;
    }
    var _healedGroups;
    var _healedMap;
    var _name = name;
    this.all = new StateArray();
    this.layers = new StateArray();
    this.groups = new StateArray();
    const $this = this;
    async function bindChanges(obj, key) {
      await _this.wait($this, "sceneLayout");
      $this.sceneLayout.bindState(obj, "name", name => {
        UILStorage.set(`${key}_name`, name);
      });
      $this.sceneLayout.bindState(obj, "sortIndex", index => {
        UILStorage.set(`${key}_sortIndex`, index);
      });
      $this.sceneLayout.bindState(obj, "parent", parent => {
        UILStorage.set(`${key}_parent`, parent);
      });
    }
    function run() {
      data.groups = Math.max(data.groups, Number(UILStorage.get(`groupBridge_${name}_groups`)) - 1 || -1);
      let healedGroups = _healedGroups = Number(UILStorage.get(`groupBridge_${name}healGroups`));
      if (healedGroups > 0) {
        _healedMap = {};
      }
      for (let index = 0, c = data.layers + 1; index < c; index++) {
        let obj = AppState.createLocal();
        let key = `INPUT_Config_${index}_${name}`;
        obj.deleted = UILStorage.get(`sl_${name}_${index}_deleted`);
        obj.visible = true;
        obj.parent = UILStorage.get(`${key}_parent`);
        obj.name = UILStorage.get(`${key}_name`) || "layer_" + index;
        obj.id = `sl_${name}_${index}`;
        obj.sortIndex = Number(UILStorage.get(`${key}_sortIndex`));
        if (isNaN(obj.sortIndex)) {
          obj.sortIndex = $this.all.length;
        }
        $this.layers.push(obj);
        if (!obj.deleted) {
          $this.all.push(obj);
        }
        obj.type = "layer";
        bindChanges(obj, key);
      }
      this.groups = new StateArray();
      for (let index = 0, c = data.groups + 1; index < c; index++) {
        if (healedGroups > 0 && index < healedGroups) {
          continue;
        }
        let obj = AppState.createLocal();
        let key = `GROUP_${name}_group_${index}`;
        obj.visible = true;
        obj.children = new StateArray();
        obj.id = `sl_${name}_group_${index}`;
        obj.deleted = UILStorage.get(`groupBridge_${obj.id}_deleted`);
        obj.name = UILStorage.get(`${key}_name`) || "group_" + index;
        obj.sortIndex = Number(UILStorage.get(`${key}_sortIndex`));
        if (isNaN(obj.sortIndex)) {
          obj.sortIndex = $this.all.length;
        }
        $this.groups.push(obj);
        obj.type = "group";
        _this.wait($this, "sceneLayout").then(_ => {
          $this.sceneLayout._getGroup("group_" + index, healedGroups > 0 ? index : undefined);
        });
        if (_healedMap) {
          _healedMap[index] = obj;
        }
        if (!obj.deleted) {
          $this.all.push(obj);
        }
        bindChanges(obj, key);
      }
      $this.all.sort((a, b) => a.sortIndex - b.sortIndex);
    }
    run();
    this.createGroup = async function () {
      let obj = AppState.createLocal();
      obj.deleted = false;
      obj.visible = true;
      obj.type = "group";
      obj.children = new StateArray();
      obj.sortIndex = this.all.length;
      this.groups.push(obj);
      this.all.push(obj);
      let prevCount = Number(UILStorage.get(`groupBridge_${name}_groups`)) || 0;
      UILStorage.set(`groupBridge_${name}_groups`, prevCount + 1);
      if (_healedGroups > 0) {
        prevCount += _healedGroups;
        this.sceneLayout._getGroup("group_" + prevCount, prevCount);
        _healedMap[prevCount] = obj;
      } else {
        this.sceneLayout._createGroup();
      }
      obj.name = "group_" + prevCount;
      obj.id = `sl_${name}_group_${prevCount}`;
    };
    this.syncGroup = function (index, name) {
      let obj = AppState.createLocal();
      obj.deleted = false;
      obj.visible = true;
      obj.type = "group";
      obj.children = new StateArray();
      obj.sortIndex = this.all.length;
      this.groups.push(obj);
      this.all.push(obj);
      obj.name = name;
      obj.id = `sl_${_name}_${name}`;
      return obj;
    };
    this.getGroup = function (index) {
      if (_healedMap) {
        return _healedMap[index];
      } else {
        return this.groups[index];
      }
    };
    this.healGroups = function (index) {
      if (!(Number(UILStorage.get(`groupBridge_${name}healGroups`)) > 0)) {
        UILStorage.set(`groupBridge_${name}healGroups`, index);
      }
    };
    this.createLayer = async function (parent) {
      let obj = AppState.createLocal();
      let key = `INPUT_Config_${this.layers.length}_${name}`;
      obj.deleted = false;
      obj.visible = true;
      obj.parent = parent;
      obj.name = "layer_" + this.layers.length;
      obj.type = "layer";
      obj.id = `sl_${name}_${this.layers.length}`;
      obj.sortIndex = this.all.length;
      this.layers.push(obj);
      this.all.push(obj);
      let layer = await this.sceneLayout._createLayer();
      obj.name = layer.get("name") || obj.name;
      bindChanges(obj, key);
    };
    this.sync = function () {
      this.all.refresh([]);
      this.layers.refresh([]);
      this.groups.refresh([]);
      run();
    };
    this.deleteNode = function (obj) {
      if (obj.children?.length) {
        return alert("You can't delete a group with children");
      } else if (confirm("Are you sure you want to delete this layer?")) {
        obj.deleted = true;
        this.all.remove(obj);
        if (obj.type == "layer") {
          this.sceneLayout._deleteLayer(obj.id, obj.name, true);
        }
        if (obj.type == "group") {
          this.sceneLayout._deleteGroup(obj.id, obj.name, true);
          UILStorage.set(`groupBridge_${obj.id}_deleted`, true);
        }
        return true;
      } else {
        return undefined;
      }
    };
    this.calculateRenderFraction = async function (index) {
      let parent;
      let obj = this.layers[index];
      this.groups.forEach(node => {
        if (node.id.includes(obj.parent)) {
          parent = node;
        }
      });
      if (!parent) {
        return [0, 0];
      }
      let fraction = parent.children.indexOf(obj) / (parent.children.length - 1) * 0.99;
      if (isNaN(fraction)) {
        await _this.wait(50);
        return this.calculateRenderFraction(index);
      } else {
        return [fraction, parent.sortIndex];
      }
    };
  }
  this.createSceneLayout = this.create = async function (name, layout) {
    if (!layout) {
      await _this.wait(_map, name);
    }
    _map[name] ||= new Bridge(name);
    if (layout) {
      _map[name].sceneLayout = layout;
    }
    return _map[name];
  };
}, "static");
Class(function Scroll(_object, _params) {
  Inherit(this, Component);
  const _this = this;
  const PROHIBITED_ELEMENTS = ["prevent_interactionScroll"];
  this.x = 0;
  this.y = 0;
  this.max = {
    x: 0,
    y: 0
  };
  this.delta = {
    x: 0,
    y: 0
  };
  this.enabled = true;
  _this.bounds = null;
  const _scrollTarget = {
    x: 0,
    y: 0
  };
  const _scrollInertia = {
    x: 0,
    y: 0
  };
  let _axes = ["x", "y"];
  var _lastDelta;
  var _deltaChange = 0;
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
  function loop() {
    if (_this.object) {
      if (Math.round(_this.object.div.scrollLeft) !== Math.round(_this.x) || Math.round(_this.object.div.scrollTop) !== Math.round(_this.y)) {
        _this.x = _scrollTarget.x = _this.object.div.scrollLeft;
        _this.y = _scrollTarget.y = _this.object.div.scrollTop;
        stopInertia();
      }
    }
    _axes.forEach(axis => {
      if (_this.isInertia) {
        _scrollInertia[axis] *= 0.9;
        _scrollTarget[axis] += _scrollInertia[axis];
      }
      let scale = _this.scale;
      if (Device.mobile) {
        scale = _this.touchScale;
      }
      if (_this.limit) {
        _scrollTarget[axis] = Math.max(_scrollTarget[axis], 0);
      }
      if (_this.limit) {
        _scrollTarget[axis] = Math.min(_scrollTarget[axis], _this.max[axis] / scale);
      }
      _this.delta[axis] = _this.flag("block") ? 0 : (_scrollTarget[axis] * scale - _this[axis]) * 0.5;
      _this[axis] += _this.delta[axis];
      if (Math.abs(_this.delta[axis]) < 0.01) {
        _this.delta[axis] = 0;
      }
      if (Math.abs(_this[axis]) < 0.001) {
        _this[axis] = 0;
      }
      if (_this.flag("block")) {
        _scrollTarget[axis] = 0;
        _this.delta[axis] = 0;
        _this[axis] = 0;
      }
      if (_this.object) {
        if (axis == "x") {
          _this.object.div.scrollLeft = Math.round(_this.x);
        }
        if (axis == "y") {
          _this.object.div.scrollTop = Math.round(_this.y);
        }
      }
    });
  }
  function stopInertia() {
    _this.isInertia = false;
    clearTween(_scrollTarget);
  }
  function edgeScroll(event) {
    let element = document.elementFromPoint(Math.clamp(Mouse.x, 0, Stage.width), Math.clamp(Mouse.y, 0, Stage.height));
    if ((!element || !checkIfProhibited(element)) && (!_params.lockMouseX || !(Mouse.x > Stage.width))) {
      if (event.pointerType === "touch" && _this.enabled) {
        if (event.preventDefault) {
          event.preventDefault();
        }
        _axes.forEach(axis => {
          let dir = axis.toUpperCase();
          let delta = `offset${dir}`;
          let diff = (_this[`ieDelta${dir}`] || event[delta]) - event[delta];
          _scrollTarget[axis] += diff;
          _scrollInertia[axis] = diff;
          _this.isInertia = true;
          _this[`ieDelta${dir}`] = event[delta];
        });
        if (_this.onUpdate) {
          _this.onUpdate();
        }
        _this.events.fire(Events.UPDATE, _scrollInertia);
      }
    }
  }
  function edgeScrollEnd() {
    _this.ieDeltaX = false;
    _this.ieDeltaY = false;
  }
  function scroll(event) {
    let element = document.elementFromPoint(Math.clamp(Mouse.x, 0, Stage.width), Math.clamp(Mouse.y, 0, Stage.height));
    if (element && checkIfProhibited(element)) {
      return;
    }
    if (_params.lockMouseX && Mouse.x > Stage.width) {
      return;
    }
    if (!_this.enabled) {
      return;
    }
    if (!checkBounds(event)) {
      return;
    }
    if (_this.object && _this.limit && event.preventDefault) {
      event.preventDefault();
    }
    if (!_this.mouseWheel) {
      return;
    }
    stopInertia();
    let newDelta = 0;
    _axes.forEach(axis => {
      let delta = "delta" + axis.toUpperCase();
      if (Device.system.os == "mac") {
        if (Device.system.browser == "firefox") {
          if (event.deltaMode === 1) {
            _scrollTarget[axis] += event[delta] * 4;
            _scrollInertia[axis] = event[delta] * 4;
            _this.isInertia = true;
            newDelta = _scrollInertia[axis];
            return;
          } else {
            _scrollTarget[axis] += event[delta];
            return;
          }
        }
        if (Device.system.browser.includes(["chrome", "safari"])) {
          _scrollTarget[axis] += event[delta] * 0.33;
          _scrollInertia[axis] = event[delta] * 0.33;
          _this.isInertia = true;
          newDelta = _scrollInertia[axis];
          return;
        }
      }
      if (Device.system.os == "windows") {
        if (Device.system.browser == "firefox" && event.deltaMode === 1) {
          _scrollTarget[axis] += event[delta] * 10;
          _scrollInertia[axis] = event[delta] * 10;
          _this.isInertia = true;
          newDelta = _scrollInertia[axis];
          return;
        }
        if (Device.system.browser.includes(["chrome"])) {
          let s = 0.25;
          _scrollTarget[axis] += event[delta] * s;
          _scrollInertia[axis] = event[delta] * s;
          _this.isInertia = true;
          newDelta = _scrollInertia[axis];
          return;
        }
        if (Device.system.browser == "ie") {
          _scrollTarget[axis] += event[delta];
          _scrollInertia[axis] = event[delta];
          _this.isInertia = true;
          newDelta = _scrollInertia[axis];
          return;
        }
      }
      _scrollTarget[axis] += event[delta];
      newDelta = _scrollInertia[axis];
    });
    newDelta = Math.abs(newDelta);
    if (newDelta != _lastDelta) {
      _deltaChange++;
    }
    if (!_this.flag("hardBlock")) {
      if (_deltaChange > 3) {
        if (newDelta > _lastDelta) {
          _this.flag("block", false);
        }
      } else if (newDelta >= _lastDelta) {
        _this.flag("block", false);
      }
    }
    _lastDelta = newDelta;
    if (_this.onUpdate) {
      _this.onUpdate();
    }
    _this.events.fire(Events.UPDATE, _scrollInertia);
    _this.events.fire(Scroll.EVENT, event);
  }
  function down(event) {
    if (!_this.enabled) {
      return;
    }
    if (!checkBounds(event)) {
      return;
    }
    let element = document.elementFromPoint(Math.clamp(event.x || 0, 0, Stage.width), Math.clamp(event.y || 0, 0, Stage.height));
    if (!element || !checkIfProhibited(element)) {
      stopInertia();
      _this.isDragging = true;
    }
  }
  function drag(event) {
    if (!_this.enabled) {
      return;
    }
    if (!checkBounds(event)) {
      return;
    }
    let element = document.elementFromPoint(Math.clamp(event.x || 0, 0, Stage.width), Math.clamp(event.y || 0, 0, Stage.height));
    if (!element || !checkIfProhibited(element)) {
      _axes.forEach(axis => {
        let newDelta = Math.abs(Mouse.delta[axis]);
        if (!_this.flag("hardBlock")) {
          if (newDelta > _lastDelta) {
            _this.flag("block", false);
          }
        }
        _lastDelta = newDelta;
        _scrollTarget[axis] -= Mouse.delta[axis];
      });
      _this.events.fire(Events.UPDATE);
    }
  }
  function up(event) {
    if (!_this.enabled || _this.preventInertia) {
      return;
    }
    if (!checkBounds(event)) {
      return;
    }
    let element = document.elementFromPoint(Math.clamp(event.x || 0, 0, Stage.width), Math.clamp(event.y || 0, 0, Stage.height));
    if (element && checkIfProhibited(element)) {
      return;
    }
    const m = Device.system.os == "android" ? 35 : 25;
    const obj = {};
    _axes.forEach(axis => {
      obj[axis] = _scrollTarget[axis] - Mouse.delta[axis] * m;
    });
    tween(_scrollTarget, obj, 2500, "easeOutQuint");
    _this.isDragging = false;
  }
  function onKeyDown({
    key: key,
    shiftKey: shiftKey
  }) {
    let dst = null;
    switch (key) {
      case "Up":
      case "ArrowUp":
        dst = _scrollTarget.y - 150;
        break;
      case "Down":
      case "ArrowDown":
        dst = _scrollTarget.y + 150;
        break;
      case "Home":
        dst = 0;
        break;
      case "End":
        dst = _this.max.y;
        break;
      case "PageUp":
        dst = _scrollTarget.y - Stage.height;
        break;
      case "PageDown":
        dst = _scrollTarget.y + Stage.height;
        break;
      case " ":
      case "Spacebar":
        onKeyDown(shiftKey ? {
          key: "PageUp"
        } : {
          key: "PageDown"
        });
    }
    if (dst !== null) {
      _this.scrollTo(dst, "y", 400, "easeOutCubic");
    }
  }
  function resize() {
    if (!_this.enabled) {
      return;
    }
    stopInertia();
    if (!_this.object) {
      return;
    }
    const p = {};
    if (Device.mobile) {
      _axes.forEach(axis => p[axis] = _this.max[axis] ? _scrollTarget[axis] / _this.max[axis] : 0);
    }
    if (_params.height === undefined) {
      _this.max.y = _this.object.div.scrollHeight - _this.object.div.clientHeight;
    }
    if (_params.width === undefined) {
      _this.max.x = _this.object.div.scrollWidth - _this.object.div.clientWidth;
    }
    if (Device.mobile) {
      _axes.forEach(axis => _this[axis] = _scrollTarget[axis] = p[axis] * _this.max[axis]);
    }
  }
  function checkBounds(event) {
    return !_this.bounds || !(event.x / Stage.width > _this.bounds.x.y) && !(event.x / Stage.width < _this.bounds.x.x) && !(event.y / Stage.height > _this.bounds.y.y) && !(event.y / Stage.height < _this.bounds.y.x);
  }
  (function initParams() {
    if (!_object || !_object.div) {
      _params = _object;
      _object = null;
    }
    _params ||= {};
    _this.object = _object;
    _this.hitObject = _params.hitObject || _this.object;
    _this.max.y = _params.height || 0;
    _this.max.x = _params.width || 0;
    _this.scale = _params.scale || 1;
    _this.touchScale = _params.touchScale || 1;
    _this.isDragging = false;
    _this.drag = _params.drag !== undefined ? _params.drag : !!Device.mobile;
    _this.mouseWheel = _params.mouseWheel !== false;
    _this.limit = typeof _params.limit == "boolean" && _params.limit;
    _this.bounds = _params.bounds || null;
    _this.keyboard = _params.keyboard || false;
    if (Array.isArray(_params.axes)) {
      _axes = _params.axes;
    }
  })();
  if (_this.object) {
    (function style() {
      _this.object.css({
        overflow: "auto"
      });
    })();
  }
  (function addHandlers() {
    if (!Device.mobile) {
      if (Device.system.browser === "ie" && Device.system.browserVersion >= 17) {
        document.body.addEventListener("pointermove", edgeScroll, true);
        document.body.addEventListener("pointerup", edgeScrollEnd, true);
      }
      if (Device.system.browser == "ie") {
        document.body.addEventListener("wheel", scroll, true);
      } else {
        __window.bind("wheel", scroll);
      }
      if (_this.keyboard) {
        _this.events.sub(Keyboard.DOWN, onKeyDown);
      }
    }
    if (_this.drag) {
      if (_this.hitObject) {
        _this.hitObject.bind("touchstart", event => {
          let element = document.elementFromPoint(Math.clamp(event.x || 0, 0, Stage.width), Math.clamp(event.y || 0, 0, Stage.height));
          if (!element || !checkIfProhibited(element)) {
            event.preventDefault();
          }
        });
      }
      let input = _this.hitObject ? _this.initClass(Interaction, _this.hitObject) : Mouse.input;
      _this.events.sub(input, Interaction.START, down);
      _this.events.sub(input, Interaction.DRAG, drag);
      _this.events.sub(input, Interaction.END, up);
    }
    _this.events.sub(Events.RESIZE, resize);
  })();
  resize();
  _this.startRender(loop);
  this.reset = function () {
    if (_this.object && _this.object.div) {
      _this.object.div.scrollLeft = _this.x = 0;
      _this.object.div.scrollTop = _this.y = 0;
    }
    _scrollTarget.x = _scrollTarget.y = 0;
    _scrollInertia.x = _scrollInertia.y = 0;
    stopInertia();
    return this;
  };
  this.onDestroy = function () {
    __window.unbind("wheel", scroll);
    _this.events.unsub(Keyboard.DOWN, onKeyDown);
  };
  this.resize = resize;
  this.scrollTo = function (value, axis = "y", time = 800, ease = "easeInOutCubic") {
    let values = {
      [axis]: value
    };
    tween(_scrollTarget, values, time, ease);
  };
  this.setTarget = function (value, axis = "y") {
    _scrollTarget[axis] = value;
  };
  this.blockUntilNewScroll = function () {
    _this.reset();
    _this.flag("block", true);
    _this.flag("hardBlock", true, 200);
    return this;
  };
  this.stopInertia = stopInertia;
}, _ => {
  var _scroll;
  Scroll.EVENT = "scroll_event";
  Scroll.createUnlimited = Scroll.getUnlimited = function (options) {
    _scroll ||= new Scroll({
      limit: false,
      drag: Device.mobile
    });
    return _scroll;
  };
});
Class(function Shaders() {
  Inherit(this, Component);
  var _this = this;
  var _dependencies;
  function parseSingleShader(code, fileName) {
    let uniforms = code.split("#!UNIFORMS")[1].split("#!")[0];
    let varyings = code.split("#!VARYINGS")[1].split("#!")[0];
    let attributes = code.split("#!ATTRIBUTES")[1].split("#!")[0];
    while (code.includes("#!SHADER")) {
      let split = (code = code.slice(code.indexOf("#!SHADER"))).split("#!SHADER")[1];
      let br = split.indexOf("\n");
      let name = split.slice(0, br).split(": ")[1];
      if (name.slice(0, 6).includes("Vertex")) {
        name = fileName.split(".")[0] + ".vs";
      }
      if (name.slice(0, 8).includes("Fragment")) {
        name = fileName.split(".")[0] + ".fs";
      }
      let glsl = split.slice(br);
      glsl = name.includes(".vs") ? attributes + uniforms + varyings + glsl : uniforms + varyings + glsl;
      let splitName = name.split(".");
      _this[splitName[0] + (splitName[1].includes("vs") ? ".vs" : ".fs")] = glsl;
      code = code.replace("#!SHADER", "$");
    }
  }
  function parseCompiled(shaders) {
    var split = shaders.split("{@}");
    split.shift();
    for (var index = 0; index < split.length; index += 2) {
      var name = split[index];
      var text = split[index + 1];
      if (text.includes("#!UNIFORMS")) {
        parseSingleShader(text, name);
      } else {
        _this[name] = text;
      }
    }
  }
  function parseRequirements() {
    for (var key in _this) {
      var obj = _this[key];
      if (typeof obj == "string") {
        _this[key] = require(obj, key);
      }
    }
  }
  function require(shader, key) {
    if (!shader.includes("require")) {
      return shader;
    }
    for (shader = shader.replace(/# require/g, "#require"); shader.includes("#require");) {
      var name = shader.split("#require(")[1].split(")")[0];
      name = name.replace(/ /g, "");
      if (!_this[name]) {
        throw "Shader required " + name + ", but not found in compiled shaders.\n" + shader;
      }
      if (_dependencies) {
        _dependencies[name] ||= [];
        if (!_dependencies[name].includes(key)) {
          _dependencies[name].push(key);
        }
      }
      shader = shader.replace("#require(" + name + ")", _this[name]);
    }
    return shader;
  }
  if (Hydra.LOCAL) {
    _dependencies = {};
  }
  this.get("dependencies", _ => _dependencies);
  this.parse = function (code, file) {
    if (code.includes("{@}")) {
      parseCompiled(code);
      parseRequirements();
    } else {
      file = (file = file.split("/"))[file.length - 1];
      _this[file] = code;
    }
    _this.shadersParsed = true;
  };
  this.parseSingle = parseSingleShader;
  this.onReady = this.ready = function (callback) {
    let promise = Promise.create();
    if (callback) {
      promise.then(callback);
    }
    _this.wait(() => promise.resolve(), _this, "shadersParsed");
    return promise;
  };
  this.getShader = function (string) {
    if (_this.FALLBACKS && _this.FALLBACKS[string]) {
      string = _this.FALLBACKS[string];
    }
    var code = _this[string];
    if (!code) {
      throw `No shader ${string} found`;
    }
    while (code.includes("#test ")) {
      try {
        var test = code.split("#test ")[1];
        var name = test.split("\n")[0];
        var glsl = code.split("#test " + name + "\n")[1].split("#endtest")[0];
        if (!eval(name)) {
          code = code.replace(glsl, "");
        }
        code = code.replace("#test " + name + "\n", "");
        code = code.replace("#endtest", "");
      } catch (error) {
        throw "Error parsing test :: " + string;
      }
    }
    return code;
  };
}, "static");
Class(function ShadowInspector(_shadow) {
  Inherit(this, Component);
  var _this = this;
  _shadow = _shadow.classRef || _shadow;
  (function () {
    let rt = _shadow.light.shadow.rt;
    let $obj = $gl(rt.width / 4, rt.height / 4, rt.texture);
    GLUI.Stage.add($obj);
    let shader = _this.initClass(Shader, "ShadowInspector", {
      tMap: {
        value: rt.texture
      }
    });
    $obj.useShader(shader);
  })();
});


export default {};
